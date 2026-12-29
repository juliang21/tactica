// ─── Global State ─────────────────────────────────────────────────────────────
export let tool = 'select';
export let arrowType = (() => {
  try { return localStorage.getItem('tactica_pref_arrow_type') || 'run'; } catch (e) { return 'run'; }
})();
// Which ball the next one placed will be. Same contract as arrowType: the
// choice is remembered across sessions, because a coach who draws balls one
// way draws them that way every time.
export let ballStyle = (() => {
  try { return localStorage.getItem('tactica_pref_ball_style') || 'plain'; } catch (e) { return 'plain'; }
})();
// Which zone the next one drawn will be. Same contract as arrowType and
// ballStyle: the choice is remembered until it is changed, rather than being
// spent on one zone and silently reverting to Rondo for the next.
export let zonePurpose = (() => {
  try { return localStorage.getItem('tactica_pref_zone_purpose') || 'possession'; } catch (e) { return 'possession'; }
})();
export function setZonePurpose(v) {
  zonePurpose = v;
  try { localStorage.setItem('tactica_pref_zone_purpose', v); } catch (e) {}
}

export function setBallStyle(v) {
  ballStyle = v;
  try { localStorage.setItem('tactica_pref_ball_style', v); } catch (e) {}
}
export let visionType = 'rounded';
export function setVisionType(v) { visionType = v; }
export let selectedEl = null;
export const selectedEls = new Set();
export let teamContext = 'a';
export let teamColors = { a: '#8B5CF6', b: '#FBBF24', joker: '#EF4444' };
export let gkColors   = { a: '#a8f0d0', b: '#f4cca8', joker: '#fca5a5' };
export let teamStyles = { a: 'plain', b: 'plain', joker: 'plain' };
export let teamColors2 = { a: '#ffffff', b: '#ffffff', joker: '#ffffff' };
export let objectCounter = 0;
export let playerCounts = { a: 0, b: 0, joker: 0 };
export let isDragging = false;
export let dragMoved = false;
export let dragOffX = 0;
export let dragOffY = 0;
export let endpointDragging = null;   // 'start' | 'end' | null
export function setEndpointDragging(v) { endpointDragging = v; }
export let arrowDrawing = false;
export let arrowStart = null;
export let arrowPreview = null;
export let currentPitchLayout = 'full-h';
export let pitchFlipped = false;
// A crop is a sub-rectangle of the CURRENT layout, in pitch coordinates:
// {x, y, w, h} or null. It is applied as the SVG's viewBox, which means
// elements keep the coordinates they were placed at, exports pick it up for
// free (export.js reads viewBox), and clearing it restores the full pitch
// with nothing moved. Changing layout drops it — a crop of a full pitch
// means nothing on a half one.
export let pitchCrop = null;
export let pitchColors = { s1: '#3a7a38', s2: '#367035', line: 'rgba(255,255,255,0.55)' };
export let exportFmt = 'png';

// Watermark visibility (user-controlled per file). Default is ON for every
// fresh session — the OFF state only persists if the user saves the file.
// Free toggle for now; may be gated to a paid tier in the future.
export let watermarkVisible = true;
export function setWatermarkVisible(v) { watermarkVisible = !!v; }

// ─── Image Analysis Mode ─────────────────────────────────────────────────────
export let appMode = 'pitch';           // 'pitch' | 'image'
export let imageData = null;            // base64 data URL of uploaded image
export let imageDimensions = null;      // { width, height }
export function setAppMode(v) { appMode = v; }
export function setImageData(v) { imageData = v; }
export function setImageDimensions(v) { imageDimensions = v; }

// ─── Unsaved-work flag ───────────────────────────────────────────────────────
// Set on every mutating action (via pushUndo); cleared by save/load/new flows.
// The UI subscribes via onDirtyChange to show an "unsaved changes" dot.
export let dirty = false;
let _dirtyListener = null;
export function onDirtyChange(fn) { _dirtyListener = fn; }
export function setDirty(v) {
  const nv = !!v;
  if (nv === dirty) return;
  dirty = nv;
  if (_dirtyListener) { try { _dirtyListener(dirty); } catch (e) {} }
}

// ─── Undo Stack ──────────────────────────────────────────────────────────────
export const undoStack = [];
const MAX_UNDO = 40;

// In animation mode the DOM only shows ONE step, so a DOM snapshot alone is
// ambiguous — undo also has to know which step the snapshot belongs to.
// app.js registers a stamper that tags every entry with the active step.
let _undoStamp = null;
export function registerUndoStamp(fn) { _undoStamp = fn; }

export function pushUndo() {
  const objLayer = document.getElementById('objects-layer');
  const plLayer = document.getElementById('players-layer');
  setDirty(true);   // every mutating action goes through here
  const entry = {
    objects: objLayer.innerHTML,
    players: plLayer.innerHTML,
    playerCounts: { ...playerCounts },
    objectCounter: objectCounter
  };
  if (_undoStamp) { try { Object.assign(entry, _undoStamp()); } catch (e) {} }
  undoStack.push(entry);
  if (undoStack.length > MAX_UNDO) undoStack.shift();
}

// Setters for primitives (modules can't reassign imports)
export function setTool(v) {
  // Arming a tool starts a fresh placement, so the zone the panel was editing
  // is no longer the one on screen. See zoneTarget below.
  if (v !== tool) lastPlacedZone = null;
  tool = v;
}

/* Which zone the zone panel is editing.

   The panel does double duty: it opens for a SELECTED zone, and it opens again
   when the zone tool is armed, to show what is about to be placed. Clicking the
   pitch places a zone and deliberately leaves the tool armed so a coach can drop
   several in a row, which means nothing ends up selected. The panel stayed on
   screen showing that zone's own label, colour and fill, but every control in it
   wrote to selectedEl, which was null, so typing a label, flicking the label
   toggle, or picking a colour did nothing at all and said nothing either.

   So: the selected zone when there is one, otherwise the zone this tool just
   placed. isConnected because undo, Clear All and a shape change all take that
   element off the board without anyone telling us. */
export let lastPlacedZone = null;
export function setLastPlacedZone(v) { lastPlacedZone = v; }
export function zoneTarget() {
  if (selectedEl) {
    const t = selectedEl.dataset && selectedEl.dataset.type;
    return (t && (t.startsWith('shadow') || t === 'freeform')) ? selectedEl : null;
  }
  return (lastPlacedZone && lastPlacedZone.isConnected) ? lastPlacedZone : null;
}
export function setArrowType(v) {
  arrowType = v;
  // Remember the coach's preferred arrow style so new arrows default to it
  // next session instead of always resetting to 'run'.
  try { localStorage.setItem('tactica_pref_arrow_type', v); } catch (e) {}
}
export function setSelectedEl(v) { selectedEl = v; }
export function addSelectedEl(el) { selectedEls.add(el); }
export function removeSelectedEl(el) { selectedEls.delete(el); }
export function clearSelectedEls() { selectedEls.clear(); }
export function setTeamContext(v) { teamContext = v; }
export function setObjectCounter(v) { objectCounter = v; }
export function nextObjectId() { return ++objectCounter; }
export function setIsDragging(v) { isDragging = v; }
export function setDragMoved(v) { dragMoved = v; }
export function setDragOffX(v) { dragOffX = v; }
export function setDragOffY(v) { dragOffY = v; }
export function setArrowDrawing(v) { arrowDrawing = v; }
export function setArrowStart(v) { arrowStart = v; }
export function setArrowPreview(v) { arrowPreview = v; }
export function setCurrentPitchLayout(v) { currentPitchLayout = v; }
export function setPitchFlipped(v) { pitchFlipped = v; }
export function setPitchCropState(v) { pitchCrop = v; }
export function setExportFmt(v) { exportFmt = v; }
export let dragSvg = null;
export function setDragSvg(v) { dragSvg = v; }

// ─── Constants ────────────────────────────────────────────────────────────────
// Eleven positions per formation, as fractions the pitch layouts re-project:
// xf is depth (0 own goal, 1 opponent goal), yf is lateral spread (0 top,
// 1 bottom). Index 0 is always the keeper. placeFormation() in ui.js maps
// these onto whichever pitch is on screen, so nothing here is layout-aware.
//
// The picker builds itself from this object: it groups by the first number in
// the name and renders a preview from the coordinates. Adding a formation
// here is the whole job — there is no second list to keep in step.
export const FORMATIONS = {
  // Back four
  '4-3-3':     [[.06,.50],[.22,.15],[.22,.38],[.22,.62],[.22,.85],[.42,.22],[.42,.50],[.42,.78],[.62,.15],[.62,.50],[.62,.85]],
  '4-4-2':     [[.06,.50],[.22,.15],[.22,.38],[.22,.62],[.22,.85],[.42,.15],[.42,.38],[.42,.62],[.42,.85],[.62,.35],[.62,.65]],
  '4-2-3-1':   [[.06,.50],[.22,.15],[.22,.38],[.22,.62],[.22,.85],[.38,.35],[.38,.65],[.54,.18],[.54,.50],[.54,.82],[.68,.50]],
  '4-1-4-1':   [[.06,.50],[.22,.15],[.22,.38],[.22,.62],[.22,.85],[.34,.50],[.48,.15],[.48,.38],[.48,.62],[.48,.85],[.66,.50]],
  '4-4-1-1':   [[.06,.50],[.22,.15],[.22,.38],[.22,.62],[.22,.85],[.40,.15],[.40,.38],[.40,.62],[.40,.85],[.54,.50],[.68,.50]],
  '4-3-1-2':   [[.06,.50],[.22,.15],[.22,.38],[.22,.62],[.22,.85],[.38,.20],[.38,.50],[.38,.80],[.52,.50],[.64,.35],[.64,.65]],
  '4-1-2-1-2': [[.06,.50],[.22,.15],[.22,.38],[.22,.62],[.22,.85],[.34,.50],[.46,.25],[.46,.75],[.56,.50],[.68,.38],[.68,.62]],
  '4-2-2-2':   [[.06,.50],[.22,.15],[.22,.38],[.22,.62],[.22,.85],[.38,.35],[.38,.65],[.52,.18],[.52,.82],[.66,.38],[.66,.62]],
  '4-2-1-3':   [[.06,.50],[.22,.15],[.22,.38],[.22,.62],[.22,.85],[.36,.35],[.36,.65],[.50,.50],[.64,.15],[.64,.50],[.64,.85]],
  '4-5-1':     [[.06,.50],[.22,.15],[.22,.38],[.22,.62],[.22,.85],[.42,.10],[.42,.30],[.42,.50],[.42,.70],[.42,.90],[.64,.50]],
  '4-2-4':     [[.06,.50],[.22,.15],[.22,.38],[.22,.62],[.22,.85],[.42,.35],[.42,.65],[.64,.12],[.64,.38],[.64,.62],[.64,.88]],
  // Back three
  '3-5-2':     [[.06,.50],[.22,.25],[.22,.50],[.22,.75],[.40,.10],[.40,.30],[.40,.50],[.40,.70],[.40,.90],[.60,.35],[.60,.65]],
  '3-4-3':     [[.06,.50],[.22,.25],[.22,.50],[.22,.75],[.40,.12],[.40,.38],[.40,.62],[.40,.88],[.62,.18],[.62,.50],[.62,.82]],
  '3-4-1-2':   [[.06,.50],[.22,.25],[.22,.50],[.22,.75],[.38,.12],[.38,.38],[.38,.62],[.38,.88],[.52,.50],[.66,.35],[.66,.65]],
  '3-1-4-2':   [[.06,.50],[.22,.25],[.22,.50],[.22,.75],[.34,.50],[.48,.12],[.48,.38],[.48,.62],[.48,.88],[.66,.38],[.66,.62]],
  // Back five
  '5-3-2':     [[.06,.50],[.18,.10],[.18,.30],[.18,.50],[.18,.70],[.18,.90],[.42,.20],[.42,.50],[.42,.80],[.62,.35],[.62,.65]],
  '5-4-1':     [[.06,.50],[.18,.10],[.18,.30],[.18,.50],[.18,.70],[.18,.90],[.42,.15],[.42,.38],[.42,.62],[.42,.85],[.64,.50]],
  '5-2-1-2':   [[.06,.50],[.18,.10],[.18,.30],[.18,.50],[.18,.70],[.18,.90],[.38,.35],[.38,.65],[.52,.50],[.66,.35],[.66,.65]],
};

export const ARROW_STYLES = {
  run:  { color: '#FFFFFF', dash: '6,4',  marker: 'url(#mRun)'  },
  pass: { color: '#F59E0B', dash: '',     marker: 'url(#mPass)' },
  line: { color: '#f94f4f', dash: '',     marker: 'none'         },
};

// ─── DOM References ───────────────────────────────────────────────────────────
export const svg = document.getElementById('pitch-svg');
export const playersLayer = document.getElementById('players-layer');
export const objectsLayer = document.getElementById('objects-layer');
export const selInfo = document.getElementById('selection-info');

// ─── SVG Coordinates ──────────────────────────────────────────────────────────
export function getSVGPoint(e, svgEl) {
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  const target = svgEl || dragSvg || svg;
  // While the pitch is tilted, getScreenCTM below cannot answer this: inside a
  // CSS 3D context it returns a flat 2D matrix with the perspective missing,
  // so a click read through it lands further and further from the cursor the
  // nearer the far touchline. zoom.js owns the transform, so it owns the
  // inverse too — window hook rather than an import, as elsewhere, to keep
  // state.js free of load-order and ?v= duplication hazards (/codebase-map).
  //
  // It answers null for a flat board and for the mini-pitch, which is never
  // tilted, so the ordinary path below is untouched.
  if (target && target.id === 'pitch-svg' && typeof window.__pitchFromClient === 'function') {
    const p = window.__pitchFromClient(clientX, clientY);
    if (p) return p;
  }
  const pt = target.createSVGPoint();
  pt.x = clientX; pt.y = clientY;
  return pt.matrixTransform(target.getScreenCTM().inverse());
}

export function isDarkColor(hex) {
  if (!hex || !hex.startsWith('#')) return false;
  const r = parseInt(hex.slice(1,3), 16);
  const g = parseInt(hex.slice(3,5), 16);
  const b = parseInt(hex.slice(5,7), 16);
  return (0.299*r + 0.587*g + 0.114*b) < 128;
}
