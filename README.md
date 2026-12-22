<div align="center">

# SepsisLens — Early Sepsis Risk Prediction System

**Interactive 3D cardiopulmonary visualization (Three.js + GLTFLoader + OrbitControls), synchronized 3-hour ICU vital-signs matrix, and recall-optimized XGBoost model archive.**

[![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Streamlit](https://img.shields.io/badge/Streamlit-1.68%2B-FF4B4B?logo=streamlit&logoColor=white)](https://streamlit.io/)
[![Three.js](https://img.shields.io/badge/3D-Three.js_GLB-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Tests](https://img.shields.io/badge/Tests-5_JS_%2B_2_Python_Passing-2EA043)](#running-tests)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

[Overview](#overview) · [UI & UX Highlights](#ui--ux-highlights) · [3D Interactive Anatomy](#3d-interactive-anatomy) · [Architecture](#architecture--pipeline) · [Evaluation](#model-performance) · [Quickstart](#getting-started)

</div>

> [!CAUTION]
> **Educational and Research Use Only:** SepsisLens is a machine learning research demonstration built on historical ICU data (PhysioNet 2019). It is **not** a certified medical device, does not provide clinical diagnosis or treatment recommendations, and must never replace qualified clinical judgment.

---

## Overview

Sepsis progresses rapidly in intensive care units, where delayed recognition increases risk of organ dysfunction and mortality. Rather than scoring isolated vital-sign snapshots, **SepsisLens** models short-term physiological trajectories across **three consecutive hourly readings** (`2 h ago`, `1 h ago`, `Now`) to surface early warning signals before overt deterioration.

- **53 engineered clinical & temporal features** computed live from 7 vital signs plus patient age and ICU length of stay (`ICULOS`)
- **Patient-wise validation** (`GroupShuffleSplit`) ensuring zero patient overlap between training and holdout evaluation sets
- **Recall-first XGBoost classifier** tuned with `RandomizedSearchCV` to capture nearly 90% of positive sepsis observations in imbalanced ICU data
- **Transparent probability & risk stratification** (`< 45%` Low, `45%–69.9%` Medium, `≥ 70%` High) paired with **SHAP** interpretability
- **Resilient SepsisLens Streamlit workspace** with dual themes, interactive trend charts, input-change score invalidation, and graceful model-unavailable fallback

---

## UI & UX Highlights

The dashboard (`app.py` mounting `assets/sepsislens_3d.bundle.js` via `st.components.v2.component`) implements the 3-column **SepsisLens** layout:

| Capability | Design & Behavior |
|---|---|
| **Slim Top Header** | Pulse logo, **SepsisLens**, **Assessment**, **Model guide**, **Demo mode**, and **Light/Dark** toggle inside a `1600px` centered workspace. Next line: **Sepsis risk assessment**, sample selector, and separate form reset. |
| **Dual Color System** | **Dark Mode** (`#07121D` background, `#101F2F` surfaces, `#091724` controls, `#F4F8FD` / `#B5C8D9` text, `#50E6CA` accent, coral heart/high-risk) and legible **Light Mode** (`#F3F7FB`, white surfaces, `#007B74` controls) while retaining a dark 3D stage for contrast. |
| **3-Column Desktop Grid** | **Left (~39%):** `Patient details` (`Age` in years, `ICU stay` in hours) + `Vital signs` 7×3 matrix (`2 h ago`, `1 h ago`, lightly tinted `Now`, distinct selected-cell outline) + full-width `Run assessment` button. **Center (~33%):** `3D anatomy` WebGL stage, camera/motion controls, readout, and 3 native time-stop radios. **Right (~28%):** `Risk overview` semicircular gauge + summary modal (`ⓘ`) and `Vital trend` straight-line chart with clickable points and missing-value gaps. |
| **Illustrative Scoring & Safety** | **High-risk sample** displays fixed **89.8%** (`High risk`, `Illustrative result`); **Low-risk sample** displays **37.8%** (`Low risk`, `Illustrative result`). Selecting time stops, changing metrics, or orbiting the 3D anatomy keeps sample scores intact. Any edit to a patient field or vital reading immediately clears the score/marker and shows **Prediction unavailable** and **Review readings**. |
| **Responsive & Accessible** | 3 columns at `1600px` and `1366px`, full-width matrix above center/right cards on tablets (`768px`), single-column with expandable viewer and `"Back to readings"` on narrow phones (`390px`), `tabular-nums`, keyboard navigation, focus restoration, and illustrated SVG WebGL fallback. |

---

## 3D Interactive Anatomy

- **Bundled Local GLB + Three.js (`assets/cardiopulmonary_stylized.glb`):** Procedurally modeled original stylized geometry (`MIT License`, see [`assets/ASSET_CREDITS.md`](assets/ASSET_CREDITS.md)) loaded offline with `GLTFLoader` and `OrbitControls`—zero external CDN or remote model links.
- **Materials & Lighting:** Translucent ice-blue lungs with visible branching bronchi inside, trachea with cartilage rings, dimensional coral-red heart angled slightly viewer-right with modeled vessels (`AorticArch`, `PulmonaryTrunk`, `VenaCava`) attached during motion, restrained key/fill/rim lights, soft shadow, and faint elliptical base.
- **Raycasting & Bidirectional Sync:** Clicking the heart selects `Heart rate`, clicking a lung selects `Resp. rate`, and clicking major vessels selects `MAP` (click-vs-drag distinguished; all selections also available via inputs, dropdown, or organ pills).
- **Physiological Motion & Accessibility:** Subtle heartbeat (`60 / HR` s/cycle) and breathing (`60 / Resp` s/cycle) pause automatically on missing/invalid inputs, manual pause, or `prefers-reduced-motion`; `SpO₂` outlines the lungs, `SBP/MAP/DBP` emphasize the vessels, and `Temperature` presents a neutral overview without fever heatmaps.
- **Performance:** Form and chart render first; 3D asset lazy-loads cleanly; `ResizeObserver` keeps the model framed; `IntersectionObserver` and `visibilitychange` pause offscreen/hidden rendering; pixel ratio caps on mobile; idle rendering stops RAF; resources dispose on teardown.

---

## Architecture & Pipeline

```mermaid
flowchart LR
    A["3-Hour Patient Input<br/>(Age, ICULOS, 7 Vitals × 3 hrs)"] --> B["Input Validation<br/>(Range & BP Consistency)"]
    B --> C["Time-Series Feature Engineering<br/>(src/feature_engineering.py · 53 Features)"]
    C --> D["Latest Hour Selection<br/>& Exact 53-Column Order"]
    D --> E["Trained XGBoost Classifier<br/>(models/final_sepsis_model.pkl)"]
    E --> F["Probability & Risk Tier<br/>(Low <45% · Med <70% · High ≥70%)"]
    A --> G["Interactive Altair Trend Chart<br/>(Available Independently)"]
```

### Inference Contract (`src/predict.py`)

`predict_sepsis(patient_df)` accepts a 3-row chronological `pandas.DataFrame` for one `Patient_ID`, generates temporal features across the 3-hour window, extracts the latest hour (`iloc[[-1]]`), orders all 53 columns deterministically, and returns:

```python
{
    "prediction": 0 | 1,          # Binary class at model threshold 0.50
    "probability": float,         # Predicted sepsis probability in [0.0, 1.0]
    "risk_level": "Low" | "Medium" | "High",  # < 0.45 | [0.45, 0.70) | >= 0.70
}
```

---

## Feature Engineering (53 Features)

The model transforms 9 base inputs into 53 ordered features across temporal dynamics and clinical hemodynamics:

| Feature Group | Source Columns / Formula | Count | Clinical Signal |
|---|---|---:|---|
| **Baseline Context** | `Age`, `ICULOS` | 2 | Patient age and ICU stay duration |
| **Current Vitals** | `HR`, `O2Sat`, `Temp`, `SBP`, `MAP`, `DBP`, `Resp` | 7 | Instantaneous physiological state (`Now`) |
| **Lag (`_Lag1`)** | `shift(1)` per patient | 7 | Prior-hour baseline (`1 h ago`) |
| **Hourly Change (`_Change`)** | `diff()` per patient | 7 | Rate and direction of change |
| **Rolling Mean (`_RollingMean_3`)** | 3-hour rolling mean (`min_periods=1`) | 7 | Smoothed short-term trajectory |
| **Rolling Std (`_RollingStd_3`)** | 3-hour rolling std (`min_periods=2`) | 7 | Autonomic / hemodynamic variability |
| **Rolling Max (`_RollingMax_3`)** | 3-hour rolling max (`min_periods=1`) | 7 | Acute spikes (e.g., fever, tachycardia) |
| **Rolling Min (`_RollingMin_3`)** | 3-hour rolling min (`min_periods=1`) | 7 | Acute drops (e.g., hypotension, hypoxia) |
| **Clinical Ratios** | `PulsePressure = SBP − DBP`, `ShockIndex = HR / SBP` | 2 | Arterial compliance and circulatory shock index |
| **Total** | | **53** | |

---

## Model Performance

Evaluated on an unseen patient-wise holdout split (`310,997` hourly observations: `305,750` sepsis-negative, `5,247` sepsis-positive; `~1.69%` prevalence) in [`notebooks/03_Model_Optimization.ipynb`](notebooks/03_Model_Optimization.ipynb):

| Metric | Baseline XGBoost | Tuned XGBoost (`RandomizedSearchCV`) |
|---|---:|---:|
| **Accuracy** | 47.75% | 42.45% |
| **Precision** | 2.73% | 2.57% |
| **Recall** | 86.58% | **89.65%** |
| **F1 Score** | 5.29% | 4.99% |
| **ROC-AUC** | 0.7849 | **0.7902** |
| **PR-AUC** | 0.0942 | **0.0968** |

**Holdout Confusion Matrix (Tuned XGBoost):**

| | Predicted Negative | Predicted Positive |
|---|---:|---:|
| **Actual Negative (`305,750`)** | 127,321 (TN) | 178,429 (FP) |
| **Actual Positive (`5,247`)** | 543 (FN) | **4,704 (TP)** |

> **Why is accuracy 42.45% while recall is 89.65%?**  
> Because sepsis prevalence is ~1.69%, `scale_pos_weight` optimization intentionally shifts the decision boundary toward sensitivity so fewer true sepsis cases (`543 FN` vs `4,704 TP`) are missed, at the cost of higher false alarms (`2.57%` precision). Similarly, `0.0968` PR-AUC represents roughly **5.7×** the `~0.0169` random baseline, illustrating both meaningful ranking signal and the necessity of prospective clinical validation.

---

## Explainability (SHAP)

Global SHAP analysis (`notebooks/04_SHAP_Explainability.ipynb`) highlights the strongest feature contributions—including peak temperature (`Temp_RollingMax_3`), minimum arterial perfusion (`MAP_RollingMin_3`), `ShockIndex`, and respiratory trends (`Resp_RollingMean_3`).

<p align="center">
  <img src="screenshots/shap_summary.png" alt="SHAP Summary Beeswarm Plot" width="49%" />
  <img src="screenshots/shap_bar.png" alt="SHAP Mean Absolute Feature Importance" width="49%" />
</p>

---

## Repository Structure

```text
ICU-Sepsis-Early-Prediction-System/
├── app.py                              # Streamlit host mounting the SepsisLens 3D v2 component
├── package.json                        # Node build/test scripts (Three.js + esbuild)
├── requirements.txt                    # Python dependencies
├── LICENSE                             # Apache 2.0 License
├── assets/
│   ├── ASSET_CREDITS.md                # 3D mesh origin, MIT license & fidelity note
│   ├── cardiopulmonary_stylized.glb    # Bundled multi-part 3D heart/lungs/vessels GLB
│   └── sepsislens_3d.bundle.js         # Bundled Three.js + dashboard frontend
├── assets_src/
│   ├── anatomy3d.mjs                   # Three.js GLTFLoader, OrbitControls, raycasting & SVG fallback
│   ├── build_anatomy_glb.mjs           # Procedural GLB generator (GLTFExporter)
│   ├── charts.mjs                      # Semicircular risk gauge & 3-point gap-aware SVG chart
│   ├── dashboard.css                   # Responsive 39/33/28 layout, dark/light tokens & accessibility
│   ├── dashboard.mjs                   # Single-state DOM & Three.js controller
│   └── state.mjs                       # Sample presets, validation & selection sync engine
├── models/
│   └── final_sepsis_model.pkl          # Archived tuned XGBoost model
├── notebooks/                          # Data prep, model comparison, optimization & SHAP
├── screenshots/                        # SHAP explainability figures
├── src/
│   ├── evaluate.py                     # Classification evaluation helpers
│   ├── feature_engineering.py          # 53-feature temporal & clinical pipeline
│   └── predict.py                      # Archived ML inference helper
└── tests/
    ├── test_app.py                     # Streamlit AppTest & local asset checks
    └── test_dashboard.mjs              # JS state, sync, chart gap & GLB verification tests
```

---

## Getting Started

### 1. Clone & Set Up Environment

```bash
git clone https://github.com/RamaVenkataCharan/ICU-Sepsis-Early-Prediction-System.git
cd ICU-Sepsis-Early-Prediction-System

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

### 2. Build Frontend Assets (Optional — Pre-built in `assets/`)

```bash
npm install
npm run build
```

### 3. Run the Application

```bash
streamlit run app.py
```

Open `http://localhost:8501` in your browser. It launches directly with the **High-risk sample** (`Heart rate`, `Now`: `124 bpm`, illustrative score `89.8%`).

### 4. Running Tests

```bash
npm run test:ui
python -m unittest discover -s tests -v
```

- `tests/test_dashboard.mjs` (**5 tests**): verifies High-risk sample (`124 / 110 / 98 bpm`, `89.8%` fixed across time stops), `SpO₂` (`91%`) & `Resp. rate` (`28 /min`) selection, score invalidation on edit (`100 bpm` -> `Prediction unavailable` / `Review readings`), empty-cell em-dash & chart gaps, form reset vs camera reset, Low-risk sample (`37.8%`), blank form, validation, `60 / reading` cycle math, `prefers-reduced-motion`, and local `.glb` binary integrity.
- `tests/test_app.py` (**2 tests**): verifies `app.py` mounts the `sepsislens_3d_dashboard` v2 component cleanly in `AppTest`, local `.glb`/bundle files exist, and existing `src/predict.py` & `src/feature_engineering.py` modules remain intact.

---

## Dataset Setup (For Notebooks)

The pre-trained model (`models/final_sepsis_model.pkl`) is included so the web dashboard runs immediately. To re-run the training notebooks:

1. Download the [PhysioNet/Computing in Cardiology Challenge 2019](https://physionet.org/content/challenge-2019/) dataset and accept PhysioNet's terms.
2. Place the raw CSV inside `data/raw/Dataset.csv`.
3. Run `notebooks/01_Data_Preprocessing.ipynb` through `04_SHAP_Explainability.ipynb` sequentially.

*(Never commit raw clinical data or protected health information to version control.)*

---

## Limitations & Roadmap

- **Current Limitations:** Retrospective dataset evaluation only; first-hour missing history (`Lag1`/`Change`) is zero-filled without an explicit missingness indicator; low positive predictive value (`2.57%`) at the high-recall threshold; no probability calibration or confidence intervals; UI risk bands (`45%`, `70%`) are presentation tiers rather than clinically validated cutoffs.
- **Planned Enhancements:** Probability calibration (isotonic/Platt scaling), explicit `is_first_hour` indicator, sequence-native architectures (LSTM / Temporal Fusion Transformer), live per-patient SHAP waterfall explanations inside the dashboard, and REST API + model card packaging.

---

## Author & Acknowledgements

- **Maintainer:** [Rama Venkata Charan](https://github.com/RamaVenkataCharan)

Thanks to the **PhysioNet Challenge 2019** organizers, **XGBoost**, **SHAP**, **Altair**, and **Streamlit** open-source communities.

Distributed under the [Apache License 2.0](LICENSE).
