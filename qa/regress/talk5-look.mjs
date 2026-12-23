/* The live lesson, round 5: what the tutor points at can be seen, and the page keeps its room. */
import { ask, reply, noErrors } from '../live-help.mjs';
import { lesson, reading, seen, PENS } from '../talk-help.mjs';
const LOOK = '[[focus p1 | 2 | ' + PENS + ']] Suppose the files cost the same as the pens. What would change in the bill?';

export async function theLineItPointsAt(lab) {
  for (const [release, size] of [['classic', 'laptop'], ['published', 'ipad'], ['classic', 'phone']]) {
    const { page } = await lesson(lab, 'tall', { release, size, extra: { touch: size !== 'laptop' } }), tag = release + ' ' + size; if (size === 'phone') await page.click('#buddyClose');
    await page.evaluate(() => { mthPref.on = false; }); await reading(page); await lab.wait(300); reply(lab, LOOK); await ask(lab, page, ' How do I start question 2'); await lab.until(page, () => !!document.querySelector('g[data-focus]')); await lab.wait(300); let s = await seen(page); lab.ok(tag + ': the words it says are highlighted can be seen', s.ok, s);
    await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 1e6; }); await lab.wait(200); await page.locator('.focusShow').first().click(); lab.ok(tag + ': “Show page” brings them from anywhere', await (async () => { for (let i = 0; i < 30; i++) { s = await seen(page); if (s.ok) return true; await lab.wait(100); } return false; })(), s); noErrors(lab, page); await page.context().close();
  }
}
/* The page is never moved under a pen that is down. */
export async function neverUnderThePen(lab) {
  const { page } = await lesson(lab, 'tall'); await page.evaluate(() => { mthPref.on = false; }); await reading(page); await lab.wait(300); reply(lab, LOOK); await ask(lab, page, ' How do I start question 2'); await lab.until(page, () => !!document.querySelector('g[data-focus]')); await lab.wait(200);
  const moved = await page.evaluate(async () => { const a = document.getElementById('viewerArea'), two = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))); a.scrollTop += 60; const was = a.scrollTop, d = drawing; drawing = { page: 1 }; tutorWorkLook(false); await two(); const held = a.scrollTop === was; drawing = d; tutorWorkLook(false); await two(); return [held, a.scrollTop < was]; }); lab.ok('a pen that is down holds the page', moved[0], moved); lab.ok('…and once it is up the line is brought back', moved[1], moved); noErrors(lab, page);
}
/* An upright iPad with the lesson, its card, its subtitles and the maths box: at least a third of the screen is paper. */
export async function roomToWrite(lab) {
  for (const release of ['classic', 'published']) {
    const { page } = await lesson(lab, 'tall', { release, size: 'ipad', extra: { touch: true } }), orb = () => { const n = document.getElementById('liveOrb').getBoundingClientRect(); return !document.body.classList.contains('padDock') && n.height > 10; }; lab.ok(release + ': (the whole panel, with no box)', await page.evaluate(orb)); reply(lab, LOOK); await ask(lab, page, ' How do I start question 2'); lab.ok(release + ': (the box opens)', await lab.until(page, () => mthPad.open, null, 4000)); await lab.voice.say(' Suppose the files cost the same as the pens.'); await lab.wait(400);
    const r = await page.evaluate(() => { const v = document.getElementById('viewerArea'), over = (id, x) => { const n = document.getElementById(id), b = n.getBoundingClientRect(), h = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2); return b.width > 0 && !!h && n.contains(h); }; let k = 0, n = 0; for (let y = 4; y < innerHeight; y += 10) for (let x = 6; x < innerWidth; x += 12) { n++; const h = document.elementFromPoint(x, y); if (h && v.contains(h)) k++; } return { paper: Math.round(100 * k / n), can: ['liveMuteBtn', 'liveEndBtn', 'liveStatus', 'buddyClose'].filter(i => !over(i)), clear: document.getElementById('mthPad').getBoundingClientRect().bottom <= document.getElementById('buddy').getBoundingClientRect().top }; });
    lab.note(release, r); lab.ok(release + ': a third of the screen is paper', r.paper >= 33, r); lab.ok(release + ': Mute, End, ✕ and the status are there to press and read', !r.can.length, r); lab.ok(release + ': the box stands clear of the panel', r.clear, r);
    await lab.shot(page, 'room-' + release); await page.locator('#mthPad .mthClose').click(); lab.ok(release + ': the panel is itself again when the box is closed', await lab.until(page, orb, null, 3000)); noErrors(lab, page); await page.context().close();
  }
}
export async function chineseWords(lab) {
  const { page } = await lesson(lab, 'chinese', { size: 'ipad' }); reply(lab, '[[focus p1 | 第1题 | 每天早上]] [[work p1 200,120 | 坚持 = 一直做下去，不放弃 | 坚强 = ?]] 先看看句子里的每天。哪一个词表示一直做下去？'); await ask(lab, page, ' 第一题我不会'); await lab.until(page, () => !!document.querySelector('g[data-focus]'), null, 4000);
  const out = await page.evaluate(() => { const g = document.querySelector('g[data-work]'), b = g.querySelector('rect').getBoundingClientRect(); return [...g.querySelectorAll('text')].map(t => Math.round(t.getBoundingClientRect().right - b.right)); }); lab.ok('the words stay inside their box', out.every(x => x <= 1), out); const s = await seen(page); lab.ok('four Chinese characters are found and highlighted', s.ok, s); lab.ok('第一题 is question 1', await page.evaluate(() => liveTutor.about === '1')); noErrors(lab, page);
}
/* A keyword check that is done does not stand over the next question; one that is not done stays. */
export async function theFinishedCheck(lab) {
  const old = lab.ai.chat; lab.ai.chat = (b, e) => /ONE short fill/.test(String(b.messages[0].content)) ? JSON.stringify({ concept: 'Water changes state.', sentence: 'The puddle dries because water [1].', blanks: [{ n: 1, answer: 'evaporates', alt: [], clue: 'gas' }], praise: 'Well done!' }) : old(b, e);
  const { page } = await lesson(lab, 'science', { size: 'laptop' }); reply(lab, 'What does water gain from the sun, and what does it turn into?'); await ask(lab, page, ' why does the puddle dry'); await lab.voice.say(' What does water gain from the sun?'); await lab.until(page, () => kwQuiz.open, null, 7000); reply(lab, 'The water did not come out of the can. What is in the air around it?');
  await ask(lab, page, ' now question three'); lab.ok('a check that is not done stays', await page.evaluate(() => kwQuiz.open)); await page.fill('#kwQuiz .kwqBlank', 'evaporates'); await page.keyboard.press('Enter'); lab.ok('(it is done)', await lab.until(page, () => kwQuiz.solved));
  await lab.voice.say(' What is in the air?'); await ask(lab, page, ' what does that word in the box mean'); lab.ok('…it stays while its word is asked about', await page.evaluate(() => kwQuiz.open)); await lab.voice.say(' What is in the air?'); await ask(lab, page, ' now question two'); lab.ok('…and is gone for the next question', await page.evaluate(() => !kwQuiz.open)); noErrors(lab, page);
}
theLineItPointsAt.limit = roomToWrite.limit = 120000;
