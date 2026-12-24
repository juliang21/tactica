// In-memory stand-in for the Firestore + Auth web SDKs, backed by a fixture of
// real production documents. Exists so admin.html can actually be RUN and its
// rendered numbers checked, which is the thing that was missing when a change
// shipped that quietly zeroed the Weekly Active Coaches chart.
let FX = null;
export async function __load(url) { FX = await (await fetch(url)).json(); return FX; }
export const __stats = { queries: 0, docsRead: 0 };

export function initializeApp() { return {}; }
export function getFirestore() { return { __db: true }; }
export function getAuth() { return { __auth: true }; }
export const browserLocalPersistence = 'local';
export function setPersistence() { return Promise.resolve(); }
export function signInWithPopup() { return Promise.resolve({ user: ADMIN }); }
export function GoogleAuthProvider() {}
const ADMIN = { uid: 'admin-harness', email: 'juliangenoud@gmail.com' };
export function onAuthStateChanged(_auth, cb) { setTimeout(() => cb(ADMIN), 0); return () => {}; }

export function collection(_db, name) { return { __coll: name }; }
export function doc(_db, coll, id) { return { __doc: `${coll}/${id}` }; }
export function where(field, op, value) { return { t: 'where', field, op, value }; }
export function orderBy(field, dir = 'asc') { return { t: 'order', field, dir }; }
export function limit(n) { return { t: 'limit', n }; }
export function startAfter(d) { return { t: 'after', d }; }
export function query(coll, ...cs) { return { __coll: coll.__coll, cs }; }

export async function getDoc(ref) {
  const v = (FX.docs || {})[ref.__doc] || null;
  return { exists: () => v !== null, data: () => v };
}

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
function matches(row, c) {
  const v = row[c.field];
  switch (c.op) {
    case '>=': return v >= c.value;
    case '<=': return v <= c.value;
    case '>':  return v > c.value;
    case '<':  return v < c.value;
    case '==': return v === c.value;
    case 'in': return c.value.includes(v);
    case 'not-in': return !c.value.includes(v);
    default: throw new Error('unsupported op ' + c.op);
  }
}

export async function getDocs(q) {
  __stats.queries++;
  let rows = (FX[q.__coll] || []).slice();
  const wheres = q.cs.filter(c => c.t === 'where');
  // Firestore refuses a range on one field ordered by another unless that
  // field is ordered first; mirror the rule so the harness cannot pass a
  // query the real backend would reject.
  const ranges = [...new Set(wheres.filter(c => ['>=','<=','>','<'].includes(c.op)).map(c => c.field))];
  const orders = q.cs.filter(c => c.t === 'order');
  if (ranges.length && orders.length && orders[0].field !== ranges[0]) {
    throw new Error(`inequality on "${ranges[0]}" must be ordered first (got "${orders[0].field}")`);
  }
  wheres.forEach(c => { rows = rows.filter(r => matches(r, c)); });
  orders.slice().reverse().forEach(o => {
    rows.sort((a, b) => (o.dir === 'desc' ? -1 : 1) * cmp(a[o.field], b[o.field]));
  });
  const after = q.cs.find(c => c.t === 'after');
  if (after) { const i = rows.indexOf(after.d.__row); if (i >= 0) rows = rows.slice(i + 1); }
  const lim = q.cs.find(c => c.t === 'limit');
  if (lim) rows = rows.slice(0, lim.n);
  __stats.docsRead += rows.length;
  // The document id matters: tactica_users has no uid field, the admin reads
  // it as `uid: d.id`. A synthetic id here silently empties All Coaches.
  return { size: rows.length, docs: rows.map((r, i) => ({ id: r.__id ?? (q.__coll + ':' + i), data: () => r, __row: r })) };
}
