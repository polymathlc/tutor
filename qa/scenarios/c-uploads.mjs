import { KEYED, LOCKED_PDF, net, open, doc, docs, setPaper, state, watchToasts, toasts, clean, clickUp, file } from '../home-help.mjs';
const down = lab => { lab.ai.chat = () => { throw lab.ai.fail(503, {}); }; lab.ai.gemini = () => { throw lab.ai.fail(503, {}); }; };

export async function filesThatAreNotGoodPdfs(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipad' });
  const tries = [['a photo', file('worksheet.jpg', 'xx', 'image/jpeg')], ['a corrupt PDF', file('Corrupt paper.pdf', '%PDF-1.4 this is not really a pdf at all')], ['a text file called .pdf', file('Notes.pdf', 'hello')], ['a zero-byte PDF', file('Empty.pdf', '')], ['a locked PDF', file('Locked paper.pdf', LOCKED_PDF)]];
  for (const [what, f] of tries) { await watchToasts(page); await clickUp(page, [f]); await lab.wait(2200); const s = await state(page); lab.note(what, await toasts(page), { view: s.view, dialogOpen: await page.evaluate(() => document.getElementById('uploadModal').classList.contains('open')) }); if (what === 'a locked PDF') await lab.shot(page, 'locked-pdf'); if (await page.locator('#upCancel').isVisible()) await page.click('#upCancel'); }
  lab.ok('nothing half-made is left on the shelf', !(await docs(lab)).length, await docs(lab));
  await lab.upload(page, { name: 'Good Paper' }); await lab.wsReady(page); lab.ok('a good PDF goes in afterwards', (await state(page)).pages === 3); clean(lab, page);
}
export async function everyAiIsDown(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipad' }); down(lab); await watchToasts(page);
  await lab.upload(page, { name: 'Maths Homework' }); await lab.until(page, () => view === 'ws' && currentDocId, null, 15000); const t = Date.now(); await lab.until(page, () => wsKey.scanPaused, null, 90000);
  const s = await state(page); lab.note('after ' + (Date.now() - t) + ' ms', s, await toasts(page)); await lab.shot(page, 'ai-down');
  lab.ok('with the AI down a pupil can still see the paper just uploaded', s.shown.length > 0, s);
  await page.click('#keyChip'); await lab.wait(1200); await lab.shot(page, 'ai-down-key-tapped'); lab.note('after 🔑', await state(page), await page.evaluate(() => [...document.querySelectorAll('.modalBack.open')].map(m => m.id + ': ' + m.innerText.slice(0, 500))));
  clean(lab, page);
}
everyAiIsDown.limit = 200000;
export async function aiBackAfterARetry(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipad' }); const good = lab.ai.chat, g2 = lab.ai.gemini; down(lab);
  await lab.upload(page, { name: 'Maths Homework' }); await lab.until(page, () => view === 'ws' && currentDocId && wsKey.scanPaused, null, 90000); lab.ai.chat = good; lab.ai.gemini = g2;
  await page.click('#backBtn'); await lab.wait(800); await open(page, 'Maths Homework').click(); const seen = await lab.until(page, () => view === 'ws' && !wsKey.scanPending, null, 25000);
  lab.ok('opening the paper again finishes the check by itself', seen, await state(page)); clean(lab, page);
}
aiBackAfterARetry.limit = 200000;
export async function slowAi(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipad' }); lab.ai.times.chatFirst = 6000; await watchToasts(page); const t = Date.now();
  await lab.upload(page, { name: '' }); await lab.until(page, () => view === 'ws' && currentDocId, null, 15000); await lab.wait(1000); await lab.shot(page, 'pages-being-checked'); lab.note(await state(page));
  await page.click('#keyChip'); await lab.wait(400); lab.note('🔑 tapped while it checks', await page.evaluate(() => [...document.querySelectorAll('.modalBack.open')].map(m => m.id)), await toasts(page)); await lab.shot(page, 'key-tapped-while-checking'); await page.keyboard.press('Escape');
  await lab.until(page, () => !wsKey.scanPending, null, 60000); lab.note('pages showed after ' + (Date.now() - t) + ' ms', await state(page), await toasts(page)); await lab.wait(2500);
  await page.click('#backBtn'); await lab.wait(1200); await lab.shot(page, 'home-after-read'); lab.note(await docs(lab)); clean(lab, page);
}
export async function onePageSheetTakenForAKey(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid }); lab.ai.keyPage = () => ({ kind: 'key', confidence: 0.98 }); await watchToasts(page);
  await lab.upload(page, { name: 'One Pager', pdf: await lab.pdf(1) }); await lab.until(page, () => view === 'ws' && currentDocId && wsKey.scanPaused, null, 40000); await lab.wait(500); const s = await state(page); lab.note(s, await toasts(page)); await lab.shot(page, 'one-page-key');
  lab.ok('a one-page sheet is not hidden whole', s.shown.length === 1, s); await page.click('#keyChip'); await lab.wait(5000); lab.note('after 🔑', await state(page), await page.evaluate(() => [...document.querySelectorAll('.modalBack.open')].map(m => m.id + ': ' + m.innerText.slice(0, 700)))); await lab.shot(page, 'one-page-key-tapped'); clean(lab, page);
}
export async function keyAtTheBack(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid }); lab.ai.keyPage = n => n >= 4 ? { kind: 'key', confidence: 0.98 } : { kind: 'question', confidence: 0.98 }; lab.ai.paper.keyPages = [4]; await watchToasts(page);
  await clickUp(page, [file('scan0001.pdf', await lab.pdf(3, { key: true }))]); await lab.until(page, () => view === 'ws' && currentDocId && !wsKey.scanPending, null, 40000); await lab.wait(3500); const s = await state(page); lab.note(s, await toasts(page));
  lab.ok('the key page is hidden and the questions are not', s.shown.join() === 'Page 1,Page 2,Page 3', s.shown); lab.ok('the paper took its name off the cover', s.title === 'P5 Division Practice', s.title); await page.click('#backBtn'); await lab.wait(1500);
  lab.ok('the shelf shows the new name', await page.evaluate(() => /P5 Division Practice/.test(document.getElementById('wsList').innerText)), await lab.text(page, '#wsList')); clean(lab, page);
}
export async function leaveStraightAfterUpload(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid }); lab.ai.times.chatFirst = 1500; await watchToasts(page);
  await clickUp(page, [file('scan0001.pdf', await lab.pdf(3))]); await lab.until(page, () => view === 'ws' && currentDocId, null, 15000); await page.click('#backBtn'); await lab.wait(9000);
  const list = await lab.text(page, '#wsList'), all = await docs(lab); lab.note(all, await toasts(page)); await lab.shot(page, 'left-straight-after-upload');
  lab.ok('the shelf shows the name the app says it read', !/scan0001/.test(list) || all[0].name === 'scan0001', { list: list && list.slice(0, 300), server: all[0] && all[0].name });
  await page.locator('.wsCard button', { hasText: 'Open' }).first().click(); lab.ok('it opens and finishes its check', await lab.until(page, () => view === 'ws' && !wsKey.scanPending && pages[0].canvas.width > 50, null, 20000), await state(page)); clean(lab, page);
}
export async function longLandscapeAndScanned(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipad' }); let t = Date.now();
  await lab.upload(page, { name: 'Long Paper ' + 'very long name '.repeat(12) + '数学练习', pdf: await lab.pdf(64) }); await lab.wsReady(page, 60000); lab.note('64 pages ready in', Date.now() - t); let s = await state(page); lab.ok('all 64 pages', s.pages === 64 && s.shown.length === 64, s.pages);
  await page.evaluate(() => { const a = document.getElementById('viewerArea'); a.scrollTop = a.scrollHeight; }); lab.ok('the last page draws', await lab.until(page, () => pages[63].canvas.width > 50, null, 8000)); lab.note('canvases held', await page.evaluate(() => pages.filter(p => p.canvas.width > 0).length)); await lab.shot(page, 'long-paper');
  await page.click('#backBtn'); await lab.wait(1500); await page.locator('#wsList').scrollIntoViewIfNeeded(); await lab.shot(page, 'long-name-card'); lab.note('sideways', await lab.sideways(page));
  await lab.upload(page, { name: 'Landscape', pdf: await lab.pdf(2, { landscape: true }) }); await lab.wsReady(page); await lab.shot(page, 'landscape'); await page.click('#backBtn'); await lab.wait(800);
  const pic = await lab.browser.newPage(); await pic.setViewportSize({ width: 600, height: 840 }); await pic.setContent('<h1>P5 Science</h1><p>1) What is heat?</p>'); const png = (await pic.screenshot()).toString('base64'); await pic.close();
  await lab.upload(page, { name: 'Scanned', pdf: await lab.pdf([1, 2, 3].map(() => '<img style="width:100%" src="data:image/png;base64,' + png + '">')) }); await lab.wsReady(page); s = await state(page); lab.ok('a scanned paper opens', s.pages >= 3 && s.shown.length === s.pages, s); clean(lab, page);
}
longLandscapeAndScanned.limit = 200000;
export async function aPileWithABadOne(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'laptop' }); await watchToasts(page);
  await clickUp(page, [file('One.pdf', await lab.pdf(1)), file('Bad.pdf', 'junk'), file('photo.png', 'x', 'image/png'), file('Two.pdf', await lab.pdf(2))]); lab.ok('the pile ends on the shelf', await lab.until(page, () => /worksheets? uploaded/.test(document.getElementById('toast').textContent), null, 60000)); lab.note(await toasts(page), await docs(lab)); await lab.shot(page, 'pile-done'); clean(lab, page);
}
export async function wanderOffDuringAPile(lab) {
  const kid = await lab.student(); await lab.worksheet(kid, { name: 'Old Paper', body: KEYED }); const page = await lab.page({ user: kid }); lab.ai.times.chatFirst = 1200; await watchToasts(page);
  await clickUp(page, [file('One.pdf', await lab.pdf(1)), file('Two.pdf', await lab.pdf(2)), file('Three.pdf', await lab.pdf(3))]); await lab.until(page, () => view === 'ws' && currentDocId, null, 15000); await lab.wait(300); await page.click('#backBtn'); await lab.wait(250); await open(page, 'Old Paper').click(); await lab.wait(16000);
  const all = await docs(lab), said = await toasts(page); lab.note(all, said, await state(page)); lab.ok('every paper in the pile arrived, or the pupil was told it stopped', all.length === 4 || said.some(t => /left out|stopped|not uploaded/i.test(t)), { onShelf: all.map(d => d.name), said }); clean(lab, page);
}
export async function uploadWithNoInternet(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipad' }); const pdf = await lab.pdf(3); await watchToasts(page); await page.context().setOffline(true);
  await lab.upload(page, { name: 'Bus Paper', pdf }); await lab.wait(32000); const s = await state(page); await lab.shot(page, 'offline-upload-32s'); lab.note(s, await toasts(page));
  lab.ok('half a minute into an upload that cannot go anywhere, the screen says something', !!s.toast || /upload|offline/i.test(s.status), { toast: s.toast, view: s.view, said: await toasts(page) });
  await page.context().setOffline(false); lab.note('goes through once back online', await lab.until(page, () => view === 'ws' && currentDocId, null, 60000), await toasts(page)); clean(lab, page);
}
export async function wifiDropsMidUpload(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipad' }); const n = await net(page); n.put = 1500; await watchToasts(page);
  await lab.upload(page, { name: 'Half Paper' }); await lab.wait(700); await page.reload(); await lab.signIn(page); await lab.wait(1500); const all = await docs(lab); lab.note('reloaded mid-upload', all); lab.ok('no card that cannot open', !all.length || (await lab.bucket.file(all[0].storagePath).exists())[0], all); clean(lab, page);
}
export async function signOutMidUpload(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid }); const n = await net(page); n.put = 2500; await watchToasts(page);
  await lab.upload(page, { name: 'Leaving Paper' }); await lab.wait(600); await page.click('#signOutBtn'); await lab.wait(6000); lab.note(await toasts(page), await docs(lab), await page.evaluate(() => ({ view, u: !!currentUser }))); await lab.shot(page, 'signed-out-mid-upload'); lab.ok('a signed-out screen shows no worksheet', await page.evaluate(() => view === 'home')); clean(lab, page);
}
export async function separateKeyFile(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid }); await watchToasts(page); await clickUp(page, [file('Paper.pdf', await lab.pdf(2))], { name: 'Keyed Paper', key: file('Marking scheme.pdf', await lab.pdf(['<h2>Answer key</h2><p>1) 24</p>'])) });
  await lab.wsReady(page); lab.ok('the key is read', await lab.until(page, () => wsKey.rows.length > 0, null, 15000), await toasts(page)); lab.note(await state(page));
  await page.click('#backBtn'); await lab.wait(700); await page.click('#uploadBtn'); lab.ok('the next upload does not carry the last key', !(await lab.text(page, '#upKeyName'))); clean(lab, page);
}
