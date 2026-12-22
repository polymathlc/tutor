import { errs, mistake, openBook, book, btn, again } from '../mist-help.mjs';
const dir = uid => 'tutor-mistakes/' + uid + '/boards/';
const json = async (lab, p) => { try { return JSON.parse((await lab.bucket.file(p).download())[0].toString()); } catch { return null; } };
const boards = async (lab, uid) => { const i = await json(lab, dir(uid) + 'index.json'); return i ? i.boards : []; };
const newBoard = async (lab, page) => { await page.click('#boardBtn'); await lab.until(page, () => wb.list !== null && document.querySelector('.wbListNew')); await lab.wait(600); await page.click('.wbListNew'); await lab.until(page, () => document.getElementById('wbEditor').classList.contains('open') && wb.id); await lab.wait(300); return page.evaluate(() => wb.id); };
const openBoard = async (lab, page, id) => { await page.click('#boardBtn'); await page.waitForSelector('.wbListCard[data-board="' + id + '"]'); await lab.wait(500); await page.locator('.wbListCard[data-board="' + id + '"] button', { hasText: 'Open' }).click(); await lab.until(page, i => wb.id === i && wb.inst && wb.inst.board().id === i, id); await lab.wait(400); };
const line = async (page, y, x = 200) => { const b = await page.locator('.wbStage').boundingBox(); await page.mouse.move(b.x + x, b.y + y); await page.mouse.down(); await page.mouse.move(b.x + x + 160, b.y + y + 10, { steps: 5 }); await page.mouse.up(); };
const saved = (lab, page, ms = 12000) => lab.until(page, () => wb.rev === wb.savedRev && !wb.saving, null, ms);
// The everyday road.
export async function boardDay(lab) {
  const kid = await lab.student(); await mistake(lab, kid.uid, { id: 'm1', number: '1', answer: '24 beads' }); await mistake(lab, kid.uid, { id: 'm2', number: '2', subject: 'science', topic: 'Heat', question: 'What happens to the water when it is heated?', answer: 'The water gains heat and evaporates to become water vapour.', ago: 1 });
  const page = await lab.page({ user: kid, size: 'ipadWide' }); const id = await newBoard(lab, page); await lab.shot(page, 'board-empty');
  await line(page, 120); await page.click('[data-wb-tool=hl]'); await line(page, 170); await page.click('[data-wb-tool=pen]'); await line(page, 230);
  const n = () => page.evaluate(() => [wb.inst.board().strokes.length, wb.inst.board().items.length]); lab.ok('three strokes', (await n())[0] === 3, await n());
  await page.click('[data-wb-tool=eraser]'); await line(page, 170); lab.ok('rubbed out one', (await n())[0] === 2, await n()); await page.locator('.wbBar button[aria-label^=Undo]').click(); lab.ok('undo', (await n())[0] === 3); await page.locator('.wbBar button[aria-label^=Redo]').click(); lab.ok('redo', (await n())[0] === 2);
  await page.click('[data-wb-tool=note]'); const st = await page.locator('.wbStage').boundingBox(); await page.mouse.click(st.x + 600, st.y + 200); await page.keyboard.type('Remember the units'); await page.click('[data-wb-tool=select]'); lab.ok('note kept', await page.evaluate(() => wb.inst.board().items[0]?.text) === 'Remember the units', await n());
  await page.click('#wbFromMistakes'); await lab.wait(500); await lab.shot(page, 'pick-mistakes'); await page.locator('#wbPickList input').first().check(); await page.locator('#wbPickList input').nth(1).check(); await page.click('#wbPickAdd'); await lab.wait(700); lab.ok('two question cards', await page.locator('.wbItem.wb_q').count() === 2); await lab.shot(page, 'board-questions');
  // check answers the way pupils write them
  const inp = i => page.locator('.wbItem.wb_q').filter({ hasText: i }); const tryIt = async (card, t) => { await inp(card).locator('.wbQInput').fill(t); await inp(card).locator('button', { hasText: 'Check' }).click(); await lab.wait(150); return inp(card).locator('.wbQVerdict').innerText(); };
  const out = {}; for (const t of ['24', '24 beads', '72 ÷ 3 = 24', '23']) out[t] = await tryIt('72 beads', t); for (const t of ['heat', 'the', 'become', 'It freezes']) out[t] = await tryIt('when it is heated', t); lab.note('verdicts', out);
  lab.ok('24 is right, 23 is not', /Right/.test(out['24']) && !/Right/.test(out['23']), out); lab.ok('working that ends in the right answer is not called wrong', /Right/.test(out['72 ÷ 3 = 24']), out); lab.ok('one stray word is not called right', !/Right/.test(out['the']) && !/Right/.test(out['heat']), out);
  // tick off on the board ticks the book
  await inp('72 beads').locator('button', { hasText: 'I can do this now' }).click(); await lab.wait(800); lab.ok('the book ticks too', (await book(lab, kid.uid)).find(m => m.id === 'm1').cleared); await lab.shot(page, 'board-ticked');
  await page.evaluate(() => wb.inst.fit && wb.inst.fit()); lab.ok('saves', await saved(lab, page)); const b = await json(lab, dir(kid.uid) + id + '.json'); lab.ok('the cloud has it all', b && b.strokes.length === 2 && b.items.length === 3, b && [b.strokes.length, b.items.length]);
  await page.fill('#wbTitle', 'My revision 复习'); await page.click('#wbCloseBtn'); await lab.wait(2500); await lab.shot(page, 'board-list'); lab.ok('renamed in the list', (await boards(lab, kid.uid))[0].title === 'My revision 复习', await boards(lab, kid.uid));
  page.once('dialog', d => d.accept()); await page.locator('.wbListCard button', { hasText: 'Delete' }).click(); await lab.wait(1500); lab.ok('deleted', !(await boards(lab, kid.uid)).length && !(await lab.bucket.file(dir(kid.uid) + id + '.json').exists())[0]); errs(lab, page);
}
boardDay.limit = 200000;
// The same board open on the iPad at the centre and the laptop at home.
export async function boardTwoDevices(lab) {
  const kid = await lab.student(); const a = await lab.page({ user: kid, size: 'ipadWide' }); const id = await newBoard(lab, a); await line(a, 120); await saved(lab, a);
  const b = await lab.page({ user: kid, size: 'laptop' }); await openBoard(lab, b, id); for (const y of [180, 240, 300, 360]) await line(b, y); await saved(lab, b); await b.click('#wbCloseBtn'); await lab.wait(1500);
  lab.note('strokes in the cloud after the laptop', (await json(lab, dir(kid.uid) + id + '.json')).strokes.length);
  await line(a, 420); await saved(lab, a); await lab.wait(500); const n = (await json(lab, dir(kid.uid) + id + '.json')).strokes.length; lab.note('and after one more line on the iPad', n);
  lab.ok('the laptop’s four lines are still on the board', n >= 6, n); errs(lab, a); errs(lab, b);
}
// A photo is added while the connection is down, then the board is closed with ✕.
export async function boardCloseWhileOffline(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipadWide' }); const id = await newBoard(lab, page); await line(page, 120); await saved(lab, page);
  await page.route('http://127.0.0.1:9199/**', r => r.abort()); await page.evaluate(() => { storage.setMaxUploadRetryTime(1500); storage.setMaxOperationRetryTime(1500); });
  const pic = await lab.browser.newPage(); const png = await pic.screenshot(); await pic.close(); await line(page, 260);
  await page.locator('.wbHost input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png }); await lab.until(page, () => wb.inst.board().items.length === 1); await lab.wait(4500); lab.note('status', await lab.text(page, '#wbStatus')); await lab.shot(page, 'board-offline');
  await page.click('#wbCloseBtn'); await lab.wait(6000); lab.note('toast on closing', await page.evaluate(() => [document.getElementById('toast').className, document.getElementById('toast').textContent, document.getElementById('wbEditor').classList.contains('open')])); await lab.shot(page, 'board-offline-closed');
  await page.unroute('http://127.0.0.1:9199/**'); await page.evaluate(() => showView('home')); await openBoard(lab, page, id); await lab.wait(1500); const got = await page.evaluate(() => [wb.inst.board().strokes.length, wb.inst.board().items.length]); lab.note('after coming back online', got);
  lab.ok('the lines written offline come back', got[0] === 2, got); lab.ok('the photo added offline is not lost', got[1] === 1, got); errs(lab, page);
}
// A new board is made just when the list cannot be read.
export async function boardListLost(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipadWide' }); for (let i = 0; i < 3; i++) { await newBoard(lab, page); await line(page, 100 + i * 40); await saved(lab, page); await page.click('#wbCloseBtn'); await lab.wait(900); await page.evaluate(() => showView('home')); }
  lab.ok('three boards', (await boards(lab, kid.uid)).length === 3); const p2 = await lab.page({ user: kid, size: 'laptop' });
  await p2.route(/boards%2Findex\.json/, r => r.request().method() === 'GET' ? r.abort() : r.continue()); await p2.evaluate(() => storage.setMaxOperationRetryTime(800));
  await p2.click('#boardBtn'); await lab.wait(2500); await lab.shot(p2, 'board-list-unreadable'); lab.note(await lab.text(p2, '#wbList')); await p2.click('.wbListNew'); await lab.wait(4000); await p2.unroute(/boards%2Findex\.json/);
  const l = await boards(lab, kid.uid); lab.ok('the three old boards are still in the list', l.length >= 3, l.map(x => x.title)); errs(lab, p2);
}
// A long note is typed and the page goes away before the note is tapped out of.
export async function noteThenReload(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipadWide' }); const id = await newBoard(lab, page); await page.click('[data-wb-tool=note]'); const st = await page.locator('.wbStage').boundingBox(); await page.mouse.click(st.x + 500, st.y + 250);
  await page.keyboard.type('Everything I know about heat, typed out over several minutes.', { delay: 60 }); await lab.wait(6000); lab.note('status says', await lab.text(page, '#wbStatus')); const b = await json(lab, dir(kid.uid) + id + '.json'); lab.note('in the cloud', b.items);
  await again(lab, page); await openBoard(lab, page, id); await lab.wait(500); const got = await page.evaluate(() => wb.inst.board().items.map(i => i.text)); lab.ok('the note is still there after a reload', got.includes('Everything I know about heat, typed out over several minutes.'), got); errs(lab, page);
}
// A stroke made while a save is on its way, then the page is left at once.
export async function strokeDuringSave(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipadWide' }); const id = await newBoard(lab, page);
  await page.route('http://127.0.0.1:9199/**', async r => { if (r.request().method() === 'POST') await lab.wait(900); r.continue().catch(() => {}); });
  await line(page, 120); await lab.until(page, () => !!wb.saving); await lab.wait(250); await line(page, 200); await line(page, 260); await lab.wait(1000); await page.click('#wbCloseBtn'); await lab.until(page, () => !document.getElementById('wbEditor').classList.contains('open'), null, 20000); await lab.wait(5000);
  const b = await json(lab, dir(kid.uid) + id + '.json'); lab.ok('all three lines are saved after ✕', b.strokes.length === 3, b.strokes.length); await page.unroute('http://127.0.0.1:9199/**'); await lab.wait(500);
  await lab.shot(page, 'board-list-after-busy-close'); errs(lab, page);
}
// Practise from the board: right answer; the card on the board should follow.
export async function boardPractise(lab) {
  const kid = await lab.student(); await mistake(lab, kid.uid, { id: 'm1' }); const page = await lab.page({ user: kid, size: 'phone' }); await openBook(lab, page, 1);
  await page.locator('#mistList .mistCard button', { hasText: 'Whiteboard' }).click(); await lab.wait(900); await lab.shot(page, 'which-board'); await page.click('#wbTargetOpen'); await lab.until(page, () => wb.id && wb.inst && wb.inst.board().items.length === 1, null, 15000); await lab.wait(600); await lab.shot(page, 'board-phone');
  await page.locator('.wbItem.wb_q button', { hasText: 'Practise' }).click(); await page.fill('#pracAnswer', '24 beads'); await btn(page, 'Check my answer', '#pracFoot').click(); await lab.until(page, () => prac.revealed); await lab.wait(1200); await lab.shot(page, 'practise-over-board'); await btn(page, 'Finish', '#pracFoot').click(); await btn(page, 'Done', '#pracFoot').click(); await lab.wait(500);
  await lab.shot(page, 'board-after-practise'); lab.ok('the card says Got it once the question is Sorted', /Got it/.test(await page.locator('.wbItem.wb_q').innerText()), (await page.locator('.wbItem.wb_q').innerText()).slice(0, 80)); lab.note('sideways', await lab.sideways(page)); errs(lab, page);
}

// The connection is down (with the app's own settings, nothing shortened) and the pupil presses ← Boards.
export async function boardBackButtonOffline(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipadWide' }); const id = await newBoard(lab, page); await line(page, 120); await saved(lab, page); await lab.wait(2500);
  await page.context().setOffline(true); await line(page, 260); await lab.wait(2500); lab.note('status', await lab.text(page, '#wbStatus')); await page.click('#wbCloseBtn'); let shut = false; for (let i = 0; i < 30 && !shut; i++) { await lab.wait(1000); shut = !(await page.evaluate(() => document.getElementById('wbEditor').classList.contains('open'))); if (shut) lab.note('closed after', i + 1, 's'); }
  await lab.shot(page, 'board-back-offline'); lab.ok('← Boards goes back within 30 s when offline', shut, await lab.text(page, '#wbStatus')); await page.context().setOffline(false); await lab.wait(4000);
  lab.note('status once back online', await lab.text(page, '#wbStatus'), await page.evaluate(() => document.getElementById('wbEditor').classList.contains('open'))); errs(lab, page);
}
// Offline changes made well after the last save, board closed after the save has given up, then opened again.
export async function boardDraftComesBack(lab) {
  for (const gap of [300, 2500]) { const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipadWide' }); const id = await newBoard(lab, page); await line(page, 120); await saved(lab, page); await lab.wait(gap);
    await page.evaluate(() => { storage.setMaxUploadRetryTime(1200); storage.setMaxOperationRetryTime(1200); }); await page.route('http://127.0.0.1:9199/**', r => r.abort()); await line(page, 260); await lab.wait(4500); await page.click('#wbCloseBtn'); await lab.until(page, () => !document.getElementById('wbEditor').classList.contains('open')); await lab.wait(500);
    lab.note('kept on the device', await page.evaluate(() => Object.keys(localStorage).filter(k => /^wbDraft/.test(k)).map(k => { const b = JSON.parse(localStorage[k]); return [b.strokes.length, b.updated]; })), 'cloud', (await json(lab, dir(kid.uid) + id + '.json')).updated);
    await page.unroute('http://127.0.0.1:9199/**'); await page.evaluate(() => showView('home')); await openBoard(lab, page, id); await lab.wait(1500); const n = await page.evaluate(() => wb.inst.board().strokes.length); lab.ok('line drawn ' + gap + ' ms after "Saved" comes back', n === 2, n); errs(lab, page); }
}
// Cut a part of a worksheet onto a board, with and without the workings; select, move, resize, duplicate, delete, save picture, clean view, paste.
export async function boardFromWorksheet(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipadWide' }); const ws = await lab.worksheet(kid); await lab.openWs(page, ws); await lab.write(page, 1); await lab.wait(300); const stage = await page.evaluate(() => { const r = pages[0].svg.getBoundingClientRect(); return [r.left, Math.max(r.top, 130), r.width]; });
  await page.click('#wsBoardBtn'); await lab.wait(300); await lab.shot(page, 'snip'); await page.mouse.move(stage[0] + 20, stage[1] + 60); await page.mouse.down(); await page.mouse.move(stage[0] + 420, stage[1] + 330, { steps: 6 }); await page.mouse.up(); lab.ok('asks which board', await lab.until(page, () => document.getElementById('wbTargetModal').classList.contains('open'))); await page.click('#wbTargetOpen');
  lab.ok('the cut is on the board', await lab.until(page, () => wb.id && wb.inst && wb.inst.board().items.length === 1, null, 20000)); await lab.wait(1200); await lab.shot(page, 'cut-on-board'); lab.ok('the picture shows', await page.evaluate(() => { const i = document.querySelector('.wbItem img.wbPic'); return i && i.complete && i.naturalWidth > 50; }));
  await page.click('[data-wb-tool=select]'); const it = page.locator('.wbItem.wb_img'); let b = await it.boundingBox(); await page.mouse.move(b.x + 40, b.y + 40); await page.mouse.down(); await page.mouse.move(b.x + 140, b.y + 90, { steps: 5 }); await page.mouse.up(); const b2 = await it.boundingBox(); lab.ok('moves', Math.abs(b2.x - b.x - 100) < 4, [b.x, b2.x]);
  const h = await page.locator('.wbHandle').boundingBox(); await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down(); await page.mouse.move(h.x + 90, h.y + 60, { steps: 5 }); await page.mouse.up(); const b3 = await it.boundingBox(); lab.ok('resizes in proportion', b3.width > b2.width + 40 && Math.abs(b3.width / b3.height - b2.width / b2.height) < 0.05, [b2, b3]); await lab.shot(page, 'board-selected');
  await page.locator('.wbSelBar button[aria-label=Duplicate]').click(); lab.ok('duplicate', await page.locator('.wbItem.wb_img').count() === 2); await page.keyboard.press('Delete'); lab.ok('delete', await page.locator('.wbItem.wb_img').count() === 1); await page.keyboard.press('Control+z'); lab.ok('undo delete', await page.locator('.wbItem.wb_img').count() === 2); await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); lab.ok('undo back to the first size and place', Math.abs((await it.boundingBox()).x - b.x) < 3 && Math.abs((await it.boundingBox()).width - b.width) < 3, [b, await it.boundingBox()]);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.locator('.wbBar button', { hasText: 'Save picture' }).click()]); lab.ok('Save picture downloads', !!dl, await lab.text(page, '#toast')); if (dl) lab.note(dl.suggestedFilename());
  await saved(lab, page); await again(lab, page); await openBoard(lab, page, (await boards(lab, kid.uid))[0].id); await lab.wait(1500); lab.ok('the picture is there after a reload', await page.evaluate(() => { const i = document.querySelector('.wbItem img.wbPic'); return i && i.complete && i.naturalWidth > 50; })); const [d2] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.locator('.wbBar button', { hasText: 'Save picture' }).click()]); lab.ok('Save picture still works on a reopened board', !!d2, await lab.text(page, '#toast')); errs(lab, page);
}
// Pencil and fingers on Safari.
export async function boardSafari(lab) {
  const kid = await lab.student(); const page = await lab.page({ user: kid, size: 'ipad', engine: 'webkit' }); await lab.wait(1500); lab.note('logs', page.logs.slice(0, 6)); await page.evaluate(() => { const m = document.getElementById('onboardModal'); return m.classList.contains('open'); }).then(o => lab.ok('a pupil who has answered the first questions is not asked again', !o));
  if (await page.evaluate(() => document.getElementById('onboardModal').classList.contains('open'))) return; await newBoard(lab, page); await line(page, 120); await line(page, 200); lab.ok('two lines', await page.evaluate(() => wb.inst.board().strokes.length) === 2); await page.click('[data-wb-tool=note]'); const st = await page.locator('.wbStage').boundingBox(); await page.mouse.click(st.x + 400, st.y + 400); await page.keyboard.type('hello there'); await page.click('[data-wb-tool=pen]'); await lab.wait(300); await lab.shot(page, 'board-safari'); lab.ok('note', await page.evaluate(() => wb.inst.board().items[0]?.text) === 'hello there'); lab.ok('saved', await saved(lab, page)); errs(lab, page);
}
