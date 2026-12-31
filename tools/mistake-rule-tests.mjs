/* 📕 When a mistake leaves the book: right twice in a row, two weeks apart, however it was done (mistake-rule.js). No browser, no network.
   Run: node --test tools/mistake-rule-tests.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url)('../mistake-rule.js');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const at = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
/* A mistake done again and again: [when, verdict, which piece of work]. */
function life(m, ...steps) { const did = []; for (const [now, verdict, go] of steps) { const r = R.answered(m, verdict, now, go); if (r.patch) Object.assign(m, r.patch); did.push(r.did); } return { m, did }; }

test('right once puts it away for two weeks, right again after that and it is out', () => {
  const { m, did } = life({ id: 'a' }, [at(2027, 1, 4, 17), 'correct'], [at(2027, 1, 18, 9), 'correct']);
  assert.deepEqual(did, ['once', 'out']); assert.equal(m.cleared, true); assert.equal(m.sortedBy, 'twice'); assert.equal(R.stateOf(m, at(2027, 1, 18)), 'done');
});
test('two weeks are counted in days: right at five one Monday, it can be done at eight the Monday it comes back, and not the evening before', () => {
  const m = life({ id: 'a' }, [at(2027, 1, 4, 17), 'correct']).m;
  assert.equal(m.due, at(2027, 1, 18, 0)); assert.equal(R.stateOf(m, at(2027, 1, 17, 23, 59)), 'wait'); assert.equal(R.stateOf(m, at(2027, 1, 18, 8)), 'back'); assert.equal(R.ready(m, at(2027, 1, 17)), false); assert.equal(R.ready(m, at(2027, 1, 18)), true);
});
test('right again too soon counts for nothing, and does not push the day further away', () => {
  const { m, did } = life({ id: 'a' }, [at(2027, 1, 4), 'correct'], [at(2027, 1, 5), 'correct'], [at(2027, 1, 17), 'correct']);
  assert.deepEqual(did, ['once', 'early', 'early']); assert.equal(m.due, at(2027, 1, 18, 0)); assert.ok(!m.cleared);
});
test('in a row means in a row: wrong or half right in between, and it starts again', () => {
  for (const no of ['wrong', 'partial']) {
    const { m, did } = life({ id: 'a' }, [at(2027, 1, 4), 'correct'], [at(2027, 1, 18), no], [at(2027, 1, 19), 'correct'], [at(2027, 1, 25), 'correct'], [at(2027, 2, 2), 'correct']);
    assert.deepEqual(did, ['once', 'back', 'once', 'early', 'out'], no); assert.equal(m.cleared, true);
  }
});
test('wrong when it was to be redone anyway writes nothing; an answer that could not be marked changes nothing', () => {
  assert.deepEqual(R.answered({ id: 'a' }, 'wrong', 1, ''), { patch: null, did: 'still' }); for (const v of ['', undefined, null, 'maybe']) assert.deepEqual(R.answered({ id: 'a', run: 1, due: 5 }, v, 9, ''), { patch: null, did: '' });
});
test('the same piece of work marked twice is one answer, even weeks later', () => {
  const { m, did } = life({ id: 'a' }, [at(2027, 1, 4), 'correct', 'sheet#1'], [at(2027, 1, 4), 'correct', 'sheet#1'], [at(2027, 3, 1), 'correct', 'sheet#1'], [at(2027, 3, 1), 'correct', 'sheet#2']);
  assert.deepEqual(did, ['once', 'again', 'again', 'out']); assert.equal(m.cleared, true); assert.equal(R.answered(m, 'correct', at(2027, 3, 2), 'sheet#2').did, 'again');
});
test('a question sorted before this rule stays sorted; wrong later, it comes back and needs both again', () => {
  const old = { id: 'a', cleared: true }; assert.equal(R.answered(old, 'correct', 1).patch, null); assert.equal(R.answered(old, 'partial', 1).patch, null);
  const { m, did } = life(old, [at(2027, 1, 4), 'wrong'], [at(2027, 1, 4), 'correct']); assert.deepEqual(did, ['back', 'once']); assert.equal(m.cleared, false); assert.equal(m.run, 1);
});
test('brought up again by hand it starts from the beginning', () => { const m = Object.assign({ id: 'a', cleared: true, run: 1, due: 9 }, R.again()); assert.equal(R.stateOf(m, 1), 'redo'); assert.equal(life(m, [at(2027, 1, 4), 'correct']).did[0], 'once'); });
test('the counts, and the first day something comes back', () => {
  const now = at(2027, 1, 10), c = R.count([{ id: 1 }, { id: 2, run: 1, due: at(2027, 1, 20) }, { id: 3, run: 1, due: at(2027, 1, 15) }, { id: 4, run: 1, due: at(2027, 1, 9) }, { id: 5, cleared: true }, null], now);
  assert.deepEqual([c.redo, c.back, c.ready, c.wait, c.done, c.next], [1, 1, 2, 2, 1, at(2027, 1, 15)]);
});
test('what is said names the day, in plain words', () => {
  const now = at(2027, 1, 4); assert.match(R.says('once', {}, now), /comes back on 18 Jan/); assert.match(R.says('early', { due: at(2027, 1, 18) }, now), /18 Jan/); assert.match(R.says('out', {}, now), /left your mistakes/); assert.equal(R.says('still', {}, now), '');
  assert.equal(R.chip({ run: 1, due: at(2027, 1, 18) }, now), 'Right once, back on 18 Jan');
});
test('the code on paper: five clear signs, the same every time, and found again among this student’s own mistakes', () => {
  const ids = Array.from({ length: 4000 }, (_, i) => ({ id: 'k' + (i * 7919).toString(36) + 'x' + i })), codes = ids.map(m => R.codeOf(m.id)); assert.ok(new Set(codes).size >= 3998); assert.ok(codes.every(c => /^[234679ACDEFGHJKMNPQRTUVWXYZ]{5}$/.test(c))); assert.equal(R.codeOf(''), '');
  const book = ids.slice(0, 200); for (const m of book.slice(0, 50)) { const c = R.codeOf(m.id); assert.equal(R.find('#' + c, book), m); assert.equal(R.find(' # ' + c.toLowerCase() + ' ', book), m); }
  assert.equal(R.find('', book), null); assert.equal(R.find('K7', book), null); assert.equal(R.find('#ZZZZZ', []), null);
  const one = book[7], c = R.codeOf(one.id); assert.equal(R.find(c.slice(0, 4) + '0', book), one, 'one sign misread'); assert.equal(R.find(c.slice(0, 3) + '00', book), null, 'two are not believed');
});
test('every way of doing a question again goes through the one rule, and nothing else writes “sorted”', () => {
  const code = html.replace(/\/\*[\s\S]*?\*\//g, ''); assert.equal((code.match(/MistakeRule\.answered\(/g) || []).length, 2, 'mistakeAnswered, and the marks of a paper');
  assert.match(code, /return mistakeAnswered\(m, verdict, ''\);/); assert.ok(!/setMistakeCleared\([^,)]+, true\)/.test(code), 'nothing ticks a question off by hand'); assert.ok(!/I can do this now’|'✓ I can do this now'/.test(code));
});
/* ---- 📕 A printed sheet that comes back ---- */
const cut = (from, to) => html.slice(html.indexOf(from), html.indexOf(to, html.indexOf(from)));
function sheetOf(mine, known = true) {
  const box = { MistakeRule: R, mistakes: mine, console, mistakesKnown: () => known };
  vm.createContext(box);
  vm.runInContext(cut('function redoOf(', '/* THE ONE PLACE A BATCH') + ['markNumClean', 'markNumKey', 'markQText', 'markSameWords'].map(n => cut('function ' + n + '(', '\n}\n') + '\n}\n').join('') + cut('function redoCodeRule(', '/* WHICH OF THESE QUESTIONS') + ';Object.assign(this, { redoOf, redoCodeRule, redoBook, redoAnswers, redoWords });', box);
  box.childToKeep = () => 'Ana'; box.myMistakes = () => mine.filter(m => m.child === 'Ana');
  return box;
}
test('a question of a printed sheet is known by its code, and by its words only when the sheet is one of ours', () => {
  const book = [{ id: 'mk1', question: 'Why did the water level in the beaker fall overnight?' }, { id: 'mk2', question: 'Find the area of the shaded part of the figure.' }, { id: 'mk3', question: 'Explain why the ice cube melted faster on the metal plate.' }];
  const S = sheetOf(book), code = id => R.codeOf(id);
  const got = Array.from(S.redoOf([{ code: code('mk2'), question: 'Find the area.' }, { code: '', question: 'Why did the water level in the beaker fall overnight?' }, { code: 'ZZZZZ', question: 'What is a magnet?' }], book));
  assert.deepEqual(got.map(m => m && m.id), ['mk2', 'mk1', null]);
  assert.deepEqual(Array.from(S.redoOf([{ code: '', question: book[0].question }], book)), [null], 'the same words on an ordinary paper are that paper’s own question');
  const twins = [{ id: 'mk1', question: book[0].question }, { id: 'mk9', question: book[0].question }, book[1]];
  assert.equal(S.redoOf([{ code: code('mk2') }, { code: '', question: book[0].question }], twins)[1], null, 'words that fit two mistakes are believed for neither');
});
test('only the student’s own mistakes are looked in, and a student with none is not asked for codes', () => {
  const S = sheetOf([{ id: 'a', child: 'Ana' }, { id: 'b', child: 'Ben' }]);
  assert.deepEqual(S.redoBook({ child: 'Ana' }).map(m => m.id), ['a']); assert.deepEqual(S.redoBook({ child: 'Ben' }).map(m => m.id), ['b']); assert.deepEqual(Array.from(S.redoBook({ child: 'Cy' })), []);
  assert.match(S.redoCodeRule(), /"code":"#K7M2P"/); assert.equal(sheetOf([]).redoCodeRule(), ''); assert.match(sheetOf([], false).redoCodeRule(), /K7M2P/, 'nor is it known yet whether there are any: asked');
});
test('the parts of one question are one answer, right only when all of them are', () => {
  const book = [{ id: 'mk1', question: 'One' }, { id: 'mk2', question: 'Two' }], S = sheetOf(book), c1 = R.codeOf('mk1'), c2 = R.codeOf('mk2');
  const say = items => S.redoAnswers(items, S.redoOf(items, book)).map(r => r.m.id + ':' + r.verdict).join(' ');
  const it = (number, code, verdict, page = 1) => ({ number, code, verdict, marked: !!verdict, page, question: 'q' + number });
  assert.equal(say([it('1(a)', c1, 'wrong'), it('1(b)', c1, 'correct')]), 'mk1:partial', 'both carry the code');
  assert.equal(say([it('1(a)', c1, 'correct'), it('1(b)', '', 'wrong'), it('2', c2, 'correct')]), 'mk1:partial mk2:correct', 'only the first part does');
  assert.equal(say([it('1(a)', '', 'correct'), it('1(b)', c1, 'correct')]), 'mk1:correct'); assert.equal(say([it('1(a)', c1, 'correct', 1), it('1(b)', '', 'correct', 2)]), 'mk1:correct', 'over the page');
  assert.equal(say([it('1(a)', c1, 'correct'), it('1(b)', c1, '')]), 'mk1:partial', 'a part left blank is not right'); assert.equal(say([it('1', c1, '')]), 'mk1:', 'all of it blank says nothing');
  assert.equal(say([it('1', c1, 'correct'), it('2', c1, 'wrong')]), 'mk1:correct', 'a code copied onto another question is not believed there');
  assert.equal(say([it('1', c1, 'correct', 1), it('1', '', 'wrong', 4)]), 'mk1:correct', 'question 1 of another worksheet in the same scan');
});
test('old marks brought along when the rest of a sheet is marked count for nothing', () => {
  let r = life({ id: 'a' }, [at(2027, 1, 4), 'correct', 'A#1'], [at(2027, 1, 7), 'correct', 'B#1'], [at(2027, 1, 19), 'correct', 'B#1']); assert.deepEqual(r.did, ['once', 'early', 'again']); assert.ok(!r.m.cleared);
  r = life({ id: 'a' }, [at(2027, 1, 4), 'wrong', 'A#1'], [at(2027, 1, 4), 'correct', ''], [at(2027, 1, 5), 'wrong', 'A#1']); assert.deepEqual(r.did, ['still', 'once', 'again']); assert.equal(r.m.run, 1);
  r = life({ id: 'a' }, [at(2027, 1, 4), 'correct', 'A#1'], [at(2027, 1, 18), 'wrong', ''], [at(2027, 1, 19), 'correct', 'A#1']); assert.deepEqual(r.did, ['once', 'back', 'again']); assert.equal(r.m.run, 0);
  r = life({ id: 'a' }, [at(2027, 1, 4), 'wrong', 'A#1'], [at(2027, 1, 4), 'correct', 'A#1']); assert.deepEqual(r.did, ['still', 'once'], 'put right on the sheet: that is news');
  const many = life({ id: 'a' }, ...Array.from({ length: 30 }, (_, i) => [at(2027, 1, 4), 'wrong', 'S' + i])); assert.ok(many.m.goes.length <= 12);
});
test('what a sheet of mistakes did is said as it is', () => {
  const S = sheetOf([]); assert.match(S.redoWords(['once', 'out', 'early', 'still']), /^📕 4 questions from your mistakes marked\. 1 has left your mistakes, right twice in a row\. 1 right, coming back on \d+ \w{3} for the second time\. 1 right again, but before the two weeks are up, so it still comes back\. 1 to do again\.$/);
  assert.equal(S.redoWords(['kept']), '📕 1 question from your mistakes marked. 1 sorted already.');
});
test('marking a sheet of mistakes answers them, and files none of them again', () => {
  const file = cut('async function fileMistakes(opts) {', 'var MIST_READ_MS');
  assert.match(file, /mistakeAnswered\(r\.m, r\.verdict, sheet\.docId \+ '#' \+ sheet\.attempt, when\)/); assert.match(file, /if \(!it \|\| again\[i\] \|\| waits\.indexOf\(it\) >= 0\) return;/); assert.match(file, /if \(!it \|\| again\[i\] \|\| !it\.marked \|\| it\.verdict !== 'correct'\) return;/);
  assert.ok(file.indexOf('scanCutAll(sheet, due)') < file.indexOf('await loadMistakes(true);'), 'the pictures are cut before the book is waited for'); assert.match(file, /if \(!mistakesKnown\(\)[^\n]*owed: true/);
  assert.match(html, /code: MistakeRule\.clean\(r\.code\)/); assert.match(html, /code: look \? '' : MistakeRule\.printed\(m\.id\)/); assert.match(html, /n\.textContent = \(i \+ 1\) \+ '\.  ' \+ MistakeRule\.printed\(m\.id\);/, 'the printed worksheet too');
});
/* The real `fileMistakes`, over a made-up book: a scanned sheet of two mistakes and one question of an ordinary worksheet. */
function desk(book, { known = true, comes = book } = {}) {
  const S = sheetOf(book, true), done = { toasts: [], puts: [], created: [], loads: 0 };
  let ready = known; if (!known) S.mistakes = [];
  Object.assign(S, {
    mistakesKnown: () => ready, loadMistakes: async () => { done.loads++; if (comes) { S.mistakes = comes; ready = true; } }, myMistakes: () => S.mistakes, childToKeep: () => 'Ana', Date,
    currentUser: { uid: 'u' }, toast: t => done.toasts.push(t), markSheetRows: () => [], isScanId: () => true, scanCutAll: () => [], scanCutUrl: () => '', _scanCuts: {}, qpStamp: () => {}, markSkipped: () => false, mistakesCollRef: () => ({ doc: id => ({ id }) }),
    mistSheetRows: async () => [], markPairs: () => [-1, -1, -1], mistakeKeys: (d, items) => items.map((x, i) => d + '|' + i), mistakeIdOf: k => 'new' + k, mistakeCreate: async (ref, doc) => { done.created.push(doc.question); return null; }, mistOption: () => '', _mkStr: (x, n) => String(x || '').slice(0, n), QB_V: 4, mistakeCopies: () => [], mistOwe: () => {}, mistOweDone: () => { done.settled = true; }, mistakeMirrorSync: () => {}, mcAdd: () => {}, mistakeById: id => S.mistakes.find(m => m.id === id),
    mistakePut: (id, p) => { done.puts.push([id, p.run, !!p.cleared]); Object.assign(S.mistakes.find(m => m.id === id), p); }, firebase: { firestore: { FieldValue: { serverTimestamp: () => 0 } } }, renderMistakes: () => {}, scanOn: () => true
  });
  vm.runInContext(cut('async function fileMistakes(opts) {', 'var MIST_READ_MS') + cut('function mistakeAnswered(', '\n}\n') + '\n}\n;this.fileMistakes = fileMistakes;', S);
  return { S, done };
}
const paper = (at, verdicts) => ({ uid: 'u', docId: 'davinci-one', docName: 'Paper worksheet', level: 'P5', subject: 'math', child: 'Ana', attempt: 1, runAt: at, unread: 0,
  items: [['1', R.codeOf('mk1'), 'First of the sheet, and why?'], ['2', R.codeOf('mk2'), 'Second of the sheet, and how?'], ['3', '', 'A question of an ordinary worksheet?']].map(([number, code, question], i) => ({ number, code, question, page: 1, type: 'open', options: [], marked: true, verdict: verdicts[i], studentAnswer: 'x' })) });
test('the real filing: a scanned sheet answers its own mistakes once, and only the other question is filed', async () => {
  const book = [{ id: 'mk1', child: 'Ana', question: 'First' }, { id: 'mk2', child: 'Ana', question: 'Second' }], { S, done } = desk(book);
  await S.fileMistakes({ sheet: paper(Date.now(), ['correct', 'wrong', 'wrong']) });
  assert.deepEqual(done.created, ['A question of an ordinary worksheet?']); assert.equal(book[0].run, 1); assert.ok(book[0].due > Date.now() + 12 * 864e5); assert.ok(!book[1].run); assert.match(done.toasts[0], /2 questions from your mistakes marked\. 1 right, coming back on .* 1 to do again/);
  const before = JSON.stringify(book), said = done.toasts.length; await S.fileMistakes({ sheet: paper(Date.now(), ['correct', 'wrong', 'correct']) }); assert.equal(JSON.stringify(book), before, 'marked again: nothing new'); assert.equal(done.toasts.length, said);
});
test('the real filing: with the book not read yet it is read first; when it cannot be, nothing is filed and it is owed', async () => {
  const book = [{ id: 'mk1', child: 'Ana', question: 'First' }, { id: 'mk2', child: 'Ana', question: 'Second' }]; let d = desk(book, { known: false });
  await d.S.fileMistakes({ sheet: paper(Date.now(), ['correct', 'correct', 'wrong']) }); assert.equal(d.done.loads >= 1, true); assert.deepEqual(d.done.created, ['A question of an ordinary worksheet?']); assert.deepEqual(book.map(m => m.run), [1, 1]);
  d = desk(book, { known: false, comes: null }); const r = await d.S.fileMistakes({ sheet: paper(Date.now(), ['correct', 'wrong', 'wrong']) }); assert.equal(r.owed, true); assert.deepEqual(d.done.created, []); assert.equal(d.done.settled, undefined);
});
test('the real filing: filed late, it counts for the day it was marked, and not over a newer answer', async () => {
  const was = at(2027, 1, 4), book = [{ id: 'mk1', child: 'Ana', question: 'First' }, { id: 'mk2', child: 'Ana', question: 'Second', run: 0, saidAt: was + 9e7 }], { S } = desk(book);
  await S.fileMistakes({ sheet: paper(was, ['correct', 'correct', 'correct']), late: true, quiet: true }); assert.equal(book[0].due, at(2027, 1, 18, 0)); assert.equal(book[1].run, 0);
});
