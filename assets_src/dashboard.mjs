/**
 * dashboard.mjs
 *
 * Author: Mekala Rama Venkata Charan (@RamaVenkataCharan)
 * Interactive SepsisLens 3D Dashboard mounted via Streamlit components.v2.
 * Synchronizes the 39% patient/vitals matrix, 33% Three.js cardiopulmonary viewer,
 * and 28% semicircular risk gauge + vital trend chart through one shared state.
 */

import {
  METRIC_META,
  METRIC_ORDER,
  SAMPLE_CASES,
  TIME_LABELS,
  createInitialState,
  formatValue,
  getAnatomyCue,
  loadCase,
  resetForm,
  runAssessment,
  selectMetricAndTime,
  updatePatientField,
  updateReading,
  validateState,
} from "./state.mjs";
import { drawChart, renderRisk } from "./charts.mjs";
import { mountAnatomyViewer } from "./anatomy3d.mjs";

const PREFS_KEY = "sepsislens_prefs_v1";

const ICONS = {
  pulse: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  lungs: '<path d="M12 4v6"/><path d="M12 10c-2 0-5 2-6.5 5.5C4.5 18 4 20 7.5 20c2 0 3.5-1.5 3.5-4.5"/><path d="M12 10c2 0 5 2 6.5 5.5 1 2.5 1.5 4.5-2 4.5-2 0-3.5-1.5-3.5-4.5"/>',
  temp: '<path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/>',
  gauge: '<path d="M12 16v-4"/><path d="M12 12l3.5-3.5"/><path d="M3.34 17A10 10 0 1 1 20.66 17"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  wind: '<path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2"/>',
  cube: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
  trend: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  flask: '<path d="M9 3h6"/><path d="M10 3v6l-5 8a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-8V3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  reset: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
  expand: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>',
  compress: '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>',
  rotate: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  zoomOut: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/>',
  zoomIn: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="22" y2="12"/>',
  pause: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
  play: '<polygon points="6 4 20 12 6 20 6 4"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>',
};

function icon(name, size = 18) {
  const inner = ICONS[name] || ICONS.pulse;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

const METRIC_ICON_NAME = {
  HR: "heart",
  O2Sat: "lungs",
  Temp: "temp",
  SBP: "gauge",
  MAP: "layers",
  DBP: "gauge",
  Resp: "wind",
};

function loadDisplayPrefs() {
  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        theme: parsed.theme === "light" ? "light" : "dark",
        motionPaused: typeof parsed.motionPaused === "boolean" ? parsed.motionPaused : prefersReduced,
        prefersReducedMotion: prefersReduced,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { theme: "dark", motionPaused: prefersReduced, prefersReducedMotion: prefersReduced };
}

function saveDisplayPrefs(state) {
  try {
    window.localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({
        theme: state.theme,
        motionPaused: state.motionPaused,
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function mountSepsisLensDashboard(rootHost, { onStateSync } = {}) {
  const prefs = loadDisplayPrefs();
  const state = createInitialState(prefs);

  const root = document.createElement("div");
  root.className = `sl-root ${state.theme === "light" ? "theme-light" : "theme-dark"}`;
  rootHost.appendChild(root);

  root.innerHTML = buildStaticMarkup(state);

  // Cached DOM references (never torn down during edits or selection)
  const $ = (sel) => root.querySelector(sel);
  const $$ = (sel) => Array.from(root.querySelectorAll(sel));

  const tabAssessBtn = $("#slTabAssessment");
  const tabGuideBtn = $("#slTabGuide");
  const demoBtn = $("#slDemoBtn");
  const themeBtn = $("#slThemeBtn");
  const assessmentPane = $("#slAssessmentPane");
  const guidePane = $("#slGuidePane");

  const sampleSelect = $("#slSampleSelect");
  const resetFormBtn = $("#slResetFormBtn");
  const ageInput = $("#slAgeInput");
  const icuInput = $("#slIcuInput");
  const ageWrap = $("#slAgeWrap");
  const icuWrap = $("#slIcuWrap");
  const validationEl = $("#slValidationBox");
  const runBtn = $("#slRunBtn");

  const anatomyCard = $("#slAnatomyCard");
  const expandBtn = $("#slExpandBtn");
  const backToReadingsBtn = $("#slBackReadingsBtn");
  const stageBox = $("#slStageBox");
  const stageLoading = $("#slStageLoading");

  const autoRotateBtn = $("#slAutoRotateBtn");
  const zoomOutBtn = $("#slZoomOutBtn");
  const zoomInBtn = $("#slZoomInBtn");
  const motionBtn = $("#slMotionBtn");
  const resetCamBtn = $("#slResetCamBtn");

  const readoutIconEl = $("#slReadoutIcon");
  const readoutLabelEl = $("#slReadoutLabel");
  const readoutValueEl = $("#slReadoutValue");
  const readoutCueEl = $("#slReadoutCue");
  const timeRadios = $$('input[name="sl-time-stop"]');
  const timeLabels = $$(".sl-time-radio-label");

  const riskGaugeSlot = $("#slRiskGaugeSlot");
  const riskBadgeSlot = $("#slRiskBadgeSlot");
  const riskSubEl = $("#slRiskSub");
  const infoBtn = $("#slInfoBtn");

  const trendSelect = $("#slTrendSelect");
  const trendChartSlot = $("#slTrendChartSlot");
  const trendSummaryEl = $("#slTrendSummary");

  const dialogBackdrop = $("#slDialogBackdrop");
  const dialogTitleEl = $("#slDialogTitle");
  const dialogBodyEl = $("#slDialogBody");
  const dialogCloseBtn = $("#slDialogCloseBtn");

  const organQuickBtns = $$("[data-focus-organ]");

  let viewer = null;
  let lastDialogTrigger = null;
  let lastExpandTrigger = null;

  // Populate initial input values
  function syncInputsFromState() {
    ageInput.value = state.patient.age;
    icuInput.value = state.patient.iculos;
    for (const metric of METRIC_ORDER) {
      for (let t = 0; t < 3; t++) {
        const inp = root.querySelector(`input[data-metric="${metric}"][data-time="${t}"]`);
        if (inp && inp.value !== state.readings[metric][t]) {
          inp.value = state.readings[metric][t];
        }
      }
    }
    sampleSelect.value = state.selectedCase;
  }

  function syncSelectionUI() {
    // Update table cell outlines & active row indicator without replacing DOM nodes
    for (const metric of METRIC_ORDER) {
      const rowMetaCell = root.querySelector(`.sl-metric-cell[data-row-metric="${metric}"]`);
      const isRowActive = state.selectedMetric === metric;
      if (rowMetaCell) {
        rowMetaCell.classList.toggle("is-active-row", isRowActive);
        rowMetaCell.setAttribute("aria-current", isRowActive ? "true" : "false");
      }
      for (let t = 0; t < 3; t++) {
        const inp = root.querySelector(`input[data-metric="${metric}"][data-time="${t}"]`);
        if (inp) {
          const isSel = isRowActive && state.selectedTime === t;
          inp.classList.toggle("is-selected", isSel);
        }
      }
    }

    // Update radio stops & labels
    timeRadios.forEach((radio, idx) => {
      radio.checked = idx === state.selectedTime;
    });
    timeLabels.forEach((lbl, idx) => {
      lbl.classList.toggle("is-checked", idx === state.selectedTime);
    });

    // Update trend dropdown without triggering change recursion
    if (trendSelect.value !== state.selectedMetric) {
      trendSelect.value = state.selectedMetric;
    }

    // Update organ quick buttons
    organQuickBtns.forEach((btn) => {
      const m = btn.getAttribute("data-focus-organ");
      const active =
        (m === "HR" && state.selectedMetric === "HR") ||
        (m === "Resp" && (state.selectedMetric === "Resp" || state.selectedMetric === "O2Sat")) ||
        (m === "MAP" && (state.selectedMetric === "MAP" || state.selectedMetric === "SBP" || state.selectedMetric === "DBP"));
      btn.classList.toggle("is-active", active);
    });

    // Update center readout & 3D anatomy cue
    const cue = getAnatomyCue(state);
    const meta = METRIC_META[state.selectedMetric];
    readoutIconEl.innerHTML = icon(METRIC_ICON_NAME[state.selectedMetric] || "pulse", 18);
    readoutLabelEl.textContent = meta.shortLabel;
    readoutValueEl.textContent = `${cue.formattedValue} ${cue.unit}`;
    readoutCueEl.textContent = `${cue.cueTitle} · ${cue.cueDesc}`;

    if (viewer) {
      viewer.updateCue(cue);
    }

    // Update Vital trend SVG + summary
    const chart = drawChart(state);
    trendChartSlot.innerHTML = chart.svg;
    trendSummaryEl.textContent = chart.summaryText;
    bindChartPointEvents();
  }

  function syncValidationUI() {
    const { errors, warnings, invalidCells } = validateState(state);
    ageWrap.classList.toggle("is-invalid", invalidCells.has("patient:age"));
    icuWrap.classList.toggle("is-invalid", invalidCells.has("patient:iculos"));

    for (const metric of METRIC_ORDER) {
      for (let t = 0; t < 3; t++) {
        const inp = root.querySelector(`input[data-metric="${metric}"][data-time="${t}"]`);
        if (inp) inp.classList.toggle("is-invalid", invalidCells.has(`${metric}:${t}`));
      }
    }

    if (errors.length > 0) {
      validationEl.hidden = false;
      validationEl.className = "sl-validation-msg";
      validationEl.textContent = errors.join(" ");
    } else if (warnings.length > 0) {
      validationEl.hidden = false;
      validationEl.className = "sl-validation-msg is-warn";
      validationEl.textContent = warnings[0];
    } else {
      validationEl.hidden = true;
      validationEl.textContent = "";
    }
  }

  function syncRiskUI() {
    const risk = renderRisk(state);
    riskGaugeSlot.innerHTML = risk.svg;
    riskBadgeSlot.innerHTML = risk.badgeHtml;
    riskSubEl.textContent = risk.subLabel;
  }

  function syncHeaderAndTheme() {
    root.classList.toggle("theme-light", state.theme === "light");
    root.classList.toggle("theme-dark", state.theme !== "light");
    themeBtn.innerHTML = icon(state.theme === "light" ? "moon" : "sun", 18);
    themeBtn.setAttribute(
      "aria-label",
      state.theme === "light" ? "Switch to dark theme" : "Switch to light theme"
    );

    demoBtn.classList.toggle("is-active", state.demoMode);
    demoBtn.setAttribute("aria-pressed", String(state.demoMode));

    tabAssessBtn.classList.toggle("is-active", state.activeTab === "assessment");
    tabGuideBtn.classList.toggle("is-active", state.activeTab === "guide");
    assessmentPane.hidden = state.activeTab !== "assessment";
    guidePane.hidden = state.activeTab !== "guide";

    const effectivePaused = Boolean(state.motionPaused || state.prefersReducedMotion);
    motionBtn.classList.toggle("is-active", !effectivePaused);
    motionBtn.innerHTML = icon(effectivePaused ? "play" : "pause", 17);
    motionBtn.setAttribute(
      "aria-label",
      effectivePaused ? "Resume illustrative anatomical motion" : "Pause illustrative anatomical motion"
    );
    motionBtn.setAttribute("aria-pressed", String(!effectivePaused));

    autoRotateBtn.classList.toggle("is-active", state.autoRotate);
    autoRotateBtn.setAttribute("aria-pressed", String(state.autoRotate));

    anatomyCard.classList.toggle("is-expanded", state.isExpanded);
    expandBtn.innerHTML = icon(state.isExpanded ? "compress" : "expand", 18);
    expandBtn.setAttribute(
      "aria-label",
      state.isExpanded ? "Exit full-screen 3D anatomy view" : "Expand 3D anatomy view"
    );
  }

  function notifyHost() {
    // Sync outer Streamlit app background seamlessly without triggering a Python rerun
    try {
      const bg = state.theme === "light" ? "#F3F7FB" : "#07121D";
      const appEl = document.querySelector(".stApp");
      if (appEl) appEl.style.setProperty("background-color", bg, "important");
      document.body.style.backgroundColor = bg;
    } catch {
      // ignore outer DOM access issues
    }
    if (typeof onStateSync === "function") {
      onStateSync({
        selectedCase: state.selectedCase,
        theme: state.theme,
        selectedMetric: state.selectedMetric,
        selectedTime: state.selectedTime,
      });
    }
  }

  function syncAll() {
    syncHeaderAndTheme();
    syncInputsFromState();
    syncValidationUI();
    syncRiskUI();
    syncSelectionUI();
    notifyHost();
  }

  function handleSelect(metric, timeIndex) {
    selectMetricAndTime(state, metric, timeIndex);
    syncSelectionUI();
    notifyHost();
  }

  function bindChartPointEvents() {
    trendChartSlot.querySelectorAll("[data-time-idx]").forEach((pt) => {
      const idx = Number(pt.getAttribute("data-time-idx"));
      const onPick = () => handleSelect(null, idx);
      pt.addEventListener("click", onPick);
      pt.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPick();
        }
      });
    });
  }

  // Event Wiring: Header & Tabs
  tabAssessBtn.addEventListener("click", () => {
    state.activeTab = "assessment";
    syncHeaderAndTheme();
  });

  tabGuideBtn.addEventListener("click", () => {
    state.activeTab = "guide";
    syncHeaderAndTheme();
  });

  demoBtn.addEventListener("click", () => {
    if (state.demoMode) {
      loadCase(state, "blank");
    } else {
      loadCase(state, "high_risk");
    }
    state.activeTab = "assessment";
    syncAll();
  });

  themeBtn.addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    saveDisplayPrefs(state);
    syncHeaderAndTheme();
    syncRiskUI();
    notifyHost();
  });

  // Event Wiring: Sample Selector & Form Reset
  sampleSelect.addEventListener("change", () => {
    const val = sampleSelect.value;
    if (val === "custom") return;
    loadCase(state, val);
    syncAll();
  });

  resetFormBtn.addEventListener("click", () => {
    resetForm(state);
    syncAll();
  });

  // Event Wiring: Patient Fields & Vital Matrix Inputs
  ageInput.addEventListener("input", () => {
    updatePatientField(state, "age", ageInput.value);
    sampleSelect.value = "custom";
    syncHeaderAndTheme();
    syncValidationUI();
    syncRiskUI();
  });

  icuInput.addEventListener("input", () => {
    updatePatientField(state, "iculos", icuInput.value);
    sampleSelect.value = "custom";
    syncHeaderAndTheme();
    syncValidationUI();
    syncRiskUI();
  });

  root.querySelectorAll("input.sl-cell-input").forEach((inp) => {
    const metric = inp.getAttribute("data-metric");
    const tIdx = Number(inp.getAttribute("data-time"));

    inp.addEventListener("focus", () => {
      handleSelect(metric, tIdx);
    });

    inp.addEventListener("input", () => {
      updateReading(state, metric, tIdx, inp.value);
      sampleSelect.value = "custom";
      syncHeaderAndTheme();
      syncValidationUI();
      syncRiskUI();
      syncSelectionUI();
    });
  });

  runBtn.addEventListener("click", () => {
    runAssessment(state);
    syncValidationUI();
    syncRiskUI();
    syncSelectionUI();
  });

  // Event Wiring: Time Stop Radios & Trend Dropdown
  timeRadios.forEach((radio, idx) => {
    radio.addEventListener("change", () => {
      if (radio.checked) {
        handleSelect(null, idx);
      }
    });
  });

  trendSelect.addEventListener("change", () => {
    handleSelect(trendSelect.value, state.selectedTime);
  });

  // Event Wiring: 3D Camera & Motion Controls
  autoRotateBtn.addEventListener("click", () => {
    state.autoRotate = !state.autoRotate;
    if (viewer) viewer.setAutoRotate(state.autoRotate);
    syncHeaderAndTheme();
  });

  zoomInBtn.addEventListener("click", () => {
    if (viewer) viewer.zoomBy(0.84);
  });

  zoomOutBtn.addEventListener("click", () => {
    if (viewer) viewer.zoomBy(1.18);
  });

  motionBtn.addEventListener("click", () => {
    state.motionPaused = !state.motionPaused;
    saveDisplayPrefs(state);
    syncHeaderAndTheme();
    syncSelectionUI();
  });

  resetCamBtn.addEventListener("click", () => {
    if (viewer) viewer.resetCamera();
  });

  organQuickBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const m = btn.getAttribute("data-focus-organ");
      handleSelect(m, state.selectedTime);
      if (viewer) viewer.focusOrgan(m);
    });
  });

  // Full-screen expand & Escape restore focus
  function setExpanded(expanded) {
    if (expanded) {
      lastExpandTrigger = expandBtn;
    }
    state.isExpanded = expanded;
    syncHeaderAndTheme();
    if (expanded) {
      expandBtn.focus();
    } else if (lastExpandTrigger) {
      lastExpandTrigger.focus();
      lastExpandTrigger = null;
    }
  }

  expandBtn.addEventListener("click", () => setExpanded(!state.isExpanded));
  backToReadingsBtn.addEventListener("click", () => {
    setExpanded(false);
    const activeCell = root.querySelector(
      `input[data-metric="${state.selectedMetric}"][data-time="${state.selectedTime}"]`
    );
    if (activeCell) activeCell.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  // Accessible Info Summary Dialog
  function openSummaryDialog() {
    lastDialogTrigger = infoBtn;
    const cue = getAnatomyCue(state);
    dialogTitleEl.textContent =
      state.assessment.mode === "sample"
        ? `Assessment Summary · ${state.assessment.percentText} (${state.assessment.badgeText})`
        : "Assessment Summary · Prediction Unavailable";
    dialogBodyEl.innerHTML = `
      <p><strong>Case state:</strong> ${
        state.selectedCase === "high_risk"
          ? "High-risk sample (fixed illustrative score 89.8%)"
          : state.selectedCase === "low_risk"
          ? "Low-risk sample (fixed illustrative score 37.8%)"
          : state.selectedCase === "blank"
          ? "Blank form"
          : "Custom edited readings"
      }</p>
      <p><strong>Focused measurement:</strong> ${METRIC_META[state.selectedMetric].label} at ${
      TIME_LABELS[state.selectedTime]
    } (${cue.formattedValue} ${cue.unit})</p>
      <p>${state.assessment.summaryText}</p>
      <p><strong>Educational Disclaimer:</strong> For education only. Not for clinical use. No live model inference is performed.</p>
    `;
    dialogBackdrop.classList.add("is-open");
    dialogCloseBtn.focus();
  }

  function closeSummaryDialog() {
    dialogBackdrop.classList.remove("is-open");
    if (lastDialogTrigger) {
      lastDialogTrigger.focus();
      lastDialogTrigger = null;
    }
  }

  infoBtn.addEventListener("click", openSummaryDialog);
  dialogCloseBtn.addEventListener("click", closeSummaryDialog);
  dialogBackdrop.addEventListener("click", (e) => {
    if (e.target === dialogBackdrop) closeSummaryDialog();
  });

  const onRootKeydown = (e) => {
    if (e.key === "Escape") {
      if (dialogBackdrop.classList.contains("is-open")) {
        e.preventDefault();
        closeSummaryDialog();
      } else if (state.isExpanded) {
        e.preventDefault();
        setExpanded(false);
      }
    }
    if (e.key === "Tab" && dialogBackdrop.classList.contains("is-open")) {
      // Keep Tab focus inside summary dialog
      e.preventDefault();
      dialogCloseBtn.focus();
    }
  };
  root.addEventListener("keydown", onRootKeydown);

  // Sync form & chart first!
  syncAll();

  // Lazy-load 3D WebGL viewer on next frame so form & chart render immediately
  let initTimer = requestAnimationFrame(() => {
    initTimer = setTimeout(() => {
      viewer = mountAnatomyViewer({
        container: stageBox,
        loadingEl: stageLoading,
        onSelectMetric: (organMetric) => {
          handleSelect(organMetric, state.selectedTime);
        },
        onCameraChange: (pose) => {
          state.cameraPose = pose;
        },
      });
      viewer.updateCue(getAnatomyCue(state));
    }, 0);
  });

  return () => {
    clearTimeout(initTimer);
    cancelAnimationFrame(initTimer);
    root.removeEventListener("keydown", onRootKeydown);
    if (viewer) viewer.dispose();
  };
}

function buildStaticMarkup(state) {
  const vitalRowsHtml = METRIC_ORDER.map((metric) => {
    const meta = METRIC_META[metric];
    const rowInputs = [0, 1, 2]
      .map((tIdx) => {
        const isNow = tIdx === 2;
        return `
          <div class="sl-cell-wrap ${isNow ? "is-now-col" : ""}">
            <input type="text" inputmode="decimal" class="sl-cell-input"
              data-metric="${metric}" data-time="${tIdx}"
              aria-label="${meta.label}, ${TIME_LABELS[tIdx]} (${meta.unit})" />
          </div>
        `;
      })
      .join("");

    return `
      <div class="sl-matrix-row">
        <div class="sl-metric-cell" data-row-metric="${metric}">
          <span class="sl-metric-icon">${icon(METRIC_ICON_NAME[metric] || "pulse", 16)}</span>
          <span class="sl-metric-name" title="${meta.label}">${meta.shortLabel} <span class="sl-metric-unit">(${meta.unit})</span></span>
        </div>
        ${rowInputs}
      </div>
    `;
  }).join("");

  const trendOptions = METRIC_ORDER.map(
    (m) => `<option value="${m}">${METRIC_META[m].shortLabel} (${METRIC_META[m].unit})</option>`
  ).join("");

  const timeRadiosHtml = TIME_LABELS.map(
    (lbl, idx) => `
      <label class="sl-time-radio-label">
        <input type="radio" name="sl-time-stop" value="${idx}" aria-label="Time stop: ${lbl}" />
        <span>${lbl}</span>
      </label>
    `
  ).join("");

  return `
    <div class="sl-shell">
      <header class="sl-header">
        <div class="sl-header-left">
          <div class="sl-brand">
            <span class="sl-brand-mark">${icon("pulse", 19)}</span>
            <span>SepsisLens</span>
          </div>
          <nav class="sl-nav" aria-label="Primary sections">
            <button id="slTabAssessment" type="button" class="sl-tab-btn">Assessment</button>
            <button id="slTabGuide" type="button" class="sl-tab-btn">${icon("book", 17)}<span>Model guide</span></button>
          </nav>
        </div>
        <div class="sl-header-right">
          <button id="slDemoBtn" type="button" class="sl-pill-btn">${icon("flask", 17)}<span>Demo mode</span></button>
          <button id="slThemeBtn" type="button" class="sl-icon-btn" aria-label="Toggle color theme">${icon("sun", 18)}</button>
        </div>
      </header>

      <main id="slAssessmentPane">
        <div class="sl-title-row" style="margin-bottom: 16px;">
          <h1 class="sl-page-title">Sepsis risk assessment</h1>
          <div class="sl-title-controls">
            <label for="slSampleSelect" class="sl-field-label" style="margin:0;">Sample</label>
            <select id="slSampleSelect" class="sl-select" aria-label="Select patient sample preset">
              <option value="high_risk">${SAMPLE_CASES.high_risk.label}</option>
              <option value="low_risk">${SAMPLE_CASES.low_risk.label}</option>
              <option value="blank">${SAMPLE_CASES.blank.label}</option>
              <option value="custom" disabled>Custom readings</option>
            </select>
            <button id="slResetFormBtn" type="button" class="sl-icon-btn" aria-label="Reset form to selected sample" title="Reset form">${icon("reset", 18)}</button>
          </div>
        </div>

        <div class="sl-grid">
          <!-- LEFT (~39%): Patient details & Vital signs matrix -->
          <div class="sl-col sl-col-left">
            <section class="sl-card" aria-labelledby="slPatientHeading">
              <div class="sl-card-head">
                <h2 id="slPatientHeading" class="sl-card-title">${icon("user", 19)}<span>Patient details</span></h2>
              </div>
              <div class="sl-patient-grid">
                <div>
                  <label for="slAgeInput" class="sl-field-label">Age (years)</label>
                  <div id="slAgeWrap" class="sl-unit-input-wrap">
                    <input id="slAgeInput" type="text" inputmode="numeric" class="sl-unit-input" aria-label="Patient age in years" />
                    <span class="sl-unit-suffix">years</span>
                  </div>
                </div>
                <div>
                  <label for="slIcuInput" class="sl-field-label">ICU stay (hours)</label>
                  <div id="slIcuWrap" class="sl-unit-input-wrap">
                    <input id="slIcuInput" type="text" inputmode="numeric" class="sl-unit-input" aria-label="ICU length of stay in hours" />
                    <span class="sl-unit-suffix">hours</span>
                  </div>
                </div>
              </div>
            </section>

            <section class="sl-card sl-card-fill" aria-labelledby="slVitalsHeading">
              <div class="sl-card-head">
                <h2 id="slVitalsHeading" class="sl-card-title">${icon("pulse", 19)}<span>Vital signs</span></h2>
              </div>
              <div class="sl-matrix" role="group" aria-label="Three-hour vital signs matrix">
                <div class="sl-matrix-row sl-matrix-head">
                  <div>Measurement</div>
                  <div>2 h ago</div>
                  <div>1 h ago</div>
                  <div class="sl-now-head">Now</div>
                </div>
                ${vitalRowsHtml}
              </div>
              <div id="slValidationBox" class="sl-validation-msg" hidden role="status" aria-live="polite"></div>
              <button id="slRunBtn" type="button" class="sl-primary-btn">${icon("pulse", 18)}<span>Run assessment</span></button>
            </section>
          </div>

          <!-- CENTER (~33%): Interactive 3D Anatomy -->
          <div class="sl-col sl-col-center">
            <section id="slAnatomyCard" class="sl-card sl-card-fill sl-anatomy-card" aria-labelledby="slAnatomyHeading">
              <div class="sl-card-head">
                <div>
                  <h2 id="slAnatomyHeading" class="sl-card-title">${icon("cube", 19)}<span>3D anatomy</span></h2>
                  <div class="sl-anatomy-sub">Illustrative anatomy · Click organ or drag to orbit</div>
                </div>
                <div style="display:flex;gap:8px;align-items:center;">
                  <button id="slBackReadingsBtn" type="button" class="sl-mini-btn sl-back-readings-btn">Back to readings</button>
                  <button id="slExpandBtn" type="button" class="sl-icon-btn" aria-label="Expand 3D anatomy view">${icon("expand", 18)}</button>
                </div>
              </div>

              <div id="slStageBox" class="sl-stage-box">
                <div id="slStageLoading" class="sl-stage-loading">
                  <span>Loading 3D anatomy...</span>
                </div>
              </div>

              <div class="sl-stage-controls" role="group" aria-label="3D camera and motion controls">
                <button id="slAutoRotateBtn" type="button" class="sl-icon-btn" aria-label="Toggle auto-rotate">${icon("rotate", 17)}</button>
                <button id="slZoomOutBtn" type="button" class="sl-icon-btn" aria-label="Zoom out 3D model">${icon("zoomOut", 17)}</button>
                <button id="slZoomInBtn" type="button" class="sl-icon-btn" aria-label="Zoom in 3D model">${icon("zoomIn", 17)}</button>
                <button id="slMotionBtn" type="button" class="sl-icon-btn" aria-label="Pause physiological motion">${icon("pause", 17)}</button>
                <button id="slResetCamBtn" type="button" class="sl-icon-btn" aria-label="Reset 3D camera pose">${icon("target", 17)}</button>
              </div>

              <div class="sl-organ-quick" role="group" aria-label="Select anatomy group without pointer drag">
                <button type="button" class="sl-mini-btn" data-focus-organ="HR">Heart</button>
                <button type="button" class="sl-mini-btn" data-focus-organ="Resp">Lungs</button>
                <button type="button" class="sl-mini-btn" data-focus-organ="MAP">Vessels</button>
              </div>

              <div class="sl-readout-block">
                <div class="sl-readout-label">
                  <span id="slReadoutIcon">${icon("heart", 18)}</span>
                  <span id="slReadoutLabel">Heart rate</span>
                </div>
                <div id="slReadoutValue" class="sl-readout-value">124 bpm</div>
                <div id="slReadoutCue" class="sl-readout-cue"></div>
              </div>

              <div class="sl-timestops" role="radiogroup" aria-label="Select observation hour">
                ${timeRadiosHtml}
              </div>
            </section>
          </div>

          <!-- RIGHT (~28%): Risk overview & Vital trend -->
          <div class="sl-col sl-col-right">
            <section class="sl-card" aria-labelledby="slRiskHeading">
              <div class="sl-card-head">
                <h2 id="slRiskHeading" class="sl-card-title">${icon("gauge", 19)}<span>Risk overview</span></h2>
                <button id="slInfoBtn" type="button" class="sl-icon-btn" aria-label="Open assessment summary and demo notice">${icon("info", 18)}</button>
              </div>
              <div class="sl-risk-body">
                <div id="slRiskGaugeSlot" style="width:100%;display:flex;justify-content:center;"></div>
                <div id="slRiskBadgeSlot"></div>
                <div id="slRiskSub" class="sl-risk-sub">Illustrative result</div>
              </div>
            </section>

            <section class="sl-card sl-card-fill" aria-labelledby="slTrendHeading">
              <div class="sl-card-head">
                <h2 id="slTrendHeading" class="sl-card-title">${icon("trend", 19)}<span>Vital trend</span></h2>
              </div>
              <select id="slTrendSelect" class="sl-select" aria-label="Select vital sign for trend chart">
                ${trendOptions}
              </select>
              <div id="slTrendChartSlot"></div>
              <p id="slTrendSummary" class="sl-chart-summary" aria-live="polite"></p>
            </section>
          </div>
        </div>
      </main>

      <section id="slGuidePane" hidden aria-label="Model guide and educational documentation">
        <div class="sl-title-row" style="margin-bottom: 16px;">
          <h1 class="sl-page-title">Model guide &amp; educational reference</h1>
        </div>
        <div class="sl-guide-grid">
          <div class="sl-card">
            <h2 class="sl-card-title">${icon("book", 19)}<span>Demo scope &amp; illustrative behavior</span></h2>
            <ul class="sl-guide-list">
              <li><strong>Fixed sample results only:</strong> The High-risk sample displays <strong>89.8%</strong> and the Low-risk sample displays <strong>37.8%</strong>. Selecting time stops, changing vital charts, or orbiting the 3D anatomy keeps the sample score intact.</li>
              <li><strong>Custom &amp; blank states:</strong> Any edit to patient age, ICU stay, or vital values immediately removes the sample badge and gauge marker and shows <strong>Prediction unavailable</strong> / <strong>Review readings</strong>—no hidden formula or fake inference is run.</li>
              <li><strong>Privacy &amp; persistence:</strong> Entered readings stay solely in browser memory for the current session; only theme and motion preferences persist locally.</li>
            </ul>
          </div>
          <div class="sl-card">
            <h2 class="sl-card-title">${icon("cube", 19)}<span>3D anatomy asset &amp; interaction mapping</span></h2>
            <table class="sl-guide-table">
              <thead><tr><th>Organ / Mesh</th><th>Selected Metric</th><th>Visual Cue</th></tr></thead>
              <tbody>
                <tr><td>Heart (click or button)</td><td>Heart rate (bpm)</td><td>Heart highlight &amp; 60/HR s pulse</td></tr>
                <tr><td>Lungs / Bronchi</td><td>Resp. rate (/min) · SpO₂ (%)</td><td>Lung highlight or outline</td></tr>
                <tr><td>Aorta / Pulmonary / Vena Cava</td><td>MAP · SBP · DBP (mmHg)</td><td>Vessel group emphasis</td></tr>
                <tr><td>Core Temperature</td><td>Temperature (°C)</td><td>Neutral overview (no fever map)</td></tr>
              </tbody>
            </table>
            <p class="sl-chart-summary">Asset origin: Procedurally modeled stylized GLB (<code>assets/cardiopulmonary_stylized.glb</code>, MIT License) loaded via Three.js GLTFLoader. Stylized educational geometry—not a patient scan.</p>
          </div>
        </div>
      </section>

      <footer class="sl-footer">
        ${icon("shield", 17)}
        <span>For education only. Not for clinical use.</span>
      </footer>

      <div id="slDialogBackdrop" class="sl-dialog-backdrop" role="dialog" aria-modal="true" aria-labelledby="slDialogTitle">
        <div class="sl-dialog-box">
          <h2 id="slDialogTitle">Assessment Summary</h2>
          <div id="slDialogBody"></div>
          <button id="slDialogCloseBtn" type="button" class="sl-primary-btn">Close summary</button>
        </div>
      </div>
    </div>
  `;
}

export default function streamlitMount(component) {
  const { parentElement } = component;

  const mount = parentElement.querySelector("#sepsislens-mount");

  if (!mount) {
    throw new Error("SepsisLens mount container missing");
  }

  parentElement.__sepsisCleanup?.();

  mount.replaceChildren();

  const dispose = mountSepsisLensDashboard(mount);

  const cleanup = () => {
    if (parentElement.__sepsisCleanup !== cleanup) return;

    delete parentElement.__sepsisCleanup;

    dispose();
    mount.replaceChildren();
  };

  parentElement.__sepsisCleanup = cleanup;

  return cleanup;
}
