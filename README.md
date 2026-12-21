# SepsisLens: Early Sepsis Risk Prediction

[![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/) 
[![Streamlit](https://img.shields.io/badge/Streamlit-Application-FF4B4B?logo=streamlit&logoColor=white)](https://streamlit.io/)
[![XGBoost](https://img.shields.io/badge/Model-XGBoost-189AB4)](https://xgboost.readthedocs.io/)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

**SepsisLens** is an end-to-end machine learning system that estimates sepsis risk from three consecutive hours of ICU vital-sign data. It combines time-series feature engineering, gradient-boosted classification, model explainability, and an interactive Streamlit interface.

> **Educational and research use only.** This application does not provide medical diagnosis or treatment recommendations and must not replace clinical judgment.

---

## Table of Contents

- [Why SepsisLens](#why-sepsislens)
- [Application Preview](#application-preview)
- [System Overview](#system-overview)
- [Model and Data Pipeline](#model-and-data-pipeline)
- [Model Performance](#model-performance)
- [Feature Set](#feature-set)
- [Technology Stack](#technology-stack)
- [Repository Structure](#repository-structure)
- [Getting Started](#getting-started)
- [Running the Application](#running-the-application)
- [Running Tests](#running-tests)
- [Dataset Setup](#dataset-setup)
- [Explainability](#explainability)
- [Limitations and Future Work](#limitations-and-future-work)
- [Author and Acknowledgements](#author-and-acknowledgements)
- [License](#license)

---

## Why SepsisLens

Sepsis can progress rapidly in intensive care settings, and delayed recognition is associated with increased morbidity and mortality. This project focuses on recognizing changes in a patient's vital signs across time rather than treating each hour as an independent observation.

The system provides:

- **53 model features**, including current values and derived temporal signals
- **Patient-level validation**, preventing records from the same patient entering both training and test sets
- **Recall-focused model selection** for a highly imbalanced clinical classification task
- **Probability and risk-level outputs** for Low, Medium, and High risk categories
- **SHAP-based explainability** for global and local model interpretation
- **A tested Streamlit interface** with healthy and high-risk demonstration presets

---

## Application Preview

### Main Assessment Dashboard

![SepsisLens home page](screenshots/homepage.png)

### Healthy Patient Example

![Healthy patient prediction](screenshots/healthypatient.png)

### High-Risk Patient Example

![High-risk patient prediction](screenshots/riskpatient.png)

---

## System Overview

```text
Three hourly patient observations
        |
        v
Streamlit input and validation
        |
        v
Time-series feature engineering
  - Lag
  - Change
  - Rolling mean
  - Rolling standard deviation
  - Rolling minimum
  - Rolling maximum
  - Pulse pressure
  - Shock index
        |
        v
XGBoost probability prediction
        |
        v
Risk classification and dashboard result
```

The application loads the serialized model from `models/final_sepsis_model.pkl`. It derives features for all three observations, keeps the latest hour for inference, and outputs:

- Predicted class: healthy or sepsis risk
- Sepsis probability
- Risk level:
  - Low: `< 0.45`
  - Medium: `0.45 <= probability < 0.70`
  - High: `>= 0.70`

These thresholds are application-level presentation thresholds, not independently validated clinical decision thresholds.

---

## Model and Data Pipeline

### 1. Data Preparation

The project uses the [PhysioNet/Computing in Cardiology Challenge 2019](https://physionet.org/content/challenge-2019/) dataset.

Preprocessing includes:

- Missing-value handling
- Chronological ordering within each patient
- Patient-wise train/test partitioning with `GroupShuffleSplit`
- Time-series feature generation
- Class-imbalance-aware model training

The patient-level split is critical: records from one patient must not appear in both training and test partitions, as that would leak patient-specific information and inflate evaluation metrics.

### 2. Feature Engineering

For each supported vital sign, the pipeline calculates:

- Previous-hour lag
- Hour-to-hour change
- Three-hour rolling mean
- Three-hour rolling standard deviation
- Three-hour rolling maximum
- Three-hour rolling minimum

It also calculates pulse pressure and the shock index:

```text
Pulse Pressure = SBP - DBP
Shock Index    = Heart Rate / SBP
```

Missing values created by the first-hour lag or change calculations are filled with zero.

### 3. Model Development

The notebook workflow evaluates and compares:

- Logistic Regression
- Random Forest
- XGBoost

XGBoost was selected for the final implementation. Hyperparameters were optimized with `RandomizedSearchCV`, including tree count, depth, learning rate, child weight, gamma, subsampling, feature subsampling, and positive-class weighting.

The experimentation workflow is organized into:

1. `01_Data_Preprocessing.ipynb`
2. `02_Model_Comparison.ipynb`
3. `03_Model_Optimization.ipynb`
4. `04_SHAP_Explainability.ipynb`

---

## Model Performance

The reported holdout metrics for the final tuned XGBoost model are:

| Metric | Holdout Result |
|---|---:|
| Accuracy | 42.46% |
| Precision | 2.57% |
| Recall | 89.65% |
| F1 Score | 4.99% |
| ROC-AUC | 0.7903 |
| PR-AUC | 0.0976 |

Accuracy is not the primary objective in this configuration. The test set is extremely imbalanced, so overall accuracy can be misleading. Recall is prioritized because a false negative—a patient with sepsis predicted as healthy—has greater potential clinical cost than a false positive.

### Interpretation

- **ROC-AUC 0.7903:** the model separates positive and negative observations better than a random ordering.
- **PR-AUC 0.0976:** a more informative metric for this low-prevalence dataset.
- **Recall 89.65%:** the model identifies most of the positive cases in the reported holdout evaluation.
- **Precision 2.57%:** false alarms remain frequent, reflecting the severe class imbalance and recall-focused operating point.

With a reported sepsis prevalence of approximately 1.8%, a random classifier would have a PR-AUC near 0.018. The reported 0.0976 PR-AUC is roughly five times that baseline, but it remains unsuitable for unsupervised clinical use.

---

## Feature Set

The inference pipeline uses 53 features:

| Category | Features | Count |
|---|---|---:|
| Current patient attributes | Age, ICULOS | 2 |
| Current vital signs | HR, O2Sat, Temp, SBP, MAP, DBP, Resp | 7 |
| Lag features | One previous-hour value for each vital | 7 |
| Change features | One-hour difference for each vital | 7 |
| Rolling means | Three-hour mean for each vital | 7 |
| Rolling standard deviations | Three-hour variability for each vital | 7 |
| Rolling maximums | Three-hour maximum for each vital | 7 |
| Rolling minimums | Three-hour minimum for each vital | 7 |
| Clinical features | Pulse Pressure, Shock Index | 2 |
| **Total** | | **53** |

---

## Technology Stack

| Area | Technology |
|---|---|
| Language | Python |
| Application | Streamlit |
| Data processing | Pandas, NumPy |
| Machine learning | Scikit-learn, XGBoost |
| Explainability | SHAP |
| Model serialization | Joblib |
| Visualization | Matplotlib, Altair |
| Testing | Python `unittest`, Streamlit AppTest |

---

## Repository Structure

```text
ICU-Sepsis-Early-Prediction-System/
├── app.py                         # Streamlit application entry point
├── requirements.txt               # Runtime dependencies
├── models/
│   └── final_sepsis_model.pkl     # Serialized tuned XGBoost model
├── notebooks/
│   ├── 01_Data_Preprocessing.ipynb
│   ├── 02_Model_Comparison.ipynb
│   ├── 03_Model_Optimization.ipynb
│   └── 04_SHAP_Explainability.ipynb
├── src/
│   ├── feature_engineering.py     # Temporal and clinical feature pipeline
│   ├── predict.py                 # Model loading and inference
│   ├── evaluate.py                # Classification metrics
│   └── ui.py                      # UI components, themes, and validation
├── screenshots/                   # Application and SHAP screenshots
└── tests/
    └── test_app.py                # Streamlit UI and prediction tests
```

---

## Getting Started

### Prerequisites

- Python 3.9 or newer
- `pip`
- Optional: virtual environment support

### Installation

```bash
git clone https://github.com/RamaVenkataCharan/ICU-Sepsis-Early-Prediction-System.git
cd ICU-Sepsis-Early-Prediction-System

python -m venv .venv
source .venv/bin/activate

python -m pip install --upgrade pip
pip install -r requirements.txt
```

On Windows:

```powershell
.venv\Scripts\activate
```

---

## Running the Application

Start the Streamlit interface from the repository root:

```bash
streamlit run app.py
```

Open the local URL shown in the terminal, usually `http://localhost:8501`.

To use the dashboard:

1. Enter the patient's age and ICU length of stay.
2. Provide three consecutive hourly readings for HR, O2Sat, temperature, SBP, MAP, DBP, and respiratory rate.
3. Select **Run assessment**.
4. Review the probability, risk level, feature trends, and model information.

The **Healthy patient** and **High-risk patient** presets provide demonstration inputs.

---

## Running Tests

Run the automated test suite from the repository root:

```bash
python -m unittest discover -s tests -v
```

The tests cover application rendering, navigation, dark/light themes, input presets, trend charts, validation behavior, model fallback handling, and prediction equivalence.

---

## Dataset Setup

The raw PhysioNet dataset is not bundled in this repository.

1. Download the [PhysioNet Challenge 2019 dataset](https://physionet.org/content/challenge-2019/).
2. Accept the dataset terms and follow PhysioNet's access instructions.
3. Create the local data directories:

```text
data/
├── raw/
└── processed/
```

4. Place the challenge files in `data/raw/`.
5. Run `notebooks/01_Data_Preprocessing.ipynb` to reproduce the data preparation workflow.

Do not commit raw patient data or other protected health information unless it is explicitly approved for redistribution and compliant with applicable privacy requirements.

---

## Explainability

### SHAP Summary

The SHAP summary plot shows the direction and magnitude of feature effects across the test population.

![SHAP summary plot](screenshots/shap_summary.png)

### SHAP Feature Importance

The SHAP bar plot ranks features by mean absolute contribution.

![SHAP feature importance](screenshots/shap_bar.png)

SHAP is used here to improve model transparency and support diagnosis of model behavior. It does not establish causality or replace clinical interpretation.

---

## Limitations and Future Work

### Current Limitations

- The model was evaluated on historical data and has not been validated prospectively in a real clinical workflow.
- The operating point produces high recall but many false positives.
- Accuracy and prevalence-dependent metrics must not be interpreted without the underlying class distribution.
- Initial hourly observations have no prior history; lag and change values are initialized with zero.
- The three-hour demo window may not represent a complete ICU patient timeline.
- The UI thresholds are risk presentation categories, not approved clinical thresholds.
- The application does not provide calibration reporting or confidence intervals.
- The model cannot infer clinical information that is not present in its feature set.

### Recommended Improvements

- Add external, temporal, and prospective validation
- Calibrate probabilities and validate operating thresholds
- Report confusion matrix, sensitivity, specificity, and confidence intervals
- Introduce an explicit missing-history indicator
- Evaluate LSTM, Temporal Fusion Transformer, or other sequence-native models
- Add per-patient monitoring and real-time longitudinal updates
- Generate a model card and data sheet
- Add API deployment, authentication, and audit logging
- Integrate with secure EHR systems only after formal clinical and regulatory review

---

## Author and Acknowledgements

**Repository owner:** [Rama Venkata Charan](https://github.com/RamaVenkataCharan)

The source modules identify Mukundan D as an author of the original implementation.

Special thanks to:

- The [PhysioNet 2019 Challenge](https://physionet.org/content/challenge-2019/) organizers and data contributors
- The XGBoost development community
- The SHAP maintainers
- The Streamlit and open-source Python communities

---

## License

This project is distributed under the [Apache License 2.0](LICENSE).

This repository is for education and research. Use in clinical, diagnostic, or regulatory contexts requires independent validation, appropriate governance, and qualified medical oversight.
