// ─── Analytics Module ─────────────────────────────────────────────────────────
// Google Analytics 4 event tracking for Táctica
//
// Replace the Measurement ID below with your own GA4 property ID.
// ──────────────────────────────────────────────────────────────────────────────
import * as S from './state.js';

const GA_MEASUREMENT_ID = 'G-6HX9DJLME1';

// ─── Initialise gtag ─────────────────────────────────────────────────────────
(function initGA() {
  // Load gtag.js script
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  document.head.appendChild(script);

  // Initialise dataLayer + gtag function
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', GA_MEASUREMENT_ID, {
    custom_map: { dimension1: 'tool_name' },
    tool_name: 'tactica',
    send_page_view: true,
  });
})();

// ─── Helper ──────────────────────────────────────────────────────────────────
function send(eventName, params = {}) {
  // Always tag events with tool_name and current mode for easy filtering
  params.tool_name = 'tactica';
  params.app_mode = S.appMode || 'pitch';
  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
}

// ─── Session "analysis started" detection ───────────────────────────────────
// Fires once per session when the user performs ≥3 meaningful interactions
// (inserts + edits + drags). Logged to Firestore as action='analysis_started'.
const ANALYSIS_THRESHOLD = 3;
let _sessionInteractions = 0;
let _analysisStartedFired = false;
let _logActionFn = null;  // set from app.js to avoid circular imports

export function registerAnalysisTracker(logActionFn) {
  _logActionFn = logActionFn;
}

export function bumpInteraction() {
  if (_analysisStartedFired) return;
  _sessionInteractions++;
  if (_sessionInteractions >= ANALYSIS_THRESHOLD && _logActionFn) {
    _analysisStartedFired = true;
    _logActionFn();
  }
}

// Re-export current mode for external callers that need it at fire-time
export function getAnalysisStartedFired() { return _analysisStartedFired; }

// ─── 0. Element Dragged ─────────────────────────────────────────────────────
// Called from app.js registerDragEnd callback — counts as an interaction.
export function trackElementDragged() {
  bumpInteraction();
}

// ─── 1. Element Selected ─────────────────────────────────────────────────────
// Fired when the user selects an existing element on the canvas.
export function trackElementSelected(elementType) {
  send('element_selected', {
    element_type: elementType,       // e.g. 'player', 'spotlight', 'arrow', …
    event_category: 'interaction',
  });
}

// ─── 2. Element Inserted ─────────────────────────────────────────────────────
// Fired when a new element is placed on the canvas.
export function trackElementInserted(elementType) {
  send('element_inserted', {
    element_type: elementType,
    event_category: 'creation',
  });
  bumpInteraction();
}

// ─── 3. Element Edited ──────────────────────────────────────────────────────
// Fired when the user changes a property of an element.
// `property` describes what changed (e.g. 'color', 'name', 'size', 'position').
// A restyle the app performs on the coach's behalf is not an interaction.
// The floating bar's Zones and Arrows flyouts ask for a purpose or a type
// BEFORE the element exists, then apply it the moment it lands — one coach
// action, but applyZonePurpose alone reaches applyZoneBorderStyle and friends,
// each with its own trackElementEdited. Unguarded, a single drawn zone bumped
// the counter twice, so "analysis started" fired on the 2nd zone instead of
// the 3rd and the feature stats filled with edits nobody made.
//
// The guard lives here rather than at the call sites so a helper added to the
// restyle path later is covered without anyone remembering to do it.
let _suppressEdits = 0;
export function suppressEditTracking(fn) {
  _suppressEdits++;
  try { return fn(); } finally { _suppressEdits--; }
}

export function trackElementEdited(elementType, property) {
  if (_suppressEdits) return;
  send('element_edited', {
    element_type: elementType,
    edit_property: property,         // e.g. 'color', 'name', 'scale', …
    event_category: 'editing',
  });
  bumpInteraction();
}

// ─── 4. Mode Switched ───────────────────────────────────────────────────────
// Fired when the user switches between Tactical Board and Image mode.
export function trackModeSwitch(mode) {
  send('mode_switch', {
    mode: mode,                      // 'pitch' or 'image'
    event_category: 'navigation',
  });
}

// ─── 5. Save / Export Clicked ────────────────────────────────────────────────
// Fired when the user clicks Save / Export button (opens the export modal).
export function trackExportClicked() {
  send('export_clicked', {
    event_category: 'export',
  });
}

// ─── 6. Export Completed ─────────────────────────────────────────────────────
// Fired when the user actually downloads the image in a specific format.
export function trackExportCompleted(format) {
  send('export_completed', {
    export_format: format,           // 'png' or 'jpg'
    event_category: 'export',
  });
}

// ─── 7. Sign Up (milestone!) ────────────────────────────────────────────────
// Fired when a new user creates an account. Key conversion event.
export function trackSignUp(method) {
  send('sign_up', {
    method: method,                  // 'google' or 'email'
    event_category: 'auth',
  });
}

// ─── 8. Sign In ─────────────────────────────────────────────────────────────
// Fired when an existing user signs in.
export function trackSignIn(method) {
  send('login', {
    method: method,                  // 'google' or 'email'
    event_category: 'auth',
  });
}

// ─── 9. Sign Out ────────────────────────────────────────────────────────────
export function trackSignOut() {
  send('sign_out', {
    event_category: 'auth',
  });
}

// ─── 10. Tool Activated ─────────────────────────────────────────────────────
// Fired when the user clicks a tool button (e.g. "Single Player" btn).
export function trackToolActivated(toolName, source) {
  send('tool_activated', {
    tool_name: toolName,             // e.g. 'single_player'
    activation_source: source,       // 'button', 'keyboard', etc.
    event_category: 'interaction',
  });
}
