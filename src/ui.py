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
