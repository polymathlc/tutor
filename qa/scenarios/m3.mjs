import { start, press, choose, ended, marks, until, paper, ink, KEY } from '../help-marking.mjs';
import { book, openBook, btn, mistake, mcq, poll } from '../practice-help.mjs';
import { quiet, Q, R, table, shown, line, usage } from '../marks-kit.mjs';
const subj = async (lab, o) => { const kid = await lab.student({ subject: o.subject }), id = await lab.worksheet(kid, { name: o.name, subject: o.subject, level: 'P5', pageCount: o.pages || 1, pdf: o.pdf, body: { annotations: Array.from({ length: o.pages || 1 }, (_, i) => ink(i + 1)), hints: [], chat: [], marking: { items: [] }, key: { ...KEY, ...(o.key || {}) } } }), page = await lab.page({ user: kid, ...(o.page || {}) }); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); return { kid, id, page }; };

/* An English paper: is there a score for it in the tracker, as there is in My progress? */
export async function englishHasAScoreInTheTracker(lab) {
  table(lab, { 1: [Q('1', 'correct', '1/1', { topic: 'Grammar: tenses', answer: 'has gone', studentAnswer: 'has gone' }), Q('2', 'wrong', '0/1', { y: 1, topic: 'Grammar: tenses', answer: 'were', studentAnswer: 'was' }), Q('3', 'correct', '2/2', { y: 2, topic: 'Comprehension' })] });
  const { page } = await subj(lab, { name: 'English paper', subject: 'english' }); await press(page); await ended(lab, page); lab.note(await line(page)); await lab.wait(2500);
  await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await lab.wait(500);
  await page.evaluate(() => openProgress()); const prog = await lab.text(page, '#progressBody'); lab.note('progress', prog?.slice(0, 700)); lab.ok('My progress says 75%', /75%/.test(prog)); await lab.shot(page, 'english-progress'); await page.evaluate(() => closeProgress());
  await openBook(lab, page, 1); await lab.wait(500); const t = await lab.text(page, '#lotHost'); lab.note('tracker', t?.slice(0, 700)); await lab.shot(page, 'english-tracker');
  lab.ok('the tracker does not say no paper has been marked', !/once a paper is marked/i.test(t)); quiet(lab, page);
}
/* A Chinese paper and a science paper, in their own words. */
export async function chinesePaper(lab) {
  table(lab, { 1: [Q('一', 'correct', '2/2', { topic: '词语', question: '选出正确的答案。', answer: '（2）高兴', type: 'mcq', option: '2', options: [{ label: '1', text: '难过' }, { label: '2', text: '高兴' }], studentAnswer: '（2）' }), Q('二(1)', 'partial', '1.5/3', { y: 1, topic: '阅读理解', question: '为什么小明很高兴？', answer: '因为他考试得了第一名。', studentAnswer: '因为他考的好。', feedback: '意思对了，可是“考的好”应该是“考得好”。' }), Q('二(2)', 'wrong', '0/2', { y: 2, topic: '阅读理解。', question: '为什么妈妈哭了？', answer: '因为她很感动。', studentAnswer: '因为她难过。', feedback: '再读一次第二段。' })] });
  const { kid, page } = await subj(lab, { name: '华文练习', subject: 'chinese', page: { size: 'ipad' } }); await press(page); await ended(lab, page); const l = await line(page); lab.note(await shown(page), l); lab.ok('3.5 / 7', /^3\.5 \/ 7/.test(l.score), l);
  await page.evaluate(() => openReport()); await lab.wait(300); lab.note(await page.evaluate(() => reportAsText())); await lab.shot(page, 'chinese-report');
  await until(async () => (await book(lab, kid.uid)).length === 2); lab.note((await book(lab, kid.uid)).map(m => m.number)); quiet(lab, page);
}
/* ✓ Check on a whiteboard card. */
export async function typedAnswersOnTheBoard(lab) {
  const kid = await lab.student(); const T = [['a', '36 cm²', '36cm2', 'right'], ['b', '100 cm³', '100cm3', 'right'], ['c', 'Heat travels from A to B.', 'Heat travels from B to A.', 'not'], ['d', 'has gone', 'have gone', 'not'], ['e', '12 - x', 'x - 12', 'not'], ['f', '4000', '4 thousands', 'right'], ['g', '24 beads', '72 ÷ 3 = 24', 'right'], ['h', '3 and 5', '5 and 3', 'right'], ['i', 'Tube A', 'Tube', 'not']];
  for (const [i, t] of T.entries()) await mistake(lab, kid.uid, { id: 'm' + t[0], number: String(i + 1), question: 'Question ' + t[0] + ' of the test paper asks for its answer.', answer: t[1], studentAnswer: 'zzz', ago: i });
  const page = await lab.page({ user: kid }); await openBook(lab, page, T.length); await btn(page, 'on a whiteboard', '#mistTools').click(); await page.click('#wbTargetOpen'); lab.ok('nine cards', await lab.until(page, () => wb.rec && wb.inst.board().items.length === 9));
  for (const [k, key, typed, want] of T) { const card = page.locator('.wbItem.wb_q', { hasText: 'Question ' + k + ' of' }); await card.locator('.wbQInput').evaluate((n, v) => { n.value = v; }, typed); await card.locator('button', { hasText: 'Check' }).evaluate(n => n.click()); const r = await page.evaluate(m => wb.inst.board().items.find(i => i.mid === m).verdict, 'm' + k);
    lab.ok('"' + key + '" ← "' + typed + '" is ' + want, want === 'right' ? r === 'right' : r !== 'right', r); }
  await lab.wait(300); await lab.shot(page, 'board'); quiet(lab, page);
}

/* Each mistake's picture is of the question it is about. */
export async function thePictureIsOfTheQuestion(lab) {
  const pdf = await lab.pdf(['<h2>Section A</h2><p style="margin:18px 0 90px"><b>1.</b> AAAA Which of these is the largest number?</p><p style="margin:18px 0 90px"><b>2.</b> BBBB Which of these is the smallest number?</p><h2>Section B</h2><p style="margin:18px 0 90px"><b>1.</b> CCCC A baker packs 72 tarts into boxes of 3.</p><p style="margin:18px 0 90px"><b>2.</b> DDDD A square has sides of 4 cm.</p>', '<h2>Section C</h2><p style="margin:18px 0 90px"><b>3.</b> EEEE How many legs has an insect?</p><p style="margin:18px 0 90px"><b>10.</b> FFFF Name the process.</p>']);
  table(lab, { 1: [Q('1', 'correct', '1/1', { question: 'AAAA Which of these is the largest number?' }), Q('2', 'correct', '1/1', { y: 1, question: 'BBBB Which of these is the smallest number?' }), Q('1', 'wrong', '0/2', { y: 4, question: 'CCCC A baker packs 72 tarts into boxes of 3.' }), Q('2', 'correct', '2/2', { y: 5, question: 'DDDD A square has sides of 4 cm.' })], 2: [Q('3', 'wrong', '0/1', { question: 'EEEE How many legs has an insect?' }), Q('10', 'wrong', '0/1', { y: 2, question: 'FFFF Name the process.' })] });
  const { kid, page } = await subj(lab, { name: 'Two sections', subject: 'math', pages: 2, pdf }); await press(page); await ended(lab, page);
  await until(async () => { const b = await book(lab, kid.uid); return b.length === 3 && b.every(m => m.imagePath); }, 25000); const b = await book(lab, kid.uid); lab.note(b.map(m => [m.number, m.question.slice(0, 5), m.shot, m.imagePath && 'pic']));
  await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await openBook(lab, page, 3); await lab.wait(1500); await page.evaluate(() => document.querySelector('#mistList').scrollIntoView()); await lab.wait(1500); await lab.shot(page, 'pictures', { full: true });
  // the band the picture was cut from, read off the PDF's own words
  lab.ok('Section B question 1 has Section B’s question 1 in its picture', await page.evaluate(async () => { const m = mistakes.find(x => /^CCCC/.test(x.question)); const src = await qbSourceFor(m), pg = await src.src(1), items = await qbItemsOf(pg.page), band = QBand.locate(items, 1, {}); return items.filter(i => i.y >= band.top && i.y <= band.bot).map(i => i.s).join(' '); }).then(t => { lab.note('cut round', t); return /CCCC/.test(t); })); quiet(lab, page);
}
/* A science paper with its own key, MCQs and a drawn picture. */
export async function scienceWithAKey(lab) {
  const opts = ['evaporation', 'condensation', 'melting', 'freezing'].map((text, i) => ({ label: String(i + 1), text }));
  table(lab, { 1: [Q('1', 'wrong', '0/2', { type: 'mcq', options: opts, option: '2', answer: '(2) condensation', studentAnswer: '(1)', keyed: true, topic: 'Water and its 3 States', lo: 'wat-change', tag: 'nope', question: 'Water droplets form on the outside of a cold glass. What is this process?' }), Q('2', 'correct', '2/2', { y: 1, type: 'mcq', options: opts, option: '1', answer: '(1) evaporation', studentAnswer: '(1)', keyed: true, lo: 'wat-change' }), Q('3', 'partial', '1/2', { y: 2, lo: 'wat-evap', topic: '', keyed: false, answer: 'The wind increases the rate of evaporation.', studentAnswer: 'The wind dries it.' }), Q('4', 'wrong', '0/2', { y: 3, lo: 'P6.FR.1.1', topic: 'Made up topic' })] });
  const { kid, id, page } = await subj(lab, { name: 'Science SA2', subject: 'science', key: { rows: [{ number: '1', answer: '2', working: '', marks: '2' }] } }); await press(page); await ended(lab, page); lab.note(await shown(page), await line(page)); lab.note('keyed', await page.evaluate(() => marking.items.map(i => [i.keyed, i.topic, i.lo, i.tag])));
  await page.evaluate(() => openReport()); lab.note(await page.evaluate(() => reportAsText())); await page.evaluate(() => closeReport());
  await page.evaluate(() => document.querySelector('.adv-celebration')?.remove()); await btn(page, 'Objective report', '#markSummary').click(); await lab.wait(1200); lab.note('objective report', await lab.text(page, '.lpBack')); await lab.shot(page, 'objective-report'); await page.keyboard.press('Escape');
  await until(async () => (await book(lab, kid.uid)).length === 3); await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await openBook(lab, page, 3); lab.note((await lab.text(page, '#lotHost')).slice(0, 900)); await lab.shot(page, 'science-tracker'); quiet(lab, page);
}
