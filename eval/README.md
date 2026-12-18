# ToolMate Cost-Sensitive Safety Triage Evaluation

Benchmark by **Farabi Azzam** (Team Bibit Sawit). This harness calibrates the hazard threshold `OPTIMAL_HAZARD_THRESHOLD` in `lib/safetyRules.ts`. It compares a Baseline AI-Only decision (`tau = 50`, no override) against Hybrid triage (`tau*` plus the deterministic safety override).

## Result (29 photos)

`tau* = 0.60` (`OPTIMAL_HAZARD_THRESHOLD = 60`). Total cost is at its minimum across `tau` 0.55 to 0.65 for both `w_FN = 10` and `w_FN = 5` (with `w_FP = 1`).

| | TP | FN | FP | TN | Total cost (`w_FN = 10`) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Baseline `tau = 0.50` | 12 | 0 | 3 | 14 | 3 |
| Previous provisional `tau = 0.40` | 12 | 0 | 4 | 13 | 4 |
| **Calibrated `tau* = 0.60`** | **12** | **0** | **1** | **16** | **1** |

Hazard recall 100.00%, precision 92.31%, binary hazard accuracy 96.55% (28/29), category accuracy 93.10% (27/29). Both category misses were still flagged High Risk. Full tables: [`eval_summary.md`](eval_summary.md).

Dataset: AC 10 (5 hazard / 5 non-hazard), Electrical 9 (5 / 4), Plumbing 10 (2 / 8). Sources and attribution: [`source.txt`](source.txt).

Model note: the run asked for `gemini-3.5-flash` at `temperature = 0`, but 20 of the 29 calls fell back to `gemini-3.1-flash-lite` through the production fallback chain (`eval_summary.json` → `models_used_breakdown`).

## Files

| File | What it holds |
| :--- | :--- |
| `images/` | 29 labelled photos, 1024 px max side, JPEG q82, metadata stripped |
| `ground_truth.csv` | `file_name, category, true_hazard` for each photo |
| `ground_truth.template.csv` | Extended schema template (symptom chips, user note, rationale) |
| `predictions.csv`, `predictions.json` | Cached raw Gemini outputs per photo |
| `threshold_sweep.csv` | Metrics for `tau = 10..90` (step 5), AI-only and hybrid |
| `eval_summary.json`, `eval_summary.md` | Baseline vs provisional vs `tau*`, per-category metrics, misclassified samples |
| `cost_sensitivity_curve.png` | Two-panel cost curve (`w_FN = 10` and `w_FN = 5`) |
| `run_eval.py` | The harness (mirrors `lib/safetyRules.ts` and the `/api/triage` prompt) |

## Running it

Set `GEMINI_API_KEY` in `.env.local` or your shell.

```bash
uv run eval/run_eval.py                    # isolated env with google-genai + matplotlib
python3 eval/run_eval.py                   # system Python, stdlib REST fallback
python3 eval/run_eval.py --self-test       # offline assertions, no API calls
python3 eval/run_eval.py --from-cache-only # recompute sweep and chart from predictions.csv
```

`--force-refresh` re-queries Gemini for every row and will overwrite the published numbers. Don't use it on this dataset unless you mean to recalibrate. The cached predictions came from the original full-resolution photos, so a fresh run on the compressed copies may shift scores slightly.
