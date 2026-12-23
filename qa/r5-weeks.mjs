/* Three weeks of ordinary marking. Not a scenario file. The past is real: every visit's page believes it is that day (Singapore time),
   and when the day is over the server's own stamps are moved back to it, so the last visit, and the teacher, are at today's date. */
import { rowsFor, wire, makePaper, los, seat, answer, roll, rng, readPaper, checkPaper, bookAfter, uidOf, tok, sums, listOf, ledger, addTo, sorted, session, checkHome, touch, settle } from './r4-life.mjs';
import { press, choose } from './help-marking.mjs';
export { los, rng, answer, roll, sums, listOf, ledger, tok, uidOf, checkHome, session, sorted };
export const DAY = 86400000, G = n => String(Math.round(n * 100) / 100);
export function setup(lab, { mark = 3500 } = {}) {
  const W = wire(lab); W.markWait = mark; lab.known = true;
  // three weeks are lived in minutes: the day's allowance of clean-ups is not what is tested
  const M = lab.require('./mistake-clean-service'); lab.services.studyBuddyMistake = M.createCleanService({ auth: lab.auth, appCheck: { verifyToken: async () => ({ appId: lab.require('./live-service').APP_ID }) }, repository: { reserve: async () => {} }, run: M.createCleanProvider({ openaiKey: () => 'k', geminiKey: () => 'g', kimiKey: () => 'm', fetchImpl: lab.upstream }), report: c => console.log('  (clean: ' + c + ')') });
  // The backups mark as the first engine does: Gemini is asked from the page itself.
  const gem = lab.ai.gemini; W.by = []; lab.ai.gemini = async req => { const p = Number(/picture is page (\d+)/.exec(req.text || '')?.[1] || 0), on = p && Object.values(W.now).find(o => String(req.text).includes(o.P.name) || o.gem); if (!p) return gem(req); W.by.push('gemini page ' + p + (on ? '' : ' (whose?)')); if (!on) return '{}'; await lab.wait(mark); return rowsFor(on.P, on.state, p, on.style); };
  W.fresh = [];
  W.hook = (body, said, on, u) => {
    const sys = String(body.messages.find(m => m.role === 'system')?.content || '');
    if (sys.includes('FIRST few and the LAST few pages') && on) return JSON.stringify({ subject: on.P.subject, level: on.P.level, title: on.P.name, school: '', exam: false, topic: '', keyPages: on.P.keyPage ? [on.P.keyPage] : [] });
    if (/A pupil got this .* question wrong/.test(said)) { const q = W.all.get(tok(said)); W.fresh.push({ u, t: q?.uid, said }); const mcq = /Its options:/.test(said), t = q ? 'Fr' + q.uid : 'Fr?';
      return new Promise(r => setTimeout(r, 2500)).then(() => JSON.stringify({ question: `A new question ${t}: a shop packs 84 buns into bags of 7. How many bags are there?`, options: mcq ? ['11 bags', '12 bags', '13 bags', '14 bags'] : [], correctOption: mcq ? 1 : -1, answer: '12 bags', working: ['84 ÷ 7 = 12'], method: 'Unitary method' })); }
    return null;
  };
  return W;
}
const init = off => ({ content: `(() => { window.__off = ${off}; const R = Date, o = () => window.__off || 0; class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + o()); } static now() { return R.now() + o(); } } window.Date = D; })();` });
/* A person at a device. who: the child, for the stand-in marker (two children on one sign-in mark at once). */
export async function device(lab, kid, who, { engine = 'chromium', size = 'ipadWide' } = {}) {
  const [width, height] = lab.SIZES[size]; let b = lab.browser; if (engine === 'webkit') { const p = await lab.page({ engine, signIn: false }); b = p.context().browser(); await p.context().close(); }
  const context = await b.newContext({ serviceWorkers: 'block', viewport: { width, height }, hasTouch: width < 1300, timezoneId: 'Asia/Singapore', locale: 'en-SG', ...(engine === 'webkit' ? {} : { permissions: ['microphone', 'camera'] }) });
  return { kid, who, engine, context, page: null, n: 0, req: {} };
}
export async function visit(lab, D, ago) {
  const t0 = Date.now(), off = -ago * DAY; lab.W.shiftOf[D.kid.uid] = off; const old = D.page;
  D.off = off; D.req = {}; 
  const p = await lab.page({ user: D.kid, context: D.context, init: init(off), signIn: false });
  await p.route(lab.api + '/**', r => r.continue({ url: r.request().url() + '?who=' + encodeURIComponent(D.now || D.who) }).catch(() => {}));
  p.on('request', r => { const u = r.url(), k = /:8080/.test(u) ? 'db' : /:9199/.test(u) ? 'files' : u.startsWith(lab.api) ? u.split('/').pop().split('?')[0] : ''; if (k) D.req[k] = (D.req[k] || 0) + 1; });
  p.on('dialog', d => d.accept().catch(() => {})); await lab.signIn(p); if (old && !old.isClosed()) await old.close(); D.page = p; D.t = { start: Date.now() - t0 };
  await lab.until(p, () => worksheets && assignmentsLoaded !== undefined, null, 15000); await asChild(lab, p, D.who); return p;
}
export async function asChild(lab, page, n) {
  const at = () => page.evaluate(() => (activeStudent() || {}).name); if (await at() === n) return;
  for (let i = 0; i < 3 && await at() !== n; i++) { await page.locator('#whoAmI').click({ timeout: 4000 }).catch(() => page.evaluate(() => switchStudent())); await lab.wait(600); }
  if (await at() !== n) lab.ok('the device can be given to ' + n, false, await at());
}
/* The day is over: what the server stamped just now becomes that day. */
export async function dayOver(lab, kid, ago, since) {
  if (!ago) return; const off = -ago * DAY, T = lab.Timestamp, move = v => { if (v && typeof v.toMillis === 'function') { const m = v.toMillis(); return m >= since ? T.fromMillis(m + off) : v; } return null; };
  const walk = async (ref, keys) => { const d = (await ref.get()).data() || {}, patch = {}; for (const k of keys || Object.keys(d)) { const v = move(d[k]); if (v && v !== d[k]) patch[k] = v; } if (Object.keys(patch).length) await ref.update(patch); };
  for (const d of (await lab.db.collection('users').doc(kid.uid).collection('mistakes').get()).docs) await walk(d.ref);
  for (const d of (await lab.db.collection('tutorWorksheets').where('ownerUid', '==', kid.uid).get()).docs) await walk(d.ref);
  await walk(lab.db.collection('studentProfiles').doc(kid.uid));
}
/* ---- papers ---- */
const SHAPE = [
  [{ title: 'Section A', n: 8, type: 'mcq', marks: 1 }, { title: 'Section B', n: 6, type: 'open', marks: 2, from: 9, parts: { 4: [1, 2] } }],
  [{ title: 'Booklet A', n: 10, type: 'mcq', marks: 2 }, { title: 'Booklet B', n: 5, type: 'open', marks: 3, from: 11, parts: { 1: [1, 2], 3: [1, 1, 2] }, span: 2 }],
  [{ title: 'Practice', n: 9, type: 'open', marks: 2, parts: { 6: [1, 3] } }],
];
export function paperOf({ name, subject, level, seed, shape = 0, key, sheet, los }) { return makePaper({ name, subject, level, seed, key, sheet, los, sections: SHAPE[shape].map(s => ({ ...s, parts: { ...(s.parts || {}) } })) }); }
export const stateOf = (P, w, late = 0) => { const r = rng(P.seed * 17), st = {}, cut = P.last - late; P.qs.forEach(q => { st[q.uid] = answer(q, late && q.endPage > cut && !(q.type === 'mcq' && P.sheetPage) ? 'blank' : roll(r, w), r); }); return st; };
export const wire2 = (D, P, state, W, style = 1) => { W.now[D.who] = { P, state, style }; };
/* Uploaded by the pupil through the real window, written on with a pen. */
export async function upload(lab, D, P, state) {
  const page = D.page, W = lab.W; P.qs.forEach(q => { q.subj = P.subject; W.all.set(q.uid, q); }); wire2(D, P, state, W); const t = Date.now();
  await lab.upload(page, { pdf: await lab.pdf(P.pages.slice()), name: P.name }); const ok = await lab.until(page, () => view === 'ws' && currentDocId && pages.length, null, 40000); if (!ok) lab.ok(P.name + ' uploads', false, await page.evaluate(() => document.body.innerText.slice(0, 600)));
  await lab.wsReady(page, 40000); P.id = await page.evaluate(() => currentDocId); D.t.upload = Date.now() - t;
  const m = await page.evaluate(() => [docName, wsMeta.subject, wsMeta.level, wsMeta.child || '']); lab.ok(`${D.who}: ${P.name} is filed as itself`, m[0] === P.name && m[1] === P.subject && m[2] === P.level && (!m[3] || m[3] === D.who), m);
}
export async function open(lab, D, P, state, fresh) {
  const page = D.page; if (fresh) { await seat(lab, lab.W, D.kid, P, state, { child: D.who }); await page.evaluate(() => loadWorksheets(true)); }
  wire2(D, P, state, lab.W); await page.evaluate(() => { if (view !== 'home') showView('home'); }); await lab.until(page, i => worksheets.some(w => w.id === i), P.id, 15000);
  const t = Date.now(); await page.evaluate(i => openWorksheet(i), P.id); await lab.wsReady(page); D.t.open = Date.now() - t - 500;
}
/* The mark, by the button a pupil presses, then everything the paper says, and everything it has filed. */
export async function mark(lab, D, P, state, was, how) {
  const page = D.page, A = D.A, tag = `${D.who} · ${P.name}${how ? ' · ' + how : ''}`; wire2(D, P, state, lab.W, was ? 1 : 0); await page.evaluate(() => openBuddy('marking')); const t = Date.now();
  if (how) await choose(page, how); else await press(page); await lab.until(page, () => marking.running, null, 8000); await settle(lab, page); D.t.mark = Date.now() - t; 
  const d = await readPaper(page), s = tally(lab, tag, D, P, state, d, was, how); await checkMine(lab, tag, D);
  const r = await page.evaluate(() => { openReport(); const R = document.getElementById('reportBody'), o = { t: R.querySelector('.repTitle').innerText, w: R.querySelector('.repWhen').innerText, all: R.innerText }; closeReport(); return o; }), day = P.day.toLocaleDateString('en-SG', { timeZone: 'Asia/Singapore', day: 'numeric', month: 'long', year: 'numeric' });
  lab.ok(tag + ': the report names the child, the paper and the day', r.t === D.who + ' — ' + P.name && r.w.includes(day), [r.t, r.w, day]); return s;
}
/* What the marks say, written into the ledger. */
export function tally(lab, tag, D, P, state, d, was, how) {
  const A = D.A, s = checkPaper(lab, tag, P, state, d); addTo(A.usage, s, how === 'Remark all' ? null : was); Object.assign(A.book, bookAfter(P, state, Object.fromEntries(Object.entries(A.book).filter(([u]) => P.qs.some(q => q.uid === u)))));
  const T = A.totals[P.subject] = A.totals[P.subject] || { papers: 0, got: 0, att: 0, tot: 0 }; if (P.sum) { T.got -= P.sum.got; T.att -= P.sum.att; T.tot -= P.sum.tot; } else { T.papers++; A.papers = (A.papers || []).concat(P); }
  T.got += s.got; T.att += s.att; T.tot += s.tot; P.sum = s; P.day = new Date(Date.now() + D.off); A.scores[P.name] = s.correct + '/' + (s.n - s.blank); return s;
}
/* This child's own entries of the book, in the database. */
export async function checkUse(lab, tag, kid, Ds, days) {
  const u = {}; for (const D of Ds) for (const [k, v] of Object.entries(D.A.usage)) u[k] = (u[k] || 0) + v; let bad = [], got; for (let i = 0; i < 20; i++) { got = (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data() || {}; bad = Object.entries({ ...u, ...(days ? { activeDays: days } : {}) }).filter(([k, v]) => Math.abs((got.tutorUsage?.[k] || 0) - v) > 0.01).map(([k, v]) => k + ' ' + (got.tutorUsage?.[k] || 0) + ' want ' + v); if (!bad.length) break; await lab.wait(300); }
  return lab.ok(tag + ': the teacher’s totals', !bad.length, bad);
}
/* The teacher's list of mistakes against the children's own. */
export async function checkCopy(lab, tag, kid, Ds) {
  let bad; for (let i = 0; i < 15; i++) { bad = []; const M = (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data().tutorMistakes || [], al = Ds.flatMap(D => Object.entries(D.A.book).map(([u, b]) => ({ u, b, D }))); if (M.length !== al.length) bad.push('the teacher has ' + M.length + ' of ' + al.length); for (const { u, b, D } of al) { const q = lab.W.all.get(u), r = M.find(x => [x.q, x.ans, x.mine].join(' ').includes(q.T)); if (!r) bad.push('missing ' + D.who + ' Q' + q.num); else if (!!r.done !== b.done) bad.push(D.who + ' Q' + q.num + ' done ' + r.done + ' want ' + b.done); } if (!bad.length) break; await lab.wait(300); }
  return lab.ok(tag + ': the teacher’s list of mistakes is theirs', !bad.length, bad.slice(0, 14));
}
export async function checkMine(lab, tag, D) {
  const rows = (await lab.db.collection('users').doc(D.kid.uid).collection('mistakes').get()).docs.map(d => ({ id: d.id, ...d.data() })).filter(m => !m.removed && (!m.child || m.child === D.who)), bad = [], by = {}, want = D.A.book;
  for (const m of rows) { const u = uidOf(m) || '?' + m.number; if (by[u]) bad.push('twice ' + m.number + ' ' + u); by[u] = m; if (!m.child) bad.push('nobody’s: ' + m.docName + ' ' + m.number); }
  for (const [u, w] of Object.entries(want)) { const m = by[u]; if (!m) { bad.push('missing ' + u + ' ' + JSON.stringify(w)); continue; } const v = m.skipped ? 'skipped' : m.verdict; if (!!m.cleared !== w.done) bad.push(`${m.docName} ${m.number} cleared ${m.cleared} want ${w.done}`); if (!w.done && (v !== w.v || m.marks !== w.mk || (m.studentAnswer || '') !== w.said)) bad.push(`${m.docName} ${m.number} ${v} ${m.marks} ${m.studentAnswer} want ${JSON.stringify(w)}`); }
  for (const u of Object.keys(by)) if (!want[u]) bad.push('not wanted: ' + by[u].docName + ' ' + by[u].number + ' ' + by[u].verdict + ' ' + by[u].marks + ' ' + (by[u].studentAnswer || ''));
  return lab.ok(tag + ': the mistake book (' + rows.length + ')', !bad.length, bad.slice(0, 12));
}
export async function book(lab, D) { const page = D.page; await page.evaluate(() => { if (view === 'ws') return document.getElementById('backBtn').click(); }); await lab.until(page, () => view !== 'ws', null, 15000); const t = Date.now(); await page.evaluate(() => { if (view === 'mistake') showView('home'); }); await page.click('#mistakesBtn'); await lab.until(page, () => view === 'mistake' && mistakesKnown() && document.querySelector('.lot-hero')); D.t.book = Date.now() - t; }
export async function quick(lab, D, n) {
  const page = D.page; await book(lab, D); await page.locator('.lot-hero button', { hasText: 'Quick practice' }).click(); const note = await page.locator('#qpBody .qpNote').innerText(); const al = Object.values(D.A.book), op = al.filter(b => !b.done).length;
  await page.fill('#qpOwn', String(Math.min(n, al.length))); lab.ok(`${D.who}: quick practice counts ${op} to redo of ${al.length}`, op ? note.includes(op + ' still to redo') && (op === al.length || note.includes((al.length - op) + ' already sorted')) : /sorted/.test(note), note);
  const t = Date.now(); await page.click('#qpGo'); await lab.until(page, () => !!prac); D.t.prac = Date.now() - t; return drill(lab, D, 'quick');
}
export async function drill(lab, D, what, day = 0) {
  const r = rng(D.n * 101 + 7), p = D.skill, did = await session(lab, D.page, () => r() < p), mine = did.every(d => D.A.papers.some(P => P.qs.includes(d.q))); lab.ok(`${D.who}: ${what}: only their own questions (${did.length})`, mine, did.map(d => d.q?.num)); sorted(D.A, did, D.n); for (const x of did) if (x.v === 'wrong') { const b = D.A.book[x.q.uid]; if (b.done) b.done = false; } await D.page.evaluate(() => usageFlush()); await lab.wait(300); await checkMine(lab, `${D.who} · after ${what}`, D); return did;
}
export const pdfShot = async (lab, page, name) => { const file = lab.shots.length ? lab.shots[0][1].replace(/[^/]+$/, '') : '/tmp/'; const f = file + lab.shots.length + '-' + name + '.pdf'; await page.pdf({ path: f, format: 'A4' }); lab.shots.push([lab.shots.length + '-' + name, f]); };
export const print = async (lab, D, sel, name) => { const page = D.page; await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; }); await page.click(sel); await lab.until(page, () => window.__printed, null, 15000); if (D.engine === 'chromium') await pdfShot(lab, page, name); else { await page.emulateMedia({ media: 'print' }); await lab.shot(page, name, { full: true }); await page.emulateMedia({ media: null }); } await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); };
