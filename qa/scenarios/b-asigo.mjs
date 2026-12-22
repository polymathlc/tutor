import { marks, row, paper, KEY, ink, press, choose, ended, until, door } from '../help-marking.mjs';
import { book } from '../practice-help.mjs';
import { goOn, status, pins, checked, goTo, type, look } from '../r4-new.mjs';
import { tool } from '../view2-kit.mjs';
const J = rows => JSON.stringify({ questions: rows });
async function go(lab, { size = 'ipadWide', engine, pages = 3, annotations = [], pdf, on = true, name, body = {}, level = 'P5', guidance = 'method' } = {}) {
  lab.release = 'published'; const kid = await lab.student({ name: 'Caius Tan', level }), id = await lab.worksheet(kid, { pageCount: pages, pdf: pdf || await lab.pdf(pages), name: name || 'Division practice', guidance, body: { annotations, hints: [], chat: [], marking: { items: [] }, key: KEY, ...body } });
  const page = await lab.page({ user: kid, size, engine }); await page.evaluate(() => { window.__said = []; const t = toast; toast = (m, n) => { if (m) window.__said.push(m); return t(m, n); }; }); await lab.openWs(page, id); if (on) await goOn(page); return { page, kid, id };
}
const fin = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
const asked = lab => lab.asked.map(a => a.p + (a.engine || '')).join(',');
/* Wrong, half and right; what the note says about the wrong one, at the lowest help level. */
export async function theNoteAndTheAnswer(lab) {
  marks(lab, p => J([row(p, 1, { studentAnswer: '72 / 3 = 23', verdict: 'wrong', marks: '0/2', answer: '24 beads', explanation: 'There are 72 beads shared among 3 groups. 72 ÷ 3 = 24. So there are 24 beads in each group.', feedback: 'Check the ones digit of your division.' }), row(p, 2, { verdict: 'correct', marks: '2/2' }), row(p, 3, { verdict: 'partial', marks: '1/2' }), row(p, 4, { studentAnswer: '', verdict: '', marks: '0/2', answer: '96', explanation: 'BLANKSECRET', feedback: '' })]));
  const { page, kid } = await go(lab, { size: 'ipad', engine: 'webkit', guidance: 'nudge' }); await type(lab, page, 1, 80, 180, '72 / 3 = 23'); await goTo(lab, page, 2);
  lab.ok('page 1 is checked', await checked(lab, page, 1), await status(page)); await lab.shot(page, 'moved-on'); await goTo(lab, page, 1); await lab.wait(300); await lab.shot(page, 'note-opened-by-itself');
  const p = await pins(page); lab.note(p); lab.ok('a wrong answer’s note does not print the answer (24)', !/\b24\b/.test(p[0]?.note || ''), p[0]?.note);
  lab.ok('a blank is not answered', !JSON.stringify(p).includes('BLANKSECRET') && !JSON.stringify(p).includes('96'), p);
  // …copied out, and marked for real: is the mistake in the book?
  await page.evaluate(() => { annotations.length = 0; renderAllOverlays(); setDirty(true); }); marks(lab, p => J([row(p, 1, { studentAnswer: '24', verdict: 'correct', marks: '2/2' })]));
  await type(lab, page, 1, 80, 180, '72 / 3 = 24'); await page.evaluate(() => runMarking()); await ended(lab, page); lab.note('in the mistake book after correcting: ' + (await book(lab, kid.uid)).length + ', marks ' + await page.evaluate(() => marking.items.map(i => i.marks).join())); fin(lab, page);
}
/* The last question of page 1 is still being written while page 2 fills most of the screen. */
export async function stillWritingAtTheBottom(lab) {
  marks(lab, p => J([row(p, 4, { studentAnswer: '144 /', verdict: 'wrong', marks: '0/2', at: [900, 300] })])); const { page } = await go(lab, { size: 'ipadWide' });
  await page.evaluate(() => closeBuddy()); await lab.wait(300);
  for (const [i, pts] of [[[80, 760], [120, 765], [160, 760]], [[200, 760], [230, 765]], [[250, 760], [290, 768]]].entries()) { await lab.write(page, 1, pts); lab.note('stroke ' + i + ' visible page ' + await page.evaluate(() => visiblePage().num)); await lab.wait(1500); if (i === 0) await lab.shot(page, 'still-writing'); lab.note(await status(page), await pins(page), asked(lab)); }
  await lab.wait(2500); await lab.shot(page, 'still-writing-2'); lab.note('calls ' + asked(lab)); fin(lab, page);
}
/* Typed, and scrolled on without tapping away; then the box is closed on the next page. */
export async function theBoxLeftOpen(lab) {
  marks(lab); for (const engine of ['chromium', 'webkit']) { lab.asked.length = 0; const { page } = await go(lab, { engine }); await type(lab, page, 1, 80, 180, '3 groups = 72, 1 group = 23', false); await goTo(lab, page, 2);
    lab.ok(engine + ' checked with the box still open', await checked(lab, page, 1), await status(page)); await type(lab, page, 2, 80, 180, 'My next answer'); await lab.wait(500); lab.ok(engine + ' the marks are still there after typing on page 2', (await pins(page)).length === 1, [await status(page), asked(lab)]); await goTo(lab, page, 3); await checked(lab, page, 2); lab.note(engine, asked(lab), await status(page)); await goTo(lab, page, 1); await lab.wait(1500); lab.note('back', (await pins(page)).map(p => p.page), asked(lab)); fin(lab, page); await page.context().close(); }
}
/* Rubbed out, undone, written again: what each costs. */
export async function rubbedOutAndUndone(lab) {
  marks(lab, p => J([row(p, 1, { at: [250, 500] }), row(p, 2, { at: [430, 500] })])); const { page } = await go(lab); await lab.write(page, 1, [[80, 200], [200, 208], [300, 200]]); await goTo(lab, page, 2); await checked(lab, page, 1); const n = lab.asked.length;
  await goTo(lab, page, 1, 200); await page.evaluate(() => setTool('eraser')); await lab.write(page, 1, [[180, 190], [180, 220]], 'eraser'); await lab.wait(300); lab.ok('rubbed out: the marks go', (await pins(page)).length === 0, await pins(page)); lab.note(await status(page), await page.evaluate(() => annotations.length)); await lab.shot(page, 'rubbed');
  await goTo(lab, page, 2); await lab.wait(1500); lab.ok('an empty page is not asked about', lab.asked.length === n, asked(lab)); await page.evaluate(() => undo()); await goTo(lab, page, 1); await lab.wait(500); await goTo(lab, page, 2); await lab.wait(1500); lab.ok('undone: the same marks, for nothing', (await pins(page)).length === 1 && lab.asked.length === n, [asked(lab), await status(page)]);
  for (let i = 0; i < 16; i++) { await page.evaluate(i => { annotations.push({ id: 'k' + i, page: 1, type: 'pen', color: '#000', width: 2, points: [{ x: 80, y: 300 + i * 9 }, { x: 200, y: 302 + i * 9 }] }); renderAllOverlays(); setDirty(true); }, i); await goTo(lab, page, 1); await lab.wait(420); await goTo(lab, page, 2); await lab.until(page, () => pages[0].wrap.querySelector('.cmLayer') && !_premark.busy, null, 8000); } lab.note('16 small changes, back and forth: calls ' + (lab.asked.length - n) + ' _premark.calls ' + await page.evaluate(() => _premark.calls)); fin(lab, page);
} rubbedOutAndUndone.limit = 200000;
/* Twenty questions on a page, with sub-parts, and a phone. */
export async function manyQuestions(lab) {
  const long = 'Look again at the last line of the division: 72 is shared among 3 groups. '; marks(lab, p => J(Array.from({ length: 20 }, (_, i) => row(p, 1, { number: 5 + Math.floor(i / 3) + '(' + 'abc'[i % 3] + ')', question: 'Part ' + i + ' of the question asks for beads', at: [60 + i * 46, i % 2 ? 900 : 300], verdict: ['correct', 'wrong', 'partial'][i % 3], marks: ['2/2', '0/1', '1½/2'][i % 3], feedback: long, explanation: long.repeat(4) }))));
  for (const [size, engine] of [['phone', 'chromium'], ['ipad', 'webkit'], [[667, 375], 'webkit']]) { const { page } = await go(lab, { size, engine, annotations: [ink(1)] }); await page.evaluate(() => closeBuddy()); await lab.wait(300); await goTo(lab, page, 2); lab.ok(size + ' checked', await checked(lab, page, 1), await status(page)); await goTo(lab, page, 1); await lab.wait(300); const n = (await pins(page))[0]; lab.note(size + ' pins ' + n?.pins.length); await lab.shot(page, 'many-' + size); 
    const next = page.locator('.cmNote button[aria-label="Next answer"]'); for (let i = 0; i < 6; i++) { await next.click({ timeout: 3000 }).catch(e => lab.note('next: ' + e.message.split('\n')[0])); } await lab.wait(300); await lab.shot(page, 'many6-' + size); lab.note('note now', (await pins(page))[0]?.note.slice(0, 60), 'visible page', await page.evaluate(() => visiblePage().num)); await page.locator('.cmNote .cmClose').click({ timeout: 3000 }).catch(e => lab.note('close: ' + e.message.split('\n')[0])); await lab.wait(200); await lab.shot(page, 'manyclosed-' + size); fin(lab, page); await page.context().close(); }
} manyQuestions.limit = 200000;
/* A slow AI, then the last page, then Mark my work while a check is in the air. */
export async function slowThenMarkMyWork(lab) {
  marks(lab, async p => { await lab.wait(6000); return J([1, 2, 3, 4].map(q => row(p, q))); }); const { page, kid } = await go(lab, { pages: 5, annotations: [1, 2, 3, 4, 5].map(n => ink(n)) });
  for (const n of [2, 3, 4, 5]) { await goTo(lab, page, n); await lab.wait(700); } lab.note(await status(page), asked(lab)); await lab.shot(page, 'slow'); await lab.until(page, () => document.querySelectorAll('.cmLayer').length >= 2, null, 25000); lab.note(asked(lab), (await pins(page)).map(p => p.page)); await page.evaluate(() => openBuddy('marking'));
  await press(page); await lab.wait(400); await page.locator('.markChoiceBtn').first().click({ timeout: 2000 }).catch(() => {}); lab.note(await status(page)); await ended(lab, page); lab.ok('each page is asked about once in all', new Set(lab.asked.map(a => a.p)).size === 5 && lab.asked.length === 5, asked(lab)); lab.ok('all 20 are marked', await page.evaluate(() => marking.items.filter(i => i.marked).length) === 20); lab.note(await status(page), (await book(lab, kid.uid)).length + ' in the book'); await lab.shot(page, 'after-mark'); fin(lab, page);
}
/* ChatGPT out of credit, everything down, and back again. */
export async function theAiFails(lab) {
  marks(lab, (p, engine) => { if (engine === 'openai') throw lab.ai.fail(429, { error: { code: 'insufficient_quota' } }); return J([1, 2, 3, 4].map(q => row(p, q))); }); let { page } = await go(lab, { pages: 5, annotations: [1, 2, 3, 4, 5].map(n => ink(n)) });
  for (const n of [2, 3, 4]) { await goTo(lab, page, n); await checked(lab, page, n - 1, 9000); await lab.wait(300); lab.note('credit gone, page ' + (n - 1) + ':', await status(page), asked(lab)); } lab.ok('with a backup that works, every page passed is checked', (await pins(page)).length === 3, [(await pins(page)).map(p => p.page), await status(page)]); await lab.shot(page, 'credit-gone');
  await page.evaluate(() => { openBuddy('marking'); runMarking(); }); await ended(lab, page); lab.note('Mark my work instead: ' + await page.evaluate(() => marking.items.filter(i => i.marked).length) + ' marked'); fin(lab, page); await page.context().close();
  marks(lab, () => { throw lab.ai.fail(500, {}); }); ({ page } = await go(lab, { annotations: [ink(1), ink(2), ink(3)] })); await page.evaluate(() => closeBuddy()); await goTo(lab, page, 2); await lab.until(page, () => /could not|unavailable/.test(document.getElementById('cmStatus').textContent), null, 40000); lab.note('all down:', await status(page), 'toasts', await page.evaluate(() => window.__said), asked(lab)); await lab.shot(page, 'all-down');
  marks(lab); await page.evaluate(() => { aiSetEngine('openai'); }); await goTo(lab, page, 1); await lab.wait(500); await goTo(lab, page, 2); await lab.wait(3000); lab.note('back up, moved on again:', await status(page), asked(lab)); await goTo(lab, page, 3); await lab.wait(3000); lab.note('next page:', await status(page), asked(lab)); fin(lab, page);
} theAiFails.limit = 200000;
/* One page, the last page, and pages with a key. */
export async function theLastPageAndTheKey(lab) {
  marks(lab); let { page } = await go(lab, { pages: 1 }); await type(lab, page, 1, 80, 180, '23'); await page.evaluate(() => { const v = document.getElementById('viewerArea'); v.scrollTop = 99999; }); await lab.wait(1500); lab.note('one page: ', await status(page), asked(lab)); await lab.shot(page, 'one-page'); fin(lab, page); await page.context().close();
  const key = { ...KEY, pages: [4], rows: [{ number: '1', answer: 'KEYSECRET 24', working: '', marks: '2' }] };
  ({ page } = await go(lab, { pages: 4, pdf: await lab.pdf(3, { key: true }), annotations: [ink(1), ink(2), ink(3)], body: { key } })); for (const n of [2, 3]) { await goTo(lab, page, n); await checked(lab, page, n - 1); } await page.evaluate(() => { const v = document.getElementById('viewerArea'); v.scrollTop = 99999; }); await lab.wait(1500); lab.note('with a key: ', await status(page), asked(lab), (await pins(page)).map(p => p.page)); lab.ok('the key page is not shown', await page.evaluate(() => pages[3].wrap.style.display === 'none')); await lab.shot(page, 'last-page'); fin(lab, page);
}
/* Turned, zoomed, put away, talked over. */
export async function aroundIt(lab) {
  marks(lab, p => J([row(p, 1, { at: [250, 500] }), row(p, 2, { at: [430, 500] })])); const { page, id } = await go(lab, { size: 'ipad', annotations: [ink(1), ink(2)] }); await goTo(lab, page, 2); await checked(lab, page, 1); await goTo(lab, page, 1); const where = () => page.evaluate(() => { const r = pages[0].wrap.getBoundingClientRect(), b = pages[0].wrap.querySelector('.cmPin')?.getBoundingClientRect(); return b && [Math.round((b.x + b.width / 2 - r.x) / r.width * 100), Math.round((b.y + b.height / 2 - r.y) / r.height * 100)]; });
  const a = await where(); await page.setViewportSize({ width: 1180, height: 820 }); await lab.wait(900); lab.note('turned', a, await where(), await status(page)); await lab.shot(page, 'turned'); await page.evaluate(() => zoomBy(1.5)); await lab.wait(700); lab.note('zoomed', await where()); await lab.shot(page, 'zoomed');
  await page.click('#homeBtn', { timeout: 500 }).catch(() => page.click('#backBtn')); await lab.until(page, () => view === 'home'); await lab.openWs(page, id); lab.note('opened again: on? ' + await page.evaluate(() => document.getElementById('cmToggle').checked), (await pins(page)).length); fin(lab, page);
}
