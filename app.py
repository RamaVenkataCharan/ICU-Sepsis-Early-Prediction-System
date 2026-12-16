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

