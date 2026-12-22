import { marks, row, KEY, ink, ended } from '../help-marking.mjs';
import { goOn, status, pins, checked, goTo, type } from '../r4-new.mjs';
import { free } from '../view2-kit.mjs';
const J = rows => JSON.stringify({ questions: rows });
export async function go(lab, { size = 'ipadWide', engine, pages = 3, annotations = [], pdf, on = true, body = {}, guidance = 'method', release = 'published' } = {}) {
  lab.release = release; const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }), id = await lab.worksheet(kid, { pageCount: pages, pdf: pdf || await lab.pdf(pages), guidance, body: { annotations, hints: [], chat: [], marking: { items: [] }, key: KEY, ...body } });
  const page = await lab.page({ user: kid, size, engine }); await page.evaluate(() => { window.__said = []; const t = toast; toast = (m, n) => { if (m) window.__said.push(m); return t(m, n); }; }); await lab.openWs(page, id); if (on) await goOn(page); return { page, kid, id };
}
const fin = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors), asked = lab => lab.asked.map(a => a.p + a.engine).join(',');
const shut = async (lab, page) => { await page.click('#buddyClose'); await lab.wait(700); };
/* NEWLOOK: the last question is written with the next page already filling more of the screen; then she scrolls on. */
export async function theLastQuestionOfThePage(lab) {
  marks(lab); for (const [size, engine] of [['ipad', 'webkit'], ['ipadWide', 'webkit'], ['phone', 'chromium']]) { lab.asked.length = 0; const { page } = await go(lab, { size, engine }); await shut(lab, page);
    await lab.write(page, 1, [[80, 200], [200, 208], [300, 200]]); await lab.write(page, 1, [[80, 400], [200, 408], [300, 400]]);
    // she scrolls a little, so that question 4 is near the top of the screen, and writes it
    await page.evaluate(() => { const v = document.getElementById('viewerArea'), r = pages[0].wrap.getBoundingClientRect(), a = v.getBoundingClientRect(); v.scrollTop += r.top + r.height * 0.70 - a.top; }); await lab.wait(600); const v0 = await page.evaluate(() => visiblePage().num);
    const at = await page.evaluate(() => { const r = pages[0].svg.getBoundingClientRect(), k = r.width / pages[0].baseW; return [r.left + 80 * k, r.top + 640 * k, k]; }); await page.mouse.move(at[0], at[1]); await page.mouse.down(); await page.mouse.move(at[0] + 100 * at[2], at[1] + 6, { steps: 6 }); await page.mouse.up(); await lab.wait(2500); await lab.shot(page, 'q4-' + size); lab.note(size, 'visible while writing Q4: page ' + v0, await status(page), 'marks on', (await pins(page)).map(p => p.page), asked(lab), await page.evaluate(() => annotations.length + ' strokes'));
    await goTo(lab, page, 2, 420); await lab.wait(2500); const a = (await pins(page)).map(p => p.page); lab.ok(size + ': scrolled on to page 2, page 1 is checked as it now is', a.includes(1), [a, await status(page), asked(lab)]);
    await goTo(lab, page, 3, 420); await lab.wait(2000); lab.note(size + ' on page 3:', (await pins(page)).map(p => p.page), await status(page), asked(lab)); fin(lab, page); await page.context().close(); }
} theLastQuestionOfThePage.limit = 200000;
/* NEWLOOK: ‹ › between long explanations starts each one at its top. */
export async function theNextNoteStartsAtItsTop(lab) {
  const why = 'There are 72 beads altogether and they are shared equally among 3 groups. Sharing equally means we divide the total by the number of groups. 72 ÷ 3 = 24, and 24 × 3 = 72 checks it. So the number of beads in each group is 24 beads.';
  marks(lab, p => J([1, 2, 3, 4].map(q => row(p, q, { verdict: 'wrong', marks: '0/2', explanation: why, feedback: 'You divided the tens correctly, but look again at what is left over before you share the ones.' }))));
  for (const [size, engine] of [['phone', 'webkit'], ['ipad', 'webkit'], [[667, 375], 'webkit']]) { const { page } = await go(lab, { size, engine, annotations: [ink(1)] }); await shut(lab, page); await goTo(lab, page, 2); await checked(lab, page, 1); await goTo(lab, page, 1); await page.evaluate(() => toast('')); await lab.wait(300); await lab.shot(page, 'note1-' + size); const f = await free(page, '.cmNote button[aria-label="Next answer"]'); lab.note(size, 'Next can be pressed as it opens:', f);
    await page.locator('.cmNote button[aria-label="Next answer"]').click(); await lab.wait(300); await lab.shot(page, 'note2-' + size); const s = await page.evaluate(() => { const n = document.querySelector('.cmNote'), h = n.querySelector('.cmHeading').getBoundingClientRect(), b = n.getBoundingClientRect(); return { scrollTop: n.scrollTop, headShown: h.top >= b.top - 2, h: n.scrollHeight + '/' + n.clientHeight }; }); lab.ok(size + ': the next answer opens at its heading', s.headShown, s); lab.note(size, 'Next again:', await free(page, '.cmNote button[aria-label="Next answer"]')); fin(lab, page); await page.context().close(); }
}
/* Everything down, and a key that cannot be read, in both looks. */
export async function allDownAndABadKey(lab) {
  marks(lab, () => { throw lab.ai.fail(500, {}); }); let { page } = await go(lab, { annotations: [ink(1), ink(2), ink(3)] }); await shut(lab, page); await goTo(lab, page, 2); await lab.until(page, () => /could not|unavailable/.test(document.getElementById('cmStatus').textContent), null, 40000); lab.note('all down:', await status(page), 'said', await page.evaluate(() => window.__said), asked(lab)); await lab.shot(page, 'down');
  marks(lab); await goTo(lab, page, 1); await lab.wait(500); await goTo(lab, page, 2); await lab.wait(3000); lab.note('mended, on again:', await status(page), asked(lab)); await goTo(lab, page, 3); await lab.wait(3000); lab.note('next page:', await status(page), asked(lab)); fin(lab, page); await page.context().close();
  const bad = { ...KEY, pages: [4], rows: [] };
  for (const release of ['classic', 'published']) { marks(lab); const chat = lab.ai.chat; lab.ai.chat = (b, e) => String(b.messages.find(m => m.role === 'system')?.content || '').includes('transcribing the ANSWER KEY') ? '{"rows":[]}' : chat(b, e); const gem = lab.ai.gemini; lab.ai.gemini = r => /transcribing the ANSWER KEY/.test(r.system + r.text) ? '{"rows":[]}' : gem(r);
    ({ page } = await go(lab, { release, on: release !== 'classic', pages: 4, pdf: await lab.pdf(3, { key: true }), annotations: [ink(1), ink(2), ink(3)], body: { key: bad } })); if (release !== 'classic') { await goTo(lab, page, 2); await lab.wait(4000); lab.note('as I go, bad key:', await status(page), asked(lab)); await goTo(lab, page, 3); await lab.wait(3000); lab.note('…page 2:', await status(page), asked(lab)); await lab.shot(page, 'badkey'); }
    await page.evaluate(() => { openBuddy('marking'); runMarking(); }); await lab.wait(1500); await ended(lab, page); lab.note(release + ' Mark my work, bad key:', await page.evaluate(() => marking.items.length), await page.evaluate(() => window.__said.slice(-4)), asked(lab)); fin(lab, page); await page.context().close(); }
} allDownAndABadKey.limit = 220000;
/* On, off, on again; ticks off; workings off; after a full marking. */
export async function onOffAndMarked(lab) {
  marks(lab); const { page } = await go(lab, { annotations: [ink(1), ink(2), ink(3)] }); await goTo(lab, page, 2); await checked(lab, page, 1); await page.locator('label[for=cmToggle]').click(); lab.ok('off: the notes go', !(await pins(page)).length); await page.locator('label[for=cmToggle]').click(); await goTo(lab, page, 1); await lab.wait(500); await goTo(lab, page, 2); await checked(lab, page, 1, 5000); lab.note('on again', asked(lab)); lab.ok('on again costs nothing', lab.asked.length === 1, asked(lab));
  await page.evaluate(() => runMarking()); await ended(lab, page); lab.ok('the full marking asks only for what is new', lab.asked.map(a => a.p).sort().join() === '1,2,3', asked(lab)); const ticks = () => page.evaluate(() => [...document.querySelectorAll('g[data-mark]')].filter(g => g.checkVisibility({ visibilityProperty: true })).length); lab.note('ticks ' + await ticks());
  await goTo(lab, page, 1); await lab.wait(500); await goTo(lab, page, 2); await lab.wait(1500); lab.note('after the full marking, back and on:', (await pins(page)).map(p => p.page), await ticks(), asked(lab), await status(page)); await goTo(lab, page, 1); await page.locator('.cmPin').nth(1).click(); await lab.wait(300); await lab.shot(page, 'after-full'); fin(lab, page);
}
