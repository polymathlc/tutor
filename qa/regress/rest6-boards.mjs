/* 🗒 Round 6: what was just put on a board is what is seen, on every screen; and nothing comes up over the page a child has gone on to. */
import { quiet, mistake, openBook, newBoard, closeBoard, line, saved, poll } from '../practice-help.mjs';
import { KEYED, listed } from '../saving-help.mjs';
/* How much of each thing on the board is on the screen, in percent. */
const seen = page => page.evaluate(() => { const s = document.querySelector('.wbStage').getBoundingClientRect(); return wb.inst.board().items.map(it => { const r = document.querySelector('.wbStage [data-id="' + it.id + '"]').getBoundingClientRect(); const w = Math.min(r.right, s.right) - Math.max(r.left, s.left), h = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top); return Math.round(100 * Math.max(0, w) * Math.max(0, h) / (r.width * r.height)); }); });
const settled = async (lab, page) => { await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); return seen(page); };
const isOpen = (lab, page) => lab.until(page, () => wb.rec && document.getElementById('wbEditor').classList.contains('open') && !document.getElementById('wbHost').inert);
const book = async (lab, uid) => { for (let i = 0; i < 3; i++) await mistake(lab, uid, { id: 'm' + i, number: String(i + 1), ago: i, question: 'Question ' + i + ': 3 equal groups contain ' + (72 + i * 3) + ' beads. How many are in each group?' }); };
const put = async (page, i, go = '#wbTargetOpen') => { await page.locator('#mistList .mistCard', { hasText: 'Question ' + i }).first().locator('button', { hasText: /whiteboard/i }).first().click(); await page.locator('#wbTargetModal.open ' + go).click(); };
const second = size => async lab => {
  const kid = await lab.student(); await book(lab, kid.uid); const page = await lab.page({ user: kid, size }); await openBook(lab, page, 3);
  for (let i = 0; i < 3; i++) { if (i) await openBook(lab, page, 3); await put(page, i); await lab.until(page, n => wb.rec && wb.inst.board().items.length === n, i + 1); await isOpen(lab, page); const v = await settled(lab, page); lab.ok('question ' + (i + 1) + ', just put there, is on the screen', v.length === i + 1 && v[i] > 90, v); await closeBoard(lab, page); }
  quiet(lab, page);
};
export const theNextQuestionOnAPhone = second('phone'), theNextQuestionOnAnIpad = second('ipad');
/* Put there without opening it, twice; then the board is opened from its list. A second visit keeps the place the child chose. */
export async function twoPutThereAndThenOpened(lab) {
  const kid = await lab.student(); await book(lab, kid.uid); const page = await lab.page({ user: kid, size: 'laptop' }); const id = await newBoard(lab, page); await line(page, 200); await saved(lab, page); await closeBoard(lab, page); await openBook(lab, page, 3);
  for (const i of [0, 1]) { await put(page, i, '#wbTargetAdd'); await lab.until(page, () => /✓ Put it/.test(document.getElementById('toast').textContent)); }
  const go = async () => { await page.evaluate(i => { wbShowList().then(() => wbOpen(i)); }, id); await lab.until(page, i => wb.id === i, id); await isOpen(lab, page); return settled(lab, page); }; let v = await go(); lab.ok('both are on the screen', v.length === 2 && v.every(n => n > 90), v);
  await page.evaluate(() => wb.inst.zoomBy(1.6)); const at = await page.evaluate(() => wb.inst.view().z); await closeBoard(lab, page); await go(); lab.ok('opened again on this screen, it is where it was left', Math.abs(await page.evaluate(() => wb.inst.view().z) - at) < 0.01, [at, await page.evaluate(() => wb.inst.view().z)]); quiet(lab, page);
}
/* Left on the laptop with its question at one side: on the phone that was a strip of its corner. */
export async function theLaptopsBoardOnThePhone(lab) {
  const kid = await lab.student(); await book(lab, kid.uid); const L = await lab.page({ user: kid, size: 'laptop' }); await openBook(lab, L, 3); await put(L, 0); await lab.until(L, () => wb.rec && wb.inst.board().items.length === 1); await isOpen(lab, L); await settled(lab, L); await line(L, 300, 60); await saved(lab, L); const id = await L.evaluate(() => wb.id); lab.ok('(the question is in the middle of the laptop)', (await seen(L))[0] > 90); await closeBoard(lab, L);
  const F = await lab.page({ user: kid, size: 'phone' }); await F.evaluate(i => { wbShowList().then(() => wbOpen(i)); }, id); await lab.until(F, i => wb.id === i, id); await isOpen(lab, F); const v = await settled(lab, F); lab.ok('it is on the phone’s screen as well', v[0] > 90, v); quiet(lab, F); quiet(lab, L);
}
/* ➕ and “Put it there and open it” on a slow line: the child has opened a worksheet meanwhile. */
const slow = (size, engine) => async lab => {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Division practice', body: KEYED }); await book(lab, kid.uid); const page = await lab.page({ user: kid, size, engine }); await listed(lab, page, id);
  let go, held = 0, shut = new Promise(r => { go = r; }); const wire = async r => { const q = r.request(); if (shut && q.method() === 'POST' && /boards/.test(decodeURIComponent(q.url() + (q.postData() || '').slice(0, 400)))) { held++; await shut; } return r.fallback().catch(() => {}); }; await page.route(/127\.0\.0\.1:9199\//, wire);
  const paper = async () => { await page.evaluate(i => { showView('home'); openWorksheet(i); }, id); await lab.until(page, () => view === 'ws' && pages.length); }, over = () => page.evaluate(() => view === 'ws' && !document.getElementById('wbEditor').classList.contains('open'));
  await page.evaluate(() => { wbShowList(); }); await lab.until(page, () => wb.list !== null); await page.click('.wbListNew'); await poll(lab, () => held > 0); lab.ok('the button says what it is doing and cannot be pressed twice', await page.evaluate(() => { const b = document.querySelector('.wbListNew'); return b.disabled && /Making/.test(b.textContent); }));
  await page.click('#wbBackBtn'); await paper(); go(); shut = null; lab.ok('(the board is made)', await lab.until(page, () => (wb.list || []).length === 1 && !wb.making)); await page.evaluate(() => new Promise(r => setTimeout(r, 400))); lab.ok('the worksheet stays on the screen', await over(), await page.evaluate(() => view));
  await page.click('#backBtn'); await openBook(lab, page, 3); shut = new Promise(r => { go = r; }); held = 0; await put(page, 0); await poll(lab, () => held > 0); await paper(); go(); shut = null; lab.ok('it is said where the question went', await lab.until(page, () => /✓ Put it on/.test(document.getElementById('toast').textContent)), await lab.text(page, '#toast')); lab.ok('and that board does not open over the worksheet either', await over()); quiet(lab, page);
};
export const aNewBoardNeverComesOverThePaper = slow('phone'), aNewBoardInSafari = slow('ipad', 'webkit');
