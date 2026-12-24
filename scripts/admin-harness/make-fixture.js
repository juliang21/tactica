// Run from the repo root: node scripts/admin-harness/make-fixture.js
// Paths are resolved from this file, so the repo can live anywhere.
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const admin = require(path.join(ROOT, 'functions/node_modules/firebase-admin'));
const key = require(path.join(ROOT, 'scripts/serviceAccount.json'));
const fs = require('fs');
admin.initializeApp({ credential: admin.credential.cert(key) });
const db = admin.firestore();
const WEEK = 7*24*3600*1000, now = Date.now();
const today = new Date(); today.setHours(0,0,0,0);

(async () => {
  const [users, sessions, actions, aha, reviews] = await Promise.all([
    db.collection('tactica_users').get(),
    db.collection('tactica_sessions').where('timestamp','>=',now-17*WEEK).orderBy('timestamp','desc').get(),
    db.collection('tactica_actions').where('timestamp','>=',today.getTime()).orderBy('timestamp','desc').limit(10000).get(),
    db.collection('tactica_actions').where('action','in',['analysis_started','export','save'])
      .where('timestamp','>=',now-8*WEEK).orderBy('timestamp','desc').limit(10000).get(),
    db.collection('tactica_actions').where('action','in',['review_submitted','review_modal_shown','review_modal_closed'])
      .orderBy('timestamp','desc').limit(5000).get(),
  ]);
  const admins = ['tactica_admin/traffic_sources','tactica_admin/training_stats'];
  const docs = {};
  for (const p of admins) {
    const d = await db.doc(p).get();
    docs[p] = d.exists ? d.data() : null;
  }
  // Merge the action slices, de-duplicated — the harness serves them from one pool.
  const seen = new Set(), allActions = [];
  for (const snap of [actions, aha, reviews]) {
    for (const d of snap.docs) { if (seen.has(d.id)) continue; seen.add(d.id); allActions.push({ __id: d.id, ...d.data() }); }
  }
  const fx = {
    tactica_users: users.docs.map(d => ({ __id: d.id, ...d.data() })),
    tactica_sessions: sessions.docs.map(d => ({ __id: d.id, ...d.data() })),
    tactica_actions: allActions,
    docs,
    meta: { generatedAt: new Date().toISOString() },
  };
  fs.writeFileSync(path.join(ROOT, '_x_fixture.json'), JSON.stringify(fx));
  const mb = (fs.statSync(path.join(ROOT, '_x_fixture.json')).size/1048576).toFixed(1);
  console.log(`fixture written: ${mb} MB`);
  console.log(`  users:    ${fx.tactica_users.length}`);
  console.log(`  sessions: ${fx.tactica_sessions.length}`);
  console.log(`  actions:  ${fx.tactica_actions.length}`);
  console.log(`  admin docs: ${Object.entries(docs).map(([k,v])=>k.split('/')[1]+'='+(v?'present':'absent')).join(', ')}`);
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
