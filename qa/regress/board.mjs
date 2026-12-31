/* 🗒 The whiteboard: nothing a pupil puts on it is lost, whatever the network and their other device are doing. */
import { quiet, mistake, openBook, btn, marks, cleared, once, fortnight, dir, json, cloud, listed, poll, newBoard, openBoard, line, saved, strokes, closeBoard, cut, mend } from '../practice-help.mjs';
const put = (lab, p, o) => lab.bucket.file(p).save(JSON.stringify(o), { contentType: 'application/json', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } });
export async function twoDevicesOneBoard(lab) {
  const kid = await lab.student(), a = await lab.page({ user: kid }), id = await newBoard(lab, a); await line(a, 120); await line(a, 160); await saved(lab, a);
  const b = await lab.page({ user: kid, size: 'laptop' }); await openBoard(lab, b, id); for (const y of [220, 260, 300]) await line(b, y); await saved(lab, b);
  await line(a, 420); await saved(lab, a); lab.ok('both devices’ lines are in the cloud', (await cloud(lab, kid.uid, id)).strokes.length === 6, (await cloud(lab, kid.uid, id)).strokes.length); lab.ok('…and on the first device', await strokes(a) === 6);
  await a.keyboard.press('Control+z'); lab.ok('undo takes off only what was drawn here', await strokes(a) === 5); await saved(lab, a);
  await a.evaluate(() => { wb.inst.setTool('eraser'); }); await line(a, 120); await saved(lab, a); lab.ok('one more rubbed out', await strokes(a) === 4);
  await b.evaluate(() => wbLook()); lab.ok('the laptop sees all of that when it is looked at again', await lab.until(b, () => wb.inst.board().strokes.length === 4)); await line(b, 340); await saved(lab, b); lab.ok('what was rubbed out stays gone', (await cloud(lab, kid.uid, id)).strokes.length === 5);
  // An older Study Buddy, still open somewhere, writes its own copy over the board.
  const now = await cloud(lab, kid.uid, id); await put(lab, dir(kid.uid) + id + '.json', { v: 1, id, title: now.title, created: now.created, updated: now.updated + 1, who: '', view: now.view, items: [], strokes: [now.strokes[0], { ...now.strokes[0], id: 'old1', p: [900, 900, 950, 950] }] });
  await a.evaluate(() => wbLook()); lab.ok('lines an older version wrote over come back, and its own is kept', await poll(lab, async () => (await cloud(lab, kid.uid, id)).strokes.length === 6), (await cloud(lab, kid.uid, id)).strokes.length);
  quiet(lab, a); quiet(lab, b);
}
export async function closingWithNoNetwork(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }), id = await newBoard(lab, page); await line(page, 120); await saved(lab, page);
  await cut(page); await line(page, 240); const pic = await lab.browser.newPage({ viewport: { width: 300, height: 200 } }), png = await pic.screenshot(); await pic.close();
  await page.locator('.wbHost input[type=file]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png }); await lab.until(page, () => wb.inst.board().items.length === 1);
  lab.ok('it says it is not in the cloud yet', await lab.until(page, () => /not in the cloud/i.test(document.getElementById('wbStatus').textContent), null, 9000), await lab.text(page, '#wbStatus'));
  lab.ok('← Boards goes back at once', await closeBoard(lab, page)); lab.ok('the card says so too', /Not in the cloud/i.test(await lab.text(page, '.wbListCard')), await lab.text(page, '.wbListCard'));
  // The iPad is put away and picked up again with the network back.
  await lab.wait(900); await page.reload(); await page.unroute('http://127.0.0.1:9199/**'); await lab.again(page, kid);
  await openBoard(lab, page, id); const got = await page.evaluate(() => [wb.inst.board().strokes.length, wb.inst.board().items.length]); lab.ok('the line and the photo are both there after a reload', got[0] === 2 && got[1] === 1, got);
  const up = await poll(lab, async () => { const c = await cloud(lab, kid.uid, id); return c.strokes.length === 2 && c.items[0]?.path && c; }); lab.ok('…and go up', !!up && (await lab.bucket.file(up.items[0].path).exists())[0], await cloud(lab, kid.uid, id));
  // …and with nobody reloading anything, a closed board goes up by itself when the network is back.
  await saved(lab, page); await cut(page); await line(page, 330); await closeBoard(lab, page); await lab.wait(300); await mend(page); lab.ok('a closed board goes on saving', await poll(lab, async () => (await cloud(lab, kid.uid, id)).strokes.length === 3, 25000)); quiet(lab, page);
}
export async function theListIsNeverLost(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }), ids = []; for (let i = 0; i < 2; i++) { ids.push(await newBoard(lab, page)); await closeBoard(lab, page); }
  const p2 = await lab.page({ user: kid, size: 'laptop' }), bad = /boards%2Findex\.json/; await p2.route(bad, r => r.request().method() === 'GET' ? r.abort() : r.continue()); await p2.evaluate(() => { storage.setMaxOperationRetryTime(500); wbShowList(); });
  await lab.until(p2, () => !!wb.listError); await p2.click('.wbListNew'); lab.ok('a new board can be made', await lab.until(p2, () => !!wb.rec)); ids.push(await p2.evaluate(() => wb.id)); lab.ok('the old boards are still listed', (await listed(lab, kid.uid)).length === 2);
  await p2.unroute(bad); await line(p2, 200); await saved(lab, p2); lab.ok('all three are, once the list can be read', await poll(lab, async () => (await listed(lab, kid.uid)).length === 3), (await listed(lab, kid.uid)).map(e => e.id));
  // A list that has already lost boards is put right from the folder.
  await put(lab, dir(kid.uid) + 'index.json', { v: 1, boards: (await listed(lab, kid.uid)).filter(e => e.id === ids[2]) }); await page.evaluate(() => { wb.repairedAt = 0; wbShowList(); });
  lab.ok('lost boards come back to the list', await poll(lab, async () => { const l = (await listed(lab, kid.uid)).map(e => e.id); return ids.every(i => l.includes(i)); }), (await listed(lab, kid.uid)).map(e => e.id)); quiet(lab, page); quiet(lab, p2);
}
export async function deletedOnTheOtherDevice(lab) {
  const kid = await lab.student(), a = await lab.page({ user: kid }), id = await newBoard(lab, a); await line(a, 120); await saved(lab, a); const b = await lab.page({ user: kid, size: 'laptop' }); await openBoard(lab, b, id);
  await closeBoard(lab, a); a.on('dialog', d => d.accept()); await a.locator('.wbListCard button', { hasText: 'Delete' }).click(); await a.waitForFunction(() => { const y = document.getElementById('delYes'); return y && !y.disabled && document.getElementById('delModal').classList.contains('open'); }); await a.click('#delYes'); await poll(lab, async () => !(await cloud(lab, kid.uid, id)));
  await b.evaluate(() => wbLook()); lab.ok('it closes on the other device', await lab.until(b, () => !document.getElementById('wbEditor').classList.contains('open'))); await lab.wait(1500);
  lab.ok('and is not written back', !(await cloud(lab, kid.uid, id)) && !(await listed(lab, kid.uid)).length, await listed(lab, kid.uid)); quiet(lab, a); quiet(lab, b);
}
export async function everyLetterOfANote(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }), id = await newBoard(lab, page); await page.click('[data-wb-tool=note]'); const st = await page.locator('.wbStage').boundingBox(); await page.mouse.click(st.x + 500, st.y + 250);
  await page.keyboard.type('Heat'); await lab.until(page, () => /Saved/.test(document.getElementById('wbStatus').textContent)); await page.keyboard.type(' moves from hot to cold', { delay: 15 });
  lab.ok('"Saved" goes away while there is something unsaved', !/Saved ✓/.test(await lab.text(page, '#wbStatus'))); const text = 'Heat moves from hot to cold';
  lab.ok('the whole note is saved with the caret still in it', await poll(lab, async () => (await cloud(lab, kid.uid, id)).items[0]?.text === text), (await cloud(lab, kid.uid, id)).items);
  await page.click('[data-wb-tool=select]'); await page.keyboard.press('Control+z'); lab.ok('undo still takes the typing back', await page.evaluate(() => (wb.inst.board().items[0] || { text: '' }).text) === ''); await page.keyboard.press('Control+Shift+z');
  await page.click('[data-wb-tool=note]'); await page.mouse.click(st.x + 500, st.y + 250); await page.keyboard.type('!'); await page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await page.reload(); await lab.again(page, kid); await openBoard(lab, page, id);
  lab.ok('a letter typed as the page is put away is there again', await page.evaluate(() => wb.inst.board().items[0].text) === text + '!', await page.evaluate(() => wb.inst.board().items.map(i => i.text))); quiet(lab, page);
}
export async function questionCards(lab) {
  const kid = await lab.student(); await mistake(lab, kid.uid, { id: 'm1' }); await mistake(lab, kid.uid, { id: 'm2', number: '2', subject: 'science', question: 'What happens to the water when it is heated?', answer: 'The water gains heat and evaporates to become water vapour.', ago: 1 }); marks(lab, 50);
  const page = await lab.page({ user: kid }); await openBook(lab, page, 2); await page.evaluate(() => wbSendMistakes(['m1', 'm2'])); await page.click('#wbTargetOpen'); await lab.until(page, () => wb.rec && wb.inst.board().items.length === 2);
  lab.ok('"Putting it on the whiteboard…" does not outstay its welcome', await lab.until(page, () => !/Putting it/.test(document.getElementById('toast').textContent), null, 2500));
  const card = t => page.locator('.wbItem.wb_q', { hasText: t }), check = async (t, v) => { await card(t).locator('.wbQInput').fill(v); await card(t).locator('button', { hasText: 'Check' }).click(); return page.evaluate(m => wb.inst.board().items.find(i => i.mid === m).verdict, t === 'beads' ? 'm1' : 'm2'); };
  const got = []; for (const [t, v] of [['beads', '24'], ['beads', '72 ÷ 3 = 24'], ['beads', '23'], ['heated', 'heat'], ['heated', 'the'], ['heated', 'The water gains heat and evaporates to become water vapour']]) got.push(await check(t, v));
  lab.ok('the verdicts: right, right, wrong, and one stray word is never right', got.join() === 'right,right,wrong,compare,compare,right', got);
  const practise = async () => { await card('beads').locator('button', { hasText: 'Practise' }).click(); await page.fill('#pracAnswer', '24 beads'); await btn(page, 'Check my answer', '#pracFoot').click(); await lab.until(page, () => prac.revealed); await page.evaluate(() => { pracClose(); document.querySelector('.adv-celebration')?.remove(); }); }, done = () => page.evaluate(() => !!wb.inst.board().items.find(i => i.mid === 'm1').done);
  await practise(); lab.ok('practised and right once: the book asks for it again in two weeks', await once(lab, kid.uid, 'm1')); lab.ok('…and the card is not ticked yet', !(await done()));
  await fortnight(lab, page, kid.uid, 'm1'); await practise();
  lab.ok('right again two weeks later: the card says so', await done()); lab.ok('…and so does the book', await cleared(lab, kid.uid, 'm1')); quiet(lab, page);
}
export async function zoomAndAnOldDraft(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }), id = await newBoard(lab, page); await line(page, 200); await page.locator('.wbBar button[aria-label="Zoom in"]').click(); await page.locator('.wbBar button[aria-label="Zoom in"]').click(); await line(page, 300);
  const at = await page.evaluate(() => { const s = wb.inst.board().strokes[1], v = wb.inst.view(), a = Whiteboard.pure.toScreen(v, s.p[0], s.p[1]); return [v.z, a.x, a.y]; }); lab.ok('zoomed in, a line lands under the pen', at[0] > 1.5 && Math.abs(at[1] - 200) < 3 && Math.abs(at[2] - 300) < 3, at);
  await page.mouse.move(600, 400); await page.keyboard.down('Control'); await page.mouse.wheel(0, 4000); await page.keyboard.up('Control'); lab.ok('it never zooms out past 10%', await page.evaluate(() => wb.inst.view().z) >= 0.1); await saved(lab, page); await closeBoard(lab, page); await poll(lab, async () => (await cloud(lab, kid.uid, id)).strokes.length === 2);
  // A draft as v1.106 left it, saved less than a second after the cloud's copy.
  const c = await cloud(lab, kid.uid, id); await page.evaluate(async ([k, d]) => { await wbDb('delete', k.replace('wbDraft:', '')); localStorage.setItem(k, JSON.stringify(d)); }, ['wbDraft:' + kid.uid + ':' + id, { v: 1, id, title: c.title, updated: c.updated + 200, view: c.view, items: [], strokes: [...c.strokes, { ...c.strokes[0], id: 'draft1', p: [1, 1, 60, 60] }] }]);
  await openBoard(lab, page, id); lab.ok('writing an older version kept on the device is brought back', await strokes(page) === 3, await strokes(page)); await saved(lab, page); lab.ok('…and saved', (await cloud(lab, kid.uid, id)).strokes.length === 3); quiet(lab, page);
}
