import { begin, go, status, openCalls, held, settled, noErrors } from '../live-help.mjs';
export async function theTabIsClosedWhileItConnects(lab) {
  const real = lab.services.studyBuddyLive, kid = await lab.student(), id = await lab.worksheet(kid); let started = 0;
  lab.services.studyBuddyLive = { handler: async (req, res) => { if (req.body?.action === 'start') { started++; await lab.wait(1200); } return real.handler(req, res); } };
  try { const { page } = await begin(lab, { user: kid, id, start: false }); await page.click('#liveStartBtn'); for (let i = 0; i < 100 && !started; i++) await lab.wait(50); await page.close(); await lab.wait(4000); lab.note(await held(lab), 'made', lab.voice.calls.length); lab.ok('nothing left open', !openCalls(lab) && !(await held(lab)).sessions, lab.voice.calls); }
  finally { lab.services.studyBuddyLive = real; }
}
/* Thirty pupils press Start in the same second. */
export async function aClassOfThirty(lab) {
  const require = lab.require, L = require('./live-service'), R = require('./live-repository'); let n = 0, open = new Set(), most = 0;
  const svc = L.createLiveService({ auth: { verifyIdToken: async t => ({ uid: t, email: t + '@example.com', email_verified: true, firebase: { sign_in_provider: 'google.com' } }) }, appCheck: { verifyToken: async () => ({ appId: L.APP_ID }) }, repository: R.createRepository(lab.db), report: c => lab.note('reported ' + c),
    provider: { create: async () => { await lab.wait(300); const sessionId = 's' + ++n; open.add(sessionId); most = Math.max(most, open.size); return { sessionId, sdp: 'v=0\r\n' }; }, close: async id => { await lab.wait(80); open.delete(id); } } });
  const sdp = 'v=0\r\nm=audio 9 X\r\n', kids = Array.from({ length: 30 }, (_, i) => 'kid' + i); await Promise.all(kids.map(k => lab.db.collection('tutorWorksheets').doc('w' + k).set({ ownerUid: k, level: 'P5' })));
  const call = async (uid, body) => { const h = { authorization: 'Bearer ' + uid, 'x-firebase-appcheck': 'app', origin: 'https://polymathlc.github.io', 'content-type': 'application/json' }; let out; const res = { set() { return res; }, on() {}, status(c) { res.c = c; return res; }, json(j) { out = { status: res.c, j }; return res; }, send() { return res; } }; const t = Date.now(); await svc.handler({ method: 'POST', get: k => h[k], body }, res); return { ...out, ms: Date.now() - t }; };
  const a = await Promise.all(kids.map(k => call(k, { action: 'start', worksheetId: 'w' + k, sdp }))); lab.ok('all thirty start', a.every(x => x.status === 200), a.filter(x => x.status !== 200)); lab.note('slowest', Math.max(...a.map(x => x.ms)), 'at once', most);
  const b = await Promise.all(kids.map((k, i) => call(k, { action: 'stop', sessionId: a[i].j.sessionId }))); lab.ok('all thirty end', b.every(x => x.j.stopped === true) && !open.size, open.size);
  // one pupil presses again and again on four devices
  const c = await Promise.all([1, 2, 3, 4].map(() => call('kid0', { action: 'start', worksheetId: 'wkid0', sdp }))); await lab.wait(400); lab.note('four at once', c.map(x => x.status + ' ' + (x.j.error?.code || 'ok'))); lab.ok('one paid call left', open.size === 1, [...open]); lab.ok('one wins', c.filter(x => x.status === 200).length === 1);
  for (const x of c.filter(x => x.status === 200)) await call('kid0', { action: 'stop', sessionId: x.j.sessionId }); lab.ok('and it ends', !open.size, [...open]);
}
/* A trial call that the voice service will never confirm: is it given up one day? */
export async function aSampleCallThatNeverCloses(lab) {
  const S = lab.require('./sample-materials-service'), repo = S.createSampleRepository(lab.db); let t = 1e12, tries = 0;
  const svc = S.createSampleService({ auth: {}, repository: repo, liveProvider: { close: async () => { tries++; throw new Error('no'); } }, teachProvider: {}, questionService: { public: async () => ({ ok: 1 }) }, bucket: {}, now: () => t, report: () => {} });
  await lab.db.collection('sampleMaterialsSessions').doc('x').set({ sessionId: 'dead', liveExpiresAt: t }); for (let i = 0; i < 60; i++) { t += 3600000; await svc.sweep().catch(() => {}); }
  lab.ok('sixty hours later it is not still being tried', tries < 10, tries + ' tries in 60 hours, once at every look');
}
