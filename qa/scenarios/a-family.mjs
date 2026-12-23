/* Hana P6, Zaid P4, Lina P3: one sign-in, one iPad held upright, their mother's phone. Two weeks. Made-up people. */
import { P, brain, classPaper, person, day, league, shut, printed, stroke, db, papers, ipad, seen, btn, wait, ready, lock, game, saved, end, asleep, awake, outage } from '../r7-kit.mjs';
import { H, Z, L, THREE, be, prize } from '../r8-kit.mjs';
export async function threeChildrenFirstWeek(lab) {
  brain(lab, P.own4); lab.books = [P.ratio6, P.own4, P.own3, P.frac4, P.living]; game(lab); await classPaper(lab, P.ratio6); await classPaper(lab, P.frac4); await classPaper(lab, P.living);
  const kid = await lab.student({ name: H, level: 'P6', subject: 'both', students: THREE }), page = await ipad(lab, kid), me = person(lab, page, 'F', 'pen'), { step } = me;
  await lab.wait(1200);
  await step('home as Hana', async () => [await seen(page, '#whoSwitch'), await me.shelf()]);
  /* MONDAY: Zaid takes the iPad, which says Hana, and sends his homework */
  lab.books = [P.ratio6, P.own4, P.own3];
  await step('Zaid uploads under Hana', async () => { const r = await me.upload(P.own4, ''); await lab.wait(1500); return [r, await seen(page, '#whoseAsk')]; });
  await step('writes with the question up', async () => { const y = await page.evaluate(() => pages[0].wrap.getBoundingClientRect().top); await me.write(P.own4, 1); return [y, await page.evaluate(() => pages[0].wrap.getBoundingClientRect().top), await me.ink()]; });
  await step('Yes, Zaid’s', async () => { await me.press(/Yes, Zaid/, '#whoseAsk'); await lab.wait(2500); return [await seen(page, '#toast.show'), await seen(page, '#whoseAsk'), await seen(page, '#wsTitle')]; });
  await step('writes Q2, hint', async () => { await me.write(P.own4, 2); await saved(lab, page); return me.hint(P.own4, 2); });
  await step('stuck', () => me.stuck()); await step('and its box', async () => { await lab.wait(4000); return seen(page, '#kwQuiz,#mthPad'); });
  await step('marks', () => me.mark());
  await step('home', async () => { await me.home(); return [await seen(page, '#whoSwitch'), await me.shelf(), await seen(page, '#adventureHome').then(s => s.slice(0, 250))]; });
  lab.note('PAPERS', await papers(lab, kid.uid), 'BOOK', await db(lab, kid.uid));
  lab.ok('Zaid’s paper and mistake are his', /Zaid Yusof\/Angles homework\/P4/.test((await papers(lab, kid.uid)).join()) && /Zaid:Angles/.test(await db(lab, kid.uid)));
  /* Hana's turn: her set paper */
  await step('Hana’s turn', () => be(lab, me, H));
  await step('starts Ratio', () => me.open(P.ratio6));
  await step('writes', async () => { for (const n of [1, 2, 3, 4, 5]) await me.write(P.ratio6, n); await saved(lab, page); return me.ink(); });
  await step('marks', () => me.mark()); await step('Show me on the page', async () => { const b = btn(page, 'Show me on the page'); await b.scrollIntoViewIfNeeded(); await me.hit(b); await lab.wait(1200); return seen(page, '.focusShow,#toast.show'); });
  await step('home', async () => { await prize(lab, me); await me.home(); return me.shelf(); });
  /* TUESDAY: Lina, whose name nobody chose; she does not read the question over the page */
  await day(lab, me, 1, 'Tuesday', true);
  await step('Lina uploads under Hana', async () => { lab.books = [P.own3]; const r = await me.upload(P.own3, ''); await lab.wait(1000); return [r, await seen(page, '#whoseAsk')]; });
  await step('types, marks', async () => { await me.typeIn(P.own3, 1, 'because it is nice'); await me.typeIn(P.own3, 2, 'rubber'); await saved(lab, page); return [await me.mark(), await seen(page, '#whoseAsk')]; });
  await step('home', async () => { await prize(lab, me); await me.home(); return [await seen(page, '#whoSwitch'), await me.shelf()]; });
  const phone = await ipad(lab, kid, { size: [390, 664] }), mum = person(lab, phone, 'M', 'touch'); await phone.evaluate(() => __day(1)); await lab.wait(1200);
  await mum.step('mum sees it under Hana', () => be(lab, mum, H).then(async r => [r, await mum.shelf()]));
  await mum.step('Whose paper', async () => { await mum.hit(mum.card('Materials').locator('button', { hasText: 'Whose paper' })); await lab.wait(600); return seen(phone, '#whoseModal'); });
  await mum.step('Lina', async () => { await mum.press(/Lina/, '#whoseModal'); await lab.wait(3000); return [await seen(phone, '#toast.show'), await mum.shelf()]; });
  lab.note('PAPERS', await papers(lab, kid.uid), 'BOOK', await db(lab, kid.uid));
  await mum.step('mum: Lina’s progress', async () => { const w = await be(lab, mum, L); await mum.hit('#progressBtn'); await lab.wait(1500); const s = (await seen(phone, '#progressModal')).slice(0, 600); await mum.press('Done', '#progressModal'); return [w, await mum.shelf(), s]; });
  await step('the iPad, taken up again', async () => { await lock(lab, page, 1500); await lab.wait(3500); return [await seen(page, '#whoSwitch'), await me.shelf()]; });
  await step('Lina opens it, corrects Q1', async () => { const w = await be(lab, me, L); await me.open(P.own3); lab.fixed.add(P.own3.name + '|1'); await me.typeIn(P.own3, 1, 'It is waterproof', 90); await saved(lab, page); return [w, await me.mark(/Remark/)]; });
  await step('home, her book', async () => { await prize(lab, me); await me.home(); return [await me.shelf(), await me.book()]; });
  lab.note('BOOK', await db(lab, kid.uid));
  /* WEDNESDAY: practice, one after the other */
  await day(lab, me, 2, 'Wednesday', false);
  for (const n of [Z, H]) { await step(n + ' quick practice', async () => { const w = await be(lab, me, n); await me.hit('#quickPracBtn'); await lab.wait(2000); const s = await seen(page, '#qpModal'); if (!await page.locator('#qpFoot .btnPrimary').isVisible()) return [w, s]; await me.hit('#qpFoot .btnPrimary'); await lab.wait(900); const r = await me.practise((q, i) => i === 1); await lab.wait(1500); return [w, s, r, await prize(lab, me)]; }); }
  await step('league, as Hana', async () => { await page.keyboard.press('Escape'); if (await page.evaluate(() => view) !== 'home') await me.home(); const s = await league(lab, me); await shut(me); return s; });
  lab.note('BOOK', await db(lab, kid.uid));
  end(lab, page, 'iPad'); end(lab, phone, 'Mum'); lab.ok('no step got stuck', !me.d.bad && !mum.d.bad, [me.d.bad, mum.d.bad]);
}
threeChildrenFirstWeek.limit = 460000;
