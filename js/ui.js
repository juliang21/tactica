import * as S from './state.js';
import { deselect, select, switchTab, applyTransform, updateArrowVisual, showArrowHandles, updateSpotlightNameBg, updateHandlePositions } from './interaction.js';
import { addPlayer, rewrapTextBox, rewrapHeadline, updatePlayerArms, repositionTag, applyJerseyStyle, updateAllLinks, updateLadder, updatePoleColor, updateHoopColor, updateMannequinColor } from './elements.js';
import { trackElementEdited } from './analytics.js';
import { rebuildPitch } from './pitch.js';

// ─── Tool Selection ───────────────────────────────────────────────────────────
export function setTool(t) {
  S.setTool(t);
  // Close any open bundle menus
  document.querySelectorAll('.tool-bundle.open').forEach(b => {
    b.classList.remove('open');
    const detached = document.querySelector(`.bundle-menu[data-bundle="${b.id}"]`);
    if (detached && detached._parentBundle === b) {
      detached.style.display = ''; detached.style.position = ''; detached.style.left = '';
      detached.style.bottom = ''; detached.style.top = ''; detached.style.zIndex = '';
      b.appendChild(detached);
    }
  });
  document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
  const btn = document.querySelector(`[data-tool="${t}"]`);
  if (btn) btn.classList.add('active');
  if (t === 'arrow') {
    const arrowBtn = document.getElementById('arrow-' + S.arrowType + '-btn');
    if (arrowBtn) arrowBtn.classList.add('active');
  }
  const toolClass = 'tool-' + (t.startsWith('player') ? 'player' : t.startsWith('shadow') ? 'shadow' : t === 'textbox' ? 'textbox' : t === 'vision' ? 'vision' : t);
  // Preserve mode-specific classes (image-mode, training-mode, training-drill-mode)
  // so setTool() doesn't wipe the active mode's CSS state.
  const preserved = ['image-mode', 'training-mode', 'training-drill-mode', 'training-session-mode']
    .filter(c => document.body.classList.contains(c));
  document.body.className = [toolClass, ...preserved].join(' ');
  if (!t.startsWith('player')) deselect();
}

export function setArrowType(type) {
  S.setArrowType(type);
  ['run','pass','line'].forEach(t => {
    const el = document.getElementById('arrow-' + t + '-btn');
    if (el) el.classList.remove('active');
  });
  const activeEl = document.getElementById('arrow-' + type + '-btn');
  if (activeEl) activeEl.classList.add('active');
}

// ─── Team Context ─────────────────────────────────────────────────────────────
export function selectTeamContext(team) {
  S.setTeamContext(team);
  document.getElementById('team-a-pill').classList.toggle('active', team === 'a');
  document.getElementById('team-b-pill').classList.toggle('active', team === 'b');
  // Update bulk size slider to reflect current team's average player size
  const players = S.playersLayer.querySelectorAll(`[data-type="player"][data-team="${team}"]`);
  if (players.length > 0) {
    const avg = Array.from(players).reduce((s, p) => s + parseFloat(p.dataset.scale || '0.8'), 0) / players.length;
    const slider = document.getElementById('bulk-size-slider');
    const label = document.getElementById('bulk-size-val');
    if (slider) slider.value = Math.round(avg * 100);
    if (label) label.textContent = (avg / 0.8).toFixed(2) + 'x';
  }
  // The Squad list below shows this team's players, and a pill flip changes
  // no DOM its observer watches — so tell it directly.
  window.renderSquadList?.();
}

// ─── Kit Colours ──────────────────────────────────────────────────────────────
export function applyKit(el) {
  document.querySelectorAll('.kit-btn').forEach(b => b.classList.remove('selected'));
  el.classList.add('selected');
  const color = el.dataset.color, gkColor = el.dataset.gk || '#a8f0d0';
  const borderColor = el.dataset.border || null;
  const pattern = el.dataset.pattern || null;
  const fillValue = pattern ? 'url(#' + pattern + ')' : color;
  const team = S.teamContext;
  // Aha-moment: if this side is empty, spawn a 4-3-3 after applying the kit
  // so the user sees players immediately. If players are already there, we
  // just recolor them and leave the layout alone.
  const sideIsEmpty = S.playersLayer && !S.playersLayer.querySelector(`g[data-team="${team}"]`);
  S.teamColors[team] = fillValue;
  S.gkColors[team] = gkColor;
  document.getElementById('dot-' + team).style.background = pattern
    ? el.style.background
    : color;
  updateTeamPlayerColors(team, fillValue, gkColor, borderColor);

  const kitPattern = el.dataset.kitPattern || null;
  const stripe = el.dataset.stripe || null;
  const hasSvgPattern = !!el.dataset.pattern;
  const styleMap = { half: 'half-half', stripes: 'vertical-stripe', 'stripes-rw': 'vertical-stripe', 'stripes-h': 'horizontal-stripe', sash: 'sash' };
  const jerseyStyle = hasSvgPattern ? 'plain' : (styleMap[kitPattern] || 'plain');
  S.teamStyles[team] = jerseyStyle;
  if (stripe) S.teamColors2[team] = stripe;
  if (jerseyStyle !== 'plain' && stripe) {
    S.playersLayer.querySelectorAll(`g[data-team="${team}"]`).forEach(g => {
      if (g.dataset.isGK === '1') return;
      applyJerseyStyle(g, jerseyStyle, stripe);
    });
  } else {
    S.playersLayer.querySelectorAll(`g[data-team="${team}"]`).forEach(g => {
      if (g.dataset.isGK === '1') return;
      applyJerseyStyle(g, 'plain', null);
    });
  }

  if (sideIsEmpty && S.FORMATIONS && S.FORMATIONS['4-3-3']) placeFormation('4-3-3');
}

export function applyColor(swatchEl) {
  document.querySelectorAll('.color-swatch, .custom-swatch').forEach(s => s.classList.remove('selected'));
  swatchEl.classList.add('selected');
  const color = swatchEl.dataset.color;
  // Multi-select: apply to all selected players
  const selectedPlayers = [...S.selectedEls].filter(el => el.dataset.type === 'player');
  if (selectedPlayers.length > 1) {
    for (const p of selectedPlayers) setPlayerColor(p, color);
    return;
  }
  if (S.selectedEl && S.selectedEl.dataset.type === 'player') {
    setPlayerColor(S.selectedEl, color);
  } else {
    S.teamColors[S.teamContext] = color;
    document.getElementById('dot-' + S.teamContext).style.background = color;
    S.playersLayer.querySelectorAll(`g[data-team="${S.teamContext}"]`).forEach(g => {
      if (g.dataset.isGK !== '1') setPlayerColor(g, color);
    });
  }
}

function setPlayerColor(g, color) {
  const circ = g.querySelector('circle:not(.hit-area):not(.player-arm):not(.player-shadow)');
  const shadow = g.querySelector('.player-shadow');
  const isPattern = color.startsWith('url(');
  if (circ) {
    circ.setAttribute('fill', color);
    circ.setAttribute('stroke', (!isPattern && S.isDarkColor(color)) ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.15)');
    circ.setAttribute('stroke-width', '2');
  }
  if (shadow) shadow.setAttribute('fill', color);
  delete g.dataset.borderColor;
  const txt = g.querySelectorAll('text')[0];
  if (txt) {
    const isDark = !isPattern && S.isDarkColor(color);
    txt.setAttribute('font-size', '12');
    txt.setAttribute('paint-order', 'stroke');
    if (isPattern) {
      txt.setAttribute('fill', '#fff');
      txt.setAttribute('stroke', 'rgba(0,0,0,0.5)');
      txt.setAttribute('stroke-width', '3');
    } else {
      txt.setAttribute('fill', isDark ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.75)');
      txt.setAttribute('stroke', isDark ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.3)');
      txt.setAttribute('stroke-width', '2');
    }
  }
  // Sync arms to match new color
  if (g.dataset.arms === '1') updatePlayerArms(g);
}

function updateTeamPlayerColors(team, color, gkColor, borderColor) {
  S.playersLayer.querySelectorAll(`g[data-team="${team}"]`).forEach(g => {
    const isGK = g.dataset.isGK === '1';
    const c = isGK ? gkColor : color;
    setPlayerColor(g, c);
    if (borderColor) {
      const circ = g.querySelector('circle:not(.hit-area):not(.player-arm):not(.player-shadow)');
      if (circ) {
        circ.setAttribute('stroke', borderColor);
        circ.setAttribute('stroke-width', borderColor === 'none' ? '0' : '2');
      }
      g.dataset.borderColor = borderColor;
    }
  });
}

// ─── Formations ───────────────────────────────────────────────────────────────
export function placeFormation(name) {
  S.pushUndo();
  const team = S.teamContext;
  Array.from(S.playersLayer.querySelectorAll(`g[data-team="${team}"]`)).forEach(el => el.remove());
  S.playerCounts[team] = 0;

  const lay = S.currentPitchLayout;
  const isV = (/full-v|half-v|middle-v|3q-v/).test(lay);
  const isHalf = lay.startsWith('half');
  const isMiddle = lay.startsWith('middle');
  const is3Q = lay.startsWith('3q');
  const flipped = S.pitchFlipped && (isHalf || is3Q);
  const W = parseFloat(S.svg.getAttribute('width'));
  const H = parseFloat(S.svg.getAttribute('height'));

  S.FORMATIONS[name].forEach(([xf, yf], i) => {
    const isGK = i === 0;
    let x, y;
    // xf = depth (0=own goal, 1=opponent goal), yf = lateral spread (0=top, 1=bottom)
    // Map depth so forwards reach ~60% (just past midfield), not into opponent's half
    const depth = 0.05 + xf * 0.88;  // GK ~0.10, forwards ~0.61
    const pad = 20;

    if ((isHalf || is3Q) && !isV) {
      // Horizontal half/¾ pitch: depth → X axis, lateral → Y axis
      const py=20, pw=W-pad*2, ph=H-py*2;
      const stretch = isHalf ? 1.30 : 1.05;
      const d = (0.05 + xf * stretch) * pw;
      y = py + yf * ph;
      const goalOnRight = team === 'a' ? !flipped : flipped;
      x = goalOnRight ? pad + pw - d : pad + d;
    } else if ((isHalf || is3Q) && isV) {
      // Vertical half/¾ pitch: depth → Y axis, lateral → X axis
      const py=20, pw=W-pad*2, ph=H-py*2;
      const stretch = isHalf ? 1.30 : 1.05;
      const d = (0.05 + xf * stretch) * ph;
      x = pad + yf * pw;
      const goalOnBottom = team === 'a' ? !flipped : flipped;
      y = goalOnBottom ? py + ph - d : py + d;
    } else if (isMiddle && !isV) {
      // Horizontal middle third: depth → X axis, lateral → Y axis
      const py=20, pw=W-pad*2, ph=H-py*2;
      y = py + yf * ph;
      x = team === 'a' ? pad + depth * pw : pad + pw - depth * pw;
    } else if (isMiddle && isV) {
      // Vertical middle third: depth → Y axis, lateral → X axis
      const py=20, pw=W-pad*2, ph=H-py*2;
      x = pad + yf * pw;
      y = team === 'a' ? py + depth * ph : py + ph - depth * ph;
    } else if (!isV) {
      // Full horizontal: depth → X axis, lateral → Y axis
      const py=20, pw=W-pad*2-20, ph=H-py*2;
      y = py + yf * ph;
      x = team === 'a' ? 30 + depth * pw : 30 + pw - depth * pw;
    } else {
      // Full vertical: depth → Y axis, lateral → X axis
      const px=20, pw=W-pad*2, ph=H-px*2;
      x = pad + yf * pw;
      y = team === 'a' ? px + depth * ph : px + ph - depth * ph;
    }

    addPlayer(x, y, team, i+1, isGK);
  });
  // Apply kit border if the selected kit has one (e.g. River Plate)
  const selectedKit = document.querySelector('.kit-btn.selected');
  if (selectedKit && selectedKit.dataset.border) {
    S.playersLayer.querySelectorAll(`g[data-team="${team}"]`).forEach(g => {
      const circ = g.querySelector('circle:not(.hit-area):not(.player-shadow)');
      if (circ) {
        circ.setAttribute('stroke', selectedKit.dataset.border);
        circ.setAttribute('stroke-width', selectedKit.dataset.border === 'none' ? '0' : '2');
      }
      g.dataset.borderColor = selectedKit.dataset.border;
    });
  }
  setTool('select');
}

// ─── Player Edit ──────────────────────────────────────────────────────────────
export function liveUpdateNumber(val) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'player') return;
  S.selectedEl.dataset.label = val;
  S.selectedEl.querySelectorAll('text')[0].textContent = val;
}

export function confirmNumber() {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'player') return;
  const val = document.getElementById('number-input').value.trim();
  if (!val) return;
  trackElementEdited('player', 'number');
  S.selectedEl.dataset.label = val;
  S.selectedEl.querySelectorAll('text')[0].textContent = val;
}

export function adjustPlayerNumber(delta) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'player') return;
  const input = document.getElementById('number-input');
  if (!input) return;
  const cur = parseInt(input.value, 10);
  let next = (Number.isFinite(cur) ? cur : 0) + delta;
  if (next < 0) next = 0;
  if (next > 99) next = 99;
  input.value = String(next);
  trackElementEdited('player', 'number');
  S.selectedEl.dataset.label = input.value;
  S.selectedEl.querySelectorAll('text')[0].textContent = input.value;
}

export function liveUpdateName(val) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'player') return;
  S.selectedEl.dataset.playerName = val.trim();
  const nl = S.selectedEl.querySelector('.player-name');
  if (!nl) return;
  if (val.trim()) { nl.textContent = val; nl.style.display = ''; setTimeout(() => updatePlayerNameBg(S.selectedEl), 0); }
  else { nl.style.display = 'none'; const bg = S.selectedEl.querySelector('.player-name-bg'); if (bg) bg.remove(); }
}

export function confirmName() {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'player') return;
  const val = document.getElementById('name-input').value.trim();
  trackElementEdited('player', 'name');
  S.selectedEl.dataset.playerName = val;
  const nl = S.selectedEl.querySelector('.player-name');
  if (!nl) return;
  if (val) { nl.textContent = val; nl.style.display = ''; setTimeout(() => updatePlayerNameBg(S.selectedEl), 0); }
  else { nl.style.display = 'none'; nl.textContent = ''; const bg = S.selectedEl.querySelector('.player-name-bg'); if (bg) bg.remove(); }
}

// ─── Name Style ───────────────────────────────────────────────────────────────
export function applyNameSize(val) {
  document.getElementById('name-size-val').textContent = val + 'px';
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'player') return;
  trackElementEdited('player', 'name_size');
  const nl = S.selectedEl.querySelector('.player-name');
  if (nl) nl.setAttribute('font-size', val);
  S.selectedEl.dataset.nameSize = val;
}

export function applyNameColor(swatchEl) {
  document.querySelectorAll('.name-color-row .color-swatch').forEach(s => s.classList.remove('selected'));
  swatchEl.classList.add('selected');
  const color = swatchEl.dataset.color;
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'player') return;
  trackElementEdited('player', 'name_color');
  const nl = S.selectedEl.querySelector('.player-name');
  if (nl) nl.setAttribute('fill', color);
  S.selectedEl.dataset.nameColor = color;
}

export function applyNameBg(swatchEl) {
  document.querySelectorAll('.name-bg-row .color-swatch').forEach(s => s.classList.remove('selected'));
  swatchEl.classList.add('selected');
  const color = swatchEl.dataset.color;
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'player') return;
  trackElementEdited('player', 'name_bg');
  S.selectedEl.dataset.nameBg = color;
  updatePlayerNameBg(S.selectedEl);
}

export function updatePlayerNameBg(g) {
  const nl = g.querySelector('.player-name');
  if (!nl || nl.style.display === 'none') return;
  let bgRect = g.querySelector('.player-name-bg');
  const bgColor = g.dataset.nameBg || 'none';

  if (bgColor === 'none') {
    if (bgRect) bgRect.remove();
    return;
  }

  const bbox = nl.getBBox();
  if (!bbox.width) { if (bgRect) bgRect.remove(); return; }

  if (!bgRect) {
    bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('class', 'player-name-bg');
    bgRect.setAttribute('rx', '3'); bgRect.setAttribute('ry', '3');
    bgRect.setAttribute('pointer-events', 'none');
    // Insert before the name text
    g.insertBefore(bgRect, nl);
  }
  bgRect.setAttribute('x', bbox.x - 3);
  bgRect.setAttribute('y', bbox.y - 1);
  bgRect.setAttribute('width', bbox.width + 6);
  bgRect.setAttribute('height', bbox.height + 2);
  bgRect.setAttribute('fill', bgColor);
}

// ─── Player Fill & Border ─────────────────────────────────────────────────────
export function applyPlayerFill(swatchEl) {
  const color = swatchEl.dataset.color;
  // Multi-select: apply to all selected players
  const selectedPlayers = [...S.selectedEls].filter(el => el.dataset.type === 'player');
  if (selectedPlayers.length > 1) {
    trackElementEdited('player', 'fill_color');
    for (const p of selectedPlayers) setPlayerColor(p, color);
    return;
  }
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'player') return;
  trackElementEdited('player', 'fill_color');
  setPlayerColor(S.selectedEl, color);
}

export function applyPlayerBorder(swatchEl) {
  const color = swatchEl.dataset.color;
  // Multi-select: apply to all selected players
  const targets = [...S.selectedEls].filter(el => el.dataset.type === 'player');
  if (targets.length > 1) {
    trackElementEdited('player', 'border_color');
    for (const el of targets) _applyBorderToPlayer(el, color);
    return;
  }
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'player') return;
  trackElementEdited('player', 'border_color');
  _applyBorderToPlayer(S.selectedEl, color);
}

function _applyBorderToPlayer(el, color) {
  const circ = el.querySelector('circle:not(.hit-area):not(.player-arm):not(.player-shadow)');
  if (!circ) return;
  if (color === 'none') {
    circ.setAttribute('stroke', 'transparent');
    circ.setAttribute('stroke-width', '0');
  } else {
    circ.setAttribute('stroke', color);
    circ.setAttribute('stroke-width', '2');
  }
  el.dataset.borderColor = color;
  if (el.dataset.arms === '1') updatePlayerArms(el);
}

// ─── Jersey Style ────────────────────────────────────────────────────────────
function _selectStyleBtn(rowEl, style) {
  if (!rowEl) return;
  rowEl.querySelectorAll('.jersey-style-btn').forEach(b => {
    b.classList.toggle('selected', b.dataset.style === style);
  });
}
function _toggleColor2Group(groupId, style) {
  const grp = document.getElementById(groupId);
  if (grp) grp.style.display = (style && style !== 'plain') ? '' : 'none';
}

export function applyBulkJerseyStyle(btn) {
  const style = btn.dataset.style;
  const team = S.teamContext;
  S.teamStyles[team] = style;
  const color2 = S.teamColors2[team] || '#ffffff';
  _selectStyleBtn(document.getElementById('bulk-jersey-style-row'), style);
  _toggleColor2Group('bulk-color2-group', style);
  S.playersLayer.querySelectorAll(`g[data-team="${team}"]`).forEach(g => {
    if (g.dataset.isGK === '1') return;
    applyJerseyStyle(g, style, color2);
  });
  trackElementEdited('player', 'jersey_style');
}

export function applyBulkPlayerColor2(swatchEl) {
  const color = swatchEl.dataset.color;
  const team = S.teamContext;
  S.teamColors2[team] = color;
  document.querySelectorAll('#bulk-color2-group .color-swatch').forEach(s => s.classList.remove('selected'));
  swatchEl.classList.add('selected');
  const style = S.teamStyles[team] || 'plain';
  S.playersLayer.querySelectorAll(`g[data-team="${team}"]`).forEach(g => {
    if (g.dataset.isGK === '1') return;
    applyJerseyStyle(g, style, color);
  });
  trackElementEdited('player', 'jersey_color2');
}

export function applyPlayerJerseyStyle(btn) {
  const style = btn.dataset.style;
  const targets = [...S.selectedEls].filter(el => el.dataset.type === 'player');
  const list = targets.length > 1 ? targets : (S.selectedEl && S.selectedEl.dataset.type === 'player' ? [S.selectedEl] : []);
  if (!list.length) return;
  _selectStyleBtn(document.getElementById('player-jersey-style-row'), style);
  _toggleColor2Group('player-color2-group', style);
  for (const g of list) {
    const color2 = g.dataset.color2 || S.teamColors2[g.dataset.team] || '#ffffff';
    applyJerseyStyle(g, style, color2);
  }
  trackElementEdited('player', 'jersey_style');
}

export function applyPlayerColor2(swatchEl) {
  const color = swatchEl.dataset.color;
  document.querySelectorAll('#player-color2-group .color-swatch').forEach(s => s.classList.remove('selected'));
  swatchEl.classList.add('selected');
  const targets = [...S.selectedEls].filter(el => el.dataset.type === 'player');
  const list = targets.length > 1 ? targets : (S.selectedEl && S.selectedEl.dataset.type === 'player' ? [S.selectedEl] : []);
  for (const g of list) {
    const style = g.dataset.jerseyStyle || S.teamStyles[g.dataset.team] || 'plain';
    applyJerseyStyle(g, style, color);
  }
  trackElementEdited('player', 'jersey_color2');
}

// ─── Player Arms Toggle ──────────────────────────────────────────────────────
export function togglePlayerArms(checked) {
  // Multi-select: apply to all selected players
  const targets = [...S.selectedEls].filter(el => el.dataset.type === 'player');
  if (targets.length > 1) {
    trackElementEdited('player', 'arms');
    for (const el of targets) {
      el.dataset.arms = checked ? '1' : '0';
      if (checked && (!el.dataset.rotation || el.dataset.rotation === '0')) {
        el.dataset.rotation = el.dataset.team === 'b' ? '270' : '90';
      }
      if (!checked) el.dataset.rotation = '0';
      updatePlayerArms(el);
      applyTransform(el);
    }
    const armRotGroup = document.getElementById('arm-rotation-group');
    if (armRotGroup) armRotGroup.style.display = checked ? '' : 'none';
    return;
  }
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'player') return;
  trackElementEdited('player', 'arms');
  S.selectedEl.dataset.arms = checked ? '1' : '0';
  // Set default arm direction: Team A faces right (90°), Team B faces left (270°)
  if (checked && (!S.selectedEl.dataset.rotation || S.selectedEl.dataset.rotation === '0')) {
    const team = S.selectedEl.dataset.team;
    S.selectedEl.dataset.rotation = team === 'b' ? '270' : '90';
  }
  updatePlayerArms(S.selectedEl);
  // Show/hide inline arm rotation group
  const armRotGroup = document.getElementById('arm-rotation-group');
  if (armRotGroup) armRotGroup.style.display = checked ? '' : 'none';
  if (checked) {
    const rv = S.selectedEl.dataset.rotation || '0';
    document.getElementById('arm-rot-slider').value = rv;
    document.getElementById('arm-rot-val').textContent = Math.round(parseFloat(rv)) + '°';
  } else {
    S.selectedEl.dataset.rotation = '0';
  }
  applyTransform(S.selectedEl);
}

// ─── Referee Editing ─────────────────────────────────────────────────────────
export function liveUpdateRefName(val) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'referee') return;
  const numText = S.selectedEl.querySelector('text:not(.hit-area):not(.player-name)');
  if (numText) numText.textContent = val || '';
  S.selectedEl.dataset.label = val;
}
export function confirmRefName() {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'referee') return;
  trackElementEdited('referee', 'name');
}
export function applyRefFill(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'referee') return;
  trackElementEdited('referee', 'fill_color');
  const color = swatchEl.dataset.color;
  const circ = S.selectedEl.querySelector('circle:not(.hit-area)');
  if (!circ) return;
  circ.setAttribute('fill', color);
  S.selectedEl.dataset.fillColor = color;
  const isDark = S.isDarkColor(color);
  const numText = S.selectedEl.querySelector('text:not(.hit-area):not(.player-name)');
  if (numText) numText.setAttribute('fill', isDark ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.75)');
}
export function applyRefBorder(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'referee') return;
  trackElementEdited('referee', 'border_color');
  const color = swatchEl.dataset.color;
  const circ = S.selectedEl.querySelector('circle:not(.hit-area)');
  if (!circ) return;
  if (color === 'none') {
    circ.setAttribute('stroke', 'transparent');
    circ.setAttribute('stroke-width', '0');
  } else {
    circ.setAttribute('stroke', color);
    circ.setAttribute('stroke-width', '2.5');
  }
  S.selectedEl.dataset.borderColor = color;
}

// ─── Color Picker ─────────────────────────────────────────────────────────────
let colorPickerTarget = 'fill'; // 'fill', 'border', or 'arrow'

// ─── Saved custom color per target ──────────────────────────────────────────
// When the user ticks "Save this colour" in the picker, we REPLACE the first
// swatch in the matching picker-row with the new color (no row growth) and
// remember it across reloads via localStorage. Per-target.
const CUSTOM_COLORS_KEY = 'tactica_saved_colors_v2';

function readSavedColors() {
  try { return JSON.parse(localStorage.getItem(CUSTOM_COLORS_KEY) || '{}'); }
  catch { return {}; }
}
function writeSavedColors(map) {
  try { localStorage.setItem(CUSTOM_COLORS_KEY, JSON.stringify(map)); } catch (e) {}
}

function findRowForTarget(target) {
  for (const btn of document.querySelectorAll('.color-picker-btn')) {
    const onclick = btn.getAttribute('onclick') || '';
    if (onclick.includes(`openColorPicker('${target}')`) || onclick.includes(`openColorPicker("${target}")`)) {
      return btn.closest('.picker-row');
    }
  }
  return null;
}

function isHexDark(hex) {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return false;
  const r = parseInt(hex.slice(1,3), 16);
  const g = parseInt(hex.slice(3,5), 16);
  const b = parseInt(hex.slice(5,7), 16);
  return (r*0.299 + g*0.587 + b*0.114) < 60;
}

// Replace the FIRST swatch in the row with the user's custom color.
function replaceFirstSwatch(target, color) {
  const row = findRowForTarget(target);
  if (!row) return;
  const firstSwatch = row.querySelector('.color-swatch, .custom-swatch');
  if (!firstSwatch) return;
  firstSwatch.dataset.color = color;
  let style = `background:${color}`;
  if (isHexDark(color)) style += ';border:2px solid rgba(255,255,255,0.2)';
  firstSwatch.setAttribute('style', style);
  firstSwatch.classList.add('saved-custom-swatch');
  firstSwatch.title = 'Your saved colour';
}

function saveCustomColor(target, color) {
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return;
  const map = readSavedColors();
  map[target] = color;
  writeSavedColors(map);
  replaceFirstSwatch(target, color);
}

// On startup, apply each saved color back into its picker-row's first slot.
function hydrateSavedColors() {
  const map = readSavedColors();
  for (const target of Object.keys(map)) replaceFirstSwatch(target, map[target]);
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', hydrateSavedColors);
} else {
  hydrateSavedColors();
}

export function openColorPicker(target) {
  colorPickerTarget = target;
  const modal = document.getElementById('color-picker-modal');
  modal.style.display = 'flex';
  // Reset the "Save this colour" checkbox on each open
  const saveBox = document.getElementById('color-picker-save');
  if (saveBox) saveBox.checked = false;
  let current = '#ffffff';
  if (target === 'kit-custom') {
    current = S.teamColors[S.teamContext] || '#ffffff';
  } else if (target === 'arrow') {
    const line = S.selectedEl?.querySelector('.arrow-line');
    if (line) current = line.getAttribute('stroke') || '#ffffff';
  } else if (target === 'headline-bar') {
    current = S.selectedEl?.dataset.hlBarColor || '#4FC3F7';
  } else if (target === 'headline-text') {
    current = S.selectedEl?.dataset.hlTextColor || '#ffffff';
  } else if (target === 'headline-bg') {
    current = S.selectedEl?.dataset.hlBg || '#ffffff';
  } else if (target === 'pitch-pitch') {
    current = S.pitchColors.s1 || '#1a3a1a';
  } else if (target === 'pitch-line') {
    current = S.pitchColors.line?.replace(/rgba?\(([^)]+)\)/, (_, c) => {
      const parts = c.split(',').map(Number);
      return '#' + parts.slice(0,3).map(v => v.toString(16).padStart(2,'0')).join('');
    }) || '#ffffff';
  } else if (target === 'zone-colour') {
    current = S.selectedEl?.dataset.zoneHex || '#D8FF3C';
  } else if (target === 'zone-text') {
    current = S.selectedEl?.dataset.zoneTextColor || '#ffffff';
  } else if (target === 'zone-border-color') {
    current = S.selectedEl?.dataset.zoneBorderHex || S.selectedEl?.dataset.zoneHex || '#ffffff';
  } else {
    const circ = S.selectedEl?.querySelector('circle:not(.hit-area)');
    if (circ && target === 'fill') current = circ.getAttribute('fill') || '#ffffff';
    else if (circ && target === 'border') current = circ.getAttribute('stroke') || '#ffffff';
  }
  if (current.startsWith('#') && current.length === 7) {
    document.getElementById('color-picker-input').value = current;
    document.getElementById('color-picker-hex').value = current.slice(1);
  }
  document.getElementById('color-picker-input').oninput = function() {
    document.getElementById('color-picker-hex').value = this.value.slice(1);
  };
  document.getElementById('color-picker-hex').oninput = function() {
    const v = this.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
    this.value = v;
    if (v.length === 6) document.getElementById('color-picker-input').value = '#' + v;
  };
}

export function closeColorPicker() {
  document.getElementById('color-picker-modal').style.display = 'none';
}

export function confirmColorPicker() {
  const hex = '#' + document.getElementById('color-picker-hex').value;
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
  // Only persist + replace first swatch if user opted in via the checkbox
  const saveBox = document.getElementById('color-picker-save');
  if (saveBox?.checked) saveCustomColor(colorPickerTarget, hex);
  closeColorPicker();
  if (colorPickerTarget === 'pitch-pitch') {
    const stripes = document.getElementById('pitch-toggle-stripes')?.checked;
    S.pitchColors.s1 = hex;
    if (stripes) {
      const r = Math.min(255, parseInt(hex.slice(1,3), 16) + 8);
      const g = Math.min(255, parseInt(hex.slice(3,5), 16) + 8);
      const b = Math.min(255, parseInt(hex.slice(5,7), 16) + 8);
      S.pitchColors.s2 = `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`;
    } else {
      S.pitchColors.s2 = hex;
    }
    document.querySelectorAll('.pitch-color-dot').forEach(d => d.classList.remove('selected'));
    rebuildPitch();
    return;
  }
  if (colorPickerTarget === 'pitch-line') {
    S.pitchColors.line = hex;
    document.querySelectorAll('.pitch-line-dot').forEach(d => d.classList.remove('selected'));
    rebuildPitch();
    return;
  }
  if (colorPickerTarget === 'kit-custom') {
    // Apply custom color to team (same as applyColor)
    S.teamColors[S.teamContext] = hex;
    document.getElementById('dot-' + S.teamContext).style.background = hex;
    S.playersLayer.querySelectorAll(`g[data-team="${S.teamContext}"]`).forEach(g => {
      if (g.dataset.isGK !== '1') setPlayerColor(g, hex);
    });
    return;
  }
  if (colorPickerTarget === 'bulk-border') {
    // Custom border colour for all players in the current team
    if (typeof window.applyBulkPlayerBorder === 'function') {
      window.applyBulkPlayerBorder({ dataset: { color: hex } });
    }
    return;
  }
  if (!S.selectedEl) return;
  if (colorPickerTarget === 'arrow') {
    applyArrowColorValue(hex);
  } else if (colorPickerTarget === 'spotlight') {
    // Convert hex to rgba for spotlight
    const r = parseInt(hex.slice(1,3), 16);
    const g = parseInt(hex.slice(3,5), 16);
    const b = parseInt(hex.slice(5,7), 16);
    setSpotlightColor(S.selectedEl, `rgba(${r},${g},${b},0.7)`);
  } else if (colorPickerTarget === 'zone-fill') {
    const shape = S.selectedEl.querySelector('rect,ellipse');
    if (shape) shape.setAttribute('fill', hex);
  } else if (colorPickerTarget === 'zone-border') {
    const shape = S.selectedEl.querySelector('rect,ellipse');
    if (shape) {
      shape.setAttribute('stroke', hex);
      S.selectedEl.dataset.savedStroke = hex;
    }
  } else if (colorPickerTarget === 'zone-colour') {
    // Custom fill colour via unified zone panel
    if (window.applyZoneColour) {
      window.applyZoneColour({ dataset: { color: hex } });
    }
    return;
  } else if (colorPickerTarget === 'zone-text') {
    // Custom text colour
    if (window.applyZoneTextColour) {
      window.applyZoneTextColour({ dataset: { color: hex } });
    }
    return;
  } else if (colorPickerTarget === 'zone-border-color') {
    // Custom border colour
    if (window.applyZoneBorderColour) {
      window.applyZoneBorderColour({ dataset: { color: hex } });
    }
    return;
  } else if (colorPickerTarget === 'name-color') {
    trackElementEdited('player', 'name_color');
    const nl = S.selectedEl.querySelector('.player-name');
    if (nl) nl.setAttribute('fill', hex);
    S.selectedEl.dataset.nameColor = hex;
  } else if (colorPickerTarget === 'name-bg') {
    trackElementEdited('player', 'name_bg');
    S.selectedEl.dataset.nameBg = hex;
    updatePlayerNameBg(S.selectedEl);
  } else if (colorPickerTarget === 'textbox-color') {
    trackElementEdited('textbox', 'color');
    S.selectedEl.dataset.textColor = hex;
    const txt = S.selectedEl.querySelector('text');
    if (txt) txt.setAttribute('fill', hex);
  } else if (colorPickerTarget === 'textbox-bg') {
    trackElementEdited('textbox', 'background');
    S.selectedEl.dataset.textBg = hex;
    rewrapTextBox(S.selectedEl);
  } else if (colorPickerTarget === 'vision') {
    trackElementEdited('vision', 'color');
    const r = parseInt(hex.slice(1,3), 16);
    const g = parseInt(hex.slice(3,5), 16);
    const b = parseInt(hex.slice(5,7), 16);
    const color = `rgba(${r},${g},${b},0.6)`;
    S.selectedEl.dataset.visionColor = color;
    const shape = S.selectedEl.querySelector('.vision-shape');
    if (shape) shape.setAttribute('fill', color);
  } else if (colorPickerTarget === 'vision-border') {
    trackElementEdited('vision', 'border');
    const r = parseInt(hex.slice(1,3), 16);
    const g = parseInt(hex.slice(3,5), 16);
    const b = parseInt(hex.slice(5,7), 16);
    const borderColor = `rgba(${r},${g},${b},0.5)`;
    S.selectedEl.dataset.visionBorder = borderColor;
    S.selectedEl.dataset.savedStroke = borderColor;
    const shape = S.selectedEl.querySelector('.vision-shape');
    if (shape) shape.setAttribute('stroke', borderColor);
  } else if (colorPickerTarget === 'ref-fill') {
    const circ = S.selectedEl.querySelector('circle:not(.hit-area)');
    if (circ) circ.setAttribute('fill', hex);
    S.selectedEl.dataset.fillColor = hex;
    const isDark = S.isDarkColor(hex);
    const numText = S.selectedEl.querySelector('text:not(.hit-area):not(.player-name)');
    if (numText) numText.setAttribute('fill', isDark ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.75)');
  } else if (colorPickerTarget === 'ref-border') {
    const circ = S.selectedEl.querySelector('circle:not(.hit-area)');
    if (circ) { circ.setAttribute('stroke', hex); circ.setAttribute('stroke-width', '2.5'); }
    S.selectedEl.dataset.borderColor = hex;
  } else if (colorPickerTarget === 'headline-bar') {
    applyHeadlineBarColorValue(hex);
  } else if (colorPickerTarget === 'headline-text') {
    applyHeadlineTextColorValue(hex);
  } else if (colorPickerTarget === 'headline-bg') {
    applyHeadlineBgValue(hex);
  } else if (S.selectedEl.dataset.type === 'player') {
    if (colorPickerTarget === 'fill') {
      setPlayerColor(S.selectedEl, hex);
    } else {
      const circ = S.selectedEl.querySelector('circle:not(.hit-area):not(.player-shadow)');
      if (circ) {
        circ.setAttribute('stroke', hex);
        circ.setAttribute('stroke-width', '2');
      }
      S.selectedEl.dataset.borderColor = hex;
    }
  }
}

// ─── Arrow Editing ───────────────────────────────────────────────────────────
export function getOrCreateMarker(color, scale, ownerSvgArg) {
  const s = parseFloat(scale);
  const sFinal = (Number.isFinite(s) && s > 0) ? s : 1;
  const safeId = 'marker-' + color.replace('#', '') + (sFinal === 1 ? '' : '-s' + Math.round(sFinal * 100));
  // Add the marker to the SAME SVG the arrow lives in. In image mode the arrow
  // is on the mini-pitch SVG, not the main one, and url(#…) only resolves
  // within the same SVG document.
  const ownerSvg = ownerSvgArg || S.selectedEl?.ownerSVGElement || S.svg;
  const ownerDefs = ownerSvg.querySelector('defs');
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

function applyArrowColorValue(color) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'arrow') return;
  const line = S.selectedEl.querySelector('.arrow-line');
  if (line) {
    line.setAttribute('stroke', color);
    // Update marker if arrow has a head
    const hasHead = S.selectedEl.dataset.arrowType !== 'line';
    if (hasHead) {
      const scale = S.selectedEl.dataset.arrowHeadScale || '1';
      line.setAttribute('marker-end', getOrCreateMarker(color, scale));
    }
  }
  S.selectedEl.dataset.arrowColor = color;
}

export function applyArrowColor(swatchEl) {
  trackElementEdited('arrow', 'color');
  applyArrowColorValue(swatchEl.dataset.color);
}

// Compute a stroke-dasharray that scales with line width so the pattern stays
// visible on thick arrows. Ratios match the legacy '6,4' / '2,5' values at
// stroke=2.5 (the original default width).
function computeArrowDash(style, width) {
  const W = parseFloat(width);
  const w = (Number.isFinite(W) && W > 0) ? W : 2.5;
  if (style === 'dashed') return (2.4 * w).toFixed(2) + ',' + (1.6 * w).toFixed(2);
  if (style === 'dotted') return (0.8 * w).toFixed(2) + ',' + (2.0 * w).toFixed(2);
  return '';
}

export function applyArrowStyle(style) {
  document.querySelectorAll('.style-btn').forEach(b => b.classList.toggle('active', b.dataset.style === style));
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'arrow') return;
  trackElementEdited('arrow', 'style');
  const line = S.selectedEl.querySelector('.arrow-line');
  if (!line) return;
  S.selectedEl.dataset.arrowDashStyle = style;
  const width = S.selectedEl.dataset.arrowWidth || line.getAttribute('stroke-width') || '2.5';
  const dash = computeArrowDash(style, width);
  if (dash) line.setAttribute('stroke-dasharray', dash);
  else line.removeAttribute('stroke-dasharray');
  S.selectedEl.dataset.arrowDash = dash;
}

export function applyArrowWidth(val) {
  document.getElementById('arrow-width-val').textContent = val;
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'arrow') return;
  trackElementEdited('arrow', 'width');
  S.selectedEl.dataset.arrowWidth = val;
  const line = S.selectedEl.querySelector('.arrow-line');
  if (!line) return;
  line.setAttribute('stroke-width', val);
  // Re-scale dash so the pattern stays visible at the new width
  let style = S.selectedEl.dataset.arrowDashStyle;
  if (!style) {
    const existing = line.getAttribute('stroke-dasharray') || '';
    if (!existing) style = 'solid';
    else {
      const parts = existing.split(',').map(Number);
      style = (parts[0] && parts[1] && parts[1] > parts[0]) ? 'dotted' : 'dashed';
    }
    S.selectedEl.dataset.arrowDashStyle = style;
  }
  const dash = computeArrowDash(style, val);
  if (dash) line.setAttribute('stroke-dasharray', dash);
  else line.removeAttribute('stroke-dasharray');
  S.selectedEl.dataset.arrowDash = dash;
}

export function applyArrowCurve(val) {
  document.getElementById('arrow-curve-val').textContent = Math.round(val);
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'arrow') return;
  trackElementEdited('arrow', 'curve');
  S.selectedEl.dataset.curve = val;
  updateArrowVisual(S.selectedEl);
  showArrowHandles(S.selectedEl);
}

export function applyArrowOpacity(val) {
  const pct = Math.round(parseFloat(val) * 100);
  document.getElementById('arrow-opacity-val').textContent = pct + '%';
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'arrow') return;
  trackElementEdited('arrow', 'opacity');
  S.selectedEl.dataset.arrowOpacity = val;
  S.selectedEl.querySelector('.arrow-line')?.setAttribute('opacity', val);
}

export function applyArrowHeadScale(val) {
  const pct = Math.round(parseFloat(val) * 100);
  document.getElementById('arrow-head-val').textContent = pct + '%';
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'arrow') return;
  if (S.selectedEl.dataset.arrowType === 'line') return;
  trackElementEdited('arrow', 'head_scale');
  S.selectedEl.dataset.arrowHeadScale = val;
  const line = S.selectedEl.querySelector('.arrow-line');
  if (!line) return;
  const aType = S.selectedEl.dataset.arrowType || 'run';
  const color = S.selectedEl.dataset.arrowColor
    || line.getAttribute('stroke')
    || S.ARROW_STYLES[aType]?.color
    || '#FFFFFF';
  line.setAttribute('marker-end', getOrCreateMarker(color, val));
}

// ─── Text Box Editing ────────────────────────────────────────────────────────
export function liveUpdateTextBox(val) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'textbox') return;
  S.selectedEl.dataset.textContent = val;
  rewrapTextBox(S.selectedEl);
}

export function confirmTextBox() {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'textbox') return;
  trackElementEdited('textbox', 'text');
  const val = document.getElementById('textbox-input').value;
  S.selectedEl.dataset.textContent = val;
  rewrapTextBox(S.selectedEl);
}

export function applyTextBoxSize(val) {
  document.getElementById('textbox-size-val').textContent = val + 'px';
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'textbox') return;
  trackElementEdited('textbox', 'size');
  S.selectedEl.dataset.textSize = val;
  rewrapTextBox(S.selectedEl);
}

export function applyTextBoxColor(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'textbox') return;
  trackElementEdited('textbox', 'color');
  const color = swatchEl.dataset.color;
  S.selectedEl.dataset.textColor = color;
  const txt = S.selectedEl.querySelector('text');
  if (txt) txt.setAttribute('fill', color);
}

export function applyTextBoxBg(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'textbox') return;
  trackElementEdited('textbox', 'background');
  const color = swatchEl.dataset.color;
  S.selectedEl.dataset.textBg = color;
  rewrapTextBox(S.selectedEl);
}

export function applyTextBoxAlign(align) {
  document.querySelectorAll('[data-align]').forEach(b => b.classList.toggle('active', b.dataset.align === align));
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'textbox') return;
  trackElementEdited('textbox', 'alignment');
  S.selectedEl.dataset.textAlign = align;
  rewrapTextBox(S.selectedEl);
}

// ─── Headline Properties ────────────────────────────────────────────────────
export function liveUpdateHeadline() {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'headline') return;
  S.selectedEl.dataset.hlTitle = document.getElementById('headline-title-input').value;
  S.selectedEl.dataset.hlBody = document.getElementById('headline-body-input').value;
  rewrapHeadline(S.selectedEl);
}

export function applyHeadlineBarColor(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'headline') return;
  trackElementEdited('headline', 'barColor');
  S.selectedEl.dataset.hlBarColor = swatchEl.dataset.color;
  rewrapHeadline(S.selectedEl);
}

export function applyHeadlineBarColorValue(color) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'headline') return;
  S.selectedEl.dataset.hlBarColor = color;
  rewrapHeadline(S.selectedEl);
}

export function applyHeadlineTitleSize(val) {
  document.getElementById('headline-title-size-val').textContent = val + 'px';
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'headline') return;
  trackElementEdited('headline', 'titleSize');
  S.selectedEl.dataset.hlTitleSize = val;
  rewrapHeadline(S.selectedEl);
}

export function applyHeadlineBodySize(val) {
  document.getElementById('headline-body-size-val').textContent = val + 'px';
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'headline') return;
  trackElementEdited('headline', 'bodySize');
  S.selectedEl.dataset.hlBodySize = val;
  rewrapHeadline(S.selectedEl);
}

export function applyHeadlineTextColor(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'headline') return;
  trackElementEdited('headline', 'textColor');
  S.selectedEl.dataset.hlTextColor = swatchEl.dataset.color;
  rewrapHeadline(S.selectedEl);
}

export function applyHeadlineTextColorValue(color) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'headline') return;
  S.selectedEl.dataset.hlTextColor = color;
  rewrapHeadline(S.selectedEl);
}

export function applyHeadlineBg(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'headline') return;
  trackElementEdited('headline', 'background');
  S.selectedEl.dataset.hlBg = swatchEl.dataset.color;
  rewrapHeadline(S.selectedEl);
}

export function applyHeadlineBgValue(color) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'headline') return;
  S.selectedEl.dataset.hlBg = color;
  rewrapHeadline(S.selectedEl);
}

// ─── Spotlight Properties ────────────────────────────────────────────────────
// ─── Pole / Hoop colour ──────────────────────────────────────────────────────
export function applyPoleColor(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'pole') return;
  updatePoleColor(S.selectedEl, swatchEl.dataset.color);
  document.querySelectorAll('#pole-edit-section .color-swatch').forEach(sw => sw.classList.remove('active'));
  swatchEl.classList.add('active');
  trackElementEdited('pole', 'colour');
}
export function applyMannequinColor(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'mannequin') return;
  updateMannequinColor(S.selectedEl, swatchEl.dataset.color);
  document.querySelectorAll('#mannequin-edit-section .color-swatch').forEach(sw => sw.classList.remove('active'));
  swatchEl.classList.add('active');
  trackElementEdited('mannequin', 'colour');
}
export function applyHoopColor(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'hoop') return;
  updateHoopColor(S.selectedEl, swatchEl.dataset.color);
  document.querySelectorAll('#hoop-edit-section .color-swatch').forEach(sw => sw.classList.remove('active'));
  swatchEl.classList.add('active');
  trackElementEdited('hoop', 'colour');
}

// ─── Agility ladder ──────────────────────────────────────────────────────────
export function applyLadderRungs(v) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'ladder') return;
  S.selectedEl.dataset.rungs = v;
  const out = document.getElementById('ladder-rungs-val');
  if (out) out.textContent = v;
  updateLadder(S.selectedEl);
  // the dashed select box is sized off the rung count — rebuild it
  const ring = S.selectedEl.querySelector('.select-ring');
  if (ring) {
    const hw = (parseInt(v, 10) * 8) / 2 + 4;
    ring.setAttribute('x', -hw); ring.setAttribute('width', hw * 2);
  }
  applyTransform(S.selectedEl);
  trackElementEdited('ladder', 'rungs');
}

export function applyLadderColor(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'ladder') return;
  const color = swatchEl.dataset.color || '#FBBF24';
  S.selectedEl.dataset.ladderColor = color;
  updateLadder(S.selectedEl);
  document.querySelectorAll('#ladder-edit-section .color-swatch').forEach(sw => sw.classList.remove('active'));
  swatchEl.classList.add('active');
  trackElementEdited('ladder', 'colour');
}

// ─── Zoom lens ───────────────────────────────────────────────────────────────
export function applyZoomFactor(v) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'zoom') return;
  S.selectedEl.dataset.zoomFactor = v;
  const out = document.getElementById('zoom-factor-val');
  if (out) out.textContent = parseFloat(v).toFixed(1) + '×';
  applyTransform(S.selectedEl);
  updateHandlePositions(S.selectedEl);
  trackElementEdited('zoom', 'factor');
}

export function applyZoomSize(v) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'zoom') return;
  S.selectedEl.dataset.r = v;
  const out = document.getElementById('zoom-size-val');
  if (out) out.textContent = Math.round(v) + 'px';
  applyTransform(S.selectedEl);
  updateHandlePositions(S.selectedEl);
  trackElementEdited('zoom', 'size');
}

export function applyZoomRing(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'zoom') return;
  const color = swatchEl.dataset.color || swatchEl.style.background || '#d8ff3c';
  S.selectedEl.dataset.ringColor = color;
  S.selectedEl.querySelector('.zoom-ring')?.setAttribute('stroke', color);
  document.querySelectorAll('#zoom-edit-section .swatch').forEach(sw => sw.classList.remove('active'));
  swatchEl.classList.add('active');
  trackElementEdited('zoom', 'ring');
}

export function applySpotlightColor(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'spotlight') return;
  trackElementEdited('spotlight', 'color');
  const color = swatchEl.dataset.spotColor;
  setSpotlightColor(S.selectedEl, color);
}

export function setSpotlightColor(el, color) {
  el.dataset.spotColor = color;
  // Parse RGBA components from color
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  const r = match ? match[1] : 255, g = match ? match[2] : 255, b = match ? match[3] : 255;

  // Update beam (cone) gradient stops
  const beamGradId = 'spot-beam-' + el.id;
  const glowGradId = 'spot-glow-' + el.id;
  const ringGradId = 'spot-ring-' + el.id;
  const beamGrad = document.getElementById(beamGradId);
  const glowGrad = document.getElementById(glowGradId);
  const ringGrad = document.getElementById(ringGradId);

  if (beamGrad) {
    beamGrad.innerHTML = `
      <stop offset="0" stop-color="rgba(${r},${g},${b},1)"/>
      <stop offset="0.2" stop-color="rgba(${r},${g},${b},0.7)"/>
      <stop offset="0.5" stop-color="rgba(${r},${g},${b},0.3)"/>
      <stop offset="0.8" stop-color="rgba(${r},${g},${b},0.08)"/>
      <stop offset="1" stop-color="rgba(${r},${g},${b},0)"/>`;
  }
  if (glowGrad) {
    glowGrad.innerHTML = `
      <stop offset="0" stop-color="rgba(${r},${g},${b},0.85)"/>
      <stop offset="0.4" stop-color="rgba(${r},${g},${b},0.4)"/>
      <stop offset="1" stop-color="rgba(${r},${g},${b},0)"/>`;
  }
  if (ringGrad) {
    ringGrad.innerHTML = `
      <stop offset="0" stop-color="rgba(${r},${g},${b},0.4)"/>
      <stop offset="1" stop-color="rgba(${r},${g},${b},0.15)"/>`;
  }

  // Update the perspective rim (marker-style border); legacy spotlights
  // without a rim still get their ellipse stroke recoloured. Only the legacy
  // path touches savedStroke — for rim spotlights the ellipse stroke must
  // stay 'none' so select/deselect restores it correctly.
  const strokeColor = `rgba(${r},${g},${b},0.85)`;
  const rim = el.querySelector('.spotlight-rim');
  if (rim) {
    rim.setAttribute('fill', strokeColor);
  } else {
    const ring = el.querySelector('.spotlight-ring') || el.querySelector('ellipse:not(.spotlight-glow)');
    if (ring) ring.setAttribute('stroke', strokeColor);
    el.dataset.savedStroke = strokeColor;
  }
}

// ─── Vision Color ────────────────────────────────────────────────────────────
export function applyVisionColor(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'vision') return;
  trackElementEdited('vision', 'color');
  const color = swatchEl.dataset.visionColor;
  S.selectedEl.dataset.visionColor = color;
  const shape = S.selectedEl.querySelector('.vision-shape');
  if (shape) {
    shape.setAttribute('fill', color);
    // Derive a matching border: same RGB at lower opacity
    const borderColor = color.replace(/[\d.]+\)$/, '0.4)');
    S.selectedEl.dataset.savedStroke = borderColor;
  }
}

// ─── Vision Border ───────────────────────────────────────────────────────────
export function applyVisionBorder(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'vision') return;
  trackElementEdited('vision', 'border');
  const color = swatchEl.dataset.visionBorder;
  S.selectedEl.dataset.visionBorder = color;
  S.selectedEl.dataset.savedStroke = color;
  const shape = S.selectedEl.querySelector('.vision-shape');
  if (shape) shape.setAttribute('stroke', color);
}

// ─── Vision Opacity ──────────────────────────────────────────────────────────
export function applyVisionOpacity(val) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'vision') return;
  trackElementEdited('vision', 'opacity');
  const opacity = parseFloat(val);
  S.selectedEl.dataset.visionOpacity = opacity;
  const shape = S.selectedEl.querySelector('.vision-shape');
  if (shape) shape.setAttribute('opacity', opacity);
  const label = document.getElementById('vision-opacity-value');
  if (label) label.textContent = Math.round(opacity * 100) + '%';
}

// ─── Spotlight Name ──────────────────────────────────────────────────────────
export function liveUpdateSpotName(val) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'spotlight') return;
  S.selectedEl.dataset.spotName = val.trim();
  const nl = S.selectedEl.querySelector('.spotlight-name');
  if (!nl) return;
  if (val.trim()) {
    nl.textContent = val; nl.style.display = '';
    applyTransform(S.selectedEl);
  } else {
    nl.style.display = 'none';
    const bg = S.selectedEl.querySelector('.spotlight-name-bg');
    if (bg) bg.style.display = 'none';
  }
}

export function confirmSpotName() {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'spotlight') return;
  trackElementEdited('spotlight', 'name');
  const val = document.getElementById('spot-name-input').value.trim();
  S.selectedEl.dataset.spotName = val;
  const nl = S.selectedEl.querySelector('.spotlight-name');
  if (!nl) return;
  if (val) {
    nl.textContent = val; nl.style.display = '';
    applyTransform(S.selectedEl);
  } else {
    nl.style.display = 'none'; nl.textContent = '';
    const bg = S.selectedEl.querySelector('.spotlight-name-bg');
    if (bg) bg.style.display = 'none';
  }
}

export function applySpotNameSize(val) {
  document.getElementById('spot-name-size-val').textContent = val + 'px';
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'spotlight') return;
  trackElementEdited('spotlight', 'name_size');
  const nl = S.selectedEl.querySelector('.spotlight-name');
  if (nl) nl.setAttribute('font-size', val);
  S.selectedEl.dataset.spotNameSize = val;
  applyTransform(S.selectedEl);
}

export function applySpotNameColor(swatchEl) {
  const color = swatchEl.dataset.color;
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'spotlight') return;
  trackElementEdited('spotlight', 'name_color');
  const nl = S.selectedEl.querySelector('.spotlight-name');
  if (nl) nl.setAttribute('fill', color);
  S.selectedEl.dataset.spotNameColor = color;
}

export function applySpotNameBg(swatchEl) {
  const color = swatchEl.dataset.color;
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'spotlight') return;
  trackElementEdited('spotlight', 'name_bg');
  S.selectedEl.dataset.spotNameBg = color;
  updateSpotlightNameBg(S.selectedEl);
}

// ─── Zone Properties ─────────────────────────────────────────────────────────
function _isZoneType(t) { return t?.startsWith('shadow') || t === 'pair' || t === 'freeform'; }

export function applyZoneFill(swatchEl) {
  if (!S.selectedEl || !_isZoneType(S.selectedEl.dataset.type)) return;
  trackElementEdited(S.selectedEl.dataset.type, 'fill_color');
  const shape = S.selectedEl.querySelector('rect,ellipse,.freeform-shape,.pair-ellipse');
  if (shape) {
    shape.setAttribute('fill', swatchEl.dataset.color);
    if (S.selectedEl.dataset.type === 'pair') S.selectedEl.dataset.pairColor = swatchEl.dataset.color;
  }
}

export function applyZoneBorder(swatchEl) {
  if (!S.selectedEl || !_isZoneType(S.selectedEl.dataset.type)) return;
  trackElementEdited(S.selectedEl.dataset.type, 'border_color');
  const shape = S.selectedEl.querySelector('rect,ellipse,.freeform-shape,.pair-ellipse');
  if (shape) {
    shape.setAttribute('stroke', swatchEl.dataset.color);
    // Update savedStroke so deselect restores the new color
    S.selectedEl.dataset.savedStroke = swatchEl.dataset.color;
  }
}

export function applyZoneBorderStyle(style) {
  document.querySelectorAll('[data-zstyle]').forEach(b => b.classList.toggle('active', b.dataset.zstyle === style));
  if (!S.selectedEl || !_isZoneType(S.selectedEl.dataset.type)) return;
  trackElementEdited(S.selectedEl.dataset.type, 'border_style');
  const shape = S.selectedEl.querySelector('rect,ellipse,.freeform-shape,.pair-ellipse');
  if (!shape) return;
  if (style === 'solid') {
    shape.removeAttribute('stroke-dasharray');
  } else if (style === 'dotted') {
    shape.setAttribute('stroke-dasharray', '2,3');
  } else {
    shape.setAttribute('stroke-dasharray', '4,3');
  }
}

export function applyZoneOpacity(val) {
  const pct = Math.round(parseFloat(val) * 100);
  document.getElementById('zone-opacity-val').textContent = pct + '%';
  if (!S.selectedEl || !_isZoneType(S.selectedEl.dataset.type)) return;
  trackElementEdited(S.selectedEl.dataset.type, 'opacity');
  S.selectedEl.dataset.zoneOpacity = val;
  const shape = S.selectedEl.querySelector('rect,ellipse,.freeform-shape,.pair-ellipse');
  if (shape) shape.setAttribute('opacity', val);
}

// ─── Tag Properties ──────────────────────────────────────────────────────────
export function liveUpdateTagLabel(val) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'tag') return;
  S.selectedEl.dataset.tagLabel = val;
  repositionTag(S.selectedEl);
}

export function liveUpdateTagValue(val) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'tag') return;
  S.selectedEl.dataset.tagValue = val;
  repositionTag(S.selectedEl);
}

export function applyTagLabelColor(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'tag') return;
  trackElementEdited('tag', 'label_color');
  const color = swatchEl.dataset.color;
  S.selectedEl.dataset.tagLabelColor = color;
  repositionTag(S.selectedEl);
}

export function applyTagValueColor(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'tag') return;
  trackElementEdited('tag', 'value_color');
  const color = swatchEl.dataset.color;
  S.selectedEl.dataset.tagValueColor = color;
  repositionTag(S.selectedEl);
}

export function applyTagLineColor(swatchEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'tag') return;
  trackElementEdited('tag', 'line_color');
  const color = swatchEl.dataset.color;
  S.selectedEl.dataset.tagLineColor = color;
  // Also update the dot fill to match
  S.selectedEl.dataset.tagLabelColor = color;
  repositionTag(S.selectedEl);
}

export function applyTagLineDash(style) {
  document.querySelectorAll('[data-tagline]').forEach(b => b.classList.toggle('active', b.dataset.tagline === style));
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'tag') return;
  trackElementEdited('tag', 'line_style');
  S.selectedEl.dataset.tagLineDash = style === 'solid' ? 'none' : '6,4';
  repositionTag(S.selectedEl);
}

export function applyTagLineLen(val) {
  document.getElementById('tag-line-len-val').textContent = val + 'px';
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'tag') return;
  trackElementEdited('tag', 'line_length');
  S.selectedEl.dataset.tagLineLen = val;
  repositionTag(S.selectedEl);
}

export function applyTagTextAnchor(anchor) {
  document.querySelectorAll('[data-taganchor]').forEach(b => b.classList.toggle('active', b.dataset.taganchor === anchor));
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'tag') return;
  trackElementEdited('tag', 'text_anchor');
  S.selectedEl.dataset.tagTextAnchor = anchor;
  repositionTag(S.selectedEl);
}

export function applyTagLineAngle(val) {
  document.getElementById('tag-line-angle-val').textContent = Math.round(parseFloat(val)) + '°';
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'tag') return;
  trackElementEdited('tag', 'line_angle');
  S.selectedEl.dataset.tagLineAngle = val;
  repositionTag(S.selectedEl);
}

// ─── Sliders ──────────────────────────────────────────────────────────────────
// ─── Per-type default scale (persisted) ────────────────────────────────────
// When the user resizes an element via the slider, they can tick a checkbox
// to remember that size as the default for newly-spawned elements of that
// type. Suggested by Jeff Lightfoot.
const DEFAULT_SCALES_KEY = 'tactica_default_scales_v1';
function _readDefaultScales() {
  try { return JSON.parse(localStorage.getItem(DEFAULT_SCALES_KEY) || '{}'); }
  catch { return {}; }
}
function _writeDefaultScales(map) {
  try { localStorage.setItem(DEFAULT_SCALES_KEY, JSON.stringify(map)); } catch (e) {}
}
// Exposed for elements.js to read at spawn time.
window.getPreferredScale = function(type) {
  return _readDefaultScales()[type];
};

const TYPE_LABELS = {
  player: 'players', cone: 'cones', 'disc-cone': 'disc cones',
  'small-goal': 'small goals', ball: 'balls', referee: 'referees',
  vision: 'visions',
};

function _updateSizeApplyAllRow(el, scale) {
  const row = document.getElementById('size-apply-all-row');
  const check = document.getElementById('size-apply-all-check');
  const typeSpan = document.getElementById('size-apply-all-type');
  if (!row || !el) return;
  const type = el.dataset.type;
  const label = TYPE_LABELS[type];
  // Only offer for element types that have a meaningful spawn-default
  if (!label) { row.style.display = 'none'; return; }
  const saved = _readDefaultScales()[type];
  // Show the row whenever the slider value differs from 100% (the visual
  // "1.0×") so the user can opt to make this the new default.
  const sliderVal = parseFloat(document.getElementById('size-slider').value);
  const differsFromUnit = Math.abs(sliderVal - 100) > 0.5;
  if (!differsFromUnit && saved == null) {
    row.style.display = 'none';
    return;
  }
  row.style.display = 'flex';
  typeSpan.textContent = label;
  // Tick the box if this scale matches what's already saved
  if (check) check.checked = (saved != null && Math.abs(saved - scale) < 0.001);
}

// Exposed so the selection path in interaction.js can refresh the row.
window._refreshSizeApplyAllRow = _updateSizeApplyAllRow;

window.setDefaultScaleFromSlider = function(checkbox) {
  const el = S.selectedEl;
  if (!el) return;
  const type = el.dataset.type;
  const scale = parseFloat(document.getElementById('size-slider').value) / 100;
  const map = _readDefaultScales();
  if (checkbox.checked) {
    map[type] = scale;
  } else {
    delete map[type];
  }
  _writeDefaultScales(map);
};

export function applySize(val) {
  document.getElementById('size-val').textContent = (val/100).toFixed(1) + '×';
  // Apply to all selected elements (multi-select support)
  const targets = S.selectedEls.size > 0 ? [...S.selectedEls] : (S.selectedEl ? [S.selectedEl] : []);
  for (const el of targets) {
    trackElementEdited(el.dataset.type, 'scale');
    el.dataset.scale = val/100;
    const t = el.dataset.type;
    // 'referee' belongs here: it is transform-driven like a player, and the
    // drag path (interaction.js) already lists it. Its absence here meant the
    // slider wrote dataset.scale and nothing re-rendered, so the referee
    // simply would not resize.
    if (t === 'player' || t === 'referee' || t === 'ball' || t === 'cone' || t === 'disc-cone' || t === 'small-goal' || t === 'ladder' || t === 'pole' || t === 'hoop' || t === 'mannequin' || t === 'vision' || t === 'marker' || t === 'spotlight' || t.startsWith('shadow') || t === 'tag') applyTransform(el);
    else if (t === 'arrow') updateArrowVisual(el);
    // Keep resize handles in sync with the slider
    if (S.selectedEl === el) updateHandlePositions(el);
  }
  // Resized markers need their link lines re-trimmed to the new rim
  if (targets.some(el => el.dataset.type === 'marker')) updateAllLinks();
  // Reveal the "use as default for new X" row when scale differs from 100%
  if (S.selectedEl) _updateSizeApplyAllRow(S.selectedEl, val/100);
}

export function applyRotation(val) {
  const rv = Math.round(val) + '°';
  // Sync all rotation displays
  document.getElementById('rot-val').textContent = rv;
  document.getElementById('rot-slider').value = val;
  const armRotVal = document.getElementById('arm-rot-val');
  if (armRotVal) armRotVal.textContent = rv;
  const zrs = document.getElementById('zone-rot-slider');
  const zrv = document.getElementById('zone-rot-val');
  if (zrs) zrs.value = val;
  if (zrv) zrv.textContent = rv;
  if (!S.selectedEl) return;
  trackElementEdited(S.selectedEl.dataset.type, 'rotation');
  S.selectedEl.dataset.rotation = val;
  const t = S.selectedEl.dataset.type;
  if (t.startsWith('shadow') || t === 'vision' || t === 'freeform' || t === 'pair' || t === 'small-goal' || t === 'ladder' || t === 'pole' || t === 'hoop' || t === 'mannequin') applyTransform(S.selectedEl);
  if (t === 'small-goal' || t === 'ladder' || t === 'pole' || t === 'hoop' || t === 'mannequin') updateHandlePositions(S.selectedEl);
  else if (t === 'arrow') updateArrowVisual(S.selectedEl);
  else if (t === 'player' && S.selectedEl.dataset.arms === '1') updatePlayerArms(S.selectedEl);
}

// ─── Marker Edit Functions ─────────────────────────────────────────────────
export function applyMarkerBorderColor(el) {
  const color = el.dataset.color;
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'marker') return;
  // Apply to all selected markers (supports bulk edit)
  for (const m of S.selectedEls) {
    if (m.dataset.type !== 'marker') continue;
    m.dataset.borderColor = color;
    const rim = m.querySelector('.marker-rim');
    if (rim) rim.setAttribute('fill', color);
    else {
      // Legacy marker (pre-rim markup): border is still the ellipse stroke
      const ring = m.querySelector('.marker-ellipse');
      if (ring) ring.setAttribute('stroke', color);
    }
  }
}

export function applyMarkerBgColor(el) {
  const color = el.dataset.color;
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'marker') return;
  // Apply to all selected markers (supports bulk edit)
  for (const m of S.selectedEls) {
    if (m.dataset.type !== 'marker') continue;
    m.dataset.bgColor = color;
    const ring = m.querySelector('.marker-ellipse');
    if (ring) ring.setAttribute('fill', color);
    // Also tint the glow
    const defs = m.querySelector('defs radialGradient');
    if (defs) {
      const stops = defs.querySelectorAll('stop');
      if (stops.length >= 3) {
        stops[0].setAttribute('stop-color', color.replace(/[\d.]+\)$/, '0.22)'));
        stops[1].setAttribute('stop-color', color.replace(/[\d.]+\)$/, '0.06)'));
      }
    }
  }
}

export function applyMarkerLineColor(el) {
  const color = el.dataset.color;
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'marker') return;
  // Apply to all selected markers and their connected links
  for (const m of S.selectedEls) {
    if (m.dataset.type !== 'marker') continue;
    m.dataset.lineColor = color;
    updateMarkerLinks(m, color);
  }
}

function updateMarkerLinks(markerEl, color) {
  const markerId = markerEl.id;
  document.querySelectorAll('[data-type="link"]').forEach(linkEl => {
    if (linkEl.dataset.player1 === markerId || linkEl.dataset.player2 === markerId) {
      linkEl.dataset.linkColor = color;
      const line = linkEl.querySelector('.link-line');
      if (line) line.setAttribute('stroke', color);
    }
  });
}

export function applyMarkerOpacity(val) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'marker') return;
  // Apply to all selected markers
  for (const m of S.selectedEls) {
    if (m.dataset.type !== 'marker') continue;
    m.dataset.markerOpacity = val;
    m.style.opacity = val;
  }
}

export function liveUpdateMarkerName(val) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'marker') return;
  S.selectedEl.dataset.markerName = val;
  const text = S.selectedEl.querySelector('.marker-label');
  if (text) text.textContent = val;
}

export function confirmMarkerName() {
  // Push undo state if needed
}

// ─── Image element editing ─────────────────────────────────────────────────
export function applyImageCrop(on) {
  const el = S.selectedEl;
  if (!el || el.dataset.type !== 'image') return;
  S.pushUndo();
  trackElementEdited('image', 'crop');
  el.dataset.imgCrop = on ? '1' : '0';
  const img = el.querySelector('.image-bitmap');
  if (img) {
    if (on) img.setAttribute('clip-path', `url(#${el.dataset.imgClipId})`);
    else img.removeAttribute('clip-path');
  }
}

export function applyImageOpacity(val) {
  const el = S.selectedEl;
  if (!el || el.dataset.type !== 'image') return;
  trackElementEdited('image', 'opacity');
  el.dataset.imgOpacity = val;
  const img = el.querySelector('.image-bitmap');
  if (img) img.setAttribute('opacity', val);
}

export function applyMarkerHighlight(on) {
  const m = S.selectedEl;
  if (!m || m.dataset.type !== 'marker') return;
  S.pushUndo();
  trackElementEdited('marker', 'highlight');
  m.dataset.markerHighlight = on ? '1' : '0';
  const hl = m.querySelector('.marker-highlight');
  if (hl) hl.style.display = on ? '' : 'none';
  // Trigger the beam-length recompute via applyTransform
  if (on) applyTransform(m);
}


// ─── Clear All ────────────────────────────────────────────────────────────────
// Note: the confirmation dialog is wired from app.js (window.clearAll override)
// so we can use the themed modal instead of a native confirm() popup.
export function clearAll() {
  S.pushUndo();
  S.playersLayer.innerHTML = '';
  S.objectsLayer.innerHTML = '';
  S.playerCounts.a = 0;
  S.playerCounts.b = 0;
  S.playerCounts.joker = 0;
  S.setObjectCounter(0);
  deselect();
}
