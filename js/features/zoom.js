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
// A view angle you can keep working at. The board is tilted with one CSS
// rotateX on the same transform that already carries pan and zoom, so it
// composes for free and costs nothing to render.
//
// Editing used to be PAUSED while tilted, because click coordinates arrive in
// screen space and every bit of board maths — drag, marquee, hit testing —
// works in flat pitch space. The first thing Julian did at an angle was reach
// for a player he could not place, so the pause was more limiting than it
// looked. It is gone: clientToPitch below inverts the projection, so a pointer
// is read back to the patch of grass under it and the board behaves as usual.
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
// Whatever holds `perspective`, which CSS only applies one level down: the
// pitch's direct parent, wherever the current mode has parked the pitch.
const perspEl = () => {
  const box = pitchEl();
  return (box && box.parentElement) || document.getElementById('pitch-wrap');
};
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
// A piece of chrome that floats OVER the canvas instead of sitting in the
// layout. Returns its rect when it is fixed, visible, and actually over this
// wrap; null otherwise, so the in-flow layouts need no special case.
//
// The wrap's own rect is what the pan used to clamp to, and it overstates
// what a coach can see by exactly these overlays: the pitch slid underneath
// them with no gesture that brought it back.
function overlayRect(el, wrapRect) {
  if (!el) return null;
  const cs = getComputedStyle(el);
  if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') {
    return null;
  }
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  const over = r.bottom > wrapRect.top && r.top < wrapRect.bottom &&
               r.left < wrapRect.right && r.right > wrapRect.left;
  return over ? r : null;
}

// The top bar is position:fixed across the full width, and the canvas wrap
// starts at the top of the viewport UNDERNEATH it. Past about 130% the top
// goal was simply unreachable, hidden behind the header.
//
// Measured rather than hardcoded — the bar's height changes with the layout
// (Coach Tools vs the old mode tabs), and a wrong constant here is invisible
// until someone zooms in.
function visibleTop(wrapRect) {
  const r = overlayRect(document.getElementById('mode-bar'), wrapRect);
  return r ? Math.max(wrapRect.top, r.bottom) : wrapRect.top;
}

// Same story on the left, one step milder. The float rail DOES reserve its
// room — #canvas-wrap carries a 94px left lane for it — but that lane is
// padding, and padding is inside the box getBoundingClientRect() reports. So
// the clamp still believed the viewport's left edge was visible and let the
// near touchline be dragged in behind the rail.
//
// The rail's right edge, not the lane: between the two there is real grass,
// and clamping to the lane would refuse a pan that reveals it. The rail is
// centred vertically rather than full-height, so treating the whole left
// strip as blocked is slightly conservative — the cheap direction to err in,
// since the alternative hides content with no way back.
function visibleLeft(wrapRect) {
  const r = overlayRect(document.querySelector('.float-bar'), wrapRect);
  return r ? Math.max(wrapRect.left, r.right) : wrapRect.left;
}

function clampPan() {
  const wrap = wrapEl(), pitch = pitchEl();
  if (!wrap || !pitch) return;
  const w = wrap.getBoundingClientRect();
  const p = pitch.getBoundingClientRect();   // already includes the scale
  if (!p.width || !p.height) return;
  const vTop = visibleTop(w);
  const vLeft = visibleLeft(w);
  // Edges with the current pan removed, or the limits drift as we pan.
  const top = p.top - _panY, bottom = p.bottom - _panY;
  const left = p.left - _panX, right = p.right - _panX;
  const outTop = Math.max(0, vTop - top);           // hidden above, bar included
  const outBottom = Math.max(0, bottom - w.bottom); // hidden below
  const outLeft = Math.max(0, vLeft - left);   // hidden behind the rail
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
function tiltMetrics() {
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
  const upright = !!(_playersUpright && _tilt);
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
  return { upright, cos, sin, pxPerUnit, midY };
}

// One player's counter-stretch, split out so a single token can be re-done
// after something rewrites its transform — see refreshPlayerTilt.
function stretchPlayer(g, mt) {
  const { upright, cos, sin, pxPerUnit, midY } = mt;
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
}

function applyPlayerCounterTilt() {
  const layer = document.getElementById('players-layer');
  if (!layer) return;
  const mt = tiltMetrics();
  layer.querySelectorAll('[data-type="player"]').forEach(g => stretchPlayer(g, mt));
}

// Re-apply one player's counter-stretch after its transform has been rewritten.
//
// This is what keeps editing honest at an angle. applyTransform (interaction.js)
// is the one place that writes a player's transform, and it writes the plain
// `translate(cx,cy) scale(s)` — so a drag, a resize, an animation step or a
// fresh player drops the stretch. Worse, data-tiltBase would still hold the
// transform from BEFORE the move, and the next full pass would paste that back
// and teleport the token to where it used to be. So the parked base is thrown
// away first and taken afresh from what applyTransform just wrote.
// Run `fn` with the counter-stretch taken off every player, then put it back.
//
// The stretch is VIEW state: it belongs to the angle you happen to be looking
// from, not to the drill. Serialise the layer while it is on — a save, a
// thumbnail, a shared drill — and the ovals travel with the board and show up
// on someone else's flat screen, permanently. So anything that reads the
// players' markup reads it flat.
export function withFlatPlayers(fn) {
  const layer = document.getElementById('players-layer');
  if (!_tilt || !layer) return fn();
  const flat = { ...tiltMetrics(), upright: false };
  layer.querySelectorAll('[data-type="player"]').forEach(g => stretchPlayer(g, flat));
  try { return fn(); } finally { applyPlayerCounterTilt(); }
}
window.__withFlatPlayers = withFlatPlayers;

// The other side of it: markup that has just been dropped into the layer —
// an undo, a load, a step restore — carries whatever angle it was written at,
// which may be none. One pass puts every player right for the angle now.
window.__retiltPlayers = applyPlayerCounterTilt;

export function refreshPlayerTilt(el) {
  if (!el || el.dataset?.type !== 'player') return;
  delete el.dataset.tiltBase;
  if (!_tilt) return;              // nothing to add, and the base is cleared
  stretchPlayer(el, tiltMetrics());
}
window.__restorePlayerTilt = refreshPlayerTilt;


// ─── Screen ⇄ pitch while the board is tilted ───────────────────────────────
// Every board interaction — placing an element, dragging, the marquee — works
// in flat pitch (viewBox) space, but pointer events arrive in screen space.
// Under a rotateX plus perspective those two stop agreeing, and the gap grows
// the further up the pitch you aim: a click near the far touchline landed a
// long way from where the coach pointed. So the pointer has to be unprojected
// back through the same transform the board is painted with.
//
// getScreenCTM is NOT an option here. Inside a CSS 3D context it hands back a
// flat 2D matrix with no trace of the perspective, and getBoundingClientRect
// is no better — it reports the projected bounding box, not the mapping. Both
// have already cost real time on this feature. The model below is derived from
// the transform instead, and checked against screenshots.
//
// The chain, exactly as applyZoom writes it and the browser reads it:
//
//   #pitch-wrap          perspective: P, perspective-origin 50% 50%
//     #pitch-container   translate(pan) scale(zoom) rotateX(tilt), origin centre
//
// Matrices apply right to left, so for a point at layout offset v from the
// container's centre:
//   rotateX:    (vx, vy·cos t, vy·sin t)      — depth comes out of vy
//   scale(z):   scale3d(z, z, 1) — stretches x and y, leaves DEPTH alone
//   translate:  + (panX, panY)
//   perspective about the wrap's centre O: p -> O + (p - O)·m, m = P/(P - z)
//
// the same projection applyPlayerCounterTilt's counter-stretch comes from.

// Layout geometry, every value of it one a transform cannot touch:
// clientWidth/clientHeight and offsetLeft/offsetTop are layout, and the
// perspective element carries no transform itself, so its rect is honest.
function viewGeom() {
  const svg = document.getElementById('pitch-svg');
  const box = pitchEl();
  if (!svg || !box) return null;
  const vb = svg.viewBox && svg.viewBox.baseVal;
  const lw = svg.clientWidth, lh = svg.clientHeight;
  if (!vb || !vb.width || !vb.height || !lw || !lh) return null;
  const op = box.offsetParent, persp = perspEl();
  if (!op || !persp) return null;
  const opR = op.getBoundingClientRect();
  const pR = persp.getBoundingClientRect();
  // offsetLeft/Top are measured from the offsetParent's PADDING edge, so its
  // border — clientLeft/clientTop — has to be added back in.
  const boxL = opR.left + op.clientLeft - op.scrollLeft + box.offsetLeft;
  const boxT = opR.top + op.clientTop - op.scrollTop + box.offsetTop;
  // viewBox units -> the svg's own layout px. preserveAspectRatio is left at
  // its default (xMidYMid meet): the smaller of the two ratios, slack split
  // either side. Not the same thing as lw/vb.width — fitPitchToViewport floors
  // the rendered size, so the two ratios really do differ a fraction.
  const u = Math.min(lw / vb.width, lh / vb.height);
  return {
    vb, u, lw, lh,
    ox: (lw - vb.width * u) / 2,
    oy: (lh - vb.height * u) / 2,
    // The transform origin: the centre of the container's border box.
    cx: boxL + box.offsetWidth / 2,
    cy: boxT + box.offsetHeight / 2,
    // The perspective origin: the centre of the element carrying `perspective`.
    // NOT the same point as the one above — #pitch-wrap is a column flex that
    // also holds #motion-controls, so in animation mode the pitch sits above
    // the wrap's centre and the projection is off-centre by that much.
    px: pR.left + pR.width / 2,
    py: pR.top + pR.height / 2,
  };
}

// A pitch point's layout offset from the container's centre, in CSS px. The
// svg fills the container's content box, which carries no padding and no
// border, so the two share a centre.
function layoutOffset(g, x, y) {
  return {
    vx: g.ox + (x - g.vb.x) * g.u - g.lw / 2,
    vy: g.oy + (y - g.vb.y) * g.u - g.lh / 2,
  };
}

// Pitch (viewBox) -> client px. Returns null while the board is flat, so every
// caller keeps its existing getScreenCTM path for the ordinary case and only a
// tilted board comes through here. One less thing to regress.
export function pitchToClient(x, y) {
  if (!_tilt) return null;
  const g = viewGeom();
  if (!g) return null;
  const rad = _tilt * Math.PI / 180;
  const { vx, vy } = layoutOffset(g, x, y);
  const m = PERSPECTIVE / (PERSPECTIVE - vy * Math.sin(rad));
  const fx = g.cx + _panX + _zoomLevel * vx;
  const fy = g.cy + _panY + _zoomLevel * vy * Math.cos(rad);
  return { x: g.px + (fx - g.px) * m, y: g.py + (fy - g.py) * m, m };
}
window.__pitchToClient = pitchToClient;

// Client px -> pitch (viewBox): the inverse, i.e. where the ray from the eye
// through this pixel meets the tilted plane. What makes it analytic rather
// than iterative is that m depends on vy, so substituting m = P/(P - vy·sin t)
// into  sy = (ay + vy·zoom·cos t)·m  clears the division and leaves one linear
// equation in vy. x then follows from the m that vy settles on.
//
// Returns null while the board is flat — the caller's CTM is exact then, and
// cheaper — and on the degenerate cases below.
export function clientToPitch(clientX, clientY) {
  if (!_tilt) return null;
  const g = viewGeom();
  if (!g) return null;
  const rad = _tilt * Math.PI / 180;
  const k = Math.sin(rad);
  const P = PERSPECTIVE, b = _zoomLevel * Math.cos(rad);
  // Everything relative to the perspective origin, where the projection acts.
  const sx = clientX - g.px;
  let sy = clientY - g.py;
  const ax = g.cx + _panX - g.px;
  const ay = g.cy + _panY - g.py;
  // The horizon is sy = -P·b/k, where the denominator vanishes: the line the
  // plane vanishes into, with nothing on the grass projecting above it. It
  // sits well clear of the board, so it is not clickable — but a drag can run
  // the pointer up past it, so clamp to just below and keep the motion
  // monotonic rather than letting it flip through infinity.
  const horizon = -(P * b) / k;
  if (sy <= horizon + 1) sy = horizon + 1;
  const vy = P * (sy - ay) / (P * b + sy * k);
  const m = P / (P - vy * k);
  if (!Number.isFinite(vy) || !(m > 0)) return null;
  const vx = (sx / m - ax) / _zoomLevel;
  return {
    x: g.vb.x + (vx + g.lw / 2 - g.ox) / g.u,
    y: g.vb.y + (vy + g.lh / 2 - g.oy) / g.u,
  };
}
window.__pitchFromClient = clientToPitch;

// On-screen px per viewBox unit at a given pitch y — the tilted stand-in for
// the CTM's `a`, for the HTML overlays (inline text editing) that size
// themselves to the board.
export function pitchScaleAt(y) {
  const p = pitchToClient(0, y);
  if (!p) return null;
  const g = viewGeom();
  return g ? _zoomLevel * g.u * p.m : null;
}
window.__pitchScaleAt = pitchScaleAt;

// Exposed for verification from the console, and for the checks that compare
// a click against where it landed.
window.__pitchProject = { pitchToClient, clientToPitch, pitchScaleAt, viewGeom };


// The badge is now purely informational — it says what you are looking at and
// offers the way back, and the board underneath stays live. Hit testing is the
// browser's own, and it projects correctly through a 3D transform, so a click
// on a token still finds that token; what needed fixing was the arithmetic
// that turns a pointer into a pitch coordinate. See clientToPitch.
function applyTiltViewState() {
  // Perspective must sit on the pitch's DIRECT parent. CSS applies it only one
  // level down, and #pitch-wrap sits between #canvas-wrap and the pitch — put
  // it on the wrap and the rotateX renders orthographic: the board squashes
  // but the far edge never narrows, so it reads as flattened, not angled.
  //
  // perspEl() rather than #pitch-wrap by name, because viewGeom reads the
  // perspective ORIGIN off the very same element. If those two ever disagreed
  // the unprojection would be quietly wrong, and Training mode moves the pitch
  // into a different parent.
  const persp = perspEl();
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
  _tilt = next;
  // Selection is deliberately kept across a tilt now: the outlines are drawn
  // in pitch space, so they ride the board, and the panel they opened still
  // edits the right element.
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
  // A pan only means anything while the board has a box to move.
  //
  // In Session Builder the pitch is display:none, and so it is in Image
  // Analysis until a photo is loaded. clampPan() measures a 0x0 rect there and
  // early-returns, which left the pan completely unbounded: every wheel tick
  // over the Session Builder page pushed an invisible board further into
  // nowhere, and because panBy kept reporting "yes, it moved", the handler
  // swallowed the event — so the page could not be scrolled at all. Switch to
  // a mode that DOES draw the board and it was a thousand pixels off-screen,
  // which is why an uploaded image looked like it had vanished.
  //
  // Measured rather than asked of CSS: the rect is what clampPan works in, so
  // this agrees with it by construction. Returning false leaves the wheel to
  // the page, which is what makes that page scroll again.
  const pitch = pitchEl();
  const box = pitch && pitch.getBoundingClientRect();
  if (!box || !box.width || !box.height) return false;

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
