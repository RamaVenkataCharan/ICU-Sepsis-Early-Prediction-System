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


def _save_widget_state() -> None:
    """Persist assessment widget values across page switches (e.g., Model guide)."""
    if "age_val" in st.session_state:
        st.session_state["_saved_age"] = st.session_state["age_val"]
    if "iculos_val" in st.session_state:
        st.session_state["_saved_iculos"] = st.session_state["iculos_val"]
    if "sample_selector" in st.session_state:
        st.session_state["_saved_sample_selector"] = st.session_state["sample_selector"]
    if "trend_vital" in st.session_state:
        st.session_state["_saved_trend_vital"] = st.session_state["trend_vital"]
    saved_vitals = st.session_state.get("_saved_vitals", {})
    for key in VITAL_ORDER:
        for suffix in HOUR_SUFFIXES:
            skey = f"{key}{suffix}"
            if skey in st.session_state:
                saved_vitals[skey] = st.session_state[skey]
    st.session_state["_saved_vitals"] = saved_vitals


def init_session_state() -> None:
    defaults = {
        "theme": "dark",
        "active_page": "assessment",
        "demo_preset": None,
        "_saved_sample_selector": SAMPLE_OPTIONS[0],
        "_saved_trend_vital": VITAL_ORDER[0],
        "_saved_age": DEFAULT_AGE,
        "_saved_iculos": DEFAULT_ICULOS,
        "_saved_vitals": {
            f"{key}{suffix}": float(VITALS_META[key][4])
            for key in VITAL_ORDER
            for suffix in HOUR_SUFFIXES
        },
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

    if "sample_selector" not in st.session_state:
        st.session_state["sample_selector"] = st.session_state["_saved_sample_selector"]
    if "trend_vital" not in st.session_state:
        st.session_state["trend_vital"] = st.session_state["_saved_trend_vital"]
    if "age_val" not in st.session_state:
        st.session_state["age_val"] = st.session_state["_saved_age"]
    if "iculos_val" not in st.session_state:
        st.session_state["iculos_val"] = st.session_state["_saved_iculos"]

    saved_vitals = st.session_state["_saved_vitals"]
    for key in VITAL_ORDER:
        default_val = VITALS_META[key][4]
        for suffix in HOUR_SUFFIXES:
            skey = f"{key}{suffix}"
            if skey not in st.session_state:
                st.session_state[skey] = float(saved_vitals.get(skey, default_val))


def on_nav_assessment() -> None:
    st.session_state["active_page"] = "assessment"


def on_nav_guide() -> None:
    _save_widget_state()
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
    _save_widget_state()
    _clear_prediction_state(mark_invalidated=True)


def on_toggle_theme() -> None:
    _save_widget_state()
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
    _save_widget_state()
    _clear_prediction_state(mark_invalidated=True)


def on_reset() -> None:
    st.session_state["demo_preset"] = None
    st.session_state["sample_selector"] = SAMPLE_OPTIONS[0]
    _apply_default_values()
    _save_widget_state()
    _clear_prediction_state(mark_invalidated=False)


def on_input_change() -> None:
    st.session_state["demo_preset"] = None
    st.session_state["sample_selector"] = SAMPLE_OPTIONS[0]
    _save_widget_state()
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


# ============================================================
# Assessment View
# ============================================================

def render_assessment_view(t) -> None:
    # Page Title Row with Sample Selector & Reset Button
    with st.container(key="title_bar"):
        t_col, s_col, r_col = st.columns([2.7, 1.5, 0.7], vertical_alignment="bottom", gap="small")
        with t_col:
            st.html(
                f'<div style="padding-bottom:2px;">'
                f'<h1 style="margin:0;font-size:28px;font-weight:700;letter-spacing:-0.02em;color:{t.text};">'
                f'Sepsis Early Risk Assessment</h1>'
                f'<p style="margin:4px 0 0;font-size:15px;color:{t.text_muted};">'
                f'Enter three consecutive hourly ICU readings to run the live XGBoost sepsis risk model.</p>'
                f'</div>'
            )
        with s_col:
            st.selectbox(
                "Sample patient",
                options=SAMPLE_OPTIONS,
                key="sample_selector",
                on_change=on_sample_select,
            )
        with r_col:
            st.button(
                "Reset",
                key="reset_btn",
                icon=":material/restart_alt:",
                type="secondary",
                on_click=on_reset,
                width="stretch",
            )

    demo_preset = st.session_state.get("demo_preset")
    if demo_preset == "healthy":
        st.info("Sample preset loaded: Healthy patient (stable ICU vitals). Click Run assessment to score.")
    elif demo_preset == "high_risk":
        st.warning("Sample preset loaded: High-risk patient (deteriorating ICU vitals). Click Run assessment to score.")

    # 62 / 38 Desktop Split (stacks responsively on mobile)
    left_col, right_col = st.columns([62, 38], gap="large")

    vital_inputs: dict[str, list[float]] = {}
    run_clicked = False

    with left_col:
        # Card 1: Age & ICU Stay with Units
        with st.container(key="card_patient", border=True):
            st.html(render_section_heading("Patient Baseline", "user", t))
            p_c1, p_c2 = st.columns(2, gap="medium")
            with p_c1:
                age = st.number_input(
                    "Age (years)",
                    min_value=18,
                    max_value=100,
                    step=1,
                    key="age_val",
                    on_change=on_input_change,
                )
            with p_c2:
                iculos = st.number_input(
                    "ICU stay (hours)",
                    min_value=1,
                    max_value=200,
                    step=1,
                    key="iculos_val",
                    on_change=on_input_change,
                )

        # Card 2: Editable 7-Vital x 3-Hour Table
        with st.container(key="card_vitals", border=True):
            st.html(
                render_section_heading(
                    "3-Hour Vital Signs Table",
                    "activity",
                    t,
                    badge_html=(
                        f'<span style="font-size:12px;font-weight:600;padding:3px 10px;border-radius:999px;'
                        f'background:{t.accent_soft};color:{t.accent};border:1px solid {t.accent_border};">'
                        f'Now highlighted</span>'
                    ),
                )
            )
            with st.container(key="vitals_header_row"):
                h0, h1, h2, h3 = st.columns([1.85, 1, 1, 1], vertical_alignment="center", gap="small")
                h0.html(f'<span style="font-size:13px;font-weight:600;color:{t.text_muted};text-transform:uppercase;letter-spacing:0.04em;">Vital sign</span>')
                h1.html(f'<span style="font-size:13px;font-weight:600;color:{t.text_muted};">2 h ago</span>')
                h2.html(f'<span style="font-size:13px;font-weight:600;color:{t.text_muted};">1 h ago</span>')
                h3.html(
                    f'<span style="display:inline-block;font-size:13px;font-weight:700;padding:3px 10px;'
                    f'border-radius:999px;background:{t.accent};color:{t.accent_contrast};">Now</span>'
                )
                st.html('<div class="sl-table-divider"></div>')

            for key in VITAL_ORDER:
                name, unit, mn, mx, _, step, fmt = VITALS_META[key]
                with st.container(key=f"vital_row_{key}"):
                    c_lbl, c_h1, c_h2, c_h3 = st.columns([1.85, 1, 1, 1], vertical_alignment="center", gap="small")
                    with c_lbl:
                        st.html(
                            f'<div style="line-height:1.25;">'
                            f'<div style="font-size:15px;font-weight:600;color:{t.text};">{name}</div>'
                            f'<div style="font-size:13px;color:{t.text_muted};">{unit} · {mn:g}–{mx:g}</div>'
                            f'</div>'
                        )
                    v1 = c_h1.number_input(
                        f"{name} {HOUR_LABELS[0]} ({unit})",
                        min_value=mn,
                        max_value=mx,
                        step=step,
                        format=fmt,
                        label_visibility="collapsed",
                        key=f"{key}{HOUR_SUFFIXES[0]}",
                        on_change=on_input_change,
                    )
                    v2 = c_h2.number_input(
                        f"{name} {HOUR_LABELS[1]} ({unit})",
                        min_value=mn,
                        max_value=mx,
                        step=step,
                        format=fmt,
                        label_visibility="collapsed",
                        key=f"{key}{HOUR_SUFFIXES[1]}",
                        on_change=on_input_change,
                    )
                    v3 = c_h3.number_input(
                        f"{name} {HOUR_LABELS[2]} ({unit})",
                        min_value=mn,
                        max_value=mx,
                        step=step,
                        format=fmt,
                        label_visibility="collapsed",
                        key=f"{key}{HOUR_SUFFIXES[2]}",
                        on_change=on_input_change,
                    )
                    vital_inputs[key] = [v1, v2, v3]

        # Belt-and-suspenders invalidation if inputs changed since last run
        current_snapshot = _snapshot_inputs(age, iculos, vital_inputs)
        if (
            st.session_state.get("last_result") is not None
            and st.session_state.get("last_assessed_inputs") != current_snapshot
        ):
            _clear_prediction_state(mark_invalidated=True)

        blocking_errors, clinical_warnings = validate_inputs(age, iculos, vital_inputs)
        if blocking_errors:
            st.error("Validation error: " + " ".join(blocking_errors))
        elif clinical_warnings:
            st.warning("Clinical check: " + " ".join(clinical_warnings))

        run_clicked = st.button(
            "Run assessment",
            key="run_assessment_btn",
            type="primary",
            icon=":material/analytics:",
            width="stretch",
        )

    # Check model availability and execute live prediction when requested
    predict_fn, model_unavailable_reason = get_prediction_backend()

    if run_clicked:
        if blocking_errors:
            st.session_state["validation_errors"] = blocking_errors
            st.session_state["last_result"] = None
        elif predict_fn is None:
            st.session_state["prediction_error"] = model_unavailable_reason
            st.session_state["last_result"] = None
        else:
            with right_col:
                with st.spinner("Running 53-feature pipeline and XGBoost assessment..."):
                    try:
                        patient_df = build_patient_dataframe(age, iculos, vital_inputs)
                        result = predict_fn(patient_df)
                    except Exception as exc:
                        st.session_state["last_result"] = None
                        st.session_state["prediction_error"] = f"Model inference failed: {exc}"
                    else:
                        st.session_state["prediction_error"] = None
                        st.session_state["validation_errors"] = []
                        st.session_state["last_result"] = result
                        st.session_state["last_assessed_inputs"] = current_snapshot
                        st.session_state["last_result_preset"] = st.session_state.get("demo_preset")
                        st.session_state["score_invalidated"] = False

    with right_col:
        # Card 3: Semicircular Risk Gauge
        with st.container(key="card_risk", border=True):
            st.html(render_section_heading("Sepsis Risk Gauge", "gauge", t))

            preset_tag_map = {
                "healthy": "Healthy patient",
                "high_risk": "High-risk patient",
            }

            if predict_fn is None or st.session_state.get("prediction_error"):
                gauge_html = build_risk_gauge_html(
                    t,
                    state="unavailable",
                    detail_message=model_unavailable_reason or st.session_state.get("prediction_error"),
                )
                st.html(gauge_html)
                st.error("Prediction unavailable — the trained model could not be loaded or executed. The vital trend chart below remains active.")
            elif st.session_state.get("last_result") is not None:
                res = st.session_state["last_result"]
                res_preset = preset_tag_map.get(st.session_state.get("last_result_preset"))
                st.html(build_risk_gauge_html(t, state="result", result=res, preset_label=res_preset))

                risk_level = res["risk_level"]
                if risk_level == "High":
                    st.error("High risk (≥70%): immediate clinical review recommended.")
                elif risk_level == "Medium":
                    st.warning("Medium risk (45%–69.9%): continue close monitoring and clinical evaluation.")
                else:
                    st.success("Low risk (<45%): vital signs appear stable under current readings.")
            elif st.session_state.get("score_invalidated"):
                st.html(build_risk_gauge_html(t, state="invalidated"))
            else:
                st.html(build_risk_gauge_html(t, state="empty"))

        # Card 4: Interactive Vital Trend Chart (Always Usable)
        with st.container(key="card_trend", border=True):
            st.html(render_section_heading("Vital Sign Trend", "trend", t))
            selected_vital = st.selectbox(
                "Vital sign to plot",
                options=VITAL_ORDER,
                format_func=lambda k: f"{VITALS_META[k][0]} ({VITALS_META[k][1]})",
                key="trend_vital",
            )
            v_name, v_unit, _, _, _, _, v_fmt = VITALS_META[selected_vital]
            readings = [float(x) if x is not None else 0.0 for x in vital_inputs[selected_vital]]
            latest_val = readings[2]
            delta_2h = latest_val - readings[0]
            fmt_spec = v_fmt[1:]
            delta_sign = "+" if delta_2h > 0 else ""

            st.html(
                f'<div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;'
                f'flex-wrap:wrap;padding:8px 12px;margin:2px 0 8px;border-radius:12px;'
                f'background:{t.surface_alt};border:1px solid {t.border};">'
                f'<div><span style="font-size:13px;color:{t.text_muted};display:block;">Latest reading (Now)</span>'
                f'<span style="font-size:22px;font-weight:700;color:{t.accent};">'
                f'{latest_val:{fmt_spec}} {v_unit}</span></div>'
                f'<div style="text-align:right;">'
                f'<span style="font-size:13px;color:{t.text_muted};display:block;">3 h change</span>'
                f'<span style="font-size:15px;font-weight:600;color:{t.text};">'
                f'{delta_sign}{delta_2h:{fmt_spec}} {v_unit}</span></div>'
                f'</div>'
            )

            chart = build_vital_trend_chart(selected_vital, readings, t)
            st.altair_chart(chart, width="stretch", theme=None)

            st.html(
                f'<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;'
                f'font-size:13px;color:{t.text_muted};padding-top:4px;">'
                f'<span>2 h ago: <strong style="color:{t.text};">{readings[0]:{fmt_spec}} {v_unit}</strong></span>'
                f'<span>1 h ago: <strong style="color:{t.text};">{readings[1]:{fmt_spec}} {v_unit}</strong></span>'
                f'<span>Now: <strong style="color:{t.accent};">{readings[2]:{fmt_spec}} {v_unit}</strong></span>'
                f'</div>'
            )


# ============================================================
# Model Guide View
# ============================================================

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


# ============================================================
# Application Entrypoint
# ============================================================

def main() -> None:
    init_session_state()
    tokens = get_theme_tokens(st.session_state["theme"])
    st.markdown(build_theme_css(tokens), unsafe_allow_html=True)

    render_slim_header(tokens)

    if st.session_state["active_page"] == "model_guide":
        render_model_guide_view(tokens)
    else:
        render_assessment_view(tokens)

    render_educational_notice(tokens)


main()
