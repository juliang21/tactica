import * as S from './state.js';
import { canAccess, showUpgradePrompt } from './subscription.js';

// Scale the SVG visually to fill canvas-wrap while preserving aspect ratio.
// Logical width/height attributes (and viewBox) stay untouched so element
// coordinates and downstream calculations don't shift.
export function fitPitchToViewport() {
  const svgEl = S.svg;
  if (!svgEl) return;
  // In Training drill mode the pitch is relocated into `.drill-canvas-slot`;
  // measure that slot instead of the analysis-mode `#canvas-wrap`.
  const wrap = document.body.classList.contains('training-drill-mode')
    ? document.querySelector('.drill-canvas-slot')
    : document.getElementById('canvas-wrap');
  if (!wrap) return;
  const W = parseFloat(svgEl.getAttribute('width'));
  const H = parseFloat(svgEl.getAttribute('height'));
  if (!W || !H) return;
  const cs = getComputedStyle(wrap);
  const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
  const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  // Reserve space for motion-controls (animation step bar) when visible —
  // it sits inside pitch-wrap below the SVG and would otherwise overlap on
  // shorter viewports.
  const motion = document.getElementById('motion-controls');
  const motionH = motion && getComputedStyle(motion).display !== 'none' ? motion.offsetHeight : 0;
  observeWrap(wrap);
  const availW = wrap.clientWidth - padX;
  const availH = wrap.clientHeight - padY - motionH;
  // A zero box is a layout that has not settled, not a board with no room.
  // Returning here used to be final: nothing retried, so the SVG kept its
  // intrinsic 700x480 attributes for the life of the page — a small board
  // adrift in a large window, with the zoom pill unable to move it because
  // zoom scales the fitted size and there was none. The observer below is
  // what makes this a wait rather than a surrender.
  if (availW <= 0 || availH <= 0) return;
  const scale = Math.min(availW / W, availH / H);
  // Floor ONE axis and derive the other from the viewBox's own ratio.
  //
  // Flooring both independently let the rendered box's aspect ratio drift
  // from the drawing's by up to a pixel — 1005x689 for a 700x480 board, a
  // box 0.2px too wide. preserveAspectRatio (xMidYMid meet) answers that by
  // letterboxing: a sliver of transparent SVG down the two long edges, about
  // a tenth of a pixel each side.
  //
  // Nothing to see in dark, where the board's edge is a soft shadow. Paper
  // frames it in a 3px ink ring, and the cream page showing through that
  // sliver read as a white hairline between the border and the grass. Same
  // bug the photo path hit at 53px (see the note in imagemode.js) — this is
  // the sub-pixel end of it.
  //
  // The derived axis is fractional, which the layout already is: the board is
  // centred in a flex and routinely lands on a half pixel. It cannot overflow
  // — renderW <= W * scale, so renderW * H / W <= H * scale <= availH.
  const renderW = Math.floor(W * scale);
  svgEl.style.width = renderW + 'px';
  svgEl.style.height = (renderW * H / W) + 'px';
}

// ─── Keeping the board the size of its box ───────────────────────────────────
// The window's `resize` event is not the only way the wrap's box changes, and
// on a large display it is not even the first: the first layout pass can land
// before the flex column has a height, and a fit that measured zero never came
// back. A ResizeObserver watches the box itself, so every path — the window
// resizing, the browser zooming, the page arriving on another monitor, a tab
// laying out while it is in the background, the drill shell swapping the
// board into its own slot — refits on its own.
//
// It cannot feed itself: the wrap is a flex child with overflow hidden, so the
// SVG we resize never moves the box we measured. The size guard below is there
// for the browser that disagrees, not for a loop we expect.
let _wrapRO = null, _wrapEl = null, _lastBox = '';

function observeWrap(wrap) {
  if (wrap === _wrapEl || typeof ResizeObserver === 'undefined') return;
  _wrapEl = wrap;
  _lastBox = wrap.clientWidth + 'x' + wrap.clientHeight;
  if (_wrapRO) _wrapRO.disconnect(); else _wrapRO = new ResizeObserver(() => {
    if (!_wrapEl) return;
    const box = _wrapEl.clientWidth + 'x' + _wrapEl.clientHeight;
    if (box === _lastBox) return;
    _lastBox = box;
    fitPitchToViewport();
  });
  _wrapRO.observe(wrap);
}

// Kept for the browser without ResizeObserver, and called straight rather than
// through requestAnimationFrame — rAF is throttled to a stop in a page that is
// not painting, which is exactly the hidden tab this has to survive.
window.addEventListener('resize', () => fitPitchToViewport());

// A tab laid out while hidden, or restored from the back/forward cache, gets
// its box the moment it is shown.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) fitPitchToViewport();
});
window.addEventListener('pageshow', () => fitPitchToViewport());

// ─── Compose layout string from toggle states ────────────────────────────────
function getToggledLayout() {
  const orient = document.querySelector('.pitch-opt[data-opt="orientation"].active')?.dataset.val || 'horizontal';
  const size = document.querySelector('.pitch-opt[data-opt="size"].active')?.dataset.val || 'full';
  const gridH = document.getElementById('pitch-toggle-gridh')?.checked || false;
  const gridV = document.getElementById('pitch-toggle-gridv')?.checked || false;
  const goals = document.getElementById('pitch-toggle-goals')?.checked ?? true;

  let layout;
  if (size === 'plain') {
    layout = orient === 'vertical' ? 'plain-v' : 'plain-h';
  } else if (size === 'half') {
    layout = orient === 'vertical' ? 'half-v' : 'half-h';
  } else if (size === 'middle') {
    layout = orient === 'vertical' ? 'middle-v' : 'middle-h';
  } else if (size === '3q') {
    layout = orient === 'vertical' ? '3q-v' : '3q-h';
  } else {
    layout = orient === 'vertical' ? 'full-v' : 'full-h';
  }
  if (!goals) layout += '-ng';
  if (gridH && gridV) layout += '-grid';
  else if (gridH) layout += '-gridh';
  else if (gridV) layout += '-gridv';
  return layout;
}

// ─── Option button click (Orientation / Size) ───────────────────────────────
export function setPitchOpt(el) {
  const group = el.dataset.opt;
  document.querySelectorAll(`.pitch-opt[data-opt="${group}"]`).forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  updatePitchFromToggles();
}

// ─── Visual pitch thumbnail click (sets both orientation + size) ────────────
export function setPitchVisual(el) {
  const orient = el.dataset.pvOrient;
  const size = el.dataset.pvSize;
  // Update hidden pitch-opt buttons for getToggledLayout()
  document.querySelectorAll('.pitch-opt[data-opt="orientation"]').forEach(b => b.classList.remove('active'));
  document.querySelector(`.pitch-opt[data-opt="orientation"][data-val="${orient}"]`)?.classList.add('active');
  document.querySelectorAll('.pitch-opt[data-opt="size"]').forEach(b => b.classList.remove('active'));
  document.querySelector(`.pitch-opt[data-opt="size"][data-val="${size}"]`)?.classList.add('active');
  // Update visual grid active state
  document.querySelectorAll('.pitch-visual-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  updatePitchFromToggles();
}

// ─── Flip pitch direction ───────────────────────────────────────────────────
export function togglePitchFlip() {
  S.setPitchFlipped(!S.pitchFlipped);
  const btn = document.getElementById('pitch-flip-btn');
  if (btn) btn.classList.toggle('active', S.pitchFlipped);
  rebuildPitch();
}

// ─── Rebuild from current toggle states ─────────────────────────────────────
export function updatePitchFromToggles() {
  applyLayout(getToggledLayout());
}

// The one place a layout change happens. Both entry points go through it —
// the panel's toggles and the loader below — because the crop has to be
// dropped on a change and doing that in only one of them meant picking a new
// pitch size while a crop was active left the old rectangle framing the new
// drawing.
function applyLayout(layout) {
  if (S.currentPitchLayout !== layout) S.setPitchCropState(null);
  S.setCurrentPitchLayout(layout);
  rebuildPitch();
  syncCropUI();
}

// ─── Legacy setPitch (used by storage.js for loading saved analyses) ────────
export function setPitch(layout, flipped) {
  // Migrate old half-h layouts → half-v (old half-h was vertical half, goal at bottom)
  if (layout.startsWith('half-h')) {
    layout = layout.replace('half-h', 'half-v');
  }
  // A crop is a rectangle of a particular layout. Carrying it onto a
  // different one would frame something the coach never chose — applyLayout
  // at the end of this function drops it.
  S.setPitchFlipped(!!flipped);

  // Sync toggles to match the loaded layout
  const isVertical = (/full-v|half-v|middle-v|3q-v|plain-v/).test(layout);
  const isHalf = layout.startsWith('half');
  const isMiddle = layout.startsWith('middle');
  const is3Q = layout.startsWith('3q');
  const hasGridBoth = layout.includes('-grid') && !layout.includes('-gridh') && !layout.includes('-gridv');
  const hasGridH = hasGridBoth || layout.includes('-gridh');
  const hasGridV = hasGridBoth || layout.includes('-gridv');
  const hasGoals = !layout.includes('-ng');

  // Orientation
  document.querySelectorAll('.pitch-opt[data-opt="orientation"]').forEach(b => {
    b.classList.toggle('active', b.dataset.val === (isVertical ? 'vertical' : 'horizontal'));
  });
  // Size
  const isPlainLay = layout.startsWith('plain');
  const sizeVal = isPlainLay ? 'plain' : isMiddle ? 'middle' : is3Q ? '3q' : isHalf ? 'half' : 'full';
  document.querySelectorAll('.pitch-opt[data-opt="size"]').forEach(b => {
    b.classList.toggle('active', b.dataset.val === sizeVal);
  });
  // Sync visual grid
  const orientVal = isVertical ? 'vertical' : 'horizontal';
  document.querySelectorAll('.pitch-visual-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.pvOrient === orientVal && b.dataset.pvSize === sizeVal);
  });
  // Sync flip button
  const flipBtn = document.getElementById('pitch-flip-btn');
  if (flipBtn) flipBtn.classList.toggle('active', S.pitchFlipped);
  // Toggles
  const gridHEl = document.getElementById('pitch-toggle-gridh');
  const gridVEl = document.getElementById('pitch-toggle-gridv');
  const goalsEl = document.getElementById('pitch-toggle-goals');
  if (gridHEl) gridHEl.checked = hasGridH;
  if (gridVEl) gridVEl.checked = hasGridV;
  if (goalsEl) goalsEl.checked = hasGoals;

  applyLayout(layout);
}

export function setPitchColor(dotEl) {
  document.querySelectorAll('.pitch-color-dot').forEach(d => d.classList.remove('selected'));
  dotEl.classList.add('selected');
  const stripes = document.getElementById('pitch-toggle-stripes')?.checked;
  S.pitchColors.s1 = dotEl.dataset.s1;
  S.pitchColors.s2 = stripes ? (dotEl.dataset.s2s || dotEl.dataset.s1) : dotEl.dataset.s1;
  // Auto-switch line color when preset defines a default
  const defLine = dotEl.dataset.defaultLine;
  if (defLine) {
    S.pitchColors.line = defLine;
    // Sync the line dot selection
    const lineDot = document.querySelector(`.pitch-line-dot[data-line="${defLine}"]`);
    if (lineDot) {
      document.querySelectorAll('.pitch-line-dot').forEach(d => d.classList.remove('selected'));
      lineDot.classList.add('selected');
    }
  }
  rebuildPitch();
}

export function toggleStripes() {
  const stripes = document.getElementById('pitch-toggle-stripes')?.checked;
  const selectedDot = document.querySelector('.pitch-color-dot.selected');
  if (selectedDot) {
    S.pitchColors.s2 = stripes ? (selectedDot.dataset.s2s || S.pitchColors.s1) : S.pitchColors.s1;
  } else {
    // Custom color — auto-generate stripe shade
    S.pitchColors.s2 = stripes ? lighten(S.pitchColors.s1, 8) : S.pitchColors.s1;
  }
  rebuildPitch();
}

function lighten(color, amount) {
  // Simple hex lighten for custom colors
  if (color.startsWith('#') && color.length === 7) {
    const r = Math.min(255, parseInt(color.slice(1,3), 16) + amount);
    const g = Math.min(255, parseInt(color.slice(3,5), 16) + amount);
    const b = Math.min(255, parseInt(color.slice(5,7), 16) + amount);
    return `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
  }
  return color;
}

export function setPitchLineColor(dotEl) {
  document.querySelectorAll('.pitch-line-dot').forEach(d => d.classList.remove('selected'));
  dotEl.classList.add('selected');
  S.pitchColors.line = dotEl.dataset.line;
  rebuildPitch();
}

// ─── Crop ───────────────────────────────────────────────────────────────────
// Working on part of a pitch — a final third, a wide channel — without
// drawing a new layout for every shape a coach might want. The crop is just
// a viewBox, so the markings underneath are the real ones, clipped.
function applyCropToSvg(svgEl, fullW, fullH) {
  const c = S.pitchCrop;
  if (!c) return;
  // Clamp to the layout it was taken from. A saved crop can outlive a layout
  // change or a migration, and a viewBox outside the drawing shows nothing.
  const x = Math.max(0, Math.min(c.x, fullW - 20));
  const y = Math.max(0, Math.min(c.y, fullH - 20));
  const w = Math.max(20, Math.min(c.w, fullW - x));
  const h = Math.max(20, Math.min(c.h, fullH - y));
  svgEl.setAttribute('width', Math.round(w));
  svgEl.setAttribute('height', Math.round(h));
  svgEl.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
}

// ─── Social frame (16:9 / 9:16) ────────────────────────────────────────────
// Widens or heightens the window onto the drawing until the box matches a
// video ratio. It never crops: the drawing keeps its size and the box grows
// around it, so the markings keep their true proportions and the grass fills
// whatever opens up at the sides or ends.
//
// Growing rather than stretching is the whole point. The penalty box is a
// fixed 105 deep and the centre circle a fixed r55, so a pitch drawn into a
// wider box would read as a stretched pitch rather than a wider frame.
//
// Do not "fix" the grass bands by closing the window in instead. That was
// tried: it makes players about 30% bigger on screen at 9:16 and 21% at
// 16:9, and it costs the touchlines, because the pitch only carries 20 units
// of margin inside its own box and there is nothing spare to reclaim. The
// bands are not slack in the layout, they are the gap between a pitch, about
// 0.65 wide to tall, and the ratio being targeted. Something has to fill it,
// and the only choices are grass or pitch. Grass is the right one: a coach
// posting a Short still needs to see where the touchline is.
//
// If elements read too small inside a frame, make the elements bigger
// (BOARD_SPAWN in elements.js) rather than making the frame smaller.
//
// It runs after applyCropToSvg and reads whatever box that left, so a coach
// can crop to an area and still post it as a Short.
export function applyFrameToSvg(svgEl) {
  const vb = svgEl.viewBox.baseVal;
  const box = { x: vb.x, y: vb.y, w: vb.width, h: vb.height };
  const r = S.frameRatio;
  if (!r) return box;
  const target = r === '16:9' ? 16 / 9 : 9 / 16;
  const cur = box.w / box.h;
  if (cur < target - 0.0001) {
    const w = box.h * target;
    box.x -= (w - box.w) / 2; box.w = w;
  } else if (cur > target + 0.0001) {
    const h = box.w / target;
    box.y -= (h - box.h) / 2; box.h = h;
  }
  svgEl.setAttribute('width', Math.round(box.w));
  svgEl.setAttribute('height', Math.round(box.h));
  svgEl.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`);
  return box;
}

// The layout the pitch had before a frame first turned it, and what the
// frame turned it into. Both are needed on the way back: the first says what
// to restore, the second says whether restoring is still the right thing. A
// coach who picks a different shape while framed has overruled the turn, and
// Normal view must not undo their choice.
let _turnedFrom = null;
let _turnedTo = null;

// Picking a ratio also turns the pitch to face it, which is what a coach
// means by "make it a Short": a wide pitch stranded in a tall frame with
// grass above and below is not what they asked for. The orientation toggle
// stays live afterwards, so they can still overrule it.
//
// Going back to Normal view turns it back. The turn is the frame's doing, so
// it is the frame's to undo; leaving the pitch vertical after the reason for
// it is gone strands the coach on a shape they never picked, with the
// horizontal thumbnail still showing as selected.
export function setFrameRatio(ratio) {
  // Only a real change counts. Clicking the ratio you are already on is not
  // a second use of the feature, and counting it would flatter the numbers.
  // mode (pitch / training) is attached by logAction, so the Board and the
  // Drill Creator split themselves across the admin's per-mode tabs.
  if ((ratio || '') !== (S.frameRatio || '')) {
    try { window._trackFeatureEvent?.('feature_frame', { ratio: ratio || 'normal' }); }
    catch (e) { /* a count must never break the board */ }
  }
  S.setFrameRatioState(ratio || null);
  const lay = S.currentPitchLayout;
  let next = lay;

  if (ratio === '9:16') next = lay.replace(/^(full|half|middle|3q|plain)-h(?![a-z])/, '$1-v');
  else if (ratio === '16:9') next = lay.replace(/^(full|half|middle|3q|plain)-v(?![a-z])/, '$1-h');
  else if (_turnedFrom) {
    // Back to Normal. Restore only if the pitch is still sitting on the shape
    // the frame put it on; if it has moved since, that was the coach.
    if (lay === _turnedTo) next = _turnedFrom;
    _turnedFrom = _turnedTo = null;
  }

  if (next !== lay) {
    // Only the FIRST turn is recorded. Going 9:16 then 16:9 turns the pitch
    // twice, and it is the orientation from before either of them that
    // Normal view owes the coach, not the one in between.
    if (ratio && !_turnedFrom) { _turnedFrom = lay; _turnedTo = next; }
    applyLayout(next);
  } else {
    rebuildPitch();
  }
  syncFrameUI();
}

export function syncFrameUI() {
  // Scoped past the What's New card's copy of this row. Those spans wear
  // .frame-opt so they cannot drift from the real control's styling, but
  // they carry no data-ratio, so an unscoped query read them as the Normal
  // option and lit all three of them whenever the board was unframed.
  document.querySelectorAll('.pitch-frame-row:not(.whatsnew-demo) .frame-opt').forEach(b => {
    b.classList.toggle('active', (b.dataset.ratio || '') === (S.frameRatio || ''));
  });
  document.querySelectorAll('.pitch-opt[data-opt="orientation"]').forEach(b => {
    b.classList.toggle('active', b.dataset.val === (/-v(?![a-z])/.test(S.currentPitchLayout) ? 'vertical' : 'horizontal'));
  });

  // The thumbnail grid too. It is the only orientation a coach can actually
  // see (the toggles above it are hidden), and when the frame turned the
  // pitch it kept showing the shape they had picked rather than the one on
  // screen. The grid's job is to say what the pitch IS, so it follows.
  //
  // The guard keeps the legacy half-half layout out of this: without it the
  // 'h' of its second half matches and lights up the horizontal half thumb.
  const m = /^(full|half|middle|3q|plain)-(h|v)(?![a-z])/.exec(S.currentPitchLayout);
  if (m) {
    const size = m[1], orient = m[2] === 'v' ? 'vertical' : 'horizontal';
    document.querySelectorAll('.pitch-visual-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.pvSize === size && b.dataset.pvOrient === orient);
    });
  }
}

// Set or clear the crop and redraw. Pass null to go back to the full pitch:
// nothing on the board moves, the window just widens again.
export function setPitchCrop(rect) {
  S.setPitchCropState(rect || null);
  rebuildPitch();
  syncCropUI();
}
export function clearPitchCrop() { setPitchCrop(null); }

// The panel shows one of two things: "Crop pitch" or "Reset crop".
export function syncCropUI() {
  const btn = document.getElementById('pitch-crop-btn');
  if (!btn) return;
  const on = !!S.pitchCrop;
  btn.classList.toggle('active', on);
  const label = btn.querySelector('.pitch-crop-label');
  if (label) label.textContent = on ? 'Reset crop' : 'Crop pitch';
}

// One definition of vertical. There were three different regexes for this
// across pitch.js, ui.js, app.js and export.js, and the short ones omitted
// middle-v, 3q-v and plain-v, which is why those layouts exported with
// their stripes running the wrong way.
export const PITCH_IS_VERTICAL = /^(full|half|middle|3q|plain)-v(?![a-z])/;

// The size the pitch is DRAWN at, before any crop or frame narrows or widens
// the window onto it. Exported because the canvas exporter has to draw the
// same markings at the same size: it used to take its dimensions from the
// viewBox, which is the window rather than the drawing, so a crop or a 16:9
// frame made it stretch the pitch to fill the new box.
export function naturalPitchSize(layout) {
  const v = PITCH_IS_VERTICAL.test(layout);
  if (layout.startsWith('plain'))  return v ? { w: 280, h: 420 } : { w: 420, h: 280 };
  if (layout.startsWith('middle')) return v ? { w: 480, h: 350 } : { w: 350, h: 480 };
  if (layout.startsWith('3q'))     return v ? { w: 480, h: 550 } : { w: 550, h: 480 };
  if (layout.startsWith('half'))   return v ? { w: 480, h: 400 } : { w: 400, h: 480 };
  return v ? { w: 480, h: 680 } : { w: 700, h: 480 };
}

export function rebuildPitch() {
  if (S.appMode === 'image') return;

  const svgEl = S.svg;
  const lay = S.currentPitchLayout;
  const isVertical = (/full-v|half-v|middle-v|3q-v|plain-v/).test(lay);
  const isHalf = lay.startsWith('half');
  const isMiddle = lay.startsWith('middle');
  const is3Q = lay.startsWith('3q');
  const isPlain = lay.startsWith('plain');
  const hasGoals = !lay.includes('-ng');
  const hasGridBoth = lay.includes('-grid') && !lay.includes('-gridh') && !lay.includes('-gridv');
  const hasGridH = hasGridBoth || lay.includes('-gridh');
  const hasGridV = hasGridBoth || lay.includes('-gridv');

  const pbHW = 130;  // penalty box half-width (~59% of pitch width, realistic proportions)
  const gaHW = 60;   // goal area half-width

  const { w: W, h: H } = naturalPitchSize(lay);

  svgEl.setAttribute('width', W);
  svgEl.setAttribute('height', H);
  svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
  // A crop narrows the window onto this same drawing. It is applied AFTER the
  // layout sets the full box, because rebuildPitch runs on every colour,
  // grid and goal change and would otherwise silently undo the crop.
  applyCropToSvg(svgEl, W, H);
  // The frame goes on last so it reads the cropped box, and before the fit so
  // the viewport scales the framed box rather than the bare pitch.
  const FB = applyFrameToSvg(svgEl);
  fitPitchToViewport();

  // Update stripe pattern — 9 stripes per half (18 total on a full pitch).
  // Stripe width is based on the FULL pitch playing-field interior so it stays
  // consistent across all layouts (half, ¾, middle-third).
  const pat = document.getElementById('stripes');
  if (pat) {
    const vStripes = isVertical;  // vertical orientations get horizontal stripes
    // Full pitch interior: horizontal = 700−60 = 640, vertical = 680−40 = 640
    const fullFieldLen = isVertical ? (680 - 40) : (700 - 60);  // = 640 in both
    const stripeW = Math.round(fullFieldLen / 18);               // ~36px
    const pairW = stripeW * 2;
    const dim = vStripes ? H : W;  // current SVG dimension for tiling
    pat.setAttribute('width', vStripes ? dim : String(pairW));
    pat.setAttribute('height', vStripes ? String(pairW) : dim);
    pat.innerHTML = '';
    const stripesOff = S.pitchColors.s1 === S.pitchColors.s2;
    if (stripesOff) {
      // Single rect avoids subpixel hairlines at the boundary between two
      // same-colored rects when stripes are toggled off.
      const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      r.setAttribute('width', vStripes ? dim : pairW);
      r.setAttribute('height', vStripes ? pairW : dim);
      r.setAttribute('fill', S.pitchColors.s1);
      pat.appendChild(r);
    } else {
      const r1 = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      const r2 = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      // crispEdges suppresses anti-aliasing at tile boundaries — without it
      // the seam between repeating tiles renders as a faint hairline.
      r1.setAttribute('shape-rendering', 'crispEdges');
      r2.setAttribute('shape-rendering', 'crispEdges');
      if (vStripes) {
        r1.setAttribute('width', dim); r1.setAttribute('height', stripeW); r1.setAttribute('fill', S.pitchColors.s1);
        r2.setAttribute('y', stripeW); r2.setAttribute('width', dim); r2.setAttribute('height', stripeW); r2.setAttribute('fill', S.pitchColors.s2);
      } else {
        r1.setAttribute('width', stripeW); r1.setAttribute('height', dim); r1.setAttribute('fill', S.pitchColors.s1);
        r2.setAttribute('x', stripeW); r2.setAttribute('width', stripeW); r2.setAttribute('height', dim); r2.setAttribute('fill', S.pitchColors.s2);
      }
      pat.appendChild(r1); pat.appendChild(r2);
    }
  }

  // Update background rect
  const pitchBg = svgEl.querySelector('rect[fill="url(#stripes)"]');
  if (pitchBg) {
    pitchBg.setAttribute('x', FB.x); pitchBg.setAttribute('y', FB.y);
    pitchBg.setAttribute('width', FB.w); pitchBg.setAttribute('height', FB.h);
  }

  // Remove old markings (keep defs, objects-layer, players-layer)
  Array.from(svgEl.children).forEach(child => {
    if (child.tagName === 'defs' || child.id === 'objects-layer' || child.id === 'players-layer') return;
    child.remove();
  });

  // Recreate background. With stripes off, paint a solid colour directly —
  // a tiled pattern at non-integer scale factors anti-aliases its tile
  // boundaries into faint bands even when both stripe rects share a colour.
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  const solidBg = S.pitchColors.s1 === S.pitchColors.s2;
  // Covers the framed box: at 16:9 or 9:16 the grass has to reach the new
  // edges, or the page shows through where the frame opened up.
  bg.setAttribute('x', FB.x); bg.setAttribute('y', FB.y);
  bg.setAttribute('width', FB.w); bg.setAttribute('height', FB.h);
  bg.setAttribute('fill', solidBg ? S.pitchColors.s1 : 'url(#stripes)');
  svgEl.insertBefore(bg, document.getElementById('objects-layer'));

  // Markings group — flip transform applied here when pitch direction is flipped
  const markingsG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  markingsG.id = 'pitch-markings';
  if (S.pitchFlipped && (isHalf || is3Q)) {
    if (isVertical) {
      markingsG.setAttribute('transform', `translate(0,${H}) scale(1,-1)`);
    } else {
      markingsG.setAttribute('transform', `translate(${W},0) scale(-1,1)`);
    }
  }
  svgEl.insertBefore(markingsG, document.getElementById('objects-layer'));

  const LC = S.pitchColors.line;
  function mk(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([k,v]) => el.setAttribute(k, v));
    markingsG.appendChild(el);
    return el;
  }

  // Plain training pitch: no field markings at all (free-form area). Coaches
  // mark out their own grid with the Zone tool when they want one.
  if (isPlain) return;

  if (isMiddle && !isVertical) {
    // ── Horizontal middle third (center zone only) ──
    // No left/right boundary (arbitrary cutoff) — only touchlines (top/bottom)
    const pad = 20, py = 20, pw = W - pad*2, ph = H - py*2;
    const cx = W/2, cy = H/2;
    mk('line',{x1:pad,y1:py,x2:pad+pw,y2:py,stroke:LC,'stroke-width':'1.5'});          // top touchline
    mk('line',{x1:pad,y1:py+ph,x2:pad+pw,y2:py+ph,stroke:LC,'stroke-width':'1.5'});    // bottom touchline
    // Center line (vertical)
    mk('line',{x1:cx,y1:py,x2:cx,y2:py+ph,stroke:LC,'stroke-width':'1.5'});
    // Center circle + spot
    mk('circle',{cx:cx,cy:cy,r:'55',fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:cx,cy:cy,r:'2.5',fill:LC});
  } else if (isMiddle && isVertical) {
    // ── Vertical middle third ──
    // No top/bottom boundary (arbitrary cutoff) — only touchlines (left/right)
    const pad = 20, py = 20, pw = W - pad*2, ph = H - py*2;
    const cx = W/2, cy = H/2;
    mk('line',{x1:pad,y1:py,x2:pad,y2:py+ph,stroke:LC,'stroke-width':'1.5'});          // left touchline
    mk('line',{x1:pad+pw,y1:py,x2:pad+pw,y2:py+ph,stroke:LC,'stroke-width':'1.5'});    // right touchline
    // Center line (horizontal)
    mk('line',{x1:pad,y1:cy,x2:pad+pw,y2:cy,stroke:LC,'stroke-width':'1.5'});
    // Center circle + spot
    mk('circle',{cx:cx,cy:cy,r:'55',fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:cx,cy:cy,r:'2.5',fill:LC});
  } else if (is3Q && !isVertical) {
    // ── Horizontal three-quarter pitch (goal on right) ──
    // No left boundary (arbitrary cutoff) — top, right, bottom are real lines
    const pad = 20, py = 20, pw = W - pad*2, ph = H - py*2;
    const cy = H/2;
    const R = pad + pw;    // right edge = goal line
    const halfX = pad + pw / 3; // halfway line at exactly 1/3 from left, matches grid
    mk('line',{x1:pad,y1:py,x2:R,y2:py,stroke:LC,'stroke-width':'1.5'});               // top touchline
    mk('line',{x1:R,y1:py,x2:R,y2:py+ph,stroke:LC,'stroke-width':'1.5'});              // right goal line
    mk('line',{x1:pad,y1:py+ph,x2:R,y2:py+ph,stroke:LC,'stroke-width':'1.5'});         // bottom touchline
    // Halfway line
    mk('line',{x1:halfX,y1:py,x2:halfX,y2:py+ph,stroke:LC,'stroke-width':'1.5'});
    // Center circle + spot at halfway line
    mk('circle',{cx:halfX,cy:cy,r:'55',fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:halfX,cy:cy,r:'2.5',fill:LC});
    // Right penalty box
    mk('path',{d:`M${R},${cy-pbHW} L${R-105},${cy-pbHW} L${R-105},${cy+pbHW} L${R},${cy+pbHW}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('path',{d:`M${R},${cy-gaHW} L${R-40},${cy-gaHW} L${R-40},${cy+gaHW} L${R},${cy+gaHW}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:R-67,cy:cy,r:'2.5',fill:LC});
    const arcA3q = Math.acos(38/55);
    mk('path',{d:`M${R-105},${cy-55*Math.sin(arcA3q)} A55,55 0 0,0 ${R-105},${cy+55*Math.sin(arcA3q)}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    // Goal
    if (hasGoals) mk('path',{d:`M${R},${cy-35} L${R+14},${cy-35} L${R+14},${cy+35} L${R},${cy+35}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
  } else if (is3Q && isVertical) {
    // ── Vertical three-quarter pitch (goal at bottom) ──
    // No top boundary (arbitrary cutoff) — left, bottom, right are real lines
    const pad = 20, py = 20, pw = W - pad*2, ph = H - py*2;
    const cx = W/2;
    const B = py + ph;    // bottom edge = goal line
    const halfY = py + ph / 3; // halfway line at exactly 1/3 from top, matches grid
    mk('line',{x1:pad,y1:py,x2:pad,y2:B,stroke:LC,'stroke-width':'1.5'});              // left touchline
    mk('line',{x1:pad,y1:B,x2:pad+pw,y2:B,stroke:LC,'stroke-width':'1.5'});            // bottom goal line
    mk('line',{x1:pad+pw,y1:py,x2:pad+pw,y2:B,stroke:LC,'stroke-width':'1.5'});        // right touchline
    // Halfway line
    mk('line',{x1:pad,y1:halfY,x2:pad+pw,y2:halfY,stroke:LC,'stroke-width':'1.5'});
    // Center circle + spot at halfway line
    mk('circle',{cx:cx,cy:halfY,r:'55',fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:cx,cy:halfY,r:'2.5',fill:LC});
    // Bottom penalty box
    mk('path',{d:`M${cx-pbHW},${B} L${cx-pbHW},${B-105} L${cx+pbHW},${B-105} L${cx+pbHW},${B}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('path',{d:`M${cx-gaHW},${B} L${cx-gaHW},${B-40} L${cx+gaHW},${B-40} L${cx+gaHW},${B}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:cx,cy:B-67,r:'2.5',fill:LC});
    const arcA3qv = Math.acos(38/55);
    mk('path',{d:`M${cx-55*Math.sin(arcA3qv)},${B-105} A55,55 0 0,1 ${cx+55*Math.sin(arcA3qv)},${B-105}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    // Goal
    if (hasGoals) mk('path',{d:`M${cx-35},${B} L${cx-35},${B+14} L${cx+35},${B+14} L${cx+35},${B}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
  } else if (isHalf && !isVertical) {
    // ── Horizontal half pitch (goal on right, halfway line on left) ──
    const pad = 20, py = 20, pw = W - pad*2, ph = H - py*2;
    const cy = H/2;
    const R = pad + pw;  // right edge = goal line
    mk('rect',{x:pad,y:py,width:pw,height:ph,fill:'none',stroke:LC,'stroke-width':'1.5'});
    // Penalty box (U-shape, open on right/boundary side)
    mk('path',{d:`M${R},${cy-pbHW} L${R-105},${cy-pbHW} L${R-105},${cy+pbHW} L${R},${cy+pbHW}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('path',{d:`M${R},${cy-gaHW} L${R-40},${cy-gaHW} L${R-40},${cy+gaHW} L${R},${cy+gaHW}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:R-67,cy:cy,r:'2.5',fill:LC});
    const arcA = Math.acos(38/55);
    mk('path',{d:`M${R-105},${cy-55*Math.sin(arcA)} A55,55 0 0,0 ${R-105},${cy+55*Math.sin(arcA)}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    // Halfway line on left
    mk('line',{x1:pad,y1:py,x2:pad,y2:py+ph,stroke:LC,'stroke-width':'1.5'});
    // Center circle arc (right half, peeking from left edge)
    mk('path',{d:`M${pad},${cy-55} A55,55 0 0,1 ${pad},${cy+55}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    // Goal (U-shape, open on boundary side)
    if (hasGoals) mk('path',{d:`M${R},${cy-35} L${R+14},${cy-35} L${R+14},${cy+35} L${R},${cy+35}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
  } else if (isHalf && isVertical) {
    // ── Vertical half pitch (goal at bottom, halfway line at top) ──
    const pad = 20, py = 20, pw = W - pad*2, ph = H - py*2;
    const cx = W/2;
    const B = py + ph;
    mk('rect',{x:pad,y:py,width:pw,height:ph,fill:'none',stroke:LC,'stroke-width':'1.5'});
    // Penalty box (U-shape, open on bottom/boundary side)
    mk('path',{d:`M${cx-pbHW},${B} L${cx-pbHW},${B-105} L${cx+pbHW},${B-105} L${cx+pbHW},${B}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('path',{d:`M${cx-gaHW},${B} L${cx-gaHW},${B-40} L${cx+gaHW},${B-40} L${cx+gaHW},${B}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:cx,cy:B-67,r:'2.5',fill:LC});
    const arcA = Math.acos(38/55);
    mk('path',{d:`M${cx-55*Math.sin(arcA)},${B-105} A55,55 0 0,1 ${cx+55*Math.sin(arcA)},${B-105}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('line',{x1:pad,y1:py,x2:pad+pw,y2:py,stroke:LC,'stroke-width':'1.5'});
    mk('path',{d:`M${cx-55},${py} A55,55 0 0,0 ${cx+55},${py}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    // Goal (U-shape, open on boundary side)
    if (hasGoals) mk('path',{d:`M${cx-35},${B} L${cx-35},${B+14} L${cx+35},${B+14} L${cx+35},${B}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
  } else if (!isVertical) {
    // ── Full horizontal pitch ──
    const pad = 30, py = 20, pw = W - pad*2, ph = H - py*2;
    const cx = W/2, cy = H/2;
    const L = pad, R = pad+pw, T = py, B = py+ph;
    mk('rect',{x:L,y:T,width:pw,height:ph,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('line',{x1:cx,y1:T,x2:cx,y2:B,stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:cx,cy:cy,r:'55',fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:cx,cy:cy,r:'3',fill:LC});
    // Left penalty box (U-shape, open on left/boundary side)
    mk('path',{d:`M${L},${cy-pbHW} L${L+105},${cy-pbHW} L${L+105},${cy+pbHW} L${L},${cy+pbHW}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('path',{d:`M${L},${cy-gaHW} L${L+40},${cy-gaHW} L${L+40},${cy+gaHW} L${L},${cy+gaHW}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:L+67,cy:cy,r:'2.5',fill:LC});
    mk('path',{d:`M${L+105},${cy-28} A55,55 0 0,1 ${L+105},${cy+28}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    // Right penalty box (U-shape, open on right/boundary side)
    mk('path',{d:`M${R},${cy-pbHW} L${R-105},${cy-pbHW} L${R-105},${cy+pbHW} L${R},${cy+pbHW}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('path',{d:`M${R},${cy-gaHW} L${R-40},${cy-gaHW} L${R-40},${cy+gaHW} L${R},${cy+gaHW}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:R-67,cy:cy,r:'2.5',fill:LC});
    mk('path',{d:`M${R-105},${cy-28} A55,55 0 0,0 ${R-105},${cy+28}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    // The four corner arcs that used to be drawn here are gone. They were
    // meant to be corner-kick quadrants, but every one was drawn with its
    // centre INSIDE the pitch rather than on the corner flag, so instead of
    // a quarter-circle bulging into the field of play they curved the other
    // way and simply rounded off the boundary. They had read as a rounded
    // corner since the first commit. Removed rather than re-centred, by
    // request.
    // Goals (U-shape, open on boundary side)
    if (hasGoals) mk('path',{d:`M${L},${cy-35} L${L-14},${cy-35} L${L-14},${cy+35} L${L},${cy+35}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    if (hasGoals) mk('path',{d:`M${R},${cy-35} L${R+14},${cy-35} L${R+14},${cy+35} L${R},${cy+35}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
  } else {
    // ── Full vertical pitch ──
    const pad = 20, px = 20, pw = W - pad*2, ph = H - px*2;
    const cx = W/2, cy = H/2;
    const L = pad, R = pad+pw, T = px, B = px+ph;
    mk('rect',{x:L,y:T,width:pw,height:ph,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('line',{x1:L,y1:cy,x2:R,y2:cy,stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:cx,cy:cy,r:'55',fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:cx,cy:cy,r:'3',fill:LC});
    // Top penalty box (U-shape, open on top/boundary side)
    mk('path',{d:`M${cx-pbHW},${T} L${cx-pbHW},${T+105} L${cx+pbHW},${T+105} L${cx+pbHW},${T}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('path',{d:`M${cx-gaHW},${T} L${cx-gaHW},${T+40} L${cx+gaHW},${T+40} L${cx+gaHW},${T}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:cx,cy:T+67,r:'2.5',fill:LC});
    mk('path',{d:`M${cx-28},${T+105} A55,55 0 0,0 ${cx+28},${T+105}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    // Bottom penalty box (U-shape, open on bottom/boundary side)
    mk('path',{d:`M${cx-pbHW},${B} L${cx-pbHW},${B-105} L${cx+pbHW},${B-105} L${cx+pbHW},${B}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('path',{d:`M${cx-gaHW},${B} L${cx-gaHW},${B-40} L${cx+gaHW},${B-40} L${cx+gaHW},${B}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    mk('circle',{cx:cx,cy:B-67,r:'2.5',fill:LC});
    mk('path',{d:`M${cx-28},${B-105} A55,55 0 0,1 ${cx+28},${B-105}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    // Goals (U-shape, open on boundary side)
    if (hasGoals) mk('path',{d:`M${cx-35},${T} L${cx-35},${T-14} L${cx+35},${T-14} L${cx+35},${T}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
    if (hasGoals) mk('path',{d:`M${cx-35},${B} L${cx-35},${B+14} L${cx+35},${B+14} L${cx+35},${B}`,fill:'none',stroke:LC,'stroke-width':'1.5'});
  }

  // ── Grid lines (horizontal and/or vertical) ──
  if (hasGridH || hasGridV) {
    const gridColor = LC.replace(/[\d.]+\)$/, m => `${parseFloat(m)*0.55})`);
    const dashAttr = '6,4';
    const ga = {'stroke-width':'1','stroke-dasharray':dashAttr, stroke:gridColor};

    // Grid labels are pitch-relative: on horizontal pitches we swap screen directions
    // so "Horizontal grid" draws vertical screen lines (across pitch width) and vice versa
    const gH = isVertical ? hasGridH : hasGridV;  // horizontal screen lines
    const gV = isVertical ? hasGridV : hasGridH;  // vertical screen lines

    if (isMiddle && !isVertical) {
      // Horizontal middle third — even thirds
      const pad=20, py=20, pw=W-pad*2, ph=H-py*2;
      if (gH) {
        for (let i=1; i<=2; i++) mk('line',{x1:pad,y1:py+ph*i/3,x2:pad+pw,y2:py+ph*i/3,...ga});
      }
      if (gV) {
        for (let i=1; i<=2; i++) mk('line',{x1:pad+pw*i/3,y1:py,x2:pad+pw*i/3,y2:py+ph,...ga});
      }
    } else if (isMiddle && isVertical) {
      // Vertical middle third
      const pad=20, py=20, pw=W-pad*2, ph=H-py*2;
      if (gH) {
        for (let i=1; i<=2; i++) mk('line',{x1:pad,y1:py+ph*i/3,x2:pad+pw,y2:py+ph*i/3,...ga});
      }
      if (gV) {
        for (let i=1; i<=2; i++) mk('line',{x1:pad+pw*i/3,y1:py,x2:pad+pw*i/3,y2:py+ph,...ga});
      }
    } else if (is3Q && !isVertical) {
      // Horizontal three-quarter (goal on right)
      const pad=20, py=20, pw=W-pad*2, ph=H-py*2, cy=H/2;
      if (gH) {
        // Skip the right penalty box
        [cy-pbHW, cy-gaHW, cy+gaHW, cy+pbHW].forEach(y => {
          mk('line',{x1:pad,y1:y,x2:pad+pw-105,y2:y,...ga});
        });
      }
      if (gV) {
        for (let i=1; i<=2; i++) mk('line',{x1:pad+pw*i/3,y1:py,x2:pad+pw*i/3,y2:py+ph,...ga});
      }
    } else if (is3Q && isVertical) {
      // Vertical three-quarter (goal at bottom)
      const pad=20, py=20, pw=W-pad*2, ph=H-py*2, cx=W/2;
      if (gH) {
        for (let i=1; i<=2; i++) mk('line',{x1:pad,y1:py+ph*i/3,x2:pad+pw,y2:py+ph*i/3,...ga});
      }
      if (gV) {
        // Skip the bottom penalty box
        [cx-pbHW, cx-gaHW, cx+gaHW, cx+pbHW].forEach(x => {
          mk('line',{x1:x,y1:py,x2:x,y2:py+ph-105,...ga});
        });
      }
    } else if (isHalf && !isVertical) {
      // Horizontal half pitch — goal on the right
      const pad=20, py=20, pw=W-pad*2, ph=H-py*2, cy=H/2, R=pad+pw;
      if (gH) {
        // Skip the right penalty box
        [cy-pbHW, cy-gaHW, cy+gaHW, cy+pbHW].forEach(y => {
          mk('line',{x1:pad,y1:y,x2:R-105,y2:y,...ga});
        });
      }
      if (gV) {
        mk('line',{x1:R-213,y1:py,x2:R-213,y2:py+ph,...ga});
      }
    } else if (isHalf && isVertical) {
      // Vertical half pitch — goal at the bottom
      const pad=20, py=20, pw=W-pad*2, ph=H-py*2, cx=W/2, B=py+ph;
      if (gH) {
        mk('line',{x1:pad,y1:B-213,x2:pad+pw,y2:B-213,...ga});
      }
      if (gV) {
        // Skip the bottom penalty box
        [cx-pbHW, cx-gaHW, cx+gaHW, cx+pbHW].forEach(x => {
          mk('line',{x1:x,y1:py,x2:x,y2:B-105,...ga});
        });
      }
    } else if (isVertical) {
      // Full vertical
      const pad=20, px=20, pw=W-pad*2, ph=H-px*2, cx=W/2;
      if (gH) {
        for (let i=1; i<=2; i++) {
          mk('line',{x1:pad,y1:px+ph*i/3,x2:pad+pw,y2:px+ph*i/3,...ga});
        }
      }
      if (gV) {
        // Skip the parts that cross over either penalty box (top + bottom)
        [cx-pbHW, cx-gaHW, cx+gaHW, cx+pbHW].forEach(x => {
          mk('line',{x1:x,y1:px+105,x2:x,y2:px+ph-105,...ga});
        });
      }
    } else {
      // Full horizontal
      const pad=30, py=20, pw=W-pad*2, ph=H-py*2, cy=H/2;
      if (gH) {
        // Skip the parts that cross over either penalty box
        [cy-pbHW, cy-gaHW, cy+gaHW, cy+pbHW].forEach(y => {
          mk('line',{x1:pad+105,y1:y,x2:pad+pw-105,y2:y,...ga});
        });
      }
      if (gV) {
        for (let i=1; i<=2; i++) {
          mk('line',{x1:pad+pw*i/3,y1:py,x2:pad+pw*i/3,y2:py+ph,...ga});
        }
      }
    }
  }

  // Re-append layers at the end
  svgEl.appendChild(document.getElementById('objects-layer'));
  svgEl.appendChild(document.getElementById('players-layer'));
}
