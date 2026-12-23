/* Nadia on a laptop and Irfan on an iPad, one sign-in: the second half of the ten days. Made-up. */
import { P, brain, classPaper, person, day, printed, stroke, db, papers, ipad, laptop, seen, btn, wait, game, saved, end, asleep, awake } from '../r7-kit.mjs';
const N = 'Nadia Rahman', I = 'Irfan Rahman', TWO = [{ name: N, level: 'P6', subject: 'both' }, { name: I, level: 'P4', subject: 'both' }];
export async function nadiaAndIrfanSecondWeek(lab) {
  brain(lab, P.ratio6); lab.books = [P.ratio6, P.frac4]; game(lab); for (const p of [P.ratio6, P.frac4, P.energy6]) await classPaper(lab, p);
  const kid = await lab.student({ name: N, level: 'P6', subject: 'both', students: TWO }), L = await laptop(lab, kid), n = person(lab, L, 'N', 'mouse'), page = await ipad(lab, kid, { size: [1180, 820] }), i = person(lab, page, 'I', 'pen');
  const be = async (me, name) => { if (await me.page.evaluate(() => view) !== 'home') await me.home(); if (!await me.page.evaluate(x => activeStudent().name === x, name)) { await me.hit('#whoSwitch'); await lab.wait(1500); } return [await seen(me.page, '#whoSwitch'), await seen(me.page, '#toast.show'), await seen(me.page, '#adventureRewardStatus')]; };
  const morning = async (d, name, r) => { await asleep(L); await day(lab, i, d, name, r); await L.evaluate(x => __day(x), d); await awake(L); await lab.wait(1500); };
  await lab.wait(1000);
  /* SATURDAY: one iPad for both. Nadia presses Mark and hands it over; Irfan starts his own at once. */
  await i.step('Nadia on the iPad writes', async () => { await be(i, N); await i.open(P.ratio6); for (const q of [1, 2, 3, 4, 5]) await i.write(P.ratio6, q); await saved(lab, page); return i.ink(); });
  await i.step('she marks and hands it over', async () => { i.halfway = async () => { await lab.wait(1500); return i.home(); }; const r = await i.mark(); await lab.shot(page, 'I-home-while-marking'); return [r, await seen(page, '#toast.show'), await be(i, I)]; });
  await i.step('Irfan opens his at once', async () => { const r = await i.open(P.frac4); lab.cur = P.frac4; await i.write(P.frac4, 1, 44); return [r, await seen(page, '#toast.show')]; });
  await i.step('he writes on', async () => { for (const q of [2, 3, 4, 5]) await i.write(P.frac4, q, 44); await saved(lab, page); await lab.wait(3000); return i.ink(); });
  lab.note('PAPERS', await papers(lab, kid.uid), 'BOOK', await db(lab, kid.uid));
  await n.step('Nadia looks on the laptop for her marks', async () => { await asleep(L); await awake(L); await lab.wait(3000); const s = await n.shelf(); await n.open(P.ratio6); await n.pane('marking'); await lab.wait(500); return [s, await seen(L, '#pane-marking,#buddyFoot')]; });
  await n.step('marks it there', () => n.mark());
  await i.step('Irfan marks', () => i.mark());
  lab.note('PAPERS', await papers(lab, kid.uid), 'BOOK', await db(lab, kid.uid));
  /* MONDAY: a whiteboard each, at the same time */
  await morning(7, 'Monday', false);
  await Promise.all([n, i].map(async me => { const p = me.page; await me.step('a new whiteboard', async () => { if (await p.evaluate(() => view) !== 'home') await me.home(); await me.hit('#boardBtn'); await lab.wait(1500); const s = await seen(p, '#boardView'); await me.hit('.wbListNew'); await lab.until(p, () => wb.rec && document.getElementById('wbEditor').classList.contains('open')); await lab.wait(800); await stroke(p, '.wbStage', [[.3, .4], [.5, .5], [.6, .35]], me === n ? 'mouse' : 'pen'); await p.fill('#wbTitle', me === n ? 'Nadia ratio' : 'Irfan shapes'); await lab.wait(3000); return [s, await p.evaluate(() => wb.inst.board().strokes.length), await seen(p, '#toast.show')]; }); await me.step('its list', async () => { await me.hit('#wbCloseBtn'); await lab.wait(2000); return seen(p, '#wbList'); }); }));
  await n.step('list again later', async () => { await n.home(); await n.hit('#boardBtn'); await lab.wait(2000); const s = await seen(L, '#wbList'); await n.home(); return s; });
  /* TUESDAY: a parent at the laptop while Irfan works */
  await i.step('Irfan home', () => i.home(), false); await morning(8, 'Tuesday', true);
  await i.step('Irfan goes over his paper', async () => { const w = await be(i, I); await i.open(P.frac4); await i.write(P.frac4, 6, 44); return w; });
  await n.step('father: Nadia’s progress', async () => { await n.hit('#progressBtn'); await lab.wait(1500); return (await seen(L, '#progressBody')).slice(0, 500); });
  await n.step('then Irfan’s', async () => { await n.press('Done', '#progressModal'); const w = await be(n, I); await n.hit('#progressBtn'); await lab.wait(1500); return [w, (await seen(L, '#progressBody')).slice(0, 500)]; });
  await n.step('prints it', () => printed(lab, L, () => n.hit('#progPrint'), 'N-progress-printed'), false);
  await n.step('and forgets to change it back', async () => { await n.press('Done', '#progressModal'); return seen(L, '#whoSwitch'); });
  lab.fixed.add(P.frac4.name + '|6'); await i.step('Irfan marks the last one', () => i.mark('remaining'));
  /* WEDNESDAY: Nadia sits down at the laptop, which says Irfan */
  await i.step('home', () => i.home(), false); await morning(9, 'Wednesday', false);
  await n.step('what she finds', async () => [await seen(L, '#whoSwitch'), await n.shelf()]);
  await n.step('quick practice, without looking', async () => { await n.hit('#quickPracBtn'); await lab.wait(2000); const s = await seen(L, '#qpModal'); await lab.shot(L, 'N-quick-as-Irfan'); return s; });
  await n.step('sees it, closes, changes', async () => { await n.hit('#qpClose'); const w = await be(n, N); await n.hit('#quickPracBtn'); await lab.wait(2000); const s = await seen(L, '#qpModal'); await n.hit('#qpFoot .btnPrimary'); await lab.wait(900); return [w, s, await n.practise((q, k) => k === 1)]; });
  await i.step('Irfan’s quick practice, stops', async () => { await i.hit('#quickPracBtn'); await lab.wait(2000); const s = await seen(page, '#qpModal'); await i.hit('#qpFoot .btnPrimary'); await lab.wait(900); return [s, await i.practise(() => false, 12, 1)]; });
  lab.note('BOOK', await db(lab, kid.uid));
  await Promise.all([n.step('her science', async () => { if (await L.evaluate(() => view) !== 'home') await n.home(); lab.books = [P.energy6, P.frac4]; await n.open(P.energy6); await n.typeIn(P.energy6, 1, 'kinetic energy'); await n.write(P.energy6, 2); await n.write(P.energy6, 3); await saved(lab, L); return n.mark(); }), i.step('his paper, Practise again', async () => { if (await page.evaluate(() => view) !== 'home') await i.home(); await i.open(P.frac4); await i.pane('marking'); await i.press('Practise again', '#buddyFoot'); await lab.wait(800); const s = await seen(page, '.modalBack.open'), b = page.locator('.modalBack.open .btnPrimary:visible, .modalBack.open .btnDanger:visible').last(); if (await b.count()) await i.hit(b); await lab.wait(1500); return [s, await i.ink()]; })]);
  /* THURSDAY: Nadia signs out of the laptop while Irfan writes */
  await morning(10, 'Thursday', false);
  await i.step('he starts his second go', async () => { if (await page.evaluate(() => view) !== 'ws') await i.open(P.frac4); await i.fold(); await i.tool('.toolBtn[data-tool="pen"]'); await i.write(P.frac4, 1, 44); return i.ink(); });
  await n.step('she signs out', async () => { if (await L.evaluate(() => view) !== 'home') await n.home(); await n.header('#signOutBtn'); return wait(lab, L, () => !currentUser); });
  for (const q of P.frac4.qs) lab.fixed.add(P.frac4.name + '|' + q.n);
  await i.step('he goes on, marks', async () => { for (const q of [2, 3, 4, 5, 6]) await i.write(P.frac4, q, 44); await saved(lab, page); return i.mark(); });
  await i.step('home, his book', async () => { await i.home(); return [await i.shelf(), await i.book()]; });
  lab.note('BOOK', await db(lab, kid.uid)); lab.note('PAPERS', await papers(lab, kid.uid));
  end(lab, L, 'Nadia'); end(lab, page, 'Irfan'); lab.ok('no step got stuck', !n.d.bad && !i.d.bad, [n.d.bad, i.d.bad]);
}
nadiaAndIrfanSecondWeek.limit = 480000;
