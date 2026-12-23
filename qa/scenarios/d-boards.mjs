/* Whiteboards used a second time, and on the other device. Can the child SEE what was just put there? */
import { P, brain, person, ipad, seen, game, end, tape, clock, wait } from '../r6-kit.mjs';
import { mistake } from '../practice-help.mjs';
const book = (lab, uid) => Promise.all(P.living.qs.slice(0, 3).map((q, i) => mistake(lab, uid, { id: 'm' + q.n, number: q.n, ago: i, subject: 'science', level: 'P3', docName: 'P3 Science Living Things', question: q.q, answer: q.a, studentAnswer: q.w, topic: q.t })));
/* How much of each thing on the board is on the screen, in percent. */
const shown = page => page.evaluate(() => { const s = document.querySelector('.wbStage').getBoundingClientRect(), v = wb.inst.board().view; return wb.inst.board().items.map(it => { const n = document.querySelector('.wbStage [data-id="' + it.id + '"]'), r = n ? n.getBoundingClientRect() : { left: s.left + it.x * v.z + v.x, top: s.top + it.y * v.z + v.y, right: s.left + (it.x + it.w) * v.z + v.x, bottom: s.top + (it.y + it.h) * v.z + v.y }; const w = Math.max(0, Math.min(r.right, s.right) - Math.max(r.left, s.left)), h = Math.max(0, Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top)); return (it.n || it.number || it.from || it.t) + ':' + Math.round(100 * w * h / ((r.right - r.left) * (r.bottom - r.top))); }); });
const put = async (lab, me, words) => { const page = me.page; if (await page.evaluate(() => view) !== 'mistake') await me.book(); const c = page.locator('#mistList .mistCard', { hasText: words }).first(); await me.hit(c.locator('button', { hasText: /whiteboard/i }).first()); await lab.wait(800); const s = await seen(page, '#wbTargetList'); await me.press('Put it there and open it', '#wbTargetModal'); await lab.until(page, () => wb.rec && document.getElementById('wbEditor').classList.contains('open')); await lab.wait(1500); return s; };
const second = (name, open) => async lab => {
  brain(lab, P.living); game(lab); const kid = await lab.student({ name: 'Aisyah Rahim', level: 'P3', subject: 'science' }); await book(lab, kid.uid);
  const page = await open(lab, kid), me = person(lab, page, name, name === 'laptop' ? 'mouse' : 'touch'); await lab.wait(800);
  lab.note(await put(lab, me, 'living thing')); let v = await shown(page); lab.note('the first', v); await lab.shot(page, name + '-one'); lab.ok(name + ': the first question is on the screen', +v[0].split(':')[1] > 90, v);
  await me.hit('#wbCloseBtn'); await lab.wait(1500); lab.note(await put(lab, me, 'scales')); v = await shown(page); lab.note('the second', v, await seen(page, '#toast.show')); await lab.shot(page, name + '-two'); lab.ok(name + ': the second question, just put there, is on the screen', +v[1].split(':')[1] > 90, v);
  await me.hit('#wbCloseBtn'); await lab.wait(1500); await put(lab, me, 'feathers'); v = await shown(page); lab.note('the third', v); await lab.shot(page, name + '-three'); lab.ok(name + ': and the third', +v[2].split(':')[1] > 90, v); end(lab, page, name);
};
const phone = (lab, user) => lab.page({ user, size: [390, 664], touch: true, init: clock }).then(p => { p.asked = []; return p; });
const laptop = (lab, user) => lab.page({ user, size: [1366, 650], init: clock }).then(p => { p.asked = []; return p; });
export const theNextQuestionOnTheSameBoardOnAnIpad = second('ipad', (lab, u) => ipad(lab, u));
export const theNextQuestionOnTheSameBoardOnAPhone = second('phone', phone);
export const theNextQuestionOnTheSameBoardOnALaptop = second('laptop', laptop);
/* The same board on the phone: what was in the middle of the laptop. */
export async function theLaptopsBoardOnThePhone(lab) {
  brain(lab, P.living); game(lab); const kid = await lab.student({ name: 'Lim Wei Jie', level: 'P3', subject: 'science' }); await book(lab, kid.uid); const L = await laptop(lab, kid), me = person(lab, L, 'lap', 'mouse'); await lab.wait(800); await put(lab, me, 'living thing');
  const b = await L.locator('.wbStage').boundingBox(); await L.mouse.move(b.x + 300, b.y + 420); await L.mouse.down(); await L.mouse.move(b.x + 460, b.y + 440, { steps: 8 }); await L.mouse.up(); await lab.wait(2500); await lab.shot(L, 'board-laptop'); lab.note('laptop', await shown(L)); await me.hit('#wbCloseBtn'); await lab.wait(1500);
  const F = await phone(lab, kid), f = person(lab, F, 'pho', 'touch'); await f.hit('#boardBtn'); await lab.wait(1500); await f.press('Open', '#wbList'); await lab.until(F, () => wb.rec); await lab.wait(1500); const v = await shown(F); await lab.shot(F, 'board-phone'); lab.ok('the question is to be seen on the phone', +v[0].split(':')[1] > 40, v); end(lab, F, 'phone');
}
/* Both beside each other: the paper is sent from the phone, the laptop is on the home screen and has the focus. */
export async function fromThePhoneToTheLaptopBesideIt(lab) {
  brain(lab, P.own1); game(lab); const kid = await lab.student({ name: 'Lim Wei Jie', level: 'S1', subject: 'both' }); const L = await laptop(lab, kid), F = await phone(lab, kid), f = person(lab, F, 'pho', 'touch'); await lab.wait(500);
  await f.upload(P.own1, 'Integers corrections'); const t = Date.now(), there = () => L.evaluate(() => [...document.querySelectorAll('#wsList .wsCard h3')].some(h => h.textContent.includes('Integers')));
  await L.bringToFront(); for (let i = 0; i < 8; i++) { await lab.wait(9000); await L.mouse.move(300 + i * 40, 300); await L.mouse.wheel(0, i % 2 ? -400 : 400); await L.mouse.click(60, 400); if (await there()) break; }
  lab.ok('the paper sent from the phone turns up on the laptop within a minute and a bit', await there(), Math.round((Date.now() - t) / 1000) + ' s later: ' + await seen(L, '#wsList')); await lab.shot(L, 'beside');
  await L.evaluate(() => window.dispatchEvent(new Event('focus'))); await lab.wait(2500); lab.note('after leaving the window and coming back:', await there()); end(lab, L, 'laptop');
}
