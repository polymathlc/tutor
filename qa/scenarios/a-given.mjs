/* Their mother gives a paper to the right child on her phone WHILE he is writing on it. Made-up people. */
import { P, brain, classPaper, person, db, papers, ipad, seen, game, saved, end, asleep, awake } from '../r7-kit.mjs';
import { H, Z, THREE, be } from '../r8-kit.mjs';
async function given(lab, last) {
  brain(lab, P.own4); lab.books = [P.own4]; lab.ai.paper = { ...lab.ai.paper, level: '' }; game(lab);
  const kid = await lab.student({ name: H, level: 'P6', subject: 'both', students: THREE }), page = await ipad(lab, kid), me = person(lab, page, 'G', 'pen'), { step } = me; await lab.wait(1000);
  await step('Zaid’s homework, under Hana', async () => { await me.upload(P.own4, 'Angles homework'); const x = page.locator('#whoseAsk button:visible', { hasText: 'No' }); if (await x.count()) await me.hit(x); await me.write(P.own4, 1); await saved(lab, page); return seen(page, '#whoSwitch'); }, false);
  const phone = await ipad(lab, kid, { size: [390, 664] }), mum = person(lab, phone, 'M', 'touch'); await lab.wait(1200);
  await mum.step('mum gives it to Zaid', async () => { await be(lab, mum, H); await mum.hit(mum.card('Angles').locator('button', { hasText: 'Whose paper' })); await lab.wait(500); await mum.press(/Zaid/, '#whoseModal'); await lab.wait(3000); return seen(phone, '#toast.show'); });
  await step('he writes the last answer' + (last ? ' and presses at once' : ''), async () => { await me.write(P.own4, 2); if (!last) { await saved(lab, page); await lab.wait(2500); } return [await page.evaluate(() => [dirty, wsMeta.child, wsMeta.level]), await me.mark(), await page.evaluate(() => [wsMeta.child, wsMeta.level])]; });
  await lab.wait(3000); const b = await db(lab, kid.uid), p = await papers(lab, kid.uid); lab.note('BOOK', b, 'PAPERS', p);
  lab.ok('the mistake is filed for Zaid, whose paper it is', /Zaid:/.test(b) && !/Hana:/.test(b), [b, p]);
  await step('home, his book', async () => { await me.home(); const w = await be(lab, me, Z); return [w, await me.shelf(), (await me.book()).slice(-300), await page.evaluate(() => myMistakes().length)]; });
  lab.note('Hana’s book', await step('Hana’s book', async () => { await be(lab, me, H); await me.book(); return page.evaluate(() => myMistakes().length); }));
  await mum.step('his book on the phone', async () => { await asleep(phone); await awake(phone); await lab.wait(1500); await be(lab, mum, Z); await mum.book(); return phone.evaluate(() => myMistakes().length); });
  end(lab, page, 'iPad'); end(lab, phone, 'Mum');
}
export const givenThenMarkedAtOnce = lab => given(lab, true);
export const givenThenSavedThenMarked = lab => given(lab, false);
givenThenMarkedAtOnce.limit = givenThenSavedThenMarked.limit = 160000;
