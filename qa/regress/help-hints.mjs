/* 💡 Hints, the maths pad and the marks they leave: each keeps to its own worksheet, question and help level. */
import { setup, askHint, hintDone, gate, toastText, clean, sys, HINT, WORK, MODEL } from '../help-lab.mjs';
const setLevel = async (lab, page, words, key) => { await page.locator('#gradeGrid').getByText(words, { exact: true }).first().click(); await page.click('#gradeSave'); await lab.until(page, k => wsMeta.guidance === k, key); };
// Two questions, told apart by name, with a model and a judged step that say whose they are.
function twoQuestions(lab) {
  let n = 0; const real = lab.ai.chat, of = b => (/QUESTION-\d/.exec(JSON.stringify(b.messages[1])) || [])[0];
  lab.ai.chat = async (b, e) => { const s = sys(b);
    if (HINT(s)) { n++; return JSON.stringify({ ...JSON.parse(await real(b, e)), number: String(n), question: 'QUESTION-' + n }); }
    if (MODEL(s)) return JSON.stringify({ why: 'Model of ' + of(b), bars: [{ label: 'Beads', segments: [{ text: '24', units: 1, ask: true }, { text: '?', units: 1, unknown: true }] }], total: '72', note: 'Find one part.' });
    if (WORK(s)) return JSON.stringify({ verdict: 'right', note: 'Judged for ' + of(b), next: 'Next?', done: false }); return real(b, e); };
}
export async function aHintLeftInTheAir(lab) {
  const { page, ids } = await setup(lab, { sheets: [{ name: 'Paper A' }, { name: 'Paper B' }] }), g = gate(lab, HINT);
  await askHint(lab, page, 1, 200, 260); await g.held(); lab.ok('the pen is back in hand once the question is asked', await page.evaluate(() => tool === 'pen')); await lab.write(page, 1);
  await page.evaluate(() => performSave(true)); await page.click('#backBtn');
  const kept = await lab.saved(ids[0]); lab.ok('a hint still being read is not saved', kept.body.annotations.length === 1 && !kept.body.hints.length, kept.body.hints);
  await lab.openWs(page, ids[1]); await askHint(lab, page); lab.ok('another worksheet can ask at once', await lab.until(page, () => hints.length === 1, null, 3000), await toastText(page));
  g.free(); await hintDone(lab, page); lab.ok('only its own hint lands on it', await page.evaluate(() => hints.length === 1 && !aiBusy));
  await lab.openWs(page, ids[0]); lab.ok('the first one has nothing stuck on “Reading the question…”', await page.evaluate(() => !hints.some(h => h.working))); clean(lab, page);
}
export async function theHelpLevelHoldsForOldHints(lab) {
  const { page } = await setup(lab, { sheets: [{ guidance: 'answer' }] }); await askHint(lab, page); await hintDone(lab, page); await page.evaluate(() => mthClose());
  await page.evaluate(() => openGradeModal()); await setLevel(lab, page, 'Nudges only', 'nudge'); await page.evaluate(() => { showNextRung(hints[0].id); showNextRung(hints[0].id); });
  lab.ok('lowered: no more rungs, from the card or behind it', await page.locator('.rungNext', { hasText: 'Still stuck' }).count() === 0 && await page.evaluate(() => hints[0].shown === 1));
  await page.evaluate(() => { hints[0].rungs.length = 1; openGradeModal(); }); await setLevel(lab, page, 'Full answers', 'answer');
  await page.click('.rungMore'); lab.ok('raised: the card can ask for the new rungs and keeps the old one', await lab.until(page, () => hints[0].rungs.length === 4 && hints[0].shown === 2), await toastText(page)); clean(lab, page);
}
export async function thePadKeepsToItsQuestion(lab) {
  const { page } = await setup(lab); twoQuestions(lab); const card = i => page.locator('.hintCard').nth(i), pad = () => lab.text(page, '#mthPad');
  await askHint(lab, page, 1, 200, 110); await hintDone(lab, page, 1); await askHint(lab, page, 1, 200, 260); await hintDone(lab, page, 2);
  lab.ok('the new hint is in view', await page.evaluate(() => { const c = document.querySelectorAll('.hintCard')[1].getBoundingClientRect(), b = document.getElementById('buddyBody').getBoundingClientRect(); return c.top >= b.top - 1 && c.top < b.bottom - 60; }));
  await card(0).locator('text=Draw a model for this').click(); await lab.until(page, () => mthPad.mode === 'model');
  await card(1).locator('text=Work it out step by step').click(); lab.ok('Q2 is not offered the model of Q1', !/Back to the model/.test(await pad()), await pad());
  let g = gate(lab, WORK); await card(0).locator('text=Work it out step by step').click(); await page.fill('#mthPad .mthLine', '72 ÷ 3 = 24'); await page.click('text=Check my step'); await g.held();
  await card(1).locator('text=Work it out step by step').click(); lab.ok('Q2 opens ready to type in', await page.evaluate(() => !mthPad.input.disabled)); g.free(); await lab.wait(900); lab.ok('the step of Q1 does not land on Q2', !/72|QUESTION-1/.test(await pad()), await pad());
  g = gate(lab, MODEL); await card(0).locator('text=Draw a model for this').click(); await g.held(); await page.click('#mthPad .mthClose'); g.free(); await lab.until(page, () => !Object.keys(mthBusyHints).length); await lab.wait(200);
  lab.ok('a pad closed while its model is drawn stays closed', !(await page.evaluate(() => mthPad.open))); clean(lab, page);
}
export async function theWorkingLine(lab) {
  const { page } = await setup(lab), real = lab.ai.chat; lab.ai.chat = async (b, e) => WORK(sys(b)) ? JSON.stringify({ verdict: 'right', note: 'Good step.', next: 'What next?', done: false }) : real(b, e);
  await askHint(lab, page); await hintDone(lab, page); await lab.until(page, () => mthPad.open);
  for (const [line, want] of [['1 1/2 = 1.5', 'right'], ['10 ÷ 3 = 3.33', 'right'], ['12 × 5 = 70', 'close']]) {
    await page.fill('#mthPad .mthLine', line); await page.press('#mthPad .mthLine', 'Enter'); await lab.until(page, () => !mthPad.busy && mthPad.note);
    const r = await page.evaluate(() => ({ v: mthPad.steps.at(-1).verdict, on: document.activeElement === mthPad.input })); lab.ok(line + ' is ' + want + ', and the line is ready to type on', r.v === want && r.on, r);
  } clean(lab, page);
}
export async function removingAHint(lab) {
  const { page } = await setup(lab); await askHint(lab, page); await hintDone(lab, page); await lab.until(page, () => mthPad.open && tutorPoints.length); await page.click('.hintCard .hDel');
  const left = () => page.evaluate(() => ({ hints: hints.length, pad: mthPad.open, point: tutorPoints.length, work: !!tutorWork, chip: !document.getElementById('workStep').hidden }));
  let s = await left(); lab.ok('✕ takes the marks, the step chip and the pad with it', !s.hints && !s.pad && !s.point && !s.work && !s.chip, s);
  const g = gate(lab, HINT); await askHint(lab, page); await g.held(); await page.click('.hintCard .hDel'); lab.ok('another can be asked straight away', await page.evaluate(() => !aiTurnTaken()));
  g.free(); await lab.wait(900); s = await left(); lab.ok('a hint removed while it is read leaves nothing behind', !s.hints && !s.pad && !s.point && !s.work, s); clean(lab, page);
}
export async function onAPhone(lab) {
  const { page } = await setup(lab, { size: 'phone', sheets: [{ body: { marking: { items: [{ page: 2, number: '5', type: 'open', question: 'Q5', answer: '24', studentAnswer: '23', verdict: 'wrong', marked: true, marks: '0/2', at: { x: 500, y: 700 }, feedback: 'Look again.' }], runAt: 1, unread: [] } } }] });
  await page.click('#buddyFab'); await page.click('.bTab[data-bpane="hints"]'); await page.click('#buddyFoot .btnPrimary'); lab.ok('the panel is off the questions to be tapped', await page.evaluate(() => document.getElementById('buddy').classList.contains('closed') && tool === 'hint'));
  await askHint(lab, page); await hintDone(lab, page); await lab.wait(300);
  const on = await page.evaluate(() => { const c = document.querySelector('.hintCard .rungText').getBoundingClientRect(), t = document.elementFromPoint(c.left + c.width / 2, c.top + 8); return { pad: mthPad.open, on: t && t.className }; }); lab.ok('the hint can be read when it lands', !on.pad && /rungText|speech/.test(on.on), on);
  await page.click('.bTab[data-bpane="marking"]'); await page.locator('button', { hasText: 'Show me on the page' }).first().click();
  lab.ok('“Show me on the page” shows the question’s own mark', await lab.until(page, () => { const m = pages[1].svg.querySelector('g[data-mark] .markPin'), a = document.getElementById('viewerArea').getBoundingClientRect(); if (!m || !document.getElementById('buddy').classList.contains('closed')) return false; const r = m.getBoundingClientRect(); return r.top > a.top && r.bottom < a.bottom; }, null, 5000)); clean(lab, page);
}
export async function theKeywordCheck(lab) {
  const { page } = await setup(lab, { sheets: [{ subject: 'science', name: 'Water cycle' }] }); await askHint(lab, page); await lab.until(page, () => kwQuiz.open); await page.fill('.kwqBlank', 'adding'); await page.press('.kwqBlank', 'Enter');
  lab.ok('after a wrong word the blank is ready to type in again', await page.evaluate(() => kwQuiz.marks[1] === 'wrong' && document.activeElement.className.includes('kwqBlank'))); await page.fill('.kwqBlank', 'division'); await page.press('.kwqBlank', 'Enter'); lab.ok('solved', await page.evaluate(() => kwQuiz.solved));
  await page.click('.hintCard .hDel'); lab.ok('it goes with its hint', await page.evaluate(() => !kwQuiz.open)); clean(lab, page);
}
