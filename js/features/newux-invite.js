// ─── "Try the new UX" invitation ─────────────────────────────────────────────
// Light mode has been opt-in and undiscoverable: it lives in the account menu
// behind a switch nobody has a reason to open. That is fine for a private beta
// and useless for the question now being asked, which is whether dark can be
// switched off. You cannot read adoption off a toggle people have never seen.
//
// So this asks, once, with a picture, and takes an answer. Three rules it has
// to obey, because an invitation that gets any of them wrong costs more than
// it earns:
//
//   · Not during someone's first week. A coach still learning where the
//     formations live does not need a second thing to decide, and a signup
//     interrupted mid-onboarding is the most expensive person to annoy.
//   · Not to anyone who already knows. Already on light, or has ever touched
//     the switch → they have an opinion, and the admin is already counting it.
//   · Not twice over, and never again once answered. Pressing × is "not now"
//     and earns one more showing; pressing a button is an answer and ends it.
//
// Desktop only, and that is a real limitation rather than a decision: the
// FOLLOW-UP points at the account button, which on a phone lives inside the
// slide-over panel and is not on screen when the board is, so a coach there
// would be told the switch is "right here" beside nothing. Light mode itself
// works on a phone. So these numbers describe desktop coaches, and the admin's
// "Invited" count is the honest denominator for that.
//
// Strings are English-only, like the rest of the theme copy — translating a
// test that may be reverted is work spent on a coin flip.

const INVITE_ID   = 'newux-invite-v1';
const FOLLOWUP_ID = 'newux-where-v1';
const WEEK_MS     = 7 * 24 * 60 * 60 * 1000;

// The board is what a coach came for. Landing a tooltip on top of their first
// frame reads as an ad; this waits until they have arrived. 7s also puts it
// clear of the review modal, which fires at 4s.
const DELAY_MS = 7000;

// The invite's own fade is 200ms (see showFeatureAnnounce). Chaining inside
// the click handler would hand the follow-up to a module variable the closing
// tooltip's timeout is about to null, so the follow-up waits it out.
const CHAIN_MS = 260;

function anchor() { return document.getElementById('app-menu-btn'); }

// ?invite=1 — a forced run, for looking at it. Same idea as ?starter=1: once
// you have answered the tip you are no longer eligible for it, and "clear
// three localStorage keys by hand" is not a review step anyone should have to
// remember. It skips every rule below AND the seen-count, so it can be run
// again and again. Nothing reaches it without being typed into the URL.
function forced() {
  try { return new URLSearchParams(location.search).get('invite') === '1'; }
  catch (e) { return false; }
}

// Never stack on a modal. Two things asking for a decision at once gets both
// of them dismissed, and the review prompt is the one that matters more.
function modalOpen() {
  try {
    // NOT offsetParent, which this used to test: offsetParent is null for any
    // position:fixed element, and every .modal-backdrop is fixed. So the test
    // was false for all of them and this stood down for nothing — including
    // the review prompt the comment above promises to defer to. The invite was
    // landing on top of modals the whole time.
    return [...document.querySelectorAll('.modal-backdrop, .modal-overlay, #whatsnew-modal')]
      .some(m => getComputedStyle(m).display !== 'none'
              && getComputedStyle(m).visibility !== 'hidden');
  } catch (e) { return false; }
}

// Where the switch lives, shown the moment they have answered either way —
// including after a "no", because the point is that the door stays open.
function showFollowUp() {
  setTimeout(() => {
    const a = anchor();
    if (!a || typeof window.showFeatureAnnounce !== 'function') return;
    a.classList.add('announce-highlight');
    window.showFeatureAnnounce({
      id: FOLLOWUP_ID,
      anchorEl: a,
      title: 'Switch whenever you like',
      text: 'Light mode is a switch right here, in your Coach menu. Turn it on or off any time — nothing you have saved changes either way.',
      cta: 'Got it',
      position: 'right',
      // Chained off the invite, so it is not subject to its own seen-count:
      // whoever answered has earned the explanation.
      skipCheck: true,
    });
  }, CHAIN_MS);
}

function fire() {
  if (typeof window.showFeatureAnnounce !== 'function') return;
  if (modalOpen() && !forced()) return;   // try again next session, not on top of a modal

  window.showFeatureAnnounce({
    id: INVITE_ID,
    img: '/images/newux-peek.png?v=1',
    title: 'A new look for Táctica',
    text: 'We are rebuilding Táctica around a lighter, calmer design — easier to read on a bright touchline, and the same board underneath. Want to try it?',
    cta: 'Try out',
    cta2: 'No, thanks',
    // Two showings at most, and only for someone who never answered.
    maxShows: 2,
    stopOnCta: true,
    // Centred. The invite is a question about the whole app, so it has nothing
    // to point at; the follow-up below stays anchored, because it does.
    position: 'center',
    skipCheck: forced(),
    onCta: () => {
      // toggleAppTheme flips, so check before calling: a coach who switched in
      // another tab must not be flipped back to dark by accepting.
      try {
        if (window.getTheme && window.getTheme() !== 'paper') window.toggleAppTheme();
      } catch (e) { /* the follow-up is still worth showing */ }
      showFollowUp();
    },
    onCta2: showFollowUp,
  });
}

// Once per page load, whichever path gets here first.
let started = false;

// firstSeen: the account's own sign-up stamp from the user doc, in ms.
export function maybeInviteNewUX(firstSeen) {
  try {
    if (started) return;
    started = true;
    // Not bypassable, not even by ?invite=1: there is no such thing as this tip
    // on light. Pitching the switch to someone who has already thrown it is
    // not a preview of anything, it is a state that should not exist.
    if (window.getTheme && window.getTheme() === 'paper') return;
    if (forced()) { setTimeout(fire, 1200); return; }     // ?invite=1 — skip the rest
    if (window.innerWidth <= 768) return;                 // no room for the card
    if (!firstSeen) return;                               // undated → do not guess
    // A rolling seven days: each coach is left alone for their own first week
    // and becomes targetable on their own seventh day. Everybody gets the same
    // amount of room, which a calendar week does not — under Monday cohorts a
    // Sunday signup is left alone for one day and a Monday signup for seven.
    //
    // The cost, and it is a real one: invitations no longer line up with the
    // admin's sign-up cohorts, which are Monday-based. A cohort row part way
    // through its week will hold invited and uninvited coaches at once, so
    // read "Invited" as the denominator rather than inferring it from a row.
    if (Date.now() - firstSeen < WEEK_MS) return;
    if (localStorage.getItem('tactica-theme-since')) return;        // already found it
    setTimeout(fire, DELAY_MS);
  } catch (e) { /* an invitation must never break the board */ }
}

// maybeInviteNewUX is called from the auth flow, so on its own ?invite=1 would
// only work for someone able to sign in on whatever host they are looking at.
// That makes it useless as a preview link. Signed out, nothing calls it, so
// the forced path starts itself — and `started` means whichever arrives first
// wins and the tip is never shown twice over.
if (forced()) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => maybeInviteNewUX(0));
  } else {
    maybeInviteNewUX(0);
  }
}
