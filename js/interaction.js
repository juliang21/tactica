import * as S from './state.js';
import { trackElementSelected } from './analytics.js';
import { switchTabForMode, getActiveMode } from './core/mode-registry.js?v=4';
import { t } from './i18n.js?v=43';   // same ?v everywhere — i18n is stateful
import { arrowWidthOf } from './arrow-style.js';

// ─── Element icon for selection panel ─────────────────────────────────────────
function _getElementIcon(type, el) {
  const stroke = el?.dataset.savedStroke || el?.querySelector('rect,ellipse,.freeform-shape')?.getAttribute('stroke') || 'rgba(255,255,255,0.5)';
  if (type === 'shadow-rect') {
    return `<svg width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="17" fill="none" stroke="${stroke}" stroke-width="1" opacity="0.4"/><rect x="9" y="12" width="18" height="12" rx="2" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-dasharray="3,2"/></svg>`;
  }
  if (type === 'shadow-circle') {
    return `<svg width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="17" fill="none" stroke="${stroke}" stroke-width="1" opacity="0.4"/><ellipse cx="18" cy="18" rx="11" ry="7" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-dasharray="3,2"/></svg>`;
  }
  if (type === 'freeform') {
    return `<svg width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="17" fill="none" stroke="${stroke}" stroke-width="1" opacity="0.4"/><path d="M10 24 Q7 16 12 11 Q18 6 25 12 Q30 18 26 24 Q22 28 15 26 Z" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-dasharray="3,2" stroke-linejoin="round"/></svg>`;
  }
  if (type === 'net-zone') {
    return `<svg width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="17" fill="none" stroke="rgba(79,156,249,0.5)" stroke-width="1" opacity="0.4"/><polygon points="11,26 18,8 27,24" fill="rgba(79,156,249,0.15)" stroke="rgba(79,156,249,0.6)" stroke-width="1.5" stroke-dasharray="3,2"/></svg>`;
  }
  return '';
}

// ─── Textbox rewrap callback (set from app.js to avoid circular import) ──────
let _rewrapFn = null;
let _selectTrackFn = null;
// The Size block belongs to no single element type: every type that can be
// scaled shares one #size-section, which is what keeps one slider wired to one
// handler. For players it reads as part of General rather than as a section of
// its own, so the node is MOVED into #player-size-anchor and moved back to
// #size-section-home for everything else.
//
// Moved, not duplicated. A second copy of the slider would be a second source
// of truth for the same number, and the two would drift the first time one of
// them was updated from code rather than from a drag.
function relocateSizeSection(intoPlayer) {
  const sec = document.getElementById('size-section');
  if (!sec) return;
  const home = document.getElementById(intoPlayer ? 'player-size-anchor' : 'size-section-home');
  if (!home || sec.parentNode === home) return;
  home.appendChild(sec);
  // Inside General it is a field group, not a section: no heading of its own,
  // no padding, no divider. The class does that; see styles.css.
  sec.classList.toggle('size-section-inline', !!intoPlayer);

  // "Scale" only had to be generic while the slider wore its own SIZE
  // heading, which named what was being scaled. Inside General that heading
  // is gone, so the label has to carry the noun itself — and the group it now
  // sits in is all players, so it can say so.
  //
  // The key is swapped, not just the text: data-i18n is what applyI18n reads
  // on a language change, so writing only textContent would put "Scale" back
  // the next time someone switched language. Other locales have no entry for
  // the new key yet and fall back to English, which is how every new string
  // here starts.
  const label = sec.querySelector('.slider-label > span[data-i18n]');
  if (label) {
    const key = intoPlayer ? 'ui.player-size' : 'ui.scale';
    label.setAttribute('data-i18n', key);
    label.textContent = t(key);
  }
}

export function registerSelectTracker(fn) { _selectTrackFn = fn; }
// app.js owns the animation frames, so it has to be told when the selection
// goes away in order to take its path handle off the pitch.
let _deselectFn = null;
export function registerDeselect(fn) { _deselectFn = fn; }
export function registerRewrap(fn) { _rewrapFn = fn; }

// ─── Vision polygon update callback ─────────────────────────────────────────
let _updateVisionFn = null;
export function registerVisionUpdate(fn) { _updateVisionFn = fn; }

let _updateMarkerRimFn = null;
export function registerMarkerRimUpdate(fn) { _updateMarkerRimFn = fn; }

// ─── Link update callback ──────────────────────────────────────────────────
let _updateAllLinksFn = null;
export function registerLinkUpdate(fn) { _updateAllLinksFn = fn; }

// ─── Select team context callback (set from app.js to avoid circular import) ─
let _selectTeamContextFn = null;
export function registerSelectTeamContext(fn) { _selectTeamContextFn = fn; }

// ─── Headline rewrap callback ──────────────────────────────────────────────
let _rewrapHeadlineFn = null;
export function registerHeadlineRewrap(fn) { _rewrapHeadlineFn = fn; }

// ─── Tag reposition callback ──────────────────────────────────────────────
let _repositionTagFn = null;
export function registerTagReposition(fn) { _repositionTagFn = fn; }

// ─── Freeform path update callback ─────────────────────────────────────────
let _updateFreeformFn = null;
export function registerFreeformUpdate(fn) { _updateFreeformFn = fn; }

// ─── Motion visual update callback ─────────────────────────────────────────
let _updateMotionFn = null;
export function registerMotionUpdate(fn) { _updateMotionFn = fn; }

// ─── Shadow label update callback ─────────────────────────────────────────
let _updateShadowLabelFn = null;
export function registerShadowLabelUpdate(fn) { _updateShadowLabelFn = fn; }

// ─── Zone panel sync callback (called when a zone is selected) ──────────
let _syncZonePanelFn = null;
export function registerZonePanelSync(fn) { _syncZonePanelFn = fn; }

// ─── Spotlight name background helper ─────────────────────────────────────────
export function updateSpotlightNameBg(g) {
  const nl = g.querySelector('.spotlight-name');
  let bgRect = g.querySelector('.spotlight-name-bg');

  if (!nl || nl.style.display === 'none') {
    if (bgRect) bgRect.style.display = 'none';
    return;
  }

  // Default to dark bg unless explicitly set to 'none'
  const bgColor = g.dataset.spotNameBg || 'rgba(0,0,0,0.5)';

  if (bgColor === 'none') {
    if (bgRect) bgRect.style.display = 'none';
    return;
  }

  const bbox = nl.getBBox();
  if (!bbox.width) {
    if (bgRect) bgRect.style.display = 'none';
    return;
  }

  if (!bgRect) {
    bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('class', 'spotlight-name-bg');
    bgRect.setAttribute('rx', '4'); bgRect.setAttribute('ry', '4');
    bgRect.setAttribute('pointer-events', 'none');
    g.insertBefore(bgRect, nl);
  }
  bgRect.style.display = '';
  bgRect.setAttribute('x', bbox.x - 5);
  bgRect.setAttribute('y', bbox.y - 2);
  bgRect.setAttribute('width', bbox.width + 10);
  bgRect.setAttribute('height', bbox.height + 4);
  bgRect.setAttribute('fill', bgColor);
}

// ─── Transforms ───────────────────────────────────────────────────────────────
export function applyTransform(el) {
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const scale = parseFloat(el.dataset.scale || '1');
  const rot = parseFloat(el.dataset.rotation || '0');
  const t = el.dataset.type;

  if (t === 'small-goal' || t === 'ladder' || t === 'pole' || t === 'hoop' || t === 'mannequin') {
    // Equipment that supports rotate + uniform scale.
    el.setAttribute('transform', `translate(${cx},${cy}) rotate(${rot}) scale(${scale})`);
  } else if (t === 'player' || t === 'referee' || t === 'ball' || t === 'cone' || t === 'disc-cone' || t === 'marker') {
    el.setAttribute('transform', `translate(${cx},${cy}) scale(${scale})`);
    // Marker vertical scale: adjust ry of each ellipse to flatten/stretch
    if (t === 'marker') {
      const sy = parseFloat(el.dataset.markerScaleY || '1');
      // Base ry values: ring=5.4, glow=7.8, shine=2.4, hlGlow=8.4, hlRing=5.4
      const ring = el.querySelector('.marker-ellipse');
      if (ring) ring.setAttribute('ry', 5.4 * sy);
      if (_updateMarkerRimFn) _updateMarkerRimFn(el);
      const glow = el.querySelector('.marker-glow');
      if (glow) { glow.setAttribute('ry', 7.8 * sy); glow.setAttribute('cy', 1.2 * sy); }
      const shine = el.querySelector('.marker-shine');
      if (shine) { shine.setAttribute('ry', 2.4 * sy); shine.setAttribute('cy', -1.2 * sy); }
      const hlGlow = el.querySelector('.mh-glow');
      if (hlGlow) hlGlow.setAttribute('ry', 8.4 * sy);
      const hlRing = el.querySelector('.mh-ring');
      if (hlRing) hlRing.setAttribute('ry', 5.4 * sy);
      // Adjust label position; counter-scale the font so the name renders at
      // a constant 11px on screen no matter the circle's size, sitting a
      // constant ~12px below the ellipse edge (matches the Highlight name)
      const label = el.querySelector('.marker-label');
      if (label) {
        const sc = Math.max(0.2, scale);
        label.setAttribute('y', (5.4 * sy + 12 / sc).toFixed(2));
        label.setAttribute('font-size', (11 / sc).toFixed(2));
      }
      // Redraw highlight beam if on
      if (el.dataset.markerHighlight === '1') {
        const beam = el.querySelector('.marker-highlight .mh-beam');
        if (beam) {
          const sourceW = 6;
          const beamW = 17 * 2;
          const topY = -cy / Math.max(0.01, scale);
          beam.setAttribute('d', `M ${-sourceW} ${topY} L ${-beamW/2} 0 L ${beamW/2} 0 L ${sourceW} ${topY} Z`);
        }
      }
    }
  } else if (t === 'tag') {
    if (_repositionTagFn) _repositionTagFn(el);
  } else if (t === 'vision') {
    // Vision uses absolute polygon points (no transform needed)
    el.removeAttribute('transform');
    if (_updateVisionFn) _updateVisionFn(el);
  } else if (t === 'textbox') {
    // Textbox uses zone-style absolute positioning
    if (_rewrapFn) _rewrapFn(el);
  } else if (t === 'headline') {
    if (_rewrapHeadlineFn) _rewrapHeadlineFn(el);
  } else if (t === 'shadow-circle' || t === 'pair') {
    const sh = el.querySelector('ellipse,.pair-ellipse');
    const hw = parseFloat(el.dataset.hw || '30') * scale;
    const hh = parseFloat(el.dataset.hh || '20') * scale;
    sh.setAttribute('cx', cx); sh.setAttribute('cy', cy);
    sh.setAttribute('rx', hw); sh.setAttribute('ry', hh);
    const sx1 = parseFloat(el.dataset.zoneSkewX || '0');
    const sy1 = parseFloat(el.dataset.zoneSkewY || '0');
    sh.setAttribute('transform', (sx1 || sy1)
      ? `rotate(${rot},${cx},${cy}) translate(${cx},${cy}) skewX(${sx1}) skewY(${sy1}) translate(${-cx},${-cy})`
      : `rotate(${rot},${cx},${cy})`);
    if (t === 'shadow-circle' && _updateShadowLabelFn) _updateShadowLabelFn(el);
  } else if (t === 'freeform') {
    if (_updateFreeformFn) _updateFreeformFn(el);
    if (_updateShadowLabelFn) _updateShadowLabelFn(el);   // label follows the zone
  } else if (t === 'motion') {
    if (_updateMotionFn) _updateMotionFn(el);
  } else if (t === 'shadow-rect') {
    const sh = el.querySelector('rect');
    const hw = parseFloat(el.dataset.hw || '30') * scale;
    const hh = parseFloat(el.dataset.hh || '20') * scale;
    sh.setAttribute('x', cx-hw); sh.setAttribute('y', cy-hh);
    sh.setAttribute('width', hw*2); sh.setAttribute('height', hh*2);
    const sx2 = parseFloat(el.dataset.zoneSkewX || '0');
    const sy2 = parseFloat(el.dataset.zoneSkewY || '0');
    sh.setAttribute('transform', (sx2 || sy2)
      ? `rotate(${rot},${cx},${cy}) translate(${cx},${cy}) skewX(${sx2}) skewY(${sy2}) translate(${-cx},${-cy})`
      : `rotate(${rot},${cx},${cy})`);
    if (_updateShadowLabelFn) _updateShadowLabelFn(el);
  } else if (t === 'image') {
    const hw = parseFloat(el.dataset.hw || '60') * scale;
    const hh = parseFloat(el.dataset.hh || '60') * scale;
    const img = el.querySelector('.image-bitmap');
    const hit = el.querySelector('.image-hit');
    if (img) {
      img.setAttribute('x', cx - hw); img.setAttribute('y', cy - hh);
      img.setAttribute('width', hw * 2); img.setAttribute('height', hh * 2);
      img.setAttribute('transform', `rotate(${rot},${cx},${cy})`);
    }
    if (hit) {
      hit.setAttribute('x', cx - hw); hit.setAttribute('y', cy - hh);
      hit.setAttribute('width', hw * 2); hit.setAttribute('height', hh * 2);
      hit.setAttribute('transform', `rotate(${rot},${cx},${cy})`);
    }
    // Keep the circle-crop ellipse aligned (clipPath uses userSpaceOnUse)
    const clipEllipse = el.querySelector('clipPath ellipse');
    if (clipEllipse) {
      clipEllipse.setAttribute('cx', cx); clipEllipse.setAttribute('cy', cy);
      clipEllipse.setAttribute('rx', hw); clipEllipse.setAttribute('ry', hh);
    }
  } else if (t === 'zoom') {
    const r = parseFloat(el.dataset.r || '70') * scale;
    const k = parseFloat(el.dataset.zoomFactor || '2');
    const use = el.querySelector('.zoom-src');
    const ring = el.querySelector('.zoom-ring');
    const hit = el.querySelector('.hit-area');
    const clipCircle = el.querySelector('clipPath circle');
    // magnify about the lens centre so what sits under the glass is what grows
    if (use) use.setAttribute('transform', `translate(${cx},${cy}) scale(${k}) translate(${-cx},${-cy})`);
    if (clipCircle) { clipCircle.setAttribute('cx', cx); clipCircle.setAttribute('cy', cy); clipCircle.setAttribute('r', r); }
    if (ring) { ring.setAttribute('cx', cx); ring.setAttribute('cy', cy); ring.setAttribute('r', r); }
    if (hit) { hit.setAttribute('cx', cx); hit.setAttribute('cy', cy); hit.setAttribute('r', r); }
    const selRing = el.querySelector('.select-ring');
    if (selRing) { selRing.setAttribute('cx', cx); selRing.setAttribute('cy', cy); selRing.setAttribute('r', r + 7); }
  } else if (t === 'spotlight') {
    const rx = parseFloat(el.dataset.rx || '28') * scale;
    const ry = parseFloat(el.dataset.ry || '5') * scale * parseFloat(el.dataset.spotScaleY || '1');
    const sourceW = 6;
    const beamW = rx * 2;

    // Update cone beam path
    const beam = el.querySelector('.spotlight-beam') || el.querySelector('path');
    if (beam) {
      beam.setAttribute('d', `M ${cx - sourceW} 0 L ${cx - beamW/2} ${cy} L ${cx + beamW/2} ${cy} L ${cx + sourceW} 0 Z`);
    }

    // Update glow ellipse (1.5x ring width)
    const glow = el.querySelector('.spotlight-glow');
    if (glow) {
      glow.setAttribute('cx', cx); glow.setAttribute('cy', cy);
      glow.setAttribute('rx', rx * 1.5); glow.setAttribute('ry', ry * 3);
    }

    // Update ring ellipse
    const ring = el.querySelector('.spotlight-ring') || el.querySelector('ellipse:not(.spotlight-glow)');
    if (ring) {
      ring.setAttribute('cx', cx); ring.setAttribute('cy', cy);
      ring.setAttribute('rx', rx); ring.setAttribute('ry', ry);
    }

    // Update perspective rim (marker-style border). Legacy spotlights saved
    // before the rim existed get upgraded in place on their first transform.
    // Path formula MUST MATCH spotlightRimPath in elements.js.
    let rim = el.querySelector('.spotlight-rim');
    if (!rim && ring) {
      rim = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      rim.classList.add('spotlight-rim');
      rim.setAttribute('fill', el.dataset.spotColor || ring.getAttribute('stroke') || 'rgba(255,255,255,0.85)');
      rim.setAttribute('fill-rule', 'evenodd');
      ring.setAttribute('stroke', 'none');
      ring.after(rim);
    }
    if (rim) {
      // Rim geometry MUST MATCH rimGeom in elements.js: 1:10 top:bottom,
      // shrunk proportionally when the ellipse is too flat to fit it.
      const f = rx / 17;
      let T = 0.3 * f, B = 3.0 * f;
      const maxHalf = ry * 0.75;
      if ((T + B) / 2 > maxHalf) { const k = maxHalf / ((T + B) / 2); T *= k; B *= k; }
      const irx = rx - 1.2 * f, iry = ry - (T + B) / 2, off = (B - T) / 2;
      rim.setAttribute('d',
        `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z ` +
        `M ${cx - irx} ${cy - off} A ${irx} ${iry} 0 1 1 ${cx + irx} ${cy - off} A ${irx} ${iry} 0 1 1 ${cx - irx} ${cy - off} Z`);
    }

    // Reposition name label
    const nameTxt = el.querySelector('.spotlight-name');
    if (nameTxt) {
      nameTxt.setAttribute('x', cx);
      nameTxt.setAttribute('y', cy + ry + 10);
    }
    // Reposition name bg
    updateSpotlightNameBg(el);
  }
  // A player on a tilted board carries a counter-stretch on top of this
  // transform (zoom.js) so its disc stays round and its number upright. We
  // have just overwritten it, so ask for it back — no-op on a flat board.
  if (window.__restorePlayerTilt) window.__restorePlayerTilt(el);
}

export function updateArrowVisual(el) {
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const dx1 = parseFloat(el.dataset.dx1), dy1 = parseFloat(el.dataset.dy1);
  const dx2 = parseFloat(el.dataset.dx2), dy2 = parseFloat(el.dataset.dy2);
  const sc = parseFloat(el.dataset.scale || '1');
  const rot = parseFloat(el.dataset.rotation || '0') * Math.PI / 180;
  const k = parseFloat(el.dataset.curve || '0');
  const tfm = (dx, dy) => ({
    x: cx + (dx*sc)*Math.cos(rot) - (dy*sc)*Math.sin(rot),
    y: cy + (dx*sc)*Math.sin(rot) + (dy*sc)*Math.cos(rot)
  });
  const p1 = tfm(dx1, dy1), p2 = tfm(dx2, dy2);

  // Compute control point for quadratic bezier
  const cp = arrowControlPoint(p1, p2, k);
  const d = `M${p1.x},${p1.y} Q${cp.x},${cp.y} ${p2.x},${p2.y}`;

  el.querySelectorAll('.arrow-line, .arrow-hit').forEach(p => {
    p.setAttribute('d', d);
  });
}

// Compute the quadratic bezier control point from endpoints and curvature k
export function arrowControlPoint(p1, p2, k) {
  const midX = (p1.x + p2.x) / 2;
  const midY = (p1.y + p2.y) / 2;
  let perpX = -(p2.y - p1.y);
  let perpY = p2.x - p1.x;
  const len = Math.sqrt(perpX * perpX + perpY * perpY);
  if (len < 1) return { x: midX, y: midY };
  perpX /= len; perpY /= len;
  return { x: midX + k * perpX, y: midY + k * perpY };
}

function moveElement(el, nx, ny) {
  el.dataset.cx = nx; el.dataset.cy = ny;
  const t = el.dataset.type;
  if (t === 'player' || t === 'referee' || t === 'ball' || t === 'cone' || t === 'disc-cone' || t === 'small-goal' || t === 'ladder' || t === 'pole' || t === 'hoop' || t === 'mannequin' || t === 'vision') applyTransform(el);
  else if (t === 'image') applyTransform(el);
  else if (t === 'textbox') applyTransform(el);
  else if (t === 'headline') applyTransform(el);
  else if (t === 'arrow') updateArrowVisual(el);
  else if (t === 'motion') applyTransform(el);
  else if (t === 'spotlight') applyTransform(el);
  else if (t === 'zoom') applyTransform(el);
  else if (t === 'tag') applyTransform(el);
  else if (t === 'freeform') applyTransform(el);
  else if (t === 'marker') applyTransform(el);
  else if (t.startsWith('shadow')) applyTransform(el);
}

// ─── Multi-drag offsets ─────────────────────────────────────────────────────
const _dragOffsets = new Map(); // el → { dx, dy }

// ─── Marquee state ──────────────────────────────────────────────────────────
let _marquee = null;      // SVG rect element
let _marqueeOrigin = null; // { x, y } in SVG coords

// ─── Selection ────────────────────────────────────────────────────────────────
// A Ctrl/Cmd+click fires BOTH a mousedown (startDrag selects, so you can drag
// immediately) AND a click (the element's own handler selects again). Without a
// guard the second, additive call toggles the element straight back off, so
// Ctrl/Cmd+click multi-select silently loses elements. `_mdSelectEl` remembers
// the element the mousedown just selected so the echo click can be swallowed.
let _mdSelectEl = null;
// Whether the element under a mousedown was already the selection when the
// press landed — see select(). Only meaningful between that mousedown and
// the click it produces.
let _wasSelectedBeforeDown = false;

// The big fills — the ones that cover the bare pitch a click would otherwise
// land on. Zones (shadow-*), vision cones and freeform shapes all tile space;
// players, arrows, cones and text do not.
function isAreaShape(el) {
  const t = el?.dataset?.type || '';
  return t.startsWith('shadow') || t === 'vision' || t === 'freeform';
}

export function select(el, opts = {}) {
  const additive = opts.additive || false;

  if (opts._fromDown) {
    // Was this already the selection BEFORE the press? Every click is
    // preceded by a mousedown on the same element, and that mousedown
    // selects it — so by the time the click arrives the element is always
    // "already selected" and the echo cannot be told apart from a genuine
    // second click by looking at the selection alone. This is the one moment
    // where the difference is still visible, so it is recorded here.
    _wasSelectedBeforeDown = (el === S.selectedEl && S.selectedEls.size <= 1);
    _mdSelectEl = el;                       // remember for the echo click
  } else if (additive && el === _mdSelectEl) {
    _mdSelectEl = null;                      // this click is that echo — ignore it
    return;
  } else {
    _mdSelectEl = null;
  }

  // Clicking an area shape that is already selected lets it go.
  //
  // Everywhere else the gesture for "nothing selected" is a click on bare
  // pitch, and that is enough — a player covers a circle of it, so there is
  // always somewhere to click. An area shape is the exception: it IS the
  // ground. Four quadrants tile the whole square, so inside the drill every
  // click lands on a zone and the selection cannot be put down. Escape
  // worked, but a coach dragging players around with a mouse should not have
  // to reach for the keyboard to stop editing a zone.
  //
  // Only on the echo click, never on the mousedown that may open a drag, and
  // never when the pointer actually moved — finishing a drag on top of the
  // zone you were dragging must not drop it. dragMoved survives this click:
  // onDragEnd clears it in a timeout, after the event.
  if (!additive && !opts._fromDown && !S.dragMoved && _wasSelectedBeforeDown &&
      el === S.selectedEl && S.selectedEls.size <= 1 && isAreaShape(el)) {
    _wasSelectedBeforeDown = false;
    deselect();
    return;
  }

  if (additive) {
    // Toggle: if already selected, remove it
    if (S.selectedEls.has(el)) {
      deselectVisual(el);
      S.removeSelectedEl(el);
      // Update primary to another element or null
      if (S.selectedEl === el) {
        const remaining = [...S.selectedEls];
        S.setSelectedEl(remaining.length ? remaining[remaining.length - 1] : null);
      }
      _updateMultiSelectUI();
      return;
    }
    // Add to selection (don't deselect previous)
    S.addSelectedEl(el);
    S.setSelectedEl(el);
  } else {
    // Non-additive: clear previous selection
    if (S.selectedEls.size > 0) {
      for (const prev of S.selectedEls) {
        if (prev !== el) deselectVisual(prev);
      }
      S.clearSelectedEls();
    } else if (S.selectedEl && S.selectedEl !== el) {
      deselectVisual(S.selectedEl);
    }
    S.clearSelectedEls();
    S.addSelectedEl(el);
    S.setSelectedEl(el);
  }

  const type = el.dataset.type;
  const trackType = type === 'link' ? 'connect' : type;
  trackElementSelected(trackType);
  if (_selectTrackFn) _selectTrackFn(trackType);

  // Visual highlight
  if (type === 'player' || type === 'referee' || type === 'ball' || type === 'cone') {
    el.querySelector('circle:not(.hit-area):not(.player-shadow),polygon')?.setAttribute('stroke-width', '3');
    if (type === 'referee') el.querySelector('circle:not(.hit-area):not(.player-shadow)')?.setAttribute('stroke', 'rgba(79,156,249,0.8)');
  }
  // Players get a dashed lime ring around them on selection (preserves the
  // player's own team border instead of overriding it with a blue highlight).
  if (type === 'player' && !el.querySelector('.select-ring')) {
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    ring.setAttribute('class', 'select-ring');
    ring.setAttribute('cx', '0');
    ring.setAttribute('cy', '0');
    ring.setAttribute('r', '22');
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', '#d8ff3c');
    ring.setAttribute('stroke-width', '2');
    ring.setAttribute('stroke-dasharray', '3,2.5');
    ring.setAttribute('pointer-events', 'none');
    el.appendChild(ring);
  }
  // Same dashed lime indicator for non-player objects so selection is obvious.
  if ((type === 'cone' || type === 'ball' || type === 'disc-cone' || type === 'small-goal' || type === 'ladder' || type === 'pole' || type === 'hoop' || type === 'mannequin' || type === 'referee')
      && !el.querySelector('.select-ring')) {
    const ns = 'http://www.w3.org/2000/svg';
    let ring;
    if (type === 'ladder') {
      // Ladder length grows with its rung count, so derive the box rather than
      // reusing the goal's fixed bounds.
      const rungs = parseInt(el.dataset.rungs || '6', 10);
      const hw = (rungs * 8) / 2 + 4;
      ring = document.createElementNS(ns, 'rect');
      ring.setAttribute('x', -hw); ring.setAttribute('y', '-12');
      ring.setAttribute('width', hw * 2); ring.setAttribute('height', '24');
      ring.setAttribute('rx', '2');
    } else if (type === 'small-goal') {
      // Rect around the goal's natural bounds (-13,-6 to 13,6) with a bit of padding
      ring = document.createElementNS(ns, 'rect');
      ring.setAttribute('x', '-17'); ring.setAttribute('y', '-10');
      ring.setAttribute('width', '34'); ring.setAttribute('height', '20');
      ring.setAttribute('rx', '2');
    } else if (type === 'pole') {
      ring = document.createElementNS(ns, 'rect');
      ring.setAttribute('x', '-8'); ring.setAttribute('y', '-19');
      ring.setAttribute('width', '16'); ring.setAttribute('height', '32'); ring.setAttribute('rx', '3');
    } else if (type === 'mannequin') {
      ring = document.createElementNS(ns, 'rect');
      ring.setAttribute('x', '-8.5'); ring.setAttribute('y', '-19.5');
      ring.setAttribute('width', '17'); ring.setAttribute('height', '32'); ring.setAttribute('rx', '3');
    } else if (type === 'hoop') {
      ring = document.createElementNS(ns, 'ellipse');
      ring.setAttribute('cx', '0'); ring.setAttribute('cy', '0');
      ring.setAttribute('rx', '18'); ring.setAttribute('ry', '9');
    } else if (type === 'disc-cone') {
      ring = document.createElementNS(ns, 'ellipse');
      ring.setAttribute('cx', '0'); ring.setAttribute('cy', '0');
      ring.setAttribute('rx', '11'); ring.setAttribute('ry', '6');
    } else {
      // cone / ball / referee — simple circle
      ring = document.createElementNS(ns, 'circle');
      ring.setAttribute('cx', '0'); ring.setAttribute('cy', '0');
      ring.setAttribute('r', type === 'cone' ? '14' : '13');
    }
    ring.setAttribute('class', 'select-ring');
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', '#d8ff3c');
    ring.setAttribute('stroke-width', '1.8');
    ring.setAttribute('stroke-dasharray', '3,2.5');
    ring.setAttribute('pointer-events', 'none');
    el.appendChild(ring);
  }
  if (type === 'zoom') {
    // Don't recolour the ring — yellow is the default now, so selection is
    // shown with the usual dashed ring plus rim handles.
    if (!el.querySelector('.select-ring')) {
      const ns2 = 'http://www.w3.org/2000/svg';
      const sr = document.createElementNS(ns2, 'circle');
      sr.setAttribute('class', 'select-ring');
      sr.setAttribute('cx', el.dataset.cx); sr.setAttribute('cy', el.dataset.cy);
      sr.setAttribute('r', parseFloat(el.dataset.r || '70') * parseFloat(el.dataset.scale || '1') + 7);
      sr.setAttribute('fill', 'none');
      sr.setAttribute('stroke', 'rgba(255,255,255,0.85)');
      sr.setAttribute('stroke-width', '1.5');
      sr.setAttribute('stroke-dasharray', '4,3');
      sr.setAttribute('pointer-events', 'none');
      el.appendChild(sr);
    }
    showZoomHandles(el);
  }
  if (type === 'textbox') {
    const bg = el.querySelector('.textbox-bg');
    if (bg) { bg.setAttribute('stroke', 'rgba(79,156,249,0.8)'); bg.setAttribute('stroke-width', '1.5'); }
    showZoneHandles(el);
  }
  if (type === 'image') {
    showZoneHandles(el);
  }
  if (type === 'headline') {
    const bg = el.querySelector('.headline-bg');
    if (bg) { bg.setAttribute('stroke', 'rgba(79,156,249,0.8)'); bg.setAttribute('stroke-width', '1.5'); }
    showZoneHandles(el);
  }
  if (type === 'arrow') {
    const w = arrowWidthOf(el);
    el.querySelector('.arrow-line')?.setAttribute('stroke-width', w + 1.5);
    showArrowHandles(el);
  }
  if (type.startsWith('shadow') || type === 'pair') {
    const shape = el.querySelector('rect,ellipse,.pair-ellipse');
    if (shape) {
      // Save current stroke before applying selection highlight
      if (!el.dataset.savedStroke) el.dataset.savedStroke = shape.getAttribute('stroke');
      shape.setAttribute('stroke', 'rgba(79,156,249,0.9)');
    }
    showZoneHandles(el);
  }
  if (type === 'spotlight') {
    const ring = el.querySelector('.spotlight-ring') || el.querySelector('ellipse:not(.spotlight-glow)');
    if (ring) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = ring.getAttribute('stroke');
      ring.setAttribute('stroke', 'rgba(79,156,249,0.9)');
    }
    showSpotlightHandles(el);
  }
  if (type === 'small-goal') {
    showSmallGoalHandles(el);
  }
  if (type === 'ladder') {
    showLadderHandles(el);
  }
  if (type === 'pole') {
    showEquipHandles(el, 4, 15, 'pole');
  }
  if (type === 'mannequin') {
    showEquipHandles(el, 5, 15, 'mannequin');
  }
  if (type === 'hoop') {
    showEquipHandles(el, 15, 6, 'hoop');
  }
  if (type === 'vision') {
    const shape = el.querySelector('.vision-shape');
    if (shape) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = shape.getAttribute('stroke') || 'none';
      if (!el.dataset.savedStrokeWidth) el.dataset.savedStrokeWidth = shape.getAttribute('stroke-width') || '1';
      shape.setAttribute('stroke', 'rgba(255,255,255,0.6)');
      shape.setAttribute('stroke-width', '1.5');
      shape.setAttribute('stroke-dasharray', '4,3');
    }
    showVisionHandles(el);
  }
  if (type === 'freeform') {
    const shape = el.querySelector('.freeform-shape');
    if (shape) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = shape.getAttribute('stroke');
      shape.setAttribute('stroke', 'rgba(79,156,249,0.9)');
    }
    showFreeformHandles(el);
  }
  if (type === 'motion') {
    const trail = el.querySelector('.motion-trail');
    if (trail) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = trail.getAttribute('stroke');
      trail.setAttribute('stroke', 'rgba(79,156,249,0.9)');
      trail.setAttribute('opacity', '1');
    }
    showMotionHandles(el);
  }
  if (type === 'tag') {
    const tagLine = el.querySelector('.tag-line');
    if (tagLine) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = tagLine.getAttribute('stroke');
      tagLine.setAttribute('stroke', 'rgba(79,156,249,0.9)');
    }
    const tagDot = el.querySelector('.tag-dot');
    if (tagDot) {
      if (!el.dataset.savedDotFill) el.dataset.savedDotFill = tagDot.getAttribute('fill');
      tagDot.setAttribute('fill', 'rgba(79,156,249,0.9)');
    }
    showTagHandles(el);
  }
  if (type === 'link') {
    const linkLine = el.querySelector('.link-line');
    if (linkLine) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = linkLine.getAttribute('stroke');
      linkLine.setAttribute('stroke', 'rgba(79,156,249,0.9)');
      linkLine.setAttribute('stroke-width', '3');
    }
  }
  if (type === 'marker') {
    const ring = el.querySelector('.marker-ellipse');
    if (ring) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = ring.getAttribute('stroke');
      ring.setAttribute('stroke', 'rgba(79,156,249,0.9)');
    }
    showMarkerHandles(el);
  }
  if (type === 'net-zone') {
    const shape = el.querySelector('.nz-fill');
    if (shape) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = shape.getAttribute('stroke');
      shape.setAttribute('stroke', 'rgba(79,156,249,0.9)');
      shape.setAttribute('stroke-width', '2');
    }
  }
  // If multi-select, show multi-select UI instead of individual panels
  if (S.selectedEls.size > 1) {
    _updateMultiSelectUI();
    return;
  }

  // Info label
  const typeLabel = type === 'player' ? 'Player #' + el.dataset.label
    : type === 'referee' ? 'Referee ' + el.dataset.label
    : type === 'ball' ? 'Ball'
    : type === 'cone' ? 'Cone'
    : type === 'disc-cone' ? 'Disc Cone'
    : type === 'small-goal' ? 'Small Goal'
    : type === 'ladder' ? 'Ladder'
    : type === 'pole' ? 'Pole'
    : type === 'mannequin' ? 'Mannequin'
    : type === 'hoop' ? 'Hoop'
    : type === 'arrow' ? (['Run','Pass','Line'][['run','pass','line'].indexOf(el.dataset.arrowType)] || 'Arrow')
    : type === 'textbox' ? 'Text'
    : type === 'spotlight' ? 'Highlight'
    : type === 'zoom' ? 'Zoom'
    : type === 'vision' ? 'Player\'s Vision'
    : type === 'freeform' ? 'Free Zone'
    : type === 'motion' ? 'Motion Path'
    : type === 'headline' ? 'Headline'
    : type === 'tag' ? 'Callout'
    : type === 'link' ? 'Chain link'
    : type === 'pair' ? 'Pair'
    : type === 'marker' ? 'Marker'
    : type === 'net-zone' ? 'Unit'
    : 'Zone';
  // The second line here used to read "Drag to move · double-click to
  // rename". It went for the room: it restated the two gestures a coach has
  // already performed by the time they can read it — you cannot have an
  // element selected without having clicked it, and dragging is how it got
  // where it is. It cost a line at the top of the panel on every selection,
  // which is the most expensive line on the page.
  //
  // The multi-select readout in app.js keeps its hint, deliberately: Ctrl+
  // click to toggle is not a gesture you arrive at by accident.
  const icon = _getElementIcon(type, el);
  S.selInfo.innerHTML = icon
    ? `<div style="display:flex;align-items:center;gap:10px"><div class="el-icon">${icon}</div><strong>${typeLabel}</strong></div>`
    : `<strong>${typeLabel}</strong>`;

  // Mobile context bar
  if (window.innerWidth <= 768) {
    const ctxBar = document.getElementById('mobile-context-bar');
    if (ctxBar) {
      document.getElementById('ctx-label').textContent = typeLabel;
      ctxBar.classList.add('show');
    }
    const fb = document.getElementById('feedback-bubble');
    if (fb) fb.style.display = 'none';
  }
  const playerSec = document.getElementById('player-edit-section');
  const refereeSec = document.getElementById('referee-edit-section');
  const arrowSec = document.getElementById('arrow-edit-section');
  const zoneSec = document.getElementById('zone-edit-section');
  const textboxSec = document.getElementById('textbox-edit-section');
  const headlineSec = document.getElementById('headline-edit-section');
  const spotlightSec = document.getElementById('spotlight-edit-section');
  const discConeSec = document.getElementById('disc-cone-edit-section');
  const visionSec = document.getElementById('vision-edit-section');
  const tagSec = document.getElementById('tag-edit-section');
  const linkSec = document.getElementById('link-edit-section');
  const markerSecInit = document.getElementById('marker-edit-section');
  const delSec = document.getElementById('del-section');
  const layerInline = document.getElementById('layer-controls-inline');

  // Always switch to element tab
  switchTab('element');
  playerSec.style.display = 'none';
  if (refereeSec) refereeSec.style.display = 'none';
  arrowSec.style.display = 'none';
  zoneSec.style.display = 'none';
  textboxSec.style.display = 'none';
  if (headlineSec) headlineSec.style.display = 'none';
  spotlightSec.style.display = 'none';
  if (discConeSec) discConeSec.style.display = 'none';
  visionSec.style.display = 'none';
  if (tagSec) tagSec.style.display = 'none';
  if (linkSec) linkSec.style.display = 'none';
  if (markerSecInit) markerSecInit.style.display = 'none';
  const nzSec = document.getElementById('nz-edit-section');
  if (nzSec) nzSec.style.display = 'none';
  const zoomSec = document.getElementById('zoom-edit-section');
  if (zoomSec) zoomSec.style.display = type === 'zoom' ? '' : 'none';
  const poleSec = document.getElementById('pole-edit-section');
  if (poleSec) {
    poleSec.style.display = type === 'pole' ? '' : 'none';
    if (type === 'pole') document.querySelectorAll('#pole-edit-section .color-swatch').forEach(sw =>
      sw.classList.toggle('active', sw.dataset.color === (el.dataset.poleColor || 'red')));
  }
  const mannSec = document.getElementById('mannequin-edit-section');
  if (mannSec) {
    mannSec.style.display = type === 'mannequin' ? '' : 'none';
    if (type === 'mannequin') document.querySelectorAll('#mannequin-edit-section .color-swatch').forEach(sw =>
      sw.classList.toggle('active', sw.dataset.color === (el.dataset.mannequinColor || 'red')));
  }
  const hoopSec = document.getElementById('hoop-edit-section');
  if (hoopSec) {
    hoopSec.style.display = type === 'hoop' ? '' : 'none';
    if (type === 'hoop') document.querySelectorAll('#hoop-edit-section .color-swatch').forEach(sw =>
      sw.classList.toggle('active', sw.dataset.color === (el.dataset.hoopColor || 'yellow')));
  }
  const ballSec = document.getElementById('ball-edit-section');
  if (ballSec) {
    ballSec.style.display = type === 'ball' ? '' : 'none';
    // The same three cards the flyout shows, so the one lit here is the one
    // this ball actually is — not whatever is armed for the next one.
    if (type === 'ball') document.querySelectorAll('#ball-edit-section .shape-card[data-btype]').forEach(c =>
      c.classList.toggle('active', c.dataset.btype === (el.dataset.ballStyle || 'plain')));
  }
  const ladderSec = document.getElementById('ladder-edit-section');
  if (ladderSec) {
    ladderSec.style.display = type === 'ladder' ? '' : 'none';
    if (type === 'ladder') {
      const rv = el.dataset.rungs || '6';
      const sl = ladderSec.querySelector('input[type="range"]');
      if (sl) sl.value = rv;
      const lbl = document.getElementById('ladder-rungs-val');
      if (lbl) lbl.textContent = rv;
    }
  }
  delSec.style.display = '';
  layerInline.style.display = '';
  const layerCap = document.getElementById('layer-controls-caption');
  if (layerCap) layerCap.style.display = '';
  window.syncLockButton?.(el);

  const isArrow = type === 'arrow';
  const isZone = type?.startsWith('shadow') || type === 'pair' || type === 'freeform';
  const isNetZone = type === 'net-zone';
  const isText = type === 'textbox';
  const isHeadline = type === 'headline';
  const isTag = type === 'tag';
  const isLink = type === 'link';
  const isMarker = type === 'marker';
  const isImage = type === 'image';
  const showSize = !isArrow && !isZone && !isNetZone && !isText && !isHeadline && !isLink && !isImage;
  document.getElementById('size-section').style.display = showSize ? '' : 'none';
  relocateSizeSection(type === 'player');
  // Vision and zones use the standalone rotation-section; players use inline arm-rotation-group
  // Pair rotation is driven by player positions, not editable
  // Net-zone has no rotation (vertices are players)
  // Zones have rotation/layer inside their Advanced panel, so hide standalone sections
  const showStandaloneRot = (type === 'vision' || type === 'small-goal' || type === 'ladder' || type === 'pole' || type === 'hoop' || type === 'mannequin') && !isZone;
  document.getElementById('rotation-section').style.display = showStandaloneRot ? '' : 'none';
  // Sync the rotation slider value for small-goal / ladder (vision is handled below)
  if (type === 'small-goal' || type === 'ladder' || type === 'pole' || type === 'hoop' || type === 'mannequin') {
    const rv = el.dataset.rotation || '0';
    document.getElementById('rot-slider').value = rv;
    document.getElementById('rot-val').textContent = Math.round(parseFloat(rv)) + '°';
  }
  // Zones now use the same inline layer-order + delete row as every other
  // element (the duplicate buttons were removed from the zone Advanced panel),
  // so it stays visible here — this also gives zones a visible delete button.
  if (isZone) {
    const rv = el.dataset.rotation || '0';
    // Sync standalone slider (for compat) and in-panel slider
    document.getElementById('rot-slider').value = rv;
    document.getElementById('rot-val').textContent = Math.round(parseFloat(rv)) + '°';
    const zrs = document.getElementById('zone-rot-slider');
    const zrv = document.getElementById('zone-rot-val');
    if (zrs) zrs.value = rv;
    if (zrv) zrv.textContent = Math.round(parseFloat(rv)) + '°';
  }

  if (type === 'player') {
    playerSec.style.display = '';
    // The Joker special-case that used to live here hoisted Size above the
    // whole player panel, because a Joker has no kit and size was its most
    // useful first control. Size is now inside General, which is already the
    // first group for every player, so the hoist has nothing left to do.
    document.getElementById('number-input').value = el.dataset.label || '';
    document.getElementById('name-input').value = el.dataset.playerName || '';
    const nameSize = el.dataset.nameSize || '11';
    document.getElementById('name-size-slider').value = nameSize;
    document.getElementById('name-size-val').textContent = nameSize + 'px';
    // Arms toggle & inline rotation sync
    const armsToggle = document.getElementById('arms-toggle');
    const armRotGroup = document.getElementById('arm-rotation-group');
    if (armsToggle) armsToggle.checked = el.dataset.arms === '1';
    if (el.dataset.arms === '1') {
      const rv = el.dataset.rotation || '0';
      if (armRotGroup) armRotGroup.style.display = '';
      document.getElementById('arm-rot-slider').value = rv;
      document.getElementById('arm-rot-val').textContent = Math.round(parseFloat(rv)) + '°';
    } else {
      if (armRotGroup) armRotGroup.style.display = 'none';
    }
    // Sync jersey style buttons + secondary color picker visibility
    const jStyle = el.dataset.jerseyStyle || (S.teamStyles && S.teamStyles[el.dataset.team]) || 'plain';
    const jStyleRow = document.getElementById('player-jersey-style-row');
    if (jStyleRow) jStyleRow.querySelectorAll('.jersey-style-btn').forEach(b => b.classList.toggle('selected', b.dataset.style === jStyle));
    const c2Group = document.getElementById('player-color2-group');
    if (c2Group) c2Group.style.display = (jStyle && jStyle !== 'plain') ? '' : 'none';
    // Switch right panel to the player's team context
    if ((el.dataset.team === 'a' || el.dataset.team === 'b') && _selectTeamContextFn) {
      _selectTeamContextFn(el.dataset.team);
    }
  } else if (type === 'referee') {
    if (refereeSec) {
      refereeSec.style.display = '';
      document.getElementById('ref-name-input').value = el.dataset.label || '';
    }
  } else if (type === 'arrow') {
    arrowSec.style.display = '';
    // Arrow type cards
    const aType = el.dataset.arrowType || 'run';
    document.querySelectorAll('#arrow-edit-section .shape-card[data-atype]').forEach(c =>
      c.classList.toggle('active', c.dataset.atype === aType));
    const w = arrowWidthOf(el);
    document.getElementById('arrow-width-slider').value = w;
    document.getElementById('arrow-width-val').textContent = w;
    const curveVal = el.dataset.curve || '0';
    document.getElementById('arrow-curve-slider').value = curveVal;
    document.getElementById('arrow-curve-val').textContent = Math.round(parseFloat(curveVal));
    const dash = el.querySelector('.arrow-line')?.getAttribute('stroke-dasharray') || '';
    let style = 'solid';
    if (dash === '2,5') style = 'dotted';
    else if (dash && dash !== 'none') style = 'dashed';
    document.querySelectorAll('.style-btn').forEach(b => b.classList.toggle('active', b.dataset.style === style));
    const arrowOp = el.dataset.arrowOpacity || el.querySelector('.arrow-line')?.getAttribute('opacity') || '0.95';
    document.getElementById('arrow-opacity-slider').value = arrowOp;
    document.getElementById('arrow-opacity-val').textContent = Math.round(parseFloat(arrowOp) * 100) + '%';
    const headScale = el.dataset.arrowHeadScale || '1';
    const headSlider = document.getElementById('arrow-head-slider');
    if (headSlider) {
      headSlider.value = headScale;
      document.getElementById('arrow-head-val').textContent = Math.round(parseFloat(headScale) * 100) + '%';
    }
  } else if (type === 'textbox') {
    textboxSec.style.display = '';
    document.getElementById('textbox-input').value = el.dataset.textContent || '';
    const tSize = el.dataset.textSize || '14';
    document.getElementById('textbox-size-slider').value = tSize;
    document.getElementById('textbox-size-val').textContent = tSize + 'px';
    const tAlign = el.dataset.textAlign || 'center';
    document.querySelectorAll('[data-align]').forEach(b => b.classList.toggle('active', b.dataset.align === tAlign));
  } else if (type === 'headline') {
    if (headlineSec) {
      headlineSec.style.display = '';
      document.getElementById('headline-title-input').value = el.dataset.hlTitle || '';
      document.getElementById('headline-body-input').value = el.dataset.hlBody || '';
      const tSize = el.dataset.hlTitleSize || '16';
      document.getElementById('headline-title-size-slider').value = tSize;
      document.getElementById('headline-title-size-val').textContent = tSize + 'px';
      const bSize = el.dataset.hlBodySize || '12';
      document.getElementById('headline-body-size-slider').value = bSize;
      document.getElementById('headline-body-size-val').textContent = bSize + 'px';
    }
  } else if (type === 'disc-cone') {
    if (discConeSec) {
      discConeSec.style.display = '';
      // Mark the active swatch
      const cur = el.dataset.discColor || 'yellow';
      discConeSec.querySelectorAll('.color-swatch[data-disc-color]').forEach(b =>
        b.classList.toggle('active', b.dataset.discColor === cur)
      );
    }
  } else if (type === 'spotlight') {
    spotlightSec.style.display = '';
    const sSy = Math.round(parseFloat(el.dataset.spotScaleY || '1') * 100);
    const syS = document.getElementById('spot-scaley-slider');
    const syV = document.getElementById('spot-scaley-val');
    if (syS) syS.value = sSy;
    if (syV) syV.textContent = (sSy / 100).toFixed(1) + '\u00d7';
    document.getElementById('spot-name-input').value = el.dataset.spotName || '';
    const sNameSize = el.dataset.spotNameSize || '11';
    document.getElementById('spot-name-size-slider').value = sNameSize;
    document.getElementById('spot-name-size-val').textContent = sNameSize + 'px';
  } else if (type === 'vision') {
    visionSec.style.display = '';
    // Vision type cards
    const vStyle = el.dataset.visionStyle || 'pointed';
    document.querySelectorAll('#vision-edit-section .shape-card[data-vstyle]').forEach(c =>
      c.classList.toggle('active', c.dataset.vstyle === vStyle));
    const opVal = parseFloat(el.dataset.visionOpacity || '0.55');
    const opSlider = document.getElementById('vision-opacity-slider');
    const opLabel = document.getElementById('vision-opacity-value');
    if (opSlider) opSlider.value = opVal;
    if (opLabel) opLabel.textContent = Math.round(opVal * 100) + '%';
  } else if (type === 'tag') {
    if (tagSec) {
      tagSec.style.display = '';
      document.getElementById('tag-label-input').value = el.dataset.tagLabel || 'TOP SPEED';
      document.getElementById('tag-value-input').value = el.dataset.tagValue || '8.7km/h';
      const tAnchor = el.dataset.tagTextAnchor || 'bottom';
      document.querySelectorAll('[data-taganchor]').forEach(b => b.classList.toggle('active', b.dataset.taganchor === tAnchor));
      const lineLen = el.dataset.tagLineLen || '80';
      document.getElementById('tag-line-len-slider').value = lineLen;
      document.getElementById('tag-line-len-val').textContent = lineLen + 'px';
      const lineAngle = el.dataset.tagLineAngle || '-35';
      document.getElementById('tag-line-angle-slider').value = lineAngle;
      document.getElementById('tag-line-angle-val').textContent = Math.round(parseFloat(lineAngle)) + '°';
    }
  } else if (type === 'link') {
    if (linkSec) {
      linkSec.style.display = '';
      const lStyle = el.dataset.linkStyle || 'dashed';
      linkSec.querySelectorAll('.formation-btn').forEach(b => b.classList.toggle('active', b.dataset.linkstyle === lStyle));
    }
  } else if (isMarker) {
    const markerSec = document.getElementById('marker-edit-section');
    if (markerSec) {
      markerSec.style.display = '';
      document.getElementById('marker-name-input').value = el.dataset.markerName || '';
      document.getElementById('marker-opacity-slider').value = el.dataset.markerOpacity || '1';
      document.getElementById('marker-opacity-val').textContent = Math.round((el.dataset.markerOpacity || 1) * 100) + '%';
      const hl = document.getElementById('marker-highlight-toggle');
      if (hl) hl.checked = el.dataset.markerHighlight === '1';
      const syVal = parseFloat(el.dataset.markerScaleY || '1');
      document.getElementById('marker-scaley-slider').value = Math.round(syVal * 100);
      document.getElementById('marker-scaley-val').textContent = syVal.toFixed(1) + '×';
    }
  } else if (isImage) {
    const imgSec = document.getElementById('image-edit-section');
    if (imgSec) {
      imgSec.style.display = '';
      const lockToggle = document.getElementById('image-lock-toggle');
      if (lockToggle) lockToggle.checked = el.dataset.locked === '1';
      const cropToggle = document.getElementById('image-crop-toggle');
      if (cropToggle) cropToggle.checked = el.dataset.imgCrop === '1';
      const szSlider = document.getElementById('image-size-slider');
      const szLabel = document.getElementById('image-size-val');
      const sz = el.dataset.scale || '1';
      if (szSlider) szSlider.value = sz;
      if (szLabel) szLabel.textContent = Math.round(parseFloat(sz) * 100) + '%';
      const opSlider = document.getElementById('image-opacity-slider');
      const opLabel = document.getElementById('image-opacity-val');
      const op = el.dataset.imgOpacity || '1';
      if (opSlider) opSlider.value = op;
      if (opLabel) opLabel.textContent = Math.round(parseFloat(op) * 100) + '%';
    }
  } else if (isNetZone) {
    if (nzSec) {
      nzSec.style.display = '';
      // Parse current opacity from zone color
      const color = el.dataset.zoneColor || 'rgba(79,156,249,0.15)';
      const alphaMatch = color.match(/,\s*([\d.]+)\s*\)/);
      const alpha = alphaMatch ? parseFloat(alphaMatch[1]) : 0.15;
      const opSlider = document.getElementById('nz-opacity-slider');
      const opLabel = document.getElementById('nz-opacity-value');
      if (opSlider) opSlider.value = alpha;
      if (opLabel) opLabel.textContent = Math.round(alpha * 100) + '%';
      // Set active border style
      const bStyle = el.dataset.zoneBorderStyle || 'dashed';
      nzSec.querySelectorAll('[data-nzbstyle]').forEach(b => b.classList.toggle('active', b.dataset.nzbstyle === bStyle));
    }
  } else if (isZone) {
    zoneSec.style.display = '';
    // Populate zone label input
    const zoneLabelInput = document.getElementById('zone-label-input');
    if (zoneLabelInput) zoneLabelInput.value = el.dataset.zoneLabel || '';
    // Sync the full zone panel state (purpose, colour, fill style, shape, etc.)
    if (_syncZonePanelFn) _syncZonePanelFn(el);
  }

  const s = parseFloat(el.dataset.scale || '1') * 100;
  document.getElementById('size-slider').value = s;
  document.getElementById('size-val').textContent = (s/100).toFixed(1) + '×';
  // Reveal "use as default" row on selection too (not only on slider drag)
  if (typeof window._refreshSizeApplyAllRow === 'function') window._refreshSizeApplyAllRow(el, s/100);
  const rotVisible = document.getElementById('rotation-section').style.display !== 'none';
  if (rotVisible) {
    const r = parseFloat(el.dataset.rotation || '0');
    document.getElementById('rot-slider').value = r;
    document.getElementById('rot-val').textContent = Math.round(r) + '°';
  }

  // Also show rotation section for zones that have rotation
  if (isZone || type === 'spotlight') {
    // rotation already handled by zone handles
  }
}

export function deselectVisual(el) {
  if (!el) return;
  removeHandles();
  const t = el.dataset.type;
  // Always remove the dashed select ring (added in select() for many types)
  el.querySelector('.select-ring')?.remove();
  if (t === 'player') {
    const circ = el.querySelector('circle:not(.hit-area):not(.player-shadow)');
    if (circ) {
      const customBorder = el.dataset.borderColor;
      if (customBorder === 'none') {
        circ.setAttribute('stroke', 'transparent');
        circ.setAttribute('stroke-width', '0');
      } else if (customBorder) {
        circ.setAttribute('stroke', customBorder);
        circ.setAttribute('stroke-width', '2.5');
      } else {
        const fill = circ.getAttribute('fill');
        circ.setAttribute('stroke', S.isDarkColor(fill) ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.15)');
        circ.setAttribute('stroke-width', '2.5');
      }
    }
  }
  if (t === 'referee') {
    const circ = el.querySelector('circle:not(.hit-area):not(.player-shadow)');
    if (circ) {
      const border = el.dataset.borderColor || '#FBBF24';
      if (border === 'none') {
        circ.setAttribute('stroke', 'transparent');
        circ.setAttribute('stroke-width', '0');
      } else {
        circ.setAttribute('stroke', border);
        circ.setAttribute('stroke-width', '2.5');
      }
    }
  }
  if (t === 'ball' || t === 'cone') el.querySelector('circle:not(.hit-area):not(.player-shadow),polygon')?.setAttribute('stroke-width', '1.5');
  if (t === 'textbox') {
    const bg = el.querySelector('.textbox-bg');
    if (bg) { bg.removeAttribute('stroke'); bg.removeAttribute('stroke-width'); }
  }
  if (t === 'headline') {
    const bg = el.querySelector('.headline-bg');
    if (bg) { bg.removeAttribute('stroke'); bg.removeAttribute('stroke-width'); }
  }
  if (t === 'arrow') {
    const w = arrowWidthOf(el);
    el.querySelector('.arrow-line')?.setAttribute('stroke-width', w);
  }
  if (t.startsWith('shadow') || t === 'pair') {
    const shape = el.querySelector('rect,ellipse,.pair-ellipse');
    if (shape && el.dataset.savedStroke) {
      shape.setAttribute('stroke', el.dataset.savedStroke);
      delete el.dataset.savedStroke;
    }
  }
  if (t === 'spotlight') {
    const ring = el.querySelector('.spotlight-ring') || el.querySelector('ellipse:not(.spotlight-glow)');
    if (ring && el.dataset.savedStroke) {
      ring.setAttribute('stroke', el.dataset.savedStroke);
      delete el.dataset.savedStroke;
    }
  }
  if (t === 'vision') {
    const shape = el.querySelector('.vision-shape');
    if (shape) {
      const saved = el.dataset.savedStroke;
      const savedW = el.dataset.savedStrokeWidth || '1';
      if (saved === 'none') { shape.setAttribute('stroke', 'none'); shape.removeAttribute('stroke-width'); }
      else if (saved) { shape.setAttribute('stroke', saved); shape.setAttribute('stroke-width', savedW); }
      else { shape.removeAttribute('stroke'); shape.removeAttribute('stroke-width'); }
      shape.removeAttribute('stroke-dasharray');
      delete el.dataset.savedStroke;
      delete el.dataset.savedStrokeWidth;
    }
  }
  if (t === 'freeform') {
    const shape = el.querySelector('.freeform-shape');
    if (shape && el.dataset.savedStroke) {
      shape.setAttribute('stroke', el.dataset.savedStroke);
      delete el.dataset.savedStroke;
    }
  }
  if (t === 'motion') {
    const trail = el.querySelector('.motion-trail');
    if (trail && el.dataset.savedStroke) {
      trail.setAttribute('stroke', el.dataset.savedStroke);
      trail.setAttribute('opacity', '0.7');
      delete el.dataset.savedStroke;
    }
  }
  if (t === 'tag') {
    const tagLine = el.querySelector('.tag-line');
    if (tagLine && el.dataset.savedStroke) {
      tagLine.setAttribute('stroke', el.dataset.savedStroke);
      delete el.dataset.savedStroke;
    }
    const tagDot = el.querySelector('.tag-dot');
    if (tagDot && el.dataset.savedDotFill) {
      tagDot.setAttribute('fill', el.dataset.savedDotFill);
      delete el.dataset.savedDotFill;
    }
  }
  if (t === 'link') {
    const linkLine = el.querySelector('.link-line');
    if (linkLine) {
      const saved = el.dataset.savedStroke || el.dataset.linkColor || 'rgba(255,255,255,0.4)';
      linkLine.setAttribute('stroke', saved);
      linkLine.setAttribute('stroke-width', '2');
      delete el.dataset.savedStroke;
    }
  }
  if (t === 'marker') {
    // Restore ONLY when a saved value exists. Deselect can run twice for one
    // click (mousedown handler + click handler); the old borderColor fallback
    // made the second pass paint a thick uniform stroke over the rim.
    const ring = el.querySelector('.marker-ellipse');
    if (ring && el.dataset.savedStroke !== undefined) {
      ring.setAttribute('stroke', el.dataset.savedStroke);
      delete el.dataset.savedStroke;
    }
  }
  if (t === 'net-zone') {
    const shape = el.querySelector('.nz-fill');
    if (shape && el.dataset.savedStroke) {
      shape.setAttribute('stroke', el.dataset.savedStroke);
      shape.setAttribute('stroke-width', '1.5');
      delete el.dataset.savedStroke;
    }
  }
}

export function deselect() {
  if (_deselectFn) _deselectFn();
  if (!S.selectedEl && S.selectedEls.size === 0) return;
  // Deselect all multi-selected elements
  for (const el of S.selectedEls) deselectVisual(el);
  S.clearSelectedEls();
  if (S.selectedEl) deselectVisual(S.selectedEl);
  S.setSelectedEl(null);
  S.selInfo.innerHTML = 'Nothing selected.<br><span style="font-size:10px;color:var(--text-muted)">Click to select · drag to move<br>Double-click player to rename</span>';
  // Hide mobile context bar & restore feedback
  hideMobileContext();
  document.getElementById('del-section').style.display = 'none';
  document.getElementById('layer-controls-inline').style.display = 'none';
  { const c = document.getElementById('layer-controls-caption'); if (c) c.style.display = 'none'; }
  document.getElementById('player-edit-section').style.display = 'none';
  document.getElementById('arrow-edit-section').style.display = 'none';
  document.getElementById('zone-edit-section').style.display = 'none';
  document.getElementById('textbox-edit-section').style.display = 'none';
  document.getElementById('spotlight-edit-section').style.display = 'none';
  const _discCSec = document.getElementById('disc-cone-edit-section');
  if (_discCSec) _discCSec.style.display = 'none';
  document.getElementById('vision-edit-section').style.display = 'none';
  const tagSec = document.getElementById('tag-edit-section');
  if (tagSec) tagSec.style.display = 'none';
  const markerSec = document.getElementById('marker-edit-section');
  if (markerSec) markerSec.style.display = 'none';
  const imageSec = document.getElementById('image-edit-section');
  if (imageSec) imageSec.style.display = 'none';
  document.getElementById('rotation-section').style.display = 'none';
  document.getElementById('size-section').style.display = 'none';
}

function hideMobileContext() {
  const ctxBar = document.getElementById('mobile-context-bar');
  if (ctxBar) ctxBar.classList.remove('show');
  const fb = document.getElementById('feedback-bubble');
  if (fb) fb.style.display = '';
}

// When an anchor element (player/marker/referee) is deleted, everything that
// references it by id must go too: links and pairs die with it, anchored
// net-zones drop the vertex (and dissolve entirely below 3 anchors).
function removeDependents(el) {
  const id = el.id;
  const type = el.dataset?.type;
  if (!id || (type !== 'player' && type !== 'marker' && type !== 'referee')) return;
  document.querySelectorAll('g[data-type="link"], g[data-type="pair"]').forEach(l => {
    if (l.dataset.player1 === id || l.dataset.player2 === id) l.remove();
  });
  document.querySelectorAll('g[data-type="net-zone"]').forEach(nz => {
    if (nz.dataset.freeZone === 'true') return;
    const pids = (nz.dataset.players || '').split(',').filter(Boolean);
    if (!pids.includes(id)) return;
    const rest = pids.filter(p => p !== id);
    if (rest.length < 3) { nz.remove(); return; }
    nz.dataset.players = rest.join(',');
    nz.querySelector(`.nz-vertex[data-pid="${id}"]`)?.remove();
  });
}

export function deleteSelected() {
  if (!S.selectedEl && S.selectedEls.size === 0) return;
  S.pushUndo();
  removeHandles();
  // Delete all selected elements
  if (S.selectedEls.size > 0) {
    for (const el of S.selectedEls) { removeDependents(el); el.remove(); }
    S.clearSelectedEls();
  } else if (S.selectedEl) {
    removeDependents(S.selectedEl);
    S.selectedEl.remove();
  }
  // Re-fit surviving links, pairs and zones to the new anchor set
  if (_updateAllLinksFn) _updateAllLinksFn();
  S.setSelectedEl(null);
  S.selInfo.innerHTML = 'Nothing selected.';
  hideMobileContext();
  document.getElementById('del-section').style.display = 'none';
  document.getElementById('layer-controls-inline').style.display = 'none';
  { const c = document.getElementById('layer-controls-caption'); if (c) c.style.display = 'none'; }
  document.getElementById('player-edit-section').style.display = 'none';
  document.getElementById('arrow-edit-section').style.display = 'none';
  document.getElementById('zone-edit-section').style.display = 'none';
  document.getElementById('textbox-edit-section').style.display = 'none';
  document.getElementById('spotlight-edit-section').style.display = 'none';
  const _discCSec = document.getElementById('disc-cone-edit-section');
  if (_discCSec) _discCSec.style.display = 'none';
  document.getElementById('vision-edit-section').style.display = 'none';
  const tagDelSec = document.getElementById('tag-edit-section');
  if (tagDelSec) tagDelSec.style.display = 'none';
  const linkDelSec = document.getElementById('link-edit-section');
  if (linkDelSec) linkDelSec.style.display = 'none';
  const markerDelSec = document.getElementById('marker-edit-section');
  if (markerDelSec) markerDelSec.style.display = 'none';
  const multiSec = document.getElementById('multi-select-section');
  if (multiSec) multiSec.style.display = 'none';
}

// ─── Tab Switcher ─────────────────────────────────────────────────────────────
export function switchTab(name) {
  // Delegate to mode registry so each mode declares its own tab→pane mapping.
  // Falls back to default pitch-mode layout if no mode is active yet.
  const mode = getActiveMode();
  if (mode) {
    switchTabForMode(name);
    return;
  }
  // Fallback: default pitch-mode behavior (before mode registry initializes)
  ['players','pitch','element'].forEach(t => {
    document.getElementById('tab-' + t)?.classList.toggle('active', t === name);
    const pane = document.getElementById('pane-' + t);
    if (pane) pane.style.display = t === name ? 'flex' : 'none';
  });
}

// ─── Element Handles (arrows + zones) ─────────────────────────────────────────
let handleGroup = null;

function createHandle(ns, hx, hy, which, cursor) {
  const isMobile = 'ontouchstart' in window && window.innerWidth <= 768;
  const g = document.createElementNS(ns, 'g');
  g.dataset.handle = which;
  g.setAttribute('cursor', cursor || 'grab');
  // Invisible larger hit area for mobile touch
  if (isMobile) {
    const hit = document.createElementNS(ns, 'circle');
    hit.setAttribute('cx', hx); hit.setAttribute('cy', hy);
    hit.setAttribute('r', '18'); hit.setAttribute('fill', 'transparent');
    hit.setAttribute('stroke', 'none');
    g.appendChild(hit);
  }
  // Visible handle. A white square with a thin blue edge — the grab mark every
  // other editor draws, so a coach who has used one already knows it resizes.
  // The tan circles it replaces read as part of the drawing: round like the
  // players and cones around them, and in a pitch-ish colour, so on a busy
  // board they were another thing ON the pitch rather than chrome above it.
  // White belongs to no element type here, which is what makes it chrome.
  const c = document.createElementNS(ns, 'rect');
  c.setAttribute('class', 'handle-mark');
  const side = isMobile ? 18 : 10;
  c.setAttribute('x', hx - side / 2); c.setAttribute('y', hy - side / 2);
  c.setAttribute('width', side); c.setAttribute('height', side);
  c.setAttribute('rx', '1.5');
  c.setAttribute('fill', '#FFFFFF');
  c.setAttribute('stroke', '#4F9CF9'); c.setAttribute('stroke-width', '1.5');
  g.appendChild(c);
  g.addEventListener('mousedown', handleDown);
  g.addEventListener('touchstart', handleDown, { passive: false });
  return g;
}

// ── Arrow handles ──
export function showArrowHandles(el) {
  removeHandles();
  const ns = 'http://www.w3.org/2000/svg';
  handleGroup = document.createElementNS(ns, 'g');
  handleGroup.setAttribute('id', 'element-handles');
  handleGroup.dataset.handleType = 'arrow';

  // Read endpoints from dataset
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const dx1 = parseFloat(el.dataset.dx1), dy1 = parseFloat(el.dataset.dy1);
  const dx2 = parseFloat(el.dataset.dx2), dy2 = parseFloat(el.dataset.dy2);
  const sc = parseFloat(el.dataset.scale || '1');
  const rot = parseFloat(el.dataset.rotation || '0') * Math.PI / 180;
  const k = parseFloat(el.dataset.curve || '0');
  const tfm = (dx, dy) => ({
    x: cx + (dx*sc)*Math.cos(rot) - (dy*sc)*Math.sin(rot),
    y: cy + (dx*sc)*Math.sin(rot) + (dy*sc)*Math.cos(rot)
  });
  const p1 = tfm(dx1, dy1), p2 = tfm(dx2, dy2);
  const cp = arrowControlPoint(p1, p2, k);

  handleGroup.appendChild(createHandle(ns, p1.x, p1.y, 'start'));
  handleGroup.appendChild(createHandle(ns, p2.x, p2.y, 'end'));

  // Curve handle (different color to distinguish)
  const curveH = createHandle(ns, cp.x, cp.y, 'curve');
  // Filled rather than hollow: same square as the endpoints, so it reads as the
  // same kind of control, but not mistakable for one of them.
  curveH.querySelector('.handle-mark')?.setAttribute('fill', '#4F9CF9');
  handleGroup.appendChild(curveH);

  S.svg.appendChild(handleGroup);
}

// ── Zone handles ──
function rotatedPoint(cx, cy, dx, dy, rot) {
  const r = rot * Math.PI / 180;
  return {
    x: cx + dx * Math.cos(r) - dy * Math.sin(r),
    y: cy + dx * Math.sin(r) + dy * Math.cos(r)
  };
}

function createRotateHandle(ns, hx, hy) {
  const g = document.createElementNS(ns, 'g');
  g.dataset.handle = 'rotate';
  g.setAttribute('cursor', 'crosshair');
  // Invisible hit area
  const hit = document.createElementNS(ns, 'circle');
  hit.setAttribute('cx', hx); hit.setAttribute('cy', hy);
  hit.setAttribute('r', '8'); hit.setAttribute('fill', 'transparent');
  hit.setAttribute('stroke', 'none');
  // Rotation arc arrow icon only
  const arc = document.createElementNS(ns, 'path');
  arc.setAttribute('d', `M${hx-4},${hy+1} A5,5 0 1,1 ${hx+3},${hy-4}`);
  arc.setAttribute('fill', 'none'); arc.setAttribute('stroke', '#C9A962');
  arc.setAttribute('stroke-width', '1.8'); arc.setAttribute('stroke-linecap', 'round');
  // Arrowhead
  const arrow = document.createElementNS(ns, 'path');
  arrow.setAttribute('d', `M${hx+1},${hy-6} L${hx+3},${hy-4} L${hx+5},${hy-6}`);
  arrow.setAttribute('fill', 'none'); arrow.setAttribute('stroke', '#C9A962');
  arrow.setAttribute('stroke-width', '1.5'); arrow.setAttribute('stroke-linecap', 'round');
  arrow.setAttribute('stroke-linejoin', 'round');
  g.appendChild(hit); g.appendChild(arc); g.appendChild(arrow);
  g.addEventListener('mousedown', handleDown);
  g.addEventListener('touchstart', handleDown, { passive: false });
  return g;
}

export function showZoneHandles(el) {
  removeHandles();
  const ns = 'http://www.w3.org/2000/svg';
  handleGroup = document.createElementNS(ns, 'g');
  handleGroup.setAttribute('id', 'element-handles');
  handleGroup.dataset.handleType = 'zone';

  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const hw = parseFloat(el.dataset.hw || '30');
  const hh = parseFloat(el.dataset.hh || '20');
  const rot = parseFloat(el.dataset.rotation || '0');

  // Corners & sides in local coords, then rotate
  const tl = rotatedPoint(cx, cy, -hw, -hh, rot);
  const tr = rotatedPoint(cx, cy, hw, -hh, rot);
  const br = rotatedPoint(cx, cy, hw, hh, rot);
  const bl = rotatedPoint(cx, cy, -hw, hh, rot);
  const sl = rotatedPoint(cx, cy, -hw, 0, rot);
  const sr = rotatedPoint(cx, cy, hw, 0, rot);
  const st = rotatedPoint(cx, cy, 0, -hh, rot);
  const sb = rotatedPoint(cx, cy, 0, hh, rot);

  // 0: corner-tl, 1: corner-tr (rotate), 2: corner-br, 3: corner-bl
  handleGroup.appendChild(createHandle(ns, tl.x, tl.y, 'corner-tl', 'nwse-resize'));
  handleGroup.appendChild(createRotateHandle(ns, tr.x, tr.y));
  handleGroup.appendChild(createHandle(ns, br.x, br.y, 'corner-br', 'nwse-resize'));
  handleGroup.appendChild(createHandle(ns, bl.x, bl.y, 'corner-bl', 'nesw-resize'));
  // 4: side-l, 5: side-r, 6: side-t, 7: side-b
  handleGroup.appendChild(createHandle(ns, sl.x, sl.y, 'side-l', 'ew-resize'));
  handleGroup.appendChild(createHandle(ns, sr.x, sr.y, 'side-r', 'ew-resize'));
  handleGroup.appendChild(createHandle(ns, st.x, st.y, 'side-t', 'ns-resize'));
  handleGroup.appendChild(createHandle(ns, sb.x, sb.y, 'side-b', 'ns-resize'));

  S.svg.appendChild(handleGroup);
}

// ── Small-goal handles (4 corners for uniform scale + rotate) ──────────────
// Small-goal native bounds: (-13,-6) to (13,6) in local coords; rendered at
// scale*size, rotated by dataset.rotation, translated to (cx, cy).
const SGOAL_W = 13, SGOAL_H = 6;  // half-width / half-height in native coords
export function showSmallGoalHandles(el) {
  removeHandles();
  const ns = 'http://www.w3.org/2000/svg';
  handleGroup = document.createElementNS(ns, 'g');
  handleGroup.setAttribute('id', 'element-handles');
  handleGroup.dataset.handleType = 'small-goal';

  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const scale = parseFloat(el.dataset.scale || '1');
  const rot = parseFloat(el.dataset.rotation || '0');
  const hw = SGOAL_W * scale, hh = SGOAL_H * scale;

  const tl = rotatedPoint(cx, cy, -hw, -hh, rot);
  const tr = rotatedPoint(cx, cy, hw, -hh, rot);
  const br = rotatedPoint(cx, cy, hw, hh, rot);
  const bl = rotatedPoint(cx, cy, -hw, hh, rot);
  // Rotate handle sits above the top edge
  const rotateAt = rotatedPoint(cx, cy, 0, -hh - 18, rot);

  // 0..3: corners (uniform scale), 4: rotate
  handleGroup.appendChild(createHandle(ns, tl.x, tl.y, 'sgoal-corner-tl', 'nwse-resize'));
  handleGroup.appendChild(createHandle(ns, tr.x, tr.y, 'sgoal-corner-tr', 'nesw-resize'));
  handleGroup.appendChild(createHandle(ns, br.x, br.y, 'sgoal-corner-br', 'nwse-resize'));
  handleGroup.appendChild(createHandle(ns, bl.x, bl.y, 'sgoal-corner-bl', 'nesw-resize'));
  handleGroup.appendChild(createRotateHandle(ns, rotateAt.x, rotateAt.y));

  S.svg.appendChild(handleGroup);
}

function onSmallGoalHandleDrag(el, pt) {
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const handle = S.endpointDragging; // e.g. 'sgoal-corner-tl' or 'rotate'
  if (handle === 'rotate') {
    const dx = pt.x - cx, dy = pt.y - cy;
    // Rotate handle is above the top edge; subtract 90° so pointing up = 0°
    let deg = (Math.atan2(dy, dx) * 180 / Math.PI) + 90;
    if (deg < 0) deg += 360;
    el.dataset.rotation = deg;
    applyTransform(el);
    return;
  }
  // Corner handles: scale uniformly based on distance from center along the
  // goal's local x-axis (un-rotate the cursor first).
  const rot = parseFloat(el.dataset.rotation || '0');
  const r = -rot * Math.PI / 180;
  const lx = (pt.x - cx) * Math.cos(r) - (pt.y - cy) * Math.sin(r);
  const ly = (pt.x - cx) * Math.sin(r) + (pt.y - cy) * Math.cos(r);
  // Compute scale that would put the dragged corner at (lx, ly)
  // Use the larger axis to decide scale, clamped to a reasonable range.
  const targetHw = Math.abs(lx);
  const newScale = Math.max(0.4, Math.min(4, targetHw / SGOAL_W));
  el.dataset.scale = newScale;
  applyTransform(el);
}

// ── Ladder handles (4 corners for uniform scale + rotate) ──
// Ladder half-width depends on the rung count, so it's derived per element
// rather than a constant like the goal's.
function _ladderHalfW(el) {
  const rungs = parseInt(el.dataset.rungs || '6', 10);
  return (rungs * 8) / 2;
}
const LADDER_HH = 8;   // native half-height
export function showLadderHandles(el) {
  removeHandles();
  const ns = 'http://www.w3.org/2000/svg';
  handleGroup = document.createElementNS(ns, 'g');
  handleGroup.setAttribute('id', 'element-handles');
  handleGroup.dataset.handleType = 'ladder';

  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const scale = parseFloat(el.dataset.scale || '1');
  const rot = parseFloat(el.dataset.rotation || '0');
  const hw = _ladderHalfW(el) * scale, hh = LADDER_HH * scale;

  const tl = rotatedPoint(cx, cy, -hw, -hh, rot);
  const tr = rotatedPoint(cx, cy, hw, -hh, rot);
  const br = rotatedPoint(cx, cy, hw, hh, rot);
  const bl = rotatedPoint(cx, cy, -hw, hh, rot);
  const rotateAt = rotatedPoint(cx, cy, 0, -hh - 18, rot);

  handleGroup.appendChild(createHandle(ns, tl.x, tl.y, 'ladder-corner-tl', 'nwse-resize'));
  handleGroup.appendChild(createHandle(ns, tr.x, tr.y, 'ladder-corner-tr', 'nesw-resize'));
  handleGroup.appendChild(createHandle(ns, br.x, br.y, 'ladder-corner-br', 'nwse-resize'));
  handleGroup.appendChild(createHandle(ns, bl.x, bl.y, 'ladder-corner-bl', 'nesw-resize'));
  handleGroup.appendChild(createRotateHandle(ns, rotateAt.x, rotateAt.y));
  S.svg.appendChild(handleGroup);
}

function onLadderHandleDrag(el, pt) {
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const handle = S.endpointDragging;
  if (handle === 'rotate') {
    const dx = pt.x - cx, dy = pt.y - cy;
    let deg = (Math.atan2(dy, dx) * 180 / Math.PI) + 90;
    if (deg < 0) deg += 360;
    el.dataset.rotation = deg;
    applyTransform(el);
    _syncLadderPanel(el);
    return;
  }
  // Corner: uniform scale from the un-rotated cursor distance along local x.
  const rot = parseFloat(el.dataset.rotation || '0');
  const r = -rot * Math.PI / 180;
  const lx = (pt.x - cx) * Math.cos(r) - (pt.y - cy) * Math.sin(r);
  const halfW = _ladderHalfW(el);
  const newScale = Math.max(0.4, Math.min(4, Math.abs(lx) / halfW));
  el.dataset.scale = newScale;
  applyTransform(el);
  _syncLadderPanel(el);
}

// Keep the Size / rotation sliders in step while dragging a handle.
function _syncLadderPanel(el) {
  const sizeSlider = document.getElementById('size-slider');
  const sizeVal = document.getElementById('size-val');
  const sc = parseFloat(el.dataset.scale || '1');
  if (sizeSlider) sizeSlider.value = Math.round(sc * 100);
  if (sizeVal) sizeVal.textContent = sc.toFixed(1) + '×';
  const rotSlider = document.getElementById('rot-slider');
  const rotVal = document.getElementById('rot-val');
  const rv = el.dataset.rotation || '0';
  if (rotSlider) rotSlider.value = rv;
  if (rotVal) rotVal.textContent = Math.round(parseFloat(rv)) + '°';
}

// ── Generic equipment handles (pole, hoop): 4 corners scale, 1 rotates ──
// native half-width/height are passed in and stashed so the drag + reposition
// paths can recover them without another lookup table.
export function showEquipHandles(el, nhw, nhh, handleType) {
  removeHandles();
  const ns = 'http://www.w3.org/2000/svg';
  handleGroup = document.createElementNS(ns, 'g');
  handleGroup.setAttribute('id', 'element-handles');
  handleGroup.dataset.handleType = handleType;
  handleGroup.dataset.nhw = nhw; handleGroup.dataset.nhh = nhh;

  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const scale = parseFloat(el.dataset.scale || '1');
  const rot = parseFloat(el.dataset.rotation || '0');
  const hw = nhw * scale, hh = nhh * scale;
  const tl = rotatedPoint(cx, cy, -hw, -hh, rot);
  const tr = rotatedPoint(cx, cy, hw, -hh, rot);
  const br = rotatedPoint(cx, cy, hw, hh, rot);
  const bl = rotatedPoint(cx, cy, -hw, hh, rot);
  const rotateAt = rotatedPoint(cx, cy, 0, -hh - 18, rot);
  handleGroup.appendChild(createHandle(ns, tl.x, tl.y, handleType + '-tl', 'nwse-resize'));
  handleGroup.appendChild(createHandle(ns, tr.x, tr.y, handleType + '-tr', 'nesw-resize'));
  handleGroup.appendChild(createHandle(ns, br.x, br.y, handleType + '-br', 'nwse-resize'));
  handleGroup.appendChild(createHandle(ns, bl.x, bl.y, handleType + '-bl', 'nesw-resize'));
  handleGroup.appendChild(createRotateHandle(ns, rotateAt.x, rotateAt.y));
  S.svg.appendChild(handleGroup);
}

function onEquipHandleDrag(el, pt) {
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const nhw = parseFloat(handleGroup.dataset.nhw || '10');
  const handle = S.endpointDragging;
  if (handle === 'rotate') {
    const dx = pt.x - cx, dy = pt.y - cy;
    let deg = (Math.atan2(dy, dx) * 180 / Math.PI) + 90;
    if (deg < 0) deg += 360;
    el.dataset.rotation = deg;
    applyTransform(el); _syncEquipPanel(el); return;
  }
  const rot = parseFloat(el.dataset.rotation || '0');
  const r = -rot * Math.PI / 180;
  const lx = (pt.x - cx) * Math.cos(r) - (pt.y - cy) * Math.sin(r);
  const ly = (pt.x - cx) * Math.sin(r) + (pt.y - cy) * Math.cos(r);
  const nhh = parseFloat(handleGroup.dataset.nhh || '10');
  // Use whichever axis the cursor drove further, so a tall pole scales from its
  // long axis and a wide hoop from its long axis alike.
  const target = Math.max(Math.abs(lx) / nhw, Math.abs(ly) / nhh);
  el.dataset.scale = Math.max(0.4, Math.min(4, target));
  applyTransform(el); _syncEquipPanel(el);
}

function _syncEquipPanel(el) {
  const sc = parseFloat(el.dataset.scale || '1');
  const ss = document.getElementById('size-slider'); const sv = document.getElementById('size-val');
  if (ss) ss.value = Math.round(sc * 100); if (sv) sv.textContent = sc.toFixed(1) + '\u00d7';
  const rs = document.getElementById('rot-slider'); const rv = document.getElementById('rot-val');
  const r = el.dataset.rotation || '0';
  if (rs) rs.value = r; if (rv) rv.textContent = Math.round(parseFloat(r)) + '\u00b0';
}

// ── Spotlight handles (left/right resize) ──
export function showSpotlightHandles(el) {
  removeHandles();
  const ns = 'http://www.w3.org/2000/svg';
  handleGroup = document.createElementNS(ns, 'g');
  handleGroup.setAttribute('id', 'element-handles');
  handleGroup.dataset.handleType = 'spotlight';

  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const rx = parseFloat(el.dataset.rx || '28') * parseFloat(el.dataset.scale || '1');

  handleGroup.appendChild(createHandle(ns, cx - rx, cy, 'spot-left', 'ew-resize'));
  handleGroup.appendChild(createHandle(ns, cx + rx, cy, 'spot-right', 'ew-resize'));
  S.svg.appendChild(handleGroup);
}

// ── Zoom lens handles (drag any rim point to resize the lens) ──
export function showZoomHandles(el) {
  removeHandles();
  const ns = 'http://www.w3.org/2000/svg';
  handleGroup = document.createElementNS(ns, 'g');
  handleGroup.setAttribute('id', 'element-handles');
  handleGroup.dataset.handleType = 'zoom';

  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const r = parseFloat(el.dataset.r || '70') * parseFloat(el.dataset.scale || '1');
  handleGroup.appendChild(createHandle(ns, cx - r, cy, 'zoom-l', 'ew-resize'));
  handleGroup.appendChild(createHandle(ns, cx + r, cy, 'zoom-r', 'ew-resize'));
  handleGroup.appendChild(createHandle(ns, cx, cy - r, 'zoom-t', 'ns-resize'));
  handleGroup.appendChild(createHandle(ns, cx, cy + r, 'zoom-b', 'ns-resize'));
  S.svg.appendChild(handleGroup);
}

// ── Marker handles ──
// Marker is a flat ellipse with a fixed base radius of 17 (see addMarker), so
// effective rx = 17 * dataset.scale. Drag either side handle to scale.
const MARKER_BASE_RX = 17;
export function showMarkerHandles(el) {
  removeHandles();
  const ns = 'http://www.w3.org/2000/svg';
  handleGroup = document.createElementNS(ns, 'g');
  handleGroup.setAttribute('id', 'element-handles');
  handleGroup.dataset.handleType = 'marker';

  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const rx = MARKER_BASE_RX * parseFloat(el.dataset.scale || '1');

  handleGroup.appendChild(createHandle(ns, cx - rx, cy, 'marker-left', 'ew-resize'));
  handleGroup.appendChild(createHandle(ns, cx + rx, cy, 'marker-right', 'ew-resize'));
  S.svg.appendChild(handleGroup);
}

// ── Vision handles ──
function visionWorldPoints(el) {
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const len = parseFloat(el.dataset.visionLength || '80');
  const spread = parseFloat(el.dataset.visionSpread || '35');
  const rot = parseFloat(el.dataset.rotation || '0');
  const scale = parseFloat(el.dataset.scale || '1');
  const r = rot * Math.PI / 180;
  const cosR = Math.cos(r), sinR = Math.sin(r);
  const sLen = len * scale, sSpread = spread * scale;

  return {
    apex: { x: cx, y: cy },
    topRight: {
      x: cx + (sLen * cosR - (-sSpread) * sinR),
      y: cy + (sLen * sinR + (-sSpread) * cosR)
    },
    botRight: {
      x: cx + (sLen * cosR - sSpread * sinR),
      y: cy + (sLen * sinR + sSpread * cosR)
    },
    baseMid: {
      x: cx + sLen * cosR,
      y: cy + sLen * sinR
    }
  };
}

export function showVisionHandles(el) {
  removeHandles();
  const ns = 'http://www.w3.org/2000/svg';
  handleGroup = document.createElementNS(ns, 'g');
  handleGroup.setAttribute('id', 'element-handles');
  handleGroup.dataset.handleType = 'vision';

  const pts = visionWorldPoints(el);

  // 0: top-right vertex (spread + length)
  handleGroup.appendChild(createHandle(ns, pts.topRight.x, pts.topRight.y, 'vision-tr', 'nwse-resize'));
  // 1: bottom-right vertex (spread + length)
  handleGroup.appendChild(createHandle(ns, pts.botRight.x, pts.botRight.y, 'vision-br', 'nesw-resize'));
  // 2: base midpoint (length only)
  handleGroup.appendChild(createHandle(ns, pts.baseMid.x, pts.baseMid.y, 'vision-base', 'ew-resize'));
  // 3: rotate handle
  handleGroup.appendChild(createRotateHandle(ns, pts.topRight.x, pts.topRight.y - 15));

  S.svg.appendChild(handleGroup);
}

// ── Freeform zone handles (vertex handles) ──
// Local half-extents of the outline (before scale/rotation) — the box the
// resize handles sit on.
export function freeformHalfExtents(el) {
  const deltas = JSON.parse(el.dataset.freeformPts || '[]');
  let hw = 1, hh = 1;
  for (const d of deltas) { hw = Math.max(hw, Math.abs(d.dx)); hh = Math.max(hh, Math.abs(d.dy)); }
  return { hw, hh };
}

// A Free Zone has two editing modes, like a design tool:
//   distort (default) — a handle per vertex, drag to reshape the outline
//   resize            — a bounding box: drag a corner to scale the whole zone,
//                       or the top handle to rotate it
export function showFreeformHandles(el) {
  removeHandles();
  const ns = 'http://www.w3.org/2000/svg';
  handleGroup = document.createElementNS(ns, 'g');
  handleGroup.setAttribute('id', 'element-handles');
  handleGroup.dataset.handleType = 'freeform';

  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const scale = parseFloat(el.dataset.scale || '1');
  const rotDeg = parseFloat(el.dataset.rotation || '0');

  if (el.dataset.ffMode === 'resize') {
    const { hw, hh } = freeformHalfExtents(el);
    const w = hw * scale, h = hh * scale;
    const tl = rotatedPoint(cx, cy, -w, -h, rotDeg);
    const tr = rotatedPoint(cx, cy,  w, -h, rotDeg);
    const br = rotatedPoint(cx, cy,  w,  h, rotDeg);
    const bl = rotatedPoint(cx, cy, -w,  h, rotDeg);
    const rotateAt = rotatedPoint(cx, cy, 0, -h - 18, rotDeg);
    handleGroup.appendChild(createHandle(ns, tl.x, tl.y, 'ffbox-tl', 'nwse-resize'));
    handleGroup.appendChild(createHandle(ns, tr.x, tr.y, 'ffbox-tr', 'nesw-resize'));
    handleGroup.appendChild(createHandle(ns, br.x, br.y, 'ffbox-br', 'nwse-resize'));
    handleGroup.appendChild(createHandle(ns, bl.x, bl.y, 'ffbox-bl', 'nesw-resize'));
    handleGroup.appendChild(createRotateHandle(ns, rotateAt.x, rotateAt.y));
  } else {
    const rot = rotDeg * Math.PI / 180;
    const cosR = Math.cos(rot), sinR = Math.sin(rot);
    const deltas = JSON.parse(el.dataset.freeformPts || '[]');
    deltas.forEach((d, i) => {
      const wx = cx + (d.dx * scale * cosR - d.dy * scale * sinR);
      const wy = cy + (d.dx * scale * sinR + d.dy * scale * cosR);
      // Directional resize cursor (like the rect-zone corners) instead of the
      // four-arrow 'move' icon — vertices reshape the zone, they don't drag it.
      // Pick the double-arrow whose axis matches the vertex's direction from
      // the zone centre.
      const ang = (Math.atan2(wy - cy, wx - cx) * 180 / Math.PI + 360) % 360;
      const cursors = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'];
      const cursor = cursors[Math.round(ang / 45) % 4];
      handleGroup.appendChild(createHandle(ns, wx, wy, 'freeform-' + i, cursor));
    });
  }
  S.svg.appendChild(handleGroup);
}

// ── Motion handles (start/end like arrows) ──
export function showMotionHandles(el) {
  removeHandles();
  const ns = 'http://www.w3.org/2000/svg';
  handleGroup = document.createElementNS(ns, 'g');
  handleGroup.setAttribute('id', 'element-handles');
  handleGroup.dataset.handleType = 'motion';

  const trail = el.querySelector('.motion-trail');
  if (!trail) return;
  const x1 = parseFloat(trail.getAttribute('x1'));
  const y1 = parseFloat(trail.getAttribute('y1'));
  const x2 = parseFloat(trail.getAttribute('x2'));
  const y2 = parseFloat(trail.getAttribute('y2'));

  handleGroup.appendChild(createHandle(ns, x1, y1, 'start'));
  handleGroup.appendChild(createHandle(ns, x2, y2, 'end'));
  S.svg.appendChild(handleGroup);
}

function showTagHandles(el) {
  removeHandles();
  const ns = 'http://www.w3.org/2000/svg';
  handleGroup = document.createElementNS(ns, 'g');
  handleGroup.setAttribute('id', 'element-handles');
  handleGroup.dataset.handleType = 'tag';

  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  // The dot is the draggable handle — drag it to change angle/length
  handleGroup.appendChild(createHandle(ns, cx, cy, 'dot'));
  S.svg.appendChild(handleGroup);
}

export function removeHandles() {
  if (handleGroup) { handleGroup.remove(); handleGroup = null; }
  S.setEndpointDragging(null);
}


// Centre a handle mark on a point. Squares anchor by their top-left corner and
// circles by their middle, and every mover below would otherwise need to know
// which it is holding — including the rotate handle, whose own circles are not
// made by createHandle and still have to move.
export function placeHandleMark(n, x, y) {
  if (!n) return;
  if (n.tagName === 'rect') {
    const w = parseFloat(n.getAttribute('width')) || 0;
    const h = parseFloat(n.getAttribute('height')) || 0;
    n.setAttribute('x', x - w / 2); n.setAttribute('y', y - h / 2);
  } else {
    n.setAttribute('cx', x); n.setAttribute('cy', y);
  }
}

// Move a handle (group, circle or square) to a new position
function moveHandleTo(h, x, y) {
  if (!h) return;
  if (h.tagName === 'circle' || h.tagName === 'rect') { placeHandleMark(h, x, y); return; }
  h.querySelectorAll('circle, rect.handle-mark').forEach(n => placeHandleMark(n, x, y));
}

function onTagHandleDrag(el, pt) {
  // Keep text end fixed, move the dot to mouse position
  const oldCx = parseFloat(el.dataset.cx), oldCy = parseFloat(el.dataset.cy);
  const oldLen = parseFloat(el.dataset.tagLineLen || '80');
  const oldAngle = parseFloat(el.dataset.tagLineAngle || '-35') * Math.PI / 180;
  // Text end position (stays fixed)
  const textX = oldCx + oldLen * Math.cos(oldAngle);
  const textY = oldCy + oldLen * Math.sin(oldAngle);
  // New dot position = mouse
  const newCx = pt.x, newCy = pt.y;
  // Compute new length and angle from new dot to text
  const dx = textX - newCx, dy = textY - newCy;
  const newLen = Math.max(20, Math.sqrt(dx * dx + dy * dy));
  const newAngleDeg = Math.atan2(dy, dx) * 180 / Math.PI;

  el.dataset.cx = newCx; el.dataset.cy = newCy;
  el.dataset.tagLineLen = Math.round(newLen);
  el.dataset.tagLineAngle = Math.round(newAngleDeg);
  applyTransform(el);

  // Sync sliders
  const lenSlider = document.getElementById('tag-line-len-slider');
  const lenVal = document.getElementById('tag-line-len-val');
  if (lenSlider) lenSlider.value = Math.round(newLen);
  if (lenVal) lenVal.textContent = Math.round(newLen) + 'px';
  const angleSlider = document.getElementById('tag-line-angle-slider');
  const angleVal = document.getElementById('tag-line-angle-val');
  if (angleSlider) angleSlider.value = Math.round(newAngleDeg);
  if (angleVal) angleVal.textContent = Math.round(newAngleDeg) + '°';

  updateHandlePositions(el);
}

export function updateHandlePositions(el) {
  if (!handleGroup) return;
  const type = handleGroup.dataset.handleType;

  if (type === 'arrow') {
    const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
    const dx1 = parseFloat(el.dataset.dx1), dy1 = parseFloat(el.dataset.dy1);
    const dx2 = parseFloat(el.dataset.dx2), dy2 = parseFloat(el.dataset.dy2);
    const sc = parseFloat(el.dataset.scale || '1');
    const rot = parseFloat(el.dataset.rotation || '0') * Math.PI / 180;
    const k = parseFloat(el.dataset.curve || '0');
    const tfm = (dx, dy) => ({
      x: cx + (dx*sc)*Math.cos(rot) - (dy*sc)*Math.sin(rot),
      y: cy + (dx*sc)*Math.sin(rot) + (dy*sc)*Math.cos(rot)
    });
    const p1 = tfm(dx1, dy1), p2 = tfm(dx2, dy2);
    const cp = arrowControlPoint(p1, p2, k);
    const hStart = handleGroup.children[0];
    const hEnd = handleGroup.children[1];
    const hCurve = handleGroup.children[2];
    if (hStart) hStart.querySelectorAll('circle, rect.handle-mark').forEach(n => placeHandleMark(n, p1.x, p1.y));
    if (hEnd) hEnd.querySelectorAll('circle, rect.handle-mark').forEach(n => placeHandleMark(n, p2.x, p2.y));
    if (hCurve) hCurve.querySelectorAll('circle, rect.handle-mark').forEach(n => placeHandleMark(n, cp.x, cp.y));
  } else if (type === 'zone') {
    const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
    const hw = parseFloat(el.dataset.hw || '30');
    const hh = parseFloat(el.dataset.hh || '20');
    const rot = parseFloat(el.dataset.rotation || '0');

    const tl = rotatedPoint(cx, cy, -hw, -hh, rot);
    const tr = rotatedPoint(cx, cy, hw, -hh, rot);
    const br = rotatedPoint(cx, cy, hw, hh, rot);
    const bl = rotatedPoint(cx, cy, -hw, hh, rot);
    const sl = rotatedPoint(cx, cy, -hw, 0, rot);
    const sr = rotatedPoint(cx, cy, hw, 0, rot);
    const st = rotatedPoint(cx, cy, 0, -hh, rot);
    const sb = rotatedPoint(cx, cy, 0, hh, rot);

    // 0: tl, 1: tr (rotate group), 2: br, 3: bl, 4: side-l, 5: side-r, 6: side-t, 7: side-b
    const children = handleGroup.children;
    moveHandleTo(children[0], tl.x, tl.y);
    // tr rotate handle — update the circles/paths inside the group
    const rotG = children[1];
    if (rotG) {
      const rc = rotG.querySelector('circle');
      if (rc) { rc.setAttribute('cx', tr.x); rc.setAttribute('cy', tr.y); }
      const rp = rotG.querySelector('path');
      if (rp) rp.setAttribute('d', `M${tr.x-3},${tr.y-2} A4,4 0 1,1 ${tr.x+2},${tr.y-3}`);
    }
    moveHandleTo(children[2], br.x, br.y);
    moveHandleTo(children[3], bl.x, bl.y);
    moveHandleTo(children[4], sl.x, sl.y);
    moveHandleTo(children[5], sr.x, sr.y);
    moveHandleTo(children[6], st.x, st.y);
    moveHandleTo(children[7], sb.x, sb.y);
  } else if (type === 'small-goal') {
    const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
    const scale = parseFloat(el.dataset.scale || '1');
    const rot = parseFloat(el.dataset.rotation || '0');
    const hw = SGOAL_W * scale, hh = SGOAL_H * scale;
    const tl = rotatedPoint(cx, cy, -hw, -hh, rot);
    const tr = rotatedPoint(cx, cy, hw, -hh, rot);
    const br = rotatedPoint(cx, cy, hw, hh, rot);
    const bl = rotatedPoint(cx, cy, -hw, hh, rot);
    const rotateAt = rotatedPoint(cx, cy, 0, -hh - 18, rot);
    const children = handleGroup.children;
    moveHandleTo(children[0], tl.x, tl.y);
    moveHandleTo(children[1], tr.x, tr.y);
    moveHandleTo(children[2], br.x, br.y);
    moveHandleTo(children[3], bl.x, bl.y);
    const rotG = children[4];
    if (rotG) {
      const rc = rotG.querySelector('circle');
      if (rc) { rc.setAttribute('cx', rotateAt.x); rc.setAttribute('cy', rotateAt.y); }
      const rp = rotG.querySelector('path');
      if (rp) rp.setAttribute('d', `M${rotateAt.x-3},${rotateAt.y-2} A4,4 0 1,1 ${rotateAt.x+2},${rotateAt.y-3}`);
    }
  } else if (type === 'ladder') {
    const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
    const scale = parseFloat(el.dataset.scale || '1');
    const rot = parseFloat(el.dataset.rotation || '0');
    const hw = _ladderHalfW(el) * scale, hh = LADDER_HH * scale;
    const tl = rotatedPoint(cx, cy, -hw, -hh, rot);
    const tr = rotatedPoint(cx, cy, hw, -hh, rot);
    const br = rotatedPoint(cx, cy, hw, hh, rot);
    const bl = rotatedPoint(cx, cy, -hw, hh, rot);
    const rotateAt = rotatedPoint(cx, cy, 0, -hh - 18, rot);
    const ch = handleGroup.children;
    moveHandleTo(ch[0], tl.x, tl.y); moveHandleTo(ch[1], tr.x, tr.y);
    moveHandleTo(ch[2], br.x, br.y); moveHandleTo(ch[3], bl.x, bl.y);
    const rotG = ch[4];
    if (rotG) {
      const rc = rotG.querySelector('circle');
      if (rc) { rc.setAttribute('cx', rotateAt.x); rc.setAttribute('cy', rotateAt.y); }
      const rp = rotG.querySelector('path');
      if (rp) rp.setAttribute('d', `M${rotateAt.x-3},${rotateAt.y-2} A4,4 0 1,1 ${rotateAt.x+2},${rotateAt.y-3}`);
    }
  } else if (type === 'pole' || type === 'hoop' || type === 'mannequin') {
    const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
    const scale = parseFloat(el.dataset.scale || '1');
    const rot = parseFloat(el.dataset.rotation || '0');
    const hw = parseFloat(handleGroup.dataset.nhw || '10') * scale;
    const hh = parseFloat(handleGroup.dataset.nhh || '10') * scale;
    const tl = rotatedPoint(cx, cy, -hw, -hh, rot);
    const tr = rotatedPoint(cx, cy, hw, -hh, rot);
    const br = rotatedPoint(cx, cy, hw, hh, rot);
    const bl = rotatedPoint(cx, cy, -hw, hh, rot);
    const rotateAt = rotatedPoint(cx, cy, 0, -hh - 18, rot);
    const ch = handleGroup.children;
    moveHandleTo(ch[0], tl.x, tl.y); moveHandleTo(ch[1], tr.x, tr.y);
    moveHandleTo(ch[2], br.x, br.y); moveHandleTo(ch[3], bl.x, bl.y);
    const rotG = ch[4];
    if (rotG) {
      const rc = rotG.querySelector('circle');
      if (rc) { rc.setAttribute('cx', rotateAt.x); rc.setAttribute('cy', rotateAt.y); }
      const rp = rotG.querySelector('path');
      if (rp) rp.setAttribute('d', `M${rotateAt.x-3},${rotateAt.y-2} A4,4 0 1,1 ${rotateAt.x+2},${rotateAt.y-3}`);
    }
  } else if (type === 'spotlight') {
    const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
    const rx = parseFloat(el.dataset.rx || '28') * parseFloat(el.dataset.scale || '1');
    const children = handleGroup.children;
    moveHandleTo(children[0], cx - rx, cy);
    moveHandleTo(children[1], cx + rx, cy);
  } else if (type === 'zoom') {
    const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
    const r = parseFloat(el.dataset.r || '70') * parseFloat(el.dataset.scale || '1');
    const children = handleGroup.children;
    moveHandleTo(children[0], cx - r, cy);
    moveHandleTo(children[1], cx + r, cy);
    moveHandleTo(children[2], cx, cy - r);
    moveHandleTo(children[3], cx, cy + r);
  } else if (type === 'marker') {
    const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
    const rx = MARKER_BASE_RX * parseFloat(el.dataset.scale || '1');
    const children = handleGroup.children;
    moveHandleTo(children[0], cx - rx, cy);
    moveHandleTo(children[1], cx + rx, cy);
  } else if (type === 'vision') {
    const pts = visionWorldPoints(el);
    const children = handleGroup.children;
    moveHandleTo(children[0], pts.topRight.x, pts.topRight.y);
    moveHandleTo(children[1], pts.botRight.x, pts.botRight.y);
    moveHandleTo(children[2], pts.baseMid.x, pts.baseMid.y);
    const rotG = children[3];
    if (rotG) {
      const rc = rotG.querySelector('circle');
      if (rc) { rc.setAttribute('cx', pts.topRight.x); rc.setAttribute('cy', pts.topRight.y - 15); }
    }
  } else if (type === 'freeform') {
    const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
    const scale = parseFloat(el.dataset.scale || '1');
    const rotDeg = parseFloat(el.dataset.rotation || '0');
    const children = handleGroup.children;
    if (el.dataset.ffMode === 'resize') {
      const { hw, hh } = freeformHalfExtents(el);
      const w = hw * scale, h = hh * scale;
      const pts = [
        rotatedPoint(cx, cy, -w, -h, rotDeg), rotatedPoint(cx, cy,  w, -h, rotDeg),
        rotatedPoint(cx, cy,  w,  h, rotDeg), rotatedPoint(cx, cy, -w,  h, rotDeg),
        rotatedPoint(cx, cy,  0, -h - 18, rotDeg),
      ];
      pts.forEach((p, i) => { if (children[i]) moveHandleTo(children[i], p.x, p.y); });
    } else {
      const rot = rotDeg * Math.PI / 180;
      const cosR = Math.cos(rot), sinR = Math.sin(rot);
      const deltas = JSON.parse(el.dataset.freeformPts || '[]');
      deltas.forEach((d, i) => {
        if (children[i]) {
          const wx = cx + (d.dx * scale * cosR - d.dy * scale * sinR);
          const wy = cy + (d.dx * scale * sinR + d.dy * scale * cosR);
          moveHandleTo(children[i], wx, wy);
        }
      });
    }
  } else if (type === 'motion') {
    const trail = el.querySelector('.motion-trail');
    if (trail) {
      const children = handleGroup.children;
      moveHandleTo(children[0], parseFloat(trail.getAttribute('x1')), parseFloat(trail.getAttribute('y1')));
      moveHandleTo(children[1], parseFloat(trail.getAttribute('x2')), parseFloat(trail.getAttribute('y2')));
    }
  } else if (type === 'tag') {
    const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
    moveHandleTo(handleGroup.children[0], cx, cy);
  }
}

function handleDown(e) {
  e.stopPropagation(); e.preventDefault();
  S.setEndpointDragging(e.currentTarget.dataset.handle);
  S.setIsDragging(true);
  S.setDragMoved(false);
}

function onEndpointDrag(e) {
  if (!S.endpointDragging || !S.selectedEl) return;
  e.preventDefault();
  S.setDragMoved(true);
  const pt = S.getSVGPoint(e);
  const el = S.selectedEl;
  const t = el.dataset.type;

  if (t === 'arrow') {
    onArrowEndpointDrag(el, pt);
  } else if (t === 'spotlight') {
    onSpotlightHandleDrag(el, pt);
  } else if (t === 'zoom') {
    onZoomHandleDrag(el, pt);
  } else if (t === 'marker') {
    onMarkerHandleDrag(el, pt);
  } else if (t === 'vision') {
    onVisionHandleDrag(el, pt);
  } else if (t === 'freeform') {
    onFreeformHandleDrag(el, pt);
  } else if (t === 'motion') {
    onMotionEndpointDrag(el, pt);
  } else if (t === 'tag') {
    onTagHandleDrag(el, pt);
  } else if (t.startsWith('shadow') || t === 'textbox' || t === 'headline' || t === 'pair' || t === 'image') {
    onZoneHandleDrag(el, pt);
  } else if (t === 'small-goal') {
    onSmallGoalHandleDrag(el, pt);
  } else if (t === 'ladder') {
    onLadderHandleDrag(el, pt);
  } else if (t === 'pole' || t === 'hoop' || t === 'mannequin') {
    onEquipHandleDrag(el, pt);
  }
}

function onArrowEndpointDrag(el, pt) {
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const dx1 = parseFloat(el.dataset.dx1), dy1 = parseFloat(el.dataset.dy1);
  const dx2 = parseFloat(el.dataset.dx2), dy2 = parseFloat(el.dataset.dy2);

  if (S.endpointDragging === 'curve') {
    // Drag curve handle — project mouse onto perpendicular to compute curvature
    let ax1 = cx + dx1, ay1 = cy + dy1;
    let ax2 = cx + dx2, ay2 = cy + dy2;
    const midX = (ax1 + ax2) / 2, midY = (ay1 + ay2) / 2;
    let perpX = -(ay2 - ay1), perpY = ax2 - ax1;
    const len = Math.sqrt(perpX * perpX + perpY * perpY);
    if (len > 1) {
      perpX /= len; perpY /= len;
      const k = (pt.x - midX) * perpX + (pt.y - midY) * perpY;
      el.dataset.curve = String(k);
      // Sync curvature slider if visible
      const slider = document.getElementById('arrow-curve-slider');
      if (slider) slider.value = Math.max(-150, Math.min(150, k));
      const valSpan = document.getElementById('arrow-curve-val');
      if (valSpan) valSpan.textContent = Math.round(k);
    }
    updateArrowVisual(el);
    updateHandlePositions(el);
    return;
  }

  let ax1 = cx + dx1, ay1 = cy + dy1;
  let ax2 = cx + dx2, ay2 = cy + dy2;

  if (S.endpointDragging === 'start') { ax1 = pt.x; ay1 = pt.y; }
  else { ax2 = pt.x; ay2 = pt.y; }

  const ncx = (ax1 + ax2) / 2, ncy = (ay1 + ay2) / 2;
  el.dataset.cx = ncx; el.dataset.cy = ncy;
  el.dataset.dx1 = ax1 - ncx; el.dataset.dy1 = ay1 - ncy;
  el.dataset.dx2 = ax2 - ncx; el.dataset.dy2 = ay2 - ncy;
  el.dataset.scale = '1'; el.dataset.rotation = '0';

  updateArrowVisual(el);
  updateHandlePositions(el);
}

function onSpotlightHandleDrag(el, pt) {
  const cx = parseFloat(el.dataset.cx);
  const newRx = Math.max(12, Math.abs(pt.x - cx));   // min radius 12
  el.dataset.rx = newRx;
  // Keep ry proportional — marker circle ratio (9/28 ≈ 0.32), so a resized
  // Highlight keeps the same perspective look as Chain / Unit
  el.dataset.ry = Math.max(3, newRx * 9 / 28);
  applyTransform(el);
  updateHandlePositions(el);
}

function onZoomHandleDrag(el, pt) {
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const sc = parseFloat(el.dataset.scale || '1');
  // Any rim handle resizes: use the raw distance so grabbing top or side feels
  // the same. Clamped to the panel slider's range so the two stay in step.
  const dist = Math.hypot(pt.x - cx, pt.y - cy) / sc;
  el.dataset.r = Math.max(30, Math.min(200, dist));
  applyTransform(el);
  updateHandlePositions(el);
  const slider = document.querySelector('#zoom-edit-section input[type="range"][max="200"]');
  const out = document.getElementById('zoom-size-val');
  if (slider) slider.value = el.dataset.r;
  if (out) out.textContent = Math.round(parseFloat(el.dataset.r)) + 'px';
}

function onMarkerHandleDrag(el, pt) {
  const cx = parseFloat(el.dataset.cx);
  const dist = Math.abs(pt.x - cx);
  // Scale = dist / base radius. Clamp to the same range as the Size slider
  // so panel + handle stay in sync (50% – 220%).
  const newScale = Math.max(0.5, Math.min(2.2, dist / MARKER_BASE_RX));
  el.dataset.scale = String(newScale);
  applyTransform(el);
  // Sync the Size slider in the right panel
  const slider = document.getElementById('size-slider');
  if (slider) slider.value = Math.round(newScale * 100);
  const valSpan = document.getElementById('size-val');
  if (valSpan) valSpan.textContent = newScale.toFixed(1) + '×';
  updateHandlePositions(el);
}

function onVisionHandleDrag(el, pt) {
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const rot = parseFloat(el.dataset.rotation || '0');
  const scale = parseFloat(el.dataset.scale || '1');
  const h = S.endpointDragging;

  if (h === 'rotate') {
    // Rotate based on angle from apex to mouse
    const angle = Math.atan2(pt.y - cy, pt.x - cx) * 180 / Math.PI;
    const len = parseFloat(el.dataset.visionLength || '80');
    const spread = parseFloat(el.dataset.visionSpread || '35');
    // The top-right corner is at local angle atan2(-spread, len)
    const baseAngle = Math.atan2(-spread, len) * 180 / Math.PI;
    let newRot = angle - baseAngle;
    newRot = ((newRot % 360) + 360) % 360;
    el.dataset.rotation = newRot;
    document.getElementById('rot-slider').value = Math.round(newRot);
    document.getElementById('rot-val').textContent = Math.round(newRot) + '°';
  } else {
    // Convert mouse to local (un-rotated) coords relative to apex
    const r = -rot * Math.PI / 180;
    const dx = pt.x - cx, dy = pt.y - cy;
    const lx = (dx * Math.cos(r) - dy * Math.sin(r)) / scale;
    const ly = (dx * Math.sin(r) + dy * Math.cos(r)) / scale;

    if (h === 'vision-base') {
      // Drag base midpoint: change length only
      el.dataset.visionLength = Math.max(20, lx);
    } else if (h === 'vision-tr') {
      // Drag top-right vertex: change both length and spread
      el.dataset.visionLength = Math.max(20, lx);
      el.dataset.visionSpread = Math.max(8, Math.abs(ly));
    } else if (h === 'vision-br') {
      // Drag bottom-right vertex: change both length and spread
      el.dataset.visionLength = Math.max(20, lx);
      el.dataset.visionSpread = Math.max(8, Math.abs(ly));
    }
  }

  applyTransform(el);
  updateHandlePositions(el);
}

function onFreeformHandleDrag(el, pt) {
  const h = S.endpointDragging;
  if (!h) return;

  // ── Resize mode: rotate, or scale the whole zone from a corner ──
  if (h === 'rotate') {
    const cx0 = parseFloat(el.dataset.cx), cy0 = parseFloat(el.dataset.cy);
    let deg = (Math.atan2(pt.y - cy0, pt.x - cx0) * 180 / Math.PI) + 90;
    if (deg < 0) deg += 360;
    el.dataset.rotation = deg;
    applyTransform(el);
    updateHandlePositions(el);
    return;
  }
  if (h.startsWith('ffbox-')) {
    const cx0 = parseFloat(el.dataset.cx), cy0 = parseFloat(el.dataset.cy);
    // Un-rotate the cursor into the zone's local frame, then scale uniformly by
    // whichever axis the drag stretched most so it tracks the corner naturally.
    const r = -parseFloat(el.dataset.rotation || '0') * Math.PI / 180;
    const lx = (pt.x - cx0) * Math.cos(r) - (pt.y - cy0) * Math.sin(r);
    const ly = (pt.x - cx0) * Math.sin(r) + (pt.y - cy0) * Math.cos(r);
    const { hw, hh } = freeformHalfExtents(el);
    const s = Math.max(Math.abs(lx) / hw, Math.abs(ly) / hh);
    el.dataset.scale = Math.max(0.2, Math.min(6, s));
    applyTransform(el);
    updateHandlePositions(el);
    return;
  }

  if (!h.startsWith('freeform-')) return;
  const idx = parseInt(h.split('-')[1]);
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const scale = parseFloat(el.dataset.scale || '1');
  const rot = parseFloat(el.dataset.rotation || '0') * Math.PI / 180;
  const cosR = Math.cos(-rot), sinR = Math.sin(-rot);

  // Convert world point back to local delta
  const wx = pt.x - cx, wy = pt.y - cy;
  const ldx = (wx * cosR - wy * sinR) / scale;
  const ldy = (wx * sinR + wy * cosR) / scale;

  const deltas = JSON.parse(el.dataset.freeformPts || '[]');
  if (idx >= 0 && idx < deltas.length) {
    deltas[idx] = { dx: ldx, dy: ldy };
    el.dataset.freeformPts = JSON.stringify(deltas);
    applyTransform(el);
    updateHandlePositions(el);
  }
}

function onMotionEndpointDrag(el, pt) {
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const dx1 = parseFloat(el.dataset.dx1), dy1 = parseFloat(el.dataset.dy1);
  const dx2 = parseFloat(el.dataset.dx2), dy2 = parseFloat(el.dataset.dy2);

  let ax1 = cx + dx1, ay1 = cy + dy1;
  let ax2 = cx + dx2, ay2 = cy + dy2;

  if (S.endpointDragging === 'start') { ax1 = pt.x; ay1 = pt.y; }
  else { ax2 = pt.x; ay2 = pt.y; }

  const ncx = (ax1 + ax2) / 2, ncy = (ay1 + ay2) / 2;
  el.dataset.cx = ncx; el.dataset.cy = ncy;
  el.dataset.dx1 = ax1 - ncx; el.dataset.dy1 = ay1 - ncy;
  el.dataset.dx2 = ax2 - ncx; el.dataset.dy2 = ay2 - ncy;
  el.dataset.scale = '1'; el.dataset.rotation = '0';

  if (_updateMotionFn) _updateMotionFn(el);
  updateHandlePositions(el);
}

function getTextBoxMinSize(el) {
  if (el.dataset.type !== 'textbox') return { minHW: 10, minHH: 10 };
  const fontSize = parseFloat(el.dataset.textSize || '14');
  const content = el.dataset.textContent || '';
  const lines = content.split('\n');
  const lineH = fontSize * 1.35;
  const minHH = Math.max(10, (lines.length * lineH) / 2 + 6);

  // Measure longest word to get min width
  const ns = 'http://www.w3.org/2000/svg';
  const measure = document.createElementNS(ns, 'text');
  measure.setAttribute('font-family', 'Poppins, sans-serif');
  measure.setAttribute('font-size', fontSize);
  measure.setAttribute('font-weight', '400');
  measure.style.visibility = 'hidden';
  S.svg.appendChild(measure);
  let maxWordW = 20;
  for (const line of lines) {
    for (const word of line.split(/\s+/)) {
      if (!word) continue;
      measure.textContent = word;
      maxWordW = Math.max(maxWordW, measure.getComputedTextLength());
    }
  }
  measure.remove();
  const minHW = maxWordW / 2 + 12; // padding
  return { minHW, minHH };
}

function onZoneHandleDrag(el, pt) {
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  let hw = parseFloat(el.dataset.hw || '30');
  let hh = parseFloat(el.dataset.hh || '20');
  let rot = parseFloat(el.dataset.rotation || '0');
  const h = S.endpointDragging;
  const defaultMin = 10;

  // For textbox, compute minimum from text content
  const isText = el.dataset.type === 'textbox';
  const { minHW, minHH } = isText ? getTextBoxMinSize(el) : { minHW: defaultMin, minHH: defaultMin };

  if (h === 'rotate') {
    // Pair rotation is driven by player positions, skip manual rotation
    if (el.dataset.type === 'pair') return;
    const angle = Math.atan2(pt.y - cy, pt.x - cx) * 180 / Math.PI;
    const baseAngle = Math.atan2(-hh, hw) * 180 / Math.PI;
    rot = angle - baseAngle;
    rot = ((rot % 360) + 360) % 360;
    el.dataset.rotation = rot;
  } else if (h.startsWith('corner')) {
    const r = -rot * Math.PI / 180;
    const lx = (pt.x - cx) * Math.cos(r) - (pt.y - cy) * Math.sin(r);
    const ly = (pt.x - cx) * Math.sin(r) + (pt.y - cy) * Math.cos(r);
    hw = Math.max(minHW, Math.abs(lx));
    hh = Math.max(minHH, Math.abs(ly));
  } else if (h === 'side-l' || h === 'side-r') {
    const r = -rot * Math.PI / 180;
    const lx = (pt.x - cx) * Math.cos(r) - (pt.y - cy) * Math.sin(r);
    // Anchor the opposite edge
    if (h === 'side-r') {
      const leftEdge = -hw; // fixed left edge in local coords
      const newHW = Math.max(minHW, (lx - leftEdge) / 2);
      const newCenterLocal = leftEdge + newHW;
      // Convert local offset back to world coords
      const rr = rot * Math.PI / 180;
      el.dataset.cx = cx + newCenterLocal * Math.cos(rr);
      el.dataset.cy = cy + newCenterLocal * Math.sin(rr);
      hw = newHW;
    } else {
      const rightEdge = hw; // fixed right edge in local coords
      const newHW = Math.max(minHW, (rightEdge - lx) / 2);
      const newCenterLocal = rightEdge - newHW;
      const rr = rot * Math.PI / 180;
      el.dataset.cx = cx + newCenterLocal * Math.cos(rr);
      el.dataset.cy = cy + newCenterLocal * Math.sin(rr);
      hw = newHW;
    }
  } else if (h === 'side-t' || h === 'side-b') {
    const r = -rot * Math.PI / 180;
    const ly = (pt.x - cx) * Math.sin(r) + (pt.y - cy) * Math.cos(r);
    // Anchor the opposite edge
    if (h === 'side-b') {
      const topEdge = -hh;
      const newHH = Math.max(minHH, (ly - topEdge) / 2);
      const newCenterLocal = topEdge + newHH;
      const rr = rot * Math.PI / 180;
      el.dataset.cx = cx + newCenterLocal * -Math.sin(rr);
      el.dataset.cy = cy + newCenterLocal * Math.cos(rr);
      hh = newHH;
    } else {
      const botEdge = hh;
      const newHH = Math.max(minHH, (botEdge - ly) / 2);
      const newCenterLocal = botEdge - newHH;
      const rr = rot * Math.PI / 180;
      el.dataset.cx = cx + newCenterLocal * -Math.sin(rr);
      el.dataset.cy = cy + newCenterLocal * Math.cos(rr);
      hh = newHH;
    }
  }

  el.dataset.hw = hw; el.dataset.hh = hh;
  el.dataset.scale = '1';

  // For pair elements, back-calculate padding offsets so updatePair preserves manual resize
  if (el.dataset.type === 'pair') {
    const dist = parseFloat(el.dataset.pairDist || '0');
    el.dataset.pairPadX = Math.max(10, hw - dist / 2);
    el.dataset.pairPadY = Math.max(10, hh);
  }

  applyTransform(el);
  updateHandlePositions(el);
}

// ─── Drag ─────────────────────────────────────────────────────────────────────
export function makeDraggable(el) {
  el.addEventListener('mousedown', startDrag);
  el.addEventListener('touchstart', startDrag, { passive: false });
}

// ─── Group drag by the selected AREA ────────────────────────────────────────
// When several elements are selected, let the user grab anywhere inside the
// selection (even empty canvas between elements) and drag the whole group —
// rather than only being able to grab one element, or starting a fresh marquee.
// Works in every mode because it hangs off the same shared select/drag machinery.
const SELECTION_DRAG_PAD = 46;   // pad the centre-bounds so edges feel grabbable

export function getSelectionBounds() {
  if (S.selectedEls.size < 2) return null;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const el of S.selectedEls) {
    const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
    if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;
    x1 = Math.min(x1, cx); y1 = Math.min(y1, cy);
    x2 = Math.max(x2, cx); y2 = Math.max(y2, cy);
  }
  if (x1 === Infinity) return null;
  return { x1: x1 - SELECTION_DRAG_PAD, y1: y1 - SELECTION_DRAG_PAD,
           x2: x2 + SELECTION_DRAG_PAD, y2: y2 + SELECTION_DRAG_PAD };
}

export function isPointInSelectionBounds(pt) {
  const b = getSelectionBounds();
  return !!b && pt.x >= b.x1 && pt.x <= b.x2 && pt.y >= b.y1 && pt.y <= b.y2;
}

// Begin dragging the whole multi-selection from an arbitrary point (e.g. empty
// canvas inside the selection). Reuses the same _dragOffsets/onDrag path as a
// grab on one of the selected elements.
export function beginGroupDrag(e) {
  if (S.selectedEls.size < 2) return false;
  S.setDragSvg((e.currentTarget && e.currentTarget.ownerSVGElement) || S.svg);
  const pt = S.getSVGPoint(e);
  _dragOffsets.clear();
  for (const el of S.selectedEls) {
    _dragOffsets.set(el, { dx: pt.x - parseFloat(el.dataset.cx), dy: pt.y - parseFloat(el.dataset.cy) });
  }
  if (!S.selectedEl || !S.selectedEls.has(S.selectedEl)) S.setSelectedEl([...S.selectedEls][0]);
  S.setIsDragging(true);
  S.setDragMoved(false);
  S.pushUndo();
  return true;
}

function startDrag(e) {
  if (S.tool !== 'select') return;
  // Don't start whole-element drag if clicking a handle
  if (e.target.dataset?.handle) return;
  e.stopPropagation(); e.preventDefault();
  const target = e.currentTarget;
  // Detect which SVG this element belongs to (main pitch or mini-pitch)
  const ownerSvg = target.ownerSVGElement || S.svg;
  S.setDragSvg(ownerSvg);
  const pt = S.getSVGPoint(e);
  const additive = e.ctrlKey || e.metaKey;

  // If target is already in multi-selection, start multi-drag without re-selecting
  if (S.selectedEls.has(target) && S.selectedEls.size > 1) {
    // Compute offsets for all selected elements
    _dragOffsets.clear();
    for (const el of S.selectedEls) {
      _dragOffsets.set(el, {
        dx: pt.x - parseFloat(el.dataset.cx),
        dy: pt.y - parseFloat(el.dataset.cy)
      });
    }
    S.setSelectedEl(target);
    S.setIsDragging(true);
    S.setDragMoved(false);
    S.pushUndo();
    return;
  }

  S.setDragOffX(pt.x - parseFloat(target.dataset.cx));
  S.setDragOffY(pt.y - parseFloat(target.dataset.cy));
  S.setIsDragging(true);
  S.setDragMoved(false);
  S.pushUndo();

  // _fromDown so the echo click that follows this mousedown doesn't toggle an
  // additively-selected element back off (breaks Ctrl/Cmd+click multi-select).
  select(target, { additive, _fromDown: true });

  // Compute offsets for all selected elements (for multi-drag)
  _dragOffsets.clear();
  for (const el of S.selectedEls) {
    _dragOffsets.set(el, {
      dx: pt.x - parseFloat(el.dataset.cx),
      dy: pt.y - parseFloat(el.dataset.cy)
    });
  }
}

function onDrag(e) {
  if (!S.isDragging || !S.selectedEl) return;
  // If endpoint dragging, use that handler instead
  if (S.endpointDragging) { onEndpointDrag(e); return; }
  e.preventDefault();
  S.setDragMoved(true);
  const pt = S.getSVGPoint(e);

  // Multi-drag: move all selected elements
  if (S.selectedEls.size > 1 && _dragOffsets.size > 0) {
    for (const el of S.selectedEls) {
      const off = _dragOffsets.get(el);
      if (off) moveElement(el, pt.x - off.dx, pt.y - off.dy);
    }
    // Update handles for the primary selected element
    removeHandles();
  } else {
    moveElement(S.selectedEl, pt.x - S.dragOffX, pt.y - S.dragOffY);
    // Update handles if dragging the whole element
    const dt = S.selectedEl.dataset.type;
    if (dt === 'arrow' || dt?.startsWith('shadow') || dt === 'textbox' || dt === 'spotlight' || dt === 'vision' || dt === 'pair') updateHandlePositions(S.selectedEl);
  }
  // Update player links after any drag
  if (_updateAllLinksFn) _updateAllLinksFn();
}

let _onDragEndFn = null;
export function registerDragEnd(fn) { _onDragEndFn = fn; }

function stopDrag() {
  if (S.isDragging && S.dragMoved && S.selectedEl && _onDragEndFn) {
    _onDragEndFn(S.selectedEl);
  }
  S.setIsDragging(false);
  S.setEndpointDragging(null);
  S.setDragSvg(null);
  if (S.dragMoved) setTimeout(() => { S.setDragMoved(false); }, 0);
}

// ─── Multi-select UI ─────────────────────────────────────────────────────────
function _updateMultiSelectUI() {
  const count = S.selectedEls.size;
  if (count <= 1) return;

  // Collect types
  const types = new Set();
  for (const el of S.selectedEls) types.add(el.dataset.type);

  // Hide all individual edit sections
  const sections = ['player-edit-section', 'referee-edit-section', 'arrow-edit-section',
    'zone-edit-section', 'textbox-edit-section', 'headline-edit-section', 'image-edit-section',
    'spotlight-edit-section', 'vision-edit-section', 'tag-edit-section', 'link-edit-section', 'marker-edit-section', 'nz-edit-section'];
  for (const id of sections) {
    const sec = document.getElementById(id);
    if (sec) sec.style.display = 'none';
  }
  document.getElementById('rotation-section').style.display = 'none';

  switchTab('element');
  document.getElementById('del-section').style.display = '';
  document.getElementById('layer-controls-inline').style.display = 'none';
  { const c = document.getElementById('layer-controls-caption'); if (c) c.style.display = 'none'; }

  // Remove handles (no individual element handles in multi-select)
  removeHandles();

  // Info label
  const typeSummary = types.size === 1 ? [...types][0] + 's' : 'elements';
  S.selInfo.innerHTML = `<strong>${count} ${typeSummary} selected</strong><br><span style="font-size:10px;color:var(--text-muted)">Drag to move · Ctrl+click to toggle</span>`;

  // Mobile context bar
  if (window.innerWidth <= 768) {
    const ctxBar = document.getElementById('mobile-context-bar');
    if (ctxBar) {
      document.getElementById('ctx-label').textContent = `${count} ${typeSummary}`;
      ctxBar.classList.add('show');
    }
  }

  // Show/hide multi-select section
  let multiSec = document.getElementById('multi-select-section');
  if (!multiSec) _createMultiSelectSection();
  multiSec = document.getElementById('multi-select-section');
  if (multiSec) multiSec.style.display = '';

  // Show size slider only if all selected elements support size
  const allSupportSize = [...S.selectedEls].every(el => {
    const t = el.dataset.type;
    return t !== 'arrow' && !t?.startsWith('shadow') && t !== 'textbox' && t !== 'headline' && t !== 'tag';
  });
  document.getElementById('size-section').style.display = allSupportSize ? '' : 'none';
  if (allSupportSize) {
    // Show average size
    const sizes = [...S.selectedEls].map(el => parseFloat(el.dataset.scale || '1') * 100);
    const avg = sizes.reduce((a, b) => a + b, 0) / sizes.length;
    document.getElementById('size-slider').value = avg;
    document.getElementById('size-val').textContent = (avg / 100).toFixed(1) + '×';
  }

  // Show player-specific multi-edit if all are players
  relocateSizeSection(types.size === 1 && types.has('player'));
  if (types.size === 1 && types.has('player')) {
    const playerSec = document.getElementById('player-edit-section');
    if (playerSec) {
      playerSec.style.display = '';
      // Clear individual fields — they apply to all
      document.getElementById('number-input').value = '';
      document.getElementById('number-input').placeholder = 'mixed';
      document.getElementById('name-input').value = '';
      document.getElementById('name-input').placeholder = 'mixed';
    }
  }

  // Show marker-specific multi-edit if all are markers (connected chain)
  if (types.size === 1 && types.has('marker')) {
    const markerSec = document.getElementById('marker-edit-section');
    if (markerSec) {
      markerSec.style.display = '';
      // Clear name field — it doesn't apply in bulk
      document.getElementById('marker-name-input').value = '';
      document.getElementById('marker-name-input').placeholder = `${count} markers`;
      // Show first marker's opacity as reference
      const firstMarker = [...S.selectedEls][0];
      const op = firstMarker?.dataset.markerOpacity || '1';
      document.getElementById('marker-opacity-slider').value = op;
      document.getElementById('marker-opacity-val').textContent = Math.round(op * 100) + '%';
    }
  }
}

function _createMultiSelectSection() {
  // The multi-select section is just a visual indicator — the real controls
  // are reused from existing sections (size, delete, player color via team color dots)
  // Nothing extra needed since we reuse the existing size slider and delete button
}

// ─── Marquee Selection ──────────────────────────────────────────────────────
export function startMarquee(e) {
  if (S.tool !== 'select') return;
  const pt = S.getSVGPoint(e);
  _marqueeOrigin = { x: pt.x, y: pt.y };

  const ns = 'http://www.w3.org/2000/svg';
  _marquee = document.createElementNS(ns, 'rect');
  _marquee.setAttribute('class', 'marquee-rect');
  _marquee.setAttribute('x', pt.x);
  _marquee.setAttribute('y', pt.y);
  _marquee.setAttribute('width', 0);
  _marquee.setAttribute('height', 0);
  _marquee.setAttribute('fill', 'rgba(79,156,249,0.1)');
  _marquee.setAttribute('stroke', 'rgba(79,156,249,0.6)');
  _marquee.setAttribute('stroke-width', '1');
  _marquee.setAttribute('stroke-dasharray', '4,3');
  _marquee.setAttribute('pointer-events', 'none');
  S.svg.appendChild(_marquee);
}

export function updateMarquee(e) {
  if (!_marquee || !_marqueeOrigin) return;
  const pt = S.getSVGPoint(e);
  const x = Math.min(_marqueeOrigin.x, pt.x);
  const y = Math.min(_marqueeOrigin.y, pt.y);
  const w = Math.abs(pt.x - _marqueeOrigin.x);
  const h = Math.abs(pt.y - _marqueeOrigin.y);
  _marquee.setAttribute('x', x);
  _marquee.setAttribute('y', y);
  _marquee.setAttribute('width', w);
  _marquee.setAttribute('height', h);
}

export function cleanupMarquee() {
  if (_marquee) { _marquee.remove(); _marquee = null; }
  _marqueeOrigin = null;
}

export function endMarquee(e) {
  if (!_marquee || !_marqueeOrigin) { cleanupMarquee(); return; }
  const pt = S.getSVGPoint(e);
  const x1 = Math.min(_marqueeOrigin.x, pt.x);
  const y1 = Math.min(_marqueeOrigin.y, pt.y);
  const x2 = Math.max(_marqueeOrigin.x, pt.x);
  const y2 = Math.max(_marqueeOrigin.y, pt.y);

  _marquee.remove();
  _marquee = null;
  _marqueeOrigin = null;

  // Don't select if marquee is too small (probably a click)
  if (x2 - x1 < 5 && y2 - y1 < 5) return;

  // Find all elements whose center falls inside the marquee
  const additive = e.ctrlKey || e.metaKey;
  if (!additive) {
    // Clear previous selection
    for (const el of S.selectedEls) deselectVisual(el);
    S.clearSelectedEls();
    if (S.selectedEl) { deselectVisual(S.selectedEl); S.setSelectedEl(null); }
  }

  const layers = [S.playersLayer, S.objectsLayer];
  for (const layer of layers) {
    for (const el of layer.children) {
      if (!el.dataset?.type) continue;
      const cx = parseFloat(el.dataset.cx);
      const cy = parseFloat(el.dataset.cy);
      if (cx >= x1 && cx <= x2 && cy >= y1 && cy <= y2) {
        // Add visual highlight without opening panel
        _applySelectHighlight(el);
        S.addSelectedEl(el);
        S.setSelectedEl(el);
      }
    }
  }

  if (S.selectedEls.size === 1) {
    // Single element selected — show normal panel
    const el = [...S.selectedEls][0];
    select(el);
  } else if (S.selectedEls.size > 1) {
    _updateMultiSelectUI();
  }
}

function _applySelectHighlight(el) {
  const type = el.dataset.type;
  if (type === 'player' || type === 'referee' || type === 'ball' || type === 'cone') {
    el.querySelector('circle:not(.hit-area):not(.player-shadow),polygon')?.setAttribute('stroke-width', '3');
    if (type === 'player' || type === 'referee') el.querySelector('circle:not(.hit-area):not(.player-shadow)')?.setAttribute('stroke', 'rgba(79,156,249,0.8)');
  }
  if (type === 'arrow') {
    const w = arrowWidthOf(el);
    el.querySelector('.arrow-line')?.setAttribute('stroke-width', w + 1.5);
  }
  if (type?.startsWith('shadow')) {
    const shape = el.querySelector('rect,ellipse');
    if (shape) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = shape.getAttribute('stroke');
      shape.setAttribute('stroke', 'rgba(79,156,249,0.9)');
    }
  }
  if (type === 'spotlight') {
    const ring = el.querySelector('.spotlight-ring') || el.querySelector('ellipse:not(.spotlight-glow)');
    if (ring) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = ring.getAttribute('stroke');
      ring.setAttribute('stroke', 'rgba(79,156,249,0.9)');
    }
  }
  if (type === 'textbox') {
    const bg = el.querySelector('.textbox-bg');
    if (bg) { bg.setAttribute('stroke', 'rgba(79,156,249,0.8)'); bg.setAttribute('stroke-width', '1.5'); }
  }
  if (type === 'headline') {
    const bg = el.querySelector('.headline-bg');
    if (bg) { bg.setAttribute('stroke', 'rgba(79,156,249,0.8)'); bg.setAttribute('stroke-width', '1.5'); }
  }
  if (type === 'freeform') {
    const shape = el.querySelector('.freeform-shape');
    if (shape) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = shape.getAttribute('stroke');
      shape.setAttribute('stroke', 'rgba(79,156,249,0.9)');
    }
  }
  if (type === 'motion') {
    const trail = el.querySelector('.motion-trail');
    if (trail) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = trail.getAttribute('stroke');
      trail.setAttribute('stroke', 'rgba(79,156,249,0.9)');
      trail.setAttribute('opacity', '1');
    }
  }
  if (type === 'tag') {
    const tagLine = el.querySelector('.tag-line');
    if (tagLine) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = tagLine.getAttribute('stroke');
      tagLine.setAttribute('stroke', 'rgba(79,156,249,0.9)');
    }
    const tagDot = el.querySelector('.tag-dot');
    if (tagDot) {
      if (!el.dataset.savedDotFill) el.dataset.savedDotFill = tagDot.getAttribute('fill');
      tagDot.setAttribute('fill', 'rgba(79,156,249,0.9)');
    }
  }
  if (type === 'vision') {
    const shape = el.querySelector('.vision-shape');
    if (shape) {
      if (!el.dataset.savedStroke) el.dataset.savedStroke = shape.getAttribute('stroke') || 'none';
      if (!el.dataset.savedStrokeWidth) el.dataset.savedStrokeWidth = shape.getAttribute('stroke-width') || '1';
      shape.setAttribute('stroke', 'rgba(255,255,255,0.6)');
      shape.setAttribute('stroke-width', '1.5');
      shape.setAttribute('stroke-dasharray', '4,3');
    }
  }
}

// ─── Helper for multi-select property editing ─────────────────────────────────
export function forEachSelected(type, fn) {
  for (const el of S.selectedEls) {
    if (!type || el.dataset.type === type) fn(el);
  }
}

// ─── Bind drag events (document-level so dragging works on both main + mini SVGs) ──
document.addEventListener('mousemove', onDrag);
document.addEventListener('touchmove', onDrag, { passive: false });
document.addEventListener('mouseup', stopDrag);
document.addEventListener('touchend', stopDrag);
