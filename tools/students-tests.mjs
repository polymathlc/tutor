/* =====================================================================
   👥 MY STUDENTS + 📚 POLYMATH PAPERS — node tests  (v1.116.0)
   The pure half of students.js, the papers.html writer, and the places
   index.html must hold for both to work. The real taps are in
   tools/students-browser-check.mjs.
     node --test tools/students-tests.mjs
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const S = require('../students.js');
const root = new URL('../', import.meta.url);
const read = f => fs.readFileSync(fileURLToPath(new URL(f, root)), 'utf8');
const RULES = {
  levels: ['P3', 'P4', 'P5', 'P6'],
  subjectsFor: l => l === 'P3' ? ['science'] : ['science', 'math', 'both', 'english', 'chinese']
};
const MEI = { name: 'Mei', level: 'P5', subject: 'math' };
const JUN = { name: 'Jun', level: 'P3', subject: 'science' };

test('a name is kept trimmed, with single spaces, and no longer than the roster takes', () => {
  assert.equal(S.cleanName('  Mei   Ling '), 'Mei Ling');
  assert.equal(S.cleanName(null), '');
  assert.equal(S.cleanName('x'.repeat(200)).length, 80);
  assert.ok(S.sameName('mei ling', ' Mei  Ling'));
  assert.ok(!S.sameName('Mei', 'Meiling'));
});

test('a draft child says what is missing, one thing at a time, in words', () => {
  assert.match(S.draftProblem([], {}, RULES), /name/);
  assert.match(S.draftProblem([MEI], { name: 'mei', level: 'P4', subject: 'math' }, RULES), /already/);
  assert.match(S.draftProblem([], { name: 'Ava' }, RULES), /level/);
  assert.match(S.draftProblem([], { name: 'Ava', level: 'P7', subject: 'math' }, RULES), /level/);
  assert.match(S.draftProblem([], { name: 'Ava', level: 'P3', subject: 'math' }, RULES), /subject/, 'P3 is Science only');
  assert.equal(S.draftProblem([], { name: 'Ava', level: 'P3', subject: 'science' }, RULES), '');
  const eight = Array.from({ length: 8 }, (_, i) => ({ name: 'Kid ' + i, level: 'P4', subject: 'math' }));
  assert.match(S.draftProblem(eight, { name: 'Nine', level: 'P4', subject: 'math' }, RULES), /up to 8/);
});

test('adding puts the child on the end and leaves the old list alone', () => {
  const before = [MEI];
  const after = S.withAdded(before, { name: ' Jun ', level: 'P3', subject: 'science' }, RULES);
  assert.deepEqual(after, [MEI, JUN]);
  assert.deepEqual(before, [MEI], 'not changed in place');
  assert.deepEqual(S.withAdded(before, { name: 'mei', level: 'P4', subject: 'math' }, RULES), [MEI], 'a second Mei is not added');
});

test('editing changes a level and subject, never the name, and keeps P3 to Science', () => {
  const list = [MEI, JUN];
  assert.deepEqual(S.withEdited(list, 'mei', { level: 'P6', subject: 'science' }, RULES)[0], { name: 'Mei', level: 'P6', subject: 'science' });
  assert.deepEqual(S.withEdited(list, 'Mei', { level: 'P3' }, RULES)[0], { name: 'Mei', level: 'P3', subject: 'science' }, 'maths is not offered at P3');
  assert.deepEqual(S.withEdited(list, 'Jun', { name: 'Junior', level: 'P4', subject: 'math' }, RULES)[1], { name: 'Jun', level: 'P4', subject: 'math' });
  assert.deepEqual(S.withEdited(list, 'Nobody', { level: 'P6' }, RULES), list);
  assert.deepEqual(S.withEdited(list, 'Mei', { level: 'P9' }, RULES)[0], MEI, 'a level that is not offered changes nothing');
});

test('nobody leaves: what the server holds stays, in its place, whatever this device thought', () => {
  // The iPad added Ava; this laptop still had only Mei and adds Jun.
  const server = [MEI, { name: 'Ava', level: 'P4', subject: 'english' }];
  const laptop = [{ ...MEI, level: 'P6' }, JUN];
  assert.deepEqual(S.keepEveryone(server, laptop), [
    { name: 'Mei', level: 'P6', subject: 'math' },
    { name: 'Ava', level: 'P4', subject: 'english' },
    JUN
  ]);
  assert.deepEqual(S.keepEveryone(server, []), server, 'an empty list takes nobody off');
  const eight = Array.from({ length: 8 }, (_, i) => ({ name: 'Kid ' + i, level: 'P4', subject: 'math' }));
  assert.equal(S.keepEveryone(eight, [...eight, JUN]).length, 8, 'never past eight');
});

test('nobody leaves, and a stored entry keeps the fields other apps put on it', () => {
  const server = [{ name: 'Mei', level: 'P5', subject: 'math', classId: 'mon-7pm' }, 'Old Name Only'];
  const out = S.keepEveryone(server, [{ name: 'Mei', level: 'P6', subject: 'math' }, JUN]);
  assert.deepEqual(out[0], { name: 'Mei', level: 'P6', subject: 'math', classId: 'mon-7pm' });
  assert.equal(out[1], 'Old Name Only', 'an untouched entry is the very same entry');
  assert.deepEqual(out[2], JUN);
  assert.equal(S.keepEveryone(server, [{ name: 'old name only', level: 'P4', subject: 'math' }]).length, 2, 'a name-only entry is still a name');
  const nine = Array.from({ length: 9 }, (_, i) => ({ name: 'Kid ' + i, level: 'P4', subject: 'math' }));
  assert.equal(S.keepEveryone(nine, nine).length, 9, 'what the server holds is never cut, even past eight');
});

test('every unnamed paper and mistake gets an owner before the roster changes', () => {
  const subs = k => k.subject === 'both' ? ['math', 'science'] : [k.subject];      // index.html's studentSubjectList
  const one = S.ownersForUnnamed([{ id: 'p1', level: 'P5' }, { id: 'p2', child: 'Mei' }], [{ id: 'm1', docId: 'p1' }, { id: 'm2', level: 'P3' }, { id: 'm3', child: 'Mei' }], [MEI], subs);
  assert.deepEqual(one.papers, [{ id: 'p1', child: 'Mei' }], 'one child: theirs');
  assert.deepEqual(one.mistakes, [{ id: 'm1', child: 'Mei' }, { id: 'm2', child: 'Mei' }], 'named records are left alone');
  const kids = [MEI, JUN, { name: 'Ava', level: 'P5', subject: 'science' }];
  const two = S.ownersForUnnamed(
    [{ id: 'p1', level: 'P3' }, { id: 'p2', level: 'P5', subject: 'math' }, { id: 'p3', level: 'P5' }, { id: 'p4', level: 'P6' }, { id: 'p5', children: ['Mei', 'Ava'] }],
    [{ id: 'm1', docId: 'p3', level: 'P5' }, { id: 'm2', docId: 'p5' }, { id: 'm3', level: 'P4' }], kids, subs);
  assert.deepEqual(two.papers, [
    { id: 'p1', child: 'Jun' },                      // the one child in P3
    { id: 'p2', child: 'Mei' },                      // two in P5, one takes maths
    { id: 'p3', children: ['Mei', 'Ava'] },          // two in P5, no subject: both
    { id: 'p4', children: ['Mei', 'Jun', 'Ava'] }    // nobody in P6: everyone
  ]);
  assert.deepEqual(two.mistakes, [
    { id: 'm1', children: ['Mei', 'Ava'] },          // goes with its paper
    { id: 'm2', children: ['Mei', 'Ava'] },          // its paper was named already
    { id: 'm3', children: ['Mei', 'Jun', 'Ava'] }
  ]);
  assert.deepEqual(S.ownersForUnnamed([{ id: 'p' }], [{ id: 'm' }], [], subs), { papers: [], mistakes: [] }, 'no child: nothing to name');
});

test('which taps are activities: the narrow ones first, the rest are not asked about', () => {
  const at = sel => ({ closest: s => (s === sel ? { id: sel } : null) });
  assert.equal(S.gateOf(at('#wsList .wsCardFoot .btnPrimary')).kind, 'open');
  assert.equal(S.gateOf(at('#findPaperBtn')).words, 'Find a paper');
  assert.equal(S.gateOf(at('#findPaperBtn'), true).words, 'Browse the paper library');
  for (const [sel, kind] of [['#uploadBtn', 'upload'], ['#mistakesBtn', 'mistakes'], ['#progressBtn', 'progress'],
    ['#quickPracBtn', 'practice'], ['#boardBtn', 'board'], ['#adventureNav', 'adventure'], ['.filesPanel .filesGo', 'open'], ['#wbPaperBtn', 'open']]) {
    assert.equal(S.gateOf(at(sel)).kind, kind, sel);
  }
  assert.equal(S.gateOf(at('#signOutBtn')), null);
  assert.equal(S.gateOf(null), null);
  assert.equal(S.gateOf({}), null);
});

test('the line under a child counts in words', () => {
  assert.equal(S.statLine(1, 1), '1 paper · 1 mistake');
  assert.equal(S.statLine(0, 12), '0 papers · 12 mistakes');
});

test('papers.html is index.html with the Papers edits, and up to date', async () => {
  const { papersHtml, EDITS } = await import('./papers-app.mjs');
  const index = read('index.html');
  const papers = read('papers.html');
  assert.equal(papers, papersHtml(index), 'run `node tools/papers-app.mjs` and commit papers.html');
  assert.match(papers, /<script>window\.POLYMATH_PAPERS_APP = true;<\/script>/);
  assert.ok(papers.indexOf('POLYMATH_PAPERS_APP = true') < papers.indexOf('<script src='), 'the switch is set before any script runs');
  assert.match(papers, /href="papers\.webmanifest"/);
  assert.ok(EDITS.length >= 5);
  assert.throws(() => papersHtml('<html lang="en"><html lang="en">'), /once/);
  const manifest = JSON.parse(read('papers.webmanifest'));
  assert.equal(manifest.start_url, './papers.html');
  assert.equal(manifest.name, 'Polymath Papers');
  assert.notEqual(manifest.id, JSON.parse(read('manifest.webmanifest')).id, 'its own app, not a second Study Buddy');
});

test('index.html holds what students.js and Papers lean on', () => {
  const html = read('index.html');
  for (const fn of ['function studentsSave(', 'function studentsNameEverything(', 'function mistakesByStudent(', 'function papersByStudent(',
    'function pickStudent(', 'function papersAppDress(']) {
    assert.ok(html.includes(fn), fn);
  }
  // Stamped with the app's own version, whichever that is.
  const v = html.match(/APP_VERSION = 'v([\d.]+)'/)[1];
  assert.ok(html.includes(`<script src="students.js?v=${v}"></script>`), 'students.js?v=' + v);
  assert.ok(html.includes(`<link rel="stylesheet" href="students.css?v=${v}">`), 'students.css?v=' + v);
  assert.match(html, /id="studentsBtn"/);
  // Papers keeps Study Buddy's upload: no rule in the page differs between the two sites.
  for (const gone of ['papersOnlyFromLibrary', 'papersInLibrary', 'paperLibraryUpload']) assert.ok(!html.includes(gone), gone + ' is gone');
  const door = html.slice(html.indexOf('async function handleUpload(files) {'), html.indexOf('async function uploadPile('));
  assert.ok(!/PAPERS_APP/.test(door), 'the upload door is the same in both');
  // An upload is the uploader's own paper, under the child it is for.
  assert.match(html, /child: childToKeep\(\),\s+\/\/ 👧👦 whoever chose the file/);
  assert.match(html, /ownerUid: owner,/);
  // Work that starts in code asks too: a worksheet named on the link, a dropped PDF.
  assert.match(html, /await TutorStudents\.askFirst\('Open the worksheet from your link'\)/);
  assert.match(html, /TutorStudents\.askFirst\(files\.length > 1 \? 'Upload the dropped PDFs' : 'Upload the dropped PDF'\)/);
  // The roster is written in a transaction, after every unnamed record has an owner.
  const save = html.slice(html.indexOf('async function studentsSave(change) {'), html.indexOf('async function studentsNameEverything('));
  assert.ok(save.indexOf('studentsNameEverything(') < save.indexOf('db.runTransaction('), 'named first, then written');
  assert.match(save, /tx\.set\(ref, patch, \{ merge: true \}\)/);
  // Mistakes are filed under the child even with one child on the sign-in.
  assert.match(html, /child: paperChild\(\) \|\| childToKeep\(\)/);
  assert.match(html, /return mistChildNow\(\) \|\| \(myStudents\.length === 1 && myStudents\[0\]\.name\) \|\| '';/);
});

/* ---------------- 👧 a sign-in named after a child (v1.118.0) ---------------- */
import vm from 'node:vm';
const ASH = { name: 'Amy Lim', level: 'P6', subject: 'math' }, DAN = { name: 'Dan Lim', level: 'P4', subject: 'both' };
function visit({ kids, displayName = '', email = 'x@example.com', link = '', device = '', chosen = '', record = null, uid = 'u1', teacher = false, papers = false } = {}) {
  const html = read('index.html');
  const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i > 0 && j > i, a); return html.slice(i, j); };
  const box = seed => { const m = new Map(Object.entries(seed)); const o = {}; for (const [k, v] of m) o[k] = v;
    Object.defineProperties(o, { getItem: { value: k => Object.hasOwn(o, k) ? o[k] : null }, setItem: { value: (k, v) => { o[k] = String(v); } }, removeItem: { value: k => { delete o[k]; } } }); return o; };
  const c = { console, URLSearchParams, String, Object, Array, parseInt, OPEN_LINK_CHILD: link, currentUser: { uid, displayName, email }, isAdmin: () => teacher, papersAsFamily: () => papers,
    localStorage: box(device ? { ['tutorActiveName:' + uid]: device, ['tutorActiveStudent:' + uid]: '0' } : {}), sessionStorage: box(chosen ? { ['tutorPicked:' + uid]: chosen } : {}) };
  c.window = { PolymathAccess: { state: { uid, record } } };
  vm.createContext(c);
  vm.runInContext(cut('var STUDENT_LEVELS =', '/* THE ONE READER for the students') + cut('var ACTIVE_KEY =', '/* ---- THE ROSTER IS SETTLED'), c);
  c.myStudents = kids; c.loadActiveIdx();
  return { c, now: () => c.activeStudent().name };
}

test('a sign-in named after the second child opens on them, whatever the device kept', () => {
  assert.equal(visit({ kids: [ASH, DAN], displayName: 'Dan' }).now(), 'Dan Lim');
  assert.equal(visit({ kids: [ASH, DAN], displayName: 'Dan', device: 'Amy Lim' }).now(), 'Dan Lim', 'the sister was only ever the first on the list');
  assert.equal(visit({ kids: [ASH, DAN], displayName: '', email: 'dan.2016@students.example' }).now(), 'Dan Lim', 'a centre username');
  assert.equal(visit({ kids: [ASH, DAN], displayName: 'Dan', chosen: 'Amy Lim' }).now(), 'Amy Lim', 'somebody chose her during this visit');
  assert.equal(visit({ kids: [ASH, DAN], displayName: 'Amy', link: 'dan lim' }).now(), 'Dan Lim', 'the link says who');
});
test('a parent’s sign-in is as it was: the last child on this device, else the first', () => {
  assert.equal(visit({ kids: [ASH, DAN], displayName: 'Mary Lim' }).now(), 'Amy Lim');
  assert.equal(visit({ kids: [ASH, DAN], displayName: 'Mary Lim', device: 'Dan Lim' }).now(), 'Dan Lim');
  assert.equal(visit({ kids: [ASH, DAN], displayName: 'Lim' }).now(), 'Amy Lim', 'a shared family name is nobody');
  assert.equal(visit({ kids: [ASH, DAN], displayName: 'Dan', teacher: true }).now(), 'Amy Lim', 'and never for the teacher');
  assert.equal(visit({ kids: [ASH, DAN], displayName: 'Dan', papers: true, device: 'Amy Lim' }).now(), 'Amy Lim', 'nor for his children on Papers');
});
test('a choice holds for the visit, on every reading of the roster, and is forgotten at sign-out', () => {
  const v = visit({ kids: [ASH, DAN], displayName: 'Dan' });
  v.c.setActiveIdx(0); v.c.loadActiveIdx(); assert.equal(v.now(), 'Amy Lim');
  v.c._picked = null; v.c.loadActiveIdx(); assert.equal(v.now(), 'Amy Lim', 'a reload of the same tab');
  v.c.pickedForget(); v.c.loadActiveIdx(); assert.equal(v.now(), 'Dan Lim');
  v.c.setActiveIdx(0); v.c.currentUser = { uid: 'u2', displayName: 'Dan', email: '' }; v.c.loadActiveIdx(); assert.equal(v.now(), 'Dan Lim', 'one account’s choice is not the next one’s');
  assert.match(read('index.html'), /rosterForget\(\);\n\s*pickedForget\(\);/);
});
test('names are matched whole, and two that fit are nobody', () => {
  const { c } = visit({ kids: [ASH, DAN] }), at = (names, said) => c.childNamed(names.map(name => ({ name })), said);
  assert.equal(at(['Tan Wei', 'Tan Wei Ling'], 'tan wei ling'), 1); assert.equal(at(['Tan Wei Ming', 'Tan Wei Ling'], 'Tan Wei'), -1);
  assert.equal(at(['Dan', 'Amy'], 'Dan Lim Jun Hao'), 0); assert.equal(at(['Dan', 'Amy'], 'Daniel'), -1);
  assert.equal(at(['Mei', 'Jun'], 'Tan Mei Ling'), -1, 'a mother whose name has the child’s in it'); assert.equal(at(['José', 'Amy'], 'jose'), 0);
  assert.equal(at(['小明', '小红'], '小红'), 1); assert.equal(at(['Amy'], ''), -1);
});
test('an approved child who was never typed in is offered; nicknames are not taken for new children', () => {
  const rec = (...children) => ({ status: 'approved', children }), a = { name: 'Amy Lim Xin', level: 'P6', subjects: 'math' }, d = { name: 'Dan Lim', level: 'P4', subjects: 'both' };
  const got = o => JSON.parse(JSON.stringify(visit(o).c.childrenNotHere()));
  assert.deepEqual(got({ kids: [ASH], displayName: 'Dan', record: rec(a, d) }), [{ name: 'Dan Lim', level: 'P4', subject: 'both' }]);
  assert.deepEqual(got({ kids: [ASH], displayName: 'Mary', record: { ...rec(a, d), status: 'pending' } }), []);
  assert.deepEqual(got({ kids: [ASH, DAN], displayName: 'Dan', record: rec(a, d) }), []);
  assert.deepEqual(got({ kids: [{ ...ASH, name: 'Princess' }, DAN], displayName: 'Mary', record: rec(a, d) }), [], 'the same two children under another name');
  assert.deepEqual(got({ kids: [ASH], displayName: 'Mary', record: rec(a, { name: 'Baby', level: 'P1', subjects: 'math' }, { name: 'Tot', level: 'P3', subjects: 'math' }) }), [], 'no class here for them');
  assert.deepEqual(got({ kids: [ASH], displayName: 'Mary', record: rec(a, { name: 'Tot', level: 'P3', subjects: 'both' }) }), [{ name: 'Tot', level: 'P3', subject: 'science' }]);
  const v = visit({ kids: [ASH], displayName: 'Dan', record: rec(a, d) });
  assert.equal(v.c.childMissing(v.c.childrenNotHere()).name, 'Dan Lim', 'and the window comes up by itself for the child whose sign-in it is');
  v.c.setActiveIdx(0); assert.equal(v.c.childMissing(v.c.childrenNotHere()), null, 'not once somebody has been chosen');
  const m = visit({ kids: [ASH], displayName: 'Mary', record: rec(a, d) }); assert.equal(m.c.childMissing(m.c.childrenNotHere()), null, 'nor on the mother’s own');
});
