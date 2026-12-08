# ToolMate Cost-Sensitive Safety Triage Evaluation

This harness calibrates the hazard decision threshold (`OPTIMAL_HAZARD_THRESHOLD` in `lib/safetyRules.ts`) and compares Baseline AI-Only (`tau = 50`, no override) against Hybrid Cost-Sensitive Triage (`tau*` + Deterministic Safety Override).

## 1. Prepare Dataset

1. Place real or curated home-repair test photos in `eval/images/`.
2. Copy `eval/ground_truth.template.csv` to `eval/ground_truth.csv` and populate your labeled rows:
   - `sample_id`: unique row ID (e.g., `S001`)
   - `image_file`: filename inside `eval/images/`
   - `true_category`: `ac`, `plumbing`, or `electrical`
   - `true_hazard`: `1` (immediate electrical/fire/gas/water-near-power hazard) or `0` (safe/routine)
   - `symptom_chips`: pipe-delimited (`|`) UI chips, or empty string `""`
   - `user_note`: homeowner description (ID or EN)
   - `hazard_rationale`: short ground-truth justification

## 2. Run Evaluation

Ensure `GEMINI_API_KEY` is set in `.env.local` or your shell environment.

Recommended (isolated ephemeral environment via `uv`, includes `google-genai` and `matplotlib`):

```bash
uv run eval/run_eval.py
```

Alternative with system Python 3 (uses stdlib REST fallback if `google-genai` is not installed):

```bash
python3 eval/run_eval.py
```

Useful flags:
- `--from-cache-only`: recompute threshold sweep, metrics, and chart from `eval/raw_predictions.csv` without making new API calls.
- `--force-refresh`: ignore `eval/raw_predictions.csv` and re-query Gemini for all rows.
- `--model gemini-3.5-flash`: override the default model.
- `--self-test`: run built-in assertions verifying deterministic rules, threshold decisions, and cost metrics.

## 3. Outputs & Calibration

- `eval/raw_predictions.csv`: cached raw Gemini outputs (`temperature = 0`) per `sample_id`.
- `eval/threshold_sweep.csv`: full metrics across `tau = 10..90` (step 5) for both `ai_only` and `hybrid`.
- `eval/summary_metrics.json`: Baseline (`tau = 50`) vs Hybrid optimal `tau*` for `(w_FP=1, w_FN=5)` and `(w_FP=1, w_FN=10)`, including TP, FP, TN, FN, Category Accuracy, Hazard Recall, FNR, Precision, F2-Score, Total Cost, Expected Cost, Cost-Weighted Accuracy, and Cost Reduction %.
- `eval/cost_sensitivity_curve.png`: two-panel cost curve styled in ToolMate red (`#E63E32`) and espresso (`#302421`).

After evaluating your real dataset, update `OPTIMAL_HAZARD_THRESHOLD` in `lib/safetyRules.ts` to the calibrated `recommended_threshold` from `eval/summary_metrics.json`.
