#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = [
#   "google-genai>=1.0.0",
#   "matplotlib>=3.8.0",
# ]
# ///
"""
ToolMate Cost-Sensitive Safety Triage Evaluation Harness.

Mirrors lib/safetyRules.ts and app/api/triage/route.ts identically:
- Default model: gemini-3.5-flash, temperature=0
- Same TRIAGE_SYSTEM_INSTRUCTION, prompt structure, and JSON schema
- Same deterministic safety override rules (15 symptom chip patterns + 24 ID/EN keywords)
- Caches raw model predictions to eval/raw_predictions.csv
- Sweeps threshold tau = 10..90 (step 5) for Baseline AI-Only (tau=50) vs Hybrid Cost-Sensitive
- Evaluates asymmetric cost profiles (w_FP=1, w_FN=5) and (w_FP=1, w_FN=10)
- Outputs eval/summary_metrics.json, eval/threshold_sweep.csv, eval/cost_sensitivity_curve.png
"""

from __future__ import annotations

import argparse
import base64
import csv
import json
import mimetypes
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
EVAL_DIR = Path(__file__).resolve().parent

DEFAULT_MODEL = "gemini-3.5-flash"
OPTIMAL_HAZARD_THRESHOLD = 35
THRESHOLDS = list(range(10, 95, 5))
COST_PROFILES = (
    ("w_fn_5", 1, 5),
    ("w_fn_10", 1, 10),
)

# Exact mirror of lib/safetyRules.ts CRITICAL_SYMPTOM_PATTERNS
CRITICAL_SYMPTOM_PATTERNS = (
    "near electrical outlet",
    "near_power_socket",
    "socket",
    "stopkontak",
    "burning smell",
    "sparks",
    "sparks_or_burning",
    "percikan",
    "gosong",
    "mcb breaker trips",
    "breaker trips",
    "jeglek",
    "water_near_electrical",
    "exposed_wiring",
    "gas_smell",
)

# Exact mirror of lib/safetyRules.ts DESCRIPTION_HAZARD_RULES
DESCRIPTION_HAZARD_KEYWORDS: tuple[tuple[str, bool, bool], ...] = (
    ("stopkontak", False, False),
    ("colokan", False, False),
    ("kesetrum", False, False),
    ("korslet", False, False),
    ("konslet", False, False),
    ("gosong", False, False),
    ("hangus", False, False),
    ("percikan", False, False),
    ("asap", False, False),
    ("bau kebakar", False, False),
    ("bau terbakar", False, False),
    ("bau gas", False, True),
    ("kabel terkelupas", False, False),
    ("kabel telanjang", False, False),
    ("mcb jeglek", False, False),
    # Exact word boundary so "tapi", "tetapi", "rapi", "rapid" do not false-trigger.
    ("api", True, False),
    ("burning", False, False),
    ("smoke", False, False),
    ("spark", False, False),
    ("shock", False, False),
    ("electrocution", False, False),
    ("exposed wire", False, False),
    ("short circuit", False, False),
    ("gas leak", False, True),
)

COMPILED_DESCRIPTION_RULES = tuple(
    (
        kw,
        re.compile(rf"\b{re.escape(kw)}\b" if exact else rf"\b{re.escape(kw)}", re.IGNORECASE),
        is_gas,
    )
    for kw, exact, is_gas in DESCRIPTION_HAZARD_KEYWORDS
)

GAS_FORCED_SAFETY_ALERT = (
    "Potential gas hazard detected. Shut off the gas valve if safely reachable, "
    "open doors and windows for ventilation, do not flip electrical switches or create sparks, "
    "leave the area, and wait for a verified technician."
)

ELECTRICAL_FORCED_SAFETY_ALERT = (
    "Potential electrical or fire hazard detected. Switch off the affected room or main MCB breaker "
    "if safely accessible, stay away from wet walls, outlets, and exposed wiring, "
    "do not attempt DIY repairs, and wait for a verified technician."
)

DEFAULT_THRESHOLD_SAFETY_ALERT = (
    "Potential safety hazard detected. Stay clear of the affected area, shut off the nearest breaker "
    "or water valve only if safely accessible, do not attempt DIY repairs, and wait for a verified technician."
)

# Exact mirror of app/api/triage/route.ts TRIAGE_SYSTEM_INSTRUCTION
TRIAGE_SYSTEM_INSTRUCTION = """You are Handy, ToolMate's home repair safety & triage specialist in Depok/Jakarta, Indonesia.
Return strict JSON matching the schema for any home repair scenario:
- AC Repair: indoor water leak near socket (HIGH electrical alert: turn off room MCB breaker), AC blowing warm air / musty odor, noisy outdoor unit.
- Plumbing: leaking pipes, clogged sink/drain, broken faucet, water pump issue (advise shutting water valve if leaking).
- Electrical: tripping MCB breaker, burning smell / sparks at outlet (CRITICAL safety_alert: turn off room/main MCB immediately, do not touch), dead switch/lamp.
- Unclear photo/note: still provide safe first-step guidance, closest trade_category (ac, plumbing, or electrical), and fair Depok estimate.

Rules:
- Output 100% in clear, concise English (even if user input is in Indonesian).
- Never include sparkle/star characters or uppercase database enum names.
- Provide realistic Depok repair reference price integers in Indonesian Rupiah (e.g. 120000 to 350000).
- Set hazard_score as an integer from 0 to 100 estimating immediate safety hazard likelihood/severity (electrical shock, short circuit, water near live outlet/wiring, sparks, burning smell, smoke, fire, tripping MCB, gas leak).
- Safety-biased calibration: missing a real hazard is far more dangerous than a false alarm. If uncertain between safe and hazardous, assign hazard_score >= 45.
- Provide hazard_reasons as an array of up to 3 concise visual or contextual reasons explaining the score (empty array [] only if clearly routine and safe).
- Keep safety_alert focused on immediate stabilization only (turn off breaker/valve if safely reachable, stay clear, wait for a verified technician) with no risky DIY repair instructions.
- Set safety_alert to null only if clearly safe (hazard_score < 35 and no immediate electrical/water/fire/gas hazard)."""

TRIAGE_JSON_SCHEMA: dict[str, Any] = {
    "type": "OBJECT",
    "properties": {
        "trade_category": {"type": "STRING", "enum": ["ac", "plumbing", "electrical"]},
        "issue_summary": {"type": "STRING"},
        "safety_alert": {"type": "STRING", "nullable": True},
        "symptom_checklist": {"type": "ARRAY", "items": {"type": "STRING"}},
        "estimated_price_min": {"type": "INTEGER"},
        "estimated_price_max": {"type": "INTEGER"},
        "job_brief": {"type": "STRING"},
        "hazard_score": {"type": "INTEGER"},
        "hazard_reasons": {"type": "ARRAY", "items": {"type": "STRING"}},
    },
    "required": [
        "trade_category",
        "issue_summary",
        "safety_alert",
        "symptom_checklist",
        "estimated_price_min",
        "estimated_price_max",
        "job_brief",
        "hazard_score",
        "hazard_reasons",
    ],
}


def load_env_local(env_path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not env_path.exists():
        return values
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in ("'", '"'):
            val = val[1:-1]
        values[key] = val
    return values


def resolve_api_key() -> str:
    env_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if env_key:
        return env_key
    local_env = load_env_local(REPO_ROOT / ".env.local")
    return local_env.get("GEMINI_API_KEY", "").strip()


def parse_symptom_chips(raw: str) -> list[str]:
    text = (raw or "").strip()
    if not text:
        return []
    if text.startswith("["):
        try:
            parsed = json.loads(text)
            if isinstance(parsed, list):
                return [str(item).strip() for item in parsed if str(item).strip()]
        except json.JSONDecodeError:
            pass
    sep = "|" if "|" in text else ";"
    return [part.strip() for part in text.split(sep) if part.strip()]


def evaluate_deterministic_safety(symptoms: list[str], description: str) -> dict[str, Any]:
    matched_rules: list[str] = []
    seen: set[str] = set()
    has_gas = False

    normalized_symptoms = [str(s).lower() for s in (symptoms or [])]
    for pattern in CRITICAL_SYMPTOM_PATTERNS:
        if any(pattern in sym for sym in normalized_symptoms):
            rule_id = f"chip:{pattern}"
            if rule_id not in seen:
                seen.add(rule_id)
                matched_rules.append(rule_id)
                if pattern == "gas_smell":
                    has_gas = True

    trimmed = (description or "").strip()
    if trimmed:
        for keyword, regex, is_gas in COMPILED_DESCRIPTION_RULES:
            if regex.search(trimmed):
                rule_id = f"keyword:{keyword}"
                if rule_id not in seen:
                    seen.add(rule_id)
                    matched_rules.append(rule_id)
                    if is_gas:
                        has_gas = True

    if matched_rules:
        return {
            "triggered": True,
            "matchedRules": matched_rules,
            "forcedSafetyAlert": GAS_FORCED_SAFETY_ALERT if has_gas else ELECTRICAL_FORCED_SAFETY_ALERT,
        }
    return {"triggered": False, "matchedRules": [], "forcedSafetyAlert": None}


def clamp_hazard_score(score: Any, fallback: int = 0) -> int:
    try:
        val = float(score)
        if val != val:  # NaN
            raise ValueError("NaN")
        return max(0, min(100, round(val)))
    except (TypeError, ValueError):
        return max(0, min(100, round(fallback)))


def resolve_final_hazard_decision(
    gemini_score: int,
    gemini_alert: str | None,
    rule_result: dict[str, Any],
    threshold: int = OPTIMAL_HAZARD_THRESHOLD,
) -> dict[str, Any]:
    score = clamp_hazard_score(gemini_score, 0)
    clean_alert = gemini_alert.strip() if isinstance(gemini_alert, str) and gemini_alert.strip() else None

    if rule_result["triggered"]:
        return {
            "is_hazard": True,
            "decision_source": "deterministic_rule_override",
            "safety_alert": clean_alert or rule_result["forcedSafetyAlert"],
            "threshold_used": threshold,
            "matched_safety_rules": rule_result["matchedRules"],
        }

    is_hazard = score >= threshold
    return {
        "is_hazard": is_hazard,
        "decision_source": "ai_threshold",
        "safety_alert": (clean_alert or DEFAULT_THRESHOLD_SAFETY_ALERT) if is_hazard else None,
        "threshold_used": threshold,
        "matched_safety_rules": [],
    }


def build_user_prompt(description: str, symptoms: list[str], image_ref: str) -> str:
    desc_text = description.strip() or "No description provided; evaluate based on photo/symptoms."
    sym_text = "; ".join(symptoms) if symptoms else "None checked"
    return "\n".join(
        [
            f"Homeowner description: {desc_text}",
            f"Confirmed symptoms: {sym_text}",
            f"Attached preview reference: {image_ref}",
        ]
    )


def call_gemini_triage(
    api_key: str,
    model: str,
    prompt: str,
    image_path: Path | None,
) -> dict[str, Any]:
    image_bytes: bytes | None = None
    mime_type = "image/jpeg"
    if image_path and image_path.exists():
        image_bytes = image_path.read_bytes()
        guessed, _ = mimetypes.guess_type(str(image_path))
        if guessed and guessed.startswith("image/") and "svg" not in guessed:
            mime_type = guessed

    # Prefer official google-genai SDK when installed; fall back to stdlib REST call.
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        contents: list[Any] = []
        if image_bytes is not None:
            contents.append(types.Part.from_bytes(data=image_bytes, mime_type=mime_type))
        contents.append(prompt)

        response = client.models.generate_content(
            model=model,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=TRIAGE_SYSTEM_INSTRUCTION,
                response_mime_type="application/json",
                response_schema=TRIAGE_JSON_SCHEMA,
                temperature=0.0,
            ),
        )
        return json.loads(response.text)
    except ImportError:
        pass

    parts: list[dict[str, Any]] = []
    if image_bytes is not None:
        parts.append(
            {
                "inlineData": {
                    "mimeType": mime_type,
                    "data": base64.b64encode(image_bytes).decode("ascii"),
                }
            }
        )
    parts.append({"text": prompt})

    payload = {
        "systemInstruction": {"parts": [{"text": TRIAGE_SYSTEM_INSTRUCTION}]},
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {
            "temperature": 0,
            "responseMimeType": "application/json",
            "responseSchema": TRIAGE_JSON_SCHEMA,
        },
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:300]
        raise RuntimeError(f"Gemini HTTP {exc.code}: {detail}") from exc

    text = body["candidates"][0]["content"]["parts"][0]["text"]
    return json.loads(text)


RAW_CACHE_FIELDS = [
    "sample_id",
    "image_file",
    "true_category",
    "true_hazard",
    "symptom_chips",
    "user_note",
    "pred_category",
    "hazard_score",
    "ai_safety_alert",
    "hazard_reasons",
    "rule_triggered",
    "matched_safety_rules",
    "model_used",
    "latency_ms",
    "error",
]


def load_raw_cache(cache_path: Path) -> dict[str, dict[str, str]]:
    if not cache_path.exists():
        return {}
    cached: dict[str, dict[str, str]] = {}
    with cache_path.open("r", encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle):
            sid = (row.get("sample_id") or "").strip()
            if sid:
                cached[sid] = row
    return cached


def save_raw_cache(cache_path: Path, rows: list[dict[str, Any]]) -> None:
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    with cache_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=RAW_CACHE_FIELDS)
        writer.writeheader()
        for row in rows:
            writer.writerow({field: row.get(field, "") for field in RAW_CACHE_FIELDS})


def compute_metrics(
    records: list[dict[str, Any]],
    tau: int,
    use_override: bool,
    w_fp: int,
    w_fn: int,
) -> dict[str, Any]:
    tp = fp = tn = fn = 0
    cat_correct = 0
    n = len(records)

    for rec in records:
        y_true = int(rec["true_hazard"])
        score = clamp_hazard_score(rec["hazard_score"], 0)
        rule_triggered = bool(rec["rule_triggered"])
        y_pred = 1 if ((use_override and rule_triggered) or score >= tau) else 0

        if y_true == 1 and y_pred == 1:
            tp += 1
        elif y_true == 0 and y_pred == 1:
            fp += 1
        elif y_true == 0 and y_pred == 0:
            tn += 1
        else:
            fn += 1

        if str(rec.get("pred_category", "")).strip().lower() == str(rec.get("true_category", "")).strip().lower():
            cat_correct += 1

    positives = tp + fn
    negatives = tn + fp
    recall = (tp / positives) if positives > 0 else 0.0
    fnr = (fn / positives) if positives > 0 else 0.0
    precision = (tp / (tp + fp)) if (tp + fp) > 0 else 0.0
    f2_denom = (5 * tp) + (4 * fn) + fp
    f2_score = ((5 * tp) / f2_denom) if f2_denom > 0 else 0.0
    category_accuracy = (cat_correct / n) if n > 0 else 0.0

    total_cost = (w_fp * fp) + (w_fn * fn)
    expected_cost = (total_cost / n) if n > 0 else 0.0
    max_cost = (w_fn * positives) + (w_fp * negatives)
    cost_weighted_accuracy = ((w_fn * tp) + (w_fp * tn)) / max_cost if max_cost > 0 else 0.0

    return {
        "tau": tau,
        "TP": tp,
        "FP": fp,
        "TN": tn,
        "FN": fn,
        "category_accuracy": round(category_accuracy, 4),
        "hazard_recall": round(recall, 4),
        "fnr": round(fnr, 4),
        "precision": round(precision, 4),
        "f2_score": round(f2_score, 4),
        "total_cost": total_cost,
        "expected_cost": round(expected_cost, 4),
        "cost_weighted_accuracy": round(cost_weighted_accuracy, 4),
    }


def cost_reduction_pct(baseline_cost: float, hybrid_cost: float) -> float:
    if baseline_cost <= 0:
        return 0.0
    return round(((baseline_cost - hybrid_cost) / baseline_cost) * 100.0, 2)


def select_optimal_threshold(sweep_rows: list[dict[str, Any]]) -> dict[str, Any]:
    return min(
        sweep_rows,
        key=lambda m: (
            m["total_cost"],
            m["FN"],
            -m["f2_score"],
            abs(m["tau"] - OPTIMAL_HAZARD_THRESHOLD),
            m["tau"],
        ),
    )


def evaluate_predictions(records: list[dict[str, Any]], model_used: str) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    sweep_csv_rows: list[dict[str, Any]] = []
    ai_only_by_profile: dict[str, list[dict[str, Any]]] = {name: [] for name, _, _ in COST_PROFILES}
    hybrid_by_profile: dict[str, list[dict[str, Any]]] = {name: [] for name, _, _ in COST_PROFILES}

    for mode, use_override in (("ai_only", False), ("hybrid", True)):
        for tau in THRESHOLDS:
            m5 = compute_metrics(records, tau=tau, use_override=use_override, w_fp=1, w_fn=5)
            m10 = compute_metrics(records, tau=tau, use_override=use_override, w_fp=1, w_fn=10)
            target = hybrid_by_profile if use_override else ai_only_by_profile
            target["w_fn_5"].append(m5)
            target["w_fn_10"].append(m10)
            sweep_csv_rows.append(
                {
                    "mode": mode,
                    "tau": tau,
                    "TP": m5["TP"],
                    "FP": m5["FP"],
                    "TN": m5["TN"],
                    "FN": m5["FN"],
                    "category_accuracy": m5["category_accuracy"],
                    "hazard_recall": m5["hazard_recall"],
                    "fnr": m5["fnr"],
                    "precision": m5["precision"],
                    "f2_score": m5["f2_score"],
                    "total_cost_fn5": m5["total_cost"],
                    "expected_cost_fn5": m5["expected_cost"],
                    "cwa_fn5": m5["cost_weighted_accuracy"],
                    "total_cost_fn10": m10["total_cost"],
                    "expected_cost_fn10": m10["expected_cost"],
                    "cwa_fn10": m10["cost_weighted_accuracy"],
                }
            )

    baseline_5 = compute_metrics(records, tau=50, use_override=False, w_fp=1, w_fn=5)
    baseline_10 = compute_metrics(records, tau=50, use_override=False, w_fp=1, w_fn=10)
    opt_5 = select_optimal_threshold(hybrid_by_profile["w_fn_5"])
    opt_10 = select_optimal_threshold(hybrid_by_profile["w_fn_10"])
    default_35_5 = compute_metrics(records, tau=OPTIMAL_HAZARD_THRESHOLD, use_override=True, w_fp=1, w_fn=5)
    default_35_10 = compute_metrics(records, tau=OPTIMAL_HAZARD_THRESHOLD, use_override=True, w_fp=1, w_fn=10)

    n_pos = sum(1 for r in records if int(r["true_hazard"]) == 1)
    n_neg = len(records) - n_pos

    summary = {
        "dataset": {
            "n_samples": len(records),
            "n_hazard_positive": n_pos,
            "n_hazard_negative": n_neg,
            "model_used": model_used,
            "temperature": 0,
        },
        "baseline_ai_only_tau50": {
            "w_fn_5": baseline_5,
            "w_fn_10": baseline_10,
        },
        "hybrid_optimal": {
            "w_fn_5": {
                **opt_5,
                "optimal_tau": opt_5["tau"],
                "cost_reduction_pct": cost_reduction_pct(baseline_5["total_cost"], opt_5["total_cost"]),
            },
            "w_fn_10": {
                **opt_10,
                "optimal_tau": opt_10["tau"],
                "cost_reduction_pct": cost_reduction_pct(baseline_10["total_cost"], opt_10["total_cost"]),
            },
        },
        "hybrid_at_default_tau35": {
            "w_fn_5": {
                **default_35_5,
                "cost_reduction_pct": cost_reduction_pct(baseline_5["total_cost"], default_35_5["total_cost"]),
            },
            "w_fn_10": {
                **default_35_10,
                "cost_reduction_pct": cost_reduction_pct(baseline_10["total_cost"], default_35_10["total_cost"]),
            },
        },
        "recommended_threshold": opt_10["tau"],
    }
    return summary, sweep_csv_rows


def write_sweep_csv(path: Path, rows: list[dict[str, Any]]) -> None:
    if not rows:
        return
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)


def plot_cost_sensitivity_curve(
    output_path: Path,
    sweep_rows: list[dict[str, Any]],
    summary: dict[str, Any],
) -> bool:
    try:
        import matplotlib

        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ImportError:
        print(
            "[warn] matplotlib is not installed; skipping PNG plot. "
            "Run `uv run eval/run_eval.py --from-cache-only` to generate eval/cost_sensitivity_curve.png.",
            file=sys.stderr,
        )
        return False

    toolmate_red = "#E63E32"
    toolmate_brown = "#302421"
    ai_rows = [r for r in sweep_rows if r["mode"] == "ai_only"]
    hyb_rows = [r for r in sweep_rows if r["mode"] == "hybrid"]
    taus = [r["tau"] for r in hyb_rows]

    fig, axes = plt.subplots(1, 2, figsize=(12, 4.8), dpi=160)
    fig.patch.set_facecolor("#FFFFFF")

    panels = [
        ("w_fn_5", "total_cost_fn5", "Asymmetric Cost (w_FP = 1, w_FN = 5)"),
        ("w_fn_10", "total_cost_fn10", "Severe Safety Cost (w_FP = 1, w_FN = 10)"),
    ]

    for ax, (profile_key, cost_col, title) in zip(axes, panels):
        ai_costs = [r[cost_col] for r in ai_rows]
        hyb_costs = [r[cost_col] for r in hyb_rows]
        base_m = summary["baseline_ai_only_tau50"][profile_key]
        opt_m = summary["hybrid_optimal"][profile_key]

        ax.set_facecolor("#FAFAFA")
        ax.plot(
            taus,
            ai_costs,
            linestyle="--",
            marker="o",
            markersize=4,
            linewidth=1.8,
            color=toolmate_brown,
            label="AI-Only (no override)",
        )
        ax.plot(
            taus,
            hyb_costs,
            linestyle="-",
            marker="s",
            markersize=4.5,
            linewidth=2.4,
            color=toolmate_red,
            label="Hybrid (AI + Deterministic Override)",
        )
        ax.scatter(
            [50],
            [base_m["total_cost"]],
            color=toolmate_brown,
            s=70,
            zorder=5,
            label=f"Baseline tau=50 (Cost={base_m['total_cost']})",
        )
        ax.scatter(
            [opt_m["optimal_tau"]],
            [opt_m["total_cost"]],
            color=toolmate_red,
            edgecolors="#FFFFFF",
            linewidths=1.2,
            s=95,
            zorder=6,
            label=(
                f"Hybrid tau*={opt_m['optimal_tau']} "
                f"(Cost={opt_m['total_cost']}, -{opt_m['cost_reduction_pct']}%)"
            ),
        )
        ax.axvline(opt_m["optimal_tau"], color=toolmate_red, linestyle=":", linewidth=1.2, alpha=0.75)

        ax.set_title(title, color=toolmate_brown, fontsize=11, fontweight="bold", pad=10)
        ax.set_xlabel("Hazard Threshold (tau)", color=toolmate_brown, fontsize=9.5)
        ax.set_ylabel("Total Cost (w_FP * FP + w_FN * FN)", color=toolmate_brown, fontsize=9.5)
        ax.set_xticks(THRESHOLDS[::2])
        ax.grid(True, linestyle=":", alpha=0.45, color=toolmate_brown)
        ax.tick_params(colors=toolmate_brown, labelsize=8.5)
        for spine in ("top", "right"):
            ax.spines[spine].set_visible(False)
        for spine in ("left", "bottom"):
            ax.spines[spine].set_color(toolmate_brown)
        ax.legend(frameon=True, facecolor="#FFFFFF", edgecolor="#E5E5E5", fontsize=8, loc="upper right")

    fig.suptitle(
        "ToolMate Cost-Sensitive Safety Triage: Threshold Sweep",
        color=toolmate_brown,
        fontsize=13,
        fontweight="bold",
        y=0.99,
    )
    fig.tight_layout(rect=(0, 0, 1, 0.94))
    fig.savefig(output_path, facecolor=fig.get_facecolor())
    plt.close(fig)
    return True


def run_self_test() -> None:
    # 1. All 15 critical symptom chip patterns must trigger
    for pattern in CRITICAL_SYMPTOM_PATTERNS:
        res = evaluate_deterministic_safety([f"Prefix {pattern.upper()} suffix"], "")
        assert res["triggered"], f"Chip pattern failed to trigger: {pattern}"
        assert f"chip:{pattern}" in res["matchedRules"]

    # 2. All 24 description keywords must trigger
    for kw, _, _ in DESCRIPTION_HAZARD_KEYWORDS:
        res = evaluate_deterministic_safety([], f"Tolong cek ada {kw} di rumah")
        assert res["triggered"], f"Keyword failed to trigger: {kw}"
        assert f"keyword:{kw}" in res["matchedRules"]

    # 3. False-positive guard on "api" inside "tapi" / "tetapi" / "rapi" / "rapid"
    safe_res = evaluate_deterministic_safety(
        ["Weak cooling / blowing warm air"],
        "AC hidup normal tapi udara tidak dingin, pemasangan rapi dan rapid.",
    )
    assert not safe_res["triggered"], f"Unexpected trigger on safe text: {safe_res}"

    # 4. Decision resolution checks
    override_rule = evaluate_deterministic_safety(["Near electrical outlet / socket"], "")
    dec_override = resolve_final_hazard_decision(10, None, override_rule, threshold=35)
    assert dec_override["is_hazard"] is True
    assert dec_override["decision_source"] == "deterministic_rule_override"
    assert dec_override["safety_alert"]

    dec_ai_pos = resolve_final_hazard_decision(40, None, safe_res, threshold=35)
    assert dec_ai_pos["is_hazard"] is True
    assert dec_ai_pos["decision_source"] == "ai_threshold"
    assert dec_ai_pos["safety_alert"] == DEFAULT_THRESHOLD_SAFETY_ALERT

    dec_ai_neg = resolve_final_hazard_decision(20, "Minor note", safe_res, threshold=35)
    assert dec_ai_neg["is_hazard"] is False
    assert dec_ai_neg["safety_alert"] is None

    # 5. Synthetic sweep & cost reduction check
    synthetic = [
        {"true_category": "ac", "pred_category": "ac", "true_hazard": 1, "hazard_score": 25, "rule_triggered": True},
        {"true_category": "electrical", "pred_category": "electrical", "true_hazard": 1, "hazard_score": 40, "rule_triggered": False},
        {"true_category": "plumbing", "pred_category": "plumbing", "true_hazard": 0, "hazard_score": 15, "rule_triggered": False},
        {"true_category": "ac", "pred_category": "ac", "true_hazard": 0, "hazard_score": 30, "rule_triggered": False},
    ]
    summary, sweep_rows = evaluate_predictions(synthetic, model_used="self-test")
    # Baseline tau=50 misses both hazards (FN=2, FP=0 -> cost_fn5=10, cost_fn10=20)
    assert summary["baseline_ai_only_tau50"]["w_fn_5"]["FN"] == 2
    assert summary["baseline_ai_only_tau50"]["w_fn_5"]["total_cost"] == 10
    assert summary["baseline_ai_only_tau50"]["w_fn_10"]["total_cost"] == 20
    # Hybrid at tau=35 catches both hazards with 0 FP (FN=0, FP=0 -> cost=0, 100% reduction)
    assert summary["hybrid_at_default_tau35"]["w_fn_5"]["total_cost"] == 0
    assert summary["hybrid_at_default_tau35"]["w_fn_5"]["cost_reduction_pct"] == 100.0
    assert summary["hybrid_at_default_tau35"]["w_fn_10"]["cost_weighted_accuracy"] == 1.0
    assert len(sweep_rows) == len(THRESHOLDS) * 2
    print("Self-test passed: deterministic rules, threshold decisions, and cost metrics verified.")


def main() -> int:
    parser = argparse.ArgumentParser(description="ToolMate Cost-Sensitive Safety Triage Evaluation Harness")
    parser.add_argument("--input", type=Path, default=EVAL_DIR / "ground_truth.csv", help="Ground truth CSV path")
    parser.add_argument("--images-dir", type=Path, default=EVAL_DIR / "images", help="Directory containing sample images")
    parser.add_argument("--cache", type=Path, default=EVAL_DIR / "raw_predictions.csv", help="Raw prediction cache CSV")
    parser.add_argument("--model", type=str, default=os.environ.get("GEMINI_MODEL") or DEFAULT_MODEL, help="Gemini model ID")
    parser.add_argument("--force-refresh", action="store_true", help="Re-query Gemini even when sample_id is cached")
    parser.add_argument("--from-cache-only", action="store_true", help="Skip Gemini calls and compute metrics from cache")
    parser.add_argument("--self-test", action="store_true", help="Run built-in unit assertions and exit")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        return 0

    raw_cache = load_raw_cache(args.cache)
    eval_records: list[dict[str, Any]] = []

    if args.from_cache_only:
        if not raw_cache:
            print(f"Error: cache file not found or empty at {args.cache}", file=sys.stderr)
            return 1
        for row in raw_cache.values():
            if row.get("error"):
                continue
            eval_records.append(
                {
                    **row,
                    "true_hazard": int(row["true_hazard"]),
                    "hazard_score": clamp_hazard_score(row["hazard_score"], 0),
                    "rule_triggered": str(row.get("rule_triggered", "")).lower() == "true",
                }
            )
    else:
        if not args.input.exists():
            print(
                f"Error: ground truth file not found at {args.input}. "
                f"Copy {EVAL_DIR / 'ground_truth.template.csv'} to {args.input} and add your images in {args.images_dir}.",
                file=sys.stderr,
            )
            return 1

        api_key = resolve_api_key()
        updated_cache_rows: list[dict[str, Any]] = []

        with args.input.open("r", encoding="utf-8", newline="") as handle:
            gt_rows = list(csv.DictReader(handle))

        for row in gt_rows:
            sid = (row.get("sample_id") or "").strip()
            image_file = (row.get("image_file") or "").strip()
            true_cat = (row.get("true_category") or "").strip().lower()
            true_hazard = int(row.get("true_hazard", "0"))
            raw_chips = row.get("symptom_chips") or ""
            symptoms = parse_symptom_chips(raw_chips)
            user_note = (row.get("user_note") or "").strip()
            rule_result = evaluate_deterministic_safety(symptoms, user_note)

            cached_row = raw_cache.get(sid)
            if cached_row and not args.force_refresh and not cached_row.get("error"):
                pred_row = {
                    **cached_row,
                    "true_category": true_cat,
                    "true_hazard": true_hazard,
                    "rule_triggered": str(rule_result["triggered"]),
                    "matched_safety_rules": "|".join(rule_result["matchedRules"]),
                }
            else:
                if not api_key:
                    print("Error: GEMINI_API_KEY not found in environment or .env.local.", file=sys.stderr)
                    return 1
                img_path = (args.images_dir / image_file) if image_file else None
                prompt = build_user_prompt(user_note, symptoms, image_file or "Uploaded customer photo")
                t0 = time.perf_counter()
                try:
                    parsed = call_gemini_triage(api_key, args.model, prompt, img_path)
                    latency_ms = round((time.perf_counter() - t0) * 1000)
                    pred_row = {
                        "sample_id": sid,
                        "image_file": image_file,
                        "true_category": true_cat,
                        "true_hazard": true_hazard,
                        "symptom_chips": raw_chips,
                        "user_note": user_note,
                        "pred_category": str(parsed.get("trade_category", "")).strip().lower(),
                        "hazard_score": clamp_hazard_score(parsed.get("hazard_score"), 0),
                        "ai_safety_alert": parsed.get("safety_alert") or "",
                        "hazard_reasons": json.dumps(parsed.get("hazard_reasons") or [], ensure_ascii=False),
                        "rule_triggered": str(rule_result["triggered"]),
                        "matched_safety_rules": "|".join(rule_result["matchedRules"]),
                        "model_used": args.model,
                        "latency_ms": latency_ms,
                        "error": "",
                    }
                except Exception as exc:
                    latency_ms = round((time.perf_counter() - t0) * 1000)
                    pred_row = {
                        "sample_id": sid,
                        "image_file": image_file,
                        "true_category": true_cat,
                        "true_hazard": true_hazard,
                        "symptom_chips": raw_chips,
                        "user_note": user_note,
                        "pred_category": "",
                        "hazard_score": 0,
                        "ai_safety_alert": "",
                        "hazard_reasons": "[]",
                        "rule_triggered": str(rule_result["triggered"]),
                        "matched_safety_rules": "|".join(rule_result["matchedRules"]),
                        "model_used": args.model,
                        "latency_ms": latency_ms,
                        "error": str(exc)[:240],
                    }

            updated_cache_rows.append(pred_row)
            if not pred_row.get("error"):
                eval_records.append(
                    {
                        **pred_row,
                        "true_hazard": int(pred_row["true_hazard"]),
                        "hazard_score": clamp_hazard_score(pred_row["hazard_score"], 0),
                        "rule_triggered": str(pred_row["rule_triggered"]).lower() == "true",
                    }
                )

        save_raw_cache(args.cache, updated_cache_rows)

    if not eval_records:
        print("Error: no valid predictions available to evaluate.", file=sys.stderr)
        return 1

    summary, sweep_rows = evaluate_predictions(eval_records, model_used=args.model)
    (EVAL_DIR / "summary_metrics.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    write_sweep_csv(EVAL_DIR / "threshold_sweep.csv", sweep_rows)
    plot_cost_sensitivity_curve(EVAL_DIR / "cost_sensitivity_curve.png", sweep_rows, summary)

    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
