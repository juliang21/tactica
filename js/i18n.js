// ─── Localisation ────────────────────────────────────────────────────────────
// Phase 1 covers the landing gate and the Session Builder. Strings live here
// keyed by a dotted id; markup opts in with data-i18n attributes so a new
// string is one dictionary entry plus one attribute.
//
// Language resolution, in order:
//   1. ?lang= in the URL        — lets a link force a language
//   2. localStorage override    — what the coach picked, and it WINS
//   3. navigator.language       — our guess
//   4. 'en'
// The override is deliberately above detection: plenty of Spanish-speaking
// coaches prefer the English UI, and guessing from locale must never trap
// them. Until now the only way out was Chrome's auto-translate, which
// silently rewrote stored values (see normalizeCategory in training.js).

// Order here IS the order of the picker — the <option> list is built straight
// from Object.entries(LANGS). It is deliberately not alphabetical: the two
// languages closest to the coaches already using this lead, and Portuguese
// sits with Spanish rather than six rows below it, where a pt-BR coach would
// scan past four languages they do not read to reach their own.
export const LANGS = {
  en: 'English', es: 'Español', pt: 'Português',
  de: 'Deutsch', fr: 'Français', it: 'Italiano',
  tr: 'Türkçe', ar: 'العربية', ja: '日本語',
  ko: '한국어',
};

// Flags for the language switcher. Kept apart from LANGS because LANGS is the
// language's NAME and is read in a few places; a flag glued into it would turn
// up wherever the name is used.
//
// Emoji rather than images, because these go in <option> elements and a native
// <select> cannot hold markup — no <img>, no background. The trade is that
// Windows ships no flag glyphs, so there the pair renders as the two letters
// of the country code ("DE Deutsch"). That degrades to something still worth
// reading; images everywhere would mean replacing the native select with a
// custom listbox, and with it the keyboard and screen-reader behaviour a
// native select gives for free.
//
// ar is the one that is not a country: Arabic is spoken across many, and the
// Saudi flag is a stand-in for the language, not a claim about the audience.
//
// pt flies Brazil, not Portugal, because the strings are Brazilian: goleiro
// and escalação, not guarda-redes and equipa. The flag is telling a Portuguese
// coach what they are about to get, which is the honest thing to do.
export const LANG_FLAGS = {
  en: '\u{1F1EC}\u{1F1E7}', es: '\u{1F1EA}\u{1F1F8}', pt: '\u{1F1E7}\u{1F1F7}',
  de: '\u{1F1E9}\u{1F1EA}', fr: '\u{1F1EB}\u{1F1F7}', it: '\u{1F1EE}\u{1F1F9}',
  tr: '\u{1F1F9}\u{1F1F7}', ar: '\u{1F1F8}\u{1F1E6}', ja: '\u{1F1EF}\u{1F1F5}',
  ko: '\u{1F1F0}\u{1F1F7}',
};

// Right-to-left languages. setLang() writes document.dir from this, which is
// what flips the whole UI: the CSS uses logical properties and [dir="rtl"]
// overrides rather than a mirrored stylesheet.
//
// The PITCH is deliberately NOT mirrored. A football pitch has a real
// orientation that coaches reason about — left back, right wing, attacking
// right-to-left — and flipping it would rewrite the meaning of every saved
// board. See the [dir="rtl"] block in styles.css.
export const RTL_LANGS = new Set(['ar']);
export function isRTL(lang) { return RTL_LANGS.has(lang || _lang); }
const STORE_KEY = 'tactica_lang';

const STRINGS = {
  en: {
    'landing.signin': 'Sign in',
    'landing.getStarted': 'Get started',
    'landing.headline1': 'Master Every Play',
    'landing.headline2': 'with Táctica',
    'landing.sub': "Elevate your coaching with Táctica's intuitive professional tactical board. Plan formations, draw dynamic plays, and share them as a video or a link.",
    'landing.ratingLabel': 'average rating',
    'landing.reviewsWord': 'reviews',
    'landing.coachesLabel': 'coaches on Táctica',
    'landing.terms': 'Terms & Conditions',
    'landing.navBoard': 'Tactics Board',
    'landing.navSession': 'Session Planner',
    'landing.navAnalysis': 'Match Analysis',

    'nav.board': 'Tactical Board',
    'nav.image': 'Image Analysis',
    'nav.session': 'Session Builder',

    'menu.language': 'Language',
    'menu.signIn': 'Sign In',
    'menu.myAnalyses': 'My Analyses',
    'menu.signOut': 'Sign Out',

    'sb.eyebrow': 'SESSION BUILDER',
    'sb.title': 'Plan your sessions, design your drills.',
    'sb.sub': 'Build a full training session composed of drills, or save individual drills to your library.',
    'sb.newDrill': 'New Drill',
    'sb.newDrillDesc': 'Lay out players, cones, ladders and arrows on the pitch. Add objectives and step-by-step animation.',
    'sb.startDrill': 'Start a drill',
    'sb.newSession': 'New Session',
    'sb.newSessionDesc': 'Chain several drills into a full session. Warm-up to cool-down, with objectives and player counts.',
    'sb.planSession': 'Plan a session',
    'sb.searchPlaceholder': 'Search drills and sessions by name, category or objective…',
    // ── Rondo builder ──
    // "In possession" / "Pressing" rather than Team A / Team B: a coach says
    // "four keeping it, two pressing", and the dialog should say what they say.
    'rondo.cardTitle': 'Quick Rondo Creator',
    'wn.title': 'What’s new in Táctica',
    'wn.i1': 'Quick Rondo Creator! Pick the numbers, the jokers and the pitch, and a rondo lands on the board ready to adjust.',
    'wn.i3': 'Crop the pitch to any area and work inside it.',
    'wn.i4': 'Paste a team sheet and name a whole squad in one pass.',
    'wn.i5': 'Try the new light theme. It is a switch in your Coach menu.',
    'wn.i6': 'Connect now links the players it finds in your photo, without marking them first.',
    'wn.i7': 'Post straight to Instagram Stories, TikTok and Reels. Pick video or story and your boards and drills come out the right shape, with no extra work.',
    'wn.where': 'Find it in the Pitch panel',
    'wn.gAll': 'Everywhere',
    'wn.continue': 'Continue',
    'wn.love': 'Enjoying Táctica? Leave a rating',
    'rondo.cardDesc': 'Pick the numbers, where the jokers play and how the area is divided. The square and the players land on the board ready to adjust.',
    'rondo.cardGo': 'Build a Rondo',
    'rondo.title': 'Set up a Rondo',
    'rondo.possession': 'In possession',
    'rondo.pressing': 'Pressing',
    'rondo.jokers': 'Jokers',
    'rondo.jokersPlay': 'Jokers play',
    'rondo.inside': 'Inside',
    'rondo.edges': 'On the edges',
    'rondo.corners': 'In the corners',
    'rondo.area': 'Area',
    'rondo.square': 'Square',
    'rondo.halves': 'Two sides',
    'rondo.quadrants': 'Four quadrants',
    'rondo.create': 'Create Rondo',
    'rondo.numbers': "Numbered players",
    // Rondo: pitch + grass.
    'rondo.pitch': 'Pitch',
    'rondo.pitchPlain': 'Plain',
    'rondo.pitchMiddle': 'Middle third',
    'rondo.pitchHalf': 'Half pitch',
    'rondo.pitchFull': 'Full pitch',
    'rondo.colour': 'Colour',
    'rondo.colourDefault': 'Default',
    'rondo.colourBlack': 'Black',
    'rondo.colourWhite': 'White',

    'sb.myDrills': 'MY DRILLS',
    'sb.mySessions': 'MY SESSIONS',
    'sb.noDrills': 'No drills yet. Click <strong>New Drill</strong> above to create your first one.',
    'sb.noSessions': 'No sessions yet. Click <strong>New Session</strong> above to plan your first session.',
    'sb.drill': 'drill',
    'sb.drills': 'drills',
    'sb.sort': 'Sort',
    'sb.sortRecent': 'Last edited',
    'sb.sortCreated': 'Newest first',
    'sb.sortName': 'Name A–Z',
    'sb.sortDuration': 'Duration',
    'sb.all': 'All',
    'sb.of': 'of',
    'sb.noMatch': 'No drills match that search.',
    'sb.noneInCategory': 'No drills in this category.',
    'sb.players': 'Players',
    'sb.duration': 'Duration',
    'sb.equipment': 'Equipment',
    'sb.duplicate': 'Duplicate',
    'sb.delete': 'Delete',
    'sb.session': 'Session',
    'sb.untitledDrill': 'Untitled drill',
    'sb.untitledSession': 'Untitled session',

    'cat.warm-up': 'Warm-up',
    'cat.technical': 'Technical',
    'cat.possession': 'Possession',
    'cat.ssg': 'Small-sided game',
    'cat.phase-of-play': 'Phase of play',
    'cat.match': 'Match',
    'cat.cool-down': 'Cool-down',
    'cat.uncategorised': 'Uncategorised',

    // ── Phase 4: runtime messages (toasts, confirms) ──
    'dlg.clearAllTitle': "Clear all elements?",
    'dlg.clearAllDesc': "This will remove every player, zone, arrow, and annotation from the pitch. This cannot be undone.",
    'dlg.clearAllBtn': "Clear All",
    'dlg.clearStepsTitle': "Clear all {n} steps?",
    'dlg.clearStepsTitleOne': "Clear all 1 step?",
    'dlg.clearStepsDesc': "This will remove all animation steps and restore the pitch to its original state. This cannot be undone.",
    'dlg.deleteFolderTitle': "Delete Folder?",
    'dlg.deleteFolderDesc': "Delete \"{name}\"? Analyses inside will be moved to unfiled.",
    'dlg.shareTitle': "Share Analysis",
    'dlg.shareDesc': "This will create a public link. Anyone with the link can view this analysis — they'll need to sign up to make their own copy.",
    'dlg.shareBtn': "Share",
    'msg.couldNotLoadImage': "Could not load image",
    'msg.maxLogos': "You can add up to {n} logos.",
    'msg.defaultArrowSaved': "Saved as your default arrow style.",
    'msg.stepDeleted': "Step {n} deleted — Undo to bring it back.",
    'msg.needTwoSteps': "Add at least 2 steps before exporting.",
    'msg.videoExportFailed': "Video export failed.",
    'msg.analysisSaved': "Analysis saved",
    'msg.folderDeleted': "Folder deleted",
    'msg.analysisLoaded': "Analysis loaded: ",
    'msg.duplicated': "Duplicated",
    'msg.newAnalysis': "New analysis",
    'msg.autoSaved': "Auto-saved",
    'msg.sharedGone': "This shared analysis no longer exists.",
    'msg.sharedLoadFailed': "Could not load shared analysis. Please try again.",
    'msg.signInToShare': "Sign in to share.",
    'msg.shareFailed': "Failed to create share link. Please try again.",
    'msg.welcome': "Welcome to Táctica, ",
    'msg.copyUnavailable': "Copying isn't available in this browser — downloaded the image instead.",
    'msg.exportError': "Export error: ",
    'msg.drillNeedsName': "Please give your drill a name.",
    'msg.sessionNeedsName': "Please give your session a name.",
    'msg.drillLoadFailed': "Could not load drill.",
    'msg.sessionLoadFailed': "Could not load session.",
    'msg.drillSaveFailed': "Could not save drill. Please try again.",
    'msg.sessionSaveFailed': "Could not save session. Please try again.",
    'msg.drillDuplicateFailed': "Could not duplicate the drill. Please try again.",
    'msg.needOneDrill': "Add at least one drill before printing.",
    'msg.copiedAs': "Copied as \"{name}\".",
    'msg.savedToCloud': "cloud",
    'msg.savedToDevice': "this device",
    'msg.drillSaved': "Drill \"{name}\" saved to {where}.",
    'msg.sessionSaved': "Session \"{name}\" saved to {where}.",
    'msg.migrated': "{bits} from this device are now in your cloud library.",
    'msg.confirmDeleteDrill': "Delete drill \"{name}\"?",
    'msg.confirmDeleteSession': "Delete session \"{name}\"?",
    'msg.untitled': "Untitled",
    // ── Phase 3: dialogs, modals, remaining chrome ──
    'ui.board-short': 'Board',
    'ui.image-short': 'Image',
    'ui.8-99-mo': "€8.99/mo",
    'ui.89-yr': "€89/yr",
    'ui.a-new-way-to-use-tactica-build-individual-dr': "A new way to use Táctica: build individual drills or compose them into a full training session.",
    'ui.actions': "Actions",
    'ui.add-a-tactical-pitch-alongside-your-image-to': "Add a tactical pitch alongside your image to diagram plays.",
    'ui.add-drill': "Add drill",
    'ui.adds-it-to-your-swatches': "Adds it to your swatches",
    'ui.analyst-plan': "Analyst Plan",
    'ui.angle': "Angle",
    'ui.animation': "Animation",
    'ui.annotate-your-match-image-with-players-arrow': "Annotate your match image with players, arrows, zones, and text.",
    'ui.anyone-with-this-link-can-view-your-analysis': "Anyone with this link can view your analysis.",
    'ui.apply': "Apply",
    'ui.attach-screenshot-optional': "Attach screenshot (optional)",
    'ui.back': "Back",
    'ui.back-to-sign-in': "← Back to Sign In",
    'ui.bottom': "↓ Bottom",
    'ui.bug': "🐛 Bug",
    'ui.build-a-session': "Build a session",
    'ui.cancel': "Cancel",
    'ui.cancel-anytime-secure-payment-via-stripe': "Cancel anytime. Secure payment via Stripe.",
    'ui.center': "Center",
    'ui.click-any-element-on-the-pitch-to-edit-it': "Click any element on the pitch to edit it.",
    'ui.click-through-so-you-can-select-players-over': "Click-through so you can select players over it",
    'ui.clubs': "Clubs",
    'ui.combine-multiple-saved-drills-into-an-ordere': "Combine multiple saved drills into an ordered training session with overall objectives.",
    'ui.copy-puts-the-image-on-your-clipboard-paste-': "Copy puts the image on your clipboard — paste it straight into WhatsApp, X or Slack. No file saved.",
    'ui.create-a-drill': "Create a drill",
    'ui.create-account': "Create Account",
    'ui.create-your-first-tactical-analysis-and-save': "Create your first tactical analysis and save it here",
    'ui.crop-to-circle': "Crop to circle",
    'ui.curved': "Curved",
    'ui.custom': "Custom",
    'ui.dashed': "Dashed",
    'ui.defensive': "Defensive",
    'ui.delete': "Delete",
    'ui.delete-analysis': "Delete Analysis?",
    'ui.detect-player': "Detect Player",
    'ui.distort': "Distort",
    'ui.done': "Done",
    'ui.dotted': "Dotted",
    'ui.download': "Download",
    'ui.drop-a-match-screenshot-or-tactical-image-he': "Drop a match screenshot or tactical image here, or click to browse.",
    'ui.drop-players-jokers-cones-small-goals-arrows': "Drop players, jokers, cones, small goals, arrows and zones on the pitch. Add objectives, variants and step-by-step animation.",
    'ui.elements': "elements",
    'ui.enter-your-email-and-we-ll-send-a-reset-link': "Enter your email and we'll send a reset link.",
    'ui.equipment': "Equipment",
    'ui.export-pitch': "Export Pitch",
    'ui.faded': "Faded",
    'ui.feedback': "Feedback",
    'ui.fine-tune': "Fine-tune",
    'ui.forgot-password': "Forgot password?",
    'ui.general': "General",
    'ui.goals': "Goals",
    'ui.hides-the-watermark-from-the-board-and-expor': "Hides the watermark from the board and exports.",
    'ui.highlight': "Highlight",
    'ui.horizontal-grid': "Horizontal grid",
    'ui.how-it-looks': "How it looks",
    'ui.how-s-tactica-working-for-you': "How's Táctica working for you?",
    'ui.improvement': "💡 Improvement",
    'ui.leave-feedback': "Leave feedback",
    'ui.left': "← Left",
    'ui.let-s-go': "Let's go",
    'ui.line': "Line",
    'ui.line-angle': "Line angle",
    'ui.line-colour': "Line colour",
    'ui.line-length': "Line length",
    'ui.link-ready': "Link Ready",
    'ui.lossless-transparent-friendly': "lossless, transparent-friendly",
    'ui.manage-subscription': "Manage Subscription",
    'ui.marker': "Marker",
    'ui.maybe-later': "Maybe later",
    'ui.monthly': "Monthly",
    'ui.movement-zones': "Movement & Zones",
    'ui.my-analyses': "My Analyses",
    'ui.national': "National",
    'ui.new-arrows-will-use-this-style-automatically': "New arrows will use this style automatically.",
    'ui.new-drill': "New Drill",
    'ui.new-session': "New Session",
    'ui.no-equipment': "No equipment",
    'ui.no-saved-analyses-yet': "No saved analyses yet",
    'ui.notes': "Notes",
    'ui.offensive': "Offensive",
    'ui.optional': "(optional)",
    'ui.or': "or",
    'ui.outline-only': "Outline only",
    'ui.oval': "Oval",
    'ui.pass': "Pass",
    'ui.pick-colour': "Pick colour",
    'ui.pitch-colour': "Pitch colour",
    'ui.pitch-type': "Pitch type",
    'ui.plan-your-sessions-and-design-drills': "Plan your sessions and design drills.",
    'ui.players': "Players",
    'ui.kit-search': 'Search 160+ clubs...',
    'acc.squad': 'Squad',
    'ui.arrange': 'Arrange',
    'ui.pitchAngle': 'Pitch angle',
    'ui.squad-empty': 'No players yet — place a formation above, or drop players on the pitch.',
    'ui.squad-hint': 'Tab or Enter moves down the list. Paste a team sheet to fill it in one go.',
    'ui.pointed': "Pointed",
    'ui.powered-by': "Powered by",
    'ui.press': "Press",
    'ui.free-plan': "Free Plan",
    'ui.coach-tools': "Coach Tools",
    'ui.ct-work': "Work on",
    'ui.ct-yours': "Your work",
    'ui.ct-here': "You're here",
    'ui.ct-board-desc': "Formations, movements and coaching points",
    'ui.ct-image-desc': "Draw lines, zones and highlights over a match photo",
    'ui.ct-session-desc': "Build a session from your drills, and the shared library",
    'ui.ct-analyses-desc': "Every board and photo you have saved",
    'ui.ct-hint': 'Pick where you want to work.',
    'ui.share-in-library': 'Share in library',
    'ui.share-in-library-sub': 'Coaches can add it to their own sessions',
    'ui.ct-drills': 'My Drills',
    'ui.ct-sessions': 'My Sessions',
    'ui.ct-drills-desc': 'Every drill you have built',
    'ui.ct-sessions-desc': 'Full sessions you have planned',
    'ui.ct-create': 'Create',
    'ui.ct-browse': 'Explore',
    'ui.drill-library': 'Drill Library',
    'lib.new': 'NEW',
    'lib.drillsWord': 'Drills',
    'lib.countDrills': '{n}+ drills',
    'lib.browse': 'Browse the library',
    'lib.panelSub': 'Browse drills from other coaches',
    'lib.panelSubCount': '{n}+ drills from other coaches',
    'lib.cardDesc': 'Browse drills other coaches have built, watch the animation, and add the ones you like to your own drills.',
    'lib.take': 'Add to my drills',
    'lib.shareAll': 'Share my drills',
    'lib.shareAllHelp': 'Let other coaches find them in the Drill Library. Drills you mark individually keep their own setting.',

    // Settings · Account
    'settings.account': 'Account',
    'settings.yourName': 'Your name',
    'settings.yourNameHelp': 'Coaches see this on the drills you share.',
    'settings.emailAddress': 'Email address',
    'settings.emailAddressHelp': 'We send a link to the new address. The change happens once you open it.',
    'settings.currentPassword': 'Current password',
    'settings.password': 'Password',
    'settings.passwordHelp': 'We send a reset link to your email address.',
    'settings.sendResetLink': 'Send reset link',
    'settings.googleNote': 'You sign in with Google, so your email address and password live in your Google account.',
    'settings.nameSaved': 'Name saved.',
    'settings.emailLinkSent': 'Check {email} and open the link to finish the change.',
    'settings.resetSent': 'Reset link sent to {email}.',
    'settings.errNeedName': 'Enter a name.',
    'settings.errNeedEmail': 'Enter an email address.',
    'settings.errNeedPassword': 'Enter your current password.',
    'settings.errWrongPassword': 'That password is not right.',
    'settings.errBadEmail': 'That does not look like an email address.',
    'settings.errEmailTaken': 'Another account already uses that address.',
    'settings.errStale': 'For safety, sign out and back in, then try again.',
    'settings.errTooMany': 'Too many attempts. Try again in a few minutes.',
    'settings.errNetwork': 'Network error. Check your connection.',
    'settings.errGeneric': 'That did not work. Please try again.',
    'lib.promoEyebrow': 'New in Session Builder',
    'lib.promoTitle': 'The Drill Library is open.',
    'lib.promoSub': 'built by other coaches — browse them, watch the animations, and add the ones you like straight to your own drills.',
    'ui.ct-library-desc': 'Drills other coaches have published, ready to copy',
    "ui.ball-plain": "Plain",
    "ui.ball-classic": "Classic",
    "ui.ball-ghost": "Ghost",
    "panel.ball": "Ball",
    "fb.hint.ball": "Pick a ball, then click where you want it.",
    "fb.ball.plain": "A clean ball, no markings",
    "fb.ball.classic": "Black and white panels",
    "fb.ball.ghost": "Where the ball ends up, not where it is",
    "fb.group.zones": "Zones",
    "fb.group.arrows": "Arrows",
    "fb.group.elements": "Elements",
    "fb.group.animate": "Animate",
    "fb.hint.zones": "Pick a zone, then click where you want it.",
    "fb.hint.arrows": "Pick an arrow, then drag where you want it.",
    "fb.hint.players": "Pick who, then click to place them.",
    "fb.hint.elements": "Pick a piece of kit, then click to place it.",
    "fb.hint.highlight": "Pick a way to draw the eye.",
    "fb.hint.text": "Pick what to write, then click to place it.",
    "fb.zone.possession": "Possession box — 4v3, 5v2",
    "fb.zone.space": "Open space to attack or protect",
    "fb.zone.square": "Rough box drawn by hand — 2v2",
    "fb.zone.press": "Pressing trap or trigger area",
    "fb.zone.net-zone": "Triangle between three players",
    "fb.zone.freeform": "Draw your own shape, point by point",
    "fb.arrow.run": "A player moving without the ball",
    "fb.arrow.pass": "The ball played to a team-mate",
    "fb.arrow.line": "A plain line, no arrowhead",
    "fb.item.player-a": "Your team",
    "fb.item.player-b": "The opposition",
    "fb.item.player-joker": "Neutral — plays for whoever has the ball",
    "fb.item.referee": "Match official",
    "fb.item.mark-player": "Ring a player in the photo",
    "fb.item.detect-player": "Find the players in the photo automatically",
    "fb.item.cone": "Standard upright training cone",
    "fb.item.disc-cone": "Flat disc marker",
    "fb.item.small-goal": "Small goal",
    "fb.item.ladder": "Agility ladder",
    "fb.item.pole": "Slalom pole",
    "fb.item.hoop": "Floor hoop",
    "fb.item.mannequin": "Free-kick mannequin",
    "fb.item.logo-btn": "Upload a badge or logo onto the pitch",
    "fb.item.spotlight": "Spotlight on a single player",
    "fb.item.focus-btn": "Darken the photo, keep the marked players lit",
    "fb.item.link": "Link two players with a line",
    "fb.item.pair": "Ring two players as a pair",
    "fb.item.vision": "Cone showing what a player can see",
    "fb.item.zoom": "Magnify part of the photo",
    "fb.item.textbox": "A box of plain text",
    "fb.item.headline": "A title with a line beneath it",
    "fb.item.tag": "Stat callout on a leader line",
    "fb.item.marker": "Ring and beam marking a player",
    "ui.handmade-square": "Handmade square",
    "fb.theme-feedback": "How does light mode feel?",
    'ui.rectangle': "Rectangle",
    'ui.resize': "Resize",
    'ui.right': "→ Right",
    'ui.rondo': "Rondo",
    'ui.rounded': "Rounded",
    'ui.run': "Run",
    'ui.save': "Save",
    'ui.save-17': "Save 17%",
    'ui.save-analysis': "Save Analysis",
    'ui.save-this-colour': "Save this colour",
    'ui.save-to-the-cloud': "Save to the cloud",
    'ui.scale': "Scale",
    'ui.player-size': "Player size",
    'ui.send-feedback': "Send Feedback",
    'ui.send-reset-link': "Send Reset Link",
    'ui.session-drills': "Session drills",
    'ui.set-as-default-arrow': "★ Set as default arrow",
    'ui.setup-amp-instructions': "(setup & instructions)",
    'ui.shared-analysis': "Shared analysis",
    'ui.sharp': "Sharp",
    'ui.show-arms': "Show arms",
    'ui.show-pitch': "Show pitch",
    'ui.show-tactica-football-watermark': "Show tactica.football watermark",
    'ui.sign-in': "Sign In",
    'ui.sign-in-to-keep-your-drills-and-sessions-in-': "Sign in to keep your drills and sessions in your library and access them from anywhere.",
    'ui.settings': 'Settings',
    'ui.back-to-app': 'Back to the app',
    'ui.sign-out': "Sign Out",
    'ui.sign-up': "Sign Up",
    'ui.sign-up-to-edit': "Sign up to edit",
    'ui.smaller-file-size': "smaller file size",
    'ui.soft': "Soft",
    'ui.solid': "Solid",
    'ui.space': "Space",
    'ui.square': "Square",
    'ui.straight': "Straight",
    'ui.stripes': "Stripes",
    'ui.strong': "Strong",
    'ui.submit-review': "Submit Review",
    'ui.switch': "Switch",
    'ui.switch-mode': "Switch mode?",
    'ui.switching-will-erase-your-current-work-are-y': "Switching will erase your current work. Are you sure?",
    'ui.tactical-board': "Tactical Board",
    'ui.this-cannot-be-undone': "This cannot be undone.",
    'ui.this-feature': "This feature",
    'ui.this-is-a-beta-your-feedback-shapes-what-com': "This is a beta — your feedback shapes what comes next.",
    'ui.tilt-x': "Tilt X",
    'ui.tilt-y': "Tilt Y",
    'ui.top': "↑ Top",
    'ui.upgrade-to-analyst': "Upgrade to Analyst",
    'ui.upload-a-match-screenshot-or-tactical-image-': "Upload a match screenshot or tactical image to start your analysis.",
    'ui.upload-image': "Upload Image",
    'ui.vertical': "Vertical",
    'ui.vertical-grid': "Vertical grid",
    'ui.very-round': "Very round",
    'ui.welcome-to-session-builder': "Welcome to Session Builder",
    'ui.your-feedback-shapes-what-we-build-next': "Your feedback shapes what we build next",
    'ui.your-review-may-be-featured-on-our-website': "Your review may be featured on our website",

    // ── Phase 2: toolbar, panels and forms ──
    'tab.editTeam': 'Edit Team',
    'tab.drill': 'Drill',
    'tab.pitch': 'Pitch',
    'tab.selection': 'Selection',
    'acc.teamAppearance': 'Team appearance',
    'acc.formation': 'Formation',
    'ui.formationBack': 'Back {n}',
    'ui.formationPick': 'Choose a formation',
    'acc.kitColour': 'Kit colour',
    'top.save': 'Save',
    'top.saveDrill': 'Save Drill',
    'top.saveSession': 'Save Session',
    'top.export': 'Export',
    'field.alignment': "Alignment",
    'field.arm-rotation': "Arm rotation",
    'field.background': "Background",
    'field.background-all-players': "Background (all players)",
    'field.background-colour': "Background colour",
    'field.bar-colour': "Bar Colour",
    'field.body-size': "Body Size",
    'field.border': "Border",
    'field.border-colour': "Border colour",
    'field.border-colour-all-players': "Border colour (all players)",
    'field.border-style': "Border style",
    'field.colour': "Colour",
    'field.content': "Content",
    'field.corners': "Corners",
    'field.curvature': "Curvature",
    'field.description': "Description",
    'field.edges': "Edges",
    'field.fill-colour': "Fill colour",
    'field.fill-style': "Fill style",
    'field.font-size': "Font size",
    'field.handles': "Handles",
    'field.head-size': "Head size",
    'field.height': "Height",
    'field.jersey-style': "Jersey style",
    'field.jersey-style-all-players': "Jersey style (all players)",
    'field.label': "Label",
    'field.line-colour': "Line colour",
    'field.line-style': "Line style",
    'field.name': "Name",
    'field.name-background': "Name background",
    'field.name-colour': "Name colour",
    'field.name-size': "Name size",
    'field.name-your-analysis': "Name your analysis",
    'field.number': "Number",
    'field.opacity': "Opacity",
    'field.perspective': "Perspective",
    'field.purpose': "Purpose",
    'field.ring': "Ring",
    'field.rotation': "Rotation",
    'field.secondary-colour': "Secondary colour",
    'field.secondary-colour-all-players': "Secondary colour (all players)",
    'field.shape': "Shape",
    'field.size': "Size",
    'field.size-all-players': "Size (all players)",
    'field.style': "Style",
    'field.text-colour': "Text colour",
    'field.text-position': "Text position",
    'field.title': "Title",
    'field.title-size': "Title Size",
    'field.type': "Type",
    'field.value': "Value",
    'field.value-colour': "Value colour",
    'field.width': "Width",
    'form.category': "Category",
    'form.coaching-points': "Coaching points",
    'form.description': "Description",
    'form.drill-name': "Drill name",
    'form.duration-min': "Duration (min)",
    'form.equipment': "Equipment",
    'form.number-of-players': "Number of players",
    'form.objectives': "Objectives",
    'form.players': "Players",
    'form.progression-variants': "Progression / variants",
    'form.session-name': "Session name",
    'panel.add-a-drill-to-this-session': "Add a drill to this session",
    'panel.arrow-line': "Arrow / Line",
    'panel.callout': "Callout",
    'panel.chain-link': "Chain link",
    'panel.disc-cone': "Disc cone",
    'panel.headline': "Headline",
    'panel.highlight': "Highlight",
    'panel.hoop': "Hoop",
    'panel.image-analysis': "Image Analysis",
    'panel.ladder': "Ladder",
    'panel.line-colour': "Line colour",
    'panel.logo': "Logo",
    'panel.mannequin': "Mannequin",
    'panel.marker': "Marker",
    'panel.options': "Options",
    'panel.pitch-colour': "Pitch colour",
    'panel.player': "Player",
    'panel.general': "General",
    'panel.jersey': "Jersey",
    'panel.player-s-vision': "Player's Vision",
    'panel.pole': "Pole",
    'panel.referee': "Referee",
    'panel.rotation': "Rotation",
    'panel.side-pitch': "Side Pitch",
    'panel.size': "Size",
    'panel.size-orientation': "Size & Orientation",
    'panel.text': "Text",
    'panel.unit': "Unit",
    'panel.watermark': "Watermark",
    'panel.zoom': "Zoom",
    'tool.arrow': "Arrow",
    'tool.away': "Away",
    'tool.ball': "Ball",
    'tool.callout': "Callout",
    'tool.chain': "Chain",
    'tool.clear-all': "Clear All",
    'tool.cone': "Cone",
    'tool.connect': "Connect",
    'tool.detect-player': "Detect Player",
    'tool.detect': "Detect",
    'tool.disc': "Disc",
    'tool.free-zone': "Free Zone",
    'tool.goal': "Goal",
    'tool.headline': "Headline",
    'tool.highlight': "Highlight",
    'tool.focus': "Focus",
    'focus.hint': "Click the players you want to keep lit",
    'tool.home': "Home",
    'tool.hoop': "Hoop",
    'tool.joker': "Joker",
    'tool.ladder': "Ladder",
    'tool.logo': "Logo",
    'tool.mannequin': "Mannequin",
    'tool.marker': "Marker",
    'tool.pair': "Pair",
    'tool.pole': "Pole",
    'tool.referee': "Referee",
    'tool.select': "Select",
    'tool.step': "Step",
    'tool.text': "Text",
    'tool.undo': "Undo",
    'tool.unit': "Unit",
    'tool.vision': "Vision",
    'tool.zone': "Zone",
    'tool.zoom': "Zoom",
    'toolgroup.actions': "Actions",
    'toolgroup.animation': "Animation",
    'toolgroup.annotations': "Annotations",
    'toolgroup.essentials': "Essentials",
  },
};

function readStored() {
  try { const v = localStorage.getItem(STORE_KEY); return LANGS[v] ? v : null; }
  catch (e) { return null; }
}
function detect() {
  const list = navigator.languages && navigator.languages.length
    ? navigator.languages : [navigator.language || 'en'];
  for (const l of list) {
    const base = String(l).toLowerCase().split('-')[0];
    if (LANGS[base]) return base;
  }
  return 'en';
}

// How we arrived at the language, captured HERE and never recomputed: the
// moment setLang() persists a choice, readStored() can no longer tell a coach's
// pick apart from our own guess. The admin needs that distinction to know
// whether detection is working or people are correcting it.
let _langSource = 'detected';
let _lang = (() => {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q && LANGS[q]) { _langSource = 'url'; return q; }
  } catch (e) {}
  const stored = readStored();
  if (stored) { _langSource = 'chosen'; return stored; }
  return detect();
})();
// The browser's own preference, kept even after an override, so "we guessed de,
// they switched to en" is visible rather than inferred.
const _browserLang = detect();

export function getLang() { return _lang; }
// True only when the coach picked a language themselves; detection is a guess.
export function hasExplicitLang() { return !!readStored(); }

export function t(key, fallback) {
  const d = STRINGS[_lang] || STRINGS.en;
  return (key in d) ? d[key] : (STRINGS.en[key] ?? fallback ?? key);
}
// Strict lookup: undefined when the key is unknown in BOTH dictionaries, so
// applyI18n can leave the existing markup in place instead of painting the
// raw key onto the screen.
function tStrict(key) {
  const d = STRINGS[_lang] || STRINGS.en;
  if (key in d) return d[key];
  if (key in STRINGS.en) return STRINGS.en[key];
  return undefined;
}

// t() with {placeholder} substitution, so a message keeps one dictionary entry
// instead of being glued together from fragments that translate badly.
export function tf(key, vars = {}, fallback) {
  let out = t(key, fallback);
  for (const k in vars) out = out.split('{' + k + '}').join(String(vars[k]));
  return out;
}

// Non-English dictionaries live in js/i18n/<lang>.js and are fetched the first
// time that language is used, so a visitor only downloads the one they read.
// English is inline above and always available, which is why applyI18n can run
// synchronously on first paint.
const _loading = new Map();
export function loadLang(lang) {
  if (lang === 'en' || STRINGS[lang]) return Promise.resolve(STRINGS[lang]);
  if (_loading.has(lang)) return _loading.get(lang);
  const p = import(`./i18n/${lang}.js?v=45`)
    .then(m => { STRINGS[lang] = m.default; return STRINGS[lang]; })
    .catch(e => { console.warn('[i18n] could not load', lang, e); return null; });
  _loading.set(lang, p);
  return p;
}

export function setLang(lang, { persist = true } = {}) {
  if (!LANGS[lang]) return;
  const from = _lang;
  _lang = lang;
  if (persist) _langSource = 'chosen';
  if (persist) { try { localStorage.setItem(STORE_KEY, lang); } catch (e) {} }
  document.documentElement.lang = lang;
  document.documentElement.dir = RTL_LANGS.has(lang) ? 'rtl' : 'ltr';
  // Paint immediately when the dictionary is already in memory; otherwise fetch
  // it first so we never flash a half-translated UI.
  const done = () => {
    applyI18n();
    window.dispatchEvent(new CustomEvent('tactica:langchange', {
      detail: { lang, from, browserLang: _browserLang },
    }));
  };
  if (lang === 'en' || STRINGS[lang]) done(); else loadLang(lang).then(done);
}

// Walks the DOM and fills in anything tagged. data-i18n sets text,
// data-i18n-html sets markup (for strings with <strong>), and
// data-i18n-attr="placeholder:key,title:key" sets attributes.
// Keep every .lang-switch in sync — there is one on the gate and one in the
// account menu, and both must show the active language.
function paintSwitches() {
  // One <select> per switcher (gate + account menu). Populated here rather than
  // in markup so adding a language is a single entry in LANGS.
  document.querySelectorAll('.lang-select').forEach(sel => {
    if (sel.options.length !== Object.keys(LANGS).length) {
      sel.innerHTML = Object.entries(LANGS)
        .map(([code, name]) => `<option value="${code}">${LANG_FLAGS[code] || ''} ${name}</option>`).join('');
    }
    sel.value = _lang;
  });
}

export function applyI18n(root = document) {
  paintSwitches();
  root.querySelectorAll('[data-i18n]').forEach(el => {
    const v = tStrict(el.dataset.i18n);
    if (v !== undefined) el.textContent = v;
  });
  root.querySelectorAll('[data-i18n-html]').forEach(el => {
    const v = tStrict(el.dataset.i18nHtml);
    if (v !== undefined) el.innerHTML = v;
  });
  root.querySelectorAll('[data-i18n-attr]').forEach(el => {
    el.dataset.i18nAttr.split(',').forEach(pair => {
      const [attr, key] = pair.split(':').map(s => s.trim());
      const v = attr && tStrict(key);
      if (v !== undefined && v !== false) el.setAttribute(attr, v);
    });
  });
}

document.documentElement.lang = _lang;
// Set before first paint, not in _boot — an Arabic visitor must never see the
// page render LTR and then jump.
document.documentElement.dir = RTL_LANGS.has(_lang) ? 'rtl' : 'ltr';
function _boot() {
  if (_lang === 'en') { applyI18n(); return; }
  loadLang(_lang).then(() => applyI18n());
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', _boot);
} else {
  _boot();
}
window.__tacticaSetLang = setLang;
window.__tacticaGetLang = getLang;
// Read by firestore.js when it stamps a session. Deliberately a function, not
// a value: the coach can switch language before the auth flow logs the session.
window.__tacticaLangMeta = () => ({
  lang: _lang,
  langSource: _langSource,
  browserLang: _browserLang,
});
