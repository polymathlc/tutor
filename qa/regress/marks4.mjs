/* Round 4: the book, the practice and the teacher's totals follow the marks. */
import { start, press, choose, ended, again, table, Q, book, taken, until, quiet, sheet, btn, openBook, mistake } from '../mark2-help.mjs';
const WORDS = ['iron nail', 'steel spoon', 'bar of cobalt', 'copper coin'], options = WORDS.map((text, i) => ({ label: String(i + 1), text }));
const mc = (n, option, said, verdict) => Q(String(n), verdict, verdict === 'correct' ? '2/2' : '0/2', { type: 'mcq', question: 'Which object in question ' + n + ' is a magnet?', options, option, answer: '(' + option + ') ' + WORDS[option - 1], studentAnswer: said, topic: 'Magnets', y: n - 1 });
const idle = (lab, page) => lab.until(page, () => !dirty && !savingNow, null, 15000);
const pick = async (lab, page, words) => { await page.locator('#pracBody .cmq-opt', { hasText: words }).click(); await page.locator('#pracBody .cmq-btn-check').click(); await lab.until(page, () => prac.revealed); return page.evaluate(() => prac.result.verdict); };
const judge = (lab, say) => { const old = lab.ai.chat; lab.ai.chat = async (b, e) => String(b.messages[0].content).includes('marking one question a student has come back to') ? JSON.stringify({ verdict: say(JSON.stringify(b.messages)), feedback: 'A word.' }) : old(b, e); };

/* 1 and 6. Marked again: another right option, and another name for the topic. Practice, the book and the tracker follow. */
export async function theBookFollowsTheMarks(lab) {
  const t = { 1: [mc(1, '2', '(1)', 'wrong'), mc(2, '1', '(1)', 'correct')] }; table(lab, t);
  const kid = await lab.student({ subject: 'science' }), { page } = await sheet(lab, kid, { subject: 'science', name: 'Magnets' }); await press(page); await ended(lab, page); await until(async () => (await book(lab, kid.uid)).length === 1);
  t[1] = [mc(1, '3', '(1)', 'wrong'), mc(2, '1', '(1)', 'correct')].map(q => ({ ...q, topic: 'Magnets and what they attract' })); await again(lab, page); await idle(lab, page);
  const m = await until(async () => { const x = (await book(lab, kid.uid))[0]; return /^\(3\)/.test(x.answer) && x; }); lab.ok('the option goes with the answer', m && m.option === '3', m && [m.answer, m.option]); lab.ok('the topic goes with the paper’s', m && m.topic === 'Magnets and what they attract', m && m.topic);
  // One filed before this, left with the old option.
  await mistake(lab, kid.uid, { id: 'old', number: '7', ago: 5, docId: 'gone', subject: 'science', type: 'mcq', question: 'Which old thing is a magnet?', options, option: '2', answer: '(3) bar of cobalt', studentAnswer: '(1)', topic: 'Magnets and what they attract' });
  await openBook(lab, page, 2); lab.ok('the tracker has one topic', await page.locator('.lot-card').count() === 1, await page.locator('.lot-card').allInnerTexts());
  await btn(page, 'Practise all', '#mistTools').click(); lab.ok('the answer on the card is right', await pick(lab, page, 'bar of cobalt') === 'correct'); await page.locator('#pracFoot button', { hasText: 'Next question' }).click(); lab.ok('…also in one filed before', await pick(lab, page, 'bar of cobalt') === 'correct'); quiet(lab, page);
}
/* 2. The exam box is changed after a marking, then more is marked. */
const box = first => async lab => {
  const t = { 1: [Q('1', 'correct', '2/2'), Q('2', 'correct', '2/2', { y: 1 }), Q('3', '', '0/2', { y: 2 }), Q('4', '', '0/3', { y: 3 })] }; table(lab, t);
  const { kid, page } = await start(lab, { pages: 1 }), tick = () => page.click('.markBlanksToggle input'), row = async () => (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data()?.tutorUsage || {};
  const same = async (what, want) => { let u; const ok = await until(async () => { await page.evaluate(() => usageFlush()); u = await row(); return want === [u.questions, u.correct, u.wrong || 0, u.blank || 0, u.awarded + '/' + u.total].join(' '); }, 8000); lab.ok(what, ok, u); };
  if (first) await tick(); await press(page); await ended(lab, page); await same('marked', first ? '4 2 2 0 4/9' : '4 2 0 2 4/4'); await tick(); await same('the box is changed: so are the teacher’s totals', first ? '4 2 0 2 4/4' : '4 2 2 0 4/9');
  t[1] = [t[1][0], t[1][1], Q('3', 'correct', '2/2', { y: 2 }), t[1][3]]; await again(lab, page, 'Mark remaining'); await same('the rest is marked', first ? '4 3 0 1 6/6' : '4 3 1 0 6/9'); quiet(lab, page);
};
export const blanksTickedAfterwards = box(false);
export const blanksUntickedAfterwards = box(true);
/* …and what was already stored wrongly is not shown to the teacher as it is. */
export async function noTotalUnderNothing(lab) {
  const kid = await lab.student({ name: 'Hana Yeo' }); await lab.db.collection('studentProfiles').doc(kid.uid).set({ tutorUsage: { marked: 2, worksheets: 1, questions: 8, correct: 5, wrong: -1, blank: 4, awarded: 10, total: 8 } }, { merge: true });
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop' }); await T.click('#peopleBtn'); await T.locator('.peopleRow', { hasText: 'Hana' }).click(); await lab.until(T, () => document.querySelector('#personModal.open .scoreLine')); const x = await T.evaluate(() => document.getElementById('personBody').innerText.replace(/\s+/g, ' '));
  lab.ok('no -1, no 125%, no 10 / 8', !/-1 |125%|10 \/ 8/.test(x) && /100%/.test(x), x.slice(0, 500)); quiet(lab, T);
}
/* 3. Sorted, asked again, and wrong: to redo again. Partly right stays sorted. The last page says what is so. */
export async function wrongAgainIsToRedo(lab) {
  const kid = await lab.student(); for (let i = 0; i < 3; i++) await mistake(lab, kid.uid, { id: 's' + i, number: String(i + 1), ago: i, question: 'Case ' + i + ': 72 beads in 3 groups?', cleared: true, sortedBy: 'pupil' });
  judge(lab, s => /Case 0/.test(s) ? 'wrong' : /Case 1/.test(s) ? 'partial' : 'correct'); const page = await lab.page({ user: kid }); await page.click('#mistakesBtn'); await lab.until(page, () => mistakesKnown() && mistakes.length === 3); await page.evaluate(() => pracStart(['s0', 's1', 's2']));
  for (const next of ['Next question', 'Next question', 'Finish']) { await page.fill('#pracAnswer', '7'); await btn(page, 'Check my answer', '#pracFoot').click(); await lab.until(page, () => prac.revealed); if (next === 'Next question' && await page.evaluate(() => prac.i === 0)) lab.ok('it says where the question went', /It goes back to the start: right twice in a row, two weeks apart, and it is out/.test(await page.evaluate(() => document.body.innerText)) ); await btn(page, next, '#pracFoot').click(); }
  const end = (await lab.text(page, '#pracBody')).replace(/\s+/g, ' '); lab.ok('the last page: one to redo, two still sorted', /1 of 3 right/.test(end) && /One is under “Still to redo”/.test(end) && /2 you had sorted before are still in Sorted/.test(end), end); await btn(page, 'Done', '#pracFoot').click();
  lab.ok('the wrong one is to be done again, the others are sorted', await until(async () => (await book(lab, kid.uid)).filter(m => !m.cleared).map(m => m.id).join() === 's0'), (await book(lab, kid.uid)).map(m => [m.id, m.cleared])); lab.ok('…and is on the screen', await lab.until(page, () => [...document.querySelectorAll('#mistList .mistCard')].map(c => c.dataset.mid).join() === 's0')); quiet(lab, page);
}
/* 5. Taken out of the book, a question stays out, until a new go at the paper gets it wrong. */
export async function whatIsRemovedStaysRemoved(lab) {
  const t = { 1: [Q('1', 'wrong', '0/2'), Q('2', 'wrong', '0/2', { y: 1 }), Q('3', '', '0/2', { y: 2 })] }; table(lab, t); const { kid, page } = await start(lab, { pages: 1 }); page.on('dialog', d => d.accept().catch(() => {})); const have = async () => (await book(lab, kid.uid)).map(m => m.number).sort().join();
  await press(page); await ended(lab, page); await until(async () => await have() === '1,2'); await idle(lab, page); await openBook(lab, page, 2); await until(async () => (await book(lab, kid.uid)).every(m => m.imagePath)); await lab.until(page, () => mistakes.every(m => m.imagePath));
  await page.locator('.mistCard', { hasText: 'shape 1' }).locator('button', { hasText: 'Remove' }).click(); await page.waitForFunction(() => { const y = document.getElementById('delYes'); return y && !y.disabled && document.getElementById('delModal').classList.contains('open'); }); await page.click('#delYes'); lab.ok('it is out', await until(async () => await have() === '2')); const note = (await taken(lab, kid.uid))[0]; lab.ok('what is left behind points at no picture', note && !note.imagePath && !note.blocks.length && !note.createdAt, note); lab.ok('…and the pictures are gone', await until(async () => !(await lab.bucket.getFiles({ prefix: 'tutor-mistakes/' + kid.uid + '/' + note.id }))[0].length));
  await page.evaluate(() => { showView('ws'); openBuddy('marking'); }); t[1] = [t[1][0], t[1][1], Q('3', 'correct', '2/2', { y: 2 })]; await again(lab, page, 'Mark remaining'); await idle(lab, page); lab.ok('the rest is marked: still out', await have() === '2', await have());
  t[1][0] = { ...t[1][0], studentAnswer: 'my answer to 1, read again', feedback: 'Other words.' }; await again(lab, page); await idle(lab, page); lab.ok('all is marked again: still out', await have() === '2', await have());
  await page.reload(); await lab.until(page, () => mistakesKnown()); lab.ok('and on another visit, for the teacher too', await page.evaluate(() => mistakes.length) === 1 && await until(async () => (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data().tutorMistakeCount === 1));
  await page.evaluate(() => loadWorksheets(true)); await lab.openWs(page, await page.evaluate(() => worksheets[0].id)); await page.evaluate(() => openBuddy('marking')); await page.locator('#buddyFoot button', { hasText: 'Practise again' }).click(); await lab.until(page, () => !marking.items.length && !dirty && !savingNow);
  await lab.write(page, 1, [[60, 600], [200, 605], [300, 600]]); await press(page); await ended(lab, page); lab.ok('a new go, wrong again: it is back', await until(async () => await have() === '1,2'), await have()); lab.ok('…with a picture', await until(async () => (await book(lab, kid.uid)).every(m => m.imagePath && m.createdAt), 20000)); quiet(lab, page);
}
whatIsRemovedStaysRemoved.limit = 120000;
/* 7. "3." is followed by "4(a)": the picture of question 3 ends where 4 begins. */
export async function aPictureEndsBeforeFourA(lab) {
  table(lab, { 1: [Q('3', 'wrong', '0/2', { question: 'AAAA Find the sum of the two numbers.' }), Q('4(a)', 'correct', '2/2', { y: 2, question: 'BBBB Find the area of the square.' })] }); const kid = await lab.student(), p = t => '<p style="margin:20px 0 120px">' + t + '</p>';
  const { page } = await sheet(lab, kid, { pdf: await lab.pdf(['<h2>Maths practice</h2>' + p('<b>3.</b> AAAA Find the sum of the two numbers.') + p('<b>4(a)</b> BBBB Find the area of the square.') + p('<b>5.</b> DDDD A box has 3 pens.')]) }); await press(page); await ended(lab, page); await openBook(lab, page, 1);
  const band = await page.evaluate(async () => { const m = mistakes[0], src = await qbSourceFor(m), items = await qbItemsOf((await src.src(1)).page), at = QBand.locate(items, 3, { words: m.question }); return items.filter(i => i.y >= at.top && i.y <= at.bot).map(i => i.s).join(' '); }); lab.ok('the picture holds question 3 alone', /AAAA/.test(band) && !/BBBB/.test(band), band); quiet(lab, page);
}
