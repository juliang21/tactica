# Admin harness — run admin.html for real, with real numbers

The admin is auth-gated, so it has never been possible to simply open it and
look. Every change to its data layer was therefore shipped unseen, and one of
them silently zeroed the Weekly Active Coaches chart. This exists so that
cannot happen quietly again.

It runs the REAL `admin.html` (not a copy) against an in-memory Firestore
backed by a fixture of real production documents, with auth stubbed.

    node   scripts/admin-harness/make-fixture.js      # writes _x_fixture.json
    python3 scripts/admin-harness/build.py            # harness from working tree
    python3 scripts/admin-harness/build.py <git-ref>  # or from any commit
    python3 scripts/admin-harness/build.py path.html  # or any file

Then open `/_x_admin_harness.html` on the preview server. A black panel at the
bottom prints pass/fail plus load time, query count, documents read, and a
NUMBERS block to diff between versions.

## What it checks
- the dashboard renders at all (All Coaches has rows)
- the coach count is not zero
- the WAU series is drawn, and is **not a flat line** (the exact failure that
  shipped: a chart with no data draws every point at the same y)
- it finishes before the timeout

## Working practice
Capture the NUMBERS block from the current `main` first, then from the change.
They should be identical unless the change is meant to move a number. That is
how the actions-split fix was verified: same coaches, same WAU geometry, same
session stats, fewer documents read.

## Known blind spot — read this before trusting a PASS
The shim models query semantics (filters, ordering, the "inequality field must
be ordered first" rule, cursors, limits) but **not the real backend**: no
security rules, no composite-index availability, no network. A query that the
real Firestore would reject passes here.

This is not hypothetical. Commit `ebd8d58` shipped broken in production and
this harness passes it, which is how we know that failure was environmental
rather than logic. For that class of bug you need either the Firestore
emulator (needs Java, not installed on this machine) or the browser console
from a real admin load.

`_x_fixture.json` contains real coach emails. It is gitignored. Do not commit it.
