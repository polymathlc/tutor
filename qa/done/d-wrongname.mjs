/* Irfan (Primary 4) does his homework on the iPad his sister (Primary 6) had last. Made-up. */
import { P, brain, person, db, papers, ipad, seen, game, saved, end } from '../r7-kit.mjs';
const N = 'Nadia Rahman', I = 'Irfan Rahman';
export async function doneUnderTheWrongName(lab) {
  brain(lab, P.own4); game(lab); const kid = await lab.student({ name: N, level: 'P6', subject: 'math', students: [{ name: N, level: 'P6', subject: 'math' }, { name: I, level: 'P4', subject: 'math' }] });
  const page = await ipad(lab, kid), me = person(lab, page, 'W', 'pen'); await lab.wait(800);
  await me.step('uploads', () => me.upload(P.own4, 'Angles homework')); await me.step('writes, marks', async () => { await me.write(P.own4, 1); await me.write(P.own4, 2); await saved(lab, page); return me.mark(); });
  lab.note('what was asked of the AI says', /It is a [^.]*/.exec(lab.lastAsk || '')?.[0], await page.evaluate(() => [wsMeta.level, wsMeta.paperLevel, wsMeta.child]));
  await me.step('home, changes to himself', async () => { await me.home(); await me.hit('#whoSwitch'); await lab.wait(1500); return [await seen(page, '#whoSwitch'), await seen(page, '#wsList')]; });
  const his = await me.shelf(), words = await seen(page, '#wsList');
  await me.step('his sister’s shelf: what may be done with it', async () => { await me.hit('#whoSwitch'); await lab.wait(1500); return seen(page, '#wsList .wsCard button'); });
  const card = await seen(page, '#wsList .wsCard button');
  lab.ok('there is a way to give the paper to the child who did it', /Angles/.test(his) || /Nadia|under/.test(words) || /Irfan|child|Whose/i.test(card), { his, words, card });
  lab.note('BOOK', await db(lab, kid.uid)); lab.note('PAPERS', await papers(lab, kid.uid)); end(lab, page, 'W');
}
