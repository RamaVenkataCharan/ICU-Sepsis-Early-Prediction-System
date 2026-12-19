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

    def test_presets_equivalence_and_never_hardcoded(self) -> None:
        # Ensure 89.8 is never hardcoded in source files
        for rel in ("app.py", "src/ui.py"):
            txt = (ROOT_DIR / rel).read_text(encoding="utf-8")
            self.assertNotIn("89.8", txt, f"Hardcoded 89.8 found in {rel}")

        # 1. Default inputs equivalence
        at = AppTest.from_file(APP_PATH).run()
        at.button(key="run_assessment_btn").click().run()
        default_df = build_patient_dataframe(
            55, 5, {k: [VITALS_META[k][4]] * 3 for k in VITAL_ORDER}
        )
        expected_default = predict_sepsis(default_df)
        self.assertEqual(at.session_state["last_result"], expected_default)
        self.assertIn(f"{expected_default['probability'] * 100:.1f}%", _html_blocks(at))

        # 2. Healthy preset equivalence & sample label
        at.selectbox(key="sample_selector").select(SAMPLE_OPTIONS[1]).run()
        self.assertIsNone(at.session_state["last_result"])
        at.button(key="run_assessment_btn").click().run()
        healthy_df = build_patient_dataframe(
            HEALTHY["age"], HEALTHY["iculos"], {k: HEALTHY[k] for k in VITAL_ORDER}
        )
        expected_healthy = predict_sepsis(healthy_df)
        self.assertEqual(at.session_state["last_result"], expected_healthy)
        healthy_html = _html_blocks(at)
        self.assertIn("Sample result · Healthy patient", healthy_html)
        self.assertIn(f"{expected_healthy['probability'] * 100:.1f}%", healthy_html)

        # 3. High-risk preset equivalence (widget-clamped bounds match original app.py)
        at.selectbox(key="sample_selector").select(SAMPLE_OPTIONS[2]).run()
        self.assertIsNone(at.session_state["last_result"])
        at.button(key="run_assessment_btn").click().run()
        clamped_high = {
            k: [max(VITALS_META[k][2], min(VITALS_META[k][3], v)) for v in HIGH_RISK[k]]
            for k in VITAL_ORDER
        }
        high_df = build_patient_dataframe(HIGH_RISK["age"], HIGH_RISK["iculos"], clamped_high)
        expected_high = predict_sepsis(high_df)
        self.assertEqual(at.session_state["last_result"], expected_high)
        high_html = _html_blocks(at)
        self.assertIn("Sample result · High-risk patient", high_html)
        self.assertIn(f"{expected_high['probability'] * 100:.1f}%", high_html)

        # 4. Modifying a single vital invalidates previous score and runs live on re-assessment
        at.number_input(key="Temp_h3").set_value(36.8).run()
        self.assertIsNone(at.session_state["last_result"])
        self.assertTrue(at.session_state["score_invalidated"])
        self.assertIn("Score cleared", _html_blocks(at))
        self.assertNotIn("Sample result", _html_blocks(at))

        at.button(key="run_assessment_btn").click().run()
        modified_high = dict(clamped_high)
        modified_high["Temp"] = [40.0, 40.4, 36.8]
        expected_mod = predict_sepsis(
            build_patient_dataframe(HIGH_RISK["age"], HIGH_RISK["iculos"], modified_high)
        )
        self.assertEqual(at.session_state["last_result"], expected_mod)
        self.assertNotEqual(
            f"{expected_mod['probability'] * 100:.1f}%",
            f"{expected_high['probability'] * 100:.1f}%",
        )

    def test_demo_toggle_and_reset_button(self) -> None:
        at = AppTest.from_file(APP_PATH).run()
        at.button(key="nav_demo_btn").click().run()
        self.assertEqual(at.session_state["demo_preset"], "healthy")
        self.assertEqual(at.session_state["age_val"], HEALTHY["age"])

        at.button(key="reset_btn").click().run()
        self.assertIsNone(at.session_state["demo_preset"])
        self.assertEqual(at.session_state["age_val"], 55)
        self.assertIsNone(at.session_state["last_result"])

    def test_trend_chart_all_seven_vitals(self) -> None:
        at = AppTest.from_file(APP_PATH).run()
        for key in VITAL_ORDER:
            at.selectbox(key="trend_vital").select(key).run()
            self.assertEqual(len(at.exception), 0)
            unit = VITALS_META[key][1]
            self.assertIn(unit, _html_blocks(at))
            chart = build_vital_trend_chart(key, [70.0, 75.0, 80.0], DARK_THEME)
            spec = chart.to_dict()
            self.assertEqual(len(spec["datasets"]), 1)
            rows = next(iter(spec["datasets"].values()))
            self.assertEqual([r["Value"] for r in rows], [70.0, 75.0, 80.0])

    def test_validation_and_model_unavailable_handling(self) -> None:
        valid_vitals = {k: [VITALS_META[k][4]] * 3 for k in VITAL_ORDER}
        errs, warns = validate_inputs(55, 5, valid_vitals)
        self.assertEqual(errs, [])
        self.assertEqual(warns, [])

        bad_bp = dict(valid_vitals)
        bad_bp["SBP"] = [70.0, 70.0, 70.0]
        bad_bp["DBP"] = [80.0, 80.0, 80.0]
        errs, warns = validate_inputs(55, 5, bad_bp)
        self.assertEqual(errs, [])
        self.assertTrue(len(warns) > 0)

        missing_vitals = dict(valid_vitals)
        missing_vitals["HR"] = [75.0, None, 75.0]
        errs, _ = validate_inputs(55, 5, missing_vitals)
        self.assertTrue(len(errs) > 0)

        fn, err = get_prediction_backend("models/nonexistent_model.pkl")
        self.assertIsNone(fn)
        self.assertIsNotNone(err)

        # Simulate model unavailable inside full Streamlit app: trend chart stays usable
        orig_is_file = pathlib.Path.is_file

        def _fake_is_file(self_path: pathlib.Path) -> bool:
            if self_path.name == "final_sepsis_model.pkl":
                return False
            return orig_is_file(self_path)

        with patch.object(pathlib.Path, "is_file", _fake_is_file):
            at = AppTest.from_file(APP_PATH).run()
            self.assertEqual(len(at.exception), 0)
            self.assertIn("Prediction unavailable", _html_blocks(at))
            at.button(key="run_assessment_btn").click().run()
            self.assertEqual(len(at.exception), 0)
            self.assertIn("Prediction unavailable", _html_blocks(at))
            at.selectbox(key="trend_vital").select("Temp").run()
            self.assertEqual(len(at.exception), 0)
            self.assertIn("°C", _html_blocks(at))

        # Verify gauge & CSS token coverage
        for tokens in (DARK_THEME, LIGHT_THEME):
            css = build_theme_css(tokens)
            self.assertIn(tokens.bg, css)
            self.assertIn(tokens.accent, css)
            self.assertIn("stBaseButton-primary", css)
            self.assertIn("stSelectbox", css)
            self.assertIn("stExpandSidebarButton", css)
            gauge = build_risk_gauge_html(tokens, "unavailable")
            self.assertIn("Prediction unavailable", gauge)

    def test_state_persists_across_model_guide_navigation(self) -> None:
        at = AppTest.from_file(APP_PATH).run()
        at.selectbox(key="sample_selector").select(SAMPLE_OPTIONS[2]).run()
        at.selectbox(key="trend_vital").select("Temp").run()
        at.button(key="run_assessment_btn").click().run()
        expected = at.session_state["last_result"]
        self.assertIsNotNone(expected)

        # Switch to Model guide and back; inputs, trend dropdown, and score must persist
        at.button(key="nav_guide_btn").click().run()
        self.assertIn("Model Guide", _html_blocks(at))

        at.button(key="back_to_assessment_btn").click().run()
        self.assertEqual(at.session_state["age_val"], HIGH_RISK["age"])
        self.assertEqual(at.session_state["sample_selector"], SAMPLE_OPTIONS[2])
        self.assertEqual(at.session_state["trend_vital"], "Temp")
        self.assertEqual(at.session_state["last_result"], expected)
        self.assertFalse(at.session_state["score_invalidated"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
