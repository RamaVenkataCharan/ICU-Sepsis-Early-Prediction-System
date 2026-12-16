"""
tests/test_app.py

Automated verification for SepsisLens UI, state transitions,
theme tokens, model unavailability handling, and prediction equivalence.
"""

from __future__ import annotations

import pathlib
import unittest
from unittest.mock import patch

from streamlit.testing.v1 import AppTest

from src.predict import predict_sepsis
from src.ui import (
    DARK_THEME,
    HEALTHY,
    HIGH_RISK,
    LIGHT_THEME,
    SAMPLE_OPTIONS,
    VITAL_ORDER,
    VITALS_META,
    build_patient_dataframe,
    build_risk_gauge_html,
    build_theme_css,
    build_vital_trend_chart,
    get_prediction_backend,
    validate_inputs,
)


ROOT_DIR = pathlib.Path(__file__).resolve().parent.parent
APP_PATH = str(ROOT_DIR / "app.py")


def _html_blocks(at: AppTest) -> str:
    parts = [getattr(el, "value", "") or getattr(el, "body", "") for el in at.html]
    parts += [m.value for m in at.markdown]
    return "\n".join(parts)


class TestSepsisLensApp(unittest.TestCase):
    pass


if __name__ == "__main__":
    unittest.main(verbosity=2)
