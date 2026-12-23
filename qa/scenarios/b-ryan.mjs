/* Ryan, Primary 6: a phone on the bus, an iPad at home. Two weeks. Made-up. */
import { P, brain, classPaper, person, day, league, shut, stroke, db, papers, ipad, seen, btn, wait, ready, lock, game, saved, end, asleep, awake } from '../r7-kit.mjs';
import { prize } from '../r8-kit.mjs';
export async function ryanFirstWeek(lab) {
  brain(lab, P.ratio6); lab.books = [P.ratio6, P.energy6, P.own6]; game(lab); await classPaper(lab, P.ratio6); await classPaper(lab, P.energy6);
  const kid = await lab.student({ name: 'Ryan Lim', level: 'P6', subject: 'both' }), page = await ipad(lab, kid), me = person(lab, page, 'R', 'pen'), { step } = me;
  const phone = await ipad(lab, kid, { size: [390, 664] }), bus = person(lab, phone, 'B', 'touch');
  const on = async (a, b) => { await asleep(b); await awake(a); await lab.wait(1800); };
  /* MONDAY on the iPad */
  await asleep(phone); await lab.wait(1000);
  await step('opens Ratio', () => me.open(P.ratio6)); await step('Q1 written, Q2 hint', async () => { await me.write(P.ratio6, 1); return me.hint(P.ratio6, 2); });
  await step('stuck', () => me.stuck()); await step('the box', async () => { await lab.wait(3500); await lab.shot(page, 'R-box'); return seen(page, '#kwQuiz,#mthPad'); });
  await step('fills it', async () => { if (await page.locator('#kwQuiz').isVisible()) { const n = page.locator('#kwQuiz .kwqBlank'); await me.hit(n.first()); await page.keyboard.type('units'); if (await n.count() > 1) { await me.hit(n.nth(1)); await page.keyboard.type('difference'); } await page.keyboard.press('Enter'); } else { await page.fill('#mthPad .mthLine', '84 ÷ 7 = 12'); await me.hit('#mthPad .mthFoot .btnPrimary'); await lab.wait(3500); } await lab.wait(1000); return seen(page, '#kwQuiz,#mthPad'); });
  await step('stuck again', () => me.stuck()); await step('answer rung?', async () => seen(page, '.hintCard button'));
  await step('asks', () => me.ask('why is it 3 units')); await step('writes the rest', async () => { for (const c of ['#kwQuiz .kwqClose', '#mthPad .mthClose']) if (await page.locator(c).isVisible()) await me.hit(c); await me.fold(); await me.tool('.toolBtn[data-tool="pen"]'); for (const n of [2, 3, 4, 5]) await me.write(P.ratio6, n); await saved(lab, page); return me.ink(); });
  await step('presses mark, home at once', async () => { me.halfway = async () => { await lab.wait(800); return me.home(); }; const r = await me.mark(); return [r, await seen(page, '#toast.show,#upState'), await me.shelf()]; });
  await step('opens Energy', async () => { const r = await me.open(P.energy6); await lab.wait(2500); return [r, await seen(page, '#toast.show')]; });
  await step('writes 1, home', async () => { await me.write(P.energy6, 1); await saved(lab, page); await me.home(); return me.shelf(); });
  await step('Ratio again: what does it say', async () => { const r = await me.open(P.ratio6); await me.pane('marking'); return [r, await seen(page, '#pane-marking,#buddyFoot')]; });
  await step('marks what is left', async () => [await me.mark(), await prize(lab, me)]); await step('home', async () => { await me.home(); return me.shelf(); });
  lab.note('BOOK', await db(lab, kid.uid), await papers(lab, kid.uid));
  /* TUESDAY on the bus, phone */
  await day(lab, me, 1, 'Tuesday', false); await phone.evaluate(() => __day(1)); await on(phone, page);
  await bus.step('home on the phone', async () => { await lab.wait(1500); return seen(phone, '#homeSignedIn').then(s => s.slice(0, 700)); });
  await bus.step('Energy: types', async () => { const r = await bus.open(P.energy6); await bus.typeIn(P.energy6, 2, 'electrical to light'); return [r, await bus.ink()]; });
  await bus.step('hint on the phone', () => bus.hint(P.energy6, 1)); await bus.step('page after the hint', async () => { await bus.fold(); await lab.wait(3500); return seen(phone, '#kwQuiz,#mthPad,#toast.show'); });
  await bus.step('types Q3 with the finger tool after', async () => { for (const c of ['#kwQuiz .kwqClose', '#mthPad .mthClose']) if (await phone.locator(c).isVisible()) await bus.hit(c); return bus.typeIn(P.energy6, 3, 'less friction on ice'); });
  await bus.step('the bus stops: phone in the pocket', async () => { await asleep(phone); await lab.wait(1000); }, false);
  await step('goes on at home on the iPad', async () => { await awake(page); await lab.wait(2500); const r = await me.open(P.energy6); return [r, await page.evaluate(() => annotations.filter(a => a.type === 'text').map(a => a.text)), await me.ink()]; });
  await step('marks', () => me.mark()); await step('why wrong?', () => me.ask('why is question 1 wrong')); await step('home', async () => { await prize(lab, me); await me.home(); return me.shelf(); });
  /* WEDNESDAY practice on the iPad with a drawing, stopped by a reload */
  await day(lab, me, 2, 'Wednesday', true);
  await step('his book', () => me.book()); await step('practise all, stops after 2', async () => { await me.press(/Practise all/, '#mistTools'); await lab.wait(700); return me.practise(() => false, 12, 2); });
  await step('one typed, page reloaded', async () => { await me.press(/Practise all/, '#mistTools'); await lab.wait(700); const t = page.locator('#pracAnswer'); if (await t.isVisible()) await t.fill('I think it is 3 : 4 but'); await lab.wait(1200); await page.reload(); await lab.signIn(page); await lab.wait(1500); return [await page.evaluate(() => view), await seen(page, '.modalBack.open')]; });
  await step('book, the rest', async () => { const b = await me.book(); if (!await btn(page, /Practise all/, '#mistTools').count()) return b; await me.press(/Practise all/, '#mistTools'); await lab.wait(700); const v = await page.locator('#pracAnswer').inputValue().catch(() => 'no box'); return [b, 'kept: ' + v, await me.practise()]; });
  await step('home: the numbers', async () => { await prize(lab, me); if (await page.evaluate(() => view) !== 'home') await me.home(); return seen(page, '#homeSignedIn').then(s => s.slice(0, 600)); });
  lab.note('BOOK', await db(lab, kid.uid));
  end(lab, page, 'iPad'); end(lab, phone, 'Phone'); lab.ok('no step got stuck', !me.d.bad && !bus.d.bad, [me.d.bad, bus.d.bad]);
}
ryanFirstWeek.limit = 460000;
