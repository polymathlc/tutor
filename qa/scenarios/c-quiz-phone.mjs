import { setup, tab, tapPaper, askHint, hintDone, gate, waitFor, QUIZ, toastText, clean } from '../h.mjs';
export async function quizScience(lab) {
  const { page } = await setup(lab, { sheets: [{ subject: 'science', guidance: 'method', name: 'Water cycle' }] });
  await askHint(lab, page); lab.ok('the quiz pops up', await lab.until(page, () => kwQuiz.open)); await lab.wait(200); await lab.shot(page, 'quiz');
  await page.fill('.kwqBlank', 'adding'); await page.click('.kwqBlank'); await page.keyboard.press('Enter'); await lab.wait(100); await lab.shot(page, 'quiz-wrong');
  await page.click('.kwqClueBtn'); lab.note('focus after check', await page.evaluate(() => document.activeElement.className));
  await page.fill('.kwqBlank', 'Dividing '); await page.click('.kwqBlank'); await page.keyboard.press('Enter'); await lab.wait(200); await lab.shot(page, 'quiz-solved'); lab.ok('solved', await page.evaluate(() => kwQuiz.solved));
  await page.click('.kwqDone'); lab.ok('card remembers', /Keyword check ✓/.test(await lab.text(page, '#hintList'))); clean(lab, page);
}
export async function quizGuards(lab) {
  const { page } = await setup(lab, { sheets: [{ subject: 'science', guidance: 'nudge' }] });
  await askHint(lab, page); await hintDone(lab, page); await lab.wait(1200); lab.ok('no quiz on Nudges only', !(await page.evaluate(() => kwQuiz.open)) && !lab.ai.log.some(l => l.body.messages && QUIZ(l.body.messages[0].content))); await lab.shot(page, 'quiz-locked'); clean(lab, page);
}
export async function quizLateAfterClose(lab) {
  const { page, ids } = await setup(lab, { sheets: [{ subject: 'science' }, { subject: 'science', name: 'B' }] });
  const g = gate(lab, QUIZ); await askHint(lab, page); await hintDone(lab, page); await waitFor(lab, () => g.waiting);
  await page.click('#backBtn'); await lab.wait(400); g.free(); await lab.wait(1200); lab.note('quiz after leaving to home', await page.evaluate(() => ({ open: kwQuiz.open, seen: document.getElementById('kwQuiz').checkVisibility() })));
  await lab.openWs(page, ids[1]); lab.ok('nothing over B', !(await page.evaluate(() => kwQuiz.open))); clean(lab, page);
}
export async function phone(lab) {
  const { page } = await setup(lab, { size: 'phone' }); await lab.shot(page, 'phone-open');
  await page.click('#buddyFab'); await lab.wait(300); await lab.shot(page, 'phone-panel');
  await page.click('#buddyFoot .btnPrimary'); await lab.wait(300); await lab.shot(page, 'phone-tap-question');
  await page.evaluate(() => { if (!document.getElementById('buddy').classList.contains('closed')) document.getElementById('buddyClose').click(); });
  await tapPaper(lab, page, 1, 200, 110); await hintDone(lab, page); await lab.wait(500); await lab.shot(page, 'phone-hint');
  const cover = await page.evaluate(() => { const a = document.getElementById('mthPad').getBoundingClientRect(), c = document.querySelector('.hintCard .rungText').getBoundingClientRect(), t = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2); return { pad: [a.top, a.bottom], text: [c.top, c.bottom], on: t && (t.id || t.className) }; });
  lab.ok('the hint can be read on a phone when it lands', /rungText|speech/.test(cover.on), cover);
  await page.evaluate(() => mthClose()); await lab.wait(200); await lab.shot(page, 'phone-hint-no-pad');
  await tab(page, 'chat'); await lab.shot(page, 'phone-ask'); lab.note('sideways', await lab.sideways(page));
  await page.click('#chatSnipBtn'); await lab.wait(300); await lab.shot(page, 'phone-snip'); await page.click('.snipTip button'); await lab.wait(200); lab.ok('panel back after cancel', !(await page.evaluate(() => document.getElementById('buddy').classList.contains('closed')))); clean(lab, page);
}
export async function ipadUpright(lab) {
  const { page } = await setup(lab, { size: 'ipad' }); await askHint(lab, page); await hintDone(lab, page); await lab.wait(500); await lab.shot(page, 'ipad-hint');
  await page.setViewportSize({ width: 1180, height: 820 }); await lab.wait(500); await lab.shot(page, 'ipad-turned'); await page.setViewportSize({ width: 820, height: 1180 }); await lab.wait(400);
  await page.click('#buddyClose'); await lab.wait(300); await lab.shot(page, 'ipad-closed'); await page.click('#buddyFab'); await lab.wait(200); lab.ok('opens again', !(await page.evaluate(() => document.getElementById('buddy').classList.contains('closed'))));
  await page.locator('#mthPad .mthLine').fill('72 ÷ 3 = 24'); await page.click('text=Check my step'); clean(lab, page);
}
