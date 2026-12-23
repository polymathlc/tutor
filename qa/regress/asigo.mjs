/* “Mark as I go” (new look): what it says of a wrong answer, and which pages it checks. */
import { marks, row, ink, ended } from '../help-marking.mjs';
import { go, goTo, J, asked, status, pins, checked, said, fin, topAt, stroke } from '../asigo-kit.mjs';
const why = '72 shared among 3 groups is 72 ÷ 3 = 24. So there are 24 beads in each group.';

export async function tryAgainDoesNotGiveTheAnswer(lab) {
  marks(lab, p => J([row(p, 1, { verdict: 'wrong', marks: '0/2', studentAnswer: '23', feedback: 'Check the ones digit of your division.', explanation: why }),
    row(p, 2, { verdict: 'partial', marks: '1/2', studentAnswer: '23', feedback: 'Nearly: it should be 24 beads.', explanation: why }), row(p, 3, { verdict: 'correct', marks: '2/2', studentAnswer: '24', feedback: 'Good.', explanation: why })]));
  const { page } = await go(lab, { engine: 'webkit', annotations: [ink(1)] }); await goTo(lab, page, 2); lab.ok('page 1 is checked', await checked(lab, page, 1), await status(page)); await goTo(lab, page, 1);
  const n = async () => (await pins(page))[0]?.note || '', next = () => page.click('.cmNote button[aria-label="Next answer"]');
  let t = await n(); lab.ok('a wrong answer: what to look at, and not the answer', /Try again/.test(t) && /ones digit/.test(t) && !/\b24\b/.test(t), t);
  await next(); t = await n(); lab.ok('a feedback that says the answer is not shown', /Partly right/.test(t) && !/\b24\b/.test(t) && /missing/.test(t), t);
  await next(); t = await n(); lab.ok('a right one is explained', /Correct/.test(t) && /72 ÷ 3 = 24/.test(t), t); await next();
  await page.click('.cmNote .cmHint'); lab.ok('the hint is one tap away', await page.evaluate(() => tool === 'hint' && document.querySelector('.cmNote').hidden)); fin(lab, page);
}
/* The last question is written with the next page already filling more of the screen. */
export async function theLastQuestionOfThePage(lab) {
  marks(lab); const { page } = await go(lab, { size: 'ipadWide' }); await stroke(page, 1, 80, 200); await topAt(lab, page, 1, .8);
  lab.ok('(page 2 has more of the screen)', await page.evaluate(() => visiblePage().num) === 2);
  for (let i = 0; i < 4; i++) { await stroke(page, 1, 80 + i * 30, 700 + i * 12); await lab.wait(1200); }
  lab.ok('nothing is asked while the pencil is still at it', !lab.asked.length, asked(lab));
  lab.ok('left alone for a while, it is checked where it stands', await checked(lab, page, 1), await status(page)); lab.ok('once', lab.asked.length === 1, asked(lab));
  await stroke(page, 1, 80, 770); await lab.until(page, () => !pages[0].wrap.querySelector('.cmLayer')); await goTo(lab, page, 2, 420); await goTo(lab, page, 3, 420);
  lab.ok('written on once more and left: checked as it now is', await checked(lab, page, 1, 5000) && lab.asked.length === 2, [asked(lab), await status(page)]); fin(lab, page);
}
export async function aBackupThatWorksIsUsed(lab) {
  marks(lab, (p, e) => { if (e === 'openai') throw lab.ai.fail(429, { error: { code: 'insufficient_quota' } }); return J([1, 2].map(q => row(p, q))); }); const { page } = await go(lab, { pages: 4, annotations: [1, 2, 3, 4].map(n => ink(n)) });
  for (const n of [2, 3, 4]) { await goTo(lab, page, n); await checked(lab, page, n - 1); } lab.ok('pages 1, 2 and 3 are checked', (await pins(page)).length === 3, [await pins(page), await status(page), asked(lab)]); lab.ok('and nothing is said to be wrong', !(await said(page)).some(m => /could not/.test(m)), await said(page)); fin(lab, page);
}
export async function aCheckThatFailsIsSaidAndMadeGood(lab) {
  marks(lab, () => { throw lab.ai.fail(500, {}); }); const { page } = await go(lab, { pages: 4, engine: 'webkit', annotations: [1, 2, 3].map(n => ink(n)) }); const bad = async () => (await said(page)).filter(m => /could not be checked/.test(m)).length;
  await goTo(lab, page, 2); lab.ok('said with the panel shut', await lab.until(page, () => window.__said.some(m => /could not be checked/.test(m)), null, 40000), await said(page));
  const n = lab.asked.length; await goTo(lab, page, 3); await lab.until(page, () => !_premark.busy && /could not/.test(document.getElementById('cmStatus').textContent), null, 40000); lab.ok('said once', await bad() === 1, await said(page));
  marks(lab); await page.evaluate(() => aiSetEngine('openai')); await goTo(lab, page, 4); lab.ok('back again: the pages passed meanwhile are checked as well', await checked(lab, page, 1, 30000) && await checked(lab, page, 2, 15000) && await checked(lab, page, 3, 15000), [n, asked(lab), await status(page)]); fin(lab, page);
} aCheckThatFailsIsSaidAndMadeGood.limit = 180000;
/* Marked for real, those marks are what stands on the page: not covered again by going past it. */
export async function markMyWorkIsNotCovered(lab) {
  marks(lab); const { page } = await go(lab, { annotations: [ink(1), ink(2)] }); await goTo(lab, page, 2); await checked(lab, page, 1); await page.evaluate(() => { openBuddy('marking'); runMarking(); }); await ended(lab, page); await page.evaluate(() => closeBuddy()); const n = lab.asked.length;
  await goTo(lab, page, 1); await lab.wait(500); await goTo(lab, page, 2); await lab.wait(500); await goTo(lab, page, 3); await lab.wait(1200); lab.ok('no second marks, no second asking', !(await pins(page)).length && lab.asked.length === n, [await pins(page), asked(lab)]);
  await stroke(page, 3, 80, 200); await goTo(lab, page, 1); await stroke(page, 1, 80, 500); await goTo(lab, page, 2); lab.ok('a page changed since is checked', await checked(lab, page, 1), await status(page)); fin(lab, page);
}
