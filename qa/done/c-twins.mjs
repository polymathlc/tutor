/* Twins, both Primary 5: one sign-in, an iPad and a laptop, the same set paper at the same time. Made-up. */
import { P, brain, classPaper, person, day, db, papers, ipad, laptop, seen, game, saved, end, asleep, awake } from '../r7-kit.mjs';
const A = 'Mira Lee', B = 'Noah Lee';
export async function theTwins(lab) {
  brain(lab, P.whole5); game(lab); await classPaper(lab, P.whole5);
  const kid = await lab.student({ name: A, level: 'P5', subject: 'math', students: [{ name: A, level: 'P5', subject: 'math' }, { name: B, level: 'P5', subject: 'math' }] });
  const L = await laptop(lab, kid), a = person(lab, L, 'A', 'mouse'), page = await ipad(lab, kid), b = person(lab, page, 'B', 'pen');
  await b.step('Noah chooses himself', async () => { await lab.wait(800); await b.hit('#whoSwitch'); await lab.wait(1500); return [await seen(page, '#whoSwitch'), await b.shelf()]; });
  await Promise.all([a.step('starts', () => a.open(P.whole5)), b.step('starts', () => b.open(P.whole5))]);
  await Promise.all([a.step('writes', async () => { for (const n of [1, 2, 3]) await a.write(P.whole5, n); await saved(lab, L); return a.ink(); }), b.step('writes', async () => { for (const n of [1, 2]) await b.write(P.whole5, n); await saved(lab, page); return b.ink(); })]);
  await Promise.all([a.step('marks', () => a.mark()), b.step('marks', () => b.mark())]);
  await Promise.all([a.step('home', async () => { await a.home(); return a.shelf(); }), b.step('home', async () => { await b.home(); return b.shelf(); })]);
  lab.note('BOOK', await db(lab, kid.uid)); lab.note('PAPERS', await papers(lab, kid.uid));
  await a.step('Mira practises all', async () => { const s = await a.book(); await a.press(/Practise all/, '#mistTools'); await lab.wait(700); return [s, await a.practise()]; });
  await b.step('Noah’s book is as it was', async () => { const s = await b.book(); return [s, await seen(page, '#mistList')]; });
  lab.note('BOOK', await db(lab, kid.uid));
  await b.step('Noah takes one out', async () => { const d = page.locator('#mistList .mistCard').first().locator('button', { hasText: /Remove|Delete|🗑/ }).first(); if (!await d.count()) return 'buttons ' + await seen(page, '#mistList .mistCard:first-child button'); await b.hit(d); await lab.wait(900); const s = await seen(page, '#delModal'); await lab.until(page, () => !document.getElementById('delYes').disabled); await b.hit('#delYes'); await lab.wait(1500); return s; });
  await a.step('Mira deletes her paper', async () => { await a.home(); await a.hit(a.card(P.whole5.name).locator('button', { hasText: 'Delete' })); await lab.wait(900); const s = await seen(L, '#delModal'); await lab.until(L, () => !document.getElementById('delYes').disabled); await a.hit('#delYes'); await lab.wait(2500); return [s, await a.shelf()]; });
  await b.step('Noah’s is still there', async () => { await b.home(); const r = await b.open(P.whole5); return [r, await b.ink(), await page.evaluate(() => marking.items.length)]; });
  lab.note('BOOK', await db(lab, kid.uid)); lab.note('PAPERS', await papers(lab, kid.uid));
  end(lab, L, 'Mira'); end(lab, page, 'Noah'); lab.ok('no step got stuck', !a.d.bad && !b.d.bad, [a.d.bad, b.d.bad]);
}
theTwins.limit = 240000;
