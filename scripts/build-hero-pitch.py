#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Writes images/hero-pitch.svg, the turf behind the landing hero.
# Run by hand after changing the play or the framing:  python3 scripts/build-hero-pitch.py
#
# Draws a football pitch seen from a low angle, by projecting real pitch
# metres through a homography instead of faking the angle with a CSS tilt.
# A CSS tilt leaves the corners of the viewport empty; a projected quad can
# be pushed past every edge, which is what "fills the page" needs.
import math

W, H = 1600, 900          # viewBox
PL, PW = 105.0, 68.0      # pitch, in metres

# The four pitch corners, in screen space. All four sit outside the viewBox,
# so the turf runs off every edge however the window is shaped.
QUAD = [(120, 236), (1470, 170), (1700, 1062), (-80, 958)]
#        far-left     far-right   near-right    near-left

def homography(src, dst):
    A, b = [], []
    for (x, y), (u, v) in zip(src, dst):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); b.append(v)
    n = 8
    for i in range(n):                      # Gaussian elimination, partial pivot
        p = max(range(i, n), key=lambda r: abs(A[r][i]))
        A[i], A[p] = A[p], A[i]; b[i], b[p] = b[p], b[i]
        for r in range(i + 1, n):
            f = A[r][i] / A[i][i]
            for c in range(i, n): A[r][c] -= f * A[i][c]
            b[r] -= f * b[i]
    h = [0.0] * n
    for i in range(n - 1, -1, -1):
        h[i] = (b[i] - sum(A[i][c] * h[c] for c in range(i + 1, n))) / A[i][i]
    return h + [1.0]

Hm = homography([(0, 0), (PL, 0), (PL, PW), (0, PW)], QUAD)

def P(x, y):
    a, b, c, d, e, f, g, i, j = Hm
    w = g * x + i * y + j
    return ((a * x + b * y + c) / w, (d * x + e * y + f) / w)

def fmt(p): return '%.1f %.1f' % p

def poly(pts, close=True):
    d = 'M ' + ' L '.join(fmt(P(*p)) for p in pts)
    return d + (' Z' if close else '')

def arc(cx, cy, r, a0=0, a1=360, n=64):
    """A circle on the ground is an ellipse once projected, so sample it."""
    pts = [(cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a)))
           for a in [a0 + (a1 - a0) * k / n for k in range(n + 1)]]
    return poly(pts, close=(a1 - a0) >= 359)

def depth(y):
    """0 at the far touchline, 1 at the near one. Drives marker size."""
    return y / PW

# ── turf ────────────────────────────────────────────────────────────────────
out = []
out.append('<path d="%s" fill="#15351F"/>' % poly([(0,0),(PL,0),(PL,PW),(0,PW)]))
band = PL / 14.0
for k in range(14):
    if k % 2:
        x0, x1 = k * band, (k + 1) * band
        out.append('<path d="%s" fill="#1B4228"/>' % poly([(x0,0),(x1,0),(x1,PW),(x0,PW)]))

# ── markings ────────────────────────────────────────────────────────────────
L = []
L.append(poly([(0,0),(PL,0),(PL,PW),(0,PW)]))
L.append(poly([(PL/2,0),(PL/2,PW)], close=False))
L.append(arc(PL/2, PW/2, 9.15))
for sx in (0, PL):
    s = 1 if sx == 0 else -1
    L.append(poly([(sx,13.84),(sx+s*16.5,13.84),(sx+s*16.5,54.16),(sx,54.16)], close=False))
    L.append(poly([(sx,24.84),(sx+s*5.5,24.84),(sx+s*5.5,43.16),(sx,43.16)], close=False))
    # the D: the part of the penalty arc outside the box
    cx = sx + s * 11.0
    a = math.degrees(math.acos(5.5 / 9.15))
    L.append(arc(cx, PW/2, 9.15, -a, a) if s > 0 else arc(cx, PW/2, 9.15, 180-a, 180+a))
for (cx, cy, a0) in [(0,0,0), (PL,0,90), (PL,PW,180), (0,PW,270)]:
    L.append(arc(cx, cy, 1.0, a0, a0+90))
out.append('<g fill="none" stroke="rgba(255,255,255,.52)" stroke-width="2.4" '
           'stroke-linejoin="round">%s</g>'
           % ''.join('<path d="%s"/>' % d for d in L))
out.append('<g fill="rgba(255,255,255,.52)">%s</g>' % ''.join(
    '<circle cx="%.1f" cy="%.1f" r="3"/>' % P(x, PW/2) for x in (PL/2, 11.0, PL-11.0)))

# ── the play ────────────────────────────────────────────────────────────────
# 4-3-3 against a back four, the ball at the pivot, one switch out to the
# right wing and two runners arriving.
HOME = [('1',6,34),('2',24,10),('5',19,26),('6',19,43),('3',24,58),
        ('8',40,17),('4',36,34),('10',42,51),('7',72,11),('9',76,34),('11',73,57)]
AWAY = [('1',100,34),('2',88,13),('5',91,27),('6',91,41),('3',88,55),
        ('8',66,21),('4',64,34),('10',66,47),('7',50,16),('9',48,34),('11',50,52)]
RUNS = [((64,15),(72,11)), ((69,36),(76,34)), ((65,55),(73,57))]

for (a, b) in RUNS:
    mid = ((a[0]+b[0])/2, (a[1]+b[1])/2 - 2.2)
    pts = [(a[0]+(b[0]-a[0])*t/12 + (mid[0]-(a[0]+b[0])/2)*math.sin(math.pi*t/12),
            a[1]+(b[1]-a[1])*t/12 + (mid[1]-(a[1]+b[1])/2)*math.sin(math.pi*t/12))
           for t in range(13)]
    out.append('<path d="%s" fill="none" stroke="#FFFFFF" stroke-width="9" '
               'stroke-linecap="round" opacity=".26"/>' % poly(pts, close=False))

pass_pts = [(36,33),(46,26),(58,17),(69,12)]
out.append('<path d="%s" fill="none" stroke="#34D399" stroke-width="5" '
           'stroke-linecap="round"/>' % ('M ' + fmt(P(*pass_pts[0])) + ' C ' +
           ' '.join(fmt(P(*p)) for p in pass_pts[1:])))
hx, hy = P(69, 12)
px, py = P(64, 15)
ang = math.degrees(math.atan2(hy - py, hx - px))
out.append('<g transform="translate(%.1f %.1f) rotate(%.1f)">'
           '<path d="M -13 -9 L 4 0 L -13 9" fill="none" stroke="#34D399" '
           'stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>'
           % (hx, hy, ang))

def discs(players, fill, ring, num):
    s = []
    for n, x, y in sorted(players, key=lambda p: p[2]):   # far ones first
        cx, cy = P(x, y)
        r = 15 + 13 * depth(y)        # nearer players read bigger
        s.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s" stroke="%s" '
                 'stroke-width="2"/>' % (cx, cy, r, fill, ring))
        s.append('<text x="%.1f" y="%.1f" text-anchor="middle" fill="%s" '
                 'font-family="Manrope, system-ui, sans-serif" font-weight="700" '
                 'font-size="%.1f">%s</text>' % (cx, cy + r * 0.36, num, r * 1.02, n))
    return ''.join(s)

ball = P(36, 33)
out.append('<circle cx="%.1f" cy="%.1f" r="7" fill="#FFFFFF"/>' % ball)
out.append(discs(AWAY, '#D8453C', 'rgba(255,255,255,.85)', '#FFFFFF'))
out.append(discs(HOME, '#2F6FE0', 'rgba(255,255,255,.85)', '#FFFFFF'))

svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" '
       'preserveAspectRatio="xMidYMid slice" role="img" '
       'aria-label="A Tactica board: a 4-3-3 switching the ball out to the right wing">'
       '<rect width="%d" height="%d" fill="#111111"/>%s</svg>' % (W, H, W, H, ''.join(out)))
import os
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                   'images', 'hero-pitch.svg')
open(out, 'w').write(svg)
print('bytes', len(svg))
