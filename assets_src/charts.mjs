/**
 * charts.mjs
 *
 * Author: Mekala Rama Venkata Charan (@RamaVenkataCharan)
 * Pure SVG builders for the semicircular risk gauge (renderRisk)
 * and straight-line 3-point vital trend chart with gap support (drawChart).
 */

import { METRIC_META, TIME_LABELS, parseNumeric, formatValue } from "./state.mjs";

function polar(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy - r * Math.sin(rad)];
}

function arcPath(cx, cy, r, startDeg, endDeg) {
  const [x1, y1] = polar(cx, cy, r, startDeg);
  const [x2, y2] = polar(cx, cy, r, endDeg);
  const large = Math.abs(startDeg - endDeg) > 180 ? 1 : 0;
  const sweep = startDeg > endDeg ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${large} ${sweep} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function renderRisk(state) {
  const { assessment, theme } = state;
  const isSample = assessment.mode === "sample" && typeof assessment.probability === "number";
  const trackD = arcPath(140, 128, 96, 180, 0);

  let activeMarkup = "";
  let badgeHtml = "";
  let badgeClass = "sl-risk-badge is-unavailable";

  if (isSample) {
    const prob = Math.max(0, Math.min(1, assessment.probability));
    const markerDeg = 180 - prob * 180;
    const [mx, my] = polar(140, 128, 96, markerDeg);
    const isHigh = assessment.riskLevel === "High";
    badgeClass = isHigh ? "sl-risk-badge is-high" : "sl-risk-badge is-low";

    activeMarkup = `
      <path d="${trackD}" fill="none" stroke="url(#slRiskGrad)" stroke-width="18" stroke-linecap="round" />
      <circle cx="${mx.toFixed(2)}" cy="${my.toFixed(2)}" r="10" fill="${theme === "light" ? "#FFFFFF" : "#07121D"}"
        stroke="${isHigh ? "#F06464" : "#50E6CA"}" stroke-width="4.5" />
    `;
    const iconSvg = isHigh
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
    badgeHtml = `<div class="${badgeClass}">${iconSvg}<span>${assessment.badgeText}</span></div>`;
  } else {
    activeMarkup = `
      <path d="${trackD}" fill="none" stroke="var(--sl-track)" stroke-width="18" stroke-linecap="round" />
    `;
    badgeHtml = `<div class="${badgeClass}"><span>${assessment.badgeText}</span></div>`;
  }

  const centerMain = isSample ? assessment.percentText : "Prediction unavailable";
  const centerClass = isSample ? "sl-gauge-pct" : "sl-gauge-pct is-unavailable";

  return {
    svg: `
      <svg class="sl-risk-svg" viewBox="0 0 280 156" role="img" aria-label="Risk gauge: ${centerMain}, ${assessment.badgeText}, ${assessment.subLabel}">
        <defs>
          <linearGradient id="slRiskGrad" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#50E6CA" />
            <stop offset="52%" stop-color="#F5B749" />
            <stop offset="100%" stop-color="#F06464" />
          </linearGradient>
        </defs>
        <path d="${trackD}" fill="none" stroke="var(--sl-track)" stroke-width="18" stroke-linecap="round" />
        ${activeMarkup}
        <text x="140" y="114" text-anchor="middle" class="${centerClass}">${centerMain}</text>
      </svg>
    `,
    badgeHtml,
    subLabel: assessment.subLabel,
  };
}

export function drawChart(state) {
  const metric = state.selectedMetric;
  const meta = METRIC_META[metric] || METRIC_META.HR;
  const rawArr = state.readings[metric] || ["", "", ""];
  const vals = rawArr.map(parseNumeric);

  const W = 340;
  const H = 190;
  const padL = 42;
  const padR = 24;
  const padT = 26;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xs = [padL + 10, padL + plotW * 0.5, padL + plotW - 10];
  const baseY = padT + plotH;

  const validNums = vals.filter((v) => v !== null);
  let yMin = meta.min;
  let yMax = meta.max;
  if (validNums.length > 0) {
    const lo = Math.min(...validNums);
    const hi = Math.max(...validNums);
    const span = hi - lo;
    const pad = Math.max(span * 0.35, meta.decimals > 0 ? 0.6 : 4);
    yMin = Math.floor((lo - pad) * 10) / 10;
    yMax = Math.ceil((hi + pad) * 10) / 10;
    if (yMax <= yMin) {
      yMin -= 1;
      yMax += 1;
    }
  } else {
    yMin = 0;
    yMax = 100;
  }

  const yFor = (v) => padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

  // 4 horizontal gridlines
  const gridLines = [];
  for (let i = 0; i <= 3; i++) {
    const frac = i / 3;
    const y = padT + plotH * (1 - frac);
    const tickVal = yMin + (yMax - yMin) * frac;
    const tickStr = meta.decimals > 0 ? tickVal.toFixed(1) : String(Math.round(tickVal));
    gridLines.push(`
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR + 8}" y2="${y.toFixed(1)}" class="sl-chart-grid" />
      <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="sl-chart-axis">${tickStr}</text>
    `);
  }

  // Straight line segments + area fill ONLY across consecutive non-null points (preserving gaps)
  const segPaths = [];
  const areaPaths = [];
  for (let i = 0; i < 2; i++) {
    if (vals[i] !== null && vals[i + 1] !== null) {
      const y1 = yFor(vals[i]);
      const y2 = yFor(vals[i + 1]);
      segPaths.push(
        `<line x1="${xs[i]}" y1="${y1.toFixed(1)}" x2="${xs[i + 1]}" y2="${y2.toFixed(1)}" class="sl-chart-line" />`
      );
      areaPaths.push(
        `<polygon points="${xs[i]},${baseY} ${xs[i]},${y1.toFixed(1)} ${xs[i + 1]},${y2.toFixed(1)} ${xs[i + 1]},${baseY}" fill="url(#slTrendFill)" />`
      );
    }
  }

  // Clickable points & labels at actual time positions
  const pointsMarkup = [];
  const summaryParts = [];
  for (let i = 0; i < 3; i++) {
    const x = xs[i];
    const v = vals[i];
    const isSel = state.selectedTime === i;
    const fmt = formatValue(rawArr[i], metric);
    summaryParts.push(`${TIME_LABELS[i]}: ${fmt === "—" ? "missing" : `${fmt} ${meta.unit}`}`);

    if (v !== null) {
      const y = yFor(v);
      pointsMarkup.push(`
        <g class="sl-chart-pt ${isSel ? "is-selected" : ""}" data-time-idx="${i}"
           tabindex="0" role="button" aria-label="Select ${TIME_LABELS[i]} (${fmt} ${meta.unit})">
          <circle cx="${x}" cy="${y.toFixed(1)}" r="14" fill="transparent" />
          ${isSel ? `<circle cx="${x}" cy="${y.toFixed(1)}" r="8.5" class="sl-chart-halo" />` : ""}
          <circle cx="${x}" cy="${y.toFixed(1)}" r="${isSel ? 5.2 : 4.2}" class="sl-chart-dot" />
          <text x="${x}" y="${(y - 11).toFixed(1)}" text-anchor="middle" class="sl-chart-val ${isSel ? "is-selected" : ""}">${fmt}</text>
        </g>
      `);
    } else {
      // Gap marker allowing user to select that time stop from the chart
      pointsMarkup.push(`
        <g class="sl-chart-pt is-gap ${isSel ? "is-selected" : ""}" data-time-idx="${i}"
           tabindex="0" role="button" aria-label="Select ${TIME_LABELS[i]} (missing reading)">
          <line x1="${x}" y1="${padT}" x2="${x}" y2="${baseY}" class="sl-chart-gap-line" />
          <rect x="${x - 10}" y="${baseY - 22}" width="20" height="20" rx="6" fill="transparent" />
          <text x="${x}" y="${baseY - 8}" text-anchor="middle" class="sl-chart-gap-txt">—</text>
        </g>
      `);
    }

    pointsMarkup.push(`
      <text x="${x}" y="${H - 10}" text-anchor="middle" class="sl-chart-xlabel ${isSel ? "is-selected" : ""}">${TIME_LABELS[i]}</text>
    `);
  }

  return {
    svg: `
      <svg class="sl-trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${meta.shortLabel} trend across three hours">
        <defs>
          <linearGradient id="slTrendFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="var(--sl-accent)" stop-opacity="0.28" />
            <stop offset="100%" stop-color="var(--sl-accent)" stop-opacity="0.0" />
          </linearGradient>
        </defs>
        ${gridLines.join("")}
        ${areaPaths.join("")}
        ${segPaths.join("")}
        ${pointsMarkup.join("")}
      </svg>
    `,
    summaryText: `${meta.shortLabel} (${meta.unit}) — ${summaryParts.join(", ")}.`,
  };
}
