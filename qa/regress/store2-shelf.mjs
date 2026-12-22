/* Round two, the shelf: starting, linking, uploading, deleting and arranging, on a line that is not there. */
import { KEYED, READ, gate, line, ink, on, quiet, words, said, noErrors } from '../saving-help.mjs';
import * as P from '../practice-help.mjs';
const seen = (page, re, ms = 14000) => page.waitForFunction(r => window.__said.some(t => new RegExp(r, 'i').test(t)), re, { timeout: ms }).then(() => true, () => false);
const setPaper = async (lab, id = 'set1', o = {}) => { const p = 'tutor-worksheets/' + id + '.pdf'; await lab.bucket.file(p).save(await lab.pdf(1), { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } }); await lab.db.collection('tutorAssignments').doc(id).set({ name: 'Set paper', level: 'P5', subject: 'math', active: true, storagePath: p, keyPages: [], keyRows: [], keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: 1, createdAt: lab.Timestamp.now(), ...o }); };
const sheets = async lab => (await lab.db.collection('tutorWorksheets').get()).docs.map(d => d.id);

/* STORM-6, and moving one, which used to take every shelf's class and year off. */
export async function aShelfNeverRubsOutTheOthers(lab) {
  const t = await lab.teacher(), page = await lab.page({ user: t, size: 'laptop' }), ref = lab.db.collection('tutorAssignments').doc('_shelves'), id = await page.evaluate(() => SHELF_DOC_ID), doc = lab.db.collection('tutorAssignments').doc(id); await words(page);
  await doc.set({ kind: 'tutorShelves', active: false, shelves: ['WA1', 'WA2', 'Prelims'].map((name, i) => ({ id: 'sh' + i, name, level: 'P6', subject: 'math', year: '2026', order: i, createdAt: 1 })) }); const names = async () => (await doc.get()).data().shelves.map(s => s.name);
  await page.evaluate(d => { const p = Object.getPrototypeOf(db.collection('x').doc('y')), real = p.get; window.__no = true; p.get = function (...a) { return this.id === d && window.__no ? Promise.reject(Object.assign(new Error('offline'), { code: 'unavailable' })) : real.apply(this, a); }; }, id);
  await page.evaluate(() => loadWorksheets()); lab.ok('(they could not be read)', await page.evaluate(() => !shelvesLoaded)); await page.evaluate(() => shelfCreate('New shelf', '', '', '')); lab.ok('the shelves that were there are still there', (await names()).join() === 'WA1,WA2,Prelims,New shelf', await names());
  await page.evaluate(() => { window.__no = false; return loadWorksheets(); }); await doc.update({ shelves: [...(await doc.get()).data().shelves, { id: 'other', name: 'From the iPad', order: 9, createdAt: 2 }] });
  await page.evaluate(() => moveShelfTo('sh2', 0)); const s = (await doc.get()).data().shelves; lab.ok('one moved here, one made on the iPad: both', s.map(x => x.name).join() === 'Prelims,WA1,WA2,New shelf,From the iPad', s.map(x => x.name)); lab.ok('a moved shelf keeps its class and its year', s[0].level === 'P6' && s[0].subject === 'math' && s[0].year === '2026' && s[1].level === 'P6', s.slice(0, 2)); noErrors(lab, page);
}
/* STORM-7, EXTRAS-2. */
export async function aSetPaperBegunOnTheOtherDevice(lab) {
  await lab.teacher(); await setPaper(lab); const kid = await lab.student({ level: 'P5' }), pad = await lab.page({ user: kid }), lap = await lab.page({ user: kid, size: 'laptop' }), start = p => p.locator('.wsCard button', { hasText: 'Start it' }).first().click();
  for (const p of [pad, lap]) { await words(p); await lab.until(p, () => assignmentsForMe().length === 1); } await start(pad); await lab.wsReady(pad); await line(lab, pad, 140); await quiet(lab, pad); await start(lap);
  lab.ok('the laptop opens the copy with the writing', await lab.until(lap, () => view === 'ws' && annotations.length === 1, null, 15000), await said(lap)); lab.ok('there is one copy', (await sheets(lab)).length === 1); noErrors(lab, lap);
}
export async function bothPressStartAtOnce(lab) {
  await lab.teacher(); await setPaper(lab); const kid = await lab.student({ level: 'P5' }), ps = await Promise.all([lab.page({ user: kid }), lab.page({ user: kid })]); for (const p of ps) { await words(p); await lab.until(p, () => assignmentsForMe().length === 1); }
  await Promise.all(ps.map(p => p.evaluate(() => startAssignment('set1')))); for (const p of ps) lab.ok('it is open', await lab.until(p, () => view === 'ws' && !!currentDocId, null, 20000), await said(p)); const ids = await Promise.all(ps.map(p => p.evaluate(() => currentDocId))); lab.ok('the same copy on both', ids[0] === ids[1], ids);
  await line(lab, ps[0], 140); await line(lab, ps[1], 240); for (const p of ps) await quiet(lab, p); lab.ok('and both strokes are in it', await on(lab, async () => await ink(lab, ids[0]) === 2)); lab.ok('there is one copy', await on(lab, async () => (await sheets(lab)).length === 1), await sheets(lab)); lab.ok('nobody is told it was deleted', !(await said(ps[0])).concat(await said(ps[1])).some(t => /deleted on another/.test(t)));
}
/* EXTRAS-1. */
export async function aLinkWaitsForTheConnection(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'My own paper', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid, path: '/index.html?ws=' + id, signIn: false }); await words(page); const block = r => r.abort(); await page.route('http://127.0.0.1:8080/**', block); await page.click('#signInBtn2');
  lab.ok('it says the link waits', await seen(page, 'link opens by itself', 45000), await said(page)); lab.ok('and not that the paper is missing', !(await said(page)).some(t => /not in your list/.test(t))); await page.unroute('http://127.0.0.1:8080/**', block); await page.evaluate(() => window.dispatchEvent(new Event('online')));
  lab.ok('it opens when the connection is back', await lab.until(page, () => view === 'ws' && docName === 'My own paper', null, 45000), await said(page)); lab.ok('once', !/ws=/.test(page.url()), page.url()); noErrors(lab, page);
}
aLinkWaitsForTheConnection.limit = 120000;
/* STORM-9. */
export async function deletingOnADeadLine(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Apple', body: KEYED, pageCount: 1 }); await P.mistake(lab, kid.uid, { id: 'm1' }); await P.mistake(lab, kid.uid, { id: 'm2', number: '2' }); const other = await lab.worksheet(kid, { name: 'Banana', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }); await words(page); await lab.until(page, () => worksheets.length === 2 && mistakes.length === 2);
  await page.evaluate(() => { DELETE_BOX_MS = 4000; WS_DELETE_SAVE_WAIT_MS = 2000; FRESH_STALL_MS = 3000; }); await page.evaluate(i => { deleteWorksheet(i); }, id); await lab.until(page, () => !document.getElementById('delYes').disabled); const g = await gate(page, READ); await page.click('#delYes');
  lab.ok('the box lets go, and says it will be deleted by itself', await lab.until(page, () => !document.getElementById('delModal').classList.contains('open'), null, 10000) && await seen(page, 'deleted by itself', 1000), await said(page)); lab.ok('the paper is out of sight', await page.evaluate(() => !/Apple/.test(document.getElementById('wsList').innerText))); g.open(); lab.ok('and it goes when the line is back', await on(lab, async () => !(await sheets(lab)).includes(id), 40000));
  lab.ok('its file goes too', await on(lab, async () => !(await lab.bucket.file('tutor-worksheets/' + id + '.pdf').exists())[0])); await page.evaluate(() => { freshOpen(); }); await page.check('#freshAgreeBox'); const h = await gate(page, READ); await page.click('#freshGo');
  lab.ok('🧹 Start fresh lets go too', await lab.until(page, () => !document.getElementById('freshCancel').disabled && /deleted by itself/.test(document.getElementById('freshBody').innerText), null, 10000), await lab.text(page, '#freshModal')); await page.click('#freshCancel'); lab.ok('its window closes', await page.evaluate(() => !document.getElementById('freshModal').classList.contains('open'))); h.open(); lab.ok('and it finishes', await on(lab, async () => !(await sheets(lab)).includes(other) && !(await P.book(lab, kid.uid)).length, 40000)); lab.ok('and says so', await seen(page, 'All clear', 15000), await said(page)); noErrors(lab, page);
}
export async function startFreshWithNoInternet(lab) {
  const kid = await lab.student(); await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 }); const page = await lab.page({ user: kid }); await lab.until(page, () => worksheets.length === 1); await page.context().setOffline(true); await page.evaluate(() => { freshOpen(); }); await lab.until(page, () => !/Counting/.test(document.getElementById('freshBody').innerText), null, 25000);
  const t = await lab.text(page, '#freshBody'); lab.ok('it says the connection is the trouble, not that there is nothing', /connection/.test(t) && !/already clean/.test(t), t); await page.context().setOffline(false); noErrors(lab, page);
}
/* STORM-10. */
export async function anUploadStuckAtItsLastStep(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); await words(page); const g = await gate(page, READ); await lab.upload(page, { pdf: await lab.pdf(1), name: 'New Paper' }); const says = await lab.until(page, () => /New Paper.*not on your shelf yet/.test(document.getElementById('upState').textContent), null, 20000); lab.ok('it says the paper is not in yet', says, await lab.text(page, '#upState'));
  let asked = false; page.on('dialog', d => { asked = d.type() === 'beforeunload'; d.dismiss().catch(() => {}); }); await page.close({ runBeforeUnload: true }); await on(lab, async () => asked, 4000); lab.ok('closing the page asks first', asked); g.open(); lab.ok('it arrives when the line is back', await on(lab, async () => (await sheets(lab)).length === 1, 30000)); lab.ok('and the line goes', await lab.until(page, () => document.getElementById('upState').hidden)); noErrors(lab, page);
}
/* STORM-13. */
export async function aChoiceOnADeadLineSaysSo(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }); await words(page); await lab.openWs(page, id); const g = await gate(page, READ); await page.evaluate(() => openGradeModal(null)); await page.locator('#gradeGrid .gradeOpt').first().click(); await page.evaluate(() => { saveGrade(); });
  lab.ok('it says the choice is not saved yet', await seen(page, 'not saved yet', 9000), await said(page)); g.open(); lab.ok('and saves it by itself', await lab.until(page, () => wsMeta.guidance === gradePick, null, 40000)); noErrors(lab, page);
}
