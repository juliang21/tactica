import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import re, subprocess, sys
ref = sys.argv[1] if len(sys.argv) > 1 else None
if ref and ref.endswith('.html'):
    src = open(ref, encoding='utf-8').read()
elif ref:
    src = subprocess.run(['git','show',f'{ref}:admin.html'],capture_output=True,text=True,
          cwd=ROOT).stdout
else:
    src = open(os.path.join(ROOT, 'admin.html'),encoding='utf-8').read()
assert src, f'could not read admin.html at {ref}'

shim = """import { initializeApp, getAuth, setPersistence, browserLocalPersistence,
         signInWithPopup, GoogleAuthProvider, onAuthStateChanged,
         getFirestore, collection, query, orderBy, where, limit, startAfter,
         getDocs, doc, getDoc, __load, __stats } from '/scripts/admin-harness/shim.js';
await __load('/_x_fixture.json');"""
out, n = re.subn(r"import \{ initializeApp \}[^\n]*\nimport \{ getAuth[^\n]*\nimport \{ getFirestore[^\n]*\n",
                 shim + "\n", src, count=1)
assert n == 1, 'import block not matched'

probe = r"""
<div id="harness" style="position:fixed;inset:auto 0 0 0;z-index:99999;background:#000;color:#0f0;
     font:12px/1.5 monospace;padding:12px;max-height:50vh;overflow:auto;white-space:pre"></div>
<script type="module">
import { __stats } from '/scripts/admin-harness/shim.js';
const t0 = performance.now();
await new Promise(res => {
  const s = Date.now();
  (function tick(){
    const done = document.getElementById('users-table')?.children.length > 0;
    if (done || Date.now()-s > 25000) return res();
    setTimeout(tick, 100);
  })();
});
const ms = Math.round(performance.now()-t0);

// The All-active series, read as plotted geometry. A dashboard with no data
// draws a FLAT line: every y identical. That is the exact failure that shipped
// unnoticed, so it is the thing the harness has to be able to see.
const path = [...document.querySelectorAll('#wau-plot path')]
  .find(p => (p.getAttribute('stroke')||'').toUpperCase() === '#34D399');
const ys = path ? [...path.getAttribute('d').matchAll(/[\d.]+\s+([\d.]+)/g)].map(m=>parseFloat(m[1])) : [];
const distinctY = new Set(ys.map(y=>y.toFixed(1))).size;

const R = [];
const check = (n,p,d) => R.push(`${p?'PASS':'FAIL'}  ${n}${d?'  — '+d:''}`);
const rows = document.getElementById('users-table')?.children.length || 0;
const title = document.getElementById('users-table-title')?.textContent || '';

check('dashboard rendered', rows > 0, `All Coaches rows: ${rows}`);
check('coach count non-zero', !/\(0\)/.test(title), title);
check('WAU series drawn', ys.length > 0, `${ys.length} plotted points`);
check('WAU is NOT a flat line', distinctY > 1,
      `distinct y values: ${distinctY}${ys.length?` (min ${Math.min(...ys)}, max ${Math.max(...ys)})`:''}`);
check('finished before timeout', ms < 25000, `${ms}ms`);
R.push('');
R.push(`load ${ms}ms · ${__stats.queries} queries · ${__stats.docsRead.toLocaleString()} docs`);
// Comparable figures, so a change can be diffed against the known-good run
// rather than merely "looking fine".
const txt = id => (document.getElementById(id)?.textContent || '').replace(/\s+/g,' ').trim().slice(0,90);
const NUMS = {
  coachesTitle: title.trim(),
  wauY: ys.map(y=>y.toFixed(1)).join(','),
  milestone: txt('milestone-top'),
  sessionStats: txt('session-stats'),
  featureStats: txt('key-features'),
  useCase: txt('usecase'),
};
R.push('');
R.push('NUMBERS (diff these between versions):');
Object.entries(NUMS).forEach(([k,v]) => R.push(`  ${k}: ${v}`));
R.push('');
R.push(`VERDICT: ${R.some(l=>l.startsWith('FAIL')) ? 'FAIL' : 'PASS'}`);
document.getElementById('harness').textContent = R.join('\n');
window.__harness = { ms, queries:__stats.queries, docs:__stats.docsRead, distinctY, NUMS,
                     pass: !R.some(l=>l.startsWith('FAIL')), results:R };
</script>
"""
out = out.replace('</body>', probe + '</body>', 1)
open(os.path.join(ROOT, '_x_admin_harness.html'),'w',encoding='utf-8').write(out)
print(f'harness built from {ref or "working tree"}')
