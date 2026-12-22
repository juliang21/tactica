import * as S from './state.js';
import { makeDraggable, select, updateArrowVisual } from './interaction.js';
import { ARROW_BASE_WIDTH, computeArrowDash, getOrCreateMarker } from './arrow-style.js';

// ─── Spawn sizing ────────────────────────────────────────────────────────────
// Session Builder draws a DRILL — a rondo square, a third of a pitch — on the
// same SVG the Tactical Board uses for a full 11v11. The drill layout
// ('plain-h') is 420x280 user units against a full pitch's 700x480, so
// anything sized for eleven-a-side arrives too big here: a caption becomes a
// headline, and an arrowhead becomes a dart.
//
// ONE ratio, applied to per-type board baselines. Players and referees have
// shipped at this ratio since training mode existed (0.8 -> 0.62 and
// 0.9 -> 0.7); it is now written down once instead of being carried in the
// results.
//
// EVERY spawn goes through spawnScale(). A call site that reads
// getPreferredScale() for itself silently opts out of the correction, which
// is how arrows, text and the whole equipment rack came to be the only
// things still spawning at board size inside a drill. New element type? Add
// a baseline here — not a fresh literal at the call site.
const TRAINING_RATIO = 0.775;

const BOARD_SPAWN = {
  player: 0.8, ball: 0.8, referee: 0.9,
  cone: 1, 'disc-cone': 1, pole: 1, hoop: 1, mannequin: 1,
  ladder: 1, 'small-goal': 1, textbox: 1, arrow: 1,
};

// Exceptions to TRAINING_RATIO. Each one needs a reason.
const TRAINING_SCALE = {
  // Every ball style is drawn at r=10 against a player's r=12, so at the
  // common ratio a ball comes out 83% of a player. On a full pitch that
  // passes as a stylised marker; in a rondo square, where the ball sits
  // inches from the players, it reads as a second player. 0.42 puts it at
  // about half a player — what a coach draws by hand. (The honest fix is
  // the art radius, but that would resize every ball on every saved board.)
  ball: 0.42,
};

function isTrainingMode() {
  try { return window.getActiveModeId?.() === 'training'; } catch (e) { return false; }
}

// What a spawn in the CURRENT mode is multiplied by, relative to the board.
// Exported because app.js needs it for the saved arrow default, which is
// captured on one pitch and replayed on another.
export function spawnRatio(type) {
  if (!isTrainingMode() || BOARD_SPAWN[type] == null) return 1;
  if (TRAINING_SCALE[type] != null) return TRAINING_SCALE[type] / BOARD_SPAWN[type];
  return TRAINING_RATIO;
}

function spawnScale(type, fallback) {
  const board = BOARD_SPAWN[type] != null ? BOARD_SPAWN[type] : fallback;
  const saved = window.getPreferredScale?.(type);
  // A saved size is the coach's taste, captured wherever they set it — almost
  // always the Board. Taken literally in a drill it reimports the board's
  // scale and cancels the correction, which is how a ball nudged up on the
  // Board arrived in a rondo the size of a player. Multiplying keeps the
  // taste and drops the pitch size.
  const base = (saved != null) ? saved : board;
  return +(base * spawnRatio(type)).toFixed(3);
}

let _refCount = 0;

// ─── Add Player ───────────────────────────────────────────────────────────────
export function addPlayer(x, y, team, num, isGK) {
  if (num === undefined) {
    // Jokers default to no number; user can type one in the edit panel.
    if (team === 'joker') { num = ''; }
    else { S.playerCounts[team]++; num = S.playerCounts[team]; }
  }
  isGK = isGK || false;
  const fillColor = isGK ? S.gkColors[team] : S.teamColors[team];
  const isPattern = fillColor.startsWith('url(');
  const isDark = !isPattern && S.isDarkColor(fillColor);
  const textColor = isDark ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.75)';

  const id = 'pl-' + S.nextObjectId();
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'player'; g.dataset.team = team;
  g.dataset.label = String(num); g.dataset.isGK = isGK ? '1' : '0';
  const _playerScale = spawnScale('player', 0.8);
  g.dataset.cx = x; g.dataset.cy = y; g.dataset.scale = String(_playerScale);

  // Shadow circle: fill only, no stroke — shadow applies to body only
  const shadowCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  shadowCircle.classList.add('player-shadow');
  shadowCircle.setAttribute('cx','0'); shadowCircle.setAttribute('cy','2'); shadowCircle.setAttribute('r','12');
  shadowCircle.setAttribute('fill', fillColor);
  shadowCircle.setAttribute('stroke', 'none');
  shadowCircle.setAttribute('pointer-events', 'none');
  shadowCircle.setAttribute('filter', 'url(#player-shadow)');

  // Main circle: fill + stroke, no filter — border renders crisp without shadow
  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circle.setAttribute('cx','0'); circle.setAttribute('cy','0'); circle.setAttribute('r','16');
  circle.setAttribute('fill', fillColor);
  circle.setAttribute('stroke', isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.25)');
  circle.setAttribute('stroke-width','2.5');

  const numText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  numText.setAttribute('text-anchor','middle'); numText.setAttribute('dominant-baseline','central');
  numText.setAttribute('font-family','Poppins,sans-serif');
  numText.setAttribute('font-size','12'); numText.setAttribute('font-weight','700');
  numText.setAttribute('fill', textColor); numText.setAttribute('pointer-events','none');
  // Add subtle stroke for readability on all players
  numText.setAttribute('stroke', isDark ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.3)');
  numText.setAttribute('stroke-width', '2');
  numText.setAttribute('paint-order', 'stroke');
  if (isPattern) {
    numText.setAttribute('fill', '#fff');
    numText.setAttribute('stroke', 'rgba(0,0,0,0.5)');
    numText.setAttribute('stroke-width', '3');
  }
  numText.textContent = num;

  const nameLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  nameLabel.setAttribute('class','player-name');
  nameLabel.setAttribute('text-anchor','middle'); nameLabel.setAttribute('dominant-baseline','hanging');
  nameLabel.setAttribute('font-family','Poppins,sans-serif');
  nameLabel.setAttribute('font-size','11'); nameLabel.setAttribute('font-weight','400');
  nameLabel.setAttribute('fill','rgba(255,255,255,0.9)');
  nameLabel.setAttribute('y','24'); nameLabel.setAttribute('pointer-events','none');
  nameLabel.style.display = 'none';

  // Invisible hit area for easier touch tapping
  const hitArea = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  hitArea.classList.add('hit-area');
  hitArea.setAttribute('cx','0'); hitArea.setAttribute('cy','0'); hitArea.setAttribute('r','28');
  hitArea.setAttribute('fill','transparent'); hitArea.setAttribute('stroke','none');

  g.appendChild(hitArea); g.appendChild(shadowCircle); g.appendChild(circle); g.appendChild(numText); g.appendChild(nameLabel);
  // Apply team jersey style (plain / vertical-stripe / horizontal-stripe / half-half)
  const teamStyle = S.teamStyles ? S.teamStyles[team] : 'plain';
  const teamColor2 = S.teamColors2 ? S.teamColors2[team] : '#ffffff';
  if (teamStyle && teamStyle !== 'plain' && !isGK) {
    applyJerseyStyle(g, teamStyle, teamColor2);
  }
  g.setAttribute('transform', `translate(${x},${y}) scale(${_playerScale})`);
  // Born on a tilted board: give it the counter-stretch now (zoom.js), or it
  // paints as an oval with a squashed number until the next full pass. This
  // constructor writes the transform itself rather than going through
  // applyTransform, which is where every other rewrite picks the stretch up.
  if (window.__restorePlayerTilt) window.__restorePlayerTilt(g);
  makeDraggable(g);
  g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
  g.addEventListener('dblclick', e => { e.stopPropagation(); openPlayerEdit(g); });
  S.playersLayer.appendChild(g);
  return g;
}

// ─── Jersey Style Overlays ───────────────────────────────────────────────────
// Draw secondary-color shapes on top of the body fill, clipped to the body
// circle. Styles: 'plain' (no overlays), 'vertical-stripe', 'horizontal-stripe',
// 'half-half'. The number text is appended after, so digits remain on top.
export function applyJerseyStyle(g, style, color2) {
  g.querySelectorAll('.player-overlay').forEach(el => el.remove());
  g.dataset.jerseyStyle = style || 'plain';
  if (color2) g.dataset.color2 = color2;
  if (!style || style === 'plain' || !color2) return;

  const NS = 'http://www.w3.org/2000/svg';
  const overlays = [];
  const mk = (x, y, w, h) => {
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', x); r.setAttribute('y', y);
    r.setAttribute('width', w); r.setAttribute('height', h);
    r.setAttribute('fill', color2);
    r.setAttribute('clip-path', 'url(#player-body-clip)');
    r.setAttribute('pointer-events', 'none');
    r.classList.add('player-overlay');
    return r;
  };
  if (style === 'vertical-stripe') {
    overlays.push(mk(-12, -16, 8, 32));
    overlays.push(mk(4, -16, 8, 32));
  } else if (style === 'horizontal-stripe') {
    overlays.push(mk(-16, -12, 32, 8));
    overlays.push(mk(-16, 4, 32, 8));
  } else if (style === 'half-half') {
    overlays.push(mk(0, -16, 16, 32));
  }
  // Insert overlays after the main circle, before the number text so digits stay on top.
  const numText = g.querySelector('text');
  overlays.forEach(o => g.insertBefore(o, numText));
}

// ─── Toggle / Update Arms on Player ──────────────────────────────────────────
// Arms style: two short curved strokes extending from body sides,
// mimicking a simple person silhouette (like the Football UI Kit style).
// Rotation only affects the arms, not the number/name.
export function updatePlayerArms(g) {
  const hasArms = g.dataset.arms === '1';
  // Remove existing arm elements
  g.querySelectorAll('.player-arm').forEach(a => a.remove());

  if (!hasArms) return;

  const bodyCircle = g.querySelector('circle:not(.hit-area):not(.player-arm):not(.player-shadow)');
  if (!bodyCircle) return;
  const r = parseFloat(bodyCircle.getAttribute('r'));   // body radius (16)
  const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;

  // Base arm geometry (at 0° rotation)
  const startY = r * 0.45;
  const armLen = r * 0.85;
  const armDrop = r * 0.7;

  // Rotate a point around origin
  function rotPt(x, y) {
    return [x * Math.cos(rot) - y * Math.sin(rot),
            x * Math.sin(rot) + y * Math.cos(rot)];
  }

  function mkArm(side) {
    const sx0 = side * r * 0.55,  sy0 = startY;
    const ex0 = side * (r * 0.55 + armLen), ey0 = startY + armDrop;
    const cpx0 = side * (r * 0.55 + armLen * 0.5), cpy0 = startY + armDrop * 0.15;

    const [sx, sy] = rotPt(sx0, sy0);
    const [ex, ey] = rotPt(ex0, ey0);
    const [cpx, cpy] = rotPt(cpx0, cpy0);

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.classList.add('player-arm');
    path.setAttribute('d', `M${sx.toFixed(2)},${sy.toFixed(2)} Q${cpx.toFixed(2)},${cpy.toFixed(2)} ${ex.toFixed(2)},${ey.toFixed(2)}`);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#1a1a1a');
    path.setAttribute('stroke-width', '2.5');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('pointer-events', 'none');
    return path;
  }

  const leftArm = mkArm(-1);
  const rightArm = mkArm(1);

  // Insert before body circle so arms draw behind it
  g.insertBefore(leftArm, bodyCircle);
  g.insertBefore(rightArm, bodyCircle);
}

function openPlayerEdit(g) {
  select(g);
  const inp = document.getElementById('number-input');
  inp.value = g.dataset.label || ''; inp.focus(); inp.select();
}

// ─── Add Ball ─────────────────────────────────────────────────────────────────
// The three balls, as SVG inside the element's own group (origin 0,0, r=10).
//
// They are drawn rather than configured because only one of the three is a
// plain circle: Classic needs its panels and Ghost needs a dash pattern, and
// a shared circle with three sets of attribute overrides was harder to read
// than three pieces of art. Every ball carries its style in dataset.ballStyle
// so a save round-trips, and ballArt is the one place that knows the shapes —
// addBall draws with it and setBallStyle redraws with it.
export const BALL_STYLE_KEYS = ['plain', 'classic', 'ghost'];
export function ballArt(style) {
  if (style === 'classic') {
    // White ball, black centre pentagon, five seams running to the edge —
    // the shape everyone reads as a football even at this size.
    return '<circle cx="0" cy="0" r="10" fill="white" stroke="#333" stroke-width="1.5"/>' +
      '<path d="M0 -4.3 L4.09 -1.33 L2.53 3.48 L-2.53 3.48 L-4.09 -1.33 Z" fill="#222"/>' +
      '<g stroke="#222" stroke-width="1.4" stroke-linecap="round">' +
      '<path d="M0 -4.3 L0 -9.2"/><path d="M4.09 -1.33 L8.75 -2.84"/>' +
      '<path d="M2.53 3.48 L5.41 7.44"/><path d="M-2.53 3.48 L-5.41 7.44"/>' +
      '<path d="M-4.09 -1.33 L-8.75 -2.84"/></g>';
  }
  if (style === 'ghost') {
    // White dashes with a dark rim under them, drawn as two circles.
    //
    // Neither colour works alone. A white edge disappears on a pale pitch
    // and on a bright photograph; a dark edge disappears on a dark one, and
    // at the size a ball actually sits on screen it also swallowed its own
    // dashes, so Ghost just looked like a dirty Plain. Rimmed white reads on
    // grass, on white, on black and on a photo, and the dashes stay legible
    // because the light stroke sits on a darker one.
    //
    // The fill is light enough to still say "ball" rather than "ring" and
    // sheer enough that the dashes are what you notice.
    return '<circle cx="0" cy="0" r="10" fill="rgba(255,255,255,0.22)" ' +
      'stroke="#333" stroke-width="2.6" stroke-dasharray="3 2.5"/>' +
      '<circle cx="0" cy="0" r="10" fill="none" ' +
      'stroke="#fff" stroke-width="1.3" stroke-dasharray="3 2.5"/>';
  }
  return '<circle cx="0" cy="0" r="10" fill="white" stroke="#333" stroke-width="1.5"/>';
}

// Repaint a ball that already exists, keeping its hit area, position and
// everything else about it.
export function setBallStyle(g, style) {
  if (!g || g.dataset.type !== 'ball') return;
  if (!BALL_STYLE_KEYS.includes(style)) style = 'plain';
  g.dataset.ballStyle = style;
  g.querySelectorAll(':scope > *:not(.hit-area)').forEach(n => n.remove());
  g.insertAdjacentHTML('beforeend', ballArt(style));
}

export function addBall(x, y, style) {
  const id = 'ball-' + S.nextObjectId();
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('id', id); g.dataset.type = 'ball';
  const _ballScale = spawnScale('ball', 0.8);
  g.dataset.cx = x; g.dataset.cy = y; g.dataset.scale = String(_ballScale);
  const ns = 'http://www.w3.org/2000/svg';

  // Falls back to the armed style, which is what makes this work the same in
  // all three modes: each one calls addBall(x, y) and gets the coach's choice.
  if (!BALL_STYLE_KEYS.includes(style)) style = BALL_STYLE_KEYS.includes(S.ballStyle) ? S.ballStyle : 'plain';
  g.dataset.ballStyle = style;

  // Invisible hit area for easier touch tapping
  const hitArea = document.createElementNS(ns, 'circle');
  hitArea.classList.add('hit-area');
  hitArea.setAttribute('cx','0'); hitArea.setAttribute('cy','0'); hitArea.setAttribute('r','24');
  hitArea.setAttribute('fill','transparent'); hitArea.setAttribute('stroke','none');

  g.appendChild(hitArea);
  g.insertAdjacentHTML('beforeend', ballArt(style));
  g.setAttribute('transform', `translate(${x},${y}) scale(${_ballScale})`);
  makeDraggable(g);
  g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
  S.playersLayer.appendChild(g);
  return g;
}

// ─── Add Referee ─────────────────────────────────────────────────────────────
export function addReferee(x, y, label, fillColor, borderColor) {
  if (label === undefined) { _refCount++; label = _refCount === 1 ? 'R' : 'R' + _refCount; }
  fillColor = fillColor || '#1a1a1a';
  borderColor = borderColor || '#FBBF24';
  const isDark = S.isDarkColor(fillColor);
  const textColor = isDark ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.75)';

  const id = 'ref-' + S.nextObjectId();
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'referee';
  g.dataset.label = String(label);
  const _refScale = spawnScale('referee', 0.9);
  g.dataset.cx = x; g.dataset.cy = y; g.dataset.scale = String(_refScale);
  g.dataset.fillColor = fillColor;
  g.dataset.borderColor = borderColor;

  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circle.setAttribute('cx','0'); circle.setAttribute('cy','0'); circle.setAttribute('r','16');
  circle.setAttribute('fill', fillColor);
  circle.setAttribute('stroke', borderColor);
  circle.setAttribute('stroke-width','2.5');
  circle.setAttribute('filter', 'url(#player-shadow)');

  const numText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  numText.setAttribute('text-anchor','middle'); numText.setAttribute('dominant-baseline','central');
  numText.setAttribute('font-family','Poppins,sans-serif');
  numText.setAttribute('font-size','10'); numText.setAttribute('font-weight','700');
  numText.setAttribute('fill', textColor); numText.setAttribute('pointer-events','none');
  numText.textContent = label;

  const nameLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  nameLabel.setAttribute('class','player-name');
  nameLabel.setAttribute('text-anchor','middle'); nameLabel.setAttribute('dominant-baseline','hanging');
  nameLabel.setAttribute('font-family','Poppins,sans-serif');
  nameLabel.setAttribute('font-size','11'); nameLabel.setAttribute('font-weight','400');
  nameLabel.setAttribute('fill','rgba(255,255,255,0.9)');
  nameLabel.setAttribute('y','24'); nameLabel.setAttribute('pointer-events','none');
  nameLabel.style.display = 'none';

  const hitArea = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  hitArea.classList.add('hit-area');
  hitArea.setAttribute('cx','0'); hitArea.setAttribute('cy','0'); hitArea.setAttribute('r','28');
  hitArea.setAttribute('fill','transparent'); hitArea.setAttribute('stroke','none');

  g.appendChild(hitArea); g.appendChild(circle); g.appendChild(numText); g.appendChild(nameLabel);
  g.setAttribute('transform', `translate(${x},${y}) scale(${_refScale})`);
  makeDraggable(g);
  g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
  g.addEventListener('dblclick', e => { e.stopPropagation(); select(g); });
  S.playersLayer.appendChild(g);
  return g;
}

// ─── Add Cone ─────────────────────────────────────────────────────────────────
// ─── Disc Cone (training drills) ────────────────────────────────────────────
// A low-profile training marker: small flat disc with a darker base shadow.
// Color is configurable via dataset.color (defaults to yellow).
const DISC_COLORS = {
  yellow: { fill: '#FFD43B', stroke: '#C8A21E', shadow: 'rgba(0,0,0,0.28)' },
  red:    { fill: '#E63946', stroke: '#A8222E', shadow: 'rgba(0,0,0,0.28)' },
  blue:   { fill: '#3D6FE5', stroke: '#2A4FA3', shadow: 'rgba(0,0,0,0.28)' },
  orange: { fill: '#F58A1E', stroke: '#B85F11', shadow: 'rgba(0,0,0,0.28)' },
};
export function addDiscCone(x, y, color = 'yellow') {
  const id = 'disc-' + S.nextObjectId();
  const c = DISC_COLORS[color] || DISC_COLORS.yellow;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'disc-cone';
  const _discScale = spawnScale('disc-cone', 1);
  g.dataset.cx = x; g.dataset.cy = y; g.dataset.scale = String(_discScale);
  g.dataset.discColor = color;
  const ns = 'http://www.w3.org/2000/svg';

  // Drop shadow ellipse below
  const sh = document.createElementNS(ns, 'ellipse');
  sh.setAttribute('cx','0'); sh.setAttribute('cy','3');
  sh.setAttribute('rx','9'); sh.setAttribute('ry','2.2');
  sh.setAttribute('fill', c.shadow);
  sh.setAttribute('pointer-events','none');

  // Disc body — wider than tall, like a low-profile cone
  const disc = document.createElementNS(ns, 'ellipse');
  disc.setAttribute('cx','0'); disc.setAttribute('cy','0');
  disc.setAttribute('rx','8'); disc.setAttribute('ry','3.2');
  disc.setAttribute('fill', c.fill);
  disc.setAttribute('stroke', c.stroke);
  disc.setAttribute('stroke-width','1');

  // Small dark cap on top so it reads as a 3D dome
  const cap = document.createElementNS(ns, 'ellipse');
  cap.setAttribute('cx','0'); cap.setAttribute('cy','-1.2');
  cap.setAttribute('rx','2.6'); cap.setAttribute('ry','0.9');
  cap.setAttribute('fill','rgba(0,0,0,0.45)');
  cap.setAttribute('pointer-events','none');

  // Invisible hit area
  const hitArea = document.createElementNS(ns, 'circle');
  hitArea.classList.add('hit-area');
  hitArea.setAttribute('cx','0'); hitArea.setAttribute('cy','0'); hitArea.setAttribute('r','14');
  hitArea.setAttribute('fill','transparent'); hitArea.setAttribute('stroke','none');

  g.appendChild(hitArea);
  g.appendChild(sh);
  g.appendChild(disc);
  g.appendChild(cap);
  g.setAttribute('transform', `translate(${x},${y}) scale(${_discScale})`);
  makeDraggable(g);
  g.addEventListener('click', e => {
    if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); }
  });
  S.playersLayer.appendChild(g);
  return g;
}

// ─── Small Goal (training drills) ────────────────────────────────────────────
// A mini-net icon: solid back panel + criss-cross netting lines + two posts.
// Default colour: white. Used in the Training Builder; safe to use anywhere.
// ─── Slalom pole ─────────────────────────────────────────────────────────────
// Training equipment: a standing slalom/agility pole. Drawn as a standing bar
// with a base so it reads as vertical (like the small goal), and rotatable so
// coaches can lay a line of them at an angle.
const POLE_COLORS = {
  red:    '#E63946', yellow: '#FFD43B', blue: '#3D6FE5',
  green:  '#4ADE80', white:  '#F2F2F2', orange: '#F58A1E',
};
export function addPole(x, y, color = 'red') {
  const ns = 'http://www.w3.org/2000/svg';
  const id = 'pole-' + S.nextObjectId();
  const c = POLE_COLORS[color] || POLE_COLORS.red;
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'pole';
  const _sc = spawnScale('pole', 1);
  g.dataset.cx = x; g.dataset.cy = y; g.dataset.scale = String(_sc);
  g.dataset.rotation = '0'; g.dataset.poleColor = color;

  const sh = document.createElementNS(ns, 'ellipse');
  sh.setAttribute('cx','0'); sh.setAttribute('cy','9');
  sh.setAttribute('rx','5'); sh.setAttribute('ry','2');
  sh.setAttribute('fill','rgba(0,0,0,0.28)'); sh.setAttribute('pointer-events','none');

  const base = document.createElementNS(ns, 'ellipse');
  base.setAttribute('cx','0'); base.setAttribute('cy','8');
  base.setAttribute('rx','4.5'); base.setAttribute('ry','1.8');
  base.setAttribute('fill','#2a2a2a');

  const bar = document.createElementNS(ns, 'rect');
  bar.classList.add('pole-bar');
  bar.setAttribute('x','-2'); bar.setAttribute('y','-15');
  bar.setAttribute('width','4'); bar.setAttribute('height','23');
  bar.setAttribute('rx','2'); bar.setAttribute('fill', c);
  bar.setAttribute('stroke','rgba(0,0,0,0.25)'); bar.setAttribute('stroke-width','0.6');

  const shine = document.createElementNS(ns, 'rect');
  shine.setAttribute('x','-1.2'); shine.setAttribute('y','-14');
  shine.setAttribute('width','1.1'); shine.setAttribute('height','20');
  shine.setAttribute('rx','0.6'); shine.setAttribute('fill','rgba(255,255,255,0.35)');
  shine.setAttribute('pointer-events','none');

  const hit = document.createElementNS(ns, 'circle');
  hit.classList.add('hit-area');
  hit.setAttribute('cx','0'); hit.setAttribute('cy','-3'); hit.setAttribute('r','16');
  hit.setAttribute('fill','transparent'); hit.setAttribute('stroke','none');

  g.appendChild(hit); g.appendChild(sh); g.appendChild(base); g.appendChild(bar); g.appendChild(shine);
  g.setAttribute('transform', `translate(${x},${y}) rotate(0) scale(${_sc})`);
  S.playersLayer.appendChild(g);
  makeDraggable(g);
  g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
  return g;
}

// ─── Agility hoop ────────────────────────────────────────────────────────────
// Training equipment: a flat ring on the ground (agility/coordination hoop).
// A low, wide ellipse outline so it reads as lying on the grass. Scalable and
// rotatable.
const HOOP_COLORS = {
  yellow: '#FFD43B', red: '#E63946', blue: '#3D6FE5', green: '#4ADE80',
  orange: '#F58A1E', white: '#F2F2F2',
};
export function addHoop(x, y, color = 'yellow') {
  const ns = 'http://www.w3.org/2000/svg';
  const id = 'hoop-' + S.nextObjectId();
  const c = HOOP_COLORS[color] || HOOP_COLORS.yellow;
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'hoop';
  const _sc = spawnScale('hoop', 1);
  g.dataset.cx = x; g.dataset.cy = y; g.dataset.scale = String(_sc);
  g.dataset.rotation = '0'; g.dataset.hoopColor = color;

  const sh = document.createElementNS(ns, 'ellipse');
  sh.setAttribute('cx','0'); sh.setAttribute('cy','3');
  sh.setAttribute('rx','15'); sh.setAttribute('ry','6');
  sh.setAttribute('fill','rgba(0,0,0,0.16)'); sh.setAttribute('pointer-events','none');

  // Ring: thick coloured ellipse outline with a faint inner fill.
  const ring = document.createElementNS(ns, 'ellipse');
  ring.classList.add('hoop-ring');
  ring.setAttribute('cx','0'); ring.setAttribute('cy','0');
  ring.setAttribute('rx','15'); ring.setAttribute('ry','6');
  ring.setAttribute('fill','rgba(255,255,255,0.04)');
  ring.setAttribute('stroke', c); ring.setAttribute('stroke-width','2.6');

  // Highlight arc on the near edge for a bit of 3D depth.
  const hi = document.createElementNS(ns, 'path');
  hi.setAttribute('d','M -13 2.5 A 15 6 0 0 0 13 2.5');
  hi.setAttribute('fill','none'); hi.setAttribute('stroke','rgba(255,255,255,0.35)');
  hi.setAttribute('stroke-width','1'); hi.setAttribute('pointer-events','none');

  const hit = document.createElementNS(ns, 'ellipse');
  hit.classList.add('hit-area');
  hit.setAttribute('cx','0'); hit.setAttribute('cy','0'); hit.setAttribute('rx','16'); hit.setAttribute('ry','8');
  hit.setAttribute('fill','transparent'); hit.setAttribute('stroke','none');

  g.appendChild(hit); g.appendChild(sh); g.appendChild(ring); g.appendChild(hi);
  g.setAttribute('transform', `translate(${x},${y}) rotate(0) scale(${_sc})`);
  S.playersLayer.appendChild(g);
  makeDraggable(g);
  g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
  return g;
}

export function updatePoleColor(el, color) {
  el.dataset.poleColor = color;
  el.querySelector('.pole-bar')?.setAttribute('fill', POLE_COLORS[color] || color);
}

// ─── Free-kick mannequin ─────────────────────────────────────────────────────
// Training equipment: a human-silhouette dummy on a weighted base — used for
// walls, dribbling gates and passing lanes. Drawn standing up like the pole
// (shadow + base ellipse under a vertical body) so the two read as the same
// family of gear, and shares the pole's rotate + uniform-scale behaviour.
const MANNEQUIN_COLORS = {
  red:    '#E63946', yellow: '#FFD43B', blue: '#3D6FE5',
  black:  '#2E2E2E', white:  '#F2F2F2', orange: '#F58A1E',
};
export function addMannequin(x, y, color = 'red') {
  const ns = 'http://www.w3.org/2000/svg';
  const id = 'mannequin-' + S.nextObjectId();
  const c = MANNEQUIN_COLORS[color] || MANNEQUIN_COLORS.red;
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'mannequin';
  const _sc = spawnScale('mannequin', 1);
  g.dataset.cx = x; g.dataset.cy = y; g.dataset.scale = String(_sc);
  g.dataset.rotation = '0'; g.dataset.mannequinColor = color;

  const sh = document.createElementNS(ns, 'ellipse');
  sh.setAttribute('cx','0'); sh.setAttribute('cy','9');
  sh.setAttribute('rx','6'); sh.setAttribute('ry','2.2');
  sh.setAttribute('fill','rgba(0,0,0,0.28)'); sh.setAttribute('pointer-events','none');

  const base = document.createElementNS(ns, 'ellipse');
  base.setAttribute('cx','0'); base.setAttribute('cy','8');
  base.setAttribute('rx','5.4'); base.setAttribute('ry','2');
  base.setAttribute('fill','#2a2a2a');

  // Torso: shoulders wide at the top, tapering to the base — the classic
  // free-kick dummy outline. Head sits just above the shoulders.
  const body = document.createElementNS(ns, 'path');
  body.classList.add('mannequin-body');
  body.setAttribute('d', 'M -4.6,-9.4 Q -4.6,-11 -3,-11.3 L 3,-11.3 Q 4.6,-11 4.6,-9.4 L 3.5,0 L 2.3,7.4 L -2.3,7.4 L -3.5,0 Z');
  body.setAttribute('fill', c);
  body.setAttribute('stroke','rgba(0,0,0,0.28)'); body.setAttribute('stroke-width','0.6');

  const head = document.createElementNS(ns, 'circle');
  head.classList.add('mannequin-head');
  head.setAttribute('cx','0'); head.setAttribute('cy','-14'); head.setAttribute('r','2.6');
  head.setAttribute('fill', c);
  head.setAttribute('stroke','rgba(0,0,0,0.28)'); head.setAttribute('stroke-width','0.6');

  const shine = document.createElementNS(ns, 'path');
  shine.setAttribute('d', 'M -2.4,-9.6 L -1.5,-9.6 L -0.9,6.6 L -1.9,6.6 Z');
  shine.setAttribute('fill','rgba(255,255,255,0.30)');
  shine.setAttribute('pointer-events','none');

  const hit = document.createElementNS(ns, 'circle');
  hit.classList.add('hit-area');
  hit.setAttribute('cx','0'); hit.setAttribute('cy','-3'); hit.setAttribute('r','17');
  hit.setAttribute('fill','transparent'); hit.setAttribute('stroke','none');

  g.appendChild(hit); g.appendChild(sh); g.appendChild(base);
  g.appendChild(body); g.appendChild(head); g.appendChild(shine);
  g.setAttribute('transform', `translate(${x},${y}) rotate(0) scale(${_sc})`);
  S.playersLayer.appendChild(g);
  makeDraggable(g);
  g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
  return g;
}

export function updateMannequinColor(el, color) {
  el.dataset.mannequinColor = color;
  const c = MANNEQUIN_COLORS[color] || color;
  el.querySelector('.mannequin-body')?.setAttribute('fill', c);
  el.querySelector('.mannequin-head')?.setAttribute('fill', c);
}
export function updateHoopColor(el, color) {
  el.dataset.hoopColor = color;
  el.querySelector('.hoop-ring')?.setAttribute('stroke', HOOP_COLORS[color] || color);
}

// ─── Agility ladder ──────────────────────────────────────────────────────────
// Training equipment: a flat speed/agility ladder. Rotatable like the small
// goal — coaches lay these at angles across a grid — and drawn in perspective-
// free top-down so it reads as lying ON the grass rather than standing up.
export function addLadder(x, y) {
  const ns = 'http://www.w3.org/2000/svg';
  const id = 'ladder-' + S.nextObjectId();
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'ladder';
  const _ladderScale = spawnScale('ladder', 1);
  g.dataset.cx = x; g.dataset.cy = y;
  g.dataset.scale = String(_ladderScale);
  g.dataset.rotation = '0';
  g.dataset.rungs = '6';
  g.dataset.ladderColor = '#FBBF24';

  // Native geometry: 8 units tall, rungs every 8 units along the length.
  const HALF_H = 8;
  const RUNGS = 6;
  const HALF_W = (RUNGS * 8) / 2;

  const sh = document.createElementNS(ns, 'ellipse');
  sh.setAttribute('cx', '0'); sh.setAttribute('cy', HALF_H + 1.5);
  sh.setAttribute('rx', HALF_W); sh.setAttribute('ry', '2');
  sh.setAttribute('fill', 'rgba(0,0,0,0.22)');
  sh.setAttribute('pointer-events', 'none');

  const body = document.createElementNS(ns, 'g');
  body.classList.add('ladder-body');
  _buildLadderRungs(body, RUNGS, HALF_H, '#FBBF24');

  const hit = document.createElementNS(ns, 'rect');
  hit.classList.add('hit-area');
  hit.setAttribute('x', -HALF_W - 2); hit.setAttribute('y', -HALF_H - 4);
  hit.setAttribute('width', HALF_W * 2 + 4); hit.setAttribute('height', HALF_H * 2 + 8);
  hit.setAttribute('fill', 'transparent'); hit.setAttribute('stroke', 'none');

  g.appendChild(hit); g.appendChild(sh); g.appendChild(body);
  g.setAttribute('transform', `translate(${x},${y}) rotate(0) scale(${_ladderScale})`);
  S.playersLayer.appendChild(g);

  makeDraggable(g);
  g.addEventListener('click', e => {
    if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); }
  });
  return g;
}

// Redraws the rails + rungs. Shared by creation and by the rung-count/colour
// controls, so the two can never drift apart.
export function _buildLadderRungs(body, rungs, halfH, color) {
  while (body.firstChild) body.removeChild(body.firstChild);
  const ns = 'http://www.w3.org/2000/svg';
  const halfW = (rungs * 8) / 2;

  const rail = (yy) => {
    const l = document.createElementNS(ns, 'line');
    l.setAttribute('x1', -halfW); l.setAttribute('y1', yy);
    l.setAttribute('x2', halfW);  l.setAttribute('y2', yy);
    l.setAttribute('stroke', color); l.setAttribute('stroke-width', '1.8');
    l.setAttribute('stroke-linecap', 'round');
    return l;
  };
  body.appendChild(rail(-halfH));
  body.appendChild(rail(halfH));

  // Rung at every cell boundary, including both ends.
  for (let i = 0; i <= rungs; i++) {
    const rx = -halfW + i * 8;
    const r = document.createElementNS(ns, 'line');
    r.setAttribute('x1', rx); r.setAttribute('y1', -halfH);
    r.setAttribute('x2', rx); r.setAttribute('y2', halfH);
    r.setAttribute('stroke', color); r.setAttribute('stroke-width', '1.5');
    r.setAttribute('stroke-linecap', 'round');
    body.appendChild(r);
  }
}

export function updateLadder(el) {
  const body = el.querySelector('.ladder-body');
  if (!body) return;
  const rungs = parseInt(el.dataset.rungs || '6', 10);
  const color = el.dataset.ladderColor || '#FBBF24';
  _buildLadderRungs(body, rungs, 8, color);
  const halfW = (rungs * 8) / 2;
  const sh = el.querySelector('ellipse');
  if (sh) sh.setAttribute('rx', halfW);
  const hit = el.querySelector('.hit-area');
  if (hit) { hit.setAttribute('x', -halfW - 2); hit.setAttribute('width', halfW * 2 + 4); }
}

export function addSmallGoal(x, y) {
  const id = 'sgoal-' + S.nextObjectId();
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'small-goal';
  const _goalScale = spawnScale('small-goal', 1);
  g.dataset.cx = x; g.dataset.cy = y; g.dataset.scale = String(_goalScale);
  const ns = 'http://www.w3.org/2000/svg';

  // Drop shadow (subtle ellipse below)
  const sh = document.createElementNS(ns, 'ellipse');
  sh.setAttribute('cx','0'); sh.setAttribute('cy','7');
  sh.setAttribute('rx','14'); sh.setAttribute('ry','2.5');
  sh.setAttribute('fill','rgba(0,0,0,0.28)');
  sh.setAttribute('pointer-events','none');

  // Net translucent body
  const net = document.createElementNS(ns, 'rect');
  net.setAttribute('x','-13'); net.setAttribute('y','-6');
  net.setAttribute('width','26'); net.setAttribute('height','12');
  net.setAttribute('fill','rgba(255,255,255,0.18)');
  net.setAttribute('stroke','#ffffff');
  net.setAttribute('stroke-width','1.4');
  net.setAttribute('rx','1');

  // Netting cross-lines (a few thin verticals + 1 horizontal)
  const linesGroup = document.createElementNS(ns, 'g');
  linesGroup.setAttribute('stroke','#ffffff');
  linesGroup.setAttribute('stroke-width','0.55');
  linesGroup.setAttribute('opacity','0.85');
  linesGroup.setAttribute('pointer-events','none');
  [-9, -4.5, 0, 4.5, 9].forEach(vx => {
    const l = document.createElementNS(ns, 'line');
    l.setAttribute('x1', vx); l.setAttribute('y1', -6);
    l.setAttribute('x2', vx); l.setAttribute('y2', 6);
    linesGroup.appendChild(l);
  });
  const hLine = document.createElementNS(ns, 'line');
  hLine.setAttribute('x1','-13'); hLine.setAttribute('y1','0');
  hLine.setAttribute('x2','13'); hLine.setAttribute('y2','0');
  linesGroup.appendChild(hLine);

  // Posts (thicker side bars to read as a goal)
  const postL = document.createElementNS(ns, 'line');
  postL.setAttribute('x1','-13'); postL.setAttribute('y1','-6');
  postL.setAttribute('x2','-13'); postL.setAttribute('y2','6');
  postL.setAttribute('stroke','#ffffff');
  postL.setAttribute('stroke-width','2');
  postL.setAttribute('stroke-linecap','round');
  const postR = document.createElementNS(ns, 'line');
  postR.setAttribute('x1','13'); postR.setAttribute('y1','-6');
  postR.setAttribute('x2','13'); postR.setAttribute('y2','6');
  postR.setAttribute('stroke','#ffffff');
  postR.setAttribute('stroke-width','2');
  postR.setAttribute('stroke-linecap','round');

  // Invisible hit area for easier touch tapping
  const hitArea = document.createElementNS(ns, 'circle');
  hitArea.classList.add('hit-area');
  hitArea.setAttribute('cx','0'); hitArea.setAttribute('cy','0'); hitArea.setAttribute('r','18');
  hitArea.setAttribute('fill','transparent'); hitArea.setAttribute('stroke','none');

  g.appendChild(hitArea);
  g.appendChild(sh);
  g.appendChild(net);
  g.appendChild(linesGroup);
  g.appendChild(postL);
  g.appendChild(postR);
  g.setAttribute('transform', `translate(${x},${y}) scale(${_goalScale})`);
  makeDraggable(g);
  g.addEventListener('click', e => {
    if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); }
  });
  S.playersLayer.appendChild(g);
  return g;
}

export function addCone(x, y) {
  const id = 'cone-' + S.nextObjectId();
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('id', id); g.dataset.type = 'cone';
  const _coneScale = spawnScale('cone', 1);
  g.dataset.cx = x; g.dataset.cy = y; g.dataset.scale = String(_coneScale);
  const ns = 'http://www.w3.org/2000/svg';

  const sh = document.createElementNS(ns, 'ellipse');
  sh.setAttribute('cx','0'); sh.setAttribute('cy','8'); sh.setAttribute('rx','7'); sh.setAttribute('ry','2.5');
  sh.setAttribute('fill','rgba(0,0,0,0.3)'); sh.setAttribute('pointer-events','none');

  const tri = document.createElementNS(ns, 'polygon');
  tri.setAttribute('points','0,-10 8,8 -8,8');
  tri.setAttribute('fill','#ff8c00'); tri.setAttribute('stroke','#cc6600'); tri.setAttribute('stroke-width','1');

  const stripe = document.createElementNS(ns, 'line');
  stripe.setAttribute('x1','-5'); stripe.setAttribute('y1','2');
  stripe.setAttribute('x2','5'); stripe.setAttribute('y2','2');
  stripe.setAttribute('stroke','#ffb84d'); stripe.setAttribute('stroke-width','1.5');
  stripe.setAttribute('pointer-events','none');

  // Invisible hit area for easier touch tapping
  const hitArea = document.createElementNS(ns, 'circle');
  hitArea.classList.add('hit-area');
  hitArea.setAttribute('cx','0'); hitArea.setAttribute('cy','0'); hitArea.setAttribute('r','20');
  hitArea.setAttribute('fill','transparent'); hitArea.setAttribute('stroke','none');

  g.appendChild(hitArea); g.appendChild(sh); g.appendChild(tri); g.appendChild(stripe);
  g.setAttribute('transform', `translate(${x},${y}) scale(${_coneScale})`);
  makeDraggable(g);
  g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
  S.playersLayer.appendChild(g);
  return g;
}

// ─── Add Arrow ────────────────────────────────────────────────────────────────
export function addArrow(x1, y1, x2, y2, type) {
  type = type || S.arrowType;
  const id = 'arrow-' + S.nextObjectId();
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('id', id); g.dataset.type = 'arrow'; g.dataset.arrowType = type;
  const cx = (x1+x2)/2, cy = (y1+y2)/2;
  g.dataset.cx = cx; g.dataset.cy = cy;
  g.dataset.dx1 = x1-cx; g.dataset.dy1 = y1-cy;
  g.dataset.dx2 = x2-cx; g.dataset.dy2 = y2-cy;
  g.dataset.scale = '1'; g.dataset.rotation = '0';

  g.dataset.curve = '0';

  const st = S.ARROW_STYLES[type];

  // Width, dash and head all come from the same number, so an arrow drawn in
  // a drill is a smaller arrow rather than a board arrow with a dart on the
  // end. Stored on the element too: the edit panel, the save file and the
  // PNG exporter all read dataset.arrowWidth, and an arrow that left it
  // unset was read back as board-width by every one of them.
  const aScale = spawnScale('arrow', 1);
  const aWidth = +(ARROW_BASE_WIDTH * aScale).toFixed(2);
  g.dataset.arrowWidth = String(aWidth);
  g.dataset.arrowHeadScale = String(aScale);

  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  line.classList.add('arrow-line');
  line.setAttribute('stroke', st.color); line.setAttribute('stroke-width', String(aWidth));
  line.setAttribute('stroke-linecap','round'); line.setAttribute('fill', 'none');
  // Track the dash style by name so width changes can re-scale the pattern.
  // Map the legacy presets: '6,4' was always 'dashed', and only 'run' uses one.
  g.dataset.arrowDashStyle = st.dash ? 'dashed' : 'solid';
  const dash = st.dash ? computeArrowDash('dashed', aWidth) : '';
  if (dash) { line.setAttribute('stroke-dasharray', dash); g.dataset.arrowDash = dash; }
  if (st.marker !== 'none') {
    // At full size the shared markers in the page's own <defs> still serve;
    // scaled down, the arrow needs a head built to match.
    line.setAttribute('marker-end', aScale === 1
      ? st.marker
      : getOrCreateMarker(st.color, aScale, S.svg));
  }
  line.setAttribute('opacity','0.95');
  g.dataset.arrowOpacity = '0.95';

  // Over a photograph an arrow is competing with grass, shirts, shadows and
  // crowd, and a bare stroke loses: the eye reads it as part of the picture
  // rather than as something drawn ON the picture. A dark casing underneath
  // is what every broadcast telestrator does, and it is why their arrows read
  // instantly on any frame.
  //
  // drop-shadow rather than a second stroked path, because it covers the
  // ARROWHEAD and follows the dash pattern for free; a duplicate path would
  // need its own marker in its own colour and its own dasharray kept in step.
  // The board does not get this: it is a clean flat surface that was designed
  // for these arrows, and a shadow there is just grime.
  if (document.getElementById('image-bg')) {
    g.classList.add('arrow-cased');
    g.dataset.arrowCased = '1';
  }

  const hit = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  hit.classList.add('arrow-hit');
  hit.setAttribute('stroke','transparent'); hit.setAttribute('stroke-width','14');
  hit.setAttribute('fill', 'none');

  g.appendChild(line); g.appendChild(hit);
  updateArrowVisual(g);
  makeDraggable(g);
  g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
  S.objectsLayer.appendChild(g);
  return g;
}

// ─── Add Text Box ────────────────────────────────────────────────────────────
export function addTextBox(x, y, text) {
  text = text || 'Text';
  const id = 'txt-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'textbox';
  g.dataset.cx = x; g.dataset.cy = y;
  // A text box has no scale slider of its own — its size IS the font size, so
  // the training factor is applied to that rather than to dataset.scale.
  const _txtScale = spawnScale('textbox', 1);
  g.dataset.scale = '1'; g.dataset.rotation = '0';
  g.dataset.hw = String(60 * _txtScale); g.dataset.hh = String(20 * _txtScale);
  g.dataset.textContent = text;
  g.dataset.textSize = String(+(14 * _txtScale).toFixed(1));
  g.dataset.textColor = 'rgba(255,255,255,0.9)';
  g.dataset.textBg = 'rgba(0,0,0,0.5)';
  g.dataset.textAlign = 'center';

  const bg = document.createElementNS(ns, 'rect');
  bg.setAttribute('rx', '4'); bg.setAttribute('ry', '4');
  bg.setAttribute('fill', 'rgba(0,0,0,0.5)');
  bg.classList.add('textbox-bg');

  const txt = document.createElementNS(ns, 'text');
  txt.setAttribute('font-family', 'Poppins, sans-serif');
  txt.setAttribute('font-size', g.dataset.textSize);
  txt.setAttribute('font-weight', '400');
  txt.setAttribute('fill', 'rgba(255,255,255,0.9)');
  txt.setAttribute('pointer-events', 'none');

  g.appendChild(bg); g.appendChild(txt);
  S.playersLayer.appendChild(g);
  rewrapTextBox(g);

  makeDraggable(g);
  g.addEventListener('click', e => {
    if (S.tool !== 'select') return;
    e.stopPropagation();
    select(g);
  });
  g.addEventListener('dblclick', e => {
    e.stopPropagation();
    try { openTextBoxEdit(g); } catch(err) { console.error('openTextBoxEdit error:', err); }
  });
  // On mobile: touchstart preventDefault blocks click, so use touchend to open editor
  g.addEventListener('touchend', e => {
    if (S.tool !== 'select') return;
    // Only open editor on tap (no drag movement)
    if (!S.dragMoved) {
      setTimeout(() => {
        try { openTextBoxEdit(g); } catch(err) { console.error('openTextBoxEdit error:', err); }
      }, 50);
    }
  });
  return g;
}

// ─── Inline-overlay placement ───────────────────────────────────────────────
// The inline editors are HTML laid over an SVG element, so they need that
// element's position on SCREEN. getScreenCTM gives it on a flat board, but
// inside the 3D view's CSS perspective it quietly drops the projection, so the
// box would open some way off the text it is editing. zoom.js owns that
// projection; its helpers return null on a flat board, which is the ordinary
// case and still goes through the CTM below.
//
// The overlay stays an upright rectangle even over a tilted trapezoid. That is
// deliberate: it is a text field, and typing into a sheared one would be
// miserable. It sits on its element and is sized to it.
function screenPt(svgEl, ctm, x, y) {
  const p = window.__pitchToClient && window.__pitchToClient(x, y);
  if (p) return p;
  const q = svgEl.createSVGPoint(); q.x = x; q.y = y;
  return q.matrixTransform(ctm);
}
function screenScale(ctm, y) {
  const s = window.__pitchScaleAt && window.__pitchScaleAt(y);
  return s || ctm.a;
}
// A client point back to this svg's user space, the inverse of screenPt.
function pitchPt(svgEl, ctm, clientX, clientY) {
  const p = window.__pitchFromClient && window.__pitchFromClient(clientX, clientY);
  if (p) return p;
  const q = svgEl.createSVGPoint(); q.x = clientX; q.y = clientY;
  return q.matrixTransform(ctm.inverse());
}

// ─── Image element (uploaded photo / logo placed on the pitch) ──────────────
// Uses an SVG <image href="data:..."> with absolute coords (matching the
// shadow-rect pattern) so existing showZoneHandles + onZoneHandleDrag work for
// resize without modification. Rotation is applied to the parent g so all
// children (image + hit rect + clip ellipse) rotate together. Circle crop is
// a per-instance clipPath toggled via dataset.imgCrop.
export function addImage(x, y, dataUrl, naturalW, naturalH) {
  const id = 'img-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'image';
  g.dataset.cx = String(x); g.dataset.cy = String(y);
  g.dataset.scale = '1'; g.dataset.rotation = '0';

  // Base half-dimensions preserve the source aspect ratio
  const srcW = Number.isFinite(naturalW) && naturalW > 0 ? naturalW : 200;
  const srcH = Number.isFinite(naturalH) && naturalH > 0 ? naturalH : 200;
  const aspect = srcW / srcH;
  // Scale so the longer side is ~120px (60 half-units); preserve aspect
  let hw, hh;
  if (aspect >= 1) { hw = 60; hh = 60 / aspect; }
  else             { hh = 60; hw = 60 * aspect; }
  g.dataset.hw = String(hw); g.dataset.hh = String(hh);
  g.dataset.imgCrop = '0';
  g.dataset.imgAspect = String(aspect);
  g.dataset.imgHref = dataUrl;             // mirrored on the <image> for round-trip

  // Per-instance clipPath using userSpaceOnUse so its coords match the image
  const defs = document.createElementNS(ns, 'defs');
  const clipId = 'imgclip-' + id;
  const clip = document.createElementNS(ns, 'clipPath');
  clip.setAttribute('id', clipId);
  clip.setAttribute('clipPathUnits', 'userSpaceOnUse');
  const clipEllipse = document.createElementNS(ns, 'ellipse');
  clipEllipse.setAttribute('cx', String(x)); clipEllipse.setAttribute('cy', String(y));
  clipEllipse.setAttribute('rx', String(hw)); clipEllipse.setAttribute('ry', String(hh));
  clip.appendChild(clipEllipse);
  defs.appendChild(clip);
  g.appendChild(defs);
  // Stash the clip id so applyImageCrop can toggle it on/off
  g.dataset.imgClipId = clipId;

  const img = document.createElementNS(ns, 'image');
  img.setAttribute('href', dataUrl);
  img.setAttribute('x', String(x - hw)); img.setAttribute('y', String(y - hh));
  img.setAttribute('width', String(hw * 2)); img.setAttribute('height', String(hh * 2));
  img.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  img.classList.add('image-bitmap');
  g.appendChild(img);

  // Invisible hit rect so the whole rectangle is grabbable even when cropped
  const hit = document.createElementNS(ns, 'rect');
  hit.setAttribute('x', String(x - hw)); hit.setAttribute('y', String(y - hh));
  hit.setAttribute('width', String(hw * 2)); hit.setAttribute('height', String(hh * 2));
  hit.setAttribute('fill', 'transparent');
  hit.classList.add('image-hit');
  g.appendChild(hit);

  S.objectsLayer.appendChild(g);
  makeDraggable(g);
  g.addEventListener('click', e => {
    if (S.tool === 'select') {
      e.stopPropagation();
      select(g, { additive: e.ctrlKey || e.metaKey });
    }
  });
  return g;
}

function openTextBoxEdit(g) {
  select(g);
  // Also update sidebar textarea
  const sideInput = document.getElementById('textbox-input');
  sideInput.value = g.dataset.textContent || '';

  // Create inline overlay textarea on top of the SVG element
  const svgEl = document.getElementById('pitch-svg');
  const svgRect = svgEl.getBoundingClientRect();
  const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
  const hw = parseFloat(g.dataset.hw || '60'), hh = parseFloat(g.dataset.hh || '20');
  const rot = parseFloat(g.dataset.rotation || '0');
  const fontSize = parseFloat(g.dataset.textSize || '14');
  const align = g.dataset.textAlign || 'center';
  const textColor = g.dataset.textColor || 'rgba(255,255,255,0.9)';

  // Convert SVG coords to screen coords
  const ctm = svgEl.getScreenCTM();
  const s1 = screenPt(svgEl, ctm, cx - hw, cy - hh);
  const s2 = screenPt(svgEl, ctm, cx + hw, cy + hh);

  const ta = document.createElement('textarea');
  ta.value = g.dataset.textContent || '';
  ta.style.cssText = `
    position: fixed;
    left: ${s1.x}px; top: ${s1.y}px;
    width: ${s2.x - s1.x}px; height: ${s2.y - s1.y}px;
    background: transparent; border: 2px solid #C9A962; border-radius: 4px;
    color: ${textColor}; font-family: Poppins, sans-serif;
    font-size: ${fontSize * screenScale(ctm, cy)}px; font-weight: 400;
    text-align: ${align}; padding: 6px 8px;
    outline: none; resize: none; overflow: hidden;
    z-index: 9999; box-sizing: border-box;
    ${rot ? `transform: rotate(${rot}deg); transform-origin: center;` : ''}
  `;

  // Hide SVG text while editing
  const txtEl = g.querySelector('text');
  if (txtEl) txtEl.style.visibility = 'hidden';

  document.body.appendChild(ta);
  ta.focus();
  ta.select();

  function finishEdit() {
    const val = ta.value;
    g.dataset.textContent = val;
    sideInput.value = val;
    if (txtEl) txtEl.style.visibility = '';
    ta.remove();
    rewrapTextBox(g);
  }

  ta.addEventListener('blur', finishEdit);
  ta.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); ta.blur(); }
  });
  // Live update sidebar + SVG as user types
  ta.addEventListener('input', () => {
    g.dataset.textContent = ta.value;
    sideInput.value = ta.value;
  });
}

// Wrap text into lines that fit within box width, position bg + text
export function rewrapTextBox(g) {
  const ns = 'http://www.w3.org/2000/svg';
  const txt = g.querySelector('text');
  const bg = g.querySelector('.textbox-bg');
  if (!txt) return;

  const cx = parseFloat(g.dataset.cx);
  const cy = parseFloat(g.dataset.cy);
  const hw = parseFloat(g.dataset.hw || '60');
  const hh = parseFloat(g.dataset.hh || '20');
  const rot = parseFloat(g.dataset.rotation || '0');
  const fontSize = parseFloat(g.dataset.textSize || '14');
  const content = g.dataset.textContent || '';
  const pad = 8;
  const boxInnerW = hw * 2 - pad * 2;

  // Clear old tspans
  txt.innerHTML = '';
  txt.setAttribute('font-size', fontSize);

  // Create a temporary text for measuring word widths
  const measure = document.createElementNS(ns, 'text');
  measure.setAttribute('font-family', 'Poppins, sans-serif');
  measure.setAttribute('font-size', fontSize);
  measure.setAttribute('font-weight', '400');
  measure.style.visibility = 'hidden';
  S.svg.appendChild(measure);

  // Split by explicit newlines, then wrap words within each paragraph
  const paragraphs = content.split('\n');
  const lines = [];
  for (const para of paragraphs) {
    if (para.trim() === '') { lines.push(''); continue; }
    const words = para.split(/\s+/);
    let currentLine = '';
    for (const word of words) {
      const testLine = currentLine ? currentLine + ' ' + word : word;
      measure.textContent = testLine;
      if (measure.getComputedTextLength() > boxInnerW && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);
  }
  measure.remove();

  if (lines.length === 0) lines.push('');

  // Create tspan elements with alignment
  const align = g.dataset.textAlign || 'center';
  const lineHeight = fontSize * 1.35;
  // Vertically center: position first baseline so the text block is centered at cy
  // baseline offset ~0.35em accounts for glyph ascender vs descender balance
  const startY = cy - (lines.length - 1) * lineHeight / 2 + fontSize * 0.35;

  // X position depends on alignment
  const textX = align === 'left' ? (cx - hw + pad)
              : align === 'right' ? (cx + hw - pad)
              : cx;

  lines.forEach((line, i) => {
    const tspan = document.createElementNS(ns, 'tspan');
    tspan.setAttribute('x', textX);
    tspan.setAttribute('y', startY + i * lineHeight);
    tspan.textContent = line || '\u00A0';
    txt.appendChild(tspan);
  });

  const anchorMap = { left: 'start', center: 'middle', right: 'end' };
  txt.setAttribute('text-anchor', anchorMap[align] || 'middle');
  if (rot) txt.setAttribute('transform', `rotate(${rot},${cx},${cy})`);
  else txt.removeAttribute('transform');

  // Position background rect
  if (bg) {
    bg.setAttribute('x', cx - hw);
    bg.setAttribute('y', cy - hh);
    bg.setAttribute('width', hw * 2);
    bg.setAttribute('height', hh * 2);
    if (rot) bg.setAttribute('transform', `rotate(${rot},${cx},${cy})`);
    else bg.removeAttribute('transform');
    bg.setAttribute('fill', g.dataset.textBg === 'none' ? 'transparent' : (g.dataset.textBg || 'rgba(0,0,0,0.5)'));
  }
}

// Legacy alias
export function updateTextBoxBg(g) { rewrapTextBox(g); }

// ─── Add Headline ────────────────────────────────────────────────────────────
export function addHeadline(x, y, title, body) {
  title = title || 'Your headline here';
  body = body || 'Add a short description or key idea.';
  const id = 'hl-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'headline';
  g.dataset.cx = x; g.dataset.cy = y;
  g.dataset.scale = '1'; g.dataset.rotation = '0';
  g.dataset.hw = '130'; g.dataset.hh = '40';
  g.dataset.hlTitle = title;
  g.dataset.hlBody = body;
  g.dataset.hlBarColor = '#4FC3F7';
  g.dataset.hlTitleSize = '16';
  g.dataset.hlBodySize = '12';
  g.dataset.hlTextColor = 'rgba(255,255,255,0.9)';
  g.dataset.hlBg = 'none';

  // Background rect
  const bg = document.createElementNS(ns, 'rect');
  bg.setAttribute('rx', '4'); bg.setAttribute('ry', '4');
  bg.setAttribute('fill', 'transparent');
  bg.classList.add('headline-bg');

  // Vertical accent bar
  const bar = document.createElementNS(ns, 'rect');
  bar.setAttribute('rx', '2'); bar.setAttribute('ry', '2');
  bar.setAttribute('fill', '#4FC3F7');
  bar.classList.add('headline-bar');

  // Title text
  const titleEl = document.createElementNS(ns, 'text');
  titleEl.classList.add('headline-title');
  titleEl.setAttribute('font-family', 'Poppins, sans-serif');
  titleEl.setAttribute('font-size', '16');
  titleEl.setAttribute('font-weight', '700');
  titleEl.setAttribute('fill', 'rgba(255,255,255,0.9)');
  titleEl.setAttribute('pointer-events', 'none');

  // Body text
  const bodyEl = document.createElementNS(ns, 'text');
  bodyEl.classList.add('headline-body');
  bodyEl.setAttribute('font-family', 'Poppins, sans-serif');
  bodyEl.setAttribute('font-size', '12');
  bodyEl.setAttribute('font-weight', '400');
  bodyEl.setAttribute('fill', 'rgba(255,255,255,0.7)');
  bodyEl.setAttribute('pointer-events', 'none');

  g.appendChild(bg); g.appendChild(bar); g.appendChild(titleEl); g.appendChild(bodyEl);
  S.playersLayer.appendChild(g);
  rewrapHeadline(g);

  makeDraggable(g);
  g.addEventListener('click', e => {
    if (S.tool !== 'select') return;
    e.stopPropagation();
    select(g);
  });
  g.addEventListener('dblclick', e => {
    e.stopPropagation();
    openHeadlineEdit(g, e);
  });
  return g;
}

// ─── Inline Headline Editing ─────────────────────────────────────────────────
export function openHeadlineEdit(g, evt) {
  select(g);

  const svgEl = document.getElementById('pitch-svg');
  const ctm = svgEl.getScreenCTM();
  const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
  const hw = parseFloat(g.dataset.hw || '130'), hh = parseFloat(g.dataset.hh || '40');
  const rot = parseFloat(g.dataset.rotation || '0');
  const titleSize = parseFloat(g.dataset.hlTitleSize || '16');
  const bodySize = parseFloat(g.dataset.hlBodySize || '12');
  const textColor = g.dataset.hlTextColor || 'rgba(255,255,255,0.9)';
  const barW = 4, padL = 14;

  // Convert SVG bounding box to screen coords (text area, excluding bar)
  const s1 = screenPt(svgEl, ctm, cx - hw + barW + padL, cy - hh);
  const s2 = screenPt(svgEl, ctm, cx + hw, cy + hh);

  const scale = screenScale(ctm, cy); // on-screen px per pitch unit
  const overlayW = s2.x - s1.x;
  const overlayH = s2.y - s1.y;

  // Determine if click was on title or body (use midpoint heuristic)
  let focusBody = false;
  if (evt) {
    const titleEl = g.querySelector('.headline-title');
    const bodyEl = g.querySelector('.headline-body');
    if (titleEl && bodyEl) {
      const titleBBox = titleEl.getBBox();
      const bodyBBox = bodyEl.getBBox();
      const midY = (titleBBox.y + titleBBox.height + bodyBBox.y) / 2;
      // Convert click to SVG coords
      const svgClick = pitchPt(svgEl, ctm, evt.clientX, evt.clientY);
      if (svgClick.y > midY) focusBody = true;
    }
  }

  // Create overlay container
  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position: fixed; left: ${s1.x}px; top: ${s1.y}px;
    width: ${overlayW}px; height: ${overlayH}px;
    display: flex; flex-direction: column; justify-content: center;
    padding: 6px 8px; gap: 2px;
    border: 2px solid #4FC3F7; border-radius: 4px;
    background: rgba(0,0,0,0.3); backdrop-filter: blur(4px);
    z-index: 9999; box-sizing: border-box;
    ${rot ? `transform: rotate(${rot}deg); transform-origin: center;` : ''}
  `;

  // Title input
  const titleInput = document.createElement('input');
  titleInput.type = 'text';
  titleInput.value = g.dataset.hlTitle || '';
  titleInput.placeholder = 'Headline';
  titleInput.style.cssText = `
    background: transparent; border: none; outline: none;
    color: ${textColor}; font-family: Poppins, sans-serif;
    font-size: ${titleSize * scale}px; font-weight: 700;
    width: 100%; padding: 0; margin: 0; line-height: 1.3;
  `;

  // Body input
  const bodyInput = document.createElement('textarea');
  bodyInput.value = g.dataset.hlBody || '';
  bodyInput.placeholder = 'Description';
  bodyInput.style.cssText = `
    background: transparent; border: none; outline: none;
    color: ${textColor}; opacity: 0.7; font-family: Poppins, sans-serif;
    font-size: ${bodySize * scale}px; font-weight: 400;
    width: 100%; padding: 0; margin: 0; line-height: 1.4;
    resize: none; overflow: hidden; flex: 1;
  `;

  overlay.appendChild(titleInput);
  overlay.appendChild(bodyInput);

  // Hide SVG text while editing
  const titleEl = g.querySelector('.headline-title');
  const bodyEl = g.querySelector('.headline-body');
  if (titleEl) titleEl.style.visibility = 'hidden';
  if (bodyEl) bodyEl.style.visibility = 'hidden';

  document.body.appendChild(overlay);

  // Focus the right field
  if (focusBody) { bodyInput.focus(); bodyInput.select(); }
  else { titleInput.focus(); titleInput.select(); }

  // Sync sidebar inputs
  const sideTitleInput = document.getElementById('headline-title-input');
  const sideBodyInput = document.getElementById('headline-body-input');

  let finished = false;
  function finishEdit() {
    if (finished) return;
    finished = true;
    g.dataset.hlTitle = titleInput.value;
    g.dataset.hlBody = bodyInput.value;
    if (sideTitleInput) sideTitleInput.value = titleInput.value;
    if (sideBodyInput) sideBodyInput.value = bodyInput.value;
    if (titleEl) titleEl.style.visibility = '';
    if (bodyEl) bodyEl.style.visibility = '';
    overlay.remove();
    rewrapHeadline(g);
  }

  // Close on click outside
  function onDocClick(e) {
    if (!overlay.contains(e.target)) {
      document.removeEventListener('mousedown', onDocClick, true);
      finishEdit();
    }
  }
  setTimeout(() => document.addEventListener('mousedown', onDocClick, true), 0);

  // Escape to close
  overlay.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); finishEdit(); }
  });

  // Live update as user types
  titleInput.addEventListener('input', () => {
    g.dataset.hlTitle = titleInput.value;
    if (sideTitleInput) sideTitleInput.value = titleInput.value;
  });
  bodyInput.addEventListener('input', () => {
    g.dataset.hlBody = bodyInput.value;
    if (sideBodyInput) sideBodyInput.value = bodyInput.value;
  });

  // Tab between fields
  titleInput.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); bodyInput.focus(); }
    if (e.key === 'Enter') { e.preventDefault(); bodyInput.focus(); }
  });
  bodyInput.addEventListener('keydown', e => {
    if (e.key === 'Tab' && e.shiftKey) { e.preventDefault(); titleInput.focus(); }
  });
}

export function rewrapHeadline(g) {
  const ns = 'http://www.w3.org/2000/svg';
  const bg = g.querySelector('.headline-bg');
  const bar = g.querySelector('.headline-bar');
  const titleEl = g.querySelector('.headline-title');
  const bodyEl = g.querySelector('.headline-body');
  if (!titleEl || !bodyEl) return;

  const cx = parseFloat(g.dataset.cx);
  const cy = parseFloat(g.dataset.cy);
  const hw = parseFloat(g.dataset.hw || '130');
  const hh = parseFloat(g.dataset.hh || '40');
  const rot = parseFloat(g.dataset.rotation || '0');
  const titleSize = parseFloat(g.dataset.hlTitleSize || '16');
  const bodySize = parseFloat(g.dataset.hlBodySize || '12');
  const barColor = g.dataset.hlBarColor || '#4FC3F7';
  const textColor = g.dataset.hlTextColor || 'rgba(255,255,255,0.9)';
  const bgColor = g.dataset.hlBg || 'none';
  const title = g.dataset.hlTitle || '';
  const body = g.dataset.hlBody || '';

  const barW = 4;
  const padL = 14; // left padding after bar
  const padR = 10;
  const padY = 10;
  const textAreaW = hw * 2 - barW - padL - padR;

  // Update bar
  if (bar) {
    bar.setAttribute('x', cx - hw + 4);
    bar.setAttribute('y', cy - hh + padY);
    bar.setAttribute('width', barW);
    bar.setAttribute('height', hh * 2 - padY * 2);
    bar.setAttribute('fill', barColor);
    if (rot) bar.setAttribute('transform', `rotate(${rot},${cx},${cy})`);
    else bar.removeAttribute('transform');
  }

  // Update bg
  if (bg) {
    bg.setAttribute('x', cx - hw); bg.setAttribute('y', cy - hh);
    bg.setAttribute('width', hw * 2); bg.setAttribute('height', hh * 2);
    bg.setAttribute('fill', bgColor === 'none' ? 'transparent' : bgColor);
    if (rot) bg.setAttribute('transform', `rotate(${rot},${cx},${cy})`);
    else bg.removeAttribute('transform');
  }

  const textStartX = cx - hw + barW + padL;

  // Measure helper
  function wrapText(content, fontSize, maxW) {
    const measure = document.createElementNS(ns, 'text');
    measure.setAttribute('font-family', 'Poppins, sans-serif');
    measure.setAttribute('font-size', fontSize);
    measure.setAttribute('font-weight', fontSize === titleSize ? '700' : '400');
    measure.style.visibility = 'hidden';
    S.svg.appendChild(measure);
    const paragraphs = content.split('\n');
    const lines = [];
    for (const para of paragraphs) {
      if (para.trim() === '') { lines.push(''); continue; }
      const words = para.split(/\s+/);
      let cur = '';
      for (const w of words) {
        const test = cur ? cur + ' ' + w : w;
        measure.textContent = test;
        if (measure.getComputedTextLength() > maxW && cur) { lines.push(cur); cur = w; }
        else cur = test;
      }
      if (cur) lines.push(cur);
    }
    measure.remove();
    return lines.length ? lines : [''];
  }

  // Wrap title
  const titleLines = wrapText(title, titleSize, textAreaW);
  const titleLineH = titleSize * 1.3;

  // Wrap body
  const bodyLines = wrapText(body, bodySize, textAreaW);
  const bodyLineH = bodySize * 1.4;

  // Layout: start from top with padding
  const totalTitleH = titleLines.length * titleLineH;
  const gapBetween = 3;
  const totalBodyH = bodyLines.length * bodyLineH;
  const totalContentH = totalTitleH + gapBetween + totalBodyH;
  const startY = cy - totalContentH / 2;

  // Render title tspans
  titleEl.innerHTML = '';
  titleEl.setAttribute('font-size', titleSize);
  titleEl.setAttribute('fill', textColor);
  titleEl.setAttribute('text-anchor', 'start');
  titleLines.forEach((line, i) => {
    const tspan = document.createElementNS(ns, 'tspan');
    tspan.setAttribute('x', textStartX);
    tspan.setAttribute('y', startY + i * titleLineH + titleSize * 0.85);
    tspan.textContent = line || '\u00A0';
    titleEl.appendChild(tspan);
  });
  if (rot) titleEl.setAttribute('transform', `rotate(${rot},${cx},${cy})`);
  else titleEl.removeAttribute('transform');

  // Render body tspans
  bodyEl.innerHTML = '';
  bodyEl.setAttribute('font-size', bodySize);
  bodyEl.setAttribute('fill', textColor);
  bodyEl.setAttribute('text-anchor', 'start');
  bodyEl.setAttribute('opacity', '0.7');
  const bodyStartY = startY + totalTitleH + gapBetween;
  bodyLines.forEach((line, i) => {
    const tspan = document.createElementNS(ns, 'tspan');
    tspan.setAttribute('x', textStartX);
    tspan.setAttribute('y', bodyStartY + i * bodyLineH + bodySize * 0.85);
    tspan.textContent = line || '\u00A0';
    bodyEl.appendChild(tspan);
  });
  if (rot) bodyEl.setAttribute('transform', `rotate(${rot},${cx},${cy})`);
  else bodyEl.removeAttribute('transform');
}

// ─── Add Shadow/Zone ──────────────────────────────────────────────────────────
// opts.fromClick: the coach just clicked an empty bit of pitch to place this.
// A zone is the one element whose size is part of what it means — you point at
// the corner of the space you have in mind, not at its middle — and centring it
// on the click put half the box somewhere nobody asked for, over the touchline
// as often as not. Every other caller (loading a save, pasting, swapping a
// zone's shape) passes a centre it already knows and must keep it.
export function addShadow(x, y, type, opts) {
  const id = 'shadow-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id); g.dataset.type = type;
  const defHw = type === 'shadow-rect' ? 80 : 55;
  const defHh = type === 'shadow-rect' ? 45 : 30;
  // A dragged zone brings its own half-size; a clicked one takes the default
  // and is nudged so the click lands on its top-left corner rather than its
  // middle. x,y is the CENTRE either way by the time it is stored.
  const hw = (opts && opts.hw > 0) ? opts.hw : defHw;
  const hh = (opts && opts.hh > 0) ? opts.hh : defHh;
  if (opts && opts.fromClick) { x += hw; y += hh; }
  g.dataset.cx = x; g.dataset.cy = y; g.dataset.scale = '1'; g.dataset.rotation = '0';
  g.dataset.hw = String(hw); g.dataset.hh = String(hh);
  g.dataset.zoneLabel = '';

  let shape;
  if (type === 'shadow-circle') {
    shape = document.createElementNS(ns, 'ellipse');
    shape.setAttribute('cx', x); shape.setAttribute('cy', y);
    shape.setAttribute('rx', hw); shape.setAttribute('ry', hh);
  } else {
    shape = document.createElementNS(ns, 'rect');
    shape.setAttribute('x', x - hw); shape.setAttribute('y', y - hh);
    shape.setAttribute('width', hw * 2); shape.setAttribute('height', hh * 2); shape.setAttribute('rx','4');
    // Default rect to "Rondo" (possession) look — white/faded.
    // Session Builder used to be left blank, on the reasoning that a drill's
    // zone is often just the pitch area and a stray "4v3" would follow the
    // drill into the library. In practice coaches were typing the same label
    // back in by hand, so the placeholder is now the same in both: a wrong
    // suggestion is one click to clear, a missing one is a trip to the panel.
    g.dataset.zoneLabel = '4v3';
    g.dataset.zonePurpose = 'possession';
    g.dataset.zoneFillStyle = 'faded';
    g.dataset.zoneHex = '#ffffff';
  }
  const isRect = type === 'shadow-rect';
  shape.setAttribute('fill', isRect ? 'rgba(255,255,255,0.08)' : 'rgba(79,156,249,0.18)');
  shape.setAttribute('stroke', isRect ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.5)');
  shape.setAttribute('stroke-width', isRect ? '1.5' : '1.5');
  shape.setAttribute('stroke-dasharray', isRect ? '4,3' : '4,3');

  // Label text (hidden until user types something)
  const label = document.createElementNS(ns, 'text');
  label.classList.add('zone-label');
  label.setAttribute('font-size', '14');
  label.setAttribute('font-family', 'Inter, system-ui, sans-serif');
  label.setAttribute('font-weight', '600');
  label.setAttribute('pointer-events', 'none');
  label.setAttribute('dominant-baseline', 'hanging');
  label.textContent = '';
  label.style.display = 'none';

  g.appendChild(shape);
  g.appendChild(label);
  makeDraggable(g);
  g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
  g.addEventListener('dblclick', e => {
    e.stopPropagation();
    select(g);
    setTimeout(() => {
      const inp = document.getElementById('zone-label-input');
      if (inp) { inp.focus(); inp.select(); }
    }, 50);
  });
  S.objectsLayer.appendChild(g);
  updateShadowLabel(g);
  return g;
}

// Update zone label position (after move/resize/rotate)
export function updateShadowLabel(el) {
  if (!el) return;
  let label = el.querySelector('.zone-label');
  const text = el.dataset.zoneLabel || '';
  // Freeform ("Custom") zones — and shapes converted while label-less — have no
  // label element; build it on demand so typing a label always works.
  if (!label) {
    if (!text) return;
    const ns = 'http://www.w3.org/2000/svg';
    label = document.createElementNS(ns, 'text');
    label.classList.add('zone-label');
    label.setAttribute('font-family', 'Inter, system-ui, sans-serif');
    label.setAttribute('font-weight', '600');
    label.setAttribute('pointer-events', 'none');
    el.appendChild(label);
  }
  label.textContent = text;
  label.style.display = text ? '' : 'none';
  if (!text) return;

  const t = el.dataset.type;
  const cx = parseFloat(el.dataset.cx);
  const cy = parseFloat(el.dataset.cy);
  const scale = parseFloat(el.dataset.scale || '1');
  const hw = parseFloat(el.dataset.hw || '30') * scale;
  const hh = parseFloat(el.dataset.hh || '20') * scale;
  const padX = 10 * scale;
  const padY = 8 * scale;

  const labelPos = el.dataset.zoneLabelPos || 'top-left';

  if (t === 'shadow-rect') {
    if (labelPos === 'bottom-left') {
      label.setAttribute('x', cx - hw + padX);
      label.setAttribute('y', cy + hh - padY * 1.8);
      label.setAttribute('text-anchor', 'start');
      label.setAttribute('dominant-baseline', 'auto');
    } else {
      label.setAttribute('x', cx - hw + padX);
      label.setAttribute('y', cy - hh + padY);
      label.setAttribute('text-anchor', 'start');
      label.setAttribute('dominant-baseline', 'hanging');
    }
  } else {
    // Ellipse: center horizontally and vertically
    label.setAttribute('x', cx);
    label.setAttribute('y', cy);
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('dominant-baseline', 'central');
  }

  // Apply same rotation as shape
  const rot = parseFloat(el.dataset.rotation || '0');
  if (rot) label.setAttribute('transform', `rotate(${rot},${cx},${cy})`);
  else label.removeAttribute('transform');

  // Scale font size with zone scale (use custom size if set)
  const baseFontSize = parseFloat(el.dataset.zoneLabelSize || '14');
  const fontSize = baseFontSize * scale;
  label.setAttribute('font-size', fontSize);

  // Label colour: use explicit text colour if set, else match border colour
  if (el.dataset.zoneTextColor) {
    label.setAttribute('fill', el.dataset.zoneTextColor);
  } else {
    const borderColor = el.dataset.savedStroke || el.querySelector('rect,ellipse,.freeform-shape')?.getAttribute('stroke');
    if (borderColor) label.setAttribute('fill', borderColor);
  }
}

// ─── Marker ──────────────────────────────────────────────────────────────────
// Compact 3D-radar highlight for marking players on match screenshots.
// Built at origin and positioned via translate() — same as player elements.
export function addMarker(x, y) {
  const id = 'marker-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'marker';
  g.dataset.cx = x; g.dataset.cy = y;
  g.dataset.scale = '1'; g.dataset.rotation = '0';
  g.dataset.markerName = '';
  g.dataset.borderColor = 'rgba(255,255,255,0.85)';
  g.dataset.bgColor = 'rgba(255,255,255,0.10)';
  g.dataset.lineColor = 'rgba(255,255,255,0.5)';
  g.dataset.markerOpacity = '1';

  // ── SVG defs: radial gradient for 3D ground-glow ────────────────────────
  const defs = document.createElementNS(ns, 'defs');
  const glowId = 'mglow-' + id;
  const glowGrad = document.createElementNS(ns, 'radialGradient');
  glowGrad.setAttribute('id', glowId);
  const gs1 = document.createElementNS(ns, 'stop');
  gs1.setAttribute('offset', '0%');  gs1.setAttribute('stop-color', 'rgba(255,255,255,0.18)');
  const gs2 = document.createElementNS(ns, 'stop');
  gs2.setAttribute('offset', '70%'); gs2.setAttribute('stop-color', 'rgba(255,255,255,0.05)');
  const gs3 = document.createElementNS(ns, 'stop');
  gs3.setAttribute('offset', '100%'); gs3.setAttribute('stop-color', 'rgba(255,255,255,0)');
  glowGrad.appendChild(gs1); glowGrad.appendChild(gs2); glowGrad.appendChild(gs3);
  defs.appendChild(glowGrad);

  // ── Spotlight highlight gradients (used when Highlight toggle is on) ─────
  const beamGradId = 'mbeam-' + id;
  const spotGlowGradId = 'msglow-' + id;
  const spotRingGradId = 'msring-' + id;
  const beamGrad = document.createElementNS(ns, 'linearGradient');
  beamGrad.setAttribute('id', beamGradId);
  beamGrad.setAttribute('x1', '0'); beamGrad.setAttribute('y1', '0');
  beamGrad.setAttribute('x2', '0'); beamGrad.setAttribute('y2', '1');
  beamGrad.innerHTML = `
    <stop offset="0" stop-color="rgba(255,255,255,1)"/>
    <stop offset="0.2" stop-color="rgba(255,255,255,0.7)"/>
    <stop offset="0.5" stop-color="rgba(255,255,255,0.3)"/>
    <stop offset="0.8" stop-color="rgba(255,255,255,0.08)"/>
    <stop offset="1" stop-color="rgba(255,255,255,0)"/>`;
  defs.appendChild(beamGrad);
  const spotGlowGrad = document.createElementNS(ns, 'radialGradient');
  spotGlowGrad.setAttribute('id', spotGlowGradId);
  spotGlowGrad.innerHTML = `
    <stop offset="0" stop-color="rgba(255,255,255,0.85)"/>
    <stop offset="0.4" stop-color="rgba(255,255,255,0.4)"/>
    <stop offset="1" stop-color="rgba(255,255,255,0)"/>`;
  defs.appendChild(spotGlowGrad);
  const spotRingGrad = document.createElementNS(ns, 'radialGradient');
  spotRingGrad.setAttribute('id', spotRingGradId);
  spotRingGrad.innerHTML = `
    <stop offset="0" stop-color="rgba(255,255,255,0.4)"/>
    <stop offset="1" stop-color="rgba(255,255,255,0.15)"/>`;
  defs.appendChild(spotRingGrad);

  g.appendChild(defs);

  // ── Highlight beam group (hidden by default, toggled via marker panel) ───
  // Contains the beam cone, base glow, and ring fill — all in the marker's
  // local coords so they translate/scale with the marker. Placed FIRST so
  // it draws behind the marker visuals (beam appears to land ON the marker).
  // Pointer events stay enabled so clicking the beam drags the marker (the
  // mousedown bubbles up to the marker g and triggers makeDraggable).
  const hlGroup = document.createElementNS(ns, 'g');
  hlGroup.classList.add('marker-highlight');
  hlGroup.style.display = 'none';
  // Beam path (path d set later in applyTransform once we know cy)
  const hlBeam = document.createElementNS(ns, 'path');
  hlBeam.classList.add('mh-beam');
  hlBeam.setAttribute('fill', `url(#${beamGradId})`);
  hlBeam.setAttribute('filter', 'url(#spotlight-cone-blur)');
  // Base glow (1.5x marker ring radius, blurred)
  const hlGlow = document.createElementNS(ns, 'ellipse');
  hlGlow.classList.add('mh-glow');
  hlGlow.setAttribute('cx', 0); hlGlow.setAttribute('cy', 0);
  hlGlow.setAttribute('rx', 26); hlGlow.setAttribute('ry', 8.4);
  hlGlow.setAttribute('fill', `url(#${spotGlowGradId})`);
  hlGlow.setAttribute('filter', 'url(#spotlight-glow-blur)');
  // Ring fill (overlays the marker's regular ring)
  const hlRing = document.createElementNS(ns, 'ellipse');
  hlRing.classList.add('mh-ring');
  hlRing.setAttribute('cx', 0); hlRing.setAttribute('cy', 0);
  hlRing.setAttribute('rx', 17); hlRing.setAttribute('ry', 5.4);
  hlRing.setAttribute('fill', `url(#${spotRingGradId})`);
  hlRing.setAttribute('stroke', 'none');
  hlGroup.appendChild(hlBeam);
  hlGroup.appendChild(hlGlow);
  hlGroup.appendChild(hlRing);

  // ── Outer glow (ambient ground projection) ──────────────────────────────
  const glow = document.createElementNS(ns, 'ellipse');
  glow.setAttribute('cx', 0); glow.setAttribute('cy', 1.2);
  glow.setAttribute('rx', 24); glow.setAttribute('ry', 7.8);
  glow.setAttribute('fill', `url(#${glowId})`);
  glow.classList.add('marker-glow');
  glow.setAttribute('pointer-events', 'none');

  // ── Main ring (ground radar ellipse — wide, flat = perspective) ─────────
  // Fill only; the border is drawn by the .marker-rim crescent below so it
  // can be thicker at the bottom than the top (3D perspective ring).
  const ring = document.createElementNS(ns, 'ellipse');
  ring.setAttribute('cx', 0); ring.setAttribute('cy', 0);
  ring.setAttribute('rx', 17); ring.setAttribute('ry', 5.4);
  ring.setAttribute('fill', 'rgba(255,255,255,0.10)');
  ring.setAttribute('stroke', 'none');
  ring.setAttribute('stroke-width', '1.6');
  ring.classList.add('marker-ellipse');

  // ── Perspective rim (border) — evenodd fill between two ellipses whose
  // vertical offset makes the ring read thick at the bottom, thin at top ──
  const rim = document.createElementNS(ns, 'path');
  rim.classList.add('marker-rim');
  rim.setAttribute('fill', 'rgba(255,255,255,0.85)');
  rim.setAttribute('fill-rule', 'evenodd');

  // ── Inner shine (3D highlight — offset slightly up) ─────────────────────
  const shine = document.createElementNS(ns, 'ellipse');
  shine.setAttribute('cx', 0); shine.setAttribute('cy', -1.2);
  shine.setAttribute('rx', 10); shine.setAttribute('ry', 2.4);
  shine.setAttribute('fill', 'rgba(255,255,255,0.08)');
  shine.setAttribute('pointer-events', 'none');
  shine.classList.add('marker-shine');

  // ── Name label ──────────────────────────────────────────────────────────
  // Name label — same style as the Highlight (spotlight) name: plain white,
  // no halo/background, 11px on screen regardless of the circle's scale
  // (applyTransform counter-scales the font-size).
  const text = document.createElementNS(ns, 'text');
  text.setAttribute('x', 0); text.setAttribute('y', 17.4);
  text.setAttribute('text-anchor', 'middle');
  text.setAttribute('fill', 'rgba(255,255,255,0.9)');
  text.setAttribute('font-size', '11');
  text.setAttribute('font-weight', '400');
  text.setAttribute('font-family', 'Poppins, sans-serif');
  text.classList.add('marker-label');
  text.textContent = '';

  g.appendChild(hlGroup);
  g.appendChild(glow);
  g.appendChild(ring);
  g.appendChild(shine);
  g.appendChild(rim);
  g.appendChild(text);
  updateMarkerRim(g);

  // Position via transform (enables clean drag via applyTransform)
  g.setAttribute('transform', `translate(${x},${y})`);

  makeDraggable(g);
  g.addEventListener('click', e => {
    if (S.tool === 'select') {
      e.stopPropagation();
      // Selection is already handled by startDrag on mousedown (via makeDraggable).
      // We only need stopPropagation here to prevent the SVG background click
      // handler from triggering deselect. Calling select() again here caused a
      // double-toggle bug: mousedown selected, then click toggled it back off.
    }
  });
  S.objectsLayer.appendChild(g);
  return g;
}

// Rebuild the marker's perspective rim path from its vertical scale.
// Rim thickness is constant in local units: T at top, B at bottom, SIDE at the
// sides — flattening the ellipse (markerScaleY) must not thin the border.
// Also upgrades legacy markers (saved before the rim existed) in place.
export function updateMarkerRim(el) {
  let rim = el.querySelector('.marker-rim');
  if (!rim) {
    const ring = el.querySelector('.marker-ellipse');
    if (!ring) return;
    rim = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    rim.classList.add('marker-rim');
    rim.setAttribute('fill', el.dataset.borderColor || ring.getAttribute('stroke') || 'rgba(255,255,255,0.85)');
    rim.setAttribute('fill-rule', 'evenodd');
    ring.setAttribute('stroke', 'none');
    ring.after(rim);
  }
  const sy = parseFloat(el.dataset.markerScaleY || '1');
  const rx = 17, ry = 5.4 * sy;
  // Keep the fill ellipse in sync (legacy markers carry the old taller ry)
  const fillRing = el.querySelector('.marker-ellipse');
  if (fillRing) fillRing.setAttribute('ry', ry);
  // Upgrade legacy labels (bold + dark halo) to the clean Highlight style
  const lbl = el.querySelector('.marker-label');
  if (lbl && lbl.getAttribute('paint-order')) {
    ['paint-order', 'stroke', 'stroke-width', 'stroke-linejoin'].forEach(a => lbl.removeAttribute(a));
    lbl.setAttribute('fill', 'rgba(255,255,255,0.9)');
    lbl.setAttribute('font-weight', '400');
    lbl.setAttribute('font-family', 'Poppins, sans-serif');
  }
  const { off, iry, irx } = markerRimGeom(rx, ry);
  rim.setAttribute('d',
    `M ${-rx} 0 A ${rx} ${ry} 0 1 0 ${rx} 0 A ${rx} ${ry} 0 1 0 ${-rx} 0 Z ` +
    `M ${-irx} ${-off} A ${irx} ${iry} 0 1 1 ${irx} ${-off} A ${irx} ${iry} 0 1 1 ${-irx} ${-off} Z`);
}

// The rim is the band between the outer ellipse and this inner one, pushed up
// so the rim is thick at the bottom and a hairline on top. Every circle wears
// it — Marker, Chain, Unit and Highlight alike.
// MUST MATCH the inline copy in export.js.
function markerRimGeom(rx, ry) {
  const { off, iry } = rimGeom(ry, 1);
  return { off, iry, irx: rx - 1.2 };
}

// Stroke weight of a Chain link, in board units.
// Mirrored in export.js (which cannot import from here).
export const LINK_STROKE = 2;

// ─── Spotlight ────────────────────────────────────────────────────────────────
// Perspective rim geometry — thick bottom, hairline top at 1:10, thickness
// scaled by f. When the ellipse is very flat (small ry) the rim shrinks
// proportionally so it always fits INSIDE the ellipse: without this, the
// inner ellipse degenerates and the rim collapses into a uniform band.
// MUST MATCH the inline copies in interaction.js and export.js.
export function rimGeom(ry, f) {
  let T = 0.3 * f, B = 3.0 * f;
  const maxHalf = ry * 0.75;               // rim consumes at most 75% of ry
  if ((T + B) / 2 > maxHalf) {
    const k = maxHalf / ((T + B) / 2);
    T *= k; B *= k;
  }
  return { off: (B - T) / 2, iry: ry - (T + B) / 2 };
}

// Perspective rim path for the spotlight ring — same style as the marker
// circle, with thickness scaled to the ring size (f = rx/17, marker base).
// Spotlight uses absolute coords, no transform.
export function spotlightRimPath(cx, cy, rx, ry) {
  const f = rx / 17;
  const { off, iry } = rimGeom(ry, f);
  const irx = rx - 1.2 * f;
  return `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z ` +
    `M ${cx - irx} ${cy - off} A ${irx} ${iry} 0 1 1 ${cx + irx} ${cy - off} A ${irx} ${iry} 0 1 1 ${cx - irx} ${cy - off} Z`;
}

// ─── Zoom lens ───────────────────────────────────────────────────────────────
// A circular magnifier over the Image Analysis photo. The lens references the
// background <image> via <use> rather than copying its href — the photo is a
// data URL, so a copy per lens would bloat both the DOM and every save.
// The clip lives on an outer <g> and the scale on the inner <use>: putting both
// on one node would scale the clip circle too, and the lens would grow instead
// of magnifying.
export function addZoom(x, y) {
  const ns = 'http://www.w3.org/2000/svg';
  const id = 'zoom-' + S.nextObjectId();
  const r = 70, factor = 2;

  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'zoom';
  g.dataset.cx = x; g.dataset.cy = y;
  g.dataset.scale = '1'; g.dataset.rotation = '0';
  g.dataset.r = r;
  g.dataset.zoomFactor = factor;
  g.dataset.ringColor = '#d8ff3c';

  // The clipPath lives INSIDE the group, not in <defs>: saves and undo
  // serialise objectsLayer.innerHTML only, so a clip parked in <defs> would be
  // dropped on reload and the magnified copy would spill over the whole canvas.
  const clipId = 'zoomclip-' + id;
  const clip = document.createElementNS(ns, 'clipPath');
  clip.setAttribute('id', clipId);
  clip.setAttribute('clipPathUnits', 'userSpaceOnUse');
  const clipCircle = document.createElementNS(ns, 'circle');
  clipCircle.setAttribute('cx', x); clipCircle.setAttribute('cy', y); clipCircle.setAttribute('r', r);
  clip.appendChild(clipCircle);
  g.appendChild(clip);

  const lens = document.createElementNS(ns, 'g');
  lens.classList.add('zoom-lens');
  lens.setAttribute('clip-path', `url(#${clipId})`);
  lens.setAttribute('pointer-events', 'none');

  const use = document.createElementNS(ns, 'use');
  use.classList.add('zoom-src');
  use.setAttribute('href', '#image-bg');
  use.setAttribute('transform', `translate(${x},${y}) scale(${factor}) translate(${-x},${-y})`);
  lens.appendChild(use);

  const ring = document.createElementNS(ns, 'circle');
  ring.classList.add('zoom-ring');
  ring.setAttribute('cx', x); ring.setAttribute('cy', y); ring.setAttribute('r', r);
  ring.setAttribute('fill', 'none');
  ring.setAttribute('stroke', '#d8ff3c');
  ring.setAttribute('stroke-width', '3');
  ring.setAttribute('pointer-events', 'none');

  const hit = document.createElementNS(ns, 'circle');
  hit.classList.add('hit-area');
  hit.setAttribute('cx', x); hit.setAttribute('cy', y); hit.setAttribute('r', r);
  hit.setAttribute('fill', 'transparent');

  g.appendChild(lens); g.appendChild(ring); g.appendChild(hit);
  S.objectsLayer.appendChild(g);

  makeDraggable(g);
  g.addEventListener('click', e => {
    if (S.tool === 'select') { e.stopPropagation(); select(g); }
  });
  return g;
}

export function addSpotlight(x, y) {
  const svgEl = S.svg;
  const topY = 0;

  const rx = 28, ry = 9;      // marker-proportioned ellipse (ry ≈ 0.32·rx)
  const sourceW = 6;           // narrow beam source width at top

  const id = 'spot-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'spotlight';
  g.dataset.cx = x; g.dataset.cy = y;
  g.dataset.scale = '1'; g.dataset.rotation = '0';
  g.dataset.rx = rx; g.dataset.ry = ry;
  g.dataset.spotColor = 'rgba(255,255,255,0.85)';

  // Create unique gradient IDs
  const beamGradId = 'spot-beam-' + id;
  const glowGradId = 'spot-glow-' + id;
  const ringGradId = 'spot-ring-' + id;

  // SVG defs for gradients
  let defs = svgEl.querySelector('defs');
  if (!defs) { defs = document.createElementNS(ns, 'defs'); svgEl.prepend(defs); }

  // Beam gradient — cone fade from bright at source to transparent at base
  const beamGrad = document.createElementNS(ns, 'linearGradient');
  beamGrad.setAttribute('id', beamGradId);
  beamGrad.setAttribute('x1', '0'); beamGrad.setAttribute('y1', '0');
  beamGrad.setAttribute('x2', '0'); beamGrad.setAttribute('y2', '1');
  beamGrad.innerHTML = `
    <stop offset="0" stop-color="rgba(255,255,255,1)"/>
    <stop offset="0.2" stop-color="rgba(255,255,255,0.7)"/>
    <stop offset="0.5" stop-color="rgba(255,255,255,0.3)"/>
    <stop offset="0.8" stop-color="rgba(255,255,255,0.08)"/>
    <stop offset="1" stop-color="rgba(255,255,255,0)"/>`;
  defs.appendChild(beamGrad);

  // Glow radial gradient for the larger base glow ellipse
  const glowGrad = document.createElementNS(ns, 'radialGradient');
  glowGrad.setAttribute('id', glowGradId);
  glowGrad.innerHTML = `
    <stop offset="0" stop-color="rgba(255,255,255,0.85)"/>
    <stop offset="0.4" stop-color="rgba(255,255,255,0.4)"/>
    <stop offset="1" stop-color="rgba(255,255,255,0)"/>`;
  defs.appendChild(glowGrad);

  // Ring radial gradient (subtle white fill)
  const ringGrad = document.createElementNS(ns, 'radialGradient');
  ringGrad.setAttribute('id', ringGradId);
  ringGrad.innerHTML = `
    <stop offset="0" stop-color="rgba(255,255,255,0.4)"/>
    <stop offset="1" stop-color="rgba(255,255,255,0.15)"/>`;
  defs.appendChild(ringGrad);

  // Cone beam — trapezoid path (narrow at top, wide at base) with blur
  const beam = document.createElementNS(ns, 'path');
  const beamW = rx * 2;
  beam.setAttribute('d', `M ${x - sourceW} ${topY} L ${x - beamW/2} ${y} L ${x + beamW/2} ${y} L ${x + sourceW} ${topY} Z`);
  beam.setAttribute('fill', `url(#${beamGradId})`);
  beam.setAttribute('filter', 'url(#spotlight-cone-blur)');
  beam.classList.add('spotlight-beam');

  // Soft glow at base (larger blurred ellipse, 1.5x ring width)
  const glow = document.createElementNS(ns, 'ellipse');
  glow.setAttribute('cx', x); glow.setAttribute('cy', y);
  glow.setAttribute('rx', rx * 1.5); glow.setAttribute('ry', ry * 3);
  glow.setAttribute('fill', `url(#${glowGradId})`);
  glow.setAttribute('filter', 'url(#spotlight-glow-blur)');
  glow.classList.add('spotlight-glow');

  // Ring — gradient-filled ellipse; the border is drawn by the rim path
  // below so it reads thick at the bottom, thin at the top (marker style)
  const ellipse = document.createElementNS(ns, 'ellipse');
  ellipse.setAttribute('cx', x); ellipse.setAttribute('cy', y);
  ellipse.setAttribute('rx', rx); ellipse.setAttribute('ry', ry);
  ellipse.setAttribute('fill', `url(#${ringGradId})`);
  ellipse.setAttribute('stroke', 'none');
  ellipse.setAttribute('stroke-width', '1.5');
  ellipse.classList.add('spotlight-ring');

  // Perspective rim — same circle style as Chain / Unit
  const rim = document.createElementNS(ns, 'path');
  rim.classList.add('spotlight-rim');
  rim.setAttribute('fill', 'rgba(255,255,255,0.85)');
  rim.setAttribute('fill-rule', 'evenodd');
  rim.setAttribute('d', spotlightRimPath(x, y, rx, ry));

  // Name label with dark rounded-rect background, positioned below ring
  const nameBgRect = document.createElementNS(ns, 'rect');
  nameBgRect.setAttribute('class', 'spotlight-name-bg');
  nameBgRect.setAttribute('rx', '4'); nameBgRect.setAttribute('ry', '4');
  nameBgRect.setAttribute('fill', 'rgba(0,0,0,0.5)');
  nameBgRect.setAttribute('pointer-events', 'none');
  nameBgRect.style.display = 'none';

  const nameLabel = document.createElementNS(ns, 'text');
  nameLabel.setAttribute('class', 'spotlight-name');
  nameLabel.setAttribute('text-anchor', 'middle');
  nameLabel.setAttribute('dominant-baseline', 'hanging');
  nameLabel.setAttribute('font-family', 'Poppins, sans-serif');
  nameLabel.setAttribute('font-size', '11');
  nameLabel.setAttribute('font-weight', '400');
  nameLabel.setAttribute('fill', 'rgba(255,255,255,0.9)');
  nameLabel.setAttribute('x', x);
  nameLabel.setAttribute('y', y + ry + 10);
  nameLabel.setAttribute('pointer-events', 'none');
  nameLabel.style.display = 'none';

  g.appendChild(glow);
  g.appendChild(beam);
  g.appendChild(ellipse);
  g.appendChild(rim);
  g.appendChild(nameBgRect);
  g.appendChild(nameLabel);
  g.setAttribute('transform', `translate(0,0)`);
  makeDraggable(g);
  g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
  S.objectsLayer.appendChild(g);
  return g;
}

// ─── Player Vision ───────────────────────────────────────────────────────────
export function addVision(x, y) {
  const id = 'vision-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'vision';
  g.dataset.cx = x; g.dataset.cy = y;
  g.dataset.scale = '1'; g.dataset.rotation = '0';
  g.dataset.visionLength = '80';   // depth from apex to base
  g.dataset.visionSpread = '35';   // half-width at base
  g.dataset.visionColor = 'rgba(147,197,253,0.55)';
  g.dataset.visionStyle = S.visionType || 'rounded';

  const tri = document.createElementNS(ns, 'path');
  tri.setAttribute('fill', 'rgba(147,197,253,0.55)');
  tri.setAttribute('stroke', 'rgba(147,197,253,0.4)');
  tri.setAttribute('stroke-width', '1');
  tri.setAttribute('stroke-linejoin', 'round');
  tri.classList.add('vision-shape');

  g.appendChild(tri);
  updateVisionPolygon(g);
  makeDraggable(g);
  g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
  S.objectsLayer.appendChild(g);
  return g;
}

// ─── Add Freeform Zone ──────────────────────────────────────────────────────
// points = [{x,y}, {x,y}, ...]  (at least 3 world-space points)
export function addFreeformZone(points) {
  if (points.length < 3) return null;
  const id = 'freeform-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'freeform';

  // Store center as centroid of all points
  let sumX = 0, sumY = 0;
  points.forEach(p => { sumX += p.x; sumY += p.y; });
  const cx = sumX / points.length;
  const cy = sumY / points.length;
  g.dataset.cx = cx; g.dataset.cy = cy;
  g.dataset.scale = '1'; g.dataset.rotation = '0';

  // Store points as deltas from center (JSON string)
  const deltas = points.map(p => ({ dx: p.x - cx, dy: p.y - cy }));
  g.dataset.freeformPts = JSON.stringify(deltas);

  const path = document.createElementNS(ns, 'path');
  path.classList.add('freeform-shape');
  path.setAttribute('fill', 'rgba(79,156,249,0.18)');
  path.setAttribute('stroke', 'rgba(255,255,255,0.5)');
  path.setAttribute('stroke-width', '1.5');
  path.setAttribute('stroke-dasharray', '4,3');
  path.setAttribute('stroke-linejoin', 'round');

  g.appendChild(path);
  updateFreeformPath(g); // compute the smooth SVG d= from points

  makeDraggable(g);
  g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
  S.objectsLayer.appendChild(g);
  return g;
}

// Build a smooth closed SVG path (Catmull-Rom → Cubic Bezier) from the stored freeform points
export function updateFreeformPath(g) {
  const path = g.querySelector('.freeform-shape');
  if (!path) return;
  const cx = parseFloat(g.dataset.cx), cy = parseFloat(g.dataset.cy);
  const scale = parseFloat(g.dataset.scale || '1');
  const rot = parseFloat(g.dataset.rotation || '0') * Math.PI / 180;
  const deltas = JSON.parse(g.dataset.freeformPts || '[]');
  if (deltas.length < 3) return;

  // Transform deltas to world points
  const cosR = Math.cos(rot), sinR = Math.sin(rot);
  const pts = deltas.map(d => ({
    x: cx + (d.dx * scale * cosR - d.dy * scale * sinR),
    y: cy + (d.dx * scale * sinR + d.dy * scale * cosR)
  }));

  path.setAttribute('d', freeformPathD(pts, g.dataset.freeformCurve));
}

// The zone outline through its vertices. Straight by default — a plain polygon
// like the Unit, which is what a tactical zone usually wants; 'curved' rounds it
// off (Catmull-Rom → Bezier) for a blobbier shape.
// MUST MATCH the inline copy in export.js.
export function freeformPathD(pts, mode) {
  const n = pts.length;
  if (mode !== 'curved') {
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < n; i++) d += ` L ${pts[i].x} ${pts[i].y}`;
    return d + ' Z';
  }
  const tension = 0.35;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;
    d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  return d + ' Z';
}

// ─── Add Motion (player movement trail + ghost) ─────────────────────────────
export function addMotion(x1, y1, x2, y2, color) {
  color = color || 'rgba(255,255,255,0.5)';
  const id = 'motion-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'motion';

  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
  g.dataset.cx = cx; g.dataset.cy = cy;
  g.dataset.dx1 = x1 - cx; g.dataset.dy1 = y1 - cy;
  g.dataset.dx2 = x2 - cx; g.dataset.dy2 = y2 - cy;
  g.dataset.scale = '1'; g.dataset.rotation = '0';
  g.dataset.motionColor = color;

  // Trail line (dashed, curved feel via stroke style)
  const trail = document.createElementNS(ns, 'line');
  trail.classList.add('motion-trail');
  trail.setAttribute('stroke', color);
  trail.setAttribute('stroke-width', '2');
  trail.setAttribute('stroke-dasharray', '6,4');
  trail.setAttribute('stroke-linecap', 'round');
  trail.setAttribute('opacity', '0.7');

  // Direction chevrons (small arrow in the middle)
  const chevron = document.createElementNS(ns, 'polygon');
  chevron.classList.add('motion-chevron');
  chevron.setAttribute('fill', color);
  chevron.setAttribute('opacity', '0.6');

  // Ghost circle at destination
  const ghost = document.createElementNS(ns, 'circle');
  ghost.classList.add('motion-ghost');
  ghost.setAttribute('r', '10');
  ghost.setAttribute('fill', color);
  ghost.setAttribute('opacity', '0.25');
  ghost.setAttribute('stroke', color);
  ghost.setAttribute('stroke-width', '1.5');
  ghost.setAttribute('stroke-dasharray', '3,2');

  // Invisible hit area
  const hit = document.createElementNS(ns, 'line');
  hit.setAttribute('stroke', 'transparent');
  hit.setAttribute('stroke-width', '14');

  g.appendChild(trail);
  g.appendChild(chevron);
  g.appendChild(ghost);
  g.appendChild(hit);
  updateMotionVisual(g);

  makeDraggable(g);
  g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
  S.objectsLayer.appendChild(g);
  return g;
}

// Recompute visual positions for a motion element
export function updateMotionVisual(el) {
  const cx = parseFloat(el.dataset.cx), cy = parseFloat(el.dataset.cy);
  const dx1 = parseFloat(el.dataset.dx1), dy1 = parseFloat(el.dataset.dy1);
  const dx2 = parseFloat(el.dataset.dx2), dy2 = parseFloat(el.dataset.dy2);
  const sc = parseFloat(el.dataset.scale || '1');
  const rot = parseFloat(el.dataset.rotation || '0') * Math.PI / 180;
  const cosR = Math.cos(rot), sinR = Math.sin(rot);

  const p1x = cx + (dx1*sc)*cosR - (dy1*sc)*sinR;
  const p1y = cy + (dx1*sc)*sinR + (dy1*sc)*cosR;
  const p2x = cx + (dx2*sc)*cosR - (dy2*sc)*sinR;
  const p2y = cy + (dx2*sc)*sinR + (dy2*sc)*cosR;

  // Trail line
  const trail = el.querySelector('.motion-trail');
  if (trail) {
    trail.setAttribute('x1', p1x); trail.setAttribute('y1', p1y);
    trail.setAttribute('x2', p2x); trail.setAttribute('y2', p2y);
  }

  // Hit area
  const hit = el.querySelector('line:not(.motion-trail)');
  if (hit) {
    hit.setAttribute('x1', p1x); hit.setAttribute('y1', p1y);
    hit.setAttribute('x2', p2x); hit.setAttribute('y2', p2y);
  }

  // Ghost at endpoint
  const ghost = el.querySelector('.motion-ghost');
  if (ghost) {
    ghost.setAttribute('cx', p2x); ghost.setAttribute('cy', p2y);
  }

  // Chevron (small arrow at midpoint, pointing toward destination)
  const chevron = el.querySelector('.motion-chevron');
  if (chevron) {
    const mx = (p1x + p2x) / 2, my = (p1y + p2y) / 2;
    const angle = Math.atan2(p2y - p1y, p2x - p1x);
    const sz = 5;
    const tipX = mx + sz * Math.cos(angle);
    const tipY = my + sz * Math.sin(angle);
    const lx = mx - sz * Math.cos(angle - 0.5);
    const ly = my - sz * Math.sin(angle - 0.5);
    const rx = mx - sz * Math.cos(angle + 0.5);
    const ry = my - sz * Math.sin(angle + 0.5);
    chevron.setAttribute('points', `${tipX},${tipY} ${lx},${ly} ${rx},${ry}`);
  }
}

// Update the vision polygon points from stored dimensions
export function updateVisionPolygon(g) {
  const shape = g.querySelector('.vision-shape');
  if (!shape) return;
  const cx = parseFloat(g.dataset.cx);
  const cy = parseFloat(g.dataset.cy);
  const len = parseFloat(g.dataset.visionLength || '80');
  const spread = parseFloat(g.dataset.visionSpread || '35');
  const rot = parseFloat(g.dataset.rotation || '0');
  const scale = parseFloat(g.dataset.scale || '1');
  const style = g.dataset.visionStyle || 'pointed';

  // Compute the 3 world-space vertices
  const r = rot * Math.PI / 180;
  const cosR = Math.cos(r), sinR = Math.sin(r);

  // Local coords → rotated + scaled → translated
  // Apex at (0,0) → (cx, cy)
  // Top-right at (len, -spread) → rotated & scaled
  // Bottom-right at (len, spread) → rotated & scaled
  const sLen = len * scale, sSpread = spread * scale;

  const ax = cx, ay = cy;
  const tx = cx + (sLen * cosR - (-sSpread) * sinR);
  const ty = cy + (sLen * sinR + (-sSpread) * cosR);
  const bx = cx + (sLen * cosR - sSpread * sinR);
  const by = cy + (sLen * sinR + sSpread * cosR);

  // Ensure we have a <path> element (upgrade legacy <polygon> if needed)
  if (shape.tagName === 'polygon') {
    const ns = 'http://www.w3.org/2000/svg';
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('fill', shape.getAttribute('fill'));
    p.setAttribute('stroke', shape.getAttribute('stroke'));
    p.setAttribute('stroke-width', shape.getAttribute('stroke-width'));
    p.setAttribute('stroke-linejoin', shape.getAttribute('stroke-linejoin') || 'round');
    p.classList.add('vision-shape');
    shape.replaceWith(p);
    // Re-query and set the path
    const newShape = g.querySelector('.vision-shape');
    setVisionPath(newShape, style, ax, ay, tx, ty, bx, by, cx, cy, sLen, cosR, sinR);
    return;
  }

  setVisionPath(shape, style, ax, ay, tx, ty, bx, by, cx, cy, sLen, cosR, sinR);
}

function setVisionPath(shape, style, ax, ay, tx, ty, bx, by, cx, cy, sLen, cosR, sinR) {
  if (style === 'rounded') {
    // Control point for quadratic bezier: bulge the base outward
    // In local space it's at (len * 1.25, 0) — past the base, centered
    const cpLocalX = sLen * 1.25, cpLocalY = 0;
    const cpx = cx + (cpLocalX * cosR - cpLocalY * sinR);
    const cpy = cy + (cpLocalX * sinR + cpLocalY * cosR);
    shape.setAttribute('d', `M ${ax},${ay} L ${tx},${ty} Q ${cpx},${cpy} ${bx},${by} Z`);
  } else {
    // Pointed: straight triangle
    shape.setAttribute('d', `M ${ax},${ay} L ${tx},${ty} L ${bx},${by} Z`);
  }
}

// ─── Add Tag (stat annotation callout) ──────────────────────────────────────
let _tagCount = 0;

export function addTag(x, y, label, value) {
  label = label || 'TOP SPEED';
  value = value || '8.7km/h';
  const id = 'tag-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'tag';
  g.dataset.cx = x; g.dataset.cy = y;
  g.dataset.scale = '1'; g.dataset.rotation = '0';
  g.dataset.tagLabel = label;
  g.dataset.tagValue = value;
  g.dataset.tagLabelColor = 'rgba(255,255,255,0.9)';
  g.dataset.tagValueColor = '#39FF14';
  g.dataset.tagLineColor = 'rgba(255,255,255,0.7)';
  g.dataset.tagLineDash = '6,4';
  g.dataset.tagLineLen = '80';
  g.dataset.tagLineAngle = '-35';
  g.dataset.tagTextAnchor = 'bottom';  // top, bottom, left, right — where line meets text

  // Dashed line
  const line = document.createElementNS(ns, 'line');
  line.classList.add('tag-line');
  line.setAttribute('stroke', 'rgba(255,255,255,0.7)');
  line.setAttribute('stroke-width', '1.5');
  line.setAttribute('stroke-dasharray', '6,4');

  // Anchor circle (filled)
  const circle = document.createElementNS(ns, 'circle');
  circle.classList.add('tag-dot');
  circle.setAttribute('r', '5');
  circle.setAttribute('fill', 'rgba(255,255,255,0.9)');
  circle.setAttribute('stroke', 'none');

  // Label text (white, upper)
  const labelEl = document.createElementNS(ns, 'text');
  labelEl.classList.add('tag-label');
  labelEl.setAttribute('font-family', 'Poppins, sans-serif');
  labelEl.setAttribute('font-size', '12');
  labelEl.setAttribute('font-weight', '600');
  labelEl.setAttribute('fill', 'rgba(255,255,255,0.9)');
  labelEl.setAttribute('pointer-events', 'none');
  labelEl.setAttribute('letter-spacing', '0.5');

  // Value text (green, lower — same font size)
  const valueEl = document.createElementNS(ns, 'text');
  valueEl.classList.add('tag-value');
  valueEl.setAttribute('font-family', 'Poppins, sans-serif');
  valueEl.setAttribute('font-size', '12');
  valueEl.setAttribute('font-weight', '700');
  valueEl.setAttribute('fill', '#39FF14');
  valueEl.setAttribute('pointer-events', 'none');

  // Hit area at the dot
  const hitDot = document.createElementNS(ns, 'circle');
  hitDot.classList.add('hit-area');
  hitDot.setAttribute('r', '24');
  hitDot.setAttribute('fill', 'transparent');
  hitDot.setAttribute('stroke', 'none');

  // Hit area at the text end (repositioned in repositionTag)
  const hitText = document.createElementNS(ns, 'rect');
  hitText.classList.add('hit-area', 'tag-hit-text');
  hitText.setAttribute('fill', 'transparent');
  hitText.setAttribute('stroke', 'none');
  hitText.setAttribute('pointer-events', 'all');

  // Wide hit area along the line
  const hitLine = document.createElementNS(ns, 'line');
  hitLine.classList.add('hit-area', 'tag-hit-line');
  hitLine.setAttribute('stroke', 'transparent');
  hitLine.setAttribute('stroke-width', '16');
  hitLine.setAttribute('pointer-events', 'stroke');

  g.appendChild(hitLine);
  g.appendChild(line);
  g.appendChild(circle);
  g.appendChild(labelEl);
  g.appendChild(valueEl);
  g.appendChild(hitDot);
  g.appendChild(hitText);
  S.playersLayer.appendChild(g);
  repositionTag(g);

  makeDraggable(g);
  g.addEventListener('click', e => {
    if (S.tool !== 'select') return;
    e.stopPropagation();
    select(g);
  });
  g.addEventListener('dblclick', e => {
    e.stopPropagation();
    openTagEdit(g, e);
  });
  _tagCount++;
  return g;
}

// ─── Inline Tag Editing ──────────────────────────────────────────────────────
export function openTagEdit(g, evt) {
  select(g);

  const svgEl = document.getElementById('pitch-svg');
  const ctm = svgEl.getScreenCTM();
  if (!ctm) return;

  const labelEl = g.querySelector('.tag-label');
  const valueEl = g.querySelector('.tag-value');
  if (!labelEl || !valueEl) return;

  const anchor = g.dataset.tagTextAnchor || 'bottom';
  const fontSize = 12;
  const scale = screenScale(ctm, parseFloat(g.dataset.cy) || 0);

  // Measure the text bounding boxes in SVG coords
  const labelBBox = labelEl.getBBox();
  const valueBBox = valueEl.getBBox();
  const pad = 4;

  const minX = Math.min(labelBBox.x, valueBBox.x) - pad;
  const minY = Math.min(labelBBox.y, valueBBox.y) - pad;
  const maxX = Math.max(labelBBox.x + labelBBox.width, valueBBox.x + valueBBox.width) + pad;
  const maxY = Math.max(labelBBox.y + labelBBox.height, valueBBox.y + valueBBox.height) + pad;

  // Translate bbox corners to screen coords via the group CTM (picks up transforms)
  const groupCTM = g.getScreenCTM();
  if (!groupCTM) return;

  // The group's own SVG transform, which is 2D and inside the svg, so it is
  // unaffected by the CSS 3D context — unlike the CTM, which reaches out to
  // the screen. Local point -> root user space -> screen.
  const gm = g.transform.baseVal.consolidate()?.matrix || null;
  function svgPtToScreen(x, y) {
    const p = svgEl.createSVGPoint();
    p.x = x; p.y = y;
    if (gm && window.__pitchToClient) {
      const root = p.matrixTransform(gm);
      const t = window.__pitchToClient(root.x, root.y);
      if (t) return t;
    }
    return p.matrixTransform(groupCTM);
  }
  const s1 = svgPtToScreen(minX, minY);
  const s2 = svgPtToScreen(maxX, maxY);

  const left = Math.min(s1.x, s2.x);
  const top = Math.min(s1.y, s2.y);
  const overlayW = Math.abs(s2.x - s1.x);
  const overlayH = Math.abs(s2.y - s1.y);

  // Minimum width so short values still give room to type
  const finalW = Math.max(overlayW, 120);

  // Text alignment: center for top/bottom, left-aligned for 'left', right-aligned for 'right'
  let textAlign = 'center';
  if (anchor === 'left') textAlign = 'left';
  else if (anchor === 'right') textAlign = 'right';

  // Determine which field the user clicked (based on Y midpoint between label and value)
  let focusValue = false;
  if (evt) {
    const midY = (labelBBox.y + labelBBox.height + valueBBox.y) / 2;
    let svgClick = null;
    const rootClick = window.__pitchFromClient && window.__pitchFromClient(evt.clientX, evt.clientY);
    if (rootClick && gm) {
      const r = svgEl.createSVGPoint(); r.x = rootClick.x; r.y = rootClick.y;
      svgClick = r.matrixTransform(gm.inverse());
    } else {
      const clickPt = svgEl.createSVGPoint();
      clickPt.x = evt.clientX; clickPt.y = evt.clientY;
      svgClick = clickPt.matrixTransform(groupCTM.inverse());
    }
    if (svgClick.y > midY) focusValue = true;
  }

  // Create overlay container
  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position: fixed; left: ${left}px; top: ${top}px;
    width: ${finalW}px;
    display: flex; flex-direction: column;
    padding: 4px 6px; gap: 2px;
    border: 2px solid #4FC3F7; border-radius: 4px;
    background: rgba(0,0,0,0.5); backdrop-filter: blur(4px);
    z-index: 9999; box-sizing: border-box;
  `;
  // If the text anchor is right, nudge overlay so text stays right-aligned against the line end
  if (anchor === 'right') overlay.style.left = (left - (finalW - overlayW)) + 'px';

  const labelColor = g.dataset.tagLabelColor || 'rgba(255,255,255,0.9)';
  const valueColor = g.dataset.tagValueColor || '#39FF14';

  // Label input (upper)
  const labelInput = document.createElement('input');
  labelInput.type = 'text';
  labelInput.value = g.dataset.tagLabel || '';
  labelInput.placeholder = 'LABEL';
  labelInput.maxLength = 30;
  labelInput.style.cssText = `
    background: transparent; border: none; outline: none;
    color: ${labelColor}; font-family: Poppins, sans-serif;
    font-size: ${fontSize * scale}px; font-weight: 600;
    letter-spacing: 0.5px;
    width: 100%; padding: 0; margin: 0; line-height: 1.4;
    text-align: ${textAlign};
  `;

  // Value input (lower)
  const valueInput = document.createElement('input');
  valueInput.type = 'text';
  valueInput.value = g.dataset.tagValue || '';
  valueInput.placeholder = 'value';
  valueInput.maxLength = 20;
  valueInput.style.cssText = `
    background: transparent; border: none; outline: none;
    color: ${valueColor}; font-family: Poppins, sans-serif;
    font-size: ${fontSize * scale}px; font-weight: 700;
    width: 100%; padding: 0; margin: 0; line-height: 1.4;
    text-align: ${textAlign};
  `;

  overlay.appendChild(labelInput);
  overlay.appendChild(valueInput);

  // Hide SVG text while editing
  labelEl.style.visibility = 'hidden';
  valueEl.style.visibility = 'hidden';

  document.body.appendChild(overlay);

  // Focus the right field based on click position
  if (focusValue) { valueInput.focus(); valueInput.select(); }
  else { labelInput.focus(); labelInput.select(); }

  // Sync with sidebar inputs if the panel is open
  const sideLabelInput = document.getElementById('tag-label-input');
  const sideValueInput = document.getElementById('tag-value-input');

  let finished = false;
  function finishEdit() {
    if (finished) return;
    finished = true;
    g.dataset.tagLabel = labelInput.value;
    g.dataset.tagValue = valueInput.value;
    if (sideLabelInput) sideLabelInput.value = labelInput.value;
    if (sideValueInput) sideValueInput.value = valueInput.value;
    labelEl.style.visibility = '';
    valueEl.style.visibility = '';
    overlay.remove();
    repositionTag(g);
  }

  // Close on click outside
  function onDocClick(e) {
    if (!overlay.contains(e.target)) {
      document.removeEventListener('mousedown', onDocClick, true);
      finishEdit();
    }
  }
  setTimeout(() => document.addEventListener('mousedown', onDocClick, true), 0);

  // Keyboard handling
  overlay.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); finishEdit(); }
  });

  // Live update as user types
  labelInput.addEventListener('input', () => {
    g.dataset.tagLabel = labelInput.value;
    if (sideLabelInput) sideLabelInput.value = labelInput.value;
    repositionTag(g);
  });
  valueInput.addEventListener('input', () => {
    g.dataset.tagValue = valueInput.value;
    if (sideValueInput) sideValueInput.value = valueInput.value;
    repositionTag(g);
  });

  // Tab/Enter jumps between fields, Enter on value input finishes
  labelInput.addEventListener('keydown', e => {
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); valueInput.focus(); valueInput.select(); }
    else if (e.key === 'Enter') { e.preventDefault(); valueInput.focus(); valueInput.select(); }
  });
  valueInput.addEventListener('keydown', e => {
    if (e.key === 'Tab' && e.shiftKey) { e.preventDefault(); labelInput.focus(); labelInput.select(); }
    else if (e.key === 'Enter') { e.preventDefault(); finishEdit(); }
  });
}

export function repositionTag(g) {
  const cx = parseFloat(g.dataset.cx);
  const cy = parseFloat(g.dataset.cy);
  const len = parseFloat(g.dataset.tagLineLen || '80');
  const angleDeg = parseFloat(g.dataset.tagLineAngle || '-35');
  const angleRad = angleDeg * Math.PI / 180;
  const scale = parseFloat(g.dataset.scale || '1');
  const dotR = 5 * scale;
  const lineW = 1.5 * scale;

  // Circle dot is at (cx, cy) — the anchor point
  const circle = g.querySelector('.tag-dot');
  if (circle) { circle.setAttribute('cx', cx); circle.setAttribute('cy', cy); circle.setAttribute('r', dotR); }

  // Hit area centered on the dot
  const hitDot = g.querySelector('.hit-area:not(.tag-hit-text):not(.tag-hit-line)');
  if (hitDot) { hitDot.setAttribute('cx', cx); hitDot.setAttribute('cy', cy); }

  // Line extends from dot to text area
  const ex = cx + len * Math.cos(angleRad);
  const ey = cy + len * Math.sin(angleRad);
  const line = g.querySelector('.tag-line');
  if (line) {
    line.setAttribute('x1', cx); line.setAttribute('y1', cy);
    line.setAttribute('x2', ex); line.setAttribute('y2', ey);
    line.setAttribute('stroke', g.dataset.tagLineColor || 'rgba(255,255,255,0.7)');
    const dash = g.dataset.tagLineDash || '6,4';
    if (dash === 'none') line.removeAttribute('stroke-dasharray');
    else line.setAttribute('stroke-dasharray', dash);
    line.setAttribute('stroke-width', lineW);
  }

  // Hit area along the line
  const hitLine = g.querySelector('.tag-hit-line');
  if (hitLine) {
    hitLine.setAttribute('x1', cx); hitLine.setAttribute('y1', cy);
    hitLine.setAttribute('x2', ex); hitLine.setAttribute('y2', ey);
  }

  // Text positioning: anchor describes where the line meets the text block
  // "top"    → line connects at top-center of text; text hangs below
  // "bottom" → line connects at bottom-center; text sits above
  // "left"   → line connects at left-center; text extends right
  // "right"  → line connects at right-center; text extends left
  const gap = 6;
  const anchor = g.dataset.tagTextAnchor || 'bottom';
  const fontSize = 12 * scale;
  const lineH = fontSize * 1.4;
  const textBlockH = lineH * 2;  // two lines (label + value)

  const labelEl = g.querySelector('.tag-label');
  const valueEl = g.querySelector('.tag-value');

  let labelX, labelY, valueX, valueY, svgAnchor, labelBaseline, valueBaseline;

  if (anchor === 'top') {
    // Line meets top-center → text below the connection point
    svgAnchor = 'middle';
    labelX = ex; labelY = ey + gap;
    valueX = ex; valueY = labelY + lineH;
    labelBaseline = 'hanging'; valueBaseline = 'hanging';
  } else if (anchor === 'bottom') {
    // Line meets bottom-center → text above the connection point
    svgAnchor = 'middle';
    valueY = ey - gap;
    labelY = valueY - lineH;
    labelX = ex; valueX = ex;
    labelBaseline = 'auto'; valueBaseline = 'auto';
  } else if (anchor === 'left') {
    // Line meets left-center of text → text extends right
    svgAnchor = 'start';
    labelX = ex + gap; valueX = ex + gap;
    labelY = ey - lineH * 0.55;
    valueY = labelY + lineH;
    labelBaseline = 'auto'; valueBaseline = 'auto';
  } else if (anchor === 'right') {
    // Line meets right-center of text → text extends left
    svgAnchor = 'end';
    labelX = ex - gap; valueX = ex - gap;
    labelY = ey - lineH * 0.55;
    valueY = labelY + lineH;
    labelBaseline = 'auto'; valueBaseline = 'auto';
  }

  if (labelEl) {
    labelEl.setAttribute('x', labelX);
    labelEl.setAttribute('y', labelY);
    labelEl.setAttribute('fill', g.dataset.tagLabelColor || 'rgba(255,255,255,0.9)');
    labelEl.setAttribute('font-size', fontSize);
    labelEl.setAttribute('text-anchor', svgAnchor);
    labelEl.setAttribute('dominant-baseline', labelBaseline);
    labelEl.textContent = g.dataset.tagLabel || '';
  }
  if (valueEl) {
    valueEl.setAttribute('x', valueX);
    valueEl.setAttribute('y', valueY);
    valueEl.setAttribute('fill', g.dataset.tagValueColor || '#39FF14');
    valueEl.setAttribute('font-size', fontSize);
    valueEl.setAttribute('text-anchor', svgAnchor);
    valueEl.setAttribute('dominant-baseline', valueBaseline);
    valueEl.textContent = g.dataset.tagValue || '';
  }

  // Hit area at text end — dynamically sized to cover both text lines
  const hitText = g.querySelector('.tag-hit-text');
  if (hitText) {
    const pad = 10;
    // Measure actual text widths if available
    let maxW = 80;
    if (labelEl && labelEl.getComputedTextLength) {
      const lw = labelEl.getComputedTextLength();
      const vw = valueEl ? valueEl.getComputedTextLength() : 0;
      maxW = Math.max(lw, vw, 40) + pad * 2;
    }
    const hitH = textBlockH + pad * 2;
    let hx, hy;

    if (anchor === 'top') {
      hx = ex - maxW / 2; hy = ey;
    } else if (anchor === 'bottom') {
      hx = ex - maxW / 2; hy = ey - hitH;
    } else if (anchor === 'left') {
      hx = ex; hy = ey - hitH / 2;
    } else if (anchor === 'right') {
      hx = ex - maxW; hy = ey - hitH / 2;
    }
    hitText.setAttribute('x', hx);
    hitText.setAttribute('y', hy);
    hitText.setAttribute('width', maxW);
    hitText.setAttribute('height', hitH);
  }
}

// ─── Add Link (player-to-player connecting line) ────────────────────────────
export function addLink(player1Id, player2Id, opts = {}) {
  const id = 'link-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'link';
  g.dataset.player1 = player1Id;
  g.dataset.player2 = player2Id;
  g.dataset.linkColor = opts.color || 'rgba(255,255,255,0.4)';
  g.dataset.linkStyle = opts.style || 'dashed'; // 'dashed' or 'solid'
  // cx/cy for compat with moveElement (midpoint of the two players)
  g.dataset.cx = '0'; g.dataset.cy = '0';
  g.dataset.scale = '1'; g.dataset.rotation = '0';

  // Visible line
  const line = document.createElementNS(ns, 'line');
  line.classList.add('link-line');
  line.setAttribute('stroke', g.dataset.linkColor);
  line.setAttribute('stroke-width', LINK_STROKE);
  if (g.dataset.linkStyle === 'dashed') line.setAttribute('stroke-dasharray', '6,4');
  // Butt, not round: a round cap overhangs the end point by half the stroke,
  // which pokes past the rim and shows through the circle's translucent fill.
  line.setAttribute('stroke-linecap', 'butt');
  line.setAttribute('pointer-events', 'none');

  // Thicker invisible hit line for click targeting
  const hit = document.createElementNS(ns, 'line');
  hit.classList.add('link-hit');
  hit.setAttribute('stroke', 'transparent');
  hit.setAttribute('stroke-width', '14');
  hit.setAttribute('pointer-events', 'stroke');

  g.appendChild(hit);
  g.appendChild(line);
  // Slide the line UNDER the circles it joins so their rims paint over its
  // ends. Players live in a different layer, so their links just go on top as
  // before.
  const under = [player1Id, player2Id]
    .map(pid => document.getElementById(pid))
    .filter(el => el && el.parentNode === S.objectsLayer)
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1)[0];
  if (under) S.objectsLayer.insertBefore(g, under);
  else S.objectsLayer.appendChild(g);

  // Position the line from player positions
  updateLink(g);

  // Click handler: select all connected players as a group
  g.addEventListener('click', e => {
    if (S.tool === 'select') { e.stopPropagation(); selectConnectedGroup(g, e); }
  });
  // Mousedown handler: if players are already selected, start group drag
  g.addEventListener('mousedown', e => {
    if (S.tool !== 'select') return;
    // Select connected group first if not already multi-selected
    selectConnectedGroup(g, e);
    // Now start the drag via a synthetic mousedown on the first connected player
    const p1 = document.getElementById(g.dataset.player1);
    if (p1) {
      // The players are now in selectedEls; dispatch mousedown on one to trigger startDrag
      const synth = new MouseEvent('mousedown', { bubbles: false, clientX: e.clientX, clientY: e.clientY, ctrlKey: e.ctrlKey, metaKey: e.metaKey });
      e.stopPropagation(); e.preventDefault();
      p1.dispatchEvent(synth);
    }
  });

  return g;
}

// ── Where a link line stops on a circle ─────────────────────────────────────
// The line ends on the rim's INNER edge, and is drawn beneath the circle (see
// addLink), so the rim paints over its last stretch and the visible end lands
// flush on the rim's outer edge at every angle. Stopping on the outer edge
// instead leaves an antialiasing seam; overshooting it cuts across the rim's
// hairline top, where there is no thickness to hide under.
// Note the naive parametric form (rx·cosθ, ry·sinθ at the geometric angle) is
// NOT on the ray for flat ellipses — it made links visibly cut into the marker.
function ellipseBorderPoint(cx, cy, rx, ry, scale, tx, ty) {
  const dx = tx - cx, dy = ty - cy;
  if (dx === 0 && dy === 0) return { x: cx + rx * scale, y: cy };
  // Multiplier of (dx,dy) where the ray leaves an ellipse centred (0,oy), radii (a,b)
  const exit = (a, b, oy) => {
    const qa = (dx / a) ** 2 + (dy / b) ** 2;
    const qb = -2 * dy * oy / (b * b);
    const qc = (oy / b) ** 2 - 1;
    const disc = qb * qb - 4 * qa * qc;
    if (disc < 0) return null;                  // ray misses this ellipse
    return (-qb + Math.sqrt(disc)) / (2 * qa);
  };
  const mOut = exit(rx * scale, ry * scale, 0);
  // Same inner ellipse the rim is built from, so the line stops under the rim.
  const { off, iry, irx } = markerRimGeom(rx, ry);
  // Clear the rim's inner edge by the line's HALF-WIDTH, not just its centre.
  // The end is a flat cut LINK_STROKE wide; on a flat ellipse its corners cross
  // the inner edge well before the centre does, and the overhang shows through
  // the circle's translucent fill as a notch at the join. Inflating the inner
  // ellipse keeps the whole cut buried in the rim band.
  const pad = LINK_STROKE / 2;
  const mIn = exit(irx * scale + pad, iry * scale + pad, -off * scale);
  // If that lands outside the circle there is no band to hide in (the rim's
  // hairline top is thinner than the line): stop on the outer edge instead.
  const m = (mIn !== null && mIn > 0 && mIn < mOut) ? mIn : mOut;
  return { x: cx + dx * m, y: cy + dy * m };
}

export function updateLink(linkEl) {
  if (!linkEl || linkEl.dataset.type !== 'link') return;
  const p1Id = linkEl.dataset.player1;
  const p2Id = linkEl.dataset.player2;
  const p1 = document.getElementById(p1Id);
  const p2 = document.getElementById(p2Id);

  const line = linkEl.querySelector('.link-line');
  const hit = linkEl.querySelector('.link-hit');
  if (!line || !hit) return;

  let cx1, cy1, cx2, cy2;
  if (p1) { cx1 = parseFloat(p1.dataset.cx); cy1 = parseFloat(p1.dataset.cy); }
  else { cx1 = parseFloat(linkEl.dataset.lastX1 || '0'); cy1 = parseFloat(linkEl.dataset.lastY1 || '0'); }
  if (p2) { cx2 = parseFloat(p2.dataset.cx); cy2 = parseFloat(p2.dataset.cy); }
  else { cx2 = parseFloat(linkEl.dataset.lastX2 || '0'); cy2 = parseFloat(linkEl.dataset.lastY2 || '0'); }

  // Store last known positions
  linkEl.dataset.lastX1 = cx1; linkEl.dataset.lastY1 = cy1;
  linkEl.dataset.lastX2 = cx2; linkEl.dataset.lastY2 = cy2;
  // Update cx/cy to midpoint
  linkEl.dataset.cx = (cx1 + cx2) / 2; linkEl.dataset.cy = (cy1 + cy2) / 2;

  // Offset line endpoints to ellipse border for markers
  let x1 = cx1, y1 = cy1, x2 = cx2, y2 = cy2;
  if (p1?.dataset.type === 'marker') {
    const s = parseFloat(p1.dataset.scale || '1');
    const sy1 = parseFloat(p1.dataset.markerScaleY || '1');
    const bp = ellipseBorderPoint(cx1, cy1, 17, 5.4 * sy1, s, cx2, cy2);
    x1 = bp.x; y1 = bp.y;
  }
  if (p2?.dataset.type === 'marker') {
    const s = parseFloat(p2.dataset.scale || '1');
    const sy2 = parseFloat(p2.dataset.markerScaleY || '1');
    const bp = ellipseBorderPoint(cx2, cy2, 17, 5.4 * sy2, s, cx1, cy1);
    x2 = bp.x; y2 = bp.y;
  }

  // If the circles are so close that the trimmed endpoints crossed over,
  // collapse the line to the midpoint (invisible) instead of drawing a
  // reversed segment through both markers.
  if ((x2 - x1) * (cx2 - cx1) + (y2 - y1) * (cy2 - cy1) < 0) {
    x1 = x2 = (cx1 + cx2) / 2;
    y1 = y2 = (cy1 + cy2) / 2;
  }

  line.setAttribute('x1', x1); line.setAttribute('y1', y1);
  line.setAttribute('x2', x2); line.setAttribute('y2', y2);
  hit.setAttribute('x1', x1); hit.setAttribute('y1', y1);
  hit.setAttribute('x2', x2); hit.setAttribute('y2', y2);

  // Apply style
  const color = linkEl.dataset.linkColor || 'rgba(255,255,255,0.4)';
  line.setAttribute('stroke', color);
  line.setAttribute('stroke-width', LINK_STROKE);
  line.setAttribute('stroke-linecap', 'butt');
  if (linkEl.dataset.linkStyle === 'solid') {
    line.removeAttribute('stroke-dasharray');
  } else {
    line.setAttribute('stroke-dasharray', '6,4');
  }
}

export function updateAllLinks() {
  const links = S.objectsLayer.querySelectorAll('g[data-type="link"]');
  links.forEach(updateLink);
  // Also check players layer in case links were moved there
  const links2 = S.playersLayer.querySelectorAll('g[data-type="link"]');
  links2.forEach(updateLink);
  // Also update pair elements and net-zones
  updateAllPairs();
  updateAllNetZones();
}

// ─── Select Connected Group ──────────────────────────────────────────────────
// When clicking a link line, find all transitively connected players and select them
// ── Build adjacency graph from all visible links ────────────────────────────
function _buildLinkGraph() {
  const allLinks = [...S.objectsLayer.querySelectorAll('g[data-type="link"]'),
                     ...S.playersLayer.querySelectorAll('g[data-type="link"]')];
  const adj = {};
  for (const lk of allLinks) {
    if (lk.style.display === 'none') continue;
    const a = lk.dataset.player1, b = lk.dataset.player2;
    if (!adj[a]) adj[a] = new Set();
    if (!adj[b]) adj[b] = new Set();
    adj[a].add(b); adj[b].add(a);
  }
  return adj;
}

// ── BFS to find all connected element IDs from seeds ────────────────────────
function _bfsConnected(adj, seeds) {
  const visited = new Set();
  const queue = [...seeds];
  while (queue.length) {
    const id = queue.shift();
    if (visited.has(id)) continue;
    visited.add(id);
    if (adj[id]) for (const n of adj[id]) if (!visited.has(n)) queue.push(n);
  }
  return visited;
}

function selectConnectedGroup(linkEl, e) {
  const adj = _buildLinkGraph();
  const seed1 = linkEl.dataset.player1, seed2 = linkEl.dataset.player2;
  const visited = _bfsConnected(adj, [seed1, seed2]);
  const additive = e.ctrlKey || e.metaKey;
  let first = true;
  for (const pid of visited) {
    const pEl = document.getElementById(pid);
    if (!pEl) continue;
    if (first && !additive) {
      select(pEl, { additive: false });
      first = false;
    } else {
      select(pEl, { additive: true });
    }
  }
}

// ── Select all markers/players connected to a given element ─────────────────
// Called when a marker is clicked — selects the entire chain as a group.
export function selectMarkerChain(markerEl, e) {
  const adj = _buildLinkGraph();
  // If this marker has no links, don't do group selection
  if (!adj[markerEl.id]) return false;
  const visited = _bfsConnected(adj, [markerEl.id]);
  if (visited.size <= 1) return false; // lone marker, no group
  const additive = e?.ctrlKey || e?.metaKey;
  let first = true;
  for (const pid of visited) {
    const pEl = document.getElementById(pid);
    if (!pEl) continue;
    if (first && !additive) {
      select(pEl, { additive: false });
      first = false;
    } else {
      select(pEl, { additive: true });
    }
  }
  return true;
}

// ─── Pair Element ────────────────────────────────────────────────────────────
// Ellipse zone around two players: red fill, white dashed border
export function addPair(player1Id, player2Id) {
  const id = 'pair-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'pair';
  g.dataset.player1 = player1Id;
  g.dataset.player2 = player2Id;
  g.dataset.cx = '0'; g.dataset.cy = '0';
  g.dataset.scale = '1'; g.dataset.rotation = '0';
  g.dataset.pairColor = 'rgba(234,179,8,0.4)';
  g.dataset.pairPadX = '24';  // extra rx beyond half-distance
  g.dataset.pairPadY = '28';  // ry (vertical padding)

  const ellipse = document.createElementNS(ns, 'ellipse');
  ellipse.classList.add('pair-ellipse');
  ellipse.setAttribute('fill', 'rgba(234,179,8,0.4)');
  ellipse.setAttribute('stroke', 'rgba(255,255,255,0.5)');
  ellipse.setAttribute('stroke-width', '1.5');
  ellipse.setAttribute('stroke-dasharray', '4,3');

  g.appendChild(ellipse);
  // Insert at the beginning of objectsLayer so it's behind players
  S.objectsLayer.insertBefore(g, S.objectsLayer.firstChild);

  updatePair(g);

  // Click handler for selection
  g.addEventListener('click', e => {
    if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); }
  });

  makeDraggable(g);
  return g;
}

// Free pair (Image Analysis): a standalone "duel" ellipse between two fixed
// points — no anchor circles, draggable as a whole. Used when pairing detected
// players so only the zone shows.
export function addFreePair(x1, y1, x2, y2, opts = {}) {
  const id = 'pair-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'pair';
  g.dataset.freePair = 'true';
  g.dataset.player1 = ''; g.dataset.player2 = '';
  g.dataset.lastX1 = x1; g.dataset.lastY1 = y1;
  g.dataset.lastX2 = x2; g.dataset.lastY2 = y2;
  g.dataset.scale = '1'; g.dataset.rotation = '0';
  g.dataset.pairColor = opts.color || 'rgba(234,179,8,0.4)';
  g.dataset.pairPadX = '24'; g.dataset.pairPadY = '28';

  const ellipse = document.createElementNS(ns, 'ellipse');
  ellipse.classList.add('pair-ellipse');
  ellipse.setAttribute('fill', g.dataset.pairColor);
  ellipse.setAttribute('stroke', 'rgba(255,255,255,0.5)');
  ellipse.setAttribute('stroke-width', '1.5');
  ellipse.setAttribute('stroke-dasharray', '4,3');

  g.appendChild(ellipse);
  S.objectsLayer.insertBefore(g, S.objectsLayer.firstChild);
  updatePair(g);
  g.addEventListener('click', e => {
    if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); }
  });
  makeDraggable(g);
  return g;
}

export function updatePair(pairEl) {
  if (!pairEl || pairEl.dataset.type !== 'pair') return;
  const ellipse = pairEl.querySelector('.pair-ellipse');
  if (!ellipse) return;

  let x1, y1, x2, y2;
  if (pairEl.dataset.freePair === 'true') {
    // Static pair (Image Analysis): the two anchors live in lastX/Y. When the
    // whole zone is dragged, cx/cy drift off the anchor midpoint — shift both
    // anchors by that delta so the ellipse follows the drag.
    x1 = parseFloat(pairEl.dataset.lastX1); y1 = parseFloat(pairEl.dataset.lastY1);
    x2 = parseFloat(pairEl.dataset.lastX2); y2 = parseFloat(pairEl.dataset.lastY2);
    const midX = (x1 + x2) / 2, midY = (y1 + y2) / 2;
    const cxD = parseFloat(pairEl.dataset.cx), cyD = parseFloat(pairEl.dataset.cy);
    if (!isNaN(cxD) && (Math.abs(cxD - midX) > 0.01 || Math.abs(cyD - midY) > 0.01)) {
      const dx = cxD - midX, dy = cyD - midY;
      x1 += dx; y1 += dy; x2 += dx; y2 += dy;
      pairEl.dataset.lastX1 = x1; pairEl.dataset.lastY1 = y1;
      pairEl.dataset.lastX2 = x2; pairEl.dataset.lastY2 = y2;
    }
  } else {
    const p1 = document.getElementById(pairEl.dataset.player1);
    const p2 = document.getElementById(pairEl.dataset.player2);
    if (p1) { x1 = parseFloat(p1.dataset.cx); y1 = parseFloat(p1.dataset.cy); }
    else { x1 = parseFloat(pairEl.dataset.lastX1 || '0'); y1 = parseFloat(pairEl.dataset.lastY1 || '0'); }
    if (p2) { x2 = parseFloat(p2.dataset.cx); y2 = parseFloat(p2.dataset.cy); }
    else { x2 = parseFloat(pairEl.dataset.lastX2 || '0'); y2 = parseFloat(pairEl.dataset.lastY2 || '0'); }
    pairEl.dataset.lastX1 = x1; pairEl.dataset.lastY1 = y1;
    pairEl.dataset.lastX2 = x2; pairEl.dataset.lastY2 = y2;
  }

  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const dist = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
  const padX = parseFloat(pairEl.dataset.pairPadX || '24');
  const padY = parseFloat(pairEl.dataset.pairPadY || '28');
  const rx = dist / 2 + padX;
  const ry = padY;
  const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;

  pairEl.dataset.cx = cx; pairEl.dataset.cy = cy;
  pairEl.dataset.hw = rx; pairEl.dataset.hh = ry;
  pairEl.dataset.rotation = angle;
  pairEl.dataset.pairDist = dist; // store for handle back-calculation

  ellipse.setAttribute('cx', cx);
  ellipse.setAttribute('cy', cy);
  ellipse.setAttribute('rx', rx);
  ellipse.setAttribute('ry', ry);
  ellipse.setAttribute('transform', `rotate(${angle} ${cx} ${cy})`);

  // Apply color
  const color = pairEl.dataset.pairColor || 'rgba(234,179,8,0.4)';
  ellipse.setAttribute('fill', color);
}

export function updateAllPairs() {
  const pairs = S.objectsLayer.querySelectorAll('g[data-type="pair"]');
  pairs.forEach(updatePair);
  const pairs2 = S.playersLayer.querySelectorAll('g[data-type="pair"]');
  pairs2.forEach(updatePair);
}

// ─── Net-Zone (Multi-Player Zone) ──────────────────────────────────────────
// Filled polygon connecting 3+ players. Auto-follows player positions.

// Sort points by angle from centroid to avoid self-intersecting polygon
function _angleOrder(points) {
  if (points.length <= 3) return points;
  let cx = 0, cy = 0;
  points.forEach(p => { cx += p.x; cy += p.y; });
  cx /= points.length; cy /= points.length;
  return [...points].sort((a, b) =>
    Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx)
  );
}

export function addNetZone(playerIds, opts = {}) {
  if (!playerIds || playerIds.length < 3) return null;
  const id = 'nz-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'net-zone';
  g.dataset.players = playerIds.join(',');
  g.dataset.zoneColor = opts.color || 'rgba(79,156,249,0.15)';
  g.dataset.zoneBorder = opts.border || 'rgba(255,255,255,0.35)';
  // Circle-anchored units (image mode) default to a clean solid border —
  // the broadcast-telestrator look; board zones keep the dashed default.
  g.dataset.zoneBorderStyle = opts.borderStyle || (opts.vertices === false ? 'solid' : 'dashed');
  g.dataset.cx = '0'; g.dataset.cy = '0';
  g.dataset.scale = '1'; g.dataset.rotation = '0';

  // Mask that punches a hole at every anchor circle so neither the fill nor
  // the border lines show inside the circles (they sit visually ON the zone).
  // Holes are (re)computed in updateNetZone.
  const mask = document.createElementNS(ns, 'mask');
  mask.setAttribute('id', 'nzmask-' + id);
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  mask.classList.add('nz-mask');
  g.appendChild(mask);

  // Visible polygon fill
  const fill = document.createElementNS(ns, 'polygon');
  fill.classList.add('nz-fill');
  fill.setAttribute('stroke-width', '1.5');
  fill.setAttribute('stroke-linejoin', 'round');
  fill.setAttribute('stroke-dasharray', '4,3');
  fill.setAttribute('mask', `url(#nzmask-${id})`);

  // Thick invisible hit polygon for click targeting
  const hit = document.createElementNS(ns, 'polygon');
  hit.classList.add('nz-hit');
  hit.setAttribute('fill', 'transparent');
  hit.setAttribute('stroke', 'transparent');
  hit.setAttribute('stroke-width', '14');
  hit.setAttribute('pointer-events', 'fill');

  g.appendChild(fill);
  g.appendChild(hit);

  // Vertex highlight circles — glow ring behind each player. Skipped when
  // the anchors are markers (opts.vertices === false): the marker's own
  // ground ellipse IS the vertex visual, drawn above the zone fill.
  if (opts.vertices !== false) {
    for (const pid of playerIds) {
      const vc = document.createElementNS(ns, 'circle');
      vc.classList.add('nz-vertex');
      vc.dataset.pid = pid;
      vc.setAttribute('r', '20');
      vc.setAttribute('fill', 'rgba(79,156,249,0.25)');
      vc.setAttribute('stroke', 'rgba(79,156,249,0.6)');
      vc.setAttribute('stroke-width', '2.5');
      vc.setAttribute('pointer-events', 'none');
      g.appendChild(vc);
    }
  }

  // Insert at beginning of objectsLayer (behind players)
  S.objectsLayer.insertBefore(g, S.objectsLayer.firstChild);

  updateNetZone(g);

  // Click → select zone (shows edit panel)
  g.addEventListener('click', e => {
    if (S.tool === 'select') {
      e.stopPropagation();
      select(g, { additive: e.ctrlKey || e.metaKey });
    }
  });

  // Mousedown → select referenced players as group and start drag
  g.addEventListener('mousedown', e => {
    if (S.tool !== 'select') return;
    e.stopPropagation(); e.preventDefault();
    _selectNetZoneGroup(g, e);
    // Dispatch synthetic mousedown on first player for drag
    const pids = g.dataset.players.split(',');
    const p1 = document.getElementById(pids[0]);
    if (p1) {
      const synth = new MouseEvent('mousedown', {
        bubbles: false, clientX: e.clientX, clientY: e.clientY,
        ctrlKey: e.ctrlKey, metaKey: e.metaKey
      });
      p1.dispatchEvent(synth);
    }
  });

  return g;
}

export function updateNetZone(el) {
  if (!el || el.dataset.type !== 'net-zone') return;
  // Free zones (image mode) don't track players — skip
  if (el.dataset.freeZone === 'true') return;
  const pids = (el.dataset.players || '').split(',').filter(Boolean);
  const fillPoly = el.querySelector('.nz-fill');
  const hitPoly = el.querySelector('.nz-hit');
  if (!fillPoly || !hitPoly) return;

  // Collect player positions
  const rawPts = [];
  for (const pid of pids) {
    const p = document.getElementById(pid);
    let x, y;
    if (p) {
      x = parseFloat(p.dataset.cx); y = parseFloat(p.dataset.cy);
      el.dataset['lp_' + pid.replace(/[^a-zA-Z0-9]/g, '_')] = `${x},${y}`;
    } else {
      // Fallback to last known position
      const key = 'lp_' + pid.replace(/[^a-zA-Z0-9]/g, '_');
      const cached = el.dataset[key];
      if (cached) {
        const parts = cached.split(',');
        x = parseFloat(parts[0]); y = parseFloat(parts[1]);
      } else continue;
    }
    rawPts.push({ x, y, id: pid });
  }

  if (rawPts.length < 3) {
    fillPoly.setAttribute('points', '');
    hitPoly.setAttribute('points', '');
    return;
  }

  // Sort by angle to avoid self-intersection
  const ordered = _angleOrder(rawPts);
  const ptsStr = ordered.map(p => `${p.x},${p.y}`).join(' ');
  fillPoly.setAttribute('points', ptsStr);
  hitPoly.setAttribute('points', ptsStr);

  // Centroid
  let cx = 0, cy = 0;
  ordered.forEach(p => { cx += p.x; cy += p.y; });
  cx /= ordered.length; cy /= ordered.length;
  el.dataset.cx = cx; el.dataset.cy = cy;

  // Apply colors
  const color = el.dataset.zoneColor || 'rgba(79,156,249,0.15)';
  const border = el.dataset.zoneBorder || 'rgba(255,255,255,0.35)';
  fillPoly.setAttribute('fill', color);
  fillPoly.setAttribute('stroke', border);
  if (el.dataset.zoneBorderStyle === 'solid') {
    fillPoly.removeAttribute('stroke-dasharray');
  } else {
    fillPoly.setAttribute('stroke-dasharray', '4,3');
  }

  // Rebuild the anchor holes: fill/border must not render inside the anchor
  // circles. Legacy zones (saved before the mask existed) upgrade in place.
  let mask = el.querySelector('.nz-mask');
  if (!mask) {
    mask = document.createElementNS('http://www.w3.org/2000/svg', 'mask');
    mask.setAttribute('id', 'nzmask-' + el.id);
    mask.setAttribute('maskUnits', 'userSpaceOnUse');
    mask.classList.add('nz-mask');
    el.insertBefore(mask, el.firstChild);
    fillPoly.setAttribute('mask', `url(#nzmask-${el.id})`);
  }
  let holes = '<rect x="-5000" y="-5000" width="20000" height="20000" fill="white"/>';
  for (const pid of pids) {
    const p = document.getElementById(pid);
    if (!p) continue;
    const acx = parseFloat(p.dataset.cx), acy = parseFloat(p.dataset.cy);
    const s = parseFloat(p.dataset.scale || '1');
    let hrx, hry;
    if (p.dataset.type === 'marker') {
      const msy = parseFloat(p.dataset.markerScaleY || '1');
      hrx = 17 * s + 1.5; hry = 5.4 * msy * s + 1.5;   // marker ground ellipse + a hair of air
    } else {
      hrx = hry = 18 * s;                               // player/referee disc
    }
    holes += `<ellipse cx="${acx}" cy="${acy}" rx="${hrx}" ry="${hry}" fill="black"/>`;
  }
  mask.innerHTML = holes;

  // Reposition vertex highlight circles and match zone border color
  const vcs = el.querySelectorAll('.nz-vertex');
  for (const pt of rawPts) {
    const vc = el.querySelector(`.nz-vertex[data-pid="${pt.id}"]`);
    if (vc) { vc.setAttribute('cx', pt.x); vc.setAttribute('cy', pt.y); }
  }
  // Tint vertex circles to match border
  vcs.forEach(vc => {
    vc.setAttribute('stroke', border.replace(/[\d.]+\)$/, '0.6)'));
    vc.setAttribute('fill', border.replace(/[\d.]+\)$/, '0.25)'));
  });
}

export function updateAllNetZones() {
  const zones = S.objectsLayer.querySelectorAll('g[data-type="net-zone"]');
  zones.forEach(updateNetZone);
  const zones2 = S.playersLayer.querySelectorAll('g[data-type="net-zone"]');
  zones2.forEach(updateNetZone);
}

function _selectNetZoneGroup(zoneEl, e) {
  const pids = zoneEl.dataset.players.split(',').filter(Boolean);
  const additive = e?.ctrlKey || e?.metaKey;
  let first = true;
  for (const pid of pids) {
    const pEl = document.getElementById(pid);
    if (!pEl) continue;
    if (first && !additive) {
      select(pEl, { additive: false });
      first = false;
    } else {
      select(pEl, { additive: true });
    }
  }
}

// ── Free Net-Zone (Image Analysis mode — no player anchors) ──────────────────
export function addFreeNetZone(coords, opts = {}) {
  if (!coords || coords.length < 3) return null;
  const id = 'fnz-' + S.nextObjectId();
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', id);
  g.dataset.type = 'net-zone';
  g.dataset.freeZone = 'true';                       // marks as free (no player anchors)
  g.dataset.zoneColor = opts.color || 'rgba(79,156,249,0.15)';
  g.dataset.zoneBorder = opts.border || 'rgba(255,255,255,0.35)';
  g.dataset.zoneBorderStyle = opts.borderStyle || 'dashed';
  g.dataset.scale = '1'; g.dataset.rotation = '0';

  // Store raw coords so updateFreeNetZone can rebuild
  g.dataset.zonePoints = coords.map(c => `${c.x},${c.y}`).join(' ');

  // Centroid
  let cx = 0, cy = 0;
  coords.forEach(c => { cx += c.x; cy += c.y; });
  cx /= coords.length; cy /= coords.length;
  g.dataset.cx = String(cx); g.dataset.cy = String(cy);

  // Visible polygon fill
  const ordered = _angleOrder(coords);
  const ptsStr = ordered.map(p => `${p.x},${p.y}`).join(' ');
  const fill = document.createElementNS(ns, 'polygon');
  fill.classList.add('nz-fill');
  fill.setAttribute('points', ptsStr);
  fill.setAttribute('fill', g.dataset.zoneColor);
  fill.setAttribute('stroke', g.dataset.zoneBorder);
  fill.setAttribute('stroke-width', '1.5');
  fill.setAttribute('stroke-linejoin', 'round');
  fill.setAttribute('stroke-dasharray', g.dataset.zoneBorderStyle === 'solid' ? '' : '4,3');

  // Thick invisible hit polygon for click targeting
  const hit = document.createElementNS(ns, 'polygon');
  hit.classList.add('nz-hit');
  hit.setAttribute('points', ptsStr);
  hit.setAttribute('fill', 'transparent');
  hit.setAttribute('stroke', 'transparent');
  hit.setAttribute('stroke-width', '14');
  hit.setAttribute('pointer-events', 'fill');

  g.appendChild(fill);
  g.appendChild(hit);

  // Vertex highlight circles at each point
  for (const c of ordered) {
    const vc = document.createElementNS(ns, 'circle');
    vc.classList.add('nz-vertex');
    vc.setAttribute('cx', c.x);
    vc.setAttribute('cy', c.y);
    vc.setAttribute('r', '20');
    vc.setAttribute('fill', 'rgba(79,156,249,0.25)');
    vc.setAttribute('stroke', 'rgba(79,156,249,0.6)');
    vc.setAttribute('stroke-width', '2.5');
    vc.setAttribute('pointer-events', 'none');
    g.appendChild(vc);
  }

  S.objectsLayer.insertBefore(g, S.objectsLayer.firstChild);

  // Click → select zone
  g.addEventListener('click', e => {
    if (S.tool === 'select') {
      e.stopPropagation();
      select(g, { additive: e.ctrlKey || e.metaKey });
    }
  });

  // Free zone IS draggable (unlike player-anchored zones)
  makeDraggable(g);

  return g;
}
