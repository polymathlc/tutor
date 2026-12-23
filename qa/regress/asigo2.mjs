/* “Mark as I go” (new look): long notes on a small screen, the last page, a question over two pages, and the most it asks. */
import { marks, row, ink } from '../help-marking.mjs';
import { free } from '../view2-kit.mjs';
import { go, goTo, J, asked, status, pins, checked, said, fin } from '../asigo-kit.mjs';

export async function theNextNoteStartsAtItsTop(lab) {
  const long = 'You have the right idea. Look at the line where you share the tens, and then at what is left over before you share the ones. '.repeat(3);
  marks(lab, p => J([1, 2, 3, 4].map(q => row(p, q, { verdict: q === 2 ? 'correct' : 'wrong', marks: q === 2 ? '2/2' : '0/2', explanation: long, feedback: long }))));
  for (const [size, engine] of [['phone', 'chromium'], [[667, 375], 'webkit']]) {
    const { page } = await go(lab, { size, engine, annotations: [ink(1)] }); await goTo(lab, page, 2); await checked(lab, page, 1); await goTo(lab, page, 1); await page.evaluate(() => { toast(''); document.querySelector('.cmPin').click(); }); await page.evaluate(() => { const n = document.querySelector('.cmNote'); if (n.hidden) document.querySelector('.cmPin').click(); });
    for (let i = 0; i < 3; i++) {
      const next = page.locator('.cmNote button[aria-label="Next answer"]'); lab.ok(size + ': › is not under anything (' + i + ')', await free(page, '.cmNote button[aria-label="Next answer"]')); await page.evaluate(() => { document.querySelector('.cmNote').scrollTop = 9999; }); await page.evaluate(() => document.querySelector('.cmNote button[aria-label="Next answer"]').click());
      const s = await page.evaluate(() => { const n = document.querySelector('.cmNote'); return [n.scrollTop, n.querySelector('.cmHeading').getBoundingClientRect().top >= n.getBoundingClientRect().top - 2, n.clientHeight]; }); lab.ok(size + ': the next one opens at its top', s[0] === 0 && s[1], s);
    }
    await lab.shot(page, 'note-' + size); fin(lab, page); await page.context().close();
  }
}
export async function theLastPageSaysSo(lab) {
  marks(lab); const { page } = await go(lab, { pages: 2, annotations: [ink(1), ink(2)] }); lab.ok('not yet', /next page/.test(await status(page)), await status(page)); await goTo(lab, page, 2); await checked(lab, page, 1); lab.ok('on the last page it says to use Mark my work', /last page/.test(await status(page)) && /Mark my work/.test(await status(page)) && !/next page/.test(await status(page)), await status(page)); fin(lab, page); await page.context().close();
  const one = (await go(lab, { pages: 1 })).page; lab.ok('and on a paper of one page, from the start', /last page/.test(await status(one)) && !/next page/.test(await status(one)), await status(one)); fin(lab, one);
}
/* Question 4 starts at the foot of page 1 and is asked at the top of page 2. */
export async function aQuestionOverTwoPages(lab) {
  const q = (n, t) => `<p style="margin:18px 0 90px"><b>${n}.</b> ${t}</p>`, bead = n => q(n, `${n} equal groups contain ${n * 24} beads. How many beads are in each group? <span style="float:right">(2)</span>`);
  marks(lab, p => J(p === 1 ? [row(p, 1), row(p, 2), row(p, 4, { verdict: 'wrong', marks: '0/3', studentAnswer: '14' })] : [row(p, 1, { number: '5' })]));
  const { page } = await go(lab, { annotations: [ink(1), ink(1, 600), ink(2)], pdf: await lab.pdf([bead(1) + bead(2) + q(4, 'Mei had 14 red beads and some blue beads. She put all of them into 3 boxes'), '<p>so that each box had the same number of beads and 2 were left over. How many beads did she have at first? <span style="float:right">(3)</span></p>' + bead(5), bead(6)]) });
  await goTo(lab, page, 2); await checked(lab, page, 1); const n = (await pins(page))[0]; lab.ok('its first half is not marked as the whole', n && n.pins.length === 2 && !n.pins.some(t => /Q4/.test(t)), n); lab.ok('and it says why', /Question 4/.test(await status(page)), await status(page)); fin(lab, page);
}
export async function thereIsAMostItAsks(lab) {
  marks(lab); const { page } = await go(lab, { pages: 4, annotations: [1, 2, 3].map(n => ink(n)) }); await goTo(lab, page, 2); await checked(lab, page, 1); await page.evaluate(() => { _premark.calls = 40; }); await goTo(lab, page, 3); lab.ok('it is said', await lab.until(page, () => window.__said.some(m => /which is the most/.test(m))), await said(page)); await goTo(lab, page, 4); await lab.wait(1200); lab.ok('and nothing more is asked', lab.asked.length === 1, asked(lab)); lab.ok('what was checked stays', (await pins(page)).length === 1); lab.ok('said once', (await said(page)).filter(m => /which is the most/.test(m)).length === 1); fin(lab, page);
}
