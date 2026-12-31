/* ✏️ Practise: a mark belongs to the question it was asked about, and there is always a way on and a way out. */
import { quiet, mistake, mcq, book, cleared, once, fortnight, openBook, btn, marks } from '../practice-help.mjs';
const three = async (lab, uid) => { for (const [i, n] of ['Alpha', 'Bravo', 'Charlie'].entries()) await mistake(lab, uid, { id: 'm' + i, number: String(i + 1), question: n + ' shares 72 beads into 3 groups. How many are in each?', ago: i }); };
export async function aMarkStaysWithItsQuestion(lab) {
  const kid = await lab.student(); await three(lab, kid.uid); marks(lab, 1500);
  const page = await lab.page({ user: kid }); await openBook(lab, page, 3);
  // While an answer is being marked, the answer cannot be shown over it.
  await btn(page, 'Practise all', '#mistTools').click(); await page.fill('#pracAnswer', '24 beads'); await btn(page, 'Check my answer', '#pracFoot').click();
  lab.ok('"Show me the answer" waits for the mark', await btn(page, 'Show me the answer', '#pracFoot').isDisabled());
  lab.ok('the mark arrives on question 1', await lab.until(page, () => prac.revealed && prac.i === 0 && prac.right === 1));
  await btn(page, 'Next question', '#pracFoot').click();
  // Stopping, and starting on another question, before the mark is back.
  const second = await page.evaluate(() => pracCurrent().id); await page.fill('#pracAnswer', '24 beads'); await btn(page, 'Check my answer', '#pracFoot').click(); await btn(page, 'Stop', '#pracFoot').click();
  await page.evaluate(() => pracStart(['m2'])); await page.fill('#pracAnswer', 'still thinking');
  lab.ok('the answer that was right is filed although practice was stopped: right once, and back in two weeks', await once(lab, kid.uid, second), (await book(lab, kid.uid)).map(m => [m.id, m.run, m.due, m.cleared]));
  await lab.wait(300); const now = await page.evaluate(() => [prac.revealed, prac.done, pracCurrent().id, document.getElementById('pracAnswer').value]);
  lab.ok('…and the other question is not marked by it', !now[0] && now[1] === 0 && now[2] === 'm2' && now[3] === 'still thinking', now);
  lab.ok('it is still to redo', (m => !m.cleared && !m.run)((await book(lab, kid.uid)).find(m => m.id === 'm2')));
  // Two weeks later it is asked again; right again, and only now it is out.
  await btn(page, 'Stop', '#pracFoot').click(); lab.ok('two weeks on, it is asked again', await fortnight(lab, page, kid.uid, second));
  await page.evaluate(i => pracStart([i]), second); await page.fill('#pracAnswer', '24 beads'); await btn(page, 'Check my answer', '#pracFoot').click(); await lab.until(page, () => prac.revealed);
  const said = await lab.text(page, '#pracBody'); lab.ok('it says that it has left the mistakes', /Right twice in a row, two weeks apart\. It has left your mistakes\./.test(said), said); lab.ok('and it is sorted', await cleared(lab, kid.uid, second)); quiet(lab, page);
}
export async function multipleChoiceNeverGoesDead(lab) {
  const kid = await lab.student(); for (let i = 0; i < 3; i++) await mcq(lab, kid.uid, i);
  const page = await lab.page({ user: kid, size: 'phone' }); await openBook(lab, page, 3); await btn(page, 'Practise all', '#mistTools').click();
  lab.ok('there is a Stop on a multiple-choice question', await btn(page, 'Stop', '#pracFoot').isVisible()); lab.ok('…and a ✕ in the heading', await page.locator('#pracX').isVisible());
  await page.locator('#pracBody label', { hasText: '21' }).first().click();
  await page.evaluate(() => loadMistakes(true));      // the book is read again: every row is a new object
  await btn(page, 'Check', '#pracBody').click(); lab.ok('Check still leads on to the next question', await lab.until(page, () => prac.revealed && prac.right === 1 && [...document.querySelectorAll('#pracFoot button')].some(b => /Next question/.test(b.textContent)), null, 5000), await lab.text(page, '#pracFoot'));
  lab.ok('right once: it comes back in two weeks, and the page says so', await once(lab, kid.uid, 'q0') && /Right once\. It comes back on \d+ \w{3}\./.test(await lab.text(page, '#pracBody')), await lab.text(page, '#pracBody')); await btn(page, 'Next question', '#pracFoot').click();
  await page.evaluate(() => { mistakes = []; pracRender(); }); lab.ok('a book that could not be read does not end the practice', await page.evaluate(() => !!prac && pracCurrent().id === 'q1'));
  await page.evaluate(() => document.querySelector('.adv-celebration')?.remove()); await page.click('#pracX'); lab.ok('✕ closes it', !(await page.evaluate(() => document.getElementById('pracModal').classList.contains('open')))); quiet(lab, page);
}
export async function whenNoOneCanMark(lab) {
  const kid = await lab.student(); await three(lab, kid.uid); const page = await lab.page({ user: kid, size: 'ipad' }); await openBook(lab, page, 3);
  await page.evaluate(() => { window.askGemini = async () => { throw new Error('ChatGPT API error 429: the account is out of credit (quota). Kimi: 402. Gemini: billing.'); }; });
  await btn(page, 'Practise all', '#mistTools').click(); await page.fill('#pracAnswer', '24 beads'); await btn(page, 'Check my answer', '#pracFoot').click(); await lab.until(page, () => prac.revealed);
  const says = await lab.text(page, '#pracBody'); lab.ok('no engine names, codes or bills', !/ChatGPT|Kimi|Gemini|quota|credit|billing|\b4\d\d\b/i.test(says), says); lab.ok('nothing is called right or wrong', await page.evaluate(() => prac.right === 0 && !prac.result.verdict)); lab.ok('there is a way on', await btn(page, 'Next question', '#pracFoot').isVisible()); quiet(lab, page);
}
