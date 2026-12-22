/**
 * state.mjs
 *
 * Author: Mekala Rama Venkata Charan (@RamaVenkataCharan)
 * Single-source-of-truth state manager, sample presets, validation,
 * selection synchronization, and anatomy cue mapping for SepsisLens 3D.
 */

export const METRIC_ORDER = ["HR", "O2Sat", "Temp", "SBP", "MAP", "DBP", "Resp"];

export const TIME_LABELS = ["2 h ago", "1 h ago", "Now"];

export const METRIC_META = {
  HR: {
    key: "HR",
    label: "Heart rate",
    shortLabel: "Heart rate",
    unit: "bpm",
    min: 40,
    max: 200,
    step: 1,
    decimals: 0,
    organGroup: "heart",
  },
  O2Sat: {
    key: "O2Sat",
    label: "Oxygen saturation (SpO₂)",
    shortLabel: "SpO₂",
    unit: "%",
    min: 70,
    max: 100,
    step: 1,
    decimals: 0,
    organGroup: "lungs_outline",
  },
  Temp: {
    key: "Temp",
    label: "Temperature",
    shortLabel: "Temperature",
    unit: "°C",
    min: 34,
    max: 42,
    step: 0.1,
    decimals: 1,
    organGroup: "neutral",
  },
  SBP: {
    key: "SBP",
    label: "Systolic blood pressure",
    shortLabel: "Systolic BP",
    unit: "mmHg",
    min: 40,
    max: 250,
    step: 1,
    decimals: 0,
    organGroup: "vessels",
  },
  MAP: {
    key: "MAP",
    label: "Mean arterial pressure",
    shortLabel: "MAP",
    unit: "mmHg",
    min: 30,
    max: 180,
    step: 1,
    decimals: 0,
    organGroup: "vessels",
  },
  DBP: {
    key: "DBP",
    label: "Diastolic blood pressure",
    shortLabel: "Diastolic BP",
    unit: "mmHg",
    min: 20,
    max: 150,
    step: 1,
    decimals: 0,
    organGroup: "vessels",
  },
  Resp: {
    key: "Resp",
    label: "Respiratory rate",
    shortLabel: "Resp. rate",
    unit: "/min",
    min: 5,
    max: 50,
    step: 1,
    decimals: 0,
    organGroup: "lungs",
  },
};

export const SAMPLE_CASES = {
  high_risk: {
    id: "high_risk",
    label: "High-risk sample",
    patient: { age: "65", iculos: "18" },
    readings: {
      HR: ["98", "110", "124"],
      O2Sat: ["96", "94", "91"],
      Temp: ["37.8", "38.4", "39.1"],
      SBP: ["118", "105", "90"],
      MAP: ["87", "76", "65"],
      DBP: ["72", "62", "52"],
      Resp: ["20", "24", "28"],
    },
    assessment: {
      mode: "sample",
      probability: 0.898,
      percentText: "89.8%",
      riskLevel: "High",
      badgeText: "High risk",
      subLabel: "Illustrative result",
      summaryText:
        "Fixed illustrative demo score (89.8%) for the high-risk trajectory preset. No live ML inference was run.",
    },
  },
  low_risk: {
    id: "low_risk",
    label: "Low-risk sample",
    patient: { age: "45", iculos: "3" },
    readings: {
      HR: ["68", "70", "69"],
      O2Sat: ["99", "98", "99"],
      Temp: ["36.6", "36.7", "36.6"],
      SBP: ["125", "122", "120"],
      MAP: ["88", "86", "85"],
      DBP: ["72", "70", "70"],
      Resp: ["14", "15", "14"],
    },
    assessment: {
      mode: "sample",
      probability: 0.378,
      percentText: "37.8%",
      riskLevel: "Low",
      badgeText: "Low risk",
      subLabel: "Illustrative result",
      summaryText:
        "Fixed illustrative demo score (37.8%) for the stable low-risk preset. No live ML inference was run.",
    },
  },
  blank: {
    id: "blank",
    label: "Blank form",
    patient: { age: "", iculos: "" },
    readings: {
      HR: ["", "", ""],
      O2Sat: ["", "", ""],
      Temp: ["", "", ""],
      SBP: ["", "", ""],
      MAP: ["", "", ""],
      DBP: ["", "", ""],
      Resp: ["", "", ""],
    },
    assessment: {
      mode: "unavailable",
      probability: null,
      percentText: "—",
      riskLevel: "Unavailable",
      badgeText: "Review readings",
      subLabel: "Prediction unavailable",
      summaryText:
        "No clinical model attached. Enter readings or load a sample preset to inspect vital trends.",
    },
  },
};

export const DEFAULT_CAMERA_POSE = {
  position: [0, 0.08, 3.05],
  target: [0, 0.02, 0],
};

function cloneReadings(src) {
  const out = {};
  for (const key of METRIC_ORDER) {
    out[key] = [...src[key]];
  }
  return out;
}

export function createUnavailableAssessment(note) {
  return {
    mode: "unavailable",
    probability: null,
    percentText: "—",
    riskLevel: "Unavailable",
    badgeText: "Review readings",
    subLabel: "Prediction unavailable",
    summaryText:
      note ||
      "Custom or modified readings. This educational UI demo has no attached clinical inference model.",
  };
}

export function createInitialState(prefs = {}) {
  const prefersReduced = Boolean(prefs.prefersReducedMotion);
  const theme = prefs.theme === "light" ? "light" : "dark";
  const motionPaused =
    typeof prefs.motionPaused === "boolean" ? prefs.motionPaused : prefersReduced;

  const base = {
    selectedCase: "high_risk",
    lastPreset: "high_risk",
    activeTab: "assessment",
    demoMode: true,
    theme,
    motionPaused,
    prefersReducedMotion: prefersReduced,
    autoRotate: false,
    isExpanded: false,
    selectedMetric: "HR",
    selectedTime: 2,
    patient: { ...SAMPLE_CASES.high_risk.patient },
    readings: cloneReadings(SAMPLE_CASES.high_risk.readings),
    assessment: { ...SAMPLE_CASES.high_risk.assessment },
    cameraPose: {
      position: [...DEFAULT_CAMERA_POSE.position],
      target: [...DEFAULT_CAMERA_POSE.target],
    },
    cameraVersion: 0,
  };
  return base;
}

export function loadCase(state, caseId) {
  const preset = SAMPLE_CASES[caseId] || SAMPLE_CASES.high_risk;
  state.selectedCase = preset.id;
  state.lastPreset = preset.id;
  state.demoMode = preset.id !== "blank";
  state.patient = { ...preset.patient };
  state.readings = cloneReadings(preset.readings);
  state.assessment = { ...preset.assessment };
  return state;
}

export function resetForm(state) {
  return loadCase(state, state.lastPreset || "high_risk");
}

export function updatePatientField(state, field, rawValue) {
  if (field !== "age" && field !== "iculos") return state;
  state.patient[field] = String(rawValue ?? "");
  state.selectedCase = "custom";
  state.demoMode = false;
  state.assessment = createUnavailableAssessment(
    "Patient details edited. Sample score cleared because this educational UI has no clinical model."
  );
  return state;
}

export function updateReading(state, metric, timeIndex, rawValue) {
  if (!METRIC_META[metric] || timeIndex < 0 || timeIndex > 2) return state;
  state.readings[metric][timeIndex] = String(rawValue ?? "");
  state.selectedCase = "custom";
  state.demoMode = false;
  state.assessment = createUnavailableAssessment(
    "Vital readings modified. Sample score cleared because this educational UI has no clinical model."
  );
  return state;
}

export function selectMetricAndTime(state, metric, timeIndex) {
  if (metric && METRIC_META[metric]) {
    state.selectedMetric = metric;
  }
  if (typeof timeIndex === "number" && timeIndex >= 0 && timeIndex <= 2) {
    state.selectedTime = timeIndex;
  }
  return state;
}

export function runAssessment(state) {
  const validation = validateState(state);
  if (state.selectedCase === "high_risk" || state.selectedCase === "low_risk") {
    const preset = SAMPLE_CASES[state.selectedCase];
    state.assessment = { ...preset.assessment };
    return { status: "sample", validation, assessment: state.assessment };
  }
  if (validation.errors.length > 0) {
    state.assessment = createUnavailableAssessment(
      `Review readings: ${validation.errors[0]}`
    );
    return { status: "invalid", validation, assessment: state.assessment };
  }
  state.assessment = createUnavailableAssessment(
    "Custom readings validated for trend inspection, but no clinical prediction model is attached."
  );
  return { status: "unavailable", validation, assessment: state.assessment };
}

export function parseNumeric(raw) {
  if (raw === null || raw === undefined) return null;
  const trimmed = String(raw).trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function formatValue(raw, metric) {
  const n = parseNumeric(raw);
  if (n === null) return "—";
  const meta = METRIC_META[metric];
  if (!meta) return String(n);
  return meta.decimals > 0 ? n.toFixed(meta.decimals) : String(Math.round(n * 10) / 10);
}

export function validateState(state) {
  const errors = [];
  const warnings = [];
  const invalidCells = new Set();

  const age = parseNumeric(state.patient.age);
  if (state.patient.age.trim() !== "" && (age === null || age < 18 || age > 110)) {
    errors.push("Age must be between 18 and 110 years.");
    invalidCells.add("patient:age");
  } else if (state.patient.age.trim() === "") {
    warnings.push("Age is blank.");
  }

  const icu = parseNumeric(state.patient.iculos);
  if (state.patient.iculos.trim() !== "" && (icu === null || icu < 1 || icu > 500)) {
    errors.push("ICU stay must be between 1 and 500 hours.");
    invalidCells.add("patient:iculos");
  } else if (state.patient.iculos.trim() === "") {
    warnings.push("ICU stay is blank.");
  }

  let missingCount = 0;
  for (const key of METRIC_ORDER) {
    const meta = METRIC_META[key];
    for (let t = 0; t < 3; t++) {
      const raw = state.readings[key][t];
      if (String(raw).trim() === "") {
        missingCount++;
        continue;
      }
      const val = parseNumeric(raw);
      if (val === null || val < meta.min || val > meta.max) {
        errors.push(`${meta.shortLabel} (${TIME_LABELS[t]}) must be ${meta.min}–${meta.max} ${meta.unit}.`);
        invalidCells.add(`${key}:${t}`);
      }
    }
  }

  if (missingCount > 0) {
    warnings.push(`${missingCount} reading${missingCount === 1 ? " is" : "s are"} blank (shown as gaps).`);
  }

  for (let t = 0; t < 3; t++) {
    const sbp = parseNumeric(state.readings.SBP[t]);
    const dbp = parseNumeric(state.readings.DBP[t]);
    if (sbp !== null && dbp !== null && sbp <= dbp) {
      warnings.push(`${TIME_LABELS[t]}: Systolic BP should exceed Diastolic BP.`);
      break;
    }
  }

  return { errors, warnings, invalidCells };
}

export function getCycleSeconds(rawReading, minValid, maxValid, motionPaused) {
  if (motionPaused) return null;
  const val = parseNumeric(rawReading);
  if (val === null || val <= 0 || val < minValid || val > maxValid) return null;
  return 60 / val;
}

export function getAnatomyCue(state) {
  const metric = state.selectedMetric;
  const timeIdx = state.selectedTime;
  const meta = METRIC_META[metric] || METRIC_META.HR;
  const activeRaw = state.readings[metric]?.[timeIdx] ?? "";
  const formatted = formatValue(activeRaw, metric);
  const effectivePaused = Boolean(state.motionPaused || state.prefersReducedMotion);

  const hrCycle = getCycleSeconds(state.readings.HR[timeIdx], 40, 200, effectivePaused);
  const respCycle = getCycleSeconds(state.readings.Resp[timeIdx], 5, 50, effectivePaused);

  let cueTitle = "";
  let cueDesc = "";
  if (metric === "HR") {
    cueTitle = "Heart highlighted";
    cueDesc = hrCycle
      ? `Illustrative cardiac cycle: ${hrCycle.toFixed(2)} s/beat (60 / ${formatted})`
      : "Cardiac motion paused (missing, invalid, or paused)";
  } else if (metric === "Resp") {
    cueTitle = "Lungs & bronchi highlighted";
    cueDesc = respCycle
      ? `Illustrative breath cycle: ${respCycle.toFixed(2)} s/breath (60 / ${formatted})`
      : "Respiratory motion paused (missing, invalid, or paused)";
  } else if (metric === "O2Sat") {
    cueTitle = "Lungs outlined (SpO₂)";
    cueDesc = "Navigation cue only — does not depict tissue oxygenation";
  } else if (metric === "SBP" || metric === "MAP" || metric === "DBP") {
    cueTitle = "Major vessels emphasized";
    cueDesc = "Navigation cue only — arterial/venous vessel group";
  } else {
    cueTitle = "Neutral overview (Temperature)";
    cueDesc = "Core temperature readout — does not map localized fever";
  }

  return {
    metric,
    organGroup: meta.organGroup,
    formattedValue: formatted,
    unit: meta.unit,
    timeLabel: TIME_LABELS[timeIdx],
    hrCycleSec: hrCycle,
    respCycleSec: respCycle,
    cueTitle,
    cueDesc,
  };
}
