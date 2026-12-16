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

