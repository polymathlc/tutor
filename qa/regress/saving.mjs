/* A pupil's writing is never lost, never in another paper, and never called saved when it is not. */
import { KEYED, pen, COMMIT, gate, line, ink, on, quiet, label, tap, isOpen, copy, noErrors } from '../saving-help.mjs';
const start = async (lab, extra = {}) => { const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Beads', body: KEYED, pageCount: 1, ...extra }), page = await lab.page({ user: kid }); await lab.openWs(page, id); return { kid, id, page }; };

export async function writingWhileASaveIsOnItsWay(lab) {
  const { id, page } = await start(lab), g = await gate(page, COMMIT);
  await line(lab, page, 140); await page.click('#saveBtn'); lab.ok('(a save is on its way)', await g.waiting()); await line(lab, page, 240); g.open();
  await lab.until(page, () => /✓/.test(document.getElementById('saveBtn').textContent), null, 15000);
  lab.ok('✓ Saved means every stroke is on the server', await ink(lab, id) === 2, { server: await ink(lab, id), label: await label(page) }); noErrors(lab, page);
}
export async function leavingWaitsForWhatIsUnsaved(lab) {
  const { kid, id, page } = await start(lab), other = await lab.worksheet(kid, { name: 'Other', body: KEYED, pageCount: 2 }); await page.evaluate(() => loadWorksheets()); const g = await gate(page, COMMIT);
  await line(lab, page, 140); await page.click('#saveBtn'); await g.waiting(); await line(lab, page, 240); await page.click('#brandHome'); lab.ok('the logo goes home at once', await page.evaluate(() => view) === 'home');
  await tap(page, other); await lab.wait(600); g.open(); lab.ok('the other paper opens', await isOpen(lab, page, other));
  lab.ok('both strokes are on the server by then', await ink(lab, id) === 2, await ink(lab, id)); lab.ok('and none in the other paper', await page.evaluate(() => annotations.length) === 0); noErrors(lab, page);
}
export async function aRefusedSaveStaysWithItsOwnPaper(lab) {
  const { kid, id, page } = await start(lab), other = await lab.worksheet(kid, { name: 'Other', body: KEYED, pageCount: 1 }); await page.evaluate(() => loadWorksheets());
  await page.evaluate(i => { const real = writeBody; window.__refuse = true; writeBody = async (...x) => { if (window.__refuse && x[0] === i) throw new Error('The service is currently unavailable.'); return real(...x); }; }, id);
  await line(lab, page, 140); await page.click('#backBtn'); await tap(page, other); lab.ok('the other paper opens', await isOpen(lab, page, other));
  lab.ok('the first paper’s stroke is kept on the device', await copy(page, id) === 1); lab.ok('nothing is kept, or called unsaved, for the open one', !await copy(page, other) && !/⚠/.test(await label(page)), await label(page));
  await page.evaluate(() => { window.__refuse = false; window.dispatchEvent(new Event('online')); });
  lab.ok('it is sent behind the open paper', await on(lab, async () => await ink(lab, id) === 1)); lab.ok('and the copy is cleared', await lab.until(page, i => !localStorage.getItem('polymath.tutor.unsaved:' + i), id)); lab.ok('the open paper is untouched', await page.evaluate(() => annotations.length) === 0); noErrors(lab, page);
}
export async function twoDevicesOnOnePaper(lab) {
  const { kid, id, page: pad } = await start(lab); await line(lab, pad, 140); await line(lab, pad, 240); await quiet(lab, pad);
  const lap = await lab.page({ user: kid, size: 'laptop' }); await lab.openWs(lap, id);
  await pad.click('#undoBtn'); await quiet(lab, pad); await line(lab, lap, 340); lab.ok('the laptop saves', await quiet(lab, lap));
  const a = (await lab.saved(id)).body.annotations; lab.ok('one stroke of each is there, and the one taken back is not', a.length === 2 && await lap.evaluate(() => annotations.length) === 2, a.map(x => x.points[0].y));
  await pad.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  lab.ok('the iPad shows the laptop’s work when it is looked at again', await lab.until(pad, () => annotations.length === 2)); lab.ok('with nothing left to save', !await pad.evaluate(() => dirty));
  await pad.click('#backBtn'); await line(lab, lap, 440); await quiet(lab, lap); lab.ok('three in the end', await ink(lab, id) === 3, await ink(lab, id)); noErrors(lab, pad); noErrors(lab, lap);
}
/* What is out there today: documents with no history, and a device that has not reloaded and writes the whole body blind. */
export async function anOlderVersionStillOpenSomewhere(lab) {
  const { id, page } = await start(lab, { body: { ...KEYED, annotations: [pen('was')] } }), doc = lab.db.collection('tutorWorksheets').doc(id);
  await line(lab, page, 240); await quiet(lab, page);
  const blind = JSON.stringify({ ...KEYED, annotations: [pen('was'), pen('old', 500)] }); await doc.set({ body: blind, updatedAt: lab.Timestamp.now() }, { merge: true });
  await line(lab, page, 340); await quiet(lab, page); lab.ok('its strokes and ours are all there', await ink(lab, id) === 4, await ink(lab, id));
  // …and its big worksheets live in one fixed file.
  const path = 'tutor-worksheets/' + id + '.body.json', put = b => lab.bucket.file(path).save(JSON.stringify(b), { contentType: 'application/json', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } });
  await put({ ...KEYED, annotations: [pen('big1')] }); await doc.set({ body: '', bodyPath: path, updatedAt: lab.Timestamp.now() }, { merge: true });
  await page.click('#backBtn'); await page.evaluate(i => openWorksheet(i), id); lab.ok('a body in the old file opens, and what this device had saved last is joined in (landedKeep)', await page.evaluate(() => annotations.length === 5 && annotations.some(x => x.id === 'big1')), await page.evaluate(() => annotations.map(x => x.id)));
  await put({ ...KEYED, annotations: [pen('big1'), pen('big2', 600)] }); await doc.set({ updatedAt: lab.Timestamp.now() }, { merge: true });
  await line(lab, page, 440); await quiet(lab, page); lab.ok('written over in place, it is still joined', await ink(lab, id) === 7, await ink(lab, id)); noErrors(lab, page);
}
export async function aHeavyWorksheetReopenedAtOnce(lab) {
  const { id, page } = await start(lab); await page.evaluate(() => { annotations.push({ id: 'photo', page: 1, type: 'image', x: 50, y: 400, w: 200, h: 100, src: 'data:image/png;base64,' + 'A'.repeat(700000) }); renderAllOverlays(); setDirty(true); });
  await quiet(lab, page); const first = (await lab.saved(id)).bodyPath; lab.ok('it went to Storage', !!first); const g = await gate(page, COMMIT); await line(lab, page, 140); await page.click('#backBtn'); await g.waiting(); await tap(page, id); await lab.wait(400); g.open();
  await lab.until(page, () => view === 'ws' && !savingNow && !wsOpening, null, 20000); lab.ok('the last stroke is on the page', await page.evaluate(() => annotations.length) === 2); lab.ok('and on the server', await ink(lab, id) === 2);
  lab.ok('the file it replaced is tidied away', await on(lab, async () => !(await lab.bucket.file(first).exists())[0])); noErrors(lab, page);
}
export async function noInternet(lab) {
  const { id, page } = await start(lab); await page.context().setOffline(true); await line(lab, page, 140);
  lab.ok('the button says it is not saved', await lab.until(page, () => /⚠/.test(document.getElementById('saveBtn').textContent), null, 9000), await label(page)); lab.ok('and it is on the device', await copy(page, id) === 1);
  await page.click('#backBtn'); lab.ok('the shelf stays, and says why', await lab.until(page, () => listOffline && document.querySelectorAll('.wsCard').length && /offline/i.test(document.getElementById('wsList').innerText), null, 20000));
  await page.context().setOffline(false); lab.ok('it saves by itself when the internet is back', await on(lab, async () => await ink(lab, id) === 1, 40000)); lab.ok('and the shelf stops saying so', await lab.until(page, () => !/offline/i.test(document.getElementById('wsList').innerText), null, 20000)); noErrors(lab, page);
}
export async function aTabThatDiedBeforeItSaved(lab) {
  const { id, page } = await start(lab); const g = await gate(page, COMMIT); let asked = ''; page.on('dialog', d => { asked = d.type() === 'beforeunload' ? asked : d.message(); d.accept().catch(() => {}); });
  await line(lab, page, 140); await page.reload(); g.open(); await lab.signIn(page); await lab.db.collection('tutorWorksheets').doc(id).set({ body: JSON.stringify({ ...KEYED, annotations: [pen('laptop', 600)] }), updatedAt: lab.Timestamp.now() }, { merge: true });
  await lab.openWs(page, id); lab.ok('the stroke is back on the page, beside what came since, and nobody was asked', await page.evaluate(() => annotations.length) === 2 && !asked, { n: await page.evaluate(() => annotations.length), asked });
  lab.ok('and on the server', await on(lab, async () => await ink(lab, id) === 2)); noErrors(lab, page);
}
export async function moreTypingInTheSameBox(lab) {
  const { id, page } = await start(lab); await page.evaluate(() => setTool('text')); const at = await page.evaluate(() => { const r = pages[0].svg.getBoundingClientRect(); return [r.left + 100, r.top + 120]; });
  await page.mouse.click(...at); await page.keyboard.type('72 divided by 3'); await quiet(lab, page); await page.keyboard.type(' is 24 beads');
  lab.ok('words typed after ✓ Saved are saved too, with the box still open', await on(lab, async () => /24 beads/.test((await lab.saved(id)).body.annotations[0]?.text || ''), 9000)); lab.ok('the box is still being typed in', !!await page.evaluate(() => editingId)); noErrors(lab, page);
}
