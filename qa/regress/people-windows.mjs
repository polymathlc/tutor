/* The small windows: 📝 Summary, the quick note, a new shelf with no connection, the model board, the public sample. */
const quiet = (lab, ...pages) => pages.forEach(p => lab.ok('no script errors', !p.errors.length, p.errors));
const isOut = (lab, page) => lab.until(page, () => !currentUser && document.getElementById('signedOutCard').checkVisibility());
const next = async (lab, page, u) => { await page.click('#signOutBtn'); await isOut(lab, page); await lab.again(page, u); };
const video = { id: 'v1abc', type: 'video', page: 1, x: 100, y: 100, label: 'Q1', url: 'https://firebasestorage.googleapis.com/v0/b/mathgen--app.firebasestorage.app/o/pdf-annotator%2Flesson-x.webm?alt=media', ts: 1, lessonRecording: { version: 1, manifestUrl: 'https://firebasestorage.googleapis.com/v0/b/mathgen--app.firebasestorage.app/o/pdf-annotator%2Flesson-x.json?alt=media', duration: 4000, pdfHash: 'x' } };

export async function theSummaryForgetsTheLastFamily(lab) {
  const a = await lab.student({ name: 'Caius Tan' }), b = await lab.student({ name: 'Priya Nair' }), extra = { videos: [video] }, ia = await lab.worksheet(a, { name: 'Beads paper', pageCount: 1, extra }), ib = await lab.worksheet(b, { name: 'Ribbons paper', pageCount: 1, extra });
  const page = await lab.page({ user: a }); await page.evaluate(() => localStorage.setItem('polymath.summaryTo', 'old@example.com')); await lab.openWs(page, ia); await page.click('#summaryBtn'); lab.ok('an address of nobody known is not offered', await page.inputValue('.lsTo') === '');
  await page.evaluate(() => { window.__copied = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__copied = t; } } }); }); await page.fill('.lsTo', 'caius-mum@example.com'); await page.locator('#lsModal button', { hasText: 'Copy' }).click();
  lab.ok('the copied words name the paper', await lab.until(page, () => /Beads paper/.test(window.__copied)), await page.evaluate(() => window.__copied.slice(0, 80))); await page.evaluate(() => { location.hash = ''; }); await page.evaluate(() => { localStorage.setItem('polymath.summaryTo:' + currentUser.uid, 'caius-mum@example.com'); }); await page.click('#lsModal .lsClose');
  await next(lab, page, b); await lab.openWs(page, ib); await page.click('#summaryBtn'); lab.ok('the next pupil’s box is empty', await page.inputValue('.lsTo') === '', await page.inputValue('.lsTo')); await page.click('#lsModal .lsClose');
  await next(lab, page, a); await lab.openWs(page, ia); await page.click('#summaryBtn'); lab.ok('and the first family’s is remembered for them', await page.inputValue('.lsTo') === 'caius-mum@example.com'); quiet(lab, page);
}
export async function aDoubleTapOnWriteWrites(lab) {
  await lab.teacher(); const id = await lab.worksheet(lab.TEACHER, { name: 'Beads paper', pageCount: 1, extra: { videos: [video] } }), page = await lab.page({ user: lab.TEACHER, size: 'laptop' }); await lab.openWs(page, id);
  await page.evaluate(() => { window.transcribeAudio = () => new Promise(() => {}); }); await page.click('#summaryBtn'); await page.locator('#lsModal .lsWrite').dblclick(); await lab.wait(300); lab.ok('the second tap is not Stop', !/Stopped/.test(await page.locator('#lsModal').innerText()), (await page.locator('#lsModal .lsList').innerText()).slice(0, 200)); quiet(lab, page);
}
export async function oneNoteFromTwoTaps(lab) {
  await lab.teacher(); const page = await lab.page({ user: lab.TEACHER, size: 'laptop' }); await page.evaluate(() => openQuickNoteModal()); await page.fill('#qnText', 'Always write the units.'); await page.dblclick('#qnSave'); await lab.until(page, () => !document.querySelector('#quickNoteModal.open')); await lab.until(page, () => teachingNotes.length > 0);
  await lab.wait(400); const n = await page.evaluate(async () => (await notesCollRef(currentUser.uid).get()).size); lab.ok('one note', n === 1, n); quiet(lab, page);
}
export async function aShelfMadeWithNoConnection(lab) {
  await lab.teacher(); const page = await lab.page({ user: lab.TEACHER, size: 'laptop' }); await lab.until(page, () => shelvesLoaded); const make = async n => { await page.locator('#shelfBar button', { hasText: 'New shelf' }).click(); await page.fill('#shelfNameInput', n); await page.click('#shelfNameGo'); }, toast = t => lab.until(page, s => new RegExp(s).test(document.getElementById('toast').textContent), t, 7000);
  await page.context().setOffline(true); await make('Holiday papers'); lab.ok('it says it is not saved yet', await toast('not saved yet')); await make('Second shelf'); lab.ok('a second change waits its turn', await toast('still being saved'));
  await page.context().setOffline(false); lab.ok('it is made when the connection is back', await lab.until(page, () => shelves.some(s => s.name === 'Holiday papers'), null, 40000)); await make('Second shelf'); lab.ok('and nothing is lost', await lab.until(page, () => shelves.length === 2)); quiet(lab, page);
}
aShelfMadeWithNoConnection.limit = 90000;
export async function theModelBoardIsOnePupils(lab) {
  const a = await lab.student({ name: 'Caius Tan' }), b = await lab.student({ name: 'Priya Nair' }), ia = await lab.worksheet(a, { pageCount: 1 }), ib = await lab.worksheet(b, { pageCount: 1 }), page = await lab.page({ user: a }); await lab.openWs(page, ia); await page.evaluate(() => openModelStudio());
  const r = await page.evaluate(() => { const s = [...document.querySelectorAll('#msModal svg, #msModal canvas')].map(n => n.getBoundingClientRect()).sort((x, y) => y.width * y.height - x.width * x.height)[0]; return [s.x, s.y]; }); await page.mouse.move(r[0] + 150, r[1] + 150); await page.mouse.down(); await page.mouse.move(r[0] + 400, r[1] + 200, { steps: 6 }); await page.mouse.up(); lab.ok('(a bar was drawn)', await page.evaluate(() => !msApi().isEmpty()));
  await next(lab, page, b); await lab.openWs(page, ib); await page.evaluate(() => openModelStudio()); lab.ok('the next pupil’s board is empty', await page.evaluate(() => msApi().isEmpty()));
  await next(lab, page, a); await lab.openWs(page, ia); await page.evaluate(() => openModelStudio()); lab.ok('the first pupil’s drawing is still theirs', await page.evaluate(() => !msApi().isEmpty())); quiet(lab, page);
}
export async function thePublicSample(lab) {
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop' }), pdf = (await lab.pdf(1)).toString('base64'); await T.evaluate(async p => { const t = await currentUser.getIdToken(); await fetch('https://us-central1-mathgen--app.cloudfunctions.net/sampleMaterialsAdmin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ action: 'uploadWorksheet', subject: 'math', title: 'Sample division', level: 'P5', pdfBase64: p }) }); }, pdf);
  const S = await lab.page({ path: '/sample.html?subject=math', signIn: false }); lab.ok('the voice trial starts', await lab.until(S, () => /Listening/.test(document.getElementById('liveStatus').textContent), null, 25000)); await S.click('#stop'); lab.ok('once it is over it is not offered again', !await S.locator('#start').isVisible() && /trial has ended/.test(await lab.text(S, '#liveStatus')));
  lab.offlineFns.add('studyBuddySample'); await S.click('#hint'); lab.ok('no connection is said in plain words', await lab.until(S, () => /No connection/.test(document.querySelector('#conversation .message:last-child').textContent)), await lab.text(S, '#conversation .message:last-child')); lab.offlineFns.clear(); quiet(lab, S);
}
