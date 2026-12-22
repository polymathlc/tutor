import { line, until, words, said, noErrors, crash } from '../storm-help.mjs';
import * as P from '../practice-help.mjs';
/* Both devices look, both see nothing new, both write: the second file lies over the first. */
export async function twoSavesOfOneBoardCross(lab) {
  const kid = await lab.student(), a = await lab.page({ user: kid }), id = await P.newBoard(lab, a); await P.line(a, 120); await P.saved(lab, a); const b = await lab.page({ user: kid, size: 'laptop' }); await P.openBoard(lab, b, id); await lab.until(b, () => wb.inst.board().strokes.length === 1);
  const na = await line(a, /9199.*o\?name=.*json|9199.*boards%2Fwb/), nb = await line(b, /9199/);
  // The write of A is on its way (a slow line) while B looks and writes too.
  let go, held = 0; const shut = new Promise(r => { go = r; }); await a.route(/127\.0\.0\.1:9199\//, async r => { const q = r.request(); if (q.method() === 'POST' && q.url().includes(id) && !/thumb|index/.test(q.url() + (q.postData() || '').slice(0, 300)) && !held) { held++; await shut; } return r.fallback(); });
  await P.line(a, 220); lab.ok('(A is writing)', await until(lab, () => held > 0, 9000)); await P.line(b, 320); lab.ok('B says Saved ✓', await P.saved(lab, b)); await P.closeBoard(lab, b); await lab.wait(1500);
  go(); lab.ok('A says Saved ✓', await P.saved(lab, a)); await lab.wait(1200); const n1 = (await P.cloud(lab, kid.uid, id)).strokes.length; await P.closeBoard(lab, a); await lab.wait(2500);
  const c = await P.cloud(lab, kid.uid, id); lab.ok('all three lines are in the cloud', c.strokes.length === 3, { whenSaidSaved: n1, afterClosing: c.strokes.length });
  const third = await lab.page({ user: kid, size: 'phone' }); await P.openBoard(lab, third, id); lab.ok('a third device shows all three', await lab.until(third, () => wb.inst && wb.inst.board().strokes.length === 3, null, 4000), await P.strokes(third)); noErrors(lab, a); noErrors(lab, b);
}
export async function aNewBoardOnADeadLine(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); await words(page); await page.evaluate(() => wbShowList()); await lab.until(page, () => wb.list !== null); const n = await line(page); n.set('dead'); await page.click('.wbListNew'); await lab.wait(3000); await lab.shot(page, 'new-board-3s'); lab.note(await said(page)); await lab.wait(27000); lab.note('30 s', await said(page)); await lab.shot(page, 'new-board-30s'); n.set('ok'); await lab.wait(2000); lab.note(await page.evaluate(() => [!!wb.rec, view])); noErrors(lab, page);
}
/* The same board in two tabs of one iPad: the device has one drawer for it, and the tab that saves empties the other's things out of it. */
const twoTabs = same => Object.assign(async lab => {
  const kid = await lab.student(), a = await lab.page({ user: kid }), id = await P.newBoard(lab, a); await P.line(a, 120); await P.saved(lab, a); const b = await lab.page({ user: kid, ...(same ? { context: a.context() } : {}) }); await P.openBoard(lab, b, id); await lab.until(b, () => wb.inst.board().strokes.length === 1);
  const n = await line(b, /9199/); n.set('refuse'); await P.line(b, 240); lab.ok('the second tab says its line is kept on this device', await lab.until(b, () => /kept on this device/.test(document.getElementById('wbStatus').textContent), null, 15000), await lab.text(b, '#wbStatus')); await lab.shot(b, 'kept-on-this-device'); await lab.wait(1200);
  await P.line(a, 360); await P.saved(lab, a); await lab.wait(1500); const ctx = b.context(); await b.close(); await lab.wait(500);
  const c = await lab.page({ user: kid, context: ctx }); await P.openBoard(lab, c, id); await lab.wait(2500); lab.ok('the line is there when the board is opened again on that device', await P.strokes(c) === 3, { onScreen: await P.strokes(c), inCloud: (await P.cloud(lab, kid.uid, id)).strokes.length }); noErrors(lab, a); noErrors(lab, c);
}, { limit: 90000 });
export const oneBoardInTwoTabs = twoTabs(true); export const andAgain = twoTabs(true); export const onTwoDevicesItIsKept = twoTabs(false);
