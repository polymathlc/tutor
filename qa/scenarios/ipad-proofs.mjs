/* What the five days showed, each on its own. */
import { BOOK, ordinary, ipad, diary, seen, press, wait, pane, ready, hand, morning, game, saved, end, drag, tapPage, pdf, tape, lock } from '../days-kit.mjs';
import { KEYED } from '../saving-help.mjs';
import { mine, set, reach, card, keyed } from '../help-teacher.mjs';
import { mistake } from '../practice-help.mjs';
const many = (n, t) => Array.from({ length: n }, (_, p) => `<h2>${t} &nbsp; page ${p + 1}</h2>` + [1, 2, 3, 4].map(q => `<p style="margin:18px 0 120px"><b>${p * 4 + q})</b> ${p * 4 + q + 2} equal groups contain ${(p * 4 + q + 2) * 24} beads. How many beads are in each group?</p>`).join(''));
const at = page => page.evaluate(() => { const v = document.getElementById('viewerArea'), r = v.getBoundingClientRect(); const p = pages.find(q => q.wrap.getBoundingClientRect().bottom > r.top + 60); return { doc: docName, topPage: p && p.num, scroll: Math.round(v.scrollTop) }; });
/* Down the paper as a child goes: the ⌄ button, held. */
const down = async (lab, page, to) => { const b = await page.locator('#nudgeDownBtn').boundingBox(); for (let i = 0; i < 60 && (await at(page)).topPage < to; i++) { await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await lab.wait(40); } await lab.wait(400); };
const openCard = async (lab, page, name) => { await card(page, name).locator('button', { hasText: /Open|Start it|Carry on/ }).first().tap(); await lab.until(page, n => view === 'ws' && docName.includes(n) && pages.length && pages[0].canvas.width > 50, name, 20000); await lab.wait(1200); };
const home = async (lab, page) => { await page.tap('#backBtn'); await lab.until(page, () => view === 'home'); await lab.wait(700); };
async function threePapers(lab, engine) {
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop' }); await mine(lab, 'Set paper', [7], { pdf: await lab.pdf([...many(6, 'Set paper'), '<h2>Answer Key</h2><p>1) 24</p>']), pageCount: 7, body: keyed([7]) }); await T.evaluate(() => loadWorksheets()); await reach(lab, T, 'Set paper'); await set(lab, T, 'Set paper'); await T.context().close();
  const kid = await lab.student({ name: 'Tan Mei Lin', level: 'P5' }), ids = {}; for (const n of ['Long paper', 'Other paper']) ids[n] = await lab.worksheet(kid, { name: n, pageCount: 6, pdf: await lab.pdf(many(6, n)), body: KEYED });
  const page = engine === 'webkit' ? await ipad(lab, kid) : await lab.page({ user: kid, size: 'ipad', init: tape }); await lab.until(page, () => assignments.length && worksheets.length === 2); return { kid, ids, page };
}
export async function aNewPaperOpensAtItsFirstPage(lab) {
  for (const engine of ['webkit', 'chromium']) {
    const { page } = await threePapers(lab, engine); await openCard(lab, page, 'Long paper'); await down(lab, page, 5); const was = await at(page); lab.ok(engine + ': page 5 was reached with ⌄', was.topPage >= 5, was); await home(lab, page);
    await openCard(lab, page, 'Set paper'); let n = await at(page); await lab.shot(page, engine + '-set-paper'); lab.ok(engine + ': a paper started for the first time opens at its first page', n.topPage === 1 && n.scroll < 40, { was, n });
    await home(lab, page); await openCard(lab, page, 'Other paper'); n = await at(page); lab.ok(engine + ': so does another paper of their own', n.topPage === 1, n);
    await down(lab, page, 4); await page.tap('#filesBtn'); await lab.wait(500); await page.locator('.filesGo', { hasText: 'Long paper' }).tap(); await lab.until(page, () => docName === 'Long paper' && pages.length); await lab.wait(1200); lab.note(engine + ' through 📂 from page 4', await at(page)); end(lab, page, engine); await page.context().close(); await lab.reset();
  }
} aNewPaperOpensAtItsFirstPage.limit = 200000;
export async function aPaperIsOpenedAgainWhereItWasLeft(lab) {
  const { page } = await threePapers(lab, 'webkit'); await openCard(lab, page, 'Long paper'); await down(lab, page, 5); const was = await at(page); await home(lab, page); await openCard(lab, page, 'Long paper'); lab.note('closed and opened, nothing between', was, await at(page));
  await home(lab, page); await morning(lab, page, 1, true); await openCard(lab, page, 'Long paper'); const n = await at(page); await lab.shot(page, 'next-day'); lab.ok('the next day it opens where it was left', n.topPage === was.topPage, { was, n }); end(lab, page, 'again');
}
export async function theNextDayTheQuestsAreNew(lab) {
  game(lab); const kid = await lab.student({ name: 'Tan Mei Lin', level: 'P5', subject: 'math' }), page = await ipad(lab, kid); const q = () => seen(page, '#adventureHome').then(s => (/Make time to learn .*? (\d \/ \d)/.exec(s) || [])[1] + ' today: ' + 0), ring = () => page.evaluate(() => document.querySelector('.adv-day.is-today')?.getAttribute('aria-label'));
  await lab.until(page, () => document.querySelector('.adv-day.is-today')); await page.evaluate(() => StudyAdventure.marked([1, 2, 3].map(n => ({ marked: true, verdict: 'correct', page: 1, question: 'There are ' + n * 24 + ' beads in ' + n + ' groups. How many in each?', studentAnswer: '24 beads' })), StudyAdventure.capture('math')));
  lab.ok('three answers: today’s quest is done', await lab.until(page, () => /3 \/ 3/.test(document.getElementById('adventureHome').textContent.replace(/\s+/g, ' ')), null, 20000)); const before = [await q(), await ring()]; await lab.wait(7000);
  await morning(lab, page, 1, false); await lab.wait(6000); const after = [await q(), await ring()]; await page.evaluate(() => scrollTo(0, 380)); await lab.wait(300); await lab.shot(page, 'day2-quests'); lab.ok('the next morning, in the same tab, the quests start again', /0 \/ 1/.test(after[0]) && after[1] !== before[1], { before, after });
  await page.locator('#mistakesBtn').tap(); await lab.wait(1500); await page.tap('#mistBackBtn'); await lab.wait(2500); lab.note('after a visit to another screen', await q(), await ring()); await page.reload(); await lab.signIn(page); await lab.wait(2500); lab.note('after a reload', await q(), await ring()); end(lab, page, 'quests');
}
export async function theChipSaysHowLongAgo(lab) {
  const kid = await lab.student({ name: 'Tan Mei Lin' }); await lab.worksheet(kid, { name: 'Long paper', pageCount: 1, body: KEYED }); const page = await ipad(lab, kid); await openCard(lab, page, 'Long paper'); await home(lab, page); const chip = () => page.evaluate(() => [...document.querySelectorAll('#wsList .wsCard *')].map(n => n.childElementCount ? '' : n.textContent).find(t => /ago|just now|yesterday/.test(t))); const a = await chip();
  await morning(lab, page, 2, false); await lab.wait(4000); const b = await chip(); lab.ok('two days later the card does not say “just now”', !/just now/.test(b), { a, b });
}
export async function theToolbarAfterAnUpload(lab) {
  for (const size of [[1180, 820], [820, 1180]]) {
    ordinary(lab); const kid = await lab.student({ name: 'Tan Mei Lin' }), page = await ipad(lab, kid, { size }); await press(page, 'Upload a worksheet', '#homeView'); await lab.wait(500); const [c] = await Promise.all([page.waitForEvent('filechooser'), page.tap('#upGo')]); await c.setFiles([{ name: 'scan0001.pdf', mimeType: 'application/pdf', buffer: await pdf(lab, BOOK.water, false) }]);
    await lab.until(page, () => view === 'ws' && pages.length); const log = []; let last = ''; const t0 = Date.now(); while (Date.now() - t0 < 9000) { const s = await page.evaluate(() => { const o = {}; for (const [k, q] of Object.entries({ pen: '.toolBtn[data-tool="pen"]', eraser: '.toolBtn[data-tool="eraser"]', undo: '#undoBtn', ask: '#snipBtn', more: '#wsMoreBtn' })) { const r = document.querySelector(q).getBoundingClientRect(); o[k] = [Math.round(r.left), Math.round(r.top)].join(); } o.title = document.getElementById('wsTitle').textContent; o.shows = getComputedStyle(pages[0].wrap).display !== 'none'; return o; }); const j = JSON.stringify(s); if (j !== last) { log.push([Date.now() - t0, s]); last = j; } await lab.wait(60); }
    for (const l of log) lab.note(...l); const shown = log.findIndex(l => l[1].shows); lab.ok(size[0] + ': once the pages show, the tools stay where they are', log.slice(shown).every(l => l[1].eraser === log[shown][1].eraser && l[1].undo === log[shown][1].undo), log.length); end(lab, page, 'upload'); await page.context().close();
  }
} theToolbarAfterAnUpload.limit = 120000;
export async function fromTheBoardBackToThePaper(lab) {
  const kid = await lab.student({ name: 'Tan Mei Lin' }); await lab.worksheet(kid, { name: 'Long paper', pageCount: 6, pdf: await lab.pdf(many(6, 'Long paper')), body: KEYED }); const page = await ipad(lab, kid); await openCard(lab, page, 'Long paper'); await down(lab, page, 4); const was = await at(page);
  await page.tap('#wsMoreBtn'); await lab.wait(300); await page.tap('#wsBoardBtn'); await lab.wait(400); const b = await page.locator('#viewerArea').boundingBox(); await page.mouse.move(b.x + 80, b.y + 80); await page.mouse.down(); await page.mouse.move(b.x + 480, b.y + 260, { steps: 6 }); await page.mouse.up(); await lab.wait(1200); await press(page, 'Put it there and open it', '.modalBack.open'); await lab.until(page, () => view === 'board' && wb.rec); await lab.wait(1500);
  const taps = []; const tapB = async s => { taps.push(await page.locator(s).innerText()); await page.tap(s); await lab.wait(1300); }; await tapB('#wbCloseBtn'); await lab.shot(page, 'boards'); lab.note('on the list of boards', await seen(page, '#boardView button')); await tapB('#wbBackBtn'); await lab.shot(page, 'after-board'); taps.push('(scroll) Open'); await openCard(lab, page, 'Long paper'); lab.note('ways back', taps, was, await at(page));
  await page.tap('#wsMoreBtn').catch(() => {}); lab.note('and the browser’s own Back from a board', await page.evaluate(() => 1)); end(lab, page, 'board');
}
