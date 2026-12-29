import { t } from '../i18n.js?v=45';   // same ?v everywhere — i18n is stateful
// ─── Mode Registry ──────────────────────────────────────────────────────────
// Central mode lifecycle manager. Each mode (pitch, image, video, training…)
// registers its configuration here. switchMode() coordinates toolbar, side
// panel, analytics context, and lifecycle hooks on activation/deactivation.
// ─────────────────────────────────────────────────────────────────────────────

import { applyToolbarForMode } from './toolbar-manager.js?v=1';

const modes = new Map();
let activeMode = null;

// ─── Registration ──────────────────────────────────────────────────────────
export function registerMode(id, config) {
  config.id = id;
  modes.set(id, config);
}

// ─── Accessors ─────────────────────────────────────────────────────────────
export function getActiveMode() { return activeMode; }
export function getActiveModeId() { return activeMode?.id || 'pitch'; }
export function getModeConfig(id) { return modes.get(id); }

// ─── Mode Switching ────────────────────────────────────────────────────────
// `activateMode` is the low-level switch — call it after any confirmation
// modals have already been resolved.
export function activateMode(newModeId) {
  const newMode = modes.get(newModeId);
  if (!newMode) {
    console.warn(`[mode-registry] Unknown mode: "${newModeId}"`);
    return;
  }
  if (activeMode?.id === newModeId) return;

  const prev = activeMode;

  // Highlight the destination mode tab immediately so the click feels instant,
  // even while the panels crossfade.
  syncModeButtons(newModeId, newMode.label);

  const doSwap = () => {
    prev?.onDeactivate?.();
    applyToolbarForMode(newMode);
    applySidePanelForMode(newMode);
    newMode.onActivate?.();
    activeMode = newMode;
  };

  // Crossfade the left toolbar + right side panel so switching use cases feels
  // like a smooth transition rather than a hard cut. Skip on the very first
  // activation (no prior mode → nothing to fade from) and for reduced-motion.
  const fadeEls = [document.getElementById('toolbar'), document.getElementById('side-panel')].filter(Boolean);
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!prev || reduce || !fadeEls.length) { doSwap(); return; }

  // Slide direction follows the mode-tab order: moving right in the tabs
  // (e.g. Board → Image) slides the panels left, moving back slides right.
  const MODE_TAB_ORDER = ['pitch', 'image', 'training'];
  const forward = MODE_TAB_ORDER.indexOf(newModeId) >= MODE_TAB_ORDER.indexOf(prev.id);
  const cls = forward ? 'mode-swapping-left' : 'mode-swapping-right';

  fadeEls.forEach(el => {
    el.classList.remove('mode-swapping-left', 'mode-swapping-right');
    void el.offsetWidth;            // restart the animation if mid-swap
    el.classList.add(cls);
    const clean = () => el.classList.remove('mode-swapping-left', 'mode-swapping-right');
    el.addEventListener('animationend', clean, { once: true });
    // Hidden tabs suspend CSS animations (no animationend) — never leave the
    // class stuck; at rest the animation classes have no visual effect anyway.
    setTimeout(clean, 1000);
  });
  // Swap the content while the panels are hidden (30–45% of the 0.62s animation).
  setTimeout(doSwap, 210);
}

// ─── Side Panel Tabs ───────────────────────────────────────────────────────
// Show only the tabs declared by the mode; switch to its default tab.
// Also updates tab button labels if the mode overrides them (e.g. the
// "Pitch" tab becomes "Image" in image-analysis mode).
function applySidePanelForMode(modeConfig) {
  const tabs = modeConfig.sidePanel?.tabs;
  if (!tabs) return;

  const allTabIds = ['players', 'pitch', 'element', 'drill'];
  const modeTabIds = new Set(tabs.map(t => t.id));

  // Show/hide tab buttons and update labels
  allTabIds.forEach(id => {
    const btn = document.getElementById('tab-' + id);
    if (!btn) return;
    btn.style.display = modeTabIds.has(id) ? '' : 'none';
    // Update label text if the mode declares one
    const tabCfg = tabs.find(t => t.id === id);
    if (tabCfg?.label) {
      // Replace only the text node after the SVG icon
      const textNode = [...btn.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
      if (textNode) textNode.textContent = '\n      ' + tabCfg.label + '\n    ';
    }
  });

  // Mark which visible tabs are the ENDS of the strip.
  //
  // The Paper theme draws these three as one segmented control, so the two
  // ends are round and everything between them is square. Which tab is an end
  // depends on what this mode just hid, and :first-child/:last-child cannot
  // see that: in the drill editor they still pick #tab-players, which is
  // display:none here, leaving Drill square on both sides against a rounded
  // Selection. Mark it from the DOM order of what is actually visible, here,
  // where we already know.
  //
  // DOM order, not allTabIds order — the markup is players, drill, pitch,
  // element, which is not the order that array lists them in.
  const strip = document.querySelector('.panel-tabs');
  if (strip) {
    const shown = [...strip.querySelectorAll('.panel-tab')]
      .filter(b => b.style.display !== 'none');
    shown.forEach((b, i) => {
      b.classList.toggle('tab-first', i === 0);
      b.classList.toggle('tab-last', i === shown.length - 1);
    });
  }

  // Activate the default tab
  const defaultTab = modeConfig.sidePanel.defaultTab || tabs[0]?.id;
  if (defaultTab) switchTabForMode(defaultTab, modeConfig);
}

// ─── Mode-aware tab switching ──────────────────────────────────────────────
// This replaces the hardcoded isImageMode branching in interaction.js.
// It reads pane mappings from the active mode config so every mode can
// declare which pane ID shows when a tab is selected.
export function switchTabForMode(name, modeConfigOverride) {
  const mode = modeConfigOverride || activeMode;
  if (!mode?.sidePanel?.tabs) return;

  const tabs = mode.sidePanel.tabs;

  tabs.forEach(tab => {
    const tabBtn = document.getElementById('tab-' + tab.id);
    const pane = document.getElementById(tab.paneId);
    if (tabBtn) tabBtn.classList.toggle('active', tab.id === name);
    if (pane) pane.style.display = tab.id === name ? 'flex' : 'none';
  });

  // Hide any panes that belong to other modes but share the same tab slot.
  // e.g. when in image mode, pane-pitch must be hidden even though the tab
  // says "pitch".
  const activePaneIds = new Set(tabs.map(t => t.paneId));
  const allPaneIds = ['pane-players', 'pane-pitch', 'pane-element', 'pane-drill', 'image-mode-info'];
  allPaneIds.forEach(id => {
    if (!activePaneIds.has(id)) {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    }
  });
}

// ─── Sync desktop + mobile mode buttons ────────────────────────────────────
function syncModeButtons(modeId, label) {
  // Desktop tab bar — each mode button has id="mode-{id}-btn"
  const modeIds = [...modes.keys()];
  modeIds.forEach(id => {
    const btn = document.getElementById(`mode-${id}-btn`);
    if (btn) btn.classList.toggle('active', id === modeId);
  });
  // Mobile dropdown (uses a shorter label on small viewports to avoid colliding
  // with the Settings icon + Export/Share CTAs).
  const ddLabel = document.getElementById('mode-dropdown-label');
  const shortLabels = { pitch: t('ui.board-short', 'Board'), image: t('ui.image-short', 'Image') };
  const isNarrow = window.innerWidth <= 768;
  const fullLabel = t('nav.' + ({ pitch: 'board', image: 'image', training: 'session' }[modeId] || modeId), label);
  if (ddLabel) ddLabel.textContent = (isNarrow && shortLabels[modeId]) || fullLabel || modeId;
  document.querySelectorAll('.mode-dropdown-option').forEach(o => {
    o.classList.toggle('active', o.dataset.mode === modeId);
  });
}

// ─── window.* (used by mode-registry internally, not typically needed by HTML)
window.getActiveModeId = getActiveModeId;
