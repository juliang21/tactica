// ─── Firestore CRUD for Analyses ─────────────────────────────────────────────
import { db } from './firebase-config.js';
import {
  doc, setDoc, getDoc, getDocs, deleteDoc,
  collection, query, orderBy, Timestamp,
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';

const MAX_IMAGE_DATA_LENGTH = 500000; // ~500KB, skip large images for cloud

// ─── Save ───────────────────────────────────────────────────────────────────
export async function saveAnalysisToCloud(uid, analysisObj) {
  const ref = doc(db, 'users', uid, 'analyses', analysisObj.id);
  const payload = {
    name: analysisObj.name,
    createdAt: analysisObj.createdAt,
    updatedAt: Date.now(),
    thumbnail: analysisObj.thumbnail || '',
    data: sanitizeData(analysisObj.data),
  };
  if (analysisObj.folderId) payload.folderId = analysisObj.folderId;
  else payload.folderId = null;
  await setDoc(ref, payload, { merge: true });
  return payload;
}

// ─── Load single ────────────────────────────────────────────────────────────
export async function loadAnalysisFromCloud(uid, id) {
  const ref = doc(db, 'users', uid, 'analyses', id);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

// ─── List all ───────────────────────────────────────────────────────────────
export async function listAnalysesFromCloud(uid) {
  const q = query(
    collection(db, 'users', uid, 'analyses'),
    orderBy('updatedAt', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ─── Delete ─────────────────────────────────────────────────────────────────
export async function deleteAnalysisFromCloud(uid, id) {
  await deleteDoc(doc(db, 'users', uid, 'analyses', id));
}

// ─── Duplicate ──────────────────────────────────────────────────────────────
export async function duplicateAnalysisInCloud(uid, newAnalysis) {
  const ref = doc(db, 'users', uid, 'analyses', newAnalysis.id);
  await setDoc(ref, {
    name: newAnalysis.name,
    createdAt: newAnalysis.createdAt,
    updatedAt: newAnalysis.updatedAt,
    thumbnail: newAnalysis.thumbnail || '',
    data: sanitizeData(newAnalysis.data),
  });
}

// ─── Migrate localStorage → Firestore ───────────────────────────────────────
export async function migrateLocalToCloud(uid) {
  const migrationKey = `tactica_migrated_${uid}`;
  if (localStorage.getItem(migrationKey)) return; // already migrated

  const localData = JSON.parse(localStorage.getItem('tactica_analyses') || '[]');
  if (localData.length === 0) {
    localStorage.setItem(migrationKey, '1');
    return;
  }

  // Check existing cloud analyses to avoid duplicates
  const existing = await listAnalysesFromCloud(uid);
  const existingIds = new Set(existing.map(a => a.id));

  for (const analysis of localData) {
    if (!existingIds.has(analysis.id)) {
      try {
        await saveAnalysisToCloud(uid, analysis);
      } catch (e) {
        console.warn('Migration failed for analysis:', analysis.id, e);
      }
    }
  }

  localStorage.setItem(migrationKey, '1');
}

// ─── Folders ───────────────────────────────────────────────────────────────
export async function saveFolderToCloud(uid, folder) {
  const ref = doc(db, 'users', uid, 'folders', folder.id);
  await setDoc(ref, {
    name: folder.name,
    createdAt: folder.createdAt,
    updatedAt: folder.updatedAt || Date.now(),
  }, { merge: true });
}

export async function listFoldersFromCloud(uid) {
  const q = query(
    collection(db, 'users', uid, 'folders'),
    orderBy('updatedAt', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function deleteFolderFromCloud(uid, folderId) {
  await deleteDoc(doc(db, 'users', uid, 'folders', folderId));
}

// ─── Shared Analyses ───────────────────────────────────────────────────────
export async function saveSharedAnalysis(shareId, payload) {
  const ref = doc(db, 'shared_analyses', shareId);
  await setDoc(ref, {
    creatorUid: payload.creatorUid,
    creatorName: payload.creatorName || '',
    sourceAnalysisId: payload.sourceAnalysisId || '',
    name: payload.name,
    thumbnail: payload.thumbnail || '',
    data: sanitizeData(payload.data),
    createdAt: Date.now(),
  });
}

export async function loadSharedAnalysis(shareId) {
  const ref = doc(db, 'shared_analyses', shareId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

// ─── Session Tracking ───────────────────────────────────────────────────────
// Returns { sessionCount, hasReviewed } so callers can decide whether to prompt.
export async function logSession(uid, email, displayName) {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10); // YYYY-MM-DD

  // Update user profile with last seen + session count
  const userRef = doc(db, 'tactica_users', uid);
  const userSnap = await getDoc(userRef);
  const existing = userSnap.exists() ? userSnap.data() : {};
  const sessionCount = (existing.sessionCount || 0) + 1;
  const firstSeen = existing.firstSeen || now;
  const hasReviewed = existing.reviewed === true;

  const profile = {
    email: email || '',
    displayName: displayName || '',
    firstSeen,
    lastSeen: now,
    sessionCount,
    lastSessionDate: today,
  };
  // Brand-new user → stamp where this browser FIRST landed (captured by the
  // inline script in index.html). Presence of the field also marks the user as
  // "tracked era" — older accounts have no firstTouch at all.
  if (!existing.firstSeen) {
    try {
      const ft = JSON.parse(localStorage.getItem('tactica_first_touch') || 'null');
      profile.firstTouch = ft || { referrer: '', utmSource: '', utmMedium: '', utmCampaign: '', landing: '', capturedAt: now };
    } catch (e) { /* storage blocked — skip, user stays untracked */ }
  }
  await setDoc(userRef, profile, { merge: true });

  // Log individual session
  const device = window.innerWidth <= 768 ? 'mobile' : 'desktop';
  // Language is a property of the SESSION, not of the account: the same coach
  // can open the app in Spanish on a club laptop and English at home. Read off
  // window rather than importing i18n.js — a second module instance would carry
  // its own _lang (see /codebase-map).
  const lm = (typeof window.__tacticaLangMeta === 'function' ? window.__tacticaLangMeta() : null)
    || { lang: document.documentElement.lang || 'en', langSource: 'detected', browserLang: '' };
  const sessionRef = doc(collection(db, 'tactica_sessions'));
  await setDoc(sessionRef, {
    uid,
    email: email || '',
    timestamp: now,
    date: today,
    device,
    lang: lm.lang || 'en',
    langSource: lm.langSource || 'detected',
    browserLang: lm.browserLang || '',
  });

  // firstSeen rides along because the doc has already been read here — any
  // caller that wants to know how long someone has been a coach would
  // otherwise pay for a second getDoc to learn something we are holding.
  return { sessionCount, hasReviewed, firstSeen };
}

// Persist a "user submitted a review" flag on the user doc so the prompt is
// suppressed across devices/browsers (localStorage is per-browser only).
export async function markUserReviewed(uid) {
  if (!uid) return;
  const userRef = doc(db, 'tactica_users', uid);
  await setDoc(userRef, { reviewed: true, reviewedAt: Date.now() }, { merge: true });
}

// ─── Session ID (one per page load) ────────────────────────────────────────
let _sessionId = null;
export function setSessionId(id) { _sessionId = id; }
export function getSessionId() { return _sessionId; }

// ─── Action Tracking (saves, exports, features) ───────────────────────────
export async function logAction(uid, email, action, meta) {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  // Auto-tag every event with the active mode (pitch / image / training) so the
  // admin can break activity down by tab. Caller can override via meta.mode.
  const fullMeta = meta || {};
  if (!fullMeta.mode) {
    try { fullMeta.mode = (typeof window !== 'undefined' && window.getActiveModeId?.()) || 'pitch'; }
    catch (e) { fullMeta.mode = 'pitch'; }
  }
  // Same idea for the theme. Light is an opt-in beta, so unless every row
  // says which skin it was recorded under there is no way to ask what share
  // of sessions or coaches are actually on it — only how many times the
  // switch was pressed, which is a different question. Caller can override.
  if (!fullMeta.theme) {
    try { fullMeta.theme = (typeof window !== 'undefined' && window.getTheme?.()) || 'dark'; }
    catch (e) { fullMeta.theme = 'dark'; }
  }
  const ref = doc(collection(db, 'tactica_actions'));
  await setDoc(ref, {
    uid,
    email: email || '',
    action,       // 'save' | 'export' | 'feature_*' | 'training_*'
    meta: fullMeta,
    sessionId: _sessionId || null,
    timestamp: now,
    date: today,
  });
}

// ─── Public landing stats (no auth required) ─────────────────────────────────
// Reads the single public doc written by the refreshLandingStats Cloud Function.
// Returns null if it doesn't exist yet or on any error, so the caller can fall
// back to the static data/trust.json values.
export async function getLandingStats() {
  try {
    const snap = await getDoc(doc(db, 'tactica_public', 'stats'));
    return snap.exists() ? snap.data() : null;
  } catch (e) {
    return null;
  }
}

// ─── Admin: Get all users ───────────────────────────────────────────────────
export async function getAllUsers() {
  const q = query(collection(db, 'tactica_users'), orderBy('lastSeen', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ uid: d.id, ...d.data() }));
}

// ─── Admin: Get sessions for date range ─────────────────────────────────────
export async function getRecentSessions(limitCount = 500) {
  const q = query(collection(db, 'tactica_sessions'), orderBy('timestamp', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.slice(0, limitCount).map(d => d.data());
}

// ─── Sanitize data for Firestore ────────────────────────────────────────────
function sanitizeData(data) {
  if (!data) return {};
  const clean = { ...data };
  // Strip large image data to stay under Firestore 1MB doc limit
  if (clean.imageData && clean.imageData.length > MAX_IMAGE_DATA_LENGTH) {
    clean.imageData = null;
  }
  return clean;
}

// ─── Drill Library participation ────────────────────────────────────────────
// Account-level switch, stored on the coach's own user doc so the rules
// already allow them to write it. Absent means taking part: that is the
// state every drill saved before the library existed is in, and flipping
// the meaning of "absent" would silently withdraw them all.
export async function getLibraryOptOut(uid) {
  try {
    const snap = await getDoc(doc(db, 'tactica_users', uid));
    return !!(snap.exists() && snap.data().libraryOptOut === true);
  } catch (e) {
    return false;
  }
}

export async function setLibraryOptOut(uid, optedOut) {
  const ref = doc(db, 'tactica_users', uid);
  await setDoc(ref, { libraryOptOut: !!optedOut, libraryOptOutAt: Date.now() }, { merge: true });
}

// Merge a few fields onto the coach's own user doc. The rules already let a
// signed-in user write their own document, minus subscription and
// stripeCustomerId, which Cloud Functions own; pass neither.
export async function updateUserFields(uid, fields) {
  if (!uid || !fields) return;
  await setDoc(doc(db, 'tactica_users', uid), fields, { merge: true });
}
