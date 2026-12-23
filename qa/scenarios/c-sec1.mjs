/* Wei Jie, Secondary 1: a laptop at the desk, a phone on the bus, both left signed in. Two ordinary weeks. Made-up. */
import { P, brain, classPaper, person, day, league, shut, printed, stroke, db, papers, seen, btn, wait, ready, lock, game, saved, end, clock, tape, pdfOf } from '../r6-kit.mjs';
export async function weiJieTwoWeeks(lab) {
  brain(lab, P.alg1); game(lab); await classPaper(lab, P.alg1);
  const kid = await lab.student({ name: 'Lim Wei Jie', level: 'S1', subject: 'both' });
  const open = async (size, touch) => { const p = await lab.page({ user: kid, size, touch, init: clock + (touch ? tape : tape.replace(/Object\.defineProperty\(navigator, 'maxTouchPoints'[^;]*;/, '')) }); p.setDefaultTimeout(7000); p.asked = []; p.on('dialog', d => { p.asked.push(d.type() + ': ' + d.message()); d.accept().catch(() => {}); }); p.wifi = true; await p.route(/127\.0\.0\.1:(8080|9199)\//, async r => { if (!p.wifi) return r.abort('connectionfailed').catch(() => {}); await lab.wait(60); return r.fallback().catch(() => {}); }); return p; };
  const L = await open([1366, 650], false), lap = person(lab, L, 'L', 'mouse'), F = await open([390, 664], true), pho = person(lab, F, 'F', 'touch');
  const both = async (n, name, reload) => { await F.evaluate(d => __day(d), n); await day(lab, lap, n, name, reload); };
  const look = async (me, n) => { lab.shift = n * 864e5; await lock(lab, me.page, 1000); await lab.wait(2500); };
  /* MONDAY, laptop */
  await lap.step('home', async () => { await lab.wait(1200); return seen(L, '#homeSignedIn'); });
  await lap.step('starts the paper', () => lap.open(P.alg1));
  await lap.step('types page 1', async () => [await lap.typeIn(P.alg1, 1, '2a + 7b'), await lap.typeIn(P.alg1, 2, '8x - 3'), await lap.typeIn(P.alg1, 3, '5x = 25\nx = 5')]);
  await lap.step('hint on Q2', () => lap.hint(P.alg1, 2));
  await lap.step('stuck', () => lap.stuck());
  await lap.step('asks with the keyboard', async () => { lab.askReply = 'When you expand, everything inside the bracket is multiplied by the number in front. What is 4 times −3?'; await lap.pane('chat'); await L.fill('#chatInput', 'why is it not 8x - 3'); await L.keyboard.press('Enter'); await lab.wait(300); await lab.until(L, () => !aiBusy, null, 20000); await lab.wait(400); return seen(L, '#chatThread'); });
  await lap.step('page 2', async () => [await lap.typeIn(P.alg1, 4, '-18'), await lap.typeIn(P.alg1, 5, '3(2xy + 3x)'), await lap.typeIn(P.alg1, 6, 'x = 36')]);
  await lap.step('marks', async () => { await L.keyboard.press('Escape'); await saved(lab, L); return lap.mark(); });
  await lap.step('reads the marks', async () => { await L.evaluate(() => document.querySelector('#markList')?.scrollIntoView()); await lab.wait(400); return (await seen(L, '#markList')).slice(0, 700); });
  /* TUESDAY, the bus: the phone was open since yesterday */
  await both(1, 'Tuesday', false);
  await pho.step('the phone on the bus', async () => { await look(pho, 1); await F.evaluate(() => scrollTo(0, 0)); return { s: await pho.shelf(), a: (await seen(F, '#adventureHome')).slice(0, 300) }; });
  await pho.step('mistakes on the phone', () => pho.book());
  await pho.step('practises, stops after two', async () => { await pho.press(/Practise all/, '#mistTools'); await lab.wait(700); return pho.practise((q, i) => i === 1, 12, 2); });
  await pho.step('home on the phone', async () => { await pho.home(); return pho.shelf(); });
  await lap.step('the laptop that evening: the paper is still open', async () => { await lock(lab, L, 1000); await lab.wait(1500); return [await L.evaluate(() => [view, docName]), await seen(L, '#buddyFoot')]; });
  await lap.step('the book on the laptop', async () => { await lap.home(); return lap.book(); });
  await lap.step('practises the rest with the keyboard', async () => { await lap.press(/Practise all/, '#mistTools'); await lab.wait(700); return lap.practise(() => false); });
  lab.note('BOOK', await db(lab, kid.uid));
  /* WEDNESDAY: his own corrections, from the phone; finished on the laptop */
  await both(2, 'Wednesday', true);
  await pho.step('uploads on the phone', async () => { await look(pho, 2); if (await F.evaluate(() => view) !== 'home') await pho.home(); return pho.upload(P.own1, 'Integers corrections'); });
  await pho.step('types on the phone', async () => { const r = await pho.typeIn(P.own1, 1, '10'); await F.keyboard.press('Escape'); await saved(lab, F); return r; });
  await pho.step('hint on the phone', () => pho.hint(P.own1, 1));
  await pho.step('the page again', async () => { await pho.fold(); await lab.wait(600); return seen(F, '#saveBtn'); });
  await lap.step('the laptop has it', async () => { await lab.wait(9000); await lock(lab, L, 800); await lab.wait(2500); const s = await lap.shelf(); const r = await lap.open(P.own1); return { s, r, t: await L.evaluate(() => annotations.filter(a => a.type === 'text').map(a => a.text)) }; });
  await lap.step('finishes and marks', async () => { const r = await lap.typeIn(P.own1, 2, '-5, -3, 0, 2'); await L.keyboard.press('Escape'); await saved(lab, L); return { r, m: await lap.mark() }; });
  await pho.step('the phone, same paper still open', async () => { await look(pho, 2); return { t: await F.evaluate(() => [view, annotations.length, marking.items.length]), m: (await pho.pane('marking'), await seen(F, '#pane-marking')).slice(0, 400) }; });
  /* THURSDAY: science set; wifi */
  await classPaper(lab, P.sci1);
  await both(3, 'Thursday', false);
  await lap.step('starts science', async () => { if (await L.evaluate(() => view) !== 'home') await lap.home(); return { s: await lap.shelf(), r: await lap.open(P.sci1) }; });
  await lap.step('types, wifi off a while, marks when it is back', async () => { await lap.typeIn(P.sci1, 1, '3'); L.wifi = false; const r = await lap.typeIn(P.sci1, 2, 'No, it is heavier'); await L.keyboard.press('Escape'); await lab.wait(3000); const a = await seen(L, '#saveBtn'); L.wifi = true; await L.evaluate(() => window.dispatchEvent(new Event('online'))); await saved(lab, L); return { r, a, m: await lap.mark() }; });
  await lap.step('next: hint after the marks', () => lap.hint(P.sci1, 2));
  await lap.step('the report', async () => { await lap.pane('marking'); await lap.press('My report', '#pane-marking'); await lab.wait(800); const s = (await seen(L, '#reportModal')).slice(0, 700); await lap.press('Copy', '#reportModal').catch(e => lab.note('copy', e.message.slice(0, 100))); await lab.wait(400); const t = await seen(L, '#toast.show'); return { s, t }; });
  await lap.step('home', async () => { await lap.press('Done', '#reportModal'); await lap.home(); return lap.shelf(); });
  lab.note('BOOK', await db(lab, kid.uid)); lab.note('PAPERS', await papers(lab, kid.uid)); end(lab, L, 'laptop week 1'); end(lab, F, 'phone week 1');
  /* WEEK 2, MONDAY: whiteboard on both */
  await both(7, 'Monday, week 2', true);
  await lap.step('a mistake to the whiteboard', async () => { await lap.book(); const b = page_(L).locator('#mistList .mistCard button', { hasText: /whiteboard/i }).first(); if (!await b.count()) return 'buttons ' + await seen(L, '#mistList .mistCard:first-child button'); await lap.hit(b); await lab.wait(900); const s = await seen(L, '.modalBack.open'); await lap.press('Put it there and open it', '.modalBack.open'); await lab.wait(2500); return [s, (await seen(L, '#wbEditor')).slice(0, 300)]; });
  await lap.step('writes on it with the mouse', async () => { const b = await L.locator('.wbStage').boundingBox(); await L.mouse.move(b.x + 300, b.y + 420); await L.mouse.down(); await L.mouse.move(b.x + 460, b.y + 440, { steps: 8 }); await L.mouse.up(); await lab.wait(3000); return [await L.evaluate(() => wb.inst.board().strokes.length), await seen(L, '.wbSaveState')]; });
  await pho.step('the same board on the phone', async () => { await look(pho, 7); if (await F.evaluate(() => view) !== 'home') await pho.home(); await pho.hit('#boardBtn'); await lab.wait(1800); const s = await seen(F, '#wbList'); await pho.press('Open', '#wbList'); await lab.wait(2500); await lab.shot(F, 'F-board'); const n = await F.evaluate(() => [wb.inst.board().strokes.length, wb.inst.board().items.length]); await pho.hit('#wbCloseBtn'); await lab.wait(1000); await pho.home(); return [s, n]; });
  await lap.step('back home from the board', async () => { await lap.hit('#wbCloseBtn'); await lab.wait(1000); return lap.home(); });
  /* WEDNESDAY: quick practice on the phone, sideways; again on the laptop */
  await both(9, 'Wednesday, week 2', false);
  await pho.step('quick practice', async () => { await look(pho, 9); await pho.hit('#quickPracBtn'); await lab.wait(1800); const s = await seen(F, '#qpModal'); await pho.hit('#qpFoot .btnPrimary'); await lab.wait(900); return { s, r: await pho.practise(() => false) }; });
  await lap.step('corrects the algebra and marks again', async () => { await lap.open(P.alg1); lab.fixed.add(P.alg1.name + '|2'); lab.fixed.add(P.alg1.name + '|4'); await lap.typeIn(P.alg1, 2, '8x - 12', 70); await L.keyboard.press('Escape'); await saved(lab, L); return lap.mark('Remark'); });
  await lap.step('home', async () => { await lap.home(); return lap.shelf(); });
  /* FRIDAY: progress, on both */
  await both(11, 'Friday, week 2', false);
  await lap.step('my progress', async () => { await lap.hit('#progressBtn'); await lab.wait(1500); return (await seen(L, '#progressModal')).slice(0, 900); });
  await lap.step('printed', () => printed(lab, L, () => lap.hit('#progPrint'), 'L-progress-printed'), false);
  await pho.step('my progress on the phone', async () => { await look(pho, 11); await L.evaluate(() => 0); await pho.hit('#progressBtn'); await lab.wait(2000); const s = (await seen(F, '#progressModal')).slice(0, 700); await lab.shot(F, 'F-progress'); await pho.press('Done', '#progressModal'); return s; });
  await pho.step('the league on the phone', async () => { const s = await league(lab, pho); await lab.shot(F, 'F-league'); await shut(pho); return s; });
  await lap.step('signs out on the laptop', async () => { await lap.press('Done', '#progressModal'); await lap.header('#signOutBtn'); const t = await wait(lab, L, () => !currentUser); await lab.wait(700); return t; });
  lab.note('BOOK', await db(lab, kid.uid)); lab.note('PAPERS', await papers(lab, kid.uid)); end(lab, L, 'laptop'); end(lab, F, 'phone'); lab.ok('no step got stuck', !lap.d.bad && !pho.d.bad, [lap.d.bad, pho.d.bad]);
}
const page_ = p => p;
weiJieTwoWeeks.limit = 480000;
