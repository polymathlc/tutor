/* The joins between saving, typing, keys and copies on the device that a review of v1.108.0 found open. */
import { KEYED, pen, line, ink, on, quiet, isOpen, tap, noErrors, words, said } from '../saving-help.mjs';
const start = async (lab, extra = {}) => { const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1, ...extra }), page = await lab.page({ user: kid }); await lab.openWs(page, id); return { kid, id, page }; };
const elsewhere = (lab, id, list) => lab.db.collection('tutorWorksheets').doc(id).set({ body: JSON.stringify({ ...KEYED, gone: [], annotations: list }), updatedAt: lab.Timestamp.now() }, { merge: true });

/* One Undo after typing used to rub out what the other device had written meanwhile, on both. */
export async function undoAfterTypingKeepsTheOtherDevice(lab) {
  const { id, page } = await start(lab, { body: { ...KEYED, annotations: [pen('was')] } });
  await page.click('.toolBtn[data-tool="text"]');
  const box = await page.locator('.pageWrap, .page').first().boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + 200); await page.keyboard.type('12 beads');
  await elsewhere(lab, id, [pen('was'), pen('laptop', 500)]);
  lab.ok('the other device’s stroke joins while the pupil is typing', await lab.until(page, () => annotations.some(a => a.id === 'laptop') && !!editingId, null, 20000), await page.evaluate(() => [annotations.map(a => a.id), editingId]));
  await page.click('.toolBtn[data-tool="pen"]'); await page.click('#undoBtn'); await lab.wait(300); await quiet(lab, page);
  lab.ok('Undo leaves it alone', await page.evaluate(() => annotations.some(a => a.id === 'laptop'))); lab.ok('…on the server too', (await lab.saved(id)).body.annotations.some(a => a.id === 'laptop')); noErrors(lab, page);
}
/* A big page whose save landed, but whose answer never came: the SDK runs the write again. */
export async function aBigSaveWhoseAnswerIsLost(lab) {
  const { id, page } = await start(lab);
  await page.evaluate(() => { const real = db.runTransaction.bind(db); db.runTransaction = async fn => { db.runTransaction = real; await real(fn); return real(fn); };
    annotations.push({ id: 'photo', page: 1, type: 'image', x: 50, y: 400, w: 200, h: 100, src: 'data:image/png;base64,' + 'A'.repeat(700000) }); renderAllOverlays(); setDirty(true); });
  lab.ok('it still ends up saved', await quiet(lab, page)); const d = await lab.saved(id);
  lab.ok('the file the worksheet points at is there', !!d.bodyPath && (await lab.bucket.file(d.bodyPath).exists())[0], d.bodyPath);
  await line(lab, page, 140); lab.ok('and it can be saved again', await quiet(lab, page) && await on(lab, async () => await ink(lab, id) === 2)); noErrors(lab, page);
}
/* What v1.107 left on the device is offered, not thrown away. */
export async function aCopyFromTheOldVersionIsOffered(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }); let asked = '';
  page.on('dialog', d => { if (d.type() === 'confirm') asked = d.message(); d.accept().catch(() => {}); });
  await page.evaluate(([i, b]) => localStorage.setItem('polymath.tutor.unsaved:' + i, JSON.stringify({ at: Date.now() + 60000, name: 'Beads', body: b })), [id, JSON.stringify({ ...KEYED, annotations: [pen('kept')] })]);
  await lab.openWs(page, id); await lab.until(page, () => annotations.length === 1, null, 5000);
  lab.ok('the pupil is asked', /never reached the server/.test(asked), asked); lab.ok('and it is put back and saved', await on(lab, async () => await ink(lab, id) === 1)); noErrors(lab, page);
}
/* Left while another device's work was being joined in: neither side is written over. */
export async function leftInTheMiddleOfAJoin(lab) {
  const { kid, id, page } = await start(lab, { body: { ...KEYED, annotations: [pen('was')] } }), other = await lab.worksheet(kid, { name: 'Other', body: KEYED, pageCount: 1 });
  await page.evaluate(() => { LEAVE_WAIT_MS = 300; loadWorksheets(); const real = takeTheirs; window.__go = null; takeTheirs = async (...x) => { takeTheirs = real; await new Promise(r => { window.__go = r; }); return real(...x); }; });
  await elsewhere(lab, id, [pen('was'), pen('laptop', 500)]); await line(lab, page, 140); await page.click('#saveBtn'); lab.ok('(the join is on its way)', await lab.until(page, () => !!window.__go));
  await tap(page, other); lab.ok('the other paper opens', await isOpen(lab, page, other)); await page.evaluate(() => window.__go());
  lab.ok('all three strokes are on the server', await on(lab, async () => await ink(lab, id) === 3), await ink(lab, id)); await lab.wait(5000); lab.ok('…and stay there', await ink(lab, id) === 3, await ink(lab, id)); noErrors(lab, page);
}
/* A copy whose own answer-key check never finished, of a paper the teacher has had checked since. */
export async function aCopyWithAnUnfinishedCheckOpens(lab) {
  await lab.teacher(); const kid = await lab.student({ level: 'P5' }), pdf = await lab.pdf(3, { key: true }), key = { pages: [], rows: [], scanned: false, scanVersion: 0, scanPending: true };
  const id = await lab.worksheet(kid, { name: 'Set paper', pdf, pageCount: 4, body: { ...KEYED, key } }), ref = lab.db.collection('tutorWorksheets').doc(id), w = (await ref.get()).data();
  await lab.db.collection('tutorAssignments').doc('a1').set({ name: 'Set paper', level: 'P5', subject: 'math', active: true, storagePath: w.storagePath, keyPages: [4], keyRows: [], keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: 4, createdAt: lab.Timestamp.now() });
  await ref.set({ assignmentId: 'a1', sharedPdf: true }, { merge: true });
  const page = await lab.page({ user: kid }); await words(page); await tap(page, id); lab.ok('it opens', await isOpen(lab, page, id), await said(page));
  lab.ok('without the answer page', await page.evaluate(() => studentPages().map(p => p.num).join()) === '1,2,3', await page.evaluate(() => studentPages().map(p => p.num).join())); noErrors(lab, page);
}
/* A line that is up and carries nothing: Start says so, and does not swallow the next tap. */
export async function startWithNoInternetSaysSo(lab) {
  await lab.teacher(); const kid = await lab.student({ level: 'P5' }), path = 'tutor-worksheets/set.pdf'; await lab.bucket.file(path).save(Buffer.from(await lab.pdf(1)), { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } });
  await lab.db.collection('tutorAssignments').doc('a1').set({ name: 'Set paper', level: 'P5', subject: 'math', active: true, storagePath: path, keyPages: [], keyRows: [], keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: 1, createdAt: lab.Timestamp.now() });
  const page = await lab.page({ user: kid }); await lab.until(page, () => assignments.length === 1); await words(page); await page.context().setOffline(true); await page.evaluate(() => { startAssignment('a1'); }); await lab.wait(500);
  lab.ok('it says there is no internet', /no internet/i.test((await said(page)).join()), await said(page)); await page.context().setOffline(false);
  await page.evaluate(() => { startAssignment('a1'); }); lab.ok('and the next tap starts it', await lab.until(page, () => view === 'ws' && pages.length === 1, null, 25000), await said(page)); noErrors(lab, page);
}
