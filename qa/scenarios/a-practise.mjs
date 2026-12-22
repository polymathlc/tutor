import { errs, mistake, openBook, book, btn } from '../mist-help.mjs';
const isRetry = b => String(b.messages.find(m => m.role === 'system')?.content || '').includes('marking one question a student has come back to');
const slowMark = (lab, ms) => { const old = lab.ai.chat; lab.ai.chat = async (b, e) => { if (!isRetry(b)) return old(b, e); const u = JSON.stringify(b.messages); await lab.wait(ms); return JSON.stringify({ verdict: 'correct', feedback: 'FEEDBACK FOR ' + (/Alpha|Bravo|Charlie|Delta/.exec(u) || ['?'])[0] }); }; };
const four = async (lab, uid) => { for (const [i, n] of ['Alpha', 'Bravo', 'Charlie', 'Delta'].entries()) await mistake(lab, uid, { id: 'm' + i, number: String(i + 1), question: n + ' has ' + (i + 3) + ' equal groups of beads. How many beads are there in each group?', answer: 'KEY-' + n, ago: i, feedback: '' }); };
// "Show me the answer" can be pressed while an answer is being marked; the late mark then lands on the NEXT question.
export async function showAnswerWhileMarking(lab) {
  const kid = await lab.student(); await four(lab, kid.uid); slowMark(lab, 3500);
  const page = await lab.page({ user: kid, size: 'ipadWide' }); await openBook(lab, page, 4);
  await btn(page, 'Practise all', '#mistTools').click(); await page.fill('#pracAnswer', '24 beads');
  const first = await page.evaluate(() => pracCurrent().question.split(' ')[0]);
  await btn(page, 'Check my answer', '#pracFoot').click(); await lab.wait(400);
  const skip = btn(page, 'Show me the answer', '#pracFoot'); const on = await skip.isVisible() && await skip.isEnabled();
  lab.note('while marking, "Show me the answer" can be pressed:', on);
  if (on) {
    await skip.click(); await btn(page, 'Next question', '#pracFoot').click(); await lab.wait(300);
    const second = await page.evaluate(() => pracCurrent().question.split(' ')[0]);
    await lab.wait(4500); const body = await lab.text(page, '#pracBody'); await lab.shot(page, 'late-mark-on-next-question');
    lab.ok('question 2 is not marked before it is answered', !(await page.evaluate(() => prac.revealed)), { first, second, body });
    lab.ok('question 2 does not show the feedback of question 1', !body.includes('FEEDBACK FOR ' + first), body);
  }
  errs(lab, page);
}
// Closing the window while the answer is being marked.
export async function closeWhileMarking(lab) {
  const kid = await lab.student(); await four(lab, kid.uid); slowMark(lab, 3000);
  const page = await lab.page({ user: kid, size: 'ipadWide' }); await openBook(lab, page, 4);
  await btn(page, 'Practise all', '#mistTools').click(); const id = await page.evaluate(() => pracCurrent().id);
  await page.fill('#pracAnswer', '24 beads'); await btn(page, 'Check my answer', '#pracFoot').click(); await lab.wait(300);
  await page.locator('#pracFoot button').last().click(); await lab.wait(4500);
  lab.ok('closed', !(await page.evaluate(() => document.getElementById('pracModal').classList.contains('open'))));
  lab.ok('the answer marked correct is still filed under Sorted', (await book(lab, kid.uid)).find(m => m.id === id).cleared, 'cleared is false'); errs(lab, page);
}
// …and starting another practice before the first mark comes back.
export async function closeAndStartAnother(lab) {
  const kid = await lab.student(); await four(lab, kid.uid); slowMark(lab, 4000);
  const page = await lab.page({ user: kid, size: 'phone' }); await openBook(lab, page, 4);
  await btn(page, 'Practise all', '#mistTools').click(); const first = await page.evaluate(() => pracCurrent().question.split(' ')[0]);
  await page.fill('#pracAnswer', '24 beads'); await btn(page, 'Check my answer', '#pracFoot').click(); await lab.wait(300);
  await page.locator('#pracFoot button').last().click(); await lab.wait(300);
  await page.evaluate(() => document.querySelector('#mistList .mistCard[data-mid=m2] .mistPick input').click()); await btn(page, 'Practise the 1 picked', '#mistTools').click(); await lab.wait(300);
  const now = await page.evaluate(() => pracCurrent().question.split(' ')[0]); await page.fill('#pracAnswer', 'I am still thinking');
  await lab.wait(5000); const body = await lab.text(page, '#pracBody'); await lab.shot(page, 'mark-of-another-question');
  lab.ok('the second question is still waiting for its answer', !(await page.evaluate(() => prac && prac.revealed)), { first, now, body }); errs(lab, page);
}
// The book is read again when it is opened. A multiple-choice question started before that read lands goes dead.
export async function mcqWhileBookReloads(lab) {
  const kid = await lab.student();
  for (let i = 0; i < 3; i++) await mistake(lab, kid.uid, { id: 'q' + i, number: String(i + 1), type: 'mcq', question: 'Which is the largest number? (' + i + ')', options: [{ label: '1', text: '12' }, { label: '2', text: '21' }, { label: '3', text: '20' }, { label: '4', text: '19' }], option: '2', answer: '(2) 21', studentAnswer: '(1) 12', ago: i });
  const page = await lab.page({ user: kid, size: 'ipadWide' }); await lab.until(page, () => mistakes.length === 3);
  // a slow school connection: every Firestore list takes 2.5 s longer
  await page.evaluate(() => { const P = firebase.firestore.Query.prototype, g = P.get; P.get = function () { const a = arguments, t = this; return new Promise(r => setTimeout(r, 2500)).then(() => g.apply(t, a)); }; });
  await page.click('#mistakesBtn'); await btn(page, 'Practise all', '#mistTools').click(); await lab.wait(3500);
  await lab.shot(page, 'mcq'); await page.locator('#pracBody label', { hasText: '21' }).first().click(); await btn(page, 'Check', '#pracBody').click(); await lab.wait(1500);
  await lab.shot(page, 'mcq-checked');
  lab.ok('✓ Check answer gives a Next question button', await btn(page, 'Next question', '#pracFoot').isVisible().catch(() => false), await lab.text(page, '#pracFoot'));
  lab.ok('the right answer is counted', await page.evaluate(() => prac.right) === 1);
  const skip = btn(page, 'Show me the answer', '#pracFoot'); if (await skip.isVisible().catch(() => false)) { await skip.click(); await lab.wait(800); lab.ok('there is a way on to the next question', await btn(page, 'Next question', '#pracFoot').isVisible().catch(() => false), await lab.text(page, '#pracFoot')); }
  lab.ok('it is filed under Sorted', (await book(lab, kid.uid)).filter(m => m.cleared).length === 1); errs(lab, page);
}
// The ordinary session on a phone: wrong, almost, right, drawn, ticks, finish.
export async function practiceSession(lab) {
  const kid = await lab.student(); await four(lab, kid.uid);
  await mistake(lab, kid.uid, { id: 'mp', number: '9', question: 'Circle the triangle with a right angle in the figure.', pic: '<b>9.</b> Circle the triangle with a right angle.<br><svg width=500 height=150><polygon points="20,130 20,20 160,130" fill="none" stroke="#000"/><polygon points="220,130 290,20 360,130" fill="none" stroke="#000"/></svg>', ago: 9 });
  const v = ['wrong', 'partial', 'correct', 'correct', 'correct'], sent = [], old = lab.ai.chat;
  lab.ai.chat = (b, e) => { if (!isRetry(b)) return old(b, e); sent.push(b.messages.find(m => m.role === 'user').content); return JSON.stringify({ verdict: v[sent.length - 1], feedback: 'Reply ' + sent.length }); };
  const page = await lab.page({ user: kid, size: 'phone' }); await openBook(lab, page, 5); await lab.shot(page, 'book-phone');
  await btn(page, 'Practise all', '#mistTools').click(); await lab.wait(500); await lab.shot(page, 'practise-phone');
  await btn(page, 'Check my answer', '#pracFoot').click(); await lab.wait(300); lab.note('blank answer', await lab.text(page, '#toast')); lab.ok('a blank is not marked', sent.length === 0);
  for (let i = 0; i < 5; i++) {
    const q = await page.evaluate(() => pracCurrent().id);
    if (q === 'mp') {
      await page.locator('#pracBody .pdInk').scrollIntoViewIfNeeded(); await lab.wait(300); const b = await page.locator('#pracBody .pdInk').boundingBox();
      lab.note('tool in hand', await page.evaluate(() => prac.draw.tool)); await page.mouse.move(b.x + 20, b.y + 40); await page.mouse.down(); await page.mouse.move(b.x + 120, b.y + 90, { steps: 8 }); await page.mouse.up(); await lab.wait(200); await lab.shot(page, 'drawn-phone'); lab.ok('ink is kept', await page.evaluate(() => prac.draw.hasInk()));
    } else await page.fill('#pracAnswer', 'My answer ' + i);
    await btn(page, 'Check my answer', '#pracFoot').click(); lab.ok('marked ' + i, await lab.until(page, () => prac.revealed, null, 15000)); await lab.wait(150);
    if (i < 2 || q === 'mp') await lab.shot(page, 'marked-' + i);
    await page.locator('#pracFoot button', { hasText: /Next question|Finish/ }).click();
  }
  await lab.wait(300); await lab.shot(page, 'finish-phone'); lab.ok('finish says 3 of 5', /3 of 5 right/.test(await lab.text(page, '#pracBody')), await lab.text(page, '#pracBody'));
  await btn(page, 'Done', '#pracFoot').click(); await lab.wait(800);
  const b = await book(lab, kid.uid); lab.ok('three are Sorted', b.filter(m => m.cleared).length === 3, b.map(m => [m.id, m.cleared])); lab.note('pictures sent per answer', sent.map(c => Array.isArray(c) ? c.filter(x => x.image_url).length : 0));
  lab.ok('nothing runs off the side', !(await lab.sideways(page)).length, await lab.sideways(page)); errs(lab, page);
}
// Chung GPT down in the middle of a practice.
export async function practiceAiDown(lab) {
  const kid = await lab.student(); await four(lab, kid.uid); const page = await lab.page({ user: kid, size: 'ipad' }); await openBook(lab, page, 4);
  lab.ai.chat = () => { throw lab.ai.fail(500, {}); }; lab.ai.gemini = () => { throw lab.ai.fail(500, {}); };
  await btn(page, 'Practise all', '#mistTools').click(); await page.fill('#pracAnswer', '24 beads'); await btn(page, 'Check my answer', '#pracFoot').click();
  const t = Date.now(); lab.ok('it gives up and says so', await lab.until(page, () => prac && prac.revealed, null, 70000)); lab.note('took', Date.now() - t); await lab.wait(300); await lab.shot(page, 'ai-down');
  lab.note(await lab.text(page, '#pracBody')); errs(lab, page);
}
