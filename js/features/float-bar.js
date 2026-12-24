// ─── Floating tool bar (?bar=float) ─────────────────────────────────────────
// Bare './state.js' is how every other module imports it, so '../state.js'
// from here resolves to the same URL and therefore the same instance. A ?v=
// here would mint a SECOND state module with its own undo stack.
import * as S from '../state.js';
// Namespace import, not a named one: a named import of a missing export is a
// link-time error, and a returning coach can briefly hold a cached analytics.js
// that predates suppressEditTracking. This way the bar still loads.
import * as A from '../analytics.js';
import { t } from '../i18n.js?v=44';   // same ?v everywhere — i18n is stateful
// An experiment, and deliberately a reversible one: the rail's 210px is the
// single biggest thing standing between the coach and the pitch, and a
// one-column floating bar of grouped icons hands almost all of it back.
//
// THE ONE RULE THIS FILE OBEYS: it MOVES the real .tool-btn elements into the
// flyouts. It never clones them. Every button in the rail carries an inline
// onclick, and js/ui.js clears the active state with a document-wide
// querySelectorAll('.tool-btn') — so a moved button keeps its handler, keeps
// its active ring, and keeps responding to whatever else in the app toggles
// it. A cloned button would look identical and do nothing, and the bug would
// not show up until someone clicked the ninth tool.
//
// Bar icons ARE cloned, because an <svg> carries no handlers.

// Resolve a spec against the live rail: '#id' by id, anything else by
// data-tool. Missing tools are skipped rather than thrown — the rail's
// contents differ by mode, and a bar that dies in Image Analysis is worse
// than one that comes up a button short.
function find(spec) {
  return spec[0] === '#'
    ? document.getElementById(spec.slice(1))
    : document.querySelector(`.tool-btn[data-tool="${spec}"]`);
}

// Julian's grouping, with two additions called out so they can be argued
// with rather than discovered:
//   · 'markup' — his list had no home for Arrow, Text, Headline, Callout,
//     Logo or Marker, and they are a third of the Annotations group.
//   · the Select / Undo / Clear tail — not tools you insert, so they sit in
//     the bar itself rather than behind a flyout, the way the mockup has them.
const GROUPS = [
  { key: 'select',    label: 'Select',    i18n: 'tool.select',    icon: 'select',      items: ['select'], direct: true },
  // `cluster` starts a new band of related tools. Spacing, not a rule —
  // see the note on .starts-cluster in the stylesheet for why.
  { key: 'players',   label: 'Players',   i18n: 'ui.players',   icon: 'player-a',    cluster: true, items: ['player-a', 'player-b', 'player-joker', 'referee', '#mark-player-btn', '#detect-player-btn'] },
  // Ball carries three styles, the same shape of choice Arrows has, so it
  // stops being a direct button and becomes a described list.
  { key: 'ball',      label: 'Ball',      i18n: 'tool.ball',      icon: 'ball',        items: ['ball'] },
  { key: 'elements',  label: 'Elements',  i18n: 'fb.group.elements',  icon: 'cone',        items: ['cone', 'disc-cone', 'small-goal', 'ladder', 'pole', 'hoop', 'mannequin', '#logo-btn'] },
  { key: 'zones',     label: 'Zones',     i18n: 'fb.group.zones',     icon: 'shadow-rect', cluster: true, items: ['shadow-rect', 'net-zone', 'freeform'] },
  { key: 'highlight', label: 'Highlight', i18n: 'ui.highlight', icon: 'spotlight',   items: ['spotlight', '#focus-btn', '#connect-btn', '#pair-btn', 'vision', '#zoom-btn'] },
  // Arrows are their own group now. The arrow tool had three types hidden in
  // the right panel, reachable only after drawing one and then restyling it;
  // here the choice comes first, the same way it now does for zones.
  { key: 'arrows',    label: 'Arrows',    i18n: 'fb.group.arrows',    icon: 'arrow',       items: ['arrow'] },
  // Logo sits with Elements, not here: it is a thing you place on the board
  // like a cone or a goal, not something you write over it with.
  { key: 'text',      label: 'Text',      i18n: 'tool.text',      icon: 'textbox',     items: ['textbox', 'headline', 'tag', 'marker'] },
  { key: 'animate',   label: 'Animate',   i18n: 'fb.group.animate',   icon: '#step-btn',   cluster: true, items: ['#step-btn'], direct: true },
];
const TAIL = ['#undo-btn', '.tool-btn.danger'];

// ─── Group icons ────────────────────────────────────────────────────────────
// Drawn, not borrowed. The bar used to clone its first member's glyph, which
// meant Players was a purple dot and Zones a pale rectangle — each naming one
// tool rather than the category it stands for.
//
// All five are stroke-only in currentColor, which has a second benefit beyond
// looking deliberate: a currentColor icon needs no recolouring, so these are
// reached by nothing in the 49-rule monochrome block and cannot be left
// behind by it the way the clones were. They take the button's colour, in
// either theme, including when it is open or hovered.
const ICONS = {
  // A shirt. The one thing on a pitch that means "player" without a colour.
  players: '<path d="M6.8 2.6 3.2 4.2 2.2 7l2.6 1 .6-1.2v8.6h7.2V6.8l.6 1.2 2.6-1-1-2.8-3.6-1.6a2.2 2.2 0 0 1-4.4 0Z"/>',
  // A training cone, upright on its base — equipment, not the Cone tool's
  // filled orange triangle that sits inside this group.
  elements: '<path d="M9 2.8 13.2 13H4.8Z"/><path d="M2.8 15.2h12.4"/><path d="M7 8.4h4"/>',
  // A marked-out area: the dashes are what distinguish a zone from a box.
  zones: '<rect x="2.6" y="4.6" width="12.8" height="8.8" rx="2" stroke-dasharray="2.6 2"/>',
  // Focus brackets closing on a point — attention, which is what Spotlight,
  // Connect, Pair, Vision and Zoom all do.
  highlight: '<path d="M3.2 6.6V4.6a1.4 1.4 0 0 1 1.4-1.4h2"/><path d="M11.4 3.2h2a1.4 1.4 0 0 1 1.4 1.4v2"/><path d="M14.8 11.4v2a1.4 1.4 0 0 1-1.4 1.4h-2"/><path d="M6.6 14.8h-2a1.4 1.4 0 0 1-1.4-1.4v-2"/><circle cx="9" cy="9" r="1.9"/>',
  // A pen, for the group that writes on top of the board.
  // A plain arrow. Arrows left the Markup group because they are not markup:
  // an arrow is the single most-used mark on a tactical board and it carries
  // three distinct meanings (run, pass, line), which is a group's worth of
  // choice sitting behind a tool that had none.
  arrows: '<path d="M2.8 9h11.6"/><path d="M10.8 5.4 14.4 9l-3.6 3.6"/>',
  // A T. Markup described how the tools work; Text describes what they make.
  text: '<path d="M3.6 4.2h10.8"/><path d="M9 4.2v9.6"/><path d="M6.6 13.8h4.8"/>',
  // A ball — circle plus one panel, which is what separates it from a dot.
  //
  // Drawn rather than cloned, and that is load-bearing, not taste: the clone
  // path copies the source button's data-tool onto the group button, and
  // find('ball') is a querySelector for the FIRST .tool-btn[data-tool="ball"]
  // in the document. With a clone in the bar, the three style rows would have
  // fired the group button — reopening the flyout instead of arming the tool.
  ball: '<circle cx="9" cy="9" r="6.4"/><path d="M9 4.6 11.9 6.8 10.8 10.2H7.2L6.1 6.8Z"/>',
};

function groupIcon(key) {
  if (!ICONS[key]) return null;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('viewBox', '0 0 18 18');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.4');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.innerHTML = ICONS[key];
  return svg;
}

let _bar = null;
let _open = null;
let _tip = null;

// The flyout hides the tooltip itself. It used to ride on a click listener on
// the bar, which never fired: the group buttons stop the click so the
// close-on-click-outside handler does not shut the panel in the same gesture
// that opened it. So the tip stayed up, over the panel's own title.
function hideTip() { if (_tip) _tip.classList.remove('on'); }

// Asked rather than cached: a coach can change language without a reload,
// and these two are measured at the moment they are shown anyway.
function rtl() { return document.documentElement.dir === 'rtl'; }

// ─── The rail travels with the board ─────────────────────────────────────────
// Pinned 16px from the window edge, the rail is beside the board on a laptop
// and marooned in a field of empty background on a 4K monitor, where the board
// is centred in a column half again as wide as it needs. So the 16px becomes a
// FLOOR rather than a position: where the board leaves slack, the rail spends
// it and comes to rest a gap away from the touchline.
//
// Measured off the pitch's LAYOUT box — offsetLeft and offsetWidth — not its
// client rect. Zoom and pan are a CSS transform on #pitch-container, which
// moves the rect and leaves the layout box alone; reading the rect would have
// the rail chase the board around every pan.
const RAIL_GAP = 16;    // between the rail and the touchline
const RAIL_EDGE = 16;   // and never closer than this to the window

function placeRail() {
  if (!_bar) return;
  const root = document.documentElement;
  const pitch = document.getElementById('pitch-container');
  const parent = pitch && pitch.offsetParent;
  const w = pitch ? pitch.offsetWidth : 0;
  // No board on screen (image mode, a mode still loading): back to the edge.
  if (!parent || !w) { root.style.removeProperty('--float-bar-offset'); return; }
  const left = parent.getBoundingClientRect().left + pitch.offsetLeft;
  const room = rtl() ? window.innerWidth - (left + w) : left;
  const off = Math.max(RAIL_EDGE, Math.round(room - _bar.offsetWidth - RAIL_GAP));
  root.style.setProperty('--float-bar-offset', off + 'px');
}

function watchRailPlacement() {
  placeRail();
  window.addEventListener('resize', placeRail);
  window.addEventListener('tactica:langchange', placeRail);
  if (typeof ResizeObserver === 'undefined') return;
  // The board's border box, which the fit writes and the zoom transform does
  // not touch — so this fires when the board is re-fitted and stays quiet
  // through a pan.
  const ro = new ResizeObserver(placeRail);
  const pitch = document.getElementById('pitch-container');
  if (pitch) ro.observe(pitch);
  const wrap = document.getElementById('canvas-wrap');
  if (wrap) ro.observe(wrap);
}

function closeFlyout() {
  hideTip();
  if (_bar) _bar.classList.remove('has-flyout');
  if (!_open) return;
  _open.panel.classList.remove('open');
  _open.btn.classList.remove('is-open');
  _open = null;
}

function openFlyout(g) {
  hideTip();
  if (_open && _open.key === g.key) { closeFlyout(); return; }
  closeFlyout();
  g.panel.classList.add('open');
  g.btn.classList.add('is-open');
  // While a flyout is up, the open group is the only thing wearing accent —
  // see the CSS. Disarming the current tool to achieve that (which is what
  // this used to do) was the wrong lever: it made Select light up while the
  // coach was reading the Arrows panel, and it quietly threw away a tool they
  // had armed on purpose.
  if (_bar) _bar.classList.add('has-flyout');
  // Anchored to its own bar button, clamped to the viewport. Fixed position
  // rather than absolute: the bar is fixed, and a flyout that scrolls away
  // from its button is worse than one that is occasionally off-centre.
  const r = g.btn.getBoundingClientRect();
  // Opens away from the bar, whichever edge the bar is on. In Arabic the
  // rail sits against the right of the canvas, and a panel pinned to the
  // button's right edge opened off the side of the window.
  g.panel.style.left = '0px';
  g.panel.style.top = '0px';
  g.panel.style.left = rtl()
    ? Math.max(8, r.left - 10 - g.panel.offsetWidth) + 'px'
    : Math.min(r.right + 10, window.innerWidth - g.panel.offsetWidth - 8) + 'px';
  const h = g.panel.offsetHeight;
  g.panel.style.top = Math.max(8, Math.min(r.top - 8, window.innerHeight - h - 8)) + 'px';
  _open = { key: g.key, panel: g.panel, btn: g.btn };
}

// The four zone purposes, as ways to START a zone rather than as a panel you
// find afterwards. A zone's purpose is what the coach already knows when they
// reach for the tool — a rondo, a pressing trap — and the rail made them draw
// an anonymous box first and name its intent second.
//
// Rondo is not in this list because it is not a preset: a new rect zone is
// ALREADY possession/faded/white (see elements.js), so the real shadow-rect
// button IS the Rondo button. It only needed relabelling. Adding a fifth
// entry would have meant two controls doing the same thing.
// Each icon is the zone itself, drawn on a chip of pitch green (#3a7a38, the
// board's own grass). Four outlined rectangles in grey are four of the same
// thing, and the one property that actually separates these presets — colour —
// was the one the icons threw away. Drawing them on grass is also the only way
// to show that colour honestly: Rondo is white and Press is #D8FF3C, both of
// which vanish on a cream panel and both of which are perfectly legible where
// they are actually used.
//
// The fill alphas are boosted over the real ones (faded is 0.08, soft 0.15).
// At 18px an 8% fill is nothing at all, so the icon keeps the hue and the
// dash pattern and trades exact opacity for being visible.
// Icons carry their colour in two CSS variables (--zi ink, --zw wash) set
// per purpose AND per theme in styles.css, because the zone colours cannot be
// shown raw on cream: Rondo is white and Press is #D8FF3C, and both disappear
// against #FFFDF9. Paper gets the darkened members of the same families, dark
// gets the true values.
//
// Inline style, not fill="" / stroke="" attributes. Rondo is the REAL
// shadow-rect button, and paper's monochrome pass repaints exactly that
// selector — .tool-btn:not(.active)[data-tool="shadow-rect"] svg rect — to
// olive. A presentation attribute is the weakest thing in the cascade and
// lost to it. Inline style wins (that rule carries no !important).
//
// The four shapes are deliberately different silhouettes, not one rectangle
// in four colours: colour alone was asking the icon to do a job it cannot do
// at 24px, and it made four presets look like four of the same thing.
const ZI = 'fill:none;stroke:var(--zi);stroke-width:1.6';
const ZONE_ART = {
  // A ball in a box: the rondo itself.
  possession:
    '<rect x="3.5" y="6.5" width="17" height="11" rx="3" stroke-dasharray="3.2 2.4" style="fill:var(--zw);stroke:var(--zi);stroke-width:1.6"/>' +
    '<circle cx="12" cy="12" r="2.1" style="fill:var(--zi);stroke:none"/>',
  // Room to move, so: an area being stretched open.
  space:
    '<rect x="3.5" y="6.5" width="17" height="11" rx="3" stroke-dasharray="3.2 2.4" style="fill:var(--zw);stroke:var(--zi);stroke-width:1.6"/>' +
    '<path d="M8.6 14.4 L15.4 9.6 M15.4 9.6 h-2.9 M15.4 9.6 v2.9 M8.6 14.4 h2.9 M8.6 14.4 v-2.9" stroke-linecap="round" stroke-linejoin="round" style="' + ZI + '"/>',
  // The only one drawn by hand on the pitch, so the only one drawn by hand here.
  square:
    '<path d="M5.2 7.6 Q4.3 12.2 5.9 17.2 Q11.9 18.6 18.8 16.8 Q19.8 11.8 18.2 6.8 Q11.6 5.4 5.2 7.6 Z" stroke-linecap="round" stroke-linejoin="round" style="fill:none;stroke:var(--zi);stroke-width:2.4"/>',
  // Squeezing in from both sides.
  press:
    '<rect x="7" y="7.5" width="10" height="9" rx="2.5" stroke-dasharray="3 2.2" style="fill:var(--zw);stroke:var(--zi);stroke-width:1.6"/>' +
    '<path d="M2.4 12 h3.2 M5.6 12 l-1.6 -1.6 M5.6 12 l-1.6 1.6 M21.6 12 h-3.2 M18.4 12 l1.6 -1.6 M18.4 12 l1.6 1.6" stroke-linecap="round" stroke-linejoin="round" style="' + ZI + '"/>',
};
function zoneIcon(key) {
  return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none">${ZONE_ART[key]}</svg>`;
}

// The three arrow types, as ways to START an arrow. S.arrowType is already
// the default used at creation (elements.js: `type = type || S.arrowType`)
// and applyArrowType sets it, so unlike the zone purposes this needs no
// watcher: set the default, arm the tool, done.
const ARROW_TYPES = [
  { key: 'run',  i18n: 'ui.run',  label: 'Run',
    art: '<path d="M3 12h13" stroke-dasharray="4 3"/><path d="M15.5 12 10 9v6Z" style="fill:var(--zi);stroke:none"/>' },
  { key: 'pass', i18n: 'ui.pass', label: 'Pass',
    art: '<path d="M3 12h13"/><path d="M15.5 12 10 9v6Z" style="fill:var(--zi);stroke:none"/>' },
  { key: 'line', i18n: 'ui.line', label: 'Line',
    art: '<path d="M2.5 12h19"/>' },
];
function arrowIcon(t) {
  return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--zi)" stroke-width="2" stroke-linecap="round">${t.art}</svg>`;
}

const ARROW_DESC = {
  run:  'A player moving without the ball',
  pass: 'The ball played to a team-mate',
  line: 'A plain line, no arrowhead',
};

// The three balls, as ways to place one. S.ballStyle is what addBall falls
// back to and applyBallStyle sets it, so this needs no watcher either: set
// the default, arm the tool, done — exactly the arrow contract above.
const BALL_STYLES = [
  { key: 'plain',   i18n: 'ui.ball-plain',   label: 'Plain',
    art: '<circle cx="12" cy="12" r="8" fill="#fff" stroke="#333" stroke-width="1.3"/>' },
  { key: 'classic', i18n: 'ui.ball-classic', label: 'Classic',
    art: '<circle cx="12" cy="12" r="8" fill="#fff" stroke="#333" stroke-width="1.3"/>' +
         '<path d="M12 8.6 L15.27 10.98 L14.02 14.83 L9.98 14.83 L8.73 10.98 Z" fill="#222"/>' +
         '<g stroke="#222" stroke-width="1.1" stroke-linecap="round">' +
         '<path d="M12 8.6 L12 4.6"/><path d="M15.27 10.98 L19 9.76"/>' +
         '<path d="M14.02 14.83 L16.33 17.98"/><path d="M9.98 14.83 L7.67 17.98"/>' +
         '<path d="M8.73 10.98 L5 9.76"/></g>' },
  // currentColor, not var(--zi): --zi is set by explicit per-row rules that
  // exist only for the zone and arrow buttons, so on a ball row it resolves
  // to nothing and the stroke drops out entirely — which is exactly how this
  // row came to be an empty space with a label beside it. currentColor needs
  // no rule and is already right in both themes.
  { key: 'ghost',   i18n: 'ui.ball-ghost',   label: 'Ghost',
    art: '<circle cx="12" cy="12" r="8" fill="rgba(255,255,255,0.3)" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.6 2.2"/>' },
];
function ballIcon(t) {
  return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none">${t.art}</svg>`;
}

const BALL_DESC = {
  plain:   'A clean ball, no markings',
  classic: 'Black and white panels',
  ghost:   'Where the ball ends up, not where it is',
};

// Which flyouts are described lists, and the line that opens each one.
//
// The bar is built once and then serves all three modes, so none of these
// lines may name a surface. "Click the pitch" is a lie in Image Analysis,
// where there is no pitch, only the coach's photo — and re-reading the mode
// to patch the wording would mean watching for mode changes forever. Saying
// "where you want it" is true everywhere and needs no machinery.
const LIST_GROUPS = {
  zones:    'Pick a zone, then click where you want it.',
  arrows:   'Pick an arrow, then drag where you want it.',
  ball:     'Pick a ball, then click where you want it.',
  players:  'Pick who, then click to place them.',
  elements: 'Pick a piece of kit, then click to place it.',
  highlight: 'Pick a way to draw the eye.',
  text:     'Pick what to write, then click to place it.',
};

// Players and Elements, described. Marker and Detect only appear in Image
// Analysis and the kit beyond Cone only in Session Builder, so most coaches
// will never see most of these rows — which is the argument for the lines
// rather than against them.
const ITEM_DESC = {
  'player-a': 'Your team',
  'player-b': 'The opposition',
  'player-joker': 'Neutral — plays for whoever has the ball',
  'referee': 'Match official',
  'mark-player': 'Ring a player in the photo',
  'detect-player': 'Find the players in the photo automatically',
  'cone': 'Standard upright training cone',
  'disc-cone': 'Flat disc marker',
  'small-goal': 'Small goal',
  'ladder': 'Agility ladder',
  'pole': 'Slalom pole',
  'hoop': 'Floor hoop',
  'mannequin': 'Free-kick mannequin',
  'logo-btn': 'Upload a badge or logo onto the pitch',
  'spotlight': 'Spotlight on a single player',
  'focus-btn': 'Darken the photo, keep the marked players lit',
  'link': 'Link two players with a line',
  'pair': 'Ring two players as a pair',
  'vision': 'Cone showing what a player can see',
  'zoom': 'Magnify part of the photo',
  'textbox': 'A box of plain text',
  'headline': 'A title with a line beneath it',
  'tag': 'Stat callout on a leader line',
  'marker': 'Ring and beam marking a player',
};

// What each one is for, in the coach's words. The flyout is where the choice
// is made, so it is where the choice has to be explained — the rail never
// told anyone what a "Zone" was either, it just had fewer of them.
const ZONE_DESC = {
  possession: 'Possession box — 4v3, 5v2',
  space:      'Open space to attack or protect',
  square:     'Rough box drawn by hand — 2v2',
  press:      'Pressing trap or trigger area',
  'net-zone': 'Triangle between three players',
  freeform:   'Draw your own shape, point by point',
};

const ZONE_PURPOSES = [
  { key: 'space',  i18n: 'ui.space',  label: 'Space'  },
  // Its own wording, not the panel's "Square", so it has its own key rather
  // than borrowing ui.square.
  { key: 'square', i18n: 'ui.handmade-square', label: 'Handmade square' },
  { key: 'press',  i18n: 'ui.press',  label: 'Press'  },
];

// Paper's monochrome pass repaints 20 tools by data-tool, which is right in
// the bar — a single column of icons wants to read as one strip — and wrong
// in a flyout, where the colour IS the information: orange cone, amber tag,
// the Home and Away shirts in their team colours.
//
// Rather than write 20 counter-rules, promote each SVG's own authored colours
// from presentation attributes to inline style. Presentation attributes are
// the weakest thing in the cascade and lose to those rules; inline style wins
// (none of them carry !important), and the values are exactly what the icon's
// author wrote, so nothing has to be kept in sync.
const PAINT_ATTRS = ['fill', 'stroke', 'fill-opacity', 'stroke-opacity', 'stop-color'];
function restoreIconColour(btn) {
  const svg = btn.querySelector('svg');
  if (!svg) return;
  svg.querySelectorAll('*').forEach(node => {
    PAINT_ATTRS.forEach(attr => {
      const v = node.getAttribute(attr);
      if (v != null && v !== '') node.style.setProperty(attr, v);
    });
  });
}

function arrowTypeButton(t) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tool-btn';
  b.dataset.arrowTypeBtn = t.key;
  b.innerHTML = arrowIcon(t);
  const lab = document.createElement('span');
  lab.className = 'tool-label';
  lab.setAttribute('data-i18n', t.i18n);
  const panelBtn = document.querySelector(`.shape-card[data-atype="${t.key}"] span`);
  lab.textContent = (panelBtn && panelBtn.textContent.trim()) || t.label;
  b.appendChild(lab);
  b.addEventListener('click', () => {
    // Sets S.arrowType for the next arrow, and restyles a selected arrow —
    // the right thing to do with one selected.
    _floatArrowType = t.key;
    window.applyArrowType?.(t.key);
    const real = find('arrow');
    if (real) real.click();
  });
  return b;
}

function ballStyleButton(t) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tool-btn';
  b.dataset.ballStyleBtn = t.key;
  b.innerHTML = ballIcon(t);
  const lab = document.createElement('span');
  lab.className = 'tool-label';
  lab.setAttribute('data-i18n', t.i18n);
  const panelBtn = document.querySelector(`.shape-card[data-btype="${t.key}"] span`);
  lab.textContent = (panelBtn && panelBtn.textContent.trim()) || t.label;
  b.appendChild(lab);
  b.addEventListener('click', () => {
    // Sets S.ballStyle for the next ball, and repaints a selected one.
    // The source rides along so the admin can tell picking-before-placing
    // from restyling in the properties panel.
    window.applyBallStyle?.(t.key, { source: 'flyout' });
    const real = find('ball');
    if (real) real.click();
  });
  return b;
}

function purposeButton(p) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tool-btn';
  b.dataset.zonePurposeBtn = p.key;
  b.innerHTML = zoneIcon(p.key);
  const lab = document.createElement('span');
  lab.className = 'tool-label';
  lab.setAttribute('data-i18n', p.i18n);
  // t(), not purposeLabel(): the right panel calls this one "Square", and
  // borrowing its text here overwrote "Handmade square" with it. The borrow
  // only ever existed to avoid shipping a second copy of these words, and
  // now that the words differ there is nothing to borrow.
  //
  // Resolved at build time rather than left to data-i18n alone, because in
  // English i18n boots synchronously and has already walked the document by
  // the time this bar exists — nothing comes back to paint it.
  lab.textContent = t(p.i18n, p.label);
  b.appendChild(lab);
  b.addEventListener('click', () => {
    const rect = find('shadow-rect');
    if (!rect) return;
    // Remembered, not spent. This used to set a one-shot flag that the first
    // zone to land consumed, which was invisible while placing a zone sent
    // you back to the flyout anyway — and became "the second zone is always a
    // Rondo" once the tool started staying armed.
    S.setZonePurpose(p.key);
    // The Rondo row IS this button, and it has a listener that sets the
    // purpose back to possession. Arming through it synthetically must not
    // trip that, or every pick here would be overwritten on the next line.
    // click() dispatches synchronously, so the window closes before anything
    // else can run.
    _armingFromRow = true;
    rect.click();          // the real button: arms the tool, keeps its handler
    _armingFromRow = false;
  });
  return b;
}

// The Rondo row is the rect tool itself rather than a synthetic purpose row,
// so picking it has to say so too — otherwise it would arm the tool and leave
// the previous purpose standing, and Rondo would be the one zone you could
// not get back to.
let _armingFromRow = false;
function armRondoRow() {
  const rect = find('shadow-rect');
  if (rect) rect.addEventListener('click', () => {
    if (_armingFromRow) return;
    S.setZonePurpose('possession');
  });
}

// The type the coach last picked in the flyout. Sticky, not one-shot: the
// pick means "arrows are passes now", and an arrow drawn a minute later
// without reopening the flyout should still be a pass.
//
// It has to be re-applied AFTER the arrow lands, because arrowEnd calls
// _applyDefaultArrowStyle (app.js), which overwrites colour and dash with
// whatever was saved under "Set as default arrow". That default used to be
// the only thing choosing an arrow's look, so nothing contradicted it; now
// the flyout asks the coach for a type up front, and the saved default was
// quietly throwing that answer away — every arrow came out red and dashed
// however it had been asked for. An explicit pick wins; the saved default
// keeps width, opacity and head size, and still governs arrows drawn
// without a pick.
let _floatArrowType = null;

// Arrows still need the watcher: arrowEnd creates the arrow and then applies
// the saved "default arrow" over it, so the type picked in the flyout has to
// be re-applied after the fact. Zones no longer appear here — they are
// stamped at the moment they are placed (window.stampZonePurpose in app.js),
// which is the only way to tell a zone the coach just drew from one arriving
// in a loaded analysis. The observer could not, which is what made the pick
// one-shot and every zone after the first a Rondo.
function watchForZone() {
  const layer = document.getElementById('objects-layer');
  if (!layer) return;
  new MutationObserver(muts => {
    if (!_floatArrowType) return;
    for (const m of muts) {
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1 || n.dataset?.type !== 'arrow') continue;
        const key = _floatArrowType;
        setTimeout(() => {
          const before = S.undoStack.length;
          try {
            const go = () => window.applyArrowType?.(key, { silent: true });
            A.suppressEditTracking ? A.suppressEditTracking(go) : go();
          } catch (e) {}
          if (S.undoStack.length > before) S.undoStack.pop();
        }, 0);
      }
    }
  }).observe(layer, { childList: true });
}

// The toolbar manager hides individual tools per mode. The group buttons in
// the bar are this file's own, so nothing hides those: a mode that drops
// every zone tool would still show a Zones button opening an empty flyout.
//
// Synthetic rows (the zone purposes, the arrow types) stand in for one real
// tool each and follow it — a Press row is only meaningful where the rect
// zone tool exists.
let _syncQueued = false;
function syncGroupVisibility() {
  GROUPS.forEach(g => {
    if (!g.panel || !g.btn) return;
    const real = [...g.panel.querySelectorAll('.tool-btn')]
      .filter(b => !b.dataset.zonePurposeBtn && !b.dataset.arrowTypeBtn);
    g.btn.style.display = real.some(b => b.style.display !== 'none') ? '' : 'none';

    const follow = (toolSel, rowSel) => {
      const lead = g.panel.querySelector(toolSel);
      if (!lead) return;
      const on = lead.style.display !== 'none';
      g.panel.querySelectorAll(rowSel).forEach(b => { b.style.display = on ? '' : 'none'; });
    };
    follow('.tool-btn[data-tool="shadow-rect"]', '[data-zone-purpose-btn]');
    follow('.tool-btn[data-tool="arrow"]', '[data-arrow-type-btn]');
  });
}

// A group button wears the armed tool's colour when that tool is one of its
// own. ui.js arms and disarms by toggling .active on the real buttons, which
// now live inside the flyouts, so the bar has no way to know unless it reads
// them — hence the class half of the observer below.
function syncActiveGroups() {
  GROUPS.forEach(g => {
    if (!g.panel || !g.btn || g.direct) return;
    const armed = !!g.panel.querySelector('.tool-btn.active');
    g.btn.classList.toggle('has-active', armed);
  });
}

function watchModeChanges() {
  const obs = new MutationObserver(() => {
    if (_syncQueued) return;
    _syncQueued = true;
    requestAnimationFrame(() => {
      _syncQueued = false;
      syncGroupVisibility();
      syncActiveGroups();
    });
  });
  // Only the REAL buttons are observed. syncGroupVisibility writes to the
  // synthetic rows and to the bar buttons, and observing those would have it
  // retrigger itself forever. syncActiveGroups writes only to group buttons,
  // which are likewise not observed, so 'class' is safe to watch here.
  GROUPS.forEach(g => {
    if (!g.panel) return;
    g.panel.querySelectorAll('.tool-btn').forEach(b => {
      if (b.dataset.zonePurposeBtn || b.dataset.arrowTypeBtn) return;
      obs.observe(b, { attributes: true, attributeFilter: ['style', 'class'] });
    });
  });
  syncGroupVisibility();
  syncActiveGroups();
}

export function initFloatBar() {
  if (_bar) return;
  const toolbar = document.getElementById('toolbar');
  if (!toolbar) return;

  _bar = document.createElement('div');
  _bar.className = 'float-bar';
  _bar.setAttribute('role', 'toolbar');
  _bar.setAttribute('aria-label', 'Tools');

  GROUPS.forEach(g => {
    const members = g.items.map(find).filter(Boolean);
    if (!members.length) return;

    if (g.direct) {
      // One tool: the real button goes straight in the bar, icon only.
      const b = members[0];
      b.classList.add('float-bar-btn');
      // The group's label wins over the tool's own. For Select and Ball the
      // two agree; for Animate they do not — the button is called "Step",
      // which names the thing it inserts rather than the thing it does, and
      // in the bar this tooltip is the only name a coach ever sees.
      b.dataset.tip = g.label;
      if (g.i18n) b.dataset.tipKey = g.i18n;
      b.removeAttribute('title');
      if (g.cluster) b.classList.add('starts-cluster');
      _bar.appendChild(b);
      return;
    }

    const btn = document.createElement('button');
    // 'tool-btn' and data-tool are not decoration. Paper's monochrome icon
    // treatment is 49 rules shaped
    //   html[data-theme="paper"][data-icons="mono"] .tool-btn[data-tool=X] svg …
    // which recolour icons drawn in the dark theme's lime and blue. A cloned
    // <svg> in a bare <button> matches none of them, so it keeps its dark
    // colours — which on cream is how Markup came out invisible and Zones
    // came out washed. Wearing the same two hooks, the clone is reached by
    // exactly the rules the original is.
    //
    // Safe to wear: ui.js only ever REMOVES .active from .tool-btn, and open
    // state here is .is-open, so nothing fights over it.
    btn.type = 'button';
    btn.dataset.tip = g.label;
    if (g.i18n) btn.dataset.tipKey = g.i18n;
    btn.setAttribute('aria-label', g.label);

    const drawn = groupIcon(g.key);
    if (drawn) {
      // A drawn icon wants none of the clone's scaffolding: no 'tool-btn',
      // no data-tool. Those two existed only to let a borrowed glyph be
      // found by the monochrome rules, and here they would instead let those
      // rules repaint a shape that was never theirs.
      btn.className = 'float-bar-btn float-bar-group';
      btn.appendChild(drawn);
    } else {
      const src = find(g.icon) || members[0];
      btn.className = 'tool-btn float-bar-btn float-bar-group';
      if (src && src.dataset.tool) btn.dataset.tool = src.dataset.tool;
      const svg = src && src.querySelector('svg');
      if (svg) btn.appendChild(svg.cloneNode(true));
    }

    const panel = document.createElement('div');
    panel.className = 'float-panel';
    const h = document.createElement('div');
    h.className = 'float-panel-title';
    h.textContent = g.label;
    if (g.i18n) h.setAttribute('data-i18n', g.i18n);
    panel.appendChild(h);
    const grid = document.createElement('div');
    grid.className = 'float-panel-grid';
    // The move. After this the rail no longer owns these nodes.
    members.forEach(m => { restoreIconColour(m); grid.appendChild(m); });
    panel.appendChild(grid);

    if (LIST_GROUPS[g.key]) {
      grid.classList.add('float-desc-list');
      const hint = document.createElement('div');
      hint.className = 'float-panel-hint';
      hint.textContent = LIST_GROUPS[g.key];
      hint.setAttribute('data-i18n', 'fb.hint.' + g.key);
      h.insertAdjacentElement('afterend', hint);
      const a = g.key === 'arrows' && members.find(m => m.dataset.tool === 'arrow');
      if (a) {
        // The real button stays in the DOM, and hidden: the three rows below
        // all fire its click to arm the tool, and a button that is not there
        // has no handler to fire.
        a.classList.add('float-row-hidden');
        let anchorEl = a;
        ARROW_TYPES.forEach(t => {
          const ab = arrowTypeButton(t);
          anchorEl.insertAdjacentElement('afterend', ab);
          anchorEl = ab;
        });
      }
      const bl = g.key === 'ball' && members.find(m => m.dataset.tool === 'ball');
      if (bl) {
        // Same as arrows: the real button stays, hidden, because the three
        // rows fire its click to arm the tool.
        bl.classList.add('float-row-hidden');
        let anchorEl = bl;
        BALL_STYLES.forEach(t => {
          const bb = ballStyleButton(t);
          anchorEl.insertAdjacentElement('afterend', bb);
          anchorEl = bb;
        });
      }
      const z = g.key === 'zones' && members.find(m => m.dataset.tool === 'shadow-rect');
      if (z) {
        // The real tool button keeps its handler; only its picture changes,
        // so Rondo sits beside the other three as the same kind of thing.
        const zsvg = z.querySelector('svg');
        if (zsvg) zsvg.outerHTML = zoneIcon('possession');
        const lab = z.querySelector('.tool-label');
        if (lab) {
          lab.setAttribute('data-i18n', 'ui.rondo');
          lab.textContent = t('ui.rondo', 'Rondo');
        }
        let anchorEl = z;
        ZONE_PURPOSES.forEach(p => {
          const pb = purposeButton(p);
          anchorEl.insertAdjacentElement('afterend', pb);
          anchorEl = pb;
        });
      }
      // Every row gets name-over-description. The real tool buttons keep
      // their own label node (i18n rewrites it on a language switch), so it
      // is MOVED into the text column rather than replaced.
      [...grid.children].forEach(row => {
        // Buttons addressed by id (Logo, Marker, Detect) have no data-tool,
        // so the id is the fallback key.
        const key = row.dataset.zonePurposeBtn || row.dataset.arrowTypeBtn
          || row.dataset.ballStyleBtn
          || (row.dataset.tool === 'shadow-rect' ? 'possession' : (row.dataset.tool || row.id));
        const desc = ZONE_DESC[key] || ARROW_DESC[key] || BALL_DESC[key] || ITEM_DESC[key];
        if (!desc || row.querySelector('.float-zone-text')) return;
        // The lookup key IS the suffix of the i18n key, so the three tables
        // above stay the English source and need no parallel key map.
        const descKey = ZONE_DESC[key] ? 'fb.zone.' + key
          : ARROW_DESC[key] ? 'fb.arrow.' + key
          : BALL_DESC[key] ? 'fb.ball.' + key : 'fb.item.' + key;
        const lab = row.querySelector('.tool-label');
        if (!lab) return;
        const col = document.createElement('span');
        col.className = 'float-zone-text';
        lab.insertAdjacentElement('beforebegin', col);
        col.appendChild(lab);
        const d = document.createElement('span');
        d.className = 'float-zone-desc';
        // English goes in now and data-i18n carries the rest: i18n's own boot
        // runs applyI18n over the whole document once the language pack
        // lands, which is after this builds, so the walk picks these up.
        d.textContent = desc;
        d.setAttribute('data-i18n', descKey);
        col.appendChild(d);
      });
    }

    g.btn = btn; g.panel = panel;
    btn.addEventListener('click', e => { e.stopPropagation(); openFlyout(g); });
    // A tool choice is the end of the errand — close behind it.
    grid.addEventListener('click', () => closeFlyout());

    if (g.cluster) btn.classList.add('starts-cluster');
    _bar.appendChild(btn);
    document.body.appendChild(panel);
  });

  const tail = TAIL.map(s => s[0] === '.' ? document.querySelector(s) : find(s)).filter(Boolean);
  if (tail.length) {
    const sep = document.createElement('div');
    sep.className = 'float-bar-sep';
    _bar.appendChild(sep);
    tail.forEach(b => {
      b.classList.add('float-bar-btn');
      const lbl = b.querySelector('.tool-label');
      b.dataset.tip = lbl?.textContent.trim() || '';
      // The key as well as the text. Undo and Clear All took their name from
      // the markup and nothing else, so their tooltip stayed English in every
      // language — and now their label would have too.
      const k = lbl?.getAttribute('data-i18n');
      if (k) b.dataset.tipKey = k;
      b.removeAttribute('title');
      _bar.appendChild(b);
    });
  }

  document.body.appendChild(_bar);
  addRailLabels();
  buildTips();
  watchForZone();
  armRondoRow();
  watchModeChanges();

  // A tool you can enter but not leave.
  //
  // Picking Ball arms it until you either place one or press Escape — both
  // real exits, neither discoverable. Clicking it again just re-arms it, so
  // the green stays on and the bar looks stuck. The group buttons next to it
  // DO close on a second click, which is what makes it read as a bug rather
  // than a quirk: two neighbouring controls, same gesture, different answer.
  //
  // Any other button in the bar also dismisses the open flyout.
  //
  // Only the group buttons closed it, through openFlyout. The close-on-click-
  // outside handler deliberately spares everything inside .float-bar, so
  // Select, Undo, Clear All and Animate left the panel standing: you clicked
  // Select, the Ball panel stayed over the board with Ball still lit, and the
  // button you just pressed looked dead. It had in fact armed the tool — there
  // was simply nothing on screen that said so.
  //
  // Capture phase, because the re-arm handler below stops propagation on some
  // of these same clicks. stopPropagation does not reach other listeners on
  // THIS element, so registering here is immune to it either way round.
  //
  // Skips the open group's own button: that one toggles through openFlyout,
  // which closes it already, and closing here first would leave openFlyout
  // seeing no open panel and re-opening the one just dismissed.
  _bar.addEventListener('click', e => {
    const b = e.target.closest('.float-bar-btn');
    if (b && _open && b !== _open.btn) closeFlyout();
  }, true);

  // Capture phase on the bar, so this runs before the button's own inline
  // onclick and can cancel it — otherwise setTool() would re-arm the tool a
  // moment after we released it.
  _bar.addEventListener('click', e => {
    const b = e.target.closest('.float-bar-btn');
    if (!b || !b.dataset.tool || b.dataset.tool === 'select') return;
    if (!b.classList.contains('active')) return;
    e.stopPropagation();
    e.preventDefault();
    window.setTool?.('select');
  }, true);

  // The rail carried more than tools: the account block and the language
  // picker were pinned to its foot, and hiding #toolbar took both with them.
  //
  // They do NOT come back as a floating cluster. That was tried: a dock at
  // the bottom-left sized itself to its contents (~118px), and the account
  // menu is written `left:0; right:0; width:auto` so it tracks its wrapper —
  // it came out half the width it was drawn for, with the name wrapped and
  // the Light-mode toggle sitting on its own label. Widening it only moved
  // the problem: 208px of menu opening upward from the foot of the window
  // lands squarely on the tool bar.
  //
  // So account chrome goes where chrome belongs — the top bar — and the menu
  // becomes a left drawer, which has room for its contents by construction
  // rather than by arithmetic.
  buildChrome();
  document.addEventListener('click', e => {
    if (!e.target.closest('.float-bar') && !e.target.closest('.float-panel')) closeFlyout();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeFlyout(); });
  window.addEventListener('resize', closeFlyout);
}

// ─── Account chrome: top-bar trigger + left drawer ──────────────────────────
let _drawer = null, _scrim = null;

// Every item in this menu can be hidden by state — signed out, free plan,
// paid plan, and now My Analyses when it has moved to Coach Tools. Hide
// enough of them and two dividers end up next to each other with nothing
// between, which is the double rule in the account drawer.
//
// Rather than pair each divider with the item it belongs to — there is no
// such pairing, they separate GROUPS — drop any divider with no visible item
// since the last one, and any left stranded at either end. That is correct in
// every combination of states, including ones that do not exist yet.
function tidyMenuDividers(dd) {
  if (!dd) return;
  const kids = [...dd.children];
  const visible = el => el.offsetParent !== null ||
    (getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden');
  let seenItem = false;
  let lastDivider = null;
  kids.forEach(el => {
    const isDivider = el.classList.contains('app-menu-divider');
    if (isDivider) {
      el.dataset.ctHidden = seenItem ? '' : '1';
      if (seenItem) lastDivider = el;
      seenItem = false;
      return;
    }
    if (visible(el)) seenItem = true;
  });
  // Nothing came after the last surviving divider, so it separates nothing.
  if (!seenItem && lastDivider) lastDivider.dataset.ctHidden = '1';
  kids.forEach(el => {
    if (!el.classList.contains('app-menu-divider')) return;
    el.style.display = el.dataset.ctHidden === '1' ? 'none' : '';
  });
}

function toggleDrawer(force) {
  const open = force !== undefined ? force : !_drawer.classList.contains('open');
  _drawer.classList.toggle('open', open);
  _scrim.classList.toggle('open', open);
  // The menu's own dropdown is the drawer's body here, so it must not be
  // left hidden by whatever last called toggleAppMenu().
  const dd = document.getElementById('app-menu-dropdown');
  if (dd && open) { dd.style.display = 'block'; tidyMenuDividers(dd); }
}

function buildChrome() {
  const logo = document.querySelector('.tool-logo');
  const account = document.querySelector('.tool-group-account');
  const social = document.querySelector('.sidebar-social');
  const avatarBtn = document.getElementById('app-menu-btn');
  const dropdown = document.getElementById('app-menu-dropdown');
  if (!logo) return;

  _scrim = document.createElement('div');
  _scrim.className = 'float-scrim';
  _scrim.addEventListener('click', () => toggleDrawer(false));

  _drawer = document.createElement('aside');
  _drawer.className = 'float-drawer';
  _drawer.setAttribute('aria-label', 'Account');

  const head = document.createElement('div');
  head.className = 'float-drawer-head';
  const x = document.createElement('button');
  x.className = 'float-drawer-x';
  x.type = 'button';
  x.setAttribute('aria-label', 'Close');
  x.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  x.addEventListener('click', () => toggleDrawer(false));
  head.appendChild(x);
  _drawer.appendChild(head);

  // The dropdown IS the drawer's body — not a popover inside a drawer, which
  // would be a menu nested in a menu and two clicks to reach Settings. Its
  // inline display:none is overwritten here, and toggleAppMenu is rebound
  // below so nothing puts it back.
  if (dropdown) {
    dropdown.style.display = 'block';
    _drawer.appendChild(dropdown);
  }
  // The Beta mark used to be the only way into the light-theme feedback
  // dialog. It is hidden in float mode, so the route is rebuilt here, next
  // to the Light mode toggle — which is a better home for it anyway: beside
  // the switch it asks about, rather than as a badge on the product name.
  const themeRow = dropdown && dropdown.querySelector('.app-menu-theme');
  if (themeRow && window.toggleThemeFeedback) {
    const fbBtn = document.createElement('button');
    fbBtn.type = 'button';
    fbBtn.className = 'app-menu-item float-theme-fb-btn';
    fbBtn.textContent = 'How does light mode feel?';
    fbBtn.setAttribute('data-i18n', 'fb.theme-feedback');
    fbBtn.addEventListener('click', () => {
      toggleDrawer(false);
      window.toggleThemeFeedback();
    });
    themeRow.insertAdjacentElement('afterend', fbBtn);
  }

  if (social) _drawer.appendChild(social);

  document.body.appendChild(_scrim);
  document.body.appendChild(_drawer);

  // One trigger before the wordmark, not two. The account button already
  // shows a hamburger when signed out and the coach's picture when signed in
  // — that swap is CSS on [data-auth] and predates the float bar — so a
  // separate hamburger beside it was the same control drawn twice.
  if (avatarBtn) {
    avatarBtn.classList.add('float-avatar');
    logo.parentNode.insertBefore(avatarBtn, logo);

    // The coach's face moves from the trigger into the top of the drawer it
    // opens. A hamburger says "there is a menu here" to anyone; a photo says
    // it only to someone who has learned that it is a button — and the one
    // person guaranteed not to have learned that is a coach on their first
    // visit, who is exactly who the menu is for.
    //
    // Moved, not copied: auth-ui.js finds these two by id and writes src,
    // initials and display straight onto them, so a copy would be a second
    // face that nobody updates. The ids travel with the elements.
    const info = document.getElementById('app-menu-user-info');
    const img = document.getElementById('app-menu-avatar-img');
    const initials = document.getElementById('app-menu-avatar-initials');
    if (info && img && initials) {
      info.insertBefore(initials, info.firstChild);
      info.insertBefore(img, info.firstChild);
    }
  }
  // The account wrapper is now empty of both its parts; take it off screen so
  // the hidden rail does not keep a stray grid cell alive.
  if (account) account.remove();

  // The avatar's inline onclick calls toggleAppMenu(). In float mode that has
  // to mean the drawer, or the avatar would try to re-open a dropdown that is
  // no longer a dropdown.
  window.toggleAppMenu = function () { toggleDrawer(); };

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && _drawer.classList.contains('open')) toggleDrawer(false);
  });
}


// ─── Hover labels ───────────────────────────────────────────────────────────
// An icon-only bar has to say what its icons are, and the native title
// attribute is the wrong instrument: it waits about a second, it cannot be
// styled, and on a cream surface the OS tooltip is a second visual language
// nobody chose. One shared element, positioned per hover, dark in both
// themes — the contrast against the bar is the point, so this is the one
// place that does not follow the theme.
// A word under every icon.
//
// Each button already knows its own name — the group buttons from
// GROUPS.label, the direct and tail ones from the tool they were built from
// — so this writes no new string and invents no key. data-i18n goes on the
// span, which is what lets applyI18n translate it in place.
function addRailLabels() {
  _bar.querySelectorAll('.float-bar-btn').forEach(b => {
    if (b.querySelector('.fb-label')) return;
    const txt = (b.dataset.tip || '').trim();
    if (!txt) return;
    const s = document.createElement('span');
    s.className = 'fb-label';
    // Resolved here, and never tagged data-i18n. The bar is built from a
    // dynamic import, which lands AFTER the language pack has loaded and
    // applyI18n has already swept the document — so a span tagged and left
    // at its English default never gets a second pass. On a cold load in
    // Japanese that showed nine English labels under Japanese tooltips, with
    // only Undo and Clear All right, because those two read their text from
    // markup applyI18n had already translated in place.
    //
    // Later switches are paintRailLabels()' job rather than applyI18n's,
    // because the rail does not always want the string the rest of the app
    // uses — see railText. Two writers on one span would mean the longer
    // word landing back on top of the short one on every switch.
    // dataset.fbFallback keeps the English the button was built with, so a
    // repaint never has to go back to the button to find it.
    s.dataset.fbKey = b.dataset.tipKey || '';
    s.dataset.fbFallback = txt;
    s.textContent = railText(b.dataset.tipKey, txt);
    b.appendChild(s);
  });
  sizeRailLabels();
  watchRailPlacement();
  // applyI18n runs again when a language pack lands and again on every
  // switch, rewriting these spans in place. Watching the text is simpler
  // than chasing every path that can change it.
  //
  // Called straight from the callback, not through requestAnimationFrame:
  // rAF is throttled to a stop in a page that is not being painted, and a
  // coach who switches language in a background tab would come back to a
  // rail still sized for the language they left. Eleven canvas measurements
  // is not work worth deferring. It cannot loop — what it writes is a custom
  // property on <html>, which is not text and not inside the bar.
  new MutationObserver(sizeRailLabels)
    .observe(_bar, { characterData: true, subtree: true, childList: true });
  // The pack for a non-English language lands after the bar is built, and
  // on some paths applyI18n runs before the span it wants is in the DOM.
  // This is the belt to the observer's braces.
  window.addEventListener('tactica:langchange', () => { paintRailLabels(); sizeRailLabels(); });
}

// The word under an icon, which is not always the word the rest of the app
// uses for the same thing.
//
// A 48px button is a harder constraint than any other place a string lands,
// and three of the rail's eleven names are shared with screens that have
// room: ui.highlight also labels the Highlight toggle in the marker panel,
// and tool.clear-all also labels the mobile toolbar's button. Shortening the
// translation itself to fit the rail would shrink the word on those screens
// too, where nothing is wrong with the long one — and German's "Fokus" would
// be plainly WRONG on a toggle that means hervorheben.
//
// So a language may add "<key>.rail" with a short form, and the rail prefers
// it. Nothing else reads those keys. A language that needs no exception adds
// nothing and gets the ordinary string, which is every key in English,
// Spanish, Portuguese, French, Turkish, Arabic and Korean.
//
// fb.group.* keys are not in this scheme: they belong to the rail alone, so
// where one is too long it is shortened in place rather than shadowed.
function railText(key, fallback) {
  if (!key) return fallback;
  return t(key + '.rail', '') || t(key, fallback);
}

// Re-resolve every label against the language now in force. Runs on switches,
// where applyI18n used to do it; see addRailLabels for why it cannot.
function paintRailLabels() {
  if (!_bar) return;
  _bar.querySelectorAll('.fb-label').forEach(s => {
    const txt = railText(s.dataset.fbKey, s.dataset.fbFallback || s.textContent);
    // Guarded because every write here wakes the MutationObserver that calls
    // sizeRailLabels, and a switch that changes nothing should cost nothing.
    if (txt && txt !== s.textContent) s.textContent = txt;
  });
}

const LABEL_BTN = 48;   // button width once a word sits under the icon
const BARE_BTN = 44;    // the icon-only rail, unchanged

// The type sizes the RAIL may wear, widest first. 8.5 is what English gets and
// what the rail was designed around; each step down is a language that would
// otherwise have gone wordless. 7 is the floor for a whole column — below it
// Manrope's counters start to close at 600 weight, and eleven words you skim
// past are worse than the icon-only rail, because having a label takes the
// tooltip away.
const LABEL_SIZES = [8.5, 8, 7.5, 7];

// What a SINGLE label may drop to when it is the only thing standing between
// its language and a rail with words on it. 6.5 is smaller than any size the
// whole column is allowed, and that is the trade: one or two long words set
// small, against eleven icons with no names at all. It stops at 6.5 because
// below that the word stops being readable, and an unreadable label is worse
// than none for the same reason as above.
const OUTLIER_SIZES = [8.5, 8, 7.5, 7, 6.5];
let _measure = null;

// Labels where they fit the rail — shrinking the type, then the odd word out,
// before giving up on them.
//
// English fits the 48px button at 8.5px with Elements, its widest, at 37.9.
// Seven of the ten languages do not, so this tries two things in order.
//
// First, one size for the whole column: walk LABEL_SIZES down and take the
// first at which EVERY label fits. That is how nine of the ten get their
// words — English, Arabic and Korean at 8.5, Turkish at 7.5 (Animasyon),
// Spanish and Portuguese at 7 (Seleccionar, Limpar tudo). A uniform column is
// always preferred: eleven words at mixed sizes is a ransom note, and the
// ragged baseline says "these belong to different things" about buttons that
// do not.
//
// Second, and only when no single size fits them all, let the overflowing
// labels shrink on their own while the rest keep full size. French is the
// case this exists for: nine of its eleven labels fit at 8.5px, and the whole
// rail went wordless because of Surbrillance and Tout effacer — which are the
// same width to the pixel, 57 against a 48px button, and still 49 at the 7px
// floor. Those two drop to 6.5 and French gets its rail. The mismatch is
// visible, but it reads as "longer word, set smaller" rather than as a
// mistake, because the small ones ARE the long ones.
//
// German, Italian and Japanese fail even this: Alles löschen is 49 at 6.5,
// Cancella tutto 53, アニメーション 54. They keep the icon-only rail and its
// tooltips, which say the same words with no wait and at a size you can read.
//
// Why not just widen the rail: that takes board away from exactly the coaches
// whose language is longest, which is backwards. Wrapping costs ~130px of
// column height the rail has not got, breaking mid-word is unreadable, and
// clipping defeats the label.
//
// Canvas rather than scrollWidth: these spans are flex items in a fixed
// button, so once the text is too long scrollWidth reports the box, not the
// string. The +8 covers 4px of air a side and the letter-spacing canvas does
// not model, and it does not shrink with the type — the air either side of a
// word is what keeps eleven of them from reading as one stripe, and it is the
// same air at every size.
function sizeRailLabels() {
  if (!_bar) return;
  const labels = [..._bar.querySelectorAll('.fb-label')];
  if (!labels.length) return;
  // The family the LABEL rule asks for, which is not what a hidden span
  // computes to while .has-labels is off — read it from the rule's own values
  // so the measurement does not depend on the state it decides. The SIZE
  // comes from the ladders, not from the span, for the same reason: the span
  // is already wearing whatever the last run chose.
  const family = getComputedStyle(labels[0]).fontFamily;
  _measure = _measure || document.createElement('canvas').getContext('2d');
  const fits = (text, fs) => {
    _measure.font = `600 ${fs}px ${family}`;
    return Math.ceil(_measure.measureText(text).width) + 8 <= LABEL_BTN;
  };

  let base = 0;
  for (const fs of LABEL_SIZES) {
    if (labels.every(l => fits(l.textContent, fs))) { base = fs; break; }
  }

  // Per-label sizes, worked out only if no uniform size fits. The rail goes
  // back to full size here: the point is that the long words shrink and the
  // other nine do NOT, so holding the column at 7 as well would shrink
  // everything for the sake of two.
  let per = null;
  if (!base) {
    const sizes = labels.map(l => OUTLIER_SIZES.find(fs => fits(l.textContent, fs)) || 0);
    // Every label has to land somewhere, or the rail is wordless anyway and
    // the ones that did fit would be sitting next to clipped neighbours.
    if (sizes.every(Boolean)) { base = LABEL_SIZES[0]; per = sizes; }
  }

  const on = base > 0;
  _bar.classList.toggle('has-labels', on);
  // Written straight onto the span, which beats the rule's var(). Cleared
  // rather than left at base, so a language that needs no exception carries
  // no inline styling and the rule alone decides — including the languages
  // that have no labels at all, whose spans must not keep a size from the
  // language the coach just left.
  //
  // Setting a style attribute does not wake the MutationObserver above: it
  // watches childList and characterData, not attributes. Nothing here loops.
  labels.forEach((l, i) => {
    const fs = (on && per) ? per[i] : 0;
    if (fs && fs !== base) l.style.fontSize = fs + 'px';
    else l.style.removeProperty('font-size');
  });
  // One value for the column, the exceptions aside. Written even when nothing
  // fits, so the rule has something to fall back on the moment a language
  // switch brings labels back.
  document.documentElement.style.setProperty('--fb-label-fs', (on ? base : LABEL_SIZES[0]) + 'px');
  // The lane follows the button, so one property moves the rail, the pitch's
  // clearance, the top bar's inset and the two training rules together.
  document.documentElement.style.setProperty('--fb-btn-w', (on ? LABEL_BTN : BARE_BTN) + 'px');
  placeRail();   // a narrower bar has further to walk
}

function buildTips() {
  const tip = document.createElement('div');
  tip.className = 'float-tip';
  document.body.appendChild(tip);
  _tip = tip;

  const show = e => {
    // Nothing hovers while a flyout is open. The click handler below already
    // hid the tip, but the pointer is still sitting on the button it opened,
    // so the next pixel of movement fired mouseover again and the tip came
    // back — on top of the panel's own title, which says the same word at
    // four times the size. The panel is the better label; this one steps
    // aside for it, and for its neighbours' panels too, since they open into
    // the same strip of screen.
    if (_open) return;
    const b = e.target.closest('.float-bar-btn');
    if (!b || !b.dataset.tip) return;
    // The label under the icon says this already, and says it without a
    // wait. In a language whose labels do not fit the rail wears none, and
    // there the tip is the only name a coach gets — so this asks the bar,
    // not the span, which exists either way.
    if (_bar.classList.contains('has-labels')) return;
    // Resolved here rather than at build time: applyI18n only walks
    // [data-i18n] in the DOM, and this string lives in a dataset attribute
    // until the moment it is shown. Looking it up on hover means a language
    // switch needs no rebuild and no listener.
    tip.textContent = (b.dataset.tipKey && t(b.dataset.tipKey, b.dataset.tip)) || b.dataset.tip;
    tip.classList.add('on');
    const r = b.getBoundingClientRect();
    tip.style.left = (rtl() ? r.left - 10 - tip.offsetWidth : r.right + 10) + 'px';
    tip.style.top = Math.round(r.top + r.height / 2 - tip.offsetHeight / 2) + 'px';
  };
  const hide = () => tip.classList.remove('on');

  _bar.addEventListener('mouseover', show);
  _bar.addEventListener('mouseout', hide);
  // Kept for clicks that reach the bar itself (the direct tools, the gaps
  // between buttons); the group buttons are handled in openFlyout, which this
  // listener never hears from.
  _bar.addEventListener('click', hide);
  window.addEventListener('scroll', hide, true);
}
