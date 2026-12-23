/* Ethan, Primary 4, alone with an iPad (Safari's engine, held upright, a pencil), and his mother's phone. One sign-in. Ten days. Made-up. */
import { P, brain, classPaper, person, day, league, shut, printed, db, papers, ipad, seen, btn, wait, ready, lock, game, saved, end, asleep, awake, outage, pagesOf } from '../r7-kit.mjs';
import { picture } from '../practice-help.mjs';
export async function ethanAndHisMother(lab) {
  brain(lab, P.frac4); lab.books = [P.frac4, P.plants4]; game(lab); await classPaper(lab, P.frac4);
  const kid = await lab.student({ name: 'Ethan Goh', level: 'P4', subject: 'both' }), page = await ipad(lab, kid), me = person(lab, page, 'A', 'pen'), { step } = me;
  const phone = await ipad(lab, kid, { size: [390, 664] }), mum = person(lab, phone, 'M', 'touch');
  const both = async (n, name, reload) => { await asleep(phone); await day(lab, me, n, name, reload); await phone.evaluate(d => __day(d), n); await awake(phone); await lab.wait(1500); };
  const state = p => p.evaluate(() => ({ view, doc: typeof docName !== 'undefined' ? docName : '', ink: annotations.length, marks: marking.items.length, save: document.getElementById('saveBtn').textContent }));
  await step('home, first look', async () => { await lab.wait(1000); return seen(page, '#homeSignedIn'); });
  /* 1 MONDAY: Mum sends the homework from her phone; it is to turn up on the iPad beside her. */
  await mum.step('uploads his homework', () => { lab.books = [P.own4]; return mum.upload(P.own4, 'Angles homework'); });
  await step('it turns up on the iPad', async () => { const t = Date.now(); let n = 0; while (Date.now() - t < 90000) { if ((await me.shelf()).includes('Angles homework')) return { after: Date.now() - t, touches: n }; const b = await page.locator('#wsList').boundingBox(); await page.touchscreen.tap(20, Math.min(1100, b.y + b.height + 30)); n++; await lab.wait(5000); } return 'NOT IN 90 s, ' + n + ' touches'; });
  await step('opens it, writes', async () => { const r = await me.open(P.own4); await me.write(P.own4, 1); await me.write(P.own4, 2); return { r, i: await me.ink() }; });
  await step('hint', () => me.hint(P.own4, 2)); await step('stuck', () => me.stuck());
  await step('marks', async () => { const c = page.locator('#mthPad .mthClose, #kwQuiz .kwqClose').first(); if (await c.isVisible().catch(() => 0)) await me.hit(c); await saved(lab, page); return me.mark(); });
  await mum.step('her phone, still on that paper', async () => { await asleep(phone); await lab.wait(1500); await awake(phone); await lab.wait(4000); return [await state(phone), await seen(phone, '#toast.show')]; });
  await mum.step('she looks at the marks', async () => { await mum.pane('marking'); await lab.wait(500); return seen(phone, '#pane-marking'); });
  await mum.step('and goes home', async () => { await mum.home(); return mum.shelf(); });
  await step('home', async () => { await me.home(); return me.shelf(); });
  /* 2 TUESDAY: the set paper; the wifi drops while it is marked */
  lab.books = [P.frac4]; await both(1, 'Tuesday', true);
  await step('starts the set paper', () => me.open(P.frac4));
  await step('writes five', async () => { for (const n of [1, 2, 3, 4, 5]) await me.write(P.frac4, n, 46); await saved(lab, page); return me.ink(); });
  await step('marks, the wifi drops for 5 s', async () => { const m = me.mark(); await lab.wait(3500); await outage(lab, [page, phone], 5000); const r = await m; return { r, save: await seen(page, '#saveBtn'), prog: await seen(page, '#markProgText'), toast: await seen(page, '#toast.show') }; });
  await step('presses again if it has to', async () => { const s = await page.evaluate(() => [marking.items.length, (marking.unread || []).length]); if (s[0] >= 6 && !s[1]) return ['no need', s]; return [s, await seen(page, '#buddyFoot'), await me.mark(), await page.evaluate(() => marking.items.length)]; });
  await step('home', async () => { await me.home(); return me.shelf(); });
  lab.note('BOOK', await db(lab, kid.uid));
  /* 3 WEDNESDAY: Mum looks at his progress on the phone while he practises */
  await both(2, 'Wednesday', false);
  await mum.step('my progress', async () => { await mum.hit('#progressBtn'); await lab.wait(1500); return (await seen(phone, '#progressModal')).slice(0, 900); });
  await step('the book', () => me.book());
  await step('practises all, one slip', async () => { await me.press(/Practise all/, '#mistTools'); await lab.wait(700); return me.practise((q, i) => i === 1); });
  await mum.step('prints it', () => printed(lab, phone, () => mum.hit('#progPrint'), 'M-progress-printed'), false);
  await mum.step('his book on her phone', async () => { await mum.press('Done', '#progressModal'); const r = await mum.book(); return r; });
  await mum.step('home', () => mum.home(), false);
  /* 4 THURSDAY: a photo of a paper, wrong; then a PDF of it, and he closes Safari in the middle of a word */
  await both(3, 'Thursday', true);
  await step('chooses a photo', async () => { await me.press('Upload a worksheet', '#homeView'); await lab.wait(400); const [c] = await Promise.all([page.waitForEvent('filechooser', { timeout: 6000 }), me.hit('#upGo')]); await c.setFiles([{ name: 'IMG_0412.jpg', mimeType: 'image/jpeg', buffer: await picture(lab, 'Homework') }]); await lab.wait(1200); return [await seen(page, '#toast.show'), await seen(page, '.modalBack.open')]; });
  await step('goes on with yesterday’s', async () => { const x = page.locator('#uploadModal.open #upCancel'); if (await x.count()) await me.hit(x); const r = await me.open(P.frac4); await me.write(P.frac4, 6); const n = await me.ink(); return { r, n }; });
  await step('closes Safari at once', async () => { const n = await me.ink(); await page.reload(); await lab.signIn(page); await lab.wait(1200); const r = await me.open(P.frac4); await lab.wait(1500); return { was: n, now: await me.ink(), r, toast: await seen(page, '#toast.show') }; });
  await step('marks the one left', async () => { lab.fixed.add(P.frac4.name + '|6'); return me.mark('remaining'); });
  await step('puts Q2 right, marks again', async () => { lab.fixed.add(P.frac4.name + '|2'); await me.fold(); await me.tool('.toolBtn[data-tool="pen"]'); await me.write(P.frac4, 2, 86); await saved(lab, page); return me.mark(/Remark|again/); });
  await step('report', async () => { await me.press('My report', '#pane-marking'); await lab.wait(800); return (await seen(page, '#reportModal')).slice(0, 900); });
  await step('home', async () => { await me.press('Done', '#reportModal'); await me.home(); return me.shelf(); });
  lab.note('BOOK', await db(lab, kid.uid));
  end(lab, page, 'Ethan, half way'); end(lab, phone, 'Mum, half way'); lab.ok('no step got stuck', !me.d.bad && !mum.d.bad, [me.d.bad, mum.d.bad]);
}
ethanAndHisMother.limit = 420000;
