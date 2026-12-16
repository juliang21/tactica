// ─── Auth UI Module ──────────────────────────────────────────────────────────
// Extracted from app.js — handles auth modal, menu, sign-in/up/out UI.
// ──────────────────────────────────────────────────────────────────────────────
import { signInWithGoogle, signUpWithEmail, signInWithEmail, sendPasswordReset, signOut, consumeGoogleRedirect } from '../auth.js';
import { trackSignUp, trackSignIn, trackSignOut } from '../analytics.js';
import { t } from '../i18n.js?v=20';   // same ?v everywhere — i18n is stateful

// ─── The auth shell hint ────────────────────────────────────────────────────
// Firebase's onAuthStateChanged fires with null BEFORE persistence restores
// (app.js says the same thing where it guards the drill route). So on every
// single load an already-signed-in coach watched the account block paint
// "Sign in" with a hamburger, then correct itself to their name a beat later.
//
// The fix is to remember, across loads, that this browser had someone signed
// in, and paint that shell on the first frame. index.html reads the hint in
// the same inline script that sets the theme — before any of this module is
// fetched, let alone run.
export const AUTH_HINT_KEY = 'tactica-auth-hint';

// How long to keep trusting the hint when Firebase has still produced no
// user. The hint is cleared on sign-out, so it only goes stale when the
// session ends somewhere else — another tab, another device, an expired
// token. That is rare; the flash was every load. Trading a rare few seconds
// of a stale name for a guaranteed flash on every visit is the right way
// round, but it has to be bounded or the stale name never leaves.
const HINT_GRACE_MS = 2500;
let _hintTimer = null;

// Called when we KNOW there is no user: an explicit sign-out, or the grace
// period expiring. Not on the pre-restore null, which knows nothing.
export function clearAuthHint() {
  try { localStorage.removeItem(AUTH_HINT_KEY); } catch (e) {}
  document.documentElement.setAttribute('data-auth', 'out');
}

// ─── Auth UI (avatar, menu) ─────────────────────────────────────────────────
export function updateAuthUI(user) {
  const root = document.documentElement;
  const menuIcon = document.getElementById('app-menu-icon');
  const menuAvatarImg = document.getElementById('app-menu-avatar-img');
  const menuAvatarInitials = document.getElementById('app-menu-avatar-initials');
  const menuUserInfo = document.getElementById('app-menu-user-info');
  const menuUserName = document.getElementById('app-menu-user-name');
  const menuUserEmail = document.getElementById('app-menu-user-email');
  const menuUserDivider = document.getElementById('app-menu-user-divider');
  const menuSignin = document.getElementById('app-menu-signin');
  const menuSignout = document.getElementById('app-menu-signout');
  const menuSignoutDivider = document.getElementById('app-menu-signout-divider');
  const menuBtn = document.getElementById('app-menu-btn');
  const topbarSigninLink = document.getElementById('topbar-signin-link');
  const labelPrimary = document.getElementById('app-menu-label-primary');
  const labelSecondary = document.getElementById('app-menu-label-secondary');

  // Top-right signin link: only visible when signed out (for discoverability)
  if (topbarSigninLink) topbarSigninLink.style.display = user ? 'none' : '';

  if (user) {
    if (_hintTimer) { clearTimeout(_hintTimer); _hintTimer = null; }
    root.setAttribute('data-auth', 'in');
    root.setAttribute('data-auth-painted', '');

    // Show avatar, hide hamburger icon
    menuIcon.style.display = 'none';

    if (user.photoURL) {
      menuAvatarImg.src = user.photoURL;
      menuAvatarImg.style.display = 'block';
      menuAvatarInitials.style.display = 'none';
    } else {
      menuAvatarImg.style.display = 'none';
      menuAvatarInitials.style.display = 'flex';
      const name = user.displayName || user.email || 'U';
      menuAvatarInitials.textContent = name.charAt(0).toUpperCase();
    }

    // Two-line label: first name + plan tier
    const fullName = user.displayName || (user.email ? user.email.split('@')[0] : 'User');
    const firstName = fullName.split(' ')[0];
    // Drop the i18n tag while this span holds a name. applyI18n walks every
    // [data-i18n] node on a language change and rewrites its text, so a
    // signed-in coach who switched language watched their own name turn into
    // "Sign in" — a bug that predates the shell work and would have made the
    // hint look broken for exactly the people it is for.
    if (labelPrimary) {
      labelPrimary.removeAttribute('data-i18n');
      labelPrimary.textContent = firstName;
    }
    if (labelSecondary) {
      labelSecondary.textContent = 'Analyst Plan';
      labelSecondary.style.display = '';
    }

    // Refresh the hint for the NEXT load. Only what the shell needs to look
    // right — a first name, a plan line and an avatar URL. No uid, no email,
    // no token: this is a cosmetic shortcut, not a credential, and it must
    // not become something worth stealing from localStorage.
    try {
      localStorage.setItem(AUTH_HINT_KEY, JSON.stringify({
        name: firstName,
        plan: labelSecondary ? labelSecondary.textContent : '',
        photo: user.photoURL || '',
        initial: (user.displayName || user.email || 'U').charAt(0).toUpperCase(),
      }));
    } catch (e) { /* private mode: lose the shortcut, keep the app */ }

    // Dropdown: show user info, hide sign-in, show sign-out
    menuUserInfo.style.display = 'block';
    menuUserName.textContent = user.displayName || 'User';
    menuUserEmail.textContent = user.email || '';
    menuUserDivider.style.display = 'block';
    menuSignin.style.display = 'none';
    menuSignout.style.display = 'flex';
    menuSignoutDivider.style.display = 'block';
  } else {
    // The pre-restore null. If the hint says someone was signed in here, this
    // callback carries no information — Firebase has not finished looking.
    // Repainting the signed-out shell now IS the flash, so hold the optimistic
    // one and start the clock instead.
    if (root.getAttribute('data-auth') === 'in') {
      if (!_hintTimer) {
        _hintTimer = setTimeout(() => {
          _hintTimer = null;
          clearAuthHint();          // flips data-auth to "out"
          updateAuthUI(null);       // so this pass falls through and repaints
        }, HINT_GRACE_MS);
      }
      return;
    }
    root.setAttribute('data-auth', 'out');
    root.setAttribute('data-auth-painted', '');

    // Show hamburger icon, hide avatar
    menuIcon.style.display = 'flex';
    menuAvatarImg.style.display = 'none';
    menuAvatarInitials.style.display = 'none';

    // Two-line label collapses to single "Sign in" prompt
    // Back to being a translatable string now that it is one again.
    if (labelPrimary) {
      labelPrimary.setAttribute('data-i18n', 'ui.sign-in');
      labelPrimary.textContent = t('ui.sign-in', 'Sign in');
    }
    if (labelSecondary) labelSecondary.style.display = 'none';

    // Dropdown: hide user info, show sign-in, hide sign-out
    menuUserInfo.style.display = 'none';
    menuUserDivider.style.display = 'none';
    menuSignin.style.display = 'flex';
    menuSignout.style.display = 'none';
    menuSignoutDivider.style.display = 'none';
  }
}

function toggleAppMenu() {
  const dd = document.getElementById('app-menu-dropdown');
  const isOpen = dd.style.display !== 'none';
  dd.style.display = isOpen ? 'none' : 'block';
}
window.toggleAppMenu = toggleAppMenu;

// Close app menu when clicking outside
document.addEventListener('click', (e) => {
  const wrapper = document.getElementById('app-menu-wrapper');
  const dd = document.getElementById('app-menu-dropdown');
  if (wrapper && dd && !wrapper.contains(e.target)) {
    dd.style.display = 'none';
  }
});

// When the modal is the gate — a signed-out visitor arriving at /app/ — there
// is nothing behind it to go back to, so the X and the backdrop must not
// dismiss it. Pre-split this wall was the full-page #landing-gate, which lives
// on the marketing page now. closeAuthModal(true) forces it shut; the auth
// listener uses that once a user actually exists.
let _authRequired = false;

export function openAuthModal(tab, opts) {
  _authRequired = !!(opts && opts.required);
  const modal = document.getElementById('auth-modal');
  modal.style.display = 'flex';
  modal.classList.toggle('auth-required', _authRequired);
  switchAuthTab(tab === 'signup' ? 'signup' : 'signin');
  clearAuthMessage();
}
window.openAuthModal = openAuthModal;

export function closeAuthModal(force) {
  if (_authRequired && force !== true) return;
  _authRequired = false;
  const modal = document.getElementById('auth-modal');
  modal.style.display = 'none';
  modal.classList.remove('auth-required');
  clearAuthMessage();
}
window.closeAuthModal = closeAuthModal;

function switchAuthTab(tab) {
  document.getElementById('auth-form-signin').style.display = tab === 'signin' ? 'flex' : 'none';
  document.getElementById('auth-form-signup').style.display = tab === 'signup' ? 'flex' : 'none';
  document.getElementById('auth-form-forgot').style.display = tab === 'forgot' ? 'flex' : 'none';

  const tabSignin = document.getElementById('auth-tab-signin');
  const tabSignup = document.getElementById('auth-tab-signup');
  tabSignin.classList.toggle('active', tab === 'signin' || tab === 'forgot');
  tabSignup.classList.toggle('active', tab === 'signup');

  // Show/hide Google button and divider for forgot
  const googleBtn = document.querySelector('.auth-google-btn');
  const divider = document.querySelector('.auth-divider');
  if (googleBtn) googleBtn.style.display = tab === 'forgot' ? 'none' : 'flex';
  if (divider) divider.style.display = tab === 'forgot' ? 'none' : 'flex';

  clearAuthMessage();
}
window.switchAuthTab = switchAuthTab;

function showAuthMessage(msg, type) {
  const el = document.getElementById('auth-message');
  el.textContent = msg;
  el.className = 'auth-message ' + type;
  el.style.display = 'block';
}

function clearAuthMessage() {
  const el = document.getElementById('auth-message');
  el.style.display = 'none';
  el.textContent = '';
}

async function doGoogleSignIn() {
  clearAuthMessage();
  const { user, isNewUser, error } = await signInWithGoogle();
  if (error) showAuthMessage(error, 'error');
  else if (user) trackGoogleAuth(isNewUser);
}
window.doGoogleSignIn = doGoogleSignIn;

// A first-time Google account is a sign-up, not a login. GA's `sign_up` is the
// conversion event, so filing these under `login` made it count email-only.
function trackGoogleAuth(isNewUser) {
  if (isNewUser) trackSignUp('google');
  else trackSignIn('google');
}

// Pick up a sign-in that came back via the popup-blocked redirect fallback.
// Resolves to null on a normal page load, so it is a no-op for everyone else.
consumeGoogleRedirect().then((r) => {
  if (r && r.user) trackGoogleAuth(r.isNewUser);
}).catch(() => {});

async function doEmailSignIn() {
  clearAuthMessage();
  const email = document.getElementById('auth-email-in').value.trim();
  const pass = document.getElementById('auth-pass-in').value;
  if (!email || !pass) { showAuthMessage('Please fill in all fields.', 'error'); return; }
  const { user, error } = await signInWithEmail(email, pass);
  if (error) showAuthMessage(error, 'error');
  else if (user) trackSignIn('email');
}
window.doEmailSignIn = doEmailSignIn;

async function doEmailSignUp() {
  clearAuthMessage();
  const name = document.getElementById('auth-name-up').value.trim();
  const email = document.getElementById('auth-email-up').value.trim();
  const pass = document.getElementById('auth-pass-up').value;
  if (!email || !pass) { showAuthMessage('Please fill in email and password.', 'error'); return; }
  const { user, error } = await signUpWithEmail(email, pass, name);
  if (error) showAuthMessage(error, 'error');
  else if (user) trackSignUp('email');
}
window.doEmailSignUp = doEmailSignUp;

async function doPasswordReset() {
  clearAuthMessage();
  const email = document.getElementById('auth-email-reset').value.trim();
  if (!email) { showAuthMessage('Please enter your email.', 'error'); return; }
  const { success, error } = await sendPasswordReset(email);
  if (error) showAuthMessage(error, 'error');
  else showAuthMessage('Reset link sent! Check your inbox.', 'success');
}
window.doPasswordReset = doPasswordReset;

async function doSignOut() {
  // Before the await: this is the one moment we know for certain there is no
  // user, and leaving the hint behind would paint their name on the next load.
  clearAuthHint();
  await signOut();
  trackSignOut();
  const dropdown = document.getElementById('user-dropdown');
  if (dropdown) dropdown.style.display = 'none';
  window.showNotification?.('You have been signed out', 'info', 4000);
}
window.doSignOut = doSignOut;
