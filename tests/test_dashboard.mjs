import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  METRIC_ORDER,
  SAMPLE_CASES,
  createInitialState,
  formatValue,
  getAnatomyCue,
  getCycleSeconds,
  loadCase,
  parseNumeric,
  resetForm,
  runAssessment,
  selectMetricAndTime,
  updatePatientField,
  updateReading,
  validateState,
} from "../assets_src/state.mjs";
import { drawChart, renderRisk } from "../assets_src/charts.mjs";

test("Verification 1: High-risk sample defaults to HR Now=124 bpm, 89.8% fixed across time stops", () => {
  const s = createInitialState();
  assert.equal(s.selectedCase, "high_risk");
  assert.equal(s.selectedMetric, "HR");
  assert.equal(s.selectedTime, 2);
  assert.equal(s.autoRotate, false);

  let cue = getAnatomyCue(s);
  assert.equal(cue.formattedValue, "124");
  assert.equal(cue.unit, "bpm");
  assert.equal(s.assessment.percentText, "89.8%");
  assert.equal(s.assessment.badgeText, "High risk");
  assert.equal(s.assessment.subLabel, "Illustrative result");

  // Select 1 h ago -> 110 bpm, score stays 89.8%
  selectMetricAndTime(s, null, 1);
  cue = getAnatomyCue(s);
  assert.equal(cue.formattedValue, "110");
  assert.equal(s.assessment.percentText, "89.8%");
  const chart1 = drawChart(s);
  assert.match(chart1.svg, />110</);

  // Select 2 h ago -> 98 bpm, score stays 89.8%
  selectMetricAndTime(s, null, 0);
  cue = getAnatomyCue(s);
  assert.equal(cue.formattedValue, "98");
  assert.equal(s.assessment.percentText, "89.8%");
});

test("Verification 2: SpO2 outlines lungs (91%), Resp highlights lungs (28/min), HR returns to heart (124 bpm)", () => {
  const s = createInitialState();
  selectMetricAndTime(s, "O2Sat", 2);
  let cue = getAnatomyCue(s);
  assert.equal(cue.organGroup, "lungs_outline");
  assert.equal(cue.formattedValue, "91");
  assert.equal(cue.unit, "%");

  // Choosing Resp preserves Now (time index 2)
  selectMetricAndTime(s, "Resp", s.selectedTime);
  cue = getAnatomyCue(s);
  assert.equal(cue.organGroup, "lungs");
  assert.equal(cue.formattedValue, "28");
  assert.equal(cue.unit, "/min");

  // Selecting HR highlights heart and reads 124 bpm
  selectMetricAndTime(s, "HR", s.selectedTime);
  cue = getAnatomyCue(s);
  assert.equal(cue.organGroup, "heart");
  assert.equal(cue.formattedValue, "124");
});

test("Verification 3: Editing HR to 100 clears score immediately; clearing to empty produces em-dash & chart gap; reset restores preset", () => {
  const s = createInitialState();
  updateReading(s, "HR", 2, "100");
  assert.equal(s.selectedCase, "custom");
  assert.equal(s.assessment.mode, "unavailable");
  assert.equal(s.assessment.subLabel, "Prediction unavailable");
  assert.equal(s.assessment.badgeText, "Review readings");

  const riskEdited = renderRisk(s);
  assert.doesNotMatch(riskEdited.svg, /89\.8%/);
  assert.match(riskEdited.svg, /Prediction unavailable/);
  assert.match(riskEdited.badgeHtml, /Review readings/);

  let cue = getAnatomyCue(s);
  assert.equal(cue.formattedValue, "100");
  assert.match(drawChart(s).svg, />100</);

  // Clear HR Now to empty string -> em dash, NEVER 0, and chart omits connecting segment
  updateReading(s, "HR", 2, "");
  assert.equal(parseNumeric(s.readings.HR[2]), null);
  assert.equal(formatValue(s.readings.HR[2], "HR"), "—");
  cue = getAnatomyCue(s);
  assert.equal(cue.formattedValue, "—");
  assert.equal(cue.hrCycleSec, null); // motion pauses on missing HR

  const gapChart = drawChart(s);
  const lineMatches = gapChart.svg.match(/class="sl-chart-line"/g) || [];
  assert.equal(lineMatches.length, 1, "Only 2h->1h segment should draw when Now is blank");
  assert.match(gapChart.svg, /sl-chart-gap-txt/);

  // Form reset restores last preset (High-risk) while preserving camera pose
  s.cameraPose.position = [1.2, 0.5, 2.1];
  resetForm(s);
  assert.equal(s.selectedCase, "high_risk");
  assert.equal(s.readings.HR[2], "124");
  assert.equal(s.assessment.percentText, "89.8%");
  assert.deepEqual(s.cameraPose.position, [1.2, 0.5, 2.1]);
});

test("Verification 4: Low-risk preset, blank form, validation, motion timing, and reduced-motion", () => {
  const s = createInitialState();
  loadCase(s, "low_risk");
  assert.equal(s.assessment.percentText, "37.8%");
  assert.equal(s.assessment.badgeText, "Low risk");
  assert.equal(getAnatomyCue(s).formattedValue, "69");
  assert.match(renderRisk(s).svg, /37\.8%/);

  // Blank form has empty fields & unavailable prediction
  loadCase(s, "blank");
  for (const m of METRIC_ORDER) {
    assert.deepEqual(s.readings[m], ["", "", ""]);
  }
  assert.equal(s.assessment.mode, "unavailable");

  // Invalid entries flagged cleanly without converting blank to zero
  updatePatientField(s, "age", "10");
  updateReading(s, "HR", 0, "999");
  const val = validateState(s);
  assert.ok(val.errors.length >= 2);
  assert.ok(val.invalidCells.has("patient:age"));
  assert.ok(val.invalidCells.has("HR:0"));
  assert.equal(runAssessment(s).status, "invalid");

  // Cycle calculation = 60 / reading; pauses under prefers-reduced-motion
  assert.ok(Math.abs(getCycleSeconds("120", 40, 200, false) - 0.5) < 1e-6);
  assert.equal(getCycleSeconds("120", 40, 200, true), null);
  assert.equal(getCycleSeconds("", 40, 200, false), null);

  const reduced = createInitialState({ prefersReducedMotion: true });
  assert.equal(reduced.motionPaused, true);
  assert.equal(getAnatomyCue(reduced).hrCycleSec, null);
});

test("Bundled local GLB and frontend bundle exist and contain valid glTF header", () => {
  const glbPath = path.resolve("assets/cardiopulmonary_stylized.glb");
  const bundlePath = path.resolve("assets/sepsislens_3d.bundle.js");
  assert.ok(fs.existsSync(glbPath));
  assert.ok(fs.existsSync(bundlePath));
  const glb = fs.readFileSync(glbPath);
  assert.equal(glb.toString("ascii", 0, 4), "glTF");
});

test("Shadow DOM CSS preservation: mounts into #sepsislens-mount without clearing parentElement", () => {
  const dashSrc = fs.readFileSync(path.resolve("assets_src/dashboard.mjs"), "utf-8");
  const cssSrc = fs.readFileSync(path.resolve("assets_src/dashboard.css"), "utf-8");
  const appSrc = fs.readFileSync(path.resolve("app.py"), "utf-8");
  const bundleSrc = fs.readFileSync(path.resolve("assets/sepsislens_3d.bundle.js"), "utf-8");

  assert.doesNotMatch(dashSrc, /parentElement\.innerHTML\s*=/);
  assert.match(dashSrc, /parentElement\.querySelector\(\s*"#sepsislens-mount"\s*\)/);
  assert.match(dashSrc, /mount\.replaceChildren\(\)/);

  assert.match(appSrc, /html='<div id="sepsislens-mount"><\/div>'/);
  assert.match(appSrc, /isolate_styles=True/);

  assert.match(cssSrc, /#sepsislens-mount\s*\{/);
  assert.match(cssSrc, /\.sl-grid\s*\{[^}]*display:\s*grid;/s);
  assert.match(cssSrc, /\.sl-root\s*\{/);
  assert.match(cssSrc, /\.sl-card\s*\{/);
  assert.match(cssSrc, /@media\s*\(max-width:\s*1179px\)/);
  assert.match(cssSrc, /@media\s*\(max-width:\s*767px\)/);

  assert.match(bundleSrc, /#sepsislens-mount/);
  assert.match(bundleSrc, /SepsisLens mount container missing/);
});
