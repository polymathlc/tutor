/* Ethan, Primary 4, alone with an iPad, and his mother's phone: the second half of the ten days. Made-up. */
import { P, brain, classPaper, person, day, printed, stroke, db, papers, ipad, seen, btn, wait, ready, lock, game, saved, end, asleep, awake, shut } from '../r7-kit.mjs';
export async function ethanSecondWeek(lab) {
  brain(lab, P.frac4); lab.books = [P.frac4, P.plants4]; game(lab); await classPaper(lab, P.frac4); await classPaper(lab, P.plants4);
  const kid = await lab.student({ name: 'Ethan Goh', level: 'P4', subject: 'both' }), page = await ipad(lab, kid), me = person(lab, page, 'A', 'pen'), { step } = me;
  const phone = await ipad(lab, kid, { size: [390, 664] }), mum = person(lab, phone, 'M', 'touch'), usage = async () => { const u = (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data()?.tutorUsage || {}; return { questions: u.questions, correct: u.correct, wrong: u.wrong, blank: u.blank, awarded: u.awarded, total: u.total, hints: u.hints }; };
  const both = async (n, name, reload) => { await asleep(phone); await day(lab, me, n, name, reload); await phone.evaluate(d => __day(d), n); await awake(phone); await lab.wait(1500); };
  await lab.wait(1000);
  /* SATURDAY: he is still writing; his mother presses Mark on her phone */
  await step('starts, writes four', async () => { const r = await me.open(P.frac4); for (const n of [1, 2, 3, 4]) await me.write(P.frac4, n, 46); await saved(lab, page); return r; });
  await mum.step('opens it on her phone', async () => { await asleep(phone); await awake(phone); await lab.wait(2500); const r = await mum.open(P.frac4); return [r, await mum.ink()]; });
  await Promise.all([mum.step('marks it', () => mum.mark()), step('he writes Q5 meanwhile', async () => { await lab.wait(2500); await me.write(P.frac4, 5, 46); await saved(lab, page); return me.ink(); })]);
  await step('what he sees', async () => { await lab.wait(4000); return [await seen(page, '#toast.show'), await page.evaluate(() => [annotations.length, marking.items.map(i => i.number + (i.marked ? i.verdict : 'blank')).join()])]; });
  await step('he presses Mark too', () => me.mark('remaining'));
  await mum.step('mum looks again', async () => { await asleep(phone); await lab.wait(1000); await awake(phone); await lab.wait(3500); return [await seen(phone, '#markSummary'), await seen(phone, '#toast.show'), await mum.ink()]; });
  await lab.wait(2000); lab.note('USAGE', await usage(), 'BOOK', await db(lab, kid.uid), await papers(lab, kid.uid));
  await Promise.all([step('home', async () => { await me.home(); return me.shelf(); }), mum.step('home', () => mum.home(), false)]);
  /* SUNDAY: the homework sent twice; she tidies one away while he is working on it */
  await both(5, 'Sunday', false); lab.books = [P.own4];
  await mum.step('sends the homework', () => mum.upload(P.own4, 'Angles homework')); await mum.step('and once more, by mistake', async () => { await mum.home(); const r = await mum.upload(P.own4, 'Angles homework'); await mum.home(); return [r, await mum.shelf()]; });
  await step('he opens one', async () => { await asleep(page); await awake(page); await lab.until(page, () => worksheets.filter(w => /Angles/.test(w.name)).length > 1, null, 70000); await lab.wait(500); const r = await me.open(P.own4); await me.write(P.own4, 1); await me.write(P.own4, 2); await saved(lab, page); return [r, await page.evaluate(() => currentDocId)]; });
  await mum.step('she deletes one: the one he is on', async () => { const id = await page.evaluate(() => currentDocId); lab.note('her row says', await phone.evaluate(i => { const w = worksheets.find(x => x.id === i); return w && [w.name, String(w.body || '').length]; }, id));
    const cards = phone.locator('#wsList .wsCard', { hasText: 'Angles' }), order = await phone.evaluate(() => worksheets.filter(w => /Angles/.test(w.name)).map(w => w.id)); lab.note('order', order, 'his', id); await mum.hit(cards.nth(order.indexOf(id)).locator('button', { hasText: 'Delete' })); await lab.wait(1500); const s = await seen(phone, '#delModal'); await lab.shot(phone, 'M-delete-ask'); await lab.until(phone, () => !document.getElementById('delYes').disabled); await mum.hit('#delYes'); await lab.wait(3000); return [s, await seen(phone, '#toast.show'), !!(await lab.saved(id))]; });
  await step('he goes on writing', async () => { await me.write(P.own4, 2, 90).catch(e => lab.note('write', e.message)); await lab.wait(5000); return [await page.evaluate(() => [view, currentDocId, annotations.length]), await seen(page, '#toast.show,.modalBack.open,#saveBtn')]; });
  await step('home', async () => { await me.home(); await lab.wait(800); return [await me.shelf(), await seen(page, '#toast.show')]; });
  /* MONDAY: Practise again, typed, and a question to Ask; the iPad runs out of battery */
  lab.books = [P.frac4, P.plants4]; await both(7, 'Monday', true);
  await step('science, typed', async () => { const r = await me.open(P.plants4); await me.typeIn(P.plants4, 1, '2'); await me.typeIn(P.plants4, 2, 'It holds up the plant'); return r; });
  await step('asks', () => { lab.askReply = 'Think of a tall tree. What would happen to its leaves with no trunk?'; return me.ask('what does the stem do'); });
  await step('asks on, typed half, battery dead', async () => { await page.fill('#chatInput', 'so it carries wat'); await page.reload(); await lab.signIn(page); await lab.wait(1000); const r = await me.open(P.plants4); await me.pane('chat'); return [r, await seen(page, '#chatThread'), await page.inputValue('#chatInput'), await page.evaluate(() => annotations.map(a => a.text))]; });
  await step('the last one, marks', async () => { await me.fold(); await me.typeIn(P.plants4, 3, 'to make food'); await saved(lab, page); return me.mark(); });
  await step('home', async () => { await me.home(); return seen(page, '#adventureRewardStatus'); });
  /* TUESDAY: mistakes on a whiteboard */
  await both(8, 'Tuesday', false);
  await step('all on a whiteboard', async () => { await me.book(); await me.press(/on a whiteboard/, '#mistTools'); await lab.wait(900); const s = await seen(page, '#wbTargetModal'); await me.press('Put it there and open it', '#wbTargetModal'); await lab.wait(3000); return [s, await page.evaluate(() => wb.inst.board().items.length)]; });
  await step('writes on it', async () => { const r = await stroke(page, '.wbStage', [[.2, .8], [.4, .84], [.6, .8]]); await lab.wait(3000); return [r, await page.evaluate(() => wb.inst.board().strokes.length)]; });
  await mum.step('mum looks at his whiteboards', async () => { if (await phone.evaluate(() => view) !== 'home') await mum.home(); await mum.hit('#boardBtn'); await lab.wait(2500); const s = await seen(phone, '#wbList'); await mum.press('Open', '#wbList'); await lab.wait(3000); return [s, await phone.evaluate(() => wb.inst && [wb.inst.board().items.length, wb.inst.board().strokes.length])]; });
  await mum.step('and goes', async () => { await mum.hit('#wbCloseBtn'); await lab.wait(1200); return mum.home(); }, false);
  await step('home', async () => { await me.hit('#wbCloseBtn'); await lab.wait(1200); return me.home(); }, false);
  /* WEDNESDAY: quick practice, stopped for dinner; then the rest */
  await both(9, 'Wednesday', true);
  await step('quick practice, dinner after one', async () => { await me.hit('#quickPracBtn'); await lab.wait(2000); const s = await seen(page, '#qpModal'); await me.hit('#qpFoot .btnPrimary'); await lab.wait(900); return [s, await me.practise(() => false, 12, 1)]; });
  await step('after dinner', async () => { if (await page.evaluate(() => view) !== 'home') await me.home(); await me.book(); await me.press(/Practise all/, '#mistTools'); await lab.wait(700); return me.practise(() => false); });
  lab.note('BOOK', await db(lab, kid.uid));
  await step('the paper once more: Practise again', async () => { await me.home(); await me.open(P.frac4); await me.pane('marking'); await me.press('Practise again', '#buddyFoot'); await lab.wait(800); const s = await seen(page, '.modalBack.open'); const b = page.locator('.modalBack.open .btnPrimary:visible, .modalBack.open .btnDanger:visible').last(); if (await b.count()) await me.hit(b); await lab.wait(2000); for (const q of P.frac4.qs) lab.fixed.add(P.frac4.name + '|' + q.n); await me.fold(); await me.tool('.toolBtn[data-tool="pen"]'); for (const n of [1, 2, 3, 4, 5, 6]) await me.write(P.frac4, n, 46); await saved(lab, page); return [s, page.asked.splice(0), await me.mark()]; });
  await mum.step('mum has the old go open? her shelf', async () => { await asleep(phone); await awake(phone); await lab.wait(3000); return [await mum.shelf(), await seen(phone, '#adventureRewardStatus')]; });
  await mum.step('his progress in both subjects', async () => { await mum.hit('#progressBtn'); await lab.wait(1500); const a = (await seen(phone, '#progressBody')).slice(0, 700), b = btn(phone, 'Science', '#progressModal'); if (await b.count()) { await mum.hit(b); await lab.wait(700); } return [a, (await seen(phone, '#progressBody')).slice(0, 500)]; });
  await step('home, signs out', async () => { await me.home(); const s = await me.shelf(); await me.header('#signOutBtn'); await wait(lab, page, () => !currentUser); await lab.wait(800); return s; });
  await mum.step('she is still signed in', async () => { await mum.press('Done', '#progressModal'); return phone.evaluate(() => [!!currentUser, view]); });
  lab.note('USAGE', await usage(), 'BOOK', await db(lab, kid.uid), 'PAPERS', await papers(lab, kid.uid));
  end(lab, page, 'Ethan'); end(lab, phone, 'Mum'); lab.ok('no step got stuck', !me.d.bad && !mum.d.bad, [me.d.bad, mum.d.bad]);
}
ethanSecondWeek.limit = 480000;
