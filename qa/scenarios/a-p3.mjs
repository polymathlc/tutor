/* Aisyah, Primary 3, an iPad held upright in Safari's engine, one finger. Two ordinary weeks. Made-up. */
import { P, brain, classPaper, person, day, league, shut, printed, stroke, db, papers, ipad, seen, btn, wait, ready, lock, game, saved, end, drag, tapPage, pdfOf } from '../r6-kit.mjs';
export async function aisyahTwoWeeks(lab) {
  brain(lab, P.living); game(lab); await classPaper(lab, P.living);
  const kid = await lab.student({ name: 'Aisyah Rahim', level: 'P3', subject: 'science' }), page = await ipad(lab, kid), me = person(lab, page, 'A', 'touch'), { step } = me;
  /* MONDAY */
  await step('home, first look', async () => { await lab.wait(1200); return seen(page, '#homeSignedIn'); });
  await step('starts the set paper', () => me.open(P.living));
  await step('a finger on Q1', async () => { const a = await me.at(P.living, 1); await drag(page, 'touch', 1, [[330, a.y + 26], [350, a.y + 20], [345, a.y + 34]]); await lab.wait(500); const b = page.locator('#fingerWriteBtn'), on = await b.isVisible(); const s = on ? await seen(page, '#fingerWriteBtn') : ''; if (on) await me.hit(b); return { on, s, toast: await seen(page, '#toast.show') }; });
  await step('writes it', async () => { await me.write(P.living, 1, 45); await me.write(P.living, 2, 45); await me.write(P.living, 3, 40); return me.ink(); });
  await step('a hint for Q3', () => me.hint(P.living, 3));
  await step('still stuck: the words', () => me.stuck());
  await step('the words filled in', async () => { const b = page.locator('#kwQuiz .kwqBlank'); if (!await b.count()) { const o = page.locator('.hintCard .kwqBtn'); if (!await o.count()) return 'no quiz'; await me.hit(o); await b.first().waitFor(); } await b.first().fill('division'); await me.hit('.kwqCheck'); await lab.wait(700); const s = await seen(page, '#kwQuiz'); const x = page.locator('.kwqDone:visible,#kwQuiz .kwqClose:visible').first(); if (await x.count()) await me.hit(x); return s; });
  await step('asks', () => { lab.askReply = 'Scales are small hard plates that cover the body of a fish. Can you think of another animal that has them?'; return me.ask('what are scales'); });
  await step('page 2, writes', async () => { await me.write(P.living, 4, 40); await me.write(P.living, 5, 40); await saved(lab, page); return me.ink(); });
  await step('marks it', () => me.mark());
  await step('reads the marks', async () => { await page.evaluate(() => document.querySelector('#markList')?.scrollIntoView()); await lab.wait(400); return seen(page, '#markList'); });
  await step('show me on the page', async () => { const b = page.locator('#markList button:visible', { hasText: 'Show me on the page' }); await me.hit(b.nth(1)); await lab.wait(1200); });
  await step('home', async () => { const t = await me.home(); return { t, s: await me.shelf(), a: (await seen(page, '#adventureHome')).slice(0, 300) }; });
  /* TUESDAY */
  await day(lab, me, 1, 'Tuesday', false);
  await step('the book', () => me.book());
  await step('the cards', async () => { await page.evaluate(() => document.getElementById('mistList').scrollIntoView()); await lab.wait(700); return (await seen(page, '#mistList')).slice(0, 700); });
  await step('practises all, one slip', async () => { await me.press(/Practise all/, '#mistTools'); await lab.wait(700); return me.practise((q, i) => i === 1); }, false);
  await step('the book after it', async () => (await seen(page, '#lotHost,#mistFilters')).slice(0, 500));
  await step('adventure', async () => { const s = await league(lab, me); await lab.shot(page, 'A-league'); await shut(me); await me.home(); return s; });
  lab.note('BOOK', await db(lab, kid.uid));
  /* WEDNESDAY: her own homework */
  await day(lab, me, 2, 'Wednesday', true);
  await step('uploads her homework', () => me.upload(P.own3));
  await step('a finger again, straight away', async () => { const a = await me.ink(); await me.write(P.own3, 1); return [a, await me.ink(), await page.evaluate(() => tool)]; });
  await step('dinner: the iPad is locked', async () => { await lock(lab, page, 4000); await me.write(P.own3, 2); await saved(lab, page); return seen(page, '#saveBtn'); });
  await step('hint', () => me.hint(P.own3, 1));
  await step('marks it', () => me.mark(null));
  await step('home, wrong button: mistakes and back', async () => { await me.home(); await me.header('#mistakesBtn'); await lab.wait(400); await me.home(); return me.shelf(); });
  /* THURSDAY: a new paper, half of it; the wifi goes */
  await classPaper(lab, P.magnet);
  await day(lab, me, 3, 'Thursday', false);
  await step('the new paper is there', async () => { await page.evaluate(() => document.getElementById('wsList').scrollIntoView()); await lab.wait(400); return me.shelf(); });
  await step('starts it', () => me.open(P.magnet));
  await step('writes, the wifi drops', async () => { await me.write(P.magnet, 1, 45); page.wifi = false; await me.write(P.magnet, 2, 45); await lab.wait(3500); const a = await seen(page, '#saveBtn,#toast.show'); page.wifi = true; await page.evaluate(() => window.dispatchEvent(new Event('online'))); await saved(lab, page); return [a, await seen(page, '#saveBtn')]; });
  await step('types Q3 with the finger', () => me.typeIn(P.magnet, 3, 'they push away'));
  await step('bed time: closes the tab', async () => { await page.reload(); const t = Date.now(); await lab.signIn(page); await lab.wait(1500); return { t: Date.now() - t, s: await me.shelf() }; });
  /* FRIDAY */
  await day(lab, me, 4, 'Friday', false);
  await step('carries on', async () => { const r = await me.open(P.magnet); return { ...r, texts: await page.evaluate(() => annotations.filter(a => a.type === 'text').map(a => a.text)), ink: await me.ink() }; });
  await step('page 2 and marks', async () => { await me.tool('.toolBtn[data-tool="pen"]'); await me.write(P.magnet, 4); await saved(lab, page); return me.mark(); });
  await step('the report for Mum', async () => { await me.press('My report', '#pane-marking'); await lab.wait(800); return (await seen(page, '#reportModal')).slice(0, 900); });
  await step('Mum prints it', () => printed(lab, page, () => me.hit('#repPrint'), 'A-report-printed'), false);
  await step('done, home', async () => { await me.press('Done', '#reportModal'); await me.home(); return me.shelf(); });
  lab.note('BOOK', await db(lab, kid.uid)); lab.note('PAPERS', await papers(lab, kid.uid)); end(lab, page, 'Aisyah week 1');
  /* WEEK 2, MONDAY: a whiteboard to draw a plant */
  await day(lab, me, 7, 'Monday, week 2', true);
  await step('whiteboard', async () => { await me.hit('#boardBtn'); await lab.wait(1500); return seen(page, '#boardView'); });
  await step('a new board', async () => { await me.hit('.wbListNew'); await lab.until(page, () => wb.rec && document.getElementById('wbEditor').classList.contains('open')); await lab.wait(800); return (await seen(page, '#wbEditor')).slice(0, 500); });
  await step('draws with a finger', async () => { const r = [await stroke(page, '.wbStage', [[.3, .4], [.5, .5], [.6, .35]], 'touch'), await stroke(page, '.wbStage', [[.3, .6], [.6, .62]], 'touch')]; await lab.wait(2500); return [r, await page.evaluate(() => wb.inst.board().strokes.length), await seen(page, '#toast.show')]; });
  await step('names it, back', async () => { await page.fill('#wbTitle', 'My plant'); await lab.wait(400); await me.hit('#wbCloseBtn'); await lab.wait(1800); return seen(page, '#wbList'); });
  await step('puts a mistake on it', async () => { await me.home(); await me.book(); const c = page.locator('#mistList .mistCard').first(), b = c.locator('button', { hasText: /whiteboard/i }).first(); if (!await b.count()) return 'buttons: ' + await seen(page, '#mistList .mistCard:first-child button') + ' | tools: ' + await seen(page, '#mistTools'); await me.hit(b); await lab.wait(900); return seen(page, '.modalBack.open'); });
  await step('there, and opens it', async () => { const b = page.locator('.modalBack.open button:visible', { hasText: 'Put it there and open it' }); if (!await b.count()) return 'no'; await me.hit(b); await lab.wait(3000); return [await page.evaluate(() => [view, wb.inst && wb.inst.board().items.length]), (await seen(page, '#wbEditor')).slice(0, 300)]; });
  await step('back home', async () => { if (await page.locator('#wbCloseBtn').isVisible()) await me.hit('#wbCloseBtn'); await lab.wait(1200); return [await page.evaluate(() => view), await me.home()]; });
  /* TUESDAY: a topic from the tracker, quick practice */
  await day(lab, me, 8, 'Tuesday, week 2', false);
  await step('practises one topic', async () => { await me.book(); await me.hit(page.locator('#lotHost .lot-btnPrimary').first()); await lab.wait(800); return me.practise(() => false); });
  await step('shuts the topic', async () => { const w = await seen(page, '#lotFocus'); const x = page.locator('#lotFocus button[aria-label*="lose"]').first(); if (await x.isVisible()) await me.hit(x); await lab.wait(500); return w.slice(0, 300); });
  await step('new questions', async () => { const b = page.locator('#lotHost .lot-btnGhost').first(); if (!await b.count()) return 'none'; await me.hit(b); await lab.wait(6000); return (await seen(page, '.lpBack.open')).slice(0, 700); });
  await step('closes it', async () => { await me.hit(page.locator('.lpBack.open button:visible', { hasText: /✕|Close|Done/ }).first()); await lab.wait(500); await me.home(); return page.evaluate(() => view); }, false);
  /* WEDNESDAY: the first paper once more */
  await day(lab, me, 9, 'Wednesday, week 2', false);
  await step('the first paper again', async () => { const r = await me.open(P.living); await me.pane('marking'); await me.press('Practise again', '#buddyFoot'); await lab.wait(800); return { r, s: await seen(page, '.modalBack.open') }; });
  await step('a clean copy', async () => { if (page.asked.length) lab.note('asked', page.asked.splice(0)); const b = page.locator('.modalBack.open .btnPrimary:visible, .modalBack.open .btnDanger:visible').last(); if (await b.count()) await me.hit(b); await lab.wait(2000); return [await me.ink(), await page.evaluate(() => lessonView().page)]; });
  await step('all five, and marks', async () => { for (const q of P.living.qs) lab.fixed.add(P.living.name + '|' + q.n); await me.fold(); await me.tool('.toolBtn[data-tool="pen"]'); for (const n of [1, 2, 3, 4, 5]) await me.write(P.living, n, 44); await saved(lab, page); return me.mark(); });
  await step('home', async () => { await me.home(); return me.shelf(); });
  lab.note('BOOK', await db(lab, kid.uid));
  /* THURSDAY: Mum looks */
  await day(lab, me, 10, 'Thursday, week 2', true);
  await step('my progress', async () => { await me.hit('#progressBtn'); await lab.wait(1500); return (await seen(page, '#progressModal')).slice(0, 900); });
  await step('printed for the parent', () => printed(lab, page, () => me.hit('#progPrint'), 'A-progress-printed'), false);
  await step('and the mistakes as a sheet', async () => { await me.press('Done', '#progressModal'); await me.book(); lab.note(await seen(page, '#mistTools')); const b = btn(page, /Worksheet from/, '#mistTools'); return printed(lab, page, async () => { await me.hit(b); await lab.wait(900); const y = page.locator('.modalBack.open button:visible', { hasText: /Print/ }).first(); if (await y.count()) { await lab.shot(page, 'A-mist-print-ask'); await me.hit(y); } }, 'A-mistakes-printed'); });
  await step('collection', async () => { await me.home(); await me.press('My collection', '#adventureHome'); await lab.wait(1000); const s = (await seen(page, '.adv-dialog,[class*=adv-][role=dialog]')).slice(0, 600); await lab.shot(page, 'A-collection'); await shut(me); return s; });
  await step('signs out', async () => { await me.header('#signOutBtn'); const t = await wait(lab, page, () => !currentUser); await lab.wait(800); return t; });
  lab.note('BOOK', await db(lab, kid.uid)); lab.note('PAPERS', await papers(lab, kid.uid)); end(lab, page, 'Aisyah'); lab.ok('no step got stuck', !me.d.bad, me.d.bad + ' steps');
}
aisyahTwoWeeks.limit = 480000;
