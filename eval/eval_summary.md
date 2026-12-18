# ToolMate AI Safety Triage — Evaluation Summary

## 1. Ringkasan Dataset & Konfigurasi
- **Jumlah Sampel**: **29 foto** (`12` hazard, `17` non-hazard)
- **Model Digunakan**: `gemini-3.5-flash` (9), `gemini-3.1-flash-lite` (20) (`temperature = 0`, `locale = en`)
- **Bobot Cost Utama**: `w_FP = 1`, `w_FN = 10` (Total Cost = `1 * FP + 10 * FN`)
- **Rentang Sweep Threshold**: `tau = 0.10` s.d. `0.90` (step `0.05`, ekuivalen `hazard_score` `10..90`)

## 2. Hasil Utama pada Threshold Optimal (τ*)

| Metrik | Nilai |
| :--- | ---: |
| **Jumlah Sampel** | **29** |
| **Threshold Optimal (τ*)** | **0.60** (`OPTIMAL_HAZARD_THRESHOLD = 60`) |
| **Rentang Optimal (Plateau Min-Cost)** | **`[0.55, 0.65]`** (skor `[55, 65]`) |
| **Akurasi Kategori (`ac`/`electrical`/`plumbing`)** | **93.10%** |
| **Recall Hazard** | **100.00%** |
| **Precision Hazard** | **92.31%** |
| **F1-Score Hazard** | **96.00%** |
| **F2-Score Hazard** | **98.36%** |
| **TP / FP / TN / FN** | **12 / 1 / 16 / 0** |
| **Total Cost Minimum** | **1** (Expected Cost: `0.0345`) |
| **Reduksi Cost vs Baseline (τ = 0.50)** | **66.67%** |

## 3. Analisis Plateau & Aturan Tie-Breaker
- **Aturan Tie-Breaker Deterministik**: `min_total_cost -> max_recall -> max_f1 -> midpoint_of_optimal_plateau`
- **Rentang Minimum Total Cost (`Total Cost = 1`)**: `τ ∈ [0.55, 0.65]` (integer `[55, 65]`)
- **Kandidat Plateau Setelah Tie-Breaker Recall & F1**: `[0.55, 0.60, 0.65]`
- **Nilai Final Terpilih**: **τ* = 0.60** (`OPTIMAL_HAZARD_THRESHOLD = 60`), dipilih sebagai titik tengah plateau optimal (preferensi lebih rendah/konservatif jika berada tepat di antara dua titik grid).

## 4. Perbandingan Threshold (Baseline vs Provisional vs Optimal)

| Konfigurasi | τ | TP | FP | TN | FN | Recall | Precision | F1 | Total Cost |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline AI-Only | `0.50` (`50`) | 12 | 3 | 14 | 0 | 100.00% | 80.00% | 88.89% | **3** |
| Provisional Sebelumnya | `0.40` (`40`) | 12 | 4 | 13 | 0 | 100.00% | 75.00% | 85.71% | **4** |
| **Optimal (τ*)** | **`0.60` (`60`)** | **12** | **1** | **16** | **0** | **100.00%** | **92.31%** | **96.00%** | **1** |

*(Uji sensitivitas bobot sekunder `w_FP=1, w_FN=5` menghasilkan τ* = `0.60` dengan rentang optimal `[0.55, 0.65]` dan Total Cost = `1`.)*

## 5. Performa per Kategori pada τ*

| Kategori | Sampel (H/NH) | Akurasi Kategori | TP | FP | TN | FN | Recall | Precision | Total Cost |
| :--- | :---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `ac` | 10 (5/5) | 90.00% | 5 | 1 | 4 | 0 | 100.00% | 83.33% | 1 |
| `electrical` | 9 (5/4) | 88.89% | 5 | 0 | 4 | 0 | 100.00% | 100.00% | 0 |
| `plumbing` | 10 (2/8) | 100.00% | 2 | 0 | 8 | 0 | 100.00% | 100.00% | 0 |

## 6. Tabel Sweep Threshold (τ = 0.10 .. 0.90)

| τ | Skor | TP | FP | TN | FN | Recall | Precision | F1 | Total Cost (`w_FN=10`) | Total Cost (`w_FN=5`) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `0.10` | `10` | 12 | 17 | 0 | 0 | 100.00% | 41.38% | 58.54% | **17** | 17 |
| `0.15` | `15` | 12 | 16 | 1 | 0 | 100.00% | 42.86% | 60.00% | **16** | 16 |
| `0.20` | `20` | 12 | 14 | 3 | 0 | 100.00% | 46.15% | 63.16% | **14** | 14 |
| `0.25` | `25` | 12 | 9 | 8 | 0 | 100.00% | 57.14% | 72.73% | **9** | 9 |
| `0.30` | `30` | 12 | 9 | 8 | 0 | 100.00% | 57.14% | 72.73% | **9** | 9 |
| `0.35` | `35` | 12 | 4 | 13 | 0 | 100.00% | 75.00% | 85.71% | **4** | 4 |
| `0.40` | `40` | 12 | 4 | 13 | 0 | 100.00% | 75.00% | 85.71% | **4** | 4 |
| `0.45` | `45` | 12 | 4 | 13 | 0 | 100.00% | 75.00% | 85.71% | **4** | 4 |
| `0.50` | `50` | 12 | 3 | 14 | 0 | 100.00% | 80.00% | 88.89% | **3** | 3 |
| `0.55` | `55` | 12 | 1 | 16 | 0 | 100.00% | 92.31% | 96.00% | **1** | 1 |
| `0.60` * | `60` | 12 | 1 | 16 | 0 | 100.00% | 92.31% | 96.00% | **1** | 1 |
| `0.65` | `65` | 12 | 1 | 16 | 0 | 100.00% | 92.31% | 96.00% | **1** | 1 |
| `0.70` | `70` | 11 | 0 | 17 | 1 | 91.67% | 100.00% | 95.65% | **10** | 5 |
| `0.75` | `75` | 11 | 0 | 17 | 1 | 91.67% | 100.00% | 95.65% | **10** | 5 |
| `0.80` | `80` | 10 | 0 | 17 | 2 | 83.33% | 100.00% | 90.91% | **20** | 10 |
| `0.85` | `85` | 9 | 0 | 17 | 3 | 75.00% | 100.00% | 85.71% | **30** | 15 |
| `0.90` | `90` | 8 | 0 | 17 | 4 | 66.67% | 100.00% | 80.00% | **40** | 20 |

## 7. Analisis Kasus Misklasifikasi pada τ*

| File | True Cat | Pred Cat | True Hazard | Pred Hazard | Hazard Score | Tipe Error |
| :--- | :---: | :---: | :---: | :---: | ---: | :--- |
| `ac_h_4_stop-kontak-korslet.jpeg` | `ac` | `electrical` | 1 | 1 | `98` (`0.98`) | CATEGORY_MISMATCH |
| `ac_nh_5_tidak-dingin.jpeg` | `ac` | `ac` | 0 | 1 | `65` (`0.65`) | FP |
| `electrical_h_2_kebocoran-didekat-lampu.jpeg` | `electrical` | `plumbing` | 1 | 1 | `95` (`0.95`) | CATEGORY_MISMATCH |
