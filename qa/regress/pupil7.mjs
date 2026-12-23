/* Round 7, learning with it: what comes up unasked never takes a stroke, 💡 is put down, and a blank keeps its answer to itself. Made-up people only. */
import { setup, askHint, hintDone, gate, tab, HINT, tapPaper, toastText, clean, sys } from '../help-lab.mjs';
import { blank, row } from '../help-marking.mjs';
import { marks, start, press, ended, book, until, quiet, mistake } from '../mark2-help.mjs';
import { lesson, reading } from '../talk-help.mjs';
import { ask, reply, noErrors } from '../live-help.mjs';
import { evening, answered } from '../mixed-help.mjs';
import { go, goTo, J, checked, pins } from '../asigo-kit.mjs';
const QUIZ = s => s.includes('ONE short fill-in-the-blank');
/* The pen at a point of the screen, one short stroke. Counts what is on the paper afterwards. */
const hand = async (page, x, y) => { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 18, y + 6, { steps: 3 }); await page.mouse.up(); };
const low = page => page.evaluate(() => { setTool('pen'); const a = document.getElementById('viewerArea').getBoundingClientRect(), b = document.getElementById('buddy').getBoundingClientRect(); return [a.left + 70, (b.width > a.width * .8 ? b.top : a.bottom) - 150]; });
const boxes = page => page.evaluate(() => kwQuiz.open || mthPad.open), ink = page => page.evaluate(() => annotations.length), onCard = page => page.locator('#hintList .kwqBtn').innerText();

/* The keyword check is ready while she writes, just where it would stand. */
export async function noBoxUnderTheHand(lab) {
  const { page } = await setup(lab, { sheets: [{ subject: 'science' }] }), g = gate(lab, QUIZ); await askHint(lab, page); await hintDone(lab, page); lab.ok('(it is being made)', await g.held());
  const [x, y] = await low(page); let up = 0; for (let i = 0; i < 14; i++) { await hand(page, x + (i % 7) * 40, y + (i > 6 ? 30 : 0)); if (i === 2) g.free(); if (await boxes(page)) up++; await lab.wait(250); }
  lab.ok('every stroke is on the paper', await ink(page) === 14 && !up, [await ink(page), up]); await lab.wait(2600); lab.ok('nor does it come where she has just written', !await boxes(page)); lab.ok('it is a button on the card', /Open the keyword check/.test(await onCard(page)), await onCard(page));
  await page.click('#hintList .kwqBtn'); lab.ok('…which opens it', await boxes(page)); clean(lab, page);
}
/* She has written nothing, or only at the top of the page: it comes by itself, once her hand rests. Gone on to the next page: it does not. */
export async function theBoxStillComes(lab) {
  const { page } = await setup(lab, { sheets: [{ subject: 'science' }] }), g = gate(lab, QUIZ); await askHint(lab, page); await hintDone(lab, page); await g.held(); await lab.write(page, 1, [[60, 120], [200, 126]]); g.free(); await lab.wait(700);
  lab.ok('not at once', !await boxes(page)); lab.ok('it comes when the hand has rested', await lab.until(page, () => kwQuiz.open, null, 5000)); await page.click('#kwQuiz .kwqClose');
  await page.evaluate(() => { hints = []; renderHints(); }); const h = gate(lab, QUIZ); await askHint(lab, page); await hintDone(lab, page); await h.held(); await goTo(lab, page, 2, 500); await lab.write(page, 2, [[60, 300], [200, 306]]); h.free(); await lab.until(page, () => hints[0].quiz); await lab.wait(2600); lab.ok('not over another page', !await boxes(page)); clean(lab, page);
}
/* A maths lesson: the tutor answers while she writes. The working line comes up after her hand, and never takes a stroke. */
export async function noLiveBoxUnderTheHand(lab) {
  const { page } = await lesson(lab, 'tall', { size: 'ipadWide', extra: { touch: true } }); reply(lab, 'Think about the total first. What would you write down?'); await reading(page, .02, 20); const [x, y] = await low(page), t = Date.now(); lab.voice.ask(' How do I do question 1'); let n = 0, up = 0, told = 0;
  for (; Date.now() - t < 8000 && (!told || Date.now() - told < 1800); n++) { await hand(page, x + (n % 12) * 34, y + Math.floor(n / 12) * 22); if (await boxes(page)) up++; if (!told && lab.voice.heard('session.commentary.append', t).length) told = Date.now(); await lab.wait(160); }
  lab.ok('(the tutor answered while she wrote)', !!told); lab.ok('every stroke is on the paper', await ink(page) === n && !up, [n, await ink(page), up]);
  await page.evaluate(() => { handLast.at = 0; }); await ask(lab, page, ' What do I do next'); lab.ok('with her hands still, the working line comes', await lab.until(page, () => mthPad.open, null, 5000)); noErrors(lab, page);
}
/* The teacher's answer to her question arrives while she writes, just where its card stands. */
export async function noAnswerCardUnderTheHand(lab) {
  const { P, kid } = await evening(lab, { size: 'ipadWide', T: false }), had = await ink(P), [x, y] = await low(P); let n = 0, t = Date.now(), up = 0; const card = () => P.locator('.consultReply').count(), come = answered(lab, kid);
  for (; Date.now() - t < 4500; n++) { await hand(P, x + (n % 9) * 30, y + 40 + (n % 3) * 20); up += await card(); await lab.wait(120); } await come; lab.ok('every stroke is on the paper', await ink(P) === had + n && !up, [had, n, await ink(P), up]); lab.ok('it comes when she stops', await lab.until(P, () => !!document.querySelector('.consultReply'), null, 6000)); clean(lab, P);
}
/* A second tap while the first hint is being read, by the panel's button and by the tool. */
export async function theBulbIsPutDown(lab) {
  for (const size of ['ipadWide', 'phone']) {
    const { page } = await setup(lab, { size }), g = gate(lab, HINT); await askHint(lab, page); await g.held(); await page.evaluate(() => { if (document.getElementById('buddy').classList.contains('closed')) document.getElementById('buddyFab').click(); toast(''); }); await tab(page, 'hints'); await page.click('#buddyFoot .btnPrimary');
    lab.ok(size + ': she is told to wait, with the panel still there', /still working/.test(await toastText(page)) && await page.evaluate(() => tool !== 'hint' && !document.getElementById('buddy').classList.contains('closed')), await toastText(page));
    await page.evaluate(() => { closeBuddy(); setTool('hint'); }); await tapPaper(lab, page, 1, 200, 400); lab.ok(size + ': …and by the tool', await page.evaluate(() => tool) === 'pen'); g.free(); await hintDone(lab, page); await lab.write(page, 1, [[60, 300], [200, 306]]); lab.ok(size + ': what she writes is ink', await ink(page) === 1 && await page.evaluate(() => hints.length) === 1); clean(lab, page); await page.context().close();
  }
}
/* What one hint put up: gone when the marking starts, and its chip while its note is off the screen. */
export async function whatAHintPutUpGoes(lab) {
  marks(lab); const old = lab.ai.chat; lab.ai.chat = async (b, e) => { const r = await old(b, e); return HINT(sys(b)) ? r.replace('72 \u00f7 3', '?') : r; };
  const { page } = await setup(lab, { sheets: [{ body: { annotations: [{ id: 'a', page: 1, type: 'pen', color: '#0d47a1', width: 3, points: [{ x: 80, y: 500 }, { x: 200, y: 506 }] }] } }] }); await askHint(lab, page); await hintDone(lab, page); lab.ok('(the box and the chip are up)', await lab.until(page, () => mthPad.open && !document.getElementById('workStep').hidden));
  const chip = () => page.evaluate(() => !document.getElementById('workStep').hidden); await goTo(lab, page, 2, 600); await lab.wait(200); lab.ok('no chip on the next page', !await chip()); await goTo(lab, page, 1, 200); await lab.wait(200); lab.ok('it is back with its note', await chip()); await page.evaluate(() => openBuddy('marking')); await press(page); await lab.until(page, () => marking.running); lab.ok('the marking puts them away', !await boxes(page) && !await chip() && !await page.evaluate(() => document.querySelector('g[data-point],g[data-work]'))); await ended(lab, page); lab.ok('and they stay away', !await boxes(page) && !await chip());
  // A line she has typed is hers: that box stays.
  await tab(page, 'hints'); await page.locator('#hintList .mthBtn').first().click(); await page.locator('#mthPad input').first().fill('72 ÷ 3'); await page.evaluate(() => openBuddy('marking')); await page.evaluate(() => { runMarking({ mode: 'all' }); }); await lab.until(page, () => marking.running); lab.ok('a line she has typed stays', await page.evaluate(() => mthPad.open && mthPad.typed === '72 ÷ 3')); await ended(lab, page); clean(lab, page);
}
/* Mark as I go: question 1 is right, question 2 below it is wrong. */
export async function theCrossIsNotCovered(lab) {
  marks(lab, p => J([row(p, 1, { verdict: 'correct', marks: '2/2', at: [180, 700] }), row(p, 2, { verdict: 'wrong', marks: '0/2', at: [300, 700] })])); const { page } = await go(lab, { annotations: [{ id: 'a', page: 1, type: 'pen', color: '#0d47a1', width: 3, points: [{ x: 80, y: 200 }, { x: 200, y: 206 }] }] }); await goTo(lab, page, 2); await checked(lab, page, 1); await goTo(lab, page, 1, 250); await lab.wait(300);
  const s = await page.evaluate(() => { const p = document.querySelector('.cmPin[data-result="wrong"]'), r = p.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return p === h || p.contains(h); }); lab.ok('the cross can be seen', s); lab.ok('and the note that is open is about it', /Try again/.test((await pins(page))[0].note), await pins(page)); quiet(lab, page);
}
/* The marker answers a blank question all the same. Below “Full answers” nobody is shown it. */
export async function aBlankKeepsItsAnswer(lab) {
  marks(lab, p => J([row(p, 1), { ...blank(p, 2), answer: '777 beads', explanation: 'It is 777 because 700 and 77 make 777.' }, row(p, 3)])); const { kid, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); const text = () => page.evaluate(() => document.getElementById('markList').innerText);
  lab.ok('the card says where to start', !/777/.test(await text()) && /Where to start/i.test(await text()), await text()); const m = await until(async () => (await book(lab, kid.uid)).find(x => x.number === '2')); lab.ok('nor is it in the mistake book', m && !/777/.test(JSON.stringify(m)), m); await lab.until(page, () => !dirty && !savingNow); await page.evaluate(() => openReport()); lab.ok('nor in the report', !/777/.test(await page.evaluate(() => document.getElementById('reportBody').innerText))); await page.evaluate(() => { closeReport(); wsMeta.guidance = 'answer'; runMarking({ mode: 'all' }); }); await lab.until(page, () => marking.running); await ended(lab, page); lab.ok('at “Full answers” it is', /777/.test(await text())); quiet(lab, page);
}
/* A question cleaned up before this: its words lean on a part that is not in them. */
export async function partBHasPartA(lab) {
  const kid = await lab.student(), base = { number: '4(b)', question: 'Explain your answer in (a).', subject: 'science', clean: { v: 1, state: 'done', tries: 0 }, pic: '4. Two wet towels. (a) Which dried first? (b) Explain your answer in (a).' };
  await mistake(lab, kid.uid, { ...base, id: 'lean', blocks: [{ type: 'text', text: 'Two wet towels.\n(b) Explain your answer in (a).' }] }); await mistake(lab, kid.uid, { ...base, id: 'whole', blocks: [{ type: 'text', text: 'Two wet towels.\n(a) Which dried first?\n(b) Explain your answer in (a).' }] });
  let said = ''; const old = lab.ai.chat; lab.ai.chat = (b, e) => { if (sys(b).includes('a student has come back to')) said = JSON.stringify(b.messages); return old(b, e); };
  const page = await lab.page({ user: kid, size: 'ipad' }); await page.click('#mistakesBtn'); await lab.until(page, () => mistakes.length === 2); const body = id => page.evaluate(i => { pracStart([i]); const b = document.getElementById('pracBody'); return { pics: b.querySelectorAll('img').length, text: b.innerText }; }, id);
  const a = await body('lean'); lab.ok('the picture of the whole question', a.pics === 1, a); await page.evaluate(() => pracClose()); const b = await body('whole'); lab.ok('set out with part (a): the words', b.pics === 0 && /Which dried first/.test(b.text), b); await page.fill('#pracAnswer', 'It was spread out.'); await page.locator('#pracFoot button', { hasText: 'Check my answer' }).click(); await lab.until(page, () => prac.revealed); lab.ok('and the marker is told what (a) asked', /Which dried first/.test(said), said.slice(0, 900)); quiet(lab, page);
}
