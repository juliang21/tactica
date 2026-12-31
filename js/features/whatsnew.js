// ─── "What's new" release note ───────────────────────────────────────────────
// Two weeks of work ships into an app where almost none of it announces
// itself. A coach who opens Táctica on a Saturday morning to draw one session
// has no reason to find the Pitch angle slider, the crop button or a theme
// switch inside a menu — so the work lands, and nobody knows.
//
// This is the WhatsApp pattern: one card, on the way in, a short line per
// change, one button to get past it. It is deliberately NOT a tour. Nothing
// here is clickable except Continue and the stars; a release note that makes
// you do something is a task, and a task on the way to the board is a cost.
//
// RULES, each of which it loses money by breaking:
//
//   · Once per release, ever. The id below carries the date; shipping a new
//     note means a new id, and the old key is simply never read again.
//   · Not to someone who has just arrived. A coach three days in is still
//     learning where the formations live — "what's new" to them is the whole
//     app, and interrupting onboarding is the most expensive annoyance there
//     is. MIN_TENURE_MS is the whole gate: anyone who has been here longer
//     than that has, by definition, been here for versions that lacked these.
//   · Never stacked on another modal. Two cards asking for attention at once
//     gets both dismissed, and the review prompt is worth more than this.
//
// The lane: the review modal fires at 4s and the new-UX invite at 7s. This
// sits between them at 5s on purpose — late enough to SEE a review modal and
// stand down, early enough that the invite's own modalOpen() check sees this
// one and stands down in turn. Moving any of the three means rechecking all
// three.

const RELEASE_ID = 'whatsnew-2026-12-30';
const SEEN_KEY = 'tactica_whatsnew_seen';
const MIN_TENURE_MS = 3 * 24 * 60 * 60 * 1000;
const DELAY_MS = 5000;

// ?whatsnew=1 — a forced run, for looking at it without clearing a key by
// hand. Skips every rule including the seen-key, so it can be run repeatedly.
// Nothing reaches it without being typed into the URL.
function forced() {
  try { return new URLSearchParams(location.search).get('whatsnew') === '1'; }
  catch (e) { return false; }
}

function track(action, meta) {
  try { window._trackFeatureEvent?.(action, { release: RELEASE_ID, ...meta }); }
  catch (e) { /* a release note must never break the board */ }
}

// Is anything else already asking for attention?
//
// Three ways to be invisible, and this has to know all of them, because
// getting it wrong in either direction is silent. Too narrow and the card
// lands on top of another modal; too broad and it never shows at all and
// nothing in the app complains.
//
// The third one bit: .float-scrim, the mobile slide-over's backdrop, is
// display:block from the moment the page loads and opens by going from
// opacity 0 to 1. A display-only test therefore read "a modal is open" on
// EVERY load, so the card stood down every time and the only reason it was
// ever seen in testing is that ?whatsnew=1 skips this check. Opacity is
// tested rather than the .open class so the next overlay built this way is
// covered without anyone remembering to come back here.
function modalOpen() {
  try {
    const sel = '.modal-backdrop, .modal-overlay, .training-welcome-overlay,'
              + ' .library-promo-overlay, .rondo-overlay, .feature-announce,'
              + ' .float-scrim';   // the mobile slide-over panel
    return [...document.querySelectorAll(sel)].some(m => {
      if (m.id === 'whatsnew-modal') return false;
      const cs = getComputedStyle(m);
      return cs.display !== 'none'
          && cs.visibility !== 'hidden'
          && parseFloat(cs.opacity) > 0.01;
    });
  } catch (e) { return false; }
}

function el() { return document.getElementById('whatsnew-modal'); }

// The stars light from a class, not from CSS :hover. The CSS version needed a
// sibling combinator to grey everything after the cursor, which cannot say
// "me and everyone before me" — the rule that lit the row and the rule that
// greyed the tail tied on specificity and the fifth star never lit, so the
// row silently read as a four-star scale. Here n is just a number.
//
// Wired once: open() can run more than once on the ?whatsnew=1 path, and a
// second pass would stack duplicate listeners on every star.
let starsWired = false;
function wireStars() {
  if (starsWired) return;
  const stars = [...document.querySelectorAll('.whatsnew-star')];
  if (!stars.length) return;
  starsWired = true;
  const paint = n => stars.forEach(s => s.classList.toggle('lit', Number(s.dataset.star) <= n));
  stars.forEach(s => {
    const n = Number(s.dataset.star);
    s.addEventListener('mouseenter', () => paint(n));
    // Keyboard users get the same preview tabbing across the row.
    s.addEventListener('focus', () => paint(n));
  });
  const row = document.querySelector('.whatsnew-stars');
  row?.addEventListener('mouseleave', () => paint(0));
  row?.addEventListener('focusout', e => {
    if (!row.contains(e.relatedTarget)) paint(0);
  });
}

function onKey(e) { if (e.key === 'Escape') closeWhatsNew('escape'); }

// The artwork is marked lazy in the markup, because it is 227KB and most
// coaches never open this card. Once we know it IS going to open, the fetch
// has to start during the delay rather than at the moment the card appears,
// or the words arrive first and the picture drops in under them a beat
// later. Flipping loading to eager is what starts it: the image sits in a
// display:none dialog, so nothing else ever brings it near the viewport.
function warmArt() {
  try {
    const img = el()?.querySelector('.whatsnew-art img');
    if (img && img.loading === 'lazy') img.loading = 'eager';
  } catch (e) { /* a picture is never worth breaking the board for */ }
}

function open() {
  const m = el();
  if (!m) return;
  if (modalOpen() && !forced()) return;   // next session, not on top of something
  // Written before it is shown, not after it is dismissed: a coach who reads
  // the card and closes the tab has seen this release, and showing it again
  // tomorrow would make us the app that nags.
  if (!forced()) { try { localStorage.setItem(SEEN_KEY, RELEASE_ID); } catch (e) {} }
  m.style.display = 'flex';
  wireStars();
  document.addEventListener('keydown', onKey);
  // The dialog takes focus, not the button inside it. Focusing Continue drew
  // the app's green :focus-visible ring the instant the card appeared, on a
  // button nobody had touched, which read as a border rather than as focus.
  // Moving focus to the card is what a dialog is supposed to do anyway:
  // Escape still closes, and the first Tab still lands on Continue, where
  // the ring belongs because by then it was asked for.
  m.querySelector('.whatsnew-card')?.focus();
  track('whatsnew_shown');
}

export function closeWhatsNew(how) {
  const m = el();
  if (m) m.style.display = 'none';
  document.querySelectorAll('.whatsnew-star.lit').forEach(s => s.classList.remove('lit'));
  document.removeEventListener('keydown', onKey);
  if (how) track('whatsnew_dismissed', { how });
}

// The stars are the second half of what this card is for. A release note is
// the one moment a coach is looking at a list of things we did for them, so
// it is the cheapest possible place to ask — and it asks by handing them a
// rating they have already chosen rather than a modal that starts at zero.
//
// It goes through the real review modal: same stars, same prompt, same
// submit, same Firestore action feeding the landing page's rating. A second
// review path would be a second thing to keep honest.
export function whatsNewRate(n) {
  track('whatsnew_rate_opened', { rating: n });
  closeWhatsNew();
  const modal = document.getElementById('review-modal');
  if (!modal) return;
  modal.style.display = 'flex';
  // Pre-select, which also opens the comment box and picks the prompt that
  // matches the rating — all of that already lives in selectReviewStar.
  try { window.selectReviewStar?.(n); } catch (e) {}
}

let started = false;

// firstSeen: the account's own sign-up stamp from the user doc, in ms.
export function maybeShowWhatsNew(firstSeen) {
  try {
    if (started) return;
    started = true;
    if (forced()) { warmArt(); setTimeout(open, 1200); return; }
    if (!el()) return;
    if (localStorage.getItem(SEEN_KEY) === RELEASE_ID) return;
    // Undated accounts are old ones, not new: firstSeen was added long after
    // the first coaches signed up, and the people most worth telling about
    // two weeks of work are exactly the ones who predate the field.
    if (firstSeen && Date.now() - firstSeen < MIN_TENURE_MS) return;
    warmArt();
    setTimeout(open, DELAY_MS);
  } catch (e) { /* never break the board */ }
}

window.closeWhatsNew = closeWhatsNew;
window.whatsNewRate = whatsNewRate;

// Signed out nothing calls maybeShowWhatsNew, which would make ?whatsnew=1
// useless as a preview link on any host you cannot sign in to. Same escape
// hatch, and the same `started` latch, as the new-UX invite.
if (forced()) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => maybeShowWhatsNew(0));
  } else {
    maybeShowWhatsNew(0);
  }
}
