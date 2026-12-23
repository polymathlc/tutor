/* The live lesson, round 6: the paper keeps still under a hand that writes, and what the child is asked about can be seen. */
import { ask, reply, noErrors } from '../live-help.mjs';
import { LINE } from '../voice-help.mjs';
import { free } from '../look-kit.mjs';
import { lesson, reading, seen, PENS } from '../talk-help.mjs';
const LOOK = '[[focus p1 | 2 | ' + PENS + ']] Suppose the files cost the same as the pens. What would change in the bill?';
const NOTE = '[[work p1 330,480 | 6 pens = 18 | 1 pen = 18 ÷ 6 | 1 pen = ?]] ';
const top = (P, n = 1) => P.evaluate(i => Math.round(pages[i - 1].svg.getBoundingClientRect().top), n);
// A point of the paper in the pen's hand, and one short stroke there.
const spot = (P, x, y, n = 1) => P.evaluate(([a, b, i]) => { setTool('pen'); const r = pages[i - 1].svg.getBoundingClientRect(), k = r.width / pages[i - 1].baseW; return [r.left + a * k, r.top + b * r.height]; }, [x, y, n]);
async function stroke(P, x, y) { await P.mouse.move(x, y); await P.mouse.down(); await P.mouse.move(x + 4, y + 8, { steps: 2 }); await P.mouse.up(); }

/* She asks and goes on writing, five strokes a second. "Look here" and a note go up: her line stays one line, and the words come back when she stops. */
export async function herLineStaysOneLine(lab) {
  for (const [release, size, text] of [['classic', 'ipad', LOOK], ['published', 'ipadWide', LOOK.replace(']] ', ']] ' + NOTE)]]) {
    const { page } = await lesson(lab, 'tall', { release, size, extra: { touch: true } }), tag = release + ' ' + size; if (size === 'ipadWide') await page.evaluate(() => { mthPref.on = false; });
    await reading(page, 0.27, 24); await lab.wait(300); reply(lab, text); const [x, y] = await spot(page, 70, 0.36), tops = [], t = Date.now(); let up = 0;
    lab.voice.ask(' So is that a good first step for question 2'); for (let i = 0; Date.now() - t < 7000 && (!up || Date.now() - up < 900); i++) { await stroke(page, x + i * 9, y); tops.push(await top(page)); await lab.wait(170); if (!up && await page.evaluate(() => !!document.querySelector('g[data-focus]'))) up = Date.now(); }
    lab.ok(tag + ': (the tutor points while she writes)', !!up); lab.ok(tag + ': the paper has not moved', Math.max(...tops) - Math.min(...tops) <= 1, tops); lab.ok(tag + ': …and when she stops, the words can be seen', await lab.until(page, () => { const r = document.querySelector('g[data-focus] rect'); return r && r.getBoundingClientRect().top >= document.getElementById('viewerArea').getBoundingClientRect().top; }, null, 5000), await seen(page)); noErrors(lab, page); await page.context().close();
  }
}
/* At the very end of a paper on an upright iPad: the box opens and the panel makes itself small, a card comes and goes. Safari scrolls by whole points, so a point or two over five changes is nothing. No lesson: Safari's engine has no microphone here. */
export async function theEndOfThePaper(lab) {
  for (const engine of ['chromium', 'webkit']) {
    const { page } = await lesson(lab, 'tall', { size: 'ipad', start: false, extra: { touch: true, engine } }); await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 1e6; }); await lab.wait(300);
    const [x, y] = await spot(page, 90, 0.93, 3); await stroke(page, x, y); const was = await top(page, 3), seenAt = {}; let i = 0;
    const step = async (name, fn) => { await stroke(page, x + ++i * 9, y); await page.evaluate(fn); await lab.wait(150); seenAt[name] = await top(page, 3); };
    await step('box', () => mthShow({ from: 'live', detail: 'live', question: 'q', context: '', ask: 'What would you write first?' })); lab.ok(engine + ': (the panel is small beside the box)', await page.evaluate(() => mthPad.open && document.body.classList.contains('padDock')));
    await step('card', () => tutorFocusShow({ page: 3, label: '12', quote: 'Three of them are 28, 40 and 33' })); await step('no card', () => tutorMarksClear()); await step('both', () => { mthClose(); tutorFocusShow({ page: 3, label: '12', quote: 'Three of them are 28, 40 and 33' }); }); await step('neither', () => { mthClose(); tutorMarksClear(); });
    lab.ok(engine + ': the last page stays under her pen all the while', Object.values(seenAt).every(t => Math.abs(t - was) <= 3), { was, ...seenAt }); lab.ok(engine + ': …and no room is left over at the end', await page.evaluate(() => wsFoot === 0), await page.evaluate(() => wsFoot)); noErrors(lab, page); await page.context().close();
  }
}
/* The line above the pages about the answer key comes and goes by itself while she writes. */
export async function theLineAboveThePages(lab) {
  for (const engine of ['chromium', 'webkit']) for (const down of [0, 200]) {
    const { page } = await lesson(lab, 'tall', { size: 'ipadWide', start: false, extra: { touch: true, engine } }); await page.evaluate(d => { document.getElementById('viewerArea').scrollTop = d; }, down); const [x, y] = await spot(page, 90, 0.3); await stroke(page, x, y); const was = await top(page);
    const say = on => page.evaluate(v => { wsKey.scanPending = v; wsKey.scanUnsure = v ? [3] : []; wsKey.scanOpen = v; wsKey.scanHoldFrom = 1; wsKey.manualShown = []; applyKeyVisibility(); return !document.getElementById('keyScanStatus').hidden; }, on);
    lab.ok(engine + ', ' + down + ' px down: (the line is there)', await say(true)); await lab.wait(120); const a = await top(page); lab.ok('…and it has gone', !await say(false)); await lab.wait(120); const b = await top(page); lab.ok(engine + ', ' + down + ' px down: the page under her pen has not moved', Math.abs(a - was) <= 1 && Math.abs(b - was) <= 1, { was, a, b }); noErrors(lab, page); await page.context().close();
  }
}
/* Question 1 is worked through. "How about this one?": the note of question 1 goes, and question 2 stays where she put it. */
export async function howAboutThisOne(lab) {
  const { page } = await lesson(lab, 'tall', { size: 'laptop' }); reply(lab, '[[focus p1 | 1 | A baker shares 72 tarts equally]] [[work p1 90,480 | 3 boxes = 72 | 1 box = 72 ÷ 3 | 1 box = ?]] ' + LINE); await lab.voice.say(await ask(lab, page, ' Hello, how do I start question one')); lab.ok('(the note of question 1 is up)', await lab.until(page, () => tutorWork && tutorWork.q === '1', null, 4000));
  await reading(page, 0.27, 24); await lab.wait(300); const was = await top(page); reply(lab, LOOK); await lab.voice.say(await ask(lab, page, ' How about this one')); await lab.until(page, () => !!document.querySelector('g[data-focus]')); await lab.wait(300); const now = await top(page);
  lab.ok('the note of question 1 has gone, and its chip', await page.evaluate(() => !tutorWork && document.getElementById('workStep').hidden && liveTutor.about === '2')); lab.ok('question 2 is where she put it (a card’s height at most)', Math.abs(now - was) <= 130, { was, now });
  reply(lab, NOTE + '[[focus p1 | 3 | A tank holds 24 litres when it is]] ' + LINE); await ask(lab, page, ' And this one'); lab.ok('a note written in the same answer as the new question is kept', await page.evaluate(() => tutorWork && tutorWork.q === '3')); noErrors(lab, page);
}
/* "✏️ My turn": the box asks for the next step, and the question can still be read. */
export async function myTurn(lab) {
  const { page } = await lesson(lab, 'tall', { size: 'laptop' }); await reading(page, 0.27, 24); await lab.wait(300); reply(lab, LOOK.replace(']] ', ']] ' + NOTE)); const out = await ask(lab, page, ' How do I start question 2'); await lab.voice.say(out);
  await lab.until(page, () => /Next step/.test(document.getElementById('workStep').textContent)); for (let i = 0; i < 2; i++) await page.locator('#workStep .btnPrimary').first().click(); await page.locator('#workStep .btnPrimary', { hasText: 'My turn' }).click(); lab.ok('(the box is open, the words are still up)', await page.evaluate(() => mthPad.open && !document.getElementById('liveSubs').hidden)); await lab.wait(200); const s = await seen(page); lab.ok('question 2 can be read', s.ok, s); noErrors(lab, page);
}
/* A phone in a lesson: nothing stands on "Show page", on the panel's ✕, or on its buttons. */
export async function aPhoneInALesson(lab) {
  for (const release of ['classic', 'published']) {
    const { page } = await lesson(lab, 'tall', { release, size: 'phone', extra: { touch: true } }); await reading(page, 0.27, 24); reply(lab, LOOK.replace(']] ', ']] ' + NOTE)); const out = await ask(lab, page, ' How do I start question 2'); await lab.voice.say(out); await lab.until(page, () => tutorWork && document.querySelector('.focusShow')); await lab.wait(250);
    const f = {}; for (const s of ['.focusShow', '#buddyClose', '#workStep .btnPrimary', '#workStep .wkClose', '#liveSubsBtn', '#liveMuteBtn', '#liveEndBtn']) if (await page.locator(s).count()) f[s] = await free(page, s); lab.ok(release + ': all of them can be pressed', Object.values(f).every(x => x.free), f); lab.ok(release + ': the orb is not on the panel’s buttons', await page.evaluate(() => { const o = document.getElementById('liveOrbFloat'); return !o.checkVisibility({ visibilityProperty: true }); }));
    await page.locator('.focusShow').first().click(); lab.ok(release + ': …and with the panel folded away the orb is back', await lab.until(page, () => document.getElementById('buddy').classList.contains('closed') && document.getElementById('liveOrbFloat').checkVisibility({ visibilityProperty: true }), null, 3000)); noErrors(lab, page); await page.context().close();
  }
}
/* The voice's keyword check goes with its lesson. One she has begun stays. */
export async function theCheckGoesWithTheLesson(lab) {
  const old = lab.ai.chat; lab.ai.chat = (b, e) => /ONE short fill/.test(String(b.messages[0].content)) ? JSON.stringify({ concept: 'Water changes state.', sentence: 'The puddle dries because water [1].', blanks: [{ n: 1, answer: 'evaporates', alt: [], clue: 'gas' }], praise: 'Well done!' }) : old(b, e);
  for (const typed of ['', 'melts']) {
    const { page } = await lesson(lab, 'science', { size: 'phone', extra: { touch: true } }); reply(lab, 'What does water gain from the sun, and what does it turn into?'); await ask(lab, page, ' why does the puddle dry'); lab.ok('(the check is up)', await lab.until(page, () => kwQuiz.open, null, 7000)); if (typed) await page.fill('#kwQuiz .kwqBlank', typed);
    await page.evaluate(() => stopLiveTutor('The lesson is over.')); await lab.until(page, () => liveTutor.phase === 'idle'); lab.ok(typed ? 'one she has begun stays' : 'an untouched one has gone', await page.evaluate(() => kwQuiz.open) === !!typed); noErrors(lab, page); await page.context().close();
  }
}
herLineStaysOneLine.limit = theEndOfThePaper.limit = theLineAboveThePages.limit = aPhoneInALesson.limit = 120000;
