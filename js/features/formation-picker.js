// ─── Formation picker ───────────────────────────────────────────────────────
// Six formations used to sit in a 3x2 grid of buttons. That grid was the whole
// catalogue: a coach asking for 4-2-3-1 was asking for a seventh button, and
// the grid had no room for one without growing a row and pushing the Squad
// section further down the panel.
//
// This replaces it with one trigger and a menu, so the catalogue can grow
// without costing panel height. It builds itself from S.FORMATIONS: the groups
// come from the first number in the name and the previews are drawn from the
// coordinates, so adding a formation to state.js is the entire job.
//
// The menu is a child of <body>, not of the section. #side-panel is
// `overflow-y: auto; overflow-x: hidden`, so a menu positioned inside it would
// be clipped at the panel edge and would scroll away from its trigger. Fixed
// positioning against the trigger's viewport rect is the only arrangement that
// survives both.

import * as S from '../state.js';
import { t, tf } from '../i18n.js?v=44';   // same ?v everywhere — i18n is stateful

const HOST_ID = 'formation-picker';
const MENU_ID = 'formation-menu';

// Back four first: it is what most coaches reach for. Anything whose first
// number is not one of these still appears, after them, in numeric order —
// so a 6-3-1 added later lists itself without a change here.
const GROUP_ORDER = ['4', '3', '5'];

// Deepest xf in the whole catalogue is 0.68. Dividing by this instead of by
// each formation's own maximum keeps one scale across every preview, so a
// 4-5-1 reads as deeper-sitting than a 4-3-3 rather than both being stretched
// to fill the same box.
const DEPTH_SCALE = 0.72;

let _menu = null;
let _open = false;
let _activeIdx = -1;
// Last formation placed, per team. The board itself cannot answer this: once
// players are dragged, no arrangement maps back to a name.
const _placed = { a: null, b: null };

function groupsOf(names) {
  const by = new Map();
  for (const n of names) {
    const k = String(n).split('-')[0];
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(n);
  }
  const keys = [...by.keys()].sort((a, b) => {
    const ia = GROUP_ORDER.indexOf(a), ib = GROUP_ORDER.indexOf(b);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    return Number(a) - Number(b);
  });
  return keys.map(k => [k, by.get(k)]);
}

// A 11-dot thumbnail of the shape, attacking right. Small enough to sit in a
// menu row, big enough to tell 4-4-2 from 4-2-3-1 without reading the name.
function preview(name) {
  const pts = S.FORMATIONS[name] || [];
  const W = 38, H = 26, padX = 3, padY = 3.5;
  const dots = pts.map(([xf, yf], i) => {
    const x = padX + Math.min(xf / DEPTH_SCALE, 1) * (W - padX * 2);
    const y = padY + yf * (H - padY * 2);
    const r = i === 0 ? 1.5 : 1.9;
    const cls = i === 0 ? 'fp-gk' : 'fp-dot';
    return `<circle class="${cls}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/>`;
  }).join('');
  return `<svg class="fp-mini" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">`
       + `<rect class="fp-mini-bg" x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="3"/>`
       + `<line class="fp-mini-half" x1="${W / 2}" y1="2" x2="${W / 2}" y2="${H - 2}"/>`
       + dots + '</svg>';
}

function currentName() {
  return _placed[S.teamContext] || null;
}

function syncTrigger() {
  const host = document.getElementById(HOST_ID);
  if (!host) return;
  const label = host.querySelector('.fp-value');
  const cur = currentName();
  if (label) {
    label.textContent = cur || t('ui.formationPick', 'Choose a formation');
    label.classList.toggle('fp-placeholder', !cur);
  }
  const btn = host.querySelector('.fp-trigger');
  if (btn) btn.setAttribute('aria-label', `${t('acc.formation', 'Formation')}: ${cur || t('ui.formationPick', 'Choose a formation')}`);
}

function buildMenu() {
  const menu = document.createElement('div');
  menu.id = MENU_ID;
  menu.className = 'fp-menu';
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-label', t('acc.formation', 'Formation'));
  menu.innerHTML = groupsOf(Object.keys(S.FORMATIONS)).map(([k, names]) => (
    `<div class="fp-group" role="presentation">${tf('ui.formationBack', { n: k }, `Back ${k}`)}</div>`
    + names.map(n => (
      `<button type="button" class="fp-option" role="option" data-formation="${n}" aria-selected="false" tabindex="-1">`
      + preview(n) + `<span class="fp-name">${n}</span></button>`
    )).join('')
  )).join('');
  return menu;
}

function options() {
  return _menu ? [..._menu.querySelectorAll('.fp-option')] : [];
}

function setActive(i) {
  const opts = options();
  if (!opts.length) return;
  _activeIdx = (i + opts.length) % opts.length;
  opts.forEach((o, n) => o.classList.toggle('fp-active', n === _activeIdx));
  const el = opts[_activeIdx];
  if (el) {
    el.scrollIntoView({ block: 'nearest' });
    _menu.setAttribute('aria-activedescendant', el.dataset.formation);
  }
}

// Anchor to the trigger's viewport rect, flipping above when the room below
// is short. Called again on scroll and resize, because a fixed menu does not
// travel with a trigger that lives in a scrolling panel.
function position() {
  const host = document.getElementById(HOST_ID);
  if (!host || !_menu) return;
  const btn = host.querySelector('.fp-trigger');
  const r = btn.getBoundingClientRect();
  const gap = 6, margin = 8;
  const vh = window.innerHeight, vw = window.innerWidth;

  _menu.style.width = Math.max(r.width, 190) + 'px';
  _menu.style.maxHeight = '';
  const mh = _menu.offsetHeight;

  const below = vh - r.bottom - gap - margin;
  const above = r.top - gap - margin;
  const placeAbove = below < Math.min(mh, 180) && above > below;
  const avail = Math.max(120, placeAbove ? above : below);
  _menu.style.maxHeight = Math.min(mh, avail) + 'px';

  const h = Math.min(mh, avail);
  _menu.style.top = (placeAbove ? r.top - gap - h : r.bottom + gap) + 'px';

  let left = r.left;
  const w = _menu.offsetWidth;
  if (left + w > vw - margin) left = vw - margin - w;
  _menu.style.left = Math.max(margin, left) + 'px';
}

function onDocPointer(e) {
  const host = document.getElementById(HOST_ID);
  if (_menu && (_menu.contains(e.target) || (host && host.contains(e.target)))) return;
  close();
}

function onKey(e) {
  if (!_open) return;
  const opts = options();
  switch (e.key) {
    case 'Escape':    e.preventDefault(); close(); break;
    case 'ArrowDown': e.preventDefault(); setActive(_activeIdx + 1); break;
    case 'ArrowUp':   e.preventDefault(); setActive(_activeIdx - 1); break;
    case 'Home':      e.preventDefault(); setActive(0); break;
    case 'End':       e.preventDefault(); setActive(opts.length - 1); break;
    case 'Enter':
    case ' ':
      e.preventDefault();
      if (opts[_activeIdx]) choose(opts[_activeIdx].dataset.formation);
      break;
  }
}

function open() {
  if (_open) return;
  const host = document.getElementById(HOST_ID);
  if (!host) return;
  // Cheap insurance: anything that changed the selected team without going
  // through selectTeamContext is caught here, before the list is read.
  syncTrigger();
  _menu = buildMenu();
  document.body.appendChild(_menu);
  _open = true;
  host.querySelector('.fp-trigger').setAttribute('aria-expanded', 'true');

  const cur = currentName();
  options().forEach(o => o.setAttribute('aria-selected', String(o.dataset.formation === cur)));
  position();
  requestAnimationFrame(() => _menu && _menu.classList.add('fp-in'));

  const idx = options().findIndex(o => o.dataset.formation === cur);
  setActive(idx === -1 ? 0 : idx);

  _menu.addEventListener('click', e => {
    const opt = e.target.closest('.fp-option');
    if (opt) choose(opt.dataset.formation);
  });
  // Capture: the panel scrolls, not the window, so a bubbling listener on
  // window would never hear it.
  window.addEventListener('scroll', position, true);
  window.addEventListener('resize', position);
  document.addEventListener('pointerdown', onDocPointer, true);
  document.addEventListener('keydown', onKey, true);
}

function close(refocus) {
  if (!_open) return;
  _open = false;
  _activeIdx = -1;
  window.removeEventListener('scroll', position, true);
  window.removeEventListener('resize', position);
  document.removeEventListener('pointerdown', onDocPointer, true);
  document.removeEventListener('keydown', onKey, true);
  if (_menu) { _menu.remove(); _menu = null; }
  const host = document.getElementById(HOST_ID);
  const btn = host && host.querySelector('.fp-trigger');
  if (btn) {
    btn.setAttribute('aria-expanded', 'false');
    if (refocus) btn.focus();
  }
}

function choose(name) {
  if (!name || !S.FORMATIONS[name]) return;
  close(true);
  // Through the window wrapper, not the ui.js import: that wrapper is where
  // the snapshot and the feature_formation event live, and the picker must
  // not become a second way of placing a formation that reports nothing.
  window.placeFormation(name);
}

// Called by the window wrapper after a formation lands, including the two
// placed automatically on a first visit, so the trigger is never blank while
// a formation is on the board.
export function notePlaced(name) {
  _placed[S.teamContext] = name;
  syncTrigger();
}

// selectTeamContext() calls this: the pill flip changes which team the trigger
// is describing, and it changes no DOM that an observer here would see.
export function syncFormationPicker() {
  if (_open) close();
  syncTrigger();
}

export function initFormationPicker() {
  const host = document.getElementById(HOST_ID);
  if (!host) return;
  host.innerHTML =
    '<button type="button" class="fp-trigger" aria-haspopup="listbox" aria-expanded="false">'
    + '<span class="fp-value fp-placeholder"></span>'
    + '<svg class="fp-chev" viewBox="0 0 12 12" aria-hidden="true" focusable="false">'
    + '<path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.5" '
    + 'stroke-linecap="round" stroke-linejoin="round"/></svg></button>';

  host.querySelector('.fp-trigger').addEventListener('click', e => {
    e.preventDefault();
    _open ? close(true) : open();
  });

  window.addEventListener('tactica:langchange', () => { if (_open) close(); syncTrigger(); });
  syncTrigger();
}
