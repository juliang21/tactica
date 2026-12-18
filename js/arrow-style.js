// ─── Arrow styling ───────────────────────────────────────────────────────────
// One home for how an arrow is drawn: its base width, the dash pattern that
// width implies, and the arrowhead marker.
//
// These used to live in ui.js, which is the EDIT path — the panel you open
// after selecting an arrow. The SPAWN path is elements.js, and elements.js
// cannot import ui.js (ui.js imports elements.js, so that is a cycle). The
// two therefore drifted: an arrow created on the board carried a hardcoded
// 2.5 stroke and a static url(#mRun) head, and only started obeying the
// shared rules once someone selected it and moved a slider. The literal 2.5
// had also been copied into nine files, so "the arrow's default width" was
// nine separate facts that happened to agree.
//
// state.js imports nothing, so a module that imports only state.js can be
// imported by both ui.js and elements.js without a cycle. That is this file.
import * as S from './state.js';

// The stroke width an arrow is born with on a full-size pitch. Every dash
// ratio and head proportion below is expressed against this number, so a
// drill that spawns arrows smaller (see TRAINING_SPAWN_SCALE in elements.js)
// gets a pattern and a head that shrink with the line rather than staying
// board-sized on a third-of-a-pitch square.
export const ARROW_BASE_WIDTH = 2.5;

// The width an existing arrow is actually wearing. Reads the element's own
// value, falls back to what the path carries, and only then to the base —
// the fallback chain that was being retyped at every call site.
export function arrowWidthOf(el, line) {
  const fromData = el?.dataset?.arrowWidth;
  if (fromData) return parseFloat(fromData);
  const l = line || el?.querySelector?.('.arrow-line');
  const fromPath = l?.getAttribute('stroke-width');
  if (fromPath) return parseFloat(fromPath);
  return ARROW_BASE_WIDTH;
}

// A dasharray that scales with line width, so the pattern stays legible on a
// thick arrow and does not turn into a solid line on a thin one. The ratios
// reproduce the legacy '6,4' and '2,5' presets at ARROW_BASE_WIDTH.
export function computeArrowDash(style, width) {
  const W = parseFloat(width);
  const w = (Number.isFinite(W) && W > 0) ? W : ARROW_BASE_WIDTH;
  if (style === 'dashed') return (2.4 * w).toFixed(2) + ',' + (1.6 * w).toFixed(2);
  if (style === 'dotted') return (0.8 * w).toFixed(2) + ',' + (2.0 * w).toFixed(2);
  return '';
}

// The arrowhead. markerUnits defaults to strokeWidth, so the head already
// grows with the line; `scale` is the coach's own head-size multiplier on
// top of that. Markers are per-SVG because url(#…) only resolves inside the
// document that defines it — in image mode the arrow lives on the mini-pitch
// SVG, not the main one.
export function getOrCreateMarker(color, scale, ownerSvgArg) {
  const s = parseFloat(scale);
  const sFinal = (Number.isFinite(s) && s > 0) ? s : 1;
  const safeId = 'marker-' + color.replace('#', '') + (sFinal === 1 ? '' : '-s' + Math.round(sFinal * 100));
  const ownerSvg = ownerSvgArg || S.selectedEl?.ownerSVGElement || S.svg;
  const ownerDefs = ownerSvg?.querySelector('defs');
  if (!ownerDefs) return 'url(#' + safeId + ')';
  let marker = ownerDefs.querySelector('#' + safeId);
  if (!marker) {
    marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
    marker.setAttribute('id', safeId);
    marker.setAttribute('viewBox', '0 0 7 6');
    marker.setAttribute('markerWidth', String(7 * sFinal));
    marker.setAttribute('markerHeight', String(6 * sFinal));
    marker.setAttribute('refX', '5.5');
    marker.setAttribute('refY', '3');
    marker.setAttribute('orient', 'auto');
    const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    poly.setAttribute('points', '0 0, 7 3, 0 6');
    poly.setAttribute('fill', color);
    marker.appendChild(poly);
    ownerDefs.appendChild(marker);
  }
  return 'url(#' + safeId + ')';
}
