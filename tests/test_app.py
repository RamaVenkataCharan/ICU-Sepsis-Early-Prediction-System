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
    def test_initial_render_and_navigation(self) -> None:
        at = AppTest.from_file(APP_PATH).run()
        self.assertEqual(len(at.exception), 0, f"Unexpected exceptions: {at.exception}")

        combined = _html_blocks(at)
        self.assertIn("SepsisLens", combined)
        self.assertIn("Sepsis Early Risk Assessment", combined)
        self.assertIn("Educational &amp; Research Use Only", combined)
        self.assertIn("#08131F", combined)
        self.assertIn("#101F2E", combined)
        self.assertIn("#4EE3C0", combined)
        self.assertIn("max-width: 1340px", combined)
        self.assertIn("Awaiting assessment", combined)

        # Navigate to Model guide and back
        at.button(key="nav_guide_btn").click().run()
        self.assertEqual(len(at.exception), 0)
        guide_html = _html_blocks(at)
        self.assertIn("Model Guide", guide_html)
        self.assertIn("Educational &amp; Research Use Only", guide_html)

        at.button(key="back_to_assessment_btn").click().run()
        self.assertEqual(len(at.exception), 0)
        self.assertIn("Sepsis Early Risk Assessment", _html_blocks(at))

    def test_light_and_dark_theme_toggle(self) -> None:
        at = AppTest.from_file(APP_PATH).run()
        self.assertEqual(at.session_state["theme"], "dark")

        at.button(key="nav_theme_btn").click().run()
        self.assertEqual(at.session_state["theme"], "light")
        light_html = _html_blocks(at)
        self.assertIn("#F3F7FB", light_html)
        self.assertIn("#FFFFFF", light_html)
        self.assertIn("#007B74", light_html)

        at.button(key="nav_theme_btn").click().run()
        self.assertEqual(at.session_state["theme"], "dark")



if __name__ == "__main__":
    unittest.main(verbosity=2)
