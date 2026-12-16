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
