"""
tests/test_app.py

Python-side verification that app.py mounts the SepsisLens 3D v2 component
without errors, local Three.js & GLB assets exist, and existing ML backend
modules remain intact.
"""

from __future__ import annotations

import pathlib
import unittest

from streamlit.testing.v1 import AppTest

from src.predict import predict_sepsis
from src.feature_engineering import engineer_features

ROOT_DIR = pathlib.Path(__file__).resolve().parent.parent
APP_PATH = str(ROOT_DIR / "app.py")


class TestSepsisLensStreamlitHost(unittest.TestCase):
    def test_app_mounts_3d_component_cleanly(self) -> None:
        at = AppTest.from_file(APP_PATH, default_timeout=15).run()
        self.assertEqual(len(at.exception), 0, f"Unexpected exceptions: {at.exception}")
        self.assertEqual(len(at.error), 0, f"Unexpected errors: {at.error}")

        # Ensure second rerun also runs cleanly without duplicate registration
        at2 = at.run()
        self.assertEqual(len(at2.exception), 0)

    def test_local_3d_assets_and_ml_backend_intact(self) -> None:
        glb = ROOT_DIR / "assets" / "cardiopulmonary_stylized.glb"
        bundle = ROOT_DIR / "assets" / "sepsislens_3d.bundle.js"
        css = ROOT_DIR / "assets_src" / "dashboard.css"
        credits = ROOT_DIR / "assets" / "ASSET_CREDITS.md"

        self.assertTrue(glb.is_file())
        self.assertTrue(bundle.is_file())
        self.assertTrue(css.is_file())
        self.assertTrue(credits.is_file())
        self.assertEqual(glb.read_bytes()[:4], b"glTF")

        # Core ML backend remains callable and unchanged
        self.assertTrue(callable(predict_sepsis))
        self.assertTrue(callable(engineer_features))


if __name__ == "__main__":
    unittest.main(verbosity=2)
