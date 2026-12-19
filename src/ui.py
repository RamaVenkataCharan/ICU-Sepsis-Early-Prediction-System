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

HEALTHY = {
    "age": 45,
    "iculos": 3,
    "HR": [68.0, 70.0, 69.0],
    "O2Sat": [99.0, 98.0, 99.0],
    "Temp": [36.6, 36.7, 36.6],
    "SBP": [125.0, 122.0, 120.0],
    "MAP": [88.0, 86.0, 85.0],
    "DBP": [72.0, 70.0, 70.0],
    "Resp": [14.0, 15.0, 14.0],
}

HIGH_RISK = {
    "age": 85,
    "iculos": 72,
    "HR": [138.0, 148.0, 158.0],
    "O2Sat": [80.0, 76.0, 72.0],
    "Temp": [40.0, 40.4, 40.8],
    "SBP": [68.0, 60.0, 52.0],
    "MAP": [44.0, 38.0, 32.0],
    "DBP": [28.0, 22.0, 18.0],
    "Resp": [30.0, 33.0, 36.0],
}

VITAL_ORDER = ["HR", "O2Sat", "Temp", "SBP", "MAP", "DBP", "Resp"]

# (display_name, unit, min_val, max_val, default_val, step, fmt)
VITALS_META: dict[str, tuple[str, str, float, float, float, float, str]] = {
    "HR": ("Heart rate", "bpm", 40.0, 200.0, 75.0, 1.0, "%.0f"),
    "O2Sat": ("SpO₂", "%", 70.0, 100.0, 98.0, 1.0, "%.0f"),
    "Temp": ("Temperature", "°C", 34.0, 42.0, 37.0, 0.1, "%.1f"),
    "SBP": ("Systolic BP", "mmHg", 60.0, 200.0, 120.0, 1.0, "%.0f"),
    "MAP": ("Mean arterial pressure", "mmHg", 40.0, 150.0, 85.0, 1.0, "%.0f"),
    "DBP": ("Diastolic BP", "mmHg", 30.0, 130.0, 70.0, 1.0, "%.0f"),
    "Resp": ("Respiratory rate", "/min", 5.0, 50.0, 16.0, 1.0, "%.0f"),
}

HOUR_LABELS = ["2 h ago", "1 h ago", "Now"]
HOUR_SUFFIXES = ["_h1", "_h2", "_h3"]

SAMPLE_OPTIONS = [
    "Custom input",
    "Healthy patient (demo)",
    "High-risk patient (demo)",
]


# ============================================================
# Theme Tokens
# ============================================================

@dataclass(frozen=True)
class ThemeTokens:
    mode: str
    bg: str
    card: str
    surface_alt: str
    text: str
    text_muted: str
    accent: str
    accent_contrast: str
    accent_soft: str
    accent_border: str
    border: str
    focus_ring: str
    low: str
    low_bg: str
    medium: str
    medium_bg: str
    high: str
    high_bg: str
    track: str
    grid: str


DARK_THEME = ThemeTokens(
    mode="dark",
    bg="#08131F",
    card="#101F2E",
    surface_alt="#152739",
    text="#F1F6FB",
    text_muted="#9BB0C5",
    accent="#4EE3C0",
    accent_contrast="#08131F",
    accent_soft="rgba(78, 227, 192, 0.12)",
    accent_border="rgba(78, 227, 192, 0.42)",
    border="rgba(155, 176, 197, 0.18)",
    focus_ring="rgba(78, 227, 192, 0.35)",
    low="#4EE3C0",
    low_bg="rgba(78, 227, 192, 0.12)",
    medium="#F5B749",
    medium_bg="rgba(245, 183, 73, 0.14)",
    high="#FF6B7A",
    high_bg="rgba(255, 107, 122, 0.14)",
    track="rgba(155, 176, 197, 0.20)",
    grid="rgba(155, 176, 197, 0.12)",
)

LIGHT_THEME = ThemeTokens(
    mode="light",
    bg="#F3F7FB",
    card="#FFFFFF",
    surface_alt="#F7FAFD",
    text="#0B1A2A",
    text_muted="#4B6278",
    accent="#007B74",
    accent_contrast="#FFFFFF",
    accent_soft="rgba(0, 123, 116, 0.09)",
    accent_border="rgba(0, 123, 116, 0.38)",
    border="rgba(11, 26, 42, 0.12)",
    focus_ring="rgba(0, 123, 116, 0.28)",
    low="#007B74",
    low_bg="rgba(0, 123, 116, 0.10)",
    medium="#B45309",
    medium_bg="rgba(217, 119, 6, 0.10)",
    high="#C81E32",
    high_bg="rgba(200, 30, 50, 0.10)",
    track="rgba(11, 26, 42, 0.12)",
    grid="rgba(11, 26, 42, 0.08)",
)


def get_theme_tokens(mode: str) -> ThemeTokens:
    """Return theme design tokens for 'dark' or 'light'."""
    return LIGHT_THEME if mode == "light" else DARK_THEME


# ============================================================
# Outline SVG Icons & Logo
# ============================================================

_SVG_PATHS = {
    "user": '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    "activity": '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    "gauge": '<path d="M12 16v-4"/><path d="M12 12l3.5-3.5"/><path d="M3.34 17A10 10 0 1 1 20.66 17"/>',
    "trend": '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    "alert": '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    "shield": '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    "book": '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
}


def outline_icon(name: str, size: int = 18, color: str = "currentColor") -> str:
    """Return a clean inline SVG outline icon."""
    inner = _SVG_PATHS.get(name, _SVG_PATHS["activity"])
    return (
        f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" '
        f'stroke="{color}" stroke-width="1.8" stroke-linecap="round" '
        f'stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;">{inner}</svg>'
    )


def render_brand_logo(t: ThemeTokens, demo_active: bool = False) -> str:
    """Render the SepsisLens outline SVG brand mark and wordmark."""
    logo_svg = (
        f'<svg width="30" height="30" viewBox="0 0 28 28" fill="none" aria-hidden="true">'
        f'<rect x="2" y="2" width="24" height="24" rx="7" stroke="{t.accent}" stroke-width="1.9"/>'
        f'<polyline points="6 14.5 10 14.5 12 9 15.5 19 18 13.5 22 13.5" '
        f'stroke="{t.accent}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'
        f'</svg>'
    )
    badge = (
        f'<span style="font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;'
        f'background:{t.accent_soft};color:{t.accent};border:1px solid {t.accent_border};">'
        f'Demo active</span>'
        if demo_active
        else ""
    )
    return (
        f'<div class="sl-brand" style="display:flex;align-items:center;gap:10px;min-height:40px;">'
        f'{logo_svg}'
        f'<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">'
        f'<span style="font-size:18px;font-weight:700;letter-spacing:-0.02em;color:{t.text};">SepsisLens</span>'
        f'{badge}'
        f'</div></div>'
    )


def render_section_heading(title: str, icon_name: str, t: ThemeTokens, badge_html: str = "") -> str:
    """Render a consistent card header with an outline icon and optional badge."""
    icon = outline_icon(icon_name, size=18, color=t.accent)
    return (
        f'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;'
        f'margin-bottom:8px;flex-wrap:wrap;">'
        f'<div style="display:flex;align-items:center;gap:8px;">'
        f'{icon}'
        f'<span style="font-size:16px;font-weight:600;color:{t.text};letter-spacing:-0.01em;">{title}</span>'
        f'</div>'
        f'{badge_html}'
        f'</div>'
    )


# ============================================================
# Semicircular Risk Gauge
# ============================================================

def _polar_point(cx: float, cy: float, r: float, angle_deg: float) -> tuple[float, float]:
    rad = math.radians(angle_deg)
    return cx + r * math.cos(rad), cy - r * math.sin(rad)


def _arc_path(cx: float, cy: float, r: float, start_deg: float, end_deg: float) -> str:
    x1, y1 = _polar_point(cx, cy, r, start_deg)
    x2, y2 = _polar_point(cx, cy, r, end_deg)
    sweep_deg = abs(start_deg - end_deg)
    large_arc = 1 if sweep_deg > 180 else 0
    sweep_flag = 1 if start_deg > end_deg else 0
    return f"M {x1:.2f} {y1:.2f} A {r:.2f} {r:.2f} 0 {large_arc} {sweep_flag} {x2:.2f} {y2:.2f}"


def build_risk_gauge_html(
    t: ThemeTokens,
    state: str,
    result: dict[str, Any] | None = None,
    preset_label: str | None = None,
    detail_message: str | None = None,
) -> str:
    """
    Build the semicircular SVG risk gauge HTML.

    state: 'result' | 'empty' | 'invalidated' | 'unavailable'
    """
    cx, cy, r = 140.0, 126.0, 98.0
    track_d = _arc_path(cx, cy, r, 180.0, 0.0)

    # Threshold tick coordinates (45% and 70% matching src/predict.py)
    t45_in = _polar_point(cx, cy, r - 11, 180.0 - 0.45 * 180.0)
    t45_out = _polar_point(cx, cy, r + 11, 180.0 - 0.45 * 180.0)
    t70_in = _polar_point(cx, cy, r - 11, 180.0 - 0.70 * 180.0)
    t70_out = _polar_point(cx, cy, r + 11, 180.0 - 0.70 * 180.0)

    active_arc = ""
    pct_text = "—"
    label_text = "Awaiting assessment"
    label_color = t.text_muted
    label_bg = t.surface_alt
    label_border = t.border
    sub_note = detail_message or "Enter 3 hourly vital sign readings and run assessment."

    if state == "unavailable":
        pct_text = "Unavailable"
        label_text = "Prediction unavailable"
        label_color = t.high
        label_bg = t.high_bg
        label_border = t.high
        sub_note = detail_message or "Model artifact could not be loaded. Vital trend chart remains usable."
    elif state == "invalidated":
        pct_text = "—"
        label_text = "Score cleared"
        label_color = t.medium
        label_bg = t.medium_bg
        label_border = t.medium
        sub_note = detail_message or "Inputs changed. Click Run assessment to calculate a live score."
    elif state == "result" and result is not None:
        prob = max(0.0, min(1.0, float(result["probability"])))
        risk_level = str(result["risk_level"])
        prediction = int(result["prediction"])

        if risk_level == "High":
            gauge_color, label_bg = t.high, t.high_bg
        elif risk_level == "Medium":
            gauge_color, label_bg = t.medium, t.medium_bg
        else:
            gauge_color, label_bg = t.low, t.low_bg

        label_color = gauge_color
        label_border = gauge_color
        pct_text = f"{prob * 100:.1f}%"
        label_text = f"{risk_level} risk"
        class_txt = "Sepsis risk predicted (≥50%)" if prediction == 1 else "Below classification threshold (<50%)"
        sub_note = detail_message or class_txt

        end_angle = 180.0 - max(0.015, prob) * 180.0
        value_d = _arc_path(cx, cy, r, 180.0, end_angle)
        nx, ny = _polar_point(cx, cy, r, end_angle)
        active_arc = (
            f'<path d="{value_d}" fill="none" stroke="{gauge_color}" stroke-width="16" stroke-linecap="round"/>'
            f'<circle cx="{nx:.2f}" cy="{ny:.2f}" r="6" fill="{t.card}" stroke="{gauge_color}" stroke-width="3.5"/>'
        )

    sample_pill = ""
    if preset_label and state == "result":
        sample_pill = (
            f'<div style="display:inline-flex;align-items:center;gap:6px;margin-bottom:8px;'
            f'padding:4px 12px;border-radius:999px;font-size:13px;font-weight:600;'
            f'background:{t.accent_soft};color:{t.accent};border:1px solid {t.accent_border};">'
            f'Sample result · {preset_label}'
            f'</div>'
        )

    pct_font_size = "22px" if state == "unavailable" else "34px"
    aria_desc = f"Sepsis risk gauge: {pct_text}, {label_text}"

    return (
        f'<div role="region" aria-label="{aria_desc}" style="text-align:center;padding:4px 0 8px;">'
        f'{sample_pill}'
        f'<svg viewBox="0 0 280 154" style="width:100%;max-width:290px;height:auto;display:block;margin:0 auto;">'
        f'<path d="{track_d}" fill="none" stroke="{t.track}" stroke-width="16" stroke-linecap="round"/>'
        f'{active_arc}'
        f'<line x1="{t45_in[0]:.1f}" y1="{t45_in[1]:.1f}" x2="{t45_out[0]:.1f}" y2="{t45_out[1]:.1f}" '
        f'stroke="{t.text_muted}" stroke-width="1.5" opacity="0.55"/>'
        f'<line x1="{t70_in[0]:.1f}" y1="{t70_in[1]:.1f}" x2="{t70_out[0]:.1f}" y2="{t70_out[1]:.1f}" '
        f'stroke="{t.text_muted}" stroke-width="1.5" opacity="0.55"/>'
        f'<text x="36" y="148" fill="{t.text_muted}" font-size="11" font-family="Inter, sans-serif" text-anchor="middle">0%</text>'
        f'<text x="140" y="114" fill="{t.text}" font-size="{pct_font_size}" font-weight="700" '
        f'font-family="Inter, sans-serif" text-anchor="middle">{pct_text}</text>'
        f'<text x="244" y="148" fill="{t.text_muted}" font-size="11" font-family="Inter, sans-serif" text-anchor="middle">100%</text>'
        f'</svg>'
        f'<div style="display:inline-block;margin-top:4px;padding:6px 16px;border-radius:999px;'
        f'font-size:15px;font-weight:700;color:{label_color};background:{label_bg};border:1px solid {label_border};">'
        f'{label_text}'
        f'</div>'
        f'<p style="margin:10px 0 0;font-size:14px;color:{t.text_muted};line-height:1.45;">{sub_note}</p>'
        f'</div>'
    )


# ============================================================
# Interactive Vital Trend Chart (Altair)
# ============================================================

def build_vital_trend_chart(
    vital_key: str,
    values: list[float],
    t: ThemeTokens,
) -> alt.Chart:
    """Create a themed interactive Altair chart plotting the 3 hourly readings."""
    name, unit, mn, mx, _, _, fmt = VITALS_META[vital_key]
    df = pd.DataFrame(
        {
            "Hour": HOUR_LABELS,
            "Order": [0, 1, 2],
            "Value": [float(v) for v in values],
            "Formatted": [f"{float(v):{fmt[1:]}} {unit}" for v in values],
            "PointType": ["Prior", "Prior", "Now"],
        }
    )

    vmin, vmax = min(values), max(values)
    span = vmax - vmin
    pad = max(span * 0.35, 1.0 if vital_key != "Temp" else 0.4)
    y_low = max(mn - pad * 0.25, vmin - pad)
    y_high = min(mx + pad * 0.25, vmax + pad)
    if y_high <= y_low:
        y_low, y_high = vmin - 1.0, vmax + 1.0

    y_scale = alt.Scale(domain=[y_low, y_high], zero=False)
    x_enc = alt.X(
        "Hour:N",
        sort=HOUR_LABELS,
        axis=alt.Axis(title=None, labelAngle=0, labelPadding=8),
    )
    y_enc = alt.Y(
        "Value:Q",
        scale=y_scale,
        axis=alt.Axis(title=f"{name} ({unit})", grid=True, tickCount=4),
    )

    area = (
        alt.Chart(df)
        .mark_area(
            line=False,
            color=t.accent,
            opacity=0.14 if t.mode == "dark" else 0.11,
        )
        .encode(x=x_enc, y=alt.Y("Value:Q", scale=y_scale))
    )

    line = (
        alt.Chart(df)
        .mark_line(color=t.accent, strokeWidth=2.6)
        .encode(x=x_enc, y=y_enc)
    )

    points = (
        alt.Chart(df)
        .mark_circle(stroke=t.card, strokeWidth=2.2)
        .encode(
            x=x_enc,
            y=y_enc,
            size=alt.condition(alt.datum.PointType == "Now", alt.value(155), alt.value(95)),
            color=alt.condition(
                alt.datum.PointType == "Now",
                alt.value(t.accent),
                alt.value(t.text_muted),
            ),
            tooltip=[
                alt.Tooltip("Hour:N", title="Time"),
                alt.Tooltip("Formatted:N", title=name),
            ],
        )
    )

    return (
        alt.layer(area, line, points)
        .properties(height=225, background="transparent")
        .configure_view(strokeWidth=0, fill="transparent")
        .configure_axis(
            labelColor=t.text_muted,
            titleColor=t.text_muted,
            gridColor=t.grid,
            domainColor=t.border,
            tickColor=t.border,
            labelFont="Inter, sans-serif",
            titleFont="Inter, sans-serif",
            labelFontSize=12,
            titleFontSize=12,
        )
    )


# ============================================================
# Input Assembly, Validation & Safe Prediction Loader
# ============================================================

def build_patient_dataframe(
    age: int | float,
    iculos: int | float,
    vital_inputs: dict[str, list[float]],
) -> pd.DataFrame:
    """Build the 3-row chronological DataFrame expected by src.predict.predict_sepsis."""
    iculos_int = int(iculos)
    age_int = int(age)
    return pd.DataFrame(
        {
            "Patient_ID": [99999, 99999, 99999],
            "ICULOS": [max(1, iculos_int - 2), max(1, iculos_int - 1), iculos_int],
            "Age": [age_int, age_int, age_int],
            **{k: [float(v) for v in vital_inputs[k]] for k in VITAL_ORDER},
        }
    )


def validate_inputs(
    age: Any,
    iculos: Any,
    vital_inputs: dict[str, list[Any]],
) -> tuple[list[str], list[str]]:
    """
    Validate user inputs.

    Returns (blocking_errors, clinical_warnings).
    Blocking errors prevent running prediction; clinical warnings advise without altering model inputs.
    """
    errors: list[str] = []
    warnings: list[str] = []

    if age is None or not (18 <= float(age) <= 100):
        errors.append("Age must be between 18 and 100 years.")
    if iculos is None or not (1 <= float(iculos) <= 200):
        errors.append("ICU stay must be between 1 and 200 hours.")

    for key in VITAL_ORDER:
        name, unit, mn, mx, *_ = VITALS_META[key]
        vals = vital_inputs.get(key, [])
        if len(vals) != 3 or any(v is None or (isinstance(v, float) and math.isnan(v)) for v in vals):
            errors.append(f"{name} requires numeric readings for all three hours.")
            continue
        if any(float(v) < mn or float(v) > mx for v in vals):
            errors.append(f"{name} readings must fall between {mn:g} and {mx:g} {unit}.")

    if not errors:
        for idx, hour in enumerate(HOUR_LABELS):
            sbp = float(vital_inputs["SBP"][idx])
            map_val = float(vital_inputs["MAP"][idx])
            dbp = float(vital_inputs["DBP"][idx])
            if sbp <= dbp:
                warnings.append(
                    f"At {hour}, Systolic BP ({sbp:.0f} mmHg) is not greater than Diastolic BP ({dbp:.0f} mmHg)."
                )
                break
            if map_val < dbp or map_val > sbp:
                warnings.append(
                    f"At {hour}, MAP ({map_val:.0f} mmHg) falls outside DBP–SBP ({dbp:.0f}–{sbp:.0f} mmHg)."
                )
                break

    return errors, warnings


def get_prediction_backend(model_path: str = "models/final_sepsis_model.pkl"):
    """
    Safely check whether the trained model and prediction function are available.

    Returns (predict_fn | None, error_message | None).
    """
    path = Path(model_path)
    if not path.is_file():
        return None, f"Model file not found at '{model_path}'."

    try:
        predict_mod = importlib.import_module("src.predict")
    except Exception as exc:
        return None, f"Could not load prediction backend: {exc}"

    if getattr(predict_mod, "model", None) is None:
        return None, "Prediction model object is unavailable."

    predict_fn = getattr(predict_mod, "predict_sepsis", None)
    if not callable(predict_fn):
        return None, "predict_sepsis function is unavailable."

    return predict_fn, None


# ============================================================
# Theme CSS Generator
# ============================================================

def build_theme_css(t: ThemeTokens) -> str:
    """Build complete CSS for dark/light themes, 1340px layout, Now highlight, focus rings, and mobile responsiveness."""
    now_cell_selectors = ",\n".join(
        f'.st-key-vital_row_{k} [data-testid="stColumn"]:nth-child(4) [data-testid="stNumberInputContainer"]'
        for k in VITAL_ORDER
    )
    now_col_wrap_selectors = ",\n".join(
        f'.st-key-vital_row_{k} [data-testid="stColumn"]:nth-child(4)'
        for k in VITAL_ORDER
    )
    vital_row_hblocks = ",\n".join(
        f'.st-key-vital_row_{k} [data-testid="stHorizontalBlock"]'
        for k in VITAL_ORDER
    )
    vital_first_cols = ",\n".join(
        f'.st-key-vital_row_{k} [data-testid="stColumn"]:first-child'
        for k in VITAL_ORDER
    )
    vital_hour_cols = ",\n".join(
        f'.st-key-vital_row_{k} [data-testid="stColumn"]:nth-child(n+2)'
        for k in VITAL_ORDER
    )
    mobile_hour_labels = "\n".join(
        f"""
        .st-key-vital_row_{k} [data-testid="stColumn"]:nth-child(2)::before {{
            content: "2 h ago";
            display: block;
            font-size: 12px;
            font-weight: 600;
            color: {t.text_muted};
            margin-bottom: 4px;
        }}
        .st-key-vital_row_{k} [data-testid="stColumn"]:nth-child(3)::before {{
            content: "1 h ago";
            display: block;
            font-size: 12px;
            font-weight: 600;
            color: {t.text_muted};
            margin-bottom: 4px;
        }}
        .st-key-vital_row_{k} [data-testid="stColumn"]:nth-child(4)::before {{
            content: "Now";
            display: block;
            font-size: 12px;
            font-weight: 700;
            color: {t.accent};
            margin-bottom: 4px;
        }}
        """
        for k in VITAL_ORDER
    )

    return f"""
<style>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

:root {{
    color-scheme: {t.mode};
    --sl-bg: {t.bg};
    --sl-card: {t.card};
    --sl-text: {t.text};
    --sl-muted: {t.text_muted};
    --sl-accent: {t.accent};
    --sl-border: {t.border};
}}

html, body, .stApp, [data-testid="stAppViewContainer"], [data-testid="stMain"] {{
    background-color: {t.bg} !important;
    color: {t.text} !important;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
    font-size: 16px !important;
    overflow-x: hidden !important;
}}

/* Hide Streamlit chrome & wide sidebar */
#MainMenu, footer, [data-testid="stSidebar"], [data-testid="collapsedControl"],
[data-testid="stSidebarCollapsedControl"], [data-testid="stExpandSidebarButton"],
[data-testid="stHeader"] {{
    display: none !important;
}}

/* Centered 1340px maximum width */
[data-testid="stMainBlockContainer"] {{
    max-width: 1340px !important;
    width: 100% !important;
    margin: 0 auto !important;
    padding: 1.1rem 1.5rem 2.5rem !important;
    box-sizing: border-box !important;
}}

/* Body typography */
.stApp p, .stApp li, .stApp label, .stApp td, .stApp th {{
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
    font-size: 16px;
    color: {t.text};
}}

.stApp small, .stApp [data-testid="stCaptionContainer"] p {{
    font-size: 14px !important;
    color: {t.text_muted} !important;
}}

/* Card surfaces with 16px corners & subtle borders */
.st-key-sepsislens_header,
.st-key-card_patient,
.st-key-card_vitals,
.st-key-card_risk,
.st-key-card_trend,
.st-key-guide_overview,
.st-key-guide_metrics,
.st-key-guide_features,
.st-key-guide_shap {{
    background-color: {t.card} !important;
    border: 1px solid {t.border} !important;
    border-radius: 16px !important;
    padding: 16px 20px !important;
    box-sizing: border-box !important;
}}

.st-key-sepsislens_header {{
    padding: 10px 18px !important;
    margin-bottom: 10px !important;
}}

/* Buttons (Streamlit 1.68 uses stBaseButton-* testids) */
.stButton > button {{
    font-family: 'Inter', sans-serif !important;
    font-size: 15px !important;
    font-weight: 600 !important;
    border-radius: 12px !important;
    min-height: 42px !important;
    transition: border-color 140ms ease, background-color 140ms ease, transform 100ms ease !important;
}}

.stButton > button[data-testid="stBaseButton-primary"],
.stButton > button[kind="primary"] {{
    background-color: {t.accent} !important;
    color: {t.accent_contrast} !important;
    border: 1px solid {t.accent} !important;
}}

.stButton > button[data-testid="stBaseButton-primary"] p,
.stButton > button[data-testid="stBaseButton-primary"] span,
.stButton > button[kind="primary"] p,
.stButton > button[kind="primary"] span {{
    color: {t.accent_contrast} !important;
    font-weight: 700 !important;
}}

.stButton > button[data-testid="stBaseButton-secondary"],
.stButton > button[kind="secondary"] {{
    background-color: {t.surface_alt} !important;
    color: {t.text} !important;
    border: 1px solid {t.border} !important;
}}

.stButton > button[data-testid="stBaseButton-secondary"] p,
.stButton > button[data-testid="stBaseButton-secondary"] span,
.stButton > button[kind="secondary"] p,
.stButton > button[kind="secondary"] span {{
    color: {t.text} !important;
}}

.stButton > button[data-testid="stBaseButton-tertiary"],
.stButton > button[kind="tertiary"] {{
    background-color: transparent !important;
    color: {t.text_muted} !important;
    border: 1px solid transparent !important;
}}

.stButton > button[data-testid="stBaseButton-tertiary"] p,
.stButton > button[data-testid="stBaseButton-tertiary"] span,
.stButton > button[kind="tertiary"] p,
.stButton > button[kind="tertiary"] span {{
    color: {t.text_muted} !important;
}}

.stButton > button[data-testid="stBaseButton-tertiary"]:hover,
.stButton > button[kind="tertiary"]:hover {{
    background-color: {t.surface_alt} !important;
    color: {t.text} !important;
    border-color: {t.border} !important;
}}

.stButton > button:hover {{
    border-color: {t.accent_border} !important;
}}

/* Visible keyboard focus across interactive elements */
.stApp button:focus-visible,
.stApp input:focus-visible,
.stApp select:focus-visible,
.stApp a:focus-visible,
.stApp [tabindex]:focus-visible,
.stApp [data-testid="stSelectbox"] *:focus-visible,
.stApp [data-baseweb="select"] *:focus-visible {{
    outline: 2.5px solid {t.accent} !important;
    outline-offset: 2px !important;
    box-shadow: 0 0 0 4px {t.focus_ring} !important;
}}

[data-testid="stNumberInputContainer"]:focus-within,
[data-testid="stSelectbox"] [role="combobox"]:focus-within,
[data-baseweb="select"] > div:focus-within {{
    border-color: {t.accent} !important;
    box-shadow: 0 0 0 3px {t.focus_ring} !important;
}}

/* Number inputs & Selectboxes */
[data-testid="stNumberInputContainer"] {{
    background-color: {t.surface_alt} !important;
    border: 1px solid {t.border} !important;
    border-radius: 10px !important;
}}

[data-testid="stNumberInputContainer"] input {{
    color: {t.text} !important;
    font-family: 'Inter', sans-serif !important;
    font-size: 15px !important;
    font-weight: 500 !important;
    background-color: transparent !important;
}}

[data-testid="stNumberInputStepDown"],
[data-testid="stNumberInputStepUp"] {{
    background-color: transparent !important;
    color: {t.text_muted} !important;
    border-color: {t.border} !important;
}}

[data-testid="stNumberInputStepDown"]:hover,
[data-testid="stNumberInputStepUp"]:hover {{
    color: {t.accent} !important;
    background-color: {t.accent_soft} !important;
}}

[data-testid="stSelectbox"] > div > div,
[data-baseweb="select"] > div {{
    background-color: {t.surface_alt} !important;
    border: 1px solid {t.border} !important;
    border-radius: 10px !important;
    color: {t.text} !important;
    min-height: 42px !important;
}}

[data-testid="stSelectbox"] span,
[data-testid="stSelectbox"] input,
[data-testid="stSelectbox"] svg,
[data-baseweb="select"] span,
[data-baseweb="select"] svg {{
    color: {t.text} !important;
    fill: {t.text} !important;
}}

[data-testid="stSelectboxVirtualDropdown"],
[data-baseweb="popover"],
[data-baseweb="menu"],
[role="listbox"] {{
    background-color: {t.card} !important;
    border: 1px solid {t.border} !important;
    border-radius: 12px !important;
    color: {t.text} !important;
}}

[data-testid="stSelectboxVirtualDropdown"] [role="option"],
[role="option"] {{
    color: {t.text} !important;
    background-color: {t.card} !important;
    font-family: 'Inter', sans-serif !important;
    font-size: 15px !important;
}}

[data-testid="stSelectboxVirtualDropdown"] [role="option"]:hover,
[role="option"]:hover,
[role="option"][aria-selected="true"] {{
    background-color: {t.accent_soft} !important;
    color: {t.accent} !important;
}}

[data-testid="stAlertContainer"] {{
    border-radius: 12px !important;
}}

/* Vital signs table rows & Teal/Mint highlight on "Now" column */
.sl-table-divider {{
    border-bottom: 1px solid {t.border};
    margin: 6px 0 10px;
}}

{now_col_wrap_selectors} {{
    background-color: {t.accent_soft} !important;
    border-radius: 12px !important;
    padding: 4px !important;
}}

{now_cell_selectors} {{
    border-color: {t.accent_border} !important;
    background-color: {t.card} !important;
}}

/* Educational-use notice */
.sl-disclaimer {{
    margin-top: 18px;
    padding: 14px 18px;
    border-radius: 16px;
    background-color: {t.card};
    border: 1px solid {t.border};
    display: flex;
    align-items: flex-start;
    gap: 12px;
    color: {t.text_muted};
    font-size: 14px;
    line-height: 1.5;
}}

/* Responsive stacking on mobile without sideways scrolling */
@media (max-width: 900px) {{
    [data-testid="stMainBlockContainer"] {{
        padding: 0.75rem 0.9rem 2rem !important;
    }}
    .st-key-sepsislens_header,
    .st-key-card_patient,
    .st-key-card_vitals,
    .st-key-card_risk,
    .st-key-card_trend {{
        padding: 14px !important;
    }}
}}

@media (max-width: 640px) {{
    /* Hide desktop table column headers; show inline mobile labels above each hour input */
    .st-key-vitals_header_row {{
        display: none !important;
    }}
    {vital_row_hblocks} {{
        display: flex !important;
        flex-wrap: wrap !important;
        gap: 8px !important;
        padding-bottom: 10px !important;
        border-bottom: 1px solid {t.border} !important;
    }}
    {vital_first_cols} {{
        flex: 0 0 100% !important;
        width: 100% !important;
        min-width: 100% !important;
    }}
    {vital_hour_cols} {{
        flex: 1 1 0 !important;
        min-width: 0 !important;
        width: auto !important;
    }}
    /* Keep 3 inputs cleanly inside 375px viewport without horizontal scroll */
    .st-key-card_vitals [data-testid="stNumberInputStepDown"],
    .st-key-card_vitals [data-testid="stNumberInputStepUp"] {{
        display: none !important;
    }}
    {mobile_hour_labels}
}}
</style>
"""
