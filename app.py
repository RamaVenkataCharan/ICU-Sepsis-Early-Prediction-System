"""
app.py

SepsisLens — Redesigned Streamlit frontend for the
Sepsis Early Risk Prediction System.
"""

from __future__ import annotations

import streamlit as st

from src.ui import (
    DEFAULT_AGE,
    DEFAULT_ICULOS,
    HEALTHY,
    HIGH_RISK,
    HOUR_LABELS,
    HOUR_SUFFIXES,
    SAMPLE_OPTIONS,
    VITAL_ORDER,
    VITALS_META,
    build_patient_dataframe,
    build_risk_gauge_html,
    build_theme_css,
    build_vital_trend_chart,
    get_prediction_backend,
    get_theme_tokens,
    outline_icon,
    render_brand_logo,
    render_section_heading,
    validate_inputs,
)


# ============================================================
# Page Configuration
# ============================================================

st.set_page_config(
    page_title="SepsisLens · Sepsis Early Risk Prediction",
    page_icon="🩺",
    layout="wide",
    initial_sidebar_state="collapsed",
)


# ============================================================
# State Helpers & Callbacks
# ============================================================

def _clamp_vital(key: str, val: float) -> float:
    _, _, mn, mx, _, _, _ = VITALS_META[key]
    return float(max(mn, min(mx, float(val))))


def _apply_preset_values(preset: dict) -> None:
    st.session_state["age_val"] = int(max(18, min(100, int(preset["age"]))))
    st.session_state["iculos_val"] = int(max(1, min(200, int(preset["iculos"]))))
    for key in VITAL_ORDER:
        for idx, suffix in enumerate(HOUR_SUFFIXES):
            st.session_state[f"{key}{suffix}"] = _clamp_vital(key, preset[key][idx])


def _apply_default_values() -> None:
    st.session_state["age_val"] = DEFAULT_AGE
    st.session_state["iculos_val"] = DEFAULT_ICULOS
    for key in VITAL_ORDER:
        default_val = VITALS_META[key][4]
        for suffix in HOUR_SUFFIXES:
            st.session_state[f"{key}{suffix}"] = float(default_val)


def _clear_prediction_state(mark_invalidated: bool = False) -> None:
    had_result = st.session_state.get("last_result") is not None
    st.session_state["last_result"] = None
    st.session_state["last_result_preset"] = None
    st.session_state["last_assessed_inputs"] = None
    st.session_state["prediction_error"] = None
    st.session_state["validation_errors"] = []
    st.session_state["score_invalidated"] = bool(mark_invalidated and had_result)


def init_session_state() -> None:
    defaults = {
        "theme": "dark",
        "active_page": "assessment",
        "demo_preset": None,
        "sample_selector": SAMPLE_OPTIONS[0],
        "trend_vital": VITAL_ORDER[0],
        "last_result": None,
        "last_result_preset": None,
        "last_assessed_inputs": None,
        "score_invalidated": False,
        "validation_errors": [],
        "prediction_error": None,
    }
    for k, v in defaults.items():
        if k not in st.session_state:
            st.session_state[k] = v

    if "age_val" not in st.session_state:
        st.session_state["age_val"] = DEFAULT_AGE
    if "iculos_val" not in st.session_state:
        st.session_state["iculos_val"] = DEFAULT_ICULOS

    for key in VITAL_ORDER:
        default_val = VITALS_META[key][4]
        for suffix in HOUR_SUFFIXES:
            skey = f"{key}{suffix}"
            if skey not in st.session_state:
                st.session_state[skey] = float(default_val)


def on_nav_assessment() -> None:
    st.session_state["active_page"] = "assessment"


def on_nav_guide() -> None:
    st.session_state["active_page"] = "model_guide"


def on_toggle_demo_mode() -> None:
    st.session_state["active_page"] = "assessment"
    if st.session_state.get("demo_preset") is None:
        st.session_state["demo_preset"] = "healthy"
        st.session_state["sample_selector"] = SAMPLE_OPTIONS[1]
        _apply_preset_values(HEALTHY)
    else:
        st.session_state["demo_preset"] = None
        st.session_state["sample_selector"] = SAMPLE_OPTIONS[0]
        _apply_default_values()
    _clear_prediction_state(mark_invalidated=True)


def on_toggle_theme() -> None:
    st.session_state["theme"] = "light" if st.session_state.get("theme") == "dark" else "dark"


def on_sample_select() -> None:
    selected = st.session_state.get("sample_selector", SAMPLE_OPTIONS[0])
    if selected == SAMPLE_OPTIONS[1]:
        st.session_state["demo_preset"] = "healthy"
        _apply_preset_values(HEALTHY)
    elif selected == SAMPLE_OPTIONS[2]:
        st.session_state["demo_preset"] = "high_risk"
        _apply_preset_values(HIGH_RISK)
    else:
        st.session_state["demo_preset"] = None
        _apply_default_values()
    _clear_prediction_state(mark_invalidated=True)


def on_reset() -> None:
    st.session_state["demo_preset"] = None
    st.session_state["sample_selector"] = SAMPLE_OPTIONS[0]
    _apply_default_values()
    _clear_prediction_state(mark_invalidated=False)


def on_input_change() -> None:
    st.session_state["demo_preset"] = None
    st.session_state["sample_selector"] = SAMPLE_OPTIONS[0]
    _clear_prediction_state(mark_invalidated=True)


def _snapshot_inputs(age, iculos, vital_inputs: dict[str, list[float]]) -> tuple:
    return (
        int(age) if age is not None else None,
        int(iculos) if iculos is not None else None,
        tuple((k, tuple(float(v) if v is not None else None for v in vital_inputs[k])) for k in VITAL_ORDER),
    )


# ============================================================
# Shared Header & Educational Notice
# ============================================================

def render_slim_header(t) -> None:
    active_page = st.session_state["active_page"]
    demo_active = st.session_state.get("demo_preset") is not None
    theme_mode = st.session_state["theme"]

    with st.container(key="sepsislens_header", border=True):
        c_logo, c_assess, c_guide, c_demo, c_theme = st.columns(
            [2.3, 1.15, 1.2, 1.3, 1.0],
            vertical_alignment="center",
            gap="small",
        )
        with c_logo:
            st.html(render_brand_logo(t, demo_active=demo_active))
        with c_assess:
            st.button(
                "Assessment",
                key="nav_assessment_btn",
                icon=":material/monitor_heart:",
                type="primary" if active_page == "assessment" else "tertiary",
                on_click=on_nav_assessment,
                width="stretch",
            )
        with c_guide:
            st.button(
                "Model guide",
                key="nav_guide_btn",
                icon=":material/menu_book:",
                type="primary" if active_page == "model_guide" else "tertiary",
                on_click=on_nav_guide,
                width="stretch",
            )
        with c_demo:
            demo_label = "Demo: On" if demo_active else "Demo mode"
            st.button(
                demo_label,
                key="nav_demo_btn",
                icon=":material/science:",
                type="secondary" if not demo_active else "primary",
                on_click=on_toggle_demo_mode,
                help="Toggle sample demo patient presets (Healthy or High-Risk in the Sample selector).",
                width="stretch",
            )
        with c_theme:
            toggle_label = "Light" if theme_mode == "dark" else "Dark"
            toggle_icon = ":material/light_mode:" if theme_mode == "dark" else ":material/dark_mode:"
            st.button(
                toggle_label,
                key="nav_theme_btn",
                icon=toggle_icon,
                type="secondary",
                on_click=on_toggle_theme,
                help="Switch between dark and light themes.",
                width="stretch",
            )


def render_educational_notice(t) -> None:
    icon = outline_icon("shield", size=18, color=t.accent)
    st.html(
        f'<div class="sl-disclaimer" role="note" aria-label="Educational use notice">'
        f'{icon}'
        f'<div><strong style="color:{t.text};">Educational &amp; Research Use Only:</strong> '
        f'SepsisLens demonstrates time-series machine learning on ICU vital signs (PhysioNet 2019). '
        f'Outputs are not medical advice and must not replace clinical judgment, diagnosis, or treatment.</div>'
        f'</div>'
    )


def render_model_guide_view(t) -> None:
    with st.container(key="title_bar"):
        t_col, b_col = st.columns([3.8, 1.2], vertical_alignment="bottom", gap="small")
        with t_col:
            st.html(
                f'<div>'
                f'<h1 style="margin:0;font-size:28px;font-weight:700;letter-spacing:-0.02em;color:{t.text};">'
                f'Model Guide &amp; Clinical Pipeline</h1>'
                f'<p style="margin:4px 0 0;font-size:15px;color:{t.text_muted};">'
                f'Architecture, feature engineering, decision thresholds, and SHAP explainability.</p>'
                f'</div>'
            )
        with b_col:
            st.button(
                "Back to assessment",
                key="back_to_assessment_btn",
                icon=":material/arrow_back:",
                type="primary",
                on_click=on_nav_assessment,
                width="stretch",
            )

    c_left, c_right = st.columns([62, 38], gap="large")

    with c_left:
        with st.container(key="guide_overview", border=True):
            st.html(render_section_heading("System Overview", "book", t))
            st.markdown(
                "SepsisLens evaluates **3 consecutive hourly ICU readings** using the trained "
                "**XGBoost** classifier (`models/final_sepsis_model.pkl`) built on the "
                "**PhysioNet 2019 Early Prediction of Sepsis Challenge** dataset (40,336 ICU patients)."
            )
            st.markdown(
                "- **Classification threshold:** `0.50` (`prediction = 1` when predicted probability ≥ 50%)\n"
                "- **Risk stratification bands:** Low `< 45%` · Medium `45%–69.9%` · High `≥ 70%`\n"
                "- **Input window:** Age, ICU length of stay, and 7 core vital signs across `2 h ago`, `1 h ago`, and `Now`"
            )

        with st.container(key="guide_features", border=True):
            st.html(render_section_heading("53 Engineered Time-Series Features", "activity", t))
            st.markdown(
                "| Feature Group | Formula / Window | Clinical Purpose |\n"
                "|---|---|---|\n"
                "| **Lag (`_Lag1`)** | Previous hour reading (`t - 1`) | Short-term historical reference |\n"
                "| **Change (`_Change`)** | Current minus previous hour | Speed of vital sign shift |\n"
                "| **Rolling Mean (`_RollingMean_3`)** | 3-hour moving average | Smooths transient sensor noise |\n"
                "| **Rolling Std (`_RollingStd_3`)** | 3-hour standard deviation | Detects physiological instability |\n"
                "| **Rolling Max / Min (`_RollingMax_3`, `_RollingMin_3`)** | 3-hour peak / trough | Captures spikes and sudden drops |\n"
                "| **Pulse Pressure** | `SBP − DBP` | Arterial compliance & cardiac output proxy |\n"
                "| **Shock Index** | `HR / SBP` | Classic circulatory instability & sepsis marker |"
            )

    with c_right:
        with st.container(key="guide_metrics", border=True):
            st.html(render_section_heading("Model Performance Summary", "gauge", t))
            st.markdown(
                "- **Algorithm:** XGBoost (`XGBClassifier`)\n"
                "- **Recall:** `86.58%` (optimized at `0.50` threshold to reduce missed sepsis cases)\n"
                "- **ROC-AUC:** `0.790`\n"
                "- **PR-AUC:** `0.097` (~5× random baseline at ~1.8% prevalence)\n"
                "- **Features:** `53` ordered clinical & temporal features"
            )

        with st.container(key="guide_shap", border=True):
            st.html(render_section_heading("SHAP Explainability Drivers", "trend", t))
            st.markdown(
                "SHAP values quantify how each engineered feature pushes predicted sepsis risk higher or lower. "
                "Across validation cohorts, the strongest overall drivers include:"
            )
            st.markdown(
                "- `Temp_RollingMax_3` — peak fever trajectory\n"
                "- `MAP_RollingMin_3` — lowest arterial perfusion pressure\n"
                "- `ShockIndex` — heart-rate-to-SBP ratio\n"
                "- `Resp_RollingMean_3` — sustained tachypnea trend"
            )


