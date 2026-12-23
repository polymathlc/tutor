/* Asking the teacher when he is away; a paper given to the right child while it is being marked. Made-up people. */
import { P, brain, classPaper, person, day, db, papers, ipad, seen, game, saved, end } from '../r7-kit.mjs';
import { H, Z, THREE, be, prize } from '../r8-kit.mjs';
export async function aQuestionForMrChung(lab) {
  await lab.teacher(); brain(lab, P.ratio6); lab.books = [P.ratio6]; game(lab); await classPaper(lab, P.ratio6); const kid = await lab.student({ name: 'Ryan Lim', level: 'P6', subject: 'math' }), page = await ipad(lab, kid), me = person(lab, page, 'C', 'pen'), { step } = me; await lab.wait(1000);
  await me.open(P.ratio6); await me.write(P.ratio6, 1); await saved(lab, page); await step('Consult', async () => { await me.tool('#consultBtn'); await lab.wait(1200); return seen(page, '.modalBack.open,#consultPanel'); });
  await step('Ask for help', async () => { await me.press('Ask for help'); await lab.wait(4000); return [await seen(page, '#consultPanel'), await seen(page, '#consultPanel button')]; });
  await step('writes on while it waits', async () => { await me.write(P.ratio6, 2); await lab.wait(1000); return [await me.ink(), await page.evaluate(() => document.querySelector('#consultPanel').getBoundingClientRect().toJSON())]; });
  await step('Leave a question', async () => { await me.press('Leave a question', '#consultPanel'); await lab.wait(800); const t = page.locator('#consultPanel textarea:visible').first(); if (await t.count()) await t.fill('Why is it 3 units?'); await lab.wait(300); return [await seen(page, '#consultPanel'), await seen(page, '#consultPanel button')]; });
  await step('points at it, sends', async () => { await page.touchscreen.tap(300, 400); await lab.wait(800); await me.press(/Send to/, '#consultPanel'); await lab.wait(3000); return [await seen(page, '#consultPanel'), await seen(page, '#toast.show')]; });
  await step('goes on; home', async () => { await me.home(); return [await seen(page, '#consultPanel'), (await me.shelf()).slice(0, 200)]; }); await day(lab, me, 1, 'the next day', true);
  await step('My answers', async () => { await me.header('#moreBtn').catch(() => {}); await me.hit(page.locator('button:visible', { hasText: 'My answers' }).first()); await lab.wait(1500); return seen(page, '.modalBack.open,[role=dialog]').then(s => s.slice(0, 500)); }); end(lab, page, 'C'); lab.ok('no step got stuck', !me.d.bad);
}
aQuestionForMrChung.limit = 150000;
