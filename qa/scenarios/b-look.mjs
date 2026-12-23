/* "Look here": can she see what it points at? And the boxes that stand over the page. */
import { begin, ask, go, noErrors, reply, status } from '../live-help.mjs';
import { sheet, teacherAi } from '../r5-talk-kit.mjs';
/* Is the highlighted line really on the screen, with nothing over it? */
const seen = page => page.evaluate(() => { const g = document.querySelector('g[data-focus] rect'); if (!g) return { seen: false, why: 'nothing is highlighted', card: document.getElementById('tutorFocus').innerText.replace(/\s+/g, ' ') }; const r = g.getBoundingClientRect(), v = document.getElementById('viewerArea').getBoundingClientRect(); let ok = 0, n = 0; const over = {}; for (let i = 1; i < 10; i++) { n++; const X = r.left + r.width * i / 10, Y = (r.top + r.bottom) / 2, h = document.elementFromPoint(X, Y); if (Y < v.top) over['above the page'] = 1; else if (h && document.getElementById('viewerArea').contains(h)) ok++; else over[h ? h.closest('[id]')?.id : 'off'] = 1; } return { seen: ok >= n * 0.6, share: ok + '/' + n, over: Object.keys(over), line: [Math.round(r.top), Math.round(r.bottom)], page: Math.round(v.top), says: document.getElementById('tutorFocus').innerText.replace(/\s+/g, ' ').slice(0, 120) }; });
export async function lookHere(lab) {
  for (const [release, size] of [['classic', 'laptop'], ['classic', 'ipad'], ['classic', 'ipadWide'], ['published', 'ipad'], ['classic', 'phone']]) {
    const kid = await lab.student({ level: 'P5' }), id = await sheet(lab, kid, 'tall'), { page } = await begin(lab, { release, size, user: kid, id, extra: { touch: size !== 'laptop' } }), tag = release + ' ' + size;
    if (size === 'phone') await page.click('#buddyClose');
    // Question 2, a little way down from the top of what she sees: where a child puts the question she is reading.
    await page.evaluate(() => { const s = pages[0].svg.getBoundingClientRect(), a = document.getElementById('viewerArea'); a.scrollTop += s.top + s.height * 0.27 - a.getBoundingClientRect().top - 60; }); await lab.wait(400); await page.evaluate(() => { mthPref.on = false; });
    reply(lab, '[[focus p1 | 2 | Mrs Lim bought 6 pens and 4 files for $26]] Suppose the files cost the same as the pens. What would change in the bill?'); await lab.shot(page, 'look-' + tag.replace(' ', '-') + '-0before'); await ask(lab, page, ' How do I start question 2'); await lab.wait(700); let s = await seen(page); await lab.shot(page, 'look-' + tag.replace(' ', '-') + '-1');
    lab.ok(tag + ': the words it says are highlighted can be seen', s.seen, s); await page.locator('.focusShow').first().click(); await lab.wait(1500); s = await seen(page); lab.ok(tag + ': …and after "Show page" they can', s.seen, s); await lab.shot(page, 'look-' + tag.replace(' ', '-') + '-2show'); noErrors(lab, page); await page.context().close();
  }
}
/* How much of the paper is left to see and write on, in an upright iPad's maths lesson. */
export async function roomLeft(lab) {
  for (const release of ['classic', 'published']) {
    const kid = await lab.student({ level: 'P5' }), id = await sheet(lab, kid, 'math'), { page } = await begin(lab, { release, size: 'ipad', user: kid, id, extra: { touch: true } });
    const share = () => page.evaluate(() => { const v = document.getElementById('viewerArea'); let k = 0, n = 0; for (let y = 4; y < innerHeight; y += 10) for (let x = 6; x < innerWidth; x += 12) { n++; const h = document.elementFromPoint(x, y); if (h && v.contains(h)) k++; } return Math.round(100 * k / n) + '% of the screen, ' + Math.round(v.getBoundingClientRect().height) + ' px'; });
    lab.note(release + ' iPad upright, lesson on: ' + await share()); reply(lab, '[[focus p1 | 2 | Ali has 3/4 as many stickers as Bala]] Bala has four equal units. How many stickers are in one unit, and which sum gives it?'); await ask(lab, page, ' How do I start question 2'); await lab.until(page, () => mthPad.open, null, 4000); await lab.voice.say(' Bala has four equal units. How many stickers are in one unit, and which sum gives it?'); await lab.wait(500); lab.note(release + ' …with its card, box and subtitles: ' + await share()); await page.locator('#mthPad .mthLine').click(); await lab.wait(300); lab.note('status', await status(page)); noErrors(lab, page); await page.context().close();
  }
}
/* Chinese: the tutor's note, and a short quotation. */
export async function chineseNote(lab) {
  const kid = await lab.student({ level: 'P5' }), id = await sheet(lab, kid, 'chinese'), { page } = await begin(lab, { user: kid, id, size: 'ipad' }); reply(lab, '[[focus p1 | 第1题 | 小明每天早上都]] [[work p1 800,120 | 坚持 = 一直做下去，不放弃 | 坚强 = ?]] 先看看句子里的每天。哪一个词表示一直做下去？'); await ask(lab, page, ' 第一题我不会'); await lab.wait(900);
  const r = await page.evaluate(() => { const g = document.querySelector('g[data-work]'), b = g.querySelector('rect').getBoundingClientRect(); return [...g.querySelectorAll('text')].map(t => Math.round(t.getBoundingClientRect().right - b.right)); }); lab.ok('the words stay inside their box', r.every(x => x <= 1), r); lab.ok('a short Chinese quotation is highlighted', (await seen(page)).seen, await seen(page)); await lab.shot(page, 'cn-note'); noErrors(lab, page);
}
lookHere.limit = 200000;

/* A keyword check that is finished stands over the page while the lesson goes on. */
export async function theFinishedBox(lab) {
  const kid = await lab.student({ level: 'P6' }), id = await sheet(lab, kid, 'science'), { page } = await begin(lab, { user: kid, id, size: 'laptop' }), old = lab.ai.chat; lab.ai.chat = (b, e) => /ONE short fill/.test(String(b.messages[0].content)) ? JSON.stringify({ concept: 'Water changes state.', sentence: 'The puddle dries because water [1].', blanks: [{ n: 1, answer: 'evaporates', alt: [], clue: 'gas' }], praise: 'Well done!' }) : old(b, e);
  reply(lab, 'What does water gain from the sun, and what does it turn into?'); await ask(lab, page, ' why does the puddle dry'); await lab.until(page, () => kwQuiz.open, null, 7000); await page.fill('#kwQuiz .kwqBlank', 'evaporates'); await page.keyboard.press('Enter'); await lab.wait(400); lab.ok('(the check is done)', await page.evaluate(() => kwQuiz.solved));
  reply(lab, '[[focus p1 | 3 | Water droplets formed on the outside of a cold can]] The water did not come out of the can. What is in the air around it?'); await ask(lab, page, ' now question three'); await lab.wait(1200); const s = await seen(page); lab.ok('the finished box does not stand on question 3', !(s.over || []).includes('kwQuiz') && !(await page.evaluate(() => kwQuiz.open)), s); await lab.shot(page, 'finished'); noErrors(lab, page);
}
/* The tutor writes its working just under the question. Are both to be seen? */
export async function theQuestionAndItsWorking(lab) {
  for (const [release, size] of [['classic', 'laptop'], ['classic', 'ipad'], ['published', 'ipadWide']]) {
    const kid = await lab.student({ level: 'P5' }), id = await sheet(lab, kid, 'tall'), { page } = await begin(lab, { release, size, user: kid, id, extra: { touch: size !== 'laptop' } });
    await page.evaluate(() => { const s = pages[0].svg.getBoundingClientRect(), a = document.getElementById('viewerArea'); a.scrollTop += s.top + s.height * 0.27 - a.getBoundingClientRect().top - 150; }); await lab.wait(400);
    reply(lab, '[[focus p1 | 2 | Mrs Lim bought 6 pens and 4 files for $26]] [[work p1 330,120 | 4 files = 4 pens + extra | 10 pens = $26 - extra | 1 pen = ?]] Suppose the files cost the same as the pens. What would change in the bill?'); await ask(lab, page, ' How do I start question 2'); await lab.voice.say(' Suppose the files cost the same as the pens. What would change in the bill?'); await lab.wait(900); const s = await seen(page), n = await page.evaluate(() => { const g = document.querySelector('g[data-work] rect'); if (!g) return 'no note'; const r = g.getBoundingClientRect(), h = document.elementFromPoint(r.left + 20, r.top + 12); return document.getElementById('viewerArea').contains(h) ? 'seen' : 'hidden by ' + (h?.closest('[id]')?.id); }); lab.ok(release + ' ' + size + ': the question and the working are both on the screen', s.seen && n === 'seen', [s, n]); await lab.shot(page, 'qw-' + size); noErrors(lab, page); await page.context().close();
  }
}
