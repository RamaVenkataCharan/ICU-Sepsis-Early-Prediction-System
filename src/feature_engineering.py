"""
feature_engineering.py

Contains all feature engineering functions used for
Sepsis Early Risk Prediction.

Author: Mukundan D
"""

import pandas as pd

# ============================================================
# Vital Sign Columns
# ============================================================

VITALS = [
    "HR",
    "O2Sat",
    "Temp",
    "SBP",
    "MAP",
    "DBP",
    "Resp"
]


# ============================================================
# Lag Features
# ============================================================

def create_lag_features(df):
    """
    Creates previous-hour (Lag1) features
    for every vital sign.
    """

    for col in VITALS:
        df[f"{col}_Lag1"] = (
            df.groupby("Patient_ID")[col]
            .shift(1)
        )

    return df
