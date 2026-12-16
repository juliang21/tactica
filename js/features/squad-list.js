// ─── Squad list ─────────────────────────────────────────────────────────────
// A team sheet inside the Edit Team tab: one row per player of the selected
// team, so eleven names go in by Tab instead of eleven round trips out to the
// board and back. Asked for by a coach:
//
//   "It'll be great if we could edit the names of all the players at once …
//    a list where we could add the names at once by pressing Tab of the
//    entire team, without having to click one by one."
//
// The row order is DOM order, which for a placed formation is the order the
// formation put them down — GK, back line, midfield, forwards. That is the
// order a coach reads a team sheet in, and unlike sorting by shirt number it
// does not reshuffle under them when a board has no numbers on it yet.

import * as S from '../state.js';
import { updatePlayerNameBg } from '../ui.js';
import { trackElementEdited } from '../analytics.js';

const MAX_NAME = 18;        // matches #name-input's own maxlength
const RING_CLASS = 'squad-focus-ring';

// One undo entry per editing burst, not one per keystroke: a coach typing a
// full team sheet wants a single Cmd+Z to undo "I named the team", not
// eighty-odd of them to walk back through the letters.
let _undoPushed = false;

// How many names this burst actually changed, and whether a paste did it.
// The burst, not the keystroke, is the unit: one edit event per visit to the
// list. Zero means the coach tabbed through and typed nothing — and a burst
// that changed nothing must report nothing, because trackElementEdited bumps
// the interaction counter behind analysis_started, and three empty visits
// would otherwise manufacture an engaged session out of no engagement.
let _namedThisBurst = 0;
let _pastedThisBurst = false;
let _host = null;
let _trackedOpen = false;

// Was this team's list empty the last time we drew it? Keyed by team context,
// so flipping the Home/Away pill between two teams that both already have
// players is not mistaken for a team arriving. Starts empty, which means
// "empty" — so a board that loads with a team on it counts as the transition.
const _wasEmpty = new Map();

function teamPlayers() {
  if (!S.playersLayer) return [];
  return Array.from(
    S.playersLayer.querySelectorAll(`g[data-type="player"][data-team="${S.teamContext}"]`)
  );
}

function playerById(id) {
  return id ? S.playersLayer?.querySelector(`g[id="${CSS.escape(id)}"]`) : null;
}

// ─── Writing to the board ───────────────────────────────────────────────────
// Same work confirmName() does in ui.js, but on a player we name rather than
// on the selected one — this list edits players it never selects.
function setName(g, val) {
  const v = String(val || '').trim();
  g.dataset.playerName = v;
  const nl = g.querySelector('.player-name');
  if (!nl) return;
  if (v) {
    nl.textContent = v;
    nl.style.display = '';
    // The background rect is sized from the text's bbox, which is only right
    // once the browser has laid the new text out.
    setTimeout(() => updatePlayerNameBg(g), 0);
  } else {
    nl.style.display = 'none';
    nl.textContent = '';
    g.querySelector('.player-name-bg')?.remove();
  }
}

function setNumber(g, num) {
  const n = String(num).slice(0, 3);
  g.dataset.label = n;
  const t = g.querySelectorAll('text')[0];
  if (t) t.textContent = n;
}

// ─── Focus ring ─────────────────────────────────────────────────────────────
// Which row is which player is the one thing a list like this can get wrong,
// so the focused row rings its player on the pitch.
function ring(g, on) {
  if (!g) return;
  const existing = g.querySelector('.' + RING_CLASS);
  if (!on) { existing?.remove(); return; }
  if (existing) return;
  const r = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  r.setAttribute('class', RING_CLASS);
  r.setAttribute('cx', '0'); r.setAttribute('cy', '0'); r.setAttribute('r', '20');
  r.setAttribute('fill', 'none');
  r.setAttribute('stroke', '#d8ff3c');
  r.setAttribute('stroke-width', '2.5');
  r.setAttribute('pointer-events', 'none');
  g.appendChild(r);
}

function clearRings() {
  S.playersLayer?.querySelectorAll('.' + RING_CLASS).forEach(r => r.remove());
}

// pushUndo() snapshots players-layer innerHTML, and the focused row's ring is
// a child of that layer — snapshot it as-is and undo would restore a board
// with a ring welded to a player. Take the rings off, snapshot, put them back.
function pushUndoOnce() {
  if (_undoPushed) return;
  const focused = document.activeElement?.closest?.('.squad-row');
  clearRings();
  S.pushUndo();
  if (focused) ring(playerById(focused.dataset.pid), true);
  _undoPushed = true;
}

// ─── Render ─────────────────────────────────────────────────────────────────
export function renderSquadList() {
  _host = _host || document.getElementById('squad-list');
  if (!_host) return;

  // Carry the caret across the rebuild. Skipping the render instead would be
  // simpler, but undo replaces the whole players layer while a row still holds
  // focus, and a list that refuses to redraw there goes quietly stale: blank
  // names on the board, the old ones still in the fields.
  const active = document.activeElement;
  const keep = (active && _host.contains(active) && active.classList.contains('squad-name'))
    ? {
        idx: Array.from(_host.querySelectorAll('.squad-row'))
               .indexOf(active.closest('.squad-row')),
        start: active.selectionStart,
        end: active.selectionEnd,
      }
    : null;

  const players = teamPlayers();
  const empty = document.getElementById('squad-empty');

  if (!players.length) {
    _host.innerHTML = '';
    _host.style.display = 'none';
    if (empty) empty.style.display = '';
    _wasEmpty.set(S.teamContext, true);
    return;
  }

  _host.style.display = '';
  if (empty) empty.style.display = 'none';

  // A team has just arrived on an empty board — a formation placed, an
  // analysis loaded, the first player dragged on. The section is collapsed by
  // default (app.js DEFAULT_COLLAPSED) because an empty list is worth no panel
  // space, so without this the list a coach has never seen stays a closed
  // heading and the feature goes undiscovered.
  //
  // Only on the transition, and only for THIS team. That is what keeps it from
  // nagging: fold Squad away and it stays folded while you work — adding a
  // twelfth player, renaming, undoing, flipping Home/Away between two teams
  // that both have players. Insert a team into an empty side and it opens
  // again, which is the one moment worth spending the interruption on.
  const first = _wasEmpty.get(S.teamContext) !== false;
  _wasEmpty.set(S.teamContext, false);
  if (first) window.__openPanelSection?.('squad');

  _host.innerHTML = players.map(g => {
    const num = g.dataset.label || '';
    const name = g.dataset.playerName || '';
    const gk = g.dataset.isGK === '1';
    return `<div class="squad-row${gk ? ' is-gk' : ''}" data-pid="${esc(g.id)}">` +
           `<span class="squad-num"${gk ? ' title="Goalkeeper"' : ''}>${esc(num)}</span>` +
           `<input class="squad-name" type="text" maxlength="${MAX_NAME}" ` +
           `placeholder="Name" value="${esc(name)}" ` +
           `aria-label="Name for number ${esc(num)}">` +
           `</div>`;
  }).join('');

  if (keep && keep.idx >= 0) {
    const input = _host.querySelectorAll('.squad-row')[keep.idx]?.querySelector('.squad-name');
    if (input) {
      input.focus();
      try { input.setSelectionRange(keep.start, keep.end); } catch (e) { /* value shrank */ }
    }
  }
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ─── Paste a whole team sheet ───────────────────────────────────────────────
// The coach already has the list somewhere — notes, a message, a team sheet.
// Multi-line paste fills down from the row pasted into. "10 Messi" sets the
// shirt number too; a bare name leaves the number alone.
const SHEET_LINE = /^(\d{1,2})\s*[.\-–—)]?\s+(.+)$/;

function onPaste(e) {
  const txt = e.clipboardData?.getData('text') || '';
  const lines = txt.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length < 2) return;   // one line is an ordinary paste; let it be

  const startRow = e.target.closest('.squad-row');
  if (!startRow) return;
  e.preventDefault();

  const rows = Array.from(_host.querySelectorAll('.squad-row'));
  const start = rows.indexOf(startRow);
  if (start < 0) return;

  pushUndoOnce();

  let filled = 0;
  lines.slice(0, rows.length - start).forEach((line, i) => {
    const row = rows[start + i];
    const g = playerById(row.dataset.pid);
    if (!g) return;
    const m = line.match(SHEET_LINE);
    const name = (m ? m[2] : line).slice(0, MAX_NAME);
    if (m) { setNumber(g, m[1]); row.querySelector('.squad-num').textContent = m[1]; }
    setName(g, name);
    row.querySelector('.squad-name').value = name;
    filled++;
  });

  // No edit event here: the burst fires exactly one on focusout, and it will
  // carry the squad_paste property because of the flag. Firing one here too
  // would bump the interaction counter twice for a single paste.
  _namedThisBurst += filled;
  _pastedThisBurst = true;
  window._trackFeatureEvent?.('squad_list_paste', { rows: filled, lines: lines.length });

  // Land the caret past what was pasted, so a shorter sheet can be finished
  // by hand without reaching for the mouse.
  const next = rows[start + filled];
  (next ? next.querySelector('.squad-name') : rows[rows.length - 1].querySelector('.squad-name'))?.focus();
}

// ─── Wiring ─────────────────────────────────────────────────────────────────
let _started = false;

export function initSquadList() {
  if (_started) return;
  _host = document.getElementById('squad-list');
  if (!_host) return;
  _started = true;

  // Delegated, so a re-render never has to rebind anything.
  _host.addEventListener('input', e => {
    const input = e.target.closest('.squad-name');
    if (!input) return;
    const g = playerById(input.closest('.squad-row')?.dataset.pid);
    if (!g) return;
    pushUndoOnce();
    setName(g, input.value);
    _namedThisBurst++;
  });

  _host.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const row = e.target.closest('.squad-row');
    if (!row) return;
    e.preventDefault();
    // Enter walks the list like Tab does — a coach typing a team sheet reaches
    // for Enter, and having it do nothing (or submit something) is a trap.
    const rows = Array.from(_host.querySelectorAll('.squad-row'));
    const next = rows[rows.indexOf(row) + 1];
    if (next) next.querySelector('.squad-name')?.focus();
    else e.target.blur();
  });

  _host.addEventListener('paste', onPaste);

  _host.addEventListener('focusin', e => {
    const row = e.target.closest('.squad-row');
    if (!row) return;
    clearRings();
    ring(playerById(row.dataset.pid), true);
    row.classList.add('is-focused');
    if (!_trackedOpen) {
      _trackedOpen = true;
      window._trackFeatureEvent?.('squad_list_used', { team: S.teamContext });
    }
  });

  _host.addEventListener('focusout', e => {
    e.target.closest('.squad-row')?.classList.remove('is-focused');
    // Deferred: focus moving between two rows passes through nothing, and
    // tearing the ring down on the way would flicker it.
    setTimeout(() => {
      if (_host.contains(document.activeElement)) return;
      clearRings();
      _undoPushed = false;      // next burst gets its own undo entry
      if (_namedThisBurst) {
        // GA keeps the two paths apart under the property it already used.
        trackElementEdited('player', _pastedThisBurst ? 'squad_paste' : 'squad_names');
        // Firestore, so the admin can tell a coach who NAMED a team from one
        // who only tabbed through the list. squad_list_used answers "was it
        // opened"; this answers "did it do its job".
        window._trackFeatureEvent?.('squad_list_named', {
          names: _namedThisBurst,
          method: _pastedThisBurst ? 'paste' : 'typed',
        });
      }
      _namedThisBurst = 0;
      _pastedThisBurst = false;
    }, 0);
  });

  // One observer instead of a call at every add/remove/undo/load/formation
  // site. childList without subtree is exactly the right scope: it catches
  // players arriving and leaving, and ignores the name-background rect that
  // gets written inside a player every time a name changes — which would
  // otherwise re-render the list on every keystroke.
  if (S.playersLayer) {
    new MutationObserver(() => renderSquadList())
      .observe(S.playersLayer, { childList: true });

    // A number is an attribute, not a child, so the watch above never saw it:
    // changing a shirt number left the Squad row showing the old one until
    // some unrelated edit happened to rebuild the list. Its own observer,
    // because attributes and childList share one `subtree` flag — turning
    // subtree on above would make it fire on every keystroke of a NAME, since
    // the name's background rect is rewritten inside the player each time.
    // Filtered to data-label, so names (data-player-name) still cost nothing.
    new MutationObserver(() => renderSquadList())
      .observe(S.playersLayer, {
        attributes: true,
        subtree: true,
        attributeFilter: ['data-label'],
      });
  }

  renderSquadList();
}
