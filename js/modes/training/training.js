// ─── Training Mode UI Controller ────────────────────────────────────────────
// Manages the training landing screen + drill editor view.
// All training state is kept here so the feature stays decoupled.
// ─────────────────────────────────────────────────────────────────────────────

import { captureState } from '../../storage.js?v=2';
import * as S from '../../state.js';
import { getCurrentUser } from '../../auth.js';
import { t, tf } from '../../i18n.js?v=43';   // same ?v as index.html — a different URL would be a SECOND module instance with its own language state
// Same ?v= as app.js so we share ONE firestore.js module instance — otherwise
// this is a separate instance whose _sessionId is never set, and every training
// event gets logged with sessionId: null (breaking session-level analytics).
import { logAction } from '../../firestore.js?v=11';
import {
  saveDrillCloudOrLocal, listDrills, loadDrill, deleteDrill,
  saveSessionCloudOrLocal, listSessions, loadSession, deleteSession,
} from './training-storage.js';
import {
  openRondoSetup, closeRondoSetup, rondoStep, setRondoJokerRule, setRondoArea,
  setRondoNumbers, setRondoPitch, setRondoColour,
  rondoLayoutId, applyRondoColour, getRondoConfig, buildRondoBoard,
} from './rondo.js?v=8';

// ─── Tracking helper ────────────────────────────────────────────────────────
// Centralises all Training analytics. Force mode='training' so admin always
// groups these under the Training section regardless of active-mode timing.
function track(action, meta = {}) {
  const u = getCurrentUser();
  if (!u) return; // tracking only for signed-in users
  logAction(u.uid, u.email, action, { ...meta, mode: 'training' }).catch(() => {});
}

let _shellEl = null;
let _currentDrill = null; // working draft (full drill object incl. boardState)
let _editingDrillId = null;
let _currentSession = null; // working session draft
let _editingSessionId = null;
let _savedTacticalState = null;

function getShell() {
  if (!_shellEl) _shellEl = document.getElementById('training-shell');
  return _shellEl;
}

// ─── Shell show/hide (called by mode registry) ──────────────────────────────
const WELCOME_KEY = 'tactica_training_welcome_seen_v1';

// ─── Drill Library promo ────────────────────────────────────────────────────
// Shown when a coach opens Session Builder, at most three times, never again
// once they opt out or follow it through. It is an announcement, not a
// gate: every path out of it is one click, and the permanent rail on the
// hero means dismissing it never costs them the library.
const PROMO_COUNT_KEY = 'tactica_library_promo_shown_v1';
const PROMO_DONE_KEY  = 'tactica_library_promo_done_v1';
const PROMO_MAX_SHOWS = 3;

function promoShownCount() {
  try { return parseInt(localStorage.getItem(PROMO_COUNT_KEY) || '0', 10) || 0; }
  catch (e) { return PROMO_MAX_SHOWS; }   // storage blocked → behave as "seen"
}

// Rounded DOWN to the nearest 50 and only claimed from 50 up, so the number
// is one the library can always honour. 87 drills says "50+", not "nearly
// 100" — a promo that oversells is worse than one that says nothing.
// Returns the floored count as well as its label: the count decides whether
// the side-panel entry gets a sentence of its own, and the caller cannot ask
// the label that question once it has been translated.
function promoCountLabel(n) {
  const floored = Math.floor((Number(n) || 0) / 50) * 50;
  if (floored < 50) return { n: 0, label: t('lib.drillsWord', 'Drills') };
  return { n: floored, label: tf('lib.countDrills', { n: floored }, '{n}+ drills') };
}

export function showTrainingShell() {
  const shell = getShell();
  if (!shell) return;
  // Snapshot the tactical board state before we hijack the pitch
  if (!_savedTacticalState) {
    try { _savedTacticalState = captureState(); } catch (e) { _savedTacticalState = null; }
  }
  silentClearPitch(); // start fresh so the user doesn't see board work in the drill
  shell.style.display = 'flex';
  const pitchContainer = document.getElementById('pitch-container');
  if (pitchContainer) pitchContainer.style.display = 'none';
  document.body.classList.add('training-mode');
  showView('landing');
  renderLibrary();
  // Show the welcome overlay on first entry
  maybeShowWelcome();
  maybeShowLibraryPromo();
}

function maybeShowWelcome() {
  try {
    if (localStorage.getItem(WELCOME_KEY)) return;
  } catch (e) {}
  const overlay = document.getElementById('training-welcome-overlay');
  if (overlay) overlay.style.display = 'flex';
  track('training_welcome_shown');
}

async function maybeShowLibraryPromo() {
  // The promo only exists where the library does. That used to be read off
  // the builder's standing entry; with the entry gone it reads the library
  // card on the session view, which updateLibraryEntry() shows and hides by
  // the same rule. Without this the promo would never fire again.
  const entry = document.getElementById('training-library-card');
  if (!entry || entry.style.display === 'none') return;

  // Never two modals at once: the first-run welcome owns the first visit.
  const welcome = document.getElementById('training-welcome-overlay');
  if (welcome && welcome.style.display === 'flex') return;

  try { if (localStorage.getItem(PROMO_DONE_KEY)) return; } catch (e) { return; }
  const shown = promoShownCount();
  if (shown >= PROMO_MAX_SHOWS) return;

  const overlay = document.getElementById('library-promo-overlay');
  if (!overlay) return;
  overlay.style.display = 'flex';
  try { localStorage.setItem(PROMO_COUNT_KEY, String(shown + 1)); } catch (e) {}
  track('library_promo_shown', { shownCount: shown + 1 });

  // The count is cosmetic, so it is fetched after the promo is already up —
  // a slow read must not delay or block the announcement.
  try {
    const { getLandingStats } = await import('../../firestore.js?v=11');
    const stats = await getLandingStats();
    const { n: floored, label } = promoCountLabel(stats && stats.libraryDrills);
    const el = document.getElementById('library-promo-count');
    if (el) el.textContent = label;
    const entryCount = document.querySelector('#drill-lib-link .drill-lib-text span');
    // One key for the whole sentence rather than a count glued to a phrase —
    // the two do not sit in the same order in every language.
    if (entryCount && floored) {
      entryCount.textContent = tf('lib.panelSubCount', { n: floored }, '{n}+ drills from other coaches');
      entryCount.removeAttribute('data-i18n');   // the count outranks the plain line
    }
  } catch (e) {}
}

function closeLibraryPromo(done) {
  const overlay = document.getElementById('library-promo-overlay');
  if (overlay) overlay.style.display = 'none';
  const never = document.getElementById('library-promo-never');
  if (done || (never && never.checked)) {
    try { localStorage.setItem(PROMO_DONE_KEY, '1'); } catch (e) {}
  }
}

export function dismissLibraryPromo() {
  const never = document.getElementById('library-promo-never');
  track('library_promo_dismissed', { never: !!(never && never.checked) });
  closeLibraryPromo(false);
}
window.dismissLibraryPromo = dismissLibraryPromo;

export function openLibraryFromPromo() {
  track('library_promo_opened');
  // Following it through is the strongest "yes" there is, so it never asks
  // again regardless of the checkbox.
  closeLibraryPromo(true);
  window.open('/drills-review.html', '_blank', 'noopener');
}
window.openLibraryFromPromo = openLibraryFromPromo;

export function dismissTrainingWelcome() {
  const overlay = document.getElementById('training-welcome-overlay');
  if (overlay) overlay.style.display = 'none';
  try { localStorage.setItem(WELCOME_KEY, '1'); } catch (e) {}
  track('training_welcome_dismissed');
}
window.dismissTrainingWelcome = dismissTrainingWelcome;

export function hideTrainingShell() {
  const shell = getShell();
  if (!shell) return;
  shell.style.display = 'none';
  // Make sure pitch is back in its original home if we left mid-edit
  restorePitchToOriginal();
  restoreAnalysisNameInput();
  const pitchContainer = document.getElementById('pitch-container');
  if (pitchContainer) pitchContainer.style.display = '';
  document.body.classList.remove('training-mode', 'training-drill-mode', 'training-session-mode');
  // Restore the tactical board state that was snapshotted on entry
  if (_savedTacticalState) {
    silentClearPitch();
    applyBoardState(_savedTacticalState).then(() => {});
    _savedTacticalState = null;
  } else {
    silentClearPitch();
  }
}

// Does the drill editor currently hold unsaved work?
export function hasUnsavedDrillWork() {
  if (!document.body.classList.contains('training-drill-mode')) return false;
  const layer = document.getElementById('players-layer');
  const obj = document.getElementById('objects-layer');
  const nameEl = drillNameEl();
  const hasName = nameEl && nameEl.value.trim();
  const hasElements = (layer && layer.children.length > 0) || (obj && obj.children.length > 0);
  return !!(hasName || hasElements);
}
window.hasUnsavedDrillWork = hasUnsavedDrillWork;

// ─── View routing ───────────────────────────────────────────────────────────
function showView(name) {
  const shell = getShell();
  if (!shell) return;
  shell.querySelectorAll('[data-training-view]').forEach(v => {
    v.style.display = v.dataset.trainingView === name ? '' : 'none';
  });
  document.body.classList.toggle('training-drill-mode', name === 'drill-editor');
  document.body.classList.toggle('training-session-mode', name === 'session-editor');
}

// ─── Pitch relocation (move existing #pitch-container + #motion-controls into drill slot) ─────
let _pitchOriginalParent = null;
let _pitchOriginalNextSibling = null;
let _motionOriginalParent = null;
let _motionOriginalNextSibling = null;

function relocatePitchToCanvas() {
  const pitch = document.getElementById('pitch-container');
  const motion = document.getElementById('motion-controls');
  const slot = document.querySelector('.drill-canvas-slot');
  if (!pitch || !slot) return;
  if (pitch.parentElement !== slot) {
    _pitchOriginalParent = pitch.parentElement;
    _pitchOriginalNextSibling = pitch.nextSibling;
    slot.appendChild(pitch);
    pitch.style.display = '';
  }
  if (motion && motion.parentElement !== slot) {
    _motionOriginalParent = motion.parentElement;
    _motionOriginalNextSibling = motion.nextSibling;
    slot.appendChild(motion);
  }
  // Resize the SVG to fit the slot — reuses the same logic the Tactical Board uses.
  import('../../pitch.js').then(m => m.fitPitchToViewport());
}

function restorePitchToOriginal() {
  const pitch = document.getElementById('pitch-container');
  const motion = document.getElementById('motion-controls');
  if (pitch && _pitchOriginalParent) {
    if (_pitchOriginalNextSibling && _pitchOriginalNextSibling.parentNode === _pitchOriginalParent) {
      _pitchOriginalParent.insertBefore(pitch, _pitchOriginalNextSibling);
    } else {
      _pitchOriginalParent.appendChild(pitch);
    }
  }
  if (motion && _motionOriginalParent) {
    if (_motionOriginalNextSibling && _motionOriginalNextSibling.parentNode === _motionOriginalParent) {
      _motionOriginalParent.insertBefore(motion, _motionOriginalNextSibling);
    } else {
      _motionOriginalParent.appendChild(motion);
    }
  }
  _pitchOriginalParent = null;
  _pitchOriginalNextSibling = null;
  _motionOriginalParent = null;
  _motionOriginalNextSibling = null;
}

// ─── Clear pitch state without triggering the confirmation modal ───────────
function silentClearPitch() {
  if (S.playersLayer) S.playersLayer.innerHTML = '';
  if (S.objectsLayer) S.objectsLayer.innerHTML = '';
  S.playerCounts.a = 0;
  S.playerCounts.b = 0;
  S.playerCounts.joker = 0;
  S.setObjectCounter(0);
  S.undoStack.length = 0;
  // Also clear any animation frames
  if (typeof window._setFramesFromLoad === 'function') {
    window._setFramesFromLoad([], 0);
  }
}

// ─── State restoration (mirrors the relevant parts of loadAnalysis) ────────
async function applyBoardState(state) {
  if (!state) { silentClearPitch(); return; }
  // Pitch layout/colors are global; we restore them too so the drill loads consistently.
  if (state.pitchLayout) {
    const { setPitch, setPitchCrop } = await import('../../pitch.js');
    setPitch(state.pitchLayout, state.pitchFlipped);
    // After setPitch, which clears the crop whenever the layout changes.
    if (state.pitchCrop) setPitchCrop(state.pitchCrop);
  }
  if (state.pitchColors) {
    S.pitchColors.s1 = state.pitchColors.s1;
    S.pitchColors.s2 = state.pitchColors.s2;
    S.pitchColors.line = state.pitchColors.line;
    const stripesEl = document.getElementById('pitch-toggle-stripes');
    if (stripesEl) stripesEl.checked = state.pitchColors.s1 !== state.pitchColors.s2;
  }
  if (state.teamColors) { S.teamColors.a = state.teamColors.a; S.teamColors.b = state.teamColors.b; }
  if (state.gkColors) { S.gkColors.a = state.gkColors.a; S.gkColors.b = state.gkColors.b; }

  // Normalize url(...) references that browsers may serialize as absolute URLs
  const fixUrls = html => (html || '').replace(/url\(["']?[^)]*?(#[\w-]+)["']?\)/g, 'url($1)');
  S.objectsLayer.innerHTML = fixUrls(state.objectsHTML);
  S.playersLayer.innerHTML = fixUrls(state.playersHTML);
  if (window.__retiltPlayers) window.__retiltPlayers();

  S.playerCounts.a = state.playerCounts?.a || 0;
  S.playerCounts.b = state.playerCounts?.b || 0;
  S.playerCounts.joker = state.playerCounts?.joker || 0;
  S.setObjectCounter(state.objectCounter || 0);
  S.undoStack.length = 0;

  // Re-wire interactivity on restored elements (drag, select, etc.)
  if (typeof window.rewireRestoredElements === 'function') {
    try { window.rewireRestoredElements(); } catch (e) { console.warn(e); }
  }

  // Restore animation frames
  if (typeof window._setFramesFromLoad === 'function') {
    window._setFramesFromLoad(state.frames || [], state.currentFrame || 0);
  }
}

// ─── New Drill ──────────────────────────────────────────────────────────────
export function startNewDrill(opts = {}) {
  _currentDrill = blankDrill();
  // Stamped here rather than in the onReady below: onReady runs inside a
  // requestAnimationFrame, and a coach who hits Save before that frame would
  // have saved an unattributed drill.
  if (opts.origin) _currentDrill.origin = opts.origin;
  _editingDrillId = null;
  applyDrillToForm(_currentDrill);
  silentClearPitch();
  showView('drill-editor');
  track('training_drill_started');
  // Move the pitch into the canvas slot, then default the right panel to Drill.
  // A drill is a training-area exercise, not a match shape, so it opens on the
  // zoomed-in plain pitch rather than the full one — on a full pitch the cones
  // and players end up tiny in one corner. The Pitch tab still switches it.
  requestAnimationFrame(async () => {
    relocatePitchToCanvas();
    // Dynamic import to match applyBoardState and avoid a static cycle.
    const { setPitch } = await import('../../pitch.js');
    setPitch(opts.layout || DRILL_DEFAULT_LAYOUT, false);
    window.switchTab?.('drill');
    // Anything that wants to PUT something on this board has to wait for the
    // two lines above: relocating the pitch and switching the layout both
    // resize the svg, and a rondo laid out against the old width lands
    // off-centre or off-screen entirely.
    opts.onReady?.();
  });
  setTimeout(() => drillNameEl()?.focus(), 50);
}

// ─── Rondo ──────────────────────────────────────────────────────────────────
// A rondo is a drill, so this is New Drill with the board already laid out:
// same editor, same save, same library. The only thing the setup dialog adds
// is the first thirty seconds of clicking.
export function createRondoFromSetup() {
  const cfg = getRondoConfig();
  closeRondoSetup();
  startNewDrill({
    origin: 'rondo',
    // The pitch is chosen before the board exists, so it goes in with the
    // layout rather than being switched afterwards — setPitch resizes the
    // svg, and a rondo laid out against the old width lands off-centre.
    layout: rondoLayoutId(cfg),
    onReady: () => {
      applyRondoColour(cfg);
      const built = buildRondoBoard(cfg);
      if (!built) return;
      // The drill's own Players field is what the library card and the
      // session's running total read, so it has to agree with the board.
      // Left at blankDrill()'s 10 it would say ten for a 4v2 — a number
      // nobody typed, contradicting the circles right next to it.
      const total = cfg.keep + cfg.press + cfg.jokers;
      const numEl = document.getElementById('drill-num-players');
      if (numEl) numEl.value = String(total);
      if (_currentDrill) _currentDrill.numPlayers = total;
      // A rondo is a small-sided game by definition, so the category is not
      // a guess — leaving it on Uncategorised made every rondo need the same
      // correction, and an uncategorised drill is invisible to the library's
      // filters. Still a plain select: a coach who disagrees changes it.
      const catEl = document.getElementById('drill-category');
      if (catEl) { catEl.value = 'ssg'; catEl.dispatchEvent(new Event('change', { bubbles: true })); }
      if (_currentDrill) _currentDrill.category = 'ssg';
      // Named for what the coach chose, not what landed: the counts are the
      // interesting part, and they are what a later "which rondos do coaches
      // actually build" question will want.
      track('training_rondo_created', {
        keep: cfg.keep, press: cfg.press, jokers: cfg.jokers,
        jokerRule: cfg.jokers > 0 ? cfg.jokerRule : 'none', area: cfg.area,
        pitch: cfg.pitch, colour: cfg.colour, numbers: cfg.numbers ? 1 : 0,
      });
    },
  });
}

export function exitDrillEditor() {
  _currentDrill = null;
  _editingDrillId = null;
  restorePitchToOriginal();
  silentClearPitch();
  restoreAnalysisNameInput();
  showView('landing');
  renderLibrary();
}

// ─── Session editor ────────────────────────────────────────────────────────
function blankSession() {
  return {
    id: null,
    name: '',
    numPlayers: 14,
    objectives: { general: [], offensive: [], defensive: [] },
    drillIds: [],
    createdAt: null,
    updatedAt: null,
  };
}

function applySessionToForm(session) {
  document.getElementById('session-name-input').value = session.name || '';
  document.getElementById('session-num-players').value = session.numPlayers ?? 14;
  ['general', 'offensive', 'defensive'].forEach(g => {
    renderSessionTagChips(g, session.objectives?.[g] || []);
  });
}

function readSessionFromForm() {
  return {
    name: (document.getElementById('session-name-input').value || '').trim(),
    numPlayers: parseInt(document.getElementById('session-num-players').value, 10) || 0,
    objectives: {
      general: sessionTagsFor('general'),
      offensive: sessionTagsFor('offensive'),
      defensive: sessionTagsFor('defensive'),
    },
  };
}

function sessionTagsFor(group) {
  const wrap = document.querySelector(`[data-session-tag-group="${group}"]`);
  if (!wrap) return [];
  return [...wrap.querySelectorAll('.drill-tag-chip > span')].map(s => s.textContent);
}

function renderSessionTagChips(group, tags) {
  const wrap = document.querySelector(`[data-session-tag-group="${group}"]`);
  if (!wrap) return;
  wrap.innerHTML = '';
  tags.forEach((t, idx) => {
    const chip = document.createElement('span');
    chip.className = 'drill-tag-chip';
    chip.innerHTML = `<span>${escapeHtml(t)}</span><button class="drill-tag-remove" type="button" aria-label="Remove">&times;</button>`;
    chip.querySelector('.drill-tag-remove').onclick = () => {
      const current = sessionTagsFor(group);
      current.splice(idx, 1);
      renderSessionTagChips(group, current);
    };
    wrap.appendChild(chip);
  });
}

function addSessionTag(group, value) {
  const v = (value || '').trim();
  if (!v) return;
  const current = sessionTagsFor(group);
  if (current.includes(v)) return;
  current.push(v);
  renderSessionTagChips(group, current);
}

export function startNewSession() {
  _currentSession = blankSession();
  _editingSessionId = null;
  applySessionToForm(_currentSession);
  showView('session-editor');
  renderSessionDrillList();
  track('training_session_started');
  setTimeout(() => document.getElementById('session-name-input')?.focus(), 50);
}

export function exitSessionEditor() {
  _currentSession = null;
  _editingSessionId = null;
  showView('landing');
  renderLibrary();
}

export async function saveSession() {
  const formData = readSessionFromForm();
  if (!formData.name) {
    const nameEl = document.getElementById('session-name-input');
    if (nameEl) {
      nameEl.classList.add('input-error');
      const clear = () => {
        nameEl.classList.remove('input-error');
        nameEl.removeEventListener('input', clear);
      };
      nameEl.addEventListener('input', clear);
      nameEl.focus();
    }
    window.showNotification?.(t('msg.sessionNeedsName'), 'error', 3000);
    return;
  }
  const now = Date.now();
  const session = {
    id: _editingSessionId || ('sess_' + now + '_' + Math.random().toString(36).slice(2, 7)),
    ...formData,
    drillIds: _currentSession?.drillIds || [],
    createdAt: _currentSession?.createdAt || now,
    updatedAt: now,
  };
  try {
    const { storedIn } = await saveSessionCloudOrLocal(session);
    const where = storedIn === 'cloud' ? t('msg.savedToCloud') : t('msg.savedToDevice');
    window.showNotification?.(tf('msg.sessionSaved', { name: session.name, where }), 'success', 3000);
    track('training_session_saved', {
      isNew: !_editingSessionId,
      drillCount: session.drillIds.length,
      numPlayers: session.numPlayers,
      tagCount: (session.objectives.general.length + session.objectives.offensive.length + session.objectives.defensive.length),
      storedIn,
    });
  } catch (e) {
    console.error(e);
    window.showNotification?.(t('msg.sessionSaveFailed'), 'error', 4000);
    return;
  }
  _currentSession = null;
  _editingSessionId = null;
  showView('landing');
  renderLibrary();
}

async function openSession(id) {
  const session = await loadSession(id);
  if (!session) { window.showNotification?.(t('msg.sessionLoadFailed'), 'error', 3000); return; }
  _currentSession = session;
  _editingSessionId = id;
  applySessionToForm(session);
  showView('session-editor');
  track('training_session_opened', { sessionId: id });
  await renderSessionDrillList();
}

// ─── Session drill list ────────────────────────────────────────────────────
async function renderSessionDrillList() {
  const list = document.getElementById('session-drill-list');
  const empty = document.getElementById('session-empty');
  if (!list) return;
  list.innerHTML = '';
  const drillIds = _currentSession?.drillIds || [];
  if (!drillIds.length) {
    empty.style.display = '';
    return;
  }
  empty.style.display = 'none';
  // Resolve drill summaries
  const allDrills = await listDrills();
  const byId = Object.fromEntries(allDrills.map(d => [d.id, d]));
  drillIds.forEach((did, idx) => {
    const d = byId[did];
    const card = document.createElement('div');
    card.className = 'session-drill-card';
    if (!d) {
      card.innerHTML = `
        <div class="session-drill-num">${idx + 1}</div>
        <div class="session-drill-body">
          <div class="session-drill-title session-drill-missing">Missing drill</div>
          <div class="session-drill-meta">This drill was deleted.</div>
        </div>
        <div class="session-drill-actions">
          <button class="session-drill-iconbtn" onclick="sessionRemoveDrill(${idx})" title="Remove">&times;</button>
        </div>`;
    } else {
      const tags = [
        ...(d.objectives?.general || []),
        ...(d.objectives?.offensive || []),
        ...(d.objectives?.defensive || []),
      ].slice(0, 3);
      const dur = d.duration ? `${d.duration} min` : '';
      const cat = d.category ? `<span class="session-drill-phase">${escapeHtml(categoryLabel(d.category))}</span>` : '';
      const metaBits = [d.numPlayers ? `${d.numPlayers} players` : '', dur, ...tags.map(escapeHtml)].filter(Boolean);
      card.innerHTML = `
        <div class="session-drill-num">${idx + 1}</div>
        <div class="session-drill-body">
          <div class="session-drill-title">${cat}${escapeHtml(d.name)}</div>
          <div class="session-drill-meta">${metaBits.join(' · ')}</div>
        </div>
        <div class="session-drill-actions">
          <button class="session-drill-iconbtn" ${idx === 0 ? 'disabled' : ''} onclick="sessionMoveDrill(${idx}, -1)" title="Move up">↑</button>
          <button class="session-drill-iconbtn" ${idx === drillIds.length - 1 ? 'disabled' : ''} onclick="sessionMoveDrill(${idx}, 1)" title="Move down">↓</button>
          <button class="session-drill-iconbtn" onclick="sessionRemoveDrill(${idx})" title="Remove">&times;</button>
        </div>`;
    }
    list.appendChild(card);
  });
  _updateSessionSummary(drillIds.map(id => byId[id]).filter(Boolean));
}

// Session total time + aggregate equipment, shown in the session header.
function _updateSessionSummary(drills) {
  const totalMin = drills.reduce((a, d) => a + (parseInt(d.duration, 10) || 0), 0);
  const agg = {};
  drills.forEach(d => { Object.entries(d.equipment || {}).forEach(([t, n]) => { agg[t] = (agg[t] || 0) + n; }); });
  const totalEl = document.getElementById('session-total-time');
  if (totalEl) totalEl.textContent = totalMin ? `${totalMin} min` : '—';
  const equipEl = document.getElementById('session-total-equip');
  if (equipEl) equipEl.textContent = equipmentText(agg);
}

export function sessionRemoveDrill(idx) {
  if (!_currentSession) return;
  _currentSession.drillIds.splice(idx, 1);
  renderSessionDrillList();
  track('training_session_drill_removed');
}
window.sessionRemoveDrill = sessionRemoveDrill;

export function sessionMoveDrill(idx, dir) {
  if (!_currentSession) return;
  const ids = _currentSession.drillIds;
  const newIdx = idx + dir;
  if (newIdx < 0 || newIdx >= ids.length) return;
  [ids[idx], ids[newIdx]] = [ids[newIdx], ids[idx]];
  renderSessionDrillList();
  track('training_session_drill_reordered', { direction: dir > 0 ? 'down' : 'up' });
}
window.sessionMoveDrill = sessionMoveDrill;

// ─── Drill picker modal ────────────────────────────────────────────────────
export async function openDrillPicker() {
  const modal = document.getElementById('drill-picker-modal');
  const list = document.getElementById('drill-picker-list');
  if (!modal || !list) return;
  list.innerHTML = '<div class="drill-picker-empty">Loading…</div>';
  modal.style.display = 'flex';
  const drills = await listDrills();
  if (!drills.length) {
    list.innerHTML = '<div class="drill-picker-empty">You have no drills yet. Save a drill first, then come back here to add it to your session.</div>';
    return;
  }
  list.innerHTML = '';
  drills.forEach(d => {
    const item = document.createElement('button');
    item.className = 'drill-picker-item';
    item.type = 'button';
    const tags = [...(d.objectives?.general || []), ...(d.objectives?.offensive || []), ...(d.objectives?.defensive || [])].slice(0, 3);
    item.innerHTML = `
      <div class="drill-picker-item-title">${escapeHtml(d.name)}</div>
      <div class="drill-picker-item-meta">${d.numPlayers || '?'} players${tags.length ? ' · ' + tags.map(escapeHtml).join(' · ') : ''}</div>`;
    item.onclick = () => {
      if (!_currentSession) return;
      _currentSession.drillIds.push(d.id);
      closeDrillPicker();
      renderSessionDrillList();
      track('training_session_drill_added', { drillId: d.id });
    };
    list.appendChild(item);
  });
}
window.openDrillPicker = openDrillPicker;

export function closeDrillPicker() {
  const modal = document.getElementById('drill-picker-modal');
  if (modal) modal.style.display = 'none';
}
window.closeDrillPicker = closeDrillPicker;

// ─── Drill model ────────────────────────────────────────────────────────────
function blankDrill() {
  return {
    id: null,
    name: '',
    numPlayers: 10,
    duration: 15,                 // minutes — powers the session total
    category: '',                 // Warm-up / Technical / … — phase + library filter
    description: '',              // organisation + instructions
    coachingPoints: '',          // what to look for / correct
    objectives: { general: [], offensive: [], defensive: [] },
    variants: '',
    equipment: {},               // { cone: 6, 'small-goal': 2, … } auto-counted
    // Provenance: 'rondo' for one started by the Quick Rondo Creator, null for
    // a drill begun from the empty board. Not a form field and never shown —
    // it exists so "did the Rondo creator actually end in saved drills" is a
    // question the data can answer rather than one we guess at.
    origin: null,
    boardState: null,
    createdAt: null,
    updatedAt: null,
  };
}

// The drill name input lives at the top of the Drill tab in the left panel.
function drillNameEl() { return document.getElementById('drill-name-input-panel'); }

// ─── Drill Library: this drill's choice ─────────────────────────────────────
// Three states, stored as libraryShare: true, false, or absent meaning
// "whatever the account says". The checkbox only ever shows two, so an
// untouched drill keeps following the account — change the account setting
// and every drill that never made its own choice follows.
let _drillShareChoice = null;   // null = inherit

function accountSharesDrills() {
  try { return !(window.__libraryOptOut && window.__libraryOptOut()); }
  catch (e) { return true; }
}

function syncDrillShareUI() {
  const pill = document.getElementById('drill-share-pill');
  const cb = document.getElementById('drill-share-toggle');
  if (!pill || !cb) return;
  // CSS drives visibility by mode with !important, so signed-out hiding goes
  // through a class rather than an inline style it would lose to.
  pill.classList.toggle('is-hidden', !getCurrentUser());
  cb.checked = _drillShareChoice === null ? accountSharesDrills() : _drillShareChoice;
}

export function setDrillShareChoice(share) {
  _drillShareChoice = !!share;
  syncDrillShareUI();
  track('library_share_drill', { share: !!share });
}
window.setDrillShareChoice = setDrillShareChoice;

function applyDrillToForm(drill) {
  // An existing drill shows its own choice; a new one starts on the account's.
  _drillShareChoice = (drill && typeof drill.libraryShare === 'boolean')
    ? drill.libraryShare : null;
  syncDrillShareUI();
  const nameEl = drillNameEl();
  if (nameEl) nameEl.value = drill.name || '';
  document.getElementById('drill-num-players').value = drill.numPlayers ?? 10;
  const dur = document.getElementById('drill-duration'); if (dur) dur.value = drill.duration ?? 15;
  const cat = document.getElementById('drill-category');
  if (cat) {
    const key = normalizeCategory(drill.category);
    // An unrecognised legacy value has no matching <option>; leave the select
    // on "Uncategorised" rather than silently blanking a value we can't show.
    cat.value = CATEGORY_LABELS[key] ? key : '';
  }
  const desc = document.getElementById('drill-description'); if (desc) desc.value = drill.description || '';
  const cp = document.getElementById('drill-coaching-points'); if (cp) cp.value = drill.coachingPoints || '';
  document.getElementById('drill-variants').value = drill.variants || '';
  ['general', 'offensive', 'defensive'].forEach(g => {
    renderTagChips(g, drill.objectives?.[g] || []);
  });
  ensureEquipObserver();
  updateEquipmentReadout();
}

function readDrillFromForm() {
  const name = (drillNameEl()?.value || '').trim();
  const numPlayers = parseInt(document.getElementById('drill-num-players').value, 10) || 0;
  const duration = Math.max(0, parseInt(document.getElementById('drill-duration')?.value, 10) || 0);
  const category = document.getElementById('drill-category')?.value || '';
  const description = (document.getElementById('drill-description')?.value || '').trim();
  const coachingPoints = (document.getElementById('drill-coaching-points')?.value || '').trim();
  const variants = document.getElementById('drill-variants').value.trim();
  const objectives = {
    general: tagsFor('general'),
    offensive: tagsFor('offensive'),
    defensive: tagsFor('defensive'),
  };
  // Only written when the coach actually chose for this drill. Leaving it
  // absent is what keeps the drill following the account setting.
  const libraryShare = _drillShareChoice;
  return { name, numPlayers, duration, category, description, coachingPoints, variants,
           objectives, equipment: countEquipment(),
           ...(libraryShare === null ? {} : { libraryShare }) };
}

// ─── Auto equipment list ─────────────────────────────────────────────────────
// Counts the physical gear on the pitch so a coach gets a setup checklist for
// free. Players and pure annotations (arrows, zones, text) are excluded.
const EQUIP_LABELS = {
  ball: 'ball', cone: 'cone', 'disc-cone': 'disc cone', 'small-goal': 'goal',
  ladder: 'ladder', pole: 'pole', hoop: 'hoop', mannequin: 'mannequin',
};
const EQUIP_ORDER = ['ball','cone','disc-cone','small-goal','ladder','pole','hoop','mannequin'];
export function countEquipment() {
  const counts = {};
  const scan = (layer) => { if (!layer) return; layer.querySelectorAll('[data-type]').forEach(el => {
    const t = el.dataset.type; if (EQUIP_LABELS[t]) counts[t] = (counts[t] || 0) + 1;
  }); };
  scan(S.playersLayer); scan(S.objectsLayer);
  return counts;
}
export function equipmentText(counts) {
  if (!counts) return 'No equipment';
  const parts = EQUIP_ORDER.filter(t => counts[t]).map(t => {
    const n = counts[t], lbl = EQUIP_LABELS[t];
    return `${n} ${lbl}${n > 1 ? 's' : ''}`;
  });
  return parts.length ? parts.join(' · ') : 'No equipment';
}
function updateEquipmentReadout() {
  const el = document.getElementById('drill-equipment-readout');
  if (el) el.textContent = equipmentText(countEquipment());
}
// Keep the readout live while a drill is being edited: any element added or
// removed from the board updates it. Cheap — only fires when the readout exists.
let _equipObserver = null;
function ensureEquipObserver() {
  if (_equipObserver || !S.playersLayer || !S.objectsLayer) return;
  _equipObserver = new MutationObserver(() => {
    if (document.getElementById('drill-equipment-readout')) updateEquipmentReadout();
  });
  _equipObserver.observe(S.playersLayer, { childList: true });
  _equipObserver.observe(S.objectsLayer, { childList: true });
}

// Clear the drill name input when leaving the editor.
function restoreAnalysisNameInput() {
  const nameEl = drillNameEl();
  if (nameEl) nameEl.value = '';
}

// ─── Left-panel tab switching (drill editor only) ──────────────────────────
export function switchDrillTab(name, btn) {
  const editor = document.querySelector('.training-drill-editor');
  if (!editor) return;
  editor.querySelectorAll('.drill-left-tab').forEach(t => t.classList.remove('active'));
  if (btn) btn.classList.add('active');
  else editor.querySelector(`.drill-left-tab[data-drill-tab="${name}"]`)?.classList.add('active');
  // Only toggle panes that have a data-drill-pane attribute (drill editor's panes).
  editor.querySelectorAll('.drill-left-pane[data-drill-pane]').forEach(p => {
    p.style.display = p.dataset.drillPane === name ? '' : 'none';
  });
}
window.switchDrillTab = switchDrillTab;

// ─── Tag chip logic ─────────────────────────────────────────────────────────
function renderTagChips(group, tags) {
  const wrap = document.querySelector(`[data-tag-group="${group}"]`);
  if (!wrap) return;
  wrap.innerHTML = '';
  tags.forEach((t, idx) => {
    const chip = document.createElement('span');
    chip.className = 'drill-tag-chip';
    chip.dataset.idx = idx;
    chip.innerHTML = `<span>${escapeHtml(t)}</span><button class="drill-tag-remove" type="button" aria-label="Remove">&times;</button>`;
    chip.querySelector('.drill-tag-remove').onclick = () => removeTag(group, idx);
    wrap.appendChild(chip);
  });
}

function tagsFor(group) {
  const wrap = document.querySelector(`[data-tag-group="${group}"]`);
  if (!wrap) return [];
  return [...wrap.querySelectorAll('.drill-tag-chip > span')].map(s => s.textContent);
}

function addTag(group, value) {
  const v = (value || '').trim();
  if (!v) return;
  const current = tagsFor(group);
  if (current.includes(v)) return;
  current.push(v);
  renderTagChips(group, current);
}

function removeTag(group, idx) {
  const current = tagsFor(group);
  current.splice(idx, 1);
  renderTagChips(group, current);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// ─── Save drill ─────────────────────────────────────────────────────────────
// Rasterise the current board into a small JPEG for the drill-library card.
// Serialise-and-draw, same technique as the mini-pitch export. Never blocks a
// save: any failure returns null and the drill saves without a thumbnail.
async function captureBoardThumb() {
  try {
    const svg = document.getElementById('pitch-svg');
    if (!svg) return null;
    const clone = svg.cloneNode(true);
    clone.querySelectorAll('.selection-outline, .sel-handle, .resize-handle, #element-handles, .marquee-rect, [data-handle]').forEach(n => n.remove());
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    const vb = svg.viewBox && svg.viewBox.baseVal;
    const w = (vb && vb.width) || parseFloat(svg.getAttribute('width')) || 700;
    const h = (vb && vb.height) || parseFloat(svg.getAttribute('height')) || 480;
    const img = new Image();
    await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('thumb timeout')), 3000);
      img.onload = () => { clearTimeout(t); res(); };
      img.onerror = () => { clearTimeout(t); rej(new Error('thumb decode failed')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    });
    // 1120px: 560 was sized for the library card and the session PDF, and it
    // is sharp at both — but a drill opened full-width in a review or library
    // view is shown at roughly double that and visibly softens. Capturing at
    // 2x costs ~35 KB more per drill (still far under the 1 MB doc limit) and
    // removes the upscale everywhere the board is shown large.
    const W = 1120, H = Math.max(1, Math.round(W * h / w));
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1a1f2e'; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(img, 0, 0, W, H);
    return canvas.toDataURL('image/jpeg', 0.62);
  } catch (e) {
    console.warn('[training] thumb capture failed:', e);
    return null;
  }
}

export async function saveDrill() {
  const formData = readDrillFromForm();
  if (!formData.name) {
    const nameEl = drillNameEl();
    if (nameEl) {
      nameEl.classList.add('input-error');
      // Auto-switch to the Drill tab so the error is visible
      window.switchTab?.('drill');
      // Clear the error styling as soon as the user starts typing
      const clear = () => {
        nameEl.classList.remove('input-error');
        nameEl.removeEventListener('input', clear);
      };
      nameEl.addEventListener('input', clear);
      nameEl.focus();
    }
    window.showNotification?.(t('msg.drillNeedsName'), 'error', 3000);
    return;
  }

  window.deselect?.();   // selection strokes would bake into the thumbnail
  const thumb = await captureBoardThumb();

  const now = Date.now();
  const drill = {
    id: _editingDrillId || ('drill_' + now + '_' + Math.random().toString(36).slice(2, 7)),
    ...formData,
    // After ...formData, which has no say in it: provenance is not something
    // the form can edit. Read off the draft, which openDrill restores from
    // the stored drill, so editing a rondo-born drill five times never
    // relabels it as hand-built.
    origin: _currentDrill?.origin || null,
    boardState: captureState(),
    thumb: thumb || _currentDrill?.thumb || null,   // keep the old thumb if capture fails
    createdAt: _currentDrill?.createdAt || now,
    updatedAt: now,
  };

  try {
    const { storedIn } = await saveDrillCloudOrLocal(drill);
    const where = storedIn === 'cloud' ? t('msg.savedToCloud') : t('msg.savedToDevice');
    window.showNotification?.(tf('msg.drillSaved', { name: drill.name, where }), 'success', 3000);
    track('training_drill_saved', {
      isNew: !_editingDrillId,
      // 'blank' rather than null so the two are countable side by side in the
      // admin without a missing-field special case.
      origin: drill.origin || 'blank',
      numPlayers: drill.numPlayers,
      tagCount: (drill.objectives.general.length + drill.objectives.offensive.length + drill.objectives.defensive.length),
      frameCount: drill.boardState?.frames?.length || 0,
      storedIn,
    });
  } catch (e) {
    console.error(e);
    window.showNotification?.(t('msg.drillSaveFailed'), 'error', 4000);
    return;
  }

  _currentDrill = null;
  _editingDrillId = null;
  restorePitchToOriginal();
  silentClearPitch();
  restoreAnalysisNameInput();
  showView('landing');
  renderLibrary();
}

// ─── Library ────────────────────────────────────────────────────────────────
async function renderLibrary() {
  invalidateDrillCache();
  await renderDrillLibrary();
  await renderSessionLibrary();
}

// The pitch a brand-new drill opens on. Saved drills restore their own.
const DRILL_DEFAULT_LAYOUT = 'plain-h';

// ─── Drill categories ────────────────────────────────────────────────────────
// The <select> options originally had no value attribute, so the browser used
// the option TEXT as the stored value. Coaches running Chrome's auto-translate
// therefore saved "Calentamiento" / "Técnico" / "Fase de juego" instead of the
// English label, splitting the same category across languages. The options now
// carry stable keys; this normalises everything already stored so old drills,
// filter chips and the printed sheet all agree.
const CATEGORY_LABELS = {
  'warm-up': 'Warm-up',
  'technical': 'Technical',
  'possession': 'Possession',
  'ssg': 'Small-sided game',
  'phase-of-play': 'Phase of play',
  'match': 'Match',
  'cool-down': 'Cool-down',
};
const CATEGORY_ALIASES = {
  // English labels saved before the keys existed
  'warm-up': 'warm-up', 'warm up': 'warm-up', 'technical': 'technical',
  'possession': 'possession', 'small-sided game': 'ssg', 'small sided game': 'ssg',
  'phase of play': 'phase-of-play', 'match': 'match', 'cool-down': 'cool-down',
  'cool down': 'cool-down',
  // Spanish, as produced by browser auto-translate
  'calentamiento': 'warm-up', 'técnico': 'technical', 'tecnico': 'technical',
  'posesión': 'possession', 'posesion': 'possession',
  'juego reducido': 'ssg', 'juego en espacio reducido': 'ssg',
  'fase de juego': 'phase-of-play', 'partido': 'match',
  'enfriamiento': 'cool-down', 'enfriarse': 'cool-down', 'vuelta a la calma': 'cool-down',
};
// Returns the canonical key, or '' when the drill has no category. An
// unrecognised value is passed through so nothing a coach typed is ever lost.
export function normalizeCategory(raw) {
  const v = (raw == null ? '' : String(raw)).trim();
  if (!v) return '';
  if (CATEGORY_LABELS[v]) return v;
  return CATEGORY_ALIASES[v.toLowerCase()] || v;
}
export function categoryLabel(raw) {
  const key = normalizeCategory(raw);
  if (!key) return '';
  // Stored value stays the key; only the display text is localised. This is
  // the whole point of the keys — a Spanish UI shows "Técnico" without ever
  // writing that string to the drill.
  return CATEGORY_LABELS[key] ? t('cat.' + key, CATEGORY_LABELS[key]) : key;
}

// ─── Drill library ──────────────────────────────────────────────────────────
// The library is the screen coaches live in once they have more than a handful
// of drills, so it carries a toolbar (count + category + sort) and cards rich
// enough to pick from without opening anything.
let _drillsCache = null;
const _lib = { q: '', category: 'all', sort: 'recent' };
function invalidateDrillCache() { _drillsCache = null; }

const ICONS = {
  players: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="5.5" r="2.5"/><path d="M1.5 14c0-2.5 2-4.2 4.5-4.2S10.5 11.5 10.5 14"/><path d="M10.8 3.5a2.4 2.4 0 0 1 0 4.6"/><path d="M12.2 10c1.4.6 2.3 1.9 2.3 4"/></svg>',
  clock:   '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="6.3"/><path d="M8 4.4V8l2.4 1.6"/></svg>',
  kit:     '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M8 2.2 13.6 5v6L8 13.8 2.4 11V5z"/><path d="M8 7.6 13.6 5M8 7.6 2.4 5M8 7.6v6.2"/></svg>',
  board:   '<svg viewBox="0 0 34 24" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="1" y="1" width="32" height="22" rx="2"/><line x1="17" y1="1" x2="17" y2="23" stroke-width="1"/><circle cx="17" cy="12" r="4" stroke-width="1"/></svg>',
};

function drillObjectives(d) {
  return [...(d.objectives?.general || []), ...(d.objectives?.offensive || []), ...(d.objectives?.defensive || [])];
}
function equipmentPieces(counts) {
  return Object.values(counts || {}).reduce((a, n) => a + (parseInt(n, 10) || 0), 0);
}
function drillSearchText(d) {
  return [d.name, categoryLabel(d.category), d.description, ...drillObjectives(d)].filter(Boolean).join(' ').toLowerCase();
}

function buildLibraryToolbar(all, shown) {
  const bar = document.createElement('div');
  bar.className = 'library-toolbar';
  // Only offer categories that actually exist in this coach's library.
  const cats = [...new Set(all.map(d => normalizeCategory(d.category)).filter(Boolean))]
    .sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b)));
  const chip = (val, label, n) =>
    `<button class="lib-chip${_lib.category === val ? ' active' : ''}" type="button" data-cat="${escapeHtml(val)}">
       ${escapeHtml(label)}<span class="lib-chip-n">${n}</span></button>`;
  bar.innerHTML = `
    <div class="lib-toolbar-row">
      <div class="lib-count"><strong>${shown}</strong> ${shown === 1 ? t('sb.drill') : t('sb.drills')}${
        shown !== all.length ? ` <span class="lib-count-of">${t('sb.of')} ${all.length}</span>` : ''}</div>
      <label class="lib-sort">
        <span>${t('sb.sort')}</span>
        <select class="lib-sort-select">
          <option value="recent">${t('sb.sortRecent')}</option>
          <option value="created">${t('sb.sortCreated')}</option>
          <option value="name">${t('sb.sortName')}</option>
          <option value="duration">${t('sb.sortDuration')}</option>
        </select>
      </label>
    </div>
    <div class="lib-chips">
      ${chip('all', t('sb.all'), all.length)}
      ${cats.map(c => chip(c, categoryLabel(c), all.filter(d => normalizeCategory(d.category) === c).length)).join('')}
    </div>`;
  bar.querySelectorAll('.lib-chip').forEach(b => {
    b.onclick = () => { _lib.category = b.dataset.cat; renderDrillLibrary(); };
  });
  const sel = bar.querySelector('.lib-sort-select');
  sel.value = _lib.sort;
  sel.onchange = () => { _lib.sort = sel.value; renderDrillLibrary(); };
  return bar;
}

function buildDrillCard(d) {
  const card = document.createElement('article');
  card.className = 'drill-card';
  card.tabIndex = 0;
  card.dataset.search = drillSearchText(d);

  const objs = drillObjectives(d);
  const tagHtml = objs.slice(0, 2).map(t => `<span class="drill-tag">${escapeHtml(t)}</span>`).join('')
    + (objs.length > 2 ? `<span class="drill-tag drill-tag-more">+${objs.length - 2}</span>` : '');

  const hasThumb = typeof d.thumb === 'string' && d.thumb.startsWith('data:image');
  const media = hasThumb
    ? `<img class="drill-card-thumb" src="${d.thumb}" alt="" loading="lazy">`
    : `<div class="drill-card-thumb drill-card-thumb-empty">${ICONS.board}</div>`;

  const pieces = equipmentPieces(d.equipment);
  const stat = (icon, val, title) =>
    `<span class="drill-stat" title="${escapeHtml(title)}"><i>${icon}</i>${escapeHtml(String(val))}</span>`;

  card.innerHTML = `
    <div class="drill-card-media">
      ${media}
      <div class="drill-card-overlay">
        <h3 class="drill-card-overlay-title">${escapeHtml(d.name || t('sb.untitledDrill'))}</h3>
      </div>
      <div class="drill-card-actions">
        <button class="drill-card-copy" type="button" aria-label="${t('sb.duplicate')}" title="${t('sb.duplicate')}">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">
            <rect x="5.5" y="5.5" width="9" height="9" rx="1.8"/>
            <path d="M10.5 3.2A1.7 1.7 0 0 0 8.8 1.5H3.2A1.7 1.7 0 0 0 1.5 3.2v5.6a1.7 1.7 0 0 0 1.7 1.7"/>
          </svg>
        </button>
        <button class="drill-card-delete" type="button" aria-label="${t('sb.delete')}" title="${t('sb.delete')}">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
            <path d="M2.5 4.5h11M6.2 4.5V3a1 1 0 0 1 1-1h1.6a1 1 0 0 1 1 1v1.5"/>
            <path d="M4 4.5 4.6 13a1 1 0 0 0 1 .9h4.8a1 1 0 0 0 1-.9L12 4.5"/>
          </svg>
        </button>
      </div>
    </div>
    <div class="drill-card-body">
      ${d.category ? `<span class="drill-card-phase">${escapeHtml(categoryLabel(d.category))}</span>` : ''}
      ${d.description ? `<p class="drill-card-desc">${escapeHtml(d.description)}</p>` : ''}
      <div class="drill-card-stats">
        ${d.numPlayers ? stat(ICONS.players, d.numPlayers, t('sb.players')) : ''}
        ${d.duration ? stat(ICONS.clock, d.duration + ' min', t('sb.duration')) : ''}
        ${pieces ? stat(ICONS.kit, pieces, equipmentText(d.equipment)) : ''}
      </div>
      ${tagHtml ? `<div class="drill-card-tags">${tagHtml}</div>` : ''}
    </div>`;

  const open = (e) => {
    if (e.target.closest('.drill-card-delete') || e.target.closest('.drill-card-copy')) return;
    openDrill(d.id);
  };
  card.onclick = open;
  card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDrill(d.id); } };
  card.querySelector('.drill-card-copy').onclick = async (e) => {
    e.stopPropagation();
    invalidateDrillCache();
    await duplicateDrill(d);
  };
  card.querySelector('.drill-card-delete').onclick = async (e) => {
    e.stopPropagation();
    if (!confirm(tf('msg.confirmDeleteDrill', { name: d.name || t('msg.untitled') }))) return;
    await deleteDrill(d.id);
    track('training_drill_deleted', { drillId: d.id });
    invalidateDrillCache();
    renderDrillLibrary();
  };
  return card;
}

async function renderDrillLibrary() {
  const wrap = document.querySelectorAll('.training-library-section')[0];
  if (!wrap) return;
  wrap.querySelectorAll('.training-empty, .drill-card-list, .library-toolbar').forEach(n => n.remove());

  if (!_drillsCache) {
    try { _drillsCache = await listDrills(); }
    catch (e) { console.warn(e); _drillsCache = []; }
  }
  const all = _drillsCache;

  if (!all.length) {
    const empty = document.createElement('div');
    empty.className = 'training-empty';
    empty.innerHTML = t('sb.noDrills');
    wrap.appendChild(empty);
    return;
  }

  const q = _lib.q.trim().toLowerCase();
  let list = all.filter(d =>
    (_lib.category === 'all' || normalizeCategory(d.category) === _lib.category) &&
    (!q || drillSearchText(d).includes(q)));

  const by = {
    recent:   (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
    created:  (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
    name:     (a, b) => (a.name || '').localeCompare(b.name || ''),
    duration: (a, b) => (parseInt(a.duration, 10) || 0) - (parseInt(b.duration, 10) || 0),
  };
  list = [...list].sort(by[_lib.sort] || by.recent);

  wrap.appendChild(buildLibraryToolbar(all, list.length));

  if (!list.length) {
    const none = document.createElement('div');
    none.className = 'training-empty';
    none.textContent = q ? t('sb.noMatch') : t('sb.noneInCategory');
    wrap.appendChild(none);
    return;
  }

  const grid = document.createElement('div');
  grid.className = 'drill-card-list';
  list.forEach(d => grid.appendChild(buildDrillCard(d)));
  wrap.appendChild(grid);
}

async function renderSessionLibrary() {
  const wrap = document.querySelectorAll('.training-library-section')[1];
  if (!wrap) return;
  wrap.querySelectorAll('.training-empty, .drill-card-list').forEach(n => n.remove());

  let sessions = [];
  try { sessions = await listSessions(); } catch (e) { console.warn(e); }

  if (!sessions.length) {
    const empty = document.createElement('div');
    empty.className = 'training-empty';
    empty.innerHTML = t('sb.noSessions');
    wrap.appendChild(empty);
    return;
  }

  const list = document.createElement('div');
  list.className = 'drill-card-list';
  sessions.forEach(s => {
    const card = document.createElement('div');
    card.className = 'drill-card';
    card.dataset.search = [s.name,
      ...(s.objectives?.general||[]), ...(s.objectives?.offensive||[]), ...(s.objectives?.defensive||[])
    ].join(' ').toLowerCase();
    const count = (s.drillIds || []).length;
    const tags = [
      ...(s.objectives?.general || []),
      ...(s.objectives?.offensive || []),
      ...(s.objectives?.defensive || []),
    ].slice(0, 3);
    // Same anatomy as a drill card (body + hover actions) so the two lists read
    // as one system; a session has no board of its own, so no media block.
    card.classList.add('session-card');
    card.innerHTML = `
      <div class="drill-card-body">
        <span class="drill-card-phase">${t('sb.session')}</span>
        <h3 class="drill-card-title">${escapeHtml(s.name || t('sb.untitledSession'))}</h3>
        <div class="drill-card-stats">
          <span class="drill-stat" title="Drills"><i>${ICONS.kit}</i>${count} ${count === 1 ? 'drill' : 'drills'}</span>
          ${s.numPlayers ? `<span class="drill-stat" title="Players"><i>${ICONS.players}</i>${escapeHtml(String(s.numPlayers))}</span>` : ''}
        </div>
        ${tags.length ? `<div class="drill-card-tags">${tags.map(t => `<span class="drill-tag">${escapeHtml(t)}</span>`).join('')}</div>` : ''}
      </div>
      <div class="drill-card-actions">
        <button class="drill-card-delete" type="button" aria-label="Delete session" title="Delete">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
            <path d="M2.5 4.5h11M6.2 4.5V3a1 1 0 0 1 1-1h1.6a1 1 0 0 1 1 1v1.5"/>
            <path d="M4 4.5 4.6 13a1 1 0 0 0 1 .9h4.8a1 1 0 0 0 1-.9L12 4.5"/>
          </svg>
        </button>
      </div>
    `;
    card.onclick = (e) => {
      if (e.target.closest('.drill-card-delete')) return;
      openSession(s.id);
    };
    card.querySelector('.drill-card-delete').onclick = async (e) => {
      e.stopPropagation();
      if (!confirm(tf('msg.confirmDeleteSession', { name: s.name || t('msg.untitled') }))) return;
      await deleteSession(s.id);
      track('training_session_deleted', { sessionId: s.id });
      renderSessionLibrary();
    };
    list.appendChild(card);
  });
  wrap.appendChild(list);
}

// ─── Duplicate a drill ───────────────────────────────────────────────────────
// Coaches build variants of the same drill (same shape, different constraints),
// so copying beats rebuilding. The clone carries the board and the thumbnail;
// only identity and timestamps are new.
async function duplicateDrill(card) {
  const source = (await loadDrill(card.id)) || card;
  const existing = await listDrills().catch(() => []);
  const names = new Set(existing.map(d => (d.name || '').trim()));
  const base = (source.name || 'Untitled drill').trim();
  let name = `${base} (copy)`;
  for (let n = 2; names.has(name); n++) name = `${base} (copy ${n})`;

  const now = Date.now();
  const copy = {
    ...source,
    id: 'drill_' + now + '_' + Math.random().toString(36).slice(2, 7),
    name,
    createdAt: now,
    updatedAt: now,
  };
  try {
    await saveDrillCloudOrLocal(copy);
  } catch (e) {
    console.error(e);
    window.showNotification?.(t('msg.drillDuplicateFailed'), 'error', 4000);
    return;
  }
  track('training_drill_duplicated', { sourceId: source.id, drillId: copy.id });
  window.showNotification?.(tf('msg.copiedAs', { name }), 'success', 3000);
  renderDrillLibrary();
}

async function openDrill(id) {
  const drill = await loadDrill(id);
  if (!drill) {
    window.showNotification?.(t('msg.drillLoadFailed'), 'error', 3000);
    return;
  }
  _currentDrill = drill;
  _editingDrillId = id;
  applyDrillToForm(drill);
  silentClearPitch();
  showView('drill-editor');
  track('training_drill_opened', { drillId: id });
  requestAnimationFrame(async () => {
    relocatePitchToCanvas();
    await applyBoardState(drill.boardState);
    window.switchTab?.('drill');
    backfillThumb(drill);
  });
}

// Drills saved before thumbnails existed have no picture, which leaves a hole
// in the library card and in the printed session. Opening one is the only
// moment its board is on screen, so grab the picture then — silently, and
// without touching updatedAt so the library order doesn't shuffle.
async function backfillThumb(drill) {
  if (!drill || (typeof drill.thumb === 'string' && drill.thumb.startsWith('data:image'))) return;
  await new Promise(r => setTimeout(r, 300));   // let the pitch finish laying out
  if (_editingDrillId !== drill.id) return;     // coach already moved on
  const thumb = await captureBoardThumb();
  if (!thumb) return;
  drill.thumb = thumb;
  if (_currentDrill && _currentDrill.id === drill.id) _currentDrill.thumb = thumb;
  try { await saveDrillCloudOrLocal({ ...drill, thumb }); } catch (e) { console.warn('[training] thumb backfill failed:', e); }
}

// ─── Tag input wiring (set up once) ─────────────────────────────────────────
let _tagInputsWired = false;
function wireTagInputs() {
  if (_tagInputsWired) return;
  _tagInputsWired = true;
  // Drill tag inputs
  document.querySelectorAll('[data-tag-input]').forEach(input => {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        addTag(input.dataset.tagInput, input.value);
        input.value = '';
      }
    });
    input.addEventListener('blur', () => {
      if (input.value.trim()) { addTag(input.dataset.tagInput, input.value); input.value = ''; }
    });
  });
  // Session tag inputs
  document.querySelectorAll('[data-session-tag-input]').forEach(input => {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        addSessionTag(input.dataset.sessionTagInput, input.value);
        input.value = '';
      }
    });
    input.addEventListener('blur', () => {
      if (input.value.trim()) { addSessionTag(input.dataset.sessionTagInput, input.value); input.value = ''; }
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', wireTagInputs);
} else {
  wireTagInputs();
}

// ─── Window exposure ────────────────────────────────────────────────────────
// ─── Library search ──────────────────────────────────────────────────────────
export function filterTrainingLibrary(query) {
  const q = (query || '').trim();
  // Drills re-render through the filter/sort pipeline so the toolbar count
  // stays truthful; sessions are a plain show/hide over their cards.
  _lib.q = q;
  renderDrillLibrary();

  const section = document.querySelectorAll('.training-library-section')[1];
  if (!section) return;
  const needle = q.toLowerCase();
  const cards = section.querySelectorAll('.drill-card');
  let shown = 0;
  cards.forEach(card => {
    const match = !needle || (card.dataset.search || '').includes(needle);
    card.style.display = match ? '' : 'none';
    if (match) shown++;
  });
  let none = section.querySelector('.training-search-empty');
  if (needle && cards.length && shown === 0) {
    if (!none) {
      none = document.createElement('div');
      none.className = 'training-empty training-search-empty';
      section.appendChild(none);
    }
    none.textContent = 'No matches.';
    none.style.display = '';
  } else if (none) { none.style.display = 'none'; }
}
window.filterTrainingLibrary = filterTrainingLibrary;

// Re-render the library when the coach switches language: the toolbar, the
// category chips and every card label come from t(), so a swap has to repaint.
window.addEventListener('tactica:langchange', () => {
  if (document.querySelector('.training-library')) renderLibrary();
});


// ─── Printable session sheet (Print / Save as PDF) ───────────────────────────
export async function printSession() {
  const session = readSessionFromForm();
  const ids = _currentSession?.drillIds || [];
  if (!ids.length) { window.showNotification?.(t('msg.needOneDrill'), 'error', 3000); return; }
  const all = await listDrills();
  const byId = Object.fromEntries(all.map(d => [d.id, d]));
  const drills = ids.map(id => byId[id]).filter(Boolean);
  const totalMin = drills.reduce((a, d) => a + (parseInt(d.duration, 10) || 0), 0);
  const agg = {}; drills.forEach(d => Object.entries(d.equipment || {}).forEach(([t, n]) => agg[t] = (agg[t] || 0) + n));
  const objAll = [...session.objectives.general, ...session.objectives.offensive, ...session.objectives.defensive];

  const esc = (x) => escapeHtml(String(x ?? ''));
  const block = (label, val) => val ? `<div class="ps-field"><span class="ps-flabel">${label}</span><span class="ps-fval">${esc(val).replace(/\n/g,'<br>')}</span></div>` : '';
  const drillHTML = drills.map((d, i) => {
    const objs = [...(d.objectives?.general||[]),...(d.objectives?.offensive||[]),...(d.objectives?.defensive||[])];
    const meta = [categoryLabel(d.category), d.duration ? d.duration + ' min' : '', d.numPlayers ? d.numPlayers + ' players' : ''].filter(Boolean).join(' · ');
    // The board picture is what coaches actually read on the pitch, so it sits
    // beside the text. Drills saved before thumbnails existed simply have none;
    // the section then falls back to full-width text.
    const hasThumb = typeof d.thumb === 'string' && d.thumb.startsWith('data:image');
    const boardHTML = hasThumb ? `<div class="ps-board"><img src="${d.thumb}" alt="${esc(d.name || 'Drill')} board"></div>` : '';
    return `<section class="ps-drill">
      <h3><span class="ps-num">${i+1}</span> ${esc(d.name || 'Untitled drill')}</h3>
      ${meta ? `<div class="ps-meta">${esc(meta)}</div>` : ''}
      <div class="ps-body">
        ${boardHTML}
        <div class="ps-fields">
          ${block('Objectives', objs.join(', '))}
          ${block('Description', d.description)}
          ${block('Coaching points', d.coachingPoints)}
          ${block('Progression / variants', d.variants)}
          ${block('Equipment', equipmentText(d.equipment))}
        </div>
      </div>
    </section>`;
  }).join('');

  let host = document.getElementById('session-print-sheet');
  if (host) host.remove();
  host = document.createElement('div');
  host.id = 'session-print-sheet';
  host.innerHTML = `
    <div class="ps-page">
      <header class="ps-head">
        <div>
          <div class="ps-brand">TÁCTICA · Training session</div>
          <h1>${esc(session.name || 'Untitled session')}</h1>
        </div>
        <div class="ps-stats">
          <div><b>${totalMin || '—'}${totalMin ? ' min' : ''}</b><span>Total</span></div>
          <div><b>${session.numPlayers || '—'}</b><span>Players</span></div>
          <div><b>${drills.length}</b><span>${drills.length === 1 ? 'Drill' : 'Drills'}</span></div>
        </div>
      </header>
      ${objAll.length ? `<div class="ps-objectives"><b>Objectives:</b> ${esc(objAll.join(', '))}</div>` : ''}
      <div class="ps-equip"><b>Equipment for the session:</b> ${esc(equipmentText(agg))}</div>
      ${drillHTML}
      <footer class="ps-foot">Made with Táctica · tactica.football</footer>
    </div>`;
  document.body.appendChild(host);
  track('training_session_printed', { drills: drills.length, totalMin });
  window.print();
  // clean up shortly after the print dialog closes
  setTimeout(() => host.remove(), 500);
}
window.printSession = printSession;

window.startNewDrill = startNewDrill;
window.startNewSession = startNewSession;
// The rondo dialog is driven by inline handlers in the markup, same as every
// other control in this shell.
// Wrapped rather than exported straight through: rondo.js is presentation and
// has no firestore import, and without an open event "created" is a bare count
// with no denominator — opened minus created is the abandonment, which is the
// number that says whether the dialog asks too much.
window.openRondoSetup = () => { track('training_rondo_opened'); openRondoSetup(); };
window.closeRondoSetup = closeRondoSetup;
window.rondoStep = rondoStep;
window.setRondoJokerRule = setRondoJokerRule;
window.setRondoArea = setRondoArea;
window.setRondoNumbers = setRondoNumbers;
window.setRondoPitch = setRondoPitch;
window.setRondoColour = setRondoColour;
window.createRondoFromSetup = createRondoFromSetup;
window.exitDrillEditor = exitDrillEditor;
window.exitSessionEditor = exitSessionEditor;
window.saveDrill = saveDrill;
window.saveSession = saveSession;
window.drillClearPitch = silentClearPitch;
