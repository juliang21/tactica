// ─── Rondo builder ──────────────────────────────────────────────────────────
// A rondo is the drill a coach draws most often and the one that is most
// tedious to draw: a square, eight players evenly round its edge, two in the
// middle, a joker somewhere specific. Every piece of that is a placement the
// coach already knows the answer to before they start clicking.
//
// So this asks the three questions that actually vary — how many a side, where
// the jokers play, how the area is divided — and lays the rest out. What comes
// out is an ORDINARY drill: plain zones, plain players, plain ball. Nothing
// downstream knows a rondo was involved, so saving, the library, sessions and
// the animation timeline all work on it with no special case. The generated
// board is a starting point to drag about, not a template to be honoured.
//
// The elements are built with the low-level constructors from elements.js
// rather than the tool handlers in app.js, which is deliberate twice over:
// those handlers push their own undo entries (eleven of them here, so eleven
// undos to take a rondo back) and they call trackElementInserted, which feeds
// the three-interaction threshold behind "Coaches w/ an Analysis". A board the
// app placed is not three things the coach did; see the first-visit starter
// board in app.js, which bypasses tracking for the same reason. Creating a
// rondo logs its own event instead.
// ─────────────────────────────────────────────────────────────────────────────

import * as S from '../../state.js';
import { addPlayer, addBall, addShadow, updateShadowLabel } from '../../elements.js';

// ─── The setup a coach is building ──────────────────────────────────────────
// Deliberately small. Every field here is a question whose answer changes the
// board; anything with one sensible answer is not a question, it is a default.
const DEFAULTS = {
  keep: 4, press: 2, jokers: 1,
  jokerRule: 'inside', area: 'square',
  numbers: true, pitch: 'plain', colour: 'default',
};

// The pitch the drill opens on. A rondo is a training-area exercise, so plain
// is the default — but a coach drawing a pressing trap wants the halfway line
// and a box to hang it off, so the nearby layouts are offered too. Keys are
// the app's own (js/pitch.js), horizontal throughout: the rondo square is
// square, and a vertical pitch only makes the margins uneven.
export const RONDO_PITCHES = [
  { id: 'plain',  layout: 'plain-h',  i18n: 'rondo.pitchPlain',  vw: 42, vh: 28 },
  { id: 'middle', layout: 'middle-h', i18n: 'rondo.pitchMiddle', vw: 36, vh: 40 },
  // half-v, not half-h: setPitch() migrates every half-h to half-v (the old
  // half-h meant a vertical half with the goal at the bottom), so asking for
  // half-h gave a board the preview had not drawn.
  { id: 'half',   layout: 'half-v',   i18n: 'rondo.pitchHalf',   vw: 40, vh: 32 },
  { id: 'full',   layout: 'full-h',   i18n: 'rondo.pitchFull',   vw: 60, vh: 40 },
];

// The real dimensions each layout gives, straight from js/pitch.js. The
// preview draws at these, not at the thumbnail's proportions — a thumbnail is
// an icon and is allowed to be loose, but middle-third's icon is 0.90 wide
// against the real 0.73, and a preview that shows a squarer pitch than you
// get is just a wrong answer.
const PITCH_DIMS = {
  plain:  { w: 420, h: 280 },
  middle: { w: 350, h: 480 },
  half:   { w: 480, h: 400 },
  full:   { w: 700, h: 480 },
};

// Markings at that same real geometry, mirroring rebuildPitch() in
// js/pitch.js — its pad/py, its 105 and 40 box depths, its r=55 circle, its
// pbHW/gaHW. Kept as the one place the preview is allowed to know this; if
// pitch.js ever moves a line, this is the file that follows it.
const PB_HW = 130, GA_HW = 60;

function pitchMarks(id, W, H, LC) {
  const sw = (Math.max(W, H) / 170).toFixed(2);   // ~1.1px once the box scales down
  const thin = (sw * 0.62).toFixed(2);
  const o = [];
  const line = (x1,y1,x2,y2,w) => o.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${LC}" stroke-width="${w||sw}"/>`);
  const path = (d) => o.push(`<path d="${d}" fill="none" stroke="${LC}" stroke-width="${sw}"/>`);
  const dot  = (x,y,r) => o.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${LC}"/>`);
  const ring = (x,y,r) => o.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${LC}" stroke-width="${sw}"/>`);
  const box  = (x,y,w,h) => o.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${LC}" stroke-width="${sw}"/>`);

  if (id === 'plain') return '';          // a plain training area has no markings

  if (id === 'middle') {
    const pad = 20, py = 20, pw = W - pad * 2, ph = H - py * 2;
    const cx = W / 2, cy = H / 2;
    line(pad, py, pad + pw, py);                  // touchlines only: the left and
    line(pad, py + ph, pad + pw, py + ph);        // right cuts are arbitrary
    line(cx, py, cx, py + ph);
    ring(cx, cy, 55); dot(cx, cy, 2.5);
  } else if (id === 'half') {
    const pad = 20, py = 20, pw = W - pad * 2, ph = H - py * 2;
    const cx = W / 2, B = py + ph;
    box(pad, py, pw, ph);
    path(`M${cx - PB_HW},${B} L${cx - PB_HW},${B - 105} L${cx + PB_HW},${B - 105} L${cx + PB_HW},${B}`);
    path(`M${cx - GA_HW},${B} L${cx - GA_HW},${B - 40} L${cx + GA_HW},${B - 40} L${cx + GA_HW},${B}`);
    dot(cx, B - 67, 2.5);
    const a = Math.acos(38 / 55);
    path(`M${(cx - 55 * Math.sin(a)).toFixed(1)},${B - 105} A55,55 0 0,1 ${(cx + 55 * Math.sin(a)).toFixed(1)},${B - 105}`);
    path(`M${cx - 55},${py} A55,55 0 0,0 ${cx + 55},${py}`);
    path(`M${cx - 35},${B} L${cx - 35},${B + 14} L${cx + 35},${B + 14} L${cx + 35},${B}`);
  } else {
    const pad = 30, py = 20, pw = W - pad * 2, ph = H - py * 2;
    const cx = W / 2, cy = H / 2, L = pad, R = pad + pw, T = py, B = py + ph;
    box(L, T, pw, ph);
    line(cx, T, cx, B);
    ring(cx, cy, 55); dot(cx, cy, 3);
    for (const [E, d] of [[L, 1], [R, -1]]) {
      path(`M${E},${cy - PB_HW} L${E + 105 * d},${cy - PB_HW} L${E + 105 * d},${cy + PB_HW} L${E},${cy + PB_HW}`);
      path(`M${E},${cy - GA_HW} L${E + 40 * d},${cy - GA_HW} L${E + 40 * d},${cy + GA_HW} L${E},${cy + GA_HW}`);
      dot(E + 67 * d, cy, 2.5);
      path(`M${E + 105 * d},${cy - 28} A55,55 0 0,${d > 0 ? 1 : 0} ${E + 105 * d},${cy + 28}`);
      path(`M${E},${cy - 35} L${E - 14 * d},${cy - 35} L${E - 14 * d},${cy + 35} L${E},${cy + 35}`);
    }
  }
  void thin;
  return o.join('');
}

// The chip's icon is the Pitch panel's own thumbnail, copied as-is from
// app/index.html so the two places that offer a pitch offer the same picture.
// An icon may be loose about proportions; the preview above may not, which is
// why these are not what it draws.
const THUMB_GLYPH = {
  plain:
    '<rect x="1" y="1" width="40" height="26" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  middle:
    '<rect x="1" y="1" width="34" height="38" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/>'
  + '<line x1="18" y1="1" x2="18" y2="39" stroke="currentColor" stroke-width="0.8"/>'
  + '<circle cx="18" cy="20" r="5" fill="none" stroke="currentColor" stroke-width="0.8"/>',
  half:
    '<line x1="1" y1="1" x2="39" y2="1" stroke="currentColor" stroke-width="1.2"/>'
  + '<line x1="1" y1="1" x2="1" y2="31" stroke="currentColor" stroke-width="1.2"/>'
  + '<line x1="39" y1="1" x2="39" y2="31" stroke="currentColor" stroke-width="1.2"/>'
  + '<line x1="1" y1="31" x2="39" y2="31" stroke="currentColor" stroke-width="0.8" stroke-dasharray="2,2"/>'
  + '<rect x="11" y="1" width="18" height="10" fill="none" stroke="currentColor" stroke-width="0.6"/>'
  + '<rect x="15" y="1" width="10" height="4" fill="none" stroke="currentColor" stroke-width="0.6"/>'
  + '<path d="M14,31 A6,6 0 0,1 26,31" fill="none" stroke="currentColor" stroke-width="0.6"/>',
  full:
    '<rect x="1" y="1" width="58" height="38" rx="1" fill="none" stroke="currentColor" stroke-width="1.2"/>'
  + '<line x1="30" y1="1" x2="30" y2="39" stroke="currentColor" stroke-width="0.8"/>'
  + '<circle cx="30" cy="20" r="5" fill="none" stroke="currentColor" stroke-width="0.8"/>'
  + '<rect x="1" y="11" width="10" height="18" fill="none" stroke="currentColor" stroke-width="0.6"/>'
  + '<rect x="1" y="15" width="4" height="10" fill="none" stroke="currentColor" stroke-width="0.6"/>'
  + '<rect x="49" y="11" width="10" height="18" fill="none" stroke="currentColor" stroke-width="0.6"/>'
  + '<rect x="55" y="15" width="4" height="10" fill="none" stroke="currentColor" stroke-width="0.6"/>',
};

// The glyph on its own, for the chip that selects it.
export function pitchThumbSvg(id) {
  const p = RONDO_PITCHES.find(x => x.id === id) || RONDO_PITCHES[0];
  return `<svg class="rondo-pitch-thumb" viewBox="0 0 ${p.vw} ${p.vh}" aria-hidden="true">${THUMB_GLYPH[id] || THUMB_GLYPH.plain}</svg>`;
}

// Grass colours, taken from the Pitch panel's own dots (app/index.html) so
// the two never drift apart. Three is the whole list on purpose: this dialog
// is the quick path, and the Pitch tab still has the full set afterwards.
export const RONDO_COLOURS = [
  { id: 'default', i18n: 'rondo.colourDefault', s1: '#3a7a38', s2: '#367035', line: 'rgba(255,255,255,0.55)', swatch: '#3a7a38' },
  { id: 'black',   i18n: 'rondo.colourBlack',   s1: '#111111', s2: '#191919', line: 'rgba(255,255,255,0.55)', swatch: '#111111' },
  { id: 'white',   i18n: 'rondo.colourWhite',   s1: '#f5f5f5', s2: '#ebebeb', line: 'rgba(0,0,0,0.6)',        swatch: '#f5f5f5' },
];

export function rondoLayoutId(cfg = _cfg) {
  return (RONDO_PITCHES.find(p => p.id === cfg.pitch) || RONDO_PITCHES[0]).layout;
}

// Paints the grass. Writes the same three values setPitchColor writes, then
// asks for a rebuild — the board is already on screen by this point, so it
// cannot go in with the layout.
export function applyRondoColour(cfg = _cfg) {
  const c = RONDO_COLOURS.find(x => x.id === cfg.colour);
  if (!c || c.id === 'default') return;      // default IS the app's default
  S.pitchColors.s1 = c.s1;
  S.pitchColors.s2 = document.getElementById('pitch-toggle-stripes')?.checked ? c.s2 : c.s1;
  S.pitchColors.line = c.line;
  // Keep the Pitch panel's dots honest about what is on screen.
  document.querySelectorAll('.pitch-color-dot').forEach(d => {
    d.classList.toggle('selected', d.dataset.s1 === c.s1);
  });
  document.querySelectorAll('.pitch-line-dot').forEach(d => {
    d.classList.toggle('selected', d.dataset.line === c.line);
  });
  import('../../pitch.js').then(m => m.rebuildPitch());
}

export function setRondoPitch(id) { _cfg.pitch = id; syncRondoForm(); }
export function setRondoColour(id) { _cfg.colour = id; syncRondoForm(); }
let _cfg = { ...DEFAULTS };

// Floors and ceilings, not opinions. One against none is not a rondo and
// fifteen a side will not read on a square; between those the coach decides.
const LIMITS = { keep: [2, 10], press: [1, 6], jokers: [0, 4] };

export function getRondoConfig() { return { ..._cfg }; }

// ─── Geometry ───────────────────────────────────────────────────────────────
// ONE function for both the preview and the board, which is the whole point:
// the preview is not a drawing OF the result, it is the result at a different
// scale. A coach who sees four on the edge and one in the middle gets four on
// the edge and one in the middle, and no amount of drift between two
// independent layout routines can creep in later.
//
// `box` is the area to fill, in whatever coordinate space the caller lives in.
// Everything returned is absolute in that same space.

// Walk the rectangle's edge clockwise from its top-left corner. `s` runs 0→1
// over the whole perimeter, so evenly spaced s gives evenly spaced players —
// which is not the same as evenly spaced angles, and is why this is a walk
// rather than a circle: on a square, equal angles bunch the players towards
// the corners and leave the middle of each side empty.
function edgePoint(x, y, w, h, s) {
  const per = 2 * (w + h);
  let d = ((s % 1) + 1) % 1 * per;
  if (d <= w) return { x: x + d, y };
  d -= w;
  if (d <= h) return { x: x + w, y: y + d };
  d -= h;
  if (d <= w) return { x: x + w - d, y: y + h };
  d -= w;
  return { x, y: y + h - d };
}

export function rondoLayout(cfg, box) {
  const { x, y, w, h } = box;
  const unit = Math.min(w, h);
  const cx = x + w / 2, cy = y + h / 2;

  // The area, as one zone or as the two or four it is divided into. Separate
  // adjacent zones rather than an outer box with lines drawn inside it: each
  // one is then a real zone the coach can label, recolour, drag or delete on
  // its own, using the tools that already exist.
  const zones = [];
  if (cfg.area === 'halves') {
    zones.push({ cx: x + w * 0.25, cy, hw: w / 4, hh: h / 2 });
    zones.push({ cx: x + w * 0.75, cy, hw: w / 4, hh: h / 2 });
  } else if (cfg.area === 'quadrants') {
    for (const [qx, qy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      zones.push({ cx: x + w * (0.25 + qx * 0.5), cy: y + h * (0.25 + qy * 0.5), hw: w / 4, hh: h / 4 });
    }
  } else {
    zones.push({ cx, cy, hw: w / 2, hh: h / 2 });
  }

  const players = [];

  // Possession: round the edge, just inside the line. Inside rather than on
  // it because a circle centred on the line reads as "half out of the area",
  // and the first thing a coach would do is nudge them all in.
  const inset = unit * 0.085;
  const ex = x + inset, ey = y + inset, ew = w - inset * 2, eh = h - inset * 2;
  for (let i = 0; i < cfg.keep; i++) {
    // The half-step offset keeps players off the corners for even counts,
    // where a corner player looks like a mistake rather than a position.
    const p = edgePoint(ex, ey, ew, eh, (i + 0.5) / cfg.keep);
    players.push({ ...p, team: 'a' });
  }

  // Pressing: the middle. One defender sits dead centre; more than one spread
  // on a small circle, started at -90° so a pair stands above and below rather
  // than left and right — the shape a coach draws by hand.
  if (cfg.press === 1) {
    players.push({ x: cx, y: cy, team: 'b' });
  } else {
    const r = unit * 0.16;
    for (let i = 0; i < cfg.press; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / cfg.press;
      players.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, team: 'b' });
    }
  }

  // Jokers, wherever the coach said they play. Three rules because these are
  // the three that change the exercise: a joker inside is an extra man under
  // pressure, on the edge is a free outlet, in the corner is a target to
  // switch to. Anywhere else is a drag away.
  const jr = cfg.jokerRule;
  for (let i = 0; i < cfg.jokers; i++) {
    let p;
    if (jr === 'edges') {
      // The midpoint of each side, clockwise from the top, on a rectangle
      // pushed OUT by the same amount the possession ring is pushed in.
      //
      // Outside rather than on the line for two reasons, and they agree. A
      // bounce player is off the grid — they receive, give it back and are
      // not pressed, which is the whole point of them. And on the line they
      // collide: four in possession sit at exactly the side midpoints
      // ((i+0.5)/4 lands on 0.125, 0.375, 0.625, 0.875, which on a square IS
      // the middle of each side), so a 4v2 with edge jokers drew one circle
      // on top of another. Inside and outside by the same inset puts a clear
      // gap between them at every count.
      const ox = x - inset, oy = y - inset, ow = w + inset * 2, oh = h + inset * 2;
      const per = 2 * (ow + oh);
      // Top, BOTTOM, left, right — opposite sides first. Two bounce players
      // facing each other is the shape the exercise wants: the ball can be
      // switched from one end to the other through the middle. Clockwise
      // order put the second joker on the side next to the first, where both
      // sit in the same half and the switch has nowhere to go.
      const sideMid = {
        top:    ow / 2,
        right:  ow + oh / 2,
        bottom: ow + oh + ow / 2,
        left:   2 * ow + oh + oh / 2,
      };
      const order = [sideMid.top, sideMid.bottom, sideMid.left, sideMid.right];
      p = edgePoint(ox, oy, ow, oh, order[i % 4] / per);
    } else if (jr === 'corners') {
      // Outside the corner, for the same reason: a corner target is a switch
      // option off the grid, and it keeps clear of an odd possession count
      // that happens to put someone near a corner.
      // Diagonally opposite first, for the same reason the edges are: two
      // corner targets on adjacent corners are both on the same side.
      const c = [[0, 0], [1, 1], [1, 0], [0, 1]][i % 4];
      p = { x: x - inset + c[0] * (w + inset * 2), y: y - inset + c[1] * (h + inset * 2) };
    } else {
      // Inside: on a ring between the defenders and the edge, rotated off the
      // defenders' own angles so a 1-joker 2-press rondo does not stack them.
      const r = unit * 0.3;
      const a = -Math.PI / 2 + Math.PI / 4 + (i * 2 * Math.PI) / Math.max(cfg.jokers, 1);
      p = { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
    }
    players.push({ ...p, team: 'joker' });
  }

  // Nothing is left sitting on a line that divides the area.
  clearDividers(players, cfg, box);

  // The ball starts at the first possession player's feet, nudged towards the
  // middle so it reads as "this one has it" rather than sitting on top of the
  // circle where it would be half hidden.
  const first = players[0];
  const dx = cx - first.x, dy = cy - first.y;
  const len = Math.hypot(dx, dy) || 1;
  const ball = { x: first.x + (dx / len) * unit * 0.075, y: first.y + (dy / len) * unit * 0.075 };

  return { zones, players, ball };
}

// A player centred on a divider belongs to neither side of it, and the dashed
// edge cuts the circle in half. The default geometry walks straight into this
// twice over: four in possession land on the side midpoints, which is exactly
// where a divider meets the edge, and a lone presser sits dead centre, where
// all four quadrants meet.
//
// Done as a pass over the finished positions rather than designed into each
// placement rule, because every rule meets the same lines — and because the
// rules are about football (edge, middle, corner) while this is about not
// drawing one thing on top of another.
function clearDividers(players, cfg, box) {
  if (cfg.area === 'square') return;          // no inner lines to clear
  const { x, y, w, h } = box;
  const unit = Math.min(w, h);
  const clear = unit * 0.075;                 // a little over one player radius
  const midX = x + w / 2, midY = y + h / 2;
  const push = (v, line) => {
    const d = v - line;
    if (Math.abs(d) >= clear) return v;
    // Off whichever side it already leans to. Exactly on the line goes to the
    // lower side — a fixed choice, so the same setup lays out the same way
    // every time rather than depending on floating-point noise.
    return line + (d > 0 ? clear : -clear);
  };
  for (const p of players) {
    // Only what stands inside the area. An edge or corner joker sits outside
    // it, where no divider runs.
    if (p.x <= x || p.x >= x + w || p.y <= y || p.y >= y + h) continue;
    p.x = push(p.x, midX);
    if (cfg.area === 'quadrants') p.y = push(p.y, midY);
  }
}

// The label the area carries: "4v2", or "4v2 +1" when jokers are in play.
// elements.js already stamps every new rect "4v3" on the grounds that a bare
// rectangle IS a rondo — this is that guess replaced by the real numbers.
export function rondoLabel(cfg = _cfg) {
  return `${cfg.keep}v${cfg.press}` + (cfg.jokers > 0 ? ` +${cfg.jokers}` : '');
}

// ─── The live preview ───────────────────────────────────────────────────────
// Drawn from rondoLayout, so it is the board at 180px rather than a picture of
// one. Team colours come from state, not from constants, because a coach who
// has set their kit to red and blue should see red and blue here — the preview
// answering "what will I get" is the only reason it exists.
// The padding has to clear an outset joker AND its radius: a corner joker sits
// `inset` outside the area, so anything less than that plus a player leaves the
// corners clipped at exactly the setting a coach would pick to look at them.

// The preview draws at the chosen pitch's REAL dimensions. Everything the
// board does — the square at 0.74 of the short side, dead centre — is done
// here at the same numbers, which is the whole point: this is the board,
// small. Anything that drifts between the two is a bug in one of them.
export function renderRondoPreview() {
  const host = document.getElementById('rondo-preview');
  if (!host) return;
  const pitch = RONDO_PITCHES.find(p => p.id === _cfg.pitch) || RONDO_PITCHES[0];
  const dim = PITCH_DIMS[pitch.id] || PITCH_DIMS.plain;
  const W = dim.w, H = dim.h;

  // Same rule as buildRondoBoard, so the preview is not a second opinion.
  const side = Math.min(W, H) * 0.74;
  const box = { x: (W - side) / 2, y: (H - side) / 2, w: side, h: side };
  const { zones, players, ball } = rondoLayout(_cfg, box);

  const colour = { a: S.teamColors.a, b: S.teamColors.b, joker: S.teamColors.joker };
  const grass = RONDO_COLOURS.find(c => c.id === _cfg.colour) || RONDO_COLOURS[0];
  const zoneLine = grass.line;
  // Sizes follow the square, not the pitch, so a player stays the same size
  // against the area they play in whichever pitch is behind them.
  const r = side * 0.055, fs = r * 1.15, bw = Math.max(1, side * 0.008);

  const parts = [];
  // Grass, then the pitch's own markings in the grass's line colour.
  parts.push(`<rect width="${W}" height="${H}" fill="${grass.s1}"/>`);
  parts.push(pitchMarks(pitch.id, W, H, zoneLine));

  for (const z of zones) {
    parts.push(`<rect x="${(z.cx - z.hw).toFixed(1)}" y="${(z.cy - z.hh).toFixed(1)}" `
      + `width="${(z.hw * 2).toFixed(1)}" height="${(z.hh * 2).toFixed(1)}" rx="2" `
      + `fill="rgba(255,255,255,0.06)" stroke="${zoneLine}" stroke-width="${(bw * 1.4).toFixed(2)}" `
      + `stroke-dasharray="${(r * 0.43).toFixed(1)},${(r * 0.29).toFixed(1)}"/>`);
  }
  // The preview counts per team exactly as the board does, so the numbers a
  // coach sees here are the numbers they get. Jokers never carry one.
  const seen = { a: 0, b: 0, joker: 0 };
  for (const p of players) {
    parts.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r.toFixed(1)}" fill="${colour[p.team]}" `
      + `stroke="rgba(255,255,255,0.75)" stroke-width="${(bw * 1.9).toFixed(2)}"/>`);
    seen[p.team]++;
    if (_cfg.numbers && p.team !== 'joker') {
      parts.push(`<text x="${p.x.toFixed(1)}" y="${(p.y + fs * 0.36).toFixed(1)}" text-anchor="middle" `
        + `font-family="Manrope, sans-serif" font-size="${fs.toFixed(1)}" font-weight="700" `
        + `fill="${S.isDarkColor(colour[p.team]) ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.78)'}">${seen[p.team]}</text>`);
    }
  }
  parts.push(`<circle cx="${ball.x.toFixed(1)}" cy="${ball.y.toFixed(1)}" r="${(r * 0.49).toFixed(1)}" `
    + `fill="#fff" stroke="rgba(0,0,0,0.45)" stroke-width="${bw.toFixed(2)}"/>`);

  // aria-label rather than a <title>: the shape is decorative detail, the
  // counts are the information, and a coach on a screen reader needs the
  // second without hearing the first redrawn on every tap of a stepper.
  host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" `
    + `preserveAspectRatio="xMidYMid meet" role="img" `
    + `aria-label="${rondoLabel()} rondo">${parts.join('')}</svg>`;
}

// ─── Putting it on the board ────────────────────────────────────────────────
// Assumes a cleared board — the only caller takes a coach through New Drill
// first. Everything lands inside one undo entry: a coach who decides against
// the whole thing presses undo once, not fourteen times.
export function buildRondoBoard(cfg) {
  if (!S.svg) return null;
  const W = parseFloat(S.svg.getAttribute('width'));
  const H = parseFloat(S.svg.getAttribute('height'));
  if (!(W > 0 && H > 0)) return null;

  // A square, because every one of the three areas is a square divided up.
  // 0.74 of the short side leaves room to drag a player out of the area
  // without hitting the edge of the board, which is a thing coaches do to
  // park a spare.
  const side = Math.min(W, H) * 0.74;
  const box = { x: (W - side) / 2, y: (H - side) / 2, w: side, h: side };
  const { zones, players, ball } = rondoLayout(cfg, box);

  S.pushUndo();

  zones.forEach((z, i) => {
    const el = addShadow(z.cx, z.cy, 'shadow-rect', { hw: z.hw, hh: z.hh });
    // The numbers go on one zone only. Four quadrants each announcing "4v2"
    // is three lies and a repetition; the coach labels the others if the
    // drill needs it.
    if (!el) return;
    el.dataset.zoneLabel = i === 0 ? rondoLabel(cfg) : '';
    // addShadow builds the <text> but only fills it from dataset at paint
    // time, so a label written after construction needs this or it exists
    // and says nothing.
    updateShadowLabel(el);
  });

  // Numbering is a real coaching distinction, not decoration: numbers when
  // the drill gives players fixed roles to refer to ("three switches it"),
  // bare circles when the rondo is about shape and the numbers would just be
  // noise to erase. Passing '' is how elements.js already spells "no number"
  // (it is what a joker gets by default); passing undefined lets it take the
  // next one in the team's own count.
  for (const p of players) addPlayer(p.x, p.y, p.team, cfg.numbers ? undefined : '');
  addBall(ball.x, ball.y);

  S.setDirty(true);
  return { zones: zones.length, players: players.length };
}

// ─── The setup dialog ───────────────────────────────────────────────────────
function overlay() { return document.getElementById('rondo-modal'); }

export function openRondoSetup() {
  const el = overlay();
  if (!el) return;
  _cfg = { ...DEFAULTS };
  el.style.display = '';
  syncRondoForm();
  // Focus the dialog itself rather than the first stepper: the preview is the
  // thing to look at, and landing on "−" invites a coach to press it before
  // they have read what it is attached to.
  el.querySelector('.rondo-card')?.focus();
  document.addEventListener('keydown', onRondoKey);
}

export function closeRondoSetup() {
  const el = overlay();
  if (el) el.style.display = 'none';
  document.removeEventListener('keydown', onRondoKey);
}

// Escape closes it, like every other dismissible thing in the app. Bound on
// open and released on close rather than living for the life of the page: the
// drill editor underneath has its own Escape behaviour, and a listener that
// outlived the dialog would answer for it.
function onRondoKey(e) {
  if (e.key === 'Escape') { e.stopPropagation(); closeRondoSetup(); }
}

// Steppers. Clamped rather than wrapped — a coach holding "−" on a count of
// two means "as few as this goes", not "jump to ten".
export function rondoStep(field, delta) {
  const lim = LIMITS[field];
  if (!lim) return;
  _cfg[field] = Math.max(lim[0], Math.min(lim[1], _cfg[field] + delta));
  syncRondoForm();
}

export function setRondoJokerRule(rule) { _cfg.jokerRule = rule; syncRondoForm(); }
// Numbered circles or bare ones. Stored on the config so the preview, the
// board and a later reopening of the dialog all agree.
export function setRondoNumbers(on) {
  _cfg.numbers = !!on;
  syncRondoForm();
}

export function setRondoArea(area) { _cfg.area = area; syncRondoForm(); }

// One writer for the whole dialog, run after every change. Rendering the form
// from the config rather than mutating the bit that changed is what keeps the
// disabled steppers, the joker row and the preview from drifting apart.
function syncRondoForm() {
  const el = overlay();
  if (!el) return;

  for (const field of Object.keys(LIMITS)) {
    const out = el.querySelector(`[data-rondo-value="${field}"]`);
    if (out) out.textContent = String(_cfg[field]);
    const [lo, hi] = LIMITS[field];
    const dec = el.querySelector(`[data-rondo-step="${field}:-1"]`);
    const inc = el.querySelector(`[data-rondo-step="${field}:1"]`);
    // Disabled at the ends, so a stepper that will not move says so before it
    // is pressed instead of silently doing nothing.
    if (dec) dec.disabled = _cfg[field] <= lo;
    if (inc) inc.disabled = _cfg[field] >= hi;
  }

  el.querySelectorAll('[data-rondo-joker-rule]').forEach(b => {
    b.classList.toggle('on', b.dataset.rondoJokerRule === _cfg.jokerRule);
    b.setAttribute('aria-pressed', b.dataset.rondoJokerRule === _cfg.jokerRule ? 'true' : 'false');
  });
  el.querySelectorAll('[data-rondo-area]').forEach(b => {
    b.classList.toggle('on', b.dataset.rondoArea === _cfg.area);
    b.setAttribute('aria-pressed', b.dataset.rondoArea === _cfg.area ? 'true' : 'false');
  });
  el.querySelectorAll('[data-rondo-pitch]').forEach(b => {
    b.classList.toggle('on', b.dataset.rondoPitch === _cfg.pitch);
    b.setAttribute('aria-pressed', b.dataset.rondoPitch === _cfg.pitch ? 'true' : 'false');
    // The glyph is injected rather than written into the markup so the chip
    // and the preview can never show different pitches — one table, one
    // source. Done once; re-running syncRondoForm must not rebuild it.
    if (!b.querySelector('.rondo-pitch-thumb')) {
      b.insertAdjacentHTML('afterbegin', pitchThumbSvg(b.dataset.rondoPitch));
    }
  });
  el.querySelectorAll('[data-rondo-colour]').forEach(b => {
    b.classList.toggle('on', b.dataset.rondoColour === _cfg.colour);
    b.setAttribute('aria-pressed', b.dataset.rondoColour === _cfg.colour ? 'true' : 'false');
  });

  // The system toggle is a real checkbox; .toggle-switch paints itself off
  // :checked, so there is no class to keep in step.
  const numBox = el.querySelector('#rondo-numbers');
  if (numBox) numBox.checked = !!_cfg.numbers;

  // "Where do the jokers play" is not a question when there are none. Hidden
  // rather than disabled: a disabled row still asks, and still takes the eye.
  const jokerRow = el.querySelector('#rondo-joker-row');
  if (jokerRow) jokerRow.style.display = _cfg.jokers > 0 ? '' : 'none';

  const score = el.querySelector('#rondo-score');
  if (score) score.textContent = rondoLabel();

  renderRondoPreview();
}
