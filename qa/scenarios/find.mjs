import { quiet, hear, said, makePdf, fixture } from '../files-help.mjs';
const ID = '1AbCdEfGhIjKlMnOpQrSt', pdf = () => makePdf([{ w: 595, h: 842 }, { w: 595, h: 842 }]);
const file = (b = pdf(), h = {}) => new Response(b, { headers: { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="P5 Maths SA2.pdf"', ...h } });
/* Every sort of link a family pastes, and what they are told. */
async function linksThatArePasted(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); await hear(page); await lab.until(page, () => paperListReady(), null, 9000); lab.note('papers in the list', await page.evaluate(() => paperListReady() ? paperList.length : paperList));
  await page.click('#findPaperBtn'); await lab.wait(500); await lab.shot(page, 'find-ipad');
  const cases = { 'a private file': ['https://drive.google.com/file/d/' + ID + '/view', () => new Response('', { status: 302, headers: { location: 'https://accounts.google.com/ServiceLogin' } })], 'a file that is gone': ['https://drive.google.com/file/d/' + ID + '/view', () => new Response('', { status: 404 })], 'a photo on Drive': ['https://drive.google.com/file/d/' + ID + '/view', () => new Response(Buffer.from('\xff\xd8\xff\xe0', 'latin1'), { headers: { 'content-type': 'image/jpeg' } })], 'too big': ['https://drive.google.com/file/d/' + ID + '/view', () => file(pdf(), { 'content-length': String(40 * 1048576) })], 'a Drive link with an account number in it': ['https://drive.google.com/file/u/0/d/' + ID + '/view', () => file()], 'a Docs link with an account number in it': ['https://docs.google.com/document/u/0/d/' + ID + '/edit', () => file()], 'a folder with an account number in it': ['https://drive.google.com/drive/u/0/folders/' + ID, () => file()], 'a locked PDF': ['https://drive.google.com/file/d/' + ID + '/view', () => file(fixture('locked.pdf'))] };
  for (const [k, [link, answer]] of Object.entries(cases)) {
    lab.paper = answer; if (!await page.evaluate(() => document.getElementById('uploadModal').classList.contains('open'))) { await page.click('#findPaperBtn'); await lab.wait(300); }
    await page.evaluate(() => { document.getElementById('upAdv').open = true; document.getElementById('upPaste').open = true; }); await page.fill('#upLink', link); await page.click('#upLinkGo'); await lab.until(page, () => !paperBusy, null, 15000); await lab.wait(1200); lab.note(k, '→', await lab.text(page, '#upLinkMsg'), '| toast:', await said(page), '| shelf', (await lab.db.collection('tutorWorksheets').get()).size);
    if (await page.evaluate(() => view === 'ws')) { await page.evaluate(() => performSave(true)); await page.click('#backBtn'); }
  }
  quiet(lab, page);
}
linksThatArePasted.limit = 170000;
/* A link copied while signed in to Google with two accounts has /u/0/ in it. */
export async function linksWithAnAccountNumber(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); await lab.until(page, () => paperListReady(), null, 9000); lab.paper = () => file();
  for (const link of ['https://drive.google.com/file/u/0/d/' + ID + '/view', 'https://docs.google.com/document/u/1/d/' + ID + '/edit']) { await page.click('#findPaperBtn'); await lab.wait(300); await page.evaluate(() => { document.getElementById('upAdv').open = true; document.getElementById('upPaste').open = true; }); await page.fill('#upLink', link); await page.click('#upLinkGo'); const ok = await lab.until(page, () => view === 'ws' && currentDocId, null, 8000); lab.ok(link.slice(8, 40) + '… comes in', ok, await lab.text(page, '#upLinkMsg')); if (!ok) await page.click('#upCancel'); else { await page.evaluate(() => performSave(true)); await page.click('#backBtn'); await lab.until(page, () => view === 'home'); } }
  quiet(lab, page);
}
/* A row tapped; the fetch is slow; the window is closed and another paper opened instead. Then a good one, all the way. */
async function aPaperPickedFromTheList(lab) {
  const kid = await lab.student({ level: 'P5', subject: 'math' }), own = await lab.worksheet(kid, { name: 'My own' }), page = await lab.page({ user: kid, size: 'phone' }); await hear(page); await lab.until(page, () => paperListReady(), null, 9000);
  await page.click('#findPaperBtn'); await lab.wait(500); await lab.shot(page, 'find-phone'); lab.note('sideways', await lab.sideways(page));
  let asked = 0; lab.paper = async u => { asked++; await lab.wait(3000); if (/sgexam/.test(u) && !/\.pdf/.test(u)) return new Response('<html><title>2024 P5 Maths SA2 | SG Exam</title><a href="https://drive.google.com/file/d/' + ID + '/view">Download Paper</a></html>', { headers: { 'content-type': 'text/html' } }); return file(); };
  const row = page.locator('#upPickList .upPickRow').first(); await row.click(); await lab.wait(300); await lab.shot(page, 'find-busy'); await page.locator('#upPickList .upPickRow').nth(1).click({ timeout: 800, force: true }).catch(() => {}); await page.click('#upCancel'); await lab.wait(300); await lab.openWs(page, own); await lab.wait(8000);
  lab.ok('a paper let go of does not arrive', (await lab.db.collection('tutorWorksheets').get()).size === 1 && await page.evaluate(i => currentDocId === i, own), [asked, await said(page)]); await page.click('#backBtn'); await lab.until(page, () => view === 'home');
  await page.click('#findPaperBtn'); await lab.wait(300); await page.fill('#upPickSearch', 'nan hua'); await lab.wait(200); lab.note('nan hua', await lab.text(page, '#upPickCount')); await page.fill('#upPickSearch', ''); await page.locator('#upPickList .upPickRow').first().click(); lab.ok('it opens', await lab.until(page, i => view === 'ws' && currentDocId && currentDocId !== i && !wsKey.scanPending, own, 40000), await said(page)); lab.note(await page.evaluate(() => [docName, wsMeta.level, wsMeta.subject]), await said(page)); await lab.wait(500); await lab.shot(page, 'find-arrived'); quiet(lab, page);
}
/* What the cover says, however it says it. */
async function whatTheCoverSays(lab) {
  const kid = await lab.student({ level: 'P5', subject: 'math' }), page = await lab.page({ user: kid }); await hear(page);
  for (const p of [{ subject: 'science', level: 'P6', title: 'Science Prelim 2025', school: 'Nan Hua Primary School', exam: true, topic: 'Heat', keyPages: [] }, { subject: '华文', level: '小五', title: '五年级华文练习：词语搭配与理解问答综合复习（附答案）', school: '', exam: false, topic: '理解问答', keyPages: [99, -4, 'x'] }, { subject: null, level: 5, title: '<script>window.__xss=1</script>', school: { a: 1 }, exam: 'true', topic: ['x'], keyPages: 'none' }, []]) {
    lab.ai.paper = p; await lab.upload(page, { name: '', pdf: makePdf([{ w: 595, h: 842 }, { w: 595, h: 842 }]) }); await lab.wsReady(page); await lab.until(page, () => !wsKey.scanPending, null, 20000); await lab.wait(300); lab.note(JSON.stringify(p).slice(0, 60), '→', await page.evaluate(() => [docName, wsMeta.level, wsMeta.subject, wsMeta.paperLevel, wsMeta.topic, wsMeta.school, wsKey.pages]), await said(page)); await page.evaluate(() => performSave(true)); await page.click('#backBtn'); await lab.until(page, () => view === 'home');
  }
  lab.ok('nothing in a title runs', !await page.evaluate(() => window.__xss)); await lab.wait(600); await page.locator('#wsList .wsCard').first().scrollIntoViewIfNeeded(); await lab.wait(300); await lab.shot(page, 'cover-names'); quiet(lab, page);
}
/* A key of its own: a good one, then a locked one, a broken one, and a photo. */
export async function aKeyOfItsOwn(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); await hear(page); const put = async (name, buffer, mimeType = 'application/pdf') => { const [c] = await Promise.all([page.waitForEvent('filechooser'), page.click('#keyAttach')]); await c.setFiles([{ name, buffer, mimeType }]); await lab.wait(2500); };
  await lab.upload(page, {}); await lab.wsReady(page); await lab.until(page, () => !wsKey.scanPending, null, 20000); await lab.wait(800); await said(page); await page.click('#keyChip'); await put('key.pdf', await lab.pdf(1)); const now = () => page.evaluate(() => [wsKey.name, wsKey.rows.length, document.getElementById('keyState').innerText.replace(/\s+/g, ' ')]); lab.note('good', await now(), await said(page)); await lab.shot(page, 'key-good');
  for (const [n, b, m] of [['locked.pdf', fixture('locked.pdf')], ['cut.pdf', fixture('cut.pdf')], ['key.jpg', Buffer.from('x'), 'image/jpeg']]) { await put(n, b, m); const r = await now(); lab.note(n, r, await said(page)); if (n !== 'key.jpg') lab.ok(n + ': the good key is not lost to a file that cannot be read', r[1] === 12, r); await lab.shot(page, 'key-' + n); }
  quiet(lab, page);
}

/* The class's key swapped for a file that cannot be read. */
export async function theClassKeepsItsKey(lab) {
  const { mine, open, reach, tap, set } = await import('../help-teacher.mjs'); await lab.teacher(); await mine(lab, 'Class paper', [4]); const T = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, T, 'Class paper'); await set(lab, T, 'Class paper'); const a = async () => (await lab.db.collection('tutorAssignments').get()).docs.map(d => [d.data().keyRows?.length, d.data().keyName])[0]; lab.note('before', await a());
  await tap(T, 'Class paper', 'Open'); await lab.wsReady(T); await T.click('#keyChip'); const [c] = await Promise.all([T.waitForEvent('filechooser'), T.click('#keyAttach')]); await c.setFiles([{ name: 'locked key.pdf', buffer: fixture('locked.pdf'), mimeType: 'application/pdf' }]); await lab.wait(6000); const now = await a(); lab.note('after', now, await T.evaluate(() => window.__said)); lab.ok('the class still has the answers it had', now[0] >= 1, now); quiet(lab, T);
}
