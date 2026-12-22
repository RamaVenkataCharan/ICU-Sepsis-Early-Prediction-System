"""
app.py

Streamlit host entrypoint for the SepsisLens Interactive 3D Dashboard.
Mounts the bundled Three.js + GLTFLoader + OrbitControls vanilla-JS
frontend via st.components.v2.component with full style isolation and
zero-rebuild bidirectional state synchronization.
"""

from __future__ import annotations

from pathlib import Path

import streamlit as st

ROOT_DIR = Path(__file__).resolve().parent
CSS_PATH = ROOT_DIR / "assets_src" / "dashboard.css"
JS_BUNDLE_PATH = ROOT_DIR / "assets" / "sepsislens_3d.bundle.js"

st.set_page_config(
    page_title="SepsisLens · Interactive 3D Dashboard",
    page_icon="🩺",
    layout="wide",
    initial_sidebar_state="collapsed",
)


@st.cache_resource
def _get_sepsislens_component():
    """Register the SepsisLens 3D v2 component once per server process."""
    if not CSS_PATH.is_file() or not JS_BUNDLE_PATH.is_file():
        return None
    css_text = CSS_PATH.read_text(encoding="utf-8")
    js_text = JS_BUNDLE_PATH.read_text(encoding="utf-8")
    return st.components.v2.component(
        "sepsislens_3d_dashboard",
        html='<div id="sepsislens-mount"></div>',
        css=css_text,
        js=js_text,
        isolate_styles=True,
    )


def main() -> None:
    st.markdown(
        """
        <style>
        #MainMenu, footer, [data-testid="stSidebar"], [data-testid="collapsedControl"],
        [data-testid="stSidebarCollapsedControl"], [data-testid="stExpandSidebarButton"],
        [data-testid="stHeader"] {
            display: none !important;
        }
        html, body, .stApp, [data-testid="stAppViewContainer"], [data-testid="stMain"] {
            background-color: #07121D !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow-x: hidden !important;
        }
        [data-testid="stMainBlockContainer"] {
            max-width: 100% !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
        }
        </style>
        """,
        unsafe_allow_html=True,
    )

    dashboard_component = _get_sepsislens_component()
    if dashboard_component is None:
        st.error(
            "SepsisLens 3D assets are missing (`assets/sepsislens_3d.bundle.js` or `assets_src/dashboard.css`). "
            "Run `npm install && npm run build` from the repository root and refresh."
        )
        return

    dashboard_component(key="sepsislens_3d_root")


main()
