"""
predict.py

Loads the trained XGBoost model and predicts
the risk of Sepsis for a patient.
"""

import joblib
import pandas as pd

from src.feature_engineering import engineer_features

# ============================================================
# Load Trained Model
# ============================================================

MODEL_PATH = "models/final_sepsis_model.pkl"

model = joblib.load(MODEL_PATH)

