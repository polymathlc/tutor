import { setup, tab, tapPaper, askHint, hintDone, gate, waitFor, HINT, WORK, MODEL, toastText, saved, clean, withWork } from '../h.mjs';
const setLevel = async (lab, page, words) => { await page.locator('#gradeGrid').getByText(words, { exact: true }).first().click(); await page.click('#gradeSave'); await lab.wait(900); };

export async function ladderMaths(lab) {
  const { page } = await setup(lab, { sheets: [{ guidance: 'answer' }] });
  await lab.shot(page, 'empty-hints');
  const g = gate(lab, HINT);
  await askHint(lab, page); await waitFor(lab, () => g.waiting); await lab.shot(page, 'hint-reading'); g.free();
  lab.ok('the hint lands', await hintDone(lab, page)); await lab.wait(500); await lab.shot(page, 'hint-landed');
  lab.ok('smallest rung only', await page.evaluate(() => hints[0].shown) === 1);
  await page.evaluate(() => mthClose());
  for (let i = 0; i < 3; i++) await page.click('.rungNext');
  await lab.wait(200); await lab.shot(page, 'hint-all-rungs');
  await page.click('#workStep button'); await lab.wait(200); await lab.shot(page, 'work-step-2');
  await page.locator('.hintCard .hDel').click(); await lab.wait(300);
  const left = await page.evaluate(() => ({ point: tutorPoints.length, work: !!tutorWork, chip: !document.getElementById('workStep').hidden }));
  lab.ok('removing a hint takes its marks off the page', !left.point && !left.work && !left.chip, left);
  await lab.shot(page, 'after-delete'); clean(lab, page);
}
export async function askedRungsFollowLevel(lab) {
  const levels = ['nudge', 'concepts', 'method', 'answer'];
  const { page, ids } = await setup(lab, { sheets: levels.map(guidance => ({ guidance, name: guidance })), open: false });
  for (const [i, g] of levels.entries()) {
    await lab.openWs(page, ids[i]); lab.ai.log = []; withWork(lab);
    await askHint(lab, page); await hintDone(lab, page);
    const req = lab.ai.log.find(l => l.kind === 'chat' && HINT(l.body.messages[0].content)), said = req.body.messages[1].content.map(c => c.text || '').join('\n');
    const asked = levels.filter(k => said.includes('key "' + k + '"'));
    const got = await page.evaluate(() => ({ rungs: hints[0].rungs.map(r => r.key), work: !!hints[0].work, onPage: !!tutorWork }));
    lab.ok(g + ': only allowed rungs asked and kept', asked.length === i + 1 && got.rungs.length === i + 1 && got.work === (i >= 2) && got.onPage === (i >= 2), { asked, got });
    if (g === 'nudge') { await page.evaluate(() => mthClose()); await lab.shot(page, 'nudge-locked'); }
  }
  clean(lab, page);
}
/* A parent lowers the help level; an existing hint must not climb past it. */
export async function loweredLevelStillClimbs(lab) {
  const { page, ids } = await setup(lab, { sheets: [{ guidance: 'answer' }] });
  await askHint(lab, page); await hintDone(lab, page); await page.evaluate(() => mthClose());
  await lab.wait(3500); await page.click('#backBtn'); await lab.wait(800);
  await page.evaluate(id => openGradeModal(id), ids[0]); await lab.wait(200); await lab.shot(page, 'grade-modal');
  await setLevel(lab, page, 'Nudges only');
  await lab.openWs(page, ids[0]); await lab.wait(300); await lab.shot(page, 'lowered-before');
  lab.note('level now', await page.evaluate(() => wsMeta.guidance), await lab.text(page, '#hintGuideLine'));
  for (let i = 0; i < 3; i++) if (await page.locator('.rungNext', { hasText: 'Still stuck' }).count()) await page.locator('.rungNext', { hasText: 'Still stuck' }).first().click();
  await lab.wait(200); await lab.shot(page, 'lowered-still-climbs');
  const t = await lab.text(page, '#hintList'); lab.ok('on "Nudges only" the answer cannot be opened from an older hint', !/The answer rung/.test(t), t); clean(lab, page);
}
export async function raisedLevelDeadEnd(lab) {
  const { page } = await setup(lab, { sheets: [{ guidance: 'nudge' }] });
  await askHint(lab, page); await hintDone(lab, page); await page.evaluate(() => mthClose());
  await page.click('text=Change the help level'); await setLevel(lab, page, 'Full answers'); await lab.shot(page, 'raised-level');
  const t = await lab.text(page, '#hintList'); lab.ok('after raising the level the card offers a way to the new help', /Still stuck|again|tap/i.test(t), t); clean(lab, page);
}
export async function deleteWhileReading(lab) {
  const { page } = await setup(lab);
  const g = gate(lab, HINT); await askHint(lab, page); await waitFor(lab, () => g.waiting);
  await page.click('.hintCard .hDel'); await lab.wait(200); g.free(); await lab.wait(2500); await lab.shot(page, 'deleted-while-reading');
  const s = await page.evaluate(() => ({ hints: hints.length, pad: mthPad.open, point: tutorPoints.length, work: !!tutorWork }));
  lab.ok('a hint removed while reading leaves nothing behind', !s.hints && !s.pad && !s.point && !s.work, s); clean(lab, page);
}
/* A hint still being read when the pupil moves to another worksheet. */
export async function hintThenOtherWorksheet(lab) {
  const { page, ids } = await setup(lab, { sheets: [{ name: 'Paper A' }, { name: 'Paper B' }] });
  const g = gate(lab, HINT);
  await askHint(lab, page, 1, 200, 260); await waitFor(lab, () => g.waiting); await lab.write(page, 1);
  await page.click('#backBtn'); await lab.wait(1500); await lab.openWs(page, ids[1]);
  await askHint(lab, page); await lab.wait(300);
  const t = await toastText(page); await lab.shot(page, 'blocked-on-B');
  lab.ok('a new hint can be asked on the new worksheet', await page.evaluate(() => hints.length) === 1, t);
  g.free(); await lab.wait(2500);
  lab.note('B after the old hint came back', await page.evaluate(() => ({ hints: hints.length, pad: mthPad.open, point: tutorPoints.length })));
  await page.click('#backBtn'); await lab.wait(800); await lab.openWs(page, ids[0]); await lab.wait(1500); await lab.shot(page, 'A-reopened');
  const a = await page.evaluate(() => hints.map(h => ({ w: h.working, r: h.rungs.length })));
  lab.ok('A has no hint stuck on "Reading the question…"', !a.some(h => h.w), { a, list: await lab.text(page, '#hintList') }); clean(lab, page);
}
export async function leaveToHomeMidHint(lab) {
  const { page, ids } = await setup(lab);
  const g = gate(lab, HINT); await askHint(lab, page); await waitFor(lab, () => g.waiting);
  await page.click('#backBtn'); await lab.wait(300); g.free(); await lab.wait(4500); await lab.shot(page, 'home-after-hint');
  lab.note('saved', ((await saved(lab, ids[0])).hints || []).map(h => ({ w: h.working, r: h.rungs.length })), await toastText(page));
  await lab.openWs(page, ids[0]); lab.ok('the hint is there on return', await page.evaluate(() => hints.length === 1 && !hints[0].working)); clean(lab, page);
}
function twoQuestions(lab) {
  let n = 0; const real = lab.ai.chat, of = b => (/QUESTION-\d/.exec(JSON.stringify(b.messages[1])) || [])[0];
  lab.ai.chat = async (b, e) => { const s = b.messages[0].content;
    if (HINT(s)) { n++; const o = JSON.parse(await real(b, e)); o.number = String(n); o.question = 'QUESTION-' + n; return JSON.stringify(o); }
    if (MODEL(s)) return JSON.stringify({ why: 'Model of ' + of(b), bars: [{ label: 'Beads', segments: [{ text: '24', units: 1, ask: true }, { text: '?', units: 1, unknown: true }] }], total: '72', note: 'Find one part.' });
    if (WORK(s)) return JSON.stringify({ verdict: 'right', note: 'Judged for ' + of(b), next: 'Next for it?', done: false }); return real(b, e); };
}
export async function padMixups(lab) {
  const { page } = await setup(lab); twoQuestions(lab);
  await askHint(lab, page, 1, 200, 110); await hintDone(lab, page, 1); await askHint(lab, page, 1, 200, 260); await hintDone(lab, page, 2); await lab.wait(300);
  const card = i => page.locator('.hintCard').nth(i);
  await card(0).locator('text=Draw a model for this').click(); await lab.until(page, () => mthPad.mode === 'model' && mthPad.model); await lab.wait(200); await lab.shot(page, 'model-q1');
  await card(1).locator('text=Work it out step by step').click(); await lab.wait(200); await lab.shot(page, 'pad-q2');
  const back = page.locator('#mthPad >> text=Back to the model'), has = await back.count(); if (has) { await back.click(); await lab.wait(200); await lab.shot(page, 'q2-shows-q1-model'); }
  lab.ok('the pad of Q2 does not carry the model of Q1', !has, await lab.text(page, '#mthPad'));
  const g = gate(lab, WORK);
  await card(0).locator('text=Work it out step by step').click(); await page.fill('#mthPad .mthLine', '72 ÷ 3 = 24'); await page.click('text=Check my step'); await waitFor(lab, () => g.waiting);
  await card(1).locator('text=Work it out step by step').click(); await lab.wait(200); await lab.shot(page, 'q2-pad-busy');
  lab.ok('the pad of Q2 opens ready to type in', !(await page.evaluate(() => mthPad.input && mthPad.input.disabled)), await lab.text(page, '#mthPad'));
  g.free(); await lab.wait(1500); await lab.shot(page, 'q2-has-q1-step');
  const t = await lab.text(page, '#mthPad'); lab.ok('the step typed for Q1 does not land on the pad of Q2', !/72|QUESTION-1/.test(t), t); clean(lab, page);
}
export async function modelForOneOpensOnAnother(lab) {
  const { page } = await setup(lab); twoQuestions(lab);
  await askHint(lab, page, 1, 200, 110); await hintDone(lab, page, 1); await askHint(lab, page, 1, 200, 260); await hintDone(lab, page, 2); await lab.wait(300);
  const g = gate(lab, MODEL), card = i => page.locator('.hintCard').nth(i);
  await card(0).locator('text=Draw a model for this').click(); await waitFor(lab, () => g.waiting);
  await card(1).locator('text=Work it out step by step').click(); await lab.wait(200); g.free(); await lab.wait(1200); await lab.shot(page, 'model-landed-on-q2');
  const t = await lab.text(page, '#mthPad'); lab.ok('a model drawn for Q1 is not shown as Q2', !(/Q2/.test(t || '') && /QUESTION-1/.test(t || '')), t);
  await page.evaluate(() => mthClose()); const g2 = gate(lab, MODEL);
  await card(0).locator('text=Draw a model for this').click(); await waitFor(lab, () => g2.waiting); await page.click('#mthPad .mthClose'); g2.free(); await lab.wait(1200); await lab.shot(page, 'pad-closed-while-drawing');
  lab.ok('a pad closed while the model is drawn stays closed', !(await page.evaluate(() => mthPad.open))); clean(lab, page);
}
export async function arithmeticOverrule(lab) {
  const { page } = await setup(lab); const real = lab.ai.chat;
  lab.ai.chat = async (b, e) => WORK(b.messages[0].content) ? JSON.stringify({ verdict: 'right', note: 'Good step.', next: 'What next?', done: false }) : real(b, e);
  await askHint(lab, page); await hintDone(lab, page); await lab.wait(200);
  for (const line of ['1 1/2 = 1.5', '10 ÷ 3 = 3.33', '72 ÷ 3 = 24', '12 × 5 = 70']) {
    await page.fill('#mthPad .mthLine', line); await page.click('#mthPad .mthLine'); await page.keyboard.press('Enter'); await lab.until(page, () => !mthPad.busy && mthPad.note);
    const r = await page.evaluate(() => ({ v: mthPad.steps.at(-1).verdict, note: mthPad.note, focus: document.activeElement === mthPad.input }));
    lab.note(line, r); if (line === '1 1/2 = 1.5') { lab.ok('a correct mixed number is not called wrong', r.v === 'right', r); await lab.shot(page, 'mixed-number'); }
    if (line === '10 ÷ 3 = 3.33') lab.ok('a correct rounding is not called wrong', r.v === 'right', r);
    if (line === '72 ÷ 3 = 24') lab.ok('after a right step the line is ready for the next one', r.focus, r);
  }
  await page.locator('#mthPad .mthKey', { hasText: '÷' }).click(); lab.note('symbol at caret', await page.inputValue('#mthPad .mthLine')); clean(lab, page);
}
