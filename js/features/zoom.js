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

// ─── Pitch angle (3D view mode) ─────────────────────────────────────────────
// A presentation angle, not a second way to edit. The board is tilted with one
// CSS rotateX on the same transform that already carries pan and zoom, so it
// composes for free and costs nothing to render.
//
// Editing is PAUSED while tilted, deliberately. Click coordinates arrive in
// screen space and every bit of board maths — drag, marquee, hit testing —
// works in flat pitch space; honouring a tilt would mean inverting the
// perspective matrix on every pointer event. Pausing is honest and cheap,
// and matches how the feature is actually used: build flat, then present.
//
// Export is unaffected and stays flat: doExport redraws onto a canvas from
// each element's data-cx/data-cy/data-scale, so it never reads the transforms
// touched here. Verified rather than assumed.
let _tilt = 0;
let _playersUpright = true;
let _paintTiltTrack = null;
const TILT_MAX = 68;
const PERSPECTIVE = 1250;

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
  // rotateX is innermost, so the pitch tilts first and then scales and pans
  // as a tilted plane — zoom and drag keep behaving exactly as before.
  const t = () => `translate(${_panX}px, ${_panY}px) scale(${_zoomLevel})`
                  + (_tilt ? ` rotateX(${_tilt}deg)` : '');
  container.style.transform = t();
  container.style.transformOrigin = 'center center';
  clampPan();
  container.style.transform = t();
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

// Players are drawn flat on the turf, so a rotateX squashes their discs and
// numbers along with the grass — at 60 degrees a shirt number is an unreadable
// sliver, which defeats the point of showing the board at all.
//
// Each player is stretched vertically by 1/cos(tilt) about its own centre, so
// the tilt's squash lands it back at a circle with an upright number. It is
// the same result as counter-rotating a billboard in 3D, but done in SVG,
// where CSS 3D transforms on child nodes are not dependable.
//
// Only players get this. Cones, markers and drawings are markings ON the
// pitch, and they should lie down with it.
//
// The original transform is parked in data-tiltBase and restored verbatim, so
// nothing is reconstructed from assumptions about its shape.
function applyPlayerCounterTilt() {
  const layer = document.getElementById('players-layer');
  if (!layer) return;
  // The squash is NOT a flat cos(tilt). Under perspective, a point at local
  // offset y lands at depth z = -y*sin(tilt) and is divided by s = d/(d - z),
  // and working the derivative through gives apparent vertical scale
  // cos(tilt)*s^2 against horizontal s — so the disc's aspect is squashed by
  // cos(tilt)*s, with s varying along the pitch.
  //
  // Worked through rather than guessed, because two different runtime
  // measurements lied about this. Under `perspective: P` with the plane at
  // rotateX(t), a point at local offset y sits at depth y*sin(t), so it is
  // magnified by m = P / (P - y*sin(t)). Horizontal extent scales by m.
  // Vertical extent scales by cos(t) * m^2 — the square because the projection
  // stretches depth-wise spacing as well as the point itself (d/dy of
  // y*P/(P - y*sin t) is m^2). So the painted ASPECT is cos(t) * m, and the
  // counter-stretch is its reciprocal. Each player gets its own m from its own
  // y, since m varies down the pitch.
  //
  // Do NOT try to verify this with getBoundingClientRect or getScreenCTM.
  // Neither survives a CSS 3D context: the CTM returns a flat 2D matrix, and
  // the rect reported 0.96 (round) for a board that painted as obvious tall
  // ovals. A correction loop built on that measurement overshot to scale 2.7
  // while reporting itself as perfect. Check this against a SCREENSHOT.
  // Flat-on-turf is the other half of the choice: tokens ride the tilt like
  // paint on the grass. Truer to the angle, and what a pre-rendered broadcast
  // graphic looks like — but the numbers squash with everything else.
  const upright = _playersUpright && _tilt;
  const rad = (upright ? _tilt : 0) * Math.PI / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const svg = document.getElementById('pitch-svg');
  const vb = svg && svg.viewBox && svg.viewBox.baseVal;
  // viewBox units -> the container's own CSS pixels, which is the space the
  // rotation happens in before zoom scales it.
  //
  // clientHeight, NOT getBoundingClientRect(): this runs while the board is
  // already tilted, and the rect reports the PROJECTED height, i.e. the very
  // squash being corrected for. Feeding that back in under-corrected every
  // player by about 11% no matter the tilt. clientHeight is layout geometry
  // and transforms do not touch it.
  const layoutH = svg ? (svg.clientHeight || svg.getBBox().height) : 0;
  const pxPerUnit = (vb && vb.height && layoutH) ? layoutH / vb.height : 1;
  const midY = vb ? vb.height / 2 : 0;
  layer.querySelectorAll('[data-type="player"]').forEach(g => {
    if (!upright) {
      if (g.dataset.tiltBase !== undefined) {
        g.setAttribute('transform', g.dataset.tiltBase);
        delete g.dataset.tiltBase;
      }
      return;
    }
    if (g.dataset.tiltBase === undefined) g.dataset.tiltBase = g.getAttribute('transform') || '';
    // NOT scaled by zoom. The transform is `translate scale(z) rotateX`, so
    // rotateX runs first and CSS scale(z) is scale3d(z, z, 1) — it stretches x
    // and y and leaves depth alone. Folding zoom in here inflated z by the zoom
    // factor, which at 130% and a steep angle overshot visibly.
    const yLocal = ((parseFloat(g.dataset.cy) || midY) - midY) * pxPerUnit;
    // CSS +Y runs downward and rotateX(+t) sends the TOP away, so a point
    // below centre gets POSITIVE z, toward the viewer. Signing this the other
    // way amplifies the error instead of cancelling it (measured: spread grew
    // from 0.26 to 0.39 before the flip).
    const z = yLocal * sin;
    const sDepth = PERSPECTIVE / (PERSPECTIVE - z);
    const k = 1 / Math.max(0.05, cos * sDepth);
    g.setAttribute('transform', `${g.dataset.tiltBase} scale(1,${k.toFixed(4)})`);
  });
}



// While tilted the board is for looking at, not editing. Blocking pointer
// events on the svg is what actually guarantees it — without this a drag would
// still "work" and silently drop the element somewhere the coach did not aim.
function applyTiltViewState() {
  const svg = document.getElementById('pitch-svg');
  // Perspective must sit on the pitch's DIRECT parent. CSS applies it only one
  // level down, and #pitch-wrap sits between #canvas-wrap and the pitch — put
  // it on the wrap and the rotateX renders orthographic: the board squashes
  // but the far edge never narrows, so it reads as flattened, not angled.
  const persp = document.getElementById('pitch-wrap') || wrapEl();
  if (svg) svg.style.pointerEvents = _tilt ? 'none' : '';
  if (persp) persp.style.perspective = _tilt ? PERSPECTIVE + 'px' : '';
  document.body.classList.toggle('pitch-tilted', !!_tilt);
  const badge = document.getElementById('tilt-badge');
  if (badge) badge.style.display = _tilt ? 'flex' : 'none';
  const read = document.getElementById('tilt-value');
  if (read) read.textContent = Math.round(_tilt) + '\u00B0';
  const slider = document.getElementById('tilt-range');
  if (slider && document.activeElement !== slider) slider.value = String(Math.round(_tilt));
  const btn = document.getElementById('tilt-btn');
  if (btn) btn.classList.toggle('on', !!_tilt);
}

export function setTilt(deg) {
  const next = clamp(Number(deg) || 0, 0, TILT_MAX);
  const was = _tilt;
  _tilt = next;
  // Deselect on the way in: a selection outline drawn for the flat board is
  // meaningless once editing is paused.
  if (!was && next && typeof window.deselect === 'function') {
    try { window.deselect(); } catch (e) {}
  }
  // Order matters, and getting it wrong is silent. The refinement pass inside
  // applyPlayerCounterTilt MEASURES the painted result, so the container's
  // rotateX has to be on the element before it runs — applyZoom is what writes
  // that. Correcting first meant every measurement described the PREVIOUS
  // tilt: tokens came out at 0.66 set directly, against 0.99 for the very same
  // angle reached by toggling once the transform had settled.
  applyTiltViewState();
  applyZoom();
  applyPlayerCounterTilt();
  _paintTiltTrack?.();
  return _tilt;
}
window.setTilt = setTilt;
export function getTilt() { return _tilt; }
window.getTilt = getTilt;

export function setPlayersUpright(on) {
  _playersUpright = !!on;
  applyPlayerCounterTilt();
  const seg = document.getElementById('tilt-players');
  if (seg) seg.querySelectorAll('button').forEach(b =>
    b.classList.toggle('on', (b.dataset.upright === '1') === _playersUpright));
  return _playersUpright;
}
window.setPlayersUpright = setPlayersUpright;
export function getPlayersUpright() { return _playersUpright; }
window.getPlayersUpright = getPlayersUpright;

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

// ─── The pitch-angle control ────────────────────────────────────────────────
const tiltBtn = document.getElementById('tilt-btn');
const tiltPop = document.getElementById('tilt-pop');
const tiltRange = document.getElementById('tilt-range');
if (tiltBtn && tiltPop) {
  const markPreset = () => {
    tiltPop.querySelectorAll('.tilt-presets button').forEach(b =>
      b.classList.toggle('on', Math.round(_tilt) === Number(b.dataset.tilt)));
  };
  const closePop = () => { tiltPop.hidden = true; };
  // Paint the track up to the thumb. A 4px bar in panel2 on a panel
  // background is very nearly invisible, so the thumb read as a lone dot on
  // nothing and the control did not look draggable at all.
  const paintTrack = () => {
    if (!tiltRange) return;
    const pct = (_tilt / TILT_MAX) * 100;
    tiltRange.style.background =
      `linear-gradient(to right, var(--accent) 0 ${pct}%, var(--panel2) ${pct}% 100%)`;
  };
  _paintTiltTrack = paintTrack;

  tiltBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    tiltPop.hidden = !tiltPop.hidden;
    if (!tiltPop.hidden) {
      // Opening from flat goes straight to Broadcast. Opening a panel and
      // seeing nothing happen reads as a dead control; the board should move
      // the moment the control appears, and Flat is right there to undo it.
      if (!_tilt) { setTilt(55); if (tiltRange) tiltRange.value = 55; }
      markPreset(); paintTrack();
    }
  });
  tiltPop.addEventListener('click', (e) => e.stopPropagation());
  // Click-away and Escape, the two ways anyone expects a popover to close.
  document.addEventListener('click', closePop);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });

  tiltRange?.addEventListener('input', (e) => { setTilt(+e.target.value); markPreset(); paintTrack(); });
  document.getElementById('tilt-players')?.querySelectorAll('button').forEach(b =>
    b.addEventListener('click', () => setPlayersUpright(b.dataset.upright === '1')));
  tiltPop.querySelectorAll('.tilt-presets button').forEach(b =>
    b.addEventListener('click', () => {
      setTilt(+b.dataset.tilt);
      if (tiltRange) tiltRange.value = _tilt;
      markPreset(); paintTrack();
    }));
}
// The badge's own way out, for when the popover is closed and the board is
// unresponsive — the coach should never have to hunt for how to get back.
document.getElementById('tilt-flatten')?.addEventListener('click', () => setTilt(0));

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
