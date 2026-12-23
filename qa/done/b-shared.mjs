/* Nadia, Primary 6, on a laptop, and Irfan, Primary 4, on an iPad held sideways: one sign-in, at the same time. Made-up. */
import { P, brain, classPaper, person, day, league, shut, printed, db, papers, ipad, laptop, seen, btn, wait, ready, lock, game, saved, end, asleep, awake, outage } from '../r7-kit.mjs';
const N = 'Nadia Rahman', I = 'Irfan Rahman';
export async function nadiaAndIrfanAtOnce(lab) {
  brain(lab, P.ratio6); lab.books = [P.ratio6, P.frac4]; game(lab); await classPaper(lab, P.ratio6); await classPaper(lab, P.frac4);
  const kid = await lab.student({ name: N, level: 'P6', subject: 'both', students: [{ name: N, level: 'P6', subject: 'both' }, { name: I, level: 'P4', subject: 'both' }] });
  const L = await laptop(lab, kid), n = person(lab, L, 'N', 'mouse'), page = await ipad(lab, kid, { size: [1180, 820] }), i = person(lab, page, 'I', 'pen');
  const card = p => p.evaluate(() => { const c = document.querySelector('.adv-celebration'); return c && c.checkVisibility() ? c.innerText.replace(/\s+/g, ' ') : ''; });
  const xp = p => seen(p, '#adventureHome').then(s => s.slice(0, 260));
  const be = async (me, name) => { if (await me.page.evaluate(() => view) !== 'home') await me.home(); if (!await me.page.evaluate(x => activeStudent().name === x, name)) { await me.hit('#whoSwitch'); await lab.wait(1500); } return [await seen(me.page, '#whoSwitch'), await seen(me.page, '#toast.show'), await me.shelf()]; };
  const morning = async (d, name, r) => { await asleep(L); await day(lab, i, d, name, r); await L.evaluate(x => __day(x), d); await awake(L); await lab.wait(1500); };
  /* MONDAY */
  await i.step('the iPad, first look', async () => { await lab.wait(1000); return seen(page, '#homeSignedIn'); });
  await i.step('it is Irfan', () => be(i, I));
  await Promise.all([n.step('Nadia starts', () => n.open(P.ratio6)), i.step('Irfan starts', () => i.open(P.frac4))]);
  await Promise.all([n.step('writes', async () => { for (const q of [1, 2, 3, 4, 5]) await n.write(P.ratio6, q); await saved(lab, L); return n.ink(); }), i.step('writes', async () => { for (const q of [1, 2, 3, 4, 5]) await i.write(P.frac4, q, 44); await saved(lab, page); return i.ink(); })]);
  await n.step('hint', () => n.hint(P.ratio6, 2)); await i.step('hint', () => i.hint(P.frac4, 2));
  await Promise.all([n.step('both mark at once', () => n.mark()), i.step('both mark at once', () => i.mark())]);
  await lab.wait(2500); lab.note('PRIZES N:', await card(L), 'I:', await card(page));
  await Promise.all([n.step('home', async () => { await n.home(); return [await n.shelf(), await xp(L)]; }), i.step('home', async () => { await i.home(); return [await i.shelf(), await xp(page)]; })]);
  lab.note('BOOK', await db(lab, kid.uid));
  /* TUESDAY: both practise at once */
  await morning(1, 'Tuesday', false);
  await Promise.all([n.step('her book', () => n.book()), i.step('his book', () => i.book())]);
  await Promise.all([n.step('practises', async () => { await n.press(/Practise all/, '#mistTools'); await lab.wait(700); return n.practise((q, k) => k === 0); }), i.step('practises', async () => { await i.press(/Practise all/, '#mistTools'); await lab.wait(700); return i.practise(); })]);
  lab.note('PRIZES N:', await card(L), 'I:', await card(page)); lab.note('BOOK', await db(lab, kid.uid));
  await n.step('league', async () => { const s = await league(lab, n); await shut(n); return s; }); await i.step('league', async () => { const s = await league(lab, i); await shut(i); return s; });
  /* WEDNESDAY: Nadia takes the iPad to the sofa with her paper still open on the laptop */
  await morning(2, 'Wednesday', false);
  await n.step('her paper on the laptop', async () => { if (await L.evaluate(() => view) !== 'home') await n.home(); await n.open(P.ratio6); await n.tool('.toolBtn[data-tool="pen"]'); await n.write(P.ratio6, 6, 50); return n.ink(); });
  await i.step('on the sofa with the iPad', async () => { const b = await be(i, N); await saved(lab, L); await i.open(P.ratio6); await i.write(P.ratio6, 6, 90); await i.write(P.ratio6, 2, 90); await saved(lab, page); return [b[0], await i.ink()]; });
  await i.step('marks what is left', () => i.mark());
  await i.step('gives the iPad back', () => be(i, I));
  await n.step('back at the laptop', async () => { await L.mouse.move(400, 300); await lab.wait(1500); const a = await n.ink(); await L.evaluate(() => window.dispatchEvent(new Event('focus'))); await lab.wait(3000); return [a, await n.ink(), await L.evaluate(() => marking.items.map(m => m.number + (m.marked ? m.verdict : 'blank')).join())]; });
  await n.step('one more line, home', async () => { await n.write(P.ratio6, 3, 80); const k = await n.ink(); await n.home(); return [k, await n.shelf()]; });
  await n.step('nothing lost', async () => { await n.open(P.ratio6); return [await n.ink(), await L.evaluate(() => marking.items.filter(m => m.marked).length)]; });
  lab.note('BOOK', await db(lab, kid.uid)); lab.note('PAPERS', await papers(lab, kid.uid));
  /* THURSDAY: the wrong name. Nadia had the iPad last; Irfan does his homework under it. */
  await n.step('home', () => n.home(), false); await i.step('(Nadia was on it last)', () => be(i, N)); lab.books = [P.ratio6, P.own4];
  await morning(3, 'Thursday', true);
  await i.step('Irfan uploads his homework', () => { return i.upload(P.own4, 'Angles homework'); });
  await i.step('writes, marks', async () => { await i.write(P.own4, 1); await i.write(P.own4, 2); await saved(lab, page); lab.books = []; lab.cur = P.own4; return i.mark(); });
  await i.step('home; sees whose name it is', async () => { await i.home(); return [await seen(page, '#whoSwitch'), await i.shelf()]; });
  await i.step('Change', async () => { const r = await be(i, I); return [r, await seen(page, '#wsList')]; });
  await i.step('his own book', async () => { const a = await i.book(); return [a, await seen(page, '#mistList')]; });
  lab.note('BOOK', await db(lab, kid.uid)); lab.note('PAPERS', await papers(lab, kid.uid));
  await n.step('Nadia sees it on hers', async () => { await asleep(L); await lab.wait(500); await L.evaluate(() => { const o = Date.now; }); await awake(L); await lab.wait(3000); return [await n.shelf(), await n.book()]; });
  /* FRIDAY: the house has no internet for a while */
  await classPaper(lab, P.energy6); await classPaper(lab, P.plants4); lab.books = [P.energy6, P.plants4];
  await morning(4, 'Friday', false);
  await Promise.all([n.step('science', async () => { if (await L.evaluate(() => view) !== 'home') await n.home(); return n.open(P.energy6); }), i.step('science', async () => { if (await page.evaluate(() => view) !== 'home') await i.home(); return i.open(P.plants4); })]);
  await Promise.all([n.step('writes', async () => { await n.write(P.energy6, 1); await n.write(P.energy6, 2); await lab.wait(1200); await n.write(P.energy6, 3); return n.ink(); }), i.step('writes', async () => { await i.write(P.plants4, 1); await lab.wait(800); await i.write(P.plants4, 2); return i.ink(); }), outage(lab, [L, page], 9000)]);
  await Promise.all([n.step('after it', async () => { await saved(lab, L); return [await seen(L, '#saveBtn,#toast.show'), await n.ink()]; }), i.step('after it', async () => { await i.write(P.plants4, 3); await saved(lab, page); return [await seen(page, '#saveBtn,#toast.show'), await i.ink()]; })]);
  await Promise.all([n.step('marks', () => n.mark()), i.step('marks', () => i.mark())]);
  await Promise.all([n.step('home', async () => { await n.home(); return [await n.shelf(), await xp(L)]; }), i.step('home', async () => { await i.home(); return [await i.shelf(), await xp(page)]; })]);
  lab.note('BOOK', await db(lab, kid.uid)); lab.note('PAPERS', await papers(lab, kid.uid));
  end(lab, L, 'Nadia'); end(lab, page, 'Irfan'); lab.ok('no step got stuck', !n.d.bad && !i.d.bad, [n.d.bad, i.d.bad]);
}
nadiaAndIrfanAtOnce.limit = 450000;
