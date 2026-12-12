// ─── Light-theme verdict ─────────────────────────────────────────────────────
// The light ("paper") theme is opt-in and in testing. This is the thing that
// makes the test worth running: a one-click verdict from the coaches who turn
// it on, and a place to say why when the answer is no.
//
// Deliberately NOT wired to `review_submitted`. That action feeds the landing
// page's star rating and review count (see the landing-trust-stats notes), and
// a theme opinion is not a product rating — mixing them would quietly move a
// public number. Its own action names, its own email subject.

import { getCurrentUser } from '../auth.js';

const VOTE_KEY = 'tactica-theme-vote';   // 'love' | 'down' — so we stop nudging
const SEEN_KEY = 'tactica-theme-vote-seen';
const WEB3FORMS_KEY = '315e7f89-890f-4b05-8b81-605325f4f8e4';

let verdict = null;   // the vote in the open popover
let sent = false;     // has the comment for this verdict gone already

function el(id) { return document.getElementById(id); }

function logTheme(action, meta) {
  // app.js owns the Firestore hook; this module stays out of firestore.js so
  // there is no second instance of its module state (the ?v= trap).
  try {
    if (typeof window._trackExportEvent === 'function') window._trackExportEvent(action, meta);
  } catch (e) { /* a lost analytics row must never break the UI */ }
}

function markChip() {
  const chip = el('theme-beta');
  if (!chip) return;
  const v = localStorage.getItem(VOTE_KEY);
  chip.dataset.voted = v || '';
  // The pulse is a one-time nudge. Once the popover has been opened even once,
  // it never pulses again — an animation that repeats forever is a nag.
  if (localStorage.getItem(SEEN_KEY)) chip.classList.add('no-hint');
}

function reset() {
  verdict = null;
  sent = false;
  const q = el('theme-fb-q');
  if (q) q.textContent = 'How does it feel to work in?';
  if (el('theme-fb-votes')) el('theme-fb-votes').style.display = '';
  if (el('theme-fb-note')) el('theme-fb-note').style.display = 'none';
  if (el('theme-fb-status')) el('theme-fb-status').style.display = 'none';
  if (el('theme-fb-text')) el('theme-fb-text').value = '';
  const send = el('theme-fb-send');
  if (send) { send.disabled = false; send.textContent = 'Send'; }
  ['theme-fb-love', 'theme-fb-down'].forEach(id => {
    const b = el(id);
    if (b) b.classList.remove('picked');
  });
  // Show which way they voted last time, if they did.
  const prev = localStorage.getItem(VOTE_KEY);
  if (prev) {
    const b = el(prev === 'love' ? 'theme-fb-love' : 'theme-fb-down');
    if (b) b.classList.add('picked');
  }
}

function toggleThemeFeedback() {
  const pop = el('theme-fb');
  if (!pop) return;
  const open = pop.style.display !== 'none';
  if (open) { closeThemeFeedback(); return; }
  reset();
  pop.style.display = 'block';
  el('theme-beta')?.setAttribute('aria-expanded', 'true');
  try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {}
  markChip();
  // Bound on open and dropped on close, so there is no permanent document
  // listener for a popover that is shut 99% of the time.
  setTimeout(() => document.addEventListener('mousedown', onOutside), 0);
  document.addEventListener('keydown', onEsc);
}

function closeThemeFeedback() {
  const pop = el('theme-fb');
  if (pop) pop.style.display = 'none';
  el('theme-beta')?.setAttribute('aria-expanded', 'false');
  document.removeEventListener('mousedown', onOutside);
  document.removeEventListener('keydown', onEsc);
}

function onOutside(e) {
  const pop = el('theme-fb');
  const chip = el('theme-beta');
  if (!pop) return;
  if (pop.contains(e.target) || (chip && chip.contains(e.target))) return;
  closeThemeFeedback();
}

function onEsc(e) { if (e.key === 'Escape') closeThemeFeedback(); }

function voteTheme(v) {
  verdict = v === 'love' ? 'love' : 'down';
  try { localStorage.setItem(VOTE_KEY, verdict); } catch (e) {}
  markChip();

  ['theme-fb-love', 'theme-fb-down'].forEach(id => el(id)?.classList.remove('picked'));
  el(verdict === 'love' ? 'theme-fb-love' : 'theme-fb-down')?.classList.add('picked');

  // The vote lands NOW, not on Send. Otherwise every thumbs-down from someone
  // who could not be bothered to type would be lost — and that is exactly the
  // signal worth having.
  logTheme('theme_feedback', { verdict, theme: 'paper' });

  if (verdict === 'love') {
    el('theme-fb-votes').style.display = 'none';
    el('theme-fb-q').textContent = 'Noted — thank you.';
    mail('love', '');
    setTimeout(closeThemeFeedback, 1400);
  } else {
    el('theme-fb-q').textContent = 'Noted. What would you change?';
    el('theme-fb-note').style.display = 'block';
    el('theme-fb-text')?.focus();
  }
}

async function sendThemeFeedback() {
  if (sent) { closeThemeFeedback(); return; }
  const text = (el('theme-fb-text')?.value || '').trim();
  const btn = el('theme-fb-send');
  const status = el('theme-fb-status');
  if (!text) { closeThemeFeedback(); return; }   // the vote is already in

  btn.disabled = true;
  btn.textContent = 'Sending…';
  status.style.display = 'none';

  const ok = await mail(verdict || 'down', text);
  if (ok) {
    sent = true;
    logTheme('theme_feedback_comment', { verdict: verdict || 'down', theme: 'paper', text });
    status.textContent = 'Sent — thank you.';
    status.className = 'theme-fb-status success';
    status.style.display = 'block';
    btn.textContent = 'Sent ✓';
    setTimeout(closeThemeFeedback, 1500);
  } else {
    status.textContent = 'Could not send. Your vote was still counted.';
    status.className = 'theme-fb-status error';
    status.style.display = 'block';
    btn.disabled = false;
    btn.textContent = 'Send';
  }
}

async function mail(v, text) {
  const user = (() => { try { return getCurrentUser(); } catch (e) { return null; } })();
  const email = user ? user.email : 'anonymous';
  const name = user ? (user.displayName || user.email) : 'anonymous';
  const label = v === 'love' ? '♥ Love it' : '👎 Not for me';
  try {
    const fd = new FormData();
    fd.append('access_key', WEB3FORMS_KEY);
    // Its own subject prefix on purpose: the review tally is parsed out of
    // "Táctica Review:" subjects, and these must not land in it.
    fd.append('subject', `Táctica Light Theme: ${label}`);
    fd.append('from_name', 'Táctica Light Theme');
    fd.append('email', email);
    fd.append('message', [
      `Verdict: ${label}`,
      `User: ${name} (${email})`,
      `Screen: ${window.innerWidth}×${window.innerHeight}`,
      '',
      text ? text : '(no comment)',
    ].join('\n'));
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    return !!(res.ok && data.success);
  } catch (e) {
    console.warn('Theme feedback send failed:', e);
    return false;
  }
}

document.addEventListener('DOMContentLoaded', markChip);

export { toggleThemeFeedback, closeThemeFeedback, voteTheme, sendThemeFeedback };

window.toggleThemeFeedback = toggleThemeFeedback;
window.closeThemeFeedback = closeThemeFeedback;
window.voteTheme = voteTheme;
window.sendThemeFeedback = sendThemeFeedback;
