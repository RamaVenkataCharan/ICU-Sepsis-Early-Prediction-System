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
