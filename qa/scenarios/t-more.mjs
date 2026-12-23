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
export async function givenWhileItIsMarked(lab) {
  brain(lab, P.own4); lab.books = [P.own4]; game(lab); lab.ai.paper = { ...lab.ai.paper, level: '' };
  const kid = await lab.student({ name: H, level: 'P6', subject: 'both', students: THREE }), page = await ipad(lab, kid), me = person(lab, page, 'G', 'pen'); await lab.wait(1000); await me.upload(P.own4, 'Angles homework'); const no = page.locator('#whoseAsk button:visible', { hasText: 'No' }); if (await no.count()) await me.hit(no); await me.write(P.own4, 1); await me.write(P.own4, 2); await saved(lab, page);
  const phone = await ipad(lab, kid, { size: [390, 664] }), mum = person(lab, phone, 'M', 'touch'); await lab.wait(1200); await be(lab, mum, H); await mum.hit(mum.card('Angles').locator('button', { hasText: 'Whose paper' })); await lab.wait(500);
  const m = me.mark(); await lab.wait(2500); await mum.press(/Zaid/, '#whoseModal'); await m; await lab.wait(3500); const b = await db(lab, kid.uid); lab.note(b, await papers(lab, kid.uid)); lab.ok('his mistake is his', b.startsWith('Zaid:'), b); end(lab, page, 'iPad');
}
aQuestionForMrChung.limit = givenWhileItIsMarked.limit = 150000;
