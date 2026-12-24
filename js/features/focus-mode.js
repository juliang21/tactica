// ─── Focus ───────────────────────────────────────────────────────────────────
// Darken the photo and leave the marked players lit.
//
// The problem it solves is the one every match screenshot has: twenty-two
// bodies, and the two that matter are the same size, colour and brightness as
// the twenty that do not. A coach can draw an arrow at them, but the eye still
// has to find them first. Broadcast analysts solved this years ago by pulling
// the lights down on everyone else, and it works because it removes the search
// instead of adding another annotation to it.
//
// NOT "Spotlight", which is already a thing here and a different thing: a cone
// showing what one player can see. This is the room going dark.
//
// WHAT COUNTS AS FOCUSED: every marker on the photo, and nothing else. No new
// per-player flag, because marking a player already means "this one matters" —
// that is the entire reason a coach places one. Focus just makes the picture
// say what the markers already said, so there is no second thing to keep in
// sync and no way to be marked but dark.
//
// WHERE IT SITS: between #image-bg and #objects-layer. That ordering is the
// whole trick and is not an accident of the DOM — it means the veil darkens
// ONLY the photograph, while arrows, zones, labels and the marker rings all
// draw on top at full strength. Put it any higher and it would dim the
// annotations too, which is exactly backwards: those are the part the coach
// drew because it matters.

import * as S from '../state.js';
import { t } from '../i18n.js?v=44';

const GROUP_ID = 'focus-veil-group';
const MASK_ID = 'focus-veil-mask';
const GRAD_ID = 'focus-hole-grad';

// How dark. Tuned so a defender in the dark half is still identifiable as a
// defender — the point is to rank attention, not to delete the context that
// makes the moment readable. Past about 0.7 the rest of the pitch stops being
// information and starts being a background.
export const VEIL_OPACITY = 0.58;

// Hole geometry, expressed against the marker's own ground ring (rx 17 at
// scale 1) rather than in raw pixels, because a coach sizes markers to match
// the players in THEIR photo — a wide shot and a penalty-box crop have very
// different ideas of how big a person is. Tie the hole to the ring and it
// follows that judgement for free.
//
// The lift is the part that is easy to get wrong: a marker is a radar ellipse
// at the player's FEET, so a hole centred on it lights the grass they are
// standing on and leaves their head in the dark. Everything here is exported
// so the PNG exporter draws the same shape from the same numbers instead of
// keeping its own copy that agrees until someone edits one of them.
// A marker's ring rx is about a player's shoulder width, and a footballer in a
// broadcast frame is roughly two and a half times as tall as they are wide.
// The hole is that body plus a little air — no more. Measured on a real frame
// first: at 2.4x/3.5x the lit area came out around three times the player's
// width and read as a glowing patch of grass with someone standing in it,
// which is the opposite of the point.
export const RING_RX = 17;
export const HOLE_RX = RING_RX * 1.75;  // ~30 — body width plus a little air
export const HOLE_RY = RING_RX * 2.9;   // ~49 — feet to just over the head
export const HOLE_LIFT = RING_RX * 1.9; // ~32 — up from the feet to mid-body

// Where the clear centre ends and the falloff begins, as a fraction of the
// radius. A hard edge reads as a cut-out sticker; too soft and the player is
// in a smudge rather than a light.
export const HOLE_SOLID_STOP = 0.62;

let on = false;
let observer = null;

function ownerSvg() {
  return document.getElementById('image-bg')?.ownerSVGElement || null;
}

// Focus is a photo treatment. On the tactical board there is nothing to dim
// but a drawn pitch, and dimming that would just make the board murky.
export function focusAvailable() {
  return !!document.getElementById('image-bg');
}

export function focusedMarkers() {
  if (!S.objectsLayer) return [];
  return [...S.objectsLayer.children].filter(g => g.dataset && g.dataset.type === 'marker');
}

// The one source of truth for where a hole goes, shared with the exporter so
// the PNG cannot drift from the screen.
export function holeFor(marker) {
  const cx = parseFloat(marker.dataset.cx);
  const cy = parseFloat(marker.dataset.cy);
  const s = parseFloat(marker.dataset.scale || '1') || 1;
  if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null;
  return { cx, cy: cy - HOLE_LIFT * s, rx: HOLE_RX * s, ry: HOLE_RY * s };
}

function build() {
  const svg = ownerSvg();
  const bg = document.getElementById('image-bg');
  if (!svg || !bg) return null;
  const ns = 'http://www.w3.org/2000/svg';

  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', GROUP_ID);
  // Never eat a click. The veil covers the entire photo, so without this it
  // would swallow every attempt to place, drag or select anything under it
  // and the board would appear frozen the moment Focus came on.
  g.setAttribute('pointer-events', 'none');

  const defs = document.createElementNS(ns, 'defs');
  // A mask is read by luminance: white keeps the veil, black removes it. So a
  // hole is a black blob that fades to white at its rim.
  const grad = document.createElementNS(ns, 'radialGradient');
  grad.setAttribute('id', GRAD_ID);
  grad.innerHTML =
    '<stop offset="0" stop-color="#000"/>' +
    '<stop offset="' + HOLE_SOLID_STOP + '" stop-color="#000"/>' +
    '<stop offset="1" stop-color="#fff"/>';
  defs.appendChild(grad);

  const mask = document.createElementNS(ns, 'mask');
  mask.setAttribute('id', MASK_ID);
  // maskUnits in user space: the holes are positioned in the same coordinates
  // the markers use, so no conversion and no surprises when the image is a
  // different size from the viewBox.
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  defs.appendChild(mask);
  g.appendChild(defs);

  const veil = document.createElementNS(ns, 'rect');
  veil.setAttribute('id', 'focus-veil');
  veil.setAttribute('fill', '#000');
  veil.setAttribute('opacity', String(VEIL_OPACITY));
  veil.setAttribute('mask', 'url(#' + MASK_ID + ')');
  g.appendChild(veil);

  // Directly above the photo, directly below everything the coach drew.
  svg.insertBefore(g, bg.nextSibling);
  return g;
}

function paint() {
  const g = document.getElementById(GROUP_ID);
  const bg = document.getElementById('image-bg');
  if (!g || !bg) return;
  const ns = 'http://www.w3.org/2000/svg';
  const w = parseFloat(bg.getAttribute('width'));
  const h = parseFloat(bg.getAttribute('height'));

  const veil = g.querySelector('#focus-veil');
  veil.setAttribute('x', '0'); veil.setAttribute('y', '0');
  veil.setAttribute('width', String(w)); veil.setAttribute('height', String(h));

  const mask = g.querySelector('#' + MASK_ID);
  mask.setAttribute('x', '0'); mask.setAttribute('y', '0');
  mask.setAttribute('width', String(w)); mask.setAttribute('height', String(h));
  mask.innerHTML = '';

  // White ground = veil everywhere, before the holes take pieces back out.
  const base = document.createElementNS(ns, 'rect');
  base.setAttribute('x', '0'); base.setAttribute('y', '0');
  base.setAttribute('width', String(w)); base.setAttribute('height', String(h));
  base.setAttribute('fill', '#fff');
  mask.appendChild(base);

  focusedMarkers().forEach(m => {
    const hole = holeFor(m);
    if (!hole) return;
    const e = document.createElementNS(ns, 'ellipse');
    e.setAttribute('cx', String(hole.cx)); e.setAttribute('cy', String(hole.cy));
    e.setAttribute('rx', String(hole.rx)); e.setAttribute('ry', String(hole.ry));
    e.setAttribute('fill', 'url(#' + GRAD_ID + ')');
    mask.appendChild(e);
  });
}

// Markers move, get added, get deleted, get scaled and get undone, and the
// veil has to keep up through all of it. Watching the layer is deliberate:
// the alternative is calling an update function from every one of those code
// paths, which works right up until someone adds a seventh way to move a
// marker and forgets this one. The observer cannot be forgotten.
function watch() {
  if (observer || !S.objectsLayer) return;
  observer = new MutationObserver(() => { if (on) paint(); });
  observer.observe(S.objectsLayer, {
    childList: true, subtree: true,
    attributes: true, attributeFilter: ['transform', 'data-cx', 'data-cy', 'data-scale'],
  });
}

function unwatch() {
  if (observer) { observer.disconnect(); observer = null; }
}

export function isFocusOn() { return on; }

export function setFocus(next) {
  const want = !!next && focusAvailable();
  on = want;
  const existing = document.getElementById(GROUP_ID);
  if (!want) {
    if (existing) existing.remove();
    unwatch();
    syncButton();
    return;
  }
  if (!existing) build();
  paint();
  watch();
  syncButton();
}

export function toggleFocus() {
  if (!focusAvailable()) return;
  const hadMarkers = focusedMarkers().length > 0;
  setFocus(!on);

  // Focus lights the players you have MARKED, and the Mark tool lives in a
  // different group (Players) from this switch (Highlight). So the natural
  // first move — press Focus and see what it does — used to dim the whole
  // photo and light nothing, with no way to tell whether the feature was
  // broken or waiting. It looked broken, which is how it was reported.
  //
  // Turning it on with nothing marked therefore hands over the Mark tool and
  // says what to do, so the next click lights somebody. The dim still comes
  // on, because seeing the photo go dark is what makes the instruction make
  // sense — the room goes down, now point at who matters.
  if (on && !hadMarkers) {
    try { window.setTool?.('mark-player'); } catch (e) { /* keep the lights */ }
    try {
      window.showNotification?.(
        t('focus.hint', 'Click the players you want to keep lit'), 'info', 6000);
    } catch (e) { /* a hint is not worth an exception */ }
  }

  try {
    window._trackFeatureEvent?.('image_focus_toggled', { to: on ? 'on' : 'off',
      markers: focusedMarkers().length, armedMarking: !!(on && !hadMarkers) });
  } catch (e) { /* a lighting change must never break the board */ }
}

// Called when the photo itself changes: a new upload replaces #image-bg, which
// takes the veil's anchor with it, so the group has to be rebuilt rather than
// repainted. Also the hook for loading a saved analysis that had Focus on.
export function refreshFocus() {
  if (!on) return;
  if (!focusAvailable()) { setFocus(false); return; }
  const existing = document.getElementById(GROUP_ID);
  const bg = document.getElementById('image-bg');
  // Rebuild if the group is gone, or no longer sitting right above the photo.
  if (!existing || existing.previousSibling !== bg) {
    if (existing) existing.remove();
    build();
  }
  paint();
  watch();
}

function syncButton() {
  const btn = document.getElementById('focus-btn');
  if (btn) {
    btn.classList.toggle('focus-on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
}

window.toggleFocus = toggleFocus;
window.__refreshFocus = refreshFocus;
window.__isFocusOn = isFocusOn;
