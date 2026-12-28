<div align="center">

# SepsisLens — Interactive 3D ICU Sepsis Early Prediction System
    
**Developed by [Mekala Rama Venkata Charan](https://github.com/RamaVenkataCharan)**

*An end-to-end clinical machine learning research system and interactive Three.js 3D physiological dashboard for early ICU sepsis risk assessment.*

[![Author](https://img.shields.io/badge/Author-Mekala%20Rama%20Venkata%20Charan-50E6CA?labelColor=07121D)](https://github.com/RamaVenkataCharan)
[![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Streamlit](https://img.shields.io/badge/Streamlit-1.68%2B-FF4B4B?logo=streamlit&logoColor=white)](https://streamlit.io/)
[![Three.js](https://img.shields.io/badge/3D_Engine-Three.js_%2B_GLB-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![XGBoost](https://img.shields.io/badge/ML_Model-XGBoost-189AB4)](https://xgboost.readthedocs.io/)
[![Tests](https://img.shields.io/badge/Automated_Tests-6_JS_%2B_2_Python_Passing-2EA043)](#verification--testing)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

[Live UI Preview](#live-ui-preview) · [Key Capabilities](#key-capabilities) · [3D Anatomy & Sync](#3d-anatomy--bidirectional-sync) · [ML Pipeline](#machine-learning-pipeline) · [Evaluation](#model-performance) · [Quickstart](#getting-started) · [Author](#author)

</div>

> [!CAUTION]
> **Educational & Research Use Only:** **SepsisLens** is an educational and research engineering project created by **Mekala Rama Venkata Charan** using the historical **PhysioNet Challenge 2019** dataset. It is **not** a clinical diagnostic device, performs no real-time clinical inference in the UI demo mode, and must never replace qualified medical judgment.

---

## Live UI Preview

### SepsisLens 3D Dashboard (`Assessment` View — Dark Mode)

<p align="center">
  <img src="screenshots/sepsislens_3d_dashboard.jpg" alt="SepsisLens Interactive 3D Dashboard by Mekala Rama Venkata Charan showing Patient Details, Vital Signs Matrix, 3D Heart & Lungs Anatomy, Risk Overview Gauge, and Vital Trend Chart" width="100%" />
</p>

The live interface uses a synchronized **three-column desktop layout (`39% / 33% / 28%`)** rendered inside an isolated Shadow DOM component (`st.components.v2.component`):

| Panel | Components & Behavior |
|---|---|
| **Left (~39%) — Clinical Input Matrix** | **Patient details** (`Age` in years, `ICU stay` in hours) paired with a 7-vital × 3-hour editable matrix (`2 h ago`, `1 h ago`, lightly tinted `Now`, distinct selected-cell outline) and full-width **Run assessment** action. |
| **Center (~33%) — Interactive 3D Anatomy** | WebGL stage powered by **Three.js + `GLTFLoader` + `OrbitControls`** rendering translucent ice-blue lungs with branching bronchi, ringed trachea, and a dimensional coral-red heart with attached major vessels, paired with camera/motion controls, dynamic readout (`124 bpm`), and 3 native time-stop radios. |
| **Right (~28%) — Risk & Trend Analytics** | **Risk overview** semicircular gauge (`89.8%` High risk `Illustrative result` for High-risk sample; `37.8%` Low risk for Low-risk sample; `Prediction unavailable` / `Review readings` for custom/edited data) with an accessible summary modal (`ⓘ`), plus a straight-line **Vital trend** chart with clickable points and missing-value gaps. |

---

## Key Capabilities

- **True 3D Stylized Cardiopulmonary Model:** Procedurally modeled binary `.glb` asset (`assets/cardiopulmonary_stylized.glb`) bundled offline with Three.js—zero external CDNs or unverified remote links.
- **Bidirectional Form–Anatomy–Chart Synchronization:** Focusing a table cell, clicking an organ mesh in 3D, changing the trend dropdown, or selecting a time stop (`2 h ago`, `1 h ago`, `Now`) keeps all three panels synchronized through a single shared JS state object without rebuilding the WebGL scene or losing input focus.
- **Safe Illustrative Scoring & Honest Empty States:** Selecting time stops, changing vitals in the dropdown, or rotating the 3D anatomy keeps sample scores intact (`89.8%` / `37.8%`). Editing any field immediately clears the prior score and displays **`Prediction unavailable`** and **`Review readings`**. Blank cells format as **`—`** (never `0`) and create clean gaps in the trend line.
- **Dual Theme & Responsive Breakpoints:** Dark mode (`#07121D` canvas, `#101F2F` cards, `#091724` controls, `#50E6CA` accent, coral heart/high-risk) and legible Light mode (`#F3F7FB` canvas, `#FFFFFF` cards, `#007B74` controls while preserving a dark 3D stage), scaling seamlessly across `1920px`, `1600px`, `1366px`, `768px` (tablet), and `390px` (mobile with `"Back to readings"`).
- **Accessibility & Performance Built-In:** `Inter` typography with `tabular-nums`, keyboard navigation, visible `:focus-visible` outlines, modal focus trap (`Escape` restores trigger focus), `prefers-reduced-motion` support, `ResizeObserver` framing, `IntersectionObserver` + `visibilitychange` offscreen pause, on-demand idle rendering, and an interactive SVG fallback when WebGL is unavailable.

---

## 3D Anatomy & Bidirectional Sync

```mermaid
flowchart LR
    A["Vital Signs Matrix<br/>(Focus / Edit 21 Cells)"] <--> S["Single Shared State<br/>(assets_src/state.mjs)"]
    B["3D Anatomy Canvas<br/>(Three.js Raycasting + GLB)"] <--> S
    C["Vital Trend SVG &<br/>Time-Stop Radios"] <--> S
    S --> D["Risk Overview Gauge<br/>(Illustrative Sample / Unavailable)"]
```

### Organ Selection & Motion Mapping

| Selected Metric | 3D Navigation Cue | Motion Formula / Behavior |
|---|---|---|
| **Heart rate (`HR`, bpm)** | Click **Heart** or select row/dropdown | Subtle systolic pulse timed at `60 / HR` seconds per cycle (vessels stay attached). |
| **Respiratory rate (`Resp`, `/min`)** | Click **Lungs / Bronchi** or select row | Gentle lung expansion timed at `60 / Resp` seconds per cycle. |
| **Oxygen saturation (`SpO₂`, `%`)** | Outlines the translucent lungs | Navigation cue only—does not fabricate oxygenation heatmaps. |
| **Blood pressure (`SBP`, `MAP`, `DBP`, `mmHg`)** | Click **Major Vessels** or select row | Emphasizes aorta, pulmonary trunk, and vena cava group. |
| **Temperature (`Temp`, `°C`)** | Neutral cardiopulmonary overview | Displays core thermometer readout without implying localized fever. |

*(Physiological motion automatically pauses on missing/invalid inputs, manual pause, or `prefers-reduced-motion`.)*

---

## Machine Learning Pipeline

Beyond the interactive frontend, this repository contains the full offline **PhysioNet Challenge 2019** modeling pipeline engineered by **Mekala Rama Venkata Charan**:

1. **Data Preprocessing (`notebooks/01_Data_Preprocessing.ipynb`):** Missing-value imputation, chronological sorting per patient, and patient-wise `GroupShuffleSplit` preventing data leakage across ICU stays.
2. **Temporal Feature Engineering (`src/feature_engineering.py`):** Transforms 9 raw clinical inputs into **53 ordered features** across a 3-hour window (`_Lag1`, `_Change`, `_RollingMean_3`, `_RollingStd_3`, `_RollingMax_3`, `_RollingMin_3`, `PulsePressure = SBP − DBP`, `ShockIndex = HR / SBP`).
3. **Model Comparison (`notebooks/02_Model_Comparison.ipynb`):** Benchmarks Logistic Regression, Random Forest, and XGBoost on severe class imbalance (~1.69% positive hourly rows).
4. **Hyperparameter Optimization (`notebooks/03_Model_Optimization.ipynb`):** Tunes `XGBClassifier` using `RandomizedSearchCV` with `scale_pos_weight` to maximize sepsis detection sensitivity, exported to `models/final_sepsis_model.pkl` and wrapped in `src/predict.py`.
5. **SHAP Explainability (`notebooks/04_SHAP_Explainability.ipynb`):** Global beeswarm and feature-importance attribution plots.

---

## Model Performance

Evaluated on an unseen patient-wise holdout split (**310,997** hourly ICU observations: **305,750** negative, **5,247** positive; `~1.69%` prevalence) in [`notebooks/03_Model_Optimization.ipynb`](notebooks/03_Model_Optimization.ipynb):

| Metric | Baseline XGBoost | Tuned XGBoost (`RandomizedSearchCV`) |
|---|---:|---:|
| **Accuracy** | 47.75% | 42.45% |
| **Precision** | 2.73% | 2.57% |
| **Recall (Sensitivity)** | 86.58% | **89.65%** |
| **F1 Score** | 5.29% | 4.99% |
| **ROC-AUC** | 0.7849 | **0.7902** |
| **PR-AUC** | 0.0942 | **0.0968** (~5.7× random baseline) |

**Holdout Confusion Matrix (Tuned XGBoost):**

| | Predicted Negative | Predicted Positive |
|---|---:|---:|
| **Actual Negative (`305,750`)** | 127,321 (TN) | 178,429 (FP) |
| **Actual Positive (`5,247`)** | 543 (FN) | **4,704 (TP)** |

### SHAP Global Explainability

<p align="center">
  <img src="screenshots/shap_summary.png" alt="SHAP Summary Beeswarm Plot by Mekala Rama Venkata Charan" width="49%" />
  <img src="screenshots/shap_bar.png" alt="SHAP Mean Absolute Feature Importance by Mekala Rama Venkata Charan" width="49%" />
</p>

Top global contributors include `ICULOS`, `Temp_RollingMax_3`, `MAP_RollingMin_3`, `HR_RollingMax_3`, `Resp_RollingMean_3`, and `ShockIndex`.

---

## Repository Structure

```text
ICU-Sepsis-Early-Prediction-System/
├── app.py                              # Streamlit host mounting SepsisLens 3D (by Mekala Rama Venkata Charan)
├── package.json                        # Three.js + esbuild build & Node test scripts
├── requirements.txt                    # Python dependencies
├── LICENSE                             # Apache 2.0 License
├── assets/
│   ├── ASSET_CREDITS.md                # 3D mesh origin, MIT license & fidelity note
│   ├── cardiopulmonary_stylized.glb    # Bundled multi-part 3D heart, lungs & vessels GLB
│   └── sepsislens_3d.bundle.js         # Bundled Three.js + Shadow DOM dashboard frontend
├── assets_src/
│   ├── anatomy3d.mjs                   # Three.js GLTFLoader, OrbitControls, raycasting & SVG fallback
│   ├── build_anatomy_glb.mjs           # Procedural GLB generator via Three.js GLTFExporter
│   ├── charts.mjs                      # Semicircular risk gauge & 3-point gap-aware SVG trend chart
│   ├── dashboard.css                   # Responsive 39/33/28 grid, dark/light tokens & focus styling
│   ├── dashboard.mjs                   # Shared-state DOM + Shadow DOM controller
│   └── state.mjs                       # Sample presets, validation & anatomy cue logic
├── models/
│   └── final_sepsis_model.pkl          # Trained tuned XGBoost model
├── notebooks/
│   ├── 01_Data_Preprocessing.ipynb     # Cleaning, imputation & patient-wise GroupShuffleSplit
│   ├── 02_Model_Comparison.ipynb       # Baseline model comparison
│   ├── 03_Model_Optimization.ipynb     # RandomizedSearchCV tuning & holdout metrics
│   └── 04_SHAP_Explainability.ipynb    # SHAP global & local feature attribution
├── screenshots/
│   ├── sepsislens_3d_dashboard.jpg     # Live SepsisLens 3D Dashboard UI screenshot
│   ├── shap_summary.png                # SHAP summary beeswarm plot
│   └── shap_bar.png                    # SHAP mean feature importance plot
├── src/
│   ├── evaluate.py                     # Classification metric suite
│   ├── feature_engineering.py          # 53-feature temporal & clinical engineering pipeline
│   └── predict.py                      # Archived XGBoost inference contract (predict_sepsis)
└── tests/
    ├── test_app.py                     # Streamlit AppTest & asset verification tests
    └── test_dashboard.mjs              # JS state, sync, chart gap & Shadow DOM preservation tests
```

---

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/RamaVenkataCharan/ICU-Sepsis-Early-Prediction-System.git
cd ICU-Sepsis-Early-Prediction-System
```

### 2. Python Environment Setup

```bash
python -m venv .venv
```

**Windows (PowerShell):**
```powershell
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

**macOS / Linux:**
```bash
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### 3. Rebuild 3D Assets *(Optional — pre-built assets are committed in `assets/`)*

```bash
npm install
npm run build
```

### 4. Launch Locally

```bash
streamlit run app.py
```

Open `http://localhost:8501` in your browser. The app initializes on **High-risk sample** (`Heart rate`, `Now`: `124 bpm`, illustrative score `89.8%`).

---

## Verification & Testing

Run both the JavaScript frontend suite and Python Streamlit host suite from the repository root:

```bash
npm run test:ui
python -m unittest discover -s tests -v
```

- **`tests/test_dashboard.mjs` (6 tests passing):** Verifies High-risk sample values (`124 / 110 / 98 bpm`, `89.8%` fixed across time stops), `SpO₂` (`91%`) and `Resp. rate` (`28 /min`) selection, immediate score clearing on input edits (`100 bpm` → `Prediction unavailable` / `Review readings`), em-dash missing values and chart gaps, form reset vs camera pose preservation, Low-risk sample (`37.8%`), blank form, input validation, `60 / reading` cycle math, `prefers-reduced-motion`, valid `glTF` binary header, and Shadow DOM `#sepsislens-mount` stylesheet preservation.
- **`tests/test_app.py` (2 tests passing):** Verifies `app.py` mounts `sepsislens_3d_dashboard` cleanly across reruns in `AppTest`, local `.glb`/bundle files exist, and `src/predict.py` & `src/feature_engineering.py` remain intact.

---

## Dataset Setup (To Re-Run Training Notebooks)

1. Download the [PhysioNet/Computing in Cardiology Challenge 2019](https://physionet.org/content/challenge-2019/) dataset and accept its data use agreement.
2. Save the raw CSV to `data/raw/Dataset.csv`.
3. Execute `notebooks/01_Data_Preprocessing.ipynb` through `04_SHAP_Explainability.ipynb` sequentially.

*(Do not commit raw patient data or protected health information.)*

---

## Asset Credits & Limitations

- **3D Model Asset (`assets/cardiopulmonary_stylized.glb`):** Procedurally modeled stylized anatomy authored by **Mekala Rama Venkata Charan** via `assets_src/build_anatomy_glb.mjs` (`MIT License`), documented in [`assets/ASSET_CREDITS.md`](assets/ASSET_CREDITS.md). Stylized geometry for educational UI navigation only—not a medical scan.
- **Libraries:** Three.js (`three`, `OrbitControls`, `GLTFLoader`) and `esbuild` under MIT License; PhysioNet 2019 ICU Challenge dataset for offline ML modeling.
- **Known Limitations:** Retrospective dataset evaluation only; first-hour missing history (`_Lag1`/`_Change`) is zero-filled; low positive predictive value (`2.57%`) at the recall-prioritized threshold; UI demo scores (`89.8%`, `37.8%`) are fixed illustrative presets with no live clinical inference.

---

## Author

**Mekala Rama Venkata Charan**
- GitHub: [@RamaVenkataCharan](https://github.com/RamaVenkataCharan)
- Email: [ramavenkatacharan@gmail.com](mailto:ramavenkatacharan@gmail.com)
- Repository: [ICU-Sepsis-Early-Prediction-System](https://github.com/RamaVenkataCharan/ICU-Sepsis-Early-Prediction-System)

---

## License

Licensed under the [Apache License 2.0](LICENSE) — © 2026 **Mekala Rama Venkata Charan**.
