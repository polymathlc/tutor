/* Proofs of what the diaries showed. */
import { P, brain, person, ipad, seen, game, end, clock, wait, saved, drag, classPaper } from '../r6-kit.mjs';
import { mistake } from '../practice-help.mjs';
const open = async (lab, user, size, touch) => { const p = await lab.page({ user, size, touch, init: clock }); p.asked = []; p.on('dialog', d => d.accept().catch(() => {})); return p; };
/* The brother has just practised; his sister takes over at once. */
export async function thePrizeIsHisNotHers(lab) {
  brain(lab, P.area4); game(lab); const N = 'Nadia Rahman', I = 'Irfan Rahman', kid = await lab.student({ name: I, students: [{ name: I, level: 'P4', subject: 'math' }, { name: N, level: 'P6', subject: 'math' }] });
  const add = (p, child, n) => { const q = p.qs.find(x => x.n === n); return mistake(lab, kid.uid, { id: child[0] + n, number: n, child, level: p.level, subject: 'math', docId: 'x' + p.level, docName: p.name, question: q.q, answer: q.a, studentAnswer: q.w, topic: q.t }); }; await add(P.area4, I, '1'); await add(P.ratio6, N, '3');
  const page = await ipad(lab, kid, { size: [1180, 820] }), me = person(lab, page, 'S', 'pen'); await lab.wait(1500); const card = () => page.evaluate(() => { const n = document.querySelector('.adv-celebration'); return n ? n.innerText.replace(/\s+/g, ' ') : ''; });
  await me.book(); await me.press(/Practise all/, '#mistTools'); await lab.wait(600); lab.note(await me.practise()); await lab.until(page, () => document.querySelector('.adv-celebration'), null, 12000); const his = await card(); lab.note('his prize: ' + his); lab.ok('(he is given a prize)', /XP/.test(his));
  await me.home(); await me.hit('#whoSwitch'); await lab.wait(700); lab.ok('(it is her turn)', (await seen(page, '#whoSwitch')).includes(N)); const hers = await card(); await lab.shot(page, 'prize-on-her-page'); lab.ok('his prize is not on her page', !hers, hers);
  await me.book(); await me.press(/Practise all/, '#mistTools'); await lab.wait(500); await me.practise(); await lab.until(page, () => document.querySelector('.adv-celebration'), null, 12000); await lab.wait(300); const sum = await card(); await lab.shot(page, 'prize-hers'); lab.ok('her own prize is hers alone', (sum.match(/Comeback kid/g) || []).length < 2, sum); end(lab, page, 'S');
}
/* Marked on the laptop; the phone still has the paper open. */
export async function markedOnTheLaptopSeenOnThePhone(lab) {
  brain(lab, P.own1); game(lab); const kid = await lab.student({ name: 'Lim Wei Jie', level: 'S1' }), F = await open(lab, kid, [390, 664], true), f = person(lab, F, 'M', 'touch'); await f.upload(P.own1, 'Integers corrections'); await f.typeIn(P.own1, 1, '10'); await F.keyboard.press('Escape'); await saved(lab, F);
  const L = await open(lab, kid, [1366, 650]), l = person(lab, L, 'N', 'mouse'); await lab.wait(800); await l.open(P.own1); await l.typeIn(P.own1, 2, '-5, -3, 0, 2'); await L.keyboard.press('Escape'); await l.mark(); await saved(lab, L); await lab.wait(1500);
  await F.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await lab.wait(3000); await f.pane('marking'); await lab.wait(300); const n = await F.evaluate(() => [annotations.length, marking.items.length]); await lab.shot(F, 'phone-marks'); lab.ok('the phone has the marks as well', n[0] === 2 && n[1] === 2, [n, (await seen(F, '#pane-marking')).slice(0, 200)]); end(lab, F, 'phone'); end(lab, L, 'laptop');
}
/* A second cutting of a worksheet, put on the board of the first. */
export async function theSecondCuttingOnTheSameBoard(lab) {
  brain(lab, P.ratio6); game(lab); await classPaper(lab, P.ratio6); const kid = await lab.student({ name: 'Nadia Rahman', level: 'P6' }), page = await ipad(lab, kid), me = person(lab, page, 'C', 'pen'); await lab.wait(800); await me.open(P.ratio6);
  for (const n of ['1', '2', '3']) { await me.tool('#wsBoardBtn'); await lab.wait(400); const a = await me.at(P.ratio6, n); await drag(page, 'pen', a.n, [[45, a.y - 16], [545, a.y + 70]]); await lab.until(page, () => document.getElementById('wbTargetModal').classList.contains('open')); await lab.wait(400); await me.press('Put it there and open it', '#wbTargetModal'); await lab.until(page, () => wb.rec && document.getElementById('wbEditor').classList.contains('open')); await lab.wait(1800);
    const v = await page.evaluate(() => { const s = document.querySelector('.wbStage').getBoundingClientRect(), b = wb.inst.board(), v = b.view; return b.items.map(it => { const w = Math.min(s.width, it.x * v.z + v.x + it.w * v.z) - Math.max(0, it.x * v.z + v.x), h = Math.min(s.height, it.y * v.z + v.y + it.h * v.z) - Math.max(0, it.y * v.z + v.y); return Math.round(100 * Math.max(0, w) * Math.max(0, h) / (it.w * it.h * v.z * v.z)); }); }); await lab.shot(page, 'cut-' + n); lab.ok('cutting ' + n + ' is on the screen', v.at(-1) > 90, v); await me.hit('#wbPaperBtn'); await lab.until(page, () => view === 'ws' && pages.length); await lab.wait(1500); } end(lab, page, 'C');
}
/* A whole evening on a phone alone, held upright and then sideways, a finger. */
export async function anEveningOnThePhone(lab) {
  brain(lab, P.alg1); game(lab); await classPaper(lab, P.alg1); const kid = await lab.student({ name: 'Lim Wei Jie', level: 'S1', subject: 'math' }), page = await ipad(lab, kid, { size: [390, 664] }), me = person(lab, page, 'E', 'touch'), { step } = me;
  await lab.wait(800); await step('starts', () => me.open(P.alg1));
  await step('a finger', async () => { const a = await me.at(P.alg1, 1); await drag(page, 'touch', 1, [[90, a.y + 40], [120, a.y + 30]]); await lab.wait(500); const b = page.locator('#fingerWriteBtn'), s = await b.isVisible(); await lab.shot(page, 'E-finger'); if (s) await me.hit(b); await me.write(P.alg1, 1); await me.write(P.alg1, 2); return [s, await me.ink()]; });
  await step('hint', () => me.hint(P.alg1, 2)); await step('stuck', () => me.stuck());
  await step('back to the page, writes', async () => { const c = page.locator('#mthPad .mthClose'); if (await c.isVisible().catch(() => 0)) await me.hit(c); await me.fold(); await lab.wait(400); await me.write(P.alg1, 3); await me.write(P.alg1, 4); return me.ink(); });
  await step('sideways', async () => { await page.setViewportSize({ width: 750, height: 330 }); await lab.wait(900); await me.write(P.alg1, 5); return page.evaluate(() => [lessonView().page, annotations.length]); });
  await step('upright, last one', async () => { await page.setViewportSize({ width: 390, height: 664 }); await lab.wait(900); await me.write(P.alg1, 6); await saved(lab, page); return me.ink(); });
  await step('asks', () => me.ask('is q4 right')); await step('marks', () => me.mark());
  await step('show me on the page', async () => { const b = page.locator('#markList button:visible', { hasText: 'Show me on the page' }); await me.hit(b.nth(1)); await lab.wait(1500); });
  await step('report', async () => { await me.pane('marking'); await me.press('My report', '#pane-marking'); await lab.wait(800); return (await seen(page, '#reportModal')).slice(0, 300); });
  await step('home', async () => { await me.press('Done', '#reportModal'); return me.home(); });
  await step('quick practice', async () => { await me.hit('#quickPracBtn'); await lab.wait(1800); await me.hit('#qpFoot .btnPrimary'); await lab.wait(800); return me.practise((q, i) => i === 1); });
  await step('league', async () => { await me.header('#adventureNav').catch(() => me.press('My collection', '#adventureHome')); await lab.wait(1000); await lab.shot(page, 'E-coll'); await me.hit(page.locator('.adv-close:visible')); });
  end(lab, page, 'E'); lab.ok('no step got stuck', !me.d.bad, me.d.bad);
}
for (const f of [thePrizeIsHisNotHers, markedOnTheLaptopSeenOnThePhone, theSecondCuttingOnTheSameBoard, anEveningOnThePhone]) f.limit = 220000;
