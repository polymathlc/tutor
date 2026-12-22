import { start, press, choose, ended, marks, until, paper, ink, KEY } from '../help-marking.mjs';
import { book, openBook, btn, mistake, mcq, poll } from '../practice-help.mjs';
import { quiet, Q, R, table, shown, line, usage } from '../marks-kit.mjs';
const subj = async (lab, o) => { const kid = await lab.student({ subject: 'both' }), id = await lab.worksheet(kid, { name: o.name, subject: o.subject, level: 'P5', pageCount: o.pages || 1, pdf: o.pdf, body: { annotations: Array.from({ length: o.pages || 1 }, (_, i) => ink(i + 1)), hints: [], chat: [], marking: { items: [] }, key: { ...KEY, ...(o.key || {}) } } }), page = await lab.page({ user: kid, ...(o.page || {}) }); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); return { kid, id, page }; };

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
/* Shapes a marker sometimes sends. */
export async function oddFields(lab) {
  table(lab, { 1: [Q('1', 'partial', '1/1'), Q('2', 'Correct', '2 / 2', { y: 1 }), Q('3', 'incorrect', '0/2', { y: 2 }), Q('4', 'wrong', '0/2', { y: 3, studentAnswer: '(blank)', feedback: 'You left this blank.' }), Q('5', 'correct', '2/2 marks', { y: 4 }), Q('6', 'correct', '1½/1½', { y: 5 }), Q('7', 'partial', '½/1', { y: 6 })] });
  const { kid, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); await lab.wait(1200); lab.note(await shown(page), await line(page)); lab.note((await book(lab, kid.uid)).map(m => m.number + m.verdict)); await lab.shot(page, 'odd'); quiet(lab, page);
}
/* Exam conditions: what is counted, filed and rewarded. */
export async function examConditions(lab) {
  table(lab, { 1: [Q('1', 'correct', '2/2'), Q('2', '', '0/3', { y: 1 }), Q('3', 'correct', '1/1', { y: 2 }), Q('4', '', '0/2', { y: 3 }), Q('5', '', '0/2', { y: 4 })] });
  const { kid, id, page } = await start(lab, { pages: 1 }); await page.click('.markBlanksToggle input'); await press(page); await ended(lab, page); await lab.wait(3000);
  const l = await line(page); lab.note(await shown(page), l); lab.ok('3 out of 10', /^3 \/ 10/.test(l.score), l);
  const asked = lab.ai.log.filter(x => x.kind === 'responses').map(x => { const c = x.body.input?.[0]?.content?.[0]?.text; try { return JSON.parse(c).studentAnswer; } catch { return c; } }); lab.note('sent for a reward', asked);
  lab.ok('no blank is sent to be rewarded', !asked.some(a => /blank/.test(a)), asked);
  lab.note('book', (await book(lab, kid.uid)).map(m => [m.number, m.verdict, m.skipped, m.studentAnswer, m.answer])); await lab.wait(4000); lab.note('usage', await usage(lab, kid.uid)); const s = await lab.saved(id); lab.note('saved', s.score, s.diagnostic?.rows);
  const p = (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data(); lab.note('teacher objective rows', p.tutorLos);
  await page.click('.markBlanksToggle input'); await lab.wait(3500); lab.note('unticked', await line(page), (await lab.saved(id)).score); await page.evaluate(() => openReport()); await lab.shot(page, 'exam-report'); quiet(lab, page);
}
/* Thirty pages, four questions each, three wrong here and there. */
export async function thirtyPages(lab) {
  lab.ai.times.chatFirst = 150; lab.ai.times.chatToken = 0; lab.ai.times.respFirst = 20; lab.ai.times.respToken = 0;
  const v = (p, q) => (p * 7 + q * 3) % 10 === 0 ? 'wrong' : (p * 5 + q) % 9 === 0 ? 'partial' : (p + q * 11) % 13 === 0 ? '' : 'correct';
  marks(lab, p => R([1, 2, 3, 4].map(q => Q(String((p - 1) * 4 + q), v(p, q), (v(p, q) === 'partial' ? '1' : '0') + '/' + (q % 2 + 1), { y: q }))));
  let got = 0, att = 0, blank = 0, n = { correct: 0, partial: 0, wrong: 0, '': 0 }; const due = [];
  for (let p = 1; p <= 30; p++) for (let q = 1; q <= 4; q++) { const x = v(p, q), t = q % 2 + 1; n[x]++; if (!x) blank += t; else { att += t; got += x === 'correct' ? t : x === 'partial' ? 1 : 0; } if (x !== 'correct') due.push((p - 1) * 4 + q); }
  const { kid, id, page } = await start(lab, { pages: 30 }); const t0 = Date.now(); await press(page); lab.ok('it ends', await ended(lab, page, 200000)); lab.note('seconds', (Date.now() - t0) / 1000);
  const l = await line(page), it = await shown(page); lab.note('want', got, att, blank, n, 'got', l); lab.ok('120 questions in order', it.map(x => x[0]).join() === Array.from({ length: 120 }, (_, i) => i + 1).join());
  lab.ok('score', l.score.startsWith(got + ' / ' + att) && l.score.includes(blank + ' more'), l.score); lab.ok('counts', l.nudge.startsWith(n.correct + ' out of ' + (120 - n[''])), l.nudge);
  const b = await until(async () => { const x = await book(lab, kid.uid); return x.length >= due.length && x; }, 20000) || await book(lab, kid.uid); lab.ok('the book holds exactly those', b.map(m => +m.number).sort((a, c) => a - c).join() === due.join(), [b.length, due.length]);
  await page.evaluate(() => openReport()); lab.ok('the report adds up to the same', await page.evaluate(() => document.querySelector('.repBig').innerText) === got + ' / ' + att); await page.evaluate(() => closeReport());
  await lab.wait(6000); const u = await usage(lab, kid.uid); lab.note('usage', u); lab.ok('usage', u.questions === 120 && u.awarded === got && u.total === att && u.blank === n[''], u);
  lab.note('waiting', await lab.text(page, '#adventureRewardStatus'), lab.ai.log.filter(x => x.kind === 'responses').length); lab.note((await lab.db.collection('tutorGameProfiles').get()).docs.map(d => [d.data().xp, d.data().completed])); quiet(lab, page);
}
thirtyPages.limit = 280000;
/* A page whose reply stops in the middle every time; a page number that is not there; a question listed twice; numbers missing. */
export async function brokenReplies(lab) {
  const cut = R([Q('5', 'correct', '1/1'), Q('6', 'wrong', '0/2', { y: 1 }), Q('7', 'correct', '1/1', { y: 2 })]);
  table(lab, { 1: [Q('1', 'correct', '1/1', { page: 9 }), Q('1', 'correct', '1/1'), Q('2', 'wrong', '0/2', { y: 1 }), Q('3', '', '0/1', { y: 2, question: 'Write the missing number in the box: 5, 10, 15, __' })],
    2: () => cut.slice(0, cut.length - 260), 3: [Q('', 'correct', '1/1', { question: 'Circle the odd number out of the list 2, 4, 7, 8.' }), Q('', 'wrong', '0/1', { y: 1, question: 'Circle the odd number out of the list 1, 2, 6, 8.' })], 4: 'Sorry, I cannot read this page.' });
  const { kid, page } = await start(lab, { pages: 4 }); await press(page); await ended(lab, page, 120000); lab.note(await shown(page), await line(page)); lab.note(await lab.text(page, '#markSummary')); await lab.wait(1000); lab.note((await book(lab, kid.uid)).map(m => [m.number, m.page, m.question])); await lab.shot(page, 'broken'); quiet(lab, page);
}
brokenReplies.limit = 200000;
/* ✓ Check on a whiteboard card. */
export async function typedAnswersOnTheBoard(lab) {
  const kid = await lab.student(); const T = [['a', '36 cm²', '36cm2', 'right'], ['b', '100 cm³', '100cm3', 'right'], ['c', 'Heat travels from A to B.', 'Heat travels from B to A.', 'not'], ['d', 'has gone', 'have gone', 'not'], ['e', '12 - x', 'x - 12', 'not'], ['f', '4000', '4 thousands', 'right'], ['g', '24 beads', '72 ÷ 3 = 24', 'right'], ['h', '3 and 5', '5 and 3', 'right'], ['i', 'Tube A', 'Tube', 'not']];
  for (const [i, t] of T.entries()) await mistake(lab, kid.uid, { id: 'm' + t[0], number: String(i + 1), question: 'Question ' + t[0] + ' of the test paper asks for its answer.', answer: t[1], studentAnswer: 'zzz', ago: i });
  const page = await lab.page({ user: kid }); await openBook(lab, page, T.length); await btn(page, 'on a whiteboard', '#mistTools').click(); await lab.wait(1500); await lab.shot(page, 'board0');
  await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.checkVisibility() && /new (white)?board/i.test(b.textContent))?.click()); await lab.until(page, () => document.querySelectorAll('.wbQInput').length >= 9, null, 8000);
  lab.note('cards', await page.evaluate(() => document.querySelectorAll('.wbQInput').length));
  for (const [k, key, typed, want] of T) { const r = await page.evaluate(([k, typed]) => { const mid = 'm' + k, it = wb.inst.board().items.find(x => x.mid === mid); const row = [...document.querySelectorAll('.wbQInput')].map(i => i.closest('.wbQType')).find(r => { let n = r; while (n && !n.dataset?.id && !n.dataset?.item) n = n.parentElement; return n && (n.dataset.id || n.dataset.item) === it.id; }); if (!row) return 'no card ' + JSON.stringify(Object.keys(it)); const i = row.querySelector('input'); i.value = typed; row.querySelector('button').click(); return wb.inst.board().items.find(x => x.mid === mid).verdict; }, [k, typed]);
    lab.ok('"' + key + '" ← "' + typed + '" is ' + want, want === 'right' ? r === 'right' : r !== 'right', r); }
  await lab.wait(300); await lab.shot(page, 'board'); quiet(lab, page);
}
