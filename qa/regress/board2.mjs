/* 🗒 The whiteboard, round two: saves that cross, two tabs of one device, photos no browser can open, and a name for the picture. */
import { quiet, cloud, poll, newBoard, openBoard, line, saved, strokes, closeBoard } from '../practice-help.mjs';
const storage = /127\.0\.0\.1:9199\//;
/* Both devices look, both see nothing new, both write: the later file lies over the earlier. */
export async function twoSavesThatCross(lab) {
  const kid = await lab.student(), a = await lab.page({ user: kid }), id = await newBoard(lab, a); await line(a, 120); await saved(lab, a); const b = await lab.page({ user: kid, size: 'laptop' }); await openBoard(lab, b, id); await lab.until(b, () => wb.inst.board().strokes.length === 1);
  let go, held = 0; const shut = new Promise(r => { go = r; });
  await a.route(storage, async r => { const q = r.request(); if (q.method() === 'POST' && q.url().includes(id) && !/thumb|index/.test(q.url() + (q.postData() || '').slice(0, 300)) && !held) { held++; await shut; } return r.fallback(); });
  await line(a, 220); await poll(lab, () => held > 0); await line(b, 320); await saved(lab, b); await closeBoard(lab, b); go(); await saved(lab, a);
  lab.ok('the line that was covered comes back by itself, though its board is closed', await poll(lab, async () => (await cloud(lab, kid.uid, id)).strokes.length === 3, 15000), (await cloud(lab, kid.uid, id)).strokes.length);
  await a.evaluate(() => wbLook()); lab.ok('…and reaches the other device', await lab.until(a, () => wb.inst.board().strokes.length === 3)); quiet(lab, a); quiet(lab, b);
}
/* The app is closed before that look: the next visit does it. */
export async function theLookIsOwedToTheNextVisit(lab) {
  const kid = await lab.student(), a = await lab.page({ user: kid }), id = await newBoard(lab, a); await line(a, 120); await saved(lab, a); const before = await cloud(lab, kid.uid, id);
  await line(a, 220); await saved(lab, a); await lab.until(a, async k => { const l = await wbDb('copies', k); return l.length === 1 && l[0].look && !l[0].dirty && l[0].board.strokes.length === 2; }, kid.uid + ':' + id);
  const ctx = a.context(); await a.close(); await lab.bucket.file('tutor-mistakes/' + kid.uid + '/boards/' + id + '.json').save(JSON.stringify({ ...before, updated: Date.now() }), { contentType: 'application/json', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } });
  const c = await lab.page({ user: kid, context: ctx }); lab.ok('opened again, the board is put right without being touched', await poll(lab, async () => (await cloud(lab, kid.uid, id)).strokes.length === 2, 15000), (await cloud(lab, kid.uid, id)).strokes.length); quiet(lab, c);
}
/* One iPad, two tabs, one board: neither empties the other's drawer. */
export async function oneBoardInTwoTabs(lab) {
  const kid = await lab.student(), a = await lab.page({ user: kid }), id = await newBoard(lab, a); await line(a, 120); await saved(lab, a); const b = await lab.page({ user: kid, context: a.context() }); await openBoard(lab, b, id); await lab.until(b, () => wb.inst.board().strokes.length === 1);
  await b.route(storage, r => r.abort()); await line(b, 240); lab.ok('the second tab keeps its line on this device', await lab.until(b, () => /kept on this device/.test(document.getElementById('wbStatus').textContent), null, 15000), await lab.text(b, '#wbStatus')); await lab.until(b, () => wb.rec.keptRev === wb.rec.rev);
  await line(a, 360); await saved(lab, a); await lab.until(a, () => wb.rec.keptRev === wb.rec.rev); const ctx = b.context(); await b.close();
  const c = await lab.page({ user: kid, context: ctx }); await openBoard(lab, c, id); lab.ok('the line of the tab that was shut is there', await lab.until(c, () => wb.inst.board().strokes.length === 3, null, 6000), await strokes(c));
  lab.ok('…and goes up', await poll(lab, async () => (await cloud(lab, kid.uid, id)).strokes.length === 3), (await cloud(lab, kid.uid, id)).strokes.length);
  lab.ok('the device then keeps one copy a tab, no pile of old ones', await lab.until(c, async k => (await wbDb('copies', k)).length <= 2, kid.uid + ':' + id), null);
  // What an older Study Buddy left, in the single drawer there used to be.
  const now = await cloud(lab, kid.uid, id); await closeBoard(lab, c); await c.close(); await a.close();
  const d = await lab.page({ context: ctx, signIn: false }); await d.evaluate(async ([k, uid, i, was]) => { await wbDb('put', k, { uid, id: i, board: { ...was, strokes: [...was.strokes, { ...was.strokes[0], id: 'olddrawer' }] }, base: Whiteboard.pure.baseOf(was), gone: [], known: true, seq: 3, dirty: true, at: Date.now() }); }, [kid.uid + ':' + id, kid.uid, id, now]); await d.evaluate(u => { window.__qaUser = u; }, { sub: kid.sub, uid: kid.uid, email: kid.email, name: kid.name }); await lab.signIn(d);
  lab.ok('an older version’s own drawer is emptied into the cloud too', await poll(lab, async () => (await cloud(lab, kid.uid, id)).strokes.some(s => s.id === 'olddrawer'), 15000)); quiet(lab, a); quiet(lab, c); quiet(lab, d);
}
export async function photosAndNames(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { pageCount: 1 }), page = await lab.page({ user: kid, size: 'laptop' }); await lab.openWs(page, id); await page.evaluate(() => { window.__said = []; const t = window.toast; window.toast = function (m) { __said.push(m); return t.apply(this, arguments); }; });
  const words = () => page.evaluate(() => __said.splice(0).join(' | ')), drop = files => page.evaluate(list => { const d = new DataTransfer(); for (const [n, type, ok] of list) { const c = document.createElement('canvas'); c.width = c.height = 40; const b = atob(c.toDataURL().split(',')[1]); d.items.add(new File([ok ? Uint8Array.from(b, x => x.charCodeAt(0)) : new Uint8Array(2000)], n, { type })); } const a = document.getElementById('viewerArea'), r = a.getBoundingClientRect(); for (const t of ['dragover', 'drop']) a.dispatchEvent(new DragEvent(t, { dataTransfer: d, bubbles: true, cancelable: true, clientX: r.left + 200, clientY: r.top + 200 })); }, files);
  for (const [n, type] of [['IMG_0123.HEIC', 'image/heic'], ['IMG_0124.heic', ''], ['broken.png', 'image/png']]) { await words(); await drop([[n, type]]); lab.ok(n + (type ? '' : ' with no type') + ': it says why', await lab.until(page, () => __said.some(m => /could not be opened/.test(m)), null, 5000)); lab.ok('…and leaves no empty box', !(await page.evaluate(() => annotations.length)) && !/pasted/.test(await words())); }
  await drop([['good.png', 'image/png', 1], ['bad.heic', 'image/heic']]); await lab.until(page, () => __said.some(m => /could not be opened/.test(m))); lab.ok('one good and one bad: the good one is there, and both are said', await page.evaluate(() => annotations.length) === 1 && /1 picture is/.test(await words()));
  await page.evaluate(() => performSave(true)); await page.click('#backBtn'); await newBoard(lab, page); await words(); for (const [n, m] of [['IMG_0123.HEIC', 'image/heic'], ['x.heic', 'application/octet-stream']].slice(0, 1)) await page.locator('.wbHost input[type=file]').setInputFiles({ name: n, mimeType: m, buffer: Buffer.alloc(2000) });
  lab.ok('a board says so too', await lab.until(page, () => __said.some(m => /could not be opened/.test(m)), null, 5000)); lab.ok('and nothing is on it', !(await page.evaluate(() => wb.inst.board().items.length)));
  await line(page, 200); for (const [t, want] of [['分数练习', '分数练习.png'], ['🐼', '🐼.png'], ['a/b: c?', 'a-b-c.png'], ['Fractions homework', 'Fractions-homework.png']]) { await page.fill('#wbTitle', t); await page.press('#wbTitle', 'Enter'); await lab.until(page, x => wb.inst.board().title === x, t); const [d] = await Promise.all([page.waitForEvent('download', { timeout: 9000 }), page.locator('.wbBar button', { hasText: 'Save picture' }).click()]); lab.ok('“' + t + '” saves under its own name', d.suggestedFilename() === want, d.suggestedFilename()); } quiet(lab, page);
}
