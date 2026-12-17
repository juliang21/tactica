#!/usr/bin/env python3
"""Generate the account menu into every page that carries it.

    python3 scripts/build-chrome.py           # write
    python3 scripts/build-chrome.py --check   # fail if a page is out of step

One source per block — partials/account-trigger.html and
partials/account-menu.html — becomes the markup between the matching
BEGIN/END markers in each page below. Edit the partial, run this, commit
both. Editing a page directly is pointless; the next run overwrites it.

Why a generator and not a shared JS module
------------------------------------------
app/index.html paints the signed-in name and avatar during PARSING, from
window.__authHint, so a returning coach never sees "Sign in" flash before
auth resolves. A JS module mounts after parsing, which brings that flash
back. Generating gives one source of truth AND markup that is already there
when the parser reaches it — the only way to have both without a bundler,
which this project deliberately does not have.

scripts/build-landing.py already works this way for the ten landing pages.

The two variants
----------------
'app'  — /app/, the board. Rows act on the spot.
'away' — any other page. The same row has to travel to the board first, so
         buttons with data-away-href become links, and rows the page cannot
         honour are dropped rather than left dead.

Trigger and menu are separate blocks because they do not sit together on
every page: on the board they are siblings, while the Drill Library carries
the trigger in its header and the menu inside its drawer.
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

BLOCKS = {
    'account-trigger': ROOT / 'partials' / 'account-trigger.html',
    'account-menu': ROOT / 'partials' / 'account-menu.html',
}

# page -> variant. Every page gets every block it has markers for.
PAGES = {
    'app/index.html': 'app',
    'drills-review.html': 'away',
}


def begin(name):
    return ('<!-- BEGIN %s — generated from partials/%s.html by '
            'scripts/build-chrome.py; do not edit here -->' % (name, name))


def end(name):
    return '<!-- END %s -->' % name


def element_span(lines, i):
    """Line range of the element opening at line i.

    Depth-counts <tag ...> against </tag> for that one tag, so a row made of
    an icon, a label and a control is taken whole.
    """
    m = re.match(r'\s*<([a-z]+)', lines[i])
    if not m:
        return i, i
    tag = m.group(1)
    if re.search(r'/>\s*$', lines[i]) or ('</%s>' % tag) in lines[i]:
        return i, i
    depth = 0
    for j in range(i, len(lines)):
        depth += len(re.findall(r'<%s[\s>]' % tag, lines[j]))
        depth -= len(re.findall(r'</%s>' % tag, lines[j]))
        if depth <= 0:
            return i, j
    raise SystemExit('unclosed <%s> at partial line %d' % (tag, i + 1))


def drop_leading_comment(out):
    """A comment explains the row beneath it. When the row goes, it goes too —
    otherwise /app/ ends up carrying a note about a row only the Drill Library
    has, which is exactly the kind of drift this script exists to stop."""
    while out and (out[-1].strip().startswith('<!--') or
                   (out[-1].strip().endswith('-->') and '<!--' not in out[-1])):
        popped = out.pop()
        if popped.strip().startswith('<!--'):
            break


def render(path, variant):
    src = path.read_text(encoding='utf-8')
    src = re.sub(r'^<!-- ─── .*?-->\n', '', src, flags=re.S)   # the partial's own note
    lines = src.split('\n')

    out, i = [], 0
    while i < len(lines):
        line = lines[i]

        only = re.search(r'data-only="(app|away)"', line)
        if only:
            start, stop = element_span(lines, i)
            if only.group(1) == variant:
                out.extend(lines[start:stop + 1])
            else:
                drop_leading_comment(out)
            i = stop + 1
            continue

        if variant == 'away':
            href = re.search(r'data-away-href="([^"]*)"', line)
            if href:
                start, stop = element_span(lines, i)
                chunk = '\n'.join(lines[start:stop + 1])
                chunk = re.sub(r'<button\b', '<a', chunk, count=1)
                chunk = re.sub(r'</button>', '</a>', chunk, count=1)
                chunk = re.sub(r'\s+onclick="[^"]*"', '', chunk, count=1)
                chunk = chunk.replace('<a ', '<a href="%s" ' % href.group(1), 1)
                out.extend(chunk.split('\n'))
                i = stop + 1
                continue
            extra = re.search(r'data-away-class="([^"]*)"', line)
            if extra:
                # (?<![-\w]) or this matches the "class=" inside
                # data-away-class= itself and rewrites the directive instead
                # of the element's real class list.
                line = re.sub(r'(?<![-\w])class="([^"]*)"',
                              lambda mm: 'class="%s %s"' % (mm.group(1), extra.group(1)),
                              line, count=1)

        out.append(line)
        i += 1

    body = '\n'.join(out)
    for attr in ('data-only', 'data-away-href', 'data-away-class'):
        body = re.sub(r'\s+%s="[^"]*"' % attr, '', body)

    # Dropping a row can leave two dividers touching, which draws a double
    # rule. Nothing downstream tidies static markup, so collapse them here.
    body = re.sub(r'((?:[ \t]*<div class="app-menu-divider"></div>\n)){2,}', r'\1', body)

    # Dedent to zero so the partial can be written at whatever indent reads
    # best on its own, and each page re-indents it to wherever its markers sit.
    body = body.rstrip('\n')
    real = [l for l in body.split('\n') if l.strip()]
    base = min((len(l) - len(l.lstrip()) for l in real), default=0)
    return '\n'.join(l[base:] if l.strip() else l for l in body.split('\n'))


def reindent(body, indent):
    if not indent:
        return body
    return '\n'.join(indent + l if l.strip() else l for l in body.split('\n'))


def main():
    check = '--check' in sys.argv
    stale = []

    for rel, variant in PAGES.items():
        path = ROOT / rel
        text = path.read_text(encoding='utf-8')
        for name, partial in BLOCKS.items():
            b, e = begin(name), end(name)
            m = re.search(re.escape(b) + r'(.*?)([ \t]*)' + re.escape(e), text, flags=re.S)
            if not m:
                continue                      # this page does not carry that block
            indent = m.group(2)
            body = reindent(render(partial, variant), indent)
            block = b + '\n' + body + '\n' + indent + e
            new = text[:m.start()] + block + text[m.end():]
            if new != text:
                stale.append('%s:%s' % (rel, name))
                text = new
        if not check:
            path.write_text(text, encoding='utf-8')

    if check:
        if stale:
            raise SystemExit('out of step with the partials: ' + ', '.join(stale))
        print('every page is in step with the partials')
    else:
        print('updated: ' + (', '.join(stale) if stale else 'nothing (already in step)'))


if __name__ == '__main__':
    main()
