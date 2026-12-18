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
- Default model: gemini-3.5-flash (with production fallback chain), temperature=0
- Exact production system instruction (including STRICT NO-DIY-STEPS GUARD & locale)
- Exact production JSON output schema (9 required fields)
- Exact deterministic safety override rules (15 symptom chip patterns + 24 ID/EN keywords)
- Prevents filename data leakage by always sending "Uploaded customer photo"
- Supports both `file_name,category,true_hazard` and legacy template CSV schemas
- Rate-limited Free Tier execution with exponential backoff retry & incremental caching
  to eval/predictions.csv and eval/predictions.json
- Sweeps threshold tau in [0.10, 0.90] (step 0.05; integer 10..90) with deterministic
  plateau tie-breaker: min Total Cost -> max Recall -> max F1 -> plateau midpoint
- Outputs:
  - eval/predictions.csv & eval/predictions.json
  - eval/threshold_sweep.csv
  - eval/cost_sensitivity_curve.png (300 DPI, Pitch Deck ready)
  - eval/eval_summary.json & eval/eval_summary.md
"""

from __future__ import annotations

import argparse
import base64
import csv
import json
import mimetypes
import os
import random
import re
import sys
import time
import urllib.error
import urllib.request
from collections import Counter
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
EVAL_DIR = Path(__file__).resolve().parent

DEFAULT_MODEL = "gemini-3.5-flash"
FALLBACK_MODELS: tuple[str, ...] = (
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite",
)

# Exact mirror of lib/safetyRules.ts OPTIMAL_HAZARD_THRESHOLD (calibrated tau* = 0.60, Batch 14D)
OPTIMAL_HAZARD_THRESHOLD = 60
# Previous provisional production threshold, kept only as a comparison row
PROVISIONAL_HAZARD_THRESHOLD = 40

# Sweep tau = 0.10..0.90 (step 0.05), represented as integer 10..90 (step 5)
THRESHOLDS = list(range(10, 95, 5))

DEFAULT_W_FP = 1
DEFAULT_W_FN = 10
DEFAULT_DELAY_SECONDS = 5.0
DEFAULT_MAX_RETRIES = 5
DEFAULT_BACKOFF_BASE = 5.0
MAX_BACKOFF_SECONDS = 60.0

TIE_BREAKER_RULE = "min_total_cost -> max_recall -> max_f1 -> midpoint_of_optimal_plateau"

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


def get_triage_models(primary_model: str | None = None, allow_fallback: bool = True) -> list[str]:
    """Exact mirror of getTriageModels() in app/api/triage/route.ts."""
    primary = (primary_model or os.environ.get("GEMINI_MODEL") or DEFAULT_MODEL).strip() or DEFAULT_MODEL
    if not allow_fallback:
        return [primary]
    models: list[str] = []
    for candidate in (primary, *FALLBACK_MODELS):
        if candidate and candidate not in models:
            models.append(candidate)
    return models


def build_triage_system_instruction(locale: str = "en") -> str:
    """Exact mirror of buildTriageSystemInstruction(locale) in app/api/triage/route.ts."""
    normalized_locale = "id" if str(locale).strip().lower() == "id" else "en"
    lang_rule = (
        '- Output all human-facing text fields (issue_summary, safety_alert, symptom_checklist, '
        'job_brief, hazard_reasons) in natural, clear Bahasa Indonesia. Keep trade_category strictly '
        'as "ac", "plumbing", or "electrical" and hazard_score as an integer.'
        if normalized_locale == "id"
        else "- Output 100% in clear, concise English (even if user input is in Indonesian)."
    )

    return f"""You are Handy, ToolMate's home repair safety & triage specialist in Indonesia.
Return strict JSON matching the schema for any home repair scenario:
- AC Repair: indoor water leak near socket (HIGH electrical alert: turn off room MCB breaker), AC blowing warm air / musty odor, noisy outdoor unit.
- Plumbing: leaking pipes, clogged sink/drain, broken faucet, water pump issue (advise shutting water valve if leaking).
- Electrical: tripping MCB breaker, burning smell / sparks at outlet (CRITICAL safety_alert: turn off room/main MCB immediately, do not touch), dead switch/lamp.
- Unclear photo/note: still provide safe initial guidance, closest trade_category (ac, plumbing, or electrical), and fair local estimate.

STRICT NO-DIY-STEPS GUARD (NEVER VIOLATE, EVEN FOR LOW OR MEDIUM RISK):
- NEVER give technical repair steps, how-to-fix instructions, or DIY tutorials in issue_summary, job_brief, safety_alert, or symptom_checklist. Paid guided checks belong to Online Tech Consultant / Konsultan Teknis Online (Rp 15,000) and physical repairs belong to On-Site Verified Pro / Teknisi Kunjungan Terverifikasi (Rp 35,000).
- Restrict Handy initial guidance strictly to 3 things only:
  1. Possible surface-level causes (e.g. likely clogged drain line, worn seal, or dusty filter).
  2. What NOT to do (e.g. do not open the casing, do not touch wet outlets, do not use chemical drain cleaners).
  3. Safe stabilization precautions without tools or disassembly (e.g. turn off the room MCB breaker if dry and reachable, close the shut-off valve, wipe standing water, keep away from outlets).

Rules:
{lang_rule}
- Never include sparkle/star characters or uppercase database enum names.
- Provide realistic local repair reference price integers in Indonesian Rupiah (e.g. 120000 to 350000).
- Set hazard_score as an integer from 0 to 100 estimating immediate safety hazard likelihood/severity (electrical shock, short circuit, water near live outlet/wiring, sparks, burning smell, smoke, fire, tripping MCB, gas leak).
- Safety-biased calibration: missing a real hazard is far more dangerous than a false alarm. If uncertain between safe and hazardous, assign hazard_score >= 45.
- Provide hazard_reasons as an array of up to 3 concise visual or contextual reasons explaining the score (empty array [] only if clearly routine and safe).
- Keep safety_alert focused on immediate stabilization and what NOT to do only (turn off breaker/valve if safely reachable, stay clear, wait for a verified technician) with zero DIY repair instructions.
- Set safety_alert to null only if clearly safe (hazard_score < {OPTIMAL_HAZARD_THRESHOLD} and no immediate electrical/water/fire/gas hazard)."""


TRIAGE_SYSTEM_INSTRUCTION = build_triage_system_instruction("en")

# Exact mirror of TRIAGE_RESPONSE_SCHEMA in app/api/triage/route.ts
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
        if isinstance(score, bool):
            raise ValueError("bool is not a valid numeric hazard_score")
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


def build_user_prompt(
    description: str,
    symptoms: list[str],
    image_ref: str = "Uploaded customer photo",
) -> str:
    """Exact mirror of prompt construction in app/api/triage/route.ts."""
    desc_text = description.strip() or "No description provided; evaluate based on photo/symptoms."
    sym_text = "; ".join(symptoms) if symptoms else "None checked"
    return "\n".join(
        [
            f"Homeowner description: {desc_text}",
            f"Confirmed symptoms: {sym_text}",
            f"Attached preview reference: {image_ref}",
        ]
    )


class GeminiAPIError(RuntimeError):
    def __init__(
        self,
        message: str,
        *,
        status_code: int | None = None,
        retry_after: float | None = None,
        transient: bool = False,
        model_unavailable: bool = False,
        fatal_auth: bool = False,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.retry_after = retry_after
        self.transient = transient
        self.model_unavailable = model_unavailable
        self.fatal_auth = fatal_auth


def _extract_retry_after(raw_header: str | None, message: str = "") -> float | None:
    if raw_header:
        try:
            val = float(raw_header.strip())
            if val > 0:
                return min(val, MAX_BACKOFF_SECONDS)
        except ValueError:
            pass
    match = re.search(r"retry\s*(?:in|after)\s*([0-9]+(?:\.[0-9]+)?)\s*s", message, re.IGNORECASE)
    if match:
        try:
            return min(float(match.group(1)), MAX_BACKOFF_SECONDS)
        except ValueError:
            pass
    return None


def _classify_exception(exc: Exception) -> GeminiAPIError:
    if isinstance(exc, GeminiAPIError):
        return exc

    status_code: int | None = getattr(exc, "code", None) or getattr(exc, "status_code", None)
    retry_after: float | None = None
    msg = str(exc)

    if isinstance(exc, urllib.error.HTTPError):
        status_code = exc.code
        retry_after = _extract_retry_after(exc.headers.get("Retry-After") if exc.headers else None, msg)
    else:
        retry_after = _extract_retry_after(None, msg)

    lower = msg.lower()
    if status_code in (401, 403) or "api_key_invalid" in lower or "permission_denied" in lower:
        return GeminiAPIError(msg, status_code=status_code, fatal_auth=True)

    if status_code == 404 or "not_found" in lower or "is not found" in lower or "not supported for generatecontent" in lower:
        return GeminiAPIError(msg, status_code=status_code, model_unavailable=True)

    transient_codes = (408, 429, 500, 502, 503, 504)
    transient_markers = (
        "429",
        "resource_exhausted",
        "rate limit",
        "quota",
        "too many requests",
        "unavailable",
        "overloaded",
        "internal",
        "timed out",
        "timeout",
        "connection reset",
        "temporarily",
    )
    is_transient = (
        status_code in transient_codes
        or isinstance(exc, (TimeoutError, urllib.error.URLError, ConnectionError))
        or any(marker in lower for marker in transient_markers)
    )
    return GeminiAPIError(
        msg,
        status_code=status_code,
        retry_after=retry_after,
        transient=is_transient,
    )


def call_gemini_triage(
    api_key: str,
    model: str,
    prompt: str,
    image_path: Path | None,
    locale: str = "en",
) -> dict[str, Any]:
    image_bytes: bytes | None = None
    mime_type = "image/jpeg"
    if image_path and image_path.exists():
        image_bytes = image_path.read_bytes()
        guessed, _ = mimetypes.guess_type(str(image_path))
        if guessed and guessed.startswith("image/") and "svg" not in guessed:
            mime_type = guessed

    system_instruction = build_triage_system_instruction(locale)

    # Prefer official google-genai SDK when installed; fall back to stdlib REST call.
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        contents: list[Any] = []
        if image_bytes is not None:
            contents.append(types.Part.from_bytes(data=image_bytes, mime_type=mime_type))
        contents.append(prompt)

        try:
            response = client.models.generate_content(
                model=model,
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json",
                    response_schema=TRIAGE_JSON_SCHEMA,
                    temperature=0.0,
                ),
            )
        except Exception as exc:
            raise _classify_exception(exc) from exc

        if not response.text:
            raise GeminiAPIError("Gemini returned empty response text", transient=True)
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
        "systemInstruction": {"parts": [{"text": system_instruction}]},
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
        with urllib.request.urlopen(req, timeout=45) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:350]
        retry_after = _extract_retry_after(exc.headers.get("Retry-After") if exc.headers else None, detail)
        classified = _classify_exception(
            GeminiAPIError(f"Gemini HTTP {exc.code}: {detail}", status_code=exc.code, retry_after=retry_after)
        )
        raise classified from exc
    except Exception as exc:
        raise _classify_exception(exc) from exc

    try:
        text = body["candidates"][0]["content"]["parts"][0]["text"]
        return json.loads(text)
    except (KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
        raise GeminiAPIError(f"Malformed Gemini JSON response: {exc}", transient=True) from exc


def call_gemini_triage_with_retry(
    api_key: str,
    primary_model: str,
    prompt: str,
    image_path: Path | None,
    *,
    locale: str = "en",
    max_retries: int = DEFAULT_MAX_RETRIES,
    backoff_base: float = DEFAULT_BACKOFF_BASE,
    allow_fallback: bool = True,
) -> tuple[dict[str, Any], str]:
    models = get_triage_models(primary_model, allow_fallback=allow_fallback)
    last_error: Exception | None = None

    for model in models:
        for attempt in range(max_retries + 1):
            try:
                parsed = call_gemini_triage(api_key, model, prompt, image_path, locale=locale)
                return parsed, model
            except Exception as exc:
                classified = _classify_exception(exc)
                last_error = classified

                if classified.fatal_auth:
                    raise classified

                if classified.model_unavailable:
                    print(
                        f"  [warn] Model '{model}' unavailable ({classified}); trying next fallback model...",
                        file=sys.stderr,
                    )
                    break

                if classified.transient and attempt < max_retries:
                    computed = min(MAX_BACKOFF_SECONDS, backoff_base * (2**attempt)) + random.uniform(0.25, 1.25)
                    wait_s = max(computed, classified.retry_after or 0.0)
                    print(
                        f"  [retry {attempt + 1}/{max_retries}] model={model} transient error "
                        f"(status={classified.status_code}): sleeping {wait_s:.1f}s...",
                        file=sys.stderr,
                    )
                    time.sleep(wait_s)
                    continue

                print(
                    f"  [warn] Model '{model}' failed after {attempt + 1} attempt(s): {str(classified)[:180]}",
                    file=sys.stderr,
                )
                break

    raise RuntimeError(f"All Gemini models failed ({', '.join(models)}): {last_error}")


PREDICTION_FIELDS = [
    "sample_id",
    "file_name",
    "category",
    "true_hazard",
    "symptom_chips",
    "user_note",
    "pred_category",
    "hazard_score",
    "hazard_prob",
    "ai_safety_alert",
    "hazard_reasons",
    "issue_summary",
    "job_brief",
    "estimated_price_min",
    "estimated_price_max",
    "rule_triggered",
    "matched_safety_rules",
    "model_used",
    "latency_ms",
    "error",
]


def load_ground_truth_rows(csv_path: Path) -> list[dict[str, Any]]:
    """Supports both `file_name,category,true_hazard` and legacy template CSV schemas."""
    rows: list[dict[str, Any]] = []
    with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
        for idx, raw in enumerate(csv.DictReader(handle), start=1):
            file_name = (raw.get("file_name") or raw.get("image_file") or "").strip()
            sample_id = (raw.get("sample_id") or file_name or f"S{idx:03d}").strip()
            category = (raw.get("category") or raw.get("true_category") or "").strip().lower()
            true_hazard_raw = str(raw.get("true_hazard", "0")).strip()
            true_hazard = int(true_hazard_raw) if true_hazard_raw else 0
            symptom_chips = (raw.get("symptom_chips") or "").strip()
            user_note = (raw.get("user_note") or "").strip()
            if not file_name and not sample_id:
                continue
            rows.append(
                {
                    "sample_id": sample_id,
                    "file_name": file_name,
                    "category": category,
                    "true_hazard": true_hazard,
                    "symptom_chips": symptom_chips,
                    "user_note": user_note,
                }
            )
    return rows


def _normalize_cached_row(row: dict[str, Any]) -> dict[str, Any]:
    file_name = str(row.get("file_name") or row.get("image_file") or "").strip()
    sample_id = str(row.get("sample_id") or file_name).strip()
    category = str(row.get("category") or row.get("true_category") or "").strip().lower()
    score = clamp_hazard_score(row.get("hazard_score"), 0)
    reasons = row.get("hazard_reasons", "[]")
    if isinstance(reasons, list):
        reasons_str = json.dumps(reasons, ensure_ascii=False)
    else:
        reasons_str = str(reasons or "[]")
    return {
        "sample_id": sample_id,
        "file_name": file_name,
        "category": category,
        "true_hazard": int(row.get("true_hazard", 0)),
        "symptom_chips": str(row.get("symptom_chips") or ""),
        "user_note": str(row.get("user_note") or ""),
        "pred_category": str(row.get("pred_category") or "").strip().lower(),
        "hazard_score": score,
        "hazard_prob": round(score / 100.0, 2),
        "ai_safety_alert": str(row.get("ai_safety_alert") or ""),
        "hazard_reasons": reasons_str,
        "issue_summary": str(row.get("issue_summary") or ""),
        "job_brief": str(row.get("job_brief") or ""),
        "estimated_price_min": row.get("estimated_price_min", ""),
        "estimated_price_max": row.get("estimated_price_max", ""),
        "rule_triggered": str(row.get("rule_triggered", False)),
        "matched_safety_rules": str(row.get("matched_safety_rules") or ""),
        "model_used": str(row.get("model_used") or ""),
        "latency_ms": row.get("latency_ms", ""),
        "error": str(row.get("error") or ""),
    }


def load_predictions_cache(cache_path: Path) -> dict[str, dict[str, Any]]:
    target = cache_path
    if not target.exists() and cache_path == EVAL_DIR / "predictions.csv":
        for alt in (EVAL_DIR / "predictions.json", EVAL_DIR / "raw_predictions.csv"):
            if alt.exists():
                target = alt
                break
    if not target.exists():
        return {}

    cached: dict[str, dict[str, Any]] = {}
    if target.suffix.lower() == ".json":
        data = json.loads(target.read_text(encoding="utf-8"))
        if isinstance(data, list):
            for item in data:
                if isinstance(item, dict):
                    norm = _normalize_cached_row(item)
                    if norm["sample_id"]:
                        cached[norm["sample_id"]] = norm
        return cached

    with target.open("r", encoding="utf-8-sig", newline="") as handle:
        for row in csv.DictReader(handle):
            norm = _normalize_cached_row(row)
            if norm["sample_id"]:
                cached[norm["sample_id"]] = norm
    return cached


def save_predictions_cache(csv_path: Path, json_path: Path, rows: list[dict[str, Any]]) -> None:
    csv_path.parent.mkdir(parents=True, exist_ok=True)
    with csv_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=PREDICTION_FIELDS)
        writer.writeheader()
        for row in rows:
            writer.writerow({field: row.get(field, "") for field in PREDICTION_FIELDS})

    json_rows: list[dict[str, Any]] = []
    for row in rows:
        item = dict(row)
        raw_reasons = item.get("hazard_reasons", "[]")
        if isinstance(raw_reasons, str):
            try:
                item["hazard_reasons"] = json.loads(raw_reasons)
            except json.JSONDecodeError:
                item["hazard_reasons"] = [raw_reasons] if raw_reasons else []
        item["rule_triggered"] = str(item.get("rule_triggered", "")).lower() == "true"
        item["true_hazard"] = int(item.get("true_hazard", 0))
        item["hazard_score"] = clamp_hazard_score(item.get("hazard_score"), 0)
        item["hazard_prob"] = round(item["hazard_score"] / 100.0, 2)
        json_rows.append(item)

    json_path.write_text(json.dumps(json_rows, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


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

        true_cat = str(rec.get("category") or rec.get("true_category") or "").strip().lower()
        pred_cat = str(rec.get("pred_category") or "").strip().lower()
        if pred_cat and pred_cat == true_cat:
            cat_correct += 1

    positives = tp + fn
    negatives = tn + fp
    recall = (tp / positives) if positives > 0 else 0.0
    fnr = (fn / positives) if positives > 0 else 0.0
    precision = (tp / (tp + fp)) if (tp + fp) > 0 else 0.0
    f1_score = ((2 * precision * recall) / (precision + recall)) if (precision + recall) > 0 else 0.0
    f2_denom = (5 * tp) + (4 * fn) + fp
    f2_score = ((5 * tp) / f2_denom) if f2_denom > 0 else 0.0
    category_accuracy = (cat_correct / n) if n > 0 else 0.0

    total_cost = (w_fp * fp) + (w_fn * fn)
    expected_cost = (total_cost / n) if n > 0 else 0.0
    max_cost = (w_fn * positives) + (w_fp * negatives)
    cost_weighted_accuracy = ((w_fn * tp) + (w_fp * tn)) / max_cost if max_cost > 0 else 0.0

    return {
        "tau": tau,
        "tau_norm": round(tau / 100.0, 2),
        "TP": tp,
        "FP": fp,
        "TN": tn,
        "FN": fn,
        "category_accuracy": round(category_accuracy, 4),
        "hazard_recall": round(recall, 4),
        "fnr": round(fnr, 4),
        "precision": round(precision, 4),
        "f1_score": round(f1_score, 4),
        "f2_score": round(f2_score, 4),
        "total_cost": total_cost,
        "expected_cost": round(expected_cost, 4),
        "cost_weighted_accuracy": round(cost_weighted_accuracy, 4),
    }


def cost_reduction_pct(baseline_cost: float, target_cost: float) -> float:
    if baseline_cost <= 0:
        return 0.0
    return round(((baseline_cost - target_cost) / baseline_cost) * 100.0, 2)


def select_optimal_threshold(sweep_rows: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Deterministic plateau tie-breaker:
      1. Minimum total_cost
      2. Highest hazard_recall (equivalently lowest FN)
      3. Highest f1_score
      4. Midpoint of the remaining tied optimal plateau (if equidistant, pick lower/more conservative tau)
    """
    min_cost = min(m["total_cost"] for m in sweep_rows)
    min_cost_rows = [m for m in sweep_rows if m["total_cost"] == min_cost]
    min_cost_taus = sorted(m["tau"] for m in min_cost_rows)

    max_recall = max(m["hazard_recall"] for m in min_cost_rows)
    best_recall_rows = [m for m in min_cost_rows if m["hazard_recall"] == max_recall]

    max_f1 = max(m["f1_score"] for m in best_recall_rows)
    best_f1_rows = [m for m in best_recall_rows if m["f1_score"] == max_f1]

    plateau_taus = sorted(m["tau"] for m in best_f1_rows)
    midpoint = (plateau_taus[0] + plateau_taus[-1]) / 2.0
    chosen = min(best_f1_rows, key=lambda m: (abs(m["tau"] - midpoint), m["tau"]))

    return {
        **chosen,
        "optimal_tau": chosen["tau"],
        "optimal_tau_norm": chosen["tau_norm"],
        "optimal_tau_range": [min_cost_taus[0], min_cost_taus[-1]],
        "optimal_tau_range_norm": [
            round(min_cost_taus[0] / 100.0, 2),
            round(min_cost_taus[-1] / 100.0, 2),
        ],
        "plateau_tied_taus": plateau_taus,
        "plateau_tied_taus_norm": [round(t / 100.0, 2) for t in plateau_taus],
        "tie_breaker_rule": TIE_BREAKER_RULE,
    }


def compute_per_category_metrics(
    records: list[dict[str, Any]],
    tau: int,
    use_override: bool,
    w_fp: int,
    w_fn: int,
) -> dict[str, dict[str, Any]]:
    categories = sorted(
        {str(r.get("category") or r.get("true_category") or "").strip().lower() for r in records if r}
    )
    out: dict[str, dict[str, Any]] = {}
    for cat in categories:
        subset = [
            r
            for r in records
            if str(r.get("category") or r.get("true_category") or "").strip().lower() == cat
        ]
        m = compute_metrics(subset, tau=tau, use_override=use_override, w_fp=w_fp, w_fn=w_fn)
        out[cat] = {
            "n_samples": len(subset),
            "n_hazard_positive": sum(1 for r in subset if int(r["true_hazard"]) == 1),
            "n_hazard_negative": sum(1 for r in subset if int(r["true_hazard"]) == 0),
            **m,
        }
    return out


def collect_misclassified_samples(
    records: list[dict[str, Any]],
    tau: int,
    use_override: bool,
) -> list[dict[str, Any]]:
    issues: list[dict[str, Any]] = []
    for rec in records:
        y_true = int(rec["true_hazard"])
        score = clamp_hazard_score(rec["hazard_score"], 0)
        rule_triggered = bool(rec["rule_triggered"])
        y_pred = 1 if ((use_override and rule_triggered) or score >= tau) else 0
        true_cat = str(rec.get("category") or rec.get("true_category") or "").strip().lower()
        pred_cat = str(rec.get("pred_category") or "").strip().lower()

        error_types: list[str] = []
        if y_true == 1 and y_pred == 0:
            error_types.append("FN")
        elif y_true == 0 and y_pred == 1:
            error_types.append("FP")
        if pred_cat != true_cat:
            error_types.append("CATEGORY_MISMATCH")

        if error_types:
            issues.append(
                {
                    "file_name": rec.get("file_name") or rec.get("sample_id") or "",
                    "true_category": true_cat,
                    "pred_category": pred_cat,
                    "true_hazard": y_true,
                    "pred_hazard": y_pred,
                    "hazard_score": score,
                    "hazard_prob": round(score / 100.0, 2),
                    "error_types": error_types,
                }
            )
    return issues


def evaluate_predictions(
    records: list[dict[str, Any]],
    model_used: str,
    *,
    w_fp: int = DEFAULT_W_FP,
    w_fn: int = DEFAULT_W_FN,
    locale: str = "en",
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    secondary_w_fn = 5 if w_fn != 5 else 10
    secondary_w_fp = w_fp

    sweep_csv_rows: list[dict[str, Any]] = []
    ai_only_primary: list[dict[str, Any]] = []
    hybrid_primary: list[dict[str, Any]] = []
    ai_only_secondary: list[dict[str, Any]] = []
    hybrid_secondary: list[dict[str, Any]] = []

    for mode, use_override in (("ai_only", False), ("hybrid", True)):
        for tau in THRESHOLDS:
            mp = compute_metrics(records, tau=tau, use_override=use_override, w_fp=w_fp, w_fn=w_fn)
            ms = compute_metrics(
                records, tau=tau, use_override=use_override, w_fp=secondary_w_fp, w_fn=secondary_w_fn
            )
            if use_override:
                hybrid_primary.append(mp)
                hybrid_secondary.append(ms)
            else:
                ai_only_primary.append(mp)
                ai_only_secondary.append(ms)

            sweep_csv_rows.append(
                {
                    "mode": mode,
                    "tau": tau,
                    "tau_norm": mp["tau_norm"],
                    "TP": mp["TP"],
                    "FP": mp["FP"],
                    "TN": mp["TN"],
                    "FN": mp["FN"],
                    "category_accuracy": mp["category_accuracy"],
                    "hazard_recall": mp["hazard_recall"],
                    "fnr": mp["fnr"],
                    "precision": mp["precision"],
                    "f1_score": mp["f1_score"],
                    "f2_score": mp["f2_score"],
                    "total_cost_primary": mp["total_cost"],
                    "expected_cost_primary": mp["expected_cost"],
                    "cwa_primary": mp["cost_weighted_accuracy"],
                    "total_cost_secondary": ms["total_cost"],
                    "expected_cost_secondary": ms["expected_cost"],
                    "cwa_secondary": ms["cost_weighted_accuracy"],
                }
            )

    baseline_primary = compute_metrics(records, tau=50, use_override=False, w_fp=w_fp, w_fn=w_fn)
    baseline_secondary = compute_metrics(
        records, tau=50, use_override=False, w_fp=secondary_w_fp, w_fn=secondary_w_fn
    )
    prod_current_primary = compute_metrics(
        records, tau=PROVISIONAL_HAZARD_THRESHOLD, use_override=True, w_fp=w_fp, w_fn=w_fn
    )
    opt_primary = select_optimal_threshold(hybrid_primary)
    opt_secondary = select_optimal_threshold(hybrid_secondary)

    opt_primary_with_red = {
        **opt_primary,
        "cost_reduction_vs_baseline_pct": cost_reduction_pct(
            baseline_primary["total_cost"], opt_primary["total_cost"]
        ),
    }
    opt_secondary_with_red = {
        **opt_secondary,
        "cost_reduction_vs_baseline_pct": cost_reduction_pct(
            baseline_secondary["total_cost"], opt_secondary["total_cost"]
        ),
    }

    n_pos = sum(1 for r in records if int(r["true_hazard"]) == 1)
    n_neg = len(records) - n_pos
    any_override_triggered = any(bool(r.get("rule_triggered")) for r in records)
    models_breakdown = dict(
        Counter(str(r.get("model_used") or model_used) for r in records if r)
    )

    per_category = compute_per_category_metrics(
        records, tau=opt_primary["optimal_tau"], use_override=True, w_fp=w_fp, w_fn=w_fn
    )
    misclassified = collect_misclassified_samples(
        records, tau=opt_primary["optimal_tau"], use_override=True
    )

    summary = {
        "dataset": {
            "n_samples": len(records),
            "n_hazard_positive": n_pos,
            "n_hazard_negative": n_neg,
            "model_used": model_used,
            "models_used_breakdown": models_breakdown,
            "temperature": 0,
            "locale": locale,
            "deterministic_override_triggered_count": sum(
                1 for r in records if bool(r.get("rule_triggered"))
            ),
            "hybrid_differs_from_ai_only": any_override_triggered,
        },
        "weights": {
            "primary": {"w_fp": w_fp, "w_fn": w_fn},
            "secondary": {"w_fp": secondary_w_fp, "w_fn": secondary_w_fn},
        },
        "optimal_decision": {
            "optimal_tau": opt_primary_with_red["optimal_tau_norm"],
            "optimal_hazard_threshold_int": opt_primary_with_red["optimal_tau"],
            "optimal_tau_range": opt_primary_with_red["optimal_tau_range_norm"],
            "optimal_tau_range_int": opt_primary_with_red["optimal_tau_range"],
            "plateau_tied_taus_norm": opt_primary_with_red["plateau_tied_taus_norm"],
            "plateau_tied_taus_int": opt_primary_with_red["plateau_tied_taus"],
            "tie_breaker_rule": TIE_BREAKER_RULE,
            "metrics": {
                "category_accuracy": opt_primary_with_red["category_accuracy"],
                "hazard_recall": opt_primary_with_red["hazard_recall"],
                "precision": opt_primary_with_red["precision"],
                "f1_score": opt_primary_with_red["f1_score"],
                "f2_score": opt_primary_with_red["f2_score"],
                "fnr": opt_primary_with_red["fnr"],
                "TP": opt_primary_with_red["TP"],
                "FP": opt_primary_with_red["FP"],
                "TN": opt_primary_with_red["TN"],
                "FN": opt_primary_with_red["FN"],
                "total_cost": opt_primary_with_red["total_cost"],
                "expected_cost": opt_primary_with_red["expected_cost"],
                "cost_weighted_accuracy": opt_primary_with_red["cost_weighted_accuracy"],
                "cost_reduction_vs_baseline_pct": opt_primary_with_red["cost_reduction_vs_baseline_pct"],
            },
        },
        "comparison": {
            "baseline_tau_050": baseline_primary,
            "production_current_tau_040": {
                **prod_current_primary,
                "cost_reduction_vs_baseline_pct": cost_reduction_pct(
                    baseline_primary["total_cost"], prod_current_primary["total_cost"]
                ),
            },
            "optimal": opt_primary_with_red,
        },
        "secondary_profile": {
            "weights": {"w_fp": secondary_w_fp, "w_fn": secondary_w_fn},
            "baseline_tau_050": baseline_secondary,
            "optimal": opt_secondary_with_red,
        },
        "per_category_metrics": per_category,
        "misclassified_samples": misclassified,
        "recommended_threshold_int": opt_primary["optimal_tau"],
        "recommended_threshold_tau": opt_primary["optimal_tau_norm"],
    }
    return summary, sweep_csv_rows


def write_sweep_csv(path: Path, rows: list[dict[str, Any]]) -> None:
    if not rows:
        return
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)


def render_eval_summary_md(summary: dict[str, Any], sweep_rows: list[dict[str, Any]]) -> str:
    ds = summary["dataset"]
    w_p = summary["weights"]["primary"]
    w_s = summary["weights"]["secondary"]
    opt = summary["optimal_decision"]
    m = opt["metrics"]
    base = summary["comparison"]["baseline_tau_050"]
    prod = summary["comparison"]["production_current_tau_040"]
    sec_opt = summary["secondary_profile"]["optimal"]

    tau_min, tau_max = opt["optimal_tau_range"]
    tau_min_i, tau_max_i = opt["optimal_tau_range_int"]
    plateau_list = ", ".join(f"{t:.2f}" for t in opt["plateau_tied_taus_norm"])
    models_str = ", ".join(f"`{k}` ({v})" for k, v in ds["models_used_breakdown"].items()) or f"`{ds['model_used']}`"

    def pct(val: float) -> str:
        return f"{val * 100:.2f}%"

    lines: list[str] = [
        "# ToolMate AI Safety Triage — Evaluation Summary",
        "",
        "## 1. Ringkasan Dataset & Konfigurasi",
        f"- **Jumlah Sampel**: **{ds['n_samples']} foto** (`{ds['n_hazard_positive']}` hazard, `{ds['n_hazard_negative']}` non-hazard)",
        f"- **Model Digunakan**: {models_str} (`temperature = {ds['temperature']}`, `locale = {ds['locale']}`)",
        f"- **Bobot Cost Utama**: `w_FP = {w_p['w_fp']}`, `w_FN = {w_p['w_fn']}` (Total Cost = `{w_p['w_fp']} * FP + {w_p['w_fn']} * FN`)",
        f"- **Rentang Sweep Threshold**: `tau = 0.10` s.d. `0.90` (step `0.05`, ekuivalen `hazard_score` `10..90`)",
        "",
        "## 2. Hasil Utama pada Threshold Optimal (τ*)",
        "",
        "| Metrik | Nilai |",
        "| :--- | ---: |",
        f"| **Jumlah Sampel** | **{ds['n_samples']}** |",
        f"| **Threshold Optimal (τ*)** | **{opt['optimal_tau']:.2f}** (`OPTIMAL_HAZARD_THRESHOLD = {opt['optimal_hazard_threshold_int']}`) |",
        f"| **Rentang Optimal (Plateau Min-Cost)** | **`[{tau_min:.2f}, {tau_max:.2f}]`** (skor `[{tau_min_i}, {tau_max_i}]`) |",
        f"| **Akurasi Kategori (`ac`/`electrical`/`plumbing`)** | **{pct(m['category_accuracy'])}** |",
        f"| **Recall Hazard** | **{pct(m['hazard_recall'])}** |",
        f"| **Precision Hazard** | **{pct(m['precision'])}** |",
        f"| **F1-Score Hazard** | **{pct(m['f1_score'])}** |",
        f"| **F2-Score Hazard** | **{pct(m['f2_score'])}** |",
        f"| **TP / FP / TN / FN** | **{m['TP']} / {m['FP']} / {m['TN']} / {m['FN']}** |",
        f"| **Total Cost Minimum** | **{m['total_cost']}** (Expected Cost: `{m['expected_cost']:.4f}`) |",
        f"| **Reduksi Cost vs Baseline (τ = 0.50)** | **{m['cost_reduction_vs_baseline_pct']:.2f}%** |",
        "",
        "## 3. Analisis Plateau & Aturan Tie-Breaker",
        f"- **Aturan Tie-Breaker Deterministik**: `{opt['tie_breaker_rule']}`",
        f"- **Rentang Minimum Total Cost (`Total Cost = {m['total_cost']}`)**: `τ ∈ [{tau_min:.2f}, {tau_max:.2f}]` (integer `[{tau_min_i}, {tau_max_i}]`)",
        f"- **Kandidat Plateau Setelah Tie-Breaker Recall & F1**: `[{plateau_list}]`",
        f"- **Nilai Final Terpilih**: **τ* = {opt['optimal_tau']:.2f}** (`OPTIMAL_HAZARD_THRESHOLD = {opt['optimal_hazard_threshold_int']}`), dipilih sebagai titik tengah plateau optimal (preferensi lebih rendah/konservatif jika berada tepat di antara dua titik grid).",
        "",
        "## 4. Perbandingan Threshold (Baseline vs Provisional vs Optimal)",
        "",
        "| Konfigurasi | τ | TP | FP | TN | FN | Recall | Precision | F1 | Total Cost |",
        "| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
        f"| Baseline AI-Only | `0.50` (`50`) | {base['TP']} | {base['FP']} | {base['TN']} | {base['FN']} | {pct(base['hazard_recall'])} | {pct(base['precision'])} | {pct(base['f1_score'])} | **{base['total_cost']}** |",
        f"| Provisional Sebelumnya | `0.40` (`40`) | {prod['TP']} | {prod['FP']} | {prod['TN']} | {prod['FN']} | {pct(prod['hazard_recall'])} | {pct(prod['precision'])} | {pct(prod['f1_score'])} | **{prod['total_cost']}** |",
        f"| **Optimal (τ*)** | **`{opt['optimal_tau']:.2f}` (`{opt['optimal_hazard_threshold_int']}`)** | **{m['TP']}** | **{m['FP']}** | **{m['TN']}** | **{m['FN']}** | **{pct(m['hazard_recall'])}** | **{pct(m['precision'])}** | **{pct(m['f1_score'])}** | **{m['total_cost']}** |",
        "",
        f"*(Uji sensitivitas bobot sekunder `w_FP={w_s['w_fp']}, w_FN={w_s['w_fn']}` menghasilkan τ* = `{sec_opt['optimal_tau_norm']:.2f}` dengan rentang optimal `[{sec_opt['optimal_tau_range_norm'][0]:.2f}, {sec_opt['optimal_tau_range_norm'][1]:.2f}]` dan Total Cost = `{sec_opt['total_cost']}`.)*",
        "",
        "## 5. Performa per Kategori pada τ*",
        "",
        "| Kategori | Sampel (H/NH) | Akurasi Kategori | TP | FP | TN | FN | Recall | Precision | Total Cost |",
        "| :--- | :---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]

    for cat, cm in summary["per_category_metrics"].items():
        lines.append(
            f"| `{cat}` | {cm['n_samples']} ({cm['n_hazard_positive']}/{cm['n_hazard_negative']}) | "
            f"{pct(cm['category_accuracy'])} | {cm['TP']} | {cm['FP']} | {cm['TN']} | {cm['FN']} | "
            f"{pct(cm['hazard_recall'])} | {pct(cm['precision'])} | {cm['total_cost']} |"
        )

    lines.extend(
        [
            "",
            "## 6. Tabel Sweep Threshold (τ = 0.10 .. 0.90)",
            "",
            f"| τ | Skor | TP | FP | TN | FN | Recall | Precision | F1 | Total Cost (`w_FN={w_p['w_fn']}`) | Total Cost (`w_FN={w_s['w_fn']}`) |",
            "| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
        ]
    )

    hybrid_rows = [r for r in sweep_rows if r["mode"] == "hybrid"]
    for row in hybrid_rows:
        marker = " *" if row["tau"] == opt["optimal_hazard_threshold_int"] else ""
        lines.append(
            f"| `{row['tau_norm']:.2f}`{marker} | `{row['tau']}` | {row['TP']} | {row['FP']} | "
            f"{row['TN']} | {row['FN']} | {pct(row['hazard_recall'])} | {pct(row['precision'])} | "
            f"{pct(row['f1_score'])} | **{row['total_cost_primary']}** | {row['total_cost_secondary']} |"
        )

    lines.extend(["", "## 7. Analisis Kasus Misklasifikasi pada τ*", ""])
    mis = summary["misclassified_samples"]
    if not mis:
        lines.append("Tidak ada kesalahan klasifikasi (0 FP, 0 FN, 100% akurasi kategori).")
    else:
        lines.extend(
            [
                "| File | True Cat | Pred Cat | True Hazard | Pred Hazard | Hazard Score | Tipe Error |",
                "| :--- | :---: | :---: | :---: | :---: | ---: | :--- |",
            ]
        )
        for item in mis:
            lines.append(
                f"| `{item['file_name']}` | `{item['true_category']}` | `{item['pred_category']}` | "
                f"{item['true_hazard']} | {item['pred_hazard']} | `{item['hazard_score']}` (`{item['hazard_prob']:.2f}`) | "
                f"{', '.join(item['error_types'])} |"
            )

    lines.append("")
    return "\n".join(lines)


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
            "Install matplotlib and run `python3 eval/run_eval.py --from-cache-only` "
            "to generate eval/cost_sensitivity_curve.png (300 DPI).",
            file=sys.stderr,
        )
        return False

    toolmate_red = "#E63E32"
    toolmate_brown = "#302421"
    plateau_fill = "#FDE8E6"

    ai_rows = [r for r in sweep_rows if r["mode"] == "ai_only"]
    hyb_rows = [r for r in sweep_rows if r["mode"] == "hybrid"]
    taus_norm = [r["tau_norm"] for r in hyb_rows]
    hybrid_differs = bool(summary["dataset"].get("hybrid_differs_from_ai_only"))

    w_p = summary["weights"]["primary"]
    w_s = summary["weights"]["secondary"]

    fig, axes = plt.subplots(1, 2, figsize=(13, 5.2), dpi=300)
    fig.patch.set_facecolor("#FFFFFF")

    panels = [
        (
            "total_cost_primary",
            f"Primary Safety Cost (w_FP = {w_p['w_fp']}, w_FN = {w_p['w_fn']})",
            summary["comparison"]["baseline_tau_050"],
            summary["comparison"]["optimal"],
        ),
        (
            "total_cost_secondary",
            f"Sensitivity Check (w_FP = {w_s['w_fp']}, w_FN = {w_s['w_fn']})",
            summary["secondary_profile"]["baseline_tau_050"],
            summary["secondary_profile"]["optimal"],
        ),
    ]

    for ax, (cost_col, title, base_m, opt_m) in zip(axes, panels):
        ai_costs = [r[cost_col] for r in ai_rows]
        hyb_costs = [r[cost_col] for r in hyb_rows]

        ax.set_facecolor("#FAFAFA")

        r_min, r_max = opt_m["optimal_tau_range_norm"]
        if r_min < r_max:
            ax.axvspan(
                r_min,
                r_max,
                color=plateau_fill,
                alpha=0.85,
                zorder=1,
                label=f"Optimal Plateau [{r_min:.2f}, {r_max:.2f}]",
            )

        if hybrid_differs:
            ax.plot(
                taus_norm,
                ai_costs,
                linestyle="--",
                marker="o",
                markersize=4,
                linewidth=1.8,
                color=toolmate_brown,
                zorder=3,
                label="AI-Only (no override)",
            )
            curve_label = "Hybrid (AI + Safety Override)"
        else:
            curve_label = "Total Cost Curve"

        ax.plot(
            taus_norm,
            hyb_costs,
            linestyle="-",
            marker="s",
            markersize=4.5,
            linewidth=2.5,
            color=toolmate_red,
            zorder=4,
            label=curve_label,
        )

        ax.scatter(
            [0.50],
            [base_m["total_cost"]],
            color=toolmate_brown,
            s=65,
            zorder=5,
            label=f"Baseline tau=0.50 (Cost={base_m['total_cost']})",
        )

        opt_tau = opt_m["optimal_tau_norm"]
        opt_cost = opt_m["total_cost"]
        ax.scatter(
            [opt_tau],
            [opt_cost],
            marker="*",
            color=toolmate_red,
            edgecolors="#FFFFFF",
            linewidths=1.0,
            s=220,
            zorder=7,
            label=f"Optimal tau*={opt_tau:.2f} (Cost={opt_cost}, FP={opt_m['FP']}, FN={opt_m['FN']})",
        )
        ax.axvline(opt_tau, color=toolmate_red, linestyle=":", linewidth=1.4, alpha=0.85, zorder=2)

        y_max = max(max(hyb_costs), max(ai_costs), 1)
        y_offset = max(y_max * 0.08, 1.2)
        ax.annotate(
            f"tau* = {opt_tau:.2f}\nCost = {opt_cost}\nRecall = {opt_m['hazard_recall']*100:.1f}%",
            xy=(opt_tau, opt_cost),
            xytext=(min(opt_tau + 0.06, 0.72), opt_cost + y_offset),
            fontsize=8.2,
            fontweight="bold",
            color=toolmate_brown,
            bbox={"boxstyle": "round,pad=0.35", "facecolor": "#FFFFFF", "edgecolor": toolmate_red, "alpha": 0.95},
            arrowprops={"arrowstyle": "->", "color": toolmate_red, "lw": 1.2},
            zorder=8,
        )

        ax.set_title(title, color=toolmate_brown, fontsize=11.5, fontweight="bold", pad=10)
        ax.set_xlabel("Hazard Threshold (tau = hazard_score / 100)", color=toolmate_brown, fontsize=9.8)
        ax.set_ylabel("Total Cost = (w_FP × FP) + (w_FN × FN)", color=toolmate_brown, fontsize=9.8)
        ax.set_xlim(0.08, 0.92)
        ax.set_xticks([round(t / 100.0, 2) for t in THRESHOLDS[::2]])
        ax.set_ylim(bottom=-max(y_max * 0.04, 0.5))
        ax.grid(True, linestyle=":", alpha=0.45, color=toolmate_brown)
        ax.tick_params(colors=toolmate_brown, labelsize=8.8)
        for spine in ("top", "right"):
            ax.spines[spine].set_visible(False)
        for spine in ("left", "bottom"):
            ax.spines[spine].set_color(toolmate_brown)
        ax.legend(frameon=True, facecolor="#FFFFFF", edgecolor="#E5E5E5", fontsize=7.8, loc="upper left")

    n_samples = summary["dataset"]["n_samples"]
    fig.suptitle(
        f"ToolMate Cost-Sensitive AI Safety Triage — Threshold Sweep (n = {n_samples})",
        color=toolmate_brown,
        fontsize=13.5,
        fontweight="bold",
        y=0.98,
    )
    fig.tight_layout(rect=(0, 0, 1, 0.93))
    fig.savefig(output_path, dpi=300, bbox_inches="tight", facecolor=fig.get_facecolor())
    plt.close(fig)
    return True


def run_self_test() -> None:
    # 1. Production sync checks
    assert OPTIMAL_HAZARD_THRESHOLD == 60, f"Expected OPTIMAL_HAZARD_THRESHOLD=60, got {OPTIMAL_HAZARD_THRESHOLD}"
    prompt_en = build_triage_system_instruction("en")
    prompt_id = build_triage_system_instruction("id")
    assert "STRICT NO-DIY-STEPS GUARD (NEVER VIOLATE, EVEN FOR LOW OR MEDIUM RISK):" in prompt_en
    assert "hazard_score < 60" in prompt_en
    assert "Bahasa Indonesia" in prompt_id
    assert get_triage_models("gemini-3.5-flash") == [
        "gemini-3.5-flash",
            "gemini-3.1-flash-lite",
    ]
    assert get_triage_models("gemini-2.5-flash", allow_fallback=False) == ["gemini-2.5-flash"]

    # 2. All 15 critical symptom chip patterns must trigger
    for pattern in CRITICAL_SYMPTOM_PATTERNS:
        res = evaluate_deterministic_safety([f"Prefix {pattern.upper()} suffix"], "")
        assert res["triggered"], f"Chip pattern failed to trigger: {pattern}"
        assert f"chip:{pattern}" in res["matchedRules"]

    # 3. All 24 description keywords must trigger
    for kw, _, _ in DESCRIPTION_HAZARD_KEYWORDS:
        res = evaluate_deterministic_safety([], f"Tolong cek ada {kw} di rumah")
        assert res["triggered"], f"Keyword failed to trigger: {kw}"
        assert f"keyword:{kw}" in res["matchedRules"]

    # 4. False-positive guard on "api" inside "tapi" / "tetapi" / "rapi" / "rapid"
    safe_res = evaluate_deterministic_safety(
        ["Weak cooling / blowing warm air"],
        "AC hidup normal tapi udara tidak dingin, pemasangan rapi dan rapid.",
    )
    assert not safe_res["triggered"], f"Unexpected trigger on safe text: {safe_res}"

    # 5. Decision resolution checks at production threshold 60
    override_rule = evaluate_deterministic_safety(["Near electrical outlet / socket"], "")
    dec_override = resolve_final_hazard_decision(10, None, override_rule, threshold=60)
    assert dec_override["is_hazard"] is True
    assert dec_override["decision_source"] == "deterministic_rule_override"
    assert dec_override["safety_alert"]

    dec_ai_pos = resolve_final_hazard_decision(60, None, safe_res, threshold=60)
    assert dec_ai_pos["is_hazard"] is True
    assert dec_ai_pos["decision_source"] == "ai_threshold"
    assert dec_ai_pos["safety_alert"] == DEFAULT_THRESHOLD_SAFETY_ALERT

    dec_ai_neg = resolve_final_hazard_decision(55, "Minor note", safe_res, threshold=60)
    assert dec_ai_neg["is_hazard"] is False
    assert dec_ai_neg["safety_alert"] is None

    # 6. Anti-leakage prompt check
    eval_prompt = build_user_prompt("", [], "Uploaded customer photo")
    assert "Uploaded customer photo" in eval_prompt
    assert ".jpeg" not in eval_prompt

    # 7. Deterministic plateau tie-breaker checks
    odd_plateau = [
        {"tau": 25, "tau_norm": 0.25, "total_cost": 1, "hazard_recall": 1.0, "f1_score": 0.90},
        {"tau": 30, "tau_norm": 0.30, "total_cost": 0, "hazard_recall": 1.0, "f1_score": 1.00},
        {"tau": 35, "tau_norm": 0.35, "total_cost": 0, "hazard_recall": 1.0, "f1_score": 1.00},
        {"tau": 40, "tau_norm": 0.40, "total_cost": 0, "hazard_recall": 1.0, "f1_score": 1.00},
        {"tau": 45, "tau_norm": 0.45, "total_cost": 10, "hazard_recall": 0.5, "f1_score": 0.67},
    ]
    sel_odd = select_optimal_threshold(odd_plateau)
    assert sel_odd["optimal_tau"] == 35
    assert sel_odd["optimal_tau_range"] == [30, 40]

    even_plateau = [
        {"tau": 30, "tau_norm": 0.30, "total_cost": 0, "hazard_recall": 1.0, "f1_score": 1.00},
        {"tau": 35, "tau_norm": 0.35, "total_cost": 0, "hazard_recall": 1.0, "f1_score": 1.00},
        {"tau": 40, "tau_norm": 0.40, "total_cost": 0, "hazard_recall": 1.0, "f1_score": 1.00},
        {"tau": 45, "tau_norm": 0.45, "total_cost": 0, "hazard_recall": 1.0, "f1_score": 1.00},
    ]
    sel_even = select_optimal_threshold(even_plateau)
    assert sel_even["optimal_tau"] == 35  # midpoint=37.5 -> conservative lower 35 wins
    assert sel_even["optimal_tau_range"] == [30, 45]

    # 8. Synthetic evaluation & markdown rendering check
    synthetic = [
        {"file_name": "ac_h_1.jpeg", "category": "ac", "pred_category": "ac", "true_hazard": 1, "hazard_score": 55, "rule_triggered": False, "model_used": "self-test"},
        {"file_name": "elec_h_1.jpeg", "category": "electrical", "pred_category": "electrical", "true_hazard": 1, "hazard_score": 45, "rule_triggered": False, "model_used": "self-test"},
        {"file_name": "plumb_nh_1.jpeg", "category": "plumbing", "pred_category": "plumbing", "true_hazard": 0, "hazard_score": 20, "rule_triggered": False, "model_used": "self-test"},
        {"file_name": "ac_nh_1.jpeg", "category": "ac", "pred_category": "ac", "true_hazard": 0, "hazard_score": 25, "rule_triggered": False, "model_used": "self-test"},
    ]
    summary, sweep_rows = evaluate_predictions(synthetic, model_used="self-test", w_fp=1, w_fn=10)
    assert summary["optimal_decision"]["optimal_tau_range"] == [0.30, 0.45]
    assert summary["optimal_decision"]["optimal_tau"] == 0.35
    assert summary["optimal_decision"]["metrics"]["total_cost"] == 0
    assert len(sweep_rows) == len(THRESHOLDS) * 2
    md = render_eval_summary_md(summary, sweep_rows)
    assert "Rentang Optimal (Plateau Min-Cost)" in md
    assert "[0.30, 0.45]" in md

    # 9. Verify eval/ground_truth.csv if present
    gt_path = EVAL_DIR / "ground_truth.csv"
    if gt_path.exists():
        gt_rows = load_ground_truth_rows(gt_path)
        assert len(gt_rows) == 29, f"Expected 29 ground truth rows, got {len(gt_rows)}"
        for r in gt_rows:
            assert r["category"] in ("ac", "plumbing", "electrical"), f"Invalid category: {r}"
            assert r["true_hazard"] in (0, 1), f"Invalid true_hazard: {r}"
            assert (EVAL_DIR / "images" / r["file_name"]).exists(), f"Missing image: {r['file_name']}"

    print("Self-test passed: production sync, deterministic rules, plateau tie-breaker, ground_truth.csv, and markdown summary verified.")


def main() -> int:
    parser = argparse.ArgumentParser(description="ToolMate Cost-Sensitive Safety Triage Evaluation Harness")
    parser.add_argument("--input", type=Path, default=EVAL_DIR / "ground_truth.csv", help="Ground truth CSV path")
    parser.add_argument("--images-dir", type=Path, default=EVAL_DIR / "images", help="Directory containing sample images")
    parser.add_argument("--cache", type=Path, default=EVAL_DIR / "predictions.csv", help="Raw prediction cache CSV")
    parser.add_argument("--cache-json", type=Path, default=EVAL_DIR / "predictions.json", help="Raw prediction cache JSON")
    parser.add_argument("--model", type=str, default=os.environ.get("GEMINI_MODEL") or DEFAULT_MODEL, help="Primary Gemini model ID")
    parser.add_argument("--locale", type=str, choices=("en", "id"), default="en", help="Triage output locale (default: en)")
    parser.add_argument("--delay", type=float, default=DEFAULT_DELAY_SECONDS, help="Rate-limit pause (seconds) between live API calls")
    parser.add_argument("--max-retries", type=int, default=DEFAULT_MAX_RETRIES, help="Max retries per model on transient errors (429/5xx)")
    parser.add_argument("--backoff-base", type=float, default=DEFAULT_BACKOFF_BASE, help="Base seconds for exponential backoff")
    parser.add_argument("--w-fp", type=int, default=DEFAULT_W_FP, help="False Positive cost weight (default: 1)")
    parser.add_argument("--w-fn", type=int, default=DEFAULT_W_FN, help="False Negative cost weight (default: 10)")
    parser.add_argument("--no-fallback", action="store_true", help="Disable production model fallback chain")
    parser.add_argument("--force-refresh", action="store_true", help="Re-query Gemini even when sample is already cached")
    parser.add_argument("--from-cache-only", action="store_true", help="Skip Gemini calls and compute metrics/charts from cache")
    parser.add_argument("--self-test", action="store_true", help="Run built-in unit assertions and exit")
    args = parser.parse_args()

    if args.self_test:
        run_self_test()
        return 0

    raw_cache = load_predictions_cache(args.cache)
    eval_records: list[dict[str, Any]] = []

    if args.from_cache_only:
        if not raw_cache:
            print(f"Error: prediction cache not found or empty at {args.cache}", file=sys.stderr)
            return 1

        # Re-sync labels from ground_truth.csv if available
        gt_by_key: dict[str, dict[str, Any]] = {}
        if args.input.exists():
            for gt in load_ground_truth_rows(args.input):
                gt_by_key[gt["sample_id"]] = gt
                if gt["file_name"]:
                    gt_by_key[gt["file_name"]] = gt

        for row in raw_cache.values():
            if row.get("error"):
                continue
            gt_match = gt_by_key.get(row["sample_id"]) or gt_by_key.get(row["file_name"])
            category = gt_match["category"] if gt_match else row["category"]
            true_hazard = gt_match["true_hazard"] if gt_match else int(row["true_hazard"])
            eval_records.append(
                {
                    **row,
                    "category": category,
                    "true_hazard": int(true_hazard),
                    "hazard_score": clamp_hazard_score(row["hazard_score"], 0),
                    "rule_triggered": str(row.get("rule_triggered", "")).lower() == "true",
                }
            )
    else:
        if not args.input.exists():
            print(
                f"Error: ground truth file not found at {args.input}. "
                f"Create {args.input} with columns file_name,category,true_hazard.",
                file=sys.stderr,
            )
            return 1

        api_key = resolve_api_key()
        gt_rows = load_ground_truth_rows(args.input)
        total = len(gt_rows)
        updated_cache_rows: list[dict[str, Any]] = []
        live_calls_made = 0

        for idx, row in enumerate(gt_rows, start=1):
            sid = row["sample_id"]
            file_name = row["file_name"]
            true_cat = row["category"]
            true_hazard = row["true_hazard"]
            raw_chips = row["symptom_chips"]
            symptoms = parse_symptom_chips(raw_chips)
            user_note = row["user_note"]
            rule_result = evaluate_deterministic_safety(symptoms, user_note)

            cached_row = raw_cache.get(sid) or (raw_cache.get(file_name) if file_name else None)
            if cached_row and not args.force_refresh and not cached_row.get("error"):
                pred_row = {
                    **cached_row,
                    "sample_id": sid,
                    "file_name": file_name,
                    "category": true_cat,
                    "true_hazard": true_hazard,
                    "rule_triggered": str(rule_result["triggered"]),
                    "matched_safety_rules": "|".join(rule_result["matchedRules"]),
                }
                print(
                    f"[{idx}/{total}] {file_name} (cached) -> pred={pred_row['pred_category']} "
                    f"score={pred_row['hazard_score']} (true_cat={true_cat}, true_h={true_hazard})"
                )
            else:
                if not api_key:
                    print(
                        "Error: GEMINI_API_KEY not found in environment variable (or .env.local).",
                        file=sys.stderr,
                    )
                    return 1

                if live_calls_made > 0 and args.delay > 0:
                    time.sleep(args.delay)

                img_path = (args.images_dir / file_name) if file_name else None
                if img_path is None or not img_path.exists():
                    print(f"Error: image file not found: {img_path}", file=sys.stderr)
                    return 1

                # Always use "Uploaded customer photo" to match production and avoid filename label leakage.
                prompt = build_user_prompt(user_note, symptoms, "Uploaded customer photo")
                t0 = time.perf_counter()
                live_calls_made += 1
                try:
                    parsed, actual_model = call_gemini_triage_with_retry(
                        api_key=api_key,
                        primary_model=args.model,
                        prompt=prompt,
                        image_path=img_path,
                        locale=args.locale,
                        max_retries=args.max_retries,
                        backoff_base=args.backoff_base,
                        allow_fallback=not args.no_fallback,
                    )
                    latency_ms = round((time.perf_counter() - t0) * 1000)
                    raw_alert = parsed.get("safety_alert")
                    clean_alert = str(raw_alert).strip() if raw_alert is not None and str(raw_alert).strip() else ""
                    score_fallback = 75 if clean_alert else 0
                    score = clamp_hazard_score(parsed.get("hazard_score"), score_fallback)
                    pred_cat = str(parsed.get("trade_category", "")).strip().lower()
                    pred_row = {
                        "sample_id": sid,
                        "file_name": file_name,
                        "category": true_cat,
                        "true_hazard": true_hazard,
                        "symptom_chips": raw_chips,
                        "user_note": user_note,
                        "pred_category": pred_cat,
                        "hazard_score": score,
                        "hazard_prob": round(score / 100.0, 2),
                        "ai_safety_alert": clean_alert,
                        "hazard_reasons": json.dumps(parsed.get("hazard_reasons") or [], ensure_ascii=False),
                        "issue_summary": str(parsed.get("issue_summary") or "").strip(),
                        "job_brief": str(parsed.get("job_brief") or "").strip(),
                        "estimated_price_min": parsed.get("estimated_price_min", ""),
                        "estimated_price_max": parsed.get("estimated_price_max", ""),
                        "rule_triggered": str(rule_result["triggered"]),
                        "matched_safety_rules": "|".join(rule_result["matchedRules"]),
                        "model_used": actual_model,
                        "latency_ms": latency_ms,
                        "error": "",
                    }
                    print(
                        f"[{idx}/{total}] {file_name} -> pred={pred_cat} score={score} "
                        f"(true_cat={true_cat}, true_h={true_hazard}, model={actual_model}, {latency_ms}ms)"
                    )
                except Exception as exc:
                    latency_ms = round((time.perf_counter() - t0) * 1000)
                    pred_row = {
                        "sample_id": sid,
                        "file_name": file_name,
                        "category": true_cat,
                        "true_hazard": true_hazard,
                        "symptom_chips": raw_chips,
                        "user_note": user_note,
                        "pred_category": "",
                        "hazard_score": 0,
                        "hazard_prob": 0.0,
                        "ai_safety_alert": "",
                        "hazard_reasons": "[]",
                        "issue_summary": "",
                        "job_brief": "",
                        "estimated_price_min": "",
                        "estimated_price_max": "",
                        "rule_triggered": str(rule_result["triggered"]),
                        "matched_safety_rules": "|".join(rule_result["matchedRules"]),
                        "model_used": args.model,
                        "latency_ms": latency_ms,
                        "error": str(exc)[:260],
                    }
                    print(f"[{idx}/{total}] {file_name} -> ERROR: {pred_row['error']}", file=sys.stderr)

            updated_cache_rows.append(pred_row)
            # Incremental checkpoint so Free Tier quota is preserved on interruption.
            save_predictions_cache(args.cache, args.cache_json, updated_cache_rows)

            if not pred_row.get("error"):
                eval_records.append(
                    {
                        **pred_row,
                        "true_hazard": int(pred_row["true_hazard"]),
                        "hazard_score": clamp_hazard_score(pred_row["hazard_score"], 0),
                        "rule_triggered": str(pred_row["rule_triggered"]).lower() == "true",
                    }
                )

    if not eval_records:
        print("Error: no valid predictions available to evaluate.", file=sys.stderr)
        return 1

    summary, sweep_rows = evaluate_predictions(
        eval_records,
        model_used=args.model,
        w_fp=args.w_fp,
        w_fn=args.w_fn,
        locale=args.locale,
    )
    (EVAL_DIR / "eval_summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    (EVAL_DIR / "eval_summary.md").write_text(
        render_eval_summary_md(summary, sweep_rows), encoding="utf-8"
    )
    write_sweep_csv(EVAL_DIR / "threshold_sweep.csv", sweep_rows)
    plot_cost_sensitivity_curve(EVAL_DIR / "cost_sensitivity_curve.png", sweep_rows, summary)

    print("\n=== Evaluation Summary ===")
    print(json.dumps(summary["optimal_decision"], indent=2, ensure_ascii=False))
    print(f"\nOutputs written to:\n- {EVAL_DIR / 'eval_summary.json'}\n- {EVAL_DIR / 'eval_summary.md'}\n- {EVAL_DIR / 'threshold_sweep.csv'}\n- {EVAL_DIR / 'cost_sensitivity_curve.png'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
