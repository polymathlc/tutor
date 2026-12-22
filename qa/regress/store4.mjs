/* Round three: the newest tap wins, writing rubbed out on a bad line stays rubbed out, and what is asked in Ask is kept. */
import { KEYED, words, said, noErrors, on, ink, quiet } from '../saving-help.mjs';
const TWO = [{ name: 'Mei', level: 'P5', subject: 'both' }, { name: 'Jun', level: 'P6', subject: 'math' }];
const slowly = async (lab, page) => { const gate = { slow: true }; await page.route('https://firebasestorage.googleapis.com/**', async r => { if (gate.slow) await lab.wait(700); return r.fallback().catch(() => {}); }); return gate; };
const now = page => page.evaluate(() => [view, view === 'ws' ? docName : '', document.getElementById('toast').classList.contains('show') ? document.getElementById('toast').textContent : '']);

/* A paper, or an upload, of one child's is on its way when the other child is chosen. */
const switched = engine => async lab => {
  const fam = await lab.student({ name: 'Mei', students: TWO }), mei = await lab.worksheet(fam, { name: 'Mei paper', pageCount: 1, body: KEYED }), page = await lab.page({ user: fam, engine }); await lab.until(page, i => worksheets.some(w => w.id === i), mei); await slowly(lab, page);
  await page.evaluate(i => { openWorksheet(i); }, mei); await lab.wait(300); await page.click('#whoAmI'); await lab.wait(200); lab.ok('“Opening…” goes at once', !/Opening/.test((await now(page))[2]), await now(page)); await lab.wait(2200); const s = await now(page); lab.ok('Mei’s paper does not open for Jun', s[0] === 'home', s);
  await page.click('#whoAmI'); await lab.until(page, i => worksheets.some(w => w.id === i), mei); let held = true; await page.route(/:9199\/.*\/o/, async r => { while (held && r.request().method() === 'POST') await lab.wait(100); return r.fallback().catch(() => {}); });
  await lab.upload(page, { name: 'Mei upload', pdf: await lab.pdf(1) }); await lab.wait(600); await page.click('#whoAmI'); held = false; const put = await on(lab, async () => (await lab.db.collection('tutorWorksheets').get()).docs.some(d => d.data().name === 'Mei upload')); await lab.wait(1200); lab.ok('nor does her upload', put && (await now(page))[0] === 'home', [put, await now(page)]);
  lab.ok('which is on her shelf, under her name', (await lab.db.collection('tutorWorksheets').get()).docs.find(d => d.data().name === 'Mei upload')?.data().child === 'Mei'); noErrors(lab, page);
};
export const theOtherChildWasChosen = Object.assign(switched(), { limit: 80000 });

/* Another screen is chosen while a paper is on its way. */
export async function anotherScreenWasChosen(lab) {
  await lab.teacher(); const p = 'tutor-worksheets/set1.pdf'; await lab.bucket.file(p).save(await lab.pdf(1), { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } }); await lab.db.collection('tutorAssignments').doc('set1').set({ name: 'Set paper', level: 'P5', subject: 'math', active: true, storagePath: p, keyPages: [], keyRows: [], keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: 1, createdAt: lab.Timestamp.now() });
  const kid = await lab.student(), a = await lab.worksheet(kid, { name: 'One', pageCount: 1, body: KEYED }), b = await lab.worksheet(kid, { name: 'Two', pageCount: 1, body: KEYED }), page = await lab.page({ user: kid }); await lab.openWs(page, a); const gate = await slowly(lab, page);
  const leaves = async (go, press, want, name) => { await go(); await lab.wait(300); await page.click(press); await lab.wait(2200); const s = await now(page); lab.ok(name, s[0] === want && !/Opening|ready…/.test(s[2]), s); };
  const open = i => () => page.evaluate(x => { openWorksheet(x); }, i); await leaves(open(b), '#backBtn', 'home', '← pressed while a paper is opening: the shelf stays'); await leaves(open(a), '#mistakesBtn', 'mistake', 'the mistake book stays'); await page.click('#mistBackBtn'); await leaves(open(b), '#boardBtn', 'board', 'the whiteboards stay'); await page.click('#wbBackBtn');
  await leaves(() => page.evaluate(() => { startAssignment('set1'); }), '#mistakesBtn', 'mistake', 'a set paper being started does not pop up either'); await page.click('#mistBackBtn'); gate.slow = false; await page.evaluate(i => { openWorksheet(i); }, b); await lab.wsReady(page); lab.ok('and the next tap opens as ever', (await now(page))[1] === 'Two', await now(page)); noErrors(lab, page);
}
anotherScreenWasChosen.limit = 80000;

/* ← while an upload is on its way: it lands on the shelf and does not take the screen. The teacher's, which is to be set for the class, still is. */
export async function uploadsAndHome(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }), has = n => on(lab, async () => (await lab.db.collection('tutorWorksheets').get()).docs.some(d => d.data().name === n)); let held = true; const hold = p => p.route(/:9199\/.*\/o/, async r => { while (held && r.request().method() === 'POST') await lab.wait(100); return r.fallback().catch(() => {}); }); await hold(page);
  await lab.upload(page, { name: 'Mine', pdf: await lab.pdf(1) }); await lab.wait(500); await page.click('#mistakesBtn'); held = false; lab.ok('it is on the shelf', await has('Mine')); await lab.wait(1000); lab.ok('and the mistake book stays', (await now(page))[0] === 'mistake', await now(page)); noErrors(lab, page);
  held = true; const t = await lab.teacher(), T = await lab.page({ user: t, size: 'laptop' }); await hold(T); await T.click('#uploadBtn'); await T.selectOption('#upLevel', 'P5'); await T.selectOption('#upSubject', 'math'); await T.evaluate(() => { document.getElementById('upPush').checked = true; }); await T.fill('#upName', 'For the class'); const [c] = await Promise.all([T.waitForEvent('filechooser'), T.click('#upGo')]); await c.setFiles([{ name: 'c.pdf', mimeType: 'application/pdf', buffer: await lab.pdf(1) }]); await lab.wait(500); await T.click('#brandHome'); held = false;
  lab.ok('the class still gets the teacher’s', await on(lab, async () => (await lab.db.collection('tutorAssignments').where('active', '==', true).get()).docs.some(d => d.data().name === 'For the class'), 30000)); noErrors(lab, T);
}
uploadsAndHome.limit = 80000;

/* The save landed and its answer did not; then the line is gone. What was rubbed out, or put right, stays so. */
const start = async (lab, engine) => {
  const kid = await lab.student(), id = await lab.worksheet(kid, { pageCount: 1, body: KEYED }), page = await lab.page({ user: kid, engine }); page.on('dialog', d => d.accept().catch(() => {})); page.net = 'ok';
  await page.route(/127\.0\.0\.1:8080\//, async r => { const q = r.request(); if (page.net === 'ok' || q.method() === 'OPTIONS') return r.fallback().catch(() => {}); if (page.net === 'lost' && /:commit/.test(q.url())) { page.net = 'down'; try { await r.fetch(); } catch { /* gone */ } } return page.net === 'lost' ? r.fallback().catch(() => {}) : r.abort('connectionfailed').catch(() => {}); });
  await lab.openWs(page, id); await lab.write(page, 1, [[60, 200], [220, 205]]); await quiet(lab, page); return { id, page };
};
const failed = async (lab, page, n) => { for (let i = 0; i < n; i++) { const was = await page.evaluate(() => saveFails); await page.click('#saveBtn').catch(() => {}); await lab.until(page, k => saveFails > k, was, 40000); } };
export async function undoneOnABadLine(lab) {
  const { id, page } = await start(lab), typed = () => page.evaluate(() => annotations.filter(a => a.type === 'text').map(a => a.text).join()); page.net = 'lost'; await lab.write(page, 1, [[60, 300], [220, 305]]); await page.evaluate(() => { annotations.push({ id: 'typed', page: 1, type: 'text', x: 60, y: 400, w: 200, h: 30, text: '72 / 3 = 23', color: '#1A1A1A', fontSize: 16 }); renderAllOverlays(); setDirty(true); });
  lab.ok('(the line and the answer reached the server, the word of it did not)', await on(lab, async () => await ink(lab, id) === 3) && page.net === 'down'); await page.evaluate(() => { annotations = annotations.filter(a => a.type === 'text' || a.points[0].y < 250); annotations.find(a => a.id === 'typed').text = '72 / 3 = 24'; renderAllOverlays(); setDirty(true); }); await failed(lab, page, 3); page.net = 'ok'; await page.evaluate(() => window.dispatchEvent(new Event('online'))); await lab.until(page, () => !dirty && !savingNow, null, 40000);
  lab.ok('after some refused tries the line is still rubbed out', await page.evaluate(() => annotations.length) === 2 && await ink(lab, id) === 2, [await page.evaluate(() => annotations.length), await ink(lab, id)]); lab.ok('and there is one answer, the right one', await typed() === '72 / 3 = 24', await typed());
}
undoneOnABadLine.limit = 100000;
export async function undoneAndReloaded(lab) {
  const { id, page } = await start(lab); page.net = 'lost'; await lab.write(page, 1, [[60, 300], [220, 305]]); await on(lab, async () => await ink(lab, id) === 2); await page.click('#undoBtn'); await failed(lab, page, 1); page.net = 'ok'; await page.reload({ waitUntil: 'load' }); await lab.signIn(page); await lab.openWs(page, id); await lab.until(page, () => !dirty && !savingNow, null, 20000);
  lab.ok('rubbed out, reloaded: still rubbed out', await page.evaluate(() => annotations.length === 1) && await ink(lab, id) === 1, await ink(lab, id));
}
undoneAndReloaded.limit = 80000;
/* A question is sent in Ask, and the paper is left before the reply. */
export async function aQuestionIsKept(lab) {
  lab.ai.times.chatFirst = 5000; const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'One', pageCount: 1, body: KEYED }), two = await lab.worksheet(kid, { name: 'Two', pageCount: 1, body: KEYED }), page = await lab.page({ user: kid }); page.on('dialog', d => d.accept().catch(() => {}));
  const ask = async q => { await page.click('.bTab[data-bpane="chat"]'); await page.fill('#chatInput', q); await page.press('#chatInput', 'Enter'); await lab.wait(500); }, there = q => page.evaluate(s => chat.some(c => c.text === s), q);
  await lab.openWs(page, id); await ask('Why do I divide here?'); await lab.openWs(page, two); await lab.wait(600); await lab.openWs(page, id); lab.ok('another paper was opened: the question is still there', await there('Why do I divide here?')); await ask('And why by three?'); await page.reload({ waitUntil: 'load' }); await lab.signIn(page); await lab.openWs(page, id); lab.ok('the page was loaded again: so is that one', await there('And why by three?'), await page.evaluate(() => chat));
  lab.ai.times.chatFirst = 200; await page.click('.bTab[data-bpane="chat"]'); await lab.shot(page, 'ask-again'); await page.click('.chatAgain'); lab.ok('↻ Ask again gets its reply', await lab.until(page, () => chat.length && chat[chat.length - 1].who === 'buddy' && !chat[chat.length - 1].pending, null, 15000)); const c = await page.evaluate(() => chat.map(x => x.who + ':' + x.text.slice(0, 20))); lab.ok('and the question is not there twice', c.filter(x => /And why by/.test(x)).length === 1, c); lab.ok('nor the button', await page.locator('.chatAgain').count() === 0); noErrors(lab, page);
}
aQuestionIsKept.limit = 80000;

/* A class link opened on a first visit; the questions take longer than eight seconds. */
export async function aLinkOnAFirstVisit(lab) {
  await lab.teacher(); const p = 'tutor-worksheets/set1.pdf'; await lab.bucket.file(p).save(await lab.pdf(1), { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } }); await lab.db.collection('tutorAssignments').doc('set1').set({ name: 'Set paper', level: 'P5', subject: 'math', active: true, storagePath: p, keyPages: [], keyRows: [], keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: 1, createdAt: lab.Timestamp.now() });
  const u = await lab.student({ onboarded: false, name: 'New Lim' }), page = await lab.page({ user: u, size: 'ipad', path: '/index.html?ws=set1', signIn: false }); await words(page); await page.evaluate(() => { ROSTER_WAIT_MS = 2500; }); await page.click('#signInBtn2'); await lab.until(page, () => document.querySelector('#onboardModal.open')); await lab.until(page, () => worksheetsLoaded && assignmentsLoaded, null, 9000); await lab.wait(1200);
  lab.ok('nothing is said over the questions', !(await said(page)).some(t => /was set for|not in your list|No connection/.test(t)), await said(page)); await page.fill('#obStu0', 'New Lim'); await page.fill('#obParent', 'Parent Lim'); await page.click('#obNext'); await page.locator('#onboardBody .pickChip', { hasText: 'P5' }).or(page.locator('#onboardBody .pickChip', { hasText: 'Primary 5' })).first().click(); await page.locator('#onboardBody .pickChip', { hasText: 'Mathematics' }).first().click(); await page.click('#obNextLevels'); await page.click('#onboardModal .obChoice >> nth=0'); await page.click('#onboardFoot .btnPrimary');
  lab.ok('the paper of the link opens after them', await lab.until(page, () => view === 'ws' && docName === 'Set paper', null, 15000), { said: await said(page), url: page.url() }); noErrors(lab, page);
}
aLinkOnAFirstVisit.limit = 60000;

/* An empty entry in a saved body, a PDF that has gone, and a newer version of the app. */
export async function damagedAndGoneAndNew(lab) {
  const kid = await lab.student(), pen = { id: 'a', page: 1, type: 'pen', color: '#1A1A1A', width: 3, points: [{ x: 60, y: 140 }, { x: 200, y: 146 }] }, id = await lab.worksheet(kid, { name: 'One', pageCount: 1, body: { ...KEYED, annotations: [null, pen, null], hints: [null], chat: [null, { who: 'me', text: 'Hello' }], marking: { items: [null] }, key: { ...KEYED.key, rows: [null] } } }), gone = await lab.worksheet(kid, { name: 'Gone', pageCount: 1, body: { ...KEYED, annotations: [pen] } });
  const page = await lab.page({ user: kid }); await lab.openWs(page, id); lab.ok('the paper opens, with what is whole on it', await page.evaluate(() => annotations.length === 1 && chat.length === 1)); await lab.write(page, 1, [[60, 300], [220, 305]]); await quiet(lab, page); lab.ok('and saves', await ink(lab, id) === 2, await ink(lab, id));
  await page.click('#backBtn'); await lab.bucket.file('tutor-worksheets/' + gone + '.pdf').delete(); await page.evaluate(i => { openWorksheet(i); }, gone); await lab.until(page, () => /PDF/.test(document.getElementById('toast').textContent), null, 10000); const t = await lab.text(page, '#toast'); lab.ok('a PDF that has gone: it does not promise that an upload brings the writing back', /without your writing/.test(t || '') && !/carry on/.test(t || ''), t);
  lab.ok('(no word of a newer version)', await lab.text(page, '#newVersion') === null); await page.route(lab.site + '/index.html', async r => { if (r.request().isNavigationRequest()) return r.fallback(); return r.fulfill({ contentType: 'text/html', body: "var APP_VERSION = 'v9.9.9';" }); }); await lab.openWs(page, id); await page.evaluate(() => { versionLookedAt = Date.now() - VERSION_LOOK_MS - 1; }); await lab.wait(300); lab.ok('nothing is asked over a paper', await page.evaluate(() => document.getElementById('newVersion').hidden)); await page.click('#backBtn'); lab.ok('back on the shelf the new one is offered', await lab.until(page, () => document.getElementById('newVersion').checkVisibility(), null, 6000)); await lab.shot(page, 'new-version'); await lab.wait(800); await Promise.all([page.waitForNavigation({ timeout: 10000 }), page.click('#newVersionGo')]); lab.ok('and Update loads the page again', await lab.until(page, () => typeof worksheetsLoaded !== 'undefined')); noErrors(lab, page);
}
damagedAndGoneAndNew.limit = 70000;
