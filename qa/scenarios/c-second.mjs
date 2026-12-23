/* Hana P6, Zaid P4, Lina P3 on one iPad: the second week. Made-up people. */
import { P, brain, classPaper, person, day, printed, stroke, db, papers, ipad, seen, btn, wait, game, saved, end, outage } from '../r7-kit.mjs';
import { H, Z, L, THREE, be, prize } from '../r8-kit.mjs';
export async function threeChildrenSecondWeek(lab) {
  brain(lab, P.ratio6); lab.books = [P.ratio6, P.frac4, P.living, P.own4]; game(lab); for (const p of [P.ratio6, P.frac4, P.living]) await classPaper(lab, p);
  const kid = await lab.student({ name: H, level: 'P6', subject: 'both', students: THREE }), page = await ipad(lab, kid, { size: [1180, 820] }), me = person(lab, page, 'S', 'pen'), { step } = me; await lab.wait(1200);
  /* MONDAY: one after the other; the marking of one goes on while the next begins */
  await step('Lina: choices by pencil, Q1 to Q4', async () => { await be(lab, me, L); await me.open(P.living); for (const n of [1, 2, 3, 4, 5]) await me.write(P.living, n, 34); await saved(lab, page); return me.ink(); });
  await step('Lina hint Q3 and stuck', async () => [await me.hint(P.living, 3), await me.stuck()]); await step('her words box', async () => { await lab.wait(3500); return seen(page, '#kwQuiz,#mthPad'); });
  await step('Lina marks, home at once', async () => { me.halfway = async () => { await lab.wait(1200); return me.home(); }; return me.mark(); });
  await step('Zaid while it is marked', async () => { const w = await be(lab, me, Z); await lab.wait(9000); return [w, await seen(page, '#toast.show'), (await me.shelf()).slice(0, 300)]; });
  lab.note('BOOK', await db(lab, kid.uid), await papers(lab, kid.uid)); lab.ok('what was marked is Lina’s', !/Zaid:/.test(await db(lab, kid.uid)) && /Lina:/.test(await db(lab, kid.uid)));
  await step('Zaid: Fractions', async () => { await me.open(P.frac4); for (const n of [1, 2, 3, 4, 5]) await me.write(P.frac4, n, 40); await saved(lab, page); return me.mark(); }); await step('home', async () => { await prize(lab, me); return me.home(); }, false);
  /* TUESDAY: a whiteboard each */
  await day(lab, me, 1, 'Tuesday', true);
  for (const [n, t] of [[Z, 'Zaid pizza'], [L, 'Lina animals']]) await step(n + ' board', async () => { await be(lab, me, n); await me.hit('#boardBtn'); await lab.wait(1500); const s = await seen(page, '#boardView'); await me.hit('.wbListNew'); await lab.until(page, () => wb.rec && document.getElementById('wbEditor').classList.contains('open')); await lab.wait(800); await stroke(page, '.wbStage', [[.3, .4], [.5, .5], [.6, .35]]); await page.fill('#wbTitle', t); await lab.wait(2500); const k = await page.evaluate(() => wb.inst.board().strokes.length); await me.hit('#wbCloseBtn'); await lab.wait(1500); const l = await seen(page, '#wbList'); await me.home(); return [s.slice(0, 200), k, l]; });
  /* WEDNESDAY: a second go at a paper, and a mistake put on the board */
  await day(lab, me, 2, 'Wednesday', false);
  await step('Zaid: Practise again', async () => { await be(lab, me, Z); await me.open(P.frac4); await me.pane('marking'); await me.press('Practise again', '#buddyFoot'); await lab.wait(800); const s = await seen(page, '.modalBack.open'), b = page.locator('.modalBack.open .btnPrimary:visible, .modalBack.open .btnDanger:visible').last(); if (await b.count()) await me.hit(b); await lab.wait(1500); return [s, await me.ink()]; });
  await step('does half, marks', async () => { for (const q of [1, 2]) lab.fixed.add(P.frac4.name + '|' + q); lab.blank = q => Number(q.n) > 3; await me.fold(); for (const n of [1, 2, 3]) await me.write(P.frac4, n, 40); await saved(lab, page); return me.mark(); });
  await step('home', async () => { await prize(lab, me); await me.home(); return me.shelf(); }); await step('Zaid: my report from progress', async () => { await me.hit('#progressBtn'); await lab.wait(1500); const s = (await seen(page, '#progressModal')).slice(0, 900); await me.press('Done', '#progressModal'); return s; });
  lab.note('BOOK', await db(lab, kid.uid));
  /* THURSDAY: the rest of it, the line goes while she writes; then all three books */
  await day(lab, me, 3, 'Thursday', true);
  await step('Zaid finishes, line down 8 s', async () => { lab.blank = null; await be(lab, me, Z); await me.open(P.frac4); await me.write(P.frac4, 4, 40); const o = outage(lab, [page], 8000); await me.write(P.frac4, 5, 40); await me.write(P.frac4, 6, 40); await me.home().catch(e => lab.note('home', e.message)); const s = [await page.evaluate(() => view), await seen(page, '#toast.show,.modalBack.open')]; await o; await lab.wait(2500); return [s, await page.evaluate(() => view)]; });
  await step('opens it, marks what is left', async () => { if (await page.evaluate(() => view) !== 'ws') await me.open(P.frac4); lab.fixed.add(P.frac4.name + '|6'); return [await me.ink(), await me.mark('remaining')]; });
  for (const n of [Z, L, H]) await step(n + ': the book', async () => { const w = await be(lab, me, n); const b = await me.book(); return [w[0], b.slice(0, 120), (await seen(page, '#mistList')).slice(0, 260)]; });
  await step('Hana: nothing yet, quick practice', async () => { await me.home(); await me.hit('#quickPracBtn'); await lab.wait(1500); const s = await seen(page, '#qpModal'); await me.hit('#qpClose'); return s; });
  lab.note('BOOK', await db(lab, kid.uid), 'PAPERS', await papers(lab, kid.uid));
  /* FRIDAY: Lina practises her words, prints; signs out */
  await day(lab, me, 4, 'Friday', false);
  await step('Lina practises all', async () => { await be(lab, me, L); await me.book(); await me.press(/Practise all/, '#mistTools'); await lab.wait(700); return me.practise((q, i) => i === 0); });
  await step('and the one again', async () => { await prize(lab, me); return [(await seen(page, '#mistTools')).slice(0, 200), (await seen(page, '#mistList')).slice(0, 400)]; });
  await step('signs out, in again', async () => { await me.home(); await me.header('#signOutBtn'); const t = await wait(lab, page, () => !currentUser); await lab.signIn(page); await lab.wait(1000); return [t, await seen(page, '#whoSwitch'), (await me.shelf()).slice(0, 200)]; });
  lab.note('BOOK', await db(lab, kid.uid)); end(lab, page, 'iPad'); lab.ok('no step got stuck', !me.d.bad, me.d.bad);
}
threeChildrenSecondWeek.limit = 460000;
