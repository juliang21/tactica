// ─── Pitch Zoom & Pan ───────────────────────────────────────────────────────
// Extracted from app.js — controls pitch zoom level via buttons and Ctrl/Cmd+
// scroll, and panning via two-finger scroll, middle-drag or space+drag.
//
// Why pan exists: zoom is a CSS scale() about `center center` inside
// #canvas-wrap, which is overflow:hidden. Past 100% the pitch grows out of a
// box that clips it, and a coach reported exactly what that costs — "in the
// animation mode i cant move the camera so i cant do my tactics properly
// because the players down cant be moved". At 200% on a 1280x720 window, 118px
// of the pitch's bottom edge sat outside the clip with no way to reach it.
//
// Animation mode makes it bite sooner: #motion-controls is a sibling of the
// pitch inside the centred wrap, so the step bar takes height off the pitch and
// takes more as steps are added.
//
// NOTE: `overflow: auto` on the wrap does NOT solve this, which is the obvious
// thing to reach for. A CSS transform doesn't expand the scroll box — the wrap
// measures scrollHeight === clientHeight no matter how far you zoom in. It has
// to be a real translate.

let _zoomLevel = 1;
let _panX = 0;
let _panY = 0;
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 2.5;
const ZOOM_STEP = 0.1;
// Pinch: scale = exp(-deltaY * PINCH_K), the ratio the browser encoded.
// PINCH_LIM is the delta worth exactly one ZOOM_STEP, so a mouse wheel notch
// (which arrives far above it) is clamped down to a single clean step.
const PINCH_K = 0.01;
const PINCH_LIM = Math.log(1 + ZOOM_STEP) / PINCH_K;

const wrapEl = () => document.getElementById('canvas-wrap');
const pitchEl = () => document.getElementById('pitch-container');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// You may pan exactly far enough to reveal what is currently hidden, and no
// further. So the pitch can never be dragged off into empty space, and when
// nothing is cut off there is nothing to pan — a plain two-finger scroll over
// a fully visible pitch does nothing and is left for the page, as before.
//
// Stated as "how far does each edge lie outside the viewport" rather than as
// overflow-from-centre, because the pitch is not centred in the wrap: the wrap
// is padded 64px at the top against 20px at the bottom. Measuring from the
// centre granted that 44px difference as slack and let the pitch drift at 100%
// zoom with nothing hidden to go and look at.
//
// This is also what covers the animation case. #motion-controls takes height
// off the pitch, so it can be cut off at the bottom with no overflow of its
// own — hidden is hidden, whatever caused it.
function clampPan() {
  const wrap = wrapEl(), pitch = pitchEl();
  if (!wrap || !pitch) return;
  const w = wrap.getBoundingClientRect();
  const p = pitch.getBoundingClientRect();   // already includes the scale
  if (!p.width || !p.height) return;
  // Edges with the current pan removed, or the limits drift as we pan.
  const top = p.top - _panY, bottom = p.bottom - _panY;
  const left = p.left - _panX, right = p.right - _panX;
  const outTop = Math.max(0, w.top - top);          // hidden above
  const outBottom = Math.max(0, bottom - w.bottom); // hidden below
  const outLeft = Math.max(0, w.left - left);
  const outRight = Math.max(0, right - w.right);
  // Panning down reveals what is hidden above, and vice versa.
  _panY = clamp(_panY, -outBottom, outTop);
  _panX = clamp(_panX, -outRight, outLeft);
}

function applyZoom() {
  const container = pitchEl();
  if (!container) return;
  // translate BEFORE scale: the offsets stay in unscaled page pixels, so a
  // drag of N px moves the pitch N px whatever the zoom.
  container.style.transform = `translate(${_panX}px, ${_panY}px) scale(${_zoomLevel})`;
  container.style.transformOrigin = 'center center';
  clampPan();
  container.style.transform = `translate(${_panX}px, ${_panY}px) scale(${_zoomLevel})`;
  // The readout is an editable field; leave it alone while it has focus or we
  // would overwrite what is being typed on every pan frame.
  const lvl = document.getElementById('zoom-level');
  if (lvl && document.activeElement !== lvl) lvl.value = Math.round(_zoomLevel * 100) + '%';
  // Zoom is a CSS transform, which ResizeObserver doesn't fire on — re-pin the
  // watermark so it tracks the scaled image corner.
  if (typeof window._syncWatermarkPos === 'function') window._syncWatermarkPos();
}

export function zoomIn() {
  _zoomLevel = Math.min(ZOOM_MAX, _zoomLevel + ZOOM_STEP);
  applyZoom();
}
window.zoomIn = zoomIn;

export function zoomOut() {
  _zoomLevel = Math.max(ZOOM_MIN, _zoomLevel - ZOOM_STEP);
  applyZoom();   // clampPan pulls the pan back in as the overflow shrinks
}
window.zoomOut = zoomOut;

// Set an exact level, for the editable readout. Returns what it settled on
// after clamping, so a caller can show the corrected value.
export function setZoom(level) {
  if (!Number.isFinite(level)) return _zoomLevel;
  _zoomLevel = clamp(level, ZOOM_MIN, ZOOM_MAX);
  applyZoom();
  return _zoomLevel;
}
window.setZoom = setZoom;

export function zoomReset() {
  _zoomLevel = 1;
  _panX = 0;
  _panY = 0;
  applyZoom();
}
window.zoomReset = zoomReset;

// Pan by a delta, returning whether anything actually moved — the wheel
// handler uses that to decide whether to swallow the event.
export function panBy(dx, dy) {
  const beforeX = _panX, beforeY = _panY;
  _panX += dx;
  _panY += dy;
  applyZoom();
  return _panX !== beforeX || _panY !== beforeY;
}
window.panBy = panBy;

export function resetPan() { _panX = 0; _panY = 0; applyZoom(); }
window.resetPan = resetPan;

// Exposed for verification; also handy from the console.
window.__pitchView = () => ({ zoom: _zoomLevel, panX: _panX, panY: _panY });

// ─── Input ──────────────────────────────────────────────────────────────────
const wrap = wrapEl();

// ─── The editable readout ───────────────────────────────────────────────────
// Clicking + eleven times to reach 210% is not a reasonable ask, so the
// percentage is a real input: click it, type a number, press Enter.
//
// It shows "145%" at rest but drops the sign on focus, so the whole value is
// selected and a coach can simply type over it without stepping around a
// trailing character. Out-of-range input is clamped rather than rejected —
// typing 400 gives 250%, the most there is, which is more useful than an
// error and tells them where the ceiling is.
const levelEl = document.getElementById('zoom-level');
if (levelEl) {
  const asTyped = () => String(Math.round(_zoomLevel * 100));
  const repaint = () => { levelEl.value = asTyped() + '%'; };

  levelEl.addEventListener('focus', () => {
    levelEl.value = asTyped();
    levelEl.select();
  });

  const commit = () => {
    const n = parseFloat(String(levelEl.value).replace(/[^0-9.\-]/g, ''));
    if (Number.isFinite(n)) setZoom(n / 100);
    repaint();                       // also restores the old value on junk
  };

  levelEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); commit(); levelEl.blur(); }
    else if (e.key === 'Escape') { e.preventDefault(); repaint(); levelEl.blur(); }
    // Arrows nudge by a step, the usual behaviour for a numeric field.
    else if (e.key === 'ArrowUp') { e.preventDefault(); zoomIn(); levelEl.value = asTyped(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); zoomOut(); levelEl.value = asTyped(); }
    e.stopPropagation();             // keep board shortcuts out of the field
  });

  levelEl.addEventListener('blur', commit);
}

// Ctrl/Cmd + wheel zooms; a plain wheel (or a trackpad two-finger swipe) pans.
// The wrap is overflow:hidden, so there is no native scroll here to compete
// with — but the event is only swallowed when the pitch actually moved, so a
// fully-visible pitch still behaves as before.
wrap?.addEventListener('wheel', (e) => {
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault();
    // Chrome and Safari now run the same model, so the same gesture does the
    // same thing in both. Safari hands us e.scale, a ratio; browsers size a
    // pinch's ctrl+wheel delta so that exp(-deltaY * PINCH_K) is that very
    // ratio. Multiplying by it is therefore the Safari path written for
    // Chrome, not an approximation of it — spread to double the distance and
    // the pitch doubles either way.
    //
    // Multiplicative also behaves the way zoom should: a step feels the same
    // size at 50% as at 200%, where the old additive step was a fifth of the
    // view at one end and a twentieth at the other.
    //
    // A mouse wheel is the odd one out. Its notch is a quantised ~100 (120 on
    // Windows, 3 "lines" in Firefox), and through this curve that would be
    // 2.7x per click. Clamping leaves real pinch deltas (~2-10) untouched
    // while turning any wheel notch into exactly one ZOOM_STEP.
    const px = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;   // lines -> px
    const dy = clamp(px, -PINCH_LIM, PINCH_LIM);
    _zoomLevel = clamp(_zoomLevel * Math.exp(-dy * PINCH_K), ZOOM_MIN, ZOOM_MAX);
    applyZoom();
    return;
  }
  if (panBy(-e.deltaX, -e.deltaY)) e.preventDefault();
}, { passive: false });

// Safari is the reason the handler above is not enough. Chrome and Firefox
// report a trackpad pinch as ctrl+wheel, but Safari fires its own
// non-standard gesturestart/gesturechange/gestureend and sends no wheel event
// at all — so on Safari the pinch never reached us and the pitch simply did
// not zoom, however the step was tuned.
//
// e.scale is cumulative since the gesture began, so anchoring to the zoom at
// gesturestart gives a true 1:1 pinch: spread to double the distance and the
// pitch doubles. Other browsers never fire these, so there is nothing to
// feature-detect and no double handling.
let _gestureBase = 1;
wrap?.addEventListener('gesturestart', (e) => {
  e.preventDefault();
  _gestureBase = _zoomLevel;
}, { passive: false });
wrap?.addEventListener('gesturechange', (e) => {
  e.preventDefault();
  _zoomLevel = clamp(_gestureBase * (e.scale || 1), ZOOM_MIN, ZOOM_MAX);
  applyZoom();
}, { passive: false });
wrap?.addEventListener('gestureend', (e) => { e.preventDefault(); }, { passive: false });

// Space-and-drag, the usual canvas idiom. Ignored while typing, or the space
// in a drill name would arm a pan.
let _spaceDown = false;
const isTyping = (t) => !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' ||
  t.tagName === 'SELECT' || t.isContentEditable);

document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || isTyping(e.target) || _spaceDown) return;
  _spaceDown = true;
  if (wrap) wrap.style.cursor = 'grab';
});
document.addEventListener('keyup', (e) => {
  if (e.code !== 'Space') return;
  _spaceDown = false;
  if (wrap && !_dragging) wrap.style.cursor = '';
});
// Releasing space in another window would otherwise leave the pan armed.
window.addEventListener('blur', () => {
  _spaceDown = false;
  if (wrap && !_dragging) wrap.style.cursor = '';
});

// Middle-drag pans too, which costs nothing and is what a lot of coaches will
// try first. Left-drag is left alone — it already moves elements.
let _dragging = false;
let _lastX = 0, _lastY = 0;

wrap?.addEventListener('pointerdown', (e) => {
  const middle = e.button === 1;
  if (!middle && !(_spaceDown && e.button === 0)) return;
  _dragging = true;
  _lastX = e.clientX;
  _lastY = e.clientY;
  wrap.setPointerCapture?.(e.pointerId);
  wrap.style.cursor = 'grabbing';
  e.preventDefault();   // middle-click would otherwise start autoscroll
});

wrap?.addEventListener('pointermove', (e) => {
  if (!_dragging) return;
  panBy(e.clientX - _lastX, e.clientY - _lastY);
  _lastX = e.clientX;
  _lastY = e.clientY;
  e.preventDefault();
});

const endDrag = (e) => {
  if (!_dragging) return;
  _dragging = false;
  if (e && wrap?.hasPointerCapture?.(e.pointerId)) wrap.releasePointerCapture(e.pointerId);
  wrap.style.cursor = _spaceDown ? 'grab' : '';
};
wrap?.addEventListener('pointerup', endDrag);
wrap?.addEventListener('pointercancel', endDrag);

// A window resize changes the overflow, so a pan that was legal can stop being.
window.addEventListener('resize', () => { clampPan(); applyZoom(); });
