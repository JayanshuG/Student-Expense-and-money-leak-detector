/**
 * Minimal, readable, accessible inline SVG visual helpers.
 * Only visuals that genuinely make numbers easier to understand at a glance.
 */

import { formatINR } from './money.js';

/**
 * Interactive circular (donut) graph comparing Essential vs Lifestyle spending.
 * Clicking either segment or legend button reveals all individual spends in that group.
 */
export function renderDonutChart({
  essentialPaise = 0,
  personalPaise = 0,
  activeGroup = null,
  isLifestyleLeak = false,
  isEssentialStress = false,
  contextPrefix = 'home',
} = {}) {
  const total = essentialPaise + personalPaise;
  if (total <= 0) return '';

  const essPct = Math.round((essentialPaise / total) * 100);
  const perPct = 100 - essPct;

  const r = 68;
  const c = 2 * Math.PI * r;
  const essLen = (essentialPaise / total) * c;
  const perLen = (personalPaise / total) * c;

  const essActive = activeGroup === 'essential';
  const perActive = activeGroup === 'personal';

  const essStroke = essActive ? 26 : 22;
  const perStroke = perActive ? 26 : 22;

  return `
    <div class="donut-wrap">
      <div class="donut-svg-box">
        <svg class="donut-svg" viewBox="0 0 180 180" role="img" aria-label="Circular chart: Essential ${essPct}%, Lifestyle ${perPct}%. Click a slice to see spending details.">
          <circle cx="90" cy="90" r="${r}" fill="none" stroke="var(--surface-muted)" stroke-width="22"/>
          ${
            essentialPaise > 0
              ? `<circle
                  class="donut-seg ${essActive ? 'active' : ''}"
                  cx="90" cy="90" r="${r}"
                  fill="none"
                  stroke="var(--essential)"
                  stroke-width="${essStroke}"
                  stroke-dasharray="${essLen.toFixed(2)} ${c.toFixed(2)}"
                  stroke-dashoffset="0"
                  transform="rotate(-90 90 90)"
                  data-action="donut-select"
                  data-group="essential"
                  data-ctx="${contextPrefix}"
                  role="button"
                  tabindex="0"
                  aria-label="Essential needs: ${formatINR(essentialPaise)} (${essPct}%). Click to view essential spends."
                  aria-pressed="${essActive}"
                />`
              : ''
          }
          ${
            personalPaise > 0
              ? `<circle
                  class="donut-seg ${perActive ? 'active' : ''}"
                  cx="90" cy="90" r="${r}"
                  fill="none"
                  stroke="${isLifestyleLeak ? '#DC2626' : 'var(--personal)'}"
                  stroke-width="${perStroke}"
                  stroke-dasharray="${perLen.toFixed(2)} ${c.toFixed(2)}"
                  stroke-dashoffset="${(-essLen).toFixed(2)}"
                  transform="rotate(-90 90 90)"
                  data-action="donut-select"
                  data-group="personal"
                  data-ctx="${contextPrefix}"
                  role="button"
                  tabindex="0"
                  aria-label="Lifestyle spending: ${formatINR(personalPaise)} (${perPct}%). Click to view lifestyle spends."
                  aria-pressed="${perActive}"
                />`
              : ''
          }
          <text x="90" y="84" text-anchor="middle" class="donut-center-label">Total spent</text>
          <text x="90" y="106" text-anchor="middle" class="donut-center-value">${formatINR(total)}</text>
        </svg>
      </div>

      <div class="donut-legend">
        <button type="button" class="donut-legend-btn essential ${essActive ? 'active' : ''}" data-action="donut-select" data-group="essential" data-ctx="${contextPrefix}" aria-pressed="${essActive}">
          <span class="donut-dot" style="background:var(--essential);"></span>
          <span class="donut-legend-meta">
            <strong>Essential ${isEssentialStress ? '<span class="tag stress-pill">Stress</span>' : ''}</strong>
            <span class="text-xs text-muted">Tap to see all essential spends</span>
          </span>
          <span class="donut-legend-right">
            <strong class="tabular">${formatINR(essentialPaise)}</strong>
            <span class="text-xs text-muted">${essPct}%</span>
          </span>
        </button>

        <button type="button" class="donut-legend-btn personal ${perActive ? 'active' : ''} ${isLifestyleLeak ? 'leak' : ''}" data-action="donut-select" data-group="personal" data-ctx="${contextPrefix}" aria-pressed="${perActive}">
          <span class="donut-dot" style="background:${isLifestyleLeak ? '#DC2626' : 'var(--personal)'};"></span>
          <span class="donut-legend-meta">
            <strong>Lifestyle ${isLifestyleLeak ? '<span class="tag leak-pill">Leak!</span>' : ''}</strong>
            <span class="text-xs text-muted">Tap to see all lifestyle spends</span>
          </span>
          <span class="donut-legend-right">
            <strong class="tabular">${formatINR(personalPaise)}</strong>
            <span class="text-xs text-muted">${perPct}%</span>
          </span>
        </button>
      </div>
    </div>
  `;
}

export function renderSplitBar(essentialPaise, personalPaise) {
  const total = essentialPaise + personalPaise;
  if (total <= 0) return '';
  const essPct = Math.round((essentialPaise / total) * 100);
  const perPct = 100 - essPct;
  return `
    <div class="progress-track" role="img" aria-label="Essential needs ${essPct}%, Personal spending ${perPct}%">
      <div class="progress-fill essential" style="width:${essPct}%"></div>
      <div class="progress-fill personal" style="width:${perPct}%"></div>
    </div>
    <div class="progress-legend">
      <span><strong style="color:var(--essential)">●</strong> Essential ${essPct}% (${formatINR(essentialPaise)})</span>
      <span><strong style="color:var(--personal)">●</strong> Personal ${perPct}% (${formatINR(personalPaise)})</span>
    </div>
  `;
}

export function renderTopCategoriesBarChart(categories = [], maxBars = 5) {
  const slice = categories.slice(0, maxBars);
  if (slice.length === 0) return '';
  const maxVal = Math.max(...slice.map((c) => c.amountPaise), 1);

  return `
    <div class="stack" style="gap:10px;">
      ${slice
        .map((item) => {
          const pct = Math.max(4, Math.round((item.amountPaise / maxVal) * 100));
          const color = item.category.group === 'essential' ? 'var(--essential)' : 'var(--personal)';
          return `
            <div>
              <div class="row-between text-sm" style="margin-bottom:4px;">
                <span class="fw-700">${escapeHtml(item.category.name)}</span>
                <span class="tabular fw-800">${formatINR(item.amountPaise)} <span class="text-muted fw-700">(${item.pctOfTotal}%)</span></span>
              </div>
              <div class="progress-track" style="height:10px;">
                <div class="progress-fill" style="width:${pct}%; background:${color};"></div>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

export function renderWhatIfBar(beforePaise, purchasePaise) {
  const max = Math.max(beforePaise, purchasePaise, 1);
  if (beforePaise <= 0) return '';
  const after = Math.max(0, beforePaise - purchasePaise);
  const keepPct = Math.round((after / max) * 100);
  const buyPct = Math.min(100 - keepPct, Math.round((Math.min(purchasePaise, beforePaise) / max) * 100));
  const fillClass = after === 0 ? 'warn' : after / beforePaise <= 0.25 ? 'warn' : 'good';

  return `
    <div class="progress-track" role="img" aria-label="Keeping ${formatINR(after)}, spending ${formatINR(purchasePaise)}">
      <div class="progress-fill ${fillClass}" style="width:${keepPct}%"></div>
      <div class="progress-fill" style="width:${buyPct}%; background:var(--primary);"></div>
    </div>
    <div class="progress-legend">
      <span>Left: <strong>${formatINR(beforePaise - purchasePaise)}</strong></span>
      <span>This purchase: <strong style="color:var(--primary)">${formatINR(purchasePaise)}</strong></span>
    </div>
  `;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
