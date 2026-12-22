/* The marks after something changed: a tick in a box, more written, a page read again, a second device, the next paper. */
import { press, choose, ended, table, marks, Q, R, KEY, ink, quiet, until, shown, score, sheet, start, book, filed, again, door } from '../mark2-help.mjs';
const PCT = { lo: 'P5.PCT.1.3', topic: 'Percentage' }, FR = { lo: 'P5.FR.2.6', topic: 'Fractions: Four Operations' };
const row = async (lab, uid) => (await lab.db.collection('studentProfiles').doc(uid).get()).data();
/* The exam-conditions box, ticked after the marking: the pupil's report and the teacher's table are of one paper. */
export async function theBoxAndTheTeachersTable(lab) {
  table(lab, { 1: [Q('1', 'correct', '2/2', PCT), Q('2', '', '0/3', { y: 1, ...PCT }), Q('3', 'correct', '1/1', { y: 2, ...PCT })] });
  const { kid, id, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); const cell = async () => { const e = (await row(lab, kid.uid)).tutorLos?.[id]; return e && JSON.stringify(e.r); };
  await until(cell); lab.note('teacher before', await cell()); await page.click('.markBlanksToggle input'); await lab.wait(300);
  lab.ok('the pupil’s panel says 3 / 6', /^3 \/ 6/.test(await lab.text(page, '#markSummary .scoreLine')), await lab.text(page, '#markSummary .scoreLine'));
  await until(async () => (await lab.saved(id)).score.attempted === 3); lab.note('saved', (await lab.saved(id)).score, (await lab.saved(id)).diagnostic.rows); await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await page.reload(); await lab.signIn(page); await lab.wait(3000);
  const c = await cell(); lab.ok('the teacher’s objective table says the same', /3=|2=0\/3/.test(c) && !/2=-/.test(c), c);
  await page.click('#progressBtn'); await lab.wait(500); lab.note('progress', await page.evaluate(() => document.querySelector('#progressBody .repTotal').innerText.replace(/\s+/g, ' '))); quiet(lab, page);
}
/* Half the paper, marked; the other half, "Mark remaining". The teacher reads the counters. */
export async function halfThenTheRest(lab) {
  const t = { 1: [Q('1', 'correct', '2/2'), Q('2', 'wrong', '0/2', { y: 1 }), Q('3', '', '0/2', { y: 2 }), Q('4', '', '0/2', { y: 3 })] }; table(lab, t); const { kid, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page);
  t[1] = [Q('1', 'wrong', '0/2'), Q('2', 'wrong', '0/2', { y: 1 }), Q('3', 'correct', '2/2', { y: 2 }), Q('4', 'partial', '1/2', { y: 3 })]; await again(lab, page, 'Mark remaining');
  lab.ok('5 out of 8', await score(page) === '5/8', await shown(page)); await page.evaluate(() => usageFlush()); await lab.wait(700); const u = (await row(lab, kid.uid)).tutorUsage; lab.note(u);
  lab.ok('the teacher sees 4 questions', u.questions === 4, u.questions); lab.ok('…none left blank', !u.blank, u.blank); lab.ok('…5 out of 8 marks', u.awarded === 5 && u.total === 8, [u.awarded, u.total]); quiet(lab, page);
}
/* Two papers on two objectives of one topic. */
export async function howManyPapers(lab) {
  const kid = await lab.student(); let page; for (const [i, lo] of ['P5.PCT.1.3', 'P5.PCT.1.4', 'P5.PCT.1.5'].entries()) { table(lab, { 1: [Q('1', i ? 'correct' : 'wrong', (i ? 2 : 0) + '/2', { lo, topic: 'Percentage' })] }); const s = await sheet(lab, kid, { name: 'Paper ' + (i + 1) }); page = s.page; await press(page); await ended(lab, page); await until(async () => (await lab.saved(s.id)).score?.attempted); }
  await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await page.evaluate(() => loadWorksheets(true)); await lab.wait(1500); await page.click('#progressBtn'); await lab.wait(400);
  const g = await page.evaluate(() => [...document.querySelectorAll('#progressBody .diagTable tr')].map(x => [...x.cells].map(c => c.innerText.replace(/\s+/g, ' ')).join(' ; '))); lab.note(g.join(' || ')); await lab.shot(page, 'papers');
  lab.ok('Percentage was on 3 papers', /^Percentage[^;]*;[^;]*; 3 ;/.test(g.find(x => /^Percentage/.test(x))), g.find(x => /^Percentage/.test(x))); quiet(lab, page);
}
/* The answers shaded on the Optical Answer Sheet; the questions are on another page. */
export async function theAnswerSheet(lab) {
  const mc = (n, y) => ({ type: 'mcq', question: 'Question ' + n + ': which of these is right for number ' + n + '?', options: [1, 2, 3, 4].map(i => ({ label: String(i), text: 'thing ' + n + i })), option: '2', answer: 'thing ' + n + '2', y, ...PCT });
  table(lab, { 1: [1, 2, 3, 4].map((n, y) => Q(String(n), '', '0/1', mc(n, y))), 2: [1, 2, 3, 4].map((n, y) => Q(String(n), n === 3 ? 'wrong' : 'correct', (n === 3 ? 0 : 1) + '/1', { type: 'mcq', question: 'Question ' + n + ' on the Optical Answer Sheet', options: [], option: '2', answer: '(2)', studentAnswer: n === 3 ? '(4)' : '(2)', y })) });
  const { kid, page } = await start(lab, { pages: 2 }); await press(page); await ended(lab, page); lab.note(await shown(page)); lab.note(await page.evaluate(() => document.getElementById('markSummary').innerText.replace(/\s+/g, ' '))); await lab.wait(1500); lab.note('book', await filed(lab, kid.uid), (await book(lab, kid.uid)).map(m => m.number + (m.skipped ? ' skipped' : ' ' + m.verdict)));
  lab.ok('four questions, not eight', await page.evaluate(() => marking.items.length) === 4, await shown(page)); lab.ok('…and only question 3 is a mistake', await filed(lab, kid.uid) === '3', await filed(lab, kid.uid)); await lab.shot(page, 'oas'); quiet(lab, page);
}
/* A marker that could not read the writing, leaves out a mark, ends a word with a full stop. */
export async function untidyReplies(lab) {
  table(lab, { 1: [Q('1', 'correct', '2/2'), Q('2', '', '0/2', { y: 1, studentAnswer: 'unclear' }), Q('3', 'Correct.', '1/1', { y: 2 }), Q('4', 'wrong', '', { y: 3 }), Q('5', 'almost', '1/2', { y: 4 }), Q('6', 'wrong.', '0/3', { y: 5 })] });
  const { kid, id, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); lab.note(await shown(page)); lab.note(await page.evaluate(() => document.getElementById('markSummary').innerText.replace(/\s+/g, ' '))); await lab.shot(page, 'untidy'); await lab.wait(1200); lab.note('book', await filed(lab, kid.uid), (await lab.saved(id)).score);
  const c = await page.evaluate(() => markTally()); lab.ok('every answered question is counted right, nearly or wrong', c.correct + c.partial + c.wrong === 6, c); lab.ok('“Correct.” is right', /3:correct/.test(await shown(page)), await shown(page)); lab.ok('“wrong.” is in the book', /6/.test(await filed(lab, kid.uid)), await filed(lab, kid.uid)); quiet(lab, page);
}
/* The next paper is opened while this one is marked, and the late replies come. */
export async function lateRepliesStayHome(lab) {
  const d = door(); let first = true; marks(lab, async p => { if (first) { if (p > 1) await d; return R([Q('A' + p, 'wrong', '0/9', { question: 'First paper question on page ' + p })]); } return R([Q('B' + p, 'correct', '1/1', { question: 'Second paper question on page ' + p })]); });
  const { kid, id, page } = await start(lab, { pages: 3, name: 'First' }), two = await lab.worksheet(kid, { name: 'Second', pageCount: 2, body: { annotations: [ink(1), ink(2)], hints: [], chat: [], marking: { items: [] }, key: KEY } });
  await press(page); await lab.until(page, () => marking.pages?.[1] === 'done', null, 20000); await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await page.evaluate(() => loadWorksheets(true)); await lab.openWs(page, two); await page.evaluate(() => openBuddy('marking')); first = false; d.open(); await press(page); await ended(lab, page); await lab.wait(1500);
  lab.ok('the second paper has only its own', await shown(page) === 'B1:correct 1/1 | B2:correct 1/1', await shown(page)); const s = await lab.saved(id); lab.note('first', s.score, s.body.marking.items.map(i => i.number), s.body.marking.unread); lab.note('book', await filed(lab, kid.uid));
  await page.click('#backBtn'); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); lab.note(await shown(page), await page.evaluate(() => marking.unread)); await page.click('.markUnread .btn'); await ended(lab, page); lab.note(await shown(page)); quiet(lab, page);
}
/* The same paper marked on two devices, one after the other, with other answers. */
export async function twoDevicesTwoMarkings(lab) {
  const t = { 1: [Q('1', 'wrong', '0/2', PCT), Q('2', 'correct', '1/1', { y: 1, ...PCT })] }; table(lab, t); const { kid, id, page } = await start(lab, { pages: 1 }), b = await lab.page({ user: kid }); await lab.openWs(b, id); await b.evaluate(() => openBuddy('marking'));
  await press(page); await ended(lab, page); await until(async () => (await lab.saved(id)).score?.attempted === 2);
  t[1] = [Q('1', 'correct', '2/2', PCT), Q('2', 'correct', '1/1', { y: 1, ...PCT })]; await lab.write(b, 1, [[60, 600], [200, 605], [300, 600]]); await b.evaluate(() => openBuddy('marking')); await lab.wait(500);
  const foot = await b.evaluate(() => document.getElementById('buddyFoot').innerText.replace(/\s+/g, ' ')); lab.note(foot); await press(b); await lab.wait(300); if (await b.locator('.markChoiceBtn').count()) await b.click('.markChoiceBtn:has-text("Remark all")'); await lab.until(b, () => marking.running); await ended(lab, b); await lab.wait(3000);
  const s = await lab.saved(id); lab.ok('the newest marking is saved', s.score.correct === 2 && s.body.marking.items[0].verdict === 'correct', s.score); await lab.write(page, 1, [[60, 700], [200, 705], [300, 700]]); await lab.wait(4000); lab.ok('the first device shows it too', /1:correct/.test(await shown(page)), await shown(page)); lab.ok('…and the paper keeps it', (await lab.saved(id)).score.correct === 2, (await lab.saved(id)).score);
  lab.ok('question 1 is sorted', (await book(lab, kid.uid)).every(m => m.cleared), await filed(lab, kid.uid)); lab.note('teacher', JSON.stringify((await row(lab, kid.uid)).tutorLos)); quiet(lab, page); quiet(lab, b);
}
/* A set of questions about a passage printed on the page before. */
export async function theMarkerSeesThePassage(lab) {
  let asked = []; const kid = await lab.student({ subject: 'english' }); table(lab, { 1: [], 2: [Q('1', 'correct', '1/1')] }); const chat = lab.ai.chat; lab.ai.chat = (b, e) => { const u = b.messages.find(m => m.role === 'user')?.content; if (/picture is page 2/.test(JSON.stringify(u))) asked.push({ pics: (u || []).filter?.(x => x.type === 'image_url').length, passage: /ZEBRAFISH/i.test(JSON.stringify(b)) }); return chat(b, e); };
  const { page } = await sheet(lab, kid, { subject: 'english', pages: 2, pdf: await lab.pdf(['<h2>Passage</h2><p>Mei Ling kept a ZEBRAFISH in a jar.</p>', '<h2>Questions</h2><p>1. What did Mei Ling keep in the jar?</p>']) }); await press(page); await ended(lab, page); lab.note(asked); lab.ok('the page with the questions is marked with the passage in hand', asked.some(a => a.pics > 1 || a.passage), asked); quiet(lab, page);
}
