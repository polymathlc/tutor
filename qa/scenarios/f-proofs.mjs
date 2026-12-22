/* What fails on v1.110.0, each shown in two places. Every one should pass after its fix. */
import { marks, row, KEY, ink, ended } from '../help-marking.mjs';
import { book } from '../practice-help.mjs';
import { goOn, status, pins, checked, goTo, type } from '../r4-new.mjs';
const J = rows => JSON.stringify({ questions: rows }), asked = lab => lab.asked.map(a => a.p + a.engine).join(',');
async function go(lab, { size = 'ipad', engine = 'webkit', pages = 3, annotations = [], guidance = 'nudge' } = {}) {
  lab.release = 'published'; const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }), id = await lab.worksheet(kid, { pageCount: pages, guidance, body: { annotations, hints: [], chat: [], marking: { items: [] }, key: KEY } });
  const page = await lab.page({ user: kid, size, engine }); await page.evaluate(() => { window.__said = []; const t = toast; toast = (m, n) => { if (m) window.__said.push(m); return t(m, n); }; }); await lab.openWs(page, id); await goOn(page); await page.click('#buddyClose'); await lab.wait(700); return { page, kid };
}
const fin = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
/* NEWLOOK-1: a wrong answer is not answered for her while she works; and what she got wrong is not lost once she has put it right. */
export async function tryAgainDoesNotGiveTheAnswer(lab) {
  for (const [size, engine] of [['ipad', 'webkit'], ['phone', 'chromium']]) { let right = false; marks(lab, p => J([row(p, 1, right ? { verdict: 'correct', marks: '2/2', studentAnswer: '24' } : { verdict: 'wrong', marks: '0/2', studentAnswer: '23', feedback: 'Check the ones digit of your division.', explanation: '72 shared among 3 groups is 72 ÷ 3 = 24. So there are 24 beads in each group.' })])); const { page, kid } = await go(lab, { size, engine });
    await type(lab, page, 1, 80, 180, '23'); await goTo(lab, page, 2); await checked(lab, page, 1); await goTo(lab, page, 1); const n = (await pins(page))[0]?.note || ''; lab.ok(size + ': “Try again” does not print the answer', /Try again/.test(n) && !/\b24\b/.test(n), n); right = true; await page.evaluate(() => { const a = annotations.find(x => x.type === 'text'); a.text = '24'; renderAllOverlays(); setDirty(true); }); await page.evaluate(() => { openBuddy('marking'); runMarking(); }); await ended(lab, page); lab.note(size + ': copied, then Mark my work:', await page.evaluate(() => marking.items.map(i => i.marks).join()), 'in the mistake book:', (await book(lab, kid.uid)).length); fin(lab, page); await page.context().close(); }
}
/* NEWLOOK-2: see theLastQuestionOfThePage in c-asigo2.mjs. NEWLOOK-3: ChatGPT is down, the stand-ins work: every page passed is still checked. */
export async function aBackupThatWorksIsUsed(lab) {
  for (const code of [429, 500]) { marks(lab, (p, e) => { if (e === 'openai') throw lab.ai.fail(code, { error: { code: code === 429 ? 'insufficient_quota' : 'x' } }); return J([1, 2].map(q => row(p, q))); }); const { page } = await go(lab, { pages: 4, annotations: [1, 2, 3, 4].map(n => ink(n)) }); for (const n of [2, 3, 4]) { await goTo(lab, page, n); await checked(lab, page, n - 1, 7000); } lab.ok(code + ': pages 1, 2 and 3 are checked', (await pins(page)).length === 3, [(await pins(page)).map(p => p.page), await status(page), asked(lab)]); lab.note(code + ' and what she was told, panel shut:', await page.evaluate(() => window.__said)); fin(lab, page); await page.context().close(); }
}
/* NEWLOOK-4: a page that could not be checked says so where she can see it. */
export async function aCheckThatFailsIsSaid(lab) {
  for (const engine of ['webkit', 'chromium']) { marks(lab, () => { throw lab.ai.fail(500, {}); }); const { page } = await go(lab, { engine, annotations: [ink(1), ink(2)] }); await goTo(lab, page, 2); await lab.until(page, () => /could not|unavailable/.test(document.getElementById('cmStatus').textContent), null, 40000); const said = await page.evaluate(() => window.__said.filter(m => /check|mark/i.test(m))); lab.ok(engine + ': said with the panel shut', said.length > 0, ['only in the shut panel: ' + await status(page), said]); fin(lab, page); await page.context().close(); }
}
/* One stop: the message when there is no next page. */
export async function onePageOnly(lab) { marks(lab); const { page } = await go(lab, { pages: 1 }); await type(lab, page, 1, 80, 180, '23'); await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 99999; }); await lab.wait(1500); lab.ok('it does not wait for a next page there is not', !/next page/.test(await status(page)), await status(page)); fin(lab, page); }
