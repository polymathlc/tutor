/* What Mr Chung reads in the room of a call. And a pupil who taps the moment the shelf is there. */
import { K, words, record, step, tool, ask, join, linked, open, said, on, doc, sets, errs, reach, tap } from '../r7c-kit.mjs';
import { ready7, eight, EIGHT, leaks, ai7 } from '../r7-kit.mjs';
import { goTo } from '../view2-kit.mjs';
const where = T => T.evaluate(() => document.querySelector('#consultRoom .cRoomWhere')?.innerText);
export async function whereThePupilIs(lab) {
  await lab.teacher(); await ready7(lab, 'MID', 'WA1'); await ready7(lab, 'END', 'Heat'); const T = await open(lab, lab.TEACHER, { size: 'laptop' }); for (const n of ['WA1', 'Heat']) { await reach(lab, T, n); await K.set(lab, T, n); }
  const { Ps: [A, B] } = await eight(lab, [EIGHT[2], EIGHT[5]]); await reach(lab, A, 'Heat'); await lab.wait(1500); await tap(A, 'Heat', 'Start it'); await lab.wsReady(A); await tap(B, 'WA1', 'Start it'); await lab.wsReady(B);
  await goTo(lab, B, 5, 300); await ask(lab, B); await lab.wait(500); lab.note('card', await words(T, '.consultAlert')); await join(T, 'Farid'); lab.ok('linked', await linked(lab, B)); await lab.wait(1500); await lab.shot(T, 'w1-room'); await lab.shot(B, 'w1-farid'); const w = await where(T), m = /page (\d+) of (\d+)/.exec(w) || []; lab.ok('the page he is on is one of the pages there are', Number(m[1]) <= Number(m[2]), w); await T.locator('#consultRoom .cEnd').click(); await lab.wait(800);
  await ask(lab, A); await join(T, 'Caius'); lab.ok('linked', await linked(lab, A)); await lab.wait(1200); lab.note('in Heat', await where(T)); await A.click('#backBtn'); await lab.wait(1200); lab.note('on the shelf', await where(T)); await tap(A, 'WA1', 'Start it'); await lab.wsReady(A); await lab.wait(2000); await lab.shot(T, 'w2-room-other-paper'); const x = await where(T); lab.ok('the subject is the one of the paper he is looking at', !/Science/.test(x) || !/WA1/.test(x), x); await T.locator('#consultRoom .cEnd').click(); await lab.wait(500); errs(lab, T, A, B);
}
whereThePupilIs.limit = 130000;
export async function tapTheMomentItIsThere(lab) {
  await lab.teacher(); const T = await open(lab, lab.TEACHER, { size: 'laptop' }); for (const [i, n] of ['One', 'Two', 'Three', 'Four'].entries()) { await ready7(lab, ['NONE', 'END', 'MID', 'NONE'][i], 'Paper ' + n); } await T.reload(); await lab.again(T, lab.TEACHER); for (const n of ['One', 'Two', 'Three', 'Four']) { await reach(lab, T, 'Paper ' + n); await tap(T, 'Paper ' + n, 'Set for my students'); await T.click('#pushGo'); await on(lab, async () => (await sets(lab)).some(s => s.name === 'Paper ' + n)); }
  const { kids, Ps } = await eight(lab, EIGHT.slice(0, 5)); let bad = 0;
  for (const n of ['One', 'Two', 'Three', 'Four']) { await Promise.all(Ps.map(async (P, i) => { await lab.wait(i * 400); await P.reload(); await P.evaluate(() => { window.__said = []; const go = () => { if (typeof toast !== 'function') return setTimeout(go, 20); const t = toast; toast = (m, k) => { window.__said.push(m); return t(m, k); }; }; go(); }); if (!await reach(lab, P, 'Paper ' + n)) await lab.again(P, kids[i]); await tap(P, 'Paper ' + n, 'Start it'); const ok = await lab.until(P, () => view === 'ws' && pages.length && pages[0].canvas, null, 15000); if (!ok) { bad++; lab.note('NOT OPEN', EIGHT[i][0], n, await said(P), await P.evaluate(() => [view, window.__taps])); await lab.shot(P, 'tap-' + n + i); } })); }
  lab.ok('each of twenty taps opened its paper', !bad, bad); errs(lab, T, ...Ps);
}
tapTheMomentItIsThere.limit = 200000;
