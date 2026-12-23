/* Marcus, Primary 5, on a laptop: typed answers, a model, a screenshot, the mistakes as a sheet. Made-up. */
import { P, brain, classPaper, person, day, printed, stroke, db, papers, laptop, seen, btn, wait, game, saved, end } from '../r7-kit.mjs';
import { prize } from '../r8-kit.mjs';
export async function marcusOnALaptop(lab) {
  brain(lab, P.whole5); lab.books = [P.whole5]; game(lab); await classPaper(lab, P.whole5);
  const kid = await lab.student({ name: 'Marcus Ong', level: 'P5', subject: 'both' }), page = await laptop(lab, kid), me = person(lab, page, 'L', 'mouse'), { step } = me; await lab.wait(1000);
  await step('starts, types Q1', async () => { const r = await me.open(P.whole5); return [r, await me.typeIn(P.whole5, 1, '72 / 3 = 24 beads')]; });
  await step('Q2 hint, stuck, model', async () => { const h = await me.hint(P.whole5, 2); await me.stuck(); await lab.wait(2500); return [h, await seen(page, '#mthPad,#kwQuiz')]; });
  await step('Draw a model', async () => { await me.press('Draw a model', '#mthPad'); await lab.wait(4000); return seen(page, '#mthPad'); });
  await step('types in it', async () => { const b = page.locator('#mthPad input:visible'); const n = await b.count(); lab.note('boxes', n); if (n > 1) { await b.nth(0).click(); await page.keyboard.type('19'); } return seen(page, '#mthPad button'); });
  await step('closes, types Q2 and Q3', async () => { const c = page.locator('#mthPad .mthClose, #kwQuiz .kwqClose').first(); if (await c.isVisible()) await c.click(); await me.typeIn(P.whole5, 2, '95 / 4 = 23.75'); return me.typeIn(P.whole5, 3, '212'); });
  await step('undo, redo by keyboard', async () => { await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await lab.wait(400); const a = await page.evaluate(() => annotations.map(x => x.text)); await page.keyboard.press('Control+Shift+z'); await lab.wait(400); return [a, await page.evaluate(() => annotations.map(x => x.text))]; });
  await step('asks', () => { lab.askReply = 'How many units are there **altogether**?\n\n1. Mei has 4 units.\n2. Ali has 1 unit.'; return me.ask('how many units?'); });
  await step('marks', async () => { await saved(lab, page); return me.mark(); }); await step('objective report', async () => { await prize(lab, me); await me.press('Objective report', '#pane-marking'); await lab.wait(1200); const s = (await seen(page, '.modalBack.open')).slice(0, 900); await page.keyboard.press('Escape'); await lab.wait(400); return s; });
  await step('prints his paper', () => printed(lab, page, async () => { await me.tool('#printBtn'); await lab.wait(700); const b = page.locator('.modalBack.open .btnPrimary:visible').last(); if (await b.count()) await b.click(); }, 'L-paper-printed'));
  await step('home', () => me.home());
  await day(lab, me, 1, 'Tuesday', true);
  await step('book', () => me.book()); await step('New questions', async () => { const n = page.locator('#lotHost button:visible', { hasText: 'New questions' }).first(); await n.click(); await lab.until(page, () => document.querySelectorAll('.lpBack .lpPracQ').length, null, 20000); await lab.wait(4000); return (await seen(page, '.lpBack')).slice(0, 700); });
  await step('answers one', async () => { const i = page.locator('.lpBack input:visible, .lpBack textarea:visible').first(); if (await i.count()) { await i.fill('56'); await page.keyboard.press('Enter'); await lab.wait(4000); } return (await seen(page, '.lpBack')).slice(0, 900); });
  await step('closes it', async () => { await page.keyboard.press('Escape'); await lab.wait(500); return page.evaluate(() => [...document.querySelectorAll('.lpBack.open,.modalBack.open')].filter(n => n.checkVisibility()).length); });
  await step('mistakes as a worksheet', async () => { const b = btn(page, /Worksheet|Print/, '#mistTools'); await b.click(); await lab.wait(1500); return (await seen(page, '.modalBack.open')).slice(0, 700); });
  await step('and out', async () => { await page.keyboard.press('Escape'); await lab.wait(500); return seen(page, '.modalBack.open'); });
  await step('practises with keys', async () => { await me.press(/Practise all/, '#mistTools'); await lab.wait(700); return me.practise((q, i) => i === 1); });
  await step('one onto a whiteboard', async () => { await prize(lab, me); await me.press(/on a whiteboard/, '#mistTools'); await lab.wait(900); const s = await seen(page, '#wbTargetModal'); await me.press('Put it there and open it', '#wbTargetModal'); await lab.wait(3000); return [s, await page.evaluate(() => wb.inst.board().items.length)]; });
  await step('writes, back', async () => { await stroke(page, '.wbStage', [[.2, .8], [.4, .84], [.6, .8]], 'mouse'); await lab.wait(2500); await page.goBack(); await lab.wait(1500); const v = await page.evaluate(() => view); await lab.shot(page, 'L-back'); return v; });
  /* the second week: the paper again, from the start */
  await day(lab, me, 8, 'next Tuesday', true);
  await step('home a week later', async () => (await seen(page, '#homeSignedIn')).slice(0, 900));
  await step('opens it: the marks', async () => { const r = await me.open(P.whole5); await me.pane('marking'); return [r, (await seen(page, '#markSummary'))]; });
  await step('puts Q2 right in the same box', async () => { lab.fixed.add(P.whole5.name + '|2'); await me.fold(); const at = await page.evaluate(() => { const a = annotations.find(x => x.type === 'text' && /23.75/.test(x.text)); const r = pages[a.page - 1].svg.getBoundingClientRect(), k = r.width / pages[a.page - 1].baseW; return [r.left + (a.x + 10) * k, r.top + (a.y + 6) * k]; }); await me.tool('.toolBtn[data-tool="text"]'); await page.mouse.click(...at); await lab.wait(400); await page.keyboard.press('Control+a'); await page.keyboard.type('95 / 5 x 4 = 76'); await page.keyboard.press('Escape'); await saved(lab, page); return page.evaluate(() => annotations.map(x => x.text)); });
  await step('marks again', () => me.mark(/Remark/)); await step('home, progress', async () => { await prize(lab, me); await me.home(); await me.hit('#progressBtn'); await lab.wait(1500); return [(await me.shelf()).slice(0, 160), (await seen(page, '#progressModal')).slice(0, 900)]; });
  lab.note('BOOK', await db(lab, kid.uid)); end(lab, page, 'laptop'); lab.ok('no step got stuck', !me.d.bad, me.d.bad);
}
marcusOnALaptop.limit = 400000;
