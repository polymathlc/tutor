/* Nadia, Primary 6, and her brother Irfan, Primary 4: one sign-in, one iPad held sideways, a pencil. Two ordinary weeks. Made-up. */
import { P, brain, classPaper, person, day, league, shut, printed, stroke, db, papers, ipad, seen, btn, wait, ready, lock, game, saved, end, drag, tapPage } from '../r6-kit.mjs';
const N = 'Nadia Rahman', I = 'Irfan Rahman';
export async function nadiaAndIrfan(lab) {
  brain(lab, P.ratio6); game(lab); await classPaper(lab, P.ratio6); await classPaper(lab, P.area4);
  const kid = await lab.student({ name: N, level: 'P6', subject: 'both', students: [{ name: N, level: 'P6', subject: 'both' }, { name: I, level: 'P4', subject: 'both' }] }), page = await ipad(lab, kid, { size: [1180, 820] }), me = person(lab, page, 'B', 'pen'), { step } = me;
  const be = async name => { if (await page.evaluate(() => view) !== 'home') await me.home(); if (!await page.evaluate(n => activeStudent().name === n, name)) { await me.hit('#whoSwitch'); await lab.wait(1500); } return { who: await seen(page, '#whoSwitch'), toast: await seen(page, '#toast.show'), shelf: await me.shelf(), a: (await seen(page, '#adventureHome')).slice(0, 200) }; };
  /* MONDAY: both */
  await step('home', async () => { await lab.wait(1200); return seen(page, '#homeSignedIn'); });
  await step('Nadia starts', () => me.open(P.ratio6));
  await step('writes page 1', async () => { for (const n of [1, 2, 3]) await me.write(P.ratio6, n); return me.ink(); });
  await step('hint on Q2', () => me.hint(P.ratio6, 2));
  await step('stuck twice', async () => { await me.stuck(); return me.stuck(); });
  await step('a model for it', async () => { const b = btn(page, /model/i, '.hintCard'); if (!await b.count()) return 'buttons: ' + await seen(page, '.hintCard button'); await me.hit(b); await lab.wait(4500); return seen(page, '#mthPad'); });
  await step('page 2', async () => { const c = page.locator('#mthPad .mthClose'); if (await c.isVisible().catch(() => 0)) await me.hit(c); await me.write(P.ratio6, 4); await me.write(P.ratio6, 5); await saved(lab, page); return me.ink(); });
  await step('Nadia marks', () => me.mark());
  await step('Irfan’s turn', () => be(I));
  await step('Irfan starts his', () => me.open(P.area4));
  await step('writes and asks', async () => { for (const n of [1, 2, 3, 4]) await me.write(P.area4, n, 44); await saved(lab, page); lab.askReply = 'Area is the space inside. How would you count the squares inside this one?'; return me.ask('what is area'); });
  await step('Irfan marks', () => me.mark());
  lab.note('BOOK', await db(lab, kid.uid));
  /* TUESDAY */
  await day(lab, me, 1, 'Tuesday', false);
  await step('Irfan’s book', async () => { if (await page.evaluate(() => view) !== 'home') await me.home(); return me.book(); });
  await step('Irfan practises', async () => { await me.press(/Practise all/, '#mistTools'); await lab.wait(700); return me.practise(() => false); });
  await step('Nadia’s turn, from the book', () => be(N));
  await step('Nadia’s book', () => me.book());
  await step('Nadia practises, one slip', async () => { await me.press(/Practise all/, '#mistTools'); await lab.wait(700); return me.practise((q, i) => i === 0); });
  await step('the league', async () => { const s = await league(lab, me); await lab.shot(page, 'B-league'); await shut(me); return s; });
  lab.note('BOOK', await db(lab, kid.uid));
  /* WEDNESDAY: the app is closed and opened; whose day is it? */
  await day(lab, me, 2, 'Wednesday', true);
  await step('who is chosen', async () => [await seen(page, '#whoSwitch'), await me.shelf()]);
  await step('Nadia uploads her own', async () => { await be(N); return me.upload(P.own6, 'Percentage practice'); });
  await step('writes, locked, writes', async () => { await me.write(P.own6, 1); await lock(lab, page, 3500); await me.write(P.own6, 2); await me.write(P.own6, 3); await saved(lab, page); return me.ink(); });
  await step('a line rubbed out and put back', async () => { const a = await me.at(P.own6, 3), n0 = await me.ink(); await me.tool('.toolBtn[data-tool="eraser"]'); await drag(page, 'pen', a.n, [[78, a.y + 45], [170, a.y + 48]]); const n1 = await me.ink(); for (let i = n1; i < n0; i++) await me.hit('#undoBtn'); return [n0, n1, await me.ink(), await page.evaluate(() => tool)]; });
  await step('marks it', () => me.mark(null, P.own6));
  await step('Irfan sees none of it', () => be(I));
  /* THURSDAY: science for both, half each; the brother takes over while hers is open */
  await classPaper(lab, P.energy6); await classPaper(lab, P.sci4);
  await day(lab, me, 3, 'Thursday', false);
  await step('Nadia starts science', async () => { await be(N); return me.open(P.energy6); });
  await step('she writes page 1 only', async () => { await me.write(P.energy6, 1); await me.write(P.energy6, 2); return me.ink(); });
  await step('Irfan at once', () => be(I));
  await step('his science', async () => { const r = await me.open(P.sci4); await me.write(P.sci4, 1); await me.write(P.sci4, 2); return { r, m: await me.mark() }; });
  /* FRIDAY */
  await day(lab, me, 4, 'Friday', false);
  await step('Nadia goes on', async () => { await be(N); const r = await me.open(P.energy6); return { r, ink: await me.ink() }; });
  await step('page 2, types it', () => me.typeIn(P.energy6, 3, 'Less friction on ice'));
  await step('marks', () => me.mark());
  await step('science report', async () => { await me.press('My report', '#pane-marking'); await lab.wait(800); return (await seen(page, '#reportModal')).slice(0, 700); });
  await step('home', async () => { await me.press('Done', '#reportModal'); await me.home(); return me.shelf(); });
  lab.note('BOOK', await db(lab, kid.uid)); lab.note('PAPERS', await papers(lab, kid.uid)); end(lab, page, 'family week 1');
  /* WEEK 2: Monday, a mistake to the whiteboard */
  await day(lab, me, 7, 'Monday, week 2', true);
  await step('her paper to a whiteboard', async () => { await be(N); await me.open(P.ratio6); await me.tool('#wsBoardBtn'); await lab.wait(400); const a = await me.at(P.ratio6, 2); await drag(page, 'pen', 1, [[45, a.y - 16], [545, a.y + 90]]); await lab.wait(1200); return seen(page, '.modalBack.open'); });
  await step('there', async () => { await me.press('Put it there and open it', '.modalBack.open'); await lab.wait(3000); return (await seen(page, '#wbEditor')).slice(0, 300); });
  await step('works it out there', async () => { const r = await stroke(page, '.wbStage', [[.2, .7], [.3, .75], [.4, .7]]); await stroke(page, '.wbStage', [[.2, .82], [.4, .82]]); await lab.wait(2500); return [r, await page.evaluate(() => wb.inst.board().strokes.length), await seen(page, '.wbSaveState,#wbStatus,#wbState')]; });
  await step('back to the paper', async () => { const w = await seen(page, '#wbPaperBtn'); await me.hit(page.locator('#wbPaperBtn')); await lab.wait(1500); return [w, await page.evaluate(() => [view, docName, lessonView().page])]; });
  await step('Irfan’s whiteboards', async () => { await be(I); await me.hit('#boardBtn'); await lab.wait(1500); return seen(page, '#boardView'); });
  await step('puts Q2 right and marks again', async () => { await me.home(); await be(N); await me.open(P.ratio6); lab.fixed.add(P.ratio6.name + '|2'); lab.fixed.add(P.ratio6.name + '|6'); await me.tool('.toolBtn[data-tool="pen"]'); await me.write(P.ratio6, 2, 80); await me.write(P.ratio6, 6, 50); await saved(lab, page); return me.mark('Remark'); });
  await step('home', async () => { await me.home(); return me.shelf(); });
  /* WEDNESDAY: quick practice for both */
  await day(lab, me, 9, 'Wednesday, week 2', false);
  await step('quick practice', async () => { await me.hit('#quickPracBtn'); await lab.wait(2000); const s = await seen(page, '#qpModal'); await lab.shot(page, 'B-quick'); await me.hit('#qpFoot .btnPrimary'); await lab.wait(900); return { s, r: await me.practise(() => false) }; });
  await step('Irfan’s quick practice', async () => { await be(I); await me.hit('#quickPracBtn'); await lab.wait(2000); const s = await seen(page, '#qpModal'); await me.hit('#qpFoot .btnPrimary'); await lab.wait(900); return { s, r: await me.practise(() => false, 12, 1) }; });
  /* FRIDAY: father looks at both */
  await day(lab, me, 11, 'Friday, week 2', true);
  await step('Irfan’s progress', async () => { await be(I); await me.hit('#progressBtn'); await lab.wait(1500); return (await seen(page, '#progressModal')).slice(0, 700); });
  await step('science too', async () => { const b = btn(page, 'Science', '#progressModal'); if (!await b.count()) return 'no button'; await me.hit(b); await lab.wait(600); return (await seen(page, '#progressModal')).slice(0, 600); });
  await step('Nadia’s progress', async () => { await me.press('Done', '#progressModal'); await be(N); await me.hit('#progressBtn'); await lab.wait(1500); return (await seen(page, '#progressModal')).slice(0, 700); });
  await step('printed', () => printed(lab, page, () => me.press('Print', '#progressModal'), 'B-progress-printed'), false);
  await step('Nadia’s collection', async () => { await me.press('Done', '#progressModal'); await me.press('My collection', '#adventureHome'); await lab.wait(1000); const s = (await seen(page, '.adv-dialog,[class*=adv-][role=dialog]')).slice(0, 500); await lab.shot(page, 'B-collection'); await shut(me); return s; });
  lab.note('BOOK', await db(lab, kid.uid)); lab.note('PAPERS', await papers(lab, kid.uid)); end(lab, page, 'family'); lab.ok('no step got stuck', !me.d.bad, me.d.bad + ' steps');
}
nadiaAndIrfan.limit = 480000;
