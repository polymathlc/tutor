/* ✏️ She checks a step in the working box and, without waiting for the reply, taps the page and types her answer. Where do her words go? Failed on v1.114.0. */
import { KEYED } from '../saving-help.mjs';
import { askHint, hintDone } from '../help-lab.mjs';
import { door } from '../help-marking.mjs';
import { errs } from '../teach-kit.mjs';
const trial = (engine, size, release, ms) => async lab => {
  const kid = await lab.student({ name: 'Caius Tan' }), id = await lab.worksheet(kid, { name: 'Apple', body: KEYED }), P = await lab.page({ user: kid, size, engine, release }); await lab.openWs(P, id); await askHint(lab, P, 1); await hintDone(lab, P);
  // The working box: it opens with the hint, or by its button on the card.
  if (!await lab.until(P, () => document.querySelector('#mthPad.on .mthLine'), null, 5000)) await P.locator('button', { hasText: 'Work it out step by step' }).first().click();
  await P.locator('#mthPad .mthLine').click(); await P.keyboard.type('72 / 3 = 24'); await P.keyboard.press('Enter'); await lab.wait(150); if (await P.evaluate(() => !!buddyCoversPage && buddyCoversPage())) await P.evaluate(() => closeBuddy());
  await P.evaluate(() => { setTool('text'); }); const at = await P.evaluate(() => { const v = document.getElementById('viewerArea').getBoundingClientRect(), r = pages[0].svg.getBoundingClientRect(); for (let y = v.top + 40; y < v.bottom - 30; y += 12) for (let x = Math.max(v.left, r.left) + 60; x < Math.min(v.right, r.right) - 120; x += 40) { const h = document.elementFromPoint(x, y); if (h && pages[0].svg.contains(h) && !h.closest('[data-id]')) return [x, y]; } return null; });
  if (!at) return lab.note(size, 'no free place on the page'); await P.mouse.click(...at); await lab.wait(300); const box0 = await P.evaluate(() => document.activeElement.className); await P.keyboard.type('The answer is 24 beads in each group.', { delay: 110 }); await lab.wait(500);
  const now = await P.evaluate(() => { commitActiveTextEdit(); return { page: annotations.filter(a => a.type === 'text').map(a => a.text.trim()), line: document.querySelector('#mthPad .mthLine')?.value, focus: document.activeElement.className }; }); await lab.shot(P, 'focus-' + engine + '-' + size + '-' + (release || 'classic'));
  lab.note(engine, size, release, 'typing began in', box0, now); lab.ok(engine + ' ' + size + ' ' + (release || 'classic') + ': every word she typed on the page is on the page', now.page.includes('The answer is 24 beads in each group.'), now); errs(lab, P);
};
const run = l => async lab => { lab.ai.times.chatFirst = 3000; const chat = lab.ai.chat; lab.ai.chat = (b, e) => JSON.stringify(b.messages[0].content).includes('typed ONE line of their own working') ? JSON.stringify({ verdict: 'right', note: 'Yes, that is it.', next: 'What is the unit?', done: false }) : chat(b, e); await Promise.all(l.map(x => trial(...x)(lab).catch(e => lab.ok(x.join(' ') + ' ran', false, e.message.slice(0, 300))))); };
export const theCheckedStepTakesTheKeys = run([['chromium', 'laptop'], ['webkit', 'ipadWide'], ['chromium', 'ipad'], ['chromium', 'laptop', 'published']]), andAgain = run([['chromium', 'laptop'], ['webkit', 'laptop'], ['webkit', 'ipadWide', 'published']]);
