import * as S from './state.js';
import { deselect, deleteSelected, switchTab, select, applyTransform, updateArrowVisual, arrowControlPoint, registerDeselect, showFreeformHandles, registerRewrap, registerHeadlineRewrap, registerVisionUpdate, registerMarkerRimUpdate, registerFreeformUpdate, registerMotionUpdate, registerTagReposition, registerLinkUpdate, registerShadowLabelUpdate, registerZonePanelSync, registerDragEnd, makeDraggable, registerSelectTracker, registerSelectTeamContext, startMarquee, updateMarquee, endMarquee, cleanupMarquee, forEachSelected, isPointInSelectionBounds, beginGroupDrag } from './interaction.js';
import { spawnRatio, addPlayer, addReferee, addBall, setBallStyle as paintBall, addCone, addSmallGoal, addDiscCone, addArrow, addShadow, addMarker, updateMarkerRim, addSpotlight, addTextBox, updateTextBoxBg, rewrapTextBox, addHeadline, rewrapHeadline, openHeadlineEdit, addVision, updateVisionPolygon, addFreeformZone, updateFreeformPath, addMotion, updateMotionVisual, updatePlayerArms, addTag, openTagEdit, repositionTag, addLink, updateLink, updateAllLinks, addPair, addFreePair, updatePair, updateAllPairs, addNetZone, addFreeNetZone, updateNetZone, updateAllNetZones, updateShadowLabel, addImage, addZoom, addLadder, updateLadder, addPole, addHoop, addMannequin, updatePoleColor, updateHoopColor, updateMannequinColor } from './elements.js';
import { setTool, setArrowType, selectTeamContext, applyKit, applyColor, placeFormation,
         liveUpdateNumber, confirmNumber, adjustPlayerNumber, liveUpdateName, confirmName,
         applyNameSize, applyNameColor, applyNameBg, updatePlayerNameBg,
         applyPlayerFill, applyPlayerBorder, togglePlayerArms,
         applyBulkJerseyStyle, applyBulkPlayerColor2, applyPlayerJerseyStyle, applyPlayerColor2,
         liveUpdateRefName, confirmRefName, applyRefFill, applyRefBorder,
         openColorPicker, closeColorPicker, confirmColorPicker,
         applyArrowColor, applyArrowStyle, applyArrowWidth, applyArrowCurve, applyArrowOpacity, applyArrowHeadScale,
         applySpotlightColor, setSpotlightColor, applyVisionColor, applyVisionBorder, applyVisionOpacity,
         liveUpdateSpotName, confirmSpotName, applySpotNameSize, applySpotNameColor, applySpotNameBg,
         applyZoneFill, applyZoneBorder, applyZoneBorderStyle, applyZoneOpacity,
         liveUpdateTextBox, confirmTextBox, applyTextBoxSize, applyTextBoxColor, applyTextBoxBg, applyTextBoxAlign,
         liveUpdateHeadline, applyHeadlineBarColor, applyHeadlineTitleSize, applyHeadlineBodySize, applyHeadlineTextColor, applyHeadlineBg,
         liveUpdateTagLabel, liveUpdateTagValue, applyTagLabelColor, applyTagValueColor, applyTagLineColor, applyTagLineDash, applyTagLineLen, applyTagLineAngle, applyTagTextAnchor,
         applyMarkerBorderColor, applyMarkerBgColor, applyMarkerLineColor, applyMarkerOpacity, applyMarkerHighlight, liveUpdateMarkerName, confirmMarkerName,
         applyImageCrop, applyImageOpacity,
         applyZoomFactor, applyZoomSize, applyZoomRing,
         applyLadderRungs, applyLadderColor, applyPoleColor, applyHoopColor, applyMannequinColor,
         applySize, applyRotation, clearAll } from './ui.js';
import { getOrCreateMarker, arrowWidthOf } from './arrow-style.js';
import { setPitch, setPitchColor, setPitchOpt, setPitchVisual, togglePitchFlip, setFrameRatio, updatePitchFromToggles, setPitchLineColor, toggleStripes, rebuildPitch, fitPitchToViewport } from './pitch.js';
import { exportImage, selectFmt, closeExport, doExport, drawWatermark } from './export.js?v=33';
import { triggerImageUpload, handleImageUpload, enterImageMode, exitImageMode, toggleMiniPitch, setMiniPitchType, setMiniPitchColor, setMiniPitchLine, updateMiniPitch } from './imagemode.js?v=21';
import { findPlayerAt, detectAt, flashDetection, isDetectionReady, getDetections } from './detect.js?v=16';
import { trackElementInserted, trackModeSwitch, trackElementEdited, trackElementDragged, trackToolActivated, trackSignIn, registerAnalysisTracker, suppressEditTracking } from './analytics.js';
import { saveAnalysis, loadAnalysis, deleteAnalysis, duplicateAnalysis, renameAnalysis, listAnalyses, getCurrentId, clearCurrentId, formatDate, quickSave, migrateLocalToCloud, captureState, generateThumbnail, listFolders, createFolder, renameFolder, deleteFolder, moveAnalysisToFolder } from './storage.js?v=2';
import { onAuthChange, getCurrentUser, sendPasswordReset } from './auth.js';
/* Straight from the CDN, for the Settings account rows. These take the user
   object rather than the auth singleton, so importing them here costs nothing:
   no second copy of auth.js, which every other module imports bare and which
   holds the signed-in user. See the Settings · Account block below. */
import {
  updateProfile as _fbUpdateProfile,
  verifyBeforeUpdateEmail as _fbVerifyBeforeUpdateEmail,
  reauthenticateWithCredential as _fbReauth,
  EmailAuthProvider as _FbEmailAuthProvider,
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
// access-check.js kept for future reactivation (Turkey/email blocking disabled)
// import { shouldBlockUser, shouldBlockAnonymous, showMaintenanceOverlay, isBlockedEmail } from './access-check.js';
import { logSession, logAction, setSessionId, saveSharedAnalysis, loadSharedAnalysis, markUserReviewed, getLandingStats, getLibraryOptOut, setLibraryOptOut, updateUserFields } from './firestore.js?v=12';
import { hideUpgradePrompt, setUserTier, updateLockedUI, initSubscriptionListener, stopSubscriptionListener, startCheckout, openManageSubscription, isPro } from './subscription.js';
import './features/feedback.js?v=2';
import './features/bundles.js';
import './features/zoom.js?v=20';
import './features/notes.js';
import { maybeShowWhatsNew } from './features/whatsnew.js?v=7';
import { refreshFocus, setFocus } from './features/focus-mode.js?v=4';
import { updateAuthUI, openAuthModal, closeAuthModal } from './features/auth-ui.js?v=10';
import { initSquadList, renderSquadList } from './features/squad-list.js?v=6';
import { initFormationPicker, notePlaced, syncFormationPicker } from './features/formation-picker.js?v=1';
import { registerMode, activateMode, getActiveModeId, switchTabForMode } from './core/mode-registry.js?v=5';
import { pitchMode } from './modes/pitch/config.js?v=2';
import { imageMode } from './modes/image/config.js';
import { trainingMode } from './modes/training/config.js?v=2';
import { migrateTrainingLocalToCloud } from './modes/training/training-storage.js';
import { t, tf } from './i18n.js?v=47';   // same ?v everywhere — i18n is stateful

// ─── Register Modes & activate default ─────────────────────────────────────
registerMode('pitch', pitchMode);
registerMode('image', imageMode);
registerMode('training', trainingMode);
activateMode('pitch');  // set initial toolbar + side panel state

// ─── Wire up cross-module callbacks ─────────────────────────────────────────
registerRewrap(rewrapTextBox);
registerHeadlineRewrap(rewrapHeadline);
registerSelectTeamContext(selectTeamContext);
registerVisionUpdate(updateVisionPolygon);
registerMarkerRimUpdate(updateMarkerRim);
registerFreeformUpdate(updateFreeformPath);
registerMotionUpdate(updateMotionVisual);
registerShadowLabelUpdate(updateShadowLabel);
registerZonePanelSync(_syncZonePanelState);
registerTagReposition(repositionTag);
registerLinkUpdate(updateAllLinks);
// ─── Initialize subscription UI ────────────────────────────────────────────
updateLockedUI();

// ─── "Analysis started" session tracker ────────────────────────────────────
registerAnalysisTracker(() => {
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'analysis_started', { mode: S.appMode || 'pitch' }).catch(() => {});
});
registerSelectTracker((type) => {
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'element_selected', { element: type }).catch(() => {});
  showPathHandle();
});

registerDragEnd((el) => {
  trackElementDragged();
  if (frames.length > 0) {
    saveCurrentToFrame();
    if (el.dataset.type === 'player') drawTrails();
    refreshActiveStepThumbnail();
  }
  showPathHandle();     // it moved: the path now leaves from somewhere else
});

// ─── Undo ────────────────────────────────────────────────────────────────────
function undo() {
  if (!S.undoStack.length) return;
  deselect();

  // With animation steps, an undo entry only makes sense on the step it was
  // recorded on — restoring a step-3 snapshot while step 9 is displayed would
  // write step 3's positions into step 9. Drop entries whose step no longer
  // exists (the coach deleted it) rather than corrupting a different one.
  let snap = null;
  while (S.undoStack.length) {
    const candidate = S.undoStack.pop();
    if (!candidate._frameId || !frames.length || candidate._removedStep ||
        frames.some(f => f.id === candidate._frameId)) { snap = candidate; break; }
  }
  if (!snap) return;

  // A step deletion is undone by putting the step back, not by the DOM alone.
  if (snap._removedStep && frames.length) {
    const { at, frame } = snap._removedStep;
    frames.splice(Math.min(at, frames.length), 0, frame);
  }

  const targetFrame = snap._frameId ? frames.findIndex(f => f.id === snap._frameId) : -1;
  if (targetFrame >= 0) currentFrame = targetFrame;

  S.objectsLayer.innerHTML = snap.objects;
  S.playersLayer.innerHTML = snap.players;
  // The snapshot may have been taken at a different angle, or none.
  if (window.__retiltPlayers) window.__retiltPlayers();
  S.playerCounts.a = snap.playerCounts.a;
  S.playerCounts.b = snap.playerCounts.b;
  S.playerCounts.joker = snap.playerCounts.joker || 0;
  S.setObjectCounter(snap.objectCounter);

  // Restore animation frame elementIds if saved (from animation-mode delete)
  if (snap._frameIds && frames.length === snap._frameIds.length) {
    snap._frameIds.forEach((ids, i) => { frames[i].elementIds = ids; });
  }

  // Re-attach event listeners to all restored elements
  S.objectsLayer.querySelectorAll('[data-type]').forEach(g => {
    const isFreeNz = g.dataset.type === 'net-zone' && g.dataset.freeZone === 'true';
    if (g.dataset.type !== 'link' && (g.dataset.type !== 'net-zone' || isFreeNz)) makeDraggable(g);
    if (g.dataset.type === 'marker') updateMarkerRim(g);
    g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
    // Shadow zones: dblclick to edit label
    if (g.dataset.type?.startsWith('shadow')) {
      g.addEventListener('dblclick', e => {
        e.stopPropagation(); select(g);
        setTimeout(() => { const inp = document.getElementById('zone-label-input'); if (inp) { inp.focus(); inp.select(); } }, 50);
      });
    }
    // Net-zone: mousedown selects group + starts drag
    if (g.dataset.type === 'net-zone') {
      g.addEventListener('mousedown', e => {
        if (S.tool !== 'select') return;
        e.stopPropagation(); e.preventDefault();
        const pids = g.dataset.players.split(',').filter(Boolean);
        let first = true;
        for (const pid of pids) {
          const pEl = document.getElementById(pid);
          if (!pEl) continue;
          if (first) { select(pEl, { additive: false }); first = false; }
          else select(pEl, { additive: true });
        }
        const p1 = document.getElementById(pids[0]);
        if (p1) {
          p1.dispatchEvent(new MouseEvent('mousedown', {
            bubbles: false, clientX: e.clientX, clientY: e.clientY,
            ctrlKey: e.ctrlKey, metaKey: e.metaKey
          }));
        }
      });
    }
  });
  S.playersLayer.querySelectorAll('[data-type]').forEach(g => {
    makeDraggable(g);
    g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
    if (g.dataset.type === 'textbox') {
      g.addEventListener('dblclick', e => {
        e.stopPropagation();
        // Trigger inline edit via import
        try { import('./elements.js').then(m => m.openTextBoxEditFn?.(g)); } catch(err) {}
      });
    }
    if (g.dataset.type === 'headline') {
      g.addEventListener('dblclick', e => {
        e.stopPropagation();
        openHeadlineEdit(g, e);
      });
    }
    if (g.dataset.type === 'tag') {
      g.addEventListener('dblclick', e => {
        e.stopPropagation();
        openTagEdit(g, e);
      });
    }
  });
  // Refresh link positions after restoring
  updateAllLinks();
  if (frames.length > 0) {
    // The restored DOM is now the truth for this step, so write it back into
    // the frame. Re-applying the stored frame here (what this used to do)
    // immediately reinstated the very positions the coach was undoing, which
    // made Undo a no-op for anyone using animation steps.
    saveCurrentToFrame();
    renderStepBar();
    drawTrails();
  }
}
window.undo = undo;

// ─── Layer Order ────────────────────────────────────────────────────────────
// SVG renders in document order. objects-layer comes first, then players-layer.
// We treat them as one unified list: [...objects-layer children, ...players-layer children]
// "Forward" moves toward end of players-layer (visually on top).
// "Backward" moves toward start of objects-layer (visually behind).

function getAllOrdered() {
  return [
    ...Array.from(S.objectsLayer.children),
    ...Array.from(S.playersLayer.children)
  ];
}

function layerBringToFront() {
  if (!S.selectedEl) return;
  S.pushUndo();
  S.playersLayer.appendChild(S.selectedEl);
  trackElementEdited(S.selectedEl.dataset.type, 'layer_to_front');
}

function layerBringForward() {
  if (!S.selectedEl) return;
  const all = getAllOrdered();
  const idx = all.indexOf(S.selectedEl);
  if (idx === all.length - 1) return; // already at front
  S.pushUndo();
  const next = all[idx + 1];
  const nextParent = next.parentNode;
  // Insert selected element after next (= before next's next sibling)
  if (next.nextElementSibling) {
    nextParent.insertBefore(S.selectedEl, next.nextElementSibling);
  } else {
    nextParent.appendChild(S.selectedEl);
  }
  trackElementEdited(S.selectedEl.dataset.type, 'layer_forward');
}

function layerSendBackward() {
  if (!S.selectedEl) return;
  const all = getAllOrdered();
  const idx = all.indexOf(S.selectedEl);
  if (idx === 0) return; // already at back
  S.pushUndo();
  const prev = all[idx - 1];
  const prevParent = prev.parentNode;
  prevParent.insertBefore(S.selectedEl, prev);
  trackElementEdited(S.selectedEl.dataset.type, 'layer_backward');
}

function layerSendToBack() {
  if (!S.selectedEl) return;
  S.pushUndo();
  S.objectsLayer.insertBefore(S.selectedEl, S.objectsLayer.firstChild);
  trackElementEdited(S.selectedEl.dataset.type, 'layer_to_back');
}

window.layerBringToFront = layerBringToFront;
window.layerBringForward = layerBringForward;
window.layerSendBackward = layerSendBackward;
window.layerSendToBack = layerSendToBack;

// ─── Drill Library participation ────────────────────────────────────────────
// The account switch. Its value is cached here because the per-drill
// checkbox needs it as a default every time a drill is opened, and that must
// not be a network round trip each time.
let _libraryOptOut = false;
window.__libraryOptOut = () => _libraryOptOut;

async function loadLibraryPreference(user) {
  const row = document.getElementById('app-menu-settings');
  const divider = document.getElementById('app-menu-library-divider');
  const show = !!user;
  if (row) row.style.display = show ? '' : 'none';
  if (divider) divider.style.display = show ? '' : 'none';
  if (!show) return;
  _libraryOptOut = await getLibraryOptOut(user.uid);
  const cb = document.getElementById('library-share-toggle');
  if (cb) cb.checked = !_libraryOptOut;   // the switch reads "share", the flag stores "opt out"
}

// ─── Settings panel ─────────────────────────────────────────────────────────
// Which groups a coach left open, so the panel reopens the way they left it.
const SETTINGS_OPEN_KEY = 'tactica_settings_open_v1';

window.toggleSettingsGroup = function (head) {
  const group = head.closest('.settings-group');
  if (!group) return;
  const collapsed = group.dataset.collapsed === '1';
  group.dataset.collapsed = collapsed ? '' : '1';
  head.setAttribute('aria-expanded', String(collapsed));
  try {
    const state = JSON.parse(localStorage.getItem(SETTINGS_OPEN_KEY) || '{}');
    state[group.dataset.group] = collapsed;   // now open if it was collapsed
    localStorage.setItem(SETTINGS_OPEN_KEY, JSON.stringify(state));
  } catch (e) {}
};

/* Settings is the second level of the account menu, not a dialog of its own.
   You press Settings in the menu and the panel unfolds beside the row you
   pressed, which is what the chevron on that row has been promising. It is
   anchored to the BUTTON rather than to the menu, because the menu is a
   dropdown on the rail and a drawer in the floating bar, and the button is
   in both.

   The backdrop stops taking clicks while it is anchored, so the menu behind
   stays live: you can walk down the list with the panel open, the way a tree
   lets you. A click anywhere else closes it, handled below.

   Too narrow for a second column, or no button to hang off, and it is the
   centred card it always was. */
function anchorSettingsCard() {
  const modal = document.getElementById('settings-modal');
  const card = modal && modal.querySelector('.settings-card');
  const btn = document.getElementById('app-menu-settings');
  if (!modal || !card) return;
  const room = window.innerWidth >= 900 && btn && btn.offsetParent !== null;
  if (!room) {
    modal.classList.remove('is-anchored');
    card.style.left = ''; card.style.top = '';
    modal.style.zIndex = '820';   // the markup's own value, for the centred card
    return;
  }
  modal.classList.add('is-anchored');
  /* Over the drawer, which sits at 1201 above its own scrim at 1200. At the
     centred 820 the scrim covered the panel: it took every click meant for
     the fields and greyed the card down with it. Still under the review
     modal at 1300, which should interrupt anything. */
  modal.style.zIndex = '1202';
  // Clear of the whole menu, not just the row, or the panel would sit on top
  // of the list it came out of.
  /* The drawer FIRST, and not as one of a list: the floating bar moves the
     old dropdown inside the drawer, so closest() with all three in one
     selector returns the inner one and the panel lands 3px over the drawer's
     own edge. The outermost container is the one to clear. */
  const host = btn.closest('.float-drawer')
            || btn.closest('.app-menu-dropdown, .app-menu-wrapper')
            || btn;
  const hostRect = host.getBoundingClientRect();
  const btnRect = btn.getBoundingClientRect();
  const cardW = card.offsetWidth || 520;
  const cardH = card.offsetHeight || 420;
  // Beside the menu, or on its other side when that would run off screen.
  let left = hostRect.right + 10;
  if (left + cardW > window.innerWidth - 12) left = Math.max(12, hostRect.left - cardW - 10);
  // Level with the row you pressed, then held inside the viewport.
  const top = Math.min(Math.max(12, btnRect.top - 12), Math.max(12, window.innerHeight - cardH - 12));
  card.style.left = Math.round(left) + 'px';
  card.style.top = Math.round(top) + 'px';
}

window.openSettings = function () {
  const modal = document.getElementById('settings-modal');
  if (!modal) return;
  // Restore collapse state; a group with no saved preference starts open,
  // because a settings panel that opens empty looks broken.
  let state = {};
  try { state = JSON.parse(localStorage.getItem(SETTINGS_OPEN_KEY) || '{}'); } catch (e) {}
  // Before the count below, which now reads which rows are on show.
  try { fillAccountSettings(); } catch (e) { console.warn('[settings] account rows', e); }
  modal.querySelectorAll('.settings-group').forEach(g => {
    const open = state[g.dataset.group] !== false;
    g.dataset.collapsed = open ? '' : '1';
    const head = g.querySelector('.settings-group-head');
    if (head) head.setAttribute('aria-expanded', String(open));
    // The count is derived, so a new row never needs the number updating.
    // Hidden rows are left out: a Google account sees one row in Account, and
    // a badge saying 3 would be counting rows that are not there.
    const n = [...g.querySelectorAll('.setting-row')].filter(r => r.style.display !== 'none').length;
    const badge = g.querySelector('.settings-group-count');
    if (badge) badge.textContent = String(n);
  });
  modal.style.display = 'flex';
  // After display, or the card has no height to position against.
  anchorSettingsCard();
  const trigger = document.getElementById('app-menu-settings');
  if (trigger) trigger.classList.add('is-open');
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_settings_opened', {}).catch(() => {});
};

window.closeSettings = function () {
  const modal = document.getElementById('settings-modal');
  if (modal) modal.style.display = 'none';
  const trigger = document.getElementById('app-menu-settings');
  if (trigger) trigger.classList.remove('is-open');
};

/* Anchored, the backdrop lets clicks through, so closing on an outside click
   is this rather than the e.target === modal test below, which only ever
   fires on the centred one. The trigger is excluded: its own handler runs,
   and closing here first would make pressing Settings again do nothing. */
document.addEventListener('mousedown', (e) => {
  const modal = document.getElementById('settings-modal');
  if (!modal || modal.style.display !== 'flex' || !modal.classList.contains('is-anchored')) return;
  const card = modal.querySelector('.settings-card');
  const trigger = document.getElementById('app-menu-settings');
  if (card && card.contains(e.target)) return;
  if (trigger && trigger.contains(e.target)) return;
  window.closeSettings();
});

window.addEventListener('resize', () => {
  const modal = document.getElementById('settings-modal');
  if (modal && modal.style.display === 'flex') anchorSettingsCard();
});

// ─── Settings · Account ─────────────────────────────────────────────────────
/* Name, email address and password, for the coach whose account it is.

   These three live here rather than in auth.js because every other module
   imports auth.js with a BARE specifier. Putting them there would mean either
   leaving them behind a ten minute cache with no way to fix them, or adding a
   ?v= that gives this file a second copy of the module that holds the signed
   in user. The Firebase calls below take the user object, not the auth
   singleton, so none of that is needed: app.js already has a cache buster and
   already has the user.

   sendPasswordReset is the exception and comes from auth.js, through the same
   bare specifier app.js already used, so it is the same instance. */
// How this coach signs in. A Google account has no password of ours to reset
// and no address of ours to change: both live in the Google account, so the
// two rows that would write to them are replaced by a line saying so.
function _signsInWithPassword(u) {
  return !!u && (u.providerData || []).some(p => p.providerId === 'password');
}

function _accountMsg(id, text, isError) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text || '';
  el.classList.toggle('is-err', !!isError);
  el.style.display = text ? '' : 'none';
}

// Firebase codes, said the way a coach would say them. Anything unmapped
// falls through to a sentence that at least does not blame them.
function _accountError(e) {
  const map = {
    'auth/wrong-password': t('settings.errWrongPassword', 'That password is not right.'),
    'auth/invalid-credential': t('settings.errWrongPassword', 'That password is not right.'),
    'auth/missing-password': t('settings.errNeedPassword', 'Enter your current password.'),
    'auth/invalid-email': t('settings.errBadEmail', 'That does not look like an email address.'),
    'auth/email-already-in-use': t('settings.errEmailTaken', 'Another account already uses that address.'),
    'auth/requires-recent-login': t('settings.errStale', 'For safety, sign out and back in, then try again.'),
    'auth/too-many-requests': t('settings.errTooMany', 'Too many attempts. Try again in a few minutes.'),
    'auth/network-request-failed': t('settings.errNetwork', 'Network error. Check your connection.'),
  };
  return map[e && e.code] || t('settings.errGeneric', 'That did not work. Please try again.');
}

// Fill the rows from the account, and show only the rows that account can use.
function fillAccountSettings() {
  const u = getCurrentUser();
  const group = document.querySelector('.settings-group[data-group="account"]');
  if (!group) return;
  // Signed out there is no account to show. Settings only opens for a signed
  // in coach today, so this is a guard rather than a state anyone reaches.
  group.style.display = u ? '' : 'none';
  if (!u) return;

  const nameInput = document.getElementById('account-name-input');
  if (nameInput) nameInput.value = u.displayName || '';
  const emailInput = document.getElementById('account-email-input');
  if (emailInput) emailInput.value = u.email || '';
  const pw = document.getElementById('account-email-password');
  if (pw) pw.value = '';

  const byPassword = _signsInWithPassword(u);
  const emailRow = document.getElementById('account-email-row');
  const passRow = document.getElementById('account-password-row');
  const note = document.getElementById('account-google-note');
  if (emailRow) emailRow.style.display = byPassword ? '' : 'none';
  if (passRow) passRow.style.display = byPassword ? '' : 'none';
  if (note) note.style.display = byPassword ? 'none' : '';

  ['account-name-msg', 'account-email-msg', 'account-password-msg'].forEach(id => _accountMsg(id, ''));
}

window.saveAccountName = async function () {
  const u = getCurrentUser();
  const input = document.getElementById('account-name-input');
  const btn = document.getElementById('account-name-btn');
  if (!u || !input) return;
  const name = input.value.trim();
  if (!name) { _accountMsg('account-name-msg', t('settings.errNeedName', 'Enter a name.'), true); return; }
  if (name === (u.displayName || '')) { _accountMsg('account-name-msg', ''); return; }

  if (btn) btn.disabled = true;
  _accountMsg('account-name-msg', '');
  try {
    await _fbUpdateProfile(u, { displayName: name });
    /* Mirrored onto the user doc straight away. logSession writes the same
       field at the start of every session, so this would right itself on the
       coach's next visit, but the admin and anything else reading the doc
       would show the old name until then. */
    try { await updateUserFields(u.uid, { displayName: name }); } catch (e) { console.warn('[account] name mirror failed', e); }
    try { logAction(u.uid, u.email, 'account_name_changed', {}).catch(() => {}); } catch (e) {}
    _accountMsg('account-name-msg', t('settings.nameSaved', 'Name saved.'));
  } catch (e) {
    _accountMsg('account-name-msg', _accountError(e), true);
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.saveAccountEmail = async function () {
  const u = getCurrentUser();
  const input = document.getElementById('account-email-input');
  const pwInput = document.getElementById('account-email-password');
  const btn = document.getElementById('account-email-btn');
  if (!u || !input) return;
  const email = input.value.trim();
  const password = pwInput ? pwInput.value : '';
  if (!email) { _accountMsg('account-email-msg', t('settings.errNeedEmail', 'Enter an email address.'), true); return; }
  if (email.toLowerCase() === (u.email || '').toLowerCase()) { _accountMsg('account-email-msg', ''); return; }
  if (!password) { _accountMsg('account-email-msg', t('settings.errNeedPassword', 'Enter your current password.'), true); return; }

  if (btn) btn.disabled = true;
  _accountMsg('account-email-msg', '');
  try {
    /* Changing the address needs a recent sign in. Asking for the password in
       the row rather than waiting for auth/requires-recent-login and asking
       afterwards: the window is about five minutes, so almost every coach
       would hit the second step anyway, and the password is also what proves
       it is them at the keyboard. */
    await _fbReauth(u, _FbEmailAuthProvider.credential(u.email, password));
    await _fbVerifyBeforeUpdateEmail(u, email);
    if (pwInput) pwInput.value = '';
    try { logAction(u.uid, u.email, 'account_email_change_requested', {}).catch(() => {}); } catch (e) {}
    _accountMsg('account-email-msg', tf('settings.emailLinkSent', { email }, 'Check {email} and open the link to finish the change.'));
  } catch (e) {
    _accountMsg('account-email-msg', _accountError(e), true);
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.sendAccountPasswordReset = async function () {
  const u = getCurrentUser();
  const btn = document.getElementById('account-password-btn');
  if (!u || !u.email) return;
  if (btn) btn.disabled = true;
  _accountMsg('account-password-msg', '');
  const res = await sendPasswordReset(u.email);
  if (res && res.success) {
    try { logAction(u.uid, u.email, 'account_password_reset_sent', {}).catch(() => {}); } catch (e) {}
    _accountMsg('account-password-msg', tf('settings.resetSent', { email: u.email }, 'Reset link sent to {email}.'));
  } else {
    _accountMsg('account-password-msg', (res && res.error) || t('settings.errGeneric', 'That did not work. Please try again.'), true);
  }
  if (btn) btn.disabled = false;
};

document.addEventListener('click', (e) => {
  const modal = document.getElementById('settings-modal');
  if (modal && e.target === modal) window.closeSettings();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const modal = document.getElementById('settings-modal');
  if (modal && modal.style.display === 'flex') window.closeSettings();
});

window.setLibraryShareAccount = async function (share) {
  const u = getCurrentUser();
  if (!u) return;
  _libraryOptOut = !share;
  try {
    await setLibraryOptOut(u.uid, !share);
    showNotification(share
      ? 'Your drills can appear in the Drill Library.'
      : 'Your drills are out of the Drill Library. Drills other coaches already saved stay with them.',
      'success', 4500);
    logAction(u.uid, u.email, 'library_share_account', { share }).catch(() => {});
  } catch (e) {
    _libraryOptOut = share;   // put it back; the write did not land
    const cb = document.getElementById('library-share-toggle');
    if (cb) cb.checked = !_libraryOptOut;
    showNotification('Could not save that setting. Please try again.', 'error', 4000);
  }
};



// ─── Crop the pitch ─────────────────────────────────────────────────────────
// Drag a rectangle, then confirm it. The drag only PROPOSES the area: the
// rest of the pitch stays on screen, dimmed, with handles to adjust, until
// the coach says yes. Cropping is destructive to the view — everything
// outside vanishes — and a drag that ends a few pixels off should not be
// final.
//
// Confirm with Enter or the tick; cancel with Escape or the cross.
//
// Capture-phase listeners take the pointer while this is running: the select
// tool's marquee and every placement handler live on the same SVG, and a
// drag meant to frame the final third must not also drop a player in it.
let _cropping = false;
let _cropStart = null;
let _cropSel = null;        // {x,y,w,h} once proposed
let _cropLayer = null;      // <g> holding the dim, the rect and the handles
let _cropDragging = null;   // 'new' | 'move' | handle name

const CROP_MIN = 40;
const HANDLES = [
  ['nw', 0, 0], ['n', 0.5, 0], ['ne', 1, 0],
  ['w', 0, 0.5],               ['e', 1, 0.5],
  ['sw', 0, 1], ['s', 0.5, 1], ['se', 1, 1],
];

function cropPoint(e) {
  const p = S.getSVGPoint(e);
  const vb = S.svg.viewBox.baseVal;
  return {
    x: Math.max(vb.x, Math.min(p.x, vb.x + vb.width)),
    y: Math.max(vb.y, Math.min(p.y, vb.y + vb.height)),
  };
}

function drawCropOverlay() {
  // Remove by class, not just the tracked node: this redraws on every
  // mousemove, and one missed reference leaves a stack of overlays behind
  // that each add their own handles.
  S.svg.querySelectorAll('.crop-overlay').forEach(n => n.remove());
  _cropLayer = null;
  if (!_cropSel) return;

  const vb = S.svg.viewBox.baseVal;
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('class', 'crop-overlay');

  // Dim everything outside the selection with four rects rather than a mask:
  // the rest of the pitch stays readable, which is the point of confirming.
  const { x, y, w, h } = _cropSel;
  [[vb.x, vb.y, vb.width, y - vb.y],
   [vb.x, y + h, vb.width, vb.y + vb.height - (y + h)],
   [vb.x, y, x - vb.x, h],
   [x + w, y, vb.x + vb.width - (x + w), h]].forEach(([rx, ry, rw, rh]) => {
    if (rw <= 0 || rh <= 0) return;
    const r = document.createElementNS(ns, 'rect');
    r.setAttribute('x', rx); r.setAttribute('y', ry);
    r.setAttribute('width', rw); r.setAttribute('height', rh);
    r.setAttribute('fill', 'rgba(5,9,7,0.62)');
    r.setAttribute('pointer-events', 'none');
    g.appendChild(r);
  });

  const box = document.createElementNS(ns, 'rect');
  box.setAttribute('x', x); box.setAttribute('y', y);
  box.setAttribute('width', w); box.setAttribute('height', h);
  box.setAttribute('fill', 'transparent');
  box.setAttribute('stroke', '#34D399');
  box.setAttribute('stroke-width', '2');
  box.setAttribute('data-crop-move', '1');
  box.setAttribute('style', 'cursor:move');
  g.appendChild(box);

  const hs = Math.max(7, Math.min(w, h) * 0.04);
  HANDLES.forEach(([name, fx, fy]) => {
    const r = document.createElementNS(ns, 'rect');
    r.setAttribute('x', x + w * fx - hs / 2);
    r.setAttribute('y', y + h * fy - hs / 2);
    r.setAttribute('width', hs); r.setAttribute('height', hs);
    r.setAttribute('fill', '#34D399');
    r.setAttribute('stroke', '#0d1a12');
    r.setAttribute('stroke-width', '1');
    r.setAttribute('data-crop-handle', name);
    const cur = /^(nw|se)$/.test(name) ? 'nwse-resize'
              : /^(ne|sw)$/.test(name) ? 'nesw-resize'
              : /^(n|s)$/.test(name) ? 'ns-resize' : 'ew-resize';
    r.setAttribute('style', 'cursor:' + cur);
    g.appendChild(r);
  });

  _cropLayer = g;
  S.svg.appendChild(g);
  positionCropBar();
}

// The confirm/cancel pair, in HTML above the pitch so it stays legible at
// any zoom rather than scaling with the board.
function positionCropBar() {
  let bar = document.getElementById('crop-confirm-bar');
  if (!_cropSel) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'crop-confirm-bar';
    bar.className = 'crop-confirm-bar';
    bar.innerHTML =
      '<span class="crop-bar-hint">Adjust the area, then</span>' +
      '<button type="button" class="crop-bar-btn crop-bar-ok" title="Apply crop (Enter)">' +
        '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.5 3.5L13 4.5"/></svg> Crop</button>' +
      '<button type="button" class="crop-bar-btn crop-bar-cancel" title="Cancel (Esc)">' +
        '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>';
    bar.querySelector('.crop-bar-ok').onclick = confirmCrop;
    bar.querySelector('.crop-bar-cancel').onclick = exitCropMode;
    (document.getElementById('pitch-container') || document.body).appendChild(bar);
  }
  const vb = S.svg.viewBox.baseVal;
  // clientWidth, not getBoundingClientRect: the bar is positioned inside
  // #pitch-container, so it wants LAYOUT px per unit — the rect has the zoom
  // (and, in the 3D view, the perspective) already baked in and would place
  // the bar further out the more you zoom.
  const scale = S.svg.clientWidth / vb.width;
  const left = (_cropSel.x - vb.x + _cropSel.w / 2) * scale;
  const top = (_cropSel.y - vb.y) * scale;
  bar.style.left = left + 'px';
  bar.style.top = Math.max(6, top - 46) + 'px';
}

function clampSel(sel) {
  const vb = S.svg.viewBox.baseVal;
  let { x, y, w, h } = sel;
  w = Math.max(CROP_MIN, w); h = Math.max(CROP_MIN, h);
  x = Math.max(vb.x, Math.min(x, vb.x + vb.width - w));
  y = Math.max(vb.y, Math.min(y, vb.y + vb.height - h));
  return { x, y, w, h };
}

function cropDown(e) {
  if (!_cropping) return;
  e.preventDefault(); e.stopPropagation();
  const handle = e.target.getAttribute && e.target.getAttribute('data-crop-handle');
  const onBox = e.target.getAttribute && e.target.getAttribute('data-crop-move');
  _cropStart = cropPoint(e);
  if (handle) { _cropDragging = handle; _cropStart.sel = { ..._cropSel }; return; }
  if (onBox)  { _cropDragging = 'move'; _cropStart.sel = { ..._cropSel }; return; }
  _cropDragging = 'new';
  _cropSel = null;
  drawCropOverlay();
}

function cropMove(e) {
  if (!_cropping || !_cropStart || !_cropDragging) return;
  e.preventDefault(); e.stopPropagation();
  const p = cropPoint(e);

  if (_cropDragging === 'new') {
    _cropSel = {
      x: Math.min(_cropStart.x, p.x), y: Math.min(_cropStart.y, p.y),
      w: Math.abs(p.x - _cropStart.x), h: Math.abs(p.y - _cropStart.y),
    };
  } else if (_cropDragging === 'move') {
    const s0 = _cropStart.sel;
    _cropSel = clampSel({ x: s0.x + (p.x - _cropStart.x), y: s0.y + (p.y - _cropStart.y), w: s0.w, h: s0.h });
  } else {
    const s0 = _cropStart.sel;
    let { x, y, w, h } = s0;
    const n = _cropDragging;
    if (n.includes('w')) { const nx = Math.min(p.x, x + w - CROP_MIN); w += x - nx; x = nx; }
    if (n.includes('e')) { w = Math.max(CROP_MIN, p.x - x); }
    if (n.includes('n')) { const ny = Math.min(p.y, y + h - CROP_MIN); h += y - ny; y = ny; }
    if (n.includes('s')) { h = Math.max(CROP_MIN, p.y - y); }
    _cropSel = clampSel({ x, y, w, h });
  }
  drawCropOverlay();
}

function cropUp(e) {
  if (!_cropping || !_cropDragging) return;
  e.preventDefault(); e.stopPropagation();
  const wasNew = _cropDragging === 'new';
  _cropDragging = null; _cropStart = null;

  // A new selection that is too small is a mis-click, not a proposal.
  if (wasNew && _cropSel && (_cropSel.w < CROP_MIN || _cropSel.h < CROP_MIN)) {
    _cropSel = null;
    drawCropOverlay();
    showNotification('Drag a larger area to crop.', 'info', 2500);
    return;
  }
  drawCropOverlay();
}

async function confirmCrop() {
  if (!_cropSel) return;
  const sel = { ..._cropSel };
  const vb = S.svg.viewBox.baseVal;
  const areaPct = Math.round((sel.w * sel.h) / (vb.width * vb.height) * 100);
  exitCropMode();
  S.pushUndo();
  const { setPitchCrop } = await import('./pitch.js');
  setPitchCrop({ x: Math.round(sel.x), y: Math.round(sel.y), w: Math.round(sel.w), h: Math.round(sel.h) });
  maybeSendPitchSnapshot({ force: true });
  const u = getCurrentUser();
  if (u) {
    logAction(u.uid, u.email, 'feature_pitch_crop', {
      layout: S.currentPitchLayout,
      w: Math.round(sel.w), h: Math.round(sel.h), areaPct,
    }).catch(() => {});
  }
  showNotification('Pitch cropped — Reset crop in the Pitch tab to undo.', 'success', 3500);
}

function enterCropMode() {
  if (_cropping) return;
  _cropping = true;
  _cropSel = null;
  document.body.classList.add('cropping-pitch');
  deselect();
  S.svg.addEventListener('mousedown', cropDown, true);
  S.svg.addEventListener('mousemove', cropMove, true);
  S.svg.addEventListener('mouseup', cropUp, true);
  document.addEventListener('keydown', cropKeys, true);
  showNotification('Drag the area to keep, adjust it, then press Enter.', 'info', 4500);
}

function exitCropMode() {
  if (!_cropping) return;
  _cropping = false;
  _cropSel = null; _cropStart = null; _cropDragging = null;
  document.body.classList.remove('cropping-pitch');
  S.svg.removeEventListener('mousedown', cropDown, true);
  S.svg.removeEventListener('mousemove', cropMove, true);
  S.svg.removeEventListener('mouseup', cropUp, true);
  document.removeEventListener('keydown', cropKeys, true);
  if (_cropLayer) { _cropLayer.remove(); _cropLayer = null; }
  const bar = document.getElementById('crop-confirm-bar');
  if (bar) bar.remove();
}

function cropKeys(e) {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); exitCropMode(); return; }
  if (e.key === 'Enter' && _cropSel) { e.preventDefault(); e.stopPropagation(); confirmCrop(); }
}

window.togglePitchCrop = async function () {
  const { clearPitchCrop } = await import('./pitch.js');
  if (S.pitchCrop) {
    S.pushUndo();
    clearPitchCrop();
    maybeSendPitchSnapshot({ force: true });
    const u = getCurrentUser();
    if (u) logAction(u.uid, u.email, 'feature_pitch_crop_reset', {}).catch(() => {});
    return;
  }
  enterCropMode();
};



// ─── Lock in place ──────────────────────────────────────────────────────────
// A zone is the case that needs this. It is a big translucent shape and it
// catches every click inside its bounds, so dropping players "on" a rondo
// square kept grabbing the square instead, and clicking the pitch to deselect
// landed on the zone and re-selected it. Locking makes the element
// click-through: it still draws, it just stops answering the mouse.
//
// This generalises what setLogoLocked already did for logos. Inline
// pointer-events round-trip through the innerHTML save/load, so a locked
// element is still locked after a reload.
function _lockableParts(el) {
  // Everything that can receive a click: the shape, its hit area, label text.
  return el.querySelectorAll('rect, ellipse, circle, path, polygon, polyline, text, image, foreignObject, .image-hit, .zone-hit');
}

function setElementLocked(el, on) {
  if (!el) return;
  el.dataset.locked = on ? '1' : '';
  const pe = on ? 'none' : '';
  el.style.pointerEvents = pe;
  _lockableParts(el).forEach(n => { n.style.pointerEvents = pe; });
}
window.setElementLocked = setElementLocked;

function lockedElements() {
  if (!S.svg) return [];
  return [...S.svg.querySelectorAll('[data-locked="1"]')];
}

// The bar is the only route back, so it has to reflect reality after undo,
// redo, load and delete — not just after a click on the lock button.
function refreshLockedBar() {
  const bar = document.getElementById('locked-bar');
  if (!bar) return;
  const n = lockedElements().length;
  bar.style.display = n ? 'flex' : 'none';
  const txt = document.getElementById('locked-bar-text');
  if (txt) txt.textContent = n === 1 ? '1 element locked' : n + ' elements locked';
}
window.refreshLockedBar = refreshLockedBar;

window.syncLockButton = function(el) {
  const btn = document.getElementById('lock-inline-btn');
  if (!btn) return;
  const on = !!el && el.dataset.locked === '1';
  btn.classList.toggle('is-on', on);
  btn.dataset.tip = on ? 'Unlock' : 'Lock in place';
  refreshLockedBar();
};

window.toggleSelectedLock = function() {
  const el = S.selectedEl;
  if (!el) return;
  S.pushUndo();
  const now = el.dataset.locked !== '1';
  setElementLocked(el, now);
  if (now) {
    // It can no longer be clicked, so holding it selected would be a trap.
    deselect();
    showNotification('Locked — click-through. Use Unlock all in the Selection tab.', 'info', 3200);
  }
  refreshLockedBar();
  maybeSendPitchSnapshot();
};

window.unlockAllElements = function() {
  const locked = lockedElements();
  if (!locked.length) return;
  S.pushUndo();
  locked.forEach(el => setElementLocked(el, false));
  refreshLockedBar();
  maybeSendPitchSnapshot();
};



// ─── Systematized Post-Insert Selection ─────────────────────────────────────
// After any element is inserted, we want to:
//   1) Switch to the select tool
//   2) Select the new element (which shows its properties panel + Selection tab)
//
// For drag-based insertions (arrow, freeform zone), a stray 'click' event
// follows the mouseup on the SVG canvas, which the click handler at line ~1684
// interprets as a click on empty pitch and calls deselect() — instantly hiding
// the properties panel we just opened. Setting S.dragMoved(true) makes that
// handler bail out (it already has `if (S.dragMoved) return;`).
function finishInsert(el, opts = {}) {
  if (!el) return;
  if (opts.dragBased) {
    S.setDragMoved(true);
    setTimeout(() => S.setDragMoved(false), 0);
  }
  // keepTool: the coach stays in the tool they placed with. Team players and
  // markers have always worked this way; the rest dropped back to the arrow
  // after a single cone, so laying out a drill meant re-arming the same tool
  // between every element — and watching the bar's accent jump back to Select
  // each time, which read as the app undoing their choice.
  if (opts.keepTool) return;
  setTool('select');
  select(el);
}

// Log an element insertion to both analytics layers (GA + Firestore, the one
// the admin reads). The click handler logs placed elements centrally, but
// drag/multi-click-drawn elements (arrow, freeform) never pass through it, so
// they log here. Firing this also bumps the 3-interaction "analysis started"
// threshold — correct: drawing an element is real engagement.
function _logElementInserted(elType) {
  trackElementInserted(elType);
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'element_inserted', { element: elType }).catch(() => {});
}

// ─── Expose to inline HTML handlers ──────────────────────────────────────────
// (These bridge the onclick="" attributes in the HTML to the module functions)
// Wrap setTool to clean up freeform preview when switching tools
const _baseSetTool = setTool;
window.setTool = function(t) {
  // Add-Player tool: crosshair + guidance banner while active, cleared on exit
  // Leaving the freeform tool: COMMIT a shape that already has enough points
  // instead of discarding it. Finishing via the Done banner or a tool switch
  // used to silently lose the drawing — the same trap the Unit tool had.
  if (S.tool === 'freeform' && t !== 'freeform') {
    if (freeformPts.length >= 3) closeFreeform({ keepTool: true });
    freeformPts = [];
    if (freeformPreview) { freeformPreview.remove(); freeformPreview = null; }
    const dotsG = document.getElementById('freeform-dots');
    if (dotsG) dotsG.remove();
  }
  // Clean up link tool state if leaving link mode
  if (S.tool === 'link' && t !== 'link') {
    _linkStartPlayer = null;
    clearLinkHighlight();
  }
  // Clean up pair tool state if leaving pair mode
  if (S.tool === 'pair' && t !== 'pair') {
    _pairStartPlayer = null;
    _pairStartPos = null;
    _hidePairStartDot();
    clearLinkHighlight();
  }
  // Clean up marker chain state if leaving marker mode
  if (S.tool === 'marker' && t !== 'marker') {
    _lastChainMarker = null;
  }
  // Clean up image placement state if leaving image mode
  if (S.tool === 'image' && t !== 'image') {
    _pendingImagePoint = null;
  }
  // Leaving the Unit tool: a draft with 3+ anchors is finished work — commit
  // it as a unit instead of silently discarding circles the coach just placed.
  // (Below 3 anchors there is no valid polygon; discard as before.)
  if (S.tool === 'net-zone' && t !== 'net-zone') {
    if (_netZonePlayers.length >= 3) closeNetZone();
    else cancelNetZone();
  }
  _baseSetTool(t);

  // Placement tools get a crosshair — never the grab/hand, which means "drag",
  // not "insert here". These tools have no CSS cursor rule of their own, so in
  // Image Analysis they'd otherwise inherit the pan-hand from #pitch-wrap.
  const _CROSSHAIR_TOOLS = new Set(['detect-player', 'mark-player', 'headline', 'tag', 'vision', 'link', 'pair']);
  // Zoom gets a lens-shaped cursor instead of the pan hand, so it's obvious
  // you're about to drop a magnifier rather than drag the photo around.
  // Dark halo under a white stroke keeps it legible on any part of a photo.
  const _ZOOM_CURSOR =
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='28'%3E" +
    "%3Cg fill='none' stroke='%23000' stroke-opacity='0.55' stroke-width='4'%3E" +
    "%3Ccircle cx='12' cy='12' r='7'/%3E%3Cline x1='17.2' y1='17.2' x2='24' y2='24'/%3E%3C/g%3E" +
    "%3Cg fill='none' stroke='%23fff' stroke-width='2'%3E" +
    "%3Ccircle cx='12' cy='12' r='7'/%3E%3Cline x1='17.2' y1='17.2' x2='24' y2='24'/%3E%3C/g%3E" +
    "%3Cg stroke='%23d8ff3c' stroke-width='1.6' stroke-linecap='round'%3E" +
    "%3Cline x1='8.5' y1='12' x2='15.5' y2='12'/%3E%3Cline x1='12' y1='8.5' x2='12' y2='15.5'/%3E%3C/g%3E" +
    "%3C/svg%3E\") 12 12, crosshair";
  S.svg.style.cursor = t === 'zoom' ? _ZOOM_CURSOR
    : (_CROSSHAIR_TOOLS.has(t) ? 'crosshair' : '');

  // "Done" banner for the continuous Image-Analysis tools.
  const doneLabel = (S.appMode === 'image') ? _DONE_TOOL_LABELS[t] : null;
  if (doneLabel) _showToolDoneBanner(doneLabel, { noButton: _NO_DONE_BUTTON.has(t) }); else _hideToolDoneBanner();

  // ── Show element properties panel when a tool is selected ──────────────
  // Maps tool names to their panel section + hint text so the user can
  // pre-configure settings before placing the element on the pitch.
  const _toolPanelMap = {
    'shadow-rect':  { panel: 'zone-edit-section',      label: 'Zone',          hint: 'Click on the pitch to place' },
    'freeform':     { panel: 'zone-edit-section',      label: 'Free Zone',     hint: 'Click to drop points, then the first one again to close' },
    'shadow-circle':{ panel: 'zone-edit-section',      label: 'Zone',          hint: 'Click on the pitch to place' },
    'spotlight':    { panel: 'spotlight-edit-section',  label: 'Highlight',     hint: 'Click on the pitch to place' },
    'vision':       { panel: 'vision-edit-section',     label: 'Vision',        hint: 'Click on the pitch to place' },
    'arrow':        { panel: 'arrow-edit-section',      label: 'Arrow',         hint: 'Click and drag to draw' },
    'textbox':      { panel: 'textbox-edit-section',    label: 'Text',          hint: 'Click on the pitch to place' },
    'headline':     { panel: 'headline-edit-section',   label: 'Headline',      hint: 'Click on the pitch to place' },
    'tag':          { panel: 'tag-edit-section',        label: 'Callout',       hint: 'Click on the pitch to place' },
    'marker':       { panel: 'marker-edit-section',     label: 'Marker',        hint: 'Click on the pitch to place' },
    'referee':      { panel: 'referee-edit-section',    label: 'Referee',       hint: 'Click on the pitch to place' },
    // Hint-only entries: switch to Selection tab + show hint, but no dedicated panel
    // (these elements have no settable defaults pre-placement)
    'player-joker': { panel: null, label: 'Joker', hint: 'Click on the pitch to place' },
    'ball':         { panel: 'ball-edit-section',       label: 'Ball',          hint: 'Click on the pitch to place' },
    'cone':         { panel: null, label: 'Cone',  hint: 'Click on the pitch to place' },
    'image':        { panel: null, label: 'Image', hint: 'Click on the pitch — a file picker will open' },
    'mark-player':  { panel: 'marker-edit-section', label: 'Marker', hint: 'Click a player to drop a circle' },
    'detect-player':{ panel: null, label: 'Detect Player', hint: 'Click each player the detector missed — no marker is placed' },
    'net-zone':     null, // handled separately below
    'link':         null,
    'pair':         null,
  };

  const toolPanel = _toolPanelMap[t];
  if (toolPanel) {
    switchTab('element');
    // Hide all edit sections first
    document.querySelectorAll('.panel-section[id$="-edit-section"]').forEach(s => s.style.display = 'none');
    document.getElementById('del-section').style.display = 'none';
    document.getElementById('layer-controls-inline').style.display = 'none';
  { const c = document.getElementById('layer-controls-caption'); if (c) c.style.display = 'none'; }
    document.getElementById('size-section').style.display = 'none';
    document.getElementById('rotation-section').style.display = 'none';
    // Show the relevant panel (if one is defined)
    if (toolPanel.panel) {
      const sec = document.getElementById(toolPanel.panel);
      if (sec) sec.style.display = '';
    }
    S.selInfo.innerHTML = `<strong>${toolPanel.label}</strong><br><span style="font-size:10px;color:var(--text-muted)">${toolPanel.hint}</span>`;
    // Reflect the current default variant as the active card
    if (t === 'vision') {
      const v = S.visionType || 'pointed';
      document.querySelectorAll('#vision-edit-section .shape-card[data-vstyle]').forEach(c =>
        c.classList.toggle('active', c.dataset.vstyle === v));
    } else if (t === 'arrow') {
      const a = S.arrowType || 'run';
      document.querySelectorAll('#arrow-edit-section .shape-card[data-atype]').forEach(c =>
        c.classList.toggle('active', c.dataset.atype === a));
    }
  } else if (t === 'net-zone') {
    switchTab('element');
    _showNetZoneHint();
  } else if (t === 'link') {
    switchTab('element');
    S.selInfo.innerHTML = '<strong>Connect</strong><br><span style="font-size:10px;color:var(--text-muted)">Click a player, then click another to connect them.</span>';
  } else if (t === 'pair') {
    switchTab('element');
    S.selInfo.innerHTML = '<strong>Pair</strong><br><span style="font-size:10px;color:var(--text-muted)">Click a player, then click another to pair them.</span>';
  }
};
// Legacy aliases (kept for backward compat; panel Type cards are the primary path now)
window.setArrowType = setArrowType;
window.setVisionType = S.setVisionType;
window.selectTeamContext = selectTeamContext;
window.trackToolActivated = trackToolActivated;
window.applyKit = function(el) {
  applyKit(el);
  const teamName = el.dataset.trackName || el.getAttribute('title') || el.querySelector('.kit-label')?.textContent || 'unknown';
  const isNational = !!el.closest('#kit-grid-national');
  const action = isNational ? 'feature_national_team' : 'feature_club_team';
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, action, { team: teamName }).catch(() => {});
  if (typeof window.gtag === 'function') window.gtag('event', action, { team_name: teamName, tool_name: 'tactica' });
};
window.applyColor = function(swatchEl) {
  applyColor(swatchEl);
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_custom_color', { color: swatchEl.dataset.color }).catch(() => {});
};
// ─── Bulk Player Appearance ──────────────────────────────────────────────────
window.applyBulkPlayerSize = function(val) {
  const scale = (val / 100).toFixed(2);
  document.getElementById('bulk-size-val').textContent = (scale / 0.8).toFixed(2) + 'x';
  const team = S.teamContext;
  S.playersLayer.querySelectorAll('[data-type="player"]').forEach(g => {
    if (g.dataset.team === team) {
      g.dataset.scale = scale;
      applyTransform(g);
    }
  });
};

window.applyBulkPlayerBorder = function(swatchEl) {
  const color = swatchEl.dataset.color;
  const team = S.teamContext;
  S.playersLayer.querySelectorAll('[data-type="player"]').forEach(g => {
    if (g.dataset.team === team) {
      const circ = g.querySelector('circle:not(.hit-area):not(.player-arm):not(.player-shadow)');
      if (!circ) return;
      if (color === 'none') {
        circ.setAttribute('stroke', 'transparent');
        circ.setAttribute('stroke-width', '0');
      } else {
        circ.setAttribute('stroke', color);
        circ.setAttribute('stroke-width', '2');
      }
      g.dataset.borderColor = color;
    }
  });
};

window.switchKitTab = function(tab, btn) {
  document.getElementById('kit-grid-clubs').style.display = tab === 'clubs' ? '' : 'none';
  document.getElementById('kit-grid-national').style.display = tab === 'national' ? '' : 'none';
  const search = document.getElementById('kit-search');
  const searchNat = document.getElementById('kit-search-national');
  if (search) search.style.display = tab === 'clubs' ? '' : 'none';
  if (searchNat) searchNat.style.display = tab === 'national' ? '' : 'none';
  document.querySelectorAll('.kit-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
};

// ─── Searchable Teams Database ──────────────────────────────────────────────
let _teamsDB = null;
let _popularNames = null;
let _popularOrder = null;

async function loadTeamsDB() {
  try {
    const resp = await fetch('/data/teams.json');
    const data = await resp.json();
    _teamsDB = data.clubs;
    _popularNames = new Set(data.popular);
    _popularOrder = data.popular; // preserve display order
    const byName = Object.fromEntries(_teamsDB.map(t => [t.name, t]));
    renderKitGrid(_popularOrder.map(n => byName[n]).filter(Boolean));
    // Show the club search input only if the Clubs tab is the active one
    // (National is now the default tab, so it should stay hidden until switched).
    const search = document.getElementById('kit-search');
    const clubsTabActive = document.querySelector('.kit-tab.active')?.getAttribute('onclick')?.includes("'clubs'");
    if (search) search.style.display = clubsTabActive ? '' : 'none';
  } catch (e) {
    console.warn('[teams] Failed to load teams.json:', e);
  }
}

function renderKitGrid(teams) {
  const grid = document.getElementById('kit-grid-clubs');
  if (!grid) return;
  grid.innerHTML = '';
  teams.forEach(t => {
    const btn = document.createElement('div');
    btn.className = 'kit-btn';
    btn.dataset.color = t.color;
    btn.dataset.gk = t.gk || '#ffd700';
    if (t.border) btn.dataset.border = t.border;
    if (t.svgPattern) btn.dataset.pattern = t.svgPattern;
    if (t.pattern) btn.dataset.kitPattern = t.pattern;
    if (t.stripe) btn.dataset.stripe = t.stripe;
    btn.dataset.trackName = t.name;
    btn.title = t.name;
    btn.onclick = function() { window.applyKit(this); };

    // Label (created early so previewClass path can style it)
    const label = document.createElement('div');
    label.className = 'kit-label';
    label.textContent = t.code;

    // Teams with special CSS preview classes (Arsenal, PSG, Boca, River)
    if (t.previewClass) {
      btn.classList.add(t.previewClass);
      // CSS handles background + label styling for these
      btn.appendChild(label);
      grid.appendChild(btn);
      return;
    }

    // Build background style
    let bg;
    if ((t.pattern === 'stripes' || t.pattern === 'stripes-rw') && t.stripe) {
      bg = `repeating-linear-gradient(90deg,${t.color} 0 5px,${t.stripe} 5px 10px)`;
    } else if (t.pattern === 'stripes-h' && t.stripe) {
      bg = `repeating-linear-gradient(0deg,${t.color} 0 5px,${t.stripe} 5px 10px)`;
    } else if (t.pattern === 'half' && t.stripe) {
      bg = `linear-gradient(90deg,${t.color} 50%,${t.stripe} 50%)`;
    } else if (t.pattern === 'sash' && t.stripe) {
      bg = `linear-gradient(135deg, ${t.color} 35%, ${t.stripe} 35%, ${t.stripe} 65%, ${t.color} 65%)`;
    } else {
      bg = t.color;
    }
    btn.style.background = bg;
    if (t.border && t.border !== 'none') btn.style.border = `2px solid ${t.border}`;

    // Label styling
    if (t.labelDark) label.style.color = '#000';
    // For striped kits with white stripes, add bg to label for readability
    if ((t.pattern === 'stripes' || t.pattern === 'stripes-rw') && t.stripe === '#ffffff') {
      label.style.color = t.labelColor || t.color;
      label.style.fontWeight = '700';
      label.style.background = 'rgba(255,255,255,0.85)';
      label.style.borderRadius = '2px';
      label.style.padding = '0 3px';
    }
    if ((t.pattern === 'stripes' || t.pattern === 'stripes-rw') && t.stripe === '#000000') {
      label.style.fontWeight = '700';
      if (t.labelDark) {
        // Dark text on a yellow/light kit gets lost on black stripes.
        // Add a kit-color pill behind the label so it always sits on a
        // solid swatch that contrasts with the text.
        label.style.background = t.color;
        label.style.borderRadius = '2px';
        label.style.padding = '0 3px';
      } else {
        label.style.textShadow = '0 0 3px rgba(0,0,0,0.7)';
      }
    }
    if (t.pattern === 'half' || t.pattern === 'sash') {
      label.style.fontWeight = '700';
      label.style.textShadow = '0 1px 2px rgba(0,0,0,0.6)';
    }
    btn.appendChild(label);
    grid.appendChild(btn);
  });
}

window.searchKits = function(query) {
  if (!_teamsDB) return;
  const q = query.trim().toLowerCase();
  if (!q) {
    // Show popular teams in curated order when search is empty
    const byName = Object.fromEntries(_teamsDB.map(t => [t.name, t]));
    renderKitGrid(_popularOrder.map(n => byName[n]).filter(Boolean));
    return;
  }
  // Search by name, code, or league
  const results = _teamsDB.filter(t =>
    t.name.toLowerCase().includes(q) ||
    t.code.toLowerCase().includes(q) ||
    t.league.toLowerCase().includes(q)
  );
  renderKitGrid(results.slice(0, 30)); // Cap at 30 results
};

window.searchNationalKits = function(query) {
  const grid = document.getElementById('kit-grid-national');
  if (!grid) return;
  const q = query.trim().toLowerCase();
  const buttons = grid.querySelectorAll('.kit-btn');

  if (!q) {
    // Show everything when search is empty
    buttons.forEach(b => b.style.display = '');
    return;
  }

  // Filter buttons by name or code
  buttons.forEach(btn => {
    const name = (btn.dataset.trackName || btn.title || '').toLowerCase();
    const code = (btn.querySelector('.kit-label')?.textContent || '').toLowerCase();
    const match = name.includes(q) || code.includes(q);
    btn.style.display = match ? '' : 'none';
  });
};

// Load teams DB on startup
loadTeamsDB();

// ─── Review Modal ────────────────────────────────────────────────────────────
// Called from onAuthChange after logSession resolves with real Firestore count.
let _currentSessionCount = 0;
function maybeShowReview(sessionCount, hasReviewed) {
  _currentSessionCount = sessionCount;
  const SESSIONS_BEFORE_PROMPT = 5;
  const SESSIONS_BETWEEN_PROMPTS = 10;
  const KEY_REVIEWED = 'tactica_reviewed';
  const KEY_SHOWN_AT = 'tactica_review_shown_at';

  // Server-side flag (cross-device): user has submitted a review on any device.
  if (hasReviewed) {
    // Sync local cache so subsequent sessions on this device take the fast path.
    localStorage.setItem(KEY_REVIEWED, '1');
    return;
  }

  // Local cache (fast path on the same device).
  if (localStorage.getItem(KEY_REVIEWED)) return;

  // Shown before (skip, dismiss, or just closed the tab)? Wait 10 more sessions.
  const shownAt = parseInt(localStorage.getItem(KEY_SHOWN_AT) || '0');
  if (shownAt > 0 && sessionCount < shownAt + SESSIONS_BETWEEN_PROMPTS) return;

  // Not enough sessions yet
  if (sessionCount < SESSIONS_BEFORE_PROMPT) return;

  // Mark as shown NOW — even if user closes the tab, we wait 10 sessions
  localStorage.setItem(KEY_SHOWN_AT, String(sessionCount));

  // Show review modal after a short delay
  setTimeout(() => {
    const modal = document.getElementById('review-modal');
    if (modal) {
      modal.style.display = 'flex';
      if (typeof window.gtag === 'function') window.gtag('event', 'review_modal_shown', { tool_name: 'tactica', sessions: sessionCount });
      const u = getCurrentUser();
      if (u) logAction(u.uid, u.email, 'review_modal_shown', { sessions: sessionCount }).catch(() => {});
    }
  }, 4000);
}

let _reviewRating = 0;

window.hoverReviewStar = function(n) {
  document.querySelectorAll('.review-star').forEach(s => {
    const v = parseInt(s.dataset.star);
    s.classList.toggle('hovered', v <= n);
  });
};

window.resetReviewStars = function() {
  document.querySelectorAll('.review-star').forEach(s => {
    s.classList.remove('hovered');
  });
};

window.selectReviewStar = function(n) {
  _reviewRating = n;
  document.querySelectorAll('.review-star').forEach(s => {
    const v = parseInt(s.dataset.star);
    s.classList.toggle('lit', v <= n);
  });
  // Tailor prompt based on rating
  const prompt = document.getElementById('review-prompt');
  const textarea = document.getElementById('review-text');
  if (n >= 4) {
    prompt.textContent = 'Glad you like it! What stands out most to you?';
    textarea.placeholder = 'e.g. "I use Táctica to prepare every match day — it saves me hours compared to drawing on paper..."';
  } else if (n === 3) {
    prompt.textContent = "We're getting there! What would make it a 5?";
    textarea.placeholder = 'What features or improvements would make the biggest difference for you?';
  } else {
    prompt.textContent = "We want to do better. What's not working?";
    textarea.placeholder = "Tell us what's frustrating — we read every review.";
  }
  // Show comment section
  document.getElementById('review-comment-section').style.display = 'block';
  document.querySelector('.review-skip').style.display = 'none';
  textarea.focus();
};

window.submitReview = async function() {
  if (!_reviewRating) return;
  const btn = document.getElementById('review-submit-btn');
  const status = document.getElementById('review-status');
  const text = document.getElementById('review-text').value.trim();

  btn.disabled = true;
  btn.textContent = 'Sending…';
  status.style.display = 'none';

  const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
  const userEmail = user ? user.email : 'anonymous';
  const userName = user ? (user.displayName || user.email) : 'anonymous';

  try {
    const formData = new FormData();
    formData.append('access_key', '315e7f89-890f-4b05-8b81-605325f4f8e4');
    formData.append('subject', `Táctica Review: ${'★'.repeat(_reviewRating)}${'☆'.repeat(5 - _reviewRating)} (${_reviewRating}/5)`);
    formData.append('from_name', 'Táctica Reviews');
    formData.append('email', userEmail);
    formData.append('message', [
      `Rating: ${'★'.repeat(_reviewRating)}${'☆'.repeat(5 - _reviewRating)} (${_reviewRating}/5)`,
      `User: ${userName} (${userEmail})`,
      `Sessions: ${_currentSessionCount || '?'}`,
      '',
      text ? `Review:\n${text}` : '(No written review)',
    ].join('\n'));

    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Accept': 'application/json' },
      body: formData,
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      localStorage.setItem('tactica_reviewed', '1');
      // Persist a server-side flag so the prompt is never shown again, even on
      // a different device/browser where localStorage is empty. Awaited so a
      // silent failure can't leave the user prompted again on another device.
      if (user) {
        try { await markUserReviewed(user.uid); }
        catch (e) { console.warn('Failed to persist review flag — may re-prompt on other devices:', e); }
      }
      if (typeof window.gtag === 'function') window.gtag('event', 'review_submitted', { tool_name: 'tactica', rating: _reviewRating, has_text: !!text });
      if (user) logAction(user.uid, user.email, 'review_submitted', { rating: _reviewRating, has_text: !!text, text: text || '' }).catch(() => {});
      status.textContent = 'Thanks for your review! 🙌';
      status.className = 'success';
      status.style.display = 'block';
      btn.textContent = 'Sent ✓';
      setTimeout(() => {
        document.getElementById('review-modal').style.display = 'none';
      }, 2000);
    } else {
      throw new Error(data.message || 'Failed to send');
    }
  } catch(e) {
    console.error('Review error:', e);
    status.textContent = 'Failed to send. Try again.';
    status.className = 'error';
    status.style.display = 'block';
    btn.textContent = 'Submit Review';
    btn.disabled = false;
  }
};

window.skipReview = function() {
  if (typeof window.gtag === 'function') window.gtag('event', 'review_modal_closed', { tool_name: 'tactica', method: 'skip' });
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'review_modal_closed', { method: 'skip' }).catch(() => {});
  document.getElementById('review-modal').style.display = 'none';
};

window.dismissReview = function() {
  if (typeof window.gtag === 'function') window.gtag('event', 'review_modal_closed', { tool_name: 'tactica', method: 'close' });
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'review_modal_closed', { method: 'close' }).catch(() => {});
  document.getElementById('review-modal').style.display = 'none';
};

window.placeFormation = function(name) {
  placeFormation(name);
  maybeSendPitchSnapshot();
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_formation', { formation: name }).catch(() => {});
  if (typeof window.gtag === 'function') window.gtag('event', 'feature_formation', { formation_name: name, tool_name: 'tactica' });
};
window.liveUpdateNumber = liveUpdateNumber;
window.confirmNumber = confirmNumber;
window.adjustPlayerNumber = adjustPlayerNumber;
window.liveUpdateName = liveUpdateName;
window.confirmName = confirmName;
window.applySize = applySize;
window.applyRotation = applyRotation;
// Wrap clearAll with a themed confirm modal (replaces the native confirm() popup)
window.clearAll = async function() {
  const confirmed = await showConfirmModal({
    icon: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z" stroke="#EF4444" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><line x1="10" y1="11" x2="10" y2="17" stroke="#EF4444" stroke-width="1.5" stroke-linecap="round"/><line x1="14" y1="11" x2="14" y2="17" stroke="#EF4444" stroke-width="1.5" stroke-linecap="round"/></svg>',
    title: t('dlg.clearAllTitle'),
    desc: t('dlg.clearAllDesc'),
    confirmLabel: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg> ${t('dlg.clearAllBtn')}`,
    confirmClass: 'danger',
  });
  if (!confirmed) return;
  clearAll();
};
window.deleteSelected = function() {
  // In animation mode: hide element from current + future steps instead of removing from DOM
  if (frames.length > 0) {
    const elsToHide = [];
    if (S.selectedEls.size > 0) {
      for (const el of S.selectedEls) elsToHide.push(el);
    } else if (S.selectedEl) {
      elsToHide.push(S.selectedEl);
    }
    if (elsToHide.length === 0) return;
    // Save frame elementIds snapshot for undo
    const frameIdsBefore = frames.map(f => new Set(f.elementIds));
    S.pushUndo();
    // Attach frame snapshot to the undo entry so we can restore it
    S.undoStack[S.undoStack.length - 1]._frameIds = frameIdsBefore;
    for (const el of elsToHide) {
      el.style.display = 'none';
      // Remove from current frame and all future frames
      for (let i = currentFrame; i < frames.length; i++) {
        frames[i].elementIds.delete(el.id);
      }
    }
    S.clearSelectedEls();
    S.setSelectedEl(null);
    deselect();
    return;
  }
  // Normal mode: permanently remove
  deleteSelected();
};
window.switchTab = switchTab;
// ─── Pitch state snapshot (once per session, on first meaningful interaction) ──
let _pitchSnapshotSent = false;
// `force` re-sends even though one has already gone this session. A crop is
// a change of pitch, not a tweak to one, and the admin reads the LAST
// snapshot per session — so a forced one replaces the earlier reading
// instead of adding a second.
function maybeSendPitchSnapshot(opts) {
  if (_pitchSnapshotSent && !(opts && opts.force)) return;
  const u = getCurrentUser();
  if (!u) return;
  _pitchSnapshotSent = true;
  const cropped = !!S.pitchCrop;
  // Defaults to 'full-h', but a board restored from the cloud can set it to
  // whatever it was saved with, and every line below treats it as a string.
  const lay = S.currentPitchLayout || 'full-h';
  const isV = (/full-v|half-v/).test(lay);
  const stripes = document.getElementById('pitch-toggle-stripes')?.checked ?? true;
  const selectedColor = document.querySelector('.pitch-color-dot.selected');
  const selectedLine = document.querySelector('.pitch-line-dot.selected');
  logAction(u.uid, u.email, 'pitch_state_snapshot', {
    // A cropped board is its own shape, so it reports as one rather than as
    // the preset it was cut from. baseLayout keeps that preset, which is
    // what says WHICH presets people outgrow.
    layout: cropped ? 'cropped' : lay,
    baseLayout: lay,
    cropped,
    orientation: isV ? 'vertical' : 'horizontal',
    size: lay.startsWith('half') ? 'half' : 'full',
    goals: !lay.includes('-ng'),
    gridH: lay.includes('-grid') && !lay.includes('-gridv') || lay.includes('-gridh'),
    gridV: lay.includes('-grid') && !lay.includes('-gridh') || lay.includes('-gridv'),
    stripes,
    color: selectedColor?.dataset.trackName || selectedColor?.getAttribute('title') || 'Classic Green',
    lineColor: selectedLine?.getAttribute('title') || 'White',
  }).catch(() => {});
}

// Parse layout string into granular fields for tracking
function parsePitchLayout(lay) {
  const isV = (/full-v|half-v|middle-v|3q-v/).test(lay);
  const size = lay.startsWith('middle') ? 'middle' : lay.startsWith('3q') ? 'three-quarter' : lay.startsWith('half') ? 'half' : 'full';
  return {
    type: lay,
    orientation: isV ? 'vertical' : 'horizontal',
    size,
    goals: !lay.includes('-ng'),
    gridH: lay.includes('-grid') && !lay.includes('-gridv') || lay.includes('-gridh'),
    gridV: lay.includes('-grid') && !lay.includes('-gridh') || lay.includes('-gridv'),
  };
}

window.setPitch = function(layout) {
  setPitch(layout);
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_pitch_change', parsePitchLayout(S.currentPitchLayout)).catch(() => {});
  if (typeof window.gtag === 'function') window.gtag('event', 'feature_pitch_type', { pitch_type: layout, tool_name: 'tactica' });
};
window.setPitchColor = function(dotEl) {
  setPitchColor(dotEl);
  const colorName = dotEl.dataset.trackName || dotEl.getAttribute('title') || 'unknown';
  const stripes = document.getElementById('pitch-toggle-stripes')?.checked ?? true;
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_pitch_color', { color: colorName, stripes }).catch(() => {});
  if (typeof window.gtag === 'function') window.gtag('event', 'feature_pitch_color', { color_name: colorName, tool_name: 'tactica' });
};
window.setPitchOpt = function(el) {
  setPitchOpt(el);
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_pitch_change', parsePitchLayout(S.currentPitchLayout)).catch(() => {});
  if (typeof window.gtag === 'function') window.gtag('event', 'feature_pitch_type', { pitch_type: S.currentPitchLayout, tool_name: 'tactica' });
};
window.setPitchVisual = function(el) {
  setPitchVisual(el);
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_pitch_change', parsePitchLayout(S.currentPitchLayout)).catch(() => {});
  if (typeof window.gtag === 'function') window.gtag('event', 'feature_pitch_type', { pitch_type: S.currentPitchLayout, tool_name: 'tactica' });
};
// The board's output shape. Delegates straight to pitch.js, which also turns
// the pitch to face the frame and keeps both toggles in step.
window.setBoardFrame = function (ratio) {
  setFrameRatio(ratio || null);
};

window.togglePitchFlip = function() {
  togglePitchFlip();
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_pitch_change', { ...parsePitchLayout(S.currentPitchLayout), flipped: S.pitchFlipped }).catch(() => {});
  if (typeof window.gtag === 'function') window.gtag('event', 'feature_pitch_flip', { pitch_type: S.currentPitchLayout, flipped: S.pitchFlipped, tool_name: 'tactica' });
};
window.updatePitchFromToggles = function() {
  updatePitchFromToggles();
  const stripes = document.getElementById('pitch-toggle-stripes')?.checked ?? true;
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_pitch_change', { ...parsePitchLayout(S.currentPitchLayout), stripes }).catch(() => {});
  if (typeof window.gtag === 'function') window.gtag('event', 'feature_pitch_type', { pitch_type: S.currentPitchLayout, tool_name: 'tactica' });
};
window.setPitchLineColor = function(dotEl) {
  setPitchLineColor(dotEl);
  const colorName = dotEl.getAttribute('title') || 'unknown';
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_pitch_change', { line_color: colorName }).catch(() => {});
};
window.openPitchColorPicker = function(target) {
  openColorPicker('pitch-' + target);
};
window.toggleStripes = function() {
  toggleStripes();
  const stripes = document.getElementById('pitch-toggle-stripes')?.checked;
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_pitch_change', { stripes }).catch(() => {});
};
// Watermark visibility toggle (free for now — will be gated later).
// Updates the on-board watermark and persists the preference in localStorage
// so the choice survives reloads and exports.
// Watermark visibility is per-file (no localStorage). Default is ON for every
// fresh session; the OFF state only persists if the user saves the file.
window.toggleWatermark = function(visible) {
  S.setWatermarkVisible(!!visible);
  window._syncWatermarkUI();
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_watermark_toggle', { visible: !!visible }).catch(() => {});
};
// Helper used by load/new-file flows to sync the toggle UI to state.
// There are two toggle instances (Pitch tab + Image tab) — keep both in step.
window._syncWatermarkUI = function() {
  const wm = document.querySelector('.shared-watermark');
  if (wm) wm.style.display = S.watermarkVisible ? '' : 'none';
  ['watermark-toggle', 'watermark-toggle-image'].forEach(id => {
    const toggle = document.getElementById(id);
    if (toggle) toggle.checked = S.watermarkVisible;
  });
  window._syncWatermarkPos();
};

// Pin the watermark to the bottom-right of the PICTURE, which is not the SVG's
// bottom-right and not the container's. The layout stretches the SVG to its own
// aspect, so preserveAspectRatio letterboxes the photo inside it — anchoring to
// the SVG (or the container, which hugs it) drops the watermark into that dead
// bar, off the image and onto the backdrop.
window._syncWatermarkPos = function() {
  const wm = document.querySelector('.shared-watermark');
  const pc = document.getElementById('pitch-container');
  // #image-bg is the photo itself; its box already accounts for the
  // letterboxing. On the Tactical Board the pitch fills the SVG, so use that.
  const box = document.getElementById('image-bg') || document.getElementById('pitch-svg');
  if (!wm || !box || !pc) return;
  const b = box.getBoundingClientRect(), c = pc.getBoundingClientRect();
  if (!b.width || !c.width || !pc.offsetWidth) return;   // layout not settled yet
  // Zoom scales the container via a CSS transform, so these rects are in
  // scaled pixels while the offsets we set are not. Divide it back out.
  const zoom = c.width / pc.offsetWidth;
  wm.style.bottom = Math.round((c.bottom - b.bottom) / zoom + 12) + 'px';
  wm.style.right = Math.round((c.right - b.right) / zoom + 14) + 'px';
};
// Re-pin on any layout change — image swap, zoom, Side Pitch, window resize.
// Cheaper and far more reliable than trying to name every trigger.
(() => {
  const svg = document.getElementById('pitch-svg');
  const pc = document.getElementById('pitch-container');
  if (!svg || !pc || typeof ResizeObserver === 'undefined') {
    window.addEventListener('resize', () => window._syncWatermarkPos());
    return;
  }
  const ro = new ResizeObserver(() => window._syncWatermarkPos());
  ro.observe(svg); ro.observe(pc);
})();
window._syncWatermarkUI();

// ─── Unsaved-work indicator ──────────────────────────────────────────────────
// A quiet amber dot on the topbar Save button whenever the board has changes
// that aren't persisted yet. Set by pushUndo (every mutation), cleared by
// save/quick-save/load/new flows.
S.onDirtyChange((dirty) => {
  const btn = document.getElementById('topbar-save-btn');
  if (!btn) return;
  btn.classList.toggle('has-unsaved', dirty);
  btn.title = dirty ? 'You have unsaved changes — click to save' : 'Save analysis';
});

// ─── First-visit starter board ───────────────────────────────────────────────
// A blank pitch gives new coaches nothing to react to — preload a classic
// 4-3-3 vs 4-4-2 on their very first session so the board looks alive and the
// first action is a drag, not a blank stare. Guarded so it never fires for
// returning users, shared views, or non-pitch modes.
function maybePreloadStarterBoard(sessionCount) {
  try {
    const forced = new URLSearchParams(window.location.search).get('starter') === '1';
    if (!forced) {
      if (sessionCount !== 1) return;
      if (localStorage.getItem('tactica_starter_done')) return;
    }
    if (S.appMode !== 'pitch') return;
    if (document.body.classList.contains('shared-view')) return;
    if (S.playersLayer.children.length || S.objectsLayer.children.length) return;
    localStorage.setItem('tactica_starter_done', '1');

    const prevTeam = S.teamContext;
    S.setTeamContext('a'); placeFormation('4-3-3');
    S.setTeamContext('b'); placeFormation('4-4-2');
    S.setTeamContext(prevTeam || 'a');
    // Raw setter, so no pill flip and nothing told the formation trigger that
    // the selected team changed back. Without this it keeps naming team B's
    // shape while team A is the one selected.
    window.__syncFormationPicker?.();

    // The preload is scenery, not user work: no undo entries, nothing to save.
    S.undoStack.length = 0;
    S.setDirty(false);
    showStarterHint();
  } catch (e) { console.warn('Starter board skipped:', e); }
}

function showStarterHint() {
  const pc = document.getElementById('pitch-container');
  if (!pc || document.getElementById('starter-hint')) return;
  const hint = document.createElement('div');
  hint.id = 'starter-hint';
  hint.innerHTML = `<span>👋 Your board is ready — <strong>drag a player</strong> or pick a tool on the left</span><button aria-label="Dismiss">&times;</button>`;
  pc.appendChild(hint);
  let gone = false;
  const dismiss = () => {
    if (gone) return; gone = true;
    hint.classList.add('out');
    setTimeout(() => hint.remove(), 350);
    S.svg.removeEventListener('pointerdown', dismiss);
  };
  hint.querySelector('button').addEventListener('click', dismiss);
  S.svg.addEventListener('pointerdown', dismiss);   // first touch of the board = they got it
  setTimeout(dismiss, 30000);
}

// Demo/test override: ?starter=1 forces the starter board even without a
// fresh account (handy for reviewing the first-run experience on localhost).
if (new URLSearchParams(window.location.search).get('starter') === '1') {
  setTimeout(() => maybePreloadStarterBoard(1), 400);
}

window.hideUpgradePrompt = hideUpgradePrompt;
// setUserTier no longer exposed on window for security — tier is set by Firestore listener
window.startCheckout = startCheckout;
window.openManageSubscription = openManageSubscription;
window.exportImage = exportImage;
window.selectFmt = selectFmt;
window.closeExport = closeExport;
window.doExport = function(action) {
  doExport(action);
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'export', {
    format: document.querySelector('.fmt-btn.active')?.dataset?.fmt || 'png',
    method: action === 'copy' ? 'copy' : 'download',
  }).catch(() => {});
};
// A coach actively switching language is the signal that our detection guessed
// wrong — meta.from is the guess we made, meta.lang what they actually wanted.
// Fires only on an explicit switch: _boot() resolves the language without
// calling setLang(), so page loads never land here.
window.addEventListener('tactica:langchange', (e) => {
  const u = getCurrentUser();
  if (!u) return;
  const d = e.detail || {};
  if (!d.lang || d.lang === d.from) return;
  logAction(u.uid, u.email, 'feature_language_changed', {
    lang: d.lang, from: d.from || '', browserLang: d.browserLang || '',
  }).catch(() => {});
});

// Firestore hook for export.js (which doesn't import auth/firestore itself).
// Logs SUCCESSFUL copy-to-clipboard events so the admin dashboard can track
// Copy Image adoption separately from plain exports.
window._trackExportEvent = function(action, meta) {
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, action, meta || {}).catch(() => {});
};
// The same hook under a name that doesn't lie about who uses it: any feature
// module that doesn't import auth/firestore itself logs through this one.
window._trackFeatureEvent = window._trackExportEvent;
window.applyNameSize = applyNameSize;
window.applyNameColor = applyNameColor;
window.applyNameBg = applyNameBg;
window.updatePlayerNameBg = updatePlayerNameBg;
window.applyPlayerFill = function(swatchEl) {
  applyPlayerFill(swatchEl);
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_custom_color', { color: swatchEl.dataset.color, source: 'player_fill' }).catch(() => {});
};
window.applyPlayerBorder = applyPlayerBorder;
window.applyBulkJerseyStyle = applyBulkJerseyStyle;
window.applyBulkPlayerColor2 = applyBulkPlayerColor2;
window.applyPlayerJerseyStyle = applyPlayerJerseyStyle;
window.applyPlayerColor2 = applyPlayerColor2;
window.togglePlayerArms = togglePlayerArms;
window.liveUpdateRefName = liveUpdateRefName;
window.confirmRefName = confirmRefName;
window.applyRefFill = applyRefFill;
window.applyRefBorder = applyRefBorder;
window.openColorPicker = openColorPicker;
window.closeColorPicker = closeColorPicker;
window.confirmColorPicker = confirmColorPicker;
window.applyArrowColor = applyArrowColor;
window.applyArrowStyle = applyArrowStyle;
window.applyArrowWidth = applyArrowWidth;
window.applyArrowCurve = applyArrowCurve;
window.applyArrowOpacity = applyArrowOpacity;
window.applyArrowHeadScale = applyArrowHeadScale;
window.applySpotlightColor = applySpotlightColor;
window.applyVisionColor = applyVisionColor;
window.applyVisionBorder = applyVisionBorder;
window.applyVisionOpacity = applyVisionOpacity;
window.liveUpdateSpotName = liveUpdateSpotName;
window.confirmSpotName = confirmSpotName;
window.applySpotNameSize = applySpotNameSize;
window.applySpotNameColor = applySpotNameColor;
window.applySpotNameBg = applySpotNameBg;
window.applyZoneFill = function(dotEl) {
  applyZoneFill(dotEl);
  // Also update label color to match border
  if (S.selectedEl) updateShadowLabel(S.selectedEl);
};
window.applyZoneBorder = function(dotEl) {
  applyZoneBorder(dotEl);
  // Update label color to match border
  if (S.selectedEl) updateShadowLabel(S.selectedEl);
};
/* Wrapped rather than aliased: the ui.js original reads selectedEl, and ui.js is
   one of the unbusted files, so it cannot be fixed in place and relied on. */
window.applyZoneBorderStyle = function(style) {
  document.querySelectorAll('[data-zstyle]').forEach(b => b.classList.toggle('active', b.dataset.zstyle === style));
  const el = _zoneTarget();
  if (!el) return;
  trackElementEdited(el.dataset.type, 'border_style');
  const shape = el.querySelector('rect,ellipse,.freeform-shape,.pair-ellipse');
  if (!shape) return;
  if (style === 'solid') shape.removeAttribute('stroke-dasharray');
  else if (style === 'dotted') shape.setAttribute('stroke-dasharray', '2,3');
  else shape.setAttribute('stroke-dasharray', '4,3');
};
window.applyZoneOpacity = applyZoneOpacity;

// Zone label editing. Freeform ("Custom Zone") shares the same panel + label
// element as shadow zones — the old startsWith('shadow') guard silently ignored
// every edit (including deleting the text) on freeform zones.
/* Which zone the zone panel is editing.

   The panel does double duty: it opens for a SELECTED zone, and it opens again
   when a zone tool is armed, to show what is about to be placed. Clicking the
   pitch places a zone and deliberately leaves the tool armed so a coach can drop
   several in a row, which means nothing ends up selected. The panel stayed on
   screen filled in with that zone's own label and colour while every control in
   it wrote to selectedEl, which was null, so naming a zone, turning its label
   off, or picking a colour did nothing and said nothing.

   All of this lives here rather than in state.js or ui.js on purpose: those two
   are imported bare, with no ?v=, and GitHub Pages serves them max-age=600. A
   fix that depended on them would not reach anyone who had the app open in the
   previous ten minutes — which is everyone most likely to go and check it.
   app.js is busted on every change, so this file is always the fresh one. */
let _placedZone = null;
function _noteZonePlaced(el) { _placedZone = el || null; }
window.__noteZonePlaced = _noteZonePlaced;   // Image Analysis places zones too
window.__finishZoneInsert = el => { if (el) finishInsert(el); };

/* Exactly the set of types that open this panel, copied from the isZone test in
   interaction.js. 'pair' was missing from my first pass, which broke editing a
   Space zone by selecting it: a case that used to work. Narrowing this guard is
   how a fix turns into a regression, so it stays in step with that one line. */
function _isZoneType(t) {
  return !!t && (t.startsWith('shadow') || t === 'pair' || t === 'freeform');
}

/* Placing one of these selects it. They are exactly the tools whose properties
   panel is already on screen while the tool is armed (the panelled entries of
   _toolPanelMap), and a panel with nothing selected behind it is a panel whose
   every control writes to nothing. That was the zone bug, and the same shape
   was sitting in eight more tools: Highlight, Vision, Text, Headline, Callout,
   Marker, Referee and Ball all showed a filled-in panel after placing and
   ignored every change made in it.

   Cones, players, pitch kit and the rest are deliberately NOT here. They show
   no panel, nothing about them is dead, and staying armed is what you want
   when you are laying out a row of them. Mark-Player is not here either: its
   whole job is clicking player after player.

   Element types, not tool names: 'shadow-rect' is both, but 'spotlight' places
   a 'spotlight' while 'player-a' places a 'player'. */
const _SELECT_ON_PLACE = new Set([
  'shadow-rect', 'shadow-circle', 'freeform', 'pair',
  'spotlight', 'vision', 'textbox', 'headline', 'tag',
  'marker', 'referee', 'ball', 'zoom',
]);

/* The zone the coach last pressed on, recorded here rather than read back out of
   the selection. Selection is set in interaction.js and held in state.js, both of
   which are served from cache for ten minutes after a deploy, so app.js cannot
   depend on either being the version it was written against. A capture-phase
   listener costs nothing and gives this file its own answer. It only records. */
let _pressedZone = null;
document.addEventListener('pointerdown', e => {
  const g = e.target && e.target.closest && e.target.closest('g[data-type]');
  if (g && _isZoneType(g.dataset.type)) _pressedZone = g;
}, true);

function _zonePanelOpen() {
  const sec = document.getElementById('zone-edit-section');
  return !!sec && sec.style.display !== 'none' && sec.offsetParent !== null;
}

function _zoneTarget() {
  const sel = S.selectedEl;
  if (sel) return _isZoneType(sel.dataset && sel.dataset.type) ? sel : null;
  // Only while a zone tool is still armed, and only while that zone is still on
  // the board: undo, Clear All and a shape change all remove it without telling
  // us.
  //
  // Re-arming the tool deliberately does NOT clear this. Picking Rondo a second
  // time leaves the panel showing the placed zone's own label, colour and fill
  // rather than resetting to defaults, so that zone is still what the panel is
  // describing and still what its controls should write to. Clearing here is
  // what made the fix look like it had not worked at all: place a zone, pick the
  // tool again, and every control went dead while the panel carried on showing
  // the zone's values.
  /* The test is whether the panel is still on screen, NOT which tool is armed.
     Leaving the Zones tool does not close this panel: pick Select, or click the
     zone itself (which does not select it), and the panel stays there showing
     the placed zone's label and colour with no selection behind it. Keying off
     the tool meant every control went dead the moment a coach stopped placing,
     which is the first thing anyone does before typing a name. */
  if (_placedZone && _placedZone.isConnected && _zonePanelOpen()) return _placedZone;
  if (_pressedZone && _pressedZone.isConnected && _zonePanelOpen()) return _pressedZone;
  return null;
}
const _hasZoneLabel = t => t?.startsWith('shadow') || t === 'freeform';
window.liveUpdateZoneLabel = function(val) {
  const el = _zoneTarget();
  if (!el || !_hasZoneLabel(el.dataset.type)) return;
  el.dataset.zoneLabel = val;
  updateShadowLabel(el);
};
window.confirmZoneLabel = function() {
  const el = _zoneTarget();
  if (!el || !_hasZoneLabel(el.dataset.type)) return;
  S.pushUndo();
  trackElementEdited(el.dataset.type, 'label');
  const hasLabel = !!el.dataset.zoneLabel?.trim();
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'zone_label', { has_text: hasLabel, shape: el.dataset.type }).catch(() => {});
};

// ── Unified Zone panel functions ─────────────────────────────────────────────
// Session Builder leaves zone labels empty (see addShadow in elements.js);
// the purpose presets follow the same rule so the two agree.
function isTrainingShell() {
  try { return window.getActiveModeId?.() === 'training'; } catch (e) { return false; }
}
const _zonePurposes = {
  press:  { color: '#D8FF3C', label: 'Pressing zone', fillStyle: 'soft', border: 'dashed' },
  possession: { color: '#ffffff', label: '4v3', fillStyle: 'faded', border: 'dashed', textColor: '#ffffff', labelSize: 23, labelPos: 'bottom-left' },
  space:  { color: '#4ade80', label: 'Space',          fillStyle: 'soft', border: 'dashed' },
  square: { color: '#1a1a1a', label: '2v2', fillStyle: 'drawn', border: 'solid', textColor: '#1a1a1a', borderColor: '#1a1a1a', wobble: true },
};

const _fillStyles = {
  faded:   { fillAlpha: 0.08, strokeAlpha: 0.40, strokeWidth: 1.5 },
  soft:    { fillAlpha: 0.15, strokeAlpha: 0.55, strokeWidth: 2 },
  strong:  { fillAlpha: 0.30, strokeAlpha: 0.80, strokeWidth: 2.5 },
  outline: { fillAlpha: 0,    strokeAlpha: 0.65, strokeWidth: 2 },
  drawn:   { fillAlpha: 0,    strokeAlpha: 1.0, strokeWidth: 3.5 },  // hand-drawn training square
};

function _hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1,3), 16);
  const g = parseInt(hex.slice(3,5), 16);
  const b = parseInt(hex.slice(5,7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function _applyZoneColorAndStyle(el, hex, styleName) {
  if (!el) return;
  const shape = el.querySelector('rect,ellipse,.freeform-shape,.pair-ellipse');
  if (!shape) return;
  const fs = _fillStyles[styleName] || _fillStyles.soft;
  shape.setAttribute('fill', _hexToRgba(hex, fs.fillAlpha));
  // Use independent border colour if set, otherwise derive from fill
  const borderHex = el.dataset.zoneBorderHex || hex;
  const strokeVal = _hexToRgba(borderHex, fs.strokeAlpha);
  shape.setAttribute('stroke', strokeVal);
  shape.setAttribute('stroke-width', fs.strokeWidth);
  // Keep savedStroke in sync so deselect restores the correct colour
  if (el.dataset.savedStroke) el.dataset.savedStroke = strokeVal;
  el.dataset.zoneHex = hex;
  el.dataset.zoneFillStyle = styleName;
  updateShadowLabel(el);
  _syncZonePanelState(el);
}

// ── Disc cone color picker ──────────────────────────────────────────────────
window.applyDiscConeColor = function(swatchEl) {
  const color = swatchEl?.dataset?.discColor;
  if (!color || !S.selectedEl || S.selectedEl.dataset.type !== 'disc-cone') return;
  const COLORS = {
    yellow: { fill: '#FFD43B', stroke: '#C8A21E' },
    red:    { fill: '#E63946', stroke: '#A8222E' },
    blue:   { fill: '#3D6FE5', stroke: '#2A4FA3' },
    orange: { fill: '#F58A1E', stroke: '#B85F11' },
  };
  const c = COLORS[color] || COLORS.yellow;
  const targets = S.selectedEls.size > 0 ? [...S.selectedEls] : [S.selectedEl];
  for (const el of targets) {
    if (el.dataset.type !== 'disc-cone') continue;
    el.dataset.discColor = color;
    const ellipses = el.querySelectorAll('ellipse');
    // Order in addDiscCone: [shadow, disc body, cap]; index 1 is the colored body.
    if (ellipses[1]) {
      ellipses[1].setAttribute('fill', c.fill);
      ellipses[1].setAttribute('stroke', c.stroke);
    }
  }
  // Mark active swatch (only swatches inside the edit panel, not the SVG elements)
  document.querySelectorAll('#disc-cone-edit-section [data-disc-color]').forEach(b =>
    b.classList.toggle('active', b.dataset.discColor === color)
  );
};

// opts.silent: this call is not something the coach did. The floating bar's
// Zones flyout arms a purpose BEFORE the zone exists, then applies it the
// moment the rect lands — one coach action, two function calls. Without this
// the automatic half would bump the engagement counter a second time, so
// "analysis started" (3 interactions) would fire on the 2nd zone drawn, and
// an element_edited/zone_purpose nobody performed would land in the feature
// stats. Hand-picking a purpose from the right panel still tracks.
// Stamp a zone the coach just placed with whatever purpose is armed. Called
// from the three places a zone is PLACED — board click, board drag, Image
// Analysis click — and deliberately not from paste, load or shape-convert: a
// saved analysis must come back as it was saved, not repainted in whatever
// the current preference happens to be.
//
// This replaces a MutationObserver in float-bar.js that watched the layer for
// a new rect. The observer could not tell a placed zone from a loaded one,
// which is why its pick had to be one-shot — and why the second zone in a row
// always came out a Rondo.
// ─── Coach Tools (experiment: ?tools=1) ──────────────────────────────────────
// One button in place of the three mode tabs. The menu lists the places a
// coach can WORK; the account menu keeps who they are and how the app behaves.
// My Analyses moves here with the rest of their work rather than sitting in
// both, which is the whole question this experiment is asking.
function _coachToolsMark() {
  // Read the mode off the tab that is already tracking it, rather than keeping
  // a second copy of "which mode am I in" that can disagree with the first.
  const active = document.querySelector('.mode-tab.active');
  const id = active ? (active.id || '').replace('mode-', '').replace('-btn', '') : 'pitch';
  document.querySelectorAll('.coach-tools-row[data-ct-mode]').forEach(r =>
    r.classList.toggle('is-here', r.dataset.ctMode === id));

  // The Drill Library is gated; the landing card is where that gate is
  // decided, so read it rather than keeping a second copy of the rule that
  // could drift out of step with it.
  const card = document.getElementById('training-library-card');
  const allowed = !!card && card.style.display !== 'none';
  ['coach-tools-library', 'coach-tools-browse-divider', 'coach-tools-browse-sec']
    .forEach(cid => {
      const el = document.getElementById(cid);
      if (el) el.style.display = allowed ? '' : 'none';
    });
}

window.toggleCoachTools = function(e) {
  if (e) e.stopPropagation();
  const panel = document.getElementById('coach-tools-panel');
  const btn = document.getElementById('coach-tools-btn');
  if (!panel || !btn) return;
  const open = !panel.classList.contains('open');
  panel.classList.toggle('open', open);
  btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) _coachToolsMark();
};

function _closeCoachTools() {
  const panel = document.getElementById('coach-tools-panel');
  const btn = document.getElementById('coach-tools-btn');
  if (panel) panel.classList.remove('open');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}
document.addEventListener('click', e => {
  if (!e.target.closest('.coach-tools')) _closeCoachTools();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') _closeCoachTools();
});

window.coachToolsGo = function(mode) {
  _closeCoachTools();
  // Logged here, at the top, because the drill-editor branch below returns
  // early — with the call at the end, leaving the editor through this menu
  // recorded nothing at all.
  const inEditor = document.body.classList.contains('training-drill-mode');
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_coach_tools', { to: mode, from: inEditor ? 'drill-editor' : 'board' }).catch(() => {});
  // The dashboard covers the board; switching behind it would look like
  // nothing happened. This is also what replaces its old back button.
  if (document.body.classList.contains('analyses-open')) closeMyAnalyses();
  // Same for the drill editor: "Session Builder" has to mean the landing,
  // not the editor you are already standing in. switchMode('training') from
  // inside it is a no-op on the mode, so the exit is explicit. This is what
  // replaces that view's Back button.
  if (mode === 'training' && inEditor) {
    try { window.exitDrillEditor(); } catch (e) {}
    return;
  }
  // switchMode may put a confirm in the way (unsaved work); let it, and mark
  // afterwards so the tick follows where we actually ended up rather than
  // where we asked to go.
  try { window.switchMode(mode); } catch (err) {}
  setTimeout(_coachToolsMark, 400);
};

// Drills and sessions live on the same page. Land there, then put the half
// that was asked for at the top, so the row answers its own question rather
// than dropping the coach at a page and leaving them to scroll.
window.coachToolsLibrary = function(section) {
  _closeCoachTools();   // harmless when it runs from the account drawer
  if (document.body.classList.contains('analyses-open')) closeMyAnalyses();
  const go = () => {
    const el = document.getElementById('training-section-' + section);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const alreadyThere = document.body.classList.contains('training-mode');
  try { if (!alreadyThere) window.switchMode('training'); } catch (err) {}
  // A mode switch rebuilds the page; scrolling before that lands nowhere.
  setTimeout(go, alreadyThere ? 60 : 650);
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_coach_tools', { to: section }).catch(() => {});
};

window.coachToolsLibraryLink = function() {
  _closeCoachTools();
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_coach_tools', { to: 'library' }).catch(() => {});
};

window.stampZonePurpose = function(zone) {
  if (!zone || zone.dataset.type !== 'shadow-rect') return;
  const key = S.zonePurpose || 'possession';
  if (!_zonePurposes[key]) return;
  // elements.js stamps every new rect '4v3' because a bare rect IS a Rondo,
  // and applyZonePurpose will not overwrite a label — rightly, since that
  // protects text the coach typed. Nothing has been typed one line after
  // creation, so clear it and let the purpose supply its own.
  zone.dataset.zoneLabel = '';
  const before = S.undoStack.length;
  try {
    const go = () => window.applyZonePurpose(key, { silent: true, el: zone });
    suppressEditTracking(go);
  } catch (e) {}
  // Drawing the zone and giving it its purpose is ONE thing the coach did.
  if (S.undoStack.length > before) S.undoStack.pop();
};

window.applyZonePurpose = function(purpose, opts) {
  // opts.el aims this at a specific zone. Reading _zoneTarget() was the only
  // way in, which meant a zone had to be selected to be styled — and placing
  // one stopped selecting it, so every new zone silently kept the Rondo
  // defaults. The panel still passes nothing and acts on the selection.
  const el = (opts && opts.el) || _zoneTarget();
  if (!el || !el.dataset.type?.startsWith('shadow') && el.dataset.type !== 'freeform') return;
  // Picking a purpose by hand also sets what the NEXT zone will be, the way
  // picking an arrow type or a ball style does. A programmatic stamp (opts.el)
  // is not a choice, so it leaves the preference alone.
  if (!(opts && opts.el) && _zonePurposes[purpose]) S.setZonePurpose(purpose);
  S.pushUndo();
  const p = _zonePurposes[purpose];
  if (!p) return;
  el.dataset.zonePurpose = purpose;
  // The purpose sets the LOOK. Its label is only a starting suggestion, so it
  // never overwrites text the coach has already typed — picking "Rondo" to
  // restyle a zone called "Build-up box" used to silently rename it to 4v3.
  // Same label in Session Builder as on the board — see the note in
  // elements.js where the '4v3' placeholder is set.
  const _typed = (el.dataset.zoneLabel || '').trim();
  if (!_typed) el.dataset.zoneLabel = p.label;
  _applyZoneColorAndStyle(el, p.color, p.fillStyle);
  applyZoneBorderStyle(p.border);
  // Hand-drawn wobble (only certain purposes opt in)
  const shape = el.querySelector('rect,ellipse,.freeform-shape,.pair-ellipse');
  if (shape) {
    if (p.wobble) {
      shape.setAttribute('filter', 'url(#zone-wobble)');
      el.dataset.zoneWobble = '1';
    } else {
      shape.removeAttribute('filter');
      delete el.dataset.zoneWobble;
    }
  }
  // Apply preset text color (if specified, otherwise auto)
  if (p.textColor) {
    el.dataset.zoneTextColor = p.textColor;
  } else {
    delete el.dataset.zoneTextColor;
  }
  // Apply preset border color (if specified, otherwise reset to auto/match fill)
  if (p.borderColor) {
    _applyBorderColorToShape(el, p.borderColor);
  } else {
    delete el.dataset.zoneBorderHex;
    // Re-apply fill colour to border (since _applyZoneColorAndStyle already ran)
    const shape = el.querySelector('rect,ellipse,.freeform-shape,.pair-ellipse');
    if (shape) {
      const fs = _fillStyles[p.fillStyle] || _fillStyles.soft;
      const strokeVal = _hexToRgba(p.color, fs.strokeAlpha);
      shape.setAttribute('stroke', strokeVal);
      if (el.dataset.savedStroke) el.dataset.savedStroke = strokeVal;
    }
  }
  // Apply label size and position (if specified, otherwise reset to defaults)
  if (p.labelSize) {
    el.dataset.zoneLabelSize = p.labelSize;
  } else {
    delete el.dataset.zoneLabelSize;
  }
  if (p.labelPos) {
    el.dataset.zoneLabelPos = p.labelPos;
  } else {
    delete el.dataset.zoneLabelPos;
  }
  // Update label input
  const inp = document.getElementById('zone-label-input');
  if (inp) inp.value = p.label;
  // Ensure label is visible
  el.dataset.zoneLabelVisible = 'true';
  const lt = document.getElementById('zone-label-toggle');
  if (lt) lt.checked = true;
  const lr = document.getElementById('zone-label-row');
  if (lr) lr.style.display = '';
  updateShadowLabel(el);
  _syncZonePanelState(el);
  // Analytics
  if (!opts || !opts.silent) {
    trackElementEdited(el.dataset.type, 'zone_purpose');
    const u = getCurrentUser();
    if (u) logAction(u.uid, u.email, 'zone_purpose', { purpose, shape: el.dataset.type }).catch(() => {});
  }
};

window.applyZoneLabelSize = function(val) {
  const el = _zoneTarget();
  if (!el) return;
  el.dataset.zoneLabelSize = val;
  document.getElementById('zone-label-size-val').textContent = val + 'px';
  updateShadowLabel(el);
};

window.applyZoneLabelPos = function(pos) {
  const el = _zoneTarget();
  if (!el) return;
  el.dataset.zoneLabelPos = pos;
  updateShadowLabel(el);
  _syncZonePanelState(el);
};

window.applyZoneColour = function(dotEl) {
  const el = _zoneTarget();
  if (!el) return;
  S.pushUndo();
  const hex = dotEl.dataset.color;
  const styleName = el.dataset.zoneFillStyle || 'soft';
  _applyZoneColorAndStyle(el, hex, styleName);
};

window.applyZoneFillStyle = function(styleName) {
  const el = _zoneTarget();
  if (!el) return;
  S.pushUndo();
  const hex = el.dataset.zoneHex || '#D8FF3C';
  _applyZoneColorAndStyle(el, hex, styleName);
};

// ── Zone text colour ──
window.applyZoneTextColour = function(dotEl) {
  const el = _zoneTarget();
  if (!el) return;
  S.pushUndo();
  const color = dotEl.dataset.color;
  if (color === 'auto') {
    delete el.dataset.zoneTextColor;
  } else {
    el.dataset.zoneTextColor = color;
  }
  updateShadowLabel(el);
  _syncZonePanelState(el);
};

// ── Zone border colour (independent of fill) ──
function _applyBorderColorToShape(el, hex) {
  const shape = el.querySelector('rect,ellipse,.freeform-shape,.pair-ellipse');
  if (!shape) return;
  const fs = _fillStyles[el.dataset.zoneFillStyle || 'soft'];
  const strokeVal = _hexToRgba(hex, fs.strokeAlpha);
  shape.setAttribute('stroke', strokeVal);
  // Keep savedStroke in sync so deselect restores the correct colour
  if (el.dataset.savedStroke) el.dataset.savedStroke = strokeVal;
  el.dataset.zoneBorderHex = hex;
  updateShadowLabel(el);
}

window.applyZoneBorderColour = function(dotEl) {
  const el = _zoneTarget();
  if (!el) return;
  S.pushUndo();
  const color = dotEl.dataset.color;
  if (color === 'auto') {
    // Reset to match fill colour
    delete el.dataset.zoneBorderHex;
    const hex = el.dataset.zoneHex || '#D8FF3C';
    const styleName = el.dataset.zoneFillStyle || 'soft';
    _applyZoneColorAndStyle(el, hex, styleName);
  } else {
    _applyBorderColorToShape(el, color);
  }
  _syncZonePanelState(el);
};

window.applyVisionType = function(style) {
  S.setVisionType(style);
  const el = S.selectedEl;
  if (el && el.dataset.type === 'vision') {
    S.pushUndo();
    el.dataset.visionStyle = style;
    updateVisionPolygon(el);
    trackElementEdited('vision', 'type');
  }
  document.querySelectorAll('#vision-edit-section .shape-card[data-vstyle]').forEach(c =>
    c.classList.toggle('active', c.dataset.vstyle === style));
};

// opts.silent: see applyZonePurpose — the Arrows flyout picks a type before
// the arrow exists and re-applies it once it lands, so the automatic half
// must not count as a second interaction.
window.applyArrowType = function(type, opts) {
  S.setArrowType(type);
  const el = S.selectedEl;
  if (el && el.dataset.type === 'arrow') {
    S.pushUndo();
    el.dataset.arrowType = type;
    const line = el.querySelector('.arrow-line');
    const st = S.ARROW_STYLES[type];
    if (line && st) {
      // Apply new color (unless user had a custom one — arrow color is part of type)
      line.setAttribute('stroke', st.color);
      el.dataset.arrowColor = st.color;
      // Apply dash pattern
      if (st.dash) line.setAttribute('stroke-dasharray', st.dash);
      else line.removeAttribute('stroke-dasharray');
      el.dataset.arrowDash = st.dash || '';
      // Apply marker (arrowhead). Use getOrCreateMarker so the marker is
      // appended to the SAME SVG that owns the arrow — the static mRun/mPass
      // markers only live in the main pitch SVG, so referencing them from
      // an arrow in the image-mode mini SVG would leave the head stale or
      // missing. Color follows the type so head matches the line.
      if (type === 'line') {
        line.removeAttribute('marker-end');
      } else {
        const headScale = el.dataset.arrowHeadScale || '1';
        line.setAttribute('marker-end', getOrCreateMarker(st.color, headScale));
      }
    }
    if (!opts || !opts.silent) trackElementEdited('arrow', 'type');
    // Sync the Style buttons + Color swatches active state based on new values
    const style = type === 'run' ? 'dashed' : 'solid';
    document.querySelectorAll('#arrow-edit-section .style-btn[data-style]').forEach(b =>
      b.classList.toggle('active', b.dataset.style === style));
    document.querySelectorAll('#arrow-edit-section .color-swatch.mini').forEach(s =>
      s.classList.toggle('active', (s.dataset.color || '').toLowerCase() === (st?.color || '').toLowerCase()));
  }
  document.querySelectorAll('#arrow-edit-section .shape-card[data-atype]').forEach(c =>
    c.classList.toggle('active', c.dataset.atype === type));
};

// Pick the ball. Two jobs, same as applyArrowType: set what the NEXT ball
// will be, and repaint the one that is selected if there is one — which is
// what makes the same three cards work both as a chooser in the flyout and
// as properties for a ball already on the board.
//
// S.ballStyle is what addBall falls back to, so the Tactical Board, Image
// Analysis and the drill editor all pick it up without knowing it exists:
// each of them calls addBall(x, y) and gets whatever is armed.
window.applyBallStyle = function(style, opts) {
  S.setBallStyle(style);
  const el = S.selectedEl;
  const restyled = !!(el && el.dataset.type === 'ball');
  if (restyled) {
    S.pushUndo();
    paintBall(el, style);
    if (!opts || !opts.silent) trackElementEdited('ball', 'style');
  }
  // Its own event, separate from element_inserted. That one says which ball
  // reached the pitch; this says the chooser was opened and used at all —
  // and splits arming a style before placing from restyling a ball already
  // down, which are different habits and should not be one number.
  //
  // No double count: the flyout arms the tool and the placement logs
  // element_inserted under its own name, as Export and Export-copy do.
  if (!opts || !opts.silent) {
    const u = getCurrentUser();
    const meta = { style, source: (opts && opts.source) || 'panel', restyled };
    if (u) logAction(u.uid, u.email, 'feature_ball_style', meta).catch(() => {});
    if (typeof window.gtag === 'function') window.gtag('event', 'ball_style', meta);
  }
  document.querySelectorAll('#ball-edit-section .shape-card[data-btype]').forEach(c =>
    c.classList.toggle('active', c.dataset.btype === style));
};

window.applyZoneShape = function(shapeType) {
  const el = _zoneTarget();
  if (!el) return;
  const currentType = el.dataset.type;
  if (currentType === shapeType) return;

  // Convert to freeform (custom corners)
  if (shapeType === 'freeform') {
    _convertZoneToFreeform(el);
    return;
  }
  // Convert FROM freeform to rect/oval
  if (currentType === 'freeform') {
    _convertFreeformToShape(el, shapeType);
    return;
  }

  S.pushUndo();
  const ns = 'http://www.w3.org/2000/svg';
  const oldShape = el.querySelector('rect,ellipse');
  if (!oldShape) return;

  // Read current visual properties
  const fill = oldShape.getAttribute('fill');
  const stroke = oldShape.getAttribute('stroke');
  const strokeWidth = oldShape.getAttribute('stroke-width');
  const dashArray = oldShape.getAttribute('stroke-dasharray');
  const cx = parseFloat(el.dataset.cx);
  const cy = parseFloat(el.dataset.cy);
  const hw = parseFloat(el.dataset.hw || '30');
  const hh = parseFloat(el.dataset.hh || '20');
  const scale = parseFloat(el.dataset.scale || '1');

  let newShape;
  if (shapeType === 'shadow-circle') {
    // Create ellipse
    newShape = document.createElementNS(ns, 'ellipse');
    newShape.setAttribute('cx', cx);
    newShape.setAttribute('cy', cy);
    newShape.setAttribute('rx', hw * scale);
    newShape.setAttribute('ry', hh * scale);
  } else {
    // Create rect
    newShape = document.createElementNS(ns, 'rect');
    newShape.setAttribute('x', cx - hw * scale);
    newShape.setAttribute('y', cy - hh * scale);
    newShape.setAttribute('width', hw * 2 * scale);
    newShape.setAttribute('height', hh * 2 * scale);
    newShape.setAttribute('rx', el.dataset.zoneCorners === 'sharp' ? 0 : el.dataset.zoneCorners === 'very-round' ? 20 : 4);
  }

  // Copy visual properties
  newShape.setAttribute('fill', fill);
  newShape.setAttribute('stroke', stroke);
  newShape.setAttribute('stroke-width', strokeWidth);
  if (dashArray) newShape.setAttribute('stroke-dasharray', dashArray);

  // Swap elements
  oldShape.replaceWith(newShape);
  el.dataset.type = shapeType;

  // Refresh label position
  updateShadowLabel(el);

  // Update panel state
  _syncZonePanelState(el);
  // Analytics
  trackElementEdited(shapeType, 'zone_shape');
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'zone_shape', { shape: shapeType, from: currentType }).catch(() => {});
};

// Convert rect/oval zone to freeform (draggable corners)
function _convertZoneToFreeform(el) {
  const cx = parseFloat(el.dataset.cx);
  const cy = parseFloat(el.dataset.cy);
  const hw = parseFloat(el.dataset.hw || '30');
  const hh = parseFloat(el.dataset.hh || '20');
  const scale = parseFloat(el.dataset.scale || '1');
  const rot = parseFloat(el.dataset.rotation || '0') * Math.PI / 180;
  const cosR = Math.cos(rot), sinR = Math.sin(rot);

  // Get visual properties from old shape.
  // Note: when an element is selected, its stroke is temporarily overridden with
  // a blue selection highlight — the real stroke is preserved in dataset.savedStroke.
  // Read that instead so the converted shape keeps its actual colour.
  const oldShape = el.querySelector('rect,ellipse');
  const fill = oldShape?.getAttribute('fill') || 'rgba(79,156,249,0.18)';
  const stroke = el.dataset.savedStroke || oldShape?.getAttribute('stroke') || 'rgba(255,255,255,0.5)';
  const strokeWidth = oldShape?.getAttribute('stroke-width') || '1.5';
  const dashArray = oldShape?.getAttribute('stroke-dasharray') || '';
  const label = el.dataset.zoneLabel || '';
  const zoneHex = el.dataset.zoneHex || '';
  const zoneFillStyle = el.dataset.zoneFillStyle || '';
  const zonePurpose = el.dataset.zonePurpose || '';

  // Compute corner points (apply rotation)
  const corners = [
    { dx: -hw * scale, dy: -hh * scale },
    { dx:  hw * scale, dy: -hh * scale },
    { dx:  hw * scale, dy:  hh * scale },
    { dx: -hw * scale, dy:  hh * scale },
  ];
  const worldPts = corners.map(c => ({
    x: cx + c.dx * cosR - c.dy * sinR,
    y: cy + c.dx * sinR + c.dy * cosR,
  }));

  S.pushUndo();
  el.remove();

  const fz = addFreeformZone(worldPts);
  if (!fz) return;

  // Copy visual properties
  const shape = fz.querySelector('.freeform-shape');
  if (shape) {
    shape.setAttribute('fill', fill);
    shape.setAttribute('stroke', stroke);
    shape.setAttribute('stroke-width', strokeWidth);
    if (dashArray) shape.setAttribute('stroke-dasharray', dashArray);
  }
  fz.dataset.zoneLabel = label;
  fz.dataset.zoneHex = zoneHex;
  fz.dataset.zoneFillStyle = zoneFillStyle;
  fz.dataset.zonePurpose = zonePurpose;

  // Add label element
  if (label) {
    const ns = 'http://www.w3.org/2000/svg';
    const lbl = document.createElementNS(ns, 'text');
    lbl.classList.add('zone-label');
    lbl.setAttribute('font-size', '14');
    lbl.setAttribute('font-family', 'Inter, system-ui, sans-serif');
    lbl.setAttribute('font-weight', '600');
    lbl.setAttribute('pointer-events', 'none');
    lbl.setAttribute('dominant-baseline', 'central');
    lbl.setAttribute('text-anchor', 'middle');
    lbl.setAttribute('x', fz.dataset.cx);
    lbl.setAttribute('y', fz.dataset.cy);
    lbl.textContent = label;
    if (stroke) lbl.setAttribute('fill', stroke);
    fz.appendChild(lbl);
  }

  select(fz);
}

// Convert freeform back to rect/oval
function _convertFreeformToShape(el, shapeType) {
  const cx = parseFloat(el.dataset.cx);
  const cy = parseFloat(el.dataset.cy);
  const deltas = JSON.parse(el.dataset.freeformPts || '[]');
  if (deltas.length < 3) return;

  // Compute bounding box of points to get hw/hh
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  deltas.forEach(d => {
    if (d.dx < minX) minX = d.dx;
    if (d.dx > maxX) maxX = d.dx;
    if (d.dy < minY) minY = d.dy;
    if (d.dy > maxY) maxY = d.dy;
  });
  const hw = Math.max(20, (maxX - minX) / 2);
  const hh = Math.max(15, (maxY - minY) / 2);

  // Get visual properties — see note in _convertZoneToFreeform: a selected
  // element's stroke is overridden with the blue selection highlight, so we
  // read from savedStroke first.
  const oldShape = el.querySelector('.freeform-shape');
  const fill = oldShape?.getAttribute('fill') || 'rgba(79,156,249,0.18)';
  const stroke = el.dataset.savedStroke || oldShape?.getAttribute('stroke') || 'rgba(255,255,255,0.5)';
  const strokeWidth = oldShape?.getAttribute('stroke-width') || '1.5';
  const dashArray = oldShape?.getAttribute('stroke-dasharray') || '';
  const label = el.dataset.zoneLabel || '';
  const zoneHex = el.dataset.zoneHex || '';
  const zoneFillStyle = el.dataset.zoneFillStyle || '';
  const zonePurpose = el.dataset.zonePurpose || '';

  S.pushUndo();
  el.remove();

  const newZone = addShadow(cx, cy, shapeType);
  if (!newZone) return;

  // Apply stored size
  newZone.dataset.hw = String(hw);
  newZone.dataset.hh = String(hh);

  // Update shape geometry
  const shape = newZone.querySelector('rect,ellipse');
  if (shape) {
    if (shapeType === 'shadow-rect') {
      shape.setAttribute('x', cx - hw); shape.setAttribute('y', cy - hh);
      shape.setAttribute('width', hw * 2); shape.setAttribute('height', hh * 2);
    } else {
      shape.setAttribute('cx', cx); shape.setAttribute('cy', cy);
      shape.setAttribute('rx', hw); shape.setAttribute('ry', hh);
    }
    shape.setAttribute('fill', fill);
    shape.setAttribute('stroke', stroke);
    shape.setAttribute('stroke-width', strokeWidth);
    if (dashArray) shape.setAttribute('stroke-dasharray', dashArray);
  }

  newZone.dataset.zoneLabel = label;
  newZone.dataset.zoneHex = zoneHex;
  newZone.dataset.zoneFillStyle = zoneFillStyle;
  newZone.dataset.zonePurpose = zonePurpose;
  updateShadowLabel(newZone);

  select(newZone);
}

window.toggleZoneAdvanced = function() {
  const body = document.getElementById('zone-advanced-body');
  const toggle = document.querySelector('.zone-advanced-toggle');
  if (!body) return;
  const open = body.style.display === 'none';
  body.style.display = open ? 'block' : 'none';
  toggle?.classList.toggle('zone-advanced-open', open);
};

// Free Zone editing mode: per-vertex distortion (default) or a bounding box
// that scales/rotates the whole zone. Re-shows the handles in the new mode.
window.applyZoneHandleMode = function(mode) {
  const el = _zoneTarget();
  if (!el || el.dataset.type !== 'freeform') return;
  if (mode === 'resize') el.dataset.ffMode = 'resize';
  else delete el.dataset.ffMode;             // absent = distort
  showFreeformHandles(el);
  document.querySelectorAll('#zone-edit-section [data-ffmode]').forEach(b =>
    b.classList.toggle('active', b.dataset.ffmode === (mode === 'resize' ? 'resize' : 'distort')));
};

// Free Zone outline: straight polygon (default) or rounded/blobby.
window.applyZoneEdges = function(mode) {
  const el = _zoneTarget();
  if (!el || el.dataset.type !== 'freeform') return;
  S.pushUndo();
  if (mode === 'curved') el.dataset.freeformCurve = 'curved';
  else delete el.dataset.freeformCurve;      // absent = straight
  updateFreeformPath(el);
  trackElementEdited('freeform', 'edges');
  document.querySelectorAll('#zone-edit-section [data-edges]').forEach(b =>
    b.classList.toggle('active', b.dataset.edges === (mode === 'curved' ? 'curved' : 'straight')));
};

window.applyZoneCorners = function(style) {
  const el = _zoneTarget();
  if (!el || el.dataset.type !== 'shadow-rect') return;
  S.pushUndo();
  const rect = el.querySelector('rect');
  if (!rect) return;
  const rx = style === 'sharp' ? 0 : style === 'rounded' ? 8 : 20;
  rect.setAttribute('rx', rx);
  rect.setAttribute('ry', rx);
  el.dataset.zoneCorners = style;
  // Update active button
  document.querySelectorAll('#zone-edit-section [data-corners]').forEach(b =>
    b.classList.toggle('active', b.dataset.corners === style));
};

window.applyZonePerspective = function(axis, val) {
  const el = _zoneTarget();
  if (!el || (!el.dataset.type?.startsWith('shadow') && el.dataset.type !== 'freeform')) return;
  S.pushUndo();
  if (axis === 'x') {
    el.dataset.zoneSkewX = val;
    document.getElementById('zone-skewx-val').textContent = val + '°';
  } else {
    el.dataset.zoneSkewY = val;
    document.getElementById('zone-skewy-val').textContent = val + '°';
  }
  applyTransform(el);
};

window.toggleZoneLabelVisibility = function(show) {
  const el = _zoneTarget();
  if (!el) return;
  const label = el.querySelector('.zone-label');
  if (label) label.setAttribute('display', show ? '' : 'none');
  el.dataset.zoneLabelVisible = show ? 'true' : 'false';
  // Show/hide the text input row and label options
  const row = document.getElementById('zone-label-row');
  if (row) row.style.display = show ? '' : 'none';
  const opts = document.getElementById('zone-label-opts');
  if (opts) opts.style.display = show ? '' : 'none';
};

function _syncZonePanelState(el) {
  if (!el) return;
  // Purpose buttons
  const purpose = el.dataset.zonePurpose || '';
  document.querySelectorAll('#zone-edit-section .purpose-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.purpose === purpose));
  // Fill style buttons
  const fs = el.dataset.zoneFillStyle || 'soft';
  document.querySelectorAll('#zone-edit-section [data-fillstyle]').forEach(b =>
    b.classList.toggle('active', b.dataset.fillstyle === fs));
  // Colour swatches (fill)
  const hex = (el.dataset.zoneHex || '').toLowerCase();
  document.querySelectorAll('#zone-edit-section .picker-row:not(#zone-text-color-row):not(#zone-border-color-row) .color-swatch.round').forEach(s => {
    s.classList.toggle('active', s.dataset.color?.toLowerCase() === hex);
    if (s.classList.contains('active')) s.style.color = hex;
  });
  // Text colour swatches
  const textColor = (el.dataset.zoneTextColor || '').toLowerCase();
  const isAutoText = !el.dataset.zoneTextColor;
  document.querySelectorAll('#zone-text-color-row .color-swatch.round').forEach(s => {
    if (s.dataset.color === 'auto') {
      s.classList.toggle('active', isAutoText);
    } else {
      s.classList.toggle('active', s.dataset.color?.toLowerCase() === textColor);
    }
  });
  // Border colour swatches
  const borderHex = (el.dataset.zoneBorderHex || '').toLowerCase();
  const isAutoBorder = !el.dataset.zoneBorderHex;
  document.querySelectorAll('#zone-border-color-row .color-swatch.round').forEach(s => {
    if (s.dataset.color === 'auto') {
      s.classList.toggle('active', isAutoBorder);
    } else {
      s.classList.toggle('active', s.dataset.color?.toLowerCase() === borderHex);
    }
  });
  // Shape cards
  const type = el.dataset.type || '';
  document.querySelectorAll('#zone-edit-section .shape-card[data-shape]').forEach(c =>
    c.classList.toggle('active', c.dataset.shape === type));
  // Border style cards
  const bstyle = el.querySelector('rect,ellipse,.freeform-shape')?.getAttribute('stroke-dasharray');
  const bs = !bstyle ? 'solid' : bstyle.startsWith('2') ? 'dotted' : 'dashed';
  document.querySelectorAll('#zone-edit-section .shape-card[data-zstyle]').forEach(c =>
    c.classList.toggle('active', c.dataset.zstyle === bs));
  // Corners
  const corners = el.dataset.zoneCorners || 'rounded';
  document.querySelectorAll('#zone-edit-section [data-corners]').forEach(b =>
    b.classList.toggle('active', b.dataset.corners === corners));
  // Corners group visibility (only for rects)
  const cornersGroup = document.getElementById('zone-corners-group');
  if (cornersGroup) cornersGroup.style.display = type === 'shadow-rect' ? '' : 'none';
  // Edges group — Free Zone only (straight polygon vs rounded blob)
  const edges = el.dataset.freeformCurve === 'curved' ? 'curved' : 'straight';
  document.querySelectorAll('#zone-edit-section [data-edges]').forEach(b =>
    b.classList.toggle('active', b.dataset.edges === edges));
  const edgesGroup = document.getElementById('zone-edges-group');
  if (edgesGroup) edgesGroup.style.display = type === 'freeform' ? '' : 'none';
  // Handles group — Free Zone only (distort vertices vs resize the whole zone)
  const ffMode = el.dataset.ffMode === 'resize' ? 'resize' : 'distort';
  document.querySelectorAll('#zone-edit-section [data-ffmode]').forEach(b =>
    b.classList.toggle('active', b.dataset.ffmode === ffMode));
  const ffModeGroup = document.getElementById('zone-ffmode-group');
  if (ffModeGroup) ffModeGroup.style.display = type === 'freeform' ? '' : 'none';
  // Label toggle + input visibility + label opts
  const labelVisible = el.dataset.zoneLabelVisible !== 'false';
  const lt = document.getElementById('zone-label-toggle');
  if (lt) lt.checked = labelVisible;
  const lr = document.getElementById('zone-label-row');
  if (lr) lr.style.display = labelVisible ? '' : 'none';
  const opts = document.getElementById('zone-label-opts');
  if (opts) opts.style.display = labelVisible ? '' : 'none';
  // Label size slider
  const labelSize = el.dataset.zoneLabelSize || '14';
  const lsSlider = document.getElementById('zone-label-size');
  const lsVal = document.getElementById('zone-label-size-val');
  if (lsSlider) lsSlider.value = labelSize;
  if (lsVal) lsVal.textContent = labelSize + 'px';
  // Label position buttons
  const labelPos = el.dataset.zoneLabelPos || 'top-left';
  document.querySelectorAll('#zone-edit-section [data-labelpos]').forEach(b =>
    b.classList.toggle('active', b.dataset.labelpos === labelPos));
  // Perspective sliders
  const skX = el.dataset.zoneSkewX || '0';
  const skY = el.dataset.zoneSkewY || '0';
  const sxSlider = document.getElementById('zone-skewx-slider');
  const sySlider = document.getElementById('zone-skewy-slider');
  if (sxSlider) { sxSlider.value = skX; document.getElementById('zone-skewx-val').textContent = Math.round(parseFloat(skX)) + '°'; }
  if (sySlider) { sySlider.value = skY; document.getElementById('zone-skewy-val').textContent = Math.round(parseFloat(skY)) + '°'; }
}

window.liveUpdateTextBox = liveUpdateTextBox;
window.confirmTextBox = confirmTextBox;
window.applyTextBoxSize = applyTextBoxSize;
window.applyTextBoxColor = applyTextBoxColor;
window.applyTextBoxBg = applyTextBoxBg;
window.applyTextBoxAlign = applyTextBoxAlign;
window.liveUpdateHeadline = liveUpdateHeadline;
window.applyHeadlineBarColor = applyHeadlineBarColor;
window.applyHeadlineTitleSize = applyHeadlineTitleSize;
window.applyHeadlineBodySize = applyHeadlineBodySize;
window.applyHeadlineTextColor = applyHeadlineTextColor;
window.applyHeadlineBg = applyHeadlineBg;
window.liveUpdateTagLabel = liveUpdateTagLabel;
window.liveUpdateTagValue = liveUpdateTagValue;
window.applyTagLabelColor = applyTagLabelColor;
window.applyTagValueColor = applyTagValueColor;
window.applyTagLineColor = applyTagLineColor;
window.applyTagLineDash = applyTagLineDash;
window.applyTagLineLen = applyTagLineLen;
window.applyTagLineAngle = applyTagLineAngle;
window.applyTagTextAnchor = applyTagTextAnchor;
window.addMarker = addMarker;
window.applyMarkerBorderColor = applyMarkerBorderColor;
window.applyMarkerBgColor = applyMarkerBgColor;
window.applyMarkerLineColor = applyMarkerLineColor;
window.applyMarkerOpacity = applyMarkerOpacity;
window.liveUpdateMarkerName = liveUpdateMarkerName;
window.confirmMarkerName = confirmMarkerName;
window.applyMarkerHighlight = applyMarkerHighlight;
window.applySpotHeight = function(val) {
  const el = S.selectedEl;
  if (!el || el.dataset.type !== 'spotlight') return;
  S.pushUndo();
  el.dataset.spotScaleY = (val / 100).toFixed(2);
  const out = document.getElementById('spot-scaley-val');
  if (out) out.textContent = (val / 100).toFixed(1) + '\u00d7';
  applyTransform(el);
};
window.applyMarkerScaleY = function(val) {
  const el = S.selectedEl;
  if (!el || el.dataset.type !== 'marker') return;
  S.pushUndo();
  el.dataset.markerScaleY = (val / 100).toFixed(2);
  document.getElementById('marker-scaley-val').textContent = (val / 100).toFixed(1) + '×';
  applyTransform(el);
  updateAllLinks(); // flattening the ellipse moves the rim → re-trim link lines
};
window.applyPoleColor = applyPoleColor;
window.applyMannequinColor = applyMannequinColor;
window.applyHoopColor = applyHoopColor;
window.applyLadderRungs = applyLadderRungs;
window.applyLadderColor = applyLadderColor;
window.applyZoomFactor = applyZoomFactor;
window.applyZoomSize = applyZoomSize;
window.applyZoomRing = applyZoomRing;
window.applyImageCrop = applyImageCrop;
window.applyImageOpacity = applyImageOpacity;
// Size slider for images/logos — scales around the handle-set base size.
window.applyImageSize = function(val) {
  const el = S.selectedEl;
  if (!el || el.dataset.type !== 'image') return;
  el.dataset.scale = String(val);
  applyTransform(el);
};
// Lock a logo so it's click-through: you can then click players/elements over
// it without grabbing the logo. Unlock again from the Logos roster.
window.applyImageLock = function(on) {
  const el = S.selectedEl;
  if (!el || el.dataset.type !== 'image') return;
  setLogoLocked(el, on);
  if (on) deselect();          // becomes background immediately
  refreshLogoList();
};
// Replace the source on the currently selected image. Clears any stale
// pending placement point so the file picker change handler routes through
// the replace branch.
window.replaceSelectedImage = function() {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'image') return;
  _pendingImagePoint = null;
  document.getElementById('image-tool-file-input').click();
};
// Continue the marker chain from the currently selected marker. Switches to
// the marker tool with this marker pre-armed as the chain origin, so the
// next click on the pitch places a NEW marker that auto-links to it. Useful
// when the user wants to extend a chain after placing the initial group.
window.startMarkerConnection = function() {
  const el = S.selectedEl;
  if (!el || el.dataset.type !== 'marker') return;
  _lastChainMarker = el;
  setTool('marker');
  S.selInfo.innerHTML = '<strong>Add connected marker</strong><br><span style="font-size:10px;color:var(--text-muted)">Click on the pitch to place a new marker connected to this one — Esc to cancel</span>';
};
window.setLinkStyle = function(style) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'link') return;
  S.pushUndo();
  S.selectedEl.dataset.linkStyle = style;
  updateLink(S.selectedEl);
  trackElementEdited('connect', 'style');
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'element_edited', { element: 'connect', property: 'style', value: style }).catch(() => {});
  // Update active button state
  const sec = document.getElementById('link-edit-section');
  if (sec) sec.querySelectorAll('.formation-btn').forEach(b => b.classList.toggle('active', b.dataset.linkstyle === style));
};
window.applyLinkColor = function(dotEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'link') return;
  S.pushUndo();
  const color = dotEl.dataset.linkColor;
  S.selectedEl.dataset.linkColor = color;
  updateLink(S.selectedEl);
  trackElementEdited('connect', 'color');
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'element_edited', { element: 'connect', property: 'color' }).catch(() => {});
  // Also update the visible selection stroke
  const linkLine = S.selectedEl.querySelector('.link-line');
  if (linkLine) linkLine.setAttribute('stroke', 'rgba(79,156,249,0.9)');
};
// ─── Net-Zone edit panel functions ──────────────────────────────────────────
window.applyNzColor = function(dotEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'net-zone') return;
  S.pushUndo();
  S.selectedEl.dataset.zoneColor = dotEl.dataset.nzColor;
  updateNetZone(S.selectedEl);
  trackElementEdited('net-zone', 'color');
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'element_edited', { element: 'net-zone', property: 'color' }).catch(() => {});
};
window.applyNzBorder = function(dotEl) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'net-zone') return;
  S.pushUndo();
  S.selectedEl.dataset.zoneBorder = dotEl.dataset.nzBorder;
  updateNetZone(S.selectedEl);
  trackElementEdited('net-zone', 'border');
};
window.applyNzBorderStyle = function(style) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'net-zone') return;
  S.pushUndo();
  S.selectedEl.dataset.zoneBorderStyle = style;
  updateNetZone(S.selectedEl);
  trackElementEdited('net-zone', 'border-style');
};
window.applyNzOpacity = function(val) {
  if (!S.selectedEl || S.selectedEl.dataset.type !== 'net-zone') return;
  const color = S.selectedEl.dataset.zoneColor || 'rgba(79,156,249,0.15)';
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (match) {
    S.selectedEl.dataset.zoneColor = `rgba(${match[1]},${match[2]},${match[3]},${val})`;
    updateNetZone(S.selectedEl);
  }
  const lbl = document.getElementById('nz-opacity-value');
  if (lbl) lbl.textContent = Math.round(val * 100) + '%';
};

window.triggerImageUpload = triggerImageUpload;
window.handleImageUpload = function(input) {
  handleImageUpload(input);
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_image_upload').catch(() => {});
};
window.enterImageMode = enterImageMode;
window.exitImageMode = exitImageMode;
window.toggleMiniPitch = toggleMiniPitch;
window.setMiniPitchType = setMiniPitchType;
window.setMiniPitchColor = setMiniPitchColor;
window.setMiniPitchLine = setMiniPitchLine;
window.updateMiniPitch = updateMiniPitch;

// ─── Mode Switching (Tactical Board vs Image Upload) ────────────────────────
function hasCanvasWork() {
  return S.objectsLayer.children.length > 0 || S.playersLayer.children.length > 0;
}

function showImageUploadPane() {
  // Show the upload overlay on the canvas area, hide the pitch
  const overlay = document.getElementById('image-upload-overlay');
  const pitchContainer = document.getElementById('pitch-container');
  if (overlay) overlay.classList.add('visible');
  if (pitchContainer) pitchContainer.style.display = 'none';
  // Also hide sidebar pitch pane and show nothing (upload is on canvas)
  switchTab('pitch');
  const pitchPane = document.getElementById('pane-pitch');
  const uploadPane = document.getElementById('image-upload-pane');
  if (pitchPane) pitchPane.style.display = 'none';
  if (uploadPane) uploadPane.style.display = 'none';
}
window.showImageUploadPane = showImageUploadPane;

window.hideImageUploadPane = hideImageUploadPane;
function hideImageUploadPane() {
  const overlay = document.getElementById('image-upload-overlay');
  const pitchContainer = document.getElementById('pitch-container');
  if (overlay) overlay.classList.remove('visible');
  if (pitchContainer) pitchContainer.style.display = '';
  const uploadPane = document.getElementById('image-upload-pane');
  if (uploadPane) uploadPane.style.display = 'none';
}

// ─── Drag-and-drop on canvas upload overlay ─────────────────────────────────
{
  const dz = document.getElementById('upload-dropzone');
  if (dz) {
    dz.addEventListener('click', (e) => {
      if (e.target.closest('.upload-dropzone-btn')) return; // btn already has onclick
      triggerImageUpload();
    });
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = reader.result;
          const img = new Image();
          img.onload = () => enterImageMode(dataUrl, img.naturalWidth, img.naturalHeight);
          img.src = dataUrl;
        };
        reader.readAsDataURL(file);
      }
    });
  }
}

function switchMode(mode) {
  // Leaving training: if there's unsaved drill work, confirm before discarding.
  if (getActiveModeId() === 'training' && mode !== 'training') {
    if (window.hasUnsavedDrillWork?.()) {
      showModeSwitchModal('You have unsaved drill work. Switching modes will discard it. Continue?', () => {
        _continueModeSwitch(mode);
      });
      return;
    }
  }
  _continueModeSwitch(mode);
}

function _continueModeSwitch(mode) {
  if (mode === 'training') {
    // If currently in image mode, exit it first (clean up image-specific state)
    if (S.appMode === 'image') {
      exitImageMode();
    }
    activateMode('training');
    return;
  }
  if (mode === 'image') {
    if (S.appMode === 'image') return;
    // If there's work on the tactical board, confirm before switching
    if (hasCanvasWork()) {
      showModeSwitchModal('Switching to Image Analysis will erase all elements on your tactical board. Are you sure?', () => {
        _doSwitchToImage();
      });
      return;
    }
    _doSwitchToImage();
  } else {
    // Hide upload pane if it's showing (user clicked back to pitch before uploading)
    hideImageUploadPane();
    if (S.appMode !== 'image') {
      // Already in pitch mode — restore toolbar + side panel via mode registry
      activateMode('pitch');
      return;
    }
    // If there's work on the image, confirm before switching
    if (hasCanvasWork()) {
      showModeSwitchModal('Switching to Tactical Board will erase all elements on your image. Are you sure?', () => {
        exitImageMode(); // exitImageMode calls activateMode('pitch')
      });
      return;
    }
    exitImageMode(); // exitImageMode calls activateMode('pitch')
  }
}
window.switchMode = switchMode;

function _doSwitchToImage() {
  // Apply image mode toolbar + side panel + mode buttons immediately
  activateMode('image');
  showImageUploadPane();
}

function showModeSwitchModal(message, onConfirm) {
  const modal = document.getElementById('mode-switch-modal');
  const msg = document.getElementById('mode-switch-msg');
  const confirmBtn = document.getElementById('mode-switch-confirm-btn');
  msg.textContent = message;
  modal.style.display = 'flex';
  // Replace confirm button listener (remove old ones)
  const newBtn = confirmBtn.cloneNode(true);
  confirmBtn.parentNode.replaceChild(newBtn, confirmBtn);
  newBtn.addEventListener('click', () => {
    modal.style.display = 'none';
    onConfirm();
  });
}

function closeModeSwitch() {
  document.getElementById('mode-switch-modal').style.display = 'none';
}
window.closeModeSwitch = closeModeSwitch;

// ─── Mobile Mode Dropdown ────────────────────────────────────────────────────
function toggleModeDropdown() {
  const menu = document.getElementById('mode-dropdown-menu');
  menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
}
window.toggleModeDropdown = toggleModeDropdown;

function selectModeDropdown(mode) {
  document.getElementById('mode-dropdown-menu').style.display = 'none';
  // switchMode handles button/label sync via the mode registry
  switchMode(mode);
}
window.selectModeDropdown = selectModeDropdown;

// Close dropdown when tapping elsewhere
document.addEventListener('click', e => {
  const dd = document.getElementById('mode-dropdown');
  if (dd && !dd.contains(e.target)) {
    document.getElementById('mode-dropdown-menu').style.display = 'none';
  }
});

// Expose teamContext as a live getter so inline onclick handlers can read it
Object.defineProperty(window, 'teamContext', { get: () => S.teamContext });

// ─── Link Tool State ────────────────────────────────────────────────────────
let _linkStartPlayer = null;
let _linkHighlight = null;

// ─── Marker Chain State ────────────────────────────────────────────────────
// Each click with the marker tool places a circle and auto-connects it to
// the previously placed marker, forming a chain.
let _lastChainMarker = null;

// ─── Pair Tool State ────────────────────────────────────────────────────────
let _pairStartPlayer = null;
let _pairStartPos = null;      // first anchor position (Image Analysis free pair)
let _pairStartDot = null;      // temporary marker showing that first anchor

function _showPairStartDot(pos) {
  _hidePairStartDot();
  const ns = 'http://www.w3.org/2000/svg';
  _pairStartDot = document.createElementNS(ns, 'ellipse');
  _pairStartDot.setAttribute('cx', pos.x); _pairStartDot.setAttribute('cy', pos.y);
  _pairStartDot.setAttribute('rx', 17); _pairStartDot.setAttribute('ry', 6);
  _pairStartDot.setAttribute('fill', 'rgba(234,179,8,0.25)');
  _pairStartDot.setAttribute('stroke', '#FBBF24');
  _pairStartDot.setAttribute('stroke-width', '2');
  _pairStartDot.setAttribute('stroke-dasharray', '4,3');
  _pairStartDot.setAttribute('pointer-events', 'none');
  _pairStartDot.setAttribute('vector-effect', 'non-scaling-stroke');
  S.svg.appendChild(_pairStartDot);
}
function _hidePairStartDot() {
  if (_pairStartDot) { _pairStartDot.remove(); _pairStartDot = null; }
}

// ─── Image Tool State ──────────────────────────────────────────────────────
// Where on the pitch the user clicked when arming the image tool. The actual
// placement happens after the file picker resolves, so we stash the point.
let _pendingImagePoint = null;

// Process an image file: downscale to keep saves lean, then convert to a
// data URL. Returns { dataUrl, width, height } or { error }. Files >5MB are
// rejected outright; everything else is canvas-resized to ~400px max edge.
async function _processImageFile(file) {
  if (!file || !file.type || !file.type.startsWith('image/')) {
    return { error: 'Please pick an image file (PNG, JPG, etc).' };
  }
  if (file.size > 8 * 1024 * 1024) {
    return { error: 'That file is over 8MB. Try a smaller image.' };
  }
  const dataUrl = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Could not read file'));
    r.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('Could not decode image'));
    i.src = dataUrl;
  });
  const MAX = 400;
  let W = img.naturalWidth, H = img.naturalHeight;
  const origW = W, origH = H;
  if (W > MAX || H > MAX) {
    if (W >= H) { H = Math.round(H * (MAX / W)); W = MAX; }
    else        { W = Math.round(W * (MAX / H)); H = MAX; }
  }
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, W, H);
  // PNG to keep transparency for logos with alpha; JPEG otherwise to save space.
  const usePng = file.type === 'image/png';
  const out = canvas.toDataURL(usePng ? 'image/png' : 'image/jpeg', 0.85);
  // Hard cap on the encoded size — bigger than this and the saved analysis
  // is going to bloat fast.
  if (out.length > 600 * 1024) {
    return { error: 'Image too large after compression. Try a smaller or simpler image.' };
  }
  return { dataUrl: out, width: origW, height: origH };
}

async function _placeImageFromFile(file, x, y) {
  const result = await _processImageFile(file);
  if (!result || result.error) {
    showNotification(result?.error || t('msg.couldNotLoadImage'), 'error', 4000);
    return;
  }
  S.pushUndo();
  const el = addImage(x, y, result.dataUrl, result.width, result.height);
  if (el) {
    setTool('select');
    select(el);
    trackElementInserted('image');
    const u = getCurrentUser();
    if (u) logAction(u.uid, u.email, 'element_inserted', { element: 'image' }).catch(() => {});
  }
}

// Wire the hidden file input and drag-drop on the canvas
(function setupImageHandlers() {
  const tryWire = () => {
    const input = document.getElementById('image-tool-file-input');
    if (!input || !S.svg) { setTimeout(tryWire, 100); return; }
    input.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) { _pendingImagePoint = null; return; }
      // If the user used the panel's "Replace image" button, swap the source
      // on the currently selected image. Otherwise place a new one.
      if (S.selectedEl && S.selectedEl.dataset.type === 'image' && !_pendingImagePoint) {
        const result = await _processImageFile(file);
        if (result.error) { showNotification(result.error, 'error', 4000); return; }
        S.pushUndo();
        const img = S.selectedEl.querySelector('.image-bitmap');
        if (img) img.setAttribute('href', result.dataUrl);
        S.selectedEl.dataset.imgHref = result.dataUrl;
        return;
      }
      const pt = _pendingImagePoint || { x: 350, y: 240 };
      _pendingImagePoint = null;
      await _placeImageFromFile(file, pt.x, pt.y);
    });
    // Drag-drop image files anywhere on the SVG canvas
    S.svg.addEventListener('dragover', (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }
    });
    S.svg.addEventListener('drop', async (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file || !file.type || !file.type.startsWith('image/')) return;
      e.preventDefault();
      const pt = S.getSVGPoint(e);
      await _placeLogoFromFile(file, pt.x, pt.y);
    });
  };
  tryWire();
})();

// ─── Pitch Logos ────────────────────────────────────────────────────────────
// Team crests placed as a faint background layer behind everything, so an
// analysis can carry club branding without it taking over. A logo is just an
// `image` element (so it inherits drag / resize / opacity / export / copy-paste)
// tagged data-is-logo, started faint, and sent to the back of the objects layer.
// Added from the Annotations toolbar (Logo). A logo can be LOCKED (click-through)
// so players can be selected over it; the Logos roster in the Selection tab
// still lists locked logos so they can be re-selected / unlocked.
const LOGO_DEFAULT_OPACITY = 0.15;
const MAX_LOGOS = 6;

function _currentLogos() {
  return Array.from(document.querySelectorAll('#objects-layer > g'))
    .filter(g => g.dataset.type === 'image' && g.dataset.isLogo === '1');
}

// Toggle click-through. Inline pointer-events styles round-trip through the
// innerHTML save/load serialization, so a locked logo stays locked after reload.
function setLogoLocked(el, on) {
  el.dataset.locked = on ? '1' : '';
  const pe = on ? 'none' : '';
  const bmp = el.querySelector('.image-bitmap');
  const hit = el.querySelector('.image-hit');
  if (bmp) bmp.style.pointerEvents = pe;
  if (hit) hit.style.pointerEvents = pe;
}

window.addPitchLogo = function() {
  if (_currentLogos().length >= MAX_LOGOS) {
    showNotification(tf('msg.maxLogos', { n: MAX_LOGOS }), 'info', 3500);
    return;
  }
  const input = document.getElementById('pitch-logo-file-input');
  if (input) input.click();
};

async function _placeLogoFromFile(file, x = 350, y = 240) {
  const result = await _processImageFile(file);
  if (!result || result.error) {
    showNotification(result?.error || t('msg.couldNotLoadImage'), 'error', 4000);
    return;
  }
  S.pushUndo();
  const el = addImage(x, y, result.dataUrl, result.width, result.height);
  if (!el) return;
  el.dataset.isLogo = '1';
  el.dataset.imgOpacity = String(LOGO_DEFAULT_OPACITY);
  const bmp = el.querySelector('.image-bitmap');
  if (bmp) bmp.setAttribute('opacity', String(LOGO_DEFAULT_OPACITY));
  // Send to the back so it reads as a background watermark behind everything.
  S.objectsLayer.insertBefore(el, S.objectsLayer.firstChild);
  setTool('select');
  select(el);
  trackElementInserted('logo');
  refreshLogoList();
}

const _LOCK_ICON = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><rect x="3.5" y="7" width="9" height="6.5" rx="1.2" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 7V5.2a2.5 2.5 0 015 0V7" stroke="currentColor" stroke-width="1.3"/></svg>';
const _UNLOCK_ICON = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><rect x="3.5" y="7" width="9" height="6.5" rx="1.2" stroke="currentColor" stroke-width="1.3"/><path d="M5.5 7V5.2a2.5 2.5 0 014.9-.6" stroke="currentColor" stroke-width="1.3"/></svg>';

function refreshLogoList() {
  const section = document.getElementById('logo-roster-section');
  const wrap = document.getElementById('pitch-logo-list');
  if (!section || !wrap) return;
  const logos = _currentLogos();
  const countEl = document.getElementById('pitch-logo-count');
  if (countEl) countEl.textContent = logos.length ? `${logos.length}/${MAX_LOGOS}` : '';
  section.style.display = logos.length ? '' : 'none';
  wrap.innerHTML = '';
  logos.forEach((g, i) => {
    const href = g.dataset.imgHref || g.querySelector('.image-bitmap')?.getAttribute('href') || '';
    const locked = g.dataset.locked === '1';
    const row = document.createElement('div');
    row.className = 'logo-chip' + (locked ? ' locked' : '');
    const thumb = document.createElement('img');
    thumb.className = 'logo-chip-thumb'; thumb.src = href; thumb.alt = '';
    const label = document.createElement('span');
    label.className = 'logo-chip-label'; label.textContent = `Logo ${i + 1}${locked ? ' · locked' : ''}`;
    const lockBtn = document.createElement('button');
    lockBtn.className = 'logo-chip-lock'; lockBtn.title = locked ? 'Unlock' : 'Lock';
    lockBtn.innerHTML = locked ? _LOCK_ICON : _UNLOCK_ICON;
    const remove = document.createElement('button');
    remove.className = 'logo-chip-remove'; remove.title = 'Remove logo'; remove.textContent = '×';
    const pick = () => { setTool('select'); select(g); };
    thumb.addEventListener('click', pick);
    label.addEventListener('click', pick);
    lockBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nowLocked = !locked;
      setLogoLocked(g, nowLocked);
      if (nowLocked) { if (S.selectedEl === g) deselect(); }
      else { setTool('select'); select(g); }
      refreshLogoList();
    });
    remove.addEventListener('click', (e) => {
      e.stopPropagation();
      S.pushUndo();
      if (S.selectedEl === g) deselect();
      g.remove();
      refreshLogoList();
    });
    row.append(thumb, label, lockBtn, remove);
    wrap.appendChild(row);
  });
}
window.refreshLogoList = refreshLogoList;

// Keep the roster in sync when the Selection tab is opened (covers logos
// restored from a saved analysis, undo/redo, etc. without threading a callback
// through every mutation path).
(function hookLogoListRefresh() {
  const prev = window.switchTab;
  window.switchTab = function(name) {
    if (typeof prev === 'function') prev(name);
    if (name === 'element') { refreshLogoList(); refreshLockedBar(); }
  };
})();

(function wireLogoInput() {
  const tryWire = () => {
    const input = document.getElementById('pitch-logo-file-input');
    if (!input) { setTimeout(tryWire, 100); return; }
    input.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file) await _placeLogoFromFile(file);
    });
  };
  tryWire();
})();

// ─── Net-Zone Tool State ──────────────────────────────────────────────────
let _netZonePlayers = [];       // accumulated player IDs (Tactical Board mode)
let _netZoneHighlights = [];    // highlight ring SVG elements
let _netZonePreview = null;     // live preview polygon
let _netZoneCoords = [];        // accumulated {x,y} points (legacy free zones)
let _netZoneVertexDots = [];    // small vertex marker SVGs for image mode
let _netZoneDraftMarkers = [];  // circles minted DURING unit drafting (removed on cancel)
// Player Marker is a normal placement tool; this shim (still called from
// imagemode.js on exit) just drops back to the select tool.
window.toggleMarkPlayer = function(on) {
  const turnOn = on === undefined ? S.tool !== 'mark-player' : !!on;
  setTool(turnOn ? 'mark-player' : 'select');
};

// ─── "Done" banner for continuous Image-Analysis tools ──────────────────────
// Detect Player / Unit / Chain keep you clicking; a Done button at
// the top makes it obvious how to stop (drops back to the select tool).
const _DONE_TOOL_LABELS = {
  'detect-player': 'Detecting players — tap the ones the detector missed',
  'net-zone':      'Building a unit — click players, then the first again to close',
  'marker':        'Building a chain — click players to add them',
  // Free Zone shows no Done button: the shape rubber-bands to the cursor while
  // drawing, so travelling up to a button warps it and reads as "still drawing".
  // Double-click is the finish gesture, so say that instead.
  'freeform':      'Drawing a free zone — <b>double-click to finish</b> · or click your first point',
};
const _NO_DONE_BUTTON = new Set(['freeform']);
let _doneBannerEl = null;
function _showToolDoneBanner(label, opts = {}) {
  if (!_doneBannerEl) {
    _doneBannerEl = document.createElement('div');
    _doneBannerEl.id = 'tool-done-banner';
    _doneBannerEl.style.cssText =
      'position:absolute;top:70px;left:50%;transform:translateX(-50%);z-index:61;' +
      'display:flex;align-items:center;gap:12px;padding:8px 8px 8px 18px;border-radius:22px;' +
      'background:rgba(16,18,17,0.92);border:1px solid rgba(52,211,153,0.4);' +
      'box-shadow:0 4px 24px rgba(0,0,0,0.45);color:#eef4f0;' +
      'font:600 12.5px Manrope,system-ui,sans-serif;white-space:nowrap;';
    (document.getElementById('canvas-wrap') || document.body).appendChild(_doneBannerEl);
  }
  _doneBannerEl.innerHTML = `<span>${label}</span>` +
    (opts.noButton ? '' :
      `<button onclick="setTool('select')" style="pointer-events:auto;cursor:pointer;` +
      `background:#34D399;color:#0d1a12;border:none;border-radius:14px;padding:5px 16px;` +
      `font:700 11px Manrope,sans-serif">Done</button>`);
  _doneBannerEl.style.padding = opts.noButton ? '9px 18px' : '8px 8px 8px 18px';
  _doneBannerEl.style.display = 'flex';
}
function _hideToolDoneBanner() { if (_doneBannerEl) _doneBannerEl.style.display = 'none'; }

// Leaving Image Analysis with a continuous tool still armed left its banner
// sitting over whatever came next — build a chain, switch to Session Builder,
// and "Building a chain — click players to add them" is still floating above
// the Drill Library. The banner is only ever shown for S.appMode === 'image'
// (see setTool), but nothing re-ran setTool on the way out, so it just stayed.
//
// Dropping back to the select tool rather than only hiding the banner: the
// tool would otherwise still be armed on return, with nothing on screen left
// to say so. This is what the banner's own Done button does.
window._exitContinuousTool = function () {
  if (_DONE_TOOL_LABELS[S.tool]) setTool('select');
  else _hideToolDoneBanner();
};

// Snap a circle-placement click to a detected player: the circle lands at
// their feet, sized to their body width (nearer player → bigger circle) and
// coloured by the player's detected team. Returns null when the click isn't
// on a detected player, so clicking open grass still places manually —
// detection mistakes never block the coach.
// Vertical drop so the circle sits BELOW the player's feet (they stand at the
// top of the ring) rather than centred on the boots. Equals the ring's ry at
// the snapped scale, so the player's feet land on the ring's top edge.
function _markerFeetDrop(scale) { return 5.4 * scale; }

function _snapToDetectedPlayer(pt) {
  if (S.appMode !== 'image') return null;
  const d = findPlayerAt(pt.x, pt.y);
  if (!d) return null;
  const scale = Math.max(0.7, Math.min(3, (d.w * 0.62) / 17));
  return {
    x: d.cx, y: d.feetY + _markerFeetDrop(scale),
    scale,
    color: d.teamColor || null,
    rgb: d.teamRGB || null
  };
}

// Turn a click on a PHOTOGRAPHED player into a real element.
//
// Image Analysis has nothing placed to click: the players are pixels in the
// coach's photo. Tools that join two ELEMENTS therefore have nothing to work
// with until one exists, and every click falls through to "empty area".
// This marks the detected player under the click — same snap, same size, same
// team colour the Chain tool uses — and hands back the circle so the caller
// can treat it exactly like one the coach had placed earlier.
//
// Returns null when the click is not on a detected player, so open grass
// still means "nothing here" and the caller decides what that means. Pushes
// undo itself, because it is the click that changed the document.
function _markDetectedPlayerAt(pt) {
  if (S.appMode !== 'image') return null;
  const snap = _snapToDetectedPlayer(pt);
  if (!snap) return null;
  S.pushUndo();
  const m = addMarker(snap.x, snap.y);
  if (!m) return null;
  m.dataset.scale = snap.scale.toFixed(2);
  _applyTeamColorToMarker(m, snap);
  applyTransform(m);
  trackElementInserted(m.dataset.type);
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'element_inserted', { element: m.dataset.type }).catch(() => {});
  return m;
}

// Tint a snapped circle with the player's team colour (rim + soft fill).
function _applyTeamColorToMarker(m, snap) {
  if (!snap?.color) return;
  m.dataset.borderColor = snap.color;
  m.querySelector('.marker-rim')?.setAttribute('fill', snap.color);
  const bg = `rgba(${snap.rgb.join(',')},0.18)`;
  m.dataset.bgColor = bg;
  m.querySelector('.marker-ellipse')?.setAttribute('fill', bg);
  _recolorMarkerLinks(m);
}

// Chain links take the colour of the circle they leave from. The team
// colour can land ~300ms after the circle is placed (detectAt is async), so
// the link has to be repainted whenever its start circle is recoloured.
function _recolorMarkerLinks(m) {
  document.querySelectorAll('#objects-layer [data-type="link"]').forEach(link => {
    if (link.dataset.player1 !== m.id) return;
    link.dataset.linkColor = m.dataset.borderColor;
    updateLink(link);
  });
}

// Smart circle tools: a marker was just placed manually at (pt) because no
// player was already recognised there. Run a tight local detection at that
// spot in the background; if a player IS there, snap the marker onto their
// feet, size and colour it — and register the player for future hovers.
function _smartRefineMarker(el, pt, onDone) {
  if (S.appMode !== 'image' || !isDetectionReady() || !el) return;
  detectAt(pt.x, pt.y, { synthetic: false }).then(d => {
    if (!d || !el.isConnected) return;
    const scale = Math.max(0.7, Math.min(3, (d.w * 0.62) / 17));
    el.dataset.cx = d.cx; el.dataset.cy = d.feetY + _markerFeetDrop(scale);
    el.dataset.scale = scale.toFixed(2);
    _applyTeamColorToMarker(el, { color: d.teamColor, rgb: d.teamRGB });
    applyTransform(el);
    updateAllLinks(); updateAllNetZones();
    flashDetection(d);
    if (onDone) onDone();
  }).catch(() => {});
}

// Same, for elements positioned purely by cx/cy (Callout tag, Highlight spot).
function _smartRefinePoint(el, pt, onMove) {
  if (S.appMode !== 'image' || !isDetectionReady() || !el) return;
  detectAt(pt.x, pt.y, { synthetic: false }).then(d => {
    if (!d || !el.isConnected) return;
    el.dataset.cx = d.cx; el.dataset.cy = d.feetY;
    if (onMove) onMove(el);
    flashDetection(d);
  }).catch(() => {});
}

function clearLinkHighlight() {
  if (_linkHighlight) {
    _linkHighlight.remove();
    _linkHighlight = null;
  }
}

function highlightLinkStart(playerEl) {
  clearLinkHighlight();
  const cx = parseFloat(playerEl.dataset.cx);
  const cy = parseFloat(playerEl.dataset.cy);
  const ns = 'http://www.w3.org/2000/svg';
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('id', 'link-start-ring');
  g.setAttribute('pointer-events', 'none');
  // White glow background
  const bg = document.createElementNS(ns, 'circle');
  bg.setAttribute('cx', cx); bg.setAttribute('cy', cy);
  bg.setAttribute('r', '24');
  bg.setAttribute('fill', 'rgba(255,255,255,0.25)');
  bg.setAttribute('stroke', 'none');
  // Thick animated border ring
  const ring = document.createElementNS(ns, 'circle');
  ring.setAttribute('cx', cx); ring.setAttribute('cy', cy);
  ring.setAttribute('r', '24');
  ring.setAttribute('fill', 'none');
  ring.setAttribute('stroke', 'rgba(255,255,255,0.85)');
  ring.setAttribute('stroke-width', '3.5');
  ring.setAttribute('stroke-dasharray', '6,4');
  g.appendChild(bg);
  g.appendChild(ring);
  S.playersLayer.appendChild(g);
  _linkHighlight = g;
}

// ─── SVG Click ────────────────────────────────────────────────────────────────
S.svg.addEventListener('click', e => {
  if (S.dragMoved) return;
  if (S.tool === 'freeform') return; // handled by freeform click handler
  // A dragged zone was already created on mouseup. The click that follows the
  // same gesture would otherwise drop a second, default-sized one at the
  // release point — which is the bug this whole gesture replaces. Checked
  // before pushUndo, so the dead click does not cost an undo entry either.
  if (_zoneDragJustEnded) { _zoneDragJustEnded = false; return; }

  // ── Detect Player tool: register a player at the click, no marker placed ────
  if (S.tool === 'detect-player' && S.appMode === 'image') {
    const pt = S.getSVGPoint(e);
    detectAt(pt.x, pt.y, { synthetic: true }).then(d => { if (d) flashDetection(d); });
    return;
  }

  // ── Link tool handling ────────────────────────────────────────────────────
  if (S.tool === 'link') {
    let clickedEl = e.target.closest('[data-type="player"]') || e.target.closest('[data-type="referee"]') || e.target.closest('[data-type="marker"]');
    // On a photo there is nothing placed to hit, so without this every click
    // misses the test above and cancels — Connect looked broken in Image
    // Analysis while the detections it needed were sitting right there. Mark
    // the detected player and carry on with a real element, which is what the
    // Chain tool has always done. A no-op outside image mode.
    let justMarked = false;
    if (!clickedEl) {
      clickedEl = _markDetectedPlayerAt(S.getSVGPoint(e));
      justMarked = !!clickedEl;
    }
    if (!clickedEl) {
      // Genuinely empty — no element, and no player the detector found.
      // Cancels, as it always has; Detect Player is the way to add one the
      // detector missed.
      _linkStartPlayer = null;
      clearLinkHighlight();
      return;
    }
    if (!_linkStartPlayer) {
      // First click — store the start player
      _linkStartPlayer = clickedEl;
      highlightLinkStart(clickedEl);
      return;
    }
    // Second click
    if (clickedEl === _linkStartPlayer || clickedEl.id === _linkStartPlayer.id) {
      // Same player — cancel
      _linkStartPlayer = null;
      clearLinkHighlight();
      return;
    }
    // Create the connection and continue chain — second player becomes new start
    // One click, one undo: _markDetectedPlayerAt has already pushed if it just
    // marked this player, and pushing again here would split a single click
    // into two steps — the coach would undo once, watch the line vanish, and
    // find the circle they never asked for on its own still sitting there.
    if (!justMarked) S.pushUndo();
    const link = addLink(_linkStartPlayer.id, clickedEl.id);
    if (link) {
      trackElementInserted('connect');
      maybeSendPitchSnapshot();
      const u = getCurrentUser();
      if (u) logAction(u.uid, u.email, 'element_inserted', { element: 'connect' }).catch(() => {});
    }
    // Chain: make the second player the new start for the next connection
    _linkStartPlayer = clickedEl;
    clearLinkHighlight();
    highlightLinkStart(clickedEl);
    return;
  }

  // ── Pair tool handling ───────────────────────────────────────────────────
  if (S.tool === 'pair') {
    // Image Analysis: pair two players → a "duel" ellipse, no circles shown.
    // Each click resolves to a POSITION (an existing circle's centre, a
    // detected player's feet, or the raw click) — the zone is drawn between
    // the two points and stands alone (free pair).
    if (S.appMode === 'image') {
      const pt = S.getSVGPoint(e);
      const el = e.target.closest('[data-type="marker"],[data-type="player"],[data-type="referee"]');
      let pos;
      if (el) pos = { x: parseFloat(el.dataset.cx), y: parseFloat(el.dataset.cy) };
      else { const snap = _snapToDetectedPlayer(pt); pos = snap ? { x: snap.x, y: snap.y } : { x: pt.x, y: pt.y }; }
      if (!_pairStartPos) { _pairStartPos = pos; _showPairStartDot(pos); return; }
      _hidePairStartDot();
      S.pushUndo();
      const pair = addFreePair(_pairStartPos.x, _pairStartPos.y, pos.x, pos.y);
      if (pair) {
        trackElementInserted('pair');
        maybeSendPitchSnapshot();
        const u = getCurrentUser();
        if (u) logAction(u.uid, u.email, 'element_inserted', { element: 'pair' }).catch(() => {});
      }
      _pairStartPos = null;
      setTool('select');
      if (pair) select(pair);
      return;
    }
    const clickedEl = e.target.closest('[data-type="player"]') || e.target.closest('[data-type="referee"]');
    if (!clickedEl) {
      _pairStartPlayer = null;
      clearLinkHighlight();
      return;
    }
    if (!_pairStartPlayer) {
      _pairStartPlayer = clickedEl;
      highlightLinkStart(clickedEl);
      return;
    }
    if (clickedEl === _pairStartPlayer || clickedEl.id === _pairStartPlayer.id) {
      _pairStartPlayer = null;
      clearLinkHighlight();
      return;
    }
    S.pushUndo();
    const pair = addPair(_pairStartPlayer.id, clickedEl.id);
    if (pair) {
      trackElementInserted('pair');
      maybeSendPitchSnapshot();
      const u = getCurrentUser();
      if (u) logAction(u.uid, u.email, 'element_inserted', { element: 'pair' }).catch(() => {});
    }
    _pairStartPlayer = null;
    clearLinkHighlight();
    setTool('select');
    if (pair) select(pair);
    return;
  }

  // ── Net-Zone (Unit) tool handling ────────────────────────────────────────
  if (S.tool === 'net-zone') {
    // ── Image Analysis mode: anchor the zone to circles (markers) ─────────
    // Click an existing circle to add it to the unit; click open grass to
    // drop a NEW circle there. The zone tracks the circles, so dragging a
    // circle later reshapes the unit. Close: click the first circle again,
    // or double-click, or press Enter.
    if (S.appMode === 'image') {
      const anchor = e.target.closest('[data-type="marker"],[data-type="player"],[data-type="referee"]');
      if (anchor) {
        // Clicking the first circle again closes the unit
        if (_netZonePlayers.length >= 3 && anchor.id === _netZonePlayers[0]) { closeNetZone(); return; }
        if (_netZonePlayers.includes(anchor.id)) return;
        if (_netZonePlayers.length === 0) S.pushUndo();
        _netZonePlayers.push(anchor.id);
      } else {
        const pt = S.getSVGPoint(e);
        if (_netZonePlayers.length === 0) S.pushUndo();
        const snap = _snapToDetectedPlayer(pt);
        const m = addMarker(snap ? snap.x : pt.x, snap ? snap.y : pt.y);
        if (snap) {
          m.dataset.scale = snap.scale.toFixed(2);
          _applyTeamColorToMarker(m, snap);
          applyTransform(m);
        } else {
          _smartRefineMarker(m, pt, () => updateNetZonePreview());
        }
        trackElementInserted('marker');
        _netZoneDraftMarkers.push(m);
        _netZonePlayers.push(m.id);
      }
      updateNetZonePreview();
      const n = _netZonePlayers.length;
      if (n < 3) {
        S.selInfo.innerHTML = `<strong>Unit</strong><br><span style="font-size:10px;color:var(--text-muted)">${n}/3 circles · click players on the image (or existing circles) — ${3 - n} more to go</span>`;
      } else {
        S.selInfo.innerHTML = `<strong>Unit</strong><br><span style="font-size:10px;color:var(--text-muted)">${n} circles · add more, or click the first circle / double-click to close</span>`;
      }
      return;
    }

    // ── Tactical Board mode: click on players to anchor zone ─────────────
    const clickedEl = e.target.closest('[data-type="player"]') || e.target.closest('[data-type="referee"]');
    if (!clickedEl) {
      // Click on empty area: close zone if 3+ players, else cancel
      if (_netZonePlayers.length >= 3) {
        closeNetZone();
      } else {
        cancelNetZone();
        _showNetZoneHint();
      }
      return;
    }
    const pid = clickedEl.id;
    // Click first player again to close (if 3+)
    if (_netZonePlayers.length >= 3 && pid === _netZonePlayers[0]) {
      closeNetZone();
      return;
    }
    // Skip if already in the list
    if (_netZonePlayers.includes(pid)) return;
    // Add player to zone
    _netZonePlayers.push(pid);
    highlightLinkStart(clickedEl);
    _netZoneHighlights.push(_linkHighlight);
    _linkHighlight = null;
    updateNetZonePreview();
    // Update hint
    const n = _netZonePlayers.length;
    if (n < 3) {
      S.selInfo.innerHTML = `<strong>Unit</strong><br><span style="font-size:10px;color:var(--text-muted)">${n}/3 players selected · click ${3 - n} more</span>`;
    } else {
      S.selInfo.innerHTML = `<strong>Unit</strong><br><span style="font-size:10px;color:var(--text-muted)">${n} players · click more or click pitch to close</span>`;
    }
    return;
  }

  const pt = S.getSVGPoint(e);
  let placed = null;
  if (S.tool !== 'select' && S.tool !== 'arrow') S.pushUndo();
  // Training drill mode: spawn players without numbers (drills don't use jersey #s)
  const _noNum = document.body.classList.contains('training-drill-mode') ? '' : undefined;
  if (S.tool === 'player-a') placed = addPlayer(pt.x, pt.y, 'a', _noNum);
  else if (S.tool === 'player-b') placed = addPlayer(pt.x, pt.y, 'b', _noNum);
  else if (S.tool === 'player-joker') placed = addPlayer(pt.x, pt.y, 'joker', _noNum);
  else if (S.tool === 'ball') placed = addBall(pt.x, pt.y);
  else if (S.tool === 'cone') placed = addCone(pt.x, pt.y);
  else if (S.tool === 'disc-cone') placed = addDiscCone(pt.x, pt.y);
  else if (S.tool === 'small-goal') placed = addSmallGoal(pt.x, pt.y);
  else if (S.tool === 'ladder') placed = addLadder(pt.x, pt.y);
  else if (S.tool === 'pole') placed = addPole(pt.x, pt.y);
  else if (S.tool === 'mannequin') placed = addMannequin(pt.x, pt.y);
  else if (S.tool === 'hoop') placed = addHoop(pt.x, pt.y);
  else if (S.tool === 'referee') placed = addReferee(pt.x, pt.y);
  else if (S.tool === 'shadow-circle') { placed = addShadow(pt.x, pt.y, 'shadow-circle', { fromClick: true }); _noteZonePlaced(placed); }
  else if (S.tool === 'shadow-rect') { placed = addShadow(pt.x, pt.y, 'shadow-rect', { fromClick: true }); window.stampZonePurpose(placed); _noteZonePlaced(placed); }
  else if (S.tool === 'spotlight') {
    // Snap the highlight beam to a detected player's feet
    const snap = _snapToDetectedPlayer(pt);
    placed = addSpotlight(snap ? snap.x : pt.x, snap ? snap.y : pt.y);
    if (!snap) _smartRefinePoint(placed, pt, el => applyTransform(el));
  }
  else if (S.tool === 'zoom') {
    const snapZ = _snapToDetectedPlayer(pt);
    placed = addZoom(snapZ ? snapZ.x : pt.x, snapZ ? snapZ.y : pt.y);
  }
  else if (S.tool === 'vision') placed = addVision(pt.x, pt.y);
  else if (S.tool === 'textbox') placed = addTextBox(pt.x, pt.y);
  else if (S.tool === 'headline') {
    placed = addHeadline(pt.x, pt.y);
    // Over a photo, transparent headline text is hard to read, so default to a
    // background in Image Analysis (the Tactical Board's solid pitch doesn't
    // need it). Uses the standard dark background opacity.
    if (placed && S.appMode === 'image') { placed.dataset.hlBg = 'rgba(0,0,0,0.5)'; rewrapHeadline(placed); }
  }
  else if (S.tool === 'tag') {
    // Callout anchors to the detected player's feet so the pointer line
    // and label stay attached to the right spot on the pitch
    const snap = _snapToDetectedPlayer(pt);
    placed = addTag(snap ? snap.x : pt.x, snap ? snap.y : pt.y);
    if (!snap) _smartRefinePoint(placed, pt, el => repositionTag(el));
  }
  else if (S.tool === 'image') {
    // Image tool doesn't place synchronously — it opens the file picker.
    // _pendingImagePoint stores where the user clicked so we can drop the
    // image there once the file finishes processing.
    _pendingImagePoint = { x: pt.x, y: pt.y };
    document.getElementById('image-tool-file-input').click();
    // Bail out of the rest of this click handler — placement happens in the
    // file input's change handler.
    return;
  }
  else if (S.tool === 'marker' || S.tool === 'mark-player') {
    // Both place a circle on the player (snapped to a detection, team-coloured).
    // 'marker' = the Chain tool: also chains a link to the previous circle.
    // 'mark-player' = Player Marker: a single circle, no line.
    const snap = _snapToDetectedPlayer(pt);
    placed = addMarker(snap ? snap.x : pt.x, snap ? snap.y : pt.y);
    if (snap) {
      placed.dataset.scale = snap.scale.toFixed(2);
      _applyTeamColorToMarker(placed, snap);
      applyTransform(placed);
    } else {
      _smartRefineMarker(placed, pt);   // maybe a player the auto-pass missed
    }
    if (S.tool === 'marker') {
      if (placed && _lastChainMarker) {
        const link = addLink(_lastChainMarker.id, placed.id, {
          color: _lastChainMarker.dataset.borderColor,
          style: 'solid',
        });
        if (link) {
          trackElementInserted('connect');
          const u2 = getCurrentUser();
          if (u2) logAction(u2.uid, u2.email, 'element_inserted', { element: 'connect' }).catch(() => {});
        }
      }
      _lastChainMarker = placed;
    }
    // Stay in tool (keep marking) — handled below
  }
  if (placed) {
    const elType = placed.dataset.type;

    /* Selection comes FIRST, before any tracking or logging.

       Anything in _SELECT_ON_PLACE stays SELECTED after placing; see that set
       for which, and why the rest stay in placement mode.

       The order is the whole point. This sat below the snapshot and the
       Firestore write, which are no-ops when nobody is signed in and are not
       when somebody is. So it worked every time I tried it signed out and never
       once for a signed-in coach: a throw anywhere in that analytics run took
       the selection down with it. Nothing a coach sees on the board should wait
       on a network call, so the tracking now sits after this and inside a
       guard. */
    if (_SELECT_ON_PLACE.has(elType)) finishInsert(placed);

    try {
      trackElementInserted(elType);
      maybeSendPitchSnapshot();
      // Log element insertion to Firestore
      const u = getCurrentUser();
      const _meta = { element: elType };
      // Which ball, not merely that it was a ball. The three styles are a new
      // choice, and the only way to find out whether Ghost earns its place in
      // the flyout is to see how often it is the one that gets placed.
      if (elType === 'ball') _meta.ballStyle = placed.dataset.ballStyle || 'plain';
      if (u) logAction(u.uid, u.email, 'element_inserted', _meta).catch(() => {});
    } catch (err) {
      console.error('[insert] tracking failed, element placed anyway', err);
    }
  }
  else if (S.tool === 'select') {
    // Only deselect if click was on empty pitch, not on an element, and no marquee just ended
    if (!e.target.closest('[data-type]') && !_marqueeJustEnded) deselect();
  }
  _marqueeJustEnded = false;
});

// ─── Marquee Selection ──────────────────────────────────────────────────────
let _isMarqueeing = false;
let _marqueeJustEnded = false;
let _marqueeDidDrag = false;

// A click is never perfectly still: a hand moves the pointer a pixel or two
// between mousedown and mouseup. Treating ANY movement as a marquee drag set
// _marqueeJustEnded on almost every click, which then suppressed the
// click-to-deselect below — the element stayed selected and clicking the pitch
// appeared to do nothing. A drag has to clear this many pixels to count.
const MARQUEE_SLOP = 4;
let _marqueeOrigin = null;

S.svg.addEventListener('mousedown', e => {
  if (S.tool !== 'select') return;
  // Don't start marquee if clicking on an element or handle
  if (e.target.closest('[data-type]') || e.target.closest('[data-handle]')) return;
  // Don't start if dragging
  if (S.isDragging) return;
  // If there's a multi-selection and the grab lands inside it, drag the whole
  // group (move the selected area as one) rather than starting a new marquee.
  if (S.selectedEls.size > 1 && isPointInSelectionBounds(S.getSVGPoint(e))) {
    e.preventDefault();
    beginGroupDrag(e);
    return;
  }
  _isMarqueeing = true;
  _marqueeDidDrag = false;
  _marqueeOrigin = { x: e.clientX, y: e.clientY };
  startMarquee(e);
});

S.svg.addEventListener('mousemove', e => {
  if (!_isMarqueeing) return;
  if (!_marqueeDidDrag && _marqueeOrigin) {
    const moved = Math.hypot(e.clientX - _marqueeOrigin.x, e.clientY - _marqueeOrigin.y);
    if (moved < MARQUEE_SLOP) return;   // still a click, not a drag
    _marqueeDidDrag = true;
  }
  updateMarquee(e);
});

S.svg.addEventListener('mouseup', e => {
  if (!_isMarqueeing) return;
  _isMarqueeing = false;
  if (_marqueeDidDrag) {
    endMarquee(e);
    // Only block click-to-deselect if a real marquee drag happened
    _marqueeJustEnded = true;
    setTimeout(() => { _marqueeJustEnded = false; }, 50);
  } else {
    // Was just a click (no drag) — clean up marquee rect and let click handler deselect
    endMarquee(e); // this removes the rect; returns early if too small
  }
});

// Also clean up if mouseup happens outside SVG
document.addEventListener('mouseup', () => {
  if (_isMarqueeing) {
    _isMarqueeing = false;
    _marqueeDidDrag = false;
    cleanupMarquee();
  }
});

// ─── Arrow Drawing ────────────────────────────────────────────────────────────
// Helper: get SVG point from mouse or touch event
function getEventPoint(e) {
  if (e.touches && e.touches.length) return S.getSVGPoint(e.touches[0]);
  if (e.changedTouches && e.changedTouches.length) return S.getSVGPoint(e.changedTouches[0]);
  return S.getSVGPoint(e);
}

function arrowStart(e) {
  if (S.tool !== 'arrow') return;
  e.preventDefault();
  const pt = getEventPoint(e);
  S.setArrowDrawing(true);
  S.setArrowStart(pt);
  const st = S.ARROW_STYLES[S.arrowType];
  const preview = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  preview.setAttribute('x1', pt.x); preview.setAttribute('y1', pt.y);
  preview.setAttribute('x2', pt.x); preview.setAttribute('y2', pt.y);
  preview.setAttribute('stroke', st.color); preview.setAttribute('stroke-width', '2.5');
  preview.setAttribute('stroke-linecap', 'round');
  if (st.dash) preview.setAttribute('stroke-dasharray', st.dash);
  if (st.marker !== 'none') preview.setAttribute('marker-end', st.marker);
  preview.setAttribute('opacity', '0.6'); preview.setAttribute('pointer-events', 'none');
  S.objectsLayer.appendChild(preview);
  S.setArrowPreview(preview);
}
S.svg.addEventListener('mousedown', arrowStart);
S.svg.addEventListener('touchstart', arrowStart, { passive: false });

function arrowMove(e) {
  if (!S.arrowDrawing || !S.arrowPreview) return;
  const pt = getEventPoint(e);
  S.arrowPreview.setAttribute('x2', pt.x); S.arrowPreview.setAttribute('y2', pt.y);
}
S.svg.addEventListener('mousemove', arrowMove);
S.svg.addEventListener('touchmove', arrowMove, { passive: false });

// ─── Default arrow style ─────────────────────────────────────────────────────
// Coaches asked to set a preferred arrow look once and have every new arrow use
// it. "Set as default" captures the selected arrow's full style; new arrows
// (drawn via the arrow tool) reproduce it. Persisted across sessions.
const DEFAULT_ARROW_KEY = 'tactica_default_arrow_v1';
function _readDefaultArrow() {
  try { return JSON.parse(localStorage.getItem(DEFAULT_ARROW_KEY) || 'null'); } catch (e) { return null; }
}
window.setArrowAsDefault = function() {
  const el = S.selectedEl;
  if (!el || el.dataset.type !== 'arrow') return;
  const line = el.querySelector('.arrow-line');
  const k = spawnRatio('arrow') || 1;
  const def = {
    type: el.dataset.arrowType || 'run',
    color: el.dataset.arrowColor || line?.getAttribute('stroke') || '#FFFFFF',
    dashStyle: el.dataset.arrowDashStyle || 'solid',
    // Sizes are stored in BOARD units. An arrow set as the default inside a
    // drill is already shrunk by the training ratio; saving that number raw
    // would carry the drill's scale onto the Board the next time, and the
    // round trip would shrink it again every visit.
    width: String(+(arrowWidthOf(el, line) / k).toFixed(3)),
    opacity: el.dataset.arrowOpacity || line?.getAttribute('opacity') || '0.95',
    headScale: String(+(parseFloat(el.dataset.arrowHeadScale || '1') / k).toFixed(3)),
  };
  try { localStorage.setItem(DEFAULT_ARROW_KEY, JSON.stringify(def)); } catch (e) {}
  S.setArrowType(def.type);   // so the next arrow also starts from this type
  showNotification(t('msg.defaultArrowSaved'), 'success', 2500);
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_arrow_default_set', { type: def.type }).catch(() => {});
};
// Stamp a freshly-drawn arrow with the saved default. It borrows the selection
// for the length of the call — the apply* helpers read S.selectedEl — and puts
// back whatever was there, without touching undo (arrowEnd already pushed one
// entry). It used to lean on finishInsert having selected the arrow; that is
// gone now that drawing one leaves the arrow tool armed.
function _applyDefaultArrowStyle(arrow) {
  const def = _readDefaultArrow();
  if (!def || !arrow) return;
  const prev = S.selectedEl;
  S.setSelectedEl(arrow);
  try {
    // Colour and dash are NOT touched here. They ARE the arrow type — a Run
    // is a white dashed line, a Pass a solid amber one — and ARROW_STYLES is
    // the only thing that gets to say so. Letting a saved default repaint
    // them made the Arrows group decorative: whatever you picked, you got
    // red and dashed, because that is what had once been saved.
    //
    // Scoping it to the matching type was not enough either: save a red Run
    // once and every Run is red for good, with no way back short of clearing
    // storage. "Set as default arrow" now carries size and opacity, which
    // are taste, and leaves identity to the type.
    //
    // float-bar.js has a MutationObserver that re-applies the flyout's pick
    // after this runs, put there for the same bug. It is now redundant —
    // nothing here contradicts the type any more — and it never worked, as
    // applyArrowType only repaints an arrow that is SELECTED, which a
    // freshly drawn one is not. Left in place rather than removed blind.
    // Size is taste and does carry across types, but it is stored in board
    // units, so it takes the current mode's ratio on the way out — exactly
    // what a fresh spawn gets.
    const k = spawnRatio('arrow') || 1;
    if (def.width) applyArrowWidth(String(+(parseFloat(def.width) * k).toFixed(2)));
    if (def.opacity) applyArrowOpacity(def.opacity);
    if (def.headScale) applyArrowHeadScale(String(+(parseFloat(def.headScale) * k).toFixed(3)));
  } catch (e) {}
  S.setSelectedEl(prev);
}

function arrowEnd(e) {
  if (!S.arrowDrawing || !S.arrowPreview) return;
  S.setArrowDrawing(false);
  const pt = getEventPoint(e);
  S.arrowPreview.remove();
  S.setArrowPreview(null);
  const dx = pt.x - S.arrowStart.x, dy = pt.y - S.arrowStart.y;
  if (Math.sqrt(dx*dx + dy*dy) > 10) {
    S.pushUndo();
    const arrow = addArrow(S.arrowStart.x, S.arrowStart.y, pt.x, pt.y, S.arrowType);
    /* Selected, not re-armed: like a zone, an arrow is something you style the
       moment it lands rather than one of a row you draw and leave alone. Style
       and selection first, logging after and guarded, for the same reason as
       the click handler: a signed-in coach must not lose the selection because
       a Firestore write went wrong. */
    if (arrow) {
      _applyDefaultArrowStyle(arrow);
      finishInsert(arrow, { dragBased: true });
      try { _logElementInserted('arrow'); } catch (err) { console.error('[insert] arrow tracking failed', err); }
    }
  }
}
S.svg.addEventListener('mouseup', arrowEnd);
S.svg.addEventListener('touchend', arrowEnd);

// ─── Zone Drawing (drag to size) ─────────────────────────────────────────────
// A zone used to arrive as a fixed 160x90 box dropped at the click, so the
// first thing anyone did with one was resize it. Press, drag, release now
// draws it at the size the coach actually wants — the same gesture arrows
// have always used.
//
// A press that barely moves still falls through to the old behaviour and
// drops the default box. That is deliberate: clicking to place is muscle
// memory for anyone who has used the tool until today, and a gesture that
// silently did nothing for a slightly-too-still hand would read as broken.
const ZONE_DRAG_MIN = 10;   // SVG units of travel before it counts as a drag
const ZONE_MIN_HALF = 6;    // keeps a long thin drag from being a hairline
let _zoneDraw = null;
let _zoneDragJustEnded = false;

function _isZoneTool(t) { return t === 'shadow-rect' || t === 'shadow-circle'; }

// The preview wears the shape's own resting look rather than a generic
// marquee, so what you drag out is what you get. The purpose picked in the
// flyout repaints the real zone a tick after it exists; there is nothing to
// borrow here yet, and a preview that changed colour on commit would be a
// worse lie than one that simply looks like an unstyled zone.
function _zoneBounds(start, pt) {
  const x0 = Math.min(start.x, pt.x), x1 = Math.max(start.x, pt.x);
  const y0 = Math.min(start.y, pt.y), y1 = Math.max(start.y, pt.y);
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2,
           hw: (x1 - x0) / 2, hh: (y1 - y0) / 2 };
}

function _paintZonePreview(d, pt) {
  const b = _zoneBounds(d.start, pt);
  if (d.type === 'shadow-rect') {
    d.preview.setAttribute('x', b.x0); d.preview.setAttribute('y', b.y0);
    d.preview.setAttribute('width', b.x1 - b.x0);
    d.preview.setAttribute('height', b.y1 - b.y0);
  } else {
    d.preview.setAttribute('cx', b.cx); d.preview.setAttribute('cy', b.cy);
    d.preview.setAttribute('rx', b.hw); d.preview.setAttribute('ry', b.hh);
  }
  return b;
}

function _killZonePreview() {
  if (_zoneDraw) { _zoneDraw.preview.remove(); _zoneDraw = null; }
}

function zoneStart(e) {
  if (!_isZoneTool(S.tool)) return;
  // A grab that lands on an existing element is that element's drag, not a
  // new zone — otherwise the tool would make it impossible to move what you
  // just drew without disarming first.
  if (e.target.closest && e.target.closest('[data-type]')) return;
  e.preventDefault();
  _killZonePreview();
  const pt = getEventPoint(e);
  const isRect = S.tool === 'shadow-rect';
  const preview = document.createElementNS('http://www.w3.org/2000/svg',
    isRect ? 'rect' : 'ellipse');
  // Dress the preview as the zone it is about to become. It used to be the
  // bare rect's own white-and-faded look, so dragging out a Press or a
  // Handmade square showed a Rondo the whole way and swapped colour at the
  // release — the preview contradicting the pick that was still lit in the
  // flyout. Rect zones carry a purpose; the ellipse has none, so it keeps
  // its own blue.
  const pur = isRect ? _zonePurposes[S.zonePurpose || 'possession'] : null;
  if (pur) {
    const fs = _fillStyles[pur.fillStyle] || _fillStyles.soft;
    preview.setAttribute('fill', _hexToRgba(pur.color, fs.fillAlpha));
    preview.setAttribute('stroke', _hexToRgba(pur.borderColor || pur.color, fs.strokeAlpha));
    preview.setAttribute('stroke-width', String(fs.strokeWidth));
    if (pur.border !== 'solid') preview.setAttribute('stroke-dasharray', '4,3');
  } else {
    preview.setAttribute('fill', 'rgba(79,156,249,0.18)');
    preview.setAttribute('stroke', 'rgba(255,255,255,0.5)');
    preview.setAttribute('stroke-width', '1.5');
    preview.setAttribute('stroke-dasharray', '4,3');
  }
  if (isRect) preview.setAttribute('rx', '4');
  // No data-type: the zone flyout watches this layer for an added
  // shadow-rect so it can stamp the chosen purpose on it, and a preview that
  // announced itself as one would eat the purpose meant for the real zone.
  preview.setAttribute('pointer-events', 'none');
  S.objectsLayer.appendChild(preview);
  _zoneDraw = { type: S.tool, start: pt, preview };
  _paintZonePreview(_zoneDraw, pt);
}
S.svg.addEventListener('mousedown', zoneStart);
S.svg.addEventListener('touchstart', zoneStart, { passive: false });

function zoneMove(e) {
  if (!_zoneDraw) return;
  e.preventDefault();
  _paintZonePreview(_zoneDraw, getEventPoint(e));
}
S.svg.addEventListener('mousemove', zoneMove);
S.svg.addEventListener('touchmove', zoneMove, { passive: false });

function zoneEnd(e) {
  const d = _zoneDraw;
  if (!d) return;
  _zoneDraw = null;
  const pt = getEventPoint(e);
  d.preview.remove();
  const b = _zoneBounds(d.start, pt);
  // Too still to be a drag: leave it to the click handler, which places the
  // default-sized zone exactly as it did before.
  if (Math.hypot(pt.x - d.start.x, pt.y - d.start.y) < ZONE_DRAG_MIN) return;
  S.pushUndo();
  const zone = addShadow(b.cx, b.cy, d.type, {
    hw: Math.max(b.hw, ZONE_MIN_HALF),
    hh: Math.max(b.hh, ZONE_MIN_HALF),
  });
  if (zone) {
    window.stampZonePurpose(zone);
    _noteZonePlaced(zone);
    /* Selected, exactly as a clicked zone is.

       Dragging a zone out to size never went through the click handler, so it
       never reached finishInsert: the tool stayed armed, nothing was selected,
       and the panel sat there in its "click on the pitch to place" state while
       its controls wrote to nothing. Every fix before this one went into the
       click path, which is why none of them changed anything for a coach who
       sizes zones by dragging — and sizing it is the whole reason to drag.

       Logging follows the selection and is guarded, so nothing a coach sees
       waits on a network call. */
    finishInsert(zone);
    try {
      _logElementInserted(d.type);
      maybeSendPitchSnapshot();
    } catch (err) {
      console.error('[zone-drag] tracking failed, zone placed anyway', err);
    }
  }
  _zoneDragJustEnded = true;
  setTimeout(() => { _zoneDragJustEnded = false; }, 60);
}
S.svg.addEventListener('mouseup', zoneEnd);
S.svg.addEventListener('touchend', zoneEnd);

// Released off the board: drop the preview rather than leaving a dashed box
// stranded on the pitch until the next gesture.
document.addEventListener('mouseup', () => { if (_zoneDraw) _killZonePreview(); });

// ─── Freeform Zone Drawing ───────────────────────────────────────────────────
let freeformPts = [];          // accumulating click points
let freeformPreview = null;    // SVG preview path element

function closeFreeform(opts = {}) {
  if (freeformPts.length >= 3) {
    S.pushUndo();
    const zone = addFreeformZone([...freeformPts]);
    // opts.keepTool: committing because the user is leaving the tool — don't
    // also switch/select, the caller is already changing tools.
    if (zone) { _logElementInserted('freeform'); if (!opts.keepTool) finishInsert(zone); }
  }
  // Clean up
  freeformPts = [];
  if (freeformPreview) { freeformPreview.remove(); freeformPreview = null; }
  const dotsG = document.getElementById('freeform-dots');
  if (dotsG) dotsG.remove();
}

S.svg.addEventListener('click', e => {
  if (S.tool !== 'freeform' || S.dragMoved) return;
  const pt = S.getSVGPoint(e);
  // Close if clicking near the first point
  if (freeformPts.length >= 3) {
    const d = Math.hypot(pt.x - freeformPts[0].x, pt.y - freeformPts[0].y);
    if (d < 15) { closeFreeform(); return; }
  }
  freeformPts.push({ x: pt.x, y: pt.y });
  updateFreeformPreview();
});

S.svg.addEventListener('dblclick', e => {
  if (S.tool === 'freeform') { e.preventDefault(); closeFreeform(); return; }
  if (S.tool === 'net-zone') {
    // The second click of this dblclick just minted a duplicate circle next
    // to the previous one — drop it before closing.
    if (S.appMode === 'image' && _netZonePlayers.length >= 2) {
      const last = document.getElementById(_netZonePlayers[_netZonePlayers.length - 1]);
      const prev = document.getElementById(_netZonePlayers[_netZonePlayers.length - 2]);
      if (last && prev && _netZoneDraftMarkers[_netZoneDraftMarkers.length - 1] === last &&
          Math.hypot(parseFloat(last.dataset.cx) - parseFloat(prev.dataset.cx),
                     parseFloat(last.dataset.cy) - parseFloat(prev.dataset.cy)) < 14) {
        last.remove();
        _netZonePlayers.pop();
        _netZoneDraftMarkers.pop();
      }
    }
    // Close if 3+ anchors (players on the board, circles on the image)
    if (_netZonePlayers.length >= 3) { e.preventDefault(); closeNetZone(); return; }
  }
});

S.svg.addEventListener('mousemove', e => {
  if (S.tool !== 'freeform' || freeformPts.length === 0) return;
  const pt = S.getSVGPoint(e);
  updateFreeformPreview(pt);
});

// ─── Net-Zone helpers ──────────────────────────────────────────────────────
function closeNetZone() {
  // Image mode: create a circle-anchored unit. The undo snapshot was taken
  // when drafting started, so zone + drafted circles undo as one step.
  if (S.appMode === 'image') {
    if (_netZonePlayers.length < 3) { cancelNetZone(); return; }
    const zone = addNetZone([..._netZonePlayers], { vertices: false });
    _netZoneDraftMarkers = [];  // keep the drafted circles — they belong to the unit now
    cancelNetZone();
    if (zone) {
      trackElementInserted('net-zone');
      maybeSendPitchSnapshot();
      const u = getCurrentUser();
      if (u) logAction(u.uid, u.email, 'element_inserted', { element: 'net-zone' }).catch(() => {});
      setTool('select');
      select(zone);
    }
    return;
  }
  // Tactical Board mode: create player-anchored polygon
  if (_netZonePlayers.length < 3) { cancelNetZone(); return; }
  S.pushUndo();
  const zone = addNetZone([..._netZonePlayers]);
  cancelNetZone();
  if (zone) {
    trackElementInserted('net-zone');
    maybeSendPitchSnapshot();
    const u = getCurrentUser();
    if (u) logAction(u.uid, u.email, 'element_inserted', { element: 'net-zone' }).catch(() => {});
    setTool('select');
    select(zone);
  }
}

function cancelNetZone() {
  _netZonePlayers = [];
  _netZoneHighlights.forEach(h => h.remove());
  _netZoneHighlights = [];
  _netZoneCoords = [];
  _netZoneVertexDots.forEach(d => d.remove());
  _netZoneVertexDots = [];
  // Circles minted during an abandoned draft leave with it
  _netZoneDraftMarkers.forEach(m => m.remove());
  _netZoneDraftMarkers = [];
  if (_netZonePreview) { _netZonePreview.remove(); _netZonePreview = null; }
}

// Small dot to mark each clicked vertex in image mode
function _addVertexDot(x, y) {
  const ns = 'http://www.w3.org/2000/svg';
  const c = document.createElementNS(ns, 'circle');
  c.setAttribute('cx', x);
  c.setAttribute('cy', y);
  c.setAttribute('r', '4');
  c.setAttribute('fill', 'rgba(79,156,249,0.9)');
  c.setAttribute('stroke', '#fff');
  c.setAttribute('stroke-width', '1.5');
  c.setAttribute('pointer-events', 'none');
  S.playersLayer.appendChild(c);
  _netZoneVertexDots.push(c);
}

function _showNetZoneHint() {
  switchTab('element');
  const msg = S.appMode === 'image'
    ? 'Click 3+ players on the image — a circle appears under each.<br>Click the first circle again (or double-click) to close the unit.'
    : 'Click 3+ players to form a unit.<br>Place players first, then click each one.';
  S.selInfo.innerHTML = `<strong>Unit</strong><br><span style="font-size:10px;color:var(--text-muted)">${msg}</span>`;
  // Hide all edit sections so only the hint shows
  ['player-edit-section','referee-edit-section','arrow-edit-section','zone-edit-section',
   'textbox-edit-section','headline-edit-section','spotlight-edit-section','vision-edit-section',
   'tag-edit-section','link-edit-section','marker-edit-section','nz-edit-section',
   'size-section','rotation-section','del-section'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
  document.getElementById('layer-controls-inline').style.display = 'none';
  { const c = document.getElementById('layer-controls-caption'); if (c) c.style.display = 'none'; }
}

function updateNetZonePreview() {
  // Both modes anchor to elements now (players on the board, circles on the image)
  const count = _netZonePlayers.length;
  if (count < 2) {
    if (_netZonePreview) _netZonePreview.querySelector('polygon')?.setAttribute('points', '');
    return;
  }
  if (!_netZonePreview) {
    // Preview styled exactly like the finished unit (solid border, same
    // fill, holes under the circles) so nothing changes at closing time.
    _netZonePreview = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    _netZonePreview.setAttribute('pointer-events', 'none');
    _netZonePreview.innerHTML =
      '<mask id="nz-preview-mask" maskUnits="userSpaceOnUse"></mask>' +
      '<polygon fill="rgba(79,156,249,0.15)" stroke="rgba(255,255,255,0.35)" stroke-width="1.5" stroke-linejoin="round" mask="url(#nz-preview-mask)"/>';
    S.objectsLayer.appendChild(_netZonePreview);
  }
  const anchors = _netZonePlayers.map(id => document.getElementById(id)).filter(Boolean);
  const pts = anchors.map(el => `${el.dataset.cx},${el.dataset.cy}`);
  _netZonePreview.querySelector('polygon').setAttribute('points', pts.join(' '));
  // Same anchor holes as the finished unit's nz-mask
  let holes = '<rect x="-5000" y="-5000" width="20000" height="20000" fill="white"/>';
  for (const el of anchors) {
    const s = parseFloat(el.dataset.scale || '1');
    let hrx, hry;
    if (el.dataset.type === 'marker') {
      const msy = parseFloat(el.dataset.markerScaleY || '1');
      hrx = 17 * s + 1.5; hry = 5.4 * msy * s + 1.5;
    } else {
      hrx = hry = 18 * s;
    }
    holes += `<ellipse cx="${el.dataset.cx}" cy="${el.dataset.cy}" rx="${hrx}" ry="${hry}" fill="black"/>`;
  }
  _netZonePreview.querySelector('mask').innerHTML = holes;
}

function updateFreeformPreview(cursor) {
  if (!freeformPreview) {
    freeformPreview = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    freeformPreview.setAttribute('fill', 'rgba(79,156,249,0.12)');
    freeformPreview.setAttribute('stroke', 'rgba(79,156,249,0.6)');
    freeformPreview.setAttribute('stroke-width', '1.5');
    freeformPreview.setAttribute('stroke-dasharray', '4,3');
    freeformPreview.setAttribute('pointer-events', 'none');
    S.objectsLayer.appendChild(freeformPreview);
  }
  // Build preview with current points + optional cursor point
  const pts = [...freeformPts];
  if (cursor) pts.push(cursor);
  if (pts.length < 2) {
    freeformPreview.setAttribute('d', '');
    return;
  }
  // Simple polygon path for preview (straight lines)
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) d += ` L ${pts[i].x} ${pts[i].y}`;
  if (pts.length >= 3) d += ' Z';
  freeformPreview.setAttribute('d', d);

  // Draw vertex dots
  const dotsId = 'freeform-dots';
  let dotsG = document.getElementById(dotsId);
  if (!dotsG) {
    dotsG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    dotsG.setAttribute('id', dotsId);
    dotsG.setAttribute('pointer-events', 'none');
    S.objectsLayer.appendChild(dotsG);
  }
  dotsG.innerHTML = '';
  freeformPts.forEach((p, i) => {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', p.x); c.setAttribute('cy', p.y);
    c.setAttribute('r', i === 0 && freeformPts.length >= 3 ? '5' : '3');
    c.setAttribute('fill', i === 0 ? 'rgba(79,156,249,0.9)' : 'rgba(79,156,249,0.6)');
    c.setAttribute('stroke', 'white'); c.setAttribute('stroke-width', '0.8');
    dotsG.appendChild(c);
  });
}

// ─── Keyframe / Step Animation System ────────────────────────────────────────
// Each frame stores:
//   id:         stable identity, so undo entries survive steps being reordered
//   positions:  { elementId: {x, y} }   — positions of ALL elements
//   elementIds: Set<string>             — which element IDs exist in this frame
let frames = [];
let currentFrame = 0;
let animationRunning = false;
let animationId = null;
let trailsGroup = null;
let _frameSeq = 0;
const newFrameId = () => 'f' + (++_frameSeq) + '_' + Math.random().toString(36).slice(2, 7);

// Expose frame data for captureState serialization
window._getFramesForSave = () => frames.map(f => ({
  positions: f.positions,
  elementIds: Array.from(f.elementIds),
}));
window._getCurrentFrame = () => currentFrame;

// Restore frames when loading a saved drill / analysis.
window._setFramesFromLoad = (savedFrames, savedCurrent) => {
  frames = (savedFrames || []).map(f => ({
    id: newFrameId(),
    positions: f.positions || {},
    elementIds: new Set(Array.isArray(f.elementIds) ? f.elementIds : []),
  }));
  currentFrame = typeof savedCurrent === 'number'
    ? Math.max(0, Math.min(savedCurrent, frames.length - 1))
    : 0;
  if (frames.length > 0) {
    renderStepBar();
    applyFrame(currentFrame);
  } else {
    const container = document.getElementById('motion-controls');
    if (container) container.style.display = 'none';
  }
};

// Gather all annotatable elements (players + objects)
function getAllElements() {
  const els = [];
  S.playersLayer.querySelectorAll('[data-type]').forEach(e => els.push(e));
  S.objectsLayer.querySelectorAll('[data-type]').forEach(e => {
    if (e.id && e.id !== 'step-trails') els.push(e);
  });
  return els;
}

// Keys whose numeric values should be interpolated between animation steps
const _numericKeys = new Set([
  'cx','cy','dx1','dy1','dx2','dy2','scale','rotation','curve',
  'hw','hh','rx','ry','visionLength','visionSpread'
]);

function snapshotPositions() {
  const positions = {};
  getAllElements().forEach(el => {
    // Capture ALL dataset properties so arrows, zones, visions etc. restore fully per step
    const snap = {};
    for (const key in el.dataset) {
      snap[key] = el.dataset[key];
    }
    // Also store cx/cy as numbers for interpolation
    snap._x = parseFloat(el.dataset.cx);
    snap._y = parseFloat(el.dataset.cy);
    positions[el.id] = snap;
  });
  return positions;
}

// Point on the quadratic bezier A→B with control point cp, at t
function _bezierAt(a, b, cp, t) {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * cp.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * cp.y + t * t * b.y
  };
}

// Interpolate all dataset properties between two snapshots
function _interpolateSnap(el, from, to, ease) {
  // `pathCurve` is how much the path LEAVING this step bows out. Without it
  // every element travelled in a dead straight line between steps, which is
  // what made curved passes impossible to animate: you could draw the arc,
  // but on playback the ball ignored it and went direct.
  const k = parseFloat(from.pathCurve || '0');
  let curved = null;
  if (k) {
    const a = { x: parseFloat(from.cx), y: parseFloat(from.cy) };
    const b = { x: parseFloat(to.cx), y: parseFloat(to.cy) };
    if (!isNaN(a.x) && !isNaN(a.y) && !isNaN(b.x) && !isNaN(b.y)) {
      curved = _bezierAt(a, b, arrowControlPoint(a, b, k), ease);
    }
  }
  for (const key in to) {
    if (key.startsWith('_')) continue;
    if (curved && (key === 'cx' || key === 'cy')) {
      el.dataset[key] = key === 'cx' ? curved.x : curved.y;
      continue;
    }
    // the bend belongs to the segment, not to the element: it must not tween
    if (key === 'pathCurve') { el.dataset.pathCurve = from.pathCurve ?? to.pathCurve ?? '0'; continue; }
    if (_numericKeys.has(key)) {
      const a = parseFloat(from[key]);
      const b = parseFloat(to[key]);
      if (!isNaN(a) && !isNaN(b)) {
        el.dataset[key] = a + (b - a) * ease;
      } else {
        el.dataset[key] = to[key];
      }
    } else {
      // Non-numeric: snap to target value at halfway
      el.dataset[key] = ease < 0.5 ? (from[key] ?? to[key]) : to[key];
    }
  }
}

function snapshotElementIds() {
  // Only include visible elements — hidden ones were "deleted" from this step
  return new Set(getAllElements().filter(e => e.style.display !== 'none').map(e => e.id));
}

function applyFrame(idx) {
  if (idx < 0 || idx >= frames.length) return;
  const f = frames[idx];

  // Show/hide elements based on which exist in this frame
  getAllElements().forEach(el => {
    if (f.elementIds.has(el.id)) {
      el.style.display = '';
      const snap = f.positions[el.id];
      if (snap) {
        // Restore ALL dataset properties so arrows, zones, visions etc. are fully correct per step
        for (const key in snap) {
          if (key.startsWith('_')) continue; // skip internal keys
          el.dataset[key] = snap[key];
        }
        applyTransform(el);
        // Re-render arrow visuals if the element is an arrow (endpoints may have changed)
        if (el.dataset.type === 'arrow') updateArrowVisual(el);
      }
    } else {
      el.style.display = 'none';
    }
  });
  // Update connection lines to follow player positions in this frame
  updateAllLinks();
}

function saveCurrentToFrame() {
  if (currentFrame >= 0 && currentFrame < frames.length) {
    frames[currentFrame].positions = snapshotPositions();
    frames[currentFrame].elementIds = snapshotElementIds();
  }
}

// Every undo entry is tagged with the step that was on screen when it was
// pushed, so undo can put the change back where it was made instead of
// bleeding one step's positions into another.
S.registerUndoStamp(() => (
  frames.length > 0 ? { _frameId: frames[currentFrame]?.id || null } : {}
));

function addStep() {
  // First step: just capture current state as Step 1
  if (frames.length === 0) {
    frames.push({ id: newFrameId(), positions: snapshotPositions(), elementIds: snapshotElementIds() });
    currentFrame = 0;
    renderStepBar();
    drawTrails();
    const u = getCurrentUser();
    if (u) logAction(u.uid, u.email, 'feature_animation', { trigger: 'add_step', step: 1 }).catch(() => {});
    return;
  }
  saveCurrentToFrame();
  // Insert straight after the step being worked on. Identical to appending
  // when you're on the last step; when you're fixing step 3 of 15 it puts the
  // new step where you're looking instead of jumping you to the end.
  const at = currentFrame + 1;
  frames.splice(at, 0, { id: newFrameId(), positions: snapshotPositions(), elementIds: snapshotElementIds() });
  currentFrame = at;
  renderStepBar();
  drawTrails();
  // Track animation feature usage
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_animation', { trigger: 'add_step', step: currentFrame + 1 }).catch(() => {});
}

function goToStep(idx) {
  if (animationRunning) return;
  saveCurrentToFrame();
  currentFrame = idx;
  applyFrame(idx);
  renderStepBar();
  drawTrails();
  deselect();
}

function deleteStep(idx) {
  if (frames.length <= 1) return; // can't delete the only step
  if (idx < 0 || idx >= frames.length) return;
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_animation', { trigger: 'delete_step', step: idx + 1, totalSteps: frames.length }).catch(() => {});

  // Whatever is on the pitch right now belongs to the step being displayed —
  // bank it before the array shifts, or those edits vanish with the splice.
  saveCurrentToFrame();

  // Make the deletion undoable: the DOM snapshot alone can't bring a step
  // back, so carry the removed frame (and where it sat) on the undo entry.
  S.pushUndo();
  const entry = S.undoStack[S.undoStack.length - 1];
  if (entry) {
    entry._removedStep = { at: idx, frame: frames[idx] };
    entry._frameId = frames[currentFrame]?.id || null;
  }

  frames.splice(idx, 1);
  // Deleting a step BEFORE the current one shifts everything down by one;
  // without this the board silently jumps to a different step.
  if (idx < currentFrame) currentFrame--;
  if (currentFrame >= frames.length) currentFrame = frames.length - 1;
  if (currentFrame < 0) currentFrame = 0;
  applyFrame(currentFrame);
  renderStepBar();
  drawTrails();
  showNotification(tf('msg.stepDeleted', { n: idx + 1 }), 'info', 4000);
}

async function clearAllSteps() {
  if (frames.length === 0) return;
  const stepCount = frames.length;
  const confirmed = await showConfirmModal({
    icon: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z" stroke="#EF4444" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><line x1="10" y1="11" x2="10" y2="17" stroke="#EF4444" stroke-width="1.5" stroke-linecap="round"/><line x1="14" y1="11" x2="14" y2="17" stroke="#EF4444" stroke-width="1.5" stroke-linecap="round"/></svg>',
    title: stepCount === 1 ? t('dlg.clearStepsTitleOne') : tf('dlg.clearStepsTitle', { n: stepCount }),
    desc: t('dlg.clearStepsDesc'),
    confirmLabel: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg> ${t('dlg.clearAllBtn')}`,
    confirmClass: 'danger',
  });
  if (!confirmed) return;

  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_animation', { trigger: 'clear_all', steps: stepCount }).catch(() => {});

  if (animationRunning) {
    cancelAnimationFrame(animationId);
    animationRunning = false;
    getAllElements().forEach(el => { el.style.opacity = ''; });
  }
  // Restore to first frame before clearing
  if (frames.length > 0) {
    applyFrame(0);
    // Remove elements that didn't exist in Step 1
    const startIds = frames[0].elementIds;
    getAllElements().forEach(el => {
      el.style.display = startIds.has(el.id) ? '' : 'none';
    });
    // Actually remove elements that were added in later steps
    getAllElements().forEach(el => {
      if (!startIds.has(el.id)) el.remove();
    });
  }
  frames = [];
  currentFrame = 0;
  if (trailsGroup) { trailsGroup.remove(); trailsGroup = null; }
  const container = document.getElementById('motion-controls');
  if (container) container.style.display = 'none';
}

// ─── Path-bend handle ───────────────────────────────────────────────────────
// Lets you bend the route an element takes to the NEXT step, so a pass can
// travel round a defender instead of through him. The bend is stored on the
// element as `pathCurve` and gets snapshotted per step like everything else,
// so each segment can bend differently.
let pathHandleGroup = null;
let pathDragEl = null;

function removePathHandle() {
  if (pathHandleGroup) { pathHandleGroup.remove(); pathHandleGroup = null; }
}

// Where the element is now, and where it lands on the next step.
function _pathEndpoints(el) {
  if (animationRunning || frames.length < 2) return null;
  if (currentFrame < 0 || currentFrame >= frames.length - 1) return null;
  const next = frames[currentFrame + 1];
  if (!next || !next.elementIds.has(el.id)) return null;
  const to = next.positions[el.id];
  if (!to) return null;
  const a = { x: parseFloat(el.dataset.cx), y: parseFloat(el.dataset.cy) };
  const b = { x: parseFloat(to.cx), y: parseFloat(to.cy) };
  if ([a.x, a.y, b.x, b.y].some(isNaN)) return null;
  if (Math.hypot(b.x - a.x, b.y - a.y) < 12) return null;   // barely moves: nothing to bend
  return { a, b };
}

function showPathHandle() {
  removePathHandle();
  const el = S.selectedEl;
  if (!el) return;
  if (document.body.classList.contains('shared-view')) return;
  const ends = _pathEndpoints(el);
  if (!ends) return;

  const ns = 'http://www.w3.org/2000/svg';
  const k = parseFloat(el.dataset.pathCurve || '0');
  const cp = arrowControlPoint(ends.a, ends.b, k);

  pathHandleGroup = document.createElementNS(ns, 'g');
  pathHandleGroup.setAttribute('id', 'path-bend-handle');

  const preview = document.createElementNS(ns, 'path');
  preview.setAttribute('d', `M${ends.a.x},${ends.a.y} Q${cp.x},${cp.y} ${ends.b.x},${ends.b.y}`);
  preview.setAttribute('fill', 'none');
  preview.setAttribute('stroke', '#C9A962');
  preview.setAttribute('stroke-width', '1.6');
  preview.setAttribute('stroke-dasharray', '4,5');
  preview.setAttribute('opacity', '0.75');
  preview.setAttribute('pointer-events', 'none');
  pathHandleGroup.appendChild(preview);

  // Same rule as the arrow handles: a bigger target on a phone.
  const isMobile = 'ontouchstart' in window && window.innerWidth <= 768;
  const g = document.createElementNS(ns, 'g');
  g.setAttribute('cursor', 'grab');
  const hit = document.createElementNS(ns, 'circle');
  hit.setAttribute('cx', cp.x); hit.setAttribute('cy', cp.y);
  hit.setAttribute('r', isMobile ? '22' : '14');
  hit.setAttribute('fill', 'transparent'); hit.setAttribute('stroke', 'none');
  g.appendChild(hit);
  const dot = document.createElementNS(ns, 'circle');
  dot.setAttribute('cx', cp.x); dot.setAttribute('cy', cp.y);
  dot.setAttribute('r', isMobile ? '10' : '6');
  dot.setAttribute('fill', '#C9A962');
  dot.setAttribute('stroke', '#1a1a1a'); dot.setAttribute('stroke-width', '1.5');
  g.appendChild(dot);
  g.addEventListener('mousedown', onPathHandleDown);
  g.addEventListener('touchstart', onPathHandleDown, { passive: false });
  pathHandleGroup.appendChild(g);

  S.svg.appendChild(pathHandleGroup);
}

function onPathHandleDown(e) {
  e.stopPropagation(); e.preventDefault();
  pathDragEl = S.selectedEl;
}

function onPathHandleMove(e) {
  if (!pathDragEl) return;
  const ends = _pathEndpoints(pathDragEl);
  if (!ends) return;
  e.preventDefault();
  const pt = S.getSVGPoint(e);
  // Project the pointer onto the perpendicular of the segment: that distance
  // IS the curvature, same as the arrow curve handle does.
  const midX = (ends.a.x + ends.b.x) / 2, midY = (ends.a.y + ends.b.y) / 2;
  let perpX = -(ends.b.y - ends.a.y), perpY = ends.b.x - ends.a.x;
  const len = Math.hypot(perpX, perpY);
  if (len < 1) return;
  perpX /= len; perpY /= len;
  const k = (pt.x - midX) * perpX + (pt.y - midY) * perpY;
  pathDragEl.dataset.pathCurve = String(k);
  showPathHandle();
}

function onPathHandleUp() {
  if (!pathDragEl) return;
  pathDragEl = null;
  saveCurrentToFrame();        // the bend belongs to the step, so bank it there
  drawTrails();
  refreshActiveStepThumbnail();
}

document.addEventListener('mousemove', onPathHandleMove);
document.addEventListener('touchmove', onPathHandleMove, { passive: false });
document.addEventListener('mouseup', onPathHandleUp);
document.addEventListener('touchend', onPathHandleUp);

registerDeselect(removePathHandle);

function drawTrails() {
  if (trailsGroup) trailsGroup.remove();
  if (frames.length < 2) { trailsGroup = null; return; }
  // Never draw trails in shared view
  if (document.body.classList.contains('shared-view')) { trailsGroup = null; return; }

  const ns = 'http://www.w3.org/2000/svg';
  trailsGroup = document.createElementNS(ns, 'g');
  trailsGroup.setAttribute('id', 'step-trails');
  trailsGroup.setAttribute('pointer-events', 'none');

  const prevIdx = currentFrame > 0 ? currentFrame - 1 : 0;
  if (prevIdx === currentFrame) { S.objectsLayer.appendChild(trailsGroup); return; }

  const prev = frames[prevIdx].positions;
  const curr = frames[currentFrame].positions;
  const currIds = frames[currentFrame].elementIds;

  // Draw trails for elements that exist in both frames
  getAllElements().forEach(el => {
    const id = el.id;
    if (!currIds.has(id)) return;
    const pPrev = prev[id], pCurr = curr[id];
    if (!pPrev || !pCurr) return;
    const dx = parseFloat(pCurr.cx) - parseFloat(pPrev.cx), dy = parseFloat(pCurr.cy) - parseFloat(pPrev.cy);
    if (Math.hypot(dx, dy) < 3) return;

    // Determine color
    const circ = el.querySelector('circle:not(.hit-area):not(.player-shadow)');
    const color = circ ? circ.getAttribute('fill') : 'rgba(255,255,255,0.5)';

    const prevX = parseFloat(pPrev.cx), prevY = parseFloat(pPrev.cy);
    const currX = parseFloat(pCurr.cx), currY = parseFloat(pCurr.cy);

    // The bend lives on the step the movement LEAVES, so the trail arriving at
    // this step reads the previous one's. Without that the trail would draw a
    // straight line while the animation flew a curve.
    const kIn = parseFloat(pPrev.pathCurve || '0');
    const A = { x: prevX, y: prevY }, B = { x: currX, y: currY };
    const cpIn = kIn ? arrowControlPoint(A, B, kIn) : null;

    const trail = document.createElementNS(ns, 'path');
    trail.setAttribute('d', cpIn
      ? `M${prevX},${prevY} Q${cpIn.x},${cpIn.y} ${currX},${currY}`
      : `M${prevX},${prevY} L${currX},${currY}`);
    trail.setAttribute('fill', 'none');
    trail.setAttribute('stroke', color); trail.setAttribute('stroke-width', '2');
    trail.setAttribute('stroke-dasharray', '6,4'); trail.setAttribute('opacity', '0.5');
    trail.setAttribute('stroke-linecap', 'round');

    // chevron sits on the curve, pointing along the real tangent
    const mid = cpIn ? _bezierAt(A, B, cpIn, 0.5) : { x: (prevX + currX) / 2, y: (prevY + currY) / 2 };
    const ahead = cpIn ? _bezierAt(A, B, cpIn, 0.56) : { x: currX, y: currY };
    const mx = mid.x, my = mid.y;
    const angle = Math.atan2(ahead.y - mid.y, ahead.x - mid.x);
    const sz = 5;
    const chev = document.createElementNS(ns, 'polygon');
    const tipX = mx + sz * Math.cos(angle), tipY = my + sz * Math.sin(angle);
    const lx = mx - sz * Math.cos(angle - 0.5), ly = my - sz * Math.sin(angle - 0.5);
    const rx = mx - sz * Math.cos(angle + 0.5), ry = my - sz * Math.sin(angle + 0.5);
    chev.setAttribute('points', `${tipX},${tipY} ${lx},${ly} ${rx},${ry}`);
    chev.setAttribute('fill', color); chev.setAttribute('opacity', '0.4');

    const ghost = document.createElementNS(ns, 'circle');
    ghost.setAttribute('cx', prevX); ghost.setAttribute('cy', prevY);
    ghost.setAttribute('r', '8'); ghost.setAttribute('fill', color);
    ghost.setAttribute('opacity', '0.15');
    ghost.setAttribute('stroke', color); ghost.setAttribute('stroke-width', '1');
    ghost.setAttribute('stroke-dasharray', '3,2');

    trailsGroup.appendChild(ghost);
    trailsGroup.appendChild(trail);
    trailsGroup.appendChild(chev);
  });

  S.objectsLayer.appendChild(trailsGroup);
}

// Render a tiny pitch preview for a given frame: green rect + colored dots
// for each player/referee plus simplified arrows/zones/vision so frames are
// visually distinguishable from each other. Used inside the step cards.
function generateStepThumbnail(frameIdx) {
  const f = frames[frameIdx];
  if (!f) return '';
  const svgEl = S.svg;
  const W = parseFloat(svgEl.getAttribute('width')) || 700;
  const H = parseFloat(svgEl.getAttribute('height')) || 480;
  const TW = 100, TH = 50;
  const sx = TW / W, sy = TH / H;
  const pitchColor = (S.pitchColors && S.pitchColors.s1) || '#2d5a27';

  let zones = '', arrows = '', dots = '';
  for (const id of f.elementIds) {
    const snap = f.positions[id];
    if (!snap) continue;
    const t = snap.type;
    const cx = parseFloat(snap.cx);
    const cy = parseFloat(snap.cy);
    if (!isFinite(cx) || !isFinite(cy)) continue;
    const x = cx * sx, y = cy * sy;
    if (t === 'player' || t === 'referee') {
      const liveEl = document.getElementById(id);
      const circ = liveEl?.querySelector('circle:not(.hit-area):not(.player-shadow):not(.select-ring)');
      const fill = circ?.getAttribute('fill') || (snap.team === 'b' ? '#F97066' : '#8B5CF6');
      dots += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="2.4" fill="${fill}"/>`;
    } else if (t === 'arrow') {
      const dx1 = parseFloat(snap.dx1) || 0, dy1 = parseFloat(snap.dy1) || 0;
      const dx2 = parseFloat(snap.dx2) || 0, dy2 = parseFloat(snap.dy2) || 0;
      const x1 = (cx + dx1) * sx, y1 = (cy + dy1) * sy;
      const x2 = (cx + dx2) * sx, y2 = (cy + dy2) * sy;
      const stroke = (snap.arrowType === 'pass') ? '#F59E0B' : (snap.arrowType === 'line') ? '#f94f4f' : '#FFFFFF';
      const dash = (snap.arrowType === 'run') ? ' stroke-dasharray="2,1.5"' : '';
      arrows += `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${snap.arrowColor || stroke}" stroke-width="0.9" stroke-linecap="round"${dash} opacity="0.85"/>`;
    } else if (t === 'shadow' || t === 'pair' || t === 'shadow-rect') {
      const w = (parseFloat(snap.zoneWidth) || 100) * sx;
      const h = (parseFloat(snap.zoneHeight) || 60) * sy;
      const rx = w / 2;
      const liveEl = document.getElementById(id);
      const fill = liveEl?.querySelector('rect, ellipse, .pair-ellipse')?.getAttribute('fill') || 'rgba(216,255,60,0.18)';
      const tag = (t === 'shadow-rect') ? 'rect' : 'ellipse';
      const attrs = (tag === 'rect')
        ? `x="${(x - w / 2).toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="1"`
        : `cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" rx="${rx.toFixed(2)}" ry="${(h / 2).toFixed(2)}"`;
      zones += `<${tag} ${attrs} fill="${fill}" opacity="0.6"/>`;
    } else if (t === 'vision') {
      const len = (parseFloat(snap.visionLength) || 80) * sx;
      const spread = (parseFloat(snap.visionSpread) || 35) * sy;
      const rot = (parseFloat(snap.rotation) || 0) * Math.PI / 180;
      const cos = Math.cos(rot), sin = Math.sin(rot);
      const tx = x + len * cos - (-spread) * sin, ty = y + len * sin + (-spread) * cos;
      const bx = x + len * cos - spread * sin,    by = y + len * sin + spread * cos;
      zones += `<polygon points="${x.toFixed(2)},${y.toFixed(2)} ${tx.toFixed(2)},${ty.toFixed(2)} ${bx.toFixed(2)},${by.toFixed(2)}" fill="${snap.visionColor || 'rgba(147,197,253,0.4)'}" opacity="0.55"/>`;
    } else if (t === 'spotlight') {
      const r = (parseFloat(snap.spotRadius) || 30) * sx;
      zones += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r.toFixed(2)}" fill="none" stroke="${snap.spotColor || 'rgba(255,255,255,0.5)'}" stroke-width="0.6" opacity="0.7"/>`;
    }
  }

  return `<svg viewBox="0 0 ${TW} ${TH}" preserveAspectRatio="none"><rect width="${TW}" height="${TH}" fill="${pitchColor}"/>${zones}${arrows}${dots}</svg>`;
}

// Show the scroll arrows only when step-bar overflows, and disable each one
// when the user has scrolled to that end.
function updateStepScrollArrows() {
  const bar = document.getElementById('step-bar');
  const left = document.querySelector('.step-scroll-left');
  const right = document.querySelector('.step-scroll-right');
  if (!bar || !left || !right) return;
  const overflow = bar.scrollWidth - bar.clientWidth > 1;
  left.classList.toggle('visible', overflow);
  right.classList.toggle('visible', overflow);
  if (!overflow) return;
  if (bar.scrollLeft <= 1) left.setAttribute('disabled', '');
  else left.removeAttribute('disabled');
  if (bar.scrollLeft + bar.clientWidth >= bar.scrollWidth - 1) right.setAttribute('disabled', '');
  else right.removeAttribute('disabled');
}

window.scrollStepBar = function(dir) {
  const bar = document.getElementById('step-bar');
  if (!bar) return;
  // Scroll by ~one card-and-a-half so users see the next chunk
  bar.scrollBy({ left: dir * 200, behavior: 'smooth' });
};

// Wire scroll listener once the bar exists
(function initStepScrollWiring() {
  const tryWire = () => {
    const bar = document.getElementById('step-bar');
    if (!bar) { setTimeout(tryWire, 100); return; }
    bar.addEventListener('scroll', updateStepScrollArrows, { passive: true });
    window.addEventListener('resize', updateStepScrollArrows);
  };
  tryWire();
})();

// Refresh just the active frame's thumbnail in place (cheaper than redrawing
// the whole bar; preserves scroll position when the user is mid-edit).
function refreshActiveStepThumbnail() {
  if (!frames.length || currentFrame < 0) return;
  saveCurrentToFrame();
  const bar = document.getElementById('step-bar');
  if (!bar) return;
  const cards = bar.querySelectorAll('.step-card');
  const card = cards[currentFrame];
  if (!card) return;
  const thumbHost = card.querySelector('.step-card-thumb');
  if (thumbHost) thumbHost.innerHTML = generateStepThumbnail(currentFrame);
}

function renderStepBar() {
  const bar = document.getElementById('step-bar');
  if (!bar) return;
  const container = document.getElementById('motion-controls');
  const wasHidden = container && getComputedStyle(container).display === 'none';
  if (container) container.style.display = 'flex';
  // Showing the step bar shrinks the available canvas height — refit so the
  // pitch SVG doesn't overlap the controls on shorter viewports.
  if (wasHidden) fitPitchToViewport();

  let html = '';
  frames.forEach((f, i) => {
    const active = i === currentFrame ? ' active' : '';
    const num = String(i + 1).padStart(2, '0');
    const removeBtn = frames.length > 1
      ? `<span class="step-card-remove" onclick="event.stopPropagation(); deleteStep(${i})" title="Remove step ${i + 1}">×</span>`
      : '';
    const thumb = generateStepThumbnail(i);
    html += `<button class="step-card${active}" onclick="goToStep(${i})"><span class="step-card-num">${num}</span><div class="step-card-thumb">${thumb}</div>${removeBtn}</button>`;
  });

  bar.innerHTML = html;

  const playBtn = document.getElementById('motion-play-btn');
  const resetBtn = document.getElementById('motion-reset-btn');
  const exportBtn = document.getElementById('motion-export-btn');
  const exportVideoBtn = document.getElementById('motion-export-video-btn');
  const clearBtn = document.getElementById('motion-clear-btn');
  const separator = document.getElementById('motion-separator');
  const addBtn = document.getElementById('step-add-btn');
  const hasMultiple = frames.length >= 2;
  if (addBtn) addBtn.style.display = frames.length >= 1 ? 'flex' : 'none';
  if (playBtn) playBtn.style.display = hasMultiple ? 'flex' : 'none';
  if (resetBtn) resetBtn.style.display = (hasMultiple && currentFrame > 0) ? 'flex' : 'none';
  if (separator) separator.style.display = hasMultiple ? 'inline-block' : 'none';
  if (exportBtn) exportBtn.style.display = hasMultiple ? 'flex' : 'none';
  if (exportVideoBtn) exportVideoBtn.style.display = hasMultiple ? 'flex' : 'none';
  if (clearBtn) clearBtn.style.display = frames.length >= 1 ? 'flex' : 'none';
  // Defer to next tick so layout has settled before measuring scrollWidth
  requestAnimationFrame(updateStepScrollArrows);
}

function playAllSteps() {
  if (animationRunning || frames.length < 2) return;
  deselect();
  saveCurrentToFrame();

  animationRunning = true;
  renderStepBar();
  if (trailsGroup) trailsGroup.style.display = 'none';
  // Track animation play
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_animation', { trigger: 'play', steps: frames.length }).catch(() => {});

  const stepDuration = 1200;
  const pauseDuration = 300;
  let stepIdx = 0;

  function animateStep() {
    if (stepIdx >= frames.length - 1) {
      animationRunning = false;
      currentFrame = frames.length - 1;
      applyFrame(currentFrame);
      renderStepBar();
      if (trailsGroup) trailsGroup.style.display = '';
      drawTrails();
      return;
    }

    const fromFrame = frames[stepIdx];
    const toFrame = frames[stepIdx + 1];
    const startTime = performance.now();

    currentFrame = stepIdx;
    renderStepBar();

    // Show elements that exist in the target frame
    const toIds = toFrame.elementIds;
    const fromIds = fromFrame.elementIds;

    function tick(now) {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / stepDuration, 1);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      getAllElements().forEach(el => {
        const id = el.id;
        const inFrom = fromIds.has(id), inTo = toIds.has(id);

        if (inFrom && inTo) {
          el.style.display = '';
          const from = fromFrame.positions[id], to = toFrame.positions[id];
          if (from && to) {
            // Interpolate all numeric dataset properties between steps
            _interpolateSnap(el, from, to, ease);
            applyTransform(el);
            if (el.dataset.type === 'arrow') updateArrowVisual(el);
          }
        } else if (!inFrom && inTo) {
          el.style.display = '';
          el.style.opacity = ease;
          const snap = toFrame.positions[id];
          if (snap) {
            for (const key in snap) { if (!key.startsWith('_')) el.dataset[key] = snap[key]; }
            applyTransform(el);
            if (el.dataset.type === 'arrow') updateArrowVisual(el);
          }
        } else if (inFrom && !inTo) {
          el.style.opacity = 1 - ease;
        } else {
          el.style.display = 'none';
        }
      });

      // Update connection lines to follow animated player positions
      updateAllLinks();

      if (t < 1) {
        animationId = requestAnimationFrame(tick);
      } else {
        // Reset opacity
        getAllElements().forEach(el => { el.style.opacity = ''; });
        stepIdx++;
        currentFrame = stepIdx;
        applyFrame(currentFrame);
        renderStepBar();
        setTimeout(animateStep, pauseDuration);
      }
    }
    animationId = requestAnimationFrame(tick);
  }

  applyFrame(0);
  currentFrame = 0;
  renderStepBar();
  setTimeout(animateStep, 200);
}

function resetToBase() {
  if (animationRunning) {
    cancelAnimationFrame(animationId);
    animationRunning = false;
    getAllElements().forEach(el => { el.style.opacity = ''; });
  }
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_animation', { trigger: 'reset', steps: frames.length }).catch(() => {});
  currentFrame = 0;
  applyFrame(0);
  renderStepBar();
  drawTrails();
}

// ─── GIF Export ──────────────────────────────────────────────────────────────
function exportAnimation() {
  if (frames.length < 2) { showNotification('Add at least 2 steps before exporting.', 'error', 4000); return; }
  saveCurrentToFrame();
  // Track animation export
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_animation', { trigger: 'export_gif', steps: frames.length }).catch(() => {});
  if (typeof window.gtag === 'function') window.gtag('event', 'export_gif', { steps: frames.length });

  const svgEl = S.svg;
  const w = parseInt(svgEl.getAttribute('width'));
  const h = parseInt(svgEl.getAttribute('height'));
  const scale = 2; // retina quality
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');

  // Show an export-in-progress indicator
  const exportBtn = document.getElementById('motion-export-btn');
  const origText = exportBtn ? exportBtn.innerHTML : '';
  if (exportBtn) exportBtn.innerHTML = '<span style="animation:pulse 1s infinite">Exporting…</span>';

  // Hide trails during capture
  if (trailsGroup) trailsGroup.style.display = 'none';

  const frameImages = [];
  let captureIdx = 0;

  function captureFrame() {
    if (captureIdx >= frames.length) {
      // All frames captured — encode GIF
      buildGIF(frameImages, w * scale, h * scale, () => {
        if (trailsGroup) trailsGroup.style.display = '';
        if (exportBtn) exportBtn.innerHTML = origText;
        applyFrame(currentFrame);
      });
      return;
    }

    applyFrame(captureIdx);

    // Serialize SVG to image
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      // Stamp the watermark on every frame so it matches the on-board toggle
      if (S.watermarkVisible) drawWatermark(ctx, canvas.width, canvas.height, null);
      URL.revokeObjectURL(url);

      // Copy the canvas pixels
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      frameImages.push(imageData);
      captureIdx++;
      // Small delay to let the browser render
      setTimeout(captureFrame, 50);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      console.error('SVG render failed for frame', captureIdx);
      if (exportBtn) exportBtn.innerHTML = origText;
      if (trailsGroup) trailsGroup.style.display = '';
    };
    img.src = url;
  }

  captureFrame();
}

// Minimal GIF89a encoder — no external dependencies
function buildGIF(frameImages, width, height, onDone) {
  // Quantize each frame to 256 colors and encode
  const delay = 120; // centiseconds (1.2s per frame)
  const holdLast = 200; // hold last frame longer

  // Median-cut quantisation. The previous uniform 6-levels-per-channel version
  // capped out at 216 colours and collapsed near-identical shades onto each
  // other — the two pitch stripe greens (#3a7a38 / #367035) both landed on
  // (51,102,51), which flattened the stripes out of every exported GIF.
  function boxStats(colors) {
    let count = 0, sr = 0, sg = 0, sb = 0;
    for (let i = 0; i < colors.length; i++) {
      const c = colors[i];
      count += c.n; sr += c.r * c.n; sg += c.g * c.n; sb += c.b * c.n;
    }
    const mr = sr / count, mg = sg / count, mb = sb / count;
    // Weighted squared error, split per channel. Splitting the box with the
    // largest total error is the textbook criterion and — unlike splitting by
    // colour-space extent — it accounts for how many pixels actually wear the
    // colour. The pitch stripe greens sit ~10 apart but cover most of the
    // frame, so extent-based splitting starved them into one averaged green.
    let er = 0, eg = 0, eb = 0;
    for (let i = 0; i < colors.length; i++) {
      const c = colors[i];
      er += c.n * (c.r - mr) * (c.r - mr);
      eg += c.n * (c.g - mg) * (c.g - mg);
      eb += c.n * (c.b - mb) * (c.b - mb);
    }
    let channel = 'r', chErr = er;
    if (eg > chErr) { channel = 'g'; chErr = eg; }
    if (eb > chErr) { channel = 'b'; chErr = eb; }
    return { channel: channel, error: er + eg + eb, count: count };
  }

  function quantizeFrame(imageData) {
    const pixels = imageData.data;
    const n = width * height;
    const indexed = new Uint8Array(n);

    // Pass 1: exact colour histogram.
    const hist = new Map();
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      const key = (pixels[o] << 16) | (pixels[o + 1] << 8) | pixels[o + 2];
      hist.set(key, (hist.get(key) || 0) + 1);
    }

    const colors = [];
    hist.forEach(function (count, key) {
      colors.push({ r: (key >> 16) & 255, g: (key >> 8) & 255, b: key & 255, n: count, key: key });
    });

    const palette = [];
    const lut = new Map();

    if (colors.length <= 256) {
      // Board art is flat-coloured, so this is the common case: keep every
      // colour exactly as-is and the GIF is lossless.
      for (let i = 0; i < colors.length; i++) {
        lut.set(colors[i].key, i);
        palette.push(colors[i].r, colors[i].g, colors[i].b);
      }
    } else {
      // Reserve exact slots for colours covering a meaningful share of the
      // frame, THEN median-cut the rest. Pure error-based splitting fails here:
      // the two pitch stripe greens are 94% of the pixels but sit ~10 apart,
      // so every split went to the visually diverse 6% (lines, kits, edges) and
      // the stripes averaged into one flat green.
      colors.sort(function (a, b) { return b.n - a.n; });
      const totalPx = width * height;
      const reserved = [];
      for (let i = 0; i < colors.length && reserved.length < 64; i++) {
        if (colors[i].n < totalPx * 0.002) break;   // <0.2% of the frame
        reserved.push(colors[i]);
      }
      for (let i = 0; i < reserved.length; i++) {
        lut.set(reserved[i].key, palette.length / 3);
        palette.push(reserved[i].r, reserved[i].g, reserved[i].b);
      }

      const rest = colors.slice(reserved.length);
      const budget = 256 - reserved.length;
      if (rest.length) {
        let boxes = [{ colors: rest, stats: boxStats(rest) }];
        while (boxes.length < budget) {
          let bi = -1, best = 0;
          for (let i = 0; i < boxes.length; i++) {
            if (boxes[i].colors.length < 2) continue;
            if (boxes[i].stats.error > best) { best = boxes[i].stats.error; bi = i; }
          }
          if (bi < 0) break;
          const box = boxes[bi], ch = box.stats.channel;
          box.colors.sort(function (a, b) { return a[ch] - b[ch]; });
          const half = box.stats.count / 2;
          let acc = 0, cut = 1;
          for (let i = 0; i < box.colors.length - 1; i++) {
            acc += box.colors[i].n;
            if (acc >= half) { cut = i + 1; break; }
          }
          const left = box.colors.slice(0, cut), right = box.colors.slice(cut);
          boxes.splice(bi, 1, { colors: left, stats: boxStats(left) },
                              { colors: right, stats: boxStats(right) });
        }
        for (let i = 0; i < boxes.length; i++) {
          const box = boxes[i].colors;
          const idx = palette.length / 3;
          let tr = 0, tg = 0, tb = 0, tc = 0;
          for (let j = 0; j < box.length; j++) {
            tr += box[j].r * box[j].n; tg += box[j].g * box[j].n; tb += box[j].b * box[j].n; tc += box[j].n;
            lut.set(box[j].key, idx);
          }
          palette.push(Math.round(tr / tc), Math.round(tg / tc), Math.round(tb / tc));
        }
      }
    }

    for (let i = 0; i < n; i++) {
      const o = i * 4;
      const idx = lut.get((pixels[o] << 16) | (pixels[o + 1] << 8) | pixels[o + 2]);
      indexed[i] = idx === undefined ? 0 : idx;
    }

    while (palette.length < 768) palette.push(0);
    return { indexed, palette };
  }

  // LZW compress indexed data
  function lzwEncode(indexed, minCodeSize) {
    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let nextCode = eoiCode + 1;
    const maxCode = 4096;

    const output = [];
    let buffer = 0, bitsInBuffer = 0;

    function writeBits(code, size) {
      buffer |= code << bitsInBuffer;
      bitsInBuffer += size;
      while (bitsInBuffer >= 8) {
        output.push(buffer & 0xFF);
        buffer >>= 8;
        bitsInBuffer -= 8;
      }
    }

    // Initialize table
    let table = new Map();
    for (let i = 0; i < clearCode; i++) table.set(String(i), i);

    writeBits(clearCode, codeSize);
    let current = String(indexed[0]);

    for (let i = 1; i < indexed.length; i++) {
      const next = String(indexed[i]);
      const combined = current + ',' + next;
      if (table.has(combined)) {
        current = combined;
      } else {
        writeBits(table.get(current), codeSize);
        if (nextCode < maxCode) {
          table.set(combined, nextCode++);
          if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
        } else {
          writeBits(clearCode, codeSize);
          table = new Map();
          for (let j = 0; j < clearCode; j++) table.set(String(j), j);
          nextCode = eoiCode + 1;
          codeSize = minCodeSize + 1;
        }
        current = next;
      }
    }
    writeBits(table.get(current), codeSize);
    writeBits(eoiCode, codeSize);
    if (bitsInBuffer > 0) output.push(buffer & 0xFF);

    return new Uint8Array(output);
  }

  // Build GIF binary
  const parts = [];
  function writeBytes(arr) { parts.push(new Uint8Array(arr)); }
  function writeString(s) { parts.push(new TextEncoder().encode(s)); }
  function writeU16LE(v) { writeBytes([v & 0xFF, (v >> 8) & 0xFF]); }

  // Header
  writeString('GIF89a');
  writeU16LE(width); writeU16LE(height);
  // No global color table
  writeBytes([0x70, 0x00, 0x00]); // GCT flag=0, bg=0, aspect=0

  // Netscape looping extension (loop forever)
  writeBytes([0x21, 0xFF, 0x0B]);
  writeString('NETSCAPE2.0');
  writeBytes([0x03, 0x01, 0x00, 0x00, 0x00]); // loop count 0 = infinite

  frameImages.forEach((imgData, fi) => {
    const { indexed, palette } = quantizeFrame(imgData);

    // Graphic control extension
    const d = fi === frameImages.length - 1 ? holdLast : delay;
    writeBytes([0x21, 0xF9, 0x04, 0x00]);
    writeU16LE(d);
    writeBytes([0x00, 0x00]); // transparent index, terminator

    // Image descriptor with local color table
    writeBytes([0x2C]);
    writeU16LE(0); writeU16LE(0); // left, top
    writeU16LE(width); writeU16LE(height);
    writeBytes([0x87]); // local color table, 256 colors (2^(7+1))

    // Local color table
    writeBytes(palette);

    // LZW data
    const minCodeSize = 8;
    writeBytes([minCodeSize]);
    const lzwData = lzwEncode(indexed, minCodeSize);
    // Write in sub-blocks of max 255 bytes
    let offset = 0;
    while (offset < lzwData.length) {
      const chunkSize = Math.min(255, lzwData.length - offset);
      writeBytes([chunkSize]);
      parts.push(lzwData.slice(offset, offset + chunkSize));
      offset += chunkSize;
    }
    writeBytes([0x00]); // block terminator
  });

  // Trailer
  writeBytes([0x3B]);

  const blob = new Blob(parts, { type: 'image/gif' });
  const url = URL.createObjectURL(blob);
  const filename = `tactica-${Date.now()}.gif`;

  // Show a download modal so the user can click directly (avoids popup blockers)
  let overlay = document.getElementById('gif-download-overlay');
  if (overlay) overlay.remove();
  overlay = document.createElement('div');
  overlay.id = 'gif-download-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;';
  const modal = document.createElement('div');
  modal.style.cssText = 'background:#1e1e2a;border-radius:16px;padding:28px 32px;text-align:center;color:#fff;max-width:360px;box-shadow:0 12px 40px rgba(0,0,0,0.5);';
  const preview = document.createElement('img');
  preview.src = url;
  preview.style.cssText = 'max-width:280px;max-height:200px;border-radius:8px;margin-bottom:16px;border:1px solid rgba(255,255,255,0.1);';
  const title = document.createElement('div');
  title.textContent = 'Your GIF is ready!';
  title.style.cssText = 'font-size:16px;font-weight:600;margin-bottom:16px;';
  const dlBtn = document.createElement('a');
  dlBtn.href = url;
  dlBtn.download = filename;
  dlBtn.textContent = 'Download GIF';
  dlBtn.style.cssText = 'display:inline-block;padding:10px 28px;background:#c8a94e;color:#1a1a2e;font-weight:700;border-radius:8px;text-decoration:none;font-size:14px;cursor:pointer;';
  const closeBtn = document.createElement('button');
  closeBtn.textContent = 'Close';
  closeBtn.style.cssText = 'display:block;margin:12px auto 0;background:none;border:1px solid rgba(255,255,255,0.2);color:rgba(255,255,255,0.6);padding:6px 20px;border-radius:6px;cursor:pointer;font-size:13px;';
  closeBtn.onclick = () => { overlay.remove(); URL.revokeObjectURL(url); };
  overlay.onclick = (e) => { if (e.target === overlay) { overlay.remove(); URL.revokeObjectURL(url); } };
  modal.append(preview, title, dlBtn, closeBtn);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
  onDone();
}

// ─── Video (WebM) Export ────────────────────────────────────────────────────
async function exportVideo() {
  if (frames.length < 2) { showNotification('Add at least 2 steps before exporting.', 'error', 4000); return; }
  saveCurrentToFrame();

  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'feature_animation', { trigger: 'export_video', steps: frames.length }).catch(() => {});
  if (typeof window.gtag === 'function') window.gtag('event', 'export_video', { steps: frames.length });

  const svgEl = S.svg;
  const w = parseInt(svgEl.getAttribute('width'));
  const h = parseInt(svgEl.getAttribute('height'));
  const scale = 2;
  // Ensure dimensions are even (required by H.264)
  const cw = Math.round(w * scale / 2) * 2;
  const ch = Math.round(h * scale / 2) * 2;

  const canvas = document.createElement('canvas');
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext('2d');

  // Show progress
  const exportBtn = document.getElementById('motion-export-video-btn');
  const origText = exportBtn ? exportBtn.innerHTML : '';
  if (exportBtn) exportBtn.innerHTML = '<span style="animation:pulse 1s infinite">Exporting…</span>';

  // Hide trails during capture
  if (trailsGroup) trailsGroup.style.display = 'none';

  const fps = 30;
  const frameDuration = 1000 / fps;
  const stepDuration = 1200;
  const pauseDuration = 400;
  const framesPerStep = Math.ceil(stepDuration / frameDuration);
  const pauseFrames = Math.ceil(pauseDuration / frameDuration);

  // Try MP4 via WebCodecs + mp4-muxer, fall back to WebM
  const useMP4 = typeof VideoEncoder !== 'undefined';
  let mp4Muxer = null, videoEncoder = null;
  let recorder = null, stream = null, chunks = [];
  let frameIndex = 0;

  if (useMP4) {
    try {
      const mp4Module = await import('https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.3/build/mp4-muxer.mjs');
      mp4Muxer = new mp4Module.Muxer({
        target: new mp4Module.ArrayBufferTarget(),
        video: {
          codec: 'avc',
          width: cw,
          height: ch,
        },
        fastStart: 'in-memory',
      });

      // Per-frame duration in microseconds. Safari's WebCodecs leaves
      // chunk.duration as null/NaN; Chrome derives it from framerate. We pass
      // both timestamp and duration explicitly with strict numeric guards
      // because mp4-muxer rejects anything non-finite or negative. Fall back
      // to a self-maintained frame counter if the chunk's own timestamp is
      // also missing.
      // mp4-muxer's addVideoChunk reads chunk.duration directly and Safari
      // leaves that field null, so we have to call addVideoChunkRaw and
      // pass an explicit per-frame duration. Same for timestamp — guard
      // both with Number.isFinite so a stray NaN can't slip through.
      const frameDurUs = Math.round(1_000_000 / fps);
      let _muxedCount = 0;
      videoEncoder = new VideoEncoder({
        output: (chunk, meta) => {
          const tsRaw = chunk.timestamp;
          const ts = (Number.isFinite(tsRaw) && tsRaw >= 0) ? tsRaw : (_muxedCount * frameDurUs);
          const durRaw = chunk.duration;
          const dur = (Number.isFinite(durRaw) && durRaw > 0) ? durRaw : frameDurUs;
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);
          mp4Muxer.addVideoChunkRaw(data, chunk.type, ts, dur, meta);
          _muxedCount++;
        },
        error: (e) => console.error('VideoEncoder error:', e),
      });

      // Probe profiles in descending quality. Safari can decode High but only
      // encodes Main/Baseline via VideoToolbox, so a hardcoded High config
      // produced zero frames there. Force AVCC bitstream so mp4-muxer can
      // parse the chunks (Safari otherwise defaults to Annex B).
      const candidateCodecs = [
        'avc1.640028', // High @ L4.0
        'avc1.4D4028', // Main @ L4.0
        'avc1.42E028', // Baseline @ L4.0
      ];
      let chosenCodec = null;
      for (const codec of candidateCodecs) {
        try {
          const res = await VideoEncoder.isConfigSupported({
            codec, width: cw, height: ch, bitrate: 5_000_000, framerate: fps,
            avc: { format: 'avc' },
          });
          if (res?.supported) { chosenCodec = codec; break; }
        } catch (_) { /* try next */ }
      }
      if (!chosenCodec) throw new Error('No supported H.264 profile for VideoEncoder');

      videoEncoder.configure({
        codec: chosenCodec,
        width: cw,
        height: ch,
        bitrate: 5_000_000,
        framerate: fps,
        avc: { format: 'avc' },
      });
    } catch (e) {
      console.warn('MP4 setup failed, falling back to WebM:', e);
      mp4Muxer = null;
      videoEncoder = null;
    }
  }

  // Fall back to WebM if MP4 not available
  if (!mp4Muxer) {
    stream = canvas.captureStream(0);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9' : 'video/webm';
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5000000 });
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.start();
  }

  // Helper: render current SVG state to canvas
  function renderSVGToCanvas() {
    return new Promise((resolve, reject) => {
      const svgData = new XMLSerializer().serializeToString(svgEl);
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const blobUrl = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        // Stamp watermark on every frame so it matches the on-board toggle
        if (S.watermarkVisible) drawWatermark(ctx, cw, ch, null);
        URL.revokeObjectURL(blobUrl);
        resolve();
      };
      img.onerror = () => { URL.revokeObjectURL(blobUrl); reject(new Error('SVG render failed')); };
      img.src = blobUrl;
    });
  }

  async function captureVideoFrame() {
    await renderSVGToCanvas();
    if (mp4Muxer && videoEncoder) {
      const vf = new VideoFrame(canvas, { timestamp: frameIndex * (1_000_000 / fps) });
      const isKey = frameIndex % (fps * 2) === 0; // keyframe every 2s
      videoEncoder.encode(vf, { keyFrame: isKey });
      vf.close();
      frameIndex++;
    } else if (stream) {
      stream.getVideoTracks()[0].requestFrame();
    }
  }

  // Helper: interpolate between two frames
  function interpolate(fromIdx, toIdx, ease) {
    const fromFrame = frames[fromIdx];
    const toFrame = frames[toIdx];
    const fromIds = fromFrame.elementIds;
    const toIds = toFrame.elementIds;

    getAllElements().forEach(el => {
      const id = el.id;
      const inFrom = fromIds.has(id), inTo = toIds.has(id);

      if (inFrom && inTo) {
        el.style.display = '';
        el.style.opacity = '';
        const from = fromFrame.positions[id], to = toFrame.positions[id];
        if (from && to) {
          _interpolateSnap(el, from, to, ease);
          applyTransform(el);
          if (el.dataset.type === 'arrow') updateArrowVisual(el);
        }
      } else if (!inFrom && inTo) {
        el.style.display = '';
        el.style.opacity = ease;
        const snap = toFrame.positions[id];
        if (snap) {
          for (const key in snap) { if (!key.startsWith('_')) el.dataset[key] = snap[key]; }
          applyTransform(el);
          if (el.dataset.type === 'arrow') updateArrowVisual(el);
        }
      } else if (inFrom && !inTo) {
        el.style.display = '';
        el.style.opacity = 1 - ease;
      } else {
        el.style.display = 'none';
      }
    });
    updateAllLinks();
  }

  const delay = ms => new Promise(r => setTimeout(r, ms));

  try {
    for (let i = 0; i < frames.length; i++) {
      applyFrame(i);
      for (let p = 0; p < pauseFrames; p++) {
        await captureVideoFrame();
        await delay(frameDuration);
      }

      if (i < frames.length - 1) {
        for (let f = 1; f <= framesPerStep; f++) {
          const t = f / framesPerStep;
          const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          interpolate(i, i + 1, ease);
          await captureVideoFrame();
          await delay(frameDuration);
        }
        getAllElements().forEach(el => { el.style.opacity = ''; });
      }
    }

    // Hold last frame longer
    applyFrame(frames.length - 1);
    for (let p = 0; p < pauseFrames * 3; p++) {
      await captureVideoFrame();
      await delay(frameDuration);
    }
  } catch (err) {
    console.error('Video export error:', err);
    showNotification(t('msg.videoExportFailed'), 'error', 4000);
    if (recorder) recorder.stop();
    if (trailsGroup) trailsGroup.style.display = '';
    if (exportBtn) exportBtn.innerHTML = origText;
    applyFrame(currentFrame);
    return;
  }

  // Finalize
  let blob, filename;
  if (mp4Muxer && videoEncoder) {
    await videoEncoder.flush();
    mp4Muxer.finalize();
    const buf = mp4Muxer.target.buffer;
    blob = new Blob([buf], { type: 'video/mp4' });
    filename = `tactica-${Date.now()}.mp4`;
  } else {
    recorder.stop();
    await new Promise(resolve => { recorder.onstop = resolve; });
    blob = new Blob(chunks, { type: 'video/webm' });
    filename = `tactica-${Date.now()}.webm`;
  }

  // Restore state
  if (trailsGroup) trailsGroup.style.display = '';
  getAllElements().forEach(el => { el.style.opacity = ''; });
  applyFrame(currentFrame);
  if (exportBtn) exportBtn.innerHTML = origText;

  const url = URL.createObjectURL(blob);

  // Show download modal
  let overlay = document.getElementById('video-download-overlay');
  if (overlay) overlay.remove();
  overlay = document.createElement('div');
  overlay.id = 'video-download-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;';
  const modal = document.createElement('div');
  modal.style.cssText = 'background:#1e1e2a;border-radius:16px;padding:28px 32px;text-align:center;color:#fff;max-width:360px;box-shadow:0 12px 40px rgba(0,0,0,0.5);';
  const preview = document.createElement('video');
  preview.src = url;
  preview.autoplay = true;
  preview.loop = true;
  preview.muted = true;
  preview.playsInline = true;
  preview.style.cssText = 'max-width:280px;max-height:200px;border-radius:8px;margin-bottom:16px;border:1px solid rgba(255,255,255,0.1);';
  const title = document.createElement('div');
  title.textContent = 'Your video is ready!';
  title.style.cssText = 'font-size:16px;font-weight:600;margin-bottom:16px;';
  const formatNote = document.createElement('div');
  formatNote.textContent = mp4Muxer ? 'MP4 format — share anywhere' : 'WebM format';
  formatNote.style.cssText = 'font-size:11px;color:rgba(255,255,255,0.4);margin-bottom:12px;';
  const dlBtn = document.createElement('a');
  dlBtn.href = url;
  dlBtn.download = filename;
  dlBtn.textContent = 'Download Video';
  dlBtn.style.cssText = 'display:inline-block;padding:10px 28px;background:#c8a94e;color:#1a1a2e;font-weight:700;border-radius:8px;text-decoration:none;font-size:14px;cursor:pointer;';
  const closeBtn = document.createElement('button');
  closeBtn.textContent = 'Close';
  closeBtn.style.cssText = 'display:block;margin:12px auto 0;background:none;border:1px solid rgba(255,255,255,0.2);color:rgba(255,255,255,0.6);padding:6px 20px;border-radius:6px;cursor:pointer;font-size:13px;';
  closeBtn.onclick = () => { overlay.remove(); URL.revokeObjectURL(url); };
  overlay.onclick = (e) => { if (e.target === overlay) { overlay.remove(); URL.revokeObjectURL(url); } };
  modal.append(preview, title, formatNote, dlBtn, closeBtn);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
}

window.addStep = addStep;
window.goToStep = goToStep;
window.deleteStep = deleteStep;
window.playAllSteps = playAllSteps;
window.resetToBase = resetToBase;
window.exportAnimation = exportAnimation;
window.exportVideo = exportVideo;
window.clearAllSteps = clearAllSteps;

// ─── Kit tooltip (name-of-team on hover) ────────────────────────────────────
(function setupKitTooltip() {
  let tip = null;
  function ensureTip() {
    if (tip) return tip;
    tip = document.createElement('div');
    tip.className = 'kit-tooltip';
    tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);
    return tip;
  }
  document.addEventListener('mouseover', e => {
    const btn = e.target.closest('.kit-btn');
    if (!btn) return;
    const name = btn.dataset.trackName || btn.getAttribute('title') || '';
    if (!name) return;
    // Suppress native tooltip while our custom one is visible
    if (btn.hasAttribute('title')) {
      btn.dataset._savedTitle = btn.getAttribute('title');
      btn.removeAttribute('title');
    }
    const t = ensureTip();
    t.textContent = name;
    const r = btn.getBoundingClientRect();
    t.style.visibility = 'hidden';
    t.style.display = 'block';
    const tw = t.offsetWidth;
    let left = r.left + r.width / 2 - tw / 2;
    // Keep within viewport
    left = Math.max(6, Math.min(left, window.innerWidth - tw - 6));
    const top = r.top - t.offsetHeight - 6;
    t.style.left = left + 'px';
    t.style.top = top + 'px';
    t.style.visibility = 'visible';
    t.classList.add('show');
  });
  document.addEventListener('mouseout', e => {
    const btn = e.target.closest('.kit-btn');
    if (!btn) return;
    if (btn.dataset._savedTitle != null) {
      btn.setAttribute('title', btn.dataset._savedTitle);
      delete btn.dataset._savedTitle;
    }
    if (tip) tip.classList.remove('show');
  });
})();

// ─── Copy / Paste ────────────────────────────────────────────────────────────
let clipboard = null;
let clipboardMulti = null;

// Helper: extract copy data from a single element (used by both single & multi copy)
function _copyElementData(el) {
  const t = el.dataset.type;
  const data = { type: t, cx: parseFloat(el.dataset.cx), cy: parseFloat(el.dataset.cy) };
  if (t === 'player') {
    const circ = el.querySelector('circle:not(.hit-area):not(.player-arm):not(.player-shadow)');
    data.team = el.dataset.team; data.label = el.dataset.label;
    data.isGK = el.dataset.isGK === '1';
    data.fill = circ?.getAttribute('fill'); data.stroke = circ?.getAttribute('stroke');
    data.borderColor = el.dataset.borderColor;
    data.playerName = el.dataset.playerName || '';
    data.nameSize = el.dataset.nameSize || '11';
    data.nameColor = el.querySelector('.player-name')?.getAttribute('fill') || 'rgba(255,255,255,0.9)';
    data.scale = el.dataset.scale || '1';
    data.arms = el.dataset.arms || '0'; data.rotation = el.dataset.rotation || '0';
  } else if (t === 'referee') {
    data.label = el.dataset.label;
    data.fillColor = el.dataset.fillColor || '#1a1a1a';
    data.borderColor = el.dataset.borderColor || '#FBBF24';
    data.scale = el.dataset.scale || '0.9';
  } else if (t === 'ball') {
    data.scale = el.dataset.scale || '0.7';
    data.ballStyle = el.dataset.ballStyle || 'plain';
  } else if (t === 'cone') {
    data.scale = el.dataset.scale || '1';
  } else if (t === 'disc-cone') {
    data.scale = el.dataset.scale || '1';
    data.discColor = el.dataset.discColor || 'yellow';
  } else if (t === 'small-goal') {
    data.scale = el.dataset.scale || '1';
    data.rotation = el.dataset.rotation || '0';
  } else if (t === 'ladder') {
    data.scale = el.dataset.scale || '1';
    data.rotation = el.dataset.rotation || '0';
    data.rungs = el.dataset.rungs || '6';
    data.ladderColor = el.dataset.ladderColor || '#FBBF24';
  } else if (t === 'pole') {
    data.scale = el.dataset.scale || '1';
    data.rotation = el.dataset.rotation || '0';
    data.poleColor = el.dataset.poleColor || 'red';
  } else if (t === 'mannequin') {
    data.scale = el.dataset.scale || '1';
    data.rotation = el.dataset.rotation || '0';
    data.mannequinColor = el.dataset.mannequinColor || 'red';
  } else if (t === 'hoop') {
    data.scale = el.dataset.scale || '1';
    data.rotation = el.dataset.rotation || '0';
    data.hoopColor = el.dataset.hoopColor || 'yellow';
  } else if (t && t.startsWith('shadow')) {
    data.hw = el.dataset.hw; data.hh = el.dataset.hh;
    data.scale = el.dataset.scale || '1';
    data.rotation = el.dataset.rotation || '0';
    data.zoneLabel = el.dataset.zoneLabel || '';
    // The raw fill and stroke below are the zone's pixels; these are what it
    // IS. Without them a copied Press zone pasted back as a Rondo — right
    // colour on the shape, wrong everything in the panel, and the next edit
    // to it snapped back to possession.
    data.zoneAttrs = {};
    ['zonePurpose','zoneHex','zoneFillStyle','zoneTextColor','zoneBorderHex','zoneWobble','zoneLabelSize','zoneLabelPos','zoneBorderStyle'].forEach(k => { if (el.dataset[k]) data.zoneAttrs[k] = el.dataset[k]; });
    const sh = el.querySelector('rect,ellipse');
    data.zoneFill = sh?.getAttribute('fill');
    data.zoneStroke = el.dataset.savedStroke || sh?.getAttribute('stroke');
    data.zoneDash = sh?.getAttribute('stroke-dasharray') || '';
  } else if (t === 'marker') {
    data.scale = el.dataset.scale || '1';
    data.markerScaleY = el.dataset.markerScaleY || '1';
    data.markerName = el.dataset.markerName || '';
    data.markerOpacity = el.dataset.markerOpacity || '1';
    data.markerHighlight = el.dataset.markerHighlight || '0';
    data.borderColor = el.dataset.borderColor || 'rgba(255,255,255,0.85)';
    data.bgColor = el.dataset.bgColor || 'rgba(255,255,255,0.10)';
    data.lineColor = el.dataset.lineColor || 'rgba(255,255,255,0.5)';
  } else if (t === 'arrow') {
    const line = el.querySelector('.arrow-line');
    data.arrowType = el.dataset.arrowType;
    data.color = line?.getAttribute('stroke'); data.dash = line?.getAttribute('stroke-dasharray') || '';
    data.width = String(arrowWidthOf(el)); data.marker = line?.getAttribute('marker-end') || '';
    data.dx1 = el.dataset.dx1; data.dy1 = el.dataset.dy1;
    data.dx2 = el.dataset.dx2; data.dy2 = el.dataset.dy2;
    data.curve = el.dataset.curve || '0';
  } else if (t === 'headline') {
    data.hlTitle = el.dataset.hlTitle || '';
    data.hlBody = el.dataset.hlBody || '';
    data.hlBarColor = el.dataset.hlBarColor || '#4FC3F7';
    data.hlTitleSize = el.dataset.hlTitleSize || '16';
    data.hlBodySize = el.dataset.hlBodySize || '12';
    data.hlTextColor = el.dataset.hlTextColor || 'rgba(255,255,255,0.9)';
    data.hlBg = el.dataset.hlBg || 'none';
    data.hw = el.dataset.hw || '130'; data.hh = el.dataset.hh || '40';
    data.rotation = el.dataset.rotation || '0';
  } else if (t === 'textbox') {
    data.textContent = el.dataset.textContent || 'Text'; data.textSize = el.dataset.textSize || '14';
    data.textColor = el.dataset.textColor || 'rgba(255,255,255,0.9)';
    data.textBg = el.dataset.textBg || 'rgba(0,0,0,0.5)';
    data.textAlign = el.dataset.textAlign || 'center';
    data.hw = el.dataset.hw || '60'; data.hh = el.dataset.hh || '20';
    data.rotation = el.dataset.rotation || '0';
  } else if (t === 'zoom') {
    data.r = el.dataset.r || '70';
    data.zoomFactor = el.dataset.zoomFactor || '2';
    data.ringColor = el.dataset.ringColor || '#FFFFFF';
    data.scale = el.dataset.scale || '1';
  } else if (t === 'spotlight') {
    data.rx = el.dataset.rx || '28'; data.ry = el.dataset.ry || '5';
    data.spotColor = el.dataset.spotColor || 'rgba(255,255,255,0.85)';
    data.spotName = el.dataset.spotName || ''; data.spotNameSize = el.dataset.spotNameSize || '11';
    data.spotScaleY = el.dataset.spotScaleY || '1';
    data.scale = el.dataset.scale || '1';
  } else if (t === 'vision') {
    data.scale = el.dataset.scale || '1'; data.rotation = el.dataset.rotation || '0';
    data.visionColor = el.dataset.visionColor || 'rgba(147,197,253,0.5)';
    data.visionLength = el.dataset.visionLength || '80'; data.visionSpread = el.dataset.visionSpread || '35';
    data.visionStyle = el.dataset.visionStyle || 'pointed';
    data.visionBorder = el.dataset.visionBorder || '';
    data.visionOpacity = el.dataset.visionOpacity || '';
  } else if (t === 'tag') {
    data.tagLabel = el.dataset.tagLabel || 'TOP SPEED'; data.tagValue = el.dataset.tagValue || '8.7km/h';
    data.tagLineLen = el.dataset.tagLineLen || '80'; data.tagLineAngle = el.dataset.tagLineAngle || '-35';
    data.tagTextAnchor = el.dataset.tagTextAnchor || 'bottom';
    data.scale = el.dataset.scale || '1';
  } else if (t === 'link') {
    data.player1 = el.dataset.player1; data.player2 = el.dataset.player2;
    data.linkColor = el.dataset.linkColor || 'rgba(255,255,255,0.4)';
    data.linkStyle = el.dataset.linkStyle || 'dashed';
  } else if (t?.startsWith('shadow')) {
    const shape = el.querySelector('rect,ellipse');
    data.hw = el.dataset.hw || '30'; data.hh = el.dataset.hh || '20';
    data.rotation = el.dataset.rotation || '0';
    data.fill = shape?.getAttribute('fill');
    data.stroke = el.dataset.savedStroke || shape?.getAttribute('stroke');
    data.dash = shape?.getAttribute('stroke-dasharray') || '';
    data.zoneSkewX = el.dataset.zoneSkewX || '0';
    data.zoneSkewY = el.dataset.zoneSkewY || '0';
  } else if (t === 'image') {
    data.imgHref = el.dataset.imgHref || el.querySelector('.image-bitmap')?.getAttribute('href') || '';
    data.hw = el.dataset.hw || '60'; data.hh = el.dataset.hh || '60';
    data.scale = el.dataset.scale || '1'; data.rotation = el.dataset.rotation || '0';
    data.imgCrop = el.dataset.imgCrop || '0';
    data.imgOpacity = el.dataset.imgOpacity || '1';
    data.imgAspect = el.dataset.imgAspect || '1';
    data.isLogo = el.dataset.isLogo || '';
    data.locked = el.dataset.locked || '';
  }
  return data;
}
let lastMouseSVG = { x: 350, y: 240 }; // default to center
// Paste lands a short step down-right of the source, like every design tool,
// and each repeat paste of the same clipboard steps a bit further so copies
// don't stack exactly. Reset whenever a fresh copy happens.
const PASTE_STEP = 22;
let _pasteCascade = 0;

S.svg.addEventListener('mousemove', e => {
  const pt = S.getSVGPoint(e);
  lastMouseSVG.x = pt.x; lastMouseSVG.y = pt.y;
});

function copySelected() {
  if (!S.selectedEl && S.selectedEls.size === 0) return;
  _pasteCascade = 0;
  // Multi-copy: store all selected elements' data
  if (S.selectedEls.size > 1) {
    clipboardMulti = [];
    for (const el of S.selectedEls) {
      clipboardMulti.push(_copyElementData(el));
    }
    clipboard = null;
    return;
  }
  clipboardMulti = null;
  // Single-copy delegates to the same serialiser multi-copy uses, so the two
  // paths can never diverge — the ladder/small-goal/disc-cone bug was exactly
  // that divergence: this inline block didn't know the training equipment.
  clipboard = _copyElementData(S.selectedEl);
}

function pasteClipboard() {
  // Multi-paste
  if (clipboardMulti && clipboardMulti.length > 0) {
    S.pushUndo();
    deselect();
    _pasteCascade++;
    const off = PASTE_STEP * _pasteCascade;
    for (const d of clipboardMulti) {
      // Keep the group's internal layout; just nudge every piece down-right of
      // where it was copied, so the paste appears beside the original group.
      const ox = d.cx + off, oy = d.cy + off;
      const placed = _pasteOne(d, ox, oy);
      if (placed) {
        S.addSelectedEl(placed);
        S.setSelectedEl(placed);
        // Apply highlight
        const circ = placed.querySelector('circle:not(.hit-area):not(.player-shadow),polygon');
        if (circ) circ.setAttribute('stroke-width', '3');
        if (placed.dataset.type === 'player' || placed.dataset.type === 'referee') {
          placed.querySelector('circle:not(.hit-area):not(.player-shadow)')?.setAttribute('stroke', 'rgba(79,156,249,0.8)');
        }
      }
    }
    if (S.selectedEls.size > 1) {
      // Import to trigger multi-select UI
      import('./interaction.js').then(m => {
        // Force re-trigger multi-select UI via select
      });
      // Inline multi-select UI update
      S.selInfo.innerHTML = `<strong>${S.selectedEls.size} elements selected</strong><br><span style="font-size:10px;color:var(--text-muted)">Drag to move · Ctrl+click to toggle</span>`;
      document.getElementById('del-section').style.display = '';
    }
    return;
  }
  if (!clipboard) return;
  S.pushUndo();
  const d = clipboard;
  _pasteCascade++;
  const off = PASTE_STEP * _pasteCascade;
  // Near the copied element, stepping down-right; fall back to the mouse only
  // if the source had no stored position (older clipboards).
  const baseX = (typeof d.cx === 'number' && isFinite(d.cx)) ? d.cx : lastMouseSVG.x;
  const baseY = (typeof d.cy === 'number' && isFinite(d.cy)) ? d.cy : lastMouseSVG.y;
  const x = baseX + off, y = baseY + off;
  let placed = _pasteOne(d, x, y);

  if (placed) {
    if (d.type === 'arrow') {
      updateArrowVisual(placed);
    } else {
      applyTransform(placed);
    }
    setTool('select');
    select(placed);
  }
}

function _pasteOne(d, x, y) {
  let placed = null;

  if (d.type === 'player') {
    placed = addPlayer(x, y, d.team, d.label, d.isGK);
    if (placed) {
      const circ = placed.querySelector('circle:not(.hit-area):not(.player-arm):not(.player-shadow)');
      if (circ && d.fill) {
        circ.setAttribute('fill', d.fill); circ.setAttribute('stroke', d.stroke || '');
        const shadow = placed.querySelector('.player-shadow');
        if (shadow) shadow.setAttribute('fill', d.fill);
      }
      if (d.borderColor) placed.dataset.borderColor = d.borderColor;
      if (d.playerName) {
        placed.dataset.playerName = d.playerName;
        const nameEl = placed.querySelector('.player-name');
        if (nameEl) { nameEl.textContent = d.playerName; nameEl.style.display = ''; nameEl.setAttribute('fill', d.nameColor); }
      }
      placed.dataset.nameSize = d.nameSize;
      placed.dataset.scale = d.scale;
      if (d.arms === '1') {
        placed.dataset.arms = '1';
        placed.dataset.rotation = d.rotation || '0';
        updatePlayerArms(placed);
        applyTransform(placed);
      }
    }
  } else if (d.type === 'referee') {
    placed = addReferee(x, y, d.label, d.fillColor, d.borderColor);
    if (placed) placed.dataset.scale = d.scale;
  } else if (d.type === 'ball') {
    // Saves written before the three styles existed carry no ballStyle; they
    // are all plain balls, so that is what they load as — not the style the
    // coach happens to have armed right now.
    placed = addBall(x, y, d.ballStyle || 'plain');
    if (placed) placed.dataset.scale = d.scale;
  } else if (d.type === 'cone') {
    placed = addCone(x, y);
    if (placed) placed.dataset.scale = d.scale;
  } else if (d.type === 'disc-cone') {
    placed = addDiscCone(x, y, d.discColor || 'yellow');
    if (placed) { placed.dataset.scale = d.scale; applyTransform(placed); }
  } else if (d.type === 'small-goal') {
    placed = addSmallGoal(x, y);
    if (placed) {
      placed.dataset.scale = d.scale; placed.dataset.rotation = d.rotation || '0';
      applyTransform(placed);
    }
  } else if (d.type === 'ladder') {
    placed = addLadder(x, y);
    if (placed) {
      placed.dataset.scale = d.scale; placed.dataset.rotation = d.rotation || '0';
      placed.dataset.rungs = d.rungs || '6';
      placed.dataset.ladderColor = d.ladderColor || '#FBBF24';
      updateLadder(placed); applyTransform(placed);
    }
  } else if (d.type === 'pole') {
    placed = addPole(x, y, d.poleColor || 'red');
    if (placed) {
      placed.dataset.scale = d.scale || '1'; placed.dataset.rotation = d.rotation || '0';
      applyTransform(placed);
    }
  } else if (d.type === 'mannequin') {
    placed = addMannequin(x, y, d.mannequinColor || 'red');
    if (placed) {
      placed.dataset.scale = d.scale || '1'; placed.dataset.rotation = d.rotation || '0';
      applyTransform(placed);
    }
  } else if (d.type === 'hoop') {
    placed = addHoop(x, y, d.hoopColor || 'yellow');
    if (placed) {
      placed.dataset.scale = d.scale || '1'; placed.dataset.rotation = d.rotation || '0';
      applyTransform(placed);
    }
  } else if (d.type && d.type.startsWith('shadow')) {
    placed = addShadow(x, y, d.type);
    if (placed) {
      if (d.hw) placed.dataset.hw = d.hw;
      if (d.hh) placed.dataset.hh = d.hh;
      placed.dataset.scale = d.scale || '1';
      placed.dataset.rotation = d.rotation || '0';
      if (d.zoneLabel) placed.dataset.zoneLabel = d.zoneLabel;
      // Restore what the zone is before touching what it looks like. Copies
      // made before this existed carry no zoneAttrs and paste as they always
      // did. The hand-drawn wobble is a filter on the shape, so it has to be
      // put back by hand rather than riding along in a dataset value.
      if (d.zoneAttrs) Object.keys(d.zoneAttrs).forEach(k => { placed.dataset[k] = d.zoneAttrs[k]; });
      const sh = placed.querySelector('rect,ellipse');
      if (sh) {
        if (d.zoneFill) sh.setAttribute('fill', d.zoneFill);
        if (d.zoneStroke) { sh.setAttribute('stroke', d.zoneStroke); placed.dataset.savedStroke = d.zoneStroke; }
        if (d.zoneDash) sh.setAttribute('stroke-dasharray', d.zoneDash);
        else sh.removeAttribute('stroke-dasharray');
        if (placed.dataset.zoneWobble === '1') sh.setAttribute('filter', 'url(#zone-wobble)');
      }
      updateShadowLabel(placed); applyTransform(placed);
    }
  } else if (d.type === 'marker') {
    placed = addMarker(x, y);
    if (placed) {
      placed.dataset.scale = d.scale;
      if (d.markerScaleY && d.markerScaleY !== '1') placed.dataset.markerScaleY = d.markerScaleY;
      if (d.markerName) { placed.dataset.markerName = d.markerName; const lbl = placed.querySelector('.marker-label'); if (lbl) lbl.textContent = d.markerName; }
      if (d.markerOpacity) placed.dataset.markerOpacity = d.markerOpacity;
      if (d.markerHighlight === '1') placed.dataset.markerHighlight = '1';
      if (d.borderColor) placed.dataset.borderColor = d.borderColor;
      if (d.bgColor) placed.dataset.bgColor = d.bgColor;
      if (d.lineColor) placed.dataset.lineColor = d.lineColor;
    }
  } else if (d.type === 'arrow') {
    const dx = parseFloat(d.dx2) - parseFloat(d.dx1);
    const dy = parseFloat(d.dy2) - parseFloat(d.dy1);
    placed = addArrow(x - dx/2, y - dy/2, x + dx/2, y + dy/2, d.arrowType);
    if (placed) {
      const line = placed.querySelector('.arrow-line');
      if (line && d.color) {
        line.setAttribute('stroke', d.color);
        if (d.dash) line.setAttribute('stroke-dasharray', d.dash);
        else line.removeAttribute('stroke-dasharray');
        if (d.marker) line.setAttribute('marker-end', d.marker);
        line.setAttribute('stroke-width', d.width);
      }
      placed.dataset.arrowWidth = d.width;
      if (d.curve && d.curve !== '0') {
        placed.dataset.curve = d.curve;
        updateArrowVisual(placed);
      }
    }
  } else if (d.type === 'textbox') {
    placed = addTextBox(x, y, d.textContent);
    if (placed) {
      placed.dataset.textSize = d.textSize;
      placed.dataset.textColor = d.textColor;
      placed.dataset.textBg = d.textBg;
      placed.dataset.textAlign = d.textAlign;
      placed.dataset.hw = d.hw; placed.dataset.hh = d.hh;
      placed.dataset.rotation = d.rotation;
      const txt = placed.querySelector('text');
      if (txt) txt.setAttribute('fill', d.textColor);
      rewrapTextBox(placed);
    }
  } else if (d.type === 'headline') {
    placed = addHeadline(x, y, d.hlTitle, d.hlBody);
    if (placed) {
      placed.dataset.hlBarColor = d.hlBarColor;
      placed.dataset.hlTitleSize = d.hlTitleSize;
      placed.dataset.hlBodySize = d.hlBodySize;
      placed.dataset.hlTextColor = d.hlTextColor;
      placed.dataset.hlBg = d.hlBg;
      placed.dataset.hw = d.hw; placed.dataset.hh = d.hh;
      placed.dataset.rotation = d.rotation;
      rewrapHeadline(placed);
    }
  } else if (d.type === 'spotlight') {
    placed = addSpotlight(x, y);
    if (placed) {
      placed.dataset.rx = d.rx; placed.dataset.ry = d.ry;
      placed.dataset.scale = d.scale;
      if (d.spotScaleY) placed.dataset.spotScaleY = d.spotScaleY;
      // Apply color
      if (d.spotColor !== 'rgba(255,255,255,0.85)') {
        setSpotlightColor(placed, d.spotColor);
      }
      // Apply name
      if (d.spotName) {
        placed.dataset.spotName = d.spotName;
        placed.dataset.spotNameSize = d.spotNameSize;
        placed.dataset.spotNameColor = d.spotNameColor;
        placed.dataset.spotNameBg = d.spotNameBg;
        const nameEl = placed.querySelector('.spotlight-name');
        if (nameEl) {
          nameEl.textContent = d.spotName;
          nameEl.style.display = '';
          nameEl.setAttribute('fill', d.spotNameColor);
          nameEl.setAttribute('font-size', d.spotNameSize);
        }
        const nameBg = placed.querySelector('.spotlight-name-bg');
        if (nameBg && d.spotNameBg !== 'none') {
          nameBg.setAttribute('fill', d.spotNameBg);
          nameBg.style.display = '';
        }
      }
    }
  } else if (d.type === 'vision') {
    placed = addVision(x, y);
    if (placed) {
      placed.dataset.scale = d.scale;
      placed.dataset.rotation = d.rotation;
      placed.dataset.visionColor = d.visionColor;
      placed.dataset.visionLength = d.visionLength;
      placed.dataset.visionSpread = d.visionSpread;
      placed.dataset.visionStyle = d.visionStyle || 'pointed';
      if (d.visionBorder) placed.dataset.visionBorder = d.visionBorder;
      if (d.visionOpacity) placed.dataset.visionOpacity = d.visionOpacity;
      const shape = placed.querySelector('.vision-shape');
      if (shape) {
        shape.setAttribute('fill', d.visionColor);
        if (d.visionBorder) { shape.setAttribute('stroke', d.visionBorder); placed.dataset.savedStroke = d.visionBorder; }
        if (d.visionOpacity) shape.setAttribute('opacity', d.visionOpacity);
      }
      updateVisionPolygon(placed);
    }
  } else if (d.type === 'tag') {
    placed = addTag(x, y, d.tagLabel, d.tagValue);
    if (placed) {
      placed.dataset.tagLabelColor = d.tagLabelColor;
      placed.dataset.tagValueColor = d.tagValueColor;
      placed.dataset.tagLineColor = d.tagLineColor;
      placed.dataset.tagLineDash = d.tagLineDash;
      placed.dataset.tagLineLen = d.tagLineLen;
      placed.dataset.tagLineAngle = d.tagLineAngle;
      placed.dataset.tagTextAnchor = d.tagTextAnchor;
      placed.dataset.scale = d.scale;
      repositionTag(placed);
    }
  } else if (d.type === 'link') {
    // Only paste link if both players still exist
    if (document.getElementById(d.player1) && document.getElementById(d.player2)) {
      placed = addLink(d.player1, d.player2, { color: d.linkColor, style: d.linkStyle });
    }
  } else if (d.type?.startsWith('shadow')) {
    placed = addShadow(x, y, d.type);
    if (placed) {
      placed.dataset.hw = d.hw; placed.dataset.hh = d.hh;
      placed.dataset.rotation = d.rotation;
      if (d.zoneSkewX) placed.dataset.zoneSkewX = d.zoneSkewX;
      if (d.zoneSkewY) placed.dataset.zoneSkewY = d.zoneSkewY;
      const shape = placed.querySelector('rect,ellipse');
      if (shape) {
        if (d.fill) shape.setAttribute('fill', d.fill);
        if (d.stroke) shape.setAttribute('stroke', d.stroke);
        if (d.dash) shape.setAttribute('stroke-dasharray', d.dash);
        else shape.removeAttribute('stroke-dasharray');
      }
    }
  } else if (d.type === 'image') {
    if (d.imgHref) {
      const aspect = parseFloat(d.imgAspect || '1') || 1;
      // addImage derives hw/hh from natural dims; feed a matching pair so the
      // copy starts at the same proportions, then override with the exact size.
      placed = addImage(x, y, d.imgHref, aspect >= 1 ? 200 : 200 * aspect, aspect >= 1 ? 200 / aspect : 200);
      if (placed) {
        placed.dataset.hw = d.hw || '60'; placed.dataset.hh = d.hh || '60';
        placed.dataset.scale = d.scale || '1';
        placed.dataset.rotation = d.rotation || '0';
        placed.dataset.imgAspect = d.imgAspect || '1';
        const bmp = placed.querySelector('.image-bitmap');
        if (d.imgCrop === '1') { placed.dataset.imgCrop = '1'; if (bmp) bmp.setAttribute('clip-path', `url(#${placed.dataset.imgClipId})`); }
        if (d.imgOpacity && d.imgOpacity !== '1') { placed.dataset.imgOpacity = d.imgOpacity; if (bmp) bmp.setAttribute('opacity', d.imgOpacity); }
        // A logo stays a background layer — send it behind the other objects.
        if (d.isLogo) { placed.dataset.isLogo = d.isLogo; S.objectsLayer.insertBefore(placed, S.objectsLayer.firstChild); }
        if (d.locked === '1') setLogoLocked(placed, true);
      }
    }
  }

  if (placed) {
    if (d.type === 'arrow') {
      updateArrowVisual(placed);
    } else {
      applyTransform(placed);
    }
  }
  return placed;
}

// ─── Keyboard Shortcuts ───────────────────────────────────────────────────────
document.addEventListener('keydown', e => {
  const typing = document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA');
  // Escape in two stages: clear the selection first, and only drop the armed
  // tool once there is no selection left to clear. It used to do both at
  // once, so letting go of an element you had just placed also cost you the
  // tool you placed it with — you went to deselect a cone and came back to
  // the arrow, with the tool bar's highlight jumping to Select to say so.
  // Pressing Escape twice still gets you all the way out.
  if (e.key === 'Escape') {
    if (typing) document.activeElement.blur();
    else if (S.selectedEl || S.selectedEls.size) deselect();
    else setTool('select');
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && (S.selectedEl || S.selectedEls.size > 0) && !typing) deleteSelected();

  // Undo (Cmd+Z)
  if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !typing) { e.preventDefault(); undo(); return; }
  // Copy / Paste (Cmd+C / Cmd+V)
  if ((e.metaKey || e.ctrlKey) && e.key === 'c' && !typing) { e.preventDefault(); copySelected(); return; }
  if ((e.metaKey || e.ctrlKey) && e.key === 'v' && !typing) { e.preventDefault(); pasteClipboard(); return; }
  // Duplicate (Cmd+D) — copy + paste in one step, straight beside the source.
  if ((e.metaKey || e.ctrlKey) && e.key === 'd' && !typing) {
    e.preventDefault();
    if (S.selectedEl || S.selectedEls.size > 0) { copySelected(); pasteClipboard(); }
    return;
  }

  if (typing) return;

  // Single-key shortcuts, and only single-key. A browser shortcut is a
  // keydown in the page too: Cmd+1 switches to the first browser tab AND
  // arrives here reporting key '1', so arming Select and hopping to another
  // tab came back with the Arrow tool armed — four times reported, and every
  // time it looked like the mode tabs because that is what you had just
  // touched. Cmd+T (new tab) armed the textbox, Cmd+L (address bar) the
  // ball, Cmd+A and Cmd+B the two player tools.
  //
  // Every real combination this file handles has already returned above, so
  // anything still carrying a modifier is the browser's, not ours.
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  if (e.key === 'v') setTool('select');
  if (e.key === 'a') setTool('player-a');
  if (e.key === 'b') setTool('player-b');
  if (e.key === '1') { setArrowType('run'); setTool('arrow'); }
  if (e.key === '2') { setArrowType('pass'); setTool('arrow'); }
  if (e.key === '3') { setArrowType('line'); setTool('arrow'); }
  if (e.key === 'l') setTool('ball');
  if (e.key === 'c') setTool('cone');
  if (e.key === 'z') setTool('shadow-rect');
  if (e.key === 't') setTool('textbox');
});

// ─── Export Modal Backdrop Click ──────────────────────────────────────────────
document.addEventListener('click', e => {
  const modal = document.getElementById('export-modal');
  if (e.target === modal) closeExport();
  const cpModal = document.getElementById('color-picker-modal');
  if (e.target === cpModal) closeColorPicker();
  const msModal = document.getElementById('mode-switch-modal');
  if (e.target === msModal) closeModeSwitch();
});

// ─── Save Menu & Analysis Management ────────────────────────────────────────
function toggleSaveMenu() {
  const menu = document.getElementById('save-menu');
  const btn = document.getElementById('topbar-export-btn') || document.querySelector('.save-btn');
  if (menu.style.display === 'none') {
    // Show/hide animation export items based on whether steps exist
    const hasAnim = typeof frames !== 'undefined' && frames.length >= 2;
    menu.querySelectorAll('.save-menu-anim').forEach(el => {
      el.style.display = hasAnim ? '' : 'none';
    });
    // On mobile, move menu to body so it escapes toolbar overflow
    const isMobile = window.innerWidth <= 768;
    if (isMobile && menu.parentElement !== document.body) {
      document.body.appendChild(menu);
    }
    menu.style.display = 'block';
    // Position relative to save button
    const rect = btn.getBoundingClientRect();
    const isTopHalf = rect.top < window.innerHeight / 2;
    if (isMobile) {
      menu.style.left = rect.left + 'px';
      menu.style.bottom = (window.innerHeight - rect.top + 12) + 'px';
      menu.style.top = 'auto';
      menu.style.right = 'auto';
    } else if (isTopHalf) {
      // Top-right CTA: open downward, right-aligned to the button
      menu.style.right = Math.max(8, window.innerWidth - rect.right) + 'px';
      menu.style.top = (rect.bottom + 8) + 'px';
      menu.style.left = 'auto';
      menu.style.bottom = 'auto';
    } else {
      // Legacy (bottom-of-sidebar): open to the right
      menu.style.left = (rect.right + 8) + 'px';
      menu.style.bottom = Math.max(8, window.innerHeight - rect.bottom) + 'px';
      menu.style.top = 'auto';
      menu.style.right = 'auto';
    }
  } else {
    menu.style.display = 'none';
  }
}
window.toggleSaveMenu = toggleSaveMenu;

function closeSaveMenu() {
  document.getElementById('save-menu').style.display = 'none';
}
window.closeSaveMenu = closeSaveMenu;

// Close save menu when clicking elsewhere
document.addEventListener('click', e => {
  const wrapper = document.querySelector('.save-wrapper');
  if (wrapper && !wrapper.contains(e.target)) {
    document.getElementById('save-menu').style.display = 'none';
  }
});

async function openSaveAnalysis() {
  closeSaveMenu();
  const modal = document.getElementById('save-analysis-modal');
  const input = document.getElementById('save-analysis-name');
  const headerInput = document.getElementById('analysis-name-input');
  // Pre-fill with current name if editing existing, or header name for new
  const currentId = getCurrentId();
  if (currentId) {
    const analyses = await listAnalyses();
    const current = analyses.find(a => a.id === currentId);
    if (current) input.value = current.name;
    else input.value = headerInput ? headerInput.value.trim() : '';
  } else {
    const headerName = headerInput ? headerInput.value.trim() : '';
    input.value = (headerName && headerName !== 'New analysis') ? headerName : '';
  }
  modal.style.display = 'flex';
  setTimeout(() => input.focus(), 100);
}
window.openSaveAnalysis = openSaveAnalysis;

function closeSaveAnalysis() {
  document.getElementById('save-analysis-modal').style.display = 'none';
}
window.closeSaveAnalysis = closeSaveAnalysis;

async function confirmSaveAnalysis() {
  const input = document.getElementById('save-analysis-name');
  const name = input.value.trim();
  if (!name) { input.focus(); return; }

  await saveAnalysis(name);
  closeSaveAnalysis();
  showNotification(t('msg.analysisSaved'), 'success', 3000);
  await updateCurrentBar();
  const u = getCurrentUser();
  if (u) logAction(u.uid, u.email, 'save').catch(() => {});
}
window.confirmSaveAnalysis = confirmSaveAnalysis;

// showSaveToast removed — all notifications now use showNotification()

// ─── Top Notification Bar ────────────────────────────────────────────────────
let _notifTimeout = null;
function showNotification(message, type = 'info', duration = 5000) {
  const bar = document.getElementById('notif-bar');
  const msg = document.getElementById('notif-message');
  if (!bar || !msg) return;
  // Clear any pending hide
  if (_notifTimeout) { clearTimeout(_notifTimeout); _notifTimeout = null; }
  // Set message and type
  msg.textContent = message;
  bar.className = 'notif-bar notif-' + type;
  // Force reflow then show
  void bar.offsetHeight;
  bar.classList.add('show');
  // Auto-hide after duration (0 = stay until closed)
  if (duration > 0) {
    _notifTimeout = setTimeout(() => hideNotification(), duration);
  }
}
window.showNotification = showNotification;

function hideNotification() {
  const bar = document.getElementById('notif-bar');
  if (!bar) return;
  bar.classList.remove('show');
  if (_notifTimeout) { clearTimeout(_notifTimeout); _notifTimeout = null; }
}
window.hideNotification = hideNotification;

// ─── Reusable Feature Announcement Tooltip ──────────────────────────────────
// Usage: showFeatureAnnounce({ id, anchorEl, img, title, text, cta })
//   id:       unique string — shown only once per user via localStorage
//   anchorEl: DOM element to point at (tooltip appears to its right)
//   img:      image URL or data URI for the header visual
//   title:    headline string
//   text:     description string
//   cta:      button label (default "Got it")
//   onCta:    optional callback when CTA is clicked
//   cta2:     optional SECOND button, for a tip that asks a question rather
//             than announcing something — "No, thanks" beside "Try out". The
//             × in the corner is not a no, it is "not now", so a tip that
//             wants an answer has to offer one.
//   onCta2:   optional callback for that second button
//   stopOnCta: once either button is pressed, never show the tip again,
//             whatever maxShows says. For a question: having answered it, the
//             coach should not be asked a second time. Off by default, so the
//             announcement-style callers keep counting showings as before.
//   position: 'right' (default), 'above', 'below' — relative to the anchor —
//             or 'center', which ignores the anchor, puts the card in the
//             middle of the screen over a scrim, and drops the arrow. For a
//             tip that asks a question rather than labelling a control: there
//             is nothing on screen for it to point at, and a card floating
//             mid-board with an arrow aimed at nothing reads as a glitch.
//   skipCheck: if true, skip the localStorage "already seen" check (for chained tooltips)
let _activeAnnounce = null;
function showFeatureAnnounce({ id, anchorEl, img, title, text, cta = 'Got it', onCta, cta2, onCta2, stopOnCta = false, position = 'right', skipCheck = false, maxShows = 1, dismissible = false }) {
  const key = 'tactica_announce_' + id;
  if (!skipCheck) {
    const seen = parseInt(localStorage.getItem(key) || '0', 10);
    if (seen >= maxShows) return; // already seen enough times
  }

  // Close any existing announcement
  if (_activeAnnounce) { _activeAnnounce.remove(); _activeAnnounce = null; }

  const el = document.createElement('div');
  el.className = 'feature-announce';

  let imgHTML = '';
  if (img) imgHTML = `<img class="feature-announce-img" src="${img}" alt="">`;

  // Opt-out only earns its place when the tip is set to repeat (maxShows > 1);
  // on a once-only tip the checkbox would promise something already true.
  const dismissHTML = dismissible
    ? `<label class="modal-dismiss feature-announce-dismiss">
         <input type="checkbox" class="feature-announce-never"> Don't show this again
       </label>`
    : '';

  // One button stays a bare button, exactly as it was; the row only appears
  // when there is something to put in it.
  const actionsHTML = cta2
    ? `<div class="feature-announce-actions">` +
      `<button class="feature-announce-cta">${cta}</button>` +
      `<button class="feature-announce-cta2">${cta2}</button></div>`
    : `<button class="feature-announce-cta">${cta}</button>`;

  el.innerHTML = `
    <button class="feature-announce-close" aria-label="Close">&times;</button>
    ${imgHTML}
    <div class="feature-announce-body">
      <div class="feature-announce-badge">New</div>
      <div class="feature-announce-title">${title}</div>
      <div class="feature-announce-text">${text}</div>
      ${actionsHTML}
      ${dismissHTML}
    </div>
  `;

  // The scrim belongs to the centred form only. It is what makes a card in the
  // middle of the board read as deliberate rather than dropped there, and it
  // gives the coach somewhere to click that is not a button — closing by
  // clicking away is the same answer as closing with the ×.
  let scrim = null;
  if (position === 'center') {
    scrim = document.createElement('div');
    scrim.className = 'feature-announce-scrim';
    document.body.appendChild(scrim);
    scrim.addEventListener('click', () => dismiss('dismissed'));
  }

  document.body.appendChild(el);
  _activeAnnounce = el;

  // Position relative to the anchor element
  function positionTooltip() {
    // Centred needs no measuring and no anchor: CSS holds it in the middle,
    // so it also stays there when the window is resized, which the anchored
    // branches below do not (they are measured once, on open).
    if (position === 'center') { el.classList.add('feature-announce--center'); return; }
    if (!anchorEl || !el.parentNode) return;
    const rect = anchorEl.getBoundingClientRect();
    const tooltipH = el.offsetHeight;
    const tooltipW = el.offsetWidth;

    if (position === 'above') {
      // Position above the anchor, arrow points down
      el.classList.add('feature-announce--above');
      let left = rect.left + rect.width / 2 - tooltipW / 2;
      if (left < 12) left = 12;
      if (left + tooltipW > window.innerWidth - 12) left = window.innerWidth - tooltipW - 12;
      el.style.left = left + 'px';
      el.style.top = (rect.top - tooltipH - 14) + 'px';
    } else if (position === 'below') {
      // Position below the anchor, arrow points up
      el.classList.add('feature-announce--below');
      let left = rect.left + rect.width / 2 - tooltipW / 2;
      if (left < 12) left = 12;
      if (left + tooltipW > window.innerWidth - 12) left = window.innerWidth - tooltipW - 12;
      el.style.left = left + 'px';
      el.style.top = (rect.bottom + 14) + 'px';
    } else {
      // Position to the right, arrow points left
      let top = rect.top + rect.height / 2 - 28;
      if (top + tooltipH > window.innerHeight - 12) top = window.innerHeight - tooltipH - 12;
      if (top < 12) top = 12;
      el.style.left = (rect.right + 14) + 'px';
      el.style.top = top + 'px';
    }
  }
  positionTooltip();

  // Track announcement shown
  if (typeof window.gtag === 'function') window.gtag('event', 'feature_announce_shown', { feature_id: id });
  const au = getCurrentUser();
  if (au) logAction(au.uid, au.email, 'feature_announce_shown', { feature: id }).catch(() => {});

  function dismiss(action, stop) {
    const never = el.querySelector('.feature-announce-never')?.checked;
    const prev = parseInt(localStorage.getItem(key) || '0', 10);
    localStorage.setItem(key, (never || stop) ? '9999' : String(prev + 1));
    if (anchorEl) anchorEl.classList.remove('announce-highlight');
    if (typeof window.gtag === 'function') window.gtag('event', 'feature_announce_' + action, { feature_id: id });
    const du = getCurrentUser();
    if (du) logAction(du.uid, du.email, 'feature_announce_' + action, { feature: id }).catch(() => {});
    el.style.transition = 'opacity 0.2s, transform 0.2s';
    el.style.opacity = '0';
    el.style.transform = position === 'center'
      ? 'translate(-50%, calc(-50% + 4px)) scale(0.97)'
      : 'translateY(4px) scale(0.97)';
    if (scrim) { scrim.style.transition = 'opacity 0.2s'; scrim.style.opacity = '0'; }
    setTimeout(() => {
      el.remove();
      if (scrim) scrim.remove();
      _activeAnnounce = null;
    }, 200);
  }

  el.querySelector('.feature-announce-close').addEventListener('click', () => dismiss('dismissed'));
  el.querySelector('.feature-announce-cta').addEventListener('click', () => {
    if (onCta) onCta();
    dismiss('cta_clicked', stopOnCta);
  });
  // 'declined' rather than 'dismissed': pressing "No, thanks" is an answer and
  // the × is not, and the two must not land in the same bucket — a tooltip
  // closed by a busy coach would otherwise be counted as a rejected design.
  el.querySelector('.feature-announce-cta2')?.addEventListener('click', () => {
    if (onCta2) onCta2();
    dismiss('declined', stopOnCta);
  });
}
window.showFeatureAnnounce = showFeatureAnnounce;

// ─── Analyses Dashboard ──────────────────────────────────────────────────────
// The dashboard covers the app, so the chrome a coach steers by has to come
// with it. The account button and Coach Tools are MOVED, not copied — they
// carry their own listeners, and float-bar.js already moves rather than
// clones for exactly this reason. Where each came from is remembered so it
// goes back to the same place.
let _chromeHome = null;
function _lendChrome() {
  // Already lent. The hamburger sits IN this row while the dashboard is open,
  // so a coach can reach My Analyses from inside My Analyses; lending twice
  // recorded the chrome's home as the row it is already in, and closing then
  // put it back there — invisible until a reload.
  if (_chromeHome) return;
  const slot = document.getElementById('analyses-chrome-slot');
  const centre = document.getElementById('analyses-chrome-centre');
  const acct = document.getElementById('app-menu-btn');
  const tools = document.getElementById('coach-tools');
  if (!slot || !centre) return;
  _chromeHome = {
    acct: acct && { el: acct, parent: acct.parentNode, next: acct.nextSibling },
    tools: tools && { el: tools, parent: tools.parentNode, next: tools.nextSibling }
  };
  if (acct) slot.appendChild(acct);
  // A wordmark, not the board's — .tool-logo belongs to a row that is still
  // live underneath, and lending it would leave a hole to come back to.
  const brand = document.createElement('span');
  brand.className = 'analyses-brand';
  brand.textContent = 'TÁCTICA';
  slot.appendChild(brand);
  if (tools) centre.appendChild(tools);
}
function _returnChrome() {
  if (!_chromeHome) return;
  ['acct', 'tools'].forEach(k => {
    const h = _chromeHome[k];
    if (h && h.parent) h.parent.insertBefore(h.el, h.next);
  });
  _chromeHome = null;
  const slot = document.getElementById('analyses-chrome-slot');
  if (slot) slot.querySelectorAll('.analyses-brand').forEach(b => b.remove());
}

function openMyAnalyses() {
  closeSaveMenu();
  const dashboard = document.getElementById('analyses-dashboard');
  dashboard.style.display = 'flex';
  // The library is a full-screen view. The overlay carried no state anything
  // else could see, so the floating bar and the corner hamburger went on
  // floating above it, the hamburger right across "My Analyses".
  document.body.classList.add('analyses-open');
  _lendChrome();
  // Opening the library was never logged. The Coach Tools row briefly did it
  // and then moved to the account menu, which calls this directly — so it
  // belongs here, where every route through it is counted once.
  const _u = getCurrentUser();
  if (_u) logAction(_u.uid, _u.email, 'analyses_opened', {}).catch(() => {});
  renderAnalysesGrid();
}
window.openMyAnalyses = openMyAnalyses;

function closeMyAnalyses() {
  _returnChrome();
  document.getElementById('analyses-dashboard').style.display = 'none';
  document.body.classList.remove('analyses-open');
}
window.closeMyAnalyses = closeMyAnalyses;

// Track which folders are expanded (persists within session)
const _expandedFolders = new Set();

// Cache folders for card rendering (set during renderAnalysesGrid)
let _cachedFolders = [];

function renderAnalysisCard(a, currentId) {
  const inFolder = !!a.folderId;
  const safeName = a.name.replace(/'/g, "\\'");
  return `
    <div class="analysis-card${a.id === currentId ? ' current' : ''}" data-id="${a.id}" draggable="true" onclick="loadAnalysisFromCard('${a.id}')">
      <div class="analysis-card-thumb">
        ${a.thumbnail ? `<img src="${a.thumbnail}" alt="${a.name}">` : '<span class="no-thumb">No preview</span>'}
        <div class="analysis-card-actions">
          <button class="analysis-card-action" onclick="event.stopPropagation();toggleMoveMenu('${a.id}')" title="Move to folder">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M1.5 3.5A1.5 1.5 0 013 2h2.382a1 1 0 01.894.553L6.882 4H11A1.5 1.5 0 0112.5 5.5v5A1.5 1.5 0 0111 12H3A1.5 1.5 0 011.5 10.5v-7z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>${inFolder ? '<path d="M7 6v4M5 8h4" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" transform="rotate(45 7 8)"/>' : '<path d="M7 6v4M5 8h4" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/>'}</svg>
          </button>
          <button class="analysis-card-action" onclick="event.stopPropagation();duplicateFromCard('${a.id}')" title="Duplicate">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><rect x="4" y="4" width="8" height="8" rx="1" stroke="currentColor" stroke-width="1.2"/><path d="M10 4V3a1 1 0 00-1-1H3a1 1 0 00-1 1v6a1 1 0 001 1h1" stroke="currentColor" stroke-width="1.2"/></svg>
          </button>
          <button class="analysis-card-action delete" onclick="event.stopPropagation();askDeleteAnalysis('${a.id}','${safeName}')" title="Delete">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2.5 4h9M5 4V2.5h4V4M3.5 4v7.5a1 1 0 001 1h5a1 1 0 001-1V4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
        </div>
      </div>
      <div class="analysis-card-info">
        <div class="analysis-card-name" title="${a.name}">${a.name}</div>
        <div class="analysis-card-meta">
          <span class="analysis-card-date">${formatDate(a.updatedAt)}</span>
        </div>
      </div>
    </div>`;
}

function toggleMoveMenu(analysisId) {
  // Close any existing menu
  const existing = document.querySelector('.move-menu');
  if (existing) { existing.remove(); return; }

  const card = document.querySelector(`.analysis-card[data-id="${analysisId}"]`);
  if (!card) return;
  const btn = card.querySelector('.analysis-card-action');
  const rect = btn.getBoundingClientRect();

  // Find current folderId for this analysis
  const analyses = JSON.parse(localStorage.getItem('tactica_analyses') || '[]');
  const analysis = analyses.find(a => a.id === analysisId);
  const currentFolderId = analysis?.folderId || null;

  let menuHtml = '<div class="move-menu-title">Move to</div>';
  // Unfiled option
  menuHtml += `<button class="move-menu-item${!currentFolderId ? ' active' : ''}" onclick="event.stopPropagation();doMoveAnalysis('${analysisId}', null)">
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><rect x="1" y="1" width="10" height="10" rx="2" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2"/></svg>
    Unfiled
  </button>`;
  // Folder options
  for (const f of _cachedFolders) {
    menuHtml += `<button class="move-menu-item${currentFolderId === f.id ? ' active' : ''}" onclick="event.stopPropagation();doMoveAnalysis('${analysisId}', '${f.id}')">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M1.5 3A1 1 0 012.5 2h1.764a.75.75 0 01.67.415L5.382 3.5H9.5a1 1 0 011 1v4a1 1 0 01-1 1h-7a1 1 0 01-1-1V3z" stroke="currentColor" stroke-width="1"/></svg>
      ${f.name}
    </button>`;
  }

  const menu = document.createElement('div');
  menu.className = 'move-menu';
  menu.innerHTML = menuHtml;
  document.body.appendChild(menu);

  // Position near button
  const mw = 180;
  let left = rect.left - mw + rect.width;
  let top = rect.bottom + 4;
  if (left < 8) left = 8;
  if (top + 200 > window.innerHeight) top = rect.top - 200;
  menu.style.left = left + 'px';
  menu.style.top = top + 'px';

  // Close on click outside
  setTimeout(() => {
    const close = (e) => { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', close); } };
    document.addEventListener('click', close);
  }, 10);
}
window.toggleMoveMenu = toggleMoveMenu;

async function doMoveAnalysis(analysisId, folderId) {
  document.querySelector('.move-menu')?.remove();
  await moveAnalysisToFolder(analysisId, folderId);
  if (folderId) _expandedFolders.add(folderId);
  await renderAnalysesGrid();
}
window.doMoveAnalysis = doMoveAnalysis;

async function renderAnalysesGrid() {
  const grid = document.getElementById('analyses-grid');
  const emptyState = document.getElementById('analyses-empty');
  const countBadge = document.getElementById('analyses-count');
  const [analyses, folders] = await Promise.all([listAnalyses(), listFolders()]);
  _cachedFolders = folders;

  countBadge.textContent = analyses.length + (analyses.length === 1 ? ' analysis' : ' analyses');

  if (analyses.length === 0 && folders.length === 0) {
    grid.style.display = 'none';
    emptyState.style.display = 'flex';
    return;
  }

  grid.style.display = 'block';
  emptyState.style.display = 'none';
  const currentId = getCurrentId();

  // Group analyses by folder
  const foldered = {};
  const unfiled = [];
  for (const a of analyses) {
    if (a.folderId && folders.some(f => f.id === a.folderId)) {
      (foldered[a.folderId] = foldered[a.folderId] || []).push(a);
    } else {
      unfiled.push(a);
    }
  }

  let html = '';

  // Render folders
  for (const folder of folders) {
    const items = foldered[folder.id] || [];
    const isOpen = _expandedFolders.has(folder.id);
    html += `
      <div class="folder-section" data-folder-id="${folder.id}">
        <div class="folder-header" onclick="toggleFolder('${folder.id}')" data-folder-drop="${folder.id}">
          <div class="folder-header-left">
            <svg class="folder-chevron${isOpen ? ' open' : ''}" width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M4 2.5l4 3.5-4 3.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <svg class="folder-icon" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2.5 4A1.5 1.5 0 014 2.5h2.382a1 1 0 01.894.553L7.882 4.5H12A1.5 1.5 0 0113.5 6v5.5A1.5 1.5 0 0112 13H4A1.5 1.5 0 012.5 11.5V4z" stroke="currentColor" stroke-width="1.1" fill="${isOpen ? 'rgba(30,215,96,0.15)' : 'none'}"/></svg>
            <span class="folder-name" id="folder-name-${folder.id}">${folder.name}</span>
            <span class="folder-count">${items.length}</span>
          </div>
          <div class="folder-actions">
            <button class="folder-action-btn" onclick="event.stopPropagation();startRenameFolder('${folder.id}')" title="Rename">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M8.5 1.5l2 2M1 11l.5-2L8.793 1.707a1 1 0 011.414 0l.586.586a1 1 0 010 1.414L3.5 10.5 1 11z" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <button class="folder-action-btn delete" onclick="event.stopPropagation();askDeleteFolder('${folder.id}','${folder.name.replace(/'/g, "\\'")}')" title="Delete folder">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2 3.5h8M4.5 3.5V2h3v1.5M3 3.5v6a1 1 0 001 1h4a1 1 0 001-1v-6" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
          </div>
        </div>
        ${isOpen ? `<div class="folder-body" data-folder-drop="${folder.id}"><div class="folder-grid">${items.length > 0 ? items.map(a => renderAnalysisCard(a, currentId)).join('') : '<div class="folder-empty">Drag analyses here or use the folder icon on a card</div>'}</div></div>` : ''}
      </div>`;
  }

  // Render unfiled analyses
  if (unfiled.length > 0) {
    if (folders.length > 0) {
      html += '<div class="unfiled-divider" data-folder-drop="unfiled"><span>Unfiled</span></div>';
    }
    html += `<div class="analyses-card-grid" data-folder-drop="unfiled">${unfiled.map(a => renderAnalysisCard(a, currentId)).join('')}</div>`;
  }

  grid.innerHTML = html;

  // Attach drag-and-drop listeners
  initDragAndDrop();
}

function toggleFolder(folderId) {
  if (_expandedFolders.has(folderId)) _expandedFolders.delete(folderId);
  else _expandedFolders.add(folderId);
  renderAnalysesGrid();
}
window.toggleFolder = toggleFolder;

// ─── Folder CRUD from UI ─────────────────────────────────────────────────────
async function createNewFolder() {
  const name = 'New Folder';
  const folder = await createFolder(name);
  _expandedFolders.add(folder.id);
  await renderAnalysesGrid();
  // Auto-start rename
  startRenameFolder(folder.id);
}
window.createNewFolder = createNewFolder;

function startRenameFolder(folderId) {
  const nameEl = document.getElementById('folder-name-' + folderId);
  if (!nameEl) return;
  const current = nameEl.textContent;
  nameEl.innerHTML = `<input type="text" class="folder-rename-input" value="${current}" maxlength="40" />`;
  const input = nameEl.querySelector('input');
  input.focus();
  input.select();

  const finish = async () => {
    const newName = input.value.trim();
    if (newName && newName !== current) {
      await renameFolder(folderId, newName);
    }
    await renderAnalysesGrid();
  };

  input.addEventListener('blur', finish);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
    if (e.key === 'Escape') { input.value = current; input.blur(); }
  });
  // Prevent folder toggle when clicking input
  input.addEventListener('click', e => e.stopPropagation());
}
window.startRenameFolder = startRenameFolder;

async function askDeleteFolder(folderId, name) {
  const result = await showConfirmModal({
    icon: 'trash',
    title: t('dlg.deleteFolderTitle'),
    desc: tf('dlg.deleteFolderDesc', { name }),
    confirmLabel: t('ui.delete', 'Delete'),
    confirmClass: 'danger',
  });
  if (result && result.confirmed) {
    await deleteFolder(folderId);
    _expandedFolders.delete(folderId);
    await renderAnalysesGrid();
    showNotification(t('msg.folderDeleted'), 'info', 3000);
  }
}
window.askDeleteFolder = askDeleteFolder;

// ─── Drag and Drop ──────────────────────────────────────────────────────────
function initDragAndDrop() {
  const grid = document.getElementById('analyses-grid');

  // Make cards draggable
  grid.querySelectorAll('.analysis-card[draggable]').forEach(card => {
    card.addEventListener('dragstart', e => {
      e.dataTransfer.setData('text/plain', card.dataset.id);
      e.dataTransfer.effectAllowed = 'move';
      card.classList.add('dragging');
      // Show all drop targets
      grid.classList.add('drag-active');
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      grid.classList.remove('drag-active');
      grid.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    });
  });

  // All elements with data-folder-drop are drop targets (folder headers, folder bodies, unfiled area)
  grid.querySelectorAll('[data-folder-drop]').forEach(target => {
    target.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      // Highlight the closest visual target (header or unfiled divider)
      const header = target.closest('.folder-section')?.querySelector('.folder-header') || target;
      header.classList.add('drag-over');
    });
    target.addEventListener('dragleave', e => {
      if (!target.contains(e.relatedTarget)) {
        const header = target.closest('.folder-section')?.querySelector('.folder-header') || target;
        header.classList.remove('drag-over');
      }
    });
    target.addEventListener('drop', async e => {
      e.preventDefault();
      e.stopPropagation();
      grid.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
      grid.classList.remove('drag-active');
      const analysisId = e.dataTransfer.getData('text/plain');
      const folderId = target.dataset.folderDrop;
      if (!analysisId) return;
      await moveAnalysisToFolder(analysisId, folderId === 'unfiled' ? null : folderId);
      if (folderId !== 'unfiled') _expandedFolders.add(folderId);
      await renderAnalysesGrid();
    });
  });
}

async function loadAnalysisFromCard(id) {
  const analysis = await loadAnalysis(id, reattachListeners);
  if (analysis) {
    closeMyAnalyses();
    showNotification(t('msg.analysisLoaded') + analysis.name, 'info', 4000);
    await updateCurrentBar();
  }
}
window.loadAnalysisFromCard = loadAnalysisFromCard;

// Exposed so non-storage callers (e.g. the Training drill editor) can re-wire
// interactivity after restoring boardState via innerHTML.
window.rewireRestoredElements = function() { reattachListeners(); };
function reattachListeners() {
  // Re-attach drag + click listeners to all restored elements
  [S.objectsLayer, S.playersLayer].forEach(layer => {
    layer.querySelectorAll('[data-type]').forEach(g => {
      // Free net-zones (image mode) are draggable; player-anchored net-zones are not
      const isFreeZone = g.dataset.type === 'net-zone' && g.dataset.freeZone === 'true';
      if (g.dataset.type !== 'link' && (g.dataset.type !== 'net-zone' || isFreeZone)) makeDraggable(g);
      if (g.dataset.type === 'marker') updateMarkerRim(g);
      g.addEventListener('click', e => { if (S.tool === 'select') { e.stopPropagation(); select(g, { additive: e.ctrlKey || e.metaKey }); } });
      if (g.dataset.type === 'textbox') {
        g.addEventListener('dblclick', e => {
          e.stopPropagation();
          try { import('./elements.js').then(m => m.openTextBoxEditFn?.(g)); } catch(err) {}
        });
      }
      // Shadow zones: dblclick to edit label
      if (g.dataset.type?.startsWith('shadow')) {
        g.addEventListener('dblclick', e => {
          e.stopPropagation(); select(g);
          setTimeout(() => { const inp = document.getElementById('zone-label-input'); if (inp) { inp.focus(); inp.select(); } }, 50);
        });
      }
      // Net-zone: mousedown selects group + starts drag via synthetic event
      if (g.dataset.type === 'net-zone') {
        g.addEventListener('mousedown', e => {
          if (S.tool !== 'select') return;
          e.stopPropagation(); e.preventDefault();
          // Select all referenced players
          const pids = g.dataset.players.split(',').filter(Boolean);
          let first = true;
          for (const pid of pids) {
            const pEl = document.getElementById(pid);
            if (!pEl) continue;
            if (first) { select(pEl, { additive: false }); first = false; }
            else select(pEl, { additive: true });
          }
          // Dispatch synthetic mousedown on first player for drag
          const p1 = document.getElementById(pids[0]);
          if (p1) {
            const synth = new MouseEvent('mousedown', {
              bubbles: false, clientX: e.clientX, clientY: e.clientY,
              ctrlKey: e.ctrlKey, metaKey: e.metaKey
            });
            p1.dispatchEvent(synth);
          }
        });
      }
    });
  });
  // Refresh link positions after loading
  updateAllLinks();
}

async function duplicateFromCard(id) {
  const copy = await duplicateAnalysis(id);
  if (copy) {
    await renderAnalysesGrid();
    showNotification(t('msg.duplicated'), 'success', 3000);
  }
}
window.duplicateFromCard = duplicateFromCard;

let pendingDeleteId = null;
function askDeleteAnalysis(id, name) {
  pendingDeleteId = id;
  document.getElementById('delete-analysis-msg').textContent = `Delete "${name}"? This cannot be undone.`;
  document.getElementById('delete-analysis-modal').style.display = 'flex';
}
window.askDeleteAnalysis = askDeleteAnalysis;

function closeDeleteAnalysis() {
  document.getElementById('delete-analysis-modal').style.display = 'none';
  pendingDeleteId = null;
}
window.closeDeleteAnalysis = closeDeleteAnalysis;

async function confirmDeleteAnalysis() {
  if (pendingDeleteId) {
    await deleteAnalysis(pendingDeleteId);
    pendingDeleteId = null;
  }
  closeDeleteAnalysis();
  await renderAnalysesGrid();
  await updateCurrentBar();
}
window.confirmDeleteAnalysis = confirmDeleteAnalysis;

function newAnalysisFromDashboard() {
  // Clear the board
  clearCurrentId();
  S.objectsLayer.innerHTML = '';
  S.playersLayer.innerHTML = '';
  S.playerCounts.a = 0;
  S.playerCounts.b = 0;
  S.playerCounts.joker = 0;
  S.setObjectCounter(0);
  S.undoStack.length = 0;
  S.setDirty(false);   // empty fresh board = nothing to save yet
  // Fresh file: watermark defaults back to ON
  S.setWatermarkVisible(true);
  if (typeof window._syncWatermarkUI === 'function') window._syncWatermarkUI();
  closeMyAnalyses();
  updateCurrentBar();
  showNotification(t('msg.newAnalysis'), 'info', 3000);
}
window.newAnalysisFromDashboard = newAnalysisFromDashboard;

// ─── Current Analysis Bar ────────────────────────────────────────────────────
async function updateCurrentBar() {
  const bar = document.getElementById('current-analysis-bar');
  if (!bar) return;
  const input = document.getElementById('analysis-name-input');
  const currentId = getCurrentId();
  if (currentId) {
    const analyses = await listAnalyses();
    const current = analyses.find(a => a.id === currentId);
    if (current) {
      if (input) {
        input.value = current.name;
        input.style.width = Math.min(Math.max(input.value.length * 7 + 24, 80), 200) + 'px';
      }
      bar.classList.add('show');
      return;
    }
  }
  // Only show name field for saved analyses — hide for fresh/unsaved sessions
  bar.classList.remove('show');
}

// Initialize bar on load
updateCurrentBar();

// ─── Editable analysis name in header ───────────────────────────────────────
(() => {
  const input = document.getElementById('analysis-name-input');
  if (!input) return;
  let originalValue = '';

  input.addEventListener('click', () => {
    originalValue = input.value;
    input.removeAttribute('readonly');
    input.focus();
    input.select();
    // Track click on analysis name
    const u = getCurrentUser();
    if (u) logAction(u.uid, u.email, 'feature_rename_analysis', { trigger: 'click' }).catch(() => {});
  });

  input.addEventListener('blur', async () => {
    input.setAttribute('readonly', '');
    const newName = input.value.trim();
    // If empty or unchanged, revert to original value
    if (!newName || newName === originalValue) {
      input.value = originalValue;
      input.style.width = Math.min(Math.max(input.value.length * 7 + 24, 80), 200) + 'px';
      return;
    }
    const currentId = getCurrentId();
    if (currentId) {
      await renameAnalysis(currentId, newName);
      const u = getCurrentUser();
      if (u) logAction(u.uid, u.email, 'feature_rename_analysis', { trigger: 'rename', newName }).catch(() => {});
    }
  });

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
    if (e.key === 'Escape') { input.value = originalValue; input.blur(); }
  });

  input.addEventListener('input', () => {
    input.style.width = Math.min(Math.max(input.value.length * 8.5 + 24, 120), 400) + 'px';
  });
})();

function showSaveReminder() {
  // Remove any existing reminder
  const old = document.getElementById('save-reminder-hint');
  if (old) old.remove();
  const hint = document.createElement('span');
  hint.id = 'save-reminder-hint';
  hint.textContent = 'Remember to save!';
  hint.style.cssText = 'font-size:11px;color:#888;margin-left:10px;opacity:1;transition:opacity 0.5s;white-space:nowrap;';
  const bar = document.getElementById('current-analysis-bar');
  if (bar) bar.appendChild(hint);
  // Fade out after 3s then remove
  setTimeout(() => { hint.style.opacity = '0'; }, 3000);
  setTimeout(() => { hint.remove(); }, 3500);
}

// ─── Auto-save on Cmd+S ──────────────────────────────────────────────────────
document.addEventListener('keydown', async e => {
  if ((e.metaKey || e.ctrlKey) && e.key === 's') {
    e.preventDefault();
    const saved = await quickSave();
    if (saved) {
      showNotification(t('msg.autoSaved'), 'success', 2000);
      const u = getCurrentUser();
      if (u) logAction(u.uid, u.email, 'save').catch(() => {});
    } else {
      openSaveAnalysis();
    }
  }
});

// ─── Modal backdrop close ────────────────────────────────────────────────────
document.addEventListener('click', e => {
  if (e.target === document.getElementById('save-analysis-modal')) closeSaveAnalysis();
  if (e.target === document.getElementById('delete-analysis-modal')) closeDeleteAnalysis();
});

// ─── Mobile panel toggle ──────────────────────────────────────────────────────
function toggleMobilePanel() {
  const panel = document.getElementById('side-panel');
  const backdrop = document.getElementById('mobile-backdrop');
  const toggle = document.getElementById('mobile-panel-toggle');
  const isOpen = panel.classList.toggle('open');
  if (backdrop) backdrop.classList.toggle('show', isOpen);
  if (toggle) toggle.classList.toggle('hidden', isOpen);
}
window.toggleMobilePanel = toggleMobilePanel;

// ─── Mobile: auto-switch to vertical pitch for better fit ─────────────────────
if (window.innerWidth <= 768 && S.currentPitchLayout === 'full-h' && S.appMode !== 'image') {
  setPitch('full-v');
} else if (S.appMode !== 'image') {
  rebuildPitch();  // ensure initial pitch matches rebuildPitch output (no size jump on first toggle)
}

// ─── Mobile Hint Modal ──────────────────────────────────────────────────────
function showMobileHint() {
  const overlay = document.createElement('div');
  overlay.className = 'mobile-hint-overlay';
  overlay.innerHTML = `
    <div class="mobile-hint-modal">
      <div class="mobile-hint-icon">🖥️</div>
      <h2>Best on Desktop</h2>
      <p>Táctica is optimised for desktop screens. For the best experience, open it on a computer :)</p>
      <button class="mobile-hint-btn" onclick="this.closest('.mobile-hint-overlay').remove()">Understood!</button>
    </div>`;
  document.body.appendChild(overlay);
}

function showDesktopWelcome() {
  const overlay = document.createElement('div');
  overlay.className = 'mobile-hint-overlay';
  overlay.innerHTML = `
    <div class="mobile-hint-modal">
      <div class="mobile-hint-icon">⚽</div>
      <h2>Welcome to Táctica!</h2>
      <p>Thanks for trying the beta! The product is still in early development, so you may encounter some bugs along the way.</p>
      <p style="margin-top:8px;opacity:0.7;font-size:12px;">I'd love to hear what you think — use the <strong>Feedback</strong> button to tell me what I should build next :)</p>
      <button class="mobile-hint-btn" onclick="this.closest('.mobile-hint-overlay').remove()">Let's go!</button>
    </div>`;
  document.body.appendChild(overlay);
}

// ─── Sharing ────────────────────────────────────────────────────────────────
let _pendingShareId = null;
let _sharedData = null;

function getShareIdFromHash() {
  const match = window.location.hash.match(/^#\/s\/(.+)$/);
  return match ? match[1] : null;
}

// ─── Drill viewer: #/d/<drillId> ────────────────────────────────────────────
// A read-only board for a drill that belongs to ANOTHER coach, used by the
// drill library review page to play an animation it cannot render itself.
// It reuses enterSharedView's renderer wholesale — a drill's boardState is
// the same shape captureState() produces for an analysis, frames included —
// so the play button and the animation come for free.
//
// Access is the only difference: a share link is a public doc, while a drill
// is private, so the board comes from the admin-gated getDrillBoard callable.
// When the library goes public this swaps to a public doc and nothing else
// here changes.
let _pendingDrillId = null;
let _drillEmbed = false;
let _drillShared = false;
let _drillRendered = false;
let _sharedDrillMeta = null;
function getDrillIdFromHash() {
  // #/d/<id> opens the drill full-page; #/d/<id>/embed is the same board with
  // no app chrome, for the <iframe> inside the drill library's sheet;
  // #/d/<id>/shared is the link a coach sends to someone else, which has to
  // work for a visitor who has no account yet.
  const match = window.location.hash.match(/^#\/d\/([^/]+)(?:\/(embed|shared))?$/);
  if (!match) return null;
  _drillEmbed = match[2] === 'embed';
  _drillShared = match[2] === 'shared';
  return match[1];
}
_pendingDrillId = getDrillIdFromHash();

// The embed holds its board hidden until the drill is on it. Every path that
// finishes clears that, but a path that never finishes — no session inside
// the iframe, a callable that hangs — would leave a blank frame forever. A
// blank frame explains nothing, so after 8s it reveals whatever is there.
if (_pendingDrillId) {
  setTimeout(() => document.documentElement.classList.add('drill-ready'), 8000);
}

async function enterDrillView(drillId) {
  const gate = document.getElementById('landing-gate');
  const banner = document.getElementById('share-banner');
  try {
    const { getFunctions, httpsCallable } =
      await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-functions.js');
    const { app } = await import('./firebase-config.js');
    // A shared link lands on someone who is usually signed out, so it goes to
    // the public callable. The in-app library view keeps the gated one.
    const fnName = _drillShared ? 'getSharedDrillBoard' : 'getDrillBoard';
    const call = httpsCallable(getFunctions(app, 'europe-west1'), fnName);
    const res = (await call({ drillId })).data;
    if (!res || !res.boardState) {
      showNotification('That drill has no saved board.', 'error', 6000);
      return false;
    }
    if (_drillShared) _sharedDrillMeta = res;
    await renderDrillBoard(res.boardState, res.name, res.frameCount);
    _drillRendered = true;
    if (_drillShared) enterSharedDrillView(res);
    return true;
  } catch (e) {
    // Falling through silently leaves the coach on a blank Tactical Board
    // with no idea why, so the reason goes on screen as well as in the log.
    console.warn('Failed to load drill view:', e);
    showNotification('Could not open that drill: ' + (e.message || e), 'error', 8000);
    // Never leave the embed hidden on failure — a blank frame says nothing.
    document.documentElement.classList.add('drill-ready');
    return false;
  }
}

// Paint a drill's board and, if it has steps, run the animation on a loop.
// Split out of enterDrillView so the render is reachable without a network
// call — the route fetches, this draws.
//
// A drill is a loop, not a one-shot. A coach reading a drill watches the
// movement several times to understand it, and a Play button they have to
// re-press each round is a tax on exactly that. It starts by itself, rests a
// beat at the end so the final shape registers, and goes again — and it can
// be paused, because a coach studying one moment needs it to hold still.
let _drillLoopTimer = null;
let _drillLoopPoll = null;
let _drillLoopPaused = false;
const DRILL_LOOP_REST_MS = 1600;

function stopDrillLoop() {
  clearTimeout(_drillLoopTimer); _drillLoopTimer = null;
  clearInterval(_drillLoopPoll); _drillLoopPoll = null;
}

async function renderDrillBoard(boardState, name, frameCount) {
  const gate = document.getElementById('landing-gate');
  const banner = document.getElementById('share-banner');
  if (gate) gate.style.display = 'none';
  closeAuthModal(true);
  document.body.classList.add('shared-view');
  if (_drillEmbed) document.body.classList.add('drill-embed');
  // Await it: the restore happens inside a dynamic import, and starting the
  // loop before the players exist animates nothing at all.
  await renderSharedPitch(boardState);

  // Report what the RESTORE produced, not what the drill claimed. frames is
  // the module state playAllSteps actually reads, so if the two disagree the
  // banner says so instead of leaving a board that mysteriously sits still.
  const claimed = frameCount || (boardState && boardState.frames || []).length;
  const restored = Array.isArray(frames) ? frames.length : 0;
  const animated = restored >= 2;
  const elements = (S.playersLayer ? S.playersLayer.childElementCount : 0) +
                   (S.objectsLayer ? S.objectsLayer.childElementCount : 0);

  if (banner && _drillEmbed) {
    banner.style.display = 'none';
  } else if (banner && _drillShared) {
    // A stranger's first second on this page should say what they are looking
    // at and who made it possible — not report step counts at them.
    const textEl = document.getElementById('share-banner-text');
    if (textEl) textEl.textContent = (name || 'Drill') + (animated ? ' · animated drill' : ' · drill');
    banner.style.display = 'block';
    updateDrillBannerAuth(!!getCurrentUser());
  } else if (banner) {
    const textEl = document.getElementById('share-banner-text');
    if (textEl) {
      let label = name || 'Drill';
      if (animated) label += ` · ${restored} steps`;
      else if (claimed >= 2) label += ` · ${claimed} steps did not load (restored ${restored}, ${elements} elements)`;
      else label += ' · no animation';
      textEl.textContent = label;
    }
    banner.style.display = 'block';
  }
  if (claimed >= 2 && !animated) {
    console.warn('[drill] animation did not restore', { claimed, restored, elements });
  }
  // The board is held hidden in embed mode until it actually holds the drill
  // (see html.drill-embed in styles.css), so reveal it now.
  document.documentElement.classList.add('drill-ready');

  // renderSharedPitch adds its own one-shot Play button for shared analyses.
  // A drill loops instead, so that button is replaced by a pause toggle.
  const oneShot = document.getElementById('shared-play-btn');
  if (oneShot) oneShot.remove();
  if (!animated) return;

  const container = document.getElementById('pitch-container');
  if (!container) return;
  const pitch = document.getElementById('pitch');

  const toggle = document.createElement('button');
  toggle.id = 'drill-loop-toggle';
  toggle.className = 'shared-play-btn drill-loop-toggle';
  const paint = () => {
    toggle.innerHTML = _drillLoopPaused
      ? '<svg width="16" height="16" viewBox="0 0 12 12"><polygon points="2,1 11,6 2,11" fill="currentColor"/></svg> Play'
      : '<svg width="16" height="16" viewBox="0 0 12 12"><rect x="2" y="1.5" width="3" height="9" fill="currentColor"/><rect x="7" y="1.5" width="3" height="9" fill="currentColor"/></svg> Pause';
  };

  // Rewind properly before each pass. playAllSteps() begins with
  // saveCurrentToFrame(), which writes the board into frames[currentFrame] —
  // so leaving currentFrame at the last step while the board shows the first
  // one overwrites the end of the animation with its beginning, and every
  // loop after the first plays with nothing moving.
  const rewind = () => { currentFrame = 0; applyFrame(0); };

  const runOnce = () => {
    if (_drillLoopPaused) return;
    if (pitch) pitch.style.pointerEvents = 'auto';
    playAllSteps();
    _drillLoopPoll = setInterval(() => {
      if (animationRunning) return;
      clearInterval(_drillLoopPoll); _drillLoopPoll = null;
      if (pitch) pitch.style.pointerEvents = 'none';
      // Trails are drawn as the animation runs; a loop would stack them.
      if (trailsGroup) { trailsGroup.remove(); trailsGroup = null; }
      if (_drillLoopPaused) return;
      _drillLoopTimer = setTimeout(() => { rewind(); runOnce(); }, DRILL_LOOP_REST_MS);
    }, 120);
  };

  toggle.onclick = () => {
    _drillLoopPaused = !_drillLoopPaused;
    paint();
    if (_drillLoopPaused) { stopDrillLoop(); }
    else { rewind(); runOnce(); }
  };
  paint();
  container.appendChild(toggle);
  _drillLoopPaused = false;
  runOnce();
}
// Reachable for verification and for anything that already holds a board.
window.__renderDrillBoard = renderDrillBoard;

// Check for share link on page load
_pendingShareId = getShareIdFromHash();
if (_pendingShareId) {
  sessionStorage.setItem('tactica_share_ref', _pendingShareId);
}

async function enterSharedView(shareId) {
  const banner = document.getElementById('share-banner');
  const gate = document.getElementById('landing-gate');
  try {
    _sharedData = await loadSharedAnalysis(shareId);
    if (!_sharedData) {
      if (gate) gate.style.display = 'flex';
      showNotification(t('msg.sharedGone'), 'error', 5000);
      history.replaceState(null, '', window.location.pathname);
      _pendingShareId = null;
      return;
    }
    // Hide landing gate, show share banner
    if (gate) gate.style.display = 'none';
    document.body.classList.add('shared-view');
    // Render the pitch from shared data
    renderSharedPitch(_sharedData.data);
    // Show banner
    if (banner) {
      const textEl = document.getElementById('share-banner-text');
      const creatorName = _sharedData.creatorName;
      if (textEl) textEl.textContent = creatorName
        ? `Shared by ${creatorName}`
        : 'Shared analysis';
      banner.style.display = 'block';
    }
    // Track view
    try {
      const u = getCurrentUser();
      logAction(u ? u.uid : 'anon', u ? u.email : '', 'share_viewed', {
        shareId, creatorUid: _sharedData.creatorUid, authenticated: !!u
      }).catch(() => {});
    } catch (e) { /* anon tracking may fail without auth, that's ok */ }
  } catch (e) {
    console.warn('Failed to load shared analysis:', e);
    history.replaceState(null, '', window.location.pathname);
    _pendingShareId = null;
    if (gate) gate.style.display = 'flex';
    showNotification(t('msg.sharedLoadFailed'), 'error', 5000);
  }
}

// Returns a promise that settles once the pitch itself has been rebuilt, so a
// caller that wants to act on the finished board — play its animation, say —
// can wait for it. Only the PITCH setup is deferred (it needs a dynamic
// import); the elements, frames and play button are restored synchronously
// below, which is why awaiting this is enough to know the board is complete.
//
// Careful here: the deferred part must stay a captured promise, not a return.
// Returning the import directly ends the function, and everything after it —
// the players, the frames, the play button — silently never runs.
function renderSharedPitch(data) {
  if (!data) return Promise.resolve();
  // Use the same restore logic as loadAnalysis in storage.js
  const pitchReady = import('./pitch.js').then(({ setPitch, setPitchCrop }) => {
    setPitch(data.pitchLayout || 'full-h');
    // setPitch drops the crop on a layout change, so this comes after it.
    if (data.pitchCrop) setPitchCrop(data.pitchCrop);
    if (data.pitchColors) {
      S.pitchColors.s1 = data.pitchColors.s1;
      S.pitchColors.s2 = data.pitchColors.s2;
      S.pitchColors.line = data.pitchColors.line;
    }
    return import('./pitch.js').then(({ rebuildPitch }) => rebuildPitch());
  });
  if (data.teamColors) {
    S.teamColors.a = data.teamColors.a;
    S.teamColors.b = data.teamColors.b;
    S.teamColors.joker = data.teamColors.joker;
  }
  if (data.gkColors) {
    S.gkColors.a = data.gkColors.a;
    S.gkColors.b = data.gkColors.b;
    S.gkColors.joker = data.gkColors.joker;
  }
  // Fix url() references
  const fixUrls = html => (html || '').replace(/url\(["']?[^)]*?(#[\w-]+)["']?\)/g, 'url($1)');
  // Strip baked-in trail lines and fix url() references
  const stripTrails = html => html.replace(/<g id="step-trails"[\s\S]*?<\/g>/g, '');
  S.objectsLayer.innerHTML = stripTrails(fixUrls(data.objectsHTML || ''));
  S.playersLayer.innerHTML = fixUrls(data.playersHTML || '');
  if (window.__retiltPlayers) window.__retiltPlayers();
  if (data.playerCounts) {
    S.playerCounts.a = data.playerCounts.a || 0;
    S.playerCounts.b = data.playerCounts.b || 0;
    S.playerCounts.joker = data.playerCounts.joker || 0;
  }
  // Do NOT call makeDraggable — keep it read-only

  // Restore animation frames if present
  if (data.frames && data.frames.length >= 2) {
    frames = data.frames.map(f => ({
      positions: f.positions,
      elementIds: new Set(f.elementIds),
    }));
    // MUST match the frame actually applied below. It used to carry the saved
    // index while the board showed frame 0, and playAllSteps() starts by
    // calling saveCurrentToFrame() — which then wrote frame 0's positions
    // into frames[savedIndex]. On any board saved while not on step 1 that
    // made two frames identical, and the animation played with nothing moving.
    currentFrame = 0;
    applyFrame(0);
    // Hide trail lines in shared view — viewers just see the play animation
    if (trailsGroup) { trailsGroup.remove(); trailsGroup = null; }
    // Show play button overlay on the pitch
    const container = document.getElementById('pitch-container');
    if (container) {
      const playOverlay = document.createElement('button');
      playOverlay.id = 'shared-play-btn';
      playOverlay.className = 'shared-play-btn';
      playOverlay.innerHTML = '<svg width="18" height="18" viewBox="0 0 12 12" fill="none"><polygon points="2,1 11,6 2,11" fill="currentColor"/></svg> Play';
      playOverlay.onclick = () => {
        playOverlay.style.display = 'none';
        // Temporarily allow pointer events for animation
        const pitch = document.getElementById('pitch');
        if (pitch) pitch.style.pointerEvents = 'auto';
        playAllSteps();
        // Re-show button and disable pointer events after animation
        const checkDone = setInterval(() => {
          if (!animationRunning) {
            clearInterval(checkDone);
            playOverlay.style.display = '';
            if (pitch) pitch.style.pointerEvents = 'none';
            // Remove trails after animation ends in shared view
            if (trailsGroup) { trailsGroup.remove(); trailsGroup = null; }
            applyFrame(0);
          }
        }, 200);
      };
      container.appendChild(playOverlay);
    }
  }
  return pitchReady;
}

// Every field below is a coach's own free text landing in innerHTML.
// Same helper the training module keeps for the same reason; it is not
// exported from there, and a drill page is not the place to find out.
function escapeHtml(v) {
  return String(v).replace(/[&<>"']/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// ─── Shared drill: the acquisition surface ──────────────────────────────────
// A coach sends a drill to another coach. Whoever opens it sees the real
// thing — the board, the animation, the written session — and then a way to
// make their own. Nothing here asks them to sign in before they can look:
// the drill IS the pitch.

// The banner's "Save a Copy" belongs to shared ANALYSES and forks the board
// into one. A drill is a drill, so the signed-in action here is to take it
// into your own drills, which is the same thing the library's save does.
function updateDrillBannerAuth(isLoggedIn) {
  const signupBtn = document.getElementById('share-banner-signup-btn');
  const signinBtn = document.getElementById('share-banner-signin-btn');
  const copyBtn = document.getElementById('share-banner-copy-btn');
  const takeBtn = document.getElementById('share-banner-takedrill-btn');
  if (copyBtn) copyBtn.style.display = 'none';   // never the right action here
  if (signupBtn) signupBtn.style.display = isLoggedIn ? 'none' : '';
  if (signinBtn) signinBtn.style.display = isLoggedIn ? 'none' : '';
  if (takeBtn) takeBtn.style.display = isLoggedIn ? 'flex' : 'none';
}

function enterSharedDrillView(meta) {
  document.body.classList.add('shared-drill-view');
  renderSharedDrillCard(meta);
  promptSignupSoon(meta.drillId);
}

// The written drill, not just the picture of it. A board with no description,
// no coaching points and no objectives is half a drill, and the half that is
// missing is the half that shows a visitor what this tool is for. It starts
// open, and it folds away for anyone who just wants to watch the movement.
function renderSharedDrillCard(meta) {
  if (document.getElementById('shared-drill-card')) return;
  const bits = [];
  if (meta.category) bits.push(escapeHtml(meta.category));
  if (meta.numPlayers) bits.push(escapeHtml(meta.numPlayers) + ' players');
  if (meta.duration) bits.push(escapeHtml(meta.duration) + ' min');

  const section = (label, body) => body
    ? `<div class="sdc-section"><div class="sdc-label">${label}</div><div class="sdc-body">${body}</div></div>`
    : '';
  const objectives = (meta.objectives || []).filter(Boolean);

  const card = document.createElement('div');
  card.id = 'shared-drill-card';
  card.innerHTML = `
    <button class="sdc-toggle" type="button" aria-expanded="true">
      <span class="sdc-title">${escapeHtml(meta.name || 'Drill')}</span>
      <span class="sdc-chev" aria-hidden="true"></span>
    </button>
    <div class="sdc-panel">
      ${bits.length ? `<div class="sdc-meta">${bits.join(' · ')}</div>` : ''}
      ${section('Description', meta.description ? escapeHtml(meta.description).replace(/\n/g, '<br>') : '')}
      ${section('Coaching points', meta.coachingPoints ? escapeHtml(meta.coachingPoints).replace(/\n/g, '<br>') : '')}
      ${section('Objectives', objectives.length
        ? '<ul class="sdc-list">' + objectives.map(o => `<li>${escapeHtml(o)}</li>`).join('') + '</ul>'
        : '')}
      <button class="sdc-cta" type="button">Build your own drills — free</button>
    </div>`;

  // On a phone the card would cover the board it describes, so it arrives
  // folded: the drill gets the screen and the text is one tap away.
  if (window.innerWidth <= 760) card.classList.add('is-closed');

  const toggle = card.querySelector('.sdc-toggle');
  if (card.classList.contains('is-closed')) toggle.setAttribute('aria-expanded', 'false');
  toggle.onclick = () => {
    const open = card.classList.toggle('is-closed') === false;
    toggle.setAttribute('aria-expanded', String(open));
  };
  card.querySelector('.sdc-cta').onclick = () => {
    const u = getCurrentUser();
    trackSharedDrill('shared_drill_cta', { drillId: meta.drillId });
    if (u) { window.location.href = '/app/?mode=training'; return; }
    openAuthModal('signup');
  };
  document.body.appendChild(card);
}

// Reachable for verification, same reason __renderDrillBoard is: the card is
// pure presentation and testing it should not need a drill, a session or a
// round-trip to a Cloud Function.
window.__renderSharedDrillCard = renderSharedDrillCard;

// One prompt, after the animation has had time to run a couple of rounds.
// Popping it on arrival would cover the one thing that makes the case.
const SHARED_DRILL_PROMPT_KEY = 'tactica_shared_drill_prompt';
const SHARED_DRILL_PROMPT_MS = 9000;
function promptSignupSoon(drillId) {
  if (getCurrentUser()) return;
  if (sessionStorage.getItem(SHARED_DRILL_PROMPT_KEY) === drillId) return;
  setTimeout(() => {
    // They may have signed in on their own in the meantime, or closed it.
    if (getCurrentUser() || !document.body.classList.contains('shared-drill-view')) return;
    sessionStorage.setItem(SHARED_DRILL_PROMPT_KEY, drillId);
    trackSharedDrill('shared_drill_signup_prompted', { drillId });
    openAuthModal('signup');
  }, SHARED_DRILL_PROMPT_MS);
}

// Both moments this records — being shown the sign-up, pressing the CTA —
// happen almost only to someone who is NOT signed in, and firestore.rules
// does not let an anonymous client write actions. So a signed-in coach logs
// directly, and everyone else goes through logSharedDrillEvent, which is
// open for exactly this. Written the other way round it would record the
// rare case and miss the one the funnel is for.
function trackSharedDrill(action, meta) {
  const u = getCurrentUser();
  if (u) {
    logAction(u.uid, u.email, action, { ...(meta || {}), mode: 'training' }).catch(() => {});
    return;
  }
  (async () => {
    const { getFunctions, httpsCallable } =
      await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-functions.js');
    const { app } = await import('./firebase-config.js');
    const call = httpsCallable(getFunctions(app, 'europe-west1'), 'logSharedDrillEvent');
    await call({ event: action, drillId: (meta && meta.drillId) || '' });
  })().catch(() => {});   // never let a missing metric break the page
}

// Take the shared drill into your own drills — the same copy-not-link the
// library's save button makes, so editing it later never touches the original.
window.takeSharedDrill = async function () {
  const btn = document.getElementById('share-banner-takedrill-btn');
  const meta = _sharedDrillMeta;
  if (!meta) return;
  const u = getCurrentUser();
  if (!u) { openAuthModal('signup'); return; }
  const label = btn ? btn.querySelector('.takedrill-label') : null;
  if (btn) btn.disabled = true;
  if (label) label.textContent = 'Adding…';
  try {
    const { getFunctions, httpsCallable } =
      await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-functions.js');
    const { app } = await import('./firebase-config.js');
    const call = httpsCallable(getFunctions(app, 'europe-west1'), 'saveDrillToMyLibrary');
    await call({ drillId: meta.drillId });
    if (label) label.textContent = 'In your drills';
    trackSharedDrill('shared_drill_saved', { drillId: meta.drillId, category: meta.category || '' });
    showNotification('Added to your drills.', 'success', 3500);
  } catch (e) {
    if (btn) btn.disabled = false;
    if (label) label.textContent = 'Add to my drills';
    showNotification('Could not add that drill: ' + (e.message || e), 'error', 6000);
  }
};

function updateShareBannerAuth(isLoggedIn) {
  const signupBtn = document.getElementById('share-banner-signup-btn');
  const signinBtn = document.getElementById('share-banner-signin-btn');
  const copyBtn = document.getElementById('share-banner-copy-btn');
  if (isLoggedIn) {
    if (signupBtn) signupBtn.style.display = 'none';
    if (signinBtn) signinBtn.style.display = 'none';
    if (copyBtn) copyBtn.style.display = 'flex';
  } else {
    if (signupBtn) signupBtn.style.display = '';
    if (signinBtn) signinBtn.style.display = '';
    if (copyBtn) copyBtn.style.display = 'none';
  }
}

async function forkSharedAnalysis() {
  if (!_sharedData) return;
  const u = getCurrentUser();
  if (!u) { openAuthModal('signup'); return; }
  const newId = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const newName = (_sharedData.name || 'Shared Analysis') + ' (copy)';
  // Pitch is already rendered with shared data, so captureState() will capture it
  await saveAnalysis(newName);
  // Track fork
  logAction(u.uid, u.email, 'share_forked', {
    shareId: _pendingShareId, newAnalysisId: getCurrentId()
  }).catch(() => {});
  // Exit shared view
  document.body.classList.remove('shared-view');
  document.getElementById('share-banner').style.display = 'none';
  history.replaceState(null, '', window.location.pathname);
  _pendingShareId = null;
  _sharedData = null;
  // Reload into normal editor
  location.reload();
}
window.forkSharedAnalysis = forkSharedAnalysis;

function showConfirmModal({ icon, title, desc, confirmLabel, confirmClass, checkbox }) {
  return new Promise(resolve => {
    const modal = document.getElementById('tactica-confirm-modal');
    const iconEl = document.getElementById('confirm-modal-icon');
    iconEl.innerHTML = icon || '';
    iconEl.className = 'share-modal-icon' + (confirmClass === 'danger' ? ' danger' : '');
    document.getElementById('confirm-modal-title').textContent = title || 'Confirm';
    document.getElementById('confirm-modal-desc').textContent = desc || '';
    const okBtn = document.getElementById('confirm-modal-ok');
    okBtn.innerHTML = confirmLabel || 'OK';
    okBtn.className = 'share-modal-btn confirm' + (confirmClass === 'danger' ? ' danger' : '');
    // Optional checkbox with name input
    const extraEl = document.getElementById('confirm-modal-extra');
    if (extraEl) extraEl.remove();
    let checkboxEl = null;
    let nameInput = null;
    if (checkbox) {
      const wrap = document.createElement('div');
      wrap.id = 'confirm-modal-extra';
      wrap.className = 'confirm-modal-extra-wrap';
      // Checkbox row
      const labelRow = document.createElement('label');
      labelRow.className = 'confirm-modal-checkbox';
      checkboxEl = document.createElement('input');
      checkboxEl.type = 'checkbox';
      checkboxEl.checked = checkbox.checked !== false;
      const span = document.createElement('span');
      span.textContent = checkbox.label;
      labelRow.appendChild(checkboxEl);
      labelRow.appendChild(span);
      wrap.appendChild(labelRow);
      // Name input (shown when checkbox is checked)
      if (checkbox.nameField) {
        nameInput = document.createElement('input');
        nameInput.type = 'text';
        nameInput.className = 'confirm-modal-name-input';
        nameInput.placeholder = 'Analysis name';
        nameInput.value = checkbox.nameField.value || '';
        nameInput.maxLength = 60;
        nameInput.style.display = checkboxEl.checked ? '' : 'none';
        wrap.appendChild(nameInput);
        checkboxEl.addEventListener('change', () => {
          nameInput.style.display = checkboxEl.checked ? '' : 'none';
          if (checkboxEl.checked) nameInput.focus();
        });
      }
      // Insert before actions
      const actions = modal.querySelector('.share-modal-actions');
      actions.parentElement.insertBefore(wrap, actions);
    }
    modal.style.display = 'flex';
    if (nameInput && checkboxEl?.checked) nameInput.focus();
    const cancel = document.getElementById('confirm-modal-cancel');
    function cleanup(result) {
      modal.style.display = 'none';
      okBtn.removeEventListener('click', onOk);
      cancel.removeEventListener('click', onCancel);
      modal.removeEventListener('click', onBackdrop);
      if (result && checkboxEl) {
        resolve({
          confirmed: true,
          checkboxChecked: checkboxEl.checked,
          name: nameInput ? nameInput.value.trim() : '',
        });
      } else {
        resolve(result ? { confirmed: true } : false);
      }
    }
    function onOk() { cleanup(true); }
    function onCancel() { cleanup(false); }
    function onBackdrop(e) { if (e.target === modal) cleanup(false); }
    okBtn.addEventListener('click', onOk);
    cancel.addEventListener('click', onCancel);
    modal.addEventListener('click', onBackdrop);
  });
}

async function shareAnalysis() {
  const u = getCurrentUser();
  if (!u) { showNotification(t('msg.signInToShare'), 'error', 3000); return; }
  const alreadySaved = !!getCurrentId();
  const result = await showConfirmModal({
    icon: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none"><circle cx="18" cy="5" r="3" stroke="#34D399" stroke-width="1.5"/><circle cx="6" cy="12" r="3" stroke="#34D399" stroke-width="1.5"/><circle cx="18" cy="19" r="3" stroke="#34D399" stroke-width="1.5"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5" stroke="#34D399" stroke-width="1.5"/><line x1="8.6" y1="10.5" x2="15.4" y2="6.5" stroke="#34D399" stroke-width="1.5"/></svg>',
    title: t('dlg.shareTitle'),
    desc: t('dlg.shareDesc'),
    confirmLabel: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><circle cx="18" cy="5" r="3" stroke="currentColor" stroke-width="1.5"/><circle cx="6" cy="12" r="3" stroke="currentColor" stroke-width="1.5"/><circle cx="18" cy="19" r="3" stroke="currentColor" stroke-width="1.5"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5" stroke="currentColor" stroke-width="1.5"/><line x1="8.6" y1="10.5" x2="15.4" y2="6.5" stroke="currentColor" stroke-width="1.5"/></svg> ${t('dlg.shareBtn')}`,
    checkbox: {
      label: 'Also save analysis to my account',
      checked: false,
      nameField: { value: document.getElementById('analysis-name-input')?.value || '' },
    },
  });
  if (!result) return;
  const shareId = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const currentId = getCurrentId();
  const state = captureState();
  const thumb = await generateThumbnail();
  const currentName = (result.checkboxChecked && result.name) ? result.name
    : document.getElementById('analysis-name-input')?.value || 'Untitled';
  // Update the name input if user typed a new name
  if (result.checkboxChecked && result.name) {
    const nameInput = document.getElementById('analysis-name-input');
    if (nameInput) nameInput.value = result.name;
  }
  try {
    await saveSharedAnalysis(shareId, {
      creatorUid: u.uid,
      creatorName: u.displayName || '',
      sourceAnalysisId: currentId || '',
      name: currentName,
      thumbnail: thumb,
      data: state,
    });
    // Auto-save if checkbox was checked
    if (result.checkboxChecked) {
      try { await saveAnalysis(currentName); } catch (e) { console.warn('Auto-save failed:', e); }
    }
    // Track
    logAction(u.uid, u.email, 'share_created', { analysisId: getCurrentId() || currentId, shareId, autoSaved: !!result.checkboxChecked }).catch(() => {});
    // Show modal with link
    const url = window.location.origin + window.location.pathname + '#/s/' + shareId;
    const input = document.getElementById('share-link-input');
    if (input) input.value = url;
    document.getElementById('share-modal').style.display = 'flex';
  } catch (e) {
    console.error('Share failed:', e);
    showNotification(t('msg.shareFailed'), 'error', 4000);
  }
}
window.shareAnalysis = shareAnalysis;

function copyShareLink() {
  const input = document.getElementById('share-link-input');
  if (!input) return;
  navigator.clipboard.writeText(input.value).then(() => {
    const btn = document.getElementById('share-copy-btn');
    if (btn) { btn.textContent = 'Copied!'; setTimeout(() => { btn.textContent = 'Copy Link'; }, 2000); }
  });
}
window.copyShareLink = copyShareLink;

// ─── Auth State Listener ────────────────────────────────────────────────────
let _authInitialized = false;
// The Drill Library is open to every signed-in coach. It is still gated on
// being signed in, because the server is: requireCoach() in
// functions/index.js is the real check, and showing the door to a signed-out
// visitor would only lead to "Sign in first".
// onAuthChange can fire more than once; the mode param applies on the first
// pass only, or a coach who navigates away gets yanked back.
let _modeParamApplied = false;
function updateLibraryEntry(user) {
  const show = !!user;
  const card = document.getElementById('training-library-card');
  if (card) {
    card.style.display = show ? '' : 'none';
    const row = card.parentElement;
    if (row) row.classList.toggle('has-lib', show);
  }
  // The standing entry inside the drill builder. maybeShowLibraryPromo()
  // reads the session card rather than this, so the two cannot drift apart
  // if the entry is ever pulled again.
  const link = document.getElementById('drill-lib-link');
  if (link) link.style.display = show ? '' : 'none';
}

onAuthChange(async (user) => {
  updateAuthUI(user);
  updateLibraryEntry(user);
  loadLibraryPreference(user);
  closeAuthModal(true);

  // ─── Subscription listener ─────────────────────────────────────────────────
  if (user) {
    initSubscriptionListener(user.uid);
  } else {
    stopSubscriptionListener();
    setUserTier('free');
  }

  // ─── Subscription success notification ─────────────────────────────────────
  if (user && !_authInitialized) {
    const params = new URLSearchParams(window.location.search);
    if (params.get('subscription') === 'success') {
      window.showNotification?.('Welcome to Analyst! Your subscription is now active.', 'success', 6000);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }

  const gate = document.getElementById('landing-gate');

  // ─── Drill View Branch ─────────────────────────────────────────────────────
  // #/d/<id> and its /embed form read a gated callable, so they wait for a
  // user: onAuthStateChanged fires with null before persistence restores, and
  // an attempt made then fails and falls through to the normal app — which is
  // what "it took me to the Tactical Board" looked like. The id is kept, so
  // the next callback retries.
  //
  // #/d/<id>/shared is the exception and the reason it exists: it is the link
  // a coach sends to someone who has no account, reads the public callable,
  // and so must run on that very first null pass.
  //
  // A failure of any of them falls through to the normal flow rather than
  // leaving a blank page.
  if (_pendingDrillId && (user || _drillShared)) {
    // Signing in re-runs this callback. Re-fetching and repainting a board
    // that is already on screen would blink the drill away at the exact
    // moment the visitor just agreed to join.
    const ok = _drillRendered ? true : await enterDrillView(_pendingDrillId);
    if (ok) {
      // Signing in from the banner re-runs this callback; the board is
      // already on screen, so only the banner's buttons need to catch up.
      if (_drillShared) {
        updateDrillBannerAuth(!!user);
        if (user) {
          setSessionId(user.uid + '_' + Date.now());
          try { await logSession(user.uid, user.email, user.displayName); } catch (e) {}
          // The conversion this whole route exists for. _authInitialized is
          // false on the very first callback, so an already-signed-in coach
          // opening a link is not counted as a sign-up.
          if (_authInitialized) {
            logAction(user.uid, user.email, 'shared_drill_signup', {
              mode: 'training',
              drillId: _pendingDrillId,
              method: user.providerData?.[0]?.providerId === 'google.com' ? 'google' : 'email',
            }).catch(() => {});
          }
        }
      }
      _authInitialized = true;
      return;
    }
  }

  // ─── Shared View Branch ────────────────────────────────────────────────────
  if (_pendingShareId) {
    // Always enter shared view (works with or without auth)
    await enterSharedView(_pendingShareId);
    updateShareBannerAuth(!!user);
    // If user just signed in while on shared view, track session
    if (user) {
      setSessionId(user.uid + '_' + Date.now());
      try { await logSession(user.uid, user.email, user.displayName); } catch (e) {}
      // Check if this sign-up was driven by a share link
      const shareRef = sessionStorage.getItem('tactica_share_ref');
      if (shareRef && _authInitialized) {
        logAction(user.uid, user.email, 'share_signup', {
          shareId: shareRef,
          method: user.providerData?.[0]?.providerId === 'google.com' ? 'google' : 'email'
        }).catch(() => {});
      }
    }
    _authInitialized = true;
    return;
  }

  if (user) {
    // Hide landing gate
    if (gate) gate.style.display = 'none';
    // Migrate localStorage to cloud on first sign-in
    try { await migrateLocalToCloud(user.uid); } catch (e) { console.warn('Migration error:', e); }
    // Same for the Session Builder's drills and sessions, which were stranded
    // on-device while the security rules didn't name their collections.
    try {
      const moved = await migrateTrainingLocalToCloud(user.uid);
      if (moved && (moved.drills || moved.sessions)) {
        const bits = [
          moved.drills  ? `${moved.drills} drill${moved.drills === 1 ? '' : 's'}` : '',
          moved.sessions ? `${moved.sessions} session${moved.sessions === 1 ? '' : 's'}` : '',
        ].filter(Boolean).join(' and ');
        showNotification(tf('msg.migrated', { bits }), 'success', 5000);
      }
    } catch (e) { console.warn('Training migration error:', e); }
    // Track auto-restored sessions (returning users who didn't actively sign in)
    if (!_authInitialized) {
      const method = user.providerData?.[0]?.providerId === 'google.com' ? 'google' : 'email';
      trackSignIn(method);
    }
    // Generate session ID and log session to Firestore
    setSessionId(user.uid + '_' + Date.now());
    let _sc = 0;
    let _hasReviewed = false;
    let _firstSeen = 0;
    try {
      const res = await logSession(user.uid, user.email, user.displayName);
      _sc = res?.sessionCount || 0;
      _hasReviewed = res?.hasReviewed === true;
      _firstSeen = res?.firstSeen || 0;
    } catch (e) { console.warn('Session log error:', e); }
    // Show review modal based on real Firestore session count + reviewed flag
    maybeShowReview(_sc, _hasReviewed);

    // Invite coaches who have been here longer than a week over to the new
    // look. Deliberately after maybeShowReview: that one owns the modal lane
    // and the invite stands down if a modal is up, so the order decides which
    // question gets asked when both are due on the same load.
    // The release note. Second in the modal lane, behind the review prompt,
    // which owns a question worth more than a list of things we shipped. It
    // fires at 5s so it can see a review modal raised at 4s and stand down.
    //
    // The light-mode invite used to sit here too, at 7s. It is gone: it has
    // the data it was built to collect, and the What's New card now carries
    // the one line about light mode, so there is no second modal making the
    // same pitch to the same coach seconds apart.
    maybeShowWhatsNew(_firstSeen);

    // Always start a fresh board on new session
    clearCurrentId();
    const nameInput = document.getElementById('analysis-name-input');
    if (nameInput) nameInput.value = 'New analysis';

    // First session ever → preload a starter board so it isn't a blank pitch
    maybePreloadStarterBoard(_sc);

    // Show welcome notification only on sign-up (first session ever)
    if (_authInitialized && _sc === 1) {
      const name = user.displayName || user.email || 'User';
      showNotification(t('msg.welcome') + name + '!', 'success', 4000);
    }

    // Feature announcements — shown once on first click of each tool
    if (window.innerWidth > 768) {
      const connectBtn = document.getElementById('connect-btn');
      if (connectBtn) {
        connectBtn.addEventListener('click', function _connectAnnounce() {
          showFeatureAnnounce({
            id: 'connect-tooltip-v1',
            anchorEl: connectBtn,
            img: 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="280" height="140" viewBox="0 0 280 140"><rect width="280" height="140" fill="#1a2a1a"/><rect x="10" y="10" width="260" height="120" rx="6" fill="#2d5a2d" opacity="0.6"/><line x1="140" y1="10" x2="140" y2="130" stroke="rgba(255,255,255,0.15)" stroke-width="1"/><circle cx="60" cy="50" r="18" fill="#8B5CF6" opacity="0.9"/><text x="60" y="55" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="white">2</text><circle cx="140" cy="40" r="18" fill="#8B5CF6" opacity="0.9"/><text x="140" y="45" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="white">6</text><circle cx="220" cy="55" r="18" fill="#8B5CF6" opacity="0.9"/><text x="220" y="60" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="white">9</text><circle cx="140" cy="100" r="18" fill="#FBBF24" opacity="0.9"/><text x="140" y="105" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="white">4</text><line x1="78" y1="50" x2="122" y2="40" stroke="rgba(255,255,255,0.5)" stroke-width="3" stroke-dasharray="6,4" stroke-linecap="round"/><line x1="158" y1="40" x2="202" y2="55" stroke="rgba(255,255,255,0.5)" stroke-width="3" stroke-dasharray="6,4" stroke-linecap="round"/><line x1="140" y1="58" x2="140" y2="82" stroke="rgba(59,130,246,0.5)" stroke-width="3" stroke-dasharray="6,4" stroke-linecap="round"/></svg>`),
            title: 'Chain',
            text: 'Draw tactical connections between players. Click multiple players to chain them together — great for showing passing lanes and pressing triggers.',
            cta: 'Got it',
          });
          connectBtn.removeEventListener('click', _connectAnnounce);
        });
      }

      const stepBtn = document.getElementById('step-btn');
      if (stepBtn) {
        stepBtn.addEventListener('click', function _stepAnnounce() {
          showFeatureAnnounce({
            id: 'step-tooltip-v1',
            anchorEl: stepBtn,
            img: 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="280" height="140" viewBox="0 0 280 140"><rect width="280" height="140" fill="#141420"/><rect x="20" y="16" width="240" height="108" rx="8" fill="#1e1e2a" stroke="rgba(255,255,255,0.08)" stroke-width="1"/><rect x="36" y="90" width="44" height="22" rx="4" fill="rgba(201,169,98,0.15)" stroke="rgba(201,169,98,0.4)" stroke-width="1"/><text x="58" y="104" text-anchor="middle" font-family="sans-serif" font-size="8" font-weight="600" fill="#c8a94e">Start</text><rect x="88" y="90" width="24" height="22" rx="4" fill="rgba(201,169,98,0.25)" stroke="rgba(201,169,98,0.5)" stroke-width="1"/><text x="100" y="104" text-anchor="middle" font-family="sans-serif" font-size="8" font-weight="700" fill="#c8a94e">1</text><rect x="120" y="90" width="24" height="22" rx="4" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.1)" stroke-width="1"/><text x="132" y="104" text-anchor="middle" font-family="sans-serif" font-size="8" font-weight="600" fill="rgba(255,255,255,0.5)">2</text><polygon points="170,95 182,101 170,107" fill="none" stroke="#c8a94e" stroke-width="1.2"/><text x="190" y="104" font-family="sans-serif" font-size="8" font-weight="600" fill="#c8a94e">Play</text><circle cx="80" cy="50" r="12" fill="#8B5CF6" opacity="0.8"/><text x="80" y="54" text-anchor="middle" font-family="sans-serif" font-size="8" font-weight="700" fill="white">7</text><circle cx="140" cy="42" r="12" fill="#8B5CF6" opacity="0.8"/><text x="140" y="46" text-anchor="middle" font-family="sans-serif" font-size="8" font-weight="700" fill="white">10</text><circle cx="200" cy="50" r="12" fill="#8B5CF6" opacity="0.8"/><text x="200" y="54" text-anchor="middle" font-family="sans-serif" font-size="8" font-weight="700" fill="white">11</text><line x1="92" y1="50" x2="128" y2="42" stroke="rgba(255,255,255,0.3)" stroke-width="1.5" stroke-dasharray="4,3"/><path d="M110 46 L128 42" stroke="rgba(201,169,98,0.6)" stroke-width="1.5" marker-end="url(#arr)"/><line x1="152" y1="42" x2="188" y2="50" stroke="rgba(255,255,255,0.3)" stroke-width="1.5" stroke-dasharray="4,3"/><rect x="210" y="88" width="40" height="24" rx="4" fill="rgba(201,169,98,0.12)" stroke="rgba(201,169,98,0.3)" stroke-width="1"/><text x="230" y="98" text-anchor="middle" font-family="sans-serif" font-size="6" fill="rgba(201,169,98,0.8)">Export</text><text x="230" y="107" text-anchor="middle" font-family="sans-serif" font-size="6" font-weight="700" fill="#c8a94e">MP4</text></svg>`),
            title: 'Animate & Export MP4',
            text: 'Create step-by-step animations and export them as MP4 videos you can share directly on Twitter, WhatsApp, or anywhere.',
            cta: 'Got it',
          });
          stepBtn.removeEventListener('click', _stepAnnounce);
        });
      }


      const zoomBtn = document.getElementById('zoom-btn');
      if (zoomBtn) {
        zoomBtn.addEventListener('click', function _zoomAnnounce() {
          showFeatureAnnounce({
            id: 'zoom-tooltip-v1',
            anchorEl: zoomBtn,
            img: 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="280" height="140" viewBox="0 0 280 140"><defs><clipPath id="lens"><circle cx="192" cy="70" r="44"/></clipPath></defs><rect width="280" height="140" fill="#14200f"/><rect x="0" y="18" width="280" height="104" fill="#3a7a38"/><rect x="28" y="18" width="28" height="104" fill="#367035"/><rect x="84" y="18" width="28" height="104" fill="#367035"/><rect x="140" y="18" width="28" height="104" fill="#367035"/><rect x="196" y="18" width="28" height="104" fill="#367035"/><rect x="252" y="18" width="28" height="104" fill="#367035"/><line x1="0" y1="40" x2="280" y2="40" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/><circle cx="54" cy="76" r="7" fill="#2f4fbf"/><circle cx="96" cy="58" r="7" fill="#e9e6e7"/><circle cx="128" cy="92" r="7" fill="#2f4fbf"/><g clip-path="url(#lens)"><rect x="148" y="18" width="88" height="104" fill="#3a7a38"/><rect x="168" y="18" width="26" height="104" fill="#367035"/><rect x="216" y="18" width="26" height="104" fill="#367035"/><circle cx="192" cy="70" r="20" fill="#2f4fbf"/><ellipse cx="192" cy="94" rx="24" ry="7" fill="none" stroke="#d8ff3c" stroke-width="2.5"/></g><circle cx="192" cy="70" r="44" fill="none" stroke="#d8ff3c" stroke-width="3"/><path d="M138 84 Q160 96 150 70" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="1.5" stroke-dasharray="4,3"/></svg>`),
            title: 'Zoom into the play',
            text: 'Drop a magnifier over any part of your image to enlarge it — a player, a duel, a gap in the line. Drag it anywhere, pull the rim to resize, and set how much it magnifies.',
            cta: 'Got it',
            // Repeats a couple of times while it's new, so the checkbox is a
            // real choice rather than a no-op.
            maxShows: 3,
            dismissible: true,
          });
          zoomBtn.removeEventListener('click', _zoomAnnounce);
        });
      }

      // Logo: clicking it opens a file picker immediately, so a click-triggered
      // card would clash with the OS dialog — fire on first hover instead.
      const logoBtn = document.getElementById('logo-btn');
      if (logoBtn) {
        logoBtn.addEventListener('mouseenter', function _logoAnnounce() {
          showFeatureAnnounce({
            id: 'logo-tooltip-v1',
            anchorEl: logoBtn,
            img: 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="280" height="140" viewBox="0 0 280 140"><rect width="280" height="140" fill="#14200f"/><rect x="0" y="18" width="280" height="104" fill="#3a7a38"/><rect x="28" y="18" width="28" height="104" fill="#367035"/><rect x="84" y="18" width="28" height="104" fill="#367035"/><rect x="140" y="18" width="28" height="104" fill="#367035"/><rect x="196" y="18" width="28" height="104" fill="#367035"/><rect x="252" y="18" width="28" height="104" fill="#367035"/><line x1="140" y1="18" x2="140" y2="122" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/><circle cx="140" cy="70" r="20" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/><g opacity="0.28"><path d="M140 44 122 52v14c0 10 8 19 18 23 10-4 18-13 18-23V52L140 44Z" fill="#efebe0" stroke="#c9a94e" stroke-width="2"/><circle cx="140" cy="66" r="6" fill="none" stroke="#c9a94e" stroke-width="2"/></g><circle cx="70" cy="60" r="9" fill="#2f4fbf"/><circle cx="200" cy="84" r="9" fill="#e9e6e7"/></svg>`),
            title: 'Add a team logo',
            text: 'Drop a club crest onto the pitch as a faint background watermark. Drag to move it, use the panel to set its size, opacity or crop — and lock it so you can click players over it.',
            cta: 'Got it',
            // Keep showing it (once per session) until the coach opts out with
            // the checkbox, rather than a silent one-and-done.
            maxShows: 6,
            dismissible: true,
          });
          logoBtn.removeEventListener('mouseenter', _logoAnnounce);
        });
      }

      const pairBtn = document.getElementById('pair-btn');
      if (pairBtn) {
        pairBtn.addEventListener('click', function _pairAnnounce() {
          showFeatureAnnounce({
            id: 'pair-tooltip-v1',
            anchorEl: pairBtn,
            img: 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="280" height="140" viewBox="0 0 280 140"><rect width="280" height="140" fill="#1a2a1a"/><rect x="10" y="10" width="260" height="120" rx="6" fill="#2d5a2d" opacity="0.6"/><line x1="140" y1="10" x2="140" y2="130" stroke="rgba(255,255,255,0.15)" stroke-width="1"/><ellipse cx="140" cy="70" rx="80" ry="36" fill="rgba(234,179,8,0.35)" stroke="rgba(255,255,255,0.5)" stroke-width="2" stroke-dasharray="6,4"/><circle cx="100" cy="70" r="18" fill="#8B5CF6" opacity="0.9"/><text x="100" y="75" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="white">4</text><circle cx="180" cy="70" r="18" fill="#FBBF24" opacity="0.9"/><text x="180" y="75" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="white">6</text></svg>`),
            title: 'Pair Players',
            text: 'Visually group two players with an ellipse zone. Click two players to mark them as a pair — perfect for showing man-marking, partnerships, or 1v1 matchups.',
            cta: 'Got it',
          });
          pairBtn.removeEventListener('click', _pairAnnounce);
        });
      }
    }

    // Welcome modal — only on sign-up (first session ever, regardless of device).
    // Previously this used a per-device localStorage counter, so users saw it
    // twice on every new device they signed in from. _sc comes from the server
    // and is the lifetime session count, so === 1 means "this is sign-up".
    if (_authInitialized && _sc === 1) {
      if (window.innerWidth <= 768) showMobileHint();
      else showDesktopWelcome();
    }
  } else {
    // Show landing gate when not authenticated.
    // On / (pre-split, and still for anything that keeps the markup) the gate
    // is the full marketing page. At /app/ the markup isn't there — marketing
    // lives at the root now — so the auth modal IS the gate, and the landing
    // CTAs say which tab to land on via ?auth=signup|signin.
    if (gate) {
      gate.style.display = 'flex';
    } else {
      let tab = 'signin';
      try {
        const a = new URLSearchParams(location.search).get('auth');
        if (a === 'signup' || a === 'signin') tab = a;
      } catch (e) {}
      openAuthModal(tab, { required: true });
    }
  }
  _authInitialized = true;
  await updateCurrentBar();

  // ?mode=training lands straight in Session Builder. The Drill Library opens
  // in its own tab and needs a way back; without this, "back to Session
  // Builder" could only reach the Tactical Board and leave the coach to find
  // the tab again themselves. Applied once, and the param is cleared so a
  // reload or a later mode switch is not undone by the URL.
  if (user && !_modeParamApplied) {
    _modeParamApplied = true;
    try {
      const q = new URLSearchParams(location.search);
      const m = q.get('mode');
      // Coach Tools on the Drill Library page is a plain set of links — that
      // page shares no script with this one — so every destination it offers
      // has to be reachable from the URL alone.
      if ((m === 'training' || m === 'image' || m === 'pitch') && getActiveModeId() !== m) {
        switchMode(m);
      }
      const at = q.get('at');
      if (at === 'drills' || at === 'sessions') {
        setTimeout(() => {
          const el = document.getElementById('training-section-' + at);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 700);
      }
      if (q.get('open') === 'analyses') setTimeout(() => { try { openMyAnalyses(); } catch (e) {} }, 500);
      if (m || at || q.get('open')) {
        const url = new URL(location.href);
        ['mode', 'at', 'open'].forEach(k => url.searchParams.delete(k));
        history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
    } catch (e) {}
  }
});

// ─── Collapsible panel sections ─────────────────────────────────────────────
(function initCollapsibleSections() {
  const STORAGE_KEY = 'tactica_collapsed';
  // Team sections start EXPANDED by default so every user can see the available
  // properties at a glance (they were previously collapsed, which hid them from
  // anyone who hadn't already explored the app). Users can still collapse them,
  // and any saved preference is respected. Add a key here to default-collapse it.
  // Squad is the one section here with nothing to show until the board has
  // players on it: folded, it costs one heading; open, it costs the hint plus
  // an empty-state line for a list that is empty. The first player placed is
  // what makes it worth the space, and squad-list.js opens it then.
  const DEFAULT_COLLAPSED = new Set(['squad']);
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch {}

  document.querySelectorAll('h3.collapsible[data-collapse]').forEach(h3 => {
    const key = h3.dataset.collapse;
    const body = document.querySelector(`[data-collapse-body="${key}"]`);
    if (!body) return;

    // Restore saved state; fall back to per-section default if unset.
    const userPref = saved[key];
    const startCollapsed = (userPref === true) || (userPref === undefined && DEFAULT_COLLAPSED.has(key));
    if (startCollapsed) {
      h3.classList.add('collapsed');
      body.classList.add('collapsed');
    }

    h3.addEventListener('click', () => {
      const isCollapsed = h3.classList.toggle('collapsed');
      body.classList.toggle('collapsed', isCollapsed);

      // Persist explicit boolean so we can distinguish "user opened" from "default".
      try {
        const state = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        state[key] = isCollapsed;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {}
    });
  });

  // Open a section from code. Only the Squad list uses this so far: it is
  // default-collapsed above because an empty list is worth no panel space,
  // and a team arriving on the board is what changes that.
  //
  // It deliberately does NOT check the stored preference. A coach cannot ask
  // for a section they have never seen open, so honouring an old collapse
  // here would hide the feature from exactly the people who have not found
  // it yet. What keeps this from nagging is the CALLER, not this function:
  // squad-list.js fires it only on the empty -> team transition, so a coach
  // who folds Squad away keeps it folded while they work, and a preference
  // still decides what they get on the next page load.
  window.__openPanelSection = function (key) {
    const h3 = document.querySelector(`h3.collapsible[data-collapse="${key}"]`);
    const body = document.querySelector(`[data-collapse-body="${key}"]`);
    if (!h3 || !body) return;
    h3.classList.remove('collapsed');
    body.classList.remove('collapsed');
  };
})();

// ─── Live landing trust stats ───────────────────────────────────────────────
// Override the static data/trust.json fallback with the real, self-updating
// numbers written by the refreshLandingStats Cloud Function. Runs for everyone
// (logged out included) since the stats doc is publicly readable. Silent no-op
// if the doc isn't there yet or the read fails.
(async function hydrateLiveTrustStats() {
  try {
    const stats = await getLandingStats();
    if (stats && typeof window.__applyTrustStats === 'function') {
      window.__applyTrustStats(stats);
    }
  } catch (e) { /* fall back to static values */ }
})();

// ─── Squad list (Edit Team ▸ Squad) ─────────────────────────────────────────
// Module scope, so it runs once on load. renderSquadList goes on window for
// selectTeamContext in ui.js: flipping the Home/Away pill changes nothing in
// the DOM for the list's own MutationObserver to see, so it has to be told.
window.renderSquadList = renderSquadList;
initSquadList();
initFormationPicker();
window.__syncFormationPicker = syncFormationPicker;
window.__noteFormationPlaced = notePlaced;
