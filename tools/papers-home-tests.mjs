/* =====================================================================
   📚 POLYMATH PAPERS' THREE BUTTONS (v1.117.0): the pure half of
   papers-home.js, and that nobody but papers.html ever loads it.
     node --test tools/papers-home-tests.mjs
   The page half is driven in a real browser by qa/regress/papers.mjs.
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const P = require('../papers-home.js');
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const LIST = JSON.parse(read('papers/sgexam.json')).papers;

test('a time is the date and the time, and nothing is made up for none', () => {
  assert.equal(P.when(new Date(2026, 11, 27, 15, 5).getTime()), '27 Dec 2026, 3:05 pm');
  assert.equal(P.when(new Date(2026, 0, 1, 0, 0).getTime()), '1 Jan 2026, 12:00 am');
  assert.equal(P.when(new Date(2026, 5, 9, 12, 30).getTime()), '9 Jun 2026, 12:30 pm');
  for (const none of [0, null, undefined, '', NaN, -5]) assert.equal(P.when(none), '');
  const t = new Date(2026, 11, 27, 15, 5).getTime();
  assert.equal(P.openedWords(t, t + 9e6), 'Last opened 27 Dec 2026, 3:05 pm', 'the opening is what is asked for');
  assert.equal(P.openedWords(0, t), 'Last saved 27 Dec 2026, 3:05 pm', 'a paper from before openings were kept says what is known');
  assert.equal(P.openedWords(0, 0), 'No opening date kept');
});

test('every exam in the library has a kind, and the many names of one exam are one', () => {
  for (const [e, k] of [['Prelim', 'Prelim'], ['Prelim Exam', 'Prelim'], ['SA2', 'End of year (SA2)'], ['Semestral Assessment 2', 'End of year (SA2)'],
    ['End Of Year Exam', 'End of year (SA2)'], ['SA2 - ACS', 'End of year (SA2)'], ['HChinese - SA2', 'End of year (SA2)'], ['SA1', 'Mid-year (SA1)'],
    ['Weighted Assessment 1', 'WA1'], ['Weighted Assessment 3', 'WA3'], ['WA2', 'WA2'], ['CA1', 'CA1'], ['CA2', 'CA2'], ['Quiz 4_5_6', 'Tests and practice'], ['Test1', 'Tests and practice'], ['', 'Tests and practice']]) {
    assert.equal(P.examKind(e), k, e);
  }
  LIST.forEach(p => assert.ok(P.EXAMS.includes(P.examKind(p.e)), p.e));
  assert.ok(LIST.filter(p => P.examKind(p.e) === 'Tests and practice').length < LIST.length / 6, 'most papers have an exam of their own');
});

test('the library is chosen by level, subject, school, exam, year and words', () => {
  const f = { level: 'P6', subject: 'Science', school: 'Rosyth', exam: 'Prelim' }, hits = P.choose(LIST, f);
  assert.ok(hits.length > 0);
  hits.forEach(p => assert.deepEqual([p.l, p.sl, p.sc, P.examKind(p.e)], ['P6', 'Science', 'Rosyth', 'Prelim']));
  assert.equal(P.choose(LIST, {}).length, LIST.length);
  assert.ok(P.choose(LIST, { q: 'nanyang prelim 2024' }).every(p => /nanyang/i.test(p.sc) && p.y === 2024));
  const first = hits[0];
  assert.ok(!P.choose(hits, { fresh: true, opened: p => p.u === first.u }).includes(first), '“Hide papers already opened” hides them');
  assert.equal(P.choose(hits, { fresh: false, opened: () => true }).length, hits.length);
});

test('an older paper is found by its name, only when it can be one paper and no other', () => {
  const rows = P.libraryWords(LIST), byUrl = new Map(LIST.map(p => [p.u, p]));
  // Its own title finds it (or, for two alike in everything, nothing).
  let found = 0, wrong = 0;
  for (let i = 0; i < LIST.length; i += 97) {
    const p = LIST[i], got = P.findOld({ name: P.titleOf(p) }, rows);
    if (got && got.u === p.u) found++; else if (got) wrong++;
  }
  assert.equal(wrong, 0, 'never another paper');
  assert.ok(found > 60, 'found ' + found);
  const list = [
    { u: 'a', t: 'x', y: 2025, l: 'P5', sl: 'Maths', e: 'SA2', sc: 'Nan Hua' }, { u: 'b', t: 'x', y: 2025, l: 'P5', sl: 'Maths', e: 'Test', sc: 'Nan Hua' },
    { u: 'c', t: 'x', y: 2025, l: 'P5', sl: 'Science', e: 'SA2', sc: 'Raffles' }, { u: 'd', t: 'x', y: 2025, l: 'P5', sl: 'Science', e: 'SA2', sc: 'Raffles Girls' }
  ], w = P.libraryWords(list), at = (name, school) => (P.findOld({ name, school }, w) || {}).u;
  assert.equal(at('2025 P5 Maths SA2 Nan Hua'), 'a');
  assert.equal(at('2025 Primary 5 Mathematics SA2', 'Nan Hua Primary School'), 'a', 'its school may stand beside the name');
  assert.equal(at('2024 P5 Maths SA2 Nan Hua'), undefined, 'another year is another paper');
  assert.equal(at('2025 P5 Maths Test 2 Nan Hua'), undefined, 'Test 2 is not Test');
  assert.equal(at('2025 P5 Science SA2 Raffles Girls'), 'd', 'the fuller name wins');
  assert.equal(at('Homework 3'), undefined);
  assert.equal(at(''), undefined);
  assert.equal(P.findOld(null, w), null);
  assert.ok(byUrl.size === LIST.length);
});

test('unfinished is what Continue worksheet offers', () => {
  const at = w => { const p = P.progressOf(w); return [p.done, p.words]; };
  assert.deepEqual(at({}), [false, 'Not marked yet']);
  assert.deepEqual(at({ score: { correct: 0, attempted: 0 } }), [false, 'Not marked yet']);
  assert.deepEqual(at({ score: { correct: 9, attempted: 12 } }), [true, '9 out of 12 right']);
  assert.deepEqual(at({ score: { correct: 9, attempted: 12, half: true } }), [false, 'Marking not finished']);
  assert.deepEqual(at({ score: { correct: 9, attempted: 12, last: true } }), [false, 'Doing it again. Last time: 9 out of 12 right']);
  const rows = (ok, no, blank) => ({ rows: [{ ok, half: 0, no, blank }] });
  assert.deepEqual(at({ score: { correct: 5, attempted: 6 }, diagnostic: rows(5, 1, 14) }), [false, '5 out of 6 right, 14 questions still blank'], 'half a paper marked is not a paper finished');
  assert.deepEqual(at({ score: { correct: 18, attempted: 19 }, diagnostic: rows(18, 1, 1) }), [true, '18 out of 19 right'], 'one question nobody could do does not keep it open for ever');
});

test('mistakes are split into Math, Science, English and Chinese, and nothing is left out', () => {
  const t = P.subjectTiles([{ key: 'chinese', open: 2, total: 3 }, { key: 'math', open: 0, total: 4 }, { key: '~none', open: 1, total: 1 }]);
  assert.deepEqual(t.map(x => [x.name, x.open, x.total]), [['Math', 0, 4], ['Science', 0, 0], ['English', 0, 0], ['Chinese', 2, 3], ['Others', 1, 1]]);
  assert.deepEqual(t.map(P.tileWords), ['All 4 sorted', 'No mistakes yet', 'No mistakes yet', '2 to redo', '1 to redo']);
  assert.equal(P.subjectTiles([]).length, 4, 'the four are always there');
});

test('only papers.html loads it: Study Buddy is as it was', () => {
  const index = read('index.html'), papers = read('papers.html'), v = index.match(/APP_VERSION = 'v([\d.]+)'/)[1];
  assert.ok(!/<(?:script|link)[^>]*papers-home/.test(index));
  assert.ok(papers.includes(`<script src="papers-home.js?v=${v}"`) && papers.includes(`href="papers-home.css?v=${v}"`));
  assert.ok(papers.indexOf('papers-home.css') > papers.indexOf('premium.css'), 'after the shared look');
  assert.ok(papers.indexOf('src="papers-home.js') > papers.indexOf('src="students.js'));
  assert.match(papers, /papers-home\.js[^>]*onerror="document\.documentElement\.classList\.remove\('papersApp'\)"/);
  // 📄 🔎 What stands behind the fourth and the fifth button is there before the buttons are drawn, and in papers.html alone.
  assert.ok(!/<(?:script|link)[^>]*(?:scan-sheet|mistakes-analysis|papers-more)/.test(index));
  for (const f of ['scan-sheet.js', 'mistakes-analysis.js']) { assert.equal(papers.split(`<script src="${f}?v=${v}"></script>`).length, 2, f); assert.ok(papers.indexOf(`src="${f}`) < papers.indexOf('src="papers-home.js')); }
  assert.ok(papers.indexOf(`href="papers-more.css?v=${v}"`) > papers.indexOf('href="papers-home.css'), 'after the buttons it adds to');
  // Every rule in the stylesheet is about its own things.
  const css = read('papers-home.css').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const sel of css.match(/[^{}]+(?=\{)/g).map(s => s.trim()).filter(s => s && !s.startsWith('@'))) {
    for (const one of sel.split(/,(?![^(]*\))/)) assert.match(one, /\.pa[A-Z]|\.papersApp/, one);
  }
  const more = read('papers-more.css').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const sel of more.match(/[^{}]+(?=\{)/g).map(s => s.trim()).filter(s => s && !s.startsWith('@'))) {
    for (const one of sel.split(/,(?![^(]*\))/)) assert.match(one, /\.(?:pa|ss|ma)[A-Z]|\.papersApp/, one);
  }
});

test('five buttons, each with a screen of its own, and a remark being typed is saved on every way out of its screen', () => {
  const home = read('papers-home.js'), css = read('papers-home.css');
  const five = [...home.matchAll(/\['(\w+)', '(pa[A-Z]\w+)', '\w+', '([^']+)'\]/g)].map(m => m.slice(1, 4).join('|'));
  assert.deepEqual(five, ['new|paNew|New paper', 'mistakes|paMistakes|Practice mistakes', 'continue|paContinue|Continue worksheet', 'scan|paScan|Scan worksheet', 'analysis|paAnalysis|Mistakes analysis']);
  for (const k of ['new', 'mistakes', 'continue', 'scan', 'analysis']) assert.ok(css.includes(`.papersApp[data-pa="${k}"] .paScreen-${k}`), k);
  for (const i of ['scan', 'look', 'eye', 'upload', 'camera']) assert.match(home, new RegExp('\\n    ' + i + ": 'M"), i + ' is drawn');
  assert.match(home, /if \(panel === 'analysis' && to !== 'analysis'\) leaveAnalysis\(\);/); assert.match(home, /if \(view !== 'home'\) \{ if \(panel === 'analysis'\) leaveAnalysis\(\);/);
});

test('what index.html does for Papers is behind the switch, and the teacher’s class is safe from it', () => {
  const html = read('index.html');
  const fam = html.slice(html.indexOf('function papersAsFamily(user) {'), html.indexOf('function papersRefresh()'));
  assert.match(fam, /typeof PAPERS_APP === 'undefined' \|\| !PAPERS_APP \|\| !user \|\| user\.email !== ADMIN_EMAIL\) return false;/);
  // His own students are never put on the centre's roster, nor given the class's nameless papers.
  const save = html.slice(html.indexOf('async function papersKidsSave('), html.indexOf('var STUDENTS_SAVE_MS'));
  assert.ok(!/studentProfiles|peopleRef|studentsNameEverything/.test(save.replace(/\/\*[\s\S]*?\*\//g, '')));
  const gate = html.slice(html.indexOf('  if (papersAsFamily(user)) {\n    var kept'), html.indexOf('  function gone() { return run !== _rosterRun || !currentUser || currentUser.uid !== user.uid; }\n  // Somebody else'));
  assert.ok(gate.length > 100 && !/_rosterRead = true/.test(gate), 'naming waits for _rosterRead, and never happens here');
  assert.match(html, /return !!\(currentUser && db && !isAdmin\(currentUser\) && !papersAsFamily\(currentUser\)\);/, 'no 🧹 on a sign-in that holds the class’s papers');
  assert.match(html, /if \(PAPERS_APP && user\.email === ADMIN_EMAIL\) return papersKidsSave\(user, change\);/);
});
