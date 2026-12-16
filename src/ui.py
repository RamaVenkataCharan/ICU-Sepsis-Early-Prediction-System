"""
ui.py

Design tokens, SVG components, Altair trend chart, CSS theming,
validation helpers, and safe prediction wrapper for SepsisLens.
"""

from __future__ import annotations

import importlib
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import altair as alt
import pandas as pd


# ============================================================
# Clinical Configuration & Presets (Preserved from Original)
# ============================================================

DEFAULT_AGE = 55
DEFAULT_ICULOS = 5

HEALTHY = {
    "age": 45,
    "iculos": 3,
    "HR": [68.0, 70.0, 69.0],
    "O2Sat": [99.0, 98.0, 99.0],
    "Temp": [36.6, 36.7, 36.6],
    "SBP": [125.0, 122.0, 120.0],
    "MAP": [88.0, 86.0, 85.0],
    "DBP": [72.0, 70.0, 70.0],
    "Resp": [14.0, 15.0, 14.0],
}
