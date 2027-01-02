#!/usr/bin/env node
/* =====================================================================
   tools/tutor-tests.mjs — the harness for Study Buddy
   ---------------------------------------------------------------------
   It loads the REAL sections out of index.html and runs them against
   stubs, because every single failure in here is SILENT and the app goes
   on looking perfectly right:

   • A help ceiling that stops being applied is an app that hands a
     ten-year-old the answer their parent switched off, on a screen that
     still says "Nudges only".
   • A ceiling applied to the hints and not to the chat, or not to the
     marking, is the same thing one press further along.
   • A verdict left on a blank is a red cross on a question nobody
     attempted — the one mistake this app can make.
   • A page number read batch-local rather than global cites the wrong page
     on every question after the third, and files every mistake picture
     from the wrong page with it.
   • A digest that comes back empty is an ungrounded answer, and nothing
     throws.
   • An `askGemini` call site that forgets `aiGrounding` grounds one button
     and not the next — which is exactly what the one-door rule exists to
     prevent, and nothing anywhere would say so.

   Run: node tools/tutor-tests.mjs
   ===================================================================== */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const FILE = join(here, '..', 'index.html');
const html = readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n');
const learnerSource = readFileSync(join(here, '..', 'functions', 'learner-guidance.js'), 'utf8');

let failures = 0;
let checks = 0;
function ok(name, cond, detail) {
  checks++;
  if (cond) { console.log('  ✓ ' + name); return; }
  failures++;
  console.log('  ✗ ' + name + (detail ? '\n      ' + detail : ''));
}
function eq(name, got, want) {
  ok(name, JSON.stringify(got) === JSON.stringify(want),
     'got ' + JSON.stringify(got) + ', wanted ' + JSON.stringify(want));
}
function section(t) { console.log('\n' + t); }

/* ---- Pull the real source out of the file ---- */
function between(startMarker, endMarker, what) {
  const a = html.indexOf(startMarker);
  if (a === -1) throw new Error('could not find the start of ' + what + ' (' + startMarker.slice(0, 48) + '…)');
  const b = html.indexOf(endMarker, a + startMarker.length);
  if (b === -1) throw new Error('could not find the end of ' + what + ' (' + endMarker.slice(0, 48) + '…)');
  return html.slice(a, b);
}

/* The end markers start at their own `/*` on purpose: cut a block in the
   middle of a comment and what comes out has an unterminated /* in it, and
   the harness dies on a syntax error in code that is perfectly fine. */
const BAR = '/* =====================================================================';
const SRC_DEADLINES = between('/* ================= AI request deadlines ================= */',
                             '/* ================= End AI request deadlines ================= */', 'request deadlines');
const SRC_CORE   = between('/* ================= Small helpers ================= */',
                           BAR + '\n   THE ANNOTATION ENGINE', 'the helpers, the ladder and the grounding');
const SRC_ANN    = between('/* Unrotated frame of an x/y/w/h annotation.',
                           '/* ================= Undo / redo ================= */', 'the annotation shapes');
/* 📎 The two predicates every surface asks about a pasted picture. Cut for
   real rather than stubbed, so a guard that changes meaning changes here. */
const SRC_PIC    = between("function annPastePic(a) { return !!(a && a.type === 'image'); }",
                           '/* ---- The decoded pictures ----', 'the picture predicates');
const SRC_KEY    = between(BAR + '\n   🔑 THE ANSWER KEY', BAR + '\n   THE STUDY BUDDY', 'the answer key');
const SRC_BUDDY  = between('var hints = [];', BAR + '\n   THE SCREENS', 'the buddy');
const SRC_SIZE   = between('/* ================= HOW BIG THE MARK IS =================',
                           '/* Stroke eraser: drag across ink', 'the size control');
const SRC_BODY   = between('/* THE ONE PLACE A SAVED BODY BECOMES',
                           'async function openWorksheet', 'the body reader');
const SRC_STAMP  = between('/* A Firestore timestamp, a Date, a number or nothing',
                           'async function deleteWorksheet', 'the timestamp reader');
const SRC_SAVE   = between('/* ================= AUTO-SAVE =================',
                           '/* `worksheets` is an ANSWER once', 'auto-save');
/* 📱💻 The join of two devices' work on one paper, which the copy on the device
   is put back through as well. */
const SRC_JOIN   = between('/* ================= TWO DEVICES, ONE WORKSHEET', '/* ================= End of two devices', 'the join');
const SRC_PRAC   = between('var pracSel = {};',
                           '/* THE ONE PLACE ANYTHING IN THIS APP IS COPIED', 'practising the mistakes');
const SRC_PEOPLE = between('var PEOPLE_COL =', 'function renderAuth() {', 'the first sign-in and the roster');
const SRC_GUIDE  = between('/* ---- WHOSE HELP LEVEL IS IT? ----', 'function openGradeModal(', 'the help-level lock');
const SRC_COVER  = between('var COVER_W =', "/* ---- The worksheet list ---- */", 'the worksheet cover');
/* The rebuild: the crop machinery ported from Scan & Answer under the SAME
   identifiers, so that a fix in either app copies straight across. */
const SRC_REBUILD = between('var MB_FIG_MAX = 4;',
                            '/* ================= The mistake book =================', 'the question rebuild');
const SRC_TIERS   = between('/* ---- WHICH TIER THIS ONE IS',
                            'async function loadMistakes(quiet) {', 'the three tiers');
/* The teacher's copy of a student's book: what may travel off the device,
   and what the panel makes of it. */
const SRC_MIRROR  = between('var MIST_MIRROR_MAX =',
                            'async function mistakeImageUrl(m) {', 'the mistake mirror');
/* The ONE renderer the card, the practice session and the printed sheet all
   build the question with. The practice tests below drive it for real. */
const SRC_QNODES  = between('/* =====================================================================\n   THE ONE PLACE A MISTAKE\'S QUESTION IS DRAWN',
                            'function mistakeCard(m) {', 'the question renderer');

/* The ruler drawn on the copy of a page that goes to the model, and the
   crosshair on the spot the student tapped. Cut short of `pageJpegForModel`,
   which needs a real canvas — what is testable here is the ARITHMETIC that
   decides where the crosshair lands. */
const SRC_RULER  = between('/* ================= THE RULER AND THE CROSSHAIR',
                           '/* The whole page as the MODEL reads it', 'the ruler and the crosshair');

const SRC_PALM   = between('var stylusOnly = (function () {',
                           'function attachOverlayHandlers(p) {', 'palm rejection and touch navigation');

/* ---- A sandbox with just enough world to evaluate them ---- */
const noop = () => {};
const domStub = {
  getElementById: () => null,
  querySelectorAll: () => [],
  createElement: () => ({ style: {}, classList: { add: noop, remove: noop, toggle: noop },
                          appendChild: noop, setAttribute: noop, addEventListener: noop, focus: noop,
                          remove: noop }),
  addEventListener: noop
};
/* A real map, because the local backup's whole job is what it keeps and what
   it clears — a stub that swallows both would agree with any behaviour. */
const store = new Map();
const localStorageStub = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: k => { store.delete(k); },
  key: i => [...store.keys()][i] ?? null, get length() { return store.size; }
};
const sandbox = {
  console,
  document: domStub,
  window: { addEventListener: noop, confirm: () => false },
  localStorage: localStorageStub,
  db: null, auth: null, storage: null, firebase: null,
  // The answer-key block reads these at CALL time; they are declared in
  // parts of the file this harness deliberately does not evaluate.
  pages: [], annotations: [], wsEpoch: 0, view: '', currentDocId: '', pdfDoc: null,
  STORAGE_DIR: 'tutor-worksheets', ADMIN_DISPLAY_NAME: 'Mr Chung',
  // The usage door asks who is signed in; the teacher is never recorded.
  ADMIN_EMAIL: 'chungzhikai@gmail.com',
  // The size control and auto-save reach these at CALL time.
  selectedId: null, editingId: null, tool: 'pen', strokeW: 3, fontSize: 16,
  dirty: false, docName: 'Worksheet', currentUser: null, wsKey: {},
  renderAllOverlays: noop, pushUndo: noop, setDirty: noop, toast: noop,
  applyKeyVisibility: noop, renderHints: noop, renderMarking: noop, renderChat: noop,
  performSave: noop, round2: v => Math.round(v * 100) / 100,
  worksheetBody: () => '{}',
  // The practice session and the printed sheet reach these at CALL time.
  mistakes: [], mistFilter: 'open', levelLabel: v => v, subjectLabel: () => 'Science',
  // The rebuild reads these at CALL time only; nothing here calls it.
  MISTAKE_DIR: 'tutor-mistakes', marking: { items: [] },
  // The cover reads the pages the STUDENT has, and writes one small field.
  worksheets: [], COLLECTION: 'tutorWorksheets', studentPages: () => [],
  // The two locks on a worksheet the teacher SET.
  assignments: [], assignmentsLoaded: false,
  mistakeImageUrl: () => Promise.resolve(''), setMistakeCleared: noop, renderMistakes: noop, MistakeRule: createRequire(import.meta.url)('../mistake-rule.js'),
  aiAvailable: () => true, loadTeachingNotes: () => Promise.resolve(),
  chungAvatar: () => ({ style: {}, classList: { add: noop } }), chungSays: n => n,
  boxNode: () => ({}), escHtml: v => String(v),
  bodyByteLength: j => String(j).length,
  setTimeout, clearTimeout, Blob: class { constructor(p) { this.size = String(p).length; } },
  Math, JSON, Date, String, Number, Array, Object, parseInt, parseFloat, isNaN, Promise,
  // The touch-navigation engine keeps its live fingers in a Map.
  Map, Set, AbortController
};
vm.createContext(sandbox);
vm.runInContext(learnerSource, sandbox, { filename: 'learner-guidance.js' });
vm.runInContext(SRC_DEADLINES + '\n' + SRC_CORE + '\n' + SRC_ANN + '\n' + SRC_PIC + '\n' + SRC_KEY + '\n' + SRC_BUDDY +
                '\n' + SRC_SIZE + '\n' + SRC_BODY + '\n' + SRC_STAMP + '\n' + SRC_JOIN + '\n' + SRC_SAVE +
                '\n' + SRC_PRAC + '\n' + SRC_PEOPLE + '\n' + SRC_COVER + '\n' + SRC_GUIDE +
                '\n' + SRC_REBUILD + '\n' + SRC_TIERS + '\n' + SRC_MIRROR + '\n' + SRC_QNODES + '\n' + SRC_PALM +
                '\n' + SRC_RULER + '\n' + between('function pageUnitOf(', 'var _pdfDraws', 'the size of a page\'s own point'),
                sandbox, { filename: 'index.html' });
const S = sandbox;

/* =====================================================================
   1. THE HELP CEILING — the thing the whole app turns on
   ===================================================================== */
section('The help ceiling');

eq('"nudge" allows one rung', S.rungsAllowed('nudge').map(r => r.key), ['nudge']);
eq('"concepts" allows two', S.rungsAllowed('concepts').map(r => r.key), ['nudge', 'concepts']);
eq('"method" allows three', S.rungsAllowed('method').map(r => r.key), ['nudge', 'concepts', 'method']);
eq('"answer" allows all four', S.rungsAllowed('answer').map(r => r.key),
   ['nudge', 'concepts', 'method', 'answer']);

/* A worksheet saved by a later version with a help level this build has
   never heard of must NOT quietly become one that gives out full answers. */
eq('an unknown help level falls back to the DEFAULT, never to the top',
   S.rungsAllowed('supercharged').map(r => r.key), S.rungsAllowed(S.HINT_DEFAULT).map(r => r.key));
ok('…and the default is not the top rung', S.HINT_DEFAULT !== 'answer',
   'HINT_DEFAULT is "' + S.HINT_DEFAULT + '"');
eq('a missing help level falls back the same way',
   S.rungsAllowed(undefined).map(r => r.key), S.rungsAllowed(S.HINT_DEFAULT).map(r => r.key));

/* Every grade the picker offers must name a rung that exists, or a parent
   picks a level the ladder cannot honour. */
ok('every grade in the picker names a real rung',
   S.GUIDANCE_GRADES.every(g => S.HINT_RUNG_KEYS.indexOf(g.key) !== -1),
   'grades: ' + S.GUIDANCE_GRADES.map(g => g.key).join(', '));
ok('there is one grade per rung', S.GUIDANCE_GRADES.length === S.HINT_RUNGS.length);

/* The prompt only ever ASKS for the allowed rungs — that is what makes the
   ceiling real rather than a thing the page hides. */
const askedNudge = S.hintPromptFor(S.rungsAllowed('nudge'));
ok('the hint prompt asks only for the allowed rungs',
   askedNudge.includes('"nudge"') && !askedNudge.includes('"answer"'), askedNudge);

/* =====================================================================
   2. …and it is applied in all three places
   ===================================================================== */
section('The ceiling reaches the chat and the marking too');

S.wsMeta = { level: '', subject: '', guidance: 'nudge' };
ok('the chat is told the answer is off at a low level', /NUDGE/.test(S.buddyCeilingRule()));
ok('a blank question keeps its answer back at a low level', /BLANK/.test(S.markBlankRule()));
S.wsMeta.guidance = 'answer';
eq('at full help the chat rule falls away', S.buddyCeilingRule(), '');
eq('…and so does the blank rule', S.markBlankRule(), '');
S.wsMeta.guidance = 'method';
ok('at "method" the chat is still held back', S.buddyCeilingRule().length > 0);

/* =====================================================================
   3. Reading the ladder back — a rung nobody asked for never lands
   ===================================================================== */
section('Reading a ladder out of a reply');

S.wsMeta = { level: 'P5', subject: 'science', guidance: 'concepts' };
S.pages = [];
const modelReply = {
  question: 'Explain why the puddle dried up.',
  number: '7',
  rungs: [
    { key: 'answer',   text: 'The water evaporated.', keywords: [] },     // NOT asked for
    { key: 'concepts', text: 'This is about the water cycle.', keywords: ['evaporation', 'water vapour'] },
    { key: 'nudge',    text: 'Look at where the water went.', keywords: [] },
    { key: 'invented', text: 'nonsense', keywords: [] }
  ]
};
S.window.askGemini = async () => JSON.stringify(modelReply);
const ladder = await S.hintLadderFor({ num: 1, baseH: 800, canvas: { width: 0, height: 0 } }, { x: 10, y: 100 });

eq('a rung the help level locks is DROPPED even when the model sends it',
   ladder.rungs.map(r => r.key), ['nudge', 'concepts']);
ok('…and its text never reaches the page',
   !JSON.stringify(ladder).includes('The water evaporated'), JSON.stringify(ladder));
ok('a key nobody asked for is dropped', !JSON.stringify(ladder).includes('nonsense'));
eq('the rungs come back in LADDER order, not reply order',
   ladder.rungs.map(r => r.key), ['nudge', 'concepts']);
eq('keywords ride on the concepts rung', ladder.rungs[1].keywords, ['evaporation', 'water vapour']);
eq('and nowhere else', ladder.rungs[0].keywords, []);
eq('the question comes back for the card', ladder.question, 'Explain why the puddle dried up.');

S.window.askGemini = async () => JSON.stringify({ question: '', rungs: [] });
const empty = await S.hintLadderFor({ num: 1, baseH: 800, canvas: { width: 0, height: 0 } }, { x: 10, y: 100 });
eq('a reply with no rungs comes back empty rather than throwing', empty.rungs, []);

/* =====================================================================
   4. Marking — a blank is NEVER marked wrong
   ===================================================================== */
section('Marking');

const blank = S._markFields({ studentAnswer: '', verdict: 'wrong', marks: '0/2', feedback: 'You got it wrong' });
eq('a blank is not marked', blank.marked, false);
eq('…its verdict is dropped', blank.verdict, '');
eq('…its feedback goes with it', blank.feedback, '');
/* The marks are the ONE thing that survives a blank, and they are not an
   exception to the rule: "0 out of 2" is the allocation the paper printed,
   not a judgement on an answer nobody wrote. The verdict, the feedback and
   the cross on the page all still stand down. */
eq('…but the marks it was worth stand, awarded 0', blank.marks, '0/2');
eq('…and the telling-off with it', blank.feedback, '');

/* =====================================================================
   🕳 …and the ONE blank that IS a mistake
   ---------------------------------------------------------------------
   The rule above does not move: a skipped question still gets no verdict,
   no feedback and no cross, and the report still counts it blank. What
   changes is whether it reaches the MISTAKE BOOK, and BOTH directions of
   that are silent. File none of them and the questions a child is most
   stuck on are quietly lost, on a screen saying the book is up to date.
   File the tail as well and the book fills with questions nobody has
   failed at, which is a book nobody opens twice.
   ===================================================================== */
const paper = str => str.split('').map(c => ({ marked: c === 'a', verdict: c === 'a' ? 'wrong' : '' }));
const skips = str => paper(str).map((it, i, all) => (S.markSkipped(all, i) ? i : -1)).filter(i => i >= 0);

eq('a blank with an answered question after it was SKIPPED', skips('a.a'), [1]);
/* It is the LAST answered question that ends the paper, never the next
   one: "is the question after this answered?" files only the final blank
   of a run and loses every one before it. */
eq('a RUN of blanks before an answer is every one of them', skips('a..a'), [1, 2]);
eq('the blanks at the END are the tail — out of time, not stuck', skips('aa..'), []);
eq('…and a paper blank from question one is all tail', skips('....'), []);
eq('gone past, then stopped: only the first is filed', skips('a.a..'), [1]);
eq('an attempted question is never a skip, whatever its verdict',
   S.markSkipped([{ marked: true, verdict: 'wrong' }, { marked: true, verdict: 'correct' }], 0), false);
/* A CORRECT answer ends the tail just as a wrong one does. The test is
   whether they CARRIED ON past the blank; how the questions after it went
   has nothing to do with it. */
eq('a correct answer after a blank makes it a skip too',
   S.markSkipped([{ marked: false, verdict: '' }, { marked: true, verdict: 'correct' }], 0), true);
eq('the tail is measured from the last answered question', S.markLastAnswered(paper('a..a..')), 3);
eq('a paper nobody attempted has none', S.markLastAnswered(paper('...')), -1);
eq('…and nothing at all is not a crash',
   [S.markLastAnswered(), S.markSkipped(undefined, 0), S.markSkipped([], 3)], [-1, false, false]);

const written = S._markFields({ studentAnswer: '1.4', verdict: 'PARTIAL', marks: '1/2', feedback: 'Nearly.' });
eq('a written answer is marked', written.marked, true);
eq('the verdict is read case-insensitively', written.verdict, 'partial');
eq('the marks survive', written.marks, '1/2');

const invented = S._markFields({ studentAnswer: '1.4', verdict: 'almost there', feedback: 'Nearly.' });
eq('a verdict the model invented is dropped', invented.verdict, '');
eq('…but the student\'s work still shows as marked', invented.marked, true);
eq('…with the feedback kept', invented.feedback, 'Nearly.');

/* The page a question is on is GLOBAL, not batch-local: the model numbers
   the pictures 1..n within the batch it was handed. Get this wrong and
   every question after the third cites the wrong page — and every mistake
   picture is cropped from it. */
const it3 = S._markNewItem({ question: 'Q', answer: 'A', page: 2 }, [4, 5, 6]);
eq('the 2nd picture of a batch of pages 4,5,6 is page 5', it3.page, 5);
const itBad = S._markNewItem({ question: 'Q', answer: 'A', page: 9 }, [4, 5, 6]);
eq('a picture outside the batch falls back to the batch\'s first page', itBad.page, 4);
const itNone = S._markNewItem({ question: 'Q', answer: 'A' }, [1, 2]);
eq('a missing page falls back the same way', itNone.page, 1);
eq('an empty row is not a question', S._markNewItem({}, [1]), null);
/* THE PAGE NUMBERS ARE THE REAL ONES, not an index into the run. With an
   answer key hidden the pages a student has are not consecutive, so the
   3rd picture of a run can be page 6 — and a mistake picture cropped from
   "page 3" would then be a picture of a different question entirely. */
const itSkip = S._markNewItem({ question: 'Q', answer: 'A', page: 3 }, [1, 2, 6]);
eq('a run that skips a hidden key page still names the real page', itSkip.page, 6);

/* A question straddling a batch boundary is ONE question, not two halves
   each with half an answer. */
const into = [];
S._markFoldRows([{ number: '8', question: 'The first half', answer: '', page: 1 }], [1], into);
S._markFoldRows([{ continuation: true, question: 'the second half.', answer: '42 cm', page: 1,
                   explanation: 'Because…', studentAnswer: '40', verdict: 'wrong', feedback: 'Check the units.' }],
                [2], into);
eq('a continuation folds into the question before it', into.length, 1);
eq('…its wording is joined', into[0].question, 'The first half the second half.');
eq('…the answer comes from the half that could see the whole question', into[0].answer, '42 cm');
eq('…the page it ENDS on is remembered', into[0].endPage, 2);
eq('…and the marking is merged in', into[0].verdict, 'wrong');

const two = [];
S._markFoldRows([{ number: '1', question: 'A', answer: 'a', page: 1 },
                 { continuation: true, question: 'B', answer: 'b', page: 1 }], [1], two);
eq('a continuation that is NOT the first row of a batch is its own question', two.length, 2);

/* =====================================================================
   5. The grounding — one door, four kinds
   ===================================================================== */
section('The grounding');

S.currentUser = null;
S.wsMeta = { level: 'P5', subject: 'science', guidance: 'method' };
S.teachingNotes = [{
  id: 'n1', title: 'Heat', subjects: [], levels: [],
  guidance: 'Never accept "it dries up" — the answer must name evaporation.',
  keywords: ['evaporation', 'water vapour'],
  markingStandards: 'A missing keyword is at best a partial mark.',
  keyFacts: 'Evaporation happens at the surface of a liquid.'
}];
S.aiStyle = {
  profileSamples: 12,
  profile: {
    styleRules: 'Short full sentences.',
    markingStandards: 'Be strict about units.',
    keywords: ['evaporation'],
    exemplars: [{ q: 'Why did it dry?', a: 'The water evaporated into water vapour.' }]
  }
};

const gMark  = S.aiGrounding('mark');
const gHint  = S.aiGrounding('hint');
const gTeach = S.aiGrounding('teach');
const gAns   = S.aiGrounding('answer');

ok('the hand-typed guidance reaches EVERY kind, marking included',
   [gMark, gHint, gTeach, gAns].every(g => g.includes('it dries up')));

ok('marking gets the marking standards', gMark.includes('A missing keyword'));
ok('marking never gets the key facts', !gMark.includes('surface of a liquid'));
ok('marking never gets the exemplar answers', !gMark.includes('evaporated into water vapour'),
   'a marker handed the answer stops marking against the paper');
/* The profile's `markingStandards` is a GUESS a model drew from the teacher's
   answers, and an inference must never decide a mark: the standard a student
   is held to is the typed notes and guidance. It used to reach marking. */
ok("marking never gets the profile's INFERRED marking standard", !gMark.includes('Be strict about units'));
ok("'How this teacher marks' is never in a marking digest", !gMark.includes('How this teacher marks'));
ok('marking still gets the rules and the keywords', gMark.includes('Short full sentences') && gMark.includes('evaporation'));

ok('a hint gets the key facts it is built from', gHint.includes('surface of a liquid'));
ok('a hint gets the keywords to steer towards', gHint.includes('evaporation'));
ok('a hint does NOT get the marking standards', !gHint.includes('A missing keyword'),
   'a hint is not a mark');
ok('a hint DOES get the exemplars, so it sounds like this teacher',
   gHint.includes('evaporated into water vapour'));

ok('every kind states an authority order', [gMark, gHint, gTeach, gAns].every(g => g.includes('AUTHORITY ORDER')));
ok('the hint authority order puts the worksheet first', /worksheet itself prints/.test(gHint));

S.teachingNotes = [];
S.aiStyle = null;
const noMark = text => text.replace(/\u2063[^\u2063]*\u2063/g, '');   // 🧠 what the call is for, lifted out before sending (tools/taught-tests.mjs)
eq('no notebook still gets the worksheet learning level', noMark(S.aiGrounding('hint')), S.learnerGuidance());
ok('an empty notebook does not add an empty reference heading', !S.aiGrounding('hint').includes('REFERENCE NOTES'));

/* =====================================================================
   The teacher's corrections reach this app (v1.14.0)
   Document A is read WHOLE (per-bucket profiles, the corpus, the edits and
   their lessons) and document C — the Science portal's corrections — beside
   it. Every failure here is silent: the hint still comes back, it simply
   goes on making the mistake the teacher corrected yesterday.
   ===================================================================== */
section("The teacher's corrections reach this app");
S.wsMeta = { level: 'P5', subject: 'science', guidance: 'method' };
S.teachingNotes = [];
S.cerStyle = null;
S.aiStyle = {
  samples: [{ k: 's1', q: 'Why did the water level in the beaker fall?', a: 'The water evaporated into water vapour and escaped.', lvl: 'p5', sub: 'science' }],
  edits: [{ k: 'e1', q: 'Why did the ice melt?', wrote: 'It got hot.', a: 'The ice gained heat from the surroundings and melted.',
            lvl: 'p5', sub: 'science', note: 'Always name the direction of heat flow.' }]
};
const nulBlk = S.styleBlock('hint', 'Why did the water level fall?');
ok('with NO profile the exemplars still reach a hint (no early return)', nulBlk.includes('evaporated into water vapour'));
ok('…and the lessons', nulBlk.includes('direction of heat flow'));
ok('…and the raw pairs', nulBlk.includes('the teacher rewrote it as: The ice gained heat'));
ok('…and the heading counts the corrections being followed', /following 1 correction\b/.test(nulBlk));
ok('the pairs go LAST, nearest the question', nulBlk.indexOf('rewrote it as') > nulBlk.indexOf('direction of heat flow'));
ok('the summary says the loop is in force with no profile at all',
   S.groundingSummary().some(b => /learned style/.test(b)) && S.groundingSummary().some(b => /^1 correction$/.test(b)));
const mkBlk = S.styleBlock('mark', 'Why did the water level fall?');
ok("'mark' gets no exemplars", !mkBlk.includes('evaporated'));
ok("'mark' gets no lessons and no pairs", !mkBlk.includes('direction of heat flow') && !mkBlk.includes('rewrote it as'));
ok("'mark' with nothing but corrections is an EMPTY block", mkBlk === '');
S.aiStyle = { samples: [], edits: [], profiles: { _global: {
  styleRules: 'Full sentences.', markingStandards: 'Inferred: no mark without the keyword.',
  fixes: ['Name the process.'], keywords: ['evaporation'] } } };
const mkBlk2 = S.styleBlock('mark', '');
ok("'mark' never contains 'How this teacher marks'", !mkBlk2.includes('How this teacher marks') && !mkBlk2.includes('no mark without the keyword'));
ok("'mark' gets no fixes", !mkBlk2.includes('Name the process'));
ok("'mark' still gets the rules and the keywords", mkBlk2.includes('Full sentences') && mkBlk2.includes('evaporation'));
ok("a hint gets the fixes", S.styleBlock('hint', '').includes('Name the process'));
ok('…but never the inferred marking standard', !S.styleBlock('hint', '').includes('no mark without the keyword'));
ok('the practice retry is marked, so it is grounded as mark', S.aiGrounding('mark').indexOf('Name the process') === -1);

/* The bucket fallback chain: lvl:sub (≥30 answers) → any:sub → _global. */
const mkSamples = n => Array.from({ length: n }, (_, i) => ({ k: 'p' + i, q: 'q' + i, a: 'a' + i, lvl: 'p5', sub: 'science' }));
let stDoc = { samples: mkSamples(30), profiles: {
  'p5:science': { styleRules: 'P5 SCIENCE VOICE' }, 'any:science': { styleRules: 'ANY SCIENCE VOICE' }, _global: { styleRules: 'GLOBAL VOICE' } } };
S.aiStyle = stDoc;
ok('the exact bucket wins with 30 answers behind it', S.styleBlock('hint', '').includes('P5 SCIENCE VOICE'));
ok('…and the heading says which', /learned from 30 of their own P5 Science answers/.test(S.styleBlock('hint', '')));
eq('the pick is reported', S.styleProfilePick('P5', 'science').bucket, 'p5:science');
ok('the summary names the bucket', S.groundingSummary().some(b => /learned style \(P5 Science\)/.test(b)));
stDoc.samples = mkSamples(29);
ok('a thin bucket (29) falls to the subject at any level', S.styleBlock('hint', '').includes('ANY SCIENCE VOICE'));
ok('…and says it fell', S.styleProfilePick('P5', 'science').fell === true);
delete stDoc.profiles['any:science'];
ok('…and then to the global profile', S.styleBlock('hint', '').includes('GLOBAL VOICE'));
S.aiStyle = { samples: [], profiles: { 'p5:science': { styleRules: 'P5 SCIENCE VOICE', n: 40 }, _global: { styleRules: 'GLOBAL VOICE' } } };
ok('with no samples in hand the bucket counts itself (profile.n)', S.styleBlock('hint', '').includes('P5 SCIENCE VOICE'));
S.aiStyle = { samples: [], profiles: { 'p5:science': { styleRules: 'P5 SCIENCE VOICE', n: 12 }, _global: { styleRules: 'GLOBAL VOICE' } } };
ok('…and a thin one still falls through', S.styleBlock('hint', '').includes('GLOBAL VOICE'));
S.aiStyle = { samples: [], profile: { styleRules: 'FLAT MIRROR' } };
ok('a document holding only the flat mirror still grounds', S.styleBlock('hint', '').includes('FLAT MIRROR'));
S.wsMeta = { level: 'P6', subject: 'math', guidance: 'method' };
S.aiStyle = { samples: mkSamples(30), profiles: { 'p5:science': { styleRules: 'P5 SCIENCE VOICE' }, _global: { styleRules: 'GLOBAL VOICE' } } };
ok('another worksheet is never served a bucket that is not its own', !S.styleBlock('hint', '').includes('P5 SCIENCE VOICE'));
eq('an untagged worksheet is the global profile', S.styleProfilePick('', '').bucket, '_global');

/* Document C — the Science portal's own corrections. */
S.wsMeta = { level: 'P5', subject: 'science', guidance: 'method' };
S.aiStyle = { samples: [], edits: [{ k: 'a1', q: 'Why did the ice melt?', wrote: 'It got hot.', a: 'The ice gained heat.', lvl: 'p5', sub: 'science', at: '2026-08-01T00:00:00Z' }] };
S.cerStyle = { v: 2, edits: [{ slot: 'q1', q: 'Why does the puddle disappear?', wrote: 'It dries.', a: 'The water evaporates into water vapour.',
                               sub: 'science', lvl: 'p5', src: 'cer', note: 'Name evaporation, never "dries up".', at: '2026-09-01T00:00:00Z' }] };
const cbBlk = S.styleBlock('hint', 'Why does a puddle disappear on a hot day?');
ok("the Science portal's corrections reach the block", cbBlk.includes('evaporates into water vapour'));
ok('…and their lessons', cbBlk.includes('never "dries up"'));
ok('…and the union is keyed apart', S.styleEditsAll().some(e => e.k === 'cer:q1' && e.src === 'cer') && S.styleEditsAll().some(e => e.k === 'a1' && e.src === 'anskey'));
ok('…and the summary counts both', S.groundingSummary().some(b => /^2 corrections$/.test(b)));
eq('…and the newest is newest whichever document holds it', S.styleRecentEdits('', 'P5', 'science')[0].k, 'cer:q1');
ok('…but none of it reaches marking', !S.styleBlock('mark', '').includes('evaporates') && !S.styleBlock('mark', '').includes('dries up'));
S.cerStyle = { v: 2, edits: [{ slot: 'q2', q: 'Q', wrote: 'W', a: 'A', sub: 'science', note: 'Same lesson twice.' }, { slot: 'q3', q: 'Q', wrote: 'W', a: 'A', sub: 'science', note: 'SAME LESSON TWICE.' }] };
eq('the same lesson twice is one lesson', S.styleLessons('P5', 'science').length, 1);

/* Retrieval by the question, this bucket first. */
S.cerStyle = null;
S.aiStyle = { samples: [
  { k: 'a', q: 'Why does a metal spoon feel colder than a wooden one?', a: 'METAL CONDUCTS heat away from the hand faster.', lvl: 'p5', sub: 'science' },
  { k: 'b', q: 'How many quarters make a whole?', a: 'FOUR quarters make one whole.', lvl: 'p4', sub: 'math' },
  { k: 'c', q: 'Why does a metal spoon feel colder than a wooden one in the morning?', a: 'MATHS METAL red herring.', lvl: 'p6', sub: 'math' }
], edits: [] };
const rqBlk = S.styleBlock('hint', 'Why does a metal spoon feel colder than a plastic one?');
ok('the exemplars are retrieved for the question', rqBlk.includes('METAL CONDUCTS') && !rqBlk.includes('FOUR quarters'));
ok("this worksheet's bucket comes before another subject's stronger match", rqBlk.indexOf('METAL CONDUCTS') < rqBlk.indexOf('MATHS METAL'));
ok('omitting the question is the old behaviour, byte for byte', S.styleBlock('hint') === S.styleBlock('hint', ''));
ok('aiGrounding hands the question through', S.aiGrounding('hint', { q: 'metal spoon colder' }).includes('METAL CONDUCTS'));

/* What a HINT retrieves for: an earlier hint on the same spot, else the
   level/subject line (which matches nothing and so hands back the newest). */
S.hints = [
  { id: 'h1', page: 2, x: 100, y: 400, question: 'Why does the metal spoon feel colder?' },
  { id: 'h2', page: 2, x: 100, y: 900, question: 'How many legs does an insect have?' },
  { id: 'h3', page: 3, x: 100, y: 410, question: 'A hint on another page' },
  { id: 'h4', page: 2, x: 110, y: 405, question: '' }
];
eq('a hint retrieves on the earlier hint at the same spot', S.hintRetrievalQuery({ num: 2 }, { x: 105, y: 410 }), 'Why does the metal spoon feel colder?');
eq('…never one further down the page', S.hintRetrievalQuery({ num: 2 }, { x: 100, y: 700 }), 'P5 Science');
eq('…never one on another page', S.hintRetrievalQuery({ num: 3 }, { x: 100, y: 900 }), 'P5 Science');
S.hints = [];

/* Fair-share pots: the second standing rule REACHES the prompt. */
S.aiStyle = null; S.cerStyle = null;
const longRuleA = 'A'.repeat(1500), longRuleB = 'B'.repeat(1500);
S.teachingNotes = [{ id: 'g1', guidance: longRuleA, subjects: [], levels: [] }, { id: 'g2', guidance: longRuleB, subjects: [], levels: [] }];
const fsBlk = S.aiGrounding('hint');
ok('the second standing rule reaches the prompt', fsBlk.includes('BBBBBBBB'));
ok('a long one is trimmed and SAYS so', fsBlk.includes(S.NOTES_TRIM_MARK));
S.teachingNotes = [{ id: 'g1', guidance: 'Short rule.', subjects: [], levels: [] }, { id: 'g2', guidance: longRuleB, subjects: [], levels: [] }];
ok('a short note is never trimmed', S.aiGrounding('hint').includes('Short rule.'));
S.teachingNotes = [{ id: 'g1', guidance: 'Name the process.', subjects: [], levels: [] }, { id: 'g2', guidance: 'name the process', subjects: [], levels: [] }];
ok('the same rule typed in two apps is one rule', (S.aiGrounding('hint').match(/ame the process/g) || []).length === 1);
ok('notesTrimTo cuts on a word and marks the cut', S.notesTrimTo('one two three four five six', 20).endsWith(S.NOTES_TRIM_MARK));
S.teachingNotes = [];

/* Which notes apply here. 'both' is Ans Key's old maths-and-science pairing
   and must not quietly grow to cover subjects that did not exist when it
   was written. */
section('Which notes apply');
eq("'both' spells out as maths and science", S.noteSubjects({ subjects: ['both'] }), ['math', 'science']);
ok("…and never reaches English", S.noteSubjects({ subjects: ['both'] }).indexOf('english') === -1);
S.wsMeta = { level: 'P5', subject: 'english', guidance: 'method' };
eq('a maths-and-science note does not ground an English paper',
   S.noteAppliesHere({ subjects: ['both'], levels: [] }), false);
eq('a note with no tags applies everywhere', S.noteAppliesHere({ subjects: [], levels: [] }), true);
eq('a P3 note does not ground a P5 worksheet',
   S.noteAppliesHere({ subjects: [], levels: ['P3'] }), false);

/* If nothing matches, the WHOLE notebook is used rather than none of it — a
   teacher who uploaded notes expects them to be read. */
S.teachingNotes = [{ id: 'x', subjects: ['chinese'], levels: [], guidance: 'A rule' }];
eq('nothing matching falls back to the whole notebook, not to nothing',
   S.notesRelevant().length, 1);

/* =====================================================================
   6. The annotation shapes — the fallbacks that keep old work right
   ===================================================================== */
section('The annotation shapes');

eq('an arrow with no `heads` field still has a head at the end', S.annHeads({ type: 'arrow' }), 'end');
eq('a line with no `heads` field still has none', S.annHeads({ type: 'line' }), 'none');
eq('a line CAN be given two heads', S.annHeads({ type: 'line', heads: 'both' }), 'both');
ok('…which makes it a double-headed arrow',
   S.annHasHeadAtStart({ type: 'line', heads: 'both' }) && S.annHasHeadAtEnd({ type: 'line', heads: 'both' }));
eq('a heads value nobody recognises falls back to the type', S.annHeads({ type: 'arrow', heads: 'wat' }), 'end');

eq('no `dash` field is a solid line', S.annDashName({}), 'solid');
eq('a dash style nobody recognises is solid too', S.annDashName({ dash: 'wavy' }), 'solid');
eq('solid has no pattern at all', S.annDashPattern({ dash: 'solid' }), null);

/* The pattern scales with the pen: a fixed one reads as dashed at 1px and
   as a solid line at 12px. */
const thin = S.annDashPattern({ dash: 'dashed', width: 1 });
const fat  = S.annDashPattern({ dash: 'dashed', width: 8 });
ok('the dash pattern is a multiple of the stroke width', fat[0] === thin[0] * 8,
   JSON.stringify(thin) + ' vs ' + JSON.stringify(fat));

/* annBounds is what the marking and the crop measure with — a shape it does
   not know would be measured at the top of the page. */
eq('a pen stroke is bounded by its points',
   S.annBounds({ type: 'pen', points: [{ x: 10, y: 20 }, { x: 30, y: 5 }] }),
   { x: 10, y: 5, x2: 30, y2: 20 });
eq('a line is bounded whichever way it was drawn',
   S.annBounds({ type: 'line', x1: 30, y1: 40, x2: 10, y2: 20 }),
   { x: 10, y: 20, x2: 30, y2: 40 });
eq('a text box is never bounded shorter than one line',
   S.annBounds({ type: 'text', x: 0, y: 0, w: 100, h: 0, fontSize: 10 }).y2, 18);

/* =====================================================================
   6b. 🔑 THE ANSWER KEY — hidden from the student, read by the buddy
   ---------------------------------------------------------------------
   Every failure in here is silent and the app carries on looking right: a
   key page left showing is the whole worksheet given away by scrolling, a
   question page wrongly hidden is a question that has vanished, and a key
   that stops reaching the prompts is a buddy marking against its own guess
   while the card says it has the answers.
   ===================================================================== */
section('The answer key');

/* =====================================================================
   THE KEY THAT TRAVELS IS THE ONE ON SCREEN
   ---------------------------------------------------------------------
   Setting a worksheet read its body off `worksheets` — a list FETCHED
   EARLIER, whose entries carry the body as it was then. A key marked since
   was simply not in the object being read, so the assignment went out with
   `keyPages: []` and every student in the class could scroll through the
   marking scheme. It failed silently and looked like success: the teacher
   saw "Set at…", and the chip on the student's copy still said whose key
   it was while showing every page of it.
   ===================================================================== */
/* Bounded by the function's OWN closing brace rather than by a character
   count. A fixed length silently stops covering the tail the moment the
   function grows — so the catch block's assertions read an empty string and
   pass or fail for a reason that has nothing to do with the code. */
const pushSrc = (function () {
  const a = html.indexOf('async function pushWorksheet');
  const b = html.indexOf('\n}\n', a);
  if (a === -1 || b === -1) throw new Error('could not bound pushWorksheet');
  return html.slice(a, b + 3);
})();
ok('a pending save is flushed before the key is read',
   /if \(currentDocId === id && dirty\) await performSave\(true\);/.test(pushSrc),
   'ticking key pages only SCHEDULES a save, and setting it straight afterwards is the obvious thing to do');
ok('the worksheet is re-read LIVE, never taken from the list',
   /db\.collection\(COLLECTION\)\.doc\(id\)\.get\(\)/.test(pushSrc) &&
   /w = Object\.assign\(\{\}, w, fresh\.data\(\), \{ id: id \}\)/.test(pushSrc),
   'openWorksheet already opens from the live document; the push has to as well');
ok('…and the read happens BEFORE the body is taken',
   pushSrc.indexOf('fresh.data()') < pushSrc.indexOf('var body = await readBody(w)'));
/* Between "hide it" and "show the marking scheme", hiding is the only safe
   way to be wrong — so an empty list never overrides one that names pages. */
ok('an empty key list never overrides a summary that names pages',
   /\(Array\.isArray\(key\.pages\) && key\.pages\.length\)/.test(pushSrc));
/* A worksheet whose key we are no longer sure of is not set at all. */
ok('a read that failed refuses to set the worksheet',
   /Could not read that worksheet just now[\s\S]{0,160}return \{ ok: false/.test(pushSrc));

/* A copy is made with the key pages frozen in, so a page marked afterwards
   would stay readable on every copy already begun — and those are exactly
   the students who have the paper open. */
ok('a key marked later reaches copies already started',
   /function keyPagesFromAssignment\(w\)/.test(html) &&
   /keyPagesFromAssignment\(w\);/.test(html));
ok('…read live from the assignment, like the locked help level',
   /function keyPagesFromAssignment[\s\S]{0,200}assignmentFor\(w\)/.test(html));
/* v1.113.0: a page he takes off the key BY HAND comes back to copies already begun, and only that: it is named in
   `keyShown`, the record is heard live, and no check may write that list (check-latency-tests runs the rule itself). */
ok('…and it only ADDS a page, but for one he gave back by hand, heard live',
   /function keyFollow[\s\S]{0,2200}if \(wsKey\.pages\.indexOf\(n\) === -1\) \{\s*wsKey\.pages\.push\(n\)/.test(html) &&
   /if \(live && Array\.isArray\(a\.keyPages\) && Array\.isArray\(a\.keyShown\)\)/.test(html) &&
   /if \(page\) send\.keyShown = /.test(html) && (html.match(/\.keyShown = /g) || []).length === 1 && (html.match(/keyClassSync\(false, false, n, on\)/g) || []).length === 1 &&
   !/wsKey\.pages = a\.keyPages/.test(html),
   'one stale read putting the marking scheme back on screen is the worse fault');


ok('a page that announces itself is a key page',
   S.keyPageLooksLikeKey('ANSWER KEY\n\n1  (3)\n2  (1)\n3  (4)'));
ok('…in Chinese too', S.keyPageLooksLikeKey('答案\n\n1 （3）\n2 （1）'));
ok('a marking scheme is a key page',
   S.keyPageLooksLikeKey('Paper 1 Marking Scheme\n1. B\n2. C'));
/* The SHAPE of a key, with no heading anywhere on it — the back page of a
   past paper, which is most of them. */
ok('a dense column of numbered answers is a key page',
   S.keyPageLooksLikeKey(['1 (3)', '2 (1)', '3 (4)', '4 (2)', '5 (3)',
                          '6 (1)', '7 (4)', '8 (2)', '9 (3)', '10 (1)'].join('\n')));

/* …and the other way, which matters more: a question page wrongly called a
   key disappears out of the student's worksheet, and they have no way of
   knowing a question was ever there. */
ok('an ordinary question page is NOT a key page',
   !S.keyPageLooksLikeKey('1. A beaker of water was left on a windowsill for three days.\n' +
                          'Explain what happened to the water level and why.\n\n' +
                          '2. Name the process in question 1.'));
ok('a question page that MENTIONS an answer key is not one',
   !S.keyPageLooksLikeKey('Section B\n\nWork through every question. The answer key is on page 12, ' +
                          'but do not look at it until you have finished.\n\n1. What is 24 x 3?'));
ok('a blank page is not a key page', !S.keyPageLooksLikeKey('   \n \n'));
ok('a handful of numbered lines is not a key page',
   !S.keyPageLooksLikeKey('1 (3)\n2 (1)\n3 (4)\nNow turn over.'));

/* THE TWO GUARDS THAT MAKE HIDING PAGES SAFE AT ALL. Neither can be
   unit-tested without a PDF, so they are pinned against the source: a
   worksheet with every page hidden is not a worksheet, and ink on a page is
   proof it was the student's to answer whatever it looks like. */
const scanSrc = SRC_KEY.slice(SRC_KEY.indexOf('async function keyScanPdf'));
ok('the scan never hides EVERY page', /found\.length\s*>=\s*pages\.length/.test(scanSrc),
   scanSrc.slice(0, 400).replace(/\s+/g, ' '));
ok('…and never hides a page the student has written on',
   /annotations\.forEach[\s\S]{0,120}inked\[a\.page\]/.test(scanSrc) && /!inked\[n\]/.test(scanSrc),
   scanSrc.slice(0, 900).replace(/\s+/g, ' '));

/* =====================================================================
   📖 THE PAPER, READ AT UPLOAD — subject, level, name and key pages off
   the first and last pages. Every failure here is silent: a level
   overridden files a student's worksheet where they cannot see it, a
   subject they do not take does the same, and a key page the model
   invented for a page it never saw is a question page gone.
   ===================================================================== */
section('The paper, read at upload');

eq('the window is the first three and the last four pages, in order',
   S.paperReadWindow(12), [1, 2, 3, 9, 10, 11, 12]);
eq('a short paper is every page once, never twice', S.paperReadWindow(5), [1, 2, 3, 4, 5]);
eq('a one-page paper is one page', S.paperReadWindow(1), [1]);
eq('no pages is no window', S.paperReadWindow(0), []);
eq('the head and the tail can be chosen', S.paperReadWindow(20, 1, 2), [1, 19, 20]);
ok('the window covers a paper no bigger than head plus tail, which is what stops the eye pass running twice',
   S.paperReadWindow(7).length >= 7 && S.paperReadWindow(8).length < 8);

/* What the model wrote, made ours. */
eq('"Mathematics" is math', S.paperReadSubject('Mathematics'), 'math');
eq('"Maths" is math', S.paperReadSubject('maths'), 'math');
eq('"Science (Primary)" is science', S.paperReadSubject('Science (Primary)'), 'science');
eq('华文 is chinese', S.paperReadSubject('华文'), 'chinese');
eq('a subject the centre does not teach is nothing', S.paperReadSubject('Social Studies'), '');
eq('"Primary 5" is P5', S.paperReadLevel('Primary 5'), 'P5');
eq('"p6" is P6', S.paperReadLevel('p6'), 'P6');
eq('"Secondary 1" and "Sec 1" are S1', [S.paperReadLevel('Secondary 1'), S.paperReadLevel('Sec 1')], ['S1', 'S1']);
eq('a level off the ladder is nothing — "Grade 5", "5", "hard"',
   [S.paperReadLevel('Grade 5'), S.paperReadLevel('5'), S.paperReadLevel('hard')], ['', '', '']);
eq('P1 is not a level this centre takes', S.paperReadLevel('P1'), '');

const cleaned = S.paperReadClean(
  { subject: 'MATHS', level: 'primary 5', title: '  P5   Maths  SA2 2024 ', keyPages: ['12', 11, 11, 4, 99, 'x'] },
  [1, 2, 3, 9, 10, 11, 12]);
eq('the clean read carries our subject, our level and a tidied title',
   [cleaned.subject, cleaned.level, cleaned.title], ['math', 'P5', 'P5 Maths SA2 2024']);
eq('key pages are only the pages that were SHOWN, deduped and sorted — 4 and 99 were never on screen',
   cleaned.keyPages, [11, 12]);
ok('a title is cut to a line', S.paperReadClean({ title: 'x'.repeat(300) }, []).title.length <= S.PAPER_READ_TITLE_MAX);
eq('a reply that is not an object is an empty read',
   S.paperReadClean(null, [1, 2]), { subject: '', level: '', printed: '', title: '', school: '', exam: false, topic: '', keyPages: [] });
/* The school, the exam flag and the topic. */
const rich = S.paperReadClean({ school: '  Nan Hua   Primary School ', exam: 'true', topic: ' Heat ' }, []);
eq('the school is tidied to a line', rich.school, 'Nan Hua Primary School');
ok('exam is a real boolean, read from true or "true" and nothing else', rich.exam === true &&
   S.paperReadClean({ exam: 'yes' }, []).exam === false && S.paperReadClean({ exam: 1 }, []).exam === false);
eq('the topic is tidied', rich.topic, 'Heat');
ok('a school name is cut to a line', S.paperReadClean({ school: 'x'.repeat(200) }, []).school.length <= S.PAPER_READ_SCHOOL_MAX);
/* THE NAME: an exam paper carries its school; a worksheet does not. */
eq('an exam paper is named with its school in front', S.paperReadName({ title: 'P6 Science SA2 2024', school: 'Nan Hua Primary School', exam: true }),
   'Nan Hua Primary School — P6 Science SA2 2024');
eq('a topical worksheet is NOT given the school', S.paperReadName({ title: 'Heat revision', school: 'Nan Hua Primary School', exam: false }), 'Heat revision');
eq('a title that already names the school is left alone',
   S.paperReadName({ title: 'Nan Hua Primary School P6 Prelim', school: 'nan hua primary school', exam: true }), 'Nan Hua Primary School P6 Prelim');
eq('an exam paper with a school and no title is still named', S.paperReadName({ title: '', school: 'Rosyth School', exam: true }), 'Rosyth School exam paper');
eq('no school is just the title', S.paperReadName({ title: 'P5 Maths CA1', school: '', exam: true }), 'P5 Maths CA1');
eq('no read at all is no name', S.paperReadName(null), '');
eq('keyPages that is not a list is no key pages', S.paperReadClean({ keyPages: 'all' }, [1, 2]).keyPages, []);

/* THE RULE THAT MATTERS: nothing chosen is overridden, and a blank is only
   ever filled with a value this account may hold. */
const readP6 = { subject: 'math', level: 'P6', title: 'P6 Maths Prelim', keyPages: [10] };
let ap = S.paperApplyRead(readP6, { level: 'P4', levelFree: false, subject: 'science', subjects: ['science'], name: 'Heat', nameTyped: true });
eq('a STUDENT\'s own level is never overridden by the paper', ap.level, 'P4');
eq('…nor a subject already chosen', ap.subject, 'science');
eq('…nor a name the uploader typed', ap.name, 'Heat');
eq('…so nothing was filled', ap.filled, []);
ap = S.paperApplyRead(readP6, { level: '', levelFree: true, subject: '', subjects: null, name: 'scan0042', nameTyped: false });
eq('the teacher\'s blank level is filled from the paper', ap.level, 'P6');
eq('…and the blank subject', ap.subject, 'math');
eq('…and a file name is replaced by what the paper calls itself', ap.name, 'P6 Maths Prelim');
eq('…and each is named back', ap.filled, ['P6', 'Mathematics', '“P6 Maths Prelim”']);
ap = S.paperApplyRead({ subject: 'science', level: 'P6', title: 'P6 Science Prelim 2024', school: 'Nan Hua Primary School', exam: true, topic: '' },
                      { level: '', levelFree: true, subject: '', subjects: null, name: 'scan0042.pdf', nameTyped: false });
eq('an exam paper\'s file name becomes school — title', ap.name, 'Nan Hua Primary School — P6 Science Prelim 2024');
eq('…and the school and the exam flag travel with it', [ap.school, ap.exam, ap.topic], ['Nan Hua Primary School', true, '']);
ap = S.paperApplyRead({ subject: 'science', level: 'P5', title: 'Heat', school: 'Nan Hua Primary School', exam: false, topic: 'Heat' },
                      { level: '', levelFree: true, subject: '', subjects: null, name: 'x', nameTyped: true });
eq('a topic is carried and named back', [ap.topic, ap.filled[ap.filled.length - 1]], ['Heat', 'topic Heat']);
eq('…and a typed name is still kept, school or no school', ap.name, 'x');
ap = S.paperApplyRead(readP6, { level: '', levelFree: false, subject: '', subjects: ['science'], name: 'x', nameTyped: true });
eq('a level that is not free stays blank even when the paper names one', ap.level, '');
eq('a subject the student does not take is refused, and their own stands in', ap.subject, 'science');
ap = S.paperApplyRead({ subject: 'science', level: 'P5' }, { level: '', levelFree: true, subject: '', subjects: ['math', 'science'], name: 'x', nameTyped: true });
eq('a student who takes both is filed under the one the paper says', ap.subject, 'science');
ap = S.paperApplyRead(null, { level: '', levelFree: true, subject: '', subjects: ['math', 'science'], name: 'x', nameTyped: true });
eq('with NO read at all a two-subject student still gets a subject they take', ap.subject, 'math');
eq('…and nothing else moves', [ap.level, ap.name, ap.filled], ['', 'x', []]);
ap = S.paperApplyRead({ subject: 'Social Studies', level: 'Grade 9' }, { level: '', levelFree: true, subject: '', subjects: null, name: 'x', nameTyped: false });
eq('a read the cleaner would refuse fills nothing', [ap.level, ap.subject, ap.filled], ['', '', []]);

/* Against the file: the read is ADDED to the scan, the tail is walked
   backwards, and the whole-paper eye stands down when the read saw it all. */
ok('the scan UNIONS the read\'s key pages with what the text found',
   /readPages\.forEach[\s\S]{0,220}found\.push\(n\)/.test(scanSrc));
ok('…and retains the cursor\'s provisional key labels when resuming', /key\.pages\.concat\(key\.scanFound \|\| \[\]\)/.test(scanSrc));
ok('…and walks the key backwards even when metadata found no key', /found = await keyWalkBack\(found, options\);/.test(scanSrc));
// 'offline' since the paper is shown (with its likely key pages held) when no AI can be asked; answer-key-tests.mjs drives it.
ok('the page classifier pauses safely when AI is unavailable', /!aiAvailable\(true\)[^\n]*\) return \{ kind: 'offline' \}/.test(scanSrc));
ok('the whole-paper look goes through the one eye', /async function keyScanByEye\(\) \{\n\s*return keyEyeOn\(pages\.map/.test(SRC_KEY));
ok('the walk is bounded', /asked < KEY_WALK_MAX/.test(SRC_KEY));
ok('the walk classifies ONE page at a time', /await keyInspectPage\(n, options, out\)/.test(SRC_KEY));

/* THE WALK, driven by hand: a stubbed eye that knows which pages are the
   key, and a count of what it was asked. */
{
  const eyeLog = [];
  const savedEye = S.keyInspectPage, savedPages = S.pages;
  const withKey = (n, keySet, blankSet = []) => {
    S.pages = Array.from({ length: n }, (_, i) => ({ num: i + 1 }));
    eyeLog.length = 0;
    S.keyInspectPage = async n => { eyeLog.push([n]); return { kind: keySet.includes(n) ? 'key' : blankSet.includes(n) ? 'blank' : 'question' }; };
  };
  // A 12-page paper whose key is pages 5–12: the read saw 9–12, so the
  // walk starts at 8 and asks 8, 7, 6, 5, then 4 — which is not a key.
  withKey(12, [5, 6, 7, 8, 9, 10, 11, 12]);
  eq('the walk carries on down from the lowest key page the read found until a page is NOT a key',
     await S.keyWalkBack([9, 10, 11, 12]), [5, 6, 7, 8, 9, 10, 11, 12]);
  eq('…asking one page per call, in order, and stopping at the first that is not a key',
     eyeLog, [[8], [7], [6], [5], [4]]);
  // The read found nothing: the walk asks the last page itself first.
  withKey(6, [5, 6]);
  eq('with nothing known it starts at the last page', await S.keyWalkBack([]), [5, 6]);
  eq('…and stops at the first page that is not', eyeLog, [[6], [5], [4]]);
  // Metadata omits continuation pages and blank backs; it cannot rule them out.
  withKey(10, [6, 7, 8, 9], [10]);
  eq('a blank back is crossed before the known keys', await S.keyWalkBack([8, 9]), [6, 7, 8, 9]);
  eq('…the actual last page is inspected despite lower known key pages', eyeLog, [[10], [7], [6], [5]]);
  withKey(10, [6, 7, 8, 9, 10]);
  eq('continued solutions above the highest known key are found', await S.keyWalkBack([8]), [6, 7, 8, 9, 10]);
  eq('the scan starts at the actual last page', eyeLog[0], [10]);
  // A page the text scan already called a key is stepped over, not asked.
  withKey(8, [4, 5, 6, 7, 8]);
  eq('a page the text scan already called a key is stepped over', await S.keyWalkBack([5, 7, 8]), [4, 5, 6, 7, 8]);
  ok('…and never asked about', !eyeLog.some(a => a[0] === 5 || a[0] === 7), JSON.stringify(eyeLog));
  // A paper that is ALL key walks to page 1 and hands the never-every-page
  // guard the whole lot to refuse.
  withKey(5, [1, 2, 3, 4, 5]);
  eq('a paper that is all key comes back whole for the guard in keyScanPdf to refuse', await S.keyWalkBack([5]), [1, 2, 3, 4, 5]);
  // The bound: a very long key stops asking at KEY_WALK_MAX.
  const many = Array.from({ length: 200 }, (_, i) => i + 1);
  withKey(200, many);
  await S.keyWalkBack([200]);
  ok('the walk never asks more than KEY_WALK_MAX pages', eyeLog.length === S.KEY_WALK_MAX, 'asked ' + eyeLog.length);
  eq('a paper with no pages walks nowhere', await (async () => { S.pages = []; return S.keyWalkBack([3]); })(), [3]);
  S.keyInspectPage = savedEye; S.pages = savedPages;
}
ok('the read is ONE call over small pictures, with a deadline',
   /system: PAPER_READ_SYS, maxOutputTokens: 500, temperature: 0, json: true, thinkingLevel: 'low',\n\s*images: imgs, timeoutMs: 45000/.test(SRC_KEY));
ok('the read swallows its own failure at upload', /try \{ read = await paperReadEnds\(\); \}\n\s*catch/.test(html));
ok('what the read changed is applied only to the worksheet still open', /if \(currentDocId === id\) \{\n\s*wsMeta\.level = got\.level;/.test(html));
ok('the upload dialog offers the blank the read fills — the level', /<option value="">✨ Let Chung GPT read it off the paper<\/option>/.test(html));
ok('…and the subject, only where there is more than one to choose from',
   /if \(subs\.length >= 2\) \{\n\s*var auto = document\.createElement\('option'\);\n\s*auto\.value = '';/.test(html));
ok('the prompt says to LEAVE OUT a page it is not sure of', /LEAVE IT OUT/.test(S.PAPER_READ_SYS));
ok('…and never to guess a level from how hard the questions look', /never guess a level/.test(S.PAPER_READ_SYS));
ok('…and that handwriting is not a key', /handwriting is the student/.test(S.PAPER_READ_SYS));

/* What actually reaches the model. The rows are TEXT, so they can travel in
   every batch — the difference between "the key is considered" and "the key
   is considered on the first page". */
S.wsKey = { pages: [], rows: [], path: '', name: '', scanned: false, reading: false };
eq('no key, nothing said to the model', S.keyContext(), '');
eq('…and no rule either', S.keyRuleBlock(), '');
S.wsKey.rows = [{ number: '7', answer: '24 g', working: '3 x 8 = 24' },
                { number: '8', answer: 'evaporation', working: '' }];
const ctx = S.keyContext();
ok('the key rows reach the prompt', /24 g/.test(ctx) && /evaporation/.test(ctx), ctx);
ok('…with the paper\'s own numbering', /(^|\n)7 — /.test(ctx), ctx);
ok('…and the working where the key printed any', /3 x 8 = 24/.test(ctx), ctx);

const rule = S.keyRuleBlock();
ok('the key is the authority on WHAT the answer is', /authority on WHAT the answer is/i.test(rule), rule);
ok('…and NOT on how it must be worded', /NOT the authority on how an answer must be WORDED/i.test(rule), rule);
/* THE ONE THAT MATTERS MOST. Handing the model the answers and then asking
   for a nudge is precisely the door the ladder exists to shut, so the
   ceiling is restated wherever the key is used. Without this line the key
   quietly turns "Nudges only" into full answers — which looks, from the
   outside, exactly like the buddy working unusually well. */
ok('…and it never lifts the help ceiling',
   /DOES NOT CHANGE WHAT YOU MAY SAY/.test(rule) && /still holds/.test(rule), rule);
ok('the marking standard still outranks the key\'s shorthand',
   /marking standard above/.test(rule), rule);

/* A page ticked as key is out of the student's worksheet — out of the
   viewer, out of the marking, and out of the mistake pictures. */
S.wsKey.pages = [3];
S.pages = [{ num: 1 }, { num: 2 }, { num: 3 }, { num: 4 }];
ok('a key page is a key page', S.pageIsKey(3));
eq('…and is not one of the student\'s pages',
   S.studentPages().map(p => p.num), [1, 2, 4]);
S.wsKey = { pages: [], rows: [], path: '', name: '', scanned: false, reading: false };
S.pages = [];

/* =====================================================================
   6c. 🎤 SPEAKING AN ANSWER
   ===================================================================== */
section('Speaking an answer');

S.wsMeta = { level: 'P5', subject: 'science', guidance: 'method' };
const hintPage = S.voiceHint('page');
ok('the transcriber is told it is a school answer being spoken',
   /answering|ANSWER/i.test(hintPage), hintPage);
/* IT WRITES DOWN, IT NEVER ANSWERS. A mic that quietly improved an answer
   on the way in would mark the student on words they never said. */
ok('…and told not to answer, correct or finish it',
   /do not answer the question/i.test(hintPage) && /do not correct them/i.test(hintPage), hintPage);
ok('units and terms are kept as the student said them',
   /units/i.test(hintPage), hintPage);
const hintChat = S.voiceHint('chat');
ok('asking the buddy is a different job from answering', hintChat !== hintPage, hintChat);
ok('…and that one is not answered either', /do not answer it/i.test(hintChat), hintChat);

/* The one thing this app knows and the model cannot. A 华文 answer
   transcribed as English phonetics comes back as nonsense. */
S.wsMeta.subject = 'chinese';
const hintZh = S.voiceHint('page');
ok('a 华文 worksheet is transcribed in Chinese characters',
   /Simplified Chinese/i.test(hintZh), hintZh);
ok('…never in pinyin and never translated',
   /never in pinyin/i.test(hintZh) && /never translated/i.test(hintZh), hintZh);
S.wsMeta.subject = 'science';


/* =====================================================================
   🧩 REPRODUCING THE QUESTION — the rebuild, and the three tiers
   ---------------------------------------------------------------------
   Every failure in here is SILENT and the mistake is still filed: the app
   quietly drops back a tier and hands the student a photocopy of a whole
   page instead of the question set out properly, with nothing on any
   screen to say so. And the failures in the other direction are worse —
   a rectangle nobody checked keeps somebody else's question and looks
   exactly like a working crop, a build with no wording in it is a
   question made of pictures asking nothing, and a picture-options
   question that loses its band is four choices nobody can see.
   ===================================================================== */
section('The rebuild — what may be cropped at all');

/* A FIGURE that fills the page is a selection that failed: nothing was
   picked out. A whole QUESTION that fills the page is perfectly ordinary —
   an open question with a big diagram and six ruled lines really is the
   whole sheet, and refusing it throws away exactly the questions worth
   trying again. */
ok('a sane figure box is accepted', S._mbBoxOk([100, 100, 500, 700]));
ok('a missing box is refused', !S._mbBoxOk(null) && !S._mbBoxOk(undefined));
ok('a box of the wrong length is refused', !S._mbBoxOk([1, 2, 3]));
ok('a box off the page is refused', !S._mbBoxOk([0, 0, 500, 1400]));
ok('a box with a word in it is refused', !S._mbBoxOk([0, 'x', 500, 700]));
ok('a minute box is refused', !S._mbBoxOk([500, 500, 510, 510]));
ok('a FIGURE box filling the page is refused', !S._mbBoxOk([2, 2, 998, 998]));
ok('…but the same box as a whole QUESTION is accepted', S._mbBoxOk([2, 2, 998, 998], true));

section('The rebuild — four picture options are ONE picture');

eq('one box comes straight back', S._mbUnionBox([[100, 100, 300, 300]]), [100, 100, 300, 300]);
eq('two boxes side by side union',
   S._mbUnionBox([[700, 100, 900, 400], [700, 420, 900, 700]]), [700, 100, 900, 700]);
ok('boxes in opposite corners are refused — that is a failed reading, not a row of options',
   S._mbUnionBox([[20, 20, 120, 120], [880, 880, 980, 980]]) === null);
ok('a union that is most of the page is refused',
   S._mbUnionBox([[10, 10, 480, 480], [520, 520, 990, 990]]) === null);
ok('a union built out of junk is refused', S._mbUnionBox([null, [1, 2, 3]]) === null);
ok('nothing in, nothing out', S._mbUnionBox([]) === null);

section('The rebuild — reading a reply back');

/* A build with NO WORDING is refused OUTRIGHT: the tiers under it are
   better than a question made of pictures with nothing asking anything,
   and finding that out on the printed page is far too late. */
eq('a reply with no wording at all is refused',
   S._mbCleanBlocks({ blocks: [{ type: 'image', page: 1, box_2d: [100, 100, 400, 400] }] }), []);
eq('an empty reply is refused', S._mbCleanBlocks({}), []);
eq('junk is refused', S._mbCleanBlocks(null), []);

const built = S._mbCleanBlocks({
  blocks: [
    { type: 'text', text: 'Look at the circuit below.' },
    { type: 'image', page: 1, box_2d: [200, 100, 500, 700] },
    { type: 'image', page: 1, box_2d: [0, 0, 5, 5] },          // minute — dropped
    { type: 'text', text: '  (a) Name the part labelled X. [2]  ' }
  ]
});
eq('the blocks come back in the order they were printed',
   built.map(b => b.type), ['text', 'image', 'text']);
eq('a figure keeps its own page and rectangle',
   [built[1].page, built[1].box], [1, [200, 100, 500, 700]]);
eq('the wording is trimmed but kept', built[2].text, '(a) Name the part labelled X. [2]');

/* `_mkStr` folds every newline away, which is right for a marking field
   and WRONG here: a text block listing labelled statements is one line
   each, and run together it stops being a list at all. */
ok('a statement list keeps its line breaks',
   S._mbText('A: it melts\nB: it boils', 900) === 'A: it melts\nB: it boils');
eq('…and a run of blank lines is one gap, not a hole in the question',
   S._mbText('one\n\n\n\ntwo', 900), 'one\n\ntwo');
eq('…and it is capped like every other stored field', S._mbText('abcdef', 3), 'abc');

/* The options are held back and merged, because "ONE rectangle round all
   of them" is a rule a model can be ASKED to follow and cannot be made to.
   And they go LAST whatever order they arrived in: that is where they are
   printed, and a block asking the question has to come before them. */
const withOpts = S._mbCleanBlocks({
  blocks: [
    { type: 'options', page: 1, box_2d: [700, 100, 900, 400] },
    { type: 'options', page: 1, box_2d: [700, 420, 900, 700] },
    { type: 'text', text: 'Which shape has one line of symmetry?' }
  ]
});
eq('the options land LAST, as one image block', withOpts.map(b => b.type), ['text', 'image']);
eq('…covering all of them', withOpts[1].box, [700, 100, 900, 700]);
eq('…and wearing the role that says not to print the words as well',
   withOpts[1].role, 'options');

/* An options block whose rectangles do not sit together is a failed
   reading; dropping it leaves an ordinary question rather than a crop of
   half the sheet filed as the choices. */
const scattered = S._mbCleanBlocks({
  blocks: [
    { type: 'text', text: 'Which one?' },
    { type: 'options', page: 1, box_2d: [20, 20, 120, 120] },
    { type: 'options', page: 1, box_2d: [880, 880, 980, 980] }
  ]
});
eq('a scattered options reading is dropped, not filed', scattered.map(b => b.type), ['text']);

/* The question box is asked for in the SAME call, and it is validated as a
   WHOLE box — a question that fills its page is ordinary. */
const build1 = S._mbCleanBuild({
  blocks: [{ type: 'text', text: 'Work it out.' }],
  questionBox: [5, 5, 995, 995], questionPage: 2
});
eq('a whole-question rectangle covering the page is kept', build1.qbox, [5, 5, 995, 995]);
eq('…on the page it says it is on', build1.qpage, 2);
ok('a malformed question rectangle is dropped rather than guessed at',
   S._mbCleanBuild({ blocks: [{ type: 'text', text: 'x' }], questionBox: [1, 2] }).qbox === null);
eq('a missing question page falls back to the first picture',
   S._mbCleanBuild({ blocks: [{ type: 'text', text: 'x' }] }).qpage, 1);

section('The rebuild — the ink threshold is MEASURED, not assumed');

/* THE ONE THING THAT COULD NOT BE PORTED AS IT STOOD. A PDF re-rendered
   here is white at 255 and a fixed "darker than 190" would do — but the
   PDF is very often a SCAN of a paper worksheet, where the paper is grey.
   A fixed line then reads the whole page as ink: the trimmer finds one
   band covering everything and does nothing at all, on every scanned
   paper, with nothing on screen to say it has stopped working. */
function hist(map) {
  const h = new Array(256).fill(0);
  let total = 0;
  Object.keys(map).forEach(v => { h[+v] = map[v]; total += map[v]; });
  return { hist: h, total };
}
const white = hist({ 252: 9800, 20: 200 });
const grey  = hist({ 186: 9800, 20: 200 });
const wThr = S._mbInkLevel(white.hist, white.total);
const gThr = S._mbInkLevel(grey.hist, grey.total);
ok('a white page reads its ink line off its own white', wThr > gThr,
   'white ' + wThr + ' vs grey ' + gThr);
ok('a grey scan gets a LOWER line, or the whole page reads as ink', gThr < 186,
   'the paper itself is 186 and the line came back ' + gThr);
ok('the line never rises above the paper', wThr <= S.MB_INK_CEIL && gThr <= S.MB_INK_CEIL);
ok('…and never falls to almost-black-only', wThr >= S.MB_INK_FLOOR && gThr >= S.MB_INK_FLOOR);
ok('nothing to measure falls back rather than throwing', S._mbInkLevel(null, 0) === S.MB_INK_CEIL);

section('The rebuild — the figure, and not the sentence above it');

/* Rows are the ink profile the pixel pass builds. Prose is one line tall,
   spans most of the width, is not solid, has NO long stroke in it and
   breaks into many short pieces — and a framed table is not trimmed at
   all, because every one of its rows reads as prose on its own. */
function rowsOf(spec, w) {
  return spec.map(k => {
    if (k === 'blank') return { n: 0, minX: -1, maxX: -1, runs: 0, maxRun: 0 };
    if (k === 'prose') return { n: w * 0.35, minX: 2, maxX: w - 3, runs: 30, maxRun: 4 };
    if (k === 'rule')  return { n: w * 0.02, minX: 0, maxX: w - 1, runs: 1, maxRun: w - 1 };
    return { n: w * 0.30, minX: 5, maxX: w - 6, runs: 2, maxRun: w * 0.5 };   // 'fig'
  });
}
const W = 400, PAGE = 1000;
const proseThenFig = rowsOf(
  [].concat(Array(9).fill('prose'), Array(14).fill('blank'), Array(160).fill('fig')), W);
const cut = S._mbTrimTextRows(proseThenFig, W, proseThenFig.length, PAGE);
ok('a line of prose above the figure is cut off', cut.top > 0,
   'top came back ' + cut.top + ' of ' + proseThenFig.length);
ok('…and the figure itself is kept', cut.bot >= proseThenFig.length - 2);

const table = rowsOf(
  [].concat(['rule'], Array(6).fill('prose'), ['rule'], Array(6).fill('prose'),
            ['rule'], Array(6).fill('prose'), ['rule'], Array(6).fill('prose')), W);
const tcut = S._mbTrimTextRows(table, W, table.length, PAGE);
eq('a framed table is not trimmed at all — every row of it reads as prose',
   [tcut.top, tcut.bot], [0, table.length - 1]);

const allFig = rowsOf(Array(120).fill('fig'), W);
const fcut = S._mbTrimTextRows(allFig, W, allFig.length, PAGE);
eq('a figure with no prose on it is left exactly as it was',
   [fcut.top, fcut.bot], [0, allFig.length - 1]);
eq('something too small to analyse is handed straight back',
   S._mbTrimTextRows(rowsOf(['fig'], 10), 10, 1, PAGE), { top: 0, bot: 0 });

section('The three tiers, and the ONE place the choice is made');

/* A question shown as blocks must NOT also show its picture — that is the
   same question asked twice, on the card and on the printed sheet alike.
   And a picture that is not on screen must not carry a ✂️ Crop button. */
const blocky = { blocks: [{ type: 'text', text: 'Q' }, { type: 'image', path: 'p/a.jpg' }],
                 imagePath: 'p/whole.jpg', shot: 'question', question: 'Q' };
eq('blocks beat every picture', S.mistakeTier(blocky), 'blocks');
eq('a whole-question crop beats the page',
   S.mistakeTier({ imagePath: 'p/q.jpg', shot: 'question' }), 'question');
eq('the whole page is the last picture tier',
   S.mistakeTier({ imagePath: 'p/w.jpg', shot: 'page' }), 'page');
eq('a mistake filed before any of this reads as the page it kept',
   S.mistakeTier({ imagePath: 'p/w.jpg' }), 'page');
eq('with no picture at all the wording does the asking',
   S.mistakeTier({ question: 'Q' }), 'text');

/* A block that would not draw is not a block. Validating on the way OUT as
   well as on the way in is what stops a half-written document rendering as
   an empty frame in the middle of a question. */
eq('a text block with no text is not a block',
   S.mistakeBlocks({ blocks: [{ type: 'text', text: '' }] }).length, 0);
eq('an image block with no path is not a block',
   S.mistakeBlocks({ blocks: [{ type: 'image', path: '' }] }).length, 0);
eq('…so a document full of them falls back a tier',
   S.mistakeTier({ blocks: [{ type: 'image', path: '' }], imagePath: 'p/w.jpg' }), 'page');
eq('blocks that are not an array are no blocks', S.mistakeBlocks({ blocks: 'x' }).length, 0);

section('The options travel with the question');

/* A multiple-choice question printed with nothing to choose between is a
   question nobody can answer — and the rebuild is TOLD to leave word
   options out of its blocks precisely because they are held here and
   printed under them. */
const mcq = { type: 'mcq', options: [{ label: '1', text: 'melts' }, { label: '2', text: 'boils' }] };
eq('an mcq offers its options', S.mistakeOptions(mcq).length, 2);
eq('an open question offers none', S.mistakeOptions({ type: 'open', options: mcq.options }).length, 0);
eq('a mistake filed before options were kept offers none', S.mistakeOptions({ type: 'mcq' }).length, 0);
eq('an empty option is not an option',
   S.mistakeOptions({ type: 'mcq', options: [{ label: '', text: '' }] }).length, 0);

/* WHEN A PICTURE ALREADY HOLDS THE CHOICES the words must not be printed
   as well: for a picture question they are four empty strings, and printed
   they read as four choices nobody filled in. */
const picOpts = { type: 'mcq', options: [{ label: '1', text: '' }, { label: '2', text: '' }],
                  blocks: [{ type: 'text', text: 'Which one?' },
                           { type: 'image', path: 'p/o.jpg', role: 'options' }] };
ok('a picture-options question says so', S.mistakeHasPictureOptions(picOpts));
eq('…and its word options are not printed underneath', S.mistakeOptions(picOpts).length, 0);
ok('an ordinary figure is not an options band',
   !S.mistakeHasPictureOptions({ blocks: [{ type: 'image', path: 'p/f.jpg' }] }));


section('The rebuild, against index.html itself');

/* THE PROMPT IS A TRANSCRIBER WITH A RULER. A reproducer that starts
   answering, correcting or rewording puts a question into the mistake book
   that is not the question the student got wrong — and it prints and
   practises perfectly. */
const RBSYS = require('../functions/mistake-clean-service.js').READ_SYSTEM;
ok('it says it is NOT answering, marking or rewording',
   /NOT answering it, NOT marking it and NOT rewording it/.test(RBSYS));
ok('…and never writing an answer in', /NEVER write in an answer/.test(RBSYS));
ok('it asks for the whole-question rectangle in the SAME call',
   /"questionBox"/.test(RBSYS) && /"questionPage"/.test(RBSYS));
ok('every rectangle is the family\'s own 0–1000 convention', /0.{1,4}1000/.test(RBSYS));
ok('picture options are ONE rectangle round the lot, never one per option',
   /NEVER one rectangle per option/.test(RBSYS));
ok('a lettered part carries its shared stem', /INCLUDE THE SHARED STEM/.test(RBSYS));
ok('word options are left out, because they are held separately',
   /LEAVE OUT the multiple-choice options WHEN THEY ARE WORDS OR NUMBERS/.test(RBSYS));
ok('a figure it cannot place is omitted rather than guessed at',
   /wrong rectangle keeps somebody else's picture/.test(RBSYS));

/* ONE LINE FOR EVERY MISTAKE (v1.107.0). The reading used to run inside the
   marking with a ration of ten a paper; mistake-clean.js has its own tests,
   and what is pinned here is that the app has no second way of doing it. */
ok('the page never reads a filed question with its own prompt any more',
   !/MB_BUILD_SYS|_mbBuildBudget|_mbEnhanceBudget|mbRedoOne/.test(html),
   'two asks is a question set out one way by the marking and another by the button');
ok('one line is made, once, from one host', (html.match(/MistakeClean\.create\(/g) || []).length === 1 &&
   /_mcLine \|\| \(_mcLine = MistakeClean\.create\(mcHost\(\)\)\)/.test(html));
const MCSRC = between('async function mcSource(m) {', 'function mcHost() {', 'where a question is read from');
ok('the question is read off a CLEAN page: the worksheet itself, open or not',
   /await qbSourceFor\(m\)/.test(MCSRC) && /canvas: function \(\) \{ return rbCleanPage\(num\); \}/.test(html));
ok('…and a worksheet opened meanwhile never lends it the wrong page',
   /where\.src === qbOpenSource && wsEpoch !== epoch/.test(MCSRC));

/* A PDF page is transparent where nothing is drawn, and a transparent
   canvas flattens to BLACK in a JPEG — the whole page, ink and all. The
   cover already learned this; so has every crop here. */
const RBPAGE = between('async function rbCleanPage(num) {', 'function rbJpeg(', 'the clean page');
ok('the clean page is painted white before the PDF is drawn on it',
   /ctx\.fillStyle = '#fff';\s*\n\s*ctx\.fillRect\(0, 0, c\.width, c\.height\);/.test(RBPAGE));
ok('…and it waits for the on-screen raster rather than racing it',
   /if \(p\.renderTask\) \{ try \{ await p\.renderTask\.promise; \}/.test(RBPAGE));
ok('at most two pages are held, or a twelve-page paper is the tab Safari discards',
   /while \(_rbPages\.length > RB_PAGE_CACHE\) _rbPages\.shift\(\);/.test(RBPAGE));

/* EVERY TIER IS CLEAN. The whole-page picture used to be `compositeJpeg` —
   the page as it was MARKED. Right for looking back at what you wrote,
   useless for doing the question again, and worse on a sheet handed to a
   class: last week's wrong answer is written across it. */
const SHOTFOR = between('async function mcPhoto(m) {', 'function mcHost() {', 'the first picture');
const SOURCE = between('async function mcSource(m) {', 'async function mcPhoto(m) {', 'where a question is read from');
ok('the whole-page tier is the CLEAN page', /await mcSource\(m\)/.test(SHOTFOR) && /await where\.src\(n\)/.test(SOURCE));
ok('…and never the composited one, which carries the student\'s own answer',
   !/compositeJpeg/.test(SHOTFOR + SOURCE));

/* THE DOCUMENT IS WRITTEN FIRST and every picture is an extra on it: a
   Storage bucket that is not there, or rules that refuse the write, must
   cost the picture and never the mistake. */
const FILING = between('async function fileMistakes(opts) {', '/* =====================================================================', 'filing a mistake');
ok('every question is written side by side, and no picture is waited for',
   /await Promise\.all\(due\.map\(async function \(row\) \{/.test(FILING) && !/_mbUpload|qbandCrop|rbCleanPage|storage\./.test(FILING),
   'one written, then its pictures, then the next: leaving right after the marks showed kept one of five');
ok('…and filing asks no AI anything', !/askGemini|redrawPicture|mistakeCleanAsk/.test(FILING),
   'the marking must never wait on a picture');
ok('…under the worksheet it was marked on, even if another is open by now',
   /docId: sheet\.docId,/.test(FILING) && /docName: sheet\.docName,/.test(FILING) && !/currentDocId|wsMeta|marking\.items/.test(FILING.slice(0, FILING.indexOf('var MIST_READ_MS'))),
   'the whole pass works from the marking it was handed, never from what is on screen');
ok('✨ every mistake is filed as waiting for the line, and goes on it after the book is read back',
   /clean: \{ v: 1, state: 'wait', tries: 0 \}/.test(FILING) && FILING.indexOf('await loadMistakes(true)') < FILING.indexOf('mcAdd(fresh)'));
ok('a question is asked for in the book itself before it is filed, under an id its key makes',
   /coll\.where\('docId', '==', docId\)\.get\(\{ source: 'server' \}\)/.test(FILING) && /mistakeCreate\(coll\.doc\(id\), doc\)/.test(FILING) &&
   /if \(snap\.exists\) return/.test(FILING) && !/coll\.add\(|\.set\(doc\)/.test(FILING.replace('tx.set(ref, doc)', '')));
ok('…and a book that cannot be read is never filed against', /catch \(e\) \{[^\n]*nothing is filed yet[^\n]*owed: true/.test(FILING));
ok('the same key is the same document, on any device', S.mistakeIdOf('d|1|3') === S.mistakeIdOf('d|1|3') && S.mistakeIdOf('d|1|3') !== S.mistakeIdOf('d|1|4') &&
   /^k[0-9a-z]{12,24}$/.test(S.mistakeIdOf('a/b|1|题 7')));
ok('sorted and then wrong again on a new go is back under Still to redo; marking the same answers twice is not',
   /doc\.attempt > \(Number\(had\.attempt\) \|\| 1\)/.test(FILING) && /if \(!newGo\) return some\(facts\);/.test(FILING));

/* A multiple-choice question printed with nothing to choose between is a
   question nobody can answer — and the rebuild is TOLD to leave word
   options out of its blocks precisely because they are held here. */
ok('the options are filed with the question', /options: \(it\.options \|\| \[\]\)\.slice\(0, 8\)/.test(FILING));
ok('…along with which of them was right', /option: _mkStr\(it\.option, 8\)/.test(FILING));
ok('…and whether it is an mcq at all', /type: it\.type === 'mcq' \? 'mcq' : 'open'/.test(FILING));

/* A block figure left behind on a delete is a file in the bucket nothing
   will ever point at again, and nothing anywhere would say so. */
const DEL = between('async function deleteMistake(id) {', '/* ================= Cropping a mistake', 'deleting a mistake');
ok('deleting takes every picture the mistake owns, not only the one on the card',
   /var paths = mcPaths\(m\);/.test(DEL) && /storage\.ref\(paths\[i\]\)\.delete\(\)/.test(DEL));

/* ONE RENDERER. The card, the practice session and the sheet all show the
   same question; a second copy of it is free to drift, and the drift is
   silent — the card shows the question set out properly and the sheet
   prints a photograph of the page. */
ok('the card builds its question through the one renderer',
   /questionNodes\(m, 'card', \{ noPic: true \}\)/.test(html));
ok('the practice session does too', /questionNodes\(m, 'prac'(?:, asMcq \? \{ noOpts: true \} : (?:null|\{ cors: true \}))?\)/.test(html));
ok('and so does the printed sheet', /questionNodes\(m, 'sheet'\)/.test(html));
ok('✂️ Crop is offered only where the picture is actually on screen',
   /if \(m\.imagePath && tier !== 'blocks'\)/.test(html));

/* 🕳 A BLANK THEY WENT PAST IS FILED TOO, and the FLAG is what says so:
   the document carries no verdict and no feedback to infer it from, so a
   card left to guess would read an unjudged ANSWER as a skip the day one is
   ever filed. */
ok('a blank the student went past is filed beside the wrong answers',
   /\} else if \(!markedOnly && markSkipped\(items, i\)\) \{/.test(FILING),
   'the one blank that belongs in the book');
ok('…gathered in ONE walk, so the loop never decides it a second time',
   /var it = row\.it;\n\s*var skipped = row\.skipped;/.test(FILING));
ok('…and the document carries which it was', /\n      skipped: skipped,/.test(FILING));
ok('…and the toast names them rather than folding them in with the crosses',
   /you skipped past/.test(FILING),
   'a book that quietly grew is one nobody trusts');

/* 📕 A QUESTION IS IN THE BOOK AS SOON AS IT IS MARKED — v1.44.0. This one
   fails in two opposite directions and BOTH are silent: stop filing per
   batch and an interrupted run leaves the book empty with the marking cards
   on screen, and file a BLANK per batch and the book fills with questions
   nobody has failed at, because mid-run every blank looks like the tail. */
section('The book fills as the paper is marked');

ok('the filing takes a marked-only mode', /var markedOnly = !!\(opts && opts\.marked\);/.test(FILING),
   'the mid-run pass');
ok('…and a quiet one, so a ten-page paper says it once rather than four times',
   /var quiet = !!\(opts && opts\.quiet\);/.test(FILING));
ok('called with NOTHING it is the end-of-run pass it always was',
   /async function fileMistakes\(opts\) \{/.test(FILING) &&
   !/opts\.marked \|\|/.test(FILING),
   'every older reading of it is unchanged');
ok('it hands its counts BACK rather than only toasting them',
   /return \{ filed: filed, wentPast: wentPast, owed: failed > 0, redone: redone\.length \};/.test(FILING),
   'the caller is what adds a paper up');
ok('…and an early exit answers in the same shape',
   /return \{ filed: 0, wentPast: 0 \};/.test(FILING));

/* 🕳 THE BLANK IS THE HALF THAT MUST WAIT. `markSkipped` asks whether a
   LATER question was answered; mid-run there are none. */
ok('a WRONG or PARTLY RIGHT answer is filed whatever mode it is in',
   /if \(it\.verdict === 'wrong' \|\| it\.verdict === 'partial'\) due\.push/.test(FILING));
ok('…and a blank is judged only when the whole paper is in hand',
   /!markedOnly && markSkipped/.test(FILING),
   'mid-run every blank reads as the tail');

/* THE PER-PAGE PASS (v1.73.0: behind the reading, never in front of it).
   Fired and forgotten, two passes race over `have`, the ration and
   `mistakes` itself; awaited INSIDE the reading, every page waits for the
   book — which is what made marking slow. So it goes on ONE line per run. */
const MARKRUN = between('async function runMarking(opts) {', 'function markTally() {', 'the marking run');
const FILE_BEHIND = between('function markFileBehind(filer, stale, settled, add) {', 'function markPageList(', 'the filing line');
ok('every page that lands sends its finished questions to the book',
   /markFileBehind\(filer, stale, settledFn, countFiled\);/.test(MARKRUN) &&
   /var filedNow = await fileMistakes\(\{ marked: true, quiet: true, settled: settled, known: filer \}\);/.test(FILE_BEHIND));
ok('…ONE pass at a time, on one line, never two in flight',
   /filer\.line = filer\.line\.then\(async function \(\) \{/.test(FILE_BEHIND),
   'two passes in flight race over the book itself');
ok('…and never more than one waiting',
   /if \(filer\.queued\) return;\n\s*filer\.queued = true;/.test(FILE_BEHIND) && /filer\.queued = false;/.test(FILE_BEHIND));
ok('…and the READING never waits for it',
   !/await fileMistakes\(\{ marked: true/.test(MARKRUN),
   'filing a page is writes, uploads and vision calls — the next page must not sit behind them');
ok('…and a pass that could not be filed never sinks the marking',
   /catch \(e\) \{ console\.warn\('Mistakes could not be filed for this page', e\); \}/.test(FILE_BEHIND));
ok('…and a run that went stale files nothing more',
   /filer\.queued = false;\n\s*if \(stale\(\)\) return;/.test(FILE_BEHIND),
   'a paper closed mid-filing must not carry on filing it');
ok('…and only FINISHED questions, whose next page has landed',
   /if \(settledOnly && !settledOnly\(it\)\) return;/.test(FILING) &&
   /var settledFn = markSettledTest\(order, landed\);/.test(MARKRUN) && /landed\[num\] = 1;/.test(MARKRUN),
   'a question whose second half is still being read can still change its verdict');
ok('the LAST pass waits for the line, and is the one that sees the whole paper',
   /filer\.line\.then\(function \(\) \{ return fileMistakes\(\{ quiet: true, sheet: sheet \}\); \}\)/.test(html) &&
   /var sheet = markSheetNow\(\);\n\s*mistOwe\(sheet\);[\s\S]{0,900}var endGot = await markFileSheet\(filer, sheet\);/.test(MARKRUN),
   '🕳 where the skipped blanks are judged');
ok('ONE toast a paper, over everything the batches filed as well',
   /mistFiled \+= endGot\.filed;[\s\S]{0,200}if \(mistFiled\) \{[\s\S]{0,120}added to ' \+ \(paperOfAnother\(\) \? 'the' : 'your'\) \+ ' mistake book/.test(MARKRUN));
ok('…and the skipped ones are still named separately in it',
   /mistPast \? ' — ' \+ mistPast \+ ' you skipped past' : ''/.test(MARKRUN));

/* THE RELOAD AND THE MIRROR RUN ON EVERY PASS, which is what makes a
   half-marked paper's book real rather than pending. */
ok('every pass reloads the book, so the cards are on screen at once',
   /await loadMistakes\(true\);/.test(FILING));
ok('…and the teacher\'s copy is current after each one',
   /loadMistakes\(true\);[\s\S]{0,400}mistakeMirrorSync\(\);/.test(FILING),
   'AFTER the reload, never before it');

/* A SKIPPED QUESTION MUST NOT WEAR THE RED OF A WRONG ANSWER. That is the
   cross the marking refuses to put on a blank, moved into the book — and a
   child reading it is told they got wrong a question they never tried. */
ok('the card colours a skipped question apart from a wrong one',
   /mistSkipped\(m\) \? ' mSkip' : m\.verdict === 'partial' \? ' mPartial' : ' mWrong'/.test(html));
ok('…and its chip says Skipped, not Not quite', /v\.className = 'verdict mSkip';/.test(html));
ok('…and ONE predicate decides it on every surface',
   (html.match(/function mistSkipped\(/g) || []).length === 1,
   'two readings is a card coloured one way and searched another');
ok('a skipped card says how it got into the book', /You went past this one/.test(html),
   'no answer of its own and no feedback: without a word it is a bare question among marked ones');
/* A blank below the top help level comes back with a place to START where
   its answer would be (`markBlankRule`) — and a skipped question meets that
   case far more often than a wrong one ever did. */
ok('…and its explanation is labelled for what it is',
   /boxNode\(m\.answer \? 'Why' : 'Where to start', m\.explanation, 'whyBox'\)/.test(html));
/* "A big improvement on last time" said to a child who left it blank is
   praise for something that never happened. */
ok('the practice marker is told a skipped question was never attempted',
   /else if \(mistSkipped\(m\)\) lines\.push\('They LEFT THIS QUESTION BLANK/.test(html));
ok('…and the prompt knows both cases', /Where it says they LEFT IT BLANK/.test(html));
ok('"skipped" finds them in the book', /skipped blank went past not attempted/.test(html),
   'a skipped card has no answer and no feedback, so it has least of its own to be found by');

/* Everything in this app's mistake book is stored as a PATH and resolved on
   demand, so a download URL stored here would be the one row the deleting
   and the caching could not see. */
ok('a block figure is stored as a path, never a download URL',
   /var path = MISTAKE_DIR \+ '\/' \+ currentUser\.uid \+ '\/' \+ name \+ ext;/.test(html));
/* …and the extension follows the PICTURE. A redrawn crop comes back as a
   PNG (line work re-encoded as JPEG rings along every edge), so a path
   that always said `.jpg` would name a PNG as a JPEG for ever. */
ok('…and it is named for what it really is',
   /var ext = \/\^data:image\\\/png\/i\.test\(String\(dataUrl\)\) \? '\.png' : '\.jpg';/.test(html));

/* =====================================================================
   🖼 THE PICTURE IS REDRAWN, THE WAY ⚡ RAPID ADD DOES IT
   ---------------------------------------------------------------------
   Every failure here is silent and the question is still filed — it is
   simply a grey crop of a photograph again, which is what a student was
   practising from before. The failures in the OTHER direction are worse:
   a clean-up that throws costs the question itself, and a prompt that
   stops forbidding invention puts a number into a maths question that
   the paper never printed.
   ===================================================================== */
section('The picture clean-up');

/* The 98th percentile, never the MAXIMUM: one blown-out specular pixel is
   255 on any glossy sheet, so the maximum sets the white point highest on
   exactly the pictures that need it lowest. */
function buf(spec) {                       // [[count, r, g, b, a?], …] -> RGBA
  const out = [];
  spec.forEach(([count, r, g, b, a]) => {
    for (let i = 0; i < count; i++) out.push(r, g, b, a === undefined ? 255 : a);
  });
  return new Uint8ClampedArray(out);
}
eq('the white point is the 98th percentile, not the brightest pixel',
   S._paperWhitePoint(buf([[1, 255, 255, 255], [999, 240, 240, 240]])).white, 240);

const px = buf([[100, 10, 10, 10], [900, 248, 248, 248]]);
const rep1 = S._paperCleanPixels(px);
ok('a near-white weave over line work is cleaned', rep1.ok && rep1.changed === 900, JSON.stringify(rep1));
eq('…the background is snapped to pure white', [px[400], px[401], px[402]], [255, 255, 255]);
/* THE ONE FAILURE THAT WOULD LOOK LIKE A BEAUTIFULLY CLEAN PICTURE. */
eq('…and the drawing is not touched', [px[0], px[1], px[2]], [10, 10, 10]);

/* Three refusals, and each is a picture this must not touch. A refusal is
   ALL-OR-NOTHING on purpose: half-cleaned is worse than left alone. */
const dark = S._paperCleanPixels(buf([[1000, 100, 100, 100]]));
eq('a picture with no white in it is refused — it is not paper', [dark.ok, dark.changed], [false, 0]);
const noInk = S._paperCleanPixels(buf([[1000, 250, 250, 250]]));
eq('…so is one with no line work to protect', [noInk.ok, noInk.reason], [false, 'no-ink']);
const notPaper = S._paperCleanPixels(buf([[250, 255, 255, 255], [750, 150, 150, 150]]));
eq('…and one whose background is a bright PATCH rather than a page',
   [notPaper.ok, notPaper.reason], [false, 'not-paper']);

/* A pale wash of real COLOUR is part of the drawing — the blue of water in
   a beaker — whatever its brightness. */
const wash = buf([[100, 10, 10, 10], [800, 248, 248, 248], [100, 255, 230, 230]]);
S._paperCleanPixels(wash);
eq('a pale wash of real colour is kept', [wash[3600], wash[3601], wash[3602]], [255, 230, 230]);
const hole = buf([[100, 10, 10, 10], [800, 248, 248, 248], [100, 250, 250, 250, 0]]);
S._paperCleanPixels(hole);
eq('…and a hole stays a hole', hole[3603], 0);

/* ③ THE WHOLE PAGE IS DELIBERATELY LEFT ALONE. A whole page handed to an
   image model is where invention is likeliest and least checkable, and it
   is the tier nobody chose. */
ok('the whole-page tier is not redrawn', !/redrawPicture|MB_ENHANCE/.test(SHOTFOR));
ok('the redraw is asked for with the app\'s own clean-up prompt', /basePrompt: MB_ENHANCE_PROMPT/.test(html));

/* The prompt is the other half of the safety. An image model told only
   "clean this up" renders the scanning damage beautifully, or invents the
   axis value the scan destroyed — and a number added to a maths question
   on its way into the book is one the student then gets wrong twice. */
ok('the prompt says what is DAMAGE and what is the drawing', /TREAT ALL OF THAT AS DAMAGE/.test(html));
ok('…and forbids inventing anything', /BUT DO NOT INVENT ANYTHING/.test(html));
ok('…and never guessing at text the scan destroyed', /Never guess at text you cannot/.test(html));
ok('…and asks for black-and-white line work, not a render',
   /BLACK-AND-WHITE line diagram/.test(html) && /do NOT add shading/.test(html));
ok('…and forbids ANSWERING the question it is redrawing',
   /Do NOT answer it,/.test(html) && /tick anything or write on it/.test(html),
   'a question that comes back with its answer written on it is a question nobody can practise');

/* =====================================================================
   📕 THE TEACHER'S COPY OF THE BOOK
   ---------------------------------------------------------------------
   This is the one path in the app that carries a child's own words off
   their own device, so what it carries is pinned here by NAME: anything
   added to the row is added to what leaves, and the census below fails on
   a field nobody decided to send.
   ===================================================================== */
section('What the teacher can see');

const mrow = S.mistakeMirrorRow({
  question: 'Explain why the puddle dried up.', number: '7', docName: 'P5 Science SA2',
  level: 'P5', subject: 'science', topic: 'Water', lo: 'water-cycle', verdict: 'wrong',
  marks: '0/2', studentAnswer: 'it went away', answer: 'The water evaporated.',
  feedback: 'You have not said where the water went.', explanation: 'Evaporation is…',
  imagePath: 'tutor-mistakes/uid/abc.jpg', blocks: [{ type: 'image', path: 'x.jpg' }],
  imageUrl: 'https://firebasestorage.googleapis.com/v0/b/x/o/abc.jpg?alt=media&token=t1',
  figUrls: ['https://firebasestorage.googleapis.com/v0/b/x/o/f0.png?alt=media&token=t2'],
  shot: 'question',
  cleared: false, createdAt: 1700000000000
});
eq('a row carries the question, what they put and the answer',
   [mrow.q, mrow.mine, mrow.ans], ['Explain why the puddle dried up.', 'it went away', 'The water evaporated.']);
/* THE CENSUS. Everything here is a decision about a child's privacy, so the
   row is pinned BY NAME and a field nobody decided to send fails the run. */
eq('…and nothing else at all', Object.keys(mrow).sort(),
   ['ans', 'at', 'doc', 'done', 'figs', 'id', 'img', 'kid', 'lo', 'lvl', 'mine', 'mk', 'n', 'q', 'sh', 'sub', 'tg', 'top', 'v', 'why']);
/* `kid` (round 3): which of the children on one login it is, by the name the row's own list already has.
   Empty for an account with one child. */
/* 🎯 v1.76.0 decided to send three more: the concept tag, its one-line
   reason and the mistake's id, which is how Ans Key's gap view links a
   tagged slip back to this row. */
{
  const tagged = S.mistakeMirrorRow({ question: 'Q', id: 'm1', tag: 'sign-error', tagWhy: 'took away the wrong way round' });
  eq('a tagged mistake carries its tag, its reason and its id', [tagged.tg, tagged.why, tagged.id],
     ['sign-error', 'took away the wrong way round', 'm1']);
}
/* 🖼 A LINK TRAVELS AND A PATH NEVER DOES, and the difference is the whole
   feature: the admin cannot read a Storage object under the student's own
   uid, so a path would be a grid of broken images — while a download URL
   carries its own access token and simply works. */
eq('the question as it was printed travels, as a link',
   [mrow.img.slice(0, 8), mrow.figs.length], ['https://', 1]);
eq('…and which of the three tiers it is, so a whole PAGE is never captioned as the question',
   mrow.sh, 'question');
ok('a Storage PATH still never travels',
   !JSON.stringify(mrow).includes('tutor-mistakes/') && !JSON.stringify(mrow).includes('"x.jpg"'));
/* What comes back goes into an `<img src>` on the teacher's screen, and a
   roster row is a document another app could write to. */
eq('anything that is not an https link is dropped rather than drawn',
   [S.mistakeMirrorRow({ question: 'Q', imageUrl: 'javascript:alert(1)' }).img,
    S.mistakeMirrorRow({ question: 'Q', imageUrl: 'http://x/y.jpg' }).img,
    S.mistakeMirrorRow({ question: 'Q', figUrls: ['data:image/png;base64,AAA'] }).figs], ['', '', []]);
eq('a figure list that is not a list is not a crash',
   S.mistakeMirrorRow({ question: 'Q', figUrls: 'oops' }).figs, []);
eq('…and a book of figures is capped',
   S.mistakeMirrorRow({ question: 'Q',
     figUrls: new Array(9).fill('https://x/y.png') }).figs.length, S.MIST_MIRROR_FIGS);

/* 🕒 WHEN IT WAS MADE, in the words a teacher would use. The stamp was
   always carried and was never drawn, so the panel was a pile of questions
   with no way to tell last night's paper from last term's. */
const NOON = new Date(2026, 8, 22, 12, 0, 0).getTime();   // Tue 22 Sep 2026
const DAY = 86400000;
ok('today is named', S.mistWhenText(NOON - 3600000, NOON).startsWith('today, '));
ok('…and so is yesterday', S.mistWhenText(NOON - DAY, NOON).startsWith('yesterday, '));
ok('the last week is its weekday',
   /^[A-Za-z]{3,}, /.test(S.mistWhenText(NOON - 3 * DAY, NOON)) &&
   !/^(today|yesterday)/.test(S.mistWhenText(NOON - 3 * DAY, NOON)));
ok('anything older takes its date',
   /\d/.test(S.mistWhenText(NOON - 30 * DAY, NOON)) &&
   !/^(today|yesterday)/.test(S.mistWhenText(NOON - 30 * DAY, NOON)));
/* A paper from last September must not read as one from this September. */
ok('…with the year on it once it is not this one',
   S.mistWhenText(new Date(2025, 8, 22, 9, 0, 0).getTime(), NOON).includes('2025'));
ok('…and not when it is', !S.mistWhenText(NOON - 30 * DAY, NOON).includes('2026'));
/* 1 Jan 1970 is a date a teacher would act on. */
eq('a stamp that will not parse says nothing at all',
   [S.mistWhenText(0, NOON), S.mistWhenText('', NOON), S.mistWhenText(null, NOON),
    S.mistWhenText('oops', NOON)], ['', '', '', '']);
eq('every field is clipped', S.mistakeMirrorRow({ question: 'x'.repeat(900), studentAnswer: 'y'.repeat(900) }).q.length,
   S.MIST_MIRROR_Q);
/* 🕳 A skipped blank must not arrive with an empty verdict the panel
   would have to read as "wrong": they are different lessons. */
eq('a skipped blank says so', S.mistakeMirrorRow({ question: 'Q', skipped: true, verdict: '' }).v, 'skipped');
eq('a row with neither a question nor a number is not a row',
   S.mistakeMirrorRow({ studentAnswer: 'something' }), null);
eq('nothing at all is not a crash', S.mistakeMirrorRow(null), null);

/* ---- The write itself ---- */
/* A student's device runs this, and it runs it on every change to the book,
   so what it costs and what it refuses both matter. */
async function mirrorRun(user, book, opts) {
  const o = opts || {};
  const writes = [], updates = [], urls = [];
  S.currentUser = user;
  S.mistakes = book;
  S.mistReadFor = o.unread ? '' : user.uid;      // the book has been read
  // `o.row`: what the teacher's copy says before. Reading the book again gives `o.reread`.
  let row = o.row || null, rereads = 0;
  S._mirrorHad = null;
  S.within = p => p;
  S.loadMistakes = async () => { rereads++; if (o.reread) S.mistakes = o.reread; };
  S.db = { collection: () => ({ doc: () => ({}) }), runTransaction: run => run({
    get: async () => ({ exists: !!row, data: () => row }),
    set: (ref, p, m) => { writes.push({ p, m }); row = Object.assign({}, row, p); }
  }) };
  S.mistakesCollRef = () => ({ doc: () => ({ update: p => { updates.push(p); return Promise.resolve(); } }) });
  S.storage = { ref: path => ({ getDownloadURL: () => {
    urls.push(path);
    return o.noUrls ? Promise.reject(new Error('gone'))
                    : Promise.resolve('https://fs.example/' + encodeURIComponent(path) + '?token=t');
  } }) };
  S.firebase = { firestore: { FieldValue: { serverTimestamp: () => 'STAMP' } } };
  const r = await S.mistakeMirrorSync();
  if (o.then) await o.then(x => { row = x(row); });
  S.currentUser = null; S.db = null; S.storage = null; S.mistakes = [];
  return { writes, updates, urls, r, rereads };
}
const oneQ = (i, extra) => Object.assign({
  id: 'm' + i, question: 'Question ' + i, number: String(i), verdict: 'wrong',
  createdAt: 1700000000000 + i
}, extra || {});

const mw = await mirrorRun({ uid: 'u1', email: 'kid@example.com' },
  [oneQ(1, { imagePath: 'tutor-mistakes/u1/a.jpg', shot: 'question' })]);
eq('the book is mirrored as ONE write', mw.writes.length, 1);
eq('…and it is a MERGE, or the roster loses the level, the subject and the answers',
   mw.writes[0].m && mw.writes[0].m.merge, true);
eq('…carrying the count of the WHOLE book, not of the rows that fitted',
   mw.writes[0].p.tutorMistakeCount, 1);
/* 🖼 The link is minted by the student's own device — the admin cannot read
   the object — and it is KEPT on the mistake so the next sync is free. */
eq('a picture filed before the links were kept is resolved once', mw.urls, ['tutor-mistakes/u1/a.jpg']);
eq('…and written back onto the mistake, so it is paid for once and not once a sync',
   mw.updates.length && !!mw.updates[0].imageUrl, true);
ok('…and the row carries the link', mw.writes[0].p.tutorMistakes[0].img.startsWith('https://'));

/* A resolve that failed must not be written as done: the file may be gone
   (it fails for ever, which the budget bounds) or the network may have
   blinked (it works next time), and writing '' would turn the second into
   the first. */
const mFail = await mirrorRun({ uid: 'u1' },
  [oneQ(1, { imagePath: 'tutor-mistakes/u1/a.jpg' })], { noUrls: true });
eq('a link that could not be minted is not written back', mFail.updates.length, 0);
eq('…and the row still goes, with the question as text', mFail.writes[0].p.tutorMistakes.length, 1);

/* A book that could not be read is not an empty one. */
const mUnread = await mirrorRun({ uid: 'u1' }, [], { unread: true });
eq('a book that has not been read is never copied to the teacher', mUnread.writes.length, 0);

/* 👧👦 TWO DEVICES, ONE SIGN-IN: the copy is never written over what somebody else put there
   since. The book is read again first, and holds theirs too (v1.112). */
const mTwo = await mirrorRun({ uid: 'u1' }, [oneQ(1)], {
  then: async change => {
    change(r => Object.assign({}, r, { tutorMistakeCount: 2, tutorMistakes: r.tutorMistakes.concat({ id: 'm9', q: 'His question', done: false }) }));
    S.mistakes[0].cleared = true;
    S.loadMistakes = async () => { S.mistakes = [oneQ(1, { cleared: true }), oneQ(9, { question: 'His question' })]; };
    await S.mistakeMirrorSync();
  }
});
eq('one child’s tick keeps the other’s questions on the teacher’s list',
   [mTwo.writes.length, mTwo.writes[1].p.tutorMistakes.map(r => r.id + r.done)], [2, ['m1true', 'm9false']]);
const mSame = await mirrorRun({ uid: 'u1' }, [oneQ(1)], { then: async () => { await S.mistakeMirrorSync(); await S.mistakeMirrorSync(); } });
eq('…and a copy that already says it is not written again', mSame.writes.length, 1);

/* The teacher's own papers are not a student's book. */
const mAdmin = await mirrorRun({ uid: 'a', email: S.ADMIN_EMAIL }, [oneQ(1)]);
eq('the teacher is never mirrored', mAdmin.writes.length, 0);

/* A Firestore document dies at a megabyte and it dies by REFUSING THE WHOLE
   WRITE, so one long book would stop the mirror dead with nothing on any
   screen saying why. The newest are what a teacher opens this for. */
const big = [];
for (let i = 0; i < 400; i++) big.push(oneQ(i, { question: 'x'.repeat(S.MIST_MIRROR_Q) }));
const mBig = await mirrorRun({ uid: 'u1' }, big);
ok('a long book is cut to fit rather than refused whole',
   JSON.stringify(mBig.writes[0].p.tutorMistakes).length <= S.MIST_MIRROR_BYTES + 2000);
ok('…and never past the row cap either',
   mBig.writes[0].p.tutorMistakes.length <= S.MIST_MIRROR_MAX);
eq('…while the count still says how many there really are',
   mBig.writes[0].p.tutorMistakeCount, 400);
/* Resolving a hundred and fifty pictures on every tick of a book is what
   the budget exists to stop. */
ok('…and one sync never resolves more than its budget', mBig.urls.length <= S.MIST_MIRROR_FILL);

/* ⚠️ Every caller fires and forgets it, so it may never REJECT: an
   unhandled rejection is a line in a console no student opens. */
S.setTimeout = () => 0;      // (its next go, half a minute later)
const mThrow = await (async () => {
  S.currentUser = { uid: 'u1' }; S.mistakes = [oneQ(1)]; S.mistReadFor = 'u1';
  S.db = { collection: () => { throw new Error('denied'); } };
  S.firebase = { firestore: { FieldValue: { serverTimestamp: () => 'STAMP' } } };
  let threw = false;
  try { await S.mistakeMirrorSync(); } catch (e) { threw = true; }
  S.currentUser = null; S.db = null; S.mistakes = [];
  return threw;
})();
eq('a mirror that could not be written never rejects', mThrow, false);

eq('a profile from before this existed reads as nothing, never as an error',
   [S.mistakesOf(null), S.mistakesOf({}), S.mistakesOf({ tutorMistakes: 'junk' })], [[], [], []]);
eq('…and a junk entry inside a real list is dropped',
   S.mistakesOf({ tutorMistakes: [{ q: 'a' }, null, 'x', 7] }).length, 1);

/* The question a teacher opens this to ask is what the class gets wrong
   MOST — so biggest first, and an unlabelled question under its own
   heading and never folded into somebody else's topic. */
const mgroups = S.mistMirrorGroups([
  { top: 'Heat', _who: 'Amy' }, { top: 'Heat', _who: 'Ben' }, { top: 'heat', _who: 'Amy' },
  { top: '', _who: 'Amy' }, { top: '', _who: 'Ben' }, { top: '', _who: 'Cal' }, { top: '', _who: 'Dee' },
  { top: 'Forces', _who: 'Cal' }
]);
eq('topics come biggest first', mgroups.map(g => g.label), ['Heat', 'Forces', 'Not labelled']);
eq('…however big it is, Not labelled is always last', mgroups[mgroups.length - 1].rows.length, 4);
eq('…a topic spelled two ways is one topic', mgroups[0].rows.length, 3);
eq('…and it counts the students, not the questions', mgroups[0].students, 2);

/* IT IS THE TEACHER'S AND NOBODY ELSE'S, and the write is a MERGE on the
   centre's shared roster document — a plain set would take the level, the
   subject and the onboarding answers off it. */
const MIRROR = between('function mistakeMirrorSync() {', 'function mistakesOf(p) {', 'the mirror write');
ok('the teacher\u2019s own papers are never mirrored', /isAdmin\(currentUser\)/.test(MIRROR));
ok('…and the write is a merge onto the roster document',
   /var ref = peopleRef\(uid\)[\s\S]*tx\.set\(ref, [\s\S]*, \{ merge: true \}\);/.test(MIRROR));
ok('…and a refused write never interrupts the student',
   /catch \(e\) \{\s*console\.warn\('mistake mirror/.test(MIRROR));
ok('the class-wide panel refuses anyone but the admin IN THE HANDLER',
   /function openClassMistakes\(\) \{\n  if \(!isAdmin\(currentUser\)\) return;/.test(html),
   'hiding the button has never been the lock in this app');
/* The mirror is a copy of the book AS IT NOW STANDS, so it is written
   after the reload — written before, a paper's worth of mistakes is
   invisible to the teacher until the next paper is marked. */
ok('the mirror is written after the book is reloaded',
   /await loadMistakes\(true\);[\s\S]{0,500}mistakeMirrorSync\(\);/.test(FILING));
ok('…and again whenever the book CHANGES',
   (html.match(/mistakeMirrorSync\(\);/g) || []).length === 11,
   'filed, sorted and removed — or the teacher reads a book that no longer exists — ' +
   'plus 🖼 the catch-up that mints the picture links for a book filed before they were kept, ' +
   'plus 🧹 Start fresh clearing one student of several, ' +
   'plus ✂️ old pictures cut again by their question number (v1.98.0), ' +
   'plus ✨ the clean-up line running dry (v1.107.0), plus the copy that waited for a book that could be read, ' +
   'plus 👧👦 one taken out of one child’s book that stays in a sister’s, plus its own next go after a line that was down, plus 👤 a paper given to the child who did it');
/* 🖼 …and every visit puts the copy right where it differs: it used to ask only whether a picture
   link was missing, so a copy another device had written over stayed wrong for good. It writes nothing
   when they agree (above). */
ok('the catch-up compares on every visit', /function mistakeMirrorCatchUp\(\) \{\n[^\n]*isAdmin\(currentUser\)\) return;\n  mistakeMirrorSync\(\);/.test(MIRROR));
eq('…and a picture whose link would not come is not asked for twice in a session',
   (await mirrorRun({ uid: 'u1' }, [oneQ(1, { imagePath: 'p.jpg', _urlTried: true })])).urls.length, 0);
ok('a student with a book and no counters still shows it',
   /if \(!u\.any && !r\.mistakes\.length\) \{/.test(html));
ok('the panel paints a child\u2019s words as TEXT, never as markup',
   /l\.appendChild\(document\.createTextNode\(bit\[1\]\)\);/.test(html));

/* =====================================================================
   🧩 THE KEYWORD CHECK — the syllabus it reads, the cleaner and the hook
   ===================================================================== */
section('The science syllabus');

const kqLos = [].concat(...S.SYLLABUS_TOPICS.map(t => t.los));
eq('79 objectives across 18 topics', [S.SYLLABUS_TOPICS.length, kqLos.length], [18, 79]);
ok('every objective has an id, a title, an objective and keywords',
   kqLos.every(lo => lo.id && lo.title && lo.obj && Array.isArray(lo.kw) && lo.kw.length));
ok('the ids are unique', new Set(kqLos.map(lo => lo.id)).size === kqLos.length);
ok('every topic is on the P3–P6 ladder', S.SYLLABUS_TOPICS.every(t => /^P[3-6]$/.test(t.level)));
ok('no objective carries questions — this is the syllabus and nothing else', kqLos.every(lo => !('questions' in lo)));

const kqEvap = S.sylObjectivesFor('Explain why the puddle dried up. The water changed into water vapour by evaporation.', 'science', 'P5');
ok('a water-cycle question finds the water objectives first',
   kqEvap.length >= 2 && /^wat-/.test(kqEvap[0].id), JSON.stringify(kqEvap.map(m => m.id)));
ok('…scored by the keywords the text really uses, a two-word phrase counting double',
   kqEvap[0].score >= 3 && kqEvap[0].hits.indexOf('water vapour') >= 0, JSON.stringify(kqEvap[0]));
eq('a maths worksheet matches nothing — this is the SCIENCE syllabus',
   S.sylObjectivesFor('The water tank holds 24 litres of water. Find the total cost of 3 tanks at $2 each', 'math', 'P5'), []);
eq('a question about nothing on the syllabus matches nothing, even with no subject set',
   S.sylObjectivesFor('Find the total cost of 3 pens at 2 dollars each', '', 'P5'), []);
eq('nothing to read is nothing matched', S.sylObjectivesFor('', 'science', 'P5'), []);
const kqP6 = S.SYLLABUS_TOPICS.filter(t => t.level === 'P6')[0];
const kqP6Text = kqP6.los[0].kw.join(' ') + ' ' + kqP6.los[0].kw.join(' ');
ok('a P6 objective is found for its own keywords',
   S.sylObjectivesFor(kqP6Text, 'science', 'P6').some(m => m.id === kqP6.los[0].id));
ok('a P4 worksheet is never told it tests a P5 or P6 objective',
   S.sylObjectivesFor(kqP6Text, 'science', 'P4').every(m => m.level === 'P3' || m.level === 'P4'));
ok('…and a worksheet outside the ladder is not narrowed by it',
   S.sylObjectivesFor(kqP6Text, 'science', 'S1').some(m => m.id === kqP6.los[0].id));
ok('a P6 child is still reminded of P3 science — that is what a P6 question builds on',
   S.sylObjectivesFor('Living things grow, respond and reproduce; they need food, water and air to survive', 'science', 'P6').some(m => m.level === 'P3'));
ok('at most three objectives travel',
   S.sylObjectivesFor(kqLos.slice(0, 12).map(lo => lo.kw.join(' ')).join(' '), 'science', '').length <= 3);
eq('plurals fold onto their singular', S.sylNorm('Living things and their properties'), 'living thing and their property');
const kqBlock = S.sylPromptBlock(kqEvap);
ok('the prompt kqBlock names the objective, its level and its keywords',
   /THE SYLLABUS \(MOE Primary Science Syllabus 2023/.test(kqBlock) && /\(P5\)/.test(kqBlock) && /Keywords:/.test(kqBlock));
ok('…and says the teacher\'s notes win', /the notes win/.test(kqBlock));
eq('no matches, no kqBlock', S.sylPromptBlock([]), '');

section('🧩 The keyword check — what a quiz may hold');

S.wsMeta = { level: 'P5', subject: 'science', guidance: 'concepts' };
S.wsKey = { rows: [] };
eq('allowed exactly when the concepts rung is',
   ['nudge', 'concepts', 'method', 'answer'].map(g => { S.wsMeta.guidance = g; return S.kwQuizAllowed(); }),
   [false, true, true, true]);
S.wsMeta.guidance = 'nudge';
ok('the locked note names the level', /Nudges only/.test(S.kwQuizLockedNote()));
S.wsMeta.guidance = 'concepts';
const kqGood = {
  concept: 'Water changes state when it gains or loses heat.',
  sentence: 'Water turns into [1] by [2].',
  blanks: [{ n: 1, answer: 'water vapour', alt: ['vapour'], clue: 'water as a gas' }, { n: 2, answer: 'evaporation', clue: 'the process' }],
  praise: 'Well done!'
};
const kqQ1 = S.kwQuizClean(kqGood, {});
ok('a well-formed reply is kept whole', kqQ1 && kqQ1.blanks.length === 2 && kqQ1.sentence === 'Water turns into [1] by [2].', JSON.stringify(kqQ1));
eq('…with its concept, its praise and its clues', [kqQ1.concept, kqQ1.praise, kqQ1.blanks[0].clue, kqQ1.blanks[0].alt], ['Water changes state when it gains or loses heat.', 'Well done!', 'water as a gas', ['vapour']]);
eq('…not yet done', kqQ1.done, false);
S.wsMeta.guidance = 'nudge';
eq('the same reply is refused when the rung it sits on is locked', S.kwQuizClean(kqGood, {}), null);
S.wsMeta.guidance = 'concepts';
eq('a hole with no blank refuses the quiz — the box cannot check a word it was not kqGiven',
   S.kwQuizClean({ sentence: 'Water turns into [1] by [2].', blanks: [{ n: 1, answer: 'water vapour' }] }, {}), null);
eq('a blank with no hole is simply dropped',
   S.kwQuizClean({ sentence: 'Water turns into [1].', blanks: [{ n: 1, answer: 'water vapour' }, { n: 2, answer: 'evaporation' }] }, {}).blanks.length, 1);
eq('a sentence with no holes is no quiz', S.kwQuizClean({ sentence: 'Water evaporates.', blanks: [] }, {}), null);
eq('a reply that is not an object is no quiz', [S.kwQuizClean(null, {}), S.kwQuizClean('x', {}), S.kwQuizClean([], {})], [null, null, null]);
const kqMany = S.kwQuizClean({ sentence: '[1] [2] [3] [4] [5] [6]', blanks: [1, 2, 3, 4, 5, 6].map(n => ({ n, answer: 'w' + n })) }, {});
eq('more than four blanks is a test, not a reminder: the later holes are filled in as kqGiven',
   [kqMany.blanks.length, kqMany.sentence], [4, '[1] [2] [3] [4] w5 w6']);
const kqGiven = S.kwQuizClean({ sentence: 'Photosynthesis makes food: plants use [1] for photosynthesis and give out [2].',
                              blanks: [{ n: 1, answer: 'photosynthesis' }, { n: 2, answer: 'oxygen' }] }, {});
eq('an answer word printed beside its own hole is filled in and dropped from the check',
   [kqGiven.blanks.length, kqGiven.blanks[0].answer, kqGiven.blanks[0].n, kqGiven.sentence],
   [1, 'oxygen', 1, 'Photosynthesis makes food: plants use photosynthesis for photosynthesis and give out [1].']);
const kqRenum = S.kwQuizClean({ sentence: 'First [3], then [7].', blanks: [{ n: 7, answer: 'b' }, { n: 3, answer: 'a' }] }, {});
eq('holes are renumbered 1..k in order of appearance, and the blanks follow',
   [kqRenum.sentence, kqRenum.blanks.map(b => b.answer), kqRenum.blanks.map(b => b.n)], ['First [1], then [2].', ['a', 'b'], [1, 2]]);
eq('a five-word "keyword" is not a keyword',
   S.kwQuizClean({ sentence: 'It is [1].', blanks: [{ n: 1, answer: 'because the water gets hotter' }] }, {}), null);
eq('a hole used twice is one blank', S.kwQuizClean({ sentence: '[1] and [1] again', blanks: [{ n: 1, answer: 'heat' }] }, {}).blanks.length, 1);

/* THE KEY NEVER LIFTS THE CEILING. A blank whose word IS the paper's answer
   is the answer with a box round it, so the whole quiz is refused below full
   help — filling that hole in would state the answer, and leaving it empty
   would be a hole the student cannot fill. */
S.wsKey = { rows: [{ number: '7', answer: 'Evaporation.', working: '' }, { number: '8', answer: '24 g', working: '' }] };
eq('a blank that IS the paper\'s answer refuses the whole quiz below full help',
   S.kwQuizClean({ sentence: 'The puddle dried up because of [1].', blanks: [{ n: 1, answer: 'evaporation' }] }, { number: '7' }), null);
eq('…through an accepted form of it too',
   S.kwQuizClean({ sentence: 'The puddle dried up because of [1].', blanks: [{ n: 1, answer: 'evaporating', alt: ['evaporation'] }] }, { number: '7' }), null);
eq('…and against every row on the paper when the number is not known',
   S.kwQuizClean({ sentence: 'The mass is [1].', blanks: [{ n: 1, answer: '24 g' }] }, {}), null);
ok('a blank that is a keyword and not the answer is kept',
   !!S.kwQuizClean({ sentence: 'The puddle dried up because the water gained [1].', blanks: [{ n: 1, answer: 'heat' }] }, { number: '7' }));
ok('another question\'s answer is not this question\'s',
   !!S.kwQuizClean({ sentence: 'The mass is measured in [1].', blanks: [{ n: 1, answer: '24 g' }] }, { number: '7' }));
S.wsMeta.guidance = 'answer';
ok('at full help the key guard stands down — the answer is allowed there anyway',
   !!S.kwQuizClean({ sentence: 'The puddle dried up because of [1].', blanks: [{ n: 1, answer: 'evaporation' }] }, { number: '7' }));
S.wsMeta.guidance = 'concepts';
S.wsKey = { rows: [] };

section('🧩 The keyword check — marking a blank');
const kqWv = { n: 1, answer: 'water vapour', alt: ['vapour'] };
eq('exact, case, spacing and punctuation are forgiven',
   ['water vapour', 'WATER  VAPOUR.', 'Water-Vapour', 'vapour'].map(t => S.kwQuizMatch(kqWv, t)), [true, true, true, true]);
eq('a plural or a tense ending is the same keyword',
   [S.kwQuizMatch(kqWv, 'water vapours'), S.kwQuizMatch({ n: 1, answer: 'condense' }, 'condenses'),
    S.kwQuizMatch({ n: 1, answer: 'evaporate' }, 'evaporated'), S.kwQuizMatch({ n: 1, answer: 'gases' }, 'gas')],
   [true, true, true, true]);
eq('…but a different word, or a different form the model did not list, is not',
   [S.kwQuizMatch(kqWv, 'condensation'), S.kwQuizMatch({ n: 1, answer: 'evaporation' }, 'evaporating'), S.kwQuizMatch(kqWv, ''), S.kwQuizMatch(kqWv, '   ')],
   [false, false, false, false]);
ok('the ceiling is restated where the blanks are decided, below full help',
   /CONCEPT & KEYWORDS/.test(S.kwQuizCeilingRule()) && /never the answer/.test(S.kwQuizCeilingRule()));
S.wsMeta.guidance = 'answer';
eq('…and falls away at full help', S.kwQuizCeilingRule(), '');
S.wsMeta.guidance = 'concepts';

section('🧩 The keyword check on a hint');
/* The real `toast` was evaluated with the helpers and paints a node this
   sandbox does not have; a refused build says so through it. */
S.toast = noop;
let kqCall = null;
S.window.askGemini = async (prompt, opts) => { kqCall = { prompt, opts }; return JSON.stringify(kqGood); };
S.hints = [{ id: 'h1', page: 1, x: 1, y: 1, number: '7',
             question: 'Explain why the puddle dried up after the water vapour formed by evaporation.',
             rungs: [{ key: 'nudge', text: 'Look at the sun.', keywords: [] },
                     { key: 'concepts', text: 'Water cycle.', keywords: ['evaporation', 'water vapour'] }],
             shown: 1, working: false }];
S.wsEpoch = 0;
const kqBuilt = await S.kwQuizForHint('h1', {});
ok('the quiz is kqBuilt off the hint\'s question and the keywords the ladder found',
   !!kqBuilt && /puddle dried up/.test(kqCall.prompt) && /evaporation, water vapour/.test(kqCall.prompt), kqCall && kqCall.prompt);
ok('…and only the rungs the student has been SHOWN go along as context',
   /Look at the sun/.test(kqCall.prompt) && !/Water cycle\./.test(kqCall.prompt));
ok('the call is grounded as a HINT, then the key, then the syllabus, then the ceiling — in that order',
   (() => {
     const sys = kqCall.opts.system;
     const at = ['fill-in-the-blank reminder', 'THE SYLLABUS (MOE', 'STOPS AT "CONCEPT & KEYWORDS"'].map(m => sys.indexOf(m));
     return at.every(x => x >= 0) && at[0] < at[1] && at[1] < at[2];
   })(), kqCall && kqCall.opts.system.slice(0, 160));
ok('it is text only and cheap', !kqCall.opts.images && kqCall.opts.json === true && kqCall.opts.thinkingLevel === 'low');
ok('the quiz is remembered ON the hint, so it is saved with the worksheet',
   S.hints[0].quiz && S.hints[0].quiz.sentence === kqGood.sentence && S.hints[0].quiz.done === false);
ok('…with the syllabus objectives it drew on, by name only',
   Array.isArray(S.hints[0].quiz.syllabus) && S.hints[0].quiz.syllabus.length > 0 &&
   S.hints[0].quiz.syllabus.every(m => m.id && m.title && m.level && !m.obj));
kqCall = null;
await S.kwQuizForHint('h1', {});
eq('a second press reopens the same quiz — no second call', kqCall, null);
S.wsMeta.guidance = 'nudge';
S.hints.push({ id: 'h2', page: 1, x: 1, y: 1, question: 'q', number: '', rungs: [{ key: 'nudge', text: 't', keywords: [] }], shown: 1, working: false });
eq('a locked level builds nothing at all', await S.kwQuizForHint('h2', {}), null);
eq('…and the model was never asked', kqCall, null);
S.wsMeta.guidance = 'concepts';
S.window.askGemini = async () => { S.wsEpoch = 99; return JSON.stringify(kqGood); };
eq('a quiz that comes back after another worksheet was opened is dropped', await S.kwQuizForHint('h2', {}), null);
ok('…and never attached', !S.hints[1].quiz);
S.wsEpoch = 0;
S.window.askGemini = async () => { S.hints = S.hints.filter(x => x.id !== 'h2'); return JSON.stringify(kqGood); };
eq('a hint removed while its quiz was being kqBuilt gets nothing attached', await S.kwQuizForHint('h2', {}), null);
S.window.askGemini = async () => JSON.stringify({ question: '', rungs: [] });
S.hints = [];

/* =====================================================================
   7. Against the FILE itself — the things no unit test can see
   ===================================================================== */
section('Against index.html itself');

/* THE ONE DOOR. `askGemini` is transport: its system prompt has to arrive
   already grounded from the feature that called it. A call site that
   forgets is a feature that quietly stops speaking in the teacher's voice,
   and no other check in this file can see it. */
/* …and the two calls that are ungrounded ON PURPOSE, each with its reason
   written down. This is the same shape as the Science portal's census: an
   exemption is a named system prompt and a sentence, so a NEW call site
   that forgets its grounding cannot hide behind somebody else's exemption.
   A stale one fails too — that is how a renamed prompt slips back through. */
const UNGROUNDED_BY_DESIGN = {
  KEY_READ_SYS: 'transcribes the paper\'s own answer key. A transcriber told what the answer ought to say ' +
                'writes that down instead of what is printed, and a key rewritten on the way in is a whole ' +
                'class marked against something the paper never said.',
  KEY_EYE_SYS:  'asks which PAGES are the answer key. It returns page numbers, not science said to anybody.',
  SCAN_WAY_SYS: 'says which way up a photographed sheet is lying (📷 Da Vinci). It returns a number of degrees.',
  KEY_INSPECT_SYS: 'classifies original printed pages as key, question, blank or uncertain; it does not teach or answer a question.',
  PAPER_READ_SYS: 'reads what a paper IS — its subject, its level, its name and which of its pages are its ' +
                  'answer key — off its first and last pages. Metadata about the paper, not science said to ' +
                  'anybody; grounded, it would file every paper under whatever the notes happen to be about.'
};
const callSites = [...html.matchAll(/window\.askGemini\(/g)].map(m => m.index);
ok('there are askGemini call sites to check at all', callSites.length >= 3,
   'found ' + callSites.length);
const exemptSeen = {};
callSites.forEach((idx, i) => {
  // The fast tutor forwards the original live options unchanged to the
  // existing engine on fallback. Audit the options at its caller as well.
  const chunk = /window\.askGemini\(prompt, options\)/.test(html.slice(idx, idx + 50))
    ? html.slice(html.indexOf('fastTutorReply(lines.join('), html.indexOf('fastTutorReply(lines.join(') + 900)
    : html.slice(idx, idx + 900);
  // The bridge's own definition is not a call site.
  if (/window\.askGemini\s*=/.test(html.slice(Math.max(0, idx - 40), idx + 40))) return;
  const exempt = Object.keys(UNGROUNDED_BY_DESIGN)
    .find(sys => new RegExp('system:\\s*' + sys + '\\b').test(chunk));
  if (exempt) { exemptSeen[exempt] = 1; return; }
  ok('askGemini call site ' + (i + 1) + ' passes aiGrounding(', /aiGrounding\(/.test(chunk),
     chunk.slice(0, 220).replace(/\s+/g, ' '));
});
Object.keys(UNGROUNDED_BY_DESIGN).forEach(sys => {
  ok('the exemption for ' + sys + ' is still used by a real call site', !!exemptSeen[sys],
     'nothing calls askGemini with system: ' + sys + ' any more — take the exemption out');
});

/* 🧩 The keyword check, against the file: the one builder's prompt, the
   moment the live quiz is built, and the doors that close the box. */
const kqSrc = between('/* ================= THE KEYWORD QUIZ =================', '/* ================= End the keyword quiz', 'the keyword quiz');
ok('the keyword check is grounded as a hint, with the key, the syllabus and the ceiling beside it',
   /system: KWQ_SYS \+ aiGrounding\('hint'\) \+ keyRuleBlock\(source\.question\) \+ sylPromptBlock\(matches\) \+ kwQuizCeilingRule\(\)/.test(kqSrc));
/* The reply is STREAMED now, so "on its way" means both doors it can leave
   by: the flush that sends whatever is left of a part-spoken answer, and the
   fallback line for a reply that was all filler. The quiz must follow both. */
const kqQuiz = html.indexOf('kwQuizForLive(generation, spokenQuestion, spoken)');
ok('the live quiz is built AFTER the spoken reply is on its way, never before it',
   kqQuiz > html.indexOf('var sent = liveFlush(true);') &&
   kqQuiz > html.indexOf("content: 'I could not read that clearly."),
   'a box that delayed the tutor\'s answer would be a box that made the tutor slow');
ok('the hint hook builds the quiz in the background, off the hint that just landed', /kwQuizAfterHint\(h, epoch\);/.test(html));
ok('a new worksheet closes the box', /wsEpoch\+\+;\n\s*kwQuizClose\(\);/.test(html));
ok('leaving the worksheet closes BOTH floating boxes — and takes the tutor\'s marks with them',
   /if \(v !== 'ws'\) \{ stopLiveTutor\(\); liveTutor\.transcript = \[\]; kwQuizClose\(\); mthClose\(\); tutorMarksClear\(\); \}/.test(html),
   'a quiz — or a working line, or a gesture — about a worksheet nobody has open is drawn over the wrong page');
ok('Escape closes the box', /if \(e\.key === 'Escape'\) \{\n\s*kwQuizClose\(\);/.test(html));
ok('the box paints model output as TEXT, never as markup', !/\.innerHTML\s*=/.test(kqSrc) && /textContent = q\.concept/.test(kqSrc));
ok('the box is a floating card with no backdrop, and it never prints',
   /#kwQuiz \{\s*\n\s*position: fixed;/.test(html) && /@media print \{ #kwQuiz \{ display: none !important; \} \}/.test(html));
ok('a busy hint is tracked OFF the hint object, which is saved into the body', /var kwQuizBusyHints = \{\};/.test(kqSrc) && !/h\.quizBusy/.test(html));

section('✏️ The maths pad — what the source has to keep saying');

const mthSrc = between(BAR + '\n   ✏️ THE MATHS PAD', '/* ================= End the maths pad', 'the maths pad');

/* THE ONE PREDICATE. A second `subject === 'math'` test anywhere is a second
   place for the two helpers to disagree about which worksheet this is — and
   the failure is a student offered both boxes, or neither. */
const mathTests = html.match(/subject === 'math'/g) || [];
ok('“is this maths” is decided in exactly ONE place',
   mathTests.length === 1 && /function mathWorksheet\(\) \{ return wsMeta\.subject === 'math'; \}/.test(html),
   'found ' + mathTests.length + ' subject tests');
ok('…and every door asks THAT function',
   /if \(mathWorksheet\(\)\) return 'maths';/.test(html) &&      // the keyword check standing down
   /function mthAllowed\(\) \{ return mathWorksheet\(\); \}/.test(mthSrc) &&
   /var maths = mathWorksheet\(\);[\s\S]{0,200}?qline\.className = maths \? 'hintMathLine'/.test(html) &&   // the hints line
   /var mathsHere = mathWorksheet\(\);/.test(html) &&                        // the live card's switch
   /if \(maths\) toggleMthPref\(\); else toggleKwQuizPref\(\);/.test(html));

/* THE WIRING. Both hooks are one line each and neither is reachable from
   the harness that runs the pad, so a hook quietly deleted is a feature
   that simply never appears — with nothing anywhere to say so. */
ok('the hint hook raises the working line off the hint that just landed', /mthAfterHint\(h, epoch\);/.test(html),
   'a hint on a maths worksheet with no working line under it is the keyword check removed and nothing put in its place');
const mthLive = html.indexOf('mthAfterLive(generation, spokenQuestion, spoken)');
ok('the live hook raises it AFTER the spoken reply is on its way, never before it',
   mthLive > html.indexOf('var sent = liveFlush(true);') &&
   mthLive > html.indexOf("content: 'I could not read that clearly."),
   'a box that delayed the tutor\'s answer would be a box that made the tutor slow');

/* THE CEILING, in all three places it has to hold. */
ok('a drawn model sits on the "How to do it" rung and nowhere else',
   /var MTH_MODEL_RUNG = 'method';/.test(mthSrc) &&
   /rungsAllowed\(wsMeta\.guidance\)\.some\(function \(r\) \{ return r\.key === MTH_MODEL_RUNG; \}\)/.test(mthSrc));
ok('…and the refusal is in the HANDLER, not only on the button',
   /if \(!mthModelAllowed\(\)\) \{ toast\(mthModelLockedNote\(\), 7000\); return null; \}/.test(mthSrc),
   'a hidden button is never the lock');
ok('the model prompt carries the ceiling into the DRAWING',
   /mthModelCeilingRule\(\)/.test(mthSrc) && /Every segment the question asks for must read "\?"/.test(mthSrc));
ok('the step check is grounded as a hint, with the key, the method rule and the ceiling beside it',
   /system: MTH_WORK_SYS \+ aiGrounding\('hint', \{ q: mthPad\.question \|\| text \}\) \+\s*\n\s*keyRuleBlock\(mthPad\.question\) \+ tutorMethodRule\(\) \+ buddyCeilingRule\(\)/.test(mthSrc),
   'the marking standards are for a mark; this is the next step');
/* The working line is gated on the SUBJECT and on nothing else. Every door
   into it asks `mthAllowed()`, which is `mathWorksheet()` — so no rung of
   the ladder can take away the one tool a maths student has. */
const mthWorkDoors = ['mthShow', 'mthAfterHint', 'mthAfterLive'].map(name => {
  const at = mthSrc.indexOf('function ' + name + '(');
  return at === -1 ? '' : mthSrc.slice(at, mthSrc.indexOf('\n}', at));
});
ok('the working line is offered at EVERY help level',
   mthWorkDoors.every(body => body && /mthAllowed\(\)/.test(body) && !/rungsAllowed|mthModelAllowed|mthAnswerAllowed/.test(body)),
   'asking a student to attempt the next step tells them nothing at all, so no rung may forbid it');

/* THE BOX. Same rules as the keyword check it stands in for. */
ok('the pad paints model output as TEXT, never as markup',
   !/\.innerHTML\s*=/.test(mthSrc) && /ask\.textContent = mthPad\.ask;/.test(mthSrc));
ok('it is a floating card with no backdrop, and it never prints',
   /#mthPad \{\s*\n\s*position: fixed;/.test(html) && /@media print \{ #mthPad \{ display: none !important; \} \}/.test(html));
ok('a new worksheet closes it, and so does Escape',
   /wsEpoch\+\+;\n\s*kwQuizClose\(\);[^\n]*\n\s*mthClose\(\);/.test(html) &&
   /if \(e\.key === 'Escape'\) \{\n\s*kwQuizClose\(\);\n\s*mthClose\(\);/.test(html));
ok('a busy hint is tracked OFF the hint object, which is saved into the body',
   /var mthBusyHints = \{\};/.test(mthSrc) && !/h\.modelBusy/.test(html));
ok('the subtitle bar is lifted clear of WHICHEVER box is open',
   /function floatBoxLayout\(\)/.test(html) && /kwQuiz\.open && kq[\s\S]{0,120}mthPad\.open && mp/.test(html) &&
   !/kwQuizLayout/.test(html),
   'a maths student reading their subtitles under their own working line is the layout knowing about one box');

/* A PLACED MODEL IS ORDINARY INK. A new annotation type has to be taught to
   both renderers, the bounds, the hit test, the eraser, the resize handles
   and the print path, and the one that gets missed is silent. */
const mthTypes = (mthSrc.match(/type: '([a-z]+)'/g) || []).map(t => t.slice(7, -1));
ok('a placed model is built from types both renderers already know',
   mthTypes.length > 0 && mthTypes.every(t => ['rect', 'text', 'line'].indexOf(t) !== -1),
   'found ' + JSON.stringify([...new Set(mthTypes)]));
ok('…in ONE undo step, so one Ctrl+Z takes the whole model back off',
   /pushUndo\(\);\n\s*var made = \[\];/.test(mthSrc));
ok('placing is a one-shot mode that hands the tool back',
   /setTool\(mthPad\.prevTool && mthPad\.prevTool !== 'model' \? mthPad\.prevTool : 'pen'\);/.test(html),
   'a student left in a mode they never chose is a student whose pen has stopped working');

/* ONE LAYOUT. The pad grows its segments with flexbox on `units` and the
   page places them from the same number, so the two drawings are the same
   drawing — and a model a student is shown is the model they are given. */
ok('the pad and the page both grow a segment on its own `units`',
   /seg\.style\.flexGrow = String\(s\.units\);/.test(mthSrc) &&
   /round2\(barW \* s\.units \/ total\)/.test(mthSrc));

/* Both ceiling rules go into the SYSTEM prompt, beside the grounding. A
   hard constraint carried in the user message is one the next question can
   talk over, and the two call sites drifting apart is exactly how the chat
   ends up locked and the marking wide open. */
const markCall = html.slice(html.indexOf('var raw = await window.askGemini(markPrompt'), html.indexOf('var raw = await window.askGemini(markPrompt') + 1400);
/* 🔑 v1.76.0: the key-first rule sits between MARK_SYS and the blank rule,
   so the blank rule (read last) still wins for a question nobody answered. */
ok('the marking sends its blank rule in the SYSTEM prompt', /system:\s*MARK_SYS \+ markKeyFirstRule\(\) \+ markBlankRule\(\)/.test(markCall),
   markCall.replace(/\s+/g, ' ').slice(0, 240));
const chatCall = html.slice(html.indexOf('var out = await window.askGemini('), html.indexOf('var out = await window.askGemini(') + 700);
ok('the chat sends its ceiling rule in the SYSTEM prompt', /system:\s*CHAT_SYS \+ buddyCeilingRule\(\)/.test(chatCall),
   chatCall.replace(/\s+/g, ' ').slice(0, 240));

/* The model and its thinking floor move together: a level the model does
   not know is a 400 on every AI call in the app — not a worse answer, no
   answer at all. */
ok('the Gemini model is named once, as a constant', /const AI_MODEL = "gemini-4-neon"/.test(html) && /const AI_LIVE_MODEL = "gemini-[\d.]+-flash"/.test(html));
ok('the thinking floor is a named constant beside it', /const AI_THINK_MIN = "(low|medium|high)"/.test(html));
ok('the floor is one Gemini 4 Neon accepts', !/AI_THINK_MIN = "minimal"/.test(html),
   '3.7 and every model since dropped "minimal" — sending it is 400 INVALID_ARGUMENT on every call');

/* No key may ever live in this file: it is served to every student's
   browser and it is in the repository history for good. */
ok('there is no OpenAI-style key in the file', !/\bsk-[A-Za-z0-9_-]{16,}/.test(html));

/* CSS that fails silently. A single-class .tnWide loses to `.modalCard`'s
   own max-width, which is declared later in the sheet — the window comes
   out 520px wide and nothing anywhere says why. */
ok('the wide window rule carries BOTH classes', /\.modalCard\.tnWide\s*\{/.test(html));
ok('the list screens are blocks when they are on, not flex containers',
   /#homeView\.on,\s*#mistakeView\.on\s*\{\s*display:\s*block/.test(html));

/* The picker's value is cleared BEFORE the file is used, or the same PDF
   picked twice fires no change event and the second try does nothing. */
const fileInput = html.slice(html.indexOf("$('fileInput').addEventListener"), html.indexOf("$('fileInput').addEventListener") + 600);
ok('the file picker is cleared before the PDF is used',
   fileInput.indexOf('e.target.value') < fileInput.indexOf('handleUpload'), fileInput.replace(/\s+/g, ' '));

/* crossOrigin has to be set BEFORE src or it does nothing, and the crop
   then dies on a SecurityError when it is SAVED rather than when it is
   opened. */
const crop = html.slice(html.indexOf('function openCrop'), html.indexOf('function openCrop') + 1200);
ok('the crop picture gets crossOrigin before its src',
   crop.indexOf('crossOrigin') < crop.indexOf('img.src'), crop.replace(/\s+/g, ' ').slice(0, 300));

/* The notebook is LIVE. A one-shot read looks exactly like a live one until
   the day a rule is typed in Ans Key mid-lesson, and then this app is
   quietly answering against yesterday's notebook. */
ok('the notes are read with a live listener, not a one-shot get',
   /notesCollRef\(owner\)\.onSnapshot\(/.test(html));
ok('the style profile is watched too', /styleDocRef\(owner\)\.onSnapshot\(/.test(html));
ok('the listeners come down on every account change', /stopTeachingNotes\(\);/.test(html) &&
   /onAuthStateChanged/.test(html));
ok('taking them down RELEASES anyone waiting on the first snapshot',
   /_notesPending = \[\];[\s\S]{0,120}waiting\.forEach/.test(html),
   'a waiter holding a promise whose listener has just gone is never answered, and the hint never arrives');

/* `topics` is the Learning Portal's syllabus list. A note written here must
   go in as a general note there, not as one tagged with topics that app has
   never heard of. */
const note = html.slice(html.indexOf('async function quickNoteSave'), html.indexOf('async function quickNoteSave') + 1400);
ok('a note written here leaves `topics` empty for the Portal', /topics:\s*\[\]/.test(note));
ok('…and says which app it came from', /source:\s*'tutor'/.test(note));

/* ---- 🔑 The key reaches all three things that talk to the student ----
   The hint, the chat and the marking each build their own system prompt,
   and a key that reaches two of them is a buddy that marks against the
   paper and hints against a guess — with nothing on screen to say which. */
const hintCall = html.slice(html.indexOf('var raw = await window.askGemini(lines.join'),
                            html.indexOf('var raw = await window.askGemini(lines.join') + 700);
ok('the hint prompt carries the answer key', /aiGrounding\('hint', \{ q: q \}\)\s*\+\s*keyRuleBlock\(\)/.test(hintCall),
   hintCall.replace(/\s+/g, ' ').slice(0, 240));
ok('the marking prompt carries the answer key', /aiGrounding\('mark'\)\s*\+\s*keyRuleBlock\(\)/.test(markCall),
   markCall.replace(/\s+/g, ' ').slice(0, 260));
ok('the chat carries it too, behind the ceiling rule',
   /buddyCeilingRule\(\)\s*\+\s*aiGrounding\('teach', \{ q: text \}\)\s*\+\s*keyRuleBlock\(text\)/.test(chatCall),
   chatCall.replace(/\s+/g, ' ').slice(0, 260));
ok('the corrections document is watched beside the profile, and comes down with it',
   /_cerStyleUnsub = cerStyleDocRef\(owner\)\.onSnapshot\(/.test(html) &&
   /\[_notesUnsub, _styleUnsub, _cerStyleUnsub\]\.forEach/.test(html) &&
   /cerStyle = null;\n\}/.test(html.slice(html.indexOf('function stopTeachingNotes'), html.indexOf('function stopTeachingNotes') + 400)));
ok('the note budgets are pots, not a slice',
   !/function notesJoinField\(rel, field, cap\) \{\n  var s = rel\.map/.test(html) && /function notesFairShare\(/.test(html),
   chatCall.replace(/\s+/g, ' ').slice(0, 260));

/* THE KEY IS NOT THE STUDENT'S WORK. Marking the pages at the back of the
   paper puts the paper's own answers into the score as questions they "got
   right", and into the mistake book with a picture of the key beside them. */
const runMark = html.slice(html.indexOf('async function runMarking('), html.indexOf('function markTally() {'));
ok('marking runs over the student\'s pages after answer-key readiness',
   /work = studentPages\(\)/.test(runMark) && runMark.indexOf('work = studentPages()') > runMark.indexOf('keyEnsureReady()'),
   runMark.replace(/\s+/g, ' ').slice(0, 260));
/* ⚡ v1.73.0: a page is read on its own, so its picture and its page
   number are ONE call's two arguments — there is no list of pictures that
   a page which would not render could shift every later number along. */
ok('…and the picture travels with its OWN page number, one page a call',
   /markBatchAsk\(\[\{ mimeType: 'image\/jpeg', data: pic\.data \}\], \[num\], order\.length, carry,/.test(runMark),
   runMark.replace(/\s+/g, ' ').slice(0, 400));
ok('…and the order the paper is put back together in is the student\'s pages, after the key',
   /var order = work\.map\(function \(p\) \{ return p\.num; \}\);/.test(runMark) &&
   runMark.indexOf('var order = work.map') > runMark.indexOf('var work = studentPages()'));

/* The key is remembered with the worksheet, or every reopen reads the
   marking scheme again — which costs an AI call a page and makes the pages
   reappear in the viewer meanwhile. */
const body = html.slice(html.indexOf('function worksheetBody'), html.indexOf('function worksheetBody') + 1300);
ok('the key is saved with the worksheet', /key:\s*\{\s*pages: wsKey\.pages/.test(body),
   body.replace(/\s+/g, ' ').slice(0, 300));

/* A worksheet the teacher set shares ONE PDF with the whole class, so a
   student tidying up their own copy must not delete the file every other
   student is reading. */
const del = between('async function deleteWorksheet', '/* ---- Uploading ---- */',
                    'the worksheet delete');
ok('deleting a copy never deletes the class\'s shared PDF',
   /w\.storagePath && !w\.sharedPdf/.test(del), del.replace(/\s+/g, ' ').slice(0, 300));

/* …AND NEITHER DOES DELETING THE TEACHER'S OWN COPY (v1.23.1). The
   teacher's original is the one the file BELONGS to and it never carries
   `sharedPdf`, so before this the teacher tidying up after setting a
   worksheet deleted the one PDF every student's copy read — the assignment
   stayed on every home screen and every Start / Carry on came back
   "Object 'tutor-worksheets/…pdf' does not exist". */
const delFull = html.slice(html.indexOf('async function deleteWorksheet'),
                           html.indexOf('/* ---- Uploading ---- */'));
ok('deleting the TEACHER\'s copy asks whether the class reads it first',
   /var classReads = await worksheetReadByClass\(w\);/.test(delFull) &&
   delFull.indexOf('worksheetReadByClass') < delFull.indexOf('storage.ref(w.storagePath).delete()'),
   'the class check has to come before the file goes');
ok('…and keeps the PDF and the key file when it does',
   /w\.storagePath && !w\.sharedPdf && !classReads/.test(delFull) &&
   /w\.keyPath && !w\.sharedPdf && !classReads/.test(delFull));
const readByClass = html.slice(html.indexOf('async function worksheetReadByClass'),
                               html.indexOf('async function deleteWorksheet'));
ok('the answer is read LIVE off the assignment, not only off `pushed`',
   /db\.collection\(ASSIGN_COLLECTION\)\.doc\(w\.id\)\.get\(\)/.test(readByClass) &&
   /return a\.exists;/.test(readByClass),
   '`pushed` is cleared by Take off the list, and the copies started before that still read the file');
ok('…and a read that FAILS keeps the file',
   /catch \(e\) \{[\s\S]{0,200}return true;[\s\S]{0,20}\}/.test(readByClass));
ok('a student\'s copy never asks — it is never theirs to delete',
   /if \(w\.sharedPdf\) return true;/.test(readByClass));

/* A set worksheet whose file has gone must not leave a copy behind that can
   never be opened: the file is checked BEFORE the copy is written. */
const startA = html.slice(html.indexOf('async function startAssignmentNow'),
                          html.indexOf('async function pushWorksheet'));
ok('Start it checks the PDF exists before a copy is written',
   /getDownloadURL\(\)/.test(startA) &&
   startA.indexOf('getDownloadURL()') < startA.indexOf('paperCreate(db.collection(COLLECTION).doc(docId)'),
   'the check has to come before the write');
ok('…and a missing file is said in words, naming the teacher',
   /pdfMissingError\(e\)[\s\S]{0,400}setterName\(\)[\s\S]{0,200}return;/.test(startA));

/* "Object … does not exist" is true and no use to a child. */
const openFail = html.slice(html.indexOf('function openFailureText'), html.indexOf('function openFailureText') + 900);
ok('a missing PDF on a set worksheet is explained, and the work is said to be kept',
   /pdfMissingError\(e\)/.test(openFail) && /sharedPdf \|\| w\.assignmentId/.test(openFail) &&
   /Your work on this copy is kept/.test(openFail));
ok('…and any other failure is said in plain words, never in the browser\'s own',
   /return 'That worksheet could not be opened\. ' \+ plainWhy\(e\);/.test(openFail) && !/\+ msg/.test(openFail));
ok('openWorksheet reports through it', /toast\(openFailureText\(e, w\)/.test(html));

/* The teacher is told which set worksheets have lost their file — and only
   the teacher, because a student's device may not be allowed to read
   metadata at all. */
const chk = html.slice(html.indexOf('function checkAssignmentPdfs'), html.indexOf('function chipNode'));
ok('the set-worksheet file check is the teacher\'s only',
   /if \(!isAdmin\(currentUser\) \|\| !assignments\.length\) return;/.test(chk));
ok('…asks Storage once per assignment per sitting',
   /a\.pdfChecked = true/.test(chk) && /getMetadata\(\)/.test(chk));
ok('…flags only a file that is GONE, never a refused read',
   /if \(pdfMissingError\(e\)\) \{ a\.pdfMissing = true;/.test(chk));
ok('…and the card says so and disables Start',
   /a\.pdfMissing[\s\S]{0,200}assignWarn/.test(html) && /go\.disabled = !!a\.pdfMissing;/.test(html));

/* Setting work for the class writes to a collection every student reads, so
   hiding the button is not the lock. */
ok('only the teacher can set a worksheet, checked in the handler',
   /async function pushWorksheet\([^)]*\) \{[\s\S]{0,900}if \(!isAdmin\(currentUser\)\) return \{ ok: false/.test(html),
   'pushWorksheet does not re-check isAdmin');
/* 📌 A QUIET PUSH MUST STILL REPORT. `opts.quiet` is what lets a whole
   shelf be set in one press without ten toasts, and the one way it could
   go wrong is by swallowing the refusal as well as the noise — so every
   exit hands an outcome back, and the batch is what names it. */
ok('…and a quiet push still hands its refusal back',
   /var say = function \(msg, ms\) \{ if \(!opts\.quiet\) toast\(msg, ms\); \};/.test(pushSrc) &&
   /return \{\n?\s*ok: false,\n?\s*denied: denied,/.test(pushSrc),
   'a quiet pushWorksheet must still return why it refused');
/* A write that landed on a paper with no level or subject put it on NOBODY's
   shelf. Counting that as a success is how a teacher is told nine papers
   went out when no child can see one of them. */
ok('a paper set onto nobody\'s shelf is reported as a refusal, not a success',
   /reason: 'it has no ' \+ tagsMissing\(w, ' or '\) \+ ', so it is on nobody\u2019s shelf'/.test(pushSrc) &&
   S.tagsMissing({}, ' or ') === 'level or subject' && S.tagsMissing({ level: 'P5' }, ' or ') === 'subject');
ok('…and in the dialog that opens it',
   /function openPushModal\([^)]*\) \{[\s\S]{0,80}if \(!isAdmin\(currentUser\)\) return;/.test(html));

/* ---- 🎙️ One transcription door, and one model ---- */
/* Named once in CODE. The comment above it names it too, which is the
   point of the comment, so only assignments are counted. */
ok('the speech model is a constant, assigned exactly once',
   (html.match(/=\s*"gemini-3\.5-transcribe"/g) || []).length === 1,
   'found ' + (html.match(/=\s*"gemini-3\.5-transcribe"/g) || []).length + ' assignments');
ok('there is a transcription door on window', /window\.transcribeAudio\s*=/.test(html));
/* THE FALLBACK IS THE POINT. A model id gets renamed under us, and an id
   this project cannot reach is a 400 on every recording — which reads as
   "the mic is broken" rather than "that id is out of date". */
const door = html.slice(html.indexOf('window.transcribeAudio ='),
                        html.indexOf('window.transcribeAudio =') + 1400);
ok('…with the ordinary model behind it', /if \(!geminiLiveModel\)/.test(door) && /runTranscribe\(geminiLiveModel/.test(door),
   door.replace(/\s+/g, ' ').slice(0, 300));
ok('…and a refusal is remembered rather than paid for on every recording',
   /_transcribeDownUntil = Date\.now\(\) \+ AI_TRANSCRIBE_DOWN_MS/.test(door),
   door.replace(/\s+/g, ' ').slice(0, 300));
/* No thinkingConfig on a speech model: a level a model does not know is a
   400, not a worse answer, and transcription is reading rather than
   reasoning. */
ok('the transcription call sends no thinking level',
   !/thinking/i.test(html.slice(html.indexOf('async function runTranscribe'),
                                html.indexOf('async function runTranscribe') + 400)));
/* A mic that is not going to work is not drawn: a button that silently does
   nothing is worse than no button. */
ok('the speak tool is in the toolbar, hidden until it is known to work',
   /data-tool="speak" id="speakToolBtn" hidden/.test(html));
ok('…and both mics are painted from one function',
   /function renderMicBtns/.test(html) && /speakToolBtn/.test(html) && /chatMicBtn/.test(html));



/* =====================================================================
   HOW BIG THE MARK IS
   One control for two numbers. Every way it goes wrong is quiet: the wrong
   number shown against the selection, the pen reset by a trip through the
   text tool, a highlighter tripled every time it is touched.
   ===================================================================== */
section('The size control');

S.tool = 'pen'; S.selectedId = null; S.editingId = null; S.annotations = [];
eq('a drawing tool sizes a STROKE', S.annSizeKind(), 'stroke');
S.tool = 'text';
eq('the 🅣 sizes a FONT', S.annSizeKind(), 'font');
S.tool = 'speak';
eq('…and so does the 🎤, because it writes a text box too', S.annSizeKind(), 'font');

/* THE TWO NUMBERS ARE REMEMBERED APART. Sharing one is a pen that comes back
   from the text tool 16px thick, which reads as the app forgetting. */
S.tool = 'pen'; S.strokeW = 3; S.fontSize = 16;
S.setAnnSize(9);
eq('setting the size with a pen in hand moves the pen', S.strokeW, 9);
eq('…and leaves the text size alone', S.fontSize, 16);
S.tool = 'text';
S.setAnnSize(28);
eq('setting it with the 🅣 in hand moves the text size', S.fontSize, 28);
eq('…and leaves the pen alone', S.strokeW, 9);
S.tool = 'pen';
eq('so going pen → text → pen finds the pen where it was left', S.annSizeValue(), 9);

/* IT DESCRIBES THE SELECTION FIRST. A control that only ever described the
   pen would leave a student redrawing something to resize it. */
S.annotations = [{ id: 'a1', type: 'text', page: 1, fontSize: 40, h: 60 },
                 { id: 'a2', type: 'pen', page: 1, width: 5 },
                 { id: 'a3', type: 'highlight', page: 1, width: 27 }];
S.selectedId = 'a1';
eq('a selected text box shows ITS size, not the pen', S.annSizeKind(), 'font');
eq('…and its own number', S.annSizeValue(), 40);
S.selectedId = 'a2';
eq('a selected stroke shows its own width', S.annSizeValue(), 5);

/* A HIGHLIGHTER'S WIDTH IS DERIVED, so the control shows the PEN number it
   was derived from. Showing 27 and then setting it back to 3 would silently
   triple it — and doing that twice would take it to 81. */
S.selectedId = 'a3'; S.strokeW = 9;
eq('a selected highlighter shows the pen number behind it', S.annSizeValue(), 9);
S.setAnnSize(4);
eq('…and setting 4 gives it the highlighter width for 4', S.annotations[2].width, 12);
S.setAnnSize(9);
eq('…and 9 gives 27, not 81', S.annotations[2].width, 27);

/* A BOX BEING TYPED IN IS NOT SOMETHING TO RESIZE out from under the caret. */
S.selectedId = 'a1'; S.editingId = 'a1'; S.tool = 'pen';
eq('the box being typed in is not the control\'s target', S.annSizeTarget(), null);
eq('…so the control falls back to the tool in hand', S.annSizeKind(), 'stroke');
S.editingId = null;

/* THE CLAMP. A typed box can hold anything at all. */
S.selectedId = null; S.tool = 'pen';
S.setAnnSize(999);   eq('a pen size past the top clamps', S.strokeW, S.ANN_SIZE_KINDS.stroke.max);
S.setAnnSize(0);     eq('…and below the bottom', S.strokeW, S.ANN_SIZE_KINDS.stroke.min);
S.setAnnSize(-40);   eq('a negative size never gets through', S.strokeW, S.ANN_SIZE_KINDS.stroke.min);
S.strokeW = 7;
S.setAnnSize('abc'); eq('nonsense leaves the size where it was', S.strokeW, 7);
S.setAnnSize(4.6);   eq('a fraction rounds rather than drawing at 4.6', S.strokeW, 5);
S.tool = 'text';
S.setAnnSize(4);     eq('a font clamps to its OWN floor, not the pen\'s', S.fontSize, S.ANN_SIZE_KINDS.font.min);
ok('a font may be bigger than any pen', S.ANN_SIZE_KINDS.font.max > S.ANN_SIZE_KINDS.stroke.max);

/* A TEXT BOX GROWS WITH ITS SIZE. A size put up on a box that does not grow
   clips the answer the marking then never sees. */
S.tool = 'select'; S.selectedId = 'a1'; S.annotations[0].fontSize = 12; S.annotations[0].h = 21;
S.setAnnSize(48);
ok('a text box grows when its size does', S.annotations[0].h >= 48 * 1.8,
   'h is ' + S.annotations[0].h);

ok('the highlighter draws through the ONE width function',
   /a\.width = highlightWidthFor\(strokeW\)/.test(html));
ok('the slider is gone and the arrows and the box are there',
   !/id="strokeRange"/.test(html) &&
   /id="sizeDown"/.test(html) && /id="sizeUp"/.test(html) &&
   /id="sizeInput"[^>]*type="number"|type="number" id="sizeInput"/.test(html));
ok('…and the control says which size it is changing',
   /id="sizeLabel"/.test(html) && /label\.textContent = k\.label/.test(html));
/* Sync from the ONE repaint every selection change already goes through:
   hooking the dozen places that set `selectedId` is how one gets missed and
   the control goes stale on exactly one route. */
ok('the control is repainted from renderAllOverlays, not per call site',
   /function renderAllOverlays\(\) \{ pages\.forEach\(renderOverlay\); syncSizeCtl\(\); \}/.test(html));
ok('…and from setTool, because the meaning changes with the tool',
   /renderMicBtns\(\);\s*\n\s*syncSizeCtl\(\);/.test(html));
/* Writing the value back mid-keystroke is what turns "24" into "2". */
ok('the box is never written to while it is being typed in',
   /document\.activeElement !== input/.test(html));

/* =====================================================================
   AUTO-SAVE
   The work on the page IS the lesson, and every failure here is a student
   who did the work and has nothing to show for it.
   ===================================================================== */
section('Auto-save');

/* =====================================================================
   🐛 THE SAVE CALLED A FUNCTION THAT DOES NOT EXIST — v1.43.0
   ---------------------------------------------------------------------
   `performSave`'s first statement was `syncTextEditValue()`. The function
   in this file is `syncActiveTextEditValue`; the other name has never
   existed. So EVERY save threw a ReferenceError on its very first line —
   the auto-save timer, the flush on the way out of the tab, and the Save
   button alike — and nothing was written for forty-eight versions. No ink,
   no marking, no hints, no score.

   IT WAS SILENT BECAUSE NOBODY HELD THE PROMISE. `performSave` is async,
   so the throw was a rejected promise, and the timer, `flushSave` and the
   button all call it without awaiting: an unhandled rejection is a line in
   a console no student opens, and the button simply sat on "Save".

   THE CENSUS BELOW IS WHAT WOULD HAVE CAUGHT IT, and it is the half worth
   keeping. Every one of the old pins passed the whole time, because each
   of them asked what the source SAYS rather than whether the names it says
   resolve. So: every function the save path calls must be DEFINED in this
   file. A regex that reads the text cannot see a name that is not there;
   this can.
   ===================================================================== */
section('The save actually resolves');

/* Definitions, read out of the page's own script blocks rather than out of
   a slice: a function the save calls may be declared anywhere in the file. */
const SCRIPTS = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const DEFINED = new Set();
for (const js of SCRIPTS) {
  for (const m of js.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g)) DEFINED.add(m[1]);
  for (const m of js.matchAll(/\b(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=/g)) DEFINED.add(m[1]);
  for (const m of js.matchAll(/\bwindow\.([A-Za-z_$][\w$]*)\s*=/g)) DEFINED.add(m[1]);
}

/* What the browser and the two libraries bring. Anything NOT here and not
   defined above is this app's own name — and if the save calls it, it has
   to exist. Keep this list short: a name added to it to make a red tick go
   away is the guard being switched off. */
const BROWSER = new Set([
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame',
  'cancelAnimationFrame', 'parseInt', 'parseFloat', 'isFinite', 'isNaN', 'String', 'Number',
  'Boolean', 'Array', 'Object', 'JSON', 'Math', 'Date', 'Promise', 'Error', 'RegExp', 'Map',
  'Set', 'fetch', 'alert', 'confirm', 'prompt', 'encodeURIComponent', 'decodeURIComponent',
  'btoa', 'atob', 'matchMedia', 'getComputedStyle', 'structuredClone', 'queueMicrotask',
  'function', 'return', 'if', 'for', 'while', 'switch', 'catch', 'typeof', 'new', 'await',
  'else', 'do', 'try'
]);

/* The whole save path, in the file's own words. If a name appears here and
   nowhere else in the app, the save dies on it. */
const SAVE_PATH = [
  html.slice(html.indexOf('async function performSave('), html.indexOf('/* ================= AUTO-SAVE =================')),
  between('function scheduleAutoSave() {', 'function setSaveState(', 'scheduleAutoSave'),
  between('function flushSave() {', "window.addEventListener('pagehide'", 'flushSave'),
  between('function saveCrashed(e) {', '/* ================= AUTO-SAVE', 'saveCrashed')
].join('\n');

function bareCalls(src) {
  // strip comments and strings, so prose and message text are not read as calls
  let t = src.replace(/\/\*[\s\S]*?\*\//g, ' ')
             .replace(/(^|[^:\\])\/\/[^\n]*/gm, (m, a) => a)
             .replace(/'(?:\\.|[^'\\])*'/g, "''")
             .replace(/"(?:\\.|[^"\\])*"/g, '""')
             .replace(/`(?:\\.|[^`\\])*`/g, '``');
  const out = new Set();
  for (const m of t.matchAll(/(^|[^\w$.])([A-Za-z_$][\w$]*)\s*\(/g)) out.add(m[2]);
  return [...out];
}

const unresolved = bareCalls(SAVE_PATH).filter(n => !DEFINED.has(n) && !BROWSER.has(n));
ok('every function the save path calls really exists',
   unresolved.length === 0,
   unresolved.length
     ? 'the save dies on its first call to: ' + unresolved.join(', ')
     : '');

/* ---------------------------------------------------------------------
   …AND THE SAME CENSUS OVER THE TWO PATHS v1.46.0 FOUND IT ON.

   The save was not the only place a name was lost in a branch squash, and
   the other two were worse to meet:

     • `bindTextEditNode`, called from `annNode`. The FIRST tap of the 🅣
       tool threw inside `renderOverlay`, so the box was never drawn and
       never focused — and because `editingId` stays set, every later
       rebuild threw too. The report was "the text box does not work".
     • `renderStylusBtn`, called at the TOP LEVEL of the wiring tail. A
       throw there kills every line BELOW it: the one-letter tool
       shortcuts, Ctrl+Z, Ctrl+S, Escape, the `beforeunload` save and the
       eight opening render calls. The app still painted, because the auth
       callback re-runs the renders — which is exactly why nobody saw it.

   So the census covers the wiring and the text-edit path as well. **The
   wiring is the whole block, handler bodies included**: a handler that
   calls a name that is not there is a button that throws when it is
   pressed, which is this same fault wearing a different hat. -------- */

const TEXT_EDIT = [
  between('function renderOverlay(p) {', '\nfunction drawAnnsOnCtx(', 'the overlay and its nodes'),
  between('function syncActiveTextEditValue() {', '\nvar ANN_CARET_PROBE', 'the live editor'),
  between('function startTextBox(p, pt) {', '\nfunction textBoxWidth(', 'startTextBox')
].join('\n');

const WIRING = SCRIPTS[0].slice(SCRIPTS[0].indexOf('/* ================= Wiring ================= */'));

for (const [what, src, cost] of [
  ['the 🅣 text box', TEXT_EDIT, 'the first tap throws inside renderOverlay and no box is ever drawn'],
  ['the wiring', WIRING, 'a throw at the top level takes every line below it — the shortcuts, Ctrl+Z, the beforeunload save and the opening renders']
]) {
  const gone = bareCalls(src).filter(n => !DEFINED.has(n) && !BROWSER.has(n));
  ok('every function ' + what + ' calls really exists', gone.length === 0,
     gone.length ? 'missing: ' + gone.join(', ') + ' — ' + cost : '');
}

/* THE THREE THAT WERE GONE, named, so a squash cannot drop one quietly. */
ok('…and the three names v1.46.0 put back are still here',
   DEFINED.has('bindTextEditNode') && DEFINED.has('renderStylusBtn') && DEFINED.has('setStylusOnly'),
   'bindTextEditNode binds the box being typed in; renderStylusBtn paints ✍️');

/* ONE navigation engine. A second copy of it — v1.12.0's own
   `attachTouchNavigation`, superseded by `navBind` and left standing until
   v1.46.0 — binds the SAME `#viewerArea` and drives the SAME global `nav`,
   and the stale one called a `commitDrawing` that no longer exists. */
ok('…and there is ONE touch navigation engine, not two',
   !/function attachTouchNavigation\b/.test(html) &&
   (html.match(/function navBind\(/g) || []).length === 1,
   'navBind is the one place a gesture is decided — see ✍️ THE STYLUS, THE PALM AND THE FINGERS');

/* ONE ✍️ button and ONE thing listening to it. `document.getElementById`
   hands back the FIRST match, so a duplicate id is dead markup nobody can
   find — but `$('stylusBtn')` resolves to that same element for BOTH
   wirings, so a toggle bound twice runs twice and lands where it started. */
ok('…and ONE ✍️ button, wired once',
   (html.match(/id="stylusBtn"/g) || []).length === 1 &&
   (html.match(/\$\('stylusBtn'\)\.addEventListener/g) || []).length === 1,
   'two handlers on one button toggle pencil-only mode twice and change nothing');

/* IT SHIPS VISIBLE AND IS HIDDEN BY THE PAINTER, never the other way
   round. Pencil-only mode is ON by default, so a painter that failed
   leaving the button hidden is a touchscreen nobody can draw on with a
   finger and no control anywhere to say so. */
ok('…and ✍️ ships visible, so a painter that fails is one spare button',
   !/id="stylusBtn"[^>]*\bhidden\b/.test(html) && /b\.hidden = !touchy;/.test(html),
   'renderStylusBtn is what hides it on a machine with no touchscreen');

/* THE ONE THAT WAS WRONG, named, so a rename cannot put it back quietly. */
ok('…and the box being typed in is read by its real name',
   DEFINED.has('syncActiveTextEditValue') && !DEFINED.has('syncTextEditValue') &&
   /syncActiveTextEditValue\(\);/.test(SAVE_PATH),
   'the words a child is still typing reach the save through this and nothing else');
ok('…and it is still the non-destructive half, never the full commit',
   !/^\s*commitActiveTextEdit\(\);/m.test(
     html.slice(html.indexOf('async function performSave('), html.indexOf('await sendSave('))),
   'the save runs on a timer armed the moment a box is made — committing here closes it under a child still typing');

/* READING THAT BOX MUST NEVER COST THE SAVE. It is ONE annotation; the
   worksheet is the whole lesson — and for forty-eight versions it cost all
   of it. Its own try/catch is what makes that impossible. */
const SYNC_ARM = between('try {\n    syncActiveTextEditValue();', 'try {\n    job = saveJobNow();', 'the wrapped sync');
ok('a read of the open box that throws costs the box and never the save',
   /catch \(e\) \{[\s\S]{0,200}console\.error/.test(SYNC_ARM));

/* NOTHING THAT CALLS THE SAVE MAY DROP ITS FAILURE ON THE FLOOR. */
ok('the auto-save timer catches',
   /performSave\(true\)\.catch\(saveCrashed\);\s*\}, autoSaveWait\(\)\);/.test(html));
ok('…the flush on the way out of the tab catches',
   /localBackupWrite\(currentDocId\);[^\n]*\n\s*performSave\(true\)\.catch\(saveCrashed\);/.test(html));
ok('…and so does the Save button',
   /\$\('saveBtn'\)\.addEventListener\('click', function \(\) \{ performSave\(\)\.catch\(saveCrashed\); \}\);/.test(html));
ok('a save that THREW is reported exactly as a refused write is',
   /function saveCrashed\(e\) \{[\s\S]{0,400}saveFails\+\+;[\s\S]{0,300}localBackupWrite\(currentDocId\)[\s\S]{0,200}setSaveState\('failed'\)[\s\S]{0,200}scheduleAutoSave\(\);/.test(html),
   'to the student a throw and a refusal are the same thing — their work is not on the server');

/* AND THE CLAIM IS RELEASED WHATEVER HAPPENS. `savingNow` left true is a
   second way for this app to stop saving and say nothing: every later save
   returns false at the gate. */
ok('the one-write-at-a-time claim is released in a `finally`',
   /\} finally \{[\s\S]{0,400}savingNow = false;/.test(html));
ok('…and a toolbar that is not there cannot strand it',
   /var btn = \$\('saveBtn'\);\s*\n\s*(?:\/\/[^\n]*\n\s*)*if \(btn\) btn\.disabled = true;/.test(html) &&
   /if \(btn\) btn\.disabled = false;/.test(html));

/* THE STUDENT IS TOLD IT SAVES BY ITSELF. A child pressing Save every few
   minutes is a child who does not know it is already happening — and the
   word is in TWO places, the markup's first paint and `setSaveState`'s own
   repaint, so both are pinned: one of them alone is a button that says it
   on the first render and stops the moment anything is saved. */
ok('the button says it saves by itself from its first paint',
   /<button class="btn btnSm" id="saveBtn" title="Saves by itself as you work — tap to save now">Save<\/button>/.test(html));
ok('…and still says it every time it is repainted',
   /btn\.title = 'Saves by itself as you work — tap to save now';/.test(html) &&
   /btn\.title = 'Saved — it saves by itself as you work';/.test(html));

S.saveFails = 0;
eq('the ordinary wait is short', S.autoSaveDelay(), S.AUTOSAVE_DELAY);
S.saveFails = 1;
ok('a failure waits longer', S.autoSaveDelay() > S.AUTOSAVE_DELAY);
S.saveFails = 2;
ok('…and longer again', S.autoSaveDelay() > S.AUTOSAVE_DELAY * 2);
S.saveFails = 40;
eq('…but never past the ceiling, or a phone spends the lesson retrying',
   S.autoSaveDelay(), S.AUTOSAVE_MAX_DELAY);
ok('a failed save RE-ARMS the timer rather than giving up',
   /function saveRefused\(e, quiet\) \{[\s\S]{0,700}?scheduleAutoSave\(\);/.test(html) &&
   /\} finally \{[\s\S]{0,700}?if \(dirty\) scheduleAutoSave\(\);/.test(SAVE_PATH));
ok('…and keeps what it could not send on the device',
   /function saveRefused\(e, quiet\) \{[\s\S]{0,200}?localBackupWrite\(currentDocId\)[\s\S]{0,400}?scheduleAutoSave\(\);/.test(html) &&
   /else saveRefused\(e, quiet\);/.test(SAVE_PATH));
ok('a save that lands clears that copy',
   /dirty = false;[\s\S]{0,200}?localBackupClear\(job\.id\)/.test(html),
   'the paper that was SAVED, which need not be the one that is open by now');

/* BOTH EVENTS. Safari on iOS very often gives a swiped-away tab `pagehide`
   and nothing else; a desktop tab switched away gets `visibilitychange` long
   before it is closed. */
ok('the save is flushed on the way out, by both events',
   /visibilitychange[\s\S]{0,200}?flushSave/.test(html) &&
   /addEventListener\('pagehide', flushSave\)/.test(html));

/* ---- The copy on the device ---- */
store.clear();
S.docName = 'Fractions';
S.worksheetBody = () => JSON.stringify({ annotations: [{ id: 'x' }] });
S.localBackupWrite('doc1');
ok('a refused save leaves a copy on the device', store.size === 1);
S.localBackupClear('doc1');
eq('…and a save that lands takes it away', store.size, 0);

/* localStorage is a few megabytes for the WHOLE origin. A body past the cap
   is dropped rather than allowed to evict everything else in there. */
S.worksheetBody = () => 'x'.repeat(S.LOCAL_BACKUP_MAX + 1);
S.localBackupWrite('big');
eq('a body too big for localStorage is not written', store.size, 0);
S.worksheetBody = () => JSON.stringify({ annotations: [] });

/* IT IS OFFERED, NEVER APPLIED — and only when it is genuinely ahead of what
   the server holds. Quietly overwriting newer server work with whatever this
   browser was holding is a worse bug than the one it rescues. */
store.clear();
S.currentDocId = 'doc2';
var kept = { at: Date.now(), name: 'Fractions', body: '{}' };   // as v1.107 and before left it
store.set('polymath.tutor.unsaved:doc2', JSON.stringify(kept));
S.localBackupClear('doc2');
eq('a copy from an older version is not thrown away before it is offered', store.size, 1);
S.offerLocalBackup('doc2', kept.at + 60000);      // the server is NEWER
eq('a backup older than the server is dropped without asking',
   store.size, 0);

/* A timestamp arrives as a Firestore stamp, a Date, a number or nothing,
   depending on whether the document has been round-tripped yet. */
eq('a Firestore timestamp reads', S.stampOf({ toMillis: () => 1234 }), 1234);
eq('a seconds-only stamp reads', S.stampOf({ seconds: 2 }), 2000);
eq('a Date reads', S.stampOf(new Date(5000)), 5000);
eq('a number reads', S.stampOf(7), 7);
eq('nothing reads as 0, so the backup is OFFERED rather than assumed stale',
   S.stampOf(undefined), 0);

/* ---- One door from a saved body to the open worksheet ---- */
S.annotations = []; S.hints = []; S.chat = [];
S.applyWorksheetBody({ annotations: [{ id: 'z' }], hints: [{ id: 'h' }],
                       marking: { items: [1, 2], runAt: 9 }, chat: [{ t: 'hi' }],
                       key: { pages: [3], rows: [{ n: '1' }], shared: false } }, {});
eq('the body puts the ink back', S.annotations.length, 1);
eq('…the hints', S.hints.length, 1);
eq('…the marking', S.marking.items.length, 2);
eq('…and the answer key', S.wsKey.pages, [3]);
ok('a body with nothing in it does not throw',
   (function () { try { S.applyWorksheetBody({}, {}); return true; } catch (e) { return false; } })());
eq('…and leaves no ink behind from the last one', S.annotations.length, 0);
ok('opening a worksheet and putting a rescued copy back share ONE reader',
   (html.match(/applyWorksheetBody\(/g) || []).length >= 2);

/* The status is three states, because a student acts on them differently. */
ok('"not saved" is its own state, not the same word as "nothing to save"',
   /'⚠ Not saved'/.test(html) && /saveBad/.test(html));

ok('the logo is in the top-left corner, with a fallback that needs no network',
   /class="brandLogo"/.test(html) && /onerror=/.test(html) &&
   /polymath-logo-sticker/.test(html));
ok('…and it is the tab and home-screen icon too',
   /rel="icon"/.test(html) && /rel="apple-touch-icon"/.test(html));

/* 📲 THE INSTALL CONTROL IS THE HEADER'S, FOR EVERYONE (v1.71.0). The header is on every screen,
   so the kit's floating button never has to appear — and on a phone that button's corner is
   where "Open control panel", ➤ Send and ✅ Mark my work live. Move the control into a view, or
   behind an admin-only toggle, and the floating one comes back over them. */
{
  const headerHtml = (html.match(/<header>[\s\S]*?<\/header>/) || [''])[0];
  const control = (headerHtml.match(/<button[^>]*id="installAppBtn"[^>]*>/) || [''])[0];
  ok('📲 Install app is a button in the header', !!control && /\sdata-pwa-install[\s>]/.test(control),
     'no #installAppBtn with data-pwa-install inside <header>');
  ok('…that starts hidden, so the installed app never flashes it', /\sdata-pwa-hidden[\s>]/.test(control));
  ok('…and is nobody\'s to hide: no `hidden` class or attribute for an auth or admin toggle',
     !/class="[^"]*\bhidden\b/.test(control) && !/\shidden[\s>]/.test(control) &&
     !/\$\('installAppBtn'\)/.test(html));
  ok('…and the installer loads once, as a deferred classic script',
     (html.match(/<script\b[^>]*src="pwa-install\.js/g) || []).length === 1 &&
     /<script defer src="pwa-install\.js\?v=[^"]+"/.test(html) &&
     !/<script[^>]*type="module"[^>]*src="pwa-install\.js/.test(html));
}


/* =====================================================================
   THE MARKS — what a question was worth, and what it earned
   ===================================================================== */
section('The marks');

eq('a correct answer earns the lot, whatever the model said',
   S._markPair('1/3', 'correct', true), { awarded: 3, total: 3 });
eq('a wrong answer earns nothing, whatever the model said',
   S._markPair('2/3', 'wrong', true), { awarded: 0, total: 3 });
/* An answer that earns neither 0 nor the full total is what "partial" MEANS,
   so a partial the model scored at either end is pulled off it — otherwise
   the chip says "partly right" and the number beside it says "wrong". */
eq('a partial is neither nothing nor everything', S._markPair('0/2', 'partial', true),
   { awarded: 1, total: 2 });
eq('…including from the other end', S._markPair('2/2', 'partial', true), { awarded: 1, total: 2 });
eq('…and one the model got right is left alone', S._markPair('2/4', 'partial', true),
   { awarded: 2, total: 4 });
eq('half marks are real and survive', S._markPair('1.5/2', 'partial', true), { awarded: 1.5, total: 2 });
eq('awarded above the total is clamped', S._markPair('9/2', 'partial', true), { awarded: 1, total: 2 });
eq('a blank earns nothing but keeps what it was worth',
   S._markPair('2/2', '', false), { awarded: 0, total: 2 });
/* A worksheet marked before the marks existed has none, and must show none —
   never a zero, which reads as a mark against the student. */
eq('a marks string that will not parse is no marks at all', S._markPair('two out of three', 'correct', true), null);
eq('…and so is a missing one', S._markPair(undefined, 'correct', true), null);
eq('a nonsense total is refused', S._markPair('1/9999', 'correct', true), null);
eq('a zero total is refused', S._markPair('0/0', 'correct', true), null);

eq('reading a stored marks string back does not re-mark it',
   S.markPairOf({ marks: '1/2' }), { awarded: 1, total: 2 });
eq('…and an old worksheet with none reads as none', S.markPairOf({ marks: '' }), null);

/* =====================================================================
   THE TICK ON THE PAGE
   ===================================================================== */
section('The ticks and crosses on the page');

eq('a point on the page reads', S._markAt([520, 180]), { y: 520, x: 180 });
eq('the corners read', S._markAt([0, 1000]), { y: 0, x: 1000 });
/* NEVER clamped. A clamped point is a guess, and a tick against the wrong
   question is worse than no tick — which is what the prompt says too. */
eq('a point off the page is refused rather than clamped', S._markAt([1400, 180]), null);
eq('…in either direction', S._markAt([-5, 180]), null);
eq('a malformed point is refused', S._markAt([180]), null);
eq('…and so is one that is not a point at all', S._markAt('middle'), null);

ok('a marked wrong answer gets a cross',
   S.markPinFor({ marked: true, verdict: 'wrong', at: { y: 1, x: 1 }, marks: '0/2' }).sym === '✗');
ok('a correct one gets a tick',
   S.markPinFor({ marked: true, verdict: 'correct', at: { y: 1, x: 1 }, marks: '2/2' }).sym === '✓');
/* The symbol says the verdict on its own and the marks say how much: a
   partial that shared BOTH with a correct answer would be telling them apart
   by colour alone, which is exactly what a mono printer and a colour-blind
   reader cannot do. */
const half = S.markPinFor({ marked: true, verdict: 'partial', at: { y: 1, x: 1 }, marks: '1/2' });
const full = S.markPinFor({ marked: true, verdict: 'correct', at: { y: 1, x: 1 }, marks: '2/2' });
ok('a partial is told from a correct one WITHOUT its colour', half.marks !== full.marks);
ok('…and the two do not share a class either', half.cls !== full.cls);
eq('a BLANK gets no tick and no cross, even with a position',
   S.markPinFor({ marked: false, verdict: '', at: { y: 1, x: 1 }, marks: '0/2' }), null);
eq('a question with no position gets no pin', S.markPinFor({ marked: true, verdict: 'wrong', marks: '0/2' }), null);
eq('a marked answer with no verdict gets no pin either',
   S.markPinFor({ marked: true, verdict: '', at: { y: 1, x: 1 } }), null);

/* The ticks are NOT annotations, which is the load-bearing part: put one in
   `annotations` and the next marking run reads a page already covered in
   ticks, agrees with them, and nothing on any screen says why the second
   marking is so much kinder than the first. */
ok('the ticks are drawn from `marking.items`, never from `annotations`',
   /function renderMarksOn[\s\S]{0,600}marking\.items\.forEach/.test(html) &&
   !/function renderMarksOn[\s\S]{0,900}annotations\.push/.test(html));
ok('…and the flatten the marker re-reads draws only annotations',
   /drawAnnsOnCtx\(ctx, out\.width \/ p\.baseW, out\.height \/ p\.baseH, annotations, p\.num\)/.test(html));

/* =====================================================================
   THE REPORT
   ===================================================================== */
section('The report');

function mk(o) {
  return Object.assign({ number: '1', page: 1, endPage: 1, type: 'open', question: 'q',
                         options: [], option: '', answer: 'a', explanation: '',
                         topic: '', objective: '', at: null, atPage: 1,
                         marked: true, studentAnswer: 'x', verdict: 'correct',
                         marks: '1/1', feedback: '' }, o);
}
function setItems(items) { S.marking = { items: items, runAt: 0, running: false }; }

eq('two spellings of one topic are one topic',
   S.reportTopicKey('  Fractions:  Addition '), S.reportTopicKey('fractions: addition'));
eq('…and a trailing full stop does not make a third',
   S.reportTopicKey('Photosynthesis.'), S.reportTopicKey('Photosynthesis'));

setItems([
  mk({ number: '1', topic: 'Fractions', objective: 'Add two fractions.', verdict: 'wrong', marks: '0/2' }),
  mk({ number: '2', topic: 'fractions ', objective: 'Add two fractions.', verdict: 'partial', marks: '1/2' }),
  mk({ number: '3', topic: 'Fractions', objective: 'Simplify a fraction.', verdict: 'correct', marks: '2/2' }),
  mk({ number: '4', topic: 'Area', objective: 'Find the area of a rectangle.', verdict: 'correct', marks: '2/2' }),
  mk({ number: '5', topic: 'Volume', objective: 'Find a volume.', marked: false, verdict: '',
       studentAnswer: '', marks: '0/3' }),
  mk({ number: '6', topic: '', objective: '', verdict: 'wrong', marks: '0/1' })
]);

const groups = S.reportTopics();
eq('the topics group case- and space-insensitively', groups.length, 4);
eq('…and the group keeps the first spelling it saw', groups[0].name, 'Fractions');
eq('the same objective twice is listed once', groups[0].objectives.length, 2);
eq('a question with no topic gets its own group and is never merged into one',
   groups[3].name, S.REPORT_UNLABELLED);

const rev = S.reportRevise();
eq('a topic that went perfectly is not on the revise list',
   rev.weak.map(g => g.name).indexOf('Area'), -1);
eq('…it is named as a strength instead', rev.strong.map(g => g.name), ['Area']);
/* A topic nobody attempted is not a weakness — it is untried, which is a
   different thing to tell a student. */
eq('a topic left entirely blank is untried, not weak', rev.untried.map(g => g.name), ['Volume']);
eq('…and it is not on the weak list', rev.weak.map(g => g.name).indexOf('Volume'), -1);
ok('the topic that lost the most comes first', rev.weak[0].name === 'Fractions',
   'got ' + JSON.stringify(rev.weak.map(g => g.name)));

/* A partial is HALF a misunderstanding: counting it whole would put a topic
   the student nearly has above one they do not have at all. */
eq('a partial counts half towards what was lost',
   S.reportLost({ wrong: 1, partial: 1 }), 1.5);

/* Three wrong out of six is more work than one out of one, so the ranking is
   by what was LOST and only then by the rate. */
setItems([
  mk({ topic: 'Big', verdict: 'wrong', marks: '0/1' }),
  mk({ topic: 'Big', verdict: 'wrong', marks: '0/1' }),
  mk({ topic: 'Big', verdict: 'wrong', marks: '0/1' }),
  mk({ topic: 'Big', verdict: 'correct', marks: '1/1' }),
  mk({ topic: 'Big', verdict: 'correct', marks: '1/1' }),
  mk({ topic: 'Big', verdict: 'correct', marks: '1/1' }),
  mk({ topic: 'Small', verdict: 'wrong', marks: '0/1' })
]);
eq('three wrong out of six outranks one out of one',
   S.reportRevise().weak.map(g => g.name), ['Big', 'Small']);

/* "Go and revise Not labelled" is not advice anybody can act on, so the
   questions the marking could not place go last however much was lost on
   them — they are still listed, because a wrong answer is a wrong answer. */
setItems([
  mk({ topic: '', verdict: 'wrong', marks: '0/1' }),
  mk({ topic: '', verdict: 'wrong', marks: '0/1' }),
  mk({ topic: 'Angles', verdict: 'wrong', marks: '0/1' })
]);
const unl = S.reportRevise().weak.map(g => g.name);
eq('an unlabelled group never outranks a real topic, whatever it lost',
   unl, ['Angles', S.REPORT_UNLABELLED]);

/* Written against a plain object, so a topic called "constructor" must not
   find one on the prototype and count its questions into something that is
   not a group. */
setItems([mk({ topic: 'constructor', verdict: 'wrong', marks: '0/1' })]);
const proto = S.reportTopics();
eq('a topic called "constructor" is a topic like any other', proto.length, 1);
eq('…with its own count', proto[0].wrong, 1);

setItems([
  mk({ verdict: 'correct', marks: '2/2' }),
  mk({ verdict: 'wrong', marks: '0/3' }),
  mk({ marked: false, verdict: '', studentAnswer: '', marks: '0/4' })
]);
const mt = S.markMarkTally();
eq('the marks total over the paper', mt.total, 9);
eq('…what was earned', mt.awarded, 2);
/* "2 out of 9" reads as a poor paper when 4 of those marks are a question
   nobody reached, so the two are split and the report says both. */
eq('…what was on offer for what was attempted', mt.attempted, 5);
eq('…and what was never attempted at all', mt.blank, 4);

setItems([mk({ marks: '' }), mk({ marks: '' })]);
eq('a worksheet marked before the marks existed reports no score, not zero',
   S.markMarkTally().has, false);

/* =====================================================================
   THE DIAGNOSTIC — the paper filed under the syllabus, kept for the long
   run. Every failure here is silent: a question filed under the wrong
   objective prints perfectly and is wrong in the record for years.
   ===================================================================== */
section('The diagnostic — the syllabus catalogue');

/* The two lists are COPIES of the sibling apps' own — cer's
   SYLLABUS_LO_TOPICS and the Maths app's MOE_SYLLABUS (P1–P6) — and the
   ids have to stay theirs byte for byte, or a weak objective here stops
   naming the question bank's objective there. The counts and a sample of
   ids pin the copy. */
const sci = S.syllabusEntries('science');
const mth = S.syllabusEntries('math');
eq('science carries every one of the portal\'s 79 objectives', sci.length, 79);
eq('…under its 18 syllabus headings', S.SYLLABUS.science.length, 18);
eq('maths carries the 255 P1–P6 objectives of the maths app', mth.length, 255);
{ // The 📐 table's own copy names the same objectives, word for word, under the same topic keys.
  const LM = (await import('node:module')).createRequire(import.meta.url)('../lo-marks.js'), say = l => l.map(e => e.id + '|' + e.tkey + '|' + (e.obj || e.text)).sort();
  eq('…and so does the copy the objective table reads', say(LM.catalogue().list), say(mth)); }
/* The objectives the maths app moved between years are for naming, not for asking: the marking's own list is what it was. */
for (const lv of ['P4', 'P5', 'P6', '']) { const b = S.markSyllabusBlock('math', lv); ok('the marking is not offered the new ones' + (lv ? ' on a ' + lv + ' paper' : ''), b.length > 500 && !/P4\.GEO\.4|P4\.DRI\.1\.[45]|P6\.RAT\.1\.[3-9]|P6\.DA/.test(b)); }
eq('a P6 paper\'s topic by name lands in P6', S.diagPlace('math', 'P6', 'Average of a Set of Data', '').sylTopic, 'P6.DA Data Analysis: Average of a Set of Data');
ok('a science id is cer\'s own', !!S.syllabusLo('science', 'heat-flow'));
ok('a maths id is the maths app\'s own', !!S.syllabusLo('math', 'P5.FR.2.6'));
eq('…and reads level.sub-strand.number', S.syllabusLo('math', 'P5.FR.2.6').level, 'P5');
ok('every id is unique within its subject',
   new Set(sci.map(e => e.id)).size === 79 && new Set(mth.map(e => e.id)).size === 255);
/* The TOPIC a student reads is the portal's rapid-add topic, not the
   syllabus's own heading: "Heat", not "Energy Forms and Uses (Heat)". */
eq('a science topic is the rapid-add name', S.syllabusLo('science', 'heat-flow').topic, 'Heat');
eq('…with the syllabus heading kept as its group', S.syllabusLo('science', 'heat-flow').group,
   'Energy Forms and Uses (Heat)');
eq('a heading spanning several rapid-add topics files each objective under its own',
   S.syllabusLo('science', 'env-food').topic, 'Food Chains and Webs');
eq('…and the rest under the heading\'s default', S.syllabusLo('science', 'env-adapt').topic, 'Living Together');
eq('a maths topic carries its sub-strand, because "Four Operations" is two topics at P5',
   S.syllabusLo('math', 'P5.FR.2.6').topic, 'Fractions: Four Operations');
ok('…and the two are different keys',
   S.syllabusLo('math', 'P5.FR.2.6').tkey !== S.syllabusLo('math', 'P5.WN.2.4').tkey);
ok('the entries come out in syllabus order',
   sci.every((e, i) => i === 0 || e.order > sci[i - 1].order));
eq('a subject with no list has no entries', S.syllabusEntries('english').length, 0);
eq('…and neither does nothing at all', S.syllabusEntries('').length, 0);

section('The diagnostic — the selector');
/* The list is narrowed to the worksheet's level, the way ⚡ Rapid add's
   batch level narrows the topics the AI may choose from. */
const p5 = S.diagChoices('science', 'P5');
ok('a P5 science worksheet is offered the P5 objectives only',
   p5.entries.length > 0 && p5.entries.every(e => e.level === 'P5'));
eq('…and says which level was offered', p5.level, 'P5');
eq('no level is the whole subject — the picker\'s "Any level" row', S.diagChoices('science', '').entries.length, 79);
eq('a level the list does not know falls back to the whole subject', S.diagChoices('science', 'S1').entries.length, 79);
eq('…and says no level was applied', S.diagChoices('science', 'S1').level, '');
eq('a subject with no list offers nothing', S.diagChoices('english', 'P5').entries.length, 0);

const blk = S.markSyllabusBlock('science', 'P5');
ok('the prompt block names the P5 objectives', blk.indexOf('wat-evap') !== -1 && blk.indexOf('elec-cond') !== -1);
ok('…and not the P4 ones', blk.indexOf('heat-flow') === -1);
ok('…and says the year is not in question', /year is not in question/.test(blk));
ok('…and says to leave both empty rather than force a fit', /leave both empty/.test(blk));
ok('the whole subject goes when there is no level',
   S.markSyllabusBlock('science', '').indexOf('heat-flow') !== -1 && S.markSyllabusBlock('science', '').indexOf('wat-evap') !== -1);
eq('a subject with no list gets NO block, so the generic topic rule stands', S.markSyllabusBlock('english', 'P5'), '');
ok('the block puts each objective beside its topic',
   /• Water and its 3 States \[P5\]: wat-three — /.test(blk));

section('The diagnostic — where a reply lands');
/* A real id wins outright, whatever the topic said. */
let pl = S.diagPlace('science', 'P5', 'Heat', 'wat-evap');
eq('an objective id wins over the topic beside it', pl.topic, 'Water and its 3 States');
eq('…and files the objective', pl.lo, 'wat-evap');
eq('…on the list', pl.onList, true);
eq('an id is matched whatever its case', S.diagPlace('science', 'P5', '', 'WAT-EVAP').lo, 'wat-evap');
/* A topic that matches a name is placed under it with no objective. */
pl = S.diagPlace('science', 'P5', '  electrical   systems ', '');
eq('a topic matching a name on the list is placed, case and space aside', pl.sylTopic, 'Electrical Systems');
eq('…with no objective', pl.lo, '');
eq('…and the list\'s own spelling', pl.topic, 'Electrical Systems');
/* "Angles" is a topic at P3, P4 and P5 in maths; the worksheet's level
   decides, and the strand may be left off. */
pl = S.diagPlace('math', 'P5', 'Angles', '');
ok('a bare maths topic is placed under the worksheet\'s own level', /^P5\.GEO /.test(pl.sylTopic), pl.sylTopic);
ok('…where the level has it', /^P3\.GEO /.test(S.diagPlace('math', 'P3', 'Angles', '').sylTopic));
ok('…and under the LATEST EARLIER level that does otherwise (📐 v1.78.0)', /^P5\.GEO /.test(S.diagPlace('math', 'P6', 'Angles', '').sylTopic));
eq('the strand spelled out matches too', S.diagPlace('math', 'P5', 'Geometry: Angles', '').lo, '');
ok('…', /^P5\.GEO /.test(S.diagPlace('math', 'P5', 'Geometry: Angles', '').sylTopic));
/* NEVER SNAPPED: a reply off the list keeps its own wording, unplaced. */
pl = S.diagPlace('science', 'P5', 'Photosynthesis in the dark', 'not-an-id');
eq('an unknown topic and id are kept as the model wrote them', pl.topic, 'Photosynthesis in the dark');
eq('…unplaced', pl.onList, false);
eq('…with no objective', pl.lo, '');
eq('…and no topic key', pl.sylTopic, '');
ok('the model\'s own wording is clipped, not dropped', S.diagPlace('science', 'P5', 'x'.repeat(200), '').topic.length === 70);
pl = S.diagPlace('english', 'P5', 'Subject-verb agreement', 'anything');
eq('a subject with no list keeps the raw topic', pl.topic, 'Subject-verb agreement');
eq('…and is never on a list', pl.onList, false);

section('The diagnostic — the item carries its filing');
const dctx = { subject: 'science', level: 'P5' };
let it = S._markNewItem({ question: 'q', answer: 'a', topic: 'Water', lo: 'wat-evap', marks: '2/2',
                          studentAnswer: 'x', verdict: 'correct' }, [1], dctx);
eq('a marked item carries its objective', it.lo, 'wat-evap');
eq('…its topic key', it.sylTopic, 'Water and its 3 States');
eq('…and the list\'s own topic name', it.topic, 'Water and its 3 States');
it = S._markNewItem({ question: 'q', answer: 'a', topic: 'Water', lo: 'wat-evap' }, [1]);
eq('without a context the topic is raw, exactly as before', it.topic, 'Water');
eq('…and nothing is filed', it.lo + it.sylTopic, '');
/* A question over a page break is filed by the half that saw all of it. */
const run = [];
S._markFoldRows([{ question: 'first half', answer: '', topic: 'Heat', lo: 'heat-flow' }], [1], run, { subject: 'science', level: '' });
S._markFoldRows([{ continuation: true, question: 'second half', answer: 'a', topic: 'Water', lo: 'wat-evap' }], [2], run, { subject: 'science', level: '' });
eq('a continuation is one question', run.length, 1);
eq('…filed by the half that saw the whole of it', run[0].lo, 'wat-evap');
eq('…topic key and all', run[0].sylTopic, 'Water and its 3 States');

section('The diagnostic — the table');
S.wsMeta.subject = 'science';
S.wsMeta.level = 'P5';
function dk(o) {
  return mk(Object.assign({ lo: '', sylTopic: '' }, o));
}
setItems([
  dk({ number: '1', topic: 'Electrical Systems', sylTopic: 'Electrical Systems', lo: 'elec-cond', verdict: 'wrong', marks: '0/2' }),
  dk({ number: '2', topic: 'Water and its 3 States', sylTopic: 'Water and its 3 States', lo: 'wat-evap', verdict: 'correct', marks: '2/2' }),
  dk({ number: '3', topic: 'Water and its 3 States', sylTopic: 'Water and its 3 States', lo: 'wat-evap', verdict: 'partial', marks: '1/2' }),
  dk({ number: '4', topic: 'Water and its 3 States', sylTopic: 'Water and its 3 States', lo: '', objective: 'Read a graph of temperature.', verdict: 'correct', marks: '1/1' }),
  dk({ number: '5', topic: 'Water and its 3 States', sylTopic: 'Water and its 3 States', lo: 'wat-three', marked: false, verdict: '', studentAnswer: '', marks: '0/3' }),
  dk({ number: '6', topic: 'Kitchen chemistry', verdict: 'wrong', marks: '0/1' }),
  dk({ number: '7', topic: '', verdict: 'wrong', marks: '0/1' }),
  dk({ number: '8', topic: 'Electrical Systems', sylTopic: 'Electrical Systems', lo: 'elec-cond', verdict: 'correct', marks: '2/2' })
]);
let dg = S.reportDiagnostic();
eq('the table knows the subject has a list', dg.hasList, true);
eq('the topics come out in SYLLABUS order — Water before Electrical, the paper\'s order aside',
   dg.groups.map(g => g.topic), ['Water and its 3 States', 'Electrical Systems', 'Kitchen chemistry', S.REPORT_UNLABELLED]);
eq('a question off the list keeps its own heading, after every listed topic', dg.groups[2].onList, false);
eq('a question with no topic at all is last of all', dg.groups[3].labelled, false);
const water = dg.groups[0];
eq('the objectives under a topic are in syllabus order, with the topic-only row last',
   water.rows.map(r => r.lo), ['wat-three', 'wat-evap', '']);
eq('an objective row names the objective', water.rows[1].objective, 'What affects the rate of evaporation');
eq('a topic-only row shows what the marking said the question tests', water.rows[2].objective, 'Read a graph of temperature.');
eq('the objective\'s full marks add up', water.rows[1].total, 4);
eq('…and the marks obtained', water.rows[1].awarded, 3);
eq('…and the topic\'s subtotal over all its rows', [water.total, water.awarded, water.n], [8, 4, 4]);
eq('a blank keeps its full marks and adds nothing obtained', [water.rows[0].total, water.rows[0].awarded, water.rows[0].blankMarks], [3, 0, 3]);
eq('…and is counted as blank, never wrong', [water.rows[0].blank, water.rows[0].wrong], [1, 0]);
eq('the rate is over what was ATTEMPTED', S.diagPct(water), 80);
eq('a row nothing was attempted on has no rate, not nought', S.diagPct(water.rows[0]), null);
eq('…and reads as untried', S.diagResult(water.rows[0]).text, 'Untried');
eq('80% is strong', S.diagResult(water).text, 'Strong');
eq('50% is getting there', S.diagResult(dg.groups[1]).text, 'Getting there');
eq('under 50% is revise', S.diagResult(dg.groups[2]).text, 'Revise');
eq('the same objective on two questions is one row', dg.groups[1].rows.length, 1);
eq('…counting both', dg.groups[1].rows[0].n, 2);
/* A worksheet marked BEFORE this existed carries no filing; its topics are
   placed by name at render time, so an old paper is not all "unlisted". */
setItems([mk({ topic: 'heat', verdict: 'wrong', marks: '0/1' }), mk({ topic: 'Something else', verdict: 'wrong', marks: '0/1' })]);
dg = S.reportDiagnostic();
eq('an old marking whose topic is a syllabus name is placed at render time', dg.groups[0].sylTopic, 'Heat');
eq('…with the list\'s spelling', dg.groups[0].topic, 'Heat');
eq('…and one that is not stays unlisted', dg.groups[1].onList, false);
S.wsMeta.subject = 'english';
dg = S.reportDiagnostic();
eq('a subject with no list has no list, and every topic is simply a topic', dg.hasList, false);
eq('…in the order the marking named them', dg.groups.map(g => g.topic), ['heat', 'Something else']);
S.wsMeta.subject = 'science';

/* The text copy is built from the same groups as the screen. */
const lines = S.diagAsText(S.reportDiagnostic().groups, { hasList: true });
ok('the text lists every topic', lines.length >= 2 && /Heat/.test(lines[0]));
ok('…with its marks and rate', /0\/1 marks/.test(lines[0]) && /0% · Revise/.test(lines[0]));
ok('…and says when a topic is off the list', /Not on the syllabus list/.test(lines[1]));
eq('the trend line runs oldest to newest', S.diagTrendText([{ awarded: 1, attempted: 2 }, { awarded: 0, attempted: 0 }, { awarded: 4, attempted: 4 }]), '50% → – → 100%');

section('The diagnostic — what is saved, and the long run');
setItems([
  dk({ number: '1', topic: 'Electrical Systems', sylTopic: 'Electrical Systems', lo: 'elec-cond', verdict: 'wrong', marks: '0/2' }),
  dk({ number: '2', topic: 'Kitchen chemistry', verdict: 'correct', marks: '1/1' })
]);
S.marking.runAt = 1700000000000;
let sum = S.diagSummary();
eq('the summary names the subject and level', [sum.subject, sum.level], ['science', 'P5']);
eq('…when it was marked', sum.at, 1700000000000);
eq('…one small row per topic-and-objective', sum.rows.length, 2);
eq('…with the topic key and objective id', [sum.rows[0].t, sum.rows[0].lo], ['Electrical Systems', 'elec-cond']);
eq('…and the numbers', [sum.rows[0].q, sum.rows[0].tot, sum.rows[0].got, sum.rows[0].att, sum.rows[0].no], [1, 2, 0, 2, 1]);
eq('an unlisted row keeps the model\'s wording so the long run can still name it', [sum.rows[1].t, sum.rows[1].n], ['', 'Kitchen chemistry']);
ok('a row is a handful of short fields, never the items', !('items' in sum.rows[0]) && JSON.stringify(sum).length < 400);
setItems([]);
eq('no marking is no summary, not an empty one', S.diagSummary(), null);
setItems(Array.from({ length: 200 }, (_, i) => dk({ number: String(i), topic: 'T' + i, verdict: 'wrong', marks: '0/1' })));
eq('the rows are capped, because the summary rides a document that also holds the body',
   S.diagSummary().rows.length, S.DIAG_ROWS_MAX);

/* Added up across worksheets, off the list's own fields. */
const list = [
  { name: 'Paper A', subject: 'science', diagnostic: { v: 1, subject: 'science', level: 'P5', at: 100, rows: [
      { t: 'Electrical Systems', n: 'Electrical Systems', lo: 'elec-cond', q: 1, tot: 2, got: 0, att: 2, ok: 0, half: 0, no: 1, blank: 0 },
      { t: 'Water and its 3 States', n: 'Water and its 3 States', lo: 'wat-evap', q: 2, tot: 4, got: 4, att: 4, ok: 2, half: 0, no: 0, blank: 0 },
      { t: '', n: 'Kitchen chemistry', lo: '', q: 1, tot: 1, got: 0, att: 1, ok: 0, half: 0, no: 1, blank: 0 } ] } },
  { name: 'Paper B', subject: 'science', diagnostic: { v: 1, subject: 'science', level: 'P5', at: 300, rows: [
      { t: 'Electrical Systems', n: 'Electrical Systems', lo: 'elec-cond', q: 2, tot: 4, got: 3, att: 4, ok: 1, half: 1, no: 0, blank: 0 },
      'junk', null ] } },
  { name: 'Sums', subject: 'math', diagnostic: { v: 1, subject: 'math', level: 'P5', at: 200, rows: [
      { t: 'P5.FR Fractions: Four Operations', n: 'Fractions: Four Operations', lo: 'P5.FR.2.6', q: 1, tot: 3, got: 1, att: 3, ok: 0, half: 1, no: 0, blank: 0 } ] } },
  { name: 'Unmarked', subject: 'science' },
  { name: 'Old', subject: 'science', diagnostic: { rows: [] } }
];
const subs = S.progressRows(list);
eq('one block per subject, science first', subs.map(s => s.subject), ['science', 'math']);
eq('a worksheet with no summary is not a paper', subs[0].papers, 2);
const elec = subs[0].rows.find(r => r.lo === 'elec-cond');
eq('an objective is added up across papers', [elec.papers, elec.n, elec.total, elec.awarded, elec.attempted], [2, 3, 6, 3, 6]);
eq('…with every verdict counted', [elec.correct, elec.partial, elec.wrong], [1, 1, 1]);
eq('…and its history oldest first', elec.history.map(h => h.name), ['Paper A', 'Paper B']);
eq('the rows come out in syllabus order', subs[0].rows.map(r => r.lo || r.topic), ['wat-evap', 'elec-cond', 'Kitchen chemistry']);
eq('a row the summary could not place is still there, by name', subs[0].rows[2].onList, false);
eq('a row that is not a row is skipped, not the paper', subs[0].rows.length, 3);
eq('the objective reads from the catalogue, never from the summary', elec.objective, 'Electrical conductors and insulators');
eq('a maths objective is placed the same way', subs[1].rows[0].topic, 'Fractions: Four Operations');
eq('what to work on is the weakest first', S.progressFocus(subs[0].rows).map(r => r.lo || r.topic), ['Kitchen chemistry', 'elec-cond']);
ok('…and never a strong one', S.progressFocus(subs[0].rows).every(r => S.diagPct(r) < S.DIAG_FOCUS_PCT));
eq('nothing at all is nothing', S.progressRows([]).length, 0);

section('The diagnostic — against index.html itself');
const runSrc = html.slice(html.indexOf('async function runMarking(opts)'), html.indexOf('function markTally()'));
const askSrc = html.slice(html.indexOf('async function markBatchAsk('), html.indexOf('function markSystemPrompt()'));
const assembleSrc = html.slice(html.indexOf('function markAssemble(order, got, kept, ctx, how) {'), html.indexOf('function markCarryBefore('));
ok('the marking\'s system prompt carries the syllabus list',
   /system: MARK_SYS \+ markKeyFirstRule\(\) \+ markBlankRule\(\) \+ aiGrounding\('mark'\) \+ keyRuleBlock\(\) \+ tutorMethodRule\(\) \+\s*markSyllabusBlock\(wsMeta\.subject, markLoLevel\(\)\) \+ markConceptBlock\(\)/.test(askSrc));
ok('…and the run reads every fresh page through that ONE call',
   /return markBatchAsk\(\[\{ mimeType: 'image\/jpeg', data: pic\.data \}\], \[num\], order\.length, carry,/.test(runSrc) &&
   !/window\.askGemini\(/.test(runSrc) && !/window\.askGemini\(/.test(html.slice(html.indexOf('async function markReadPaper('), html.indexOf('async function runMarking(opts)'))));
ok('…and the fold is told the subject and level, or nothing is filed',
   /var foldCtx = \{ subject: wsMeta\.subject, level: markLoLevel\(\) \};/.test(runSrc) &&
   (runSrc.match(/marking\.items = markAssemble\(order, shown, keptFor\(shown\), foldCtx, \{ lost: gone \}\);/g) || []).length === 2 &&
   /marking\.items = markAssemble\(order, useGot, keptFor\(useGot\), foldCtx, \{ final: true, lost: result\.lost \}\);/.test(runSrc) &&
   /_markFoldRows\(rows, \[num\], out, ctx\);/.test(assembleSrc));
ok('the reply shape asks for the objective id', /"lo":"the learning objective/.test(html));
const saveSrc = html.slice(html.indexOf('async function performSave('), html.indexOf('function applyWorksheetBody('));
ok('the summary rides every save beside the score', /score: marks\.score,[\s\S]{0,300}diagnostic: marks\.diagnostic,/.test(saveSrc) && /return \{ score: now, diagnostic: d \};/.test(html));
ok('…and always says whether it is the last go’s: a save is merged, and one left out stays', /var now = Object\.assign\(scoreOf\(\), \{ last: false \}\);/.test(html));
ok('a filed mistake carries its objective', /lo: it\.lo \|\| '',\s*sylTopic: it\.sylTopic \|\| '',/.test(html));
ok('the report draws the table', /body\.appendChild\(diagTableNode\(dg\.groups/.test(html));
ok('…and the copy prints it', /DIAGNOSTIC — BY TOPIC AND LEARNING OBJECTIVE/.test(html));
ok('📈 My progress is on the home screen and wired', /id="progressBtn"/.test(html) && /\$\('progressBtn'\)\.addEventListener\('click', openProgress\)/.test(html));
ok('…prints through the ONE door', /printThis\(\$\('progressModal'\)\)/.test(html));
ok('the print rules key off .printMe, never the report\'s id',
   !/#reportModal[^\n]*\{/.test(html.slice(html.indexOf('@media print'), html.indexOf('@media print') + 4000)) &&
   /\.modalBack\.printMe \.modalFoot \{ display: none !important; \}/.test(html));
ok('there is still no second AI call anywhere in the diagnostic',
   !/askGemini/.test(html.slice(html.indexOf('THE DIAGNOSTIC — every question filed'), html.indexOf('/* ================= The mistake book'))));

/* =====================================================================
   👉 THE TUTOR POINTS AT THE PAGE
   ===================================================================== */
section('The tutor\'s finger');

/* THE ONE READER OF A POSITION. A gesture goes through the marking's own
   `_markAt`, so a point the tick would refuse this refuses too — and neither
   is ever clamped, because a clamped point is a guess and a finger on the
   wrong question is worse than no finger at all. */
eq('a good point becomes a gesture',
   S.tutorPointMake({ at: [400, 300], shape: 'underline' }, 2),
   { page: 2, shape: 'underline', at: { y: 400, x: 300 }, to: null });
eq('…and a second point rides with it',
   S.tutorPointMake({ at: [400, 300], to: [400, 700], shape: 'box' }, 1).to, { y: 400, x: 700 });
ok('a point off the page is REFUSED, never clamped onto it',
   S.tutorPointMake({ at: [400, 1400] }, 1) === null &&
   S.tutorPointMake({ at: [-1, 300] }, 1) === null,
   'a finger on the wrong question is worse than no finger');
ok('a malformed point is refused',
   S.tutorPointMake({ at: 'somewhere' }, 1) === null &&
   S.tutorPointMake({}, 1) === null &&
   S.tutorPointMake(null, 1) === null);
ok('a gesture with no page is refused',
   S.tutorPointMake({ at: [400, 300] }, 0) === null &&
   S.tutorPointMake({ at: [400, 300] }, undefined) === null,
   'a page nobody named is a gesture that would be drawn on every page or none');
eq('an invented shape becomes the circle, which claims the least',
   S.tutorPointShape('spiral'), 'circle');
eq('…and so does a missing one', S.tutorPointShape(undefined), 'circle');
eq('…while a real one survives, however it was written',
   ['CIRCLE', ' Underline ', 'arrow', 'box'].map(S.tutorPointShape),
   ['circle', 'underline', 'arrow', 'box']);

/* ONE POINT STILL HAS TO LOOK DELIBERATE. A model that names a spot and no
   second point is the ordinary case — it knows where the question is, not
   how wide the words are — so every shape has a fallback size, and a shape
   that came out as a dot would read as one that failed. */
const tpW = 1000, tpH = 1400;
const geom = (spec, page) => S.tutorPointGeom(S.tutorPointMake(spec, page || 1), tpW, tpH);

const uOne = geom({ at: [500, 100], shape: 'underline' });
ok('a one-point underline is a rule of real width', uOne.x2 - uOne.x1 > tpW * 0.1, JSON.stringify(uOne));
ok('…and it is LEVEL', uOne.y1 === uOne.y2);
const uBox = geom({ at: [500, 100], to: [560, 600], shape: 'underline' });
ok('an underline handed the far corner of a BOX still runs level, on the first point\'s line',
   uBox.y1 === uBox.y2 && uBox.y1 === tpH * 0.5 && uBox.x2 === tpW * 0.6,
   'a rule that sloped down the page reads as a line struck THROUGH the words');
const uBack = geom({ at: [500, 600], to: [500, 100], shape: 'underline' });
ok('…and one given back-to-front is turned round rather than drawn backwards',
   uBack.x1 < uBack.x2 && uBack.x1 === tpW * 0.1);

const aOne = geom({ at: [500, 500], shape: 'arrow' });
ok('an arrow\'s HEAD is the spot, always', aOne.x2 === tpW * 0.5 && aOne.y2 === tpH * 0.5,
   'an arrow points AT the thing; a tail that had to be supplied would make every one-point arrow useless');
ok('…and its tail is somewhere else', Math.abs(aOne.x1 - aOne.x2) > tpW * 0.05);
const aFlat = geom({ at: [500, 500], to: [500, 501], shape: 'arrow' });
ok('an arrow whose two points are the same point is still an arrow',
   Math.abs(aFlat.x1 - aFlat.x2) > tpW * 0.05, JSON.stringify(aFlat));

const bOne = geom({ at: [500, 500], shape: 'box' });
ok('a one-point box is centred on the spot',
   Math.abs((bOne.x + bOne.w / 2) - tpW * 0.5) < 0.001 && Math.abs((bOne.y + bOne.h / 2) - tpH * 0.5) < 0.001);
ok('…and has a real size', bOne.w > tpW * 0.1 && bOne.h > tpH * 0.01);
const bTwo = geom({ at: [400, 700], to: [300, 200], shape: 'box' });
ok('a box given its corners the wrong way round still has positive sides',
   bTwo.w > 0 && bTwo.h > 0 && bTwo.x === tpW * 0.2 && bTwo.y === tpH * 0.3, JSON.stringify(bTwo));

const cOne = geom({ at: [500, 500], shape: 'circle' });
ok('the circle is an ELLIPSE, wider than it is tall', cOne.rx > cOne.ry,
   'what it goes round is a line of words, not a dot');
ok('…centred on the spot', cOne.cx === tpW * 0.5 && cOne.cy === tpH * 0.5);

ok('a gesture on a page of no size is refused rather than drawn at the origin',
   S.tutorPointGeom(S.tutorPointMake({ at: [500, 500] }, 1), 0, 0) === null);
ok('every shape yields a path', ['circle', 'underline', 'arrow', 'box']
   .every(k => { const d = S.tutorPointPaths(geom({ at: [500, 500], shape: k })); return d && d.shaft.length > 8; }));
ok('…and only the arrow grows a head',
   !!S.tutorPointPaths(geom({ at: [500, 500], shape: 'arrow' })).head &&
   !S.tutorPointPaths(geom({ at: [500, 500], shape: 'circle' })).head);

/* THE ONE WRITER. The epoch stamp is what stops a gesture about the last
   worksheet standing over this one — the rule the quiz and the maths pad
   already carry — and it is stamped on SHOW rather than on MAKE, so a
   gesture saved on a hint can be put back up months later. */
S.wsEpoch = 7;
ok('showing a gesture stamps it with the worksheet it is on',
   S.tutorPointShow(S.tutorPointMake({ at: [100, 100] }, 1)) === true &&
   S.tutorPoints.length === 1 && S.tutorPoints[0].epoch === 7);
ok('…and the maker itself carries no epoch at all',
   S.tutorPointMake({ at: [100, 100] }, 1).epoch === undefined,
   'a hint keeps its gesture for months; an epoch baked in would be stale the next time it opened');
ok('a gesture that could not be read leaves the one on the page alone',
   S.tutorPointShow(null) === false && S.tutorPoints.length === 1,
   'a marker nobody could parse must not take down the finger already pointing');
S.tutorPointClear();
ok('…and clearing takes it down', S.tutorPoints.length === 0);

/* =====================================================================
   …and it can mark TWO PLACES AT ONCE
   =====================================================================
   "Compare the first input with the first output" is not a sentence about
   one spot. A tutor saying it boxes BOTH, and a child handed one box has to
   guess which half of the comparison they are looking at. */
const pairSpec = [{ at: [200, 300], shape: 'box' }, { at: [600, 300], shape: 'box' }];
ok('a LIST of gestures goes up together',
   S.tutorPointShow(S.tutorPointsMake(pairSpec, 1)) === true && S.tutorPoints.length === 2,
   'one box where the tutor described two leaves the child guessing which half it is');
ok('…and every mark of one group shares ONE `made`, so it is ONE node with ONE fade-in',
   S.tutorPoints[0].made === S.tutorPoints[1].made,
   'two boxes that arrive a beat apart read as two statements rather than one comparison');
ok('…and they are kept in the order the tutor gave them, which is what ① ② number',
   S.tutorPoints[0].at.y === 200 && S.tutorPoints[1].at.y === 600);
ok('…and a SINGLE gesture still goes up exactly as it always did',
   S.tutorPointShow(S.tutorPointMake({ at: [100, 100] }, 1)) === true && S.tutorPoints.length === 1,
   'every call site written before v1.45.0 hands over one object and must be unaffected');
ok('…and so does a hint saved before any of this existed',
   S.tutorPointShow({ page: 2, shape: 'circle', at: { y: 10, x: 10 }, to: null }) === true &&
   S.tutorPoints.length === 1 && S.tutorPoints[0].page === 2,
   '`h.point` is ONE object on every hint written before v1.45.0');

/* BOUNDED, and the bound is the point of it: a page under six boxes says
   nothing at all about where to look, which is worse than the singleton
   ever was. */
const sixMarks = [1, 2, 3, 4, 5, 6].map((n) => ({ at: [n * 100, 300], shape: 'box' }));
eq('a model that answered with six boxes has POINT_MAX drawn',
   S.tutorPointsMake(sixMarks, 1).length, S.POINT_MAX);
ok('…and the writer caps it too, so a caller that reached past the maker cannot flood the page',
   S.tutorPointShow(sixMarks.map((m) => S.tutorPointMake(m, 1))) === true &&
   S.tutorPoints.length === S.POINT_MAX);
ok('POINT_MAX is small enough to still be a comparison', S.POINT_MAX <= 3 && S.POINT_MAX >= 2);
S.tutorPointClear();

/* A SPEC THAT COULD NOT BE READ IS DROPPED AND THE REST STILL GO UP: one
   half of a comparison is a poorer answer than both and a better one than
   neither, and a gesture that landed nowhere was never one of the halves. */
eq('an unreadable spec is dropped and its partner still goes up',
   S.tutorPointsMake([{ at: [400, 1400] }, { at: [600, 300] }], 1).length, 1);
ok('…and nothing readable at all comes back NULL, never an empty list',
   S.tutorPointsMake([{ at: [400, 1400] }], 1) === null &&
   S.tutorPointsMake([], 1) === null && S.tutorPointsMake(null, 1) === null,
   'an empty array is truthy, so the hint card would grow a "show me where" button with nothing behind it');
eq('…and ONE spec that is not a list is still read',
   S.tutorPointsMake({ at: [400, 300], shape: 'underline' }, 2).length, 1);
ok('…through the ONE maker, so a point the marking would refuse is refused here',
   S.tutorPointsMake([{ at: [-1, 300] }], 1) === null,
   'a finger on the wrong question is worse than no finger at all');

/* THE NUMBER SITS BESIDE THE MARK, NEVER ON IT. A disc dropped in the middle
   of a box sits over the very words the box was drawn round — and an arrow's
   badge belongs on its TAIL, because its head IS the spot. */
const bgeo = (spec) => S.tutorPointGeom(S.tutorPointMake(spec, 1), tpW, tpH);
const bBox = bgeo({ at: [500, 500], shape: 'box' });
const bBadge = S.tutorPointBadgeAt(bBox, 12);
ok('a box\'s number sits OUTSIDE its top-left corner',
   bBadge.x < bBox.x && bBadge.y < bBox.y, JSON.stringify(bBadge));
const bArr = bgeo({ at: [500, 500], shape: 'arrow' });
const aBadge = S.tutorPointBadgeAt(bArr, 12);
ok('an arrow\'s number sits on its TAIL, never on the head it points with',
   aBadge.x === bArr.x1 && aBadge.y === bArr.y1,
   'a disc on the head covers the very thing the arrow is pointing at');
const cBadge = S.tutorPointBadgeAt(bgeo({ at: [500, 500], shape: 'circle' }), 12);
ok('a circle\'s number sits off its left shoulder', cBadge.x < tpW * 0.5);
const uBadge = S.tutorPointBadgeAt(bgeo({ at: [500, 300], shape: 'underline' }), 12);
ok('an underline\'s number sits above where the rule starts', uBadge.y < tpH * 0.5);
ok('a badge for a geometry that could not be built is refused rather than drawn at the origin',
   S.tutorPointBadgeAt(null, 12) === null);

/* =====================================================================
   …and against index.html itself
   ===================================================================== */
section('The tutor\'s finger, against index.html itself');

const POINT_SRC = between('\n   \u{1F449} THE TUTOR POINTS AT THE PAGE',
                          '/* ================= End the tutor\'s finger', 'the tutor\'s finger');

/* THE ONE THAT MATTERS. A gesture in `annotations` is read by the NEXT
   marking run as the student's own work — the paper marks itself against a
   circle the tutor drew, and no screen anywhere says why. */
ok('the gesture is NEVER pushed into annotations',
   !/annotations\.push|annotations\s*=/.test(POINT_SRC),
   'a tutor\'s circle in `annotations` is marked as the student\'s own answer');
ok('…and the flatten the marking reads never draws it',
   !/data-point|tutorPoint/.test(html.slice(html.indexOf('function drawAnnsOnCtx('),
                                            html.indexOf('/* A full-width band of the page'))),
   'drawAnnsOnCtx is what the marking run and the mistake book see');
ok('…and it is not in what gets SAVED',
   !/tutorPoint/.test(html.slice(html.indexOf('function worksheetBody('),
                                 html.indexOf('function worksheetBody(') + 1600)));
ok('it lives in the page SVG as its own node, beside the marking\'s ticks',
   /g\[data-point\]/.test(POINT_SRC) && /'data-point': want/.test(POINT_SRC));
/* `renderOverlay` rebuilds the whole layer on EVERY committed stroke. A node
   rebuilt with it restarts its fade-in, so the finger flashes each time the
   child writes a word — which reads as the app blinking at them. */
ok('a gesture already on the page is left alone when the overlay rebuilds',
   /had\[0\]\.getAttribute\('data-point'\) === want\) return;/.test(POINT_SRC));
/* …and being left alone is only worth anything if the node was never
   DETACHED: taking one out of the document cancels its CSS animation, so
   lifting it out and putting it back flashes exactly as a rebuild does. */
ok('…and the overlay\'s wipe steps over it rather than detaching it',
   /var tutorNodes = Array\.prototype\.slice\.call\(svg\.querySelectorAll\('g\[data-point\], g\[data-work\], g\[data-focus\]'\)\);/.test(html) &&
   // `n !== kept`: the box being typed in is stepped over too, or its caret goes to the front.
   /if \(n !== kept && tutorNodes\.indexOf\(n\) === -1\) svg\.removeChild\(n\);/.test(html) &&
   !/while \(svg\.firstChild\) svg\.removeChild\(svg\.firstChild\);/.test(html),
   'a detached node flashes its way back in every time the child commits a stroke');
ok('…and it is drawn UNDER the student\'s own ink',
   /svg\.insertBefore\(g, svg\.firstChild\);/.test(POINT_SRC) && !/svg\.appendChild\(g\);/.test(POINT_SRC),
   'a finger over a child\'s answer covers the work it is meant to be helping with');
ok('…and the zoom is part of what it is, because the stroke width is baked in',
   /mine\[0\]\.made \+ ':' \+ mine\.length \+ ':' \+ group\.length \+ ':' \+ Math\.round\(Math\.max\(0\.01, scale\) \* 1000\)/.test(POINT_SRC));
/* ONE NODE FOR EVERY MARK ON THE PAGE. A node per mark is a fade-in per
   mark, and the wipe that steps over `g[data-point]` would then be stepping
   over several — so a pair would blink in one at a time rather than arriving
   as the one comparison it is. */
ok('every mark on a page shares ONE node, so a pair fades in together',
   /var g = el\('g', \{ 'data-point': want[\s\S]{0,120}?mine\.forEach\(function \(m\) \{/.test(POINT_SRC) &&
   (POINT_SRC.match(/svg\.insertBefore\(g, svg\.firstChild\);/g) || []).length === 1,
   'two boxes that arrive a beat apart read as two statements rather than one comparison');
/* THE NUMBERING COUNTS THE WHOLE GROUP, not this page's share of it. A pair
   split across a page break must still be ① and ②, or the tutor's own words
   name the wrong one — on a page that looks perfectly convincing. */
ok('…and the numbers are read off the WHOLE group, not off this page',
   /group\.indexOf\(m\) \+ 1/.test(POINT_SRC) && /if \(group\.length > 1\)/.test(POINT_SRC),
   'a pair split over a page break must still be ① and ②, not ① twice');
ok('…and a lone gesture is drawn with NO number at all',
   /if \(group\.length > 1\) \{/.test(POINT_SRC),
   'one gesture must be byte-for-byte the drawing it has always been');
ok('…and the number itself never breathes',
   !/'class': 'tpInk'/.test(between('var num = el(\'text\'', 'g.appendChild(num);', 'the badge\'s number')),
   'a digit fading in and out is a digit nobody can read');
/* ONE `made` FOR THE WHOLE GROUP, pinned in the source rather than on the
   clock: two `Date.now()` calls in the same millisecond agree by luck, so a
   model-level check would pass on the very build that gave each mark its own
   stamp — and each stamp is its own node identity, so each would be its own
   fade-in. */
ok('…and every mark of one group is stamped from ONE reading of the clock',
   (between('function tutorPointShow(pt) {', 'function tutorPointClear()', 'the one writer')
      .match(/Date\.now\(\)/g) || []).length === 1,
   'a stamp per mark is a node per mark, and a fade-in per mark');
/* NO LINE BETWEEN THEM. A magenta rule from one box to the other is struck
   across whatever is printed in between — the very fault the underline's own
   "always level" rule exists to prevent. The tutor's WORDS do the linking. */
ok('and nothing draws a connector between two marks',
   !/connector|joinMarks|linkPoints/i.test(POINT_SRC),
   'a rule drawn from one box to the other crosses the print between them');
ok('…and the breathe SETTLES rather than pulsing for ever',
   /animation: tpBreathe [\d.]+s ease-in-out 3 both;/.test(html),
   'a shape pulsing beside the question a child is working on is one they stop being able to ignore');

/* `pointer-events: none` is the rule `#liveSubs` carries, and for the same
   reason: this sits over a page a child writes on with a stylus. */
ok('it can never swallow a stroke',
   /'pointer-events': 'none'/.test(POINT_SRC) && /\.tutorPoint \{ pointer-events: none;/.test(html));
ok('NOTHING here sets a timer',
   !/setTimeout|setInterval/.test(POINT_SRC),
   'it comes down when the tutor MOVES ON, which is what a real finger does');
ok('the epoch is checked before it is painted',
   /m\.epoch === wsEpoch/.test(POINT_SRC) && /m\.page === p\.num/.test(POINT_SRC),
   'a gesture about the last worksheet standing over this one is the fault every floating box here guards against');
ok('the ink is sized in screen pixels over the zoom, like the pins',
   /3\.6 \/ Math\.max\(0\.01, scale\)/.test(POINT_SRC),
   'a finger that grew with the zoom would cover the question at 400%');
ok('it is painted from renderOverlay, the one function every rebuild goes through',
   /renderPinsOn\(p\);\n\s*renderMarksOn\(p\);\n\s*renderTutorPointOn\(p\);/.test(html));

/* IT COMES DOWN WHEN THE TUTOR MOVES ON, and every one of these is a moment
   it has. Miss one and a finger points at a question nobody is on. */
ok('a new worksheet takes it off', /wsEpoch\+\+;[\s\S]{0,400}?tutorMarksClear\(\);/.test(html));
ok('leaving the worksheet takes it off', /if \(v !== 'ws'\)[^\n]*tutorMarksClear\(\);/.test(html));
ok('the session ending takes it off',
   /liveTutor\.phase = 'closing';\n\s*liveSubsClear\(\);\n\s*tutorMarksClear\(\);/.test(html));
ok('asking for a new hint takes it off BEFORE the new one is built',
   html.indexOf('tutorMarksClear();', html.indexOf('async function askHintAt')) <
   html.indexOf('hints.push(h);', html.indexOf('async function askHintAt')),
   'a finger on the last question while "Thinking…" is up points at the wrong thing');
ok('and a new spoken question takes it off too',
   (html.match(/liveStatus\('Thinking…'\);[\s\S]{0,500}?liveMarksTurn\((?:question|askedQuestion)\);/g) || []).length === 2 &&
   /function liveMarksTurn\(question\) \{[\s\S]{0,900}?tutorMarksClear\(keep\);\n\}/.test(html),
   'the working alone may stay, while the child is asking about that very question');
/* ONE clear for BOTH marks, and every one of those five call sites reaches it.
   Two clear functions with five call sites each is ten chances to forget one,
   and what is forgotten is silent. */
ok('…and that ONE clear takes the finger, working and verified focus down',
   /function tutorMarksClear\(keepWork\) \{\n\s*if \(!keepWork\) tutorMarksFrom = '';\n\s*tutorPointClear\(\);\n\s*if \(!keepWork\) tutorWorkClear\(\);[^\n]*\n\s*tutorFocusClear\(\);\n\}/.test(html),
   'a note about a step, left standing beside a question nobody is on any more');
ok('…and nothing but that one function calls either half, bar the ✕ on the working',
   (html.match(/tutorPointClear\(\)/g) || []).length === 2 &&
   (html.match(/tutorWorkClear\(\)/g) || []).length === 4 && /mthPad\.waiting = null; tutorWorkClear\(\); \}/.test(html) &&
   // Round 6: "How about this one?" names no question, so the note of the last one goes when the answer says which it is.
   /else if \(was && !liveSameQuestion\(was, now\)\) tutorWorkClear\(\);/.test(html),
   'one declaration, the shared clear, the button that puts the note away, and the answer that turns to another question');

/* THE TWO PRODUCERS. A hint carries its gesture in the JSON it already asks
   for; the live tutor opens its spoken reply with a marker. Both are told
   the same thing about being sure. */
ok('the hint ladder asks for a point',
   /"point":\[\{"at":\[412,300\]/.test(html) && /POINTING AT THE PAGE/.test(html));
ok('…and reads it back through the ONE maker',
   /point: tutorPointsMake\(res\.point, p\.num\)/.test(html));
ok('…and keeps it ON the hint, so it is saved and can be shown again',
   /h\.point = out\.point; tutorPointShow\(out\.point\);/.test(html) &&
   /\u{1F449} Show me where to look/u.test(html));
ok('…and the hints are saved WHOLE, so the gesture travels with them',
   // …and one still being read is a call in the air, never a hint to save.
   /hints: hints\.filter\(function \(h\) \{ return !h\.working; \}\),/.test(html.slice(html.indexOf('function worksheetBody()'),
                                   html.indexOf('function bodyByteLength'))));
/* Only the BUTTON scrolls. A live reply points at the page the student is
   already looking at, and a worksheet that scrolled itself while a child was
   writing on it would be the app taking the page away from them. */
ok('only an explicit "show me where" brings the page into view',
   /var shown = tutorPointShow\(h\.point\);[\s\S]{0,160}?if \(shown\) tutorPointReveal\(\);/.test(html) &&
   (html.match(/tutorPointReveal\(\)/g) || []).length === 2,
   'tutorPointReveal is its own declaration plus exactly one caller');
ok('…and the button puts the WORKING back with the finger',
   /if \(h\.work\) tutorWorkShow\(h\.work\);/.test(html),
   'half an explanation put back is a note about a step with nothing pointing at the question');
const HINT_SYS_SRC = between('var HINT_SYS =', 'function hintPromptFor(', 'the hint system prompt');
const LIVE_SYS_SRC = between('You support a live voice tutor.', 'onProgress: function ()', 'the live system prompt');
/* BOTH PROMPTS SAY WHAT A SECOND MARK IS FOR, and both say it the same way:
   a comparison, never a second interesting thing. A model that marks four
   places has told the student nothing about where to look. */
ok('…and both prompts limit multiple locations to a comparison',
   /"point" is a LIST/.test(HINT_SYS_SRC) &&
   /when and only when the student has to COMPARE two places/.test(HINT_SYS_SRC) &&
   /at most TWO focus markers when comparing two printed passages/.test(LIVE_SYS_SRC) &&
   /a page under three boxes says nothing/.test(HINT_SYS_SRC) &&
   /exact short quotation, not guessed coordinates/.test(LIVE_SYS_SRC),
   'a model that boxes four things has said nothing about where to look');
ok('…and live focus names the printed question while saved hint gestures retain their numbering',
   /numbered ① ②/.test(HINT_SYS_SRC) && /printed question label/.test(LIVE_SYS_SRC));
/* …and both PERMIT a second one in the first place. A prompt that carries
   every rule about a pair and never says to write one is the live half of
   this quietly not existing, on a build whose every other pin is green. */
ok('…and both actually ASK for the second mark rather than only ruling on it',
   /you may give a SECOND spot/.test(HINT_SYS_SRC) &&
   /Use at most TWO focus markers when comparing/.test(LIVE_SYS_SRC),
   'every rule about a pair and nothing that says to write one is a feature nobody reaches');
/* 👉 AND THE SAME HOLE WAS UNDER THE FIRST MARK. Every pin above reads
   what the prompts RULE about a gesture, and both of them ruled at length
   — the shapes, the grid, the pair, the cap, the refusal — while neither
   ever said to DRAW one. The pointing paragraph opened by describing a
   field, the working paragraph ended on a reason to leave it out, and the
   hint REQUEST never mentioned "point" at all. So a model read three
   opt-outs and no instruction, and the tutor that can draw boxes almost
   never drew one, on a build whose every other pin was green. */
ok('…and both ASK for the FIRST mark, not only for the second',
   /ALMOST EVERY HINT IS ABOUT SOMETHING PRINTED ON THE PAGE/.test(HINT_SYS_SRC) &&
   /belongs on almost/.test(HINT_SYS_SRC) && /is NOT a rare extra/.test(HINT_SYS_SRC) &&
   /Help the student find the relevant printed words/.test(LIVE_SYS_SRC) &&
   /At the very front, use \[\[focus/.test(LIVE_SYS_SRC),
   'a prompt that only rules on a mark is a tutor that never draws one');
ok('…and both name the everyday things worth marking',
   /the word that decides the question/.test(HINT_SYS_SRC) &&
   /diameter 60 cm/.test(LIVE_SYS_SRC) &&
   /the row of the table/.test(HINT_SYS_SRC) && /Copy wording, numbers, units and punctuation faithfully/.test(LIVE_SYS_SRC),
   'an abstract condition is one a model reads as rarely true; an example is a trigger');
/* …and the OPT-OUT is narrowed to the one thing it means. "If you cannot
   place it exactly" and "if you are not sure" read as a general escape
   hatch, and a model that is never certain takes it every time. The refusal
   is still there — `tutorPointsMake` and `_markAt` refuse an unreadable
   position whatever the prompt says — so narrowing the wording cannot put
   a finger anywhere the code would have allowed it before. */
ok('…and neither opt-out is left as a general escape hatch',
   /The ONE reason to leave "point" out/.test(HINT_SYS_SRC) &&
   /If the words are not readable, omit the marker/.test(LIVE_SYS_SRC) &&
   /A short hint is not a reason/.test(HINT_SYS_SRC) &&
   /a scan or ambiguous match shows a quote card instead/.test(LIVE_SYS_SRC),
   '"if you are not sure" is a door a model that is never sure walks through every time');
ok('…and both ask for WORKING on a question that has steps in it',
   /WRITE IT on any question that has a calculation or a chain of/.test(HINT_SYS_SRC) &&
   /WRITE the working too/.test(LIVE_SYS_SRC) &&
   /genuinely no working to show/.test(HINT_SYS_SRC) &&
   /genuinely no working to show/.test(LIVE_SYS_SRC),
   'a teacher explaining a calculation writes it down; "only when it would help more than words" is a no');
/* …and the method rung is STILL the gate on it. Asking harder for working
   must not reach past the ladder: `tutorWorkShow` refuses it again anyway,
   because a prompt is not a lock, but a prompt that stopped saying so is a
   model inventing the field on a worksheet whose parent switched it off. */
ok('…and the ladder still gates the working, in the prompt as well as the code',
   /Include "work" ONLY when the request says the method/.test(HINT_SYS_SRC),
   'a prompt is not a lock, and one that stops mentioning the lock invites the field anyway');
/* …and NOTHING of this reached the typed chat. `livePointStrip` is called
   from `liveFlush` and nowhere else, so the chat panel has no marker
   consumer at all — marker syntax in CHAT_SYS would print "[[point p3
   412,300 underline]]" to the student as part of the answer. */
const CHAT_SYS_SRC = between('var CHAT_SYS =', 'async function sendChat(', 'the typed chat system prompt');
ok('…and the typed chat is left alone, because nothing there strips a marker',
   (html.match(/livePointStrip\(/g) || []).length === 2 &&
   !/\[\[/.test(CHAT_SYS_SRC) && !/\[\[/.test(between('function worksheetContextRule()', '/* ================= Live tutoring', 'the shared worksheet rule')),
   'a marker written into the typed chat is read by nothing and printed to the student');
ok('…and the live prompt bounds the run of markers it may write',
   /At most TWO focus markers and at most ONE working marker/.test(LIVE_SYS_SRC),
   'an unbounded run is a page under magenta');
ok('BOTH prompts refuse to guess',
   /a finger on the wrong question is worse/.test(HINT_SYS_SRC) &&
   /not guessed coordinates/.test(LIVE_SYS_SRC),
   'a gesture placed on a guess teaches the wrong question with a straight face');
ok('\u2026and both measure on the same 0\u20131000 grid the marking\'s ticks use',
   /0 to 1000/.test(HINT_SYS_SRC) && /0\u20131000 grid/.test(LIVE_SYS_SRC) && /0 to 1000/.test(html.slice(html.indexOf('var MARK_WHERE_RULE'), html.indexOf('var MARK_SYS'))),
   'two grids is a finger that lands somewhere else on one of the two paths');
ok('saved hints retain four shapes while live focus refuses numerical pointing',
   /"circle", "underline", "arrow" or "box"/.test(HINT_SYS_SRC) &&
   /Do not emit numerical point markers/.test(LIVE_SYS_SRC));
ok('the hint is told to point at the QUESTION, never the answer',
   /the QUESTION, never at the answer/.test(HINT_SYS_SRC) && /never quote an answer-key entry/.test(LIVE_SYS_SRC));


/* =====================================================================
   WHY LIVE TUTORING SAID NO
   ===================================================================== */
section('Why live tutoring said no');

ok('the endpoint\u2019s own reason wins over the status map',
   /throw liveSaid\(liveErrorText\(data\) \|\| messages\[response\.status\]/.test(html),
   'three different 429s all read "busy, try again in a little while" and after the sixth lesson that was never going to come true');
ok('\u2026and the map is still there for a refusal with no body of ours',
   /429: 'Live tutoring is busy\. Please try again in a little while\.'/.test(html),
   'a proxy page, a 502, a blocked response');
ok('what comes back off the network is bounded before it is shown',
   /\.replace\(\/\\s\+\/g, ' '\)\.trim\(\)\.slice\(0, 240\)/.test(
     between('function liveErrorText(data) {', 'function closeLiveRemote(', 'the live error reader')));

/* =====================================================================
   ⏱ THE RATIONS ARE OFF, AND THE CARD READS THE SERVER'S OWN NUMBER
   =====================================================================
   Three numbers stood between a child and the live tutor and all three
   are `0` now. The fourth — how long ONE lesson lasts — is not a ration
   and is not removed: the lease expiry, the scheduled sweep and the
   stale-slot rule are all built on it, so an endless one is a paid call
   nothing ever closes.
   ===================================================================== */
const LIVE_SVC = readFileSync(new URL('../functions/live-service.js', import.meta.url), 'utf8');
const LIVE_REPO = readFileSync(new URL('../functions/live-repository.js', import.meta.url), 'utf8');

ok('the three rations are written off, as 0',
   /startsPerDay:\s*0\b/.test(LIVE_SVC) && /globalStartsPerDay:\s*0\b/.test(LIVE_SVC) &&
   /concurrent:\s*0\b/.test(LIVE_SVC),
   'a student told to come back at midnight is the fault this removes');
ok('…and the session’s own length is NOT one of them',
   /durationSeconds:\s*(?!0\b)\d+/.test(LIVE_SVC),
   'a lease with no end is a paid call nobody closes and a bill that runs all night');
ok('every refusal asks capOn first, so a 0 really is off',
   (LIVE_REPO.match(/if \(capOn\(policy\./g) || []).length === 3,
   'one refusal left unguarded is the whole change quietly not happening');
ok('the duration is CLAMPED rather than trusted, and by typeof',
   /typeof n !== 'number' \|\| !Number\.isFinite\(n\)/.test(LIVE_SVC) &&
   /Math\.min\(DURATION_MAX, Math\.max\(DURATION_MIN/.test(LIVE_SVC),
   'Number(null) is 0, so coercing a missing field hands every child a one-minute lesson');
ok('the account’s own lock carries the moment it was taken',
   /leaseAt: now/.test(LIVE_REPO));
ok('…and it goes to the newest start, which is handed the old lesson to close',
   /return \{ \.\.\.lease, replaced \};/.test(LIVE_REPO) && !/lesson_already_active/.test(LIVE_REPO),
   'a goodbye that never arrived refused the pupil for an hour over a lesson they could not see');
/* Read off the THROWS, never the whole file: this section's own comments
   quote the wording being retired, and a check that matched its own
   documentation would go red on the fix and green on the fault. */
const LIVE_THROWS = (LIVE_REPO.match(/throw new LiveError\([\s\S]*?\);/g) || []).join('\n');
ok('the two centre-wide ceilings answer differently',
   /'live_busy'/.test(LIVE_THROWS) && /'daily_limit'/.test(LIVE_THROWS) &&
   !/busy or has reached today/.test(LIVE_THROWS),
   '"in a few minutes" and "at midnight" are different things to be told');

ok('the reply reports the CLAMPED length, never the raw constant',
   /maxDurationSeconds: liveDuration\(/.test(LIVE_SVC),
   'the card would then count towards a number the lease does not end at');
ok('the card reads how long a lesson is off the start reply',
   /liveTutor\.maxSeconds = Number\(answer\.maxDurationSeconds\)/.test(html),
   'maxDurationSeconds was in the reply all along and was thrown away');
const CLOCK_SRC = between("$('liveClock').textContent =", "$('liveHelpLevel').textContent", 'the live clock');
ok('…and no literal ceiling is typed into the clock',
   !/10:00|Up to 10 minutes/.test(CLOCK_SRC) && /liveClockText\(liveMaxSeconds\(\)\)/.test(CLOCK_SRC),
   'the lesson became an hour and the clock still counted towards ten minutes');
ok('a junk length can never SHRINK the clock',
   /Number\.isFinite\(n\) && n >= 1 \? Math\.floor\(n\) : LIVE_MAX_SECONDS_DEFAULT/.test(html),
   'a caption counting towards a number the session does not end at is worse than no caption');

/* ---------------------------------------------------------------------
   …AND MERGING IS WHAT DEPLOYS THE OTHER HALF (v1.33.1)
   ---------------------------------------------------------------------
   Pages ships `index.html` the moment a pull request merges. `functions/`
   only ever reached students through somebody remembering to run
   `firebase deploy`, so the two halves drifted — and drifted silently: the
   card said "Up to 1 hour" while the endpoint was still refusing a seventh
   lesson with wording v1.32.0 had replaced. The whole of the block above
   was live on the page and none of it was live on the server.

   The one change here that could do real damage is the SCOPE.
   `mathgen--app` is shared: the Maths repo's askOpenAi / askKimi run on
   the same project, so a deploy that stopped naming this codebase — or
   that gained `--force` — would take another app's functions off it with
   nothing in this repository to say why.
   --------------------------------------------------------------------- */
const WF_DEPLOY = readFileSync(new URL('../.github/workflows/deploy-functions.yml', import.meta.url), 'utf8');
const WF_CHECKS = readFileSync(new URL('../.github/workflows/checks.yml', import.meta.url), 'utf8');

/* Read the deploy STEP, never the whole file — this block's own comments
   name the flag they forbid, and a check that matched its documentation
   would go green on the fault and red on the fix. Twice now this harness
   has had to learn that (LIVE_THROWS, CLOCK_SRC), and once out loud.
   It is the WHOLE step and not `npx …--non-interactive`: a slice that
   stops at whichever flag happens to be last is a slice a new flag falls
   outside of, and the --force mutant went straight through it. */
const DEPLOY_RUN = ((WF_DEPLOY.match(/name: Deploy the study-buddy-live codebase[\s\S]*?(?=\n      - name:|$)/) || [''])[0])
  .split('\n').filter(l => !l.trim().startsWith('#')).join('\n');

ok('merging main deploys the functions too',
   /branches:\s*\[main\]/.test(WF_DEPLOY) && /'functions\/\*\*'/.test(WF_DEPLOY) &&
   /firebase-tools@\d+\s+deploy/.test(DEPLOY_RUN),
   'the card was a version ahead of the server it was talking to, and nothing said so');
ok('…scoped to this codebase, on a SHARED project',
   /--only\s+'functions:study-buddy-live'/.test(DEPLOY_RUN) &&
   /--project mathgen--app/.test(DEPLOY_RUN),
   'an unscoped deploy reaches the Maths repo’s askOpenAi / askKimi on the same project');
ok('…and never --force',
   !/--force/.test(DEPLOY_RUN),
   '--force deletes whatever the run did not name, which here is another app’s functions');
ok('a missing deploy key WARNS and skips, and never fails the run',
   /::warning title=Functions not deployed/.test(WF_DEPLOY) &&
   /steps\.key\.outputs\.ready == 'yes'/.test(WF_DEPLOY),
   'a red tick on every merge is a red tick people learn to ignore');
ok('the key is shredded whatever happened',
   /if: always\(\)[\s\S]*?rm -f "\$RUNNER_TEMP\/sa\.json"/.test(WF_DEPLOY),
   'a service-account JSON left on a runner is a key left on a runner');
ok('and the functions’ own tests run on every pull request',
   /node --test functions\/test\/\*\.test\.js/.test(WF_CHECKS),
   'they had never run in CI at all, so the half that decides whether a child gets a lesson was unchecked');

/* =====================================================================
   📕 THE MISTAKE BOOK, FILED UNDER THE SYLLABUS
   =====================================================================
   The book was one grid, newest first, behind three chips. After a term
   that is forty cards in no order at all — a list nobody can find anything
   in, which is the same fault the book itself exists to answer.
   ===================================================================== */
section('The mistake book, filed');

const BOOK_SRC = between('\u{1F4D5} THE MISTAKE BOOK, FILED UNDER THE SYLLABUS',
                         'function pracPruneSel()', 'the filed mistake book');

/* A mistake filed by THIS version carries the objective the marking placed
   it under; one filed before carries a topic the marking NAMED and nothing
   else, and `diagItemPlace` places that BY NAME at read time. That is what
   files a whole term's book with no migration running anywhere. */
const heatLo = S.syllabusEntries('science').find(e => e.id === 'heat-flow') ||
               S.syllabusEntries('science').find(e => e.level === 'P5');
const book = (over) => Object.assign({
  id: 'm1', subject: 'science', level: 'P5', docName: 'Term 1 Paper 2',
  number: '12', question: 'Why did the metal spoon feel cold?',
  studentAnswer: 'because metal is cold', feedback: 'Think about where the heat went.',
  verdict: 'wrong', cleared: false, blocks: [], options: []
}, over || {});

S.mistakes = [book({ id: 'a', lo: heatLo.id, sylTopic: heatLo.tkey })];
ok('a mistake filed with its objective keeps it',
   S.mistPlace(S.mistakes[0]).lo === heatLo.id && S.mistPlace(S.mistakes[0]).onList === true);
ok('…and the wording comes from the CATALOGUE, never from the stored row',
   S.mistPlace(S.mistakes[0]).topic === heatLo.topic &&
   S.mistPlace(S.mistakes[0]).loTitle === heatLo.title,
   'an objective renamed in the syllabus is renamed on every card ever filed under it');

S.mistakes = [book({ id: 'b', lo: '', sylTopic: '', topic: heatLo.topic })];
ok('a mistake filed BEFORE any of this is placed by name at read time',
   S.mistPlace(S.mistakes[0]).sylTopic === heatLo.tkey,
   'a term’s book files itself the first time it is opened, with no migration');

S.mistakes = [book({ id: 'c', lo: 'not-a-real-objective', sylTopic: '', topic: 'Something nobody taught' })];
ok('an objective this build has never heard of is shown UNPLACED',
   S.mistPlace(S.mistakes[0]).onList === false && S.mistPlace(S.mistakes[0]).topic === 'Something nobody taught',
   'a row filed under a heading somebody else’s question is in is a lesson filed wrongly for good');

S.mistakes = [book({ id: 'd', subject: '' })];
ok('a mistake with no subject files under one heading of its own',
   S.mistSubjectKey(S.mistakes[0]) === S.MIST_NO_SUBJECT &&
   S.mistSubjectLabel(S.MIST_NO_SUBJECT) === 'No subject');

/* THE SEARCH reads everything the card can SHOW. A question set out in
   BLOCKS keeps its wording there rather than in `question`, so a haystack
   that stopped at `question` would make every rebuilt question — the good
   ones — the only ones nobody can find. */
S.mistakes = [book({ id: 'e', question: '', blocks: [{ type: 'text', text: 'The beaker was heated gently.' }] })];
ok('the search reads a question set out in blocks',
   S.mistHaystack(S.mistakes[0]).indexOf('beaker') >= 0);
S.mistakes = [book({ id: 'f' })];
const hay = S.mistHaystack(S.mistakes[0]);
ok('…and what they wrote, what the buddy said, the paper and the topic',
   ['metal is cold', 'where the heat went', 'term 1 paper 2', heatLo.topic.toLowerCase()]
     .every(t => hay.indexOf(t) >= 0));

S.mistakes = [book({ id: 'g', question: 'heat travels through metal' })];
S.mistQuery = 'heat metal';
ok('every term has to appear, so a second word NARROWS',
   S.mistakesShown().length === 1);
S.mistakes = [book({ id: 'h', question: 'Four Operations: divide 12 by 3' }), book({ id: 'i', question: 'Find the ratio of boys to girls' })];
S.mistQuery = 'ratio';
ok('a term matches from the START of a word: "ratio" does not find "Operations"',
   S.mistakesShown().map(m => m.id).join() === 'i', S.mistakesShown().map(m => m.id).join());
S.mistQuery = 'rat';
ok('…while the start of a word still finds it', S.mistakesShown().map(m => m.id).join() === 'i');
S.mistakes = [book({ id: 'j', number: '12', question: 'Name the metal' }), book({ id: 'k', number: '3', question: 'Name the gas' })];
S.mistQuery = '12';
ok('…and a plain question number finds its card: "12" is Q12', S.mistakesShown().map(m => m.id).join() === 'j', S.mistakesShown().map(m => m.id).join());
S.mistakes = [book({ id: 'g', question: 'heat travels through metal' })];
S.mistQuery = 'heat rabbit';
ok('…and a term that appears nowhere leaves nothing',
   S.mistakesShown().length === 0,
   'a second word that WIDENED is a search box nobody uses twice');
S.mistQuery = '';

/* THE ORDER THE BOOK READS IN, and the flat list is that same order: the
   practice session then works DOWN the book rather than hopping about it. */
const maths = S.syllabusEntries('math')[0];
S.mistakes = [
  book({ id: 'm-new', subject: 'math', level: maths.level, lo: maths.id, sylTopic: maths.tkey, cleared: false }),
  book({ id: 's-late', subject: 'science', lo: '', sylTopic: '', topic: 'Not on any list' }),
  book({ id: 's-first', subject: 'science', lo: heatLo.id, sylTopic: heatLo.tkey })
];
eq('subjects come in the app’s own order, and an unplaced topic is LAST',
   S.mistakesShown().map(m => m.id), ['s-first', 's-late', 'm-new']);
ok('the sections are cut out of that SAME ordered list',
   JSON.stringify(S.mistGroups(S.mistakesShown()).map(g => [g.key, g.n])) ===
   JSON.stringify([['science', 2], ['math', 1]]));
ok('…and `mistGroups` filters nothing at all',
   S.mistGroups(S.mistakesShown()).reduce((n, g) => n + g.n, 0) === 3,
   'a group that quietly dropped a card is a book that prints more questions than it shows');
ok('…and it is PURE — no DOM, no filtering, no re-reading the filters',
   !/document\.|mistFilter|mistQuery|mistakes\b/.test(
     between('function mistGroups(list, how) {', 'function mistFacet(', 'mistGroups')));

/* =====================================================================
   🕒 NEWEST FIRST — the other question the book is opened with
   ---------------------------------------------------------------------
   📚 By topic is the syllabus's own order and is what revising reads DOWN.
   It is the wrong shape entirely for "what did I just get wrong?", because
   the paper marked a minute ago is scattered across whichever headings its
   questions belong to. Every failure here is silent and the book still
   paints.
   ===================================================================== */
section('The mistake book, newest first');

const stamp = (ms) => ({ toMillis: () => ms });
S.mistakes = [
  book({ id: 'newest', subject: 'math', level: maths.level, lo: maths.id, sylTopic: maths.tkey,
         createdAt: stamp(3000) }),
  book({ id: 'middle', subject: 'science', lo: '', sylTopic: '', topic: 'Not on any list',
         createdAt: stamp(2000) }),
  book({ id: 'oldest', subject: 'science', lo: heatLo.id, sylTopic: heatLo.tkey,
         createdAt: stamp(1000) })
];

eq('the default is still the syllabus order, byte for byte',
   S.mistakesShown().map(m => m.id), ['oldest', 'middle', 'newest']);

S.mistSort = 'new';
eq('🕒 newest first puts the paper just marked at the top',
   S.mistakesShown().map(m => m.id), ['newest', 'middle', 'oldest'],
   'a student opens the book to see what they have just got wrong');

/* IT READS THE STAMP, NOT THE ORDER THE READ ARRIVED IN. `loadMistakes`
   asks for `createdAt` descending, so the array index already IS that order
   today — and a sort leaning on it would quietly become something else the
   day that query changed, under a chip still reading "Newest first". */
S.mistakes = [
  book({ id: 'b-old', createdAt: stamp(1000) }),
  book({ id: 'a-new', createdAt: stamp(9000) })
];
eq('…off the STAMP, even when the list arrives the other way round',
   S.mistakesShown().map(m => m.id), ['a-new', 'b-old'],
   'the stamp is the fact; the index is only the tie-break');

/* TWO QUESTIONS FILED IN ONE MARKING RUN share a stamp, so the tie-break is
   what keeps them in PAPER order under it rather than in whatever order the
   read happened to hand them back. */
S.mistakes = [
  book({ id: 'q7', number: '7', createdAt: stamp(5000) }),
  book({ id: 'q9', number: '9', createdAt: stamp(5000) })
];
eq('…and one marking run stays in paper order under it',
   S.mistakesShown().map(m => m.id), ['q7', 'q9']);

/* A MISTAKE FILED BEFORE `createdAt` EVER RESOLVED still has to sort. A
   stamp that will not read is 0, which files it LAST rather than throwing
   the render — the rule `shelfStamp` already follows for the bookcase. */
S.mistakes = [
  book({ id: 'no-stamp' }),
  book({ id: 'stamped', createdAt: stamp(1) })
];
eq('a row with no readable stamp sorts last, never throws',
   S.mistakesShown().map(m => m.id), ['stamped', 'no-stamp']);

/* ONE LIST, NEVER GROUPED. Cut into subjects and topics, the card the
   student opened the book to see is buried under whichever heading it
   belongs to — which is the whole thing this sort exists to avoid. */
S.mistakes = [
  book({ id: 'n-math', subject: 'math', level: maths.level, lo: maths.id, sylTopic: maths.tkey,
         createdAt: stamp(3000) }),
  book({ id: 'n-sci', subject: 'science', lo: heatLo.id, sylTopic: heatLo.tkey,
         createdAt: stamp(2000) })
];
const flatG = S.mistGroups(S.mistakesShown(), 'new');
ok('the chronological list is ONE nameless section, so no heading is drawn',
   flatG.length === 1 && flatG[0].topics.length === 1 && flatG[0].label === '' &&
   flatG[0].topics[0].label === '',
   'renderMistList draws a heading only when there is more than one — a flat list needs no second renderer');
eq('…in exactly the order it was handed, and filtering nothing',
   flatG[0].topics[0].items.map(m => m.id), ['n-math', 'n-sci']);
ok('an empty list is no section at all', S.mistGroups([], 'new').length === 0);
ok('called WITHOUT a sort it is byte-for-byte the grouped book it was',
   JSON.stringify(S.mistGroups(S.mistakesShown()).map(g => g.key)) ===
   JSON.stringify(S.mistGroups(S.mistakesShown(), 'topic').map(g => g.key)) &&
   S.mistGroups(S.mistakesShown()).length === 2,
   'every centre that never touches the chip must read the same book it always did');

/* A SORT HIDES NOTHING, so ✕ Clear the filters must not light up for one,
   and the empty state must not blame a filter nobody set. */
ok('a sort is NOT a filter', S.mistFiltered() === false);

ok('five ways to sort are offered, in one picker beside the filters',
   JSON.stringify(S.MIST_SORTS.map(x => x[0])) === JSON.stringify(['topic', 'new', 'old', 'level', 'subject']) &&
   /mistSelect\(pickRow, 'Sort by', mistSort, MIST_SORTS/.test(html));
ok('…and the renderer passes the sort through', /var groups = mistGroups\(show, mistSort\);/.test(html));
ok('the sort is remembered NOWHERE, the rule the filters follow',
   !/localStorage[^\n]*mistSort|mistSort[^\n]*localStorage/.test(html));

/* =====================================================================
   LEVEL, SUBJECT AND DATE ADDED (v1.107.0)
   Zhi Kai, 22 Dec 2026: "The mistake bank should have sorting options to
   sort or filter level and or subject and date added".
   ===================================================================== */
section('The mistake book, by level, subject and date added');
const noon = (back) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, 12).getTime(); };
const ymd = (back) => { const d = new Date(noon(back)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const shelf = () => [
  book({ id: 'p6-sci-0', level: 'P6', subject: 'science', createdAt: stamp(noon(0)) }),
  book({ id: 'p4-math-3', level: 'P4', subject: 'math', createdAt: stamp(noon(3)) }),
  book({ id: 'p6-math-9', level: 'P6', subject: 'math', createdAt: stamp(noon(9)) }),
  book({ id: 'p4-sci-20', level: 'P4', subject: 'science', createdAt: stamp(noon(20)) }),
  book({ id: 'none-90', level: '', subject: 'science', createdAt: stamp(noon(90)) })
];
const shown = () => S.mistakesShown().map(m => m.id);
S.mistakes = shelf();
S.mistSort = 'old';
eq('oldest first is newest first turned round', shown(), ['none-90', 'p4-sci-20', 'p6-math-9', 'p4-math-3', 'p6-sci-0']);
ok('…and is one list with no headings either', S.mistGroups(S.mistakesShown(), 'old').length === 1);
S.mistSort = 'level';
eq('by level: P3 up to Sec 1, science before maths, newest first; no level last',
   shown(), ['p4-sci-20', 'p4-math-3', 'p6-sci-0', 'p6-math-9', 'none-90']);
eq('…under a heading for each level, and the subject inside it',
   S.mistGroups(S.mistakesShown(), 'level').map(g => [g.label, g.topics.map(t => t.label)]),
   [['P4', ['Science', 'Mathematics']], ['P6', ['Science', 'Mathematics']], ['No level', ['Science']]]);
S.mistSort = 'subject';
eq('by subject: the same the other way round', S.mistGroups(S.mistakesShown(), 'subject').map(g => [g.label, g.topics.map(t => t.label)]),
   [['Science', ['P4', 'P6', 'No level']], ['Mathematics', ['P4', 'P6']]]);
ok('no sort ever drops a card', ['topic', 'new', 'old', 'level', 'subject'].every(k => {
  S.mistSort = k;
  return S.mistGroups(S.mistakesShown(), k).reduce((n, g) => n + g.topics.reduce((x, t) => x + t.items.length, 0), 0) === 5;
}));
S.mistSort = 'new';
S.mistLevel = 'P6';
eq('the level filter', shown(), ['p6-sci-0', 'p6-math-9']);
S.mistSubject = 'math';
eq('…together with the subject', shown(), ['p6-math-9']);
ok('…and Clear filters is offered for them', S.mistFiltered());
S.mistLevel = 'all'; S.mistSubject = 'all';
S.mistDate = 'today'; eq('today', shown(), ['p6-sci-0']);
S.mistDate = 'week'; eq('the last 7 days', shown(), ['p6-sci-0', 'p4-math-3']);
S.mistDate = 'month'; eq('the last 30 days', shown(), ['p6-sci-0', 'p4-math-3', 'p6-math-9', 'p4-sci-20']);
S.mistDate = 'range';
ok('choosing dates hides nothing until a day is picked', shown().length === 5 && !S.mistFiltered());
S.mistFrom = ymd(20); S.mistTo = ymd(3);
eq('both days picked are INSIDE the range', shown(), ['p4-math-3', 'p6-math-9', 'p4-sci-20']);
S.mistFrom = ymd(3); S.mistTo = ymd(20);
eq('…picked back to front it means the same', shown(), ['p4-math-3', 'p6-math-9', 'p4-sci-20']);
S.mistFrom = ''; S.mistTo = ymd(20);
eq('…and one end can be left open', shown(), ['p4-sci-20', 'none-90']);
/* The browser's date box says '2026-12-22' and `new Date` of that is UTC
   midnight, which is 8 in the morning in Singapore. */
ok('a day is the student\'s own day, from its midnight', S.mistDayStart('2026-12-22') === new Date(2026, 11, 22).getTime() &&
   S.mistDayStart('2026-12-31', 1) === new Date(2027, 0, 1).getTime() && S.mistDayStart('rubbish') === 0);
S.mistDate = 'week'; S.mistFrom = ''; S.mistTo = '';
eq('the level picker counts what the date leaves', S.mistLevelFacet().map(f => [f.key, f.n]), [['P4', 1], ['P6', 1]]);
S.mistLevel = 'P6';
eq('…never its own choice, so another level can still be picked', S.mistLevelFacet().map(f => f.key), ['P4', 'P6']);
eq('…and the subject picker counts what the level leaves', S.mistSubjectFacet().map(f => [f.key, f.n]), [['science', 1]]);
eq('every stretch of dates is always offered, counted', S.mistDateFacet().map(f => [f.key, f.n]),
   [['all', null], ['today', 1], ['week', 2], ['month', 4], ['range', null]]);
S.mistakes = shelf().filter(m => m.level === 'P4');
S.mistPruneFilters();
ok('a level nothing is filed under any more falls back to all', S.mistLevel === 'all');
S.mistDate = 'all'; S.mistSort = 'topic';
ok('level, subject and date are always in the bar once there is something to sort',
   /mistSelect\(pickRow, 'Level', mistLevel/.test(html) && /mistSelect\(pickRow, 'Subject', mistSubject/.test(html) &&
   /mistSelect\(pickRow, 'Date added', mistDate/.test(html) && /if \(myMistakes\(\)\.length > 1\) \{\s*mistSelect\(pickRow, 'Sort by'/.test(html));
ok('tapping a tag on a card clears the level and date with the rest, or it could open on nothing',
   (html.match(/mistAnyWhen\(\);/g) || []).length === 6, 'four on the cards and the bar, one when somebody signs out, and one when the other child is chosen');
ok('the next pupil on the same iPad opens their own book on everything', /mcReset\(\);[\s\S]{0,160}mistAnyWhen\(\);\n  mistFilter = 'open'; mistSort = 'topic';/.test(html));
ok('the card says when its question was added', /'Added ' \+ mistWhenText\(stampOf\(m\.createdAt\)\)/.test(html));

// Back to the book the filter cases below were written against.
S.mistakes = [
  book({ id: 'm-new', subject: 'math', level: maths.level, lo: maths.id, sylTopic: maths.tkey, cleared: false }),
  book({ id: 's-late', subject: 'science', lo: '', sylTopic: '', topic: 'Not on any list' }),
  book({ id: 's-first', subject: 'science', lo: heatLo.id, sylTopic: heatLo.tkey })
];

/* THE FILTERS all go through `mistakesShown`, which is still the ONE place
   the visible set is worked out — ✏️ Practise all and 🖨 the sheet both read
   it, and every button that says "all" means every card the student can
   SEE. */
S.mistSubject = 'math';
eq('the subject filter narrows the ONE visible set', S.mistakesShown().map(m => m.id), ['m-new']);
S.mistSubject = 'all';
S.mistTopic = heatLo.tkey;
eq('…and so does the topic', S.mistakesShown().map(m => m.id), ['s-first']);
S.mistTopic = 'all';
S.mistLo = heatLo.id;
eq('…and the objective', S.mistakesShown().map(m => m.id), ['s-first']);
S.mistLo = 'all';

/* A PICKER IS COUNTED AGAINST THE FILTERS ABOVE IT AND NEVER ITS OWN, or
   choosing a topic hides every other topic out of the very list it was
   chosen from. */
S.mistTopic = heatLo.tkey;
ok('the topic picker still offers every topic once one is chosen',
   S.mistTopicFacet().length === 3, JSON.stringify(S.mistTopicFacet().map(f => f.key)));
S.mistTopic = 'all';
S.mistSubject = 'math';
ok('…but it is narrowed by the SUBJECT above it',
   S.mistTopicFacet().length === 1);
S.mistSubject = 'all';

/* A CHOICE THAT IS NO LONGER ON OFFER FALLS BACK, rather than leaving a
   book that shows nothing and says only "try another filter". */
S.mistTopic = 'a topic no card carries any more';
S.mistPruneFilters();
ok('a topic that has gone falls back to "all"', S.mistTopic === 'all');
S.mistSubject = 'english';
S.mistPruneFilters();
ok('…and so does a subject', S.mistSubject === 'all');
/* AND IT IS DONE ON EVERY PAINT, BEFORE THE BAR IS DRAWN. Deleting the
   last card of a topic is the ordinary way a filter goes stale, and it
   goes stale in the one place nobody is looking — so a prune that is only
   ever called by hand is one that never runs, and the book shows nothing
   under a heading no card is filed under any more. */
ok('the prune runs on every paint, before the bar is drawn',
   /function renderMistakes\(\)[\s\S]{0,240}?mistPruneFilters\(\);\s*\n\s*renderMistFilters\(\);\s*\n\s*renderMistList\(\);/.test(html),
   'a filter left standing over a topic that has gone is a book that shows nothing and says only "try another filter"');

ok('the filters are NOT remembered anywhere',
   !/localStorage|sessionStorage/.test(BOOK_SRC),
   'a topic filter that survived a reload is one somebody set last Tuesday and never noticed again');
ok('…and clearing them clears every one',
   /mistSubject = 'all'; mistTopic = 'all'; mistLo = 'all'; mistGap = 'all'; mistQuery = '';/.test(BOOK_SRC));
ok('the search is bounded before it is read',
   /MIST_SEARCH_MAX/.test(BOOK_SRC) && /input\.value\.slice\(0, MIST_SEARCH_MAX\)/.test(html));
/* Typing re-runs the LIST and nothing else: the input is never destroyed,
   so the caret stays put and forty cards' worth of pictures are not torn
   down and rebuilt on every letter. It is honest as well as cheap, because
   no count in the bar reads the query — `mistFacet` stops at its own axis
   and the search is applied after all three. */
ok('typing repaints the list and not the bar',
   /renderMistList\(\);\n\s*syncMistClear\(\);/.test(html) &&
   !/mistQuery = input\.value[\s\S]{0,120}renderMistakes\(\)/.test(html),
   'a search box destroyed on every keystroke takes the caret with it');
ok('…and no facet count reads the query',
   /if \(stage === 'lo'\) return true;/.test(BOOK_SRC),
   'a chip reading "Science (12)" must mean twelve in the book, not twelve matching what is half-typed');
ok('a topic a MODEL named is painted as text, never as markup',
   /op\.textContent = o\.label/.test(html) && !/\.innerHTML = o\.label/.test(html));
S.mistakes = [];
S.mistQuery = ''; S.mistSubject = 'all'; S.mistTopic = 'all'; S.mistLo = 'all';

/* =====================================================================
   🧩 SETTING A MISTAKE OUT AGAIN
   =====================================================================
   One press, on the same line every new mistake goes down.
   ===================================================================== */
section('Setting a mistake out again');

const REDO_SRC = between('✨ THE LINE, JOINED TO THE APP (v1.107.0)',
                         '   THE DIAGNOSTIC \u2014 every question filed under the SYLLABUS',
                         'the line, joined to the app');
ok('it is offered only where it would change something, and never on one already in hand',
   /MistakeClean\.pure\.canClean\(m\) && !\(_mcLine && _mcLine\.status\(m\)\)/.test(REDO_SRC),
   'a read spent redoing work that is done is the one way this button costs something and changes nothing');
ok('the worksheet itself is preferred, and the stored picture is the fallback',
   REDO_SRC.indexOf('await qbSourceFor(m)') < REDO_SRC.indexOf('await mbStoredPage('));
ok('…the PAPER\'S own picture, never a redraw of it', /mbStoredPage\(m\.imageOrig \? await mcOrigUrl\(m, m\.imageOrig\)/.test(REDO_SRC));
const STORED = between('function mbStoredPage(url) {', '/* =====', 'the stored page');
ok('crossOrigin is set BEFORE src',
   STORED.indexOf("img.crossOrigin = 'anonymous';") >= 0 &&
   STORED.indexOf("img.crossOrigin = 'anonymous';") < STORED.indexOf('img.src = url;'),
   'set afterwards it does nothing, the picture loads tainted, and the crop dies when it is CUT rather than when it is loaded');
/* 🖼 THE TEACHER'S LINKS ARE RE-MINTED with the pictures: the old file is
   DELETED straight after, so a stored `imageUrl` left alone points at a
   picture that no longer exists. */
ok('the teacher’s picture links are minted with every new picture',
   /patch\.imageUrl = await mistakePathUrl\(patch\.imagePath\);/.test(REDO_SRC) &&
   /await mistakeFigUrls\(patch\.blocks\)/.test(REDO_SRC));
ok('a mistake removed meanwhile is never written back', /return mistakesCollRef\(\)\.doc\(id\)\.update\(patch\);/.test(REDO_SRC) && !/\.set\(/.test(REDO_SRC));
ok('one press is bounded', /\.slice\(0, MB_REDO_MAX\)/.test(REDO_SRC) && /var MB_REDO_MAX = 8;/.test(REDO_SRC));
ok('more than one asks first, naming the count', /want\.length > 1 && !confirm\('Clean up ' \+ want\.length \+ ' questions/.test(REDO_SRC));
ok('the button says how many it will do', /'Clean up ' \+ some8 \+ ' question'/.test(html),
   'a button pressed to find out whether it had anything to do is one nobody presses');
ok('one card is repainted, never the whole list under the student\'s thumb',
   /old\.parentNode\.replaceChild\(mistakeCard\(m\), old\)/.test(REDO_SRC) && !/renderMistakes\(\)|renderMistList\(\)/.test(REDO_SRC));
ok('signing out empties the line', /mistakes = \[\];\n  mistUnread = false;\n  mcReset\(\);/.test(html));
ok('…and signing in picks up what a closed tab left', /mistakeMirrorCatchUp\(\); mcSweep\(\);/.test(html));

/* =====================================================================
   THE RULER AND THE CROSSHAIR — how a model is told WHERE
   =====================================================================
   Two bugs the tutor's first finger shipped with, and both were silent.

   (1) A child tapped question 12 and was handed a hint about question 11.
       The close-up band runs 220 page units ABOVE the tap and 320 below, so
       the tap sits about two fifths of the way down — and the request said
       "they tapped near the top". The model dutifully read the question at
       the top of the band, which is the question BEFORE the one that was
       tapped, while the pin on screen sat perfectly correctly on 12.

   (2) The underline landed on the wrong line, because the position was being
       ESTIMATED on a photograph carrying no reference marks at all — and
       because HINT_SYS named the picture to measure on by ORDINAL ("the
       second picture") while `hintImagesFor` builds its list conditionally.
       A page whose close-up could not be made puts the PREVIOUS PAGE second.
   ===================================================================== */
section('The ruler and the crosshair');

/* THE CROSSHAIR IS ARITHMETIC, and getting it wrong puts it on a different
   question on a picture that still looks perfectly convincing. */
const tapAt = (pt, kx, ky, off) => S.tapMarkSpot(pt, kx, ky, off);
ok('the tap is converted into the picture’s own pixels',
   JSON.stringify(tapAt({ x: 100, y: 200 }, 2, 2, 0)) === JSON.stringify({ x: 200, y: 400 }));
ok('…and the BAND’s own top is subtracted',
   JSON.stringify(tapAt({ x: 100, y: 200 }, 2, 2, 150)) === JSON.stringify({ x: 200, y: 250 }),
   'a crosshair measured from the page rather than from the band lands off the bottom of the close-up');
ok('a tap that is not a tap is refused rather than drawn at the origin',
   S.tapMarkSpot(null, 2, 2, 0) === null && S.tapMarkSpot({ x: 'x', y: 1 }, 2, 2, 0) === null);

/* THE RULER GOES ON THE COPY AND NOWHERE ELSE. `compositeJpeg` is what the
   marking run, the mistake book, the cover and the printer all read, and a
   grid drawn across a child's printed worksheet would be the same leak
   through a side door the whole answer-key section exists to shut. */
const COMPOSITE_SRC = between('function compositeJpeg(p, maxDim, quality)', 'function bandDataUrl(', 'compositeJpeg');
ok('compositeJpeg is left ALONE — no grid and no crosshair on the picture everything else reads',
   !/drawPageGrid|drawTapMark/.test(COMPOSITE_SRC),
   'a ruler on the marking run’s picture is a ruler on the mistake book’s and on the printer’s');
ok('…so the ruler has a function of its OWN',
   /function pageJpegForModel\(p, maxDim, quality, tap\)/.test(html) &&
   /drawPageGrid\(ctx, out\.width, out\.height\);/.test(html));
ok('the band takes its mark as an OPTIONAL argument, so every older caller is unchanged',
   /function bandDataUrl\(p, yTop, yBottom, quality, mark\)/.test(html) &&
   /mark \? tapMarkSpot\(mark, kx, ky, y0\) : null/.test(html));

/* THE PICTURES A HINT IS ASKED ABOUT. */
const HIMG_SRC = between('function hintImagesFor(p, pt)', '/* WHAT THE TEACHER\'S EXEMPLARS', 'hintImagesFor');
ok('the close-up carries the crosshair',
   /bandJpeg\(p, Math\.max\(0, pt\.y - 220 \* u\), Math\.min\(p\.baseH, pt\.y \+ 320 \* u\), pt\)/.test(HIMG_SRC),
   'a band with no mark on it leaves the model guessing which of the two questions in it was tapped');
ok('the whole page carries the grid AND the crosshair',
   /pageJpegForModel\(p, 1400, null, pt\)/.test(HIMG_SRC));
ok('…and the page BEFORE carries neither',
   /var pv = compositeJpeg\(prev, 1100\);/.test(HIMG_SRC),
   'nothing is measured on the previous page, and a ruler drawn there is an invitation to measure');
ok('every picture is tagged with its ROLE',
   /role: 'band'/.test(HIMG_SRC) && /role: 'page'/.test(HIMG_SRC) && /role: 'prev'/.test(HIMG_SRC));

/* …and the role is what the request reads, so the number it states is the
   number the picture really has. */
const LADDER_SRC = between('async function hintLadderFor(p, pt)', 'var raw = await window.askGemini', 'the hint ladder request');
ok('the whole-page picture is named by the index it REALLY has',
   /indexOf\('page'\)/.test(LADDER_SRC) && /'Measure "point" and "work" on image ' \+ \(pageIdx \+ 1\)/.test(LADDER_SRC),
   'an ordinal is the PREVIOUS PAGE on any worksheet whose close-up could not be built');
ok('…and the prompt itself no longer names a picture by ordinal at all',
   !/the second picture/.test(HINT_SYS_SRC),
   'the gesture was measured against one page’s layout and drawn on another’s, in silence');
ok('THE FALSE LINE IS GONE',
   !/lines\.push\('They tapped near the top/.test(html),
   'the band puts the tap two fifths down, so "near the top" pointed the model at the question BEFORE it');
ok('…and the ring is described as the exact spot instead',
   /The magenta RING drawn on the pictures is the exact spot the student tapped/.test(LADDER_SRC));
ok('the hint REQUEST asks for the mark, not only the system prompt',
   /Include "point": mark the ONE spot/.test(LADDER_SRC) &&
   /Include "work" on any question with a calculation/.test(LADDER_SRC),
   'the field was described in the system prompt and requested by nobody, so it was rarely written');
ok('…and it still refuses the working where the ladder does',
   /Do NOT include "work": the student\\'s help level stops before the method/.test(LADDER_SRC),
   'asking harder for working must not reach past the rung the parent switched off');
ok('…and the request says which question that makes it, both ways round',
   /the question whose number and wording the ring sits inside/.test(LADDER_SRC) &&
   /the question DIRECTLY ABOVE the ring/.test(LADDER_SRC) &&
   /Never the question above that one/.test(LADDER_SRC),
   'a tap on a blank answer line belongs to the question above it, and to nothing further up');

/* THE GRID IS THE APP'S AND NOT THE PAPER'S, and both prompts have to say so:
   a model that reads "300" off the margin into the question it transcribes
   has invented a number in a maths question — and that question then travels
   into the hint, the keyword check and the mistake book. */
ok('the hint prompt says the grid is not part of the worksheet',
   /ARE DRAWN BY THIS APP AND ARE NOT PART OF THE WORKSHEET/.test(HINT_SYS_SRC) &&
   /Never copy a grid number/.test(HINT_SYS_SRC));
ok('…and so does the live one',
   /it is NOT part of the worksheet, so never read a grid number out/.test(html));
ok('hint geometry uses the grid while live focus requires a verified text match',
   /READ IT OFF THE TEAL GRID/.test(HINT_SYS_SRC) && /app highlights only a unique match in the PDF text/.test(LIVE_SYS_SRC));
ok('the live pages go through the ruler, not the plain composite',
   /var data = pageJpegForModel\(p, LIVE_PAGE_PX, LIVE_PAGE_QUALITY, null\);/.test(html),
   'a live reply’s marker is measured in 0–1000 on whatever picture was sent');
ok('the labels are drawn in a colour no worksheet prints, on their own plate',
   /var GRID_TEXT = '#0091aa';/.test(SRC_RULER) && /rgba\(255,255,255,0\.9\)/.test(SRC_RULER),
   'black-on-white numbers in the margin read as something the paper printed');
ok('\u2026and a label always sits ON the line it names',
   /for \(var j = GRID_STEP; j <= 1000 - GRID_STEP; j \+= GRID_STEP\)/.test(SRC_RULER) &&
   /gridLabel\(ctx, String\(j\), w \* j \/ 1000, fs \* 1\.1, fs, 'center'\)/.test(SRC_RULER),
   'a "0" nudged clear of the other "0" in the corner is a calibration mark a few per cent from the line it names');

/* =====================================================================
   THE TUTOR WRITES WORKING ON THE PAGE
   =====================================================================
   "Human teachers can do working on the paper to help the students." So the
   tutor does — two or three lines in the blank space beside the question,
   stopping one step short of the answer.
   ===================================================================== */
section('The tutor\'s working, against index.html itself');

const WORK_SRC = between('\n   ✍️ THE TUTOR WRITES WORKING ON THE PAGE',
                         '/* ================= End the tutor\'s working', 'the tutor\'s working');

/* THE ONE THAT MATTERS, and it is the finger's own rule: working in
   `annotations` is read by the NEXT marking run as the student's own work. */
ok('the working is NEVER an annotation',
   !/annotations\.push|annotations\.splice|annotations\s*=[^=]/.test(WORK_SRC) &&
   /'data-work': want/.test(WORK_SRC),
   'the tutor half-solves the question, the marking agrees with it, and no screen says why');
ok('…and the flattened picture never draws it',
   !/data-work/.test(between('function drawAnnsOnCtx(ctx, kx, ky, anns, pageNum)', '/* The whole page, with every annotation', 'the canvas flatten')),
   'it would be composited into the very picture the marking run reads');
ok('it can never swallow a stroke',
   /'pointer-events': 'none'/.test(WORK_SRC) && /\.tutorWork \{ pointer-events: none;/.test(html));
// Round 6 and 7: two timers, and they take nothing down: a page is not moved, and the chip does not come up, under a hand that writes.
ok('NOTHING here sets a timer that takes it down',
   !/setTimeout|setInterval/.test(WORK_SRC.replace('tutorLookTimer = setTimeout(function () { tutorWorkLook(false, held); }, wait);', '').replace('workStepTimer = setTimeout(renderWorkStep, busy);', '')),
   'it comes down when the tutor MOVES ON, which is what a pencil does');
ok('the epoch is checked before it is painted',
   /w\.epoch === wsEpoch && w\.page === p\.num/.test(WORK_SRC));
ok('it is drawn UNDER the student’s own ink',
   /svg\.insertBefore\(g, svg\.firstChild\);/.test(WORK_SRC) && !/svg\.appendChild\(g\);/.test(WORK_SRC));
ok('a note already on the page is left alone when the overlay rebuilds',
   /had\[0\]\.getAttribute\('data-work'\) === want\) return;/.test(WORK_SRC),
   'a node rebuilt with the overlay restarts its fade-in, so the note flashes on every word written');
ok('it is painted from renderOverlay, the one function every rebuild goes through',
   /renderMarksOn\(p\);\n\s*renderTutorPointOn\(p\);\n\s*renderTutorWorkOn\(p\);/.test(html));
ok('model output is painted as TEXT, never as markup',
   /t\.textContent = line;/.test(WORK_SRC) && !/innerHTML/.test(WORK_SRC));

/* IT SITS ON THE METHOD RUNG — the very rung the drawn bar model sits on. */
ok('the rung is the method rung, and it is the maths pad’s own',
   S.WORK_RUNG === 'method' && S.WORK_RUNG === S.MTH_MODEL_RUNG,
   'working set out IS the method');
const wkAtLevel = level => { S.wsMeta.guidance = level; return S.tutorWorkAllowed(); };
ok('"Nudges only" gets no working', wkAtLevel('nudge') === false);
ok('"Concept & keywords" gets no working', wkAtLevel('concepts') === false);
ok('"How to do it" gets working', wkAtLevel('method') === true);
ok('"The answer" gets working', wkAtLevel('answer') === true);
/* …and the DOOR asks again, because a prompt is not a lock. */
S.wsMeta.guidance = 'nudge';
ok('the ONE door refuses below the method rung, whatever a model returned',
   S.tutorWorkShow({ page: 1, at: { x: 100, y: 100 }, lines: ['1 unit = ?'] }) === false,
   'a hidden field has never been the lock in this app');
S.wsMeta.guidance = 'method';
ok('…and accepts at it',
   S.tutorWorkShow({ page: 1, at: { x: 100, y: 100 }, lines: ['1 unit = ?'] }) === true);
S.tutorWorkClear();

/* IT ALWAYS STOPS ONE STEP SHORT. */
const wkJoin = (v, answerOk) => S.tutorWorkLines(v, answerOk).join(' | ');
ok('below the answer rung the last line must carry a "?"',
   wkJoin(['3 units = 12', '1 unit = ?'], false) === '3 units = 12 | 1 unit = ?');
ok('…and working that ran to the answer is REFUSED, not trimmed',
   wkJoin(['3 units = 12', '1 unit = 4', '5 units = 20'], false) === '',
   'a chain cut short still ends one step further on than it should, and nobody wrote what is left');
ok('…while the top rung may finish the sum',
   wkJoin(['3 units = 12', '1 unit = 4'], true) === '3 units = 12 | 1 unit = 4');
ok('an empty block is nothing at all', wkJoin([], true) === '' && wkJoin(null, true) === '');
ok('blank rows are dropped rather than drawn',
   wkJoin(['3 units = 12', '   ', '1 unit = ?'], false) === '3 units = 12 | 1 unit = ?');
ok('a line longer than the cap, with nowhere to break it, is cut to it',
   S.tutorWorkLines(['x'.repeat(200) + ' ?'], true)[0].length === S.WORK_CHARS_MAX);
const wkMany = S.tutorWorkLines(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h ?'], false);
ok('past the line cap the FIRST rows and the LAST one are kept',
   wkMany.length === S.WORK_LINES_MAX && wkMany[wkMany.length - 1] === 'h ?' && wkMany[0] === 'a',
   'dropping the last row takes away the "?" the student was meant to finish, turning an invitation into a lecture');

/* THE ANCHOR IS NEVER CLAMPED and goes through the marking's own reader. */
const wkMake = (at, ls, answerOk) => S.tutorWorkMake({ at: at, lines: ls }, 1, answerOk);
ok('a position outside the page is REFUSED, never pulled in',
   wkMake([1400, 300], ['1 unit = ?'], false) === null && wkMake([-5, 300], ['1 unit = ?'], false) === null,
   'working beside the wrong question is worse than no working at all');
ok('…and it is the marking’s own reader that says so',
   /var at = _markAt\(spec\.at\);/.test(WORK_SRC));
ok('a page number that is not a page is refused',
   wkMake([100, 100], ['1 unit = ?'], false) !== null &&
   S.tutorWorkMake({ at: [100, 100], lines: ['1 unit = ?'] }, 0, false) === null);
ok('the maker carries NO epoch and NO step, so a hint puts its own back months later at line one',
   !/epoch|\bstep\b/.test(between('function tutorWorkMake(spec, page, answerOk)', '/* ONE STEP AT A TIME', 'the working maker')) &&
   /epoch: wsEpoch/.test(WORK_SRC) && /step: 1, epoch: wsEpoch/.test(WORK_SRC),
   'a block with the step baked into it comes back already half read');
ok('a caller that forgets the answer rung gets the STRICT answer',
   S.tutorWorkMake({ at: [100, 100], lines: ['1 unit = 4'] }, 1) === null,
   'the safe default is the one that cannot hand over the answer');

/* THE BOX, on the other hand, IS nudged — a note half off the page is simply
   unreadable, and a centimetre cannot change which question it is beside. */
const wkGeom = (at, ls) => S.tutorWorkGeom(S.tutorWorkMake({ at: at, lines: ls }, 1, true), 1000, 1400);
const wkFar = wkGeom([990, 990], ['3 units = 12', '1 unit = 12 ÷ 3']);
ok('a note asked for in the bottom-right corner still lands ON the page',
   wkFar.x >= 0 && wkFar.y >= 0 && wkFar.x + wkFar.w <= 1000.001 && wkFar.y + wkFar.h <= 1400.001,
   JSON.stringify(wkFar));
const wkNear = wkGeom([100, 100], ['3 units = 12']);
ok('…and one with room is left where it was asked for',
   Math.abs(wkNear.x - 100) < 0.001 && Math.abs(wkNear.y - 140) < 0.001, JSON.stringify(wkNear));
ok('the box is as wide as its longest row',
   wkGeom([100, 100], ['xxxxxxxxxxxxxxxxxxxxxxxxxxxx ?']).w > wkGeom([100, 100], ['x ?']).w);
ok('…and as tall as it has rows',
   wkGeom([100, 100], ['a', 'b', 'c ?']).h > wkGeom([100, 100], ['a ?']).h);
ok('a geometry with no page is refused rather than drawn at nothing',
   S.tutorWorkGeom({ at: { x: 1, y: 1 }, lines: ['?'] }, 0, 100) === null);

/* =====================================================================
   ✍️ ONE STEP AT A TIME, IN A SMALLER NOTE
   A tutor writes a line, the child works, and the next line goes down when
   it is asked for. The block used to be drawn whole — six lines at 44
   characters, which at the old text height was a note most of the way
   across the paper AND the entire method handed over in one go.
   ===================================================================== */
section('The tutor\'s working, one step at a time');

/* THE NOTE IS SMALLER, and it is pinned against the numbers it replaced
   rather than merely "being a number": every one of these was raised once
   and a note that creeps back to the old size is the reported fault
   returning with every check still green. */
ok('the note is drawn smaller than it was',
   S.WORK_SIZE < 0.032 && S.WORK_LEAD < 1.5 && S.WORK_PAD < 0.7,
   'the text height, the line step and the padding all came down');
ok('…and holds fewer lines, none of them a sentence',
   S.WORK_LINES_MAX < 6 && S.WORK_CHARS_MAX <= 44,       // 34 cut "125 + 125 + 125 + 125 + 1250" through its last number
   'four short steps is a margin note; six long ones is the whole solution');
ok('…and can never run across the page',
   S.WORK_MAX_W <= 0.6 && /Math\.min\(W \* WORK_MAX_W,/.test(WORK_SRC),
   'a generous character width and a long line between them drew a note nearly the width of the paper');
/* THE CAP IS A GUARD, NOT A SQUEEZE: a line as long as the tutor is asked for
   (34) comes out INSIDE it at the full size. A longer one is written smaller, so
   that it fits its box: nothing is ever clipped. */
const wkWide = n => S.tutorWorkGeom(S.tutorWorkMake({ at: [100, 20], lines: ['x'.repeat(n - 2) + ' ?'] }, 1, true), 1000, 1400);
const wkWidest = wkWide(34), wkLongest = wkWide(S.WORK_CHARS_MAX);
ok('…and a line of the length that is asked for fits inside that cap at the full size',
   wkWidest.w < 1000 * S.WORK_MAX_W - 0.001 && wkWidest.size === 1000 * S.WORK_SIZE, wkWidest.w);
ok('…and a longer one is written smaller, never out of its box',
   wkLongest.w <= 1000 * S.WORK_MAX_W + 0.001 && wkLongest.size < wkWidest.size && wkLongest.size > wkWidest.size * 0.75 &&
   S.WORK_CHARS_MAX * wkLongest.size * S.WORK_CHAR_W + wkLongest.pad * 2 <= wkLongest.w + 0.001, JSON.stringify(wkLongest));
const wkChinese = S.tutorWorkGeom(S.tutorWorkMake({ at: [100, 20], lines: ['坚持 = 一直做下去，不放弃 ?'] }, 1, true), 1000, 1400);
ok('…and a Chinese line has a box as wide as its characters',
   wkChinese.w >= wkChinese.pad * 2 + 11 * wkChinese.size + 5 * wkChinese.size * 0.5, JSON.stringify(wkChinese));
ok('a line that must be cut is cut between numbers, and says so',
   S.tutorWorkFit('Total = 125 + 125 + 125 + 125 + 1250') === 'Total = 125 + 125 + 125 + 125 + 1250' &&
   S.tutorWorkFit('Total cost of the pens = 1250 + 1250 + 12500 + 125') === 'Total cost of the pens = 1250 + 1250 +…' &&
   S.tutorWorkFit('Total cost of all pens = 1250 + 1250 + 1250 + 12') === 'Total cost of all pens = 1250 + 1250 + 1250…',
   [S.tutorWorkFit('Total cost of the pens = 1250 + 1250 + 12500 + 125'), S.tutorWorkFit('Total cost of all pens = 1250 + 1250 + 1250 + 12')].join(' | '));

/* THE NOTE IS KEPT OFF THE PRINT AND THE INK, and beside its own question. */
const wkNote = { at: { x: 100, y: 200 }, lines: ['3 units = 12', '1 unit = 12 ÷ 3', '5 units = ?'] };
const wkWas = S.tutorWorkGeom(wkNote, 600, 850), wkHits = (g, b) => b.x2 > g.x && b.x < g.x + g.w && b.y2 > g.y && b.y < g.y + g.h;
const wkLine = { x: 40, y: wkWas.y + 10, x2: 560, y2: wkWas.y + 24 };
const wkBig = S.tutorWorkGeom({ at: wkNote.at, lines: wkNote.lines }, 3000, 4250);
ok('a note with nothing under it stays where it was asked for', S.tutorWorkSpot(wkNote, 600, 850, [{ x: 40, y: 10, x2: 560, y2: 30 }]) === null);
const wkMoved = S.tutorWorkGeom({ ...wkNote, spot: S.tutorWorkSpot(wkNote, 600, 850, [wkLine]) }, 600, 850);
ok('a note over a printed line slides just clear of it', !wkHits(wkMoved, wkLine) && Math.hypot(wkMoved.x - wkWas.x, wkMoved.y - wkWas.y) <= 120, JSON.stringify(wkMoved));
ok('…and it is the WHOLE note that is clear, not only the lines showing yet',
   !wkHits(S.tutorWorkGeom({ ...wkNote, step: 3, spot: S.tutorWorkSpot(wkNote, 600, 850, [{ x: 40, y: wkWas.y + wkWas.h - 6, x2: 560, y2: wkWas.y + wkWas.h + 6 }]) }, 600, 850),
     { x: 40, y: wkWas.y + wkWas.h - 6, x2: 560, y2: wkWas.y + wkWas.h + 6 }));
ok('a page as big as a photo moves it as far, in its own bigger points',
   !wkHits(S.tutorWorkGeom({ ...wkNote, step: 3, spot: S.tutorWorkSpot(wkNote, 3000, 4250, [{ x: wkBig.x, y: wkBig.y, x2: wkBig.x + wkBig.w, y2: wkBig.y + 300 }]) }, 3000, 4250), { x: wkBig.x, y: wkBig.y, x2: wkBig.x + wkBig.w, y2: wkBig.y + 300 }));
ok('a page with no clear place keeps it where it was asked for', S.tutorWorkSpot(wkNote, 600, 850, [{ x: 0, y: 0, x2: 600, y2: 850 }]) === null);
/* AND IT REALLY IS SMALLER ON THE PAGE, measured rather than asserted. */
const wkNow = S.tutorWorkGeom(
  S.tutorWorkMake({ at: [100, 100], lines: ['3 units = 12', '1 unit = 12 ÷ 3', '5 units = ?'] }, 1, true), 1000, 1400);
ok('a three-line note is a fraction of the page it used to cover',
   wkNow.w < 1000 * 0.45 && wkNow.h < 1400 * 0.1,
   JSON.stringify({ w: Math.round(wkNow.w), h: Math.round(wkNow.h) }));

/* THE MAKER MAKES THE WHOLE METHOD; THE DOOR STARTS IT AT LINE ONE. */
const wkThree = () => S.tutorWorkMake({ at: [100, 100], lines: ['a', 'b', 'c ?'] }, 1, false);
ok('a block that has never been SHOWN draws all of its lines',
   S.tutorWorkSteps(wkThree()) === 3,
   'nothing has begun revealing it, so there is nothing to hold back');
ok('a step that is not a number shows everything',
   S.tutorWorkSteps({ lines: ['a', 'b'], step: 'two' }) === 2 &&
   S.tutorWorkSteps({ lines: ['a', 'b'], step: 0 }) === 2,
   'a note one line too long is still the method; one showing none is an empty box on a child’s paper');
ok('…and a step past the end is the end',
   S.tutorWorkSteps({ lines: ['a', 'b'], step: 99 }) === 2);
ok('an empty block has no steps at all', S.tutorWorkSteps({ lines: [] }) === 0 && S.tutorWorkSteps(null) === 0);

S.wsMeta.guidance = 'method';
ok('the ONE door starts the note at its FIRST line',
   S.tutorWorkShow(wkThree()) === true && S.tutorWork.step === 1 && S.tutorWorkSteps(S.tutorWork) === 1,
   'the whole method drawn at once is the method handed over rather than shown');
ok('…so a hint’s saved block puts itself back at line one months later',
   !('step' in wkThree()),
   'a block with the step baked in comes back already half read');
ok('there is more to come, and the advancer says so',
   S.tutorWorkMore() === true && S.tutorWorkNext() === true && S.tutorWorkSteps(S.tutorWork) === 2);
ok('…and it stops at the last line rather than counting past it',
   S.tutorWorkNext() === true && S.tutorWorkSteps(S.tutorWork) === 3 &&
   S.tutorWorkMore() === false && S.tutorWorkNext() === false,
   'a control that reports a move it did not make is a button that does nothing');
ok('…and the whole note can be read again from the start',
   S.tutorWorkRestart() === true && S.tutorWorkSteps(S.tutorWork) === 1 && S.tutorWorkRestart() === false);

/* THE GEOMETRY GROWS DOWNWARDS AND NOWHERE ELSE. */
const wkAt = (ls, step) => {
  const w = S.tutorWorkMake({ at: [300, 300], lines: ls }, 1, true);
  w.step = step;
  return S.tutorWorkGeom(w, 1000, 1400);
};
const wkS1 = wkAt(['3 units = 12', '1 unit = 12 ÷ 3', '5 units = ?'], 1);
const wkS3 = wkAt(['3 units = 12', '1 unit = 12 ÷ 3', '5 units = ?'], 3);
ok('the note is TALLER at step three than at step one',
   wkS3.h > wkS1.h && wkS1.lines.length === 1 && wkS3.lines.length === 3,
   'growing downwards is what makes the stepping read as one note filling in');
ok('…and exactly as WIDE, so it never shuffles sideways under a child reading it',
   Math.abs(wkS1.w - wkS3.w) < 0.001,
   'the width is measured on the WHOLE block and the height on what shows');
ok('…and its top-left corner never moves',
   Math.abs(wkS1.x - wkS3.x) < 0.001 && Math.abs(wkS1.y - wkS3.y) < 0.001);
/* THE CLAMP IS AGAINST THE BLOCK'S FULL HEIGHT. Clamped against what is
   DRAWN, a note near the foot of the page is pushed upwards a line at a
   time as it fills in — the note crawling up the paper while it is read. */
const wkFoot = step => {
  const w = S.tutorWorkMake({ at: [980, 100], lines: ['a', 'b', 'c', 'd ?'] }, 1, true);
  w.step = step;
  return S.tutorWorkGeom(w, 1000, 1400);
};
const wkLowA = wkFoot(1);
const wkLowB = wkFoot(4);
ok('a note near the foot of the page does not crawl upwards as it fills in',
   /if \(y \+ full > H\) y = H - full;/.test(WORK_SRC) &&
   wkLowA.y < 1400 * 0.98 &&            // the clamp really bit, or this proves nothing
   Math.abs(wkLowA.y - wkLowB.y) < 0.001 && wkLowB.y + wkLowB.h <= 1400.001,
   JSON.stringify({ one: Math.round(wkLowA.y), four: Math.round(wkLowB.y) }));
ok('a bottom-corner note still lands ON the page at every step',
   [1, 2, 3, 4].every(k => {
     const g = S.tutorWorkGeom(Object.assign(S.tutorWorkMake({ at: [995, 995], lines: ['a', 'b', 'c', 'd ?'] }, 1, true), { step: k }), 1000, 1400);
     return g.x >= 0 && g.y >= 0 && g.x + g.w <= 1000.001 && g.y + g.h <= 1400.001;
   }));

/* THE NOTE SAYS THERE IS MORE. It takes no pointer, so the thing that
   advances it is elsewhere on the screen — and a child shown one line with
   nothing to say a second exists has been handed a method that stops in the
   middle, which reads as the tutor having finished. */
ok('the note reports which step it is on while more remain',
   wkS1.more === true && wkS1.done === 1 && wkS1.total === 3 &&
   /if \(g0\.more\) \{/.test(WORK_SRC) && /' of ' \+ g0\.total/.test(WORK_SRC));
ok('…and says nothing once it is finished', wkS3.more === false);
ok('the step is part of the drawn node’s identity',
   /w\.made \+ ':' \+ tutorWorkSteps\(w\) \+ ':'/.test(WORK_SRC),
   'a `want` built from the stamp and the zoom alone leaves the note on one line for ever while the chip counts up');

/* THE CHIP — the ONE control that fills the note in. */
ok('the chip can never swallow a stroke',
   /#workStep \{[^}]*pointer-events: none;/.test(html) && /#workStep button \{ pointer-events: auto;/.test(html),
   'the bar is wider than the buttons in it, and it sits over a page a child writes on with a stylus');
ok('a ONE-line note gets no chip at all',
   /w\.lines && w\.lines\.length > 1/.test(WORK_SRC),
   'there is nothing to reveal, so a control offering to reveal it does nothing');
ok('the chip is repainted wherever the step moves, from the ONE sync',
   /function syncTutorWork\(\) \{ pages\.forEach\(renderTutorWorkOn\); renderWorkStep\(\); \}/.test(WORK_SRC),
   'a step moved without the chip repainted is a chip counting a line that is not there');
ok('…and it offers the note again rather than vanishing at the last step',
   /From the start/.test(WORK_SRC) && /tutorWorkRestart\(\)/.test(WORK_SRC));
ok('the chip is lifted clear of the maths pad and the keyword check on a phone',
   // Measured for real, at every size, in qa/regress/look-floats.mjs.
   /if \(step\) \{\n\s*step\.style\.bottom = from\(stepAt\);/.test(html),
   'a chip buried under the maths pad is the one control that fills the working in, unreachable');
ok('every DOM call in the chip is defensive',
   /typeof \$ === 'function' \? \$\('workStep'\) : null/.test(WORK_SRC),
   'the harnesses run slices of this file with a mock document');

/* BOTH PROMPTS ASK FOR STEPS, and both are told the lines are revealed one
   at a time — a model that does not know that writes half a step per line. */
ok('HINT_SYS says the lines are revealed one at a time',
   /REVEALED ONE AT A TIME/.test(HINT_SYS_SRC) && /At most 4 lines, at most 34 characters each/.test(HINT_SYS_SRC));
ok('…and the live prompt says it too',
   /REVEALED ONE AT A TIME/.test(LIVE_SYS_SRC) && /at most 4 lines, at most 34 characters each/.test(LIVE_SYS_SRC));
ok('…and the ladder’s own request asks for four short lines, stepped',
   /at most FOUR short/.test(LADDER_SRC) && /ONE AT A TIME/.test(LADDER_SRC));

/* THE TWO PRODUCERS. */
ok('the hint ladder asks for working only where the ladder allows it',
   /if \(tutorWorkAllowed\(\)\) \{/.test(LADDER_SRC) &&
   /Do NOT include "work": the student/.test(LADDER_SRC));
ok('…and states the "?" rule when the answer rung is shut',
   /mthAnswerAllowed\(\) \? '' : 'Its LAST line must contain/.test(LADDER_SRC));
ok('…and reads it back through the ONE maker',
   /work: tutorWorkMake\(res\.work, p\.num, mthAnswerAllowed\(\)\)/.test(html),
   'the ladder is read in the ONE place that reads it, never tested a second time here');
/* ↻ PRACTISE AGAIN is the tutor moving on too: it clears the hints, and a
   finger or a note from one of them left on the page belongs to a hint that
   no longer exists. */
ok('starting the worksheet again takes both marks off with the hints',
   /tutorMarksClear\(\);\s*\/\/ the hints have gone/.test(html));
ok('a hint that carries working and NO gesture still gets its button',
   /if \(h\.point \|\| \(h\.work && tutorWorkAllowed\(\)\)\) \{/.test(html) &&
   /h\.point \? '\u{1F449} Show me where to look' : '\u270D\uFE0F Show the working again'/u.test(html),
   'a button drawn only for the finger leaves that working with no way back onto the page');
ok('the hint saves its working only when the door really drew it',
   /if \(out\.work && tutorWorkShow\(out\.work\)\) h\.work = out\.work;/.test(html),
   'a block saved on a hint the ceiling refused comes back the next time the worksheet opens');
ok('HINT_SYS asks for the field, with the white-space and the "?" rules',
   /"work":\{"at":\[560,120\]/.test(HINT_SYS_SRC) &&
   /EMPTY WHITE SPACE/.test(HINT_SYS_SRC) &&
   /IT MUST STOP/.test(HINT_SYS_SRC) &&
   /LAST line always contains a "\\u003f"|LAST line always contains a "\?"/.test(HINT_SYS_SRC));
ok('the live tutor is given a working marker of its own',
   /\[\[work p3 560,120 \| 3 units = 12/.test(LIVE_SYS_SRC) &&
   /LAST line always contains a "\?"/.test(LIVE_SYS_SRC));
ok('…and both prompts put the working in WHITE SPACE, never over the question',
   /EMPTY WHITE SPACE/.test(HINT_SYS_SRC) && /EMPTY WHITE SPACE/.test(LIVE_SYS_SRC),
   'a note printed over the question is the question taken away');

/* =====================================================================
   CHUNG GPT
   ===================================================================== */
section('Chung GPT');

ok('the assistant is called Chung GPT', /function aiEngineName\(\)\s*\{\s*return 'Chung GPT'/.test(html));
ok('…and every student-facing surface goes through that one function',
   !/Your buddy|your buddy/.test(html), 'the old name is still in the file');
ok('the face is drawn in code, so it needs no network at all',
   /var CHUNG_SVG\s*=/.test(html) && !/CHUNG_SVG[\s\S]{0,2000}<image/.test(html));

const svg = html.slice(html.indexOf('var CHUNG_SVG'), html.indexOf('function chungAvatar'));
/* The avatar is on screen a dozen times at once, so an `id` in it means
   every `url(#…)` after the first resolves against the wrong element — and
   the shape wearing it comes out as nothing at all. */
ok('the drawing carries no id, so a dozen copies cannot collide', !/\bid=/.test(svg));
ok('…and no gradient or filter that would need one',
   !/<(linear|radial)Gradient|<filter|url\(#/.test(svg));
/* Pinned on WHAT IS THERE rather than on a coordinate, so the drawing can
   be redrawn without the harness going red for a face that is simply
   better. */
ok('the face has two lenses, a frame and a collared shirt',
   (svg.match(/<rect x="/g) || []).length >= 2 && /stroke="#C7A47F"/.test(svg) && /#3E7C6B/.test(svg));
ok('it blinks, and the lid is scaled from its OWN top rather than the canvas’s',
   /\.cgLid\s*\{[^}]*transform-box:\s*fill-box/.test(html) &&
   /@keyframes cgBlink/.test(html));
ok('…and everything that moves stops for prefers-reduced-motion',
   /@media \(prefers-reduced-motion: reduce\)[\s\S]{0,400}\.cgFace/.test(html));
/* THE LIVE ORB (v1.20.0): the tutor drawn as the centre's logo in SAND — a
   particle model stepped in JS and drawn on a canvas. What is pinned here is
   what the live harness cannot see: the stylesheet still knows the states
   the JS paints, the colours are the logo's own, the shape is the ARTWORK (a
   mask read off the logo, not a sketch), the motion is a frame loop and
   never a timer, the float never takes a pointer, and reduced motion is
   honoured. */
const orbBlock = html.slice(html.indexOf('/* ---- THE LIVE ORB'), html.indexOf('/* ---- NO "LET ME CHECK"'));
ok('the live orb has a state for idle, thinking, talking, listening, connecting, muted and closing',
   orbBlock.length > 2000 && ['logo', 'thinking', 'talking', 'listening', 'connecting', 'muted', 'closing'].every(st => orbBlock.includes("'" + st + "'")) &&
   /\.liveOrb\[data-state="thinking"\] \.orbCap \{ opacity: 1; \}/.test(html));
ok('…its sand wears the logo’s teal and magenta, and its shape is the logo’s own mask',
   /LIVE_ORB_TEAL = '#5090a0'/.test(html) && /LIVE_ORB_MAGENTA = '#c00080'/.test(html) &&
   /LIVE_ORB_MASK = '[0-9a-f.|]{500,}'/.test(html) && /LIVE_ORB_STRIDE = 1;/.test(html) && /LIVE_ORB_STRIDE_FLOAT = 2;/.test(html));
ok('…the settled logo is SOLID: one grain per cell at the cell\'s centre, drawn wide enough to cover it, no jitter at rest, snapped exactly home, and no idle gust',
   /LIVE_ORB_GRAIN_COVER = 0\.7[1-9]\d*;/.test(html) && /LIVE_ORB_IDLE_GUSTS = false;/.test(html) && /LIVE_ORB_SNAP = 0\.0\d+;/.test(html) &&
   /if \(cell\.px % stride \|\| cell\.py % stride\) continue;/.test(orbBlock) && /\(cell\.px \+ stride \/ 2\) \* scale/.test(orbBlock) &&
   /var jitter = ring \? 60 : state === 'talking' \? 40 : 0;/.test(orbBlock) && /if \(state === 'logo' && LIVE_ORB_IDLE_GUSTS\)/.test(orbBlock) &&
   /function liveOrbBroken\(state\)/.test(orbBlock) && /radius \* \(1 \+ \(g\.sz - 1\) \* sandy\)/.test(orbBlock) &&
   /LIVE_ORB_GRAIN_COVER \* unit/.test(orbBlock));
ok('…and the sand sits inside a floating GLASS SPHERE with a shadow beneath it, both still under reduced motion',
   ['.liveOrb .orbBody {', '.liveOrb .orbGlass {', '.liveOrb .orbGloss {', '.liveOrb .orbShadow {', '@keyframes orbFloat {', '@keyframes orbShadow {'].every(rule => html.includes(rule)) &&
   /\.liveOrb \.orbGlass \{[^}]*radial-gradient/.test(html) && /\.liveOrb \.orbGlass \{[^}]*backdrop-filter: blur/.test(html) &&
   /\.liveOrb \.orbShadow \{[^}]*top: calc\(98 \* var\(--u\)\)/.test(html) && /\.liveOrb\[data-state="thinking"\] \{ --halo: /.test(html) &&
   /\.liveOrb\[data-state="talking"\] \{ --halo: /.test(html) && /\.liveOrb \.orbBody, \.liveOrb \.orbShadow \{ animation: none; \}/.test(html) &&
   (html.match(/<span class="orbShadow"><\/span><span class="orbBody"><span class="orbGlass"><\/span><canvas class="orbStage"(?: id="liveOrbStage")?><\/canvas><span class="orbGloss"><\/span><span class="orbCap">Thinking<\/span><\/span>/g) || []).length === 2);
ok('…it is drawn on a canvas by ONE requestAnimationFrame loop, never a timer',
   /<canvas class="orbStage" id="liveOrbStage"><\/canvas>/.test(html) && /<canvas class="orbStage"><\/canvas>/.test(html) &&
   /function liveOrbFrame\(/.test(orbBlock) && !/setTimeout|setInterval/.test(orbBlock) &&
   (orbBlock.match(/requestAnimationFrame\(liveOrbFrame\)/g) || []).length === 2);
ok('…the floating orb never takes a pointer, and never prints',
   /#liveOrbFloat \{[^}]*pointer-events: none/.test(html) && /@media print \{ #liveOrbFloat \{ display: none !important; \} \}/.test(html));
ok('…and it stands still for prefers-reduced-motion',
   /function liveOrbMotionOk\(\) \{[^}]*prefers-reduced-motion: reduce/.test(orbBlock) && /if \(alive && liveOrbMotionOk\(\)\)/.test(orbBlock) &&
   /if \(!motion\) \{ liveOrbSettle\(/.test(orbBlock));
ok('a speech bubble has a tail, drawn as two triangles so it keeps its outline',
   /\.speech::before[\s\S]{0,200}border-right-color/.test(html) &&
   /\.speech::after[\s\S]{0,200}border-right-color/.test(html));
/* One face per RUN of messages. A column of five identical faces down the
   side of a panel is a sheet of stickers, not somebody talking. */
ok('the face is drawn once per run of replies, not once per bubble',
   /chungSays\(b, !prev \|\| prev\.who === 'me'/.test(html));
ok('…and once per hint card rather than once per rung',
   /chungSays\(txt, ri === 0\)/.test(html));


/* =====================================================================
   PRACTISING THE MISTAKES, AND THE PRINTED SHEET
   ===================================================================== */
section('Practising the mistakes');

/* The session paints as it goes, so it is given a screen to paint on and a
   toast that goes nowhere — this section is about WHICH questions it
   practises, not what the panel looks like. */
S.$ = () => ({ innerHTML: '', textContent: '', style: {}, value: '',
               classList: { add: noop, remove: noop }, appendChild: noop,
               addEventListener: noop, focus: noop });
S.toast = noop;

S.mistakes = [
  { id: 'a', cleared: false, marks: '0/2', question: 'one' },
  { id: 'b', cleared: false, marks: '1/3', question: 'two' },
  { id: 'c', cleared: true,  marks: '0/1', question: 'three' }
];
S.mistFilter = 'open';
S.pracSel = {};

eq('"still to redo" shows only what is not cleared', S.mistakesShown().map(m => m.id), ['a', 'b']);
S.mistFilter = 'all';
eq('"everything" shows the lot', S.mistakesShown().map(m => m.id), ['a', 'b', 'c']);

/* Every button that says "all" means every card the student can SEE.
   Practising or printing questions hidden behind a filter is the one
   outcome nobody could have predicted from the button they pressed. */
S.mistFilter = 'open';
S.pracSel = { a: 1, c: 1 };
eq('a tick on a card the filter has hidden is not in the selection',
   S.pracSelectedIds(), ['a']);
S.pracPruneSel();
eq('…and it is pruned away rather than left to come back',
   Object.keys(S.pracSel), ['a']);

S.pracSelectAll(true);
eq('pick every one picks what is on screen and nothing else',
   Object.keys(S.pracSel).sort(), ['a', 'b']);
S.pracSelectAll(false);
eq('…and clearing clears', Object.keys(S.pracSel), []);

/* A question with nothing chosen must not open an empty session. */
S.pracStart([]);
eq('practising nothing does not start a session', S.prac, null);
S.pracStart(['a', 'zzz']);
eq('an id whose mistake has gone is dropped rather than crashing the session',
   S.prac.ids, ['a']);
S.prac = null;

/* Ruled space sized by what the question was WORTH — a 1-mark answer must
   not get the room a 4-mark one needs, and a 4-mark one must not be given
   two lines. */
eq('a 1-mark question still gets two lines to write on', S.mwsLines({ marks: '0/1' }), 2);
eq('a 4-mark question gets four', S.mwsLines({ marks: '0/4' }), 4);
eq('a question with no marks recorded falls back to two', S.mwsLines({ marks: '' }), 2);
eq('a huge allocation is capped rather than filling a page with rules',
   S.mwsLines({ marks: '0/40' }), 6);

/* A multiple-choice question is answered with a number in a bracket, the
   way a printed paper sets it — never on ruled lines. */
eq('an MCQ on the printed sheet is an MCQ', S.mwsIsMcq({ type: 'mcq' }), true);
eq('a written question is not', S.mwsIsMcq({ type: 'open', question: 'Explain why.' }), false);
eq('nothing is not an MCQ', S.mwsIsMcq(null), false);
eq('the MCQ answer space is a bracket, not rules',
   /\(/.test(S.mwsBracket()) && /\)/.test(S.mwsBracket()) && !/mwsRule/.test(S.mwsBracket()), true);

/* "Export as a PDF" is the browser's own Save as PDF. There is no PDF
   WRITER in this app — pdf.js reads them — so a print stylesheet is the
   whole mechanism, and the ONE element being printed is the one carrying
   `.printMe`. Naming the report by its id worked while it was the only
   printable thing in the app and hid the worksheet the moment there were
   two. */
ok('the print stylesheet shows the ONE element being printed, by class',
   /body > \*:not\(\.printMe\)\s*\{\s*display:\s*none/.test(html));
ok('…and both printable things go through the one door',
   (html.match(/printThis\(/g) || []).length >= 3);
ok('the pictures are AWAITED before the print dialog opens',
   /await Promise\.all\(list\.map/.test(html) && /printThis\(\$\('mistSheet'\)\)/.test(html));
/* EVERY picture the sheet will print, at every tier: the whole-page or
   whole-question crop AND every figure inside a rebuilt question. A block
   figure left unawaited is a diagram missing off the printed page — the
   same failure the crop already learned, one tier further in. */
ok('the block figures are awaited too, not only the whole-page picture',
   /mistakeBlocks\(m\)\.map\(function \(b\) \{ return mistakeBlockUrl\(b\)\.then\(warm\); \}\)/.test(html));
ok('a picture that will not load takes itself off the sheet',
   /im\.onerror = res;/.test(html) &&
   /img\.addEventListener\('error', function \(\) \{[\s\S]{0,900}if \(gone\.parentNode\) gone\.parentNode\.removeChild\(gone\);/.test(html));
/* Right once is put away for two weeks, right again after that is out: one rule, mistake-rule.js. */
ok('a retry goes through the one rule for leaving the book',
   // pracFile: by the id it was asked under, so a mark that comes late still lands on its own question.
   /function pracFile\([\s\S]{0,1100}return mistakeAnswered\(m, verdict, ''\);/.test(html) && /function mistakeAnswered\(m, verdict, go, when\) \{\s*var now = mistakeById\(m\.id\) \|\| m, r = MistakeRule\.answered\(/.test(html));
ok('a blank retry is never marked wrong',
   /if \(!mine && !drew\) \{\s*toast\('Have a go first/.test(html));
ok('the answer is not on screen until the question has been answered',
   /if \(prac\.revealed\) \{[\s\S]{0,1300}boxNode\('The answer'/.test(html));

/* =====================================================================
   THE FIRST SIGN-IN, AND WHO HAS SIGNED IN
   ===================================================================== */
section('The first sign-in');

/* null is a row the SERVER says is not there. One that could not be read never
   gets this far: it is asked for again (`rosterAsk`), because asking a family
   that has answered is how children used to be dropped (tools/people-tests.mjs). */
eq('an account with no row at all is asked', S.onboardNeeds(null), true);
eq('a profile with no answers is asked', S.onboardNeeds({ name: 'Wei Ling' }), true);
eq('an answer to an OLDER version is asked again',
   S.onboardNeeds({ tutorOnboard: { v: 0, parent: 'a', students: ['b'] } }), true);
eq('an answer to THIS version is not asked again',
   S.onboardNeeds({ tutorOnboard: { v: S.ONBOARD_VERSION, parent: 'a', students: ['b'] } }), false);
eq('rubbish where the answers should be is asked',
   S.onboardNeeds({ tutorOnboard: 'yes' }), true);

/* Since v1.9.0 a student is { name, level, subject } rather than a bare
   name — and both shapes still go in, because a row answered before that is
   read back through the same door. */
const c1 = S.onboardClean({ parent: '  Mrs Tan  ',
  students: [{ name: 'Wei Ling', level: 'P5', subject: 'math' }, { name: '   ' }, { name: '' },
             { name: 'Wei Jie', level: 'P4', subject: 'science' }],
  enrolled: true });
eq('the parent is trimmed', c1.parent, 'Mrs Tan');
/* A roster row reading "Student:" is worse than one that says nothing. */
eq('blank student names are dropped rather than stored',
   c1.students.map(function (x) { return x.name; }), ['Wei Ling', 'Wei Jie']);
eq('…and each one keeps their level and subject',
   c1.students.map(function (x) { return x.level + ' ' + x.subject; }), ['P5 math', 'P4 science']);
/* A P3 student cannot be WRITTEN as maths in the first place. */
eq('a P3 student is stored as Science whatever was picked',
   S.onboardClean({ parent: 'p', students: [{ name: 'Ken', level: 'P3', subject: 'both' }], enrolled: true })
    .students[0].subject, 'science');
/* Plain names from before v1.9.0 still read, with no level — which is what
   makes the version bump ask them the new question. */
eq('a row answered before the levels existed still reads',
   S.onboardClean({ parent: 'p', students: ['Old Name'], enrolled: true }).students,
   [{ name: 'Old Name', level: '', subject: '' }]);
eq('an enrolled family is not paying anything', c1.payingFee, false);
eq('…and no fee is recorded against them', c1.fee, '');
eq('the version it was answered under is stored with it', c1.v, S.ONBOARD_VERSION);

const c2 = S.onboardClean({ parent: 'Mr Lim', students: ['Jun Hao'], enrolled: false });
/* This is a billing commitment, so it is stored as its own flag rather than
   inferred from `enrolled` somewhere else later. */
eq('a family that is not enrolled is on the fee', c2.payingFee, true);
eq('…and the amount they agreed to is recorded', c2.fee, S.APP_FEE);
ok('the fee is a real amount, not an empty string', /\$\d/.test(S.APP_FEE), 'APP_FEE is "' + S.APP_FEE + '"');

eq('eight students is the most that can be added',
   S.onboardClean({ parent: 'p', students: Array(20).fill('x'), enrolled: true }).students.length, 8);

/* Neither route may be arrived at by default: an agreement to pay something
   has to be chosen. */
const okStu = [{ name: 'a', level: 'P5', subject: 'math' }];
eq('no parent name is not a complete answer',
   S.onboardValid({ parent: '', students: okStu, enrolled: true }), false);
eq('no student name is not a complete answer',
   S.onboardValid({ parent: 'p', students: [{ name: '  ', level: 'P5', subject: 'math' }], enrolled: true }), false);
eq('not saying whether you are enrolled is not a complete answer',
   S.onboardValid({ parent: 'p', students: okStu, enrolled: null }), false);
/* EVERY STUDENT MUST HAVE A LEVEL. One without is one whose worksheet list
   can never match anything, so there is no point letting them past. */
eq('a student with no level is not a complete answer',
   S.onboardValid({ parent: 'p', students: [{ name: 'a' }], enrolled: false }), false);
eq('…and neither is one with no subject',
   S.onboardValid({ parent: 'p', students: [{ name: 'a', level: 'P5' }], enrolled: false }), false);
eq('…and one of SEVERAL missing a level holds the whole thing up',
   S.onboardValid({ parent: 'p', students: okStu.concat([{ name: 'b' }]), enrolled: false }), false);
eq('everything answered is', S.onboardValid({ parent: 'p', students: okStu, enrolled: false }), true);

/* =====================================================================
   EVERY STUDENT HAS A LEVEL, AND P3 IS SCIENCE ONLY
   ---------------------------------------------------------------------
   A student tagged P3 Mathematics is a student whose worksheet list is
   empty for ever with nothing on any screen saying why: the filter simply
   never matches, and an empty list looks exactly like somebody who has not
   uploaded anything yet.
   ===================================================================== */
section('The levels, and what each one takes');

eq('the centre takes P3 to P6', S.STUDENT_LEVELS, ['P3', 'P4', 'P5', 'P6']);
eq('all four subjects and the Maths/Science pairing are offered', S.STUDENT_SUBJECTS.map(function (x) { return x.value; }),
   ['science', 'math', 'both', 'english', 'chinese']);
eq('P3 offers Science and nothing else', S.levelSubjects('P3'), ['science']);
eq('P4 offers all subjects', S.levelSubjects('P4'), ['science', 'math', 'both', 'english', 'chinese']);
eq('P6 offers all subjects', S.levelSubjects('P6'), ['science', 'math', 'both', 'english', 'chinese']);
ok('P6 + Mathematics is allowed', S.subjectOkForLevel('P6', 'math'));
ok('P6 + Both is allowed', S.subjectOkForLevel('P6', 'both'));
ok('P3 + Mathematics is refused', !S.subjectOkForLevel('P3', 'math'));
ok('P3 + Both is refused', !S.subjectOkForLevel('P3', 'both'));
ok('P5 + Mathematics is allowed', S.subjectOkForLevel('P5', 'math'));
/* ONLY P3 is special. A level from outside the range — a Sec 1 row set up
   in Ans Key — keeps every subject rather than being silently re-tagged. */
eq('a level from outside the range keeps all subjects', S.levelSubjects('S1'),
   ['science', 'math', 'both', 'english', 'chinese']);
eq('English access remains English', S.studentSubjectList({ level: 'P5', subject: 'english' }), ['english']);
eq('Chinese access remains Chinese', S.studentSubjectList({ level: 'P6', subject: 'chinese' }), ['chinese']);
eq('a P6 student stored as "both" is left alone',
   S.studentSubject({ level: 'P6', subject: 'both' }), 'both');

eq('a P3 student stored as "both" MEANS Science',
   S.studentSubject({ level: 'P3', subject: 'both' }), 'science');
eq('a P5 student stored as "math" is left alone',
   S.studentSubject({ level: 'P5', subject: 'math' }), 'math');
eq('no subject stays empty rather than being guessed at',
   S.studentSubject({ level: 'P5', subject: '' }), '');
eq('"both" is spelled out for the filter and the upload picker',
   S.studentSubjectList({ level: 'P5', subject: 'both' }), ['math', 'science']);
eq('a P3 student takes Science whatever is stored',
   S.studentSubjectList({ level: 'P3', subject: 'both' }), ['science']);
ok('a student with no level is not complete', !S.studentComplete({ name: 'a' }));
ok('a student with no name is not complete', !S.studentComplete({ level: 'P5', subject: 'math' }));
ok('a full one is', S.studentComplete({ name: 'a', level: 'P5', subject: 'math' }));

/* ONE reader for both shapes, or a row answered before v1.9.0 reads as no
   students at all and the teacher's list empties itself. */
eq('plain names from before v1.9.0 still read',
   S.normStudents(['Ana', ' ', 'Ben']),
   [{ name: 'Ana', level: '', subject: '' }, { name: 'Ben', level: '', subject: '' }]);
eq('objects read too',
   S.normStudents([{ name: ' Ana ', level: 'P4', subject: 'both' }]),
   [{ name: 'Ana', level: 'P4', subject: 'both' }]);
eq('rubbish reads as nobody', S.normStudents('yes'), []);

section('Only your own level and subject');
S.currentUser = { email: 'kid@example.com' };
S.myStudents = [{ name: 'Ana', level: 'P5', subject: 'science' }];
S.setActiveIdx(0);
ok('a P5 Science worksheet is theirs', S.canSeeWorksheet({ level: 'P5', subject: 'science' }));
/* One child on the sign-in sees every paper it owns (round 3): by level alone, a
   child moved up in January lost sight of everything they had ever written. */
ok('with one child on the sign-in, last year\'s paper is still theirs', S.canSeeWorksheet({ level: 'P4', subject: 'science' }));
ok('…and so is one of a subject they have stopped', S.canSeeWorksheet({ level: 'P5', subject: 'math' }));
const TWO_KIDS = [{ name: 'Ana', level: 'P5', subject: 'science' }, { name: 'Ben', level: 'P4', subject: 'both' }];
S.myStudents = TWO_KIDS;
ok('with two, a P4 Science worksheet is the brother\'s', !S.canSeeWorksheet({ level: 'P4', subject: 'science' }));
S.myStudents = [{ name: 'Ana', level: 'P5', subject: 'both' }];
ok('a "both" student gets the maths one', S.canSeeWorksheet({ level: 'P5', subject: 'math' }));
ok('…and the science one', S.canSeeWorksheet({ level: 'P5', subject: 'science' }));
S.myStudents = [{ name: 'Ken', level: 'P3', subject: 'both' }];
ok('a P3 student stored as "both" does NOT get the maths worksheet the class was set',
   !S.canSeeAssignment({ level: 'P3', subject: 'math' }),
   'the centre teaches no P3 maths — reading the stored word raw is what hands it over');
{
  /* 👧👦 `child` says whose it is; the level is only for papers from before it. */
  const kids = [{ name: 'Mei', level: 'P6', subject: 'math' }, { name: 'Jun', level: 'P5', subject: 'math' }], [mei, jun] = kids;
  const whose = w => kids.filter(k => S.paperIsFor(w, k, kids)).map(k => k.name).join();
  eq('a paper with a name goes with the name, whatever its level', whose({ child: 'Mei', level: 'P5', subject: 'math' }), 'Mei');
  eq('one without goes by level', whose({ level: 'P5', subject: 'math' }), 'Jun');
  eq('a level nobody is in: everybody\'s, never nobody\'s', whose({ level: 'P3', subject: 'science' }), 'Mei,Jun');
  eq('a name nobody has any more: everybody\'s', whose({ child: 'Mei Ling', level: 'P5', subject: 'math' }), 'Mei,Jun');
  eq('a subject nobody in that level takes stays with the level', whose({ level: 'P5', subject: 'science' }), 'Jun');
  eq('two were in its level when one moved up: both, not the one left behind', whose({ children: ['Mei', 'Jun'], level: 'P5', subject: 'math' }), 'Mei,Jun');
  eq('…and a third child does not see it', [mei, jun, { name: 'Ann', level: 'P5', subject: 'math' }].filter((k, i, all) => S.paperIsFor({ children: ['Mei', 'Jun'], level: 'P5' }, k, all)).map(k => k.name).join(), 'Mei,Jun');
  vm.runInContext(between('function paperLooksLike(', 'async function paperGive(', 'whose paper it looks like'), S);
  eq('👤 a paper printed for the brother is asked about, once it is plain whose it is', [S.paperLooksLike('P4', 'Nadia', [{ name: 'Nadia', level: 'P6' }, { name: 'Irfan', level: 'P4' }]),
    S.paperLooksLike('P6', 'Nadia', [{ name: 'Nadia', level: 'P6' }, { name: 'Irfan', level: 'P4' }]), S.paperLooksLike('P5', 'Nadia', [{ name: 'Nadia', level: 'P6' }, { name: 'Irfan', level: 'P4' }]),
    S.paperLooksLike('P4', 'Nadia', [{ name: 'Nadia', level: 'P6' }, { name: 'Irfan', level: 'P4' }, { name: 'Idris', level: 'P4' }]), S.paperLooksLike('', 'Nadia', [{ name: 'Nadia', level: 'P6' }, { name: 'Irfan', level: 'P4' }])], ['Irfan', '', '', '', '']);
  ok('with one child everything is theirs', S.paperIsFor({ child: 'Somebody else', level: 'P1' }, mei, [mei]));
  const now = Date.UTC(2026, 11, 22), at = Date.UTC(2026, 8, 1), p = (id, level, o) => ({ id, level, createdAt: at, ...o });
  const named = (papers, k = kids, t = now) => S.papersToName(papers, k, t).map(x => x.id + ':' + x.child);
  eq('old papers are named after the one child in their level', named([p('a', 'P6'), p('b', 'P5'), p('c', 'P5', { child: 'Mei' })]), ['a:Mei', 'b:Jun']);
  eq('…never when two are in it', named([p('a', 'P5')], [{ ...mei, level: 'P5' }, jun]), []);
  eq('…never when a paper shows that somebody has already been moved up', named([p('a', 'P5'), p('b', 'P4')]), []);
  eq('…never a paper of another school year', named([p('a', 'P5')], kids, Date.UTC(2027, 0, 5)), []);
  eq('…never one that is kept for two', named([p('a', 'P5', { children: ['Mei', 'Jun'] })]), []);
  eq('…and not with one child', named([p('a', 'P5')], [jun]), []);
  eq('one of the two it is kept for has another name now: everybody’s, never out of reach', whose({ children: ['Mei', 'Jun Wei'], level: 'P5' }), 'Mei,Jun');
  /* The mistakes from before `child`, by the same rule. */
  const m = (id, docId, level, o) => ({ id, docId, level, createdAt: at, ...o }), papers = [p('hers', 'P6', { child: 'Mei' }), p('two', 'P5', { children: ['Mei', 'Jun'] }), p('bare', 'P5')];
  const owned = (book, w = papers, k = kids, t = now) => S.mistakesToName(book, w, k, t).map(x => x.id + ':' + (x.child || x.children.join('+')));
  eq('a mistake takes its paper’s word, whatever its level', owned([m('a', 'hers', 'P5'), m('b', 'two', 'P5'), m('c', 'bare', 'P5')]), ['a:Mei', 'b:Mei+Jun']);
  eq('…or its level’s, when the paper is gone', owned([m('a', 'gone', 'P6', { subject: 'math' }), m('b', '', 'P5'), m('c', 'gone', 'P5', { child: 'Mei' })]), ['a:Mei', 'b:Jun']);
  eq('…never when one of a level nobody is in shows that somebody was moved up', owned([m('a', 'gone', 'P6'), m('b', 'gone', 'P4')]), []);
  eq('…nor last year’s, nor a subject they do not take, nor with one child', [owned([m('a', 'gone', 'P6')], papers, kids, Date.UTC(2027, 0, 5)), owned([m('a', 'gone', 'P6', { subject: 'science' })]), owned([m('a', 'hers', 'P6')], papers, [mei])], [[], [], []]);
}
/* Hiding somebody's own work with no explanation is worse than showing it,
   and every new upload is tagged, so this case dies out. */
S.myStudents = [{ name: 'Ana', level: 'P5', subject: 'science' }];
ok('a worksheet uploaded before the rule is still shown to its owner',
   S.canSeeWorksheet({ name: 'old one' }));
S.currentUser = { email: 'chungzhikai@gmail.com' };
ok('the teacher sees everything', S.canSeeWorksheet({ level: 'P3', subject: 'math' }));
S.currentUser = null;

/* THE SET LIST GOES THROUGH THE SAME RULE (v1.23.1). It never did: every
   active assignment was painted for every student, and pressing Start on
   one set for another level wrote a copy the list then filtered out — a
   worksheet that "got ready" and never opened, one more hidden copy per
   press. */
section('The set list is this student\'s too');
S.currentUser = { email: 'kid@example.com' };
S.myStudents = [{ name: 'Ana', level: 'P6', subject: 'science' }];
S.setActiveIdx(0);
S.assignments = [
  { id: 'a5', name: 'P5 paper', level: 'P5', subject: 'math' },
  { id: 'a6', name: 'P6 paper', level: 'P6', subject: 'science' },
  { id: 'a0', name: 'old one' }
];
/* STRICT (v1.25.0): a SET worksheet is on a shelf only when it names the
   level and the subject the shelf is for. An untagged one used to reach
   every student in the school — the very thing the shelves exist to stop —
   so it now reaches none, and the TEACHER's card says so in words. A
   student's OWN untagged upload is still theirs (`canSeeWorksheet`, above):
   the two rules are deliberately different. */
eq('a P6 Science student sees the P6 Science one only — never the P5 Maths one, never the untagged one',
   S.assignmentsForMe().map(a => a.id), ['a6']);
ok('a set worksheet with a level and no subject is on nobody\'s shelf',
   !S.canSeeAssignment({ id: 'x', level: 'P6' }) && !S.canSeeAssignment({ id: 'y', subject: 'science' }));
S.myStudents = [{ name: 'Ana', level: 'P6', subject: 'both' }];
ok('a "both" student is shown the maths one and the science one',
   S.canSeeAssignment({ id: 'm', level: 'P6', subject: 'math' }) && S.canSeeAssignment({ id: 's', level: 'P6', subject: 'science' }));
S.myStudents = [{ name: 'Ken', level: 'P3', subject: 'both' }];
ok('…but a P3 student stored as "both" is never shown a maths one',
   !S.canSeeAssignment({ id: 'm', level: 'P3', subject: 'math' }));
S.myStudents = [{ name: 'Ana', level: 'P6', subject: 'science' }];
ok('junk is nobody\'s', !S.canSeeAssignment(null) && !S.canSeeAssignment(undefined));

/* 🚫 SEC 1 IS HIDDEN, NEVER DELETED (v1.129.0, SEC1_HIDDEN). */
section('No Sec 1 worksheet is offered to anybody');
const _sec1Was = S.assignments;
S.currentUser = { email: 'kid@example.com' };
S.myStudents = [{ name: 'Sam', level: 'S1', subject: 'science' }];
S.setActiveIdx(0);
S.assignments = [{ id: 's1', name: 'Sec 1 paper', level: 'S1', subject: 'science' }, { id: 'p6', name: 'P6 paper', level: 'P6', subject: 'science' }];
eq('a Sec 1 student is offered no set Sec 1 paper', S.assignmentsForMe().map(a => a.id), []);
ok('…and is told why if an old link names one', /Sec 1 worksheet/.test(S.assignmentNotMineText(S.assignments[0])));
ok('what they have begun or uploaded themselves is still theirs to read', S.canSeeWorksheet({ level: 'S1', subject: 'science', assignmentId: 's1' }) && S.canSeeWorksheet({ level: 'S1', subject: 'science' }));
S.currentUser = { email: 'chungzhikai@gmail.com' };
eq('the teacher\'s list of set papers has only the primary one', S.assignmentsForMe().map(a => a.id), ['p6']);
ok('the teacher\'s own Sec 1 papers are put away', !S.canSeeWorksheet({ level: 'S1', subject: 'science' }) && S.canSeeWorksheet({ level: 'P6', subject: 'science' }) && S.canSeeWorksheet({ name: 'no level' }));
eq('the record of them is not touched', S.assignments.map(a => a.id), ['s1', 'p6']);
ok('no picker offers Sec 1, and the ladder still reads it', !/LEVELS\.map\(function \(l\)/.test(html.replace(/(?:LIVE|STUDENT)_LEVELS\.map/g, '')) && S.LEVELS.includes('S1') && !S.LIVE_LEVELS.includes('S1') && S.LIVE_LEVELS.length === 4);
eq('a cover that says Secondary 1 fills nothing in', S.paperApplyRead({ level: 'S1' }, {}).level, '');
eq('…and one that says P5 does', S.paperApplyRead({ level: 'P5' }, {}).level, 'P5');
S.assignments = _sec1Was;
S.currentUser = { email: 'kid@example.com' };
S.myStudents = [{ name: 'Ana', level: 'P6', subject: 'science' }];

/* 📌 HAS THE CLASS GOT IT? — the fault a whole term's papers sat on.
   A teacher uploads a shelf of papers believing each one goes to their
   students, and when one does not, NOTHING said so: the only signal was
   whether a button read "Set for my students" or "Set — take it off". So
   a paper no child was ever given looked exactly like one every child
   has, and a level's worth of work sat on the teacher's own shelf. */
section('Whether a paper has reached the class');
/* This section stands between two that share the surrounding state, so it
   SAVES and RESTORES rather than tearing down to empty — a teardown that
   guesses at the starting state is how the test after it fails for a
   reason that has nothing to do with the code it is checking. */
const _setStateWas = { user: S.currentUser, assigns: S.assignments, loaded: S.assignmentsLoaded, students: S.myStudents };
S.currentUser = { email: 'chungzhikai@gmail.com' };
S.assignmentsLoaded = true;
S.assignments = [
  { id: 'live', level: 'P5', subject: 'math' },
  { id: 'bare', level: '', subject: '' }
];
eq('a paper with a live assignment is SET', S.worksheetSetState({ id: 'live', level: 'P5', subject: 'math' }), 'set');
/* The write landed and no child can see it. Reporting that as a success is
   how a teacher is told nine papers went out when none of them did. */
eq('…one set with no level or subject is on NOBODY\'s shelf, which is not the same thing',
   S.worksheetSetState({ id: 'bare', level: '', subject: '' }), 'nobody');
eq('…and one with no assignment at all is simply not set',
   S.worksheetSetState({ id: 'never', level: 'P5', subject: 'math' }), 'off');
/* `w.pushed` is a flag on the teacher's own copy, written SECOND —
   `unpushWorksheet` clears the assignment first — so a refused second write
   leaves a paper whose flag says set when it is not. The assignment list is
   the truth wherever it has arrived. */
eq('the LIVE list beats a stale flag on the copy',
   S.worksheetSetState({ id: 'never', level: 'P5', subject: 'math', pushed: true }), 'off');
/* …but "not arrived yet" and "taken off the list" want opposite answers,
   which is the distinction `assignmentsLoaded` exists to make. */
S.assignmentsLoaded = false;
eq('…and until the list is in, the copy\'s own flag stands',
   S.worksheetSetState({ id: 'never', level: 'P5', subject: 'math', pushed: true }), 'set');
S.assignmentsLoaded = true;
/* A copy of somebody else's assignment is not a paper to set — the 📌
   button is not drawn on one either. */
eq('a copy of a set worksheet is not the teacher\'s to set',
   S.worksheetSetState({ id: 'copy', assignmentId: 'live', level: 'P5', subject: 'math' }), '');
S.currentUser = { email: 'kid@example.com' };
eq('and a student is never shown any of it',
   S.worksheetSetState({ id: 'live', level: 'P5', subject: 'math' }), '');
S.currentUser = { email: 'chungzhikai@gmail.com' };
ok('junk is not set', S.worksheetSetState(null) === '' && S.worksheetSetState(undefined) === '');

/* The chip is what puts that state on the card, so the three that mean
   something each get their own wording and the fourth draws nothing. */
ok('every state that means something has a chip, and the rest have none',
   /Set for the class/.test(S.worksheetSetChip('set').text) &&
   /nobody/.test(S.worksheetSetChip('nobody').text) &&
   /Not set/.test(S.worksheetSetChip('off').text) &&
   S.worksheetSetChip('') === null);
/* `.chipSet` ALREADY means "📌 Set by Mr Chung" on a student's copy, and it
   is declared at TWO classes (`.chip.chipSet`) — so a class-state chip
   borrowing that name loses to it and comes out in the setter's blue, on a
   card that otherwise looks perfectly right. It is the trap `.shelfBtn`
   documents, one rule further down the same stylesheet. */
ok('the class-state chips do not borrow the SETTER\'s chip class',
   ['set', 'nobody', 'off'].every(k => !/\bchipSet\b/.test(S.worksheetSetChip(k).cls)));
ok('…and each one is declared at two classes, so it outranks the plain .chip',
   /\.chip\.chipSetOut \{/.test(html) && /\.chip\.chipSetNone \{/.test(html) &&
   ['set', 'nobody', 'off'].every(k => {
     const own = S.worksheetSetChip(k).cls.split(' ').filter(c => c !== 'chip')[0];
     return new RegExp('\\.chip\\.' + own + ' \\{').test(html);
   }),
   'a class-state chip whose CSS is written at one class is one the .chip rule beats');

/* WHY a paper cannot go out, in the teacher's words. One wording, read by
   the "set them all" pass and by the batch upload's summary, so a paper
   skipped in a pile of ten is named the same way whichever let it through. */
eq('a paper with no PDF cannot be set', S.worksheetSetBlocker({ level: 'P5', subject: 'math' }), 'it has no PDF');
eq('…nor one with neither tag',
   S.worksheetSetBlocker({ storagePath: 'x' }), 'it has no level or subject');
eq('…nor one missing just the level',
   S.worksheetSetBlocker({ storagePath: 'x', subject: 'math' }), 'it has no level');
eq('…nor one missing just the subject',
   S.worksheetSetBlocker({ storagePath: 'x', level: 'P5' }), 'it has no subject');
eq('…and a paper that is ready is not blocked at all',
   S.worksheetSetBlocker({ storagePath: 'x', level: 'P5', subject: 'math' }), '');
S.currentUser = _setStateWas.user;
S.assignments = _setStateWas.assigns;
S.assignmentsLoaded = _setStateWas.loaded;
S.myStudents = _setStateWas.students;
S.currentUser = { email: 'chungzhikai@gmail.com' };
eq('the teacher sees every set worksheet, which is how one is taken off',
   S.assignmentsForMe().map(a => a.id), ['a5', 'a6', 'a0']);
ok('the teacher is told, in words, which tag an untagged one is missing',
   /no level or subject,/.test(S.assignmentUntaggedNote({ id: 'a0' })) &&
   /no subject,/.test(S.assignmentUntaggedNote({ id: 'a1', level: 'P5' })) &&
   S.assignmentUntaggedNote({ id: 'a2', level: 'P5', subject: 'math' }) === '',
   S.assignmentUntaggedNote({ id: 'a1', level: 'P5' }));
ok('…and that note is drawn only for the admin',
   /var untagged = isAdmin\(currentUser\) \? assignmentUntaggedNote\(a\) : '';/.test(html));
S.currentUser = { email: 'kid@example.com' };
const notMine = S.assignmentNotMineText({ id: 'a5', name: 'P5 paper', level: 'P5', subject: 'math' });
ok('the refusal names the level it was set for and the student it is not',
   /set for P5 Mathematics/.test(notMine) && /Ana is P6 Science/.test(notMine) && /Mr Chung/.test(notMine),
   notMine);
ok('…and an untagged one is refused in its own words',
   /without a level and subject/.test(S.assignmentNotMineText({ id: 'a0', name: 'old one' })));
ok('the class list is the TEACHER\'s and is drawn from the filtered list',
   /var list = isAdmin\(currentUser\) \? assignmentsForMe\(\) : \[\];/.test(html) &&
   /list\.forEach\(function \(a\) \{ rows\.appendChild\(setCardNode\(a, \{ row: true \}\)\); \}\);/.test(html));

/* =====================================================================
   📌 TAKING A PAPER OFF THE CLASS LIST  (v1.52.0)
   ---------------------------------------------------------------------
   Reported: the button answered “Could not take it off the list: No
   document to update: …/tutorWorksheets/<id>” every single time, so the
   card could not be got rid of at all — and the take-off had in fact
   happened, because the write that failed was the SECOND one.

   So this is run for real against a Firestore that can be told to refuse
   whichever of the two writes we like: the whole fault is about which
   write failed, what the app then said, and what it repainted afterwards,
   and a regex over the source can see none of the three.
   ===================================================================== */
section('📌 Taking a paper off the class list');

const SRC_UNPUSH = between('function docMissingError(e) {', 'var ASSIGN_OPEN_KEY =',
  'taking a paper off the class list');

async function unpushRun(opts) {
  opts = opts || {};
  const writes = [];
  const order = [];
  const said = [];
  const sand = {
    console: { warn() {}, error() {}, log() {} },
    String, RegExp, Boolean, Object, Array, JSON, Math,
    isAdmin: u => !!u && u.email === 'chungzhikai@gmail.com',
    currentUser: 'user' in opts ? opts.user : { email: 'chungzhikai@gmail.com' },
    ASSIGN_COLLECTION: 'tutorAssignments',
    COLLECTION: 'tutorWorksheets',
    assignRulesHint: () => 'PASTE-THIS-RULE',
    worksheets: opts.worksheets || [],
    toast: m => { said.push(String(m)); },
    loadAssignments: async () => { order.push('load'); },
    renderWorksheets: () => { order.push('paint'); },
    db: {
      collection: c => ({
        doc: () => ({
          update: async () => {
            writes.push(c);
            const e = (opts.fail || {})[c];
            if (e) throw e;
          }
        })
      })
    }
  };
  vm.createContext(sand);
  vm.runInContext(SRC_UNPUSH, sand, { filename: 'index.html' });
  await sand.unpushWorksheet('w1');
  return { writes, order, said: said.join(' | '), sand };
}

const UP_NOT_FOUND = {
  code: 'not-found',
  message: 'No document to update: projects/mathgen--app/databases/(default)/documents/tutorWorksheets/5TgQjEkzhz6zlp51WXXJ'
};
const UP_DENIED = { code: 'permission-denied', message: 'Missing or insufficient permissions.' };

/* ---- What “the document is not there” is, and what it is not ---- */
const UP0 = (await unpushRun({})).sand;
ok('a `not-found` code is a document that has gone', UP0.docMissingError({ code: 'not-found' }) === true);
ok('…and so is Firestore’s own wording for it, which is what was reported',
   UP0.docMissingError({ message: UP_NOT_FOUND.message }) === true);
ok('a REFUSED write is not a missing document — that one really did fail',
   UP0.docMissingError(UP_DENIED) === false);
ok('…and neither is a missing PDF: `object-not-found` is `pdfMissingError`’s question',
   UP0.docMissingError({ code: 'storage/object-not-found', message: 'Object does not exist.' }) === false);
ok('nothing at all is not a missing document', UP0.docMissingError(null) === false);

/* ---- The reported fault ---- */
const UP1 = await unpushRun({
  fail: { tutorWorksheets: UP_NOT_FOUND },
  worksheets: [{ id: 'w1', pushed: true }]
});
ok('THE REPORTED FAULT: the teacher’s own copy has been deleted, and the take-off SUCCEEDS',
   !/Could not take it off/.test(UP1.said) && /Taken off the class list/.test(UP1.said), UP1.said);
eq('both writes are still attempted, the assignment first — it is the take-off',
   UP1.writes, ['tutorAssignments', 'tutorWorksheets']);
eq('…and the screen is put right even though the housekeeping write threw',
   UP1.order, ['load', 'paint']);
ok('…and the copy’s own flag is cleared in memory whatever the write said',
   UP1.sand.worksheets[0].pushed === false);

/* ---- The ordering, which is why the card stayed on the shelf ---- */
const UP2 = await unpushRun({ worksheets: [{ id: 'w1', pushed: true }] });
eq('THE LIST IS RELOADED BEFORE THE BOOKCASE IS REPAINTED, or the set card is drawn ' +
   'from the very list that still holds it', UP2.order, ['load', 'paint']);

/* ---- The assignment write IS the outcome ---- */
const UP3 = await unpushRun({ fail: { tutorAssignments: UP_DENIED } });
eq('a refused assignment write stops there — the copy is never touched', UP3.writes, ['tutorAssignments']);
eq('…and nothing is repainted over a take-off that did not happen', UP3.order, []);
ok('…and the refusal names the rule to paste rather than only “failed”',
   /PASTE-THIS-RULE/.test(UP3.said), UP3.said);
const UP3b = await unpushRun({ fail: { tutorAssignments: { message: 'network blip' } } });
ok('any other failure is still named as itself',
   /Could not take it off the list: network blip/.test(UP3b.said), UP3b.said);

/* ---- A card out of date ---- */
const UP4 = await unpushRun({ fail: { tutorAssignments: UP_NOT_FOUND } });
ok('an assignment that has ALREADY gone is a card out of date, never a failure',
   /already off the class list/.test(UP4.said) && !/Could not take it off/.test(UP4.said), UP4.said);
eq('…and the screen is still put right', UP4.order, ['load', 'paint']);

/* ---- It is the teacher’s, refused in the handler ---- */
const UP5 = await unpushRun({ user: { email: 'kid@example.com' } });
eq('a student presses it and nothing is written', UP5.writes, []);
eq('…and nothing is repainted', UP5.order, []);

/* ---- The record is kept, and that is load-bearing ---- */
ok('THE RECORD IS KEPT, NEVER DELETED: `worksheetReadByClass` reads whether it EXISTS to ' +
   'decide the class still shares the PDF, so a hard delete takes the file away from every ' +
   'student who had already started',
   /\.update\(\{ active: false \}\)/.test(SRC_UNPUSH) &&
   !/ASSIGN_COLLECTION\)\.doc\(id\)\.delete\(\)/.test(SRC_UNPUSH));

/* ---- Setting one has the same ordering, for the same reason ---- */
ok('📌 SETTING a paper reloads the list before it repaints the bookcase too, or the card it ' +
   'has just set goes on reading “Not set for the class”',
   /await loadAssignments\(\);\n\s*renderWorksheets\(\);/.test(
     // (both records are written in one transaction since round 3; the repaint comes after it)
     between('\n    w.pushed = true;',
             'var shelfOf =', 'the push’s repaint')));

/* =====================================================================
   📌 THE SET LIST IS FOLDED AWAY (v1.41.0)
   ---------------------------------------------------------------------
   Every failure here is silent and the home screen still paints. Fold it
   without the count and the ⚠ and a paper no child can open sits set for
   a term with nothing anywhere saying so; open it by default and the wall
   of cover cards the teacher asked to be rid of is back; let the compact
   ROW drift from the CARD and the register quietly stops offering “Take
   off the list” — which is the one thing this section exists for.
   ===================================================================== */
section('📌 The set list is folded away');

const SRC_ASSIGN = between('var ASSIGN_OPEN_KEY =',
  '/* THE TEACHER IS TOLD WHICH SET WORKSHEETS HAVE LOST THEIR FILE.', 'the folded set list') +
  '\n' + between('function assignmentUntaggedNote(a) {',
  '\n/* 📌 HAS THIS PAPER REACHED THE CLASS?', 'the untagged note');

/* A DOM small enough to read and real enough to answer the one question a
   regex cannot: does the compact ROW still carry both warnings and both
   buttons? */
function mkEl(tag) {
  const el = { tag, className: '', textContent: '', title: '', disabled: false,
               kids: [], attrs: {}, ev: [], html: '' };
  el.classList = {
    add: c => { if (!el.classList.contains(c)) el.className = (el.className + ' ' + c).trim(); },
    remove: c => { el.className = el.className.split(/\s+/).filter(x => x && x !== c).join(' '); },
    toggle: (c, on) => { if (on) el.classList.add(c); else el.classList.remove(c); },
    contains: c => el.className.split(/\s+/).indexOf(c) >= 0
  };
  el.appendChild = k => { el.kids.push(k); return k; };
  el.setAttribute = (k, v) => { el.attrs[k] = v; };
  el.addEventListener = (t, f) => { el.ev.push([t, f]); };
  Object.defineProperty(el, 'innerHTML', { get: () => el.html, set: v => { el.html = v; el.kids = []; } });
  return el;
}
function flat(el) { return [el].concat(el.kids.reduce((a, k) => a.concat(flat(k)), [])); }
function textsOf(el) { return flat(el).map(n => String(n.textContent || '')).filter(Boolean); }
function classesOf(el) { return flat(el).map(n => n.className).filter(Boolean); }

const asgDom = {
  assignList: mkEl('div'), assignSection: mkEl('div'), assignBody: mkEl('div'),
  assignCount: mkEl('span'), assignFlag: mkEl('span'), assignCaret: mkEl('span'),
  assignToggle: mkEl('button')
};
asgDom.assignSection.className = 'hidden';
asgDom.assignBody.className = 'hidden';
const asgStore = new Map();
let asgList = [];
let asgChecked = 0;
const asgSand = {
  console, JSON, Math, String, Number, Array, Object, Boolean, RegExp,
  document: { createElement: mkEl },
  localStorage: {
    getItem: k => (asgStore.has(k) ? asgStore.get(k) : null),
    setItem: (k, v) => { asgStore.set(k, String(v)); },
    removeItem: k => { asgStore.delete(k); }
  },
  $: id => asgDom[id] || null,
  currentUser: { email: 'chungzhikai@gmail.com' },
  isAdmin: u => !!u && u.email === 'chungzhikai@gmail.com',
  myCopyOf: a => (a && a.startedCopy) || null,
  coverNode: () => { const c = mkEl('div'); c.className = 'wsCover'; return c; },
  chipNode: (t, cls) => { const c = mkEl('span'); c.className = cls; c.textContent = t; return c; },
  setterName: () => 'Mr Chung',
  guidanceLabel: () => 'Show me how',
  HINT_DEFAULT: 'method',
  levelLabel: v => v, subjectLabel: () => 'Science',
  startAssignment: () => {}, unpushWorksheet: () => {},
  pagesForReader: a => a.pageCount || 0,       // qa/regress/class2-words.mjs has the real one
  // 🎬 The shelf mark is tools/lesson-tests.mjs's to pin; here it only has to
  // be there, and to be handed the card's own chips.
  lessonShelfMark: (a, meta) => { if (a && Array.isArray(a.videos) && a.videos.length && meta) meta.appendChild(mkEl('span')); },
  assignmentsForMe: () => asgList,
  checkAssignmentPdfs: () => { asgChecked++; }
};
vm.createContext(asgSand);
vm.runInContext(SRC_ASSIGN, asgSand, { filename: 'index.html' });
const A = asgSand;

/* ---- Folded by default, and remembered per device ---- */
ok('the list is FOLDED by default — the wall of cover cards is what was asked to go',
   A.assignOpen === false);
ok('…and a device that refuses storage gets that same default',
   /catch \(e\) \{ return false; \}/.test(SRC_ASSIGN));
A.setAssignOpen(true);
ok('opening it is remembered per device', asgStore.get('tutorAssignOpen') === '1');
A.setAssignOpen(false);
ok('…and so is folding it again', asgStore.get('tutorAssignOpen') === '0');
ok('a write that throws never stops the fold',
   /try \{ localStorage\.setItem\(ASSIGN_OPEN_KEY/.test(SRC_ASSIGN));

/* ---- What a folded header still says ---- */
const okPaper = { id: 'a1', name: 'P5 SA2', level: 'P5', subject: 'science' };
const noFile  = { id: 'a2', name: 'Lost one', level: 'P5', subject: 'science', pdfMissing: true };
const noClass = { id: 'a3', name: 'Untagged' };
eq('nothing needs attention when every paper is tagged and its file is there',
   A.assignAttention([okPaper]), 0);
eq('a paper whose PDF has gone needs attention', A.assignAttention([okPaper, noFile]), 1);
eq('…and so does one on no shelf', A.assignAttention([okPaper, noFile, noClass]), 2);
eq('a paper is counted ONCE however many ways it is broken',
   A.assignAttention([{ id: 'a4', name: 'both', pdfMissing: true }]), 1);
eq('an empty list needs nothing', A.assignAttention([]), 0);
eq('…and neither does no list at all', A.assignAttention(null), 0);
ok('the ⚠ reads the SAME note the row prints, so the two can never disagree',
   /a\.pdfMissing \|\| assignmentUntaggedNote\(a\)/.test(SRC_ASSIGN));

asgList = [okPaper, noFile, noClass];
asgChecked = 0;
A.assignOpen = false;
A.renderAssignments();
ok('a folded section still says how many papers are set',
   asgDom.assignCount.textContent === '3 papers', asgDom.assignCount.textContent);
ok('…and still shouts when one of them needs the teacher',
   asgDom.assignFlag.textContent === '⚠ 2 need attention' &&
   !asgDom.assignFlag.classList.contains('hidden'), asgDom.assignFlag.textContent);
ok('…and the PDF check runs whether the body is drawn or not', asgChecked === 1);
ok('folded, the body is hidden and NOTHING is drawn into it',
   asgDom.assignBody.classList.contains('hidden') && asgDom.assignList.kids.length === 0);
ok('the caret says which way it is', asgDom.assignCaret.textContent === '▸');
ok('…and so does aria-expanded', asgDom.assignToggle.attrs['aria-expanded'] === 'false');

asgList = [okPaper];
A.renderAssignments();
ok('one paper is not "1 papers"', asgDom.assignCount.textContent === '1 paper');
ok('…and nothing needing attention hides the ⚠ rather than saying "0"',
   asgDom.assignFlag.classList.contains('hidden'));

asgList = [];
A.renderAssignments();
ok('a teacher with nothing set sees no section at all, folded or not',
   asgDom.assignSection.classList.contains('hidden'));

/* ---- Open, it is a register ---- */
asgList = [okPaper, noFile, noClass];
A.setAssignOpen(true);
ok('opening it draws the rows', asgDom.assignList.kids.length === 1 &&
   asgDom.assignList.kids[0].className === 'setRows' &&
   asgDom.assignList.kids[0].kids.length === 3);
ok('…and unhides the body', !asgDom.assignBody.classList.contains('hidden'));
ok('…and turns the caret', asgDom.assignCaret.textContent === '▾');
ok('…and says so to a screen reader', asgDom.assignToggle.attrs['aria-expanded'] === 'true');

const setRow = asgDom.assignList.kids[0].kids[0];
const setCard = A.setCardNode(okPaper);
ok('a ROW is a setCard wearing setRow', setRow.className === 'wsCard setCard setRow');
ok('…and the CARD with no opts is byte-for-byte the one the shelf has always drawn',
   setCard.className === 'wsCard setCard');
ok('the card keeps its cover; the row drops it — a register is read by name',
   classesOf(setCard).indexOf('wsCover') >= 0 && classesOf(setRow).indexOf('wsCover') < 0);
ok('…and the card keeps "📌 Set by Mr Chung" while the row, where every line is, does not',
   textsOf(setCard).some(t => /Set by Mr Chung/.test(t)) &&
   !textsOf(setRow).some(t => /Set by Mr Chung/.test(t)));
ok('BOTH still name the paper',
   textsOf(setCard).indexOf('P5 SA2') >= 0 && textsOf(setRow).indexOf('P5 SA2') >= 0);
ok('…and both still say which class it is for and what help it gives',
   ['P5', 'Science'].every(t => textsOf(setRow).indexOf(t) >= 0) &&
   textsOf(setRow).some(t => /Show me how/.test(t)));
ok('…and both still offer Start it AND Take off the list',
   ['Start it', 'Take off the list'].every(t => textsOf(setRow).indexOf(t) >= 0) &&
   ['Start it', 'Take off the list'].every(t => textsOf(setCard).indexOf(t) >= 0));

const rowLost = asgDom.assignList.kids[0].kids[1];
const rowUntagged = asgDom.assignList.kids[0].kids[2];
ok('THE ROW KEEPS THE WARNING A TIDIER ROW WOULD HAVE DROPPED FIRST — the lost PDF',
   textsOf(rowLost).some(t => /no longer in Storage/.test(t)) &&
   classesOf(rowLost).some(c => /assignWarn/.test(c)));
ok('…and the one about reaching no shelf',
   textsOf(rowUntagged).some(t => /on no student’s shelf/.test(t)) &&
   classesOf(rowUntagged).some(c => /assignWarn/.test(c)));
ok('…and a paper with no file cannot be started from the row either',
   flat(rowLost).some(n => n.textContent === 'Start it' && n.disabled === true));

/* A student never reaches this list at all, but they DO reach `setCardNode`
   through their own shelf — so the node must go on standing down there. */
A.currentUser = { email: 'kid@example.com' };
const kidCard = A.setCardNode(okPaper);
ok('a student\'s shelf card is never offered Take off the list',
   textsOf(kidCard).indexOf('Take off the list') < 0 &&
   textsOf(kidCard).indexOf('Start it') >= 0);
A.currentUser = { email: 'chungzhikai@gmail.com' };

/* ---- The wiring and the markup ---- */
ok('the header IS the switch — one control, and it is bound once',
   (html.match(/\$\('assignToggle'\)\.addEventListener\('click', toggleAssignOpen\);/g) || []).length === 1);
ok('the markup carries the button, the caret, the count and the ⚠',
   /<button class="assignToggle" id="assignToggle"[^>]*aria-controls="assignBody">/.test(html) &&
   /id="assignCaret"/.test(html) && /id="assignCount"/.test(html) && /id="assignFlag"/.test(html));
ok('…and the blurb, the list and its spacer are all INSIDE the body that folds',
   /<div id="assignBody" class="hidden">[\s\S]{0,900}<div id="assignList"><\/div>[\s\S]{0,120}<\/div>\n\s*<\/div>/.test(html));
ok('the section is still the ONE place a worksheet is taken off the class list',
   /off\.addEventListener\('click', function \(\) \{ unpushAsk\(a\.id, a\.name\); \}\);/.test(html));
ok('…and it asks before a whole class loses it: only the box\'s yes takes it off',
   /var yes = await askDelete\(\{[\s\S]{0,900}if \(yes\) await unpushWorksheet\(id\);/.test(html) &&
   (html.match(/\bunpushWorksheet\(/g) || []).length === 2);
ok('the row and the fold have styles of their own rather than borrowing the grid\'s',
   /\.setRows \{ display: flex; flex-direction: column;/.test(html) &&
   /\.wsCard\.setRow \{/.test(html) && /\.assignToggle \{/.test(html));
ok('…and a flagged row\'s warning wraps to a line of its own',
   /\.wsCard\.setRow \.assignWarn \{ flex: 1 1 100%;/.test(html));

/* The order inside the render is the whole safety story: the header is
   painted, the check is fired, and only THEN does the fold return early. */
const asgRender = between('function renderAssignments() {',
  '\n/* THE TEACHER IS TOLD WHICH SET', 'renderAssignments');
ok('the header is painted BEFORE the fold returns',
   asgRender.indexOf("$('assignCount')") < asgRender.indexOf('if (!assignOpen) return;') &&
   asgRender.indexOf("$('assignFlag')") < asgRender.indexOf('if (!assignOpen) return;'));
ok('…and so is the PDF check, or a folded list never learns a file has gone',
   asgRender.indexOf('checkAssignmentPdfs();') < asgRender.indexOf('if (!assignOpen) return;'));
ok('…and a non-admin still gets nothing, before any of it',
   asgRender.indexOf('isAdmin(currentUser) ? assignmentsForMe()') <
   asgRender.indexOf("$('assignCount')"));
const startGate = html.slice(html.indexOf('async function startAssignmentNow'),
                             html.indexOf('async function startAssignmentNow') + 900);
// A copy already begun opens first (round 3): it is theirs, whatever class it was for. Nothing NEW is started without the rule.
ok('Start it asks the strict rule again in the handler, before anything is written',
   /if \(!canSeeAssignment\(a\)\) \{ toast\(assignmentNotMineText\(a\), 8000\); return; \}/.test(startGate) &&
   startGate.indexOf('myCopyOf(a)') < startGate.indexOf('canSeeAssignment(a)') &&
   startGate.indexOf('canSeeAssignment(a)') < startGate.indexOf('++openSeq'),
   'a hidden card is never the lock');
ok('openWorksheet says so when the id is not in the list, instead of returning in silence',
   /var w = worksheets\.find\(function \(x\) \{ return x\.id === id; \}\);[\s\S]{0,300}if \(!w\) \{ toast\('That worksheet is not in your list\.'/.test(html));

/* The copies the bug wrote: blank, hidden, one per press. Only a DUPLICATE
   of a blank starter copy is dropped — never the sole copy, never one with
   work on it, never the file. */
const blankBody = JSON.stringify({ annotations: [], hints: [], marking: { items: [] }, chat: [],
  key: { pages: [], rows: [], path: '', name: '', scanned: true, shared: true } });
const inkedBody = JSON.stringify({ annotations: [{ type: 'pen' }], hints: [], marking: { items: [] }, chat: [] });
const c = (id, extra) => Object.assign({ id, assignmentId: 'a5', sharedPdf: true, body: blankBody,
  score: { correct: 0, attempted: 0 } }, extra || {});
ok('a starter copy is blank', S.blankStarterCopy(c('x')));
ok('a copy with ink on it is not', !S.blankStarterCopy(c('x', { body: inkedBody })));
ok('…nor one that was marked', !S.blankStarterCopy(c('x', { score: { correct: 1, attempted: 2 } })));
ok('…nor a second attempt', !S.blankStarterCopy(c('x', { attempts: 2 })));
ok('…nor one whose body overflowed to Storage', !S.blankStarterCopy(c('x', { bodyPath: 'p' })));
ok('…nor a worksheet of the student\'s own', !S.blankStarterCopy(c('x', { assignmentId: '' })));
/* newest first, as loadWorksheets sorts them */
eq('of three blank copies of one assignment the two newer ones go and the oldest stays',
   S.duplicateBlankCopies([c('n3'), c('n2'), c('n1')]).map(w => w.id), ['n2', 'n3']);
eq('a brother\'s blank copy is not a duplicate of his sister\'s',
   S.duplicateBlankCopies([c('n2', { child: 'Jun' }), c('n1', { child: 'Mei' })]), []);
eq('a sole blank copy is never dropped', S.duplicateBlankCopies([c('n1')]), []);
eq('a newer copy WITH work on it stays, whatever came before it',
   S.duplicateBlankCopies([c('n2', { body: inkedBody }), c('n1')]), []);
eq('copies of different assignments are not each other\'s duplicates',
   S.duplicateBlankCopies([c('n2', { assignmentId: 'a6' }), c('n1')]), []);
const loadWs = html.slice(html.indexOf('async function readWorksheets'),
                          html.indexOf('/* A PAPER THAT WAS ON THE SHELF'));
ok('loadWorksheets drops only what duplicateBlankCopies names, the document alone, and never the PDF',
   /var dupes = duplicateBlankCopies\(out\)\.filter/.test(loadWs) &&
   /db\.collection\(COLLECTION\)\.doc\(w\.id\)\.delete\(\)/.test(loadWs) &&
   !/storage\.ref/.test(loadWs));
ok('…before the list is filtered, so a duplicate the student can see is gone from the screen at once',
   loadWs.indexOf('duplicateBlankCopies(out)') < loadWs.indexOf('worksheets = out.filter(canSeeWorksheet)'));
S.assignments = [];
S.currentUser = null;
/* 🐛 v1.53.0 — THE CLASS LIST WAS CAPPED AT SIXTY. An unordered
   `.limit(60)` returns the first sixty BY DOCUMENT ID, so past sixty set
   papers every new one was a coin toss: on the class's shelves or on
   nobody's, with the teacher's card reading "Not set for the class"
   beside "📌 Set — take it off". Neither read may carry a cap. */
{
  const la = html.slice(html.indexOf('async function loadAssignments'), html.indexOf('async function loadAssignments') + 2600);
  ok('the class list is read WHOLE — no .limit() on the assignments query',
     /collection\(ASSIGN_COLLECTION\)\.where\('active', '==', true\)\.get\(\)/.test(la) && !/\.limit\(/.test(la.replace(/\/\/.*$/gm, '')));
  ok('…and a student\'s own papers are read whole too — no .limit() on their worksheets',
     /where\('ownerUid', '==', uid\)\.get\(\)/.test(loadWs) && /var uid = currentUser\.uid;/.test(loadWs) && !/\.limit\(/.test(loadWs.replace(/\/\/.*$/gm, '')));
}

section('Who is working right now');
S.myStudents = [{ name: 'Ana', level: 'P5', subject: 'science' },
                { name: 'Ben', level: 'P3', subject: 'science' }];
S.setActiveIdx(1);
eq('the active student is the one chosen', S.activeStudent().name, 'Ben');
/* A student taken off the roster leaves a stored index pointing past the
   end, and a filter reading `undefined.level` would show nothing at all. */
S.myStudents = [{ name: 'Ana', level: 'P5', subject: 'science' }];
eq('an index past the end falls back to the first, never undefined',
   S.activeStudent().name, 'Ana');
S.myStudents = [];
eq('no students at all is null rather than a throw', S.activeStudent(), null);

section('The rule, against index.html itself');
ok('the version bump is what asks everyone again',
   /var ONBOARD_VERSION = 2;/.test(html),
   'a student answered under v1 has no level, so the gate has to re-ask');
ok('the chips are built from the rule, not typed into the markup',
   !/<button[^>]*class="pickChip"/.test(html));
ok('a subject the new level does not offer is dropped when the level changes',
   /allow\.indexOf\(st\.subject\) === -1\) st\.subject = ''/.test(html));
ok('…and a level with one subject picks it outright',
   /if \(allow\.length === 1\) st\.subject = allow\[0\]/.test(html));
/* The row's own level/subject are what Ans Key and the Scan app read. */
ok('the answer is mirrored onto the fields the other apps read',
   /patch\.level = lead\.level; patch\.subject = lead\.subject;/.test(html));
ok('a student already set up in Ans Key does not retype their level',
   /known\.length === 1 && !known\[0\]\.level && p_level\(profile\)/.test(html));
ok('the list is filtered by the rule', /worksheets = out\.filter\(canSeeWorksheet\);/.test(html));
/* A worksheet tagged with a level the student is not is one that vanishes
   from their own list the moment it is saved. */
ok('an upload takes the level off the active student, never a picker',
   /var levelFixed = !!\(!isAdmin\(currentUser\) && st && st\.level\);\n\s*return \{[\s\S]{0,200}level: levelFixed \? st\.level : \$\('upLevel'\)\.value,/.test(html));
ok('…and the paper read at upload is TOLD that level is not free',
   /paperApplyRead\(read, \{\n\s*level: level, levelFree: !s\.levelFixed,/.test(html));
ok('the students are dropped on every account change, and the list is made to WAIT for the next ones',
   /rosterReset\(\);[\s\S]{0,120}currentDocId = null;/.test(html) &&
   /function rosterReset\(\) \{\n\s*myStudents = \[\];/.test(html));

/* =====================================================================
   👤 A P5 ACCOUNT MUST NOT BE READING P6 AND P4 PAPERS (v1.25.2)
   ---------------------------------------------------------------------
   The sign-in fired `loadWorksheets()` and `onboardRequire()` side by side
   with `myStudents` freshly emptied, so the whole list was filtered against
   NOBODY — and both filters read "no active student" as "show everything".
   For an account that had already answered, no gate ever appeared and
   `adoptStudents` repainted the header alone, so it was never filtered
   again. Every set worksheet at every level stood on a P5 child's shelves.
   ===================================================================== */
section('The roster is settled before a single row is filtered');
S.currentUser = { email: 'kid@example.com' };
S.myStudents = [];
S.setActiveIdx(0);
/* ① THE RULE ITSELF: an unknown student is shown no SET worksheet at all. */
ok('with nobody adopted yet, a set worksheet reaches nobody',
   !S.canSeeAssignment({ id: 'p6', name: 'P6 paper', level: 'P6', subject: 'science' }) &&
   !S.canSeeAssignment({ id: 'p4', name: 'P4 paper', level: 'P4', subject: 'math' }),
   'a set worksheet belongs to a CLASS, so "we do not know who this is" must never mean "show every class\'s paper"');
ok('…not even one tagged for the level they will turn out to be',
   !S.canSeeAssignment({ id: 'p5', level: 'P5', subject: 'science' }));
/* …and the OTHER way round is deliberately NOT symmetrical: a student's own
   uploads are their own work, and hiding those with no explanation is the
   worse fault. */
ok('a student\'s OWN worksheet is still shown while the roster is unknown',
   S.canSeeWorksheet({ level: 'P6', subject: 'science' }),
   'your own uploads are yours — canSeeWorksheet stays permissive on purpose');
/* Once the roster IS in, the ordinary rule decides. */
S.myStudents = [{ name: 'Ana', level: 'P5', subject: 'both' }];
S.setActiveIdx(0);
eq('once the roster is in, a P5 both-subjects student gets P5 science and P5 maths and nothing else',
   ['P5|science', 'P5|math', 'P6|science', 'P4|math', 'P5|english']
     .filter(k => S.canSeeAssignment({ id: k, level: k.split('|')[0], subject: k.split('|')[1] })),
   ['P5|science', 'P5|math']);
S.currentUser = { email: 'chungzhikai@gmail.com' };
ok('the teacher is never held up by it', S.canSeeAssignment({ id: 'x', level: 'P6', subject: 'math' }));
S.currentUser = null;

/* ② THE PROMISE the list waits on. */
S.myStudents = [{ name: 'Ana', level: 'P5', subject: 'science' }];
eq('with no account change yet, nothing is waited for at all', await Promise.race([
     S.rosterReady().then(() => 'ready'), Promise.resolve().then(() => 'pending')
   ]), 'ready');
S.rosterReset();
eq('a fresh account empties the roster and starts a fresh wait', S.myStudents, []);
eq('…and the list waits', await Promise.race([
     S.rosterReady().then(() => 'ready'), Promise.resolve().then(() => 'pending')
   ]), 'pending');
S.rosterSettled();
eq('…until who is working is known', await S.rosterReady().then(() => 'ready'), 'ready');
S.rosterSettled();
eq('settling twice is harmless, so every path may call it and the finally may call it again',
   await S.rosterReady().then(() => 'ready'), 'ready');

/* ③ EVERY PATH SETTLES IT. A waiter holding a promise nothing resolves is a
   home screen that stays empty for ever. */
S.rosterReset();
S.renderAuth = () => {};   // the header is not what is under test here
S.adoptStudents({ tutorOnboard: { students: [{ name: 'Ana', level: 'P5', subject: 'science' }] } });
eq('adopting the roster settles it', await S.rosterReady().then(() => 'ready'), 'ready');
eq('…with the students really adopted', S.myStudents.map(x => x.name + ' ' + x.level), ['Ana P5']);
ok('the sign-in settles it whichever way the gate went, teacher included',
   /onboardRequire\(user\)\.catch\(function \(e\) \{[\s\S]{0,240}\}\)\.then\(rosterSettled, rosterSettled\);/.test(html));
ok('…and signing out settles it, because nothing is coming',
   /_peopleRows = null;\n\s*onboardFinish\(\);\n[\s\S]{0,120}rosterSettled\(\);/.test(html));
ok('…and answering the gate settles it BEFORE the list is asked for again',
   /rosterSettled\(\);\n\s*onboardFinish\(\);\n\s*renderAuth\(\);\n\s*loadWorksheets\(\);/.test(html));
ok('the wait is BOUNDED, so the home screen can never hang on it',
   /var ROSTER_WAIT_MS = \d+;/.test(html) && /setTimeout\(function \(\) \{[\s\S]{0,200}\}, ROSTER_WAIT_MS\)/.test(html));

/* ④ AND THE LIST REALLY AWAITS IT, before it filters anything. */
{
  const load = html.slice(html.indexOf('async function readWorksheets('),
                          html.indexOf('/* A PAPER THAT WAS ON THE SHELF'));
  ok('loadWorksheets awaits the roster', /await rosterReady\(\);/.test(load));
  ok('…BEFORE it reads or filters a single row',
     load.indexOf('await rosterReady()') < load.indexOf('.where(\'ownerUid\'') &&
     load.indexOf('await rosterReady()') < load.indexOf('worksheets = out.filter(canSeeWorksheet)'),
     'filtering first and repainting afterwards is a flash of another class\'s papers');
  ok('…and an account signed out while it waited paints nothing',
     /await rosterReady\(\);\n[\s\S]{0,160}if \(!currentUser\) \{ worksheets = \[\]; assignments = \[\]; renderWorksheets\(\); return; \}/.test(load));
}
S.currentUser = null;
S.myStudents = [];

section('Who has signed in');

const r1 = S.personRow('u1', {
  name: 'Wei Ling', email: 'a@b.c', tutorLastSeen: { seconds: 1700000000 },
  tutorOnboard: { v: 1, parent: 'Mrs Tan', students: ['Wei Ling', 'Wei Jie'], enrolled: true, payingFee: false }
});
eq('a row reads the students off the answers', r1.students, ['Wei Ling', 'Wei Jie']);
eq('…and the parent', r1.parent, 'Mrs Tan');
eq('…and knows they are enrolled', r1.enrolled, true);
eq('…and that they owe nothing', r1.paying, false);

/* Somebody who signed in and closed the dialog is exactly the person a
   teacher wants to see, so the row is shown and says so. */
const r2 = S.personRow('u2', { email: 'x@y.z', tutorLastSeen: { seconds: 1700000100 } });
eq('an account that has not answered yet is still a row', r2.email, 'x@y.z');
eq('…and it says it has not answered', r2.answered, false);
eq('…and is not counted as enrolled', r2.enrolled, false);

const sorted = S.peopleSort([
  { name: 'old', email: '', seen: 1000 },
  { name: 'never', email: '', seen: 0 },
  { name: 'newest', email: '', seen: 9000 }
]);
eq('the most recent sign-in comes first', sorted.map(r => r.name), ['newest', 'old', 'never']);

/* The rules for this collection live in another repository and are shared
   with four other apps, so this one writes ONE namespaced field and merges. */
ok('the roster is the centre\'s existing one, not a second list',
   /var PEOPLE_COL = 'studentProfiles'/.test(html));
ok('every write to it is a MERGE',
   !/peopleRef\([^)]*\)\.set\((?![^;]*\{ merge: true \})/.test(html));
/* A name a teacher typed in Ans Key must not be replaced by whatever a
   parent typed here. */
ok('a name is only ever written into an EMPTY one',
   /if \(!known\)/.test(html) && (html.match(/var known = String\(/g) || []).length >= 2);
ok('the gate cannot be dismissed with Esc',
   /\.modalBack\.open:not\(#onboardModal\)/.test(html));
/* Trapping somebody behind a dialog they have already answered — on a
   dropped connection, of all things — is worse than asking twice. */
ok('a write that failed lets them through and asks again next time',
   /roster: answers could not be saved[\s\S]{0,600}onboardFinish\(\)/.test(html));
ok('a gate that throws is not a gate nobody can get past',
   /onboardRequire\(user\)\.catch[\s\S]{0,200}onboardFinish\(\)/.test(html));
ok('the teacher is not asked, and does not get a row',
   /if \(isAdmin\(user\)\) return;/.test(html));

/* =====================================================================
   N. STUDENT USAGE — who did what, and how much
   ===================================================================== */
section('Student usage');

/* Every event a call site can raise must have a LABEL. A key with no entry
   prints its own internal name — "practiceRight" — into a panel a teacher
   reads, which looks like a fault rather than like a missing label. */
const usageKeys = [...html.matchAll(/usageNote\('([a-z]+)'/g)].map(m => m[1]);
ok('every event a call site raises is one the panel can name',
   usageKeys.length >= 8 && usageKeys.every(k => !!S.USAGE_EVENTS[k]),
   'unnamed: ' + usageKeys.filter(k => !S.USAGE_EVENTS[k]).join(', '));
ok('…and every named event says which counter it moves',
   Object.keys(S.USAGE_EVENTS).every(k => !!S.USAGE_EVENTS[k].count && !!S.USAGE_EVENTS[k].label));
eq('an event nobody named still reads as words, not as a blank',
   S.usageLabel('whatever'), 'whatever');

/* THE ONE DOOR. A second writer is a second place to forget the two rules
   below, and a path that logs its own way shows up in no total. */
ok('usageNote and usageAdd are the only things that move a counter',
   (html.match(/_usage\.inc\[field\] = /g) || []).length === 2);
ok('…and usageFlush is the only thing that writes one',
   (html.match(/patch\.tutorUsage = usage;/g) || []).length === 1);

/* 🐛 THE CENSUS, which is the half that matters — it fails on the NEXT
   place somebody writes a dotted key rather than on the last one.

   A quoted key with a dot in it means two OPPOSITE things depending on
   which door it goes through: a field PATH to `update()`, and a literal
   field NAME to `set()`. The second is what shipped, and it is silent —
   the write lands, nothing is denied, and the field simply is not where
   anything reads it.

   It is a whole-file sweep and it can afford to be, because the pattern is
   a narrow one (a QUOTED dotted literal in key position) rather than an
   attempt to strip comments — the trap this repo documents about hand-rolled
   JS strippers. It is clean today. If a dotted key is ever really wanted,
   it belongs on an `update()` and the exemption belongs here, in writing. */
const dottedKey = [
  ...html.matchAll(/\[\s*['"][A-Za-z_$][\w$]*\.[\w$.]*['"]\s*\]\s*=/g),
  ...html.matchAll(/['"][A-Za-z_$][\w$]*\.[\w$]*['"]\s*:/g)
].map(m => m[0]);
ok('no quoted dotted key is written anywhere in the file',
   dottedKey.length === 0,
   'a dot means a field PATH to update() and a literal field NAME to set(): ' +
   dottedKey.join(' · '));

/* 🐛 THE ONE THAT SHIPPED, AND THE PIN THAT WOULD HAVE CAUGHT IT.

   `set()` does NOT read a dotted key as a path — only `update()` does. So
   `set({'tutorUsage.hints': increment(1)})` writes a TOP-LEVEL field whose
   name contains a full stop, `p.tutorUsage` stays undefined, and every
   counter in the teacher's panel reads 0 while the feed beside it (a plain
   `tutorRecent`) works perfectly. Nothing throws and nothing is denied.

   The old pin asked what the source SAID — it counted the string
   `'tutorUsage.'` — so it was green for the whole life of the bug. This one
   asks what the WRITE would do. */
function dottedKeys(o, path) {
  let bad = [];
  Object.keys(o || {}).forEach(k => {
    if (k.includes('.')) bad.push((path ? path + '.' : '') + k);
  });
  return bad;
}

/* A student's device runs all of this, so what leaves it matters. `seed` is
   what the roster row ALREADY held, because the feed spans sessions now. */
async function usageRun(user, fn, seed) {
  const writes = [];
  const doc = { set: (p, o) => { writes.push({ p, o }); return Promise.resolve(); } };
  // `writes.day` is what the day's own step wrote: the row is read and written in one.
  writes.day = [];
  S.db = { collection: () => ({ doc: () => doc }), runTransaction: run => seed === 'fail' ? Promise.reject(new Error('denied')) : run({
    get: async () => ({ exists: true, data: () => (Array.isArray(seed) || !seed ? { tutorRecent: seed || [] } : seed) }),
    set: (ref, p, o) => { writes.day.push({ p, o }); }
  }) };
  S.firebase = { firestore: { FieldValue: {
    serverTimestamp: () => 'STAMP',
    increment: n => ({ inc: n }), arrayUnion: (...x) => ({ add: x })
  } } };
  S.usageStart(user);
  fn();
  await S.usageFlush(true);
  S.db = null;
  return writes;
}
const student = { uid: 'u1', email: 'kid@example.com' };
const teacher = { uid: 'admin', email: S.ADMIN_EMAIL };

const w = await usageRun(student, () => {
  S.usageNote('mark', '  Term 1   Paper\n2  ');
  S.usageAdd('questions', 18);
  S.usageAdd('correct', 11);
});
eq('a run of work is ONE write', w.length, 1);
eq('…and it is a MERGE, never a set', w[0].o && w[0].o.merge, true);
/* THE COUNTERS LAND WHERE `usageOf` READS THEM — a nested map, so that
   `p.tutorUsage.questions` is a thing that exists. */
eq('a counter goes up by an INCREMENT, not by a number this tab worked out',
   w[0].p.tutorUsage.questions, { inc: 18 });
eq('…so two tabs on one account cannot overwrite each other',
   w[0].p.tutorUsage.marked, { inc: 1 });
eq('the day is counted once, whatever else happened',
   [w.day.length, w.day[0].p.tutorUsage.activeDays, w.day[0].o.merge], [1, { inc: 1 }, true]);
/* "Days used" went up with every visit: only this page's memory was asked. */
const today = w.day[0].p.tutorUsage.lastDay;
const again = await usageRun(student, () => { S.usageNote('chat'); }, { tutorUsage: { lastDay: today, activeDays: 4 } });
eq('a second visit on the same day is not a second day', again.day.length, 0);
const morrow = await usageRun(student, () => { S.usageNote('chat'); }, { tutorUsage: { lastDay: '2026-01-02', activeDays: 4 } });
eq('…and another day is one more', [morrow.day[0].p.tutorUsage.activeDays, morrow.day[0].p.tutorUsage.lastDay], [{ inc: 1 }, today]);
/* A page left open since yesterday asks the ROW, which another device has counted today already (v1.112). */
const leftOpen = await usageRun(student, () => { S.usageNote('chat'); S._usage.day = '2026-01-02'; }, { tutorUsage: { lastDay: today, activeDays: 5 } });
eq('a page left open overnight does not count today twice', leftOpen.day.length, 0);
eq('a question left for the teacher is not a question marked', S.USAGE_EVENTS.consultQuestion.count, 'questionsleft');
eq('…and the panel really reads back what the write put there',
   S.usageOf({ tutorUsage: { questions: 18, marked: 1 } }).questions, 18);
/* 🐛 THE SHAPE OF THE BUG ITSELF. A dotted key in a `set()` is a literal
   field name, so this must hold at EVERY level of the patch. */
eq('no key written by a set() carries a dot in it', dottedKeys(w[0].p), []);
eq('…at any level of it', dottedKeys(w[0].p.tutorUsage, 'tutorUsage'), []);
eq('the sign-in stamp goes with it', w[0].p.tutorLastSeen, 'STAMP');
/* A worksheet's own NAME is the most that ever leaves the device. Not a
   question, not an answer, not a mark on a particular question. */
eq('what a line records is folded to one line and capped',
   w[0].p.tutorRecent.add[0].d, 'Term 1 Paper 2');
const long = await usageRun(student, () => { S.usageNote('chat', 'x'.repeat(400)); });
eq('a long detail is cut rather than written whole', long[0].p.tutorRecent.add[0].d.length, 80);

const many = await usageRun(student, () => {
  for (let i = 0; i < S.USAGE_RECENT_MAX + 12; i++) S.usageNote('hint', 'Q' + i);
});
eq('the recent list is capped', many[0].p.tutorRecent.add.length, S.USAGE_RECENT_MAX);
eq('…and it is the LAST ones that are kept',
   many[0].p.tutorRecent.add.at(-1).d,
   'Q' + (S.USAGE_RECENT_MAX + 11));
eq('…while the counter still counts every one of them',
   many[0].p.tutorUsage.hints, { inc: S.USAGE_RECENT_MAX + 12 });

/* 🐛 THE FEED IS ADDED TO, NEVER WRITTEN WHOLE. Written from this page's own idea of it, a sign-in wiped
   the history, and a tab left open overnight wiped what another device had done since. */
const feedSpan = await usageRun(student, () => { S.usageNote('chat', 'today'); },
                                [{ t: 1, k: 'mark', d: 'last week' }]);
eq('only the new line goes up, and the server adds it to what is there',
   feedSpan[0].p.tutorRecent.add.map(e => e.d), ['today']);
eq('…and the row is not rewritten for it', feedSpan.day.map(x => x.p.tutorRecent), [undefined]);
const fullFeed = Array.from({ length: S.USAGE_RECENT_MAX + 30 }, (_, i) => ({ t: i + 1, k: 'mark', d: 'L' + i }));
const trim = (await usageRun(student, () => { S.usageNote('chat', 'today'); }, fullFeed)).day[0].p.tutorRecent;
eq('a list that has grown long is cut once a day to the newest, oldest first',
   [trim.length, trim[0].d, trim.at(-1).d], [S.USAGE_RECENT_MAX, 'L30', 'L' + (S.USAGE_RECENT_MAX + 29)]);
const blind = await usageRun(student, () => { S.usageNote('chat', 'today'); }, 'fail');
eq('…while the counters still go up, because an increment needs no history',
   blind[0].p.tutorUsage.chats, { inc: 1 });

/* The teacher's own list is a list of the people they teach. Their own use
   of the app is not usage to report, and recording it would put the teacher
   at the top of their own roster every single day. */
const t = await usageRun(teacher, () => { S.usageNote('mark', 'anything'); S.usageAdd('questions', 9); });
eq('the teacher is not recorded', t.length, 0);

/* Signing out FLUSHES what is still in hand — the last few minutes of a
   lesson must not die with the tab — and then records nothing more. Writing
   anything after it would file one student's work under whoever signs in
   next on a shared iPad. */
const bye = (() => {
  const writes = [];
  S.db = { collection: () => ({ doc: () => ({ set: p => { writes.push(p); return Promise.resolve(); } }) }), runTransaction: () => Promise.resolve() };
  S.firebase = { firestore: { FieldValue: { serverTimestamp: () => 'STAMP', increment: n => ({ inc: n }), arrayUnion: (...x) => x } } };
  S.usageStart(student);
  S.usageNote('chat');
  S.usageStop();
  const afterStop = writes.length;
  S.usageNote('chat');
  S.usageAdd('questions', 5);
  S.usageFlush(true);
  S.db = null;
  return { afterStop, total: writes.length };
})();
eq('signing out files what is still in hand', bye.afterStop, 1);
eq('…and nothing is recorded once the account has gone', bye.total, 1);

const nothing = await usageRun(student, () => {});
eq('a session with nothing in it writes nothing at all', nothing.length, 0);

const zero = await usageRun(student, () => { S.usageAdd('questions', 0); S.usageAdd('correct', NaN); });
eq('a count of nothing is not a count', zero.length, 0);

/* ---- What is read back out ---- */
const fresh = S.usageOf({});
eq('an account from before any of this reads as zeros, never as nothing',
   [fresh.questions, fresh.hints, fresh.activeDays], [0, 0, 0]);
eq('…and says it has done nothing', fresh.any, false);
/* Signing in and doing nothing is its own answer, and the panel says it in
   words. Folded into "any" it would show a grid of twelve zeros instead. */
eq('signing in is not, by itself, doing something',
   S.usageOf({ tutorUsage: { sessions: 9 } }).any, false);
eq('…but one worksheet is', S.usageOf({ tutorUsage: { worksheets: 1 } }).any, true);
eq('…and so is a mistake practised',
   S.usageOf({ tutorUsage: { practice: 1 } }).any, true);

/* A blank was not an attempt. Counting it as one reports a child who ran
   out of time as a child who got it wrong — which is the same rule the
   marking, the report and the practice retry all carry. */
const acc = S.usageOf({ tutorUsage: { correct: 6, partial: 0, wrong: 2, blank: 12 } });
eq('accuracy is over what was ATTEMPTED', acc.attempted, 8);
eq('…so a page left blank never counts against them', S.usageAccuracy(acc), 75);
eq('a partial counts half', S.usageAccuracy(S.usageOf({ tutorUsage: { correct: 1, partial: 1 } })), 75);
eq('nothing attempted has no accuracy at all',
   S.usageAccuracy(S.usageOf({ tutorUsage: { hints: 4 } })), null);

/* 🐛 THE HISTORY THE BROKEN WRITE LEFT BEHIND IS STILL READ. Every counter
   a student earned before v1.50.0 is on the row under a flat key literally
   named `tutorUsage.questions`. Falling back to it would report a child
   with four hundred questions behind them as having done the three they
   have done since the deploy, so the two are ADDED — which is also what
   makes it need no migration and be right on the first render. */
const legacy = S.usageOf({ 'tutorUsage.questions': 57, 'tutorUsage.marked': 3,
                           'tutorUsage.correct': 40, 'tutorUsage.wrong': 17 });
eq('what the broken write recorded is not lost', [legacy.questions, legacy.marked], [57, 3]);
eq('…and it counts as having done something', legacy.any, true);
eq('…and it still has an accuracy', S.usageAccuracy(legacy), 70);
const both = S.usageOf({ 'tutorUsage.questions': 57, tutorUsage: { questions: 4 } });
eq('the old total and the new one are ADDED, never one or the other',
   both.questions, 61);
eq('the last day falls back to the old key when there is no new one',
   S.usageOf({ 'tutorUsage.lastDay': '2026-09-22' }).lastDay, '2026-09-22');

const feed = S.usageRecent({ tutorRecent: [{ t: 10, k: 'hint' }, { t: 90, k: 'chat' }, { t: 50, k: 'mark' }] });
eq('the feed reads newest first', feed.map(e => e.k), ['chat', 'mark', 'hint']);
eq('a feed that is not a list is not a crash', S.usageRecent({ tutorRecent: 'oops' }).length, 0);

/* The day key is the student's own evening, not a timezone's. */
eq('the day is a LOCAL day', S.usageDayKey(new Date(2026, 0, 5, 23, 30)), '2026-01-05');

ok('the panel it opens exists', /id="personModal"/.test(html) && /id="personBody"/.test(html));

/* =====================================================================
   N. THE COVER — the front page, on a stack of sheets
   ===================================================================== */
section('The worksheet cover');

/* A field on a document, rendered straight into an <img src>. Only ever a
   picture this app drew — never a url the document happens to be carrying. */
eq('a cover is a picture, not a link', S.coverOf({ cover: 'https://example.com/x.png' }), '');
eq('…nor a script url', S.coverOf({ cover: 'javascript:alert(1)' }), '');
eq('…and a real one is kept', S.coverOf({ cover: 'data:image/jpeg;base64,AAAA' }),
   'data:image/jpeg;base64,AAAA');
eq('a worksheet with no cover has none', S.coverOf({}), '');

/* The stack SAYS how much paper there is rather than being decoration. */
eq('one page is one sheet', S.coverSheets(1), 0);
eq('two pages puts one behind it', S.coverSheets(2), 1);
eq('a whole paper is a stack', S.coverSheets(9), 2);
eq('…and it never grows past two', S.coverSheets(400), 2);

/* =====================================================================
   📚 THE BOOKSHELF — level, then subject, then topic along the shelf
   ===================================================================== */
section('The bookshelf');
{
  const ws = [
    { id: 'a', level: 'P5', subject: 'science', topic: 'Heat', updatedAt: 10 },
    { id: 'b', level: 'P6', subject: 'math', topic: '', updatedAt: 50 },
    { id: 'c', level: 'P5', subject: 'science', topic: '', updatedAt: 90 },
    { id: 'd', level: 'P5', subject: 'science', topic: 'Cells', updatedAt: 20 },
    { id: 'e', level: 'P5', subject: 'math', topic: 'Fractions', updatedAt: 30 },
    { id: 'f', level: '', subject: '', updatedAt: 99 },
    { id: 'g', level: 'P5', subject: 'science', topic: 'heat', updatedAt: 40 },
    { id: 'h', level: 'S1', subject: 'science', updatedAt: 1 },
    { id: 'i', level: 'P3', subject: 'science', updatedAt: 1 }
  ];
  const groups = S.shelfGroups(ws);
  eq('one shelf per level and subject, levels up the ladder, subjects in the centre\'s order, untagged LAST',
     groups.map(g => g.level + '|' + g.subject), ['P3|science', 'P5|science', 'P5|math', 'P6|math', 'S1|science', '|']);
  const p5sci = groups[1];
  eq('along a shelf the papers are filed by topic, a topic\'s newest first, no topic at the end',
     p5sci.items.map(w => w.id), ['d', 'g', 'a', 'c']);
  eq('an untagged worksheet is on its own shelf rather than dropped', groups[5].items.map(w => w.id), ['f']);
  eq('a shelf says what it holds', [S.shelfTitle(p5sci), S.shelfTitle(groups[5])], ['P5 · Science', 'Any level · Any subject']);
  eq('an empty list is no shelves', S.shelfGroups([]), []);
  eq('a Firestore stamp, a Date and a number all order a shelf',
     S.shelfGroups([
       { id: 'x', level: 'P4', subject: 'math', updatedAt: { toMillis: () => 5 } },
       { id: 'y', level: 'P4', subject: 'math', updatedAt: new Date(9) },
       { id: 'z', level: 'P4', subject: 'math', updatedAt: 7 }
     ])[0].items.map(w => w.id), ['y', 'z', 'x']);
  /* THE WHEEL, pinned as a function of distance from the middle. */
  const mid = S.shelfWheelPose(0);
  eq('the card in the middle faces you, full size', [mid.rot, mid.z, mid.scale, mid.op], [0, 0, 1, 1]);
  const l = S.shelfWheelPose(-0.5), r = S.shelfWheelPose(0.5);
  ok('a card to the left turns the opposite way to a card to the right, by the same amount', l.rot === -r.rot && r.rot < 0, JSON.stringify([l, r]));
  ok('…and both sink and shrink the same', l.z === r.z && l.z < 0 && l.scale === r.scale && l.scale < 1);
  ok('the pose is clamped, so a card far along the shelf is not turned edge-on into nothing',
     S.shelfWheelPose(4).rot === S.shelfWheelPose(1).rot && S.shelfWheelPose(4).scale > 0.5 && S.shelfWheelPose(-9).op > 0.5);
  ok('a card nearer the middle is turned less', Math.abs(S.shelfWheelPose(0.2).rot) < Math.abs(S.shelfWheelPose(0.6).rot));
  eq('with motion switched off a card is never turned at all', S.shelfWheelPose(0.7, false), { rot: 0, z: 0, scale: 1, op: 1 });
  ok('junk is the middle pose', S.shelfWheelPose('x').rot === 0 && S.shelfWheelPose(undefined).scale === 1);
  ok('the row is the scroller and snaps to a paper', /\.shelfRow \{[^}]*scroll-snap-type: x mandatory/.test(html) && /\.shelfItem \{[^}]*scroll-snap-align: center/.test(html));
  /* 📱 v1.65.1: a bookcase posed card by card was a GPU layer per paper, and
     an iPhone killed the tab ("Can't open this page") on the first scroll. */
  ok('a shelf card is never a standing GPU layer (no will-change, no preserve-3d)',
     !/\.shelfItem \{[^}]*(will-change|preserve-3d)/.test(html));
  ok('only cards near the visible part of a shelf are turned; the rest stand flat',
     /if \(Math\.abs\(d\) > SHELF_WHEEL_LIVE\) \{ shelfWheelFlat\(cards\[i\]\); continue; \}/.test(html));
  ok('a shelf scrolled off the screen stands every card flat',
     /if \(row\._shelfSeen === false\) \{[\s\S]{0,120}shelfWheelFlat\(cards\[i\]\)/.test(html) &&
     /new IntersectionObserver\(/.test(html));
  ok('one resize listener for the whole bookcase, not one per shelf per repaint',
     /if \(!_shelfResizeBound && typeof window/.test(html) && !/window\.addEventListener\('resize', kick\)/.test(html));
  ok('the wheel is posed off the scroll, one paint a frame', /row\.addEventListener\('scroll', kick, \{ passive: true \}\)/.test(html) && /requestAnimationFrame\(run\)/.test(html));
  ok('the home screen is built from shelfSections over EVERY paper the student has',
     /var entries = shelfEntries\(worksheets, assignmentsForMe\(\)\);[\s\S]{0,1400}var sections = shelfSections\(entries, \{[\s\S]{0,700}\}\);[\s\S]{0,2400}box\.appendChild\(shelfNode\(sec\)\);/.test(html));
  /* 📅 …and the year plates are inserted INSIDE that one loop, off the
     order `shelfSections` has already put the sections in. A second walk
     to place the racks is a second ordering, and the two would disagree
     the first time a shelf moved — a 2026 plate over a 2025 shelf, on a
     page that otherwise looks perfectly arranged. */
  ok('the year plates are placed by the SAME loop that draws the shelves, never a second walk',
     /sections\.forEach\(function \(sec\) \{\n\s*if \(racked && sec\.kind === 'shelf'\) \{\n\s*var y = shelfYearOf\(\{ year: sec\.year \}\);\n\s*if \(rack !== y\) \{ rack = y; box\.appendChild\(shelfRackNode\(y\)\); \}\n\s*\}\n\s*box\.appendChild\(shelfNode\(sec\)\);/.test(html));

  /* EVERY PAPER IS ON A SHELF, OPENED OR NOT (v1.25.0). A set worksheet the
     student has not started stands on the shelf beside the ones they have,
     filed by the same fields; one they HAVE started is on the shelf as
     their own copy and never twice. */
  const own = [
    { id: 'w1', assignmentId: 'a1', level: 'P5', subject: 'science', topic: 'Heat', updatedAt: 50 },
    { id: 'w2', level: 'P5', subject: 'science', topic: 'Cells', updatedAt: 40 }
  ];
  const sets = [
    { id: 'a1', name: 'Started', level: 'P5', subject: 'science', topic: 'Heat', createdAt: 10 },
    { id: 'a2', name: 'Fresh', level: 'P5', subject: 'science', topic: 'Heat', createdAt: 60, pageCount: 4, school: 'Nan Hua' },
    { id: 'w2', name: 'The teacher\'s own upload, already on the shelf as their worksheet', level: 'P5', subject: 'science' },
    null
  ];
  const entries = S.shelfEntries(own, sets);
  eq('own worksheets come first, then every set worksheet not yet started, and a started one is not doubled',
     entries.map(e => e.id), ['w1', 'w2', 'set:a2']);
  const fresh = entries[2];
  ok('a set entry carries what the shelf files by — level, subject, topic, school, pages — and is stamped by the set date',
     fresh.set === sets[1] && fresh.level === 'P5' && fresh.subject === 'science' && fresh.topic === 'Heat' &&
     fresh.school === 'Nan Hua' && fresh.pageCount === 4 && fresh.updatedAt === 60 && fresh.name === 'Fresh');
  eq('…so it stands ON the same shelf, beside the started papers on its topic',
     S.shelfGroups(entries).map(g => g.level + '|' + g.subject + ':' + g.items.map(w => w.id).join(',')),
     ['P5|science:w2,set:a2,w1']);
  eq('an empty home is empty', S.shelfEntries([], []), []);
  eq('a set worksheet whose level nobody has answered is still an entry (the filter is the caller\'s)',
     S.shelfEntries([], [{ id: 'a9', name: 'x' }]).map(e => e.id), ['set:a9']);
  ok('the shelf draws a set entry with the set card and every card as a booklet',
     /var card = w\.set \? setCardNode\(w\.set\) : wsCardNode\(w, \(recent && !backupShelf\) \? \{[\s\S]{0,260}\} : null\);\n\s*card\.classList\.add\('booklet'\);/.test(html));
  ok('a set worksheet not opened yet says so on its cover',
     /if \(!mine\) meta\.appendChild\(chipNode\('✨ Not opened yet', 'chip chipNew'\)\);/.test(html));
  ok('the set record carries the topic and the school the shelf files by',
     /topic: w\.topic \|\| '',\n\s*school: w\.school \|\| '',[\s\S]{0,700}\n\s*guidance: level,/.test(html));
  /* THE WOOD AND THE BOOKLETS, against the stylesheet. Drawn, never a
     picture: a school wifi that blocks the image leaves a broken tile
     behind every shelf. */
  ok('the shelf is drawn in wood from gradients, with no picture to fetch',
     /\.shelf \{[^}]*--wood: #A9743F;[^}]*repeating-linear-gradient\(90deg,/.test(html) &&
     !/\.shelf \{[^}]*url\(/.test(html));
  ok('the plank is the same timber, lit on its edge with a shadow under it',
     /\.shelfPlank \{[^}]*var\(--wood-edge\)[^}]*box-shadow: 0 8px 14px/.test(html));
  ok('a booklet has a spine with two staples, and its sheets fan out at the right edge',
     /\.wsCard\.booklet::before \{[^}]*#2F4858/.test(html) &&
     /\.wsCard\.booklet \{[^}]*1px 0 0 #F2ECDD, 2px 0 0 #E4DCCB/.test(html));
  ok('a set booklet wears the class\'s blue spine', /\.wsCard\.booklet\.setCard::before \{[^}]*#1565C0/.test(html));
  /* =====================================================================
     🗂 SHELVES THE TEACHER MAKES (v1.37.0)
     ---------------------------------------------------------------------
     Every failure here is silent and the bookcase still paints, which is
     why each of these is a case rather than a comment: a paper on a shelf
     nobody draws looks exactly like a paper that was never uploaded.
     ===================================================================== */
  /* ① THE CATALOGUE READER. It is the one door every path that shows or
        writes a shelf goes through, so a record half-written by a failed
        version can never paint a nameless shelf onto the bookcase. */
  eq('junk, nameless and duplicate shelves never reach the bookcase',
     S.shelfNorm([
       { id: 'a', name: 'Prelims', order: 1 },
       null, 'nope', { name: 'no id' }, { id: 'b' },
       { id: 'a', name: 'the same id twice' },
       { id: 'c', name: '  2025   papers  ', order: 0 }
     ]).map(x => x.id + ':' + x.name), ['c:2025 papers', 'a:Prelims']);
  eq('a shelf with no order sorts where it was written, and a name is folded and capped',
     S.shelfNorm([{ id: 'x', name: 'z'.repeat(80) }])[0].name.length, 48);
  eq('a bookcase holds no more shelves than one Firestore document can',
     S.shelfNorm(Array.from({ length: 400 }, (_, i) => ({ id: 's' + i, name: 'n' + i }))).length, 120);
  eq('an empty catalogue is an empty bookcase', S.shelfNorm(undefined), []);
  const cat = S.shelfNorm([
    { id: 's1', name: '2025 papers', order: 0 },
    { id: 's2', name: 'Prelims', order: 1 }
  ]);
  eq('a shelf is found and named by its id', [S.shelfLabel(cat, 's2'), S.shelfLabel(cat, 'gone')], ['Prelims', '']);

  /* ①½ 🗂 THE ORDER OF THE SHELVES THEMSELVES. The one thing that makes
         this whole feature either work or quietly not happen is the
         RENUMBER: `shelfSave` runs `shelfNorm` before it writes, and
         `shelfNorm` sorts by `order` FIRST — so a list whose array order
         was changed and whose `order` fields were not is sorted straight
         back into the arrangement it started in. The write lands, the
         toast says the shelf moved, the bookcase repaints exactly as it
         was, and nothing on any screen says why. */
  const three = S.shelfNorm([
    { id: 's1', name: 'A', order: 0 },
    { id: 's2', name: 'B', order: 1 },
    { id: 's3', name: 'C', order: 2 }
  ]);
  eq('a shelf moved to the front is STILL at the front once the catalogue is re-read',
     S.shelfNorm(S.shelfReorder(three, 's3', 0)).map(s => s.id), ['s3', 's1', 's2']);
  eq('…which is the renumber: every shelf is written back with the place it now stands in',
     S.shelfReorder(three, 's3', 0).map(s => s.order), [0, 1, 2]);
  eq('▼ moves a shelf one place down the bookcase and ▲ one place up',
     [S.shelfReorder(three, 's1', 1).map(s => s.id).join(','),
      S.shelfReorder(three, 's3', 1).map(s => s.id).join(',')],
     ['s2,s1,s3', 's1,s3,s2']);
  eq('a move carries the shelf\'s own name with it, so nothing is renamed by being dragged',
     S.shelfReorder(three, 's3', 0).map(s => s.name), ['C', 'A', 'B']);
  /* A shelf that is no longer on the bookcase cannot be moved, and putting
     it back would be a reorder resurrecting a shelf somebody deleted. */
  eq('a shelf the catalogue no longer has moves nothing and is never put back',
     S.shelfReorder(three, 'gone', 0).map(s => s.id), ['s1', 's2', 's3']);
  eq('a position that is not a number moves nothing at all',
     [S.shelfReorder(three, 's3', 'x').map(s => s.id).join(','),
      S.shelfReorder(three, 's3', undefined).map(s => s.id).join(',')],
     ['s1,s2,s3', 's1,s2,s3']);
  /* An index worked out from a RANK is clamped to the ends — the honest
     answer to "further than the bookcase goes" — where a POSITION on a
     child's page is never clamped (`_markAt`), because there a clamp is a
     guess about which question was meant. */
  eq('a place off either end of the bookcase is pulled to the end, never dropped',
     [S.shelfReorder(three, 's1', 99).map(s => s.id).join(','),
      S.shelfReorder(three, 's3', -5).map(s => s.id).join(',')],
     ['s2,s3,s1', 's3,s1,s2']);
  eq('moving a shelf to where it already stands changes nothing',
     S.shelfReorder(three, 's2', 1).map(s => s.id), ['s1', 's2', 's3']);
  eq('an empty bookcase has nothing to move', S.shelfReorder([], 's1', 0), []);
  ok('the reorder is PURE — the catalogue it was handed is untouched by any of that',
     three.map(s => s.id + ':' + s.order).join(',') === 's1:0,s2:1,s3:2');

  /* ② WHICH SHELF A PAPER IS ON — the whole of “every student has the same
        papers on the same shelves”. The ASSIGNMENT is read over the copy,
        so the teacher moving a paper this morning moves it for the child
        who started it yesterday. Read off each copy instead and the move
        would only ever reach the students who had not begun. */
  const live = [{ id: 'a1', shelf: 's2' }];
  eq('a student\'s copy reads the shelf LIVE off the assignment, never its own stale field',
     S.worksheetShelfId({ id: 'w1', assignmentId: 'a1', shelf: 's1' }, live, true), 's2');
  eq('…and the teacher\'s own paper, which IS the assignment, the same way',
     S.worksheetShelfId({ id: 'a1', shelf: 's1' }, live, true), 's2');
  eq('until the assignment list has arrived the copy\'s own field stands, so a cold start is not a bookcase emptied for a second',
     S.worksheetShelfId({ id: 'w1', assignmentId: 'a1', shelf: 's1' }, live, false), 's1');
  eq('a paper nobody set is the owner\'s own arrangement',
     S.worksheetShelfId({ id: 'own', shelf: 's1' }, live, true), 's1');
  eq('a set worksheet not yet started reads the assignment it IS',
     S.worksheetShelfId({ id: 'set:a1', set: { id: 'a1', shelf: 's2' } }, [], true), 's2');
  eq('nothing anywhere is the unsorted shelf', [S.worksheetShelfId(null, live, true), S.worksheetShelfId({ id: 'x' }, live, true)], ['', '']);

  /* ②½ 📄 WHAT A PAPER IS CALLED, and the whole of “rename it once and the
         class reads the new name”. Same rule as the shelf above and for the
         same reason — a name kept per copy would only ever govern the
         students who had not started yet — with ONE deliberate difference:
         an EMPTY live name is not an answer. */
  const named = [{ id: 'a1', name: 'Prelim 2025' }];
  eq('a student\'s copy reads the name LIVE off the assignment, never its own stale field',
     S.worksheetName({ id: 'w1', assignmentId: 'a1', name: 'Prelim 2024' }, named, true), 'Prelim 2025');
  eq('…and the teacher\'s own paper, which IS the assignment, the same way',
     S.worksheetName({ id: 'a1', name: 'Prelim 2024' }, named, true), 'Prelim 2025');
  eq('until the assignment list has arrived the copy\'s own name stands, so a cold start is not a bookcase of blank cards',
     S.worksheetName({ id: 'w1', assignmentId: 'a1', name: 'Prelim 2024' }, named, false), 'Prelim 2024');
  eq('a paper nobody set is the owner\'s own name',
     S.worksheetName({ id: 'own', name: 'My notes' }, named, true), 'My notes');
  eq('a set worksheet not yet started reads the assignment it IS',
     S.worksheetName({ id: 'set:a1', set: { id: 'a1', name: 'Prelim 2025' } }, [], true), 'Prelim 2025');
  /* THE ONE DIFFERENCE FROM THE SHELF: '' is a real shelf and is not a real
     name, so an assignment set before it was named must not blank a copy
     that has a perfectly good title. */
  eq('an EMPTY live name falls back to the copy\'s own rather than blanking it',
     S.worksheetName({ id: 'w1', assignmentId: 'a1', name: 'Prelim 2024' }, [{ id: 'a1', name: '   ' }], true),
     'Prelim 2024');
  eq('a paper with no name anywhere still reads as something',
     [S.worksheetName({ id: 'x' }, named, true), S.worksheetName({ id: 'set:z', set: { id: 'z' } }, [], true)],
     ['Untitled', 'Worksheet']);
  eq('nothing at all is the empty string', S.worksheetName(null, named, true), '');

  /* A TYPED NAME IS TIDIED AND NEVER INVENTED. An empty answer comes back
     EMPTY so the rename can refuse it — writing “Untitled” over a paper
     that had a title is not what a mis-tap should cost. */
  eq('the whitespace in a pasted title is folded to one line',
     S.wsNameClean('  Nan Hua\n P5   Science \t SA2  '), 'Nan Hua P5 Science SA2');
  eq('nothing typed comes back EMPTY, never a made-up name',
     [S.wsNameClean(''), S.wsNameClean('   '), S.wsNameClean(null), S.wsNameClean(undefined)], ['', '', '', '']);
  eq('a name longer than the cap is cut rather than allowed to be a shelf wide',
     S.wsNameClean('x'.repeat(200)).length, S.WS_NAME_MAX);
  eq('…and a name inside the cap is byte-for-byte what was typed',
     S.wsNameClean('P5 Science SA2 2024'), 'P5 Science SA2 2024');

  /* ③ AN UNKNOWN SHELF ID READS AS UNSORTED. That one line is what makes
        taking a shelf off the bookcase safe — its papers fall back onto
        “Not on a shelf yet” rather than into a section nothing draws, so a
        paper can never be lost by shelf bookkeeping. */
  const shelved = [
    { id: 'p', level: 'P5', subject: 'science', updatedAt: 9, shelf: 's1' },
    { id: 'q', level: 'P5', subject: 'science', updatedAt: 8, shelf: 's2' },
    { id: 'r', level: 'P5', subject: 'science', updatedAt: 7, shelf: 'DELETED' },
    { id: 't', level: 'P5', subject: 'science', updatedAt: 6 }
  ];
  const shelfOf = w => w.shelf || '';
  eq('a paper on a shelf that has gone is back with the unsorted ones, never lost',
     S.shelfGroups(shelved, { shelves: cat, shelfOf }).map(g => g.shelf + ':' + g.items.map(w => w.id).join(',')),
     ['s1:p', 's2:q', ':r,t']);
  eq('the shelves stand in the teacher\'s order and the unsorted one is ALWAYS last',
     S.shelfGroups(shelved, { shelves: S.shelfNorm([{ id: 's2', name: 'Prelims', order: 0 }, { id: 's1', name: '2025 papers', order: 1 }]), shelfOf })
       .map(g => g.shelf), ['s2', 's1', '']);
  /* With no shelves made, this is byte-for-byte the bookcase the app had
     before they existed — which is what makes a centre that never makes
     one completely unaffected. */
  eq('called with nothing, the grouping is exactly what it always was',
     S.shelfGroups(shelved).map(g => g.level + '|' + g.subject + '|' + g.shelf + ':' + g.items.map(w => w.id).join(',')),
     ['P5|science|:p,q,r,t']);
  eq('a shelf says its name, and the class it is under unless that class is the one being shown',
     [S.shelfTitle({ level: 'P5', subject: 'science', shelf: 's1' }, { shelves: cat }),
      S.shelfTitle({ level: 'P5', subject: 'science', shelf: 's1' }, { shelves: cat, scoped: true }),
      S.shelfTitle({ level: 'P5', subject: 'science', shelf: '' }, { shelves: cat, scoped: true }),
      S.shelfTitle({ level: 'P5', subject: 'science', shelf: '' }, { shelves: [] })],
     ['P5 · Science · 2025 papers', '2025 papers', 'Not on a shelf yet', 'P5 · Science']);

  /* ④ THE SCOPE NEVER HIDES WORK. A paper with no level or no subject
        passes every scope, so picking a class can never make somebody's
        own untagged upload disappear — it stands on its own “Any level”
        shelf instead, which is `canSeeWorksheet`'s rule applied to the
        picker. */
  ok('a scope narrows to one class',
     S.shelfInScope({ level: 'P5', subject: 'science' }, { level: 'P5', subject: 'science' }) &&
     !S.shelfInScope({ level: 'P6', subject: 'science' }, { level: 'P5', subject: '' }) &&
     !S.shelfInScope({ level: 'P5', subject: 'math' }, { level: '', subject: 'science' }));
  ok('…and an UNTAGGED paper passes every scope there is',
     S.shelfInScope({ level: '', subject: '' }, { level: 'P5', subject: 'science' }) &&
     S.shelfInScope({ level: 'P5', subject: '' }, { level: 'P5', subject: 'math' }) &&
     S.shelfInScope({ id: 'x' }, { level: 'S1', subject: 'chinese' }));
  ok('an empty scope is every paper', S.shelfInScope({ level: 'P6', subject: 'math' }, {}));

  /* ⑤ 🕒 RECENTLY OPENED. The LATER of `lastOpenedAt` and `updatedAt`,
        because either alone is a shelf that quietly misses half of what
        belongs on it: a paper written on and never re-opened, and a paper
        opened and read without a mark. */
  const T = 1_700_000_000_000;
  eq('the later of opened and saved is when a paper was last worked on',
     [S.shelfRecentStamp({ lastOpenedAt: T, updatedAt: T - 5000 }),
      S.shelfRecentStamp({ lastOpenedAt: T - 5000, updatedAt: T }),
      S.shelfRecentStamp({ updatedAt: T })], [T, T, T]);
  eq('a set worksheet nobody has started has never been opened, whatever the set date says',
     S.shelfRecentStamp({ set: { id: 'a1' }, updatedAt: T }), 0);
  const recent = S.shelfRecentItems([
    { id: 'old', updatedAt: T - 90 * 86400000 },
    { id: 'now', updatedAt: T - 1000 },
    { id: 'yday', updatedAt: T - 26 * 3600000 },
    { id: 'never' },
    { id: 'skew', updatedAt: T + 40 * 86400000 },
    { id: 'set:a', set: { id: 'a' }, updatedAt: T }
  ], { now: T });
  eq('newest first, nothing that was never opened, nothing outside the window',
     recent.map(r => r.w.id), ['now', 'yday']);
  ok('…and a clock a month fast cannot pin a paper to the front of the shelf for ever',
     !recent.some(r => r.w.id === 'skew'));
  eq('the shelf is capped: it is a shelf, not a log',
     S.shelfRecentItems(Array.from({ length: 40 }, (_, i) => ({ id: 'w' + i, updatedAt: T - i * 1000 })), { now: T }).length, 12);
  eq('the stamp comes back WITH the paper, so the card and the shelf cannot disagree about when',
     recent[0].t, T - 1000);
  eq('how long ago, in words',
     [S.shelfAgo(T - 30000, T), S.shelfAgo(T - 20 * 60000, T), S.shelfAgo(T - 5 * 3600000, T),
      S.shelfAgo(T - 30 * 3600000, T), S.shelfAgo(T - 4 * 86400000, T), S.shelfAgo(0, T)],
     ['just now', '20 minutes ago', '5 hours ago', 'yesterday', '4 days ago', '']);

  /* ⑥ THE ONE PLACE A HOME SCREEN BECOMES AN ORDERED LIST OF SHELVES. */
  const home = [
    { id: 'p', level: 'P5', subject: 'science', updatedAt: T - 1000, shelf: 's1' },
    { id: 'q', level: 'P5', subject: 'science', updatedAt: T - 9000, shelf: 's2' },
    { id: 'u', level: 'P6', subject: 'math', updatedAt: T - 3000, shelf: 's1' },
    { id: 'n', level: '', subject: '', updatedAt: T - 4000 }
  ];
  const secAll = S.shelfSections(home, { shelves: cat, shelfOf, now: T });
  eq('🕒 Recently opened leads the bookcase, then the shelves in order, then the unsorted',
     secAll.map(x => x.kind + ':' + (x.shelf || '-')),
     ['recent:recent', 'shelf:s1', 'shelf:s2', 'shelf:s1', 'shelf:-']);
  eq('…and a paper on the recent shelf is STILL standing on its own shelf below it',
     [secAll[0].items.map(w => w.id).join(','), secAll[1].items.map(w => w.id).join(',')],
     ['p,u,n,q', 'p']);
  eq('with one class in view the headings lose the class and keep it on anything else',
     S.shelfSections(home, { shelves: cat, shelfOf, now: T, scope: { level: 'P5', subject: 'science' } })
       .filter(x => x.kind === 'shelf').map(x => x.title),
     ['2025 papers', 'Prelims', 'Any level · Any subject · Not on a shelf yet']);
  eq('…and an untagged paper of somebody\'s own is never filtered away by a scope',
     S.shelfSections(home, { shelves: cat, shelfOf, now: T, scope: { level: 'P5', subject: 'science' } })
       .filter(x => x.kind === 'shelf').map(x => x.items.map(w => w.id).join(',')),
     ['p', 'q', 'n']);
  /* THE EMPTY SHELVES ARE THE TEACHER'S OWN, and only with ONE class in
     view: a shelf is a label with no class of its own, so on “every class”
     there is no heading it could honestly stand under. A shelf you cannot
     see is a shelf you cannot drag onto, and one made a moment ago that
     does not appear reads as a creation that failed. */
  const cat3 = S.shelfNorm(cat.concat([{ id: 's3', name: 'Heat revision', order: 2 }]));
  eq('the teacher sees a shelf with nothing on it yet, in its place, with somewhere to drop',
     S.shelfSections(home, { shelves: cat3, shelfOf, now: T, showEmpty: true, scope: { level: 'P5', subject: 'science' } })
       .filter(x => x.kind === 'shelf').map(x => (x.shelf || '-') + (x.empty ? '!' : '')),
     ['s1', 's2', 's3!', '-!', '-']);
  ok('a student is never shown an empty shelf',
     !S.shelfSections(home, { shelves: cat3, shelfOf, now: T, scope: { level: 'P5', subject: 'science' } })
       .some(x => x.kind === 'shelf' && !x.items.length));
  ok('…and neither is the teacher on “every class”, where a label has no class to stand under',
     !S.shelfSections(home, { shelves: cat3, shelfOf, now: T, showEmpty: true })
       .some(x => x.kind === 'shelf' && !x.items.length));
  ok('nothing at all is no shelves rather than a page of empty ones',
     S.shelfSections([], { shelves: cat, shelfOf, now: T }).length === 0);
  /* 🗄 v1.53.0 — A STUDENT'S COPY OF A WITHDRAWN PAPER STANDS ON THE
     BACKUP SHELF, never vanishes. */
  {
    const live = [{ id: 'a1' }];
    eq('a copy whose assignment is still set is not backup',
       S.worksheetIsBackup({ id: 'c1', assignmentId: 'a1' }, live, true), false);
    eq('a copy whose assignment has gone IS backup',
       S.worksheetIsBackup({ id: 'c2', assignmentId: 'gone' }, live, true), true);
    eq('…but NOT while the list has not arrived (or the read failed) — a blip must not move a class\'s work',
       S.worksheetIsBackup({ id: 'c2', assignmentId: 'gone' }, [], false), false);
    eq('a student\'s own upload and an unstarted set entry are never backup',
       [S.worksheetIsBackup({ id: 'own' }, live, true),
        S.worksheetIsBackup({ id: 'set:x', set: { id: 'x' }, assignmentId: 'x' }, live, true)], [false, false]);
    const papers = [
      { id: 'c1', assignmentId: 'a1', level: 'P5', subject: 'science', updatedAt: 1 },
      { id: 'c2', assignmentId: 'gone', level: 'P5', subject: 'science', updatedAt: 2 }
    ];
    const secs = S.shelfSections(papers, { shelves: [], now: 0,
      backupOf: w => S.worksheetIsBackup(w, live, true) });
    const last = secs[secs.length - 1];
    ok('the withdrawn copy stands on ONE backup shelf, LAST, and on no other shelf',
       last.kind === 'backup' && last.items.map(w => w.id).join() === 'c2' &&
       !secs.slice(0, -1).some(sec => sec.items.some(w => w.id === 'c2')));
    ok('…and nothing is lost: every paper is on exactly one shelf',
       secs.filter(sec => sec.kind !== 'recent').reduce((n, sec) => n + sec.items.length, 0) === 2);
    eq('with no backupOf the sections are byte-for-byte what they were',
       JSON.stringify(S.shelfSections(papers, { shelves: [], now: 0 })),
       JSON.stringify(S.shelfSections(papers, { shelves: [], now: 0, backupOf: null })));
    ok('the home screen asks it for a STUDENT only',
       /backupOf: isAdmin\(currentUser\) \? null\s*: function \(w\) \{ return worksheetIsBackup\(w, assignments, assignmentsLoaded\); \}/.test(html));
  }

  /* ⑦ THE RULES THAT CANNOT BE READ OFF A PURE FUNCTION, against the file.
        The catalogue lives in a collection whose Firestore rules already
        exist — a collection of its own would need a line in another
        repository's rules and would fail CLOSED until somebody deployed
        it, with nothing on any screen to say why. */
  ok('the catalogue is one reserved document in the collection the assignments already use',
     /db\.collection\(ASSIGN_COLLECTION\)\.doc\(SHELF_DOC_ID\)/.test(html) &&
     !/collection\('tutorShelves'\)/.test(html));
  /* 🐛 v1.37.0 NAMED IT `__shelves__` AND FIRESTORE REFUSED EVERY READ AND
     EVERY WRITE — an id matching `__.*__` is RESERVED. Making a shelf
     toasted “Resource id … is invalid because it is reserved”, and the
     READ failed with it too: caught, so the bookcase simply stood there
     with no shelves on it and nothing on the screen said why. A document
     id is data, and this one is typed into the source rather than
     generated, so the SHAPE is what has to be pinned. */
  const shelfDocId = (html.match(/var SHELF_DOC_ID = '([^']*)';/) || [])[1];
  ok('the catalogue\'s document id is an ORDINARY one, never a reserved `__…__` name',
     !!shelfDocId && !/^__.*__$/.test(shelfDocId) && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(shelfDocId));
  ok('…and no id typed into this file wears that shape, the 🕒 section key included',
     ![...html.matchAll(/var SHELF_\w*ID = '([^']*)';/g)].some(m => /^__.*__$/.test(m[1])));
  ok('…and it can never come back as a worksheet set for a class',
     /active: false,/.test(html) && /if \(d\.id === SHELF_DOC_ID\) return;/.test(html));
  ok('a denied read leaves the bookcase the one this app had before shelves existed, never an error',
     // (It keeps the list it had. Emptied, the next new shelf was once written over all the others.)
     /console\.warn\('shelves: the catalogue could not be read', e\);\n\s*shelvesLoaded = false;/.test(html));
  ok('every write to the bookcase goes through the ONE writer',
     // …which is a transaction: the change is put on the list the server has at that moment (`shelfJoin`).
     !/db\.collection\(ASSIGN_COLLECTION\)\.doc\(SHELF_DOC_ID\)\.(set|update)\(/.test(html) &&
     (html.match(/tx\.set\(ref, \{\s*kind: 'tutorShelves'/g) || []).length === 1);
  /* THE ASSIGNMENT IS WRITTEN FIRST, because it is the record the whole
     class reads: it is what makes “the same papers on the same shelves”
     true, and a teacher's own row that moved while the class's did not is
     the one outcome worth refusing to report as a success. */
  const mover = between('async function moveWorksheetToShelf(', '\n/* ---- Which level and subject are in view', 'the mover');
  ok('the mover writes the ASSIGNMENT before the teacher\'s own row',
     mover.indexOf('db.collection(ASSIGN_COLLECTION).doc(aid).set({ shelf: shelfId }') <
     mover.indexOf('db.collection(COLLECTION).doc(w.id).set({ shelf: shelfId }'));
  ok('…and it refuses anybody but the teacher IN THE HANDLER, not only on the button',
     /async function moveWorksheetToShelf\(id, shelfId\) \{\n\s*if \(!isAdmin\(currentUser\)\)/.test(html));
  ok('…and a shelf that is not on the bookcase any more', /if \(shelfId && !shelfFind\(shelves, shelfId\)\)/.test(mover));
  ok('…and a refused write is NAMED, with the rule to paste',
     /PERMISSION_DENIED/.test(mover) && /assignRulesHint\(\)/.test(mover));
  ok('a copy is never the arrangement: only a paper of the teacher\'s own writes its own row',
     /if \(w && !w\.assignmentId\) \{\n\s*await db\.collection\(COLLECTION\)\.doc\(w\.id\)\.set/.test(mover));
  /* BOTH WAYS OF MOVING A PAPER END AT THE ONE MOVER. `dragstart` is never
     fired by a touchscreen, so a shelf reachable only by dragging is a
     shelf the teacher cannot use on the iPad they teach from. */
  ok('dragging and the 🗂 button both end at the one mover',
     /if \(id && id\.indexOf\(SHELF_DRAG_PREFIX\) !== 0\) moveWorksheetToShelf\(id, g\.shelf \|\| ''\);/.test(html) &&
     /mv\.addEventListener\('click', function \(\) \{ openShelfPick\(w\.id\); \}\);/.test(html));
  ok('the dragged paper is remembered on dragstart, because a shelf may not ask during dragover',
     /var _shelfDragId = '';/.test(html) &&
     /item\.addEventListener\('dragstart', function \(e\) \{\n\s*_shelfDragId = w\.id;/.test(html) &&
     /item\.addEventListener\('dragend', function \(\) \{\n\s*_shelfDragId = '';/.test(html));
  ok('🕒 the recently-opened shelf is not a drop target — it is a view, not a place',
     /if \(teacher && !recent\) \{\n\s*shelf\.dataset\.shelfId/.test(html));
  /* 🗂 THE ORDER OF THE SHELVES IS THE TEACHER'S TOO, and it is written on
     the CATALOGUE every class reads — so a bookcase arranged this morning
     is the bookcase every child opens. Both ways of moving a whole shelf
     end at `moveShelfTo`, exactly as a dragged booklet and the 🗂 button on
     a card both end at `moveWorksheetToShelf`. */
  const shelfMover = between('async function moveShelfTo(', '\n/* 🗂 THE ONE MOVER.', 'the shelf mover');
  ok('the shelf mover refuses anybody but the teacher IN THE HANDLER, not only on the button',
     /async function moveShelfTo\(id, to\) \{\n\s*if \(!isAdmin\(currentUser\)\)/.test(html));
  ok('…and a shelf that is not on the bookcase any more',
     /var s = shelfFind\(shelves, id\);\n\s*if \(!s\)/.test(shelfMover));
  ok('…and it writes through the ONE writer, never a `.set` of its own',
     /if \(!await shelfSave\(next\)\) return false;/.test(shelfMover) && !/\.set\(/.test(shelfMover));
  ok('a shelf that did not move is not reported as one that did',
     /if \(shelfRank\(next, id\) === from\) return false;/.test(shelfMover));
  ok('both ways of moving a WHOLE shelf end at the one shelf mover',
     (html.match(/moveShelfTo\(/g) || []).length === 4 &&
     /if \(g\.shelf && moving !== g\.shelf\) moveShelfTo\(moving, shelfRank\(shelves, g\.shelf\)\);/.test(html) &&
     /moveShelfTo\(g\.shelf, shelfRank\(shelves, g\.shelf\) - 1\);/.test(html) &&
     /moveShelfTo\(g\.shelf, shelfRank\(shelves, g\.shelf\) \+ 1\);/.test(html));
  /* ▲ ▼ ARE THE TOUCH HALF. `dragstart` is never fired by a touchscreen,
     so a bookcase arrangeable only by dragging is one the teacher cannot
     arrange on the iPad they teach from — and they are `shelfTool`, never
     `shelfBtn`, or a phone hides them along with the ‹ › buttons. */
  ok('▲ ▼ survive a phone, because they are not the buttons the phone drops',
     /up\.className = 'iconBtn shelfTool';/.test(html) &&
     /down\.className = 'iconBtn shelfTool';/.test(html) &&
     !/(?:up|down)\.className = '[^']*shelfBtn/.test(html));
  ok('…and the rank is RE-READ when one is pressed, because the button outlives the catalogue it was drawn from',
     /up\.addEventListener\('click', function \(\) \{\n\s*moveShelfTo\(g\.shelf, shelfRank\(shelves, g\.shelf\) - 1\);/.test(html));
  ok('…and they are disabled at the ends rather than silently doing nothing',
     /up\.disabled = !\(rank > 0\);/.test(html) &&
     /down\.disabled = !\(isFinite\(rank\) && rank < shelves\.length - 1\);/.test(html));
  /* THE TWO DRAGS ARE HELD APART, in three ways at once: a global of its
     own, a NAMESPACED payload, and ONE dispatcher that asks which move is
     being made before it does anything. A shelf read as a paper would hand
     a shelf id to `moveWorksheetToShelf` as a worksheet's. */
  ok('a shelf being dragged is remembered in a global of its OWN, never the paper\'s',
     /var _shelfOrderDragId = '';/.test(html) &&
     /grip\.addEventListener\('dragstart', function \(e\) \{\n\s*_shelfOrderDragId = g\.shelf;/.test(html));
  ok('…and it is ALWAYS let go of on dragend, or the next drop moves what was picked up a minute ago',
     /grip\.addEventListener\('dragend', function \(\) \{\n\s*_shelfOrderDragId = '';/.test(html));
  ok('…and its payload is namespaced, so the paper\'s own fallback refuses it',
     /var SHELF_DRAG_PREFIX = 'shelf:';/.test(html) &&
     /setData\('text\/plain', SHELF_DRAG_PREFIX \+ g\.shelf\)/.test(html));
  ok('ONE dispatcher decides which drag it is, and asks about the shelf FIRST',
     /shelf\.addEventListener\('dragover', function \(e\) \{\n\s*if \(_shelfOrderDragId\) \{/.test(html) &&
     /shelf\.addEventListener\('drop', function \(e\) \{[\s\S]{0,400}?if \(_shelfOrderDragId\) \{/.test(html));
  /* A shelf may not be dropped on the unsorted shelf (always last by rule)
     or on itself, and `shelfOrderSlot` returning '' is what withholds the
     `preventDefault` that would make either a drop target. */
  ok('a shelf is never dropped on itself or on the unsorted shelf, which is last by rule',
     /if \(!_shelfOrderDragId \|\| !targetId \|\| targetId === _shelfOrderDragId\) return '';/.test(html) &&
     /var slot = shelfOrderSlot\(g\.shelf\);\n\s*[\s\S]{0,260}?if \(!slot\) return;/.test(html));
  ok('…and the grip is drawn for the teacher alone, and never on 🕒 Recently opened',
     /if \(teacher && !recent && g\.shelf\) \{\n\s*var grip = document\.createElement\('span'\);/.test(html));
  ok('every lit drop target is cleared, whichever of the two drags lit it',
     /lit\[i\]\.classList\.remove\('shelfDrop', 'shelfOrderBefore', 'shelfOrderAfter'\);/.test(html) &&
     /querySelectorAll\('\.shelf\.shelfDrop, \.shelf\.shelfOrderBefore, \.shelf\.shelfOrderAfter'\)/.test(html));
  /* `.shelf::before` / `::after` are the bookcase's own uprights, so the
     drop indicator is an outline and a nudge rather than a third pseudo
     element — and both stand down for a teacher who asked for less motion. */
  ok('the drop indicator moves the shelf rather than borrowing the uprights',
     /\.shelf\.shelfOrderBefore \{ transform: translateY\(12px\); \}/.test(html) &&
     /\.shelf\.shelfOrderBefore, \.shelf\.shelfOrderAfter \{ transition: none; transform: none; \}/.test(html));
  /* 🕒 `lastOpenedAt` must never be the reason a worksheet does not open. */
  ok('when it was last opened is written fire-and-forget, as one merged field',
     /\.update\(\{ lastOpenedAt: firebase\.firestore\.FieldValue\.serverTimestamp\(\) \}\)\n\s*\.catch\(/.test(html),
     '`update`, never a merged `set`: that one would bring a paper deleted this second back as a stub');
  ok('…and locally too, so the shelf is right without waiting for a reload',
     /if \(mine\) mine\.lastOpenedAt = w\.lastOpenedAt;/.test(html));
  /* THE SHELF TRAVELS WITH THE PAPER, or the class is looking at a
     bookcase the teacher never arranged. */
  ok('the push carries the shelf onto the assignment every student reads',
     /shelf: w\.shelf \|\| '',/.test(html));
  ok('…a fresh copy carries it too, for the moment before the list arrives',
     /shelf: a\.shelf \|\| '',/.test(html));
  ok('…and an upload lands on the shelf the pile was sent to',
     /shelf: s\.shelf \|\| '',/.test(html));
  ok('the upload reads its shelf ONCE with the rest of the dialog, never per file',
     /shelf: \(isAdmin\(currentUser\) && \$\('upShelf'\)\) \? String\(\$\('upShelf'\)\.value \|\| ''\) : '',/.test(
       between('function uploadSettings() {', 'async function uploadOne(', 'the upload settings')));
  /* ✎ and 🗑 are deliberately NOT `.shelfBtn`: that class is hidden on a
     phone to give the ‹ › buttons up to swiping, and a teacher who loses
     rename and delete on the device they teach from has lost the feature. */
  ok('the shelf tools survive a phone, because they are not the buttons the phone drops',
     /shelfTool/.test(html) && !/'iconBtn shelfBtn shelfTool'/.test(html) &&
     /\.shelfHead \.shelfTool \{/.test(html));
  ok('taking a shelf off asks first, and says the papers are not going with it',
     /askSure\(\{ title: '🗂 Take this shelf off the bookcase\?'[\s\S]{0,160}open: ' ' \+ note/.test(html) &&
     /Nothing is deleted\./.test(html));
  ok('the scope is remembered per device and a junk one reads as “every”',
     /var SHELF_SCOPE_KEY = 'tutorShelfScope';/.test(html) &&
     /LEVELS\.indexOf\(String\(raw\.level \|\| ''\)\) >= 0 \? String\(raw\.level\) : ''/.test(html));
  /* Read at LOAD and never from a sign-in hook: `adoptStudents` is the
     obvious place and runs for a STUDENT only, so the teacher — who uses
     the picker most — would find it reset on every single reload. */
  ok('…and it is read at load, not from a hook the teacher never reaches',
     /var shelfScope = \(function \(\) \{/.test(html) && !/loadShelfScope/.test(html));
  ok('the bar is over the bookcase, above the list it governs',
     /<div id="shelfBar" class="shelfBar hidden"><\/div>\n\s*<div id="wsList"><\/div>/.test(html));
  ok('a student never picks their own level, and is offered a subject only when they take more than one',
     /if \(!currentUser \|\| \(!teacher && subs\.length < 2\)\) \{ bar\.classList\.add\('hidden'\); return; \}/.test(html));

  /* AUTO-SET: the teacher's PDF goes onto the shelf its level and subject
     file it under, the moment it is uploaded — and only once both are
     known, because a paper set for no level is on nobody's shelf and looks
     to the teacher exactly like one that went out. */
  ok('the upload dialog ticks "put it on my students\' shelves" for the teacher by default',
     /if \(push\) push\.checked = isAdmin\(currentUser\);/.test(html));
  ok('…and the upload sets it only once the level AND the subject are known, after the read and the key scan',
     /if \(got\.level && got\.subject\) \{\n[\s\S]{0,700}var res = await pushWorksheet\(id, undefined, true, \{ quiet: !solo, owed: true \}\);/.test(html) &&
     html.indexOf('await keyAutoScan(true, read);') < html.indexOf('if (got.level && got.subject) {'));
  /* IT COUNTED THE ASK, NOT THE ANSWER. `pushed = true` used to be set the
     moment pushWorksheet had been CALLED, so a refused write — the rules
     not allowing it yet, which is the commonest failure there is — was
     reported as a paper the class had been given, and the summary said
     "9 set for the class" over nine papers no child could see. */
  ok('…and a push that FAILED is never counted as one that went out',
     /pushed = !!\(res && res\.ok\);/.test(html) &&
     !/await pushWorksheet\(id\); pushed = true;/.test(html));
  /* A skip that is not NAMED is a paper missing from thirty shelves with
     nothing anywhere to say which one. It was `solo`-only, so in a pile of
     ten it was completely silent. */
  ok('…and every paper the batch could not set is named, with its reason',
     /else if \(out\.setSkip\) notSet\.push\(\{ name: out\.name, why: out\.setSkip \}\);/.test(html) &&
     /if \(notSet\.length\) msg \+= ' NOT set for the class: ' \+ blockedList\(notSet\)/.test(html));
  ok('a card wears its topic and its school', /chipNode\('📖 ' \+ w\.topic, 'chip chipTopic'\)/.test(html) && /chipNode\('🏫 ' \+ w\.school, 'chip chipSchool'\)/.test(html));
  ok('the school and the topic ride every save', /school: wsMeta\.school \|\| '',\n\s*topic: wsMeta\.topic \|\| '',/.test(html));
  ok('…and come back when a worksheet is opened', /wsMeta\.school = w\.school \|\| '';\n\s*wsMeta\.topic = w\.topic \|\| '';/.test(html));
  ok('…and are taken off the paper at upload', /wsMeta\.school = got\.school;\n\s*wsMeta\.topic = got\.topic;/.test(html));

  /* =================================================================
     🎓 A SHELF BELONGS TO ONE CLASS (v1.40.0)

     v1.37.0 made a shelf a LABEL with no class of its own, so “2025
     papers” stood on every bookcase at once — one shelf, eight classes.
     That is wrong for the way the centre actually files: a folder made
     under P6 · Mathematics is a P6 Maths folder, and an empty copy of it
     standing on P3 · Science is clutter nobody made.

     EVERY FAILURE BELOW IS SILENT and the bookcase still paints, so each
     one is pinned twice over — the pure predicate, and the reader that
     has to ask it.
     ================================================================= */
  /* `''` MEANS EVERY CLASS, and that direction is the whole migration:
     every shelf already on a live bookcase carries no level and no
     subject, so reading `''` as “nowhere” would empty a centre's whole
     bookcase on the deploy, with every paper on those shelves falling
     back to “Not on a shelf yet”. */
  ok('a shelf with no class of its own stands on every class, exactly as it did before v1.40.0',
     S.shelfFitsClass({ level: '', subject: '' }, 'P6', 'math') &&
     S.shelfFitsClass({}, 'P3', 'science') &&
     S.shelfFitsClass({ level: '', subject: '' }, '', ''),
     'a shelf made before this has no class — read `\'\'` as “nowhere” and the bookcase empties itself');
  ok('…and a P6 Maths shelf stands on P6 Maths and NOWHERE else',
     S.shelfFitsClass({ level: 'P6', subject: 'math' }, 'P6', 'math') &&
     !S.shelfFitsClass({ level: 'P6', subject: 'math' }, 'P5', 'math') &&
     !S.shelfFitsClass({ level: 'P6', subject: 'math' }, 'P6', 'science') &&
     !S.shelfFitsClass({ level: 'P6', subject: 'math' }, '', ''));
  /* The two halves are asked SEPARATELY, so “every P6 shelf” and “every
     Maths shelf” are both sayable — a shelf is never forced to name both. */
  ok('a shelf can name one half and leave the other open',
     S.shelfFitsClass({ level: 'P6', subject: '' }, 'P6', 'math') &&
     S.shelfFitsClass({ level: 'P6', subject: '' }, 'P6', 'science') &&
     !S.shelfFitsClass({ level: 'P6', subject: '' }, 'P5', 'science') &&
     S.shelfFitsClass({ level: '', subject: 'math' }, 'P4', 'math') &&
     !S.shelfFitsClass({ level: '', subject: 'math' }, 'P4', 'science'));
  ok('no shelf at all fits nothing', !S.shelfFitsClass(null, 'P6', 'math'));
  /* A record from a later version — or a level this build has never heard
     of — reads as EVERY class rather than as a shelf nothing can draw. */
  eq('the catalogue validates the class against this app\'s own ladder and subjects',
     S.shelfNorm([{ id: 'a', name: 'A', level: 'P6', subject: 'math' },
                  { id: 'b', name: 'B', level: 'P9', subject: 'latin' },
                  { id: 'c', name: 'C' }])
       .map(s => s.id + ':' + (s.level || '-') + '/' + (s.subject || '-')),
     ['a:P6/math', 'b:-/-', 'c:-/-']);
  /* A PAPER CAN NEVER BE LOST BY SHELF BOOKKEEPING — the rule the unknown
     id already followed, extended to a shelf of another class: the paper
     falls back onto “Not on a shelf yet” rather than dragging a P6 shelf
     onto the P5 bookcase. */
  {
    const cls = S.shelfNorm([{ id: 'p6m', name: '2025 papers', level: 'P6', subject: 'math', order: 0 },
                             { id: 'any', name: 'Topicals', order: 1 }]);
    const papers = [
      { id: 'a', level: 'P6', subject: 'math', shelf: 'p6m' },
      { id: 'b', level: 'P5', subject: 'science', shelf: 'p6m' },   // another class's shelf
      { id: 'c', level: 'P5', subject: 'science', shelf: 'any' }    // a shelf every class shares
    ];
    const shelfOf = w => w.shelf || '';
    eq('a paper wearing another class\'s shelf id is UNSORTED, never on that shelf',
       S.shelfGroups(papers, { shelves: cls, shelfOf })
         .map(g => g.level + '|' + g.subject + '|' + (g.shelf || '-') + ':' + g.items.map(w => w.id).join(',')),
       ['P5|science|any:c', 'P5|science|-:b', 'P6|math|p6m:a']);
    /* AND THE EMPTY SHELVES ARE NARROWED TOO — that is the reported bug:
       “when i create p6 shelves, empty shelves are linked to the other
       levels as well”. */
    eq('the teacher\'s empty shelves are only the ones this class really has',
       S.shelfSections(papers, { shelves: cls, shelfOf, now: 0, showEmpty: true,
                                 scope: { level: 'P5', subject: 'science' } })
         .filter(x => x.kind === 'shelf').map(x => (x.shelf || '-') + (x.empty ? '!' : '')),
       ['any', '-'],
       'the P6 Maths shelf must not stand empty on the P5 Science bookcase');
    ok('…and a P6 Maths shelf is drawn on the P6 Maths bookcase and on no other',
       S.shelfSections(papers, { shelves: cls, shelfOf, now: 0, showEmpty: true,
                                 scope: { level: 'P6', subject: 'math' } })
         .some(x => x.kind === 'shelf' && x.shelf === 'p6m') &&
       !S.shelfSections(papers, { shelves: cls, shelfOf, now: 0, showEmpty: true,
                                  scope: { level: 'P4', subject: 'math' } })
         .some(x => x.kind === 'shelf' && x.shelf === 'p6m'),
       'a shelf made under one class standing empty on every other is the whole reported fault');
    ok('…and a shelf every class shares is still drawn everywhere',
       ['P3|science', 'P6|math'].every(k => S.shelfSections(papers, {
         shelves: cls, shelfOf, now: 0, showEmpty: true,
         scope: { level: k.split('|')[0], subject: k.split('|')[1] }
       }).some(x => x.kind === 'shelf' && x.shelf === 'any')));
  }
  /* CALLED WITH NOTHING, `shelfGroups` IS STILL BYTE-FOR-BYTE WHAT IT WAS.
     Every centre that has never made a shelf is unaffected, which is the
     property that makes this safe to ship over a live bookcase. */
  eq('with no catalogue in hand a paper keeps whatever shelf it carries',
     S.shelfGroups([{ id: 'a', level: 'P6', subject: 'math', shelf: 'p6m' }],
                   { shelfOf: w => w.shelf || '' }).map(g => g.shelf),
     ['p6m']);
  /* ONE RESOLVER. The mover, the ✎ rename, the 🗂 picker and the drag all
     ask `shelfPaperOf` — four copies of that walk is four chances to read
     a `set:` entry's class off the wrong object. */
  {
    const keepW = S.worksheets, keepA = S.assignments;
    S.worksheets = [{ id: 'w1', assignmentId: 'a1', level: 'P5', subject: 'science' },
                    { id: 'own', level: 'P3', subject: 'science' }];
    S.assignments = [{ id: 'a1', level: 'P6', subject: 'math' }];
    eq('a paper of the student\'s own is its own class',
       (p => p.level + '|' + p.subject)(S.shelfPaperOf('own')), 'P3|science');
    eq('…and a copy\'s own fields win over the assignment\'s, because it IS the paper being moved',
       (p => p.level + '|' + p.subject + '|' + p.aid)(S.shelfPaperOf('w1')), 'P5|science|a1');
    eq('a SET paper that nobody has started is read off the assignment',
       (p => p.level + '|' + p.subject + '|' + (p.w ? 'w' : '-'))(S.shelfPaperOf('set:a1')), 'P6|math|-');
    ok('a paper nobody has comes back with neither, which every caller tests',
       (p => !p.w && !p.live)(S.shelfPaperOf('nope')));
    /* THE DRAG ASKS BEFORE IT LIGHTS UP: a shelf that highlights and then
       refuses is worse than one that never highlighted at all. */
    const keepS = S.shelves;
    S.shelves = S.shelfNorm([{ id: 'p6m', name: '2025', level: 'P6', subject: 'math', order: 0 },
                             { id: 'any', name: 'Topicals', order: 1 }]);
    ok('a shelf refuses the drag it is going to refuse the drop of',
       S.shelfDropOk('p6m', 'set:a1') && !S.shelfDropOk('p6m', 'own') &&
       S.shelfDropOk('any', 'own') && !S.shelfDropOk('gone', 'own'));
    ok('…and “Not on a shelf yet” takes anything, because it is where a refused paper goes',
       S.shelfDropOk('', 'own') && S.shelfDropOk('', 'nope'));
    S.shelves = keepS; S.worksheets = keepW; S.assignments = keepA;
  }
  /* THE SAME NAME ON TWO CLASSES IS TWO SHELVES. Refusing the second
     would refuse the very thing this narrowing is for; the same name on
     the SAME class is still one shelf twice. */
  ok('the duplicate check is per CLASS, never across the whole bookcase',
     /x\.name\.toLowerCase\(\) === nm\.toLowerCase\(\) &&\n\s*String\(x\.level \|\| ''\) === s\.level && String\(x\.subject \|\| ''\) === s\.subject/.test(html));
  /* `undefined` KEEPS the class. Every shelf made before v1.40.0 has
     none, so a careless `|| ''` is indistinguishable from a deliberate
     “every class” — and a caller that only wanted to rename would take a
     shelf's class off it in silence. */
  ok('a rename that says nothing about the class KEEPS it, rather than taking it off',
     /var lv = level === undefined \? String\(had\.level \|\| ''\) : String\(level \|\| ''\);/.test(html) &&
     /var sj = subject === undefined \? String\(had\.subject \|\| ''\) : String\(subject \|\| ''\);/.test(html));
  ok('…and moving a shelf to another class SAYS what happens to the papers that cannot follow',
     /Papers that are not ' \+ \(cls \|\| 'on it'\) \+ ' go back to/.test(html));
  /* REFUSED IN THE MOVER AS WELL AS NARROWED IN THE PICKER. Written
     without the handler check the write lands, the toast says it moved,
     and `shelfGroups` reads the id as unsorted on the very next paint —
     the paper back where it started with nothing on any screen saying why. */
  ok('the mover refuses a shelf of another class IN THE HANDLER, in words',
     /if \(sh && !shelfFitsClass\(sh, p\.level, p\.subject\)\) \{/.test(
       between('async function moveWorksheetToShelf(', '\n/* ---- Which level and subject are in view', 'the mover')));
  ok('…and the 🗂 picker offers only the shelves the mover would accept',
     /var mine = shelves\.filter\(function \(sh\) \{ return shelfFitsClass\(sh, pick\.level, pick\.subject\); \}\);/.test(html));
  /* A SHELF MADE **FOR A PAPER** OPENS ON THAT PAPER'S CLASS, because the
     paper is moved onto it the instant it is made: on the scope's class
     instead, a teacher looking at P5 · Science who makes a shelf for a P6
     Maths paper gets a P5 shelf the move is then refused by, and the shelf
     they just made stands empty on somebody else's bookcase. */
  ok('a shelf made FOR a paper opens on that paper\'s class, never on the class in view',
     /var here = shelfNameThenMove \? shelfPaperOf\(shelfNameThenMove\) : shelfScopeNow\(\);/.test(html) &&
     /var made = await shelfCreate\(nm, lv, sj, yr\);\n\s*if \(made && mv\) await moveWorksheetToShelf\(mv, made\);/.test(html),
     'the create and the move it was made for must never disagree about the class');
  ok('…and COUNTS the ones it left out, so a shelf the teacher made is never silently absent',
     /var hidden = shelves\.length - mine\.length;/.test(html) &&
     /belong' \+ \(hidden === 1 \? 's' : ''\) \+ ' to a different class/.test(html));
  /* THE UPLOAD PICKER IS NARROWED BY THE CLASS BEING UPLOADED TO, and the
     class is chosen AFTER the dialog was built — so it is refilled on
     every change, bound ONCE rather than inside `openUploadModal`, which
     runs on every upload and would stack a listener per opening. */
  ok('the upload\'s shelf picker is narrowed by the level and subject being uploaded to',
     /function fillUploadShelves\(\) \{/.test(html) &&
     /if \(!open && !shelfFitsClass\(sh, lv, sj\)\) return;/.test(html));
  ok('…and it is refilled when either picker changes, from ONE listener bound once',
     /\['upLevel', 'upSubject'\]\.forEach\(function \(id\) \{\n\s*var el = \$\(id\);\n\s*if \(el\) el\.addEventListener\('change', function \(\) \{ fillUploadShelves\(\); \}\);/.test(html) &&
     (html.match(/addEventListener\('change', function \(\) \{ fillUploadShelves\(\); \}\)/g) || []).length === 1);
  ok('…and with no class chosen yet every shelf is offered, with its own class printed beside it',
     /var open = !lv \|\| !sj;/.test(html) &&
     /var cls = open \? shelfWhereLabel\(sh\) : shelfYearOf\(sh\);/.test(html) &&
     /o\.textContent = '🗂 ' \+ sh\.name \+ \(cls \? '  \(' \+ cls \+ '\)' : ''\);/.test(html));
  ok('…and a shelf that has fallen out of the list is never left SELECTED',
     /sel\.value = '';\n\s*for \(var i = 0; i < sel\.options\.length; i\+\+\) if \(sel\.options\[i\]\.value === was\) sel\.value = was;/.test(html));
  /* THE SHELF IS WRITTEN AT CREATION, BEFORE THE READ — which is right, so
     the paper stands on the right shelf from its first paint. But the
     level and the subject may only have been settled by the read a moment
     ago, so a shelf that is not this paper's class is CLEARED and NAMED:
     a shelf the teacher chose and the bookcase silently ignored is the
     shape of fault this whole narrowing exists to end. */
  ok('an upload whose read put it in another class is taken OFF the shelf rather than left wearing it',
     /if \(chosen && !shelfFitsClass\(chosen, got\.level, got\.subject\)\) \{/.test(html) &&
     /\.set\(\{ shelf: '' \}, \{ merge: true \}\)/.test(html));
  ok('…and it is NAMED, on its own and in a pile of ten alike',
     /if \(solo\) toast\('Uploaded, but not on that shelf: ' \+ shelfSkip/.test(html) &&
     /if \(out\.shelfSkip\) offShelf\.push\(\{ name: out\.name, why: out\.shelfSkip \}\);/.test(html) &&
     /if \(offShelf\.length\) msg \+= ' NOT on that shelf: ' \+ blockedList\(offShelf\)/.test(html),
     'a count on its own leaves the teacher to work out which of ten papers is somewhere they did not put it');

  /* =================================================================
     📅 A SHELF STANDS IN A YEAR'S RACK (v1.51.0)
     -----------------------------------------------------------------
     The year was a word on the plate — “2025 WA1”, “2025 WA2” — so
     2024 and 2026 made one flat run of a dozen shelves. A shelf names
     its year now and the bookcase is stacked into one rack per year.

     Every failure below is silent and the bookcase still paints: a
     year read as “nowhere” empties a centre's whole bookcase on the
     deploy, a year that refuses a paper is a second way to lose one,
     and a rack that is drawn when nothing is filed is a heading over
     a page that never needed one.
     ================================================================= */
  section('📅 A shelf stands in a year’s rack');

  /* AN EMPTY YEAR MEANS **EVERY** YEAR. Every shelf already on a live
     bookcase has no year at all, so this is the whole migration: read
     `''` as “nowhere” and a centre's shelves vanish into a rack nothing
     draws, with nothing to migrate them back. */
  eq('a shelf with no year is undated, never filed under one',
     [S.shelfYearOf({ name: 'WA1' }), S.shelfYearOf({ year: '' }), S.shelfYearOf(null), S.shelfYearOf(undefined)],
     ['', '', '', '']);
  eq('a real year is kept', [S.shelfYearOf({ year: '2025' }), S.shelfYearOf({ year: 2026 }),
                             S.shelfYearOf({ year: ' 2024 ' })], ['2025', '2026', '2024']);
  /* A YEAR THIS BUILD DOES NOT ACCEPT READS AS EVERY YEAR — the safe
     direction, and `shelfNorm`'s own rule for a class it has never heard
     of: a shelf on the undated rack is one a teacher can see and re-file,
     where a shelf under a year nothing draws has left the bookcase. */
  eq('junk, a half year and a word all read as EVERY year rather than as a rack nothing draws',
     ['25', '20255', 'twenty', '1999', '2025a', {}, []].map(y => S.shelfYearOf({ year: y })),
     ['', '', '', '', '', '', '']);

  /* THE RACKS ARE NEWEST FIRST, and the undated one is ALWAYS last —
     the rule the unsorted shelf already follows. */
  ok('a newer year ranks before an older one', S.shelfYearRank('2026') < S.shelfYearRank('2025'));
  ok('…and undated is last of all',
     S.shelfYearRank('') > S.shelfYearRank('2024') && S.shelfYearRank('1999') > S.shelfYearRank('2026'));
  /* Two undated shelves are BOTH Infinity, and `Infinity - Infinity` is
     NaN — a comparator that returns NaN leaves the whole bookcase in
     whatever order the engine's sort happened to produce, which is why
     `shelfGroupCompare` orders these with `<`. */
  ok('two undated racks compare equal rather than NaN',
     /var ya = shelfYearRank\(a\.year\), yb = shelfYearRank\(b\.year\);\n\s*if \(ya !== yb\) return ya < yb \? -1 : 1;/
       .test(html),
     'Infinity − Infinity is NaN, and a NaN comparator shuffles the bookcase');

  {
    const yc = S.shelfNorm([
      { id: 'a', name: 'WA1', year: '2025', order: 0 },
      { id: 'b', name: 'WA1', year: '2026', order: 1 },
      { id: 'c', name: 'Topical', order: 2 }
    ]);
    const shelfOf = w => w.shelf || '';
    const papers = [
      { id: 'p1', level: 'P5', subject: 'science', shelf: 'a' },
      { id: 'p2', level: 'P5', subject: 'science', shelf: 'b' },
      { id: 'p3', level: 'P5', subject: 'science', shelf: 'c' }
    ];
    eq('the catalogue keeps a shelf’s year', yc.map(s => s.id + ':' + s.year),
       ['a:2025', 'b:2026', 'c:']);
    /* 📅 THE YEAR IS THE OUTERMOST THING a shelf is ordered by, or the
       same year turns up again under every level and there is no
       “individual vertical rack” to scroll to at all. */
    eq('the newest year’s rack comes first, and the undated shelves last',
       S.shelfGroups(papers, { shelves: yc, shelfOf }).map(g => g.year + '/' + g.shelf),
       ['2026/b', '2025/a', '/c']);
    /* A shelf's year can never split a group: a shelf has ONE year. */
    eq('a group takes its year from its shelf',
       S.shelfGroups(papers, { shelves: yc, shelfOf }).map(g => g.items.map(w => w.id).join(',')),
       ['p2', 'p1', 'p3']);
    /* CALLED WITH NO CATALOGUE IT IS BYTE-FOR-BYTE THE GROUPING IT WAS.
       That is the property that made 🗂 the shelves and 🎓 the class axis
       safe to ship over a live bookcase, and it has to hold here too. */
    eq('with no catalogue every group is undated and the order is untouched',
       S.shelfGroups(papers, { shelfOf }).map(g => g.year + '/' + g.shelf),
       ['/a', '/b', '/c']);
    eq('…and `shelfGroups()` with nothing at all is unchanged',
       S.shelfGroups([{ id: 'x', level: 'P5', subject: 'science' }]).map(g => g.year), ['']);

    /* THE YEAR ORDERS RACKS ABOVE THE CLASS, so one year is one unbroken
       stack even when it holds several classes. */
    const mixed = [
      { id: 'q1', level: 'P6', subject: 'math', shelf: 'a' },
      { id: 'q2', level: 'P3', subject: 'science', shelf: 'b' },
      { id: 'q3', level: 'P3', subject: 'science', shelf: 'a' }
    ];
    eq('a year holds every class it has, before the next year begins',
       S.shelfGroups(mixed, { shelves: yc, shelfOf }).map(g => g.year + '/' + g.level),
       ['2026/P3', '2025/P3', '2025/P6']);

    /* THE SECTIONS CARRY THE YEAR, so the renderer never has to go back
       to the catalogue to find out which rack a shelf is in. */
    const secs = S.shelfSections(papers, { shelves: yc, shelfOf, now: 0 });
    eq('every shelf section says which rack it stands in',
       secs.filter(s => s.kind === 'shelf').map(s => s.year + '/' + s.shelf),
       ['2026/b', '2025/a', '/c']);
    /* THE PLATE IS THE RACK'S, so the shelf's own title never repeats it:
       it is written once above and repeating it down every shelf under it
       is the noise the “scoped” rule already drops the class prefix for. */
    ok('a shelf’s own title never repeats its rack’s year',
       secs.every(s => !/20\d\d/.test(String(s.title || ''))),
       secs.map(s => s.title).join(' | '));

    eq('the racks really on the page, newest first and undated last',
       S.shelfYearsIn(secs), ['2026', '2025', '']);
    ok('…and that is more than one, so the plates are drawn', S.shelfRacked(secs));
    /* 🕒 Recently opened is not a shelf and so is never in a rack — it
       stands above the whole bookcase, as it always has. */
    ok('the 🕒 shelf is never counted as a rack',
       S.shelfYearsIn([{ kind: 'recent', shelf: 'recent' }]).length === 0);

    /* AN EMPTY SHELF WEARS ITS OWN YEAR, or the same shelf stands on the
       undated rack while empty and on 2026 the moment a paper lands on
       it — the bookcase disagreeing with itself about where a shelf is. */
    const empties = S.shelfSections(papers, {
      shelves: yc, shelfOf, now: 0, showEmpty: true,
      scope: { level: 'P5', subject: 'science' }
    });
    ok('an empty shelf stands in its own rack, not on the undated one',
       empties.filter(s => s.kind === 'shelf' && s.empty).every(s => s.year === S.shelfYearOf(S.shelfFind(yc, s.shelf))),
       empties.map(s => s.shelf + '=' + s.year).join(','));

    /* 📅 THE CHIPS ARE BUILT FROM THE SECTIONS, never from the catalogue,
       so a chip can never offer to jump to a rack that is not on the
       page — a shelf of another class, or one the scope narrowed away. */
    ok('the chips read the sections, so they can never offer a rack that is not drawn',
       /function shelfYearsIn\(sections\) \{[\s\S]{0,400}sec\.kind !== 'shelf'/.test(html) &&
       /var chips = shelfYearChips\(sections\);/.test(html));
  }

  /* NOTHING IS RACKED UNTIL SOMETHING IS FILED. Every bookcase in the
     centre is undated today, and a heading reading “Undated” over the
     whole page says nothing at all — so the home screen stays
     byte-for-byte the one this app had before years existed. */
  {
    const flat = S.shelfNorm([{ id: 'a', name: 'Topical', order: 0 }, { id: 'b', name: 'Prelims', order: 1 }]);
    const secs = S.shelfSections(
      [{ id: 'p1', level: 'P5', subject: 'science', shelf: 'a' },
       { id: 'p2', level: 'P5', subject: 'science', shelf: 'b' }],
      { shelves: flat, shelfOf: w => w.shelf || '', now: 0 });
    eq('a bookcase nobody has filed has ONE rack', S.shelfYearsIn(secs), ['']);
    ok('…so no year plate is drawn at all', !S.shelfRacked(secs));
    ok('…and one chip that scrolls to the top of the page is not drawn either',
       /if \(years\.length < 2\) return null;/.test(html));
  }

  /* ⚠️ THE YEAR IS A RACK, NOT A RULE ABOUT PAPERS. A paper has no year,
     so nothing here may narrow what a shelf will HOLD — a year that could
     refuse a paper is a second way to lose one, which is the thing the
     whole shelf section is built not to do. */
  ok('a year never decides whether a paper may go on a shelf',
     !/shelfYearOf/.test(between('function shelfFitsClass(s, level, subject) {', 'function shelfClassLabel(', 'the class test')) &&
     !/shelfYear/.test(between('function shelfDropOk(shelfId, paperId) {', '/* ======', 'the drop test')) &&
     !/shelfYear/.test(between('async function moveWorksheetToShelf(', '\n/* ---- Which level and subject are in view', 'the mover')),
     'the class axis decides what a shelf may hold; the year only decides where the shelf stands');

  /* 🐛 WHAT IS WRITTEN IS ALL THE BOOKCASE EVER GETS BACK. Until v1.51.0
     `shelfSave` wrote `{id, name, order, createdAt}` — so 🎓 the class
     axis of v1.40.0 lived in memory and was thrown away on the wire: a
     shelf pinned to P6 · Mathematics stood there perfectly until the
     page was reloaded and then belonged to every class again, with
     nothing on any screen saying so. */
  ok('the catalogue really writes the class and the year, not only the name',
     /return \{\n\s*id: s\.id, name: s\.name,\n\s*level: s\.level \|\| '', subject: s\.subject \|\| '', year: s\.year \|\| '',\n\s*order: i, createdAt: s\.createdAt \|\| Date\.now\(\)\n\s*\};/
       .test(html),
     'a field `shelfNorm` reads and `shelfSave` does not write is a field that only exists until the next refresh');
  {
    /* Everything the one reader keeps must survive the one writer, or
       the same fault comes back wearing whatever the next field is. */
    const kept = Object.keys(S.shelfNorm([{ id: 'a', name: 'A', level: 'P6', subject: 'math', year: '2025' }])[0]);
    const written = (html.match(/shelves: clean\.map\(function \(s, i\) \{\s*return \{([\s\S]*?)\};/) || [, ''])[1];
    ok('…and EVERY field the catalogue reads back is one it wrote',
       kept.every(k => new RegExp('\\b' + k + ':').test(written)),
       'read: ' + kept.join(', ') + ' — written: ' + written.replace(/\s+/g, ' ').trim());
  }

  /* `undefined` KEEPS the year, the rule the class beside it carries: a
     caller that only wants to rename must not be able to un-date a shelf
     in silence, and every shelf made before v1.51.0 has no year, so a
     careless `|| ''` is indistinguishable from a deliberate “every year”. */
  ok('a rename that says nothing about the year KEEPS it',
     /var yr = year === undefined \? shelfYearOf\(had\) : shelfYearOf\(\{ year: year \}\);/.test(html));
  /* “WA1” on the 2025 rack and “WA1” on the 2026 rack are the two shelves
     this whole feature is for — refusing the second would refuse the very
     thing it exists for. */
  ok('the same name on two racks is two shelves, not one twice',
     /String\(x\.subject \|\| ''\) === s\.subject &&\n\s*shelfYearOf\(x\) === s\.year\) dup = x;/.test(html));
  /* A NEW SHELF OPENS ON “Every year”. There is nothing here that could
     honestly be guessed from — the racks are a view, not a scope — and
     the calendar year is a guess: pinned to it by default, a shelf meant
     for every year disappears under one rack a teacher never chose. */
  ok('a new shelf opens on “Every year” rather than on a guess',
     /shelfClassOptions\(\$\('shelfNameYear'\), shelfYearOptions\(shelves\)[\s\S]{0,140}'Every year', s \? shelfYearOf\(s\) : ''\);/
       .test(html));
  /* The picker offers a window round this year PLUS every year already on
     the bookcase — without the second half, opening ✎ on a 2019 shelf
     would offer every year but its own and silently un-date it on save. */
  {
    const now = new Date().getFullYear();
    const offered = S.shelfYearOptions([{ year: '2019' }, { year: '2025' }]);
    ok('the picker offers next year, so it can be filed before it arrives',
       offered.indexOf(String(now + 1)) >= 0, offered.join(','));
    ok('…and a year already on a shelf, however old', offered.indexOf('2019') >= 0, offered.join(','));
    eq('…newest first, with nothing twice',
       offered.slice().sort((a, b) => Number(b) - Number(a)).join(','), offered.join(','));
    eq('…and junk on a shelf is never offered as a year',
       S.shelfYearOptions([{ year: 'twenty' }]).indexOf('twenty'), -1);
  }
  ok('the rack plate says which year, and names the undated one',
     S.shelfRackTitle('2026').indexOf('2026') >= 0 && S.shelfRackTitle('') === '🗂 Undated');
  eq('“2025 · P6 · Mathematics” is one label, and a shelf that shares everything has none',
     [S.shelfWhereLabel({ year: '2025', level: 'P6', subject: 'math' }),
      S.shelfWhereLabel({ year: '2025' }),
      S.shelfWhereLabel({ level: 'P6' }),
      S.shelfWhereLabel({})],
     ['2025 · P6 · Mathematics', '2025', 'P6', '']);
  /* `shelfClassLabel` is what the “belongs to a different class” sentences
     read, and a year in those would be saying something they do not mean:
     a year never refuses a paper. */
  ok('the CLASS label is left alone, because a year never refuses a paper',
     S.shelfClassLabel({ year: '2025', level: 'P6', subject: 'math' }) === 'P6 · Mathematics');

  /* =================================================================
     ✎ RENAMING A PAPER — the class reads the new name, and nothing a
     child has written on it moves. Every failure below is silent: the
     rename lands, the toast says it did, and either the class never sees
     it or the teacher's own next auto-save quietly puts the old name back.
     ================================================================= */
  const ren = between('async function renameWorksheet(', '\n/* ---- Which level and subject are in view ----',
                      'the rename');
  ok('renaming refuses anybody but the teacher IN THE HANDLER, not only on the button',
     /if \(!isAdmin\(currentUser\)\) \{ toast\('Only ' \+ setterName\(\) \+ ' renames a paper\.'/.test(ren));
  /* An empty answer must never be written: "Untitled" over a paper that
     had a perfectly good title is not what a mis-tap should cost. */
  ok('…and an empty name is refused rather than written',
     /var nm = wsNameClean\(name\);\n\s*if \(!nm\) \{ toast\('Give it a name first\.'/.test(ren));
  ok('a paper that is no longer on the bookcase is refused',
     /if \(!w && !live\) \{ toast\('That paper is not on your bookcase any more\.'/.test(ren));
  ok('a name that has not changed writes nothing',
     /var was = worksheetName\(w \|\| \{ set: live \}, assignments, assignmentsLoaded\);\n\s*if \(was === nm\) return true;/.test(ren));
  /* ① THE ASSIGNMENT IS WRITTEN FIRST, because it is the record the whole
        class reads. The teacher's own row renamed while the class's was
        not is the outcome worth refusing to report as a success. */
  ok('the assignment the class reads is written FIRST',
     ren.indexOf('db.collection(ASSIGN_COLLECTION).doc(aid).set({ name: nm }, { merge: true })') > -1 &&
     ren.indexOf('db.collection(ASSIGN_COLLECTION)') < ren.indexOf('db.collection(COLLECTION)'));
  /* ② NOTHING BUT THE NAME. One merged field on each document is what
        leaves the ink, the hints, the marking, the mistake book, the key,
        the score and the help level exactly where they were. */
  ok('…and NOTHING but the name is written, on either document',
     (ren.match(/\{ name: nm \}, \{ merge: true \}/g) || []).length === 2 &&
     !/\bannotations\b|\bhints\b|\bmarking\b|\bscore\b|\bkeyPages\b|\bguidance\b/.test(ren));
  /* ③ A copy of somebody else's assignment writing its own row would
        quietly outrank the assignment the next time the list had not
        arrived — the rule `moveWorksheetToShelf` already carries. */
  ok('a copy of somebody else\'s assignment never writes a row of its own',
     /if \(w && !w\.assignmentId\) \{\n\s*await db\.collection\(COLLECTION\)\.doc\(w\.id\)\.set\(\{ name: nm \}, \{ merge: true \}\);/.test(ren));
  /* ④ THE ONE THAT IS EASY TO MISS. `performSave` writes `name: docName`
        on EVERY auto-save, so a rename made while that paper is open and
        not carried into `docName` is undone by the paper's own next save,
        a few seconds later, with nothing on any screen saying so. */
  ok('the open paper\'s title follows, or the next auto-save writes the OLD name straight back',
     /if \(currentDocId && currentDocId === \(w \? w\.id : ''\)\) setWsTitle\(nm\);/.test(ren));
  ok('a refused write is NAMED, with the rules hint',
     /the rules do not allow it yet\. ' \+ assignRulesHint\(\)/.test(ren));
  ok('…and it says the class sees the new name and their work does not move',
     /student’s shelf too\. Their work on it is untouched\./.test(ren));

  /* `setWsTitle` is the ONE door, because `docName` and the bar have to
     move together: a bar changed alone is a label, and a `docName` changed
     alone is a rename nobody can see until the next save writes it. */
  ok('there is ONE writer of the open paper\'s title',
     /function setWsTitle\(name\) \{\n\s*docName = String\(name \|\| ''\) \|\| 'Untitled';/.test(html) &&
     !/\$\('wsTitle'\)\.textContent = docName;/.test(html));
  /* The name is re-read AFTER the assignment list is in hand — the list
     may not have arrived when `loadPdf` ran, so reading it there alone is
     a session spent under the name the copy happens to carry. */
  ok('opening a paper reads its name live, and again once the class list is in',
     /await loadPdf\(new Uint8Array\(buf\), worksheetName\(w, assignments, assignmentsLoaded\), still\)/.test(html) &&
     /if \(rule\.by\) wsMeta\.setBy = rule\.by;\n[\s\S]{0,600}setWsTitle\(worksheetName\(w, assignments, assignmentsLoaded\)\);/.test(html));
  ok('the card\'s heading is the live name, never the copy\'s own stale field',
     /h\.textContent = worksheetName\(w, assignments, assignmentsLoaded\);/.test(html));
  ok('the ✎ button is the teacher\'s, beside 🗂 Shelf',
     /ren\.textContent = '✎ Rename';/.test(html) &&
     /ren\.addEventListener\('click', function \(\) \{ openRenameModal\(w\.id\); \}\);/.test(html));
  ok('…and the dialog refuses a student too',
     /function openRenameModal\(id\) \{\n\s*if \(!isAdmin\(currentUser\)\) return;/.test(html));
  ok('the dialog opens on the name it already has, so a rename is an edit rather than a retype',
     /\$\('wsNameInput'\)\.value = was;/.test(html));
  ok('…and Enter confirms it, because renaming is one word and one key',
     /\$\('wsNameInput'\)\.addEventListener\('keydown', function \(e\) \{\n\s*if \(e\.key === 'Enter'\) \{ e\.preventDefault\(\); wsNameConfirm\(\); \}/.test(html));
  ok('the input is capped at the same number the cleaner is',
     new RegExp('id="wsNameInput"[^>]*maxlength="' + S.WS_NAME_MAX + '"').test(html));
}
eq('an unknown page count is not a stack', S.coverSheets(undefined), 0);

/* ---- Drawing it ---- */
function coverStub(opts) {
  const o = opts || {};
  const calls = { fills: [], rendered: 0 };
  const ctx = {
    set fillStyle(v) { calls.fill = v; },
    get fillStyle() { return calls.fill; },
    fillRect: (x, y, w, h) => calls.fills.push([x, y, w, h])
  };
  S.document.createElement = () => ({
    width: 0, height: 0,
    getContext: () => ctx,
    toDataURL: () => o.url || ('data:image/jpeg;base64,' + 'A'.repeat(o.len || 500))
  });
  const page = {
    getViewport: ({ scale }) => ({ width: 600 * scale, height: 850 * scale }),
    render: () => { calls.rendered++; return { promise: Promise.resolve() }; }
  };
  S.studentPages = () => (o.none ? [] : [{ num: o.num || 1, page }]);
  return calls;
}
const drawn = coverStub({});
const coverUrl = await S.makeCoverDataUrl();
ok('the first page the STUDENT has is drawn', drawn.rendered === 1);
/* A PDF page is transparent where nothing is drawn, and a transparent
   canvas flattens to BLACK in a JPEG — the whole page, ink and all. */
eq('the sheet is painted white first', drawn.fill, '#ffffff');
eq('…across the whole of it', drawn.fills.length, 1);
ok('what comes back is a picture', /^data:image\/jpeg/.test(coverUrl));

/* The cover and the body share ONE Firestore document, so a cover that will
   not fit comfortably underneath the body is not stored at all. */
coverStub({ len: S.COVER_MAX + 10 });
eq('a cover too big for the document is refused, not squeezed in',
   await S.makeCoverDataUrl(), '');

coverStub({ none: true });
eq('a worksheet with no pages the student can see has no cover',
   await S.makeCoverDataUrl(), '');

/* ---- Writing it ---- */
function coverWriter() {
  const writes = [];
  S.db = { collection: () => ({ doc: () => ({ update: p => { writes.push({ p }); return Promise.resolve(); } }) }) };
  S.currentUser = { uid: 'u1' };
  return writes;
}
coverStub({});
let cw = coverWriter();
await S.ensureCover('w1', '');
eq('a worksheet without one gets one', cw.length, 1);
/* `update`, which the stub above insists on: a set, merged or not, would bring
   a worksheet deleted meanwhile back as a document holding nothing but a picture. */
ok('…and it is the only field it touches',
   Object.keys(cw[0].p).length === 1 && /^data:image\//.test(cw[0].p.cover));

cw = coverWriter();
await S.ensureCover('w1', 'data:image/jpeg;base64,AAAA');
eq('a worksheet that already has one is never redrawn', cw.length, 0);

cw = coverWriter();
S.db = { collection: () => ({ doc: () => ({ update: () => Promise.reject(new Error('denied')) }) }) };
const keptCover = await S.ensureCover('w1', '');
ok('a cover that could not be saved is never an error at the student',
   /^data:image\//.test(keptCover));
S.db = null;
S.currentUser = null;

/* ---- Where it is made, read out of the file ---- */
/* The 🔑 section exists to keep a marking scheme off the student's screen.
   Putting page 1 of it on the home screen instead is the same leak through
   a side door, so the cover reads `studentPages()` and is made AFTER the
   key scan at upload rather than beside the PDF write. */
ok('the cover is drawn from the pages the STUDENT has',
   /makeCoverDataUrl[\s\S]{0,400}studentPages\(\)/.test(html));
ok('…and it is made after the key scan, never before it',
   html.indexOf('await keyAutoScan(true, read)') < html.indexOf("await ensureCover(id, '')"));
ok('…which itself comes after the paper has been read, so the read\'s key pages are put away too',
   html.indexOf('read = await paperReadEnds()') > 0 &&
   html.indexOf('read = await paperReadEnds()') < html.indexOf('await keyAutoScan(true, read)'));
ok('an older worksheet gets one the first time it is opened',
   /offerLocalBackup\(id[\s\S]{0,320}ensureCover\(id, w\.cover\)/.test(html));
/* A class of thirty costs one render, the same way the key rows travel
   already read. */
ok('a worksheet set for the class carries its cover to every copy',
   /cover: coverOf\(w\)/.test(html) && /cover: coverOf\(a\)/.test(html));
ok('both kinds of card wear one',
   (html.match(/appendChild\(coverNode\(/g) || []).length === 2);
/* The face is in the flow and gives the block its height; the sheets behind
   are ABSOLUTE, so however many pages a worksheet has the card is the same
   size and the grid does not go ragged. */
ok('the sheets behind never change the card\'s size',
   /\.wsSheet \{[\s\S]{0,140}position: absolute;/.test(html));
ok('…and they peek out under the front page rather than beside it',
   /\.wsSheet \{[\s\S]{0,200}bottom: -\d+px; height: \d+px;/.test(html));
ok('a browser with no aspect-ratio still gets a face with a height',
   /@supports not \(aspect-ratio[\s\S]{0,80}\.wsFace \{ height:/.test(html));

/* =====================================================================
   N. A SET WORKSHEET IS THE TEACHER'S — the key, and the help level
   ===================================================================== */
section('What the teacher keeps');

/* ---- The answer key ---- */
S.wsMeta = { level: '', subject: '', guidance: 'method', assignmentId: '', setBy: '', guidanceLocked: false };
S.wsKey = { pages: [], rows: [], path: '', name: '', scanned: false, shared: false, reading: false };
eq('a worksheet of your own: the key is yours', S.keyLocked(), false);
S.wsMeta.assignmentId = 'a1';
eq('one the teacher SET: it is theirs', S.keyLocked(), true);
S.wsMeta.assignmentId = '';
S.wsKey.shared = true;
eq('…and a key that came with the class copy is too', S.keyLocked(), true);

/* The 🔑 window lists every page with a TICK beside it, so a student who can
   open it can untick a key page and read the marking scheme — the one thing
   this whole feature exists to prevent, reached through its own settings
   window. Every way in refuses, because hiding a chip is not a lock. */
[['openKeyModal', /function openKeyModal\(\)[\s\S]{0,400}?if \(keyLocked\(\)\)/],
 ['toggleKeyPage', /function toggleKeyPage\([^)]*\) \{\s*if \(keyLocked\(\)\)/],
 ['detachKeyPdf', /async function detachKeyPdf\(\) \{[\s\S]{0,200}?if \(keyLocked\(\)\)/],
 ['attachKeyPdf', /async function attachKeyPdf\([^)]*\) \{[\s\S]{0,300}?if \(keyLocked\(\)\)/]
].forEach(function (p) {
  ok(p[0] + ' refuses on a worksheet the teacher set', p[1].test(html));
});

/* Taking a worksheet off the class list is not a decision to hand out the
   marking scheme, so — unlike the help level below — this lock is never
   released. */
ok('the key stays the teacher\'s even when the worksheet comes off the list',
   /function keyLocked\(\)[\s\S]{0,400}return !!\(wsMeta\.assignmentId \|\| wsKey\.shared\);/.test(html));

/* The chip must not turn into the page list in words. */
const chipStub = { textContent: '', title: '', classList: {
  cls: {}, toggle(c, on) { this.cls[c] = !!on; }, add(c) { this.cls[c] = true; },
  contains(c) { return !!this.cls[c]; } } };
/* An earlier section replaced `$` with an element factory, so the chip is
   handed over through that same door rather than through document. */
const prevDollar = S.$;
S.$ = () => chipStub;
S.view = 'ws';
S.pages = [{ num: 1 }, { num: 2 }, { num: 3 }];
S.wsKey = { pages: [2, 3], rows: [{ number: '1', answer: '(3)' }], path: 'p.pdf', name: 'key',
            scanned: true, shared: true, reading: false };
S.wsMeta.setBy = 'Mr Chung';
S.renderKeyChip();
ok('a locked chip says WHOSE key it is', /Mr Chung/.test(chipStub.textContent));
ok('…and never which pages are missing',
   !/hidden/.test(chipStub.textContent) && !/\b2\b/.test(chipStub.textContent));
eq('…and it is marked as a label rather than a button', chipStub.classList.contains('locked'), true);
S.wsKey.shared = false;
S.wsMeta.assignmentId = '';
S.renderKeyChip();
ok('a worksheet of your own still says what it has',
   /hidden/.test(chipStub.textContent) && !chipStub.classList.contains('locked'));
S.$ = prevDollar;

/* ---- The help level ---- */
S.assignments = [];
S.assignmentsLoaded = false;
eq('a worksheet of your own is not locked',
   S.guidanceRule({ guidance: 'method' }), { level: 'method', locked: false, by: 'Mr Chung' });

S.assignments = [{ id: 'a1', guidance: 'nudge', guidanceLocked: true, byName: 'Mr Chung' }];
S.assignmentsLoaded = true;
const lockedRule = S.guidanceRule({ assignmentId: 'a1', guidance: 'answer' });
eq('a locked one is locked', lockedRule.locked, true);
/* The teacher's level beats the copy's — INCLUDING a level the student set
   for themselves before it was locked, which is the whole point of a lock. */
eq('…at the teacher\'s level, not the copy\'s', lockedRule.level, 'nudge');

S.assignments = [{ id: 'a1', guidance: 'nudge', guidanceLocked: false, byName: 'Mr Chung' }];
const freeRule = S.guidanceRule({ assignmentId: 'a1', guidance: 'answer' });
eq('an unlocked one is the student\'s own', freeRule.locked, false);
eq('…so the level they chose stands', freeRule.level, 'answer');

/* Taken off the class list, the copy becomes the student's own. Left on the
   copy's own flag it would stay locked for ever, at a level nobody — the
   teacher included — could still change. */
S.assignments = [];
S.assignmentsLoaded = true;
eq('a worksheet taken off the list is unlocked',
   S.guidanceRule({ assignmentId: 'a1', guidance: 'method', guidanceLocked: true }).locked, false);
/* …but "the list has not arrived" is not "the list is empty". */
S.assignmentsLoaded = false;
eq('…and a list that has not loaded yet does not unlock anything',
   S.guidanceRule({ assignmentId: 'a1', guidance: 'method', guidanceLocked: true }).locked, true);
ok('a read that FAILED is never mistaken for an empty list',
   /assignments = \[\];[\s\S]{0,300}assignmentsLoaded = false;/.test(html));

ok('the level is read LIVE from the assignment, so changing it reaches the class',
   /guidanceLocked: locked/.test(html) && /function assignmentFor\(w\)/.test(html));
ok('openGradeModal refuses a locked one',
   /function openGradeModal\([^)]*\) \{[\s\S]{0,400}?guidanceRule\(w\)\.locked : wsMeta\.guidanceLocked/.test(html));
ok('…and so does saving it',
   /async function saveGrade\(\)[\s\S]{0,500}?guidanceRule\(target\)\.locked : wsMeta\.guidanceLocked/.test(html));
ok('the card does not draw a button the student cannot use',
   /if \(!grule\.locked && !clsHas\) \{[\s\S]{0,200}Help level/.test(html));
ok('a student is told WHO set it rather than left with a dead control',
   /function guidanceLockedNote\(\)[\s\S]{0,160}setterName\(\)/.test(html));

/* =====================================================================
   THE TEACHER IS "MR CHUNG", NOT THE NAME ON THEIR GOOGLE ACCOUNT
   ---------------------------------------------------------------------
   A worksheet set for a class came back saying "Set by Zhi Kai Chung" —
   the display name off the admin's sign-in, which is a personal detail
   with no business on a card in front of thirty children. ADMIN_DISPLAY_NAME
   is what the centre calls its teacher and `setterName` is the one door to
   it, so a surface cannot say one thing while another says the other.
   ===================================================================== */
ok('there is one door for the teacher\u2019s name',
   /function setterName\(\) \{ return ADMIN_DISPLAY_NAME; \}/.test(html));
/* A write-side fix alone leaves every worksheet already set saying the full
   name for ever, so the READ goes through the door too. */
ok('nothing student-facing prints the stored setter raw',
   !/byName \|\| ADMIN_DISPLAY_NAME/.test(html) &&
   !/wsMeta\.setBy \+ '\\u2019s'/.test(html),
   'a surface reading byName/setBy directly shows the Google account name on everything already set');
ok('…and the class card names the teacher through it',
   /'📌 Set by ' \+ setterName\(\)/.test(html));
ok('…as do the answer-key line and its chip',
   (html.match(/setterName\(\) \+ '\\u2019s'/g) || []).length >= 2);
/* The stored value is put right going forward as well, so the data stops
   carrying a personal name at all. */
ok('the assignment stores the centre\u2019s name, not the account\u2019s',
   /byName: setterName\(\),/.test(html) && !/byName: currentUser\.displayName/.test(html));
ok('and so does the copy handed to a student', /setBy: setterName\(\),/.test(html));
ok('a copy starts locked or free as the assignment says',
   /guidanceLocked: !!a\.guidanceLocked/.test(html));
/* The level is read live, so on a cold start the list has to be in hand
   before it is asked — otherwise the whole session runs at whatever level
   the copy happens to carry and the lock is a lock nobody applied. */
ok('opening a set worksheet waits for the class list before it reads the level',
   /if \(w\.assignmentId && !assignmentsLoaded\) \{[^}]*loadAssignments\(\)/.test(html));

/* =====================================================================
   ↻ PRACTISING IT AGAIN
   ---------------------------------------------------------------------
   Marking puts the answer to every question on the screen, so without a way
   back there is exactly ONE honest attempt at any worksheet. This is the
   way back — and it is the only DESTRUCTIVE button a student has, which is
   what every check below is really about. Each failure is silent:

   • Clearing the marking and leaving the hints hides the answers in one
     panel and keeps them in the next — a climbed hint IS the answer.
   • Clearing without pushing the ink onto the undo stack first makes one
     mis-tap the end of an hour's work, with nothing to bring it back.
   • Wiping before the student has confirmed is the same thing with no
     mis-tap needed.
   • Touching the mistake book would delete the record of the very attempt
     being cleared, which is the one thing here worth keeping.
   ===================================================================== */
section('↻ Practise again');

const AGAIN = between('function practiseAgainAvailable()', '/* ================= Marking',
                      'the practise-again section');

ok('it asks before it clears anything', /if \(!confirm\(/.test(AGAIN));
ok('…and returns without writing when the answer is no',
   /if \(!confirm\([\s\S]{0,400}?\)\) return;/.test(AGAIN));
/* The ink is the only copy there is once the save lands. */
ok('the whole attempt goes onto the undo stack BEFORE it is cleared: ink, marks, hints and its number',
   AGAIN.indexOf('pushUndo(paperStep())') !== -1 &&
   AGAIN.indexOf('pushUndo(paperStep())') < AGAIN.indexOf('annotations = [];'),
   'without this a mis-tap is an hour of work gone with nothing to bring it back');
ok('the marking goes', /marking = \{ items: \[\], runAt: null, running: false \};/.test(AGAIN));
ok('the hints go with it', /hints = \[\];/.test(AGAIN),
   'a hint climbed to the top holds the answer just as plainly as a marked card');
ok('and so does the ink', /annotations = \[\];/.test(AGAIN));
/* The two things that must NOT go. */
ok('the mistake book is never touched',
   !/mistakes/.test(AGAIN) || !/mistakes\s*=\s*\[\]/.test(AGAIN),
   'the book is the record of the attempt being cleared');
ok('the chat is never cleared', !/chat\s*=\s*\[\]/.test(AGAIN) && !/chatLog\s*=\s*\[\]/.test(AGAIN));
/* The ticks and the hint pins are drawn from marking/hints but live on the
   page, so both painters have to be re-run or last attempt's marks stay on
   a paper that is otherwise blank. */
ok('the ticks and the pins are repainted', /syncMarkPins\(\)/.test(AGAIN) &&
   /renderAllOverlays\(\)/.test(AGAIN));
ok('the new attempt is saved rather than left in the tab', /performSave\(/.test(AGAIN));
/* Invisible, this is a button that appears to do nothing on a paper that
   was already blank — and a student cannot tell a second go from a first. */
ok('the attempt is counted', /attempts = \(parseInt\(attempts, 10\) \|\| 1\) \+ 1;/.test(AGAIN));
ok('…and stored on the worksheet', /attempts: attempts,/.test(html));
ok('…read back when it is opened',
   /attempts = Math\.max\(1, parseInt\(w\.attempts, 10\) \|\| 1\);/.test(html));
ok('…reset when another PDF is loaded', /attempts = 1;/.test(html));
ok('…and shown on the worksheet card',
   /'↻ Attempt ' \+ tries/.test(html));
/* Nothing to clear, or a marking run in flight, and the button is not there:
   one that wipes half a run leaves marking for questions that no longer
   have any ink behind them. */
ok('it is offered only when there is something to clear',
   /marking\.items\.length \|\| hints\.length \|\| annotations\.length/.test(AGAIN));
ok('…and never mid-run', /!marking\.running/.test(AGAIN));
ok('the marking pane draws it', /practiseAgainAvailable\(\)/.test(html) &&
   /again\.addEventListener\('click', practiseAgain\)/.test(html));

/* =====================================================================
   🖨 PRINTING THE PAPER
   ---------------------------------------------------------------------
   Print is the worksheet; Print with the answer key is the worksheet plus
   the key pages. The whole 🔑 section exists to keep a marking scheme off a
   student's screen, and a print button is simply another door to it — so
   the lock is asked here too, in the HANDLER and not only on the button.
   ===================================================================== */
section('🖨 Printing');

const PRINT = between('var PRINT_MAX_SIDE', '/* ================= PRACTISING IT AGAIN',
                      'the printing section');

/* THE ONE THAT MATTERS: printing the key on a worksheet the teacher set. */
ok('printing the key obeys the same lock the 🔑 window does',
   /function printKeyAllowed\(\) \{\s*return !keyLocked\(\) \|\| isAdmin\(currentUser\);/.test(PRINT));
ok('…and the handler refuses, rather than trusting the button',
   /if \(withKey && !printKeyAllowed\(\)\) \{[^}]*keyLockedNote\(\)/.test(PRINT),
   'hiding a button has never been the lock in this app');
ok('…while the button is not drawn either',
   /var can = printHasKeyPages\(\) && printKeyAllowed\(\);/.test(PRINT) &&
   /keyBtn\.classList\.toggle\('hidden', !can\);/.test(PRINT));
ok('…and a student is told whose key it is',
   /: keyLockedNote\(\);/.test(PRINT));

/* A plain print must go through the ONE place "the pages the student has" is
   decided. Print `pages` and the marking scheme comes out of the printer. */
ok('a plain print prints studentPages(), never every page',
   /var wanted = withKey \? pages\.slice\(\) : studentPages\(\);/.test(PRINT),
   'reading `pages` here prints the marking scheme');
ok('…and the button says how many that is',
   /studentPages\(\)\.length \+ ' page'/.test(PRINT));

/* window.print() does not wait for an <img>: the mistake sheet learned this
   the hard way and printed a page of ruled lines with no questions on it. */
ok('every page is decoded before the dialog opens', /await img\.decode\(\)/.test(PRINT));
ok('…with a fallback for a browser that has no decode()',
   /img\.onload = img\.onerror = r/.test(PRINT));
ok('the pages are rasterised through the one door', /await ensurePageRaster\(p\)/.test(PRINT));
ok('…and composited, so what the student wrote prints with them',
   /compositeJpeg\(p, PRINT_MAX_SIDE/.test(PRINT));
ok('a sheet that came out empty says so rather than opening a blank dialog',
   /if \(!ready\.length\) \{ toast\(/.test(PRINT));
ok('the box being typed in is committed first', /commitActiveTextEdit\(\)/.test(PRINT));

/* printThis hides `body > *:not(.printMe)`, so a sheet nested anywhere in
   the app is hidden along with everything around it — a print dialog with
   nothing in it, on a page that looks perfectly right. */
ok('it prints through the one door', /printThis\(sheet\)/.test(PRINT));
ok('#printSheet is a DIRECT CHILD of body',
   /\n<div id="printSheet" class="hidden"><\/div>/.test(html),
   'nested inside the app it is hidden by the print stylesheet along with its parents');
ok('…and hidden on screen', /#printSheet\.hidden \{ display: none; \}/.test(html));
ok('one page per sheet, and the last one carries no break',
   /\.printPage \{[\s\S]{0,200}break-after: page;/.test(html) &&
   /\.printPage:last-child \{ break-after: auto/.test(html));

/* =====================================================================
   ✍️ THE STYLUS, THE PALM AND THE FINGERS
   ---------------------------------------------------------------------
   None of this can be caught by reading a screenshot: a palm threshold set
   below a fingertip eats ordinary scrolling, one set too high lets the heel
   of a hand draw across the worksheet, and a stroke that does not release
   its pointer locks every later touch out of the page for the rest of the
   session — on a screen that looks perfectly right.
   ===================================================================== */
section('The stylus, the palm and the fingers');

const PALM = between("var stylusOnly = (function () {", 'function setStylusOnly(', 'palm rejection');
ok('pencil-only mode is ON unless the device says otherwise',
   /v === null \? true : v === '1'/.test(PALM),
   'a palm that can draw ruins a worksheet before anyone notices');
ok('the palm threshold sits above a fingertip',
   /var PALM_CONTACT = (5[5-9]|[6-9]\d);/.test(PALM),
   'iPads report ordinary fingers at up to ~45px — below that, finger scrolling gets eaten');
ok('a palm is a CONTACT PATCH, and only a touch can be one',
   /e\.pointerType === 'touch' && \(e\.width > lim \|\| e\.height > lim\)/.test(PALM) &&
   /var lim = palmContactLimit\(\);/.test(PALM),
   'a stylus reports a tiny patch; testing size alone would reject nothing and testing kind alone everything');

ok('a broad fingertip is not a palm until a pencil is about (v1.86.0)',
   /function palmContactLimit\(\) \{ return \(pencilSeen \|\| !stylusOnly\) \? PALM_CONTACT : PALM_CONTACT_NO_PEN; \}/.test(PALM) &&
   /var PALM_CONTACT_NO_PEN = (1[0-9]\d|2\d\d);/.test(PALM),
   'with no stylus used, a 55px line threw away adult fingertips through a screen protector — no scroll, no pinch');

const DOWN = between("svg.addEventListener('pointerdown', function (e) {", "if (tool === 'hint')", 'the pointerdown gate');
ok('a palm starts nothing at all', /if \(isPalmTouch\(e\)\) \{ e\.preventDefault\(\); return; \}/.test(DOWN));
ok('a second touch cannot hijack a stroke in progress',
   /activePointerId !== null && e\.pointerId !== activePointerId/.test(DOWN));
ok('…but a stale gesture is cleared rather than locking the page for good',
   /cancelStaleGesture\(\)/.test(DOWN),
   'a pointerup the browser swallowed would otherwise refuse every later touch');
ok('a touch the navigation engine has taken never reaches a tool',
   /e\.pointerType === 'touch' && nav\.mode/.test(DOWN));
ok('in pencil-only mode a finger on a drawing tool does not draw',
   /stylusOnly && e\.pointerType === 'touch' && isDrawTool\(tool\)/.test(DOWN));
ok('the first stylus down switches the mode back on',
   /e\.pointerType === 'pen' && !pencilSeen/.test(DOWN),
   'whoever has just picked a pencil up is about to rest a hand on the screen');

const MOVE = between("svg.addEventListener('pointermove', function (e) {", 'function endStroke(e) {', 'pointermove');
ok('only the pointer that started the stroke may continue it',
   /activePointerId !== null && e\.pointerId !== activePointerId\) return;/.test(MOVE));
const ENDS = between('function endStroke(e) {', "svg.addEventListener('pointerup', endStroke);", 'endStroke');
ok('a palm LIFTING OFF does not end the stroke the pencil is drawing',
   /activePointerId !== null && e\.pointerId !== activePointerId\) return;/.test(ENDS));
ok('…and the pointer is released when the real one lifts',
   /activePointerId = null;/.test(ENDS),
   'a pointer never released locks every later touch out of the page');

/* 💡 hint, 🎤 speak, 🖱️ select and — since v1.42.0 — 🅣 text are deliberately
   NOT draw tools: those are a TAP, and a finger making one is not a palm
   about to ruin the worksheet. Handing them to the pan engine is what makes
   them unusable without a pencil, which is precisely what 🅣 was. */
ok('a tool that leaves a MARK by dragging is one a finger must not drive',
   ['pen', 'highlight', 'line', 'arrow', 'rect', 'ellipse', 'eraser'].every(t => S.isDrawTool(t)));
ok('…and the hint, the mic and select are not',
   !S.isDrawTool('hint') && !S.isDrawTool('speak') && !S.isDrawTool('select'));
ok('🅣 THE TEXT TOOL IS A TAP, so a finger may make one — the reported fault',
   !S.isDrawTool('text'),
   'pencil-only mode is ON by default, so in the draw list the 🅣 button silently did nothing on an iPad');
const TEXTTAP = between("if (tool === 'text') {", '// Everything else draws.', 'the text tap');
ok('…and placing a box really IS a tap: it captures no pointer and drags nothing',
   /startTextBox\(p, pt\);/.test(TEXTTAP) &&
   !/claimPointer|setPointerCapture/.test(TEXTTAP),
   'a tool that only taps has no business being rejected as one that draws');
ok('a stray empty box is a tap that changed its mind, so a palm can leave nothing behind',
   /if \(!String\(a\.text \|\| ''\)\.trim\(\)\) \{[\s\S]{0,160}annotations\.filter/.test(html));
ok('…and a palm-sized patch still starts nothing at all',
   /if \(isPalmTouch\(e\)\) \{ e\.preventDefault\(\); return; \}/.test(DOWN));

/* 🧽 THE ERASER LOOKS LIKE AN ERASER. There is none in the emoji set, so
   🩹 — an adhesive BANDAGE — was standing in for one and read as one. */
const ERASER_BTN = between('<button class="toolBtn" data-tool="eraser"', '</button>', 'the eraser button');
ok('the eraser is DRAWN rather than stood in for by an emoji',
   /<svg class="toolIco"/.test(ERASER_BTN) && !/\u{1FA79}/u.test(html),
   'no vendor’s emoji font can re-draw an SVG as something else');
ok('…with flat fills and no id, gradient or filter, like every other drawing here',
   !/\sid=/.test(ERASER_BTN) && !/Gradient|filter=/.test(ERASER_BTN));
ok('…and it is sized in CSS rather than by the button’s font-size',
   /\.toolIco \{ width: 21px; height: 21px;/.test(html));
ok('…and it still carries its name for a screen reader',
   /aria-label="Eraser"/.test(ERASER_BTN) && /aria-hidden="true"/.test(ERASER_BTN));
ok('…and it is still the eraser TOOL, wired by data-tool like the rest',
   /data-tool="eraser"/.test(ERASER_BTN));

const NAV = between('function navBind() {', '/* Two-finger double-tap', 'the navigation engine');
ok('the engine is bound in CAPTURE, ahead of the page overlay',
   /pointerdown', function \(e\) \{[\s\S]*?\}, true\);/.test(NAV),
   'bound after it, a second finger could never take a stroke over into a pinch');
ok('a resting palm navigates nothing either', /if \(rejectTouch\(e\)\)/.test(NAV));
ok('a second finger on a young stroke throws the accidental dot away',
   /abortYoungStroke\(e\.timeStamp\)/.test(NAV));
ok('…and on an established one KEEPS the ink and pinches',
   /commitTouchStrokeForNav\(\)/.test(NAV),
   'the ink already drawn is the student’s own work');
ok('one finger pans only in pencil-only mode, and only on a drawing tool',
   /nav\.pts\.size === 1 && stylusOnly && isDrawTool\(tool\)/.test(NAV));
ok('the pinch is collected into one zoom per frame',
   /scheduleNavZoom\(\)/.test(NAV),
   'a zoom per pointermove is a forced layout twice a frame on a twenty-page document — that IS the lag');
ok('the browser’s own touch scroll stands down while the engine pans',
   /if \(nav\.mode \|\| penBlocksTouch\(\) \|\| rejectedTouches\.size\) e\.preventDefault\(\)/.test(NAV),
   'the two together double-scroll and fight each other');
ok('a flick carries on with momentum', /startNavMomentum\(\)/.test(NAV));
ok('the pages sharpen up once the gesture is over', /scheduleRaster\(\)/.test(NAV));

ok('the browser’s own pinch-zoom is taken off the scroller',
   /#viewerArea \{[^}]{0,800}touch-action: pan-x pan-y;/.test(html),
   'left on, it zooms the whole app instead of the worksheet and fights the gesture');
ok('the mode is remembered on the device',
   /localStorage\.setItem\('tutorStylusOnly'/.test(html));
ok('the button is a MODE, not a tool',
   /<button class="toolBtn" id="stylusBtn"/.test(html) &&
   !/id="stylusBtn"[^>]*data-tool/.test(html),
   'the tool buttons are wired and lit by data-tool; a mode wearing one would be set as a tool');

/* =====================================================================
   ⚙️ THREE ENGINES, AND WHICHEVER ONE WILL ANSWER
   The way this app dies is not a bug in it: "[429] Your billing account has
   exceeded its monthly spending cap", returned identically to every call on
   every device until the month turns over. Everything pinned here is silent
   — the app carries on looking exactly as it did that morning.
   ===================================================================== */
ok('`window.askGemini` is still the ONE door, and it goes through the loop',
   /window\.askGemini = async function askGemini\([^)]*\) \{\s*return aiAskWith\(prompt, opts, aiEngineOrder\(opts\.task\)\);/.test(html),
   'a door that calls askGeminiDirect again is every call site back on one engine, with no backup at all');
ok('…and `askGeminiDirect` is reached only through the dispatcher',
   (html.match(/askGeminiDirect\(prompt, opts\)/g) || []).length === 1,
   'a second call site past _aiRun is a call that still dies on the cap with nothing saying why');

/* =====================================================================
   🤖 THE TEACHING RUNS ON CHATGPT ASTRA 6
   The hint ladder, the live reply and the maths pad are the three calls
   that write the working and the steps a child reads, and the centre
   teaches on `gpt-6-astra`. Everything else — the marking run, the chat,
   the mistake reader — is untouched and still leads with whatever the
   centre's own `config/admin.aiEngine` says.
   Both directions are silent: a teaching call that stops naming the task
   quietly goes back to the shared engine while every screen still says
   ChatGPT, and a marking call that STARTS naming it puts thirty students'
   papers on a bill nobody asked for.
   ===================================================================== */
/* WHICH MODEL ANSWERED IS READ BACK, NEVER NAMED HERE. `askOpenAi` in
   `polymathlc/math` picks it server-side ON PURPOSE — a client that could
   name a model could name an expensive one, and the bill is the centre's —
   and it returns the one it used. A constant mirroring it here would be
   ignored on the way out and would go stale in silence on the way back,
   leaving this panel confidently naming a model nothing had used for
   months. */
ok('the OpenAI request pins the new default and passes a supported reasoning effort',
   /const AI_DEFAULT_MODEL = "gpt-6\.1-sol"/.test(html) &&
   /model: \(opts\.task && AI_TASK_MODEL\[opts\.task\]\) \|\| AI_DEFAULT_MODEL,/.test(html) && /reasoningEffort:/.test(html));
ok('Kimi remains server-selected',
   /function askKimiServer\(prompt, opts\) \{ return _aiServerAsk\("askKimi", prompt, opts\); \}/.test(html));
ok('…it is READ BACK off the reply instead',
   /_aiModel\[name === "askKimi" \? "kimi" : "openai"\] = used\.trim\(\);/.test(html),
   'the panel then reports a fact rather than an intention, and corrects itself when the server moves');
ok('…and a reply that carries none leaves the last one alone',
   /if \(typeof used === "string" && used\.trim\(\)\)/.test(html),
   '"the server stopped saying" and "nothing has answered yet" are different things');
ok('no temperature is sent to a server route either',
   !/temperature:/.test(between('async function _aiServerAsk(', '/* NOTHING IS SENT', 'the server call')),
   'a reasoning model runs only at its own, and one sent is a 400 rather than a worse answer');

ok('the teaching task leads with ChatGPT',
   /const AI_TASK_ENGINE = \{ teach: "openai", light: "openai" \};/.test(html) &&
   /const first = \(task && AI_TASK_ENGINE\[task\]\) \|\| _aiPreferred;/.test(html));
ok('…and the other engines stay BEHIND it rather than being taken away',
   /\[first\]\.concat\(AI_ENGINES\.filter\(e => e !== first\)\)/.test(html),
   'an OpenAI account out of credit must be a slower hint from Gemini, never no hint at all');
ok('…and an unknown task falls back to the centre’s own setting',
   /\(task && AI_TASK_ENGINE\[task\]\) \|\| _aiPreferred/.test(html),
   'a typo must never take the AI off every device at once');
ok('the panel reports the teaching order and the model that really answered',
   /teachOrder: aiEngineOrder\("teach"\)/.test(html) && /models: Object\.assign\(\{\}, _aiModel\)/.test(html) &&
   /has not been asked yet this session/.test(html),
   'an app whose teaching runs on a different engine from its marking looks exactly like one that does not');

/* THE CENSUS. It reads the call sites out of the file rather than trusting
   anybody to remember, and it fails in BOTH directions — which is the half
   that matters, because the next call site is the one nobody will think
   about. A name added to this list is a decision about the bill. */
const TEACH_CALLS = new Set([
  'hintLadderFor',    // 💡 the hint ladder — writes the rungs and the working
  'mthWorkCheck',     // ✏️ the maths pad's next step
  'mthModelBuild',    // 📐 the drawn bar model, on the same method rung
  'kwQuizBuild',      // 🧩 the keyword check — it writes what a child reads (v1.126.0)
  'fastTutorReply' // 🎧 forwards the live reply options to the fallback engine
]);
const askSites = [];
for (let i = html.indexOf('window.askGemini('); i >= 0; i = html.indexOf('window.askGemini(', i + 1)) {
  /* THE ENCLOSING FUNCTION IS THE NEAREST TOP-LEVEL DECLARATION ABOVE THE
     CALL — matched at column 0, never anywhere indented. The live reply
     declares `liveFlush` inside itself and above its own call, so a scan
     that took the nearest declaration of ANY kind would file that call
     under the nested helper: a name nobody would think to put on the list
     below, and a census quietly green over a call it never checked. */
  const m = [...html.slice(0, i).matchAll(/^(?:async )?function ([A-Za-z_$][\w$]*)\s*\(/gm)].pop();
  /* The options object runs to the first line that closes the call. The
     window is generous because the live reply's system prompt alone is
     several thousand characters, and a window that stopped short of the
     options would read every one of them as untagged. */
  const caller = m && m[1] === 'fastTutorReply' ? html.indexOf('fastTutorReply(lines.join(') : i;
  const tail = html.slice(caller, caller + 20000);
  const end = tail.search(/\n\s*\}\);/);
  askSites.push({ fn: m ? m[1] : '(top level)', opts: tail.slice(0, end < 0 ? 20000 : end) });
}
ok('every teaching call names the task', (() => {
  const missing = askSites.filter(c => TEACH_CALLS.has(c.fn) && !/task: 'teach'/.test(c.opts)).map(c => c.fn);
  return missing.length === 0 || missing.join(', ');
})() === true, 'a teaching call that stops naming it goes back to the shared engine with nothing on screen saying so');
ok('…and nothing else does', (() => {
  const extra = askSites.filter(c => !TEACH_CALLS.has(c.fn) && /task: 'teach'/.test(c.opts)).map(c => c.fn);
  return extra.length === 0 || extra.join(', ');
})() === true, 'every student-facing call on the paid engine is a bill nobody asked for');
ok('…and all of them are really there',
   askSites.filter(c => TEACH_CALLS.has(c.fn)).length === TEACH_CALLS.size,
   'a renamed function leaves a stale name on the list and the census going green over nothing: ' +
   askSites.map(c => c.fn).join(', '));
/* ⚡ THE LIGHT JOBS ANSWER ON GPT-6 LUNA, and only they do. Reading a paper
   at upload asks for the cheapest GPT-6 tier; it is guarded by code that checks
   what comes back. (Building a keyword check WRITES what a child reads, so it
   is a teaching call since v1.126.0.) Both directions are
   silent: a light job that stops naming the task goes back to the full model
   and the bill does not move, and a HINT or a MARK that starts naming it is a
   smaller model writing what a child reads, with nothing to say so. */
ok('the light model is GPT-6 Luna, and only the light task names it',
   /const AI_LIGHT_MODEL = "gpt-6-luna";/.test(html) &&
   /const AI_TASK_MODEL = \{ light: AI_LIGHT_MODEL \};/.test(html));
ok('…a refused named model does not mark ChatGPT down for the hints and the marking',
   /if \(engine === "openai" && opts\.task && AI_TASK_MODEL\[opts\.task\]\) _aiWhy\[engine\] = why;\s*\n\s*else _aiMarkDown\(engine, why\);/.test(html) &&
   /_aiRefused\(engine, opts, e\);/.test(html));
ok('…and the panel names the light jobs and their model',
   /lightOrder: aiEngineOrder\("light"\)/.test(html) && /Reading a paper at upload<\/b> asks/.test(html));
const LIGHT_CALLS = new Set([
  'paperReadEnds'    // 📖 the paper read at upload — paperApplyRead fills blanks only
]);
ok('every light call names the task', (() => {
  const missing = askSites.filter(c => LIGHT_CALLS.has(c.fn) && !/task: 'light'/.test(c.opts)).map(c => c.fn);
  return missing.length === 0 || missing.join(', ');
})() === true, 'a light job that stops naming it goes back to the full model and the bill does not move');
ok('…and nothing else does', (() => {
  const extra = askSites.filter(c => !LIGHT_CALLS.has(c.fn) && /task: 'light'/.test(c.opts)).map(c => c.fn);
  return extra.length === 0 || extra.join(', ');
})() === true, 'a hint, a mark or the live tutor on the light model is a smaller model writing what a child reads');
ok('…and it is really there',
   askSites.filter(c => LIGHT_CALLS.has(c.fn)).length === LIGHT_CALLS.size,
   'a renamed function leaves a stale name on the list: ' + askSites.map(c => c.fn).join(', '));
ok('…and no light call is also a teaching call',
   ![...LIGHT_CALLS].some(n => TEACH_CALLS.has(n)));

ok('the backups are SERVER-KEYED and there is no key box',
   /askOpenAi/.test(html) && /askKimi/.test(html) && !/type="password"/.test(html),
   'this app is opened by children on shared iPads — a key field here is a key typed on the wrong device');
ok('…and no OpenAI-shaped key is in the file',
   !/\bsk-[A-Za-z0-9_-]{16,}/.test(html),
   'a public static site served to every student browser');
ok('a refused route goes to the BACK of the list and never off it',
   /sort\(\(a, b\) => \(aiEngineIsDown\(a\) \? 1 : 0\) - \(aiEngineIsDown\(b\) \? 1 : 0\)\)/.test(html),
   'taken off, the app is dead once the cap has been lifted');
ok('…and the mark expires by itself', /_aiDown\[e\] = Date\.now\(\) \+ \(ms \|\| AI_DOWN_MS\)/.test(html),
   'ten minutes for a refusal; a shorter rest only where a caller names one (⏱ the slow strikes, v1.73.0)');
ok('…and a success clears it', /function _aiMarkUp\(e\) \{ _aiDown\[e\] = 0/.test(html));
ok('an engine name nobody recognises still yields every route',
   /AI_ENGINES\.indexOf\(first\) >= 0[\s\S]{0,120}: AI_ENGINES\.slice\(\)/.test(html),
   'a stale word in the centre-wide setting would take the AI off every device at once');
ok('when nothing answers, EVERY route is named',
   /order\.map\(e => AI_ROUTE_LABEL\[e\] \+ ": " \+ \(_aiWhy\[e\] \|\| "refused"\)\)/.test(html),
   'reporting only the first sends the teacher to the Google console when the job is to deploy a function');
ok('no temperature is sent to a server route',
   !/_aiServerAsk[\s\S]{0,600}temperature/.test(html),
   'a reasoning model runs only at its own default — a temperature is a 400, not a worse answer');
ok('no model is named to Kimi',
   /function askKimiServer\(prompt, opts\) \{ return _aiServerAsk\("askKimi", prompt, opts\); \}/.test(html),
   'Moonshot renames its flagship every release and this app has no box to correct a stale id in');
ok('the callable rides the COMPAT app, which holds the signed-in user',
   /firebase\.app\(\)\.functions\(\)\.httpsCallable/.test(html) &&
   /firebase-functions-compat\.js/.test(html),
   'the modular app carries App Check but no session, and the function refuses a caller it cannot name');
ok('…and a blocked CDN leaves the backup unavailable rather than throwing on load',
   /typeof firebase === "undefined" \|\| !firebase\.functions/.test(html));

/* THE REPLY STREAMS, so the tutor speaks the first sentence while the rest is
   still being written. The live harness drives that from `askGemini` down; the
   door itself is above the section it can load, so it is pinned here. */
ok('the streaming route RETURNS the whole reply as well as streaming it',
   /const result = await model\.generateContentStream\(request\);[\s\S]{0,420}return full\.trim\(\);/.test(html),
   'the side channel is early delivery, never the answer — a route with no stream behind it must be unaffected');
ok('…and it streams the reply SO FAR, never a delta',
   /full \+= delta;[\s\S]{0,140}onStream\(full\)/.test(html),
   'the caller tracks how much it has already spoken, which it cannot do from deltas alone');
ok('a reply asked for as JSON is never streamed',
   /typeof onStream === "function" && !json/.test(html),
   'half an object parses as nothing, and the tolerant parser is what makes a truncated one survivable');
ok('a thinking-level retry stands down once text has been handed over',
   /if \(emitted\) throw e;\s*\n\s*if \(thinkingLevel === AI_THINK_MIN/.test(html),
   'a retry after the first delta speaks a second answer over the top of the first');
ok('NO ROUTE FALLS BACK once a route has emitted',
   /let emitted = false;[\s\S]{0,1200}onStream: function \(full\) \{ emitted = true; opts\.onStream\(full\); \}[\s\S]{0,3600}if \(emitted\) throw e;/.test(html),
   'half of one engine’s explanation welded to the whole of another’s, read aloud to a child');
ok('…and the stream is offered to every route, not just the first',
   /_aiRun\(engine, prompt, Object\.assign\(\{\}, routeOpts,/.test(html),
   'passing the raw opts would leave `emitted` unset, and the guard above dead');
ok('a call with no onStream is handed its opts unchanged',
   /: opts;/.test(html) && /typeof opts\.onStream === "function"\s*\n?\s*\? Object\.assign/.test(html),
   'every other call site in the app goes down this path and must be byte-for-byte what it was');

/* ONE PAGE, SMALLER, AND PREPARED SIDE BY SIDE. Each of these is seconds a
   student spends listening to nothing. */
ok('the live check narrows the pages it sends',
   /worksheetContextPages\(\{ max: LIVE_CONTEXT_MAX, dominant: LIVE_CONTEXT_DOMINANT \}\)/.test(html),
   'every extra page is another quarter-megabyte uploaded before a word is spoken');
ok('…and `worksheetContextPages()` with no arguments is unchanged for every other caller',
   /var max = \(opts && opts\.max\) \|\| 3;/.test(html),
   'the chat, the hints and visiblePage() all read this');
ok('the notes, the key and the raster are awaited TOGETHER',
   /async function liveMakeReady\([\s\S]{0,60}\{\s*var here = true;\s*await Promise\.all\(\[\s*\n\s*aiWithDeadline\(function \(\) \{ return loadTeachingNotes\(\); \}[\s\S]{0,140}keyEnsureReady\(signal\),[\s\S]{0,120}await ensurePageRaster\(q, 250\);/.test(html),
   'neither needs anything the other produces, so serially the shorter one is pure waiting');
ok('the key and the notes are warmed as the session opens',
   /liveWarmContext\(\);\s*\n\s*liveStatus\('Allow your microphone/.test(html),
   'granting the microphone and exchanging SDP is several seconds the key can be read in for free');
ok('…and a warm-up refusal is swallowed, never shown',
   /function liveWarmContext\(\) \{[\s\S]{0,320}catch \(e\) \{\}[\s\S]{0,200}catch \(e\) \{\}/.test(html),
   'an error on screen about a question nobody has asked yet');

/* THE ENGINE IS THE CENTRE'S SETTING, on the document this app already
   reads. A device-local choice is the bug wearing a feature's clothes. */
ok('the shared setting is a field on config/admin',
   /db\.collection\('config'\)\.doc\('admin'\)\.onSnapshot/.test(html),
   'the same field the Portal and Scan write — one switch moves them all');
ok('…and it is LIVE, not a one-shot read',
   /_aiCfgStop = db\.collection\('config'\)\.doc\('admin'\)\.onSnapshot/.test(html));
ok('…and it comes DOWN on every account change',
   /stopTeachingNotes\(\);\s*\n\s*aiEngineStopShared\(\);/.test(html),
   'one account setting left running governs the next person to sign in on a shared iPad');
ok('the write is a MERGE, always',
   /aiEngine: engine,[\s\S]{0,220}\{ merge: true \}/.test(html),
   'a plain set takes `uid` off the document and every student in the Portal loses the bank');
ok('…and only the admin may write it',
   /async function aiEngineSetShared\(engine\) \{\s*\n\s*if \(!isAdmin\(currentUser\)\) return;/.test(html),
   'hiding the picker is never the lock');
ok('unset and unmarked legacy preferences use ChatGPT; explicit teacher choices survive',
   /window\.aiSetEngine\(aiEngineSavedPreference\(d\)\)/.test(html) &&
   /d\.aiEngineManual === true \|\| d\.aiEngineBy \|\| d\.aiEngineAt/.test(html) &&
   /\? d\.aiEngine : 'openai'/.test(html));
ok('a failed write is REPORTED',
   /Could not save the centre-wide setting/.test(html),
   'a teacher told nothing would believe the whole centre had moved');

ok('the vendor name is read from the ONE engine door',
   /var st = window\.aiEngines && window\.aiEngines\(\);\s*\n\s*if \(st && st\.vendor\) return st\.vendor;/.test(html),
   'a second reading of the engine state is how the badge says Gemini while ChatGPT is answering');
ok('…and the student side is still Chung GPT, from a literal',
   /function aiEngineName\(\) \{ return 'Chung GPT'; \}/.test(html));


/* =====================================================================
   📎 A PICTURE PASTED ONTO THE PAGE — AND NO WINDOW ROUND IT
   ---------------------------------------------------------------------
   A picture is a new annotation TYPE, and this file's own rule is that a
   type has to be taught to every renderer and every reader — the one that
   gets missed is silent. These are the readers, checked by name, plus the
   geometry and the resize run for real.

   What reading the source CANNOT check is whether the picture really lands,
   picks up, resizes and refuses to move once it is locked. That is
   `tools/browser-check.mjs`, and it is not optional here.
   ===================================================================== */
section('📎 A pasted picture');

/* EVERY RENDERER AND EVERY READER. Miss one and the fault is silent in its
   own way: no picture on screen, a blank where it should be in the page the
   AI marks, or a box measured at the top of the page. */
ok('the screen draws it', /\} else if \(a\.type === 'image'\) \{\s*\n[\s\S]{0,220}?g\.appendChild\(pastePicNode\(a\)\);/.test(html));
ok('the flattened page draws it too — what the AI marks, the mistake book and the printer',
   /\} else if \(a\.type === 'image'\) \{[\s\S]{0,500}?drawPastePicOn\(ctx, kx, ky, a\);/.test(html));
ok('…FITTED to its box, exactly as `object-fit: contain` fits it on screen',
   /Math\.min\(bw \/ img\.naturalWidth, bh \/ img\.naturalHeight\)/.test(html),
   'stretched on paper and contained on screen is a difference nobody sees until the sheet is in front of a class');
ok('it moves through translateAnn’s x/y branch', /An `image` moves through here too/.test(html));
ok('the printer waits for every picture to decode',
   /try \{ await annPicsReady\(\); \} catch \(e\) \{\}/.test(html),
   'drawAnnsOnCtx is synchronous; a picture still decoding is simply left out, and on paper that is a gap nobody notices');

/* NO WINDOW. The whole request in one check: what is drawn is the picture. */
const picNode = between('function pastePicNode(a) {', '/* ---- The picture in the flattened page ----', 'pastePicNode');
ok('what is drawn is one <img> in a bare box',
   /className = 'pastePic'/.test(picNode) && /createElement\('img'\)/.test(picNode));
ok('…with no heading, no title and no buttons on it',
   !/button|Head|Title|border|background/i.test(picNode));
ok('…and the browser’s own image drag switched off', /img\.draggable = false/.test(picNode));
ok('the stylesheet gives it no frame at all',
   /\.pastePic \{ display: block; width: 100%; height: 100%; \}/.test(html) &&
   /\.pastePic img \{[\s\S]{0,420}?object-fit: contain/.test(html));
/* The controls have to exist somewhere, and a frameless picture has no
   heading to put them on — so they are drawn only while it is SELECTED. */
ok('its handles and its 🔒 / ✕ row are drawn only while it is selected',
   /if \(picSel && picSel\.page === p\.num && annPastePic\(picSel\)\) renderPicChromeOn\(p, picSel\);/.test(html));
ok('…and sized in SCREEN pixels, so they are the same to aim at at every zoom',
   /r: PIC_HANDLE_PX \/ sc/.test(html) && /var rowH = PIC_BTN_PX \/ sc;/.test(html));
/* A transparent div still swallows taps, and the row is wider than the two
   buttons in it. */
ok('the row itself is transparent to taps', /fo\.style\.pointerEvents = 'none';/.test(html) &&
   /\.picTool \{\s*\n\s*pointer-events: auto;/.test(html));

/* 🔒 LOCKED IN POSITION. Five surfaces ask one predicate. */
ok('a lock is one flag, read in one place',
   /function annLocked\(a\) \{ return !!\(a && a\.locked\); \}/.test(html));
ok('the eraser steps over a locked picture', /function eraseAlong[\s\S]{0,1200}return a\.page === p\.num && !annLocked\(a\);/.test(html),
   'rubbing a stroke off a picture must not take the picture with it');
ok('the select tool selects it and does not pick it up',
   /if \(annLockedId\(id\)\) return;/.test(html));
ok('the resize refuses it', /function applyPicHandle\(a, h, pt\) \{\s*\n\s*if \(annLocked\(a\)\) return;/.test(html));
ok('…and no handles are drawn on it at all', /if \(!annLocked\(a\)\) \{\s*\n\s*\[\['nw'/.test(html));
ok('the lock flag is DELETED rather than written false',
   /if \(a\.locked\) delete a\.locked; else a\.locked = true;/.test(html),
   'an inert `locked: false` on every picture is bytes on the wire that mean nothing');
ok('a locked picture can still be removed from its own ✕',
   /function removePictureAnn\(id\)/.test(html),
   'a lock nothing can undo is a picture nobody can take off the page');

/* The size control writes a stroke width, and a picture has no stroke. */
ok('the size control stands down for a picture', /if \(annPastePic\(a\)\) return null;/.test(html));

/* WHERE A PASTE BELONGS is the difference between this feature and one that
   is worse than not having it. */
const pasteDoor = between('function pasteGoesToWorksheet(e) {', '/* The picture, onto the page in view.', 'the paste door');
ok('a paste while typing keeps its own paste',
   /input, textarea, select, \[contenteditable="true"\]/.test(pasteDoor));
ok('…and so does a dialog and the floating boxes; the tutor’s panel only where it is typed in (v1.111.0 lost every paste after a typed answer)',
   /\.modalBack, #kwQuiz, #mthPad/.test(pasteDoor) && !/#buddy/.test(pasteDoor));
ok('…and a text annotation being written', /if \(editingId\) return false;/.test(pasteDoor));
ok('text on the clipboard is never claimed at all',
   /if \(!hasImage\) return;   \/\/ text on the clipboard is not this feature's/.test(html));
ok('a picture DROPPED on the page goes through the same door',
   /area\.addEventListener\('drop'[\s\S]{0,500}?pasteImagesFromClipboard\(e\.dataTransfer\)/.test(html));
ok('…and its `dragover` preventDefaults, or the browser refuses the drop',
   /area\.addEventListener\('dragover'[\s\S]{0,220}?e\.preventDefault\(\);/.test(html));
/* The harnesses run slices of this file in a vm with a mock document. */
ok('the drop wiring is defensive about the document',
   /typeof document\.getElementById !== 'function'\) return;/.test(html));

/* ---------- the geometry and the resize, run for real ---------- */
const PIC_SRC = between('var PASTE_IMG_MAX_PX = 1600;', '/* THE TWO QUESTIONS, ASKED IN ONE PLACE EACH.', 'paste constants') +
  SRC_PIC +
  between('function pastePicBox(page, ratio, index, of) {', '/* WHERE A PASTE BELONGS,', 'pastePicBox') +
  between('function applyPicHandle(a, h, pt) {', "/* `delete` rather than `= false`", 'applyPicHandle');
const pmod = new Function(`
  var annotations = [];
  function round2(n) { return Math.round(n * 100) / 100; }
  ` + PIC_SRC + `
  return { pastePicBox, applyPicHandle, annPastePic, annLocked, picFitRatio, PASTE_MIN_PX };
`)();
const A4 = { num: 1, baseW: 595, baseH: 842 };

/* THE BOX **IS** THE PICTURE: nothing is added for a heading, so the box's own
   shape has to be the picture's. */
for (const of of [2, 3, 5, 8]) {
  const all = Array.from({ length: of }, (_, k) => pmod.pastePicBox(A4, [0.75, 2, 1][k % 3], k, of));
  ok(of + ' pictures pasted at once: each in a place of its own, on the paper',
     all.every((a, i) => a.x >= 0 && a.y >= 0 && a.x + a.w <= 595 && a.y + a.h <= 842 &&
       all.every((b, j) => i === j || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)), JSON.stringify(all));
}
const wide = pmod.pastePicBox(A4, 16 / 9, 0);
const tall = pmod.pastePicBox(A4, 3 / 4, 0);
ok('a wide picture gets a wide box', wide.w > wide.h, JSON.stringify(wide));
ok('a tall picture gets a tall box', tall.h > tall.w, JSON.stringify(tall));
ok('the box matches the picture’s own ratio',
   Math.abs(wide.w / wide.h - 16 / 9) < 0.02 && Math.abs(tall.w / tall.h - 3 / 4) < 0.02,
   JSON.stringify([wide, tall]));
/* NEVER OFF THE PAPER: a picture that overhangs cannot be dragged back on. */
for (let i = 0; i < 12; i++) {
  const b = pmod.pastePicBox(A4, [0.2, 1, 8, 16 / 9][i % 4], i);
  ok('picture ' + i + ' lands wholly on the page',
     b.x >= 0 && b.y >= 0 && b.x + b.w <= A4.baseW && b.y + b.h <= A4.baseH, JSON.stringify(b));
}
/* A SECOND PICTURE MUST NOT LAND ON THE FIRST, or Ctrl+V reads as having done
   nothing and gets pressed again. */
const first = pmod.pastePicBox(A4, 1, 0), second = pmod.pastePicBox(A4, 1, 1);
ok('the second picture is stepped off the first', first.x !== second.x || first.y !== second.y);
ok('…and the cascade comes back round rather than walking off the corner',
   JSON.stringify(pmod.pastePicBox(A4, 1, 6)) === JSON.stringify(first));
/* A wide thin picture is a perfectly ordinary thing to paste. */
const panorama = pmod.pastePicBox(A4, 8, 0);
ok('a panorama keeps its shape', Math.abs(panorama.w / panorama.h - 8) < 0.2, JSON.stringify(panorama));

function pic(o) { return Object.assign({ type: 'image', ratio: 2, x: 100, y: 100, w: 200, h: 100 }, o); }
let r = pic();
pmod.applyPicHandle(r, 'se', { x: 400, y: 400 });
ok('a corner drag keeps the picture’s shape', Math.abs(r.w / r.h - 2) < 0.02, JSON.stringify(r));
ok('…anchored to the opposite corner', r.x === 100 && r.y === 100, JSON.stringify(r));
r = pic();
pmod.applyPicHandle(r, 'nw', { x: 0, y: 0 });
ok('…and the bottom-right holds still for a top-left drag',
   Math.abs(r.x + r.w - 300) < 0.02 && Math.abs(r.y + r.h - 200) < 0.02 && Math.abs(r.w / r.h - 2) < 0.02,
   JSON.stringify(r));
r = pic();
pmod.applyPicHandle(r, 'ne', { x: 400, y: 0 });
ok('…the bottom-left for the top-right', r.x === 100 && Math.abs(r.y + r.h - 200) < 0.02, JSON.stringify(r));
r = pic();
pmod.applyPicHandle(r, 'sw', { x: 0, y: 400 });
ok('…and the top-right for the bottom-left', Math.abs(r.x + r.w - 300) < 0.02 && r.y === 100, JSON.stringify(r));
/* Clamped up to the floor, `Math.min(anchor, pt)` puts the box's own edge past
   the pointer and the picture creeps away under the drag. */
r = pic();
pmod.applyPicHandle(r, 'se', { x: 101, y: 101 });
ok('a drag past the floor stops at the floor and does not creep',
   r.x === 100 && r.y === 100 && r.w >= pmod.PASTE_MIN_PX && r.h >= pmod.PASTE_MIN_PX, JSON.stringify(r));
r = pic({ locked: true });
pmod.applyPicHandle(r, 'se', { x: 400, y: 400 });
ok('a LOCKED picture is not resized at all',
   r.w === 200 && r.h === 100 && r.x === 100 && r.y === 100, JSON.stringify(r));

/* THE SCALE IS THE DRAG PROJECTED ONTO THE SHAPE'S OWN DIAGONAL, and these are
   why. Whichever way the corner is pulled the picture has to ANSWER: a "larger
   axis wins" rule leaves a wide picture dead when it is pulled straight in
   along its long edge (the height never moved, so the scale never moves) and a
   "smaller axis wins" rule leaves it dead when pulled straight out — and a
   handle that does nothing reads as a feature that does not work. On a true
   diagonal it must be EXACT, and it must be IDEMPOTENT, because it runs on
   every single pointermove with no start snapshot kept. Shared byte for byte
   with `polymathlc/anskey`. */
let fit = pmod.picFitRatio(200, 100, 2, 24, 24);
ok('a drag straight down the diagonal comes back exact',
   Math.abs(fit.w - 200) < 0.001 && Math.abs(fit.h - 100) < 0.001, JSON.stringify(fit));
ok('…so running it again changes nothing',
   JSON.stringify(pmod.picFitRatio(fit.w, fit.h, 2, 24, 24)) === JSON.stringify(fit));
const pulledIn = pmod.picFitRatio(140, 100, 2, 24, 24);
const pulledOut = pmod.picFitRatio(260, 100, 2, 24, 24);
ok('a corner pulled straight IN along the long edge still shrinks',
   pulledIn.w < 195, JSON.stringify(pulledIn));
ok('…and one pulled straight OUT along it still grows',
   pulledOut.w > 205, JSON.stringify(pulledOut));
ok('…and both keep the picture’s shape',
   Math.abs(pulledIn.w / pulledIn.h - 2) < 0.001 && Math.abs(pulledOut.w / pulledOut.h - 2) < 0.001);
/* THE FLOOR KEEPS THE SHAPE TOO, or a picture dragged down to nothing comes
   back as a square. Whichever floor bites harder is the one that decides. */
fit = pmod.picFitRatio(2, 2, 2, 24, 24);
ok('the floor keeps the picture’s shape',
   Math.abs(fit.w / fit.h - 2) < 0.001 && fit.w >= 24 && fit.h >= 24, JSON.stringify(fit));
fit = pmod.picFitRatio(2, 2, 0.25, 24, 24);
ok('…whichever way round the picture is',
   Math.abs(fit.w / fit.h - 0.25) < 0.001 && fit.w >= 24 && fit.h >= 24, JSON.stringify(fit));
ok('a negative drag is read by its distance',
   Math.abs(pmod.picFitRatio(-200, -100, 2, 24, 24).w - 200) < 0.001);
ok('a picture with no stored ratio is resized freely',
   JSON.stringify(pmod.picFitRatio(300, 50, 0, 24, 24)) === JSON.stringify({ w: 300, h: 50 }));
ok('the resize reads `picFitRatio` rather than carrying its own arithmetic',
   /var fit = picFitRatio\(pt\.x - ax, pt\.y - ay, a\.ratio, PASTE_MIN_PX, PASTE_MIN_PX\);/.test(html)
   && (html.match(/function picFitRatio\(/g) || []).length === 1);

section('Worksheet level in real teaching requests');
S.teachingNotes = []; S.aiStyle = null; S.cerStyle = null;
S.myStudents = [{ name: 'Private learner name', level: 'P4', subject: 'science' }];
S._activeIdx = 0; S.hints = []; S.pages = []; S.wsKey = { rows: [] };
const gradePrompts = [];
S.window.askGemini = async (prompt, config) => {
  gradePrompts.push({ prompt, config });
  return JSON.stringify({ question: 'Explain the change.', rungs: [{ key: 'nudge', text: 'Look at what changed.' }] });
};
for (const [grade, label, teaching] of [
  ['P3', 'Primary 3', 'concrete objects'],
  ['P6', 'Primary 6', 'multi-step questions'],
  ['S1', 'Secondary 1', 'each variable represents']
]) {
  S.wsMeta = { level: grade, subject: 'science', guidance: 'nudge' };
  await S.hintLadderFor({ num: 1, baseH: 800, canvas: { width: 0, height: 0 } }, { x: 10, y: 100 });
  const system = gradePrompts.at(-1).config.system;
  ok(label + ' hints carry its own teaching guidance', system.includes(label + ' (' + grade + ')') && system.includes(teaching));
  ok(label + ' worksheet takes priority over the active profile', !system.includes('Primary 4 (P4)'));
  ok(label + ' advice still respects the answer limit', system.includes('never raise the allowed help ceiling'));
  ok(label + ' guidance does not disclose a student name', !system.includes('Private learner name'));
}
S.wsMeta = { level: '', subject: 'science', guidance: 'nudge' };
await S.kwQuizBuild({ question: 'Where does the water go?', keywords: ['evaporation'] });
ok('a keyword quiz on an untagged worksheet uses the active profile level',
   gradePrompts.at(-1).config.system.includes('Primary 4 (P4)'));
S.myStudents = [];
ok('without a worksheet or profile level, teaching does not invent an age',
   S.aiGrounding('teach').includes('Do not invent a school level or age'));

// Practising a saved P3 mistake while a P6 worksheet remains open must use
// the original question's context for both the explanation and teacher notes.
S.wsMeta = { level: 'P6', subject: 'math', guidance: 'nudge' };
S.myStudents = [{ level: 'S1', subject: 'science' }];
const savedQuestion = { id: 'grade-retry', level: 'P3', subject: 'science',
  question: 'Why can the plant grow?', answer: 'It receives light.', studentAnswer: 'It is green.',
  verdict: 'wrong', docName: 'Primary 3 plants' };
S.teachingNotes = [
  { id: 'original-note', levels: ['P3'], subjects: ['science'], guidance: 'ORIGINAL_QUESTION_NOTE' },
  { id: 'other-note', levels: ['P6'], subjects: ['math'], guidance: 'OTHER_WORKSHEET_NOTE' }
];
S.mistakes = [savedQuestion]; S.prac = { ids: [savedQuestion.id], i: 0, busy: false, typed: 'It gets water.', done: 0 };
S.pracRender = noop; S.usageNote = noop; S.usageAdd = noop;
S.loadTeachingNotes = async () => [];
S.aiAvailable = () => true;
S.$ = id => id === 'pracAnswer' ? { value: 'It gets water.' } : null;
S.window.askGemini = async (prompt, config) => {
  gradePrompts.push({ prompt, config });
  return JSON.stringify({ verdict: 'partial', feedback: 'You remembered water. Think about what else the plant needs.' });
};
await S.pracCheck();
const retrySystem = gradePrompts.at(-1).config.system;
ok('saved mistake feedback uses the original worksheet level', retrySystem.includes('Primary 3 (P3)'));
ok('saved mistake feedback does not inherit the open worksheet or profile level',
   !retrySystem.includes('Primary 6 (P6)') && !retrySystem.includes('Secondary 1 (S1)'));
ok('saved mistake feedback uses the original level and subject teacher notes',
   retrySystem.includes('ORIGINAL_QUESTION_NOTE') && !retrySystem.includes('OTHER_WORKSHEET_NOTE'));
ok('retry checking still returns its marking verdict', S.prac.result.verdict === 'partial');

/* =====================================================================
   ⏩ MARKING AHEAD — the page they scrolled past, marked while they read
   the next one, and KEPT until they press Mark (one page at a time since
   v1.73.0)
   ===================================================================== */
section('⏩ Marking ahead');
{
  const PM_SRC = between('/* =====================================================================\n   ⏩ MARKING AHEAD',
                         '/* =====================================================================\n   🖼 THE PICTURE THE MARKING READS', 'marking ahead');
  const calls = [];
  const timers = [];
  const pm = {
    console: { warn() {}, info() {} },
    JSON, Math, Date, Promise, Array, String, Object,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: () => {},
    document: { hidden: false },
    wsEpoch: 1, pages: [], annotations: [], wsMeta: { subject: 'science', level: 'P5', guidance: 'full' }, scanOn: () => false,
    marking: { items: [], runAt: null, running: false }, _markFiling: false,
    MARK_SYS: 'SYS', markBlankRule: () => '', aiGrounding: () => '[G]', keyRuleBlock: () => '', tutorMethodRule: () => '',
    markSyllabusBlock: () => '', markKeyFirstRule: () => '', markConceptBlock: () => '', markLoLevel: () => 'P5',
    MARK_CALL_MS: 210000, MARK_ROUTE_MS: 150000,
    aiAvailable: () => true, loadTeachingNotes: async () => [], keyEnsureReady: async () => true, markRefsReady: async () => {}, markDropReferred: rows => rows,
    _parseAIJson: raw => JSON.parse(raw), _mkStr: (v) => String(v || ''),
    _jsonEndIndex: s => { try { JSON.parse(s); return s.length; } catch (e) { return -1; } },
    window: {}
  };
  // The page's own ask names the subject, as the real one does through markSubjectRule.
  pm.markPrompt = (nums, total, carry) => 'pages ' + nums.join(',') + ' carry=' + carry + (pm.wsMeta.subject === 'english' ? ' [EN]' : '');
  const pics = [];
  pm.markPagePicture = async p => { pics.push(p.num); return { data: 'JPEG' + p.num, ink: pm.premarkInkSig(p.num) }; };
  pm.window.askGemini = async (prompt, cfg) => {
    calls.push({ prompt, cfg });
    return JSON.stringify({ questions: [{ question: 'Q on ' + prompt, continuation: false }] });
  };
  const ctxPM = vm.createContext(pm);
  vm.runInContext(PM_SRC + '\nthis._pm = { get state() { return _premark; } };', ctxPM, { filename: 'index.html' });
  const P = n => ({ num: n });
  pm.pages = [P(1), P(2), P(3), P(4), P(5)];
  pm.studentPages = () => pm.pages;
  let here = pm.pages[0];
  pm.visiblePage = () => here;
  const ink = (page, text) => pm.annotations.push({ id: 'a' + pm.annotations.length, page, type: 'text', text });
  const drain = async () => { for (let i = 0; i < 12; i++) { const t = timers.shift(); if (!t) break; await t.fn(); } };

  /* Reading page one and nothing passed yet: nothing is marked. */
  await pm.premarkTick();
  eq('nothing is marked while they are still on the first page', calls.length, 0);

  /* Scrolled to page 2, but no ink anywhere — a paper being read, not done. */
  here = pm.pages[1];
  await pm.premarkTick();
  eq('a paper being scrolled through and READ is not marked at all', calls.length, 0);

  /* They wrote on page 1 and moved to page 2: page 1, alone, is marked. */
  ink(1, 'evaporation');
  await pm.premarkTick();
  eq('the page they just left is marked when they stop on the next', calls.length, 1);
  ok('…ONE page, with nothing carried in from another', calls[0].prompt === 'pages 1 carry=', calls[0].prompt);
  ok('…through the same system prompt the run sends, ceiling and grounding included',
     calls[0].cfg.system === 'SYS[G]' && calls[0].cfg.json === true && calls[0].cfg.thinkingLevel === 'low');
  ok('…standing BEHIND everything else at the ChatGPT gate', calls[0].cfg.lane === 'bg');
  ok('…with the marking\'s own deadlines, and a slow answer never marking the engine down',
     calls[0].cfg.routeTimeoutMs === 150000 && calls[0].cfg.timeoutMs === 210000 && calls[0].cfg.keepOnTimeout === true);
  ok('…and its picture is the marking\'s own, rendered for it', pics.join() === '1');
  eq('…and NOTHING reaches the marking the student can see', pm.marking.items.length, 0);
  eq('…one page is kept', Object.keys(pm._pm.state.pages), ['1']);

  /* Stopping on page 2 again does not ask again. */
  await pm.premarkTick();
  eq('a page already marked ahead is not asked for twice', calls.length, 1);

  /* Jump to page 5: pages 2, 3 and 4 are each read ON THEIR OWN, one a stop. */
  here = pm.pages[4];
  ink(4, '12 cm');
  await pm.premarkTick();
  await drain();
  eq('pages passed in one jump are read one at a time, each as its own call', calls.length, 4);
  ok('…each with nothing carried in from the page before',
     calls.slice(1).map(c => c.prompt).join(' | ') === 'pages 2 carry= | pages 3 carry= | pages 4 carry=',
     calls.map(c => c.prompt).join(' | '));
  eq('…and every one of them is kept', Object.keys(pm._pm.state.pages).sort(), ['1', '2', '3', '4']);

  /* The run's view: any page, from anywhere. */
  const ctx = pm.premarkCtxSig();
  ok('the run finds the kept page wherever it reaches it from',
     [1, 2, 3, 4].every(n => pm.premarkPageReuse(n, ctx)) && pm.premarkPageReuse(5, ctx) === null);
  ok('…but never under a DIFFERENT prompt — a help level, a key or a note changed since',
     pm.premarkPageReuse(1, 'other') === null);
  pm.wsMeta.subject = 'english';
  ok('…nor under a different SUBJECT, which is in the page\'s own ask', pm.premarkPageReuse(2, ctx) === null);
  pm.wsMeta.subject = 'science';

  /* One more stroke on page 1 and its kept answer is no longer the answer —
     and, unlike the v1.62.0 chain, the pages after it are untouched. */
  ink(1, 'condensation');
  ok('a stroke added after the page was marked ahead throws THAT page away',
     pm.premarkPageReuse(1, ctx) === null);
  ok('…and ONLY that page: the pages after it are still good',
     [2, 3, 4].every(n => pm.premarkPageReuse(n, ctx)),
     'a stroke on page 2 used to throw away the kept answers for every page after it');

  /* Stopping again re-marks page 1 alone. */
  await pm.premarkTick();
  eq('the edited page is marked again on the next stop', calls.length, 5);
  ok('…alone', calls[4].prompt === 'pages 1 carry=');
  ok('…and its new answer replaces the stale one', !!pm.premarkPageReuse(1, ctx));

  /* A paper already marked, a run in flight, a hidden tab: nothing. */
  const before = calls.length;
  pm.annotations.push({ id: 'zz', page: 2, type: 'pen', points: [[1, 1]] });
  pm.marking.runAt = 1; await pm.premarkTick();
  pm.marking.runAt = null; pm.marking.running = true; await pm.premarkTick();
  pm.marking.running = false; pm.document.hidden = true; await pm.premarkTick();
  pm.document.hidden = false;
  eq('a marked paper, a run in progress and a hidden tab mark nothing ahead', calls.length, before);

  /* A new worksheet takes every kept answer with it. */
  pm.wsEpoch = 2;
  eq('a worksheet swapped takes its kept answers with it', pm.premarkPageReuse(2, ctx), null);
  eq('…and its own budget starts again', pm._pm.state.calls, 0);

  /* The bound. */
  pm._pm.state.calls = pm.PREMARK_MAX_CALLS;
  const b2 = calls.length;
  await pm.premarkTick();
  eq('PREMARK_MAX_CALLS bounds the re-marks one worksheet can buy', calls.length, b2);

  /* A failed read is a head start lost, never a fault on screen. */
  pm._pm.state.calls = 0;
  pm.window.askGemini = async () => { throw new Error('busy'); };
  let threw = false;
  try { await pm.premarkTick(); } catch (e) { threw = true; }
  ok('a read that FAILS stands down quietly and keeps nothing', !threw && pm._pm.state.busy === null);

  /* ✂️ A CUT-OFF REPLY is never kept — and is not bought again ahead. */
  pm.wsEpoch = 3;
  pm.annotations.length = 0;
  timers.length = 0;
  pm._parseAIJson = raw => { try { return JSON.parse(raw); } catch (e) { return JSON.parse(raw + ']}'); } };
  const cutCalls = [];
  pm.window.askGemini = async (prompt, cfg) => { cutCalls.push({ prompt, cfg }); return '{"questions":[{"question":"half","continuation":false}'; };
  here = pm.pages[1];
  ink(1, 'answer on page 1');
  await pm.premarkTick();
  eq('a page cut off ahead is asked for once', cutCalls.length, 1);
  ok('…with the budget that has room for the thinking as well as the reply',
     cutCalls[0].cfg.maxOutputTokens === pm.MARK_MAX_OUT && pm.MARK_MAX_OUT >= 16000);
  eq('…and is not kept, so the run reads it fresh', Object.keys(pm._pm.state.pages).length, 0);
  await pm.premarkTick();
  eq('…and is not bought AGAIN ahead while its ink is the same', cutCalls.length, 1);
  ink(1, 'and a correction');
  await pm.premarkTick();
  eq('…until the ink changes', cutCalls.length, 2);
  const rr = pm.markReadRows('{"questions":[{"question":"a"}');
  ok('markReadRows says a repaired reply was cut off', rr.complete === false && rr.rows.length === 1);
  ok('…and a whole one was not', pm.markReadRows('{"questions":[]} ').complete === true);

  /* ChatGPT marked down: no head start is bought on a backup engine. */
  pm.wsEpoch = 5;
  const downCalls = [];
  pm.window.askGemini = async (prompt) => { downCalls.push(prompt); return '{"questions":[]}'; };
  pm.window.aiLeadDown = () => true;
  await pm.premarkTick();
  eq('with the leading engine down, nothing is marked ahead', downCalls.length, 0);
  pm.window.aiLeadDown = () => false;
  await pm.premarkTick();
  eq('…and it starts again once it is back', downCalls.length, 1);
  ok('a worksheet buys at most a dozen head starts against the daily ChatGPT allowance', pm.PREMARK_MAX_CALLS <= 12);

  /* ⏱ "One request at a time" is waited out, never a ten-minute mark-down. */
  {
    const routes = between('async function aiAskRoutes(', 'window.aiEngines = function', 'the failover loop');
    ok('the server\'s one-call-at-a-time answer is waited out and asked again on the SAME engine',
       /AI_BUSY_RE\.test\([\s\S]{0,40}\)\) \{\s*\n\s*busyRetried\[engine\] = \(busyRetried\[engine\] \|\| 0\) \+ 1;[\s\S]{0,320}i--;\s*\n\s*continue;\s*\n\s*\}\s*\n\s*_aiRefused\(engine, opts, e\);/.test(routes),
       'marking the lead engine down for ten minutes sends every marking run in those minutes to the backup');
    ok('…a few times per engine, as long as the server says, and never after text has been handed over (v1.72.0)',
       /!emitted && \(busyRetried\[engine\] \|\| 0\) < AI_BUSY_TRIES/.test(routes) && /const AI_BUSY_TRIES = [2-5];/.test(routes) &&
       /e\.details && e\.details\.retryAfterMs/.test(routes));
  }

  /* Against index.html itself. */
  ok('the ONE marking call and the fingerprint are the same expression',
     (() => {
       const a = between('async function markBatchAsk(', 'function markSystemPrompt()', 'the batch call');
       const b = between('function markSystemPrompt()', 'function premarkHash(', 'the fingerprint');
       const sysA = (a.match(/system: ([\s\S]*?),\n/) || [])[1];
       const sysB = (b.match(/return ([\s\S]*?);\n/) || [])[1];
       return !!sysA && !!sysB && sysA.replace(/\s+/g, ' ') === sysB.replace(/\s+/g, ' ');
     })(), 'a fingerprint over a different prompt is a kept mark reused after the prompt changed');
  ok('marking ahead never touches what the student sees',
     !/renderMarking\(|marking\s*=|marking\.items\.push|markProgress\(|toast\(/.test(PM_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')));
  ok('…and it is started when the scrolling STOPS (never by the page being put back where it was left)',
     /\$\('viewerArea'\)\.addEventListener\('scroll', function \(\) \{ if \(!wsSpotPut\) premarkSoon\(\); \}, \{ passive: true \}\);/.test(html) &&
     /_premark\.timer = setTimeout\(premarkTick, PREMARK_IDLE_MS\);/.test(PM_SRC));
  ok('…and ONE door in and ONE door out for a kept page, shared with the run',
     /keep: function \(num, ink, rows\) \{ if \(!stale\(\)\) premarkPageKeep\(num, ink, ctx, rows\); \}/.test(html) &&
     /if \(fresh && asked && asked\.indexOf\(num\) >= 0\) return null;\n\s*var k = premarkPageReuse\(num, ctx\);\n\s*return k \? k\.rows : null;/.test(html));
}

/* =====================================================================
   🖼 THE PICTURE THE MARKING READS — rendered from the PDF, one canvas at a
   time, given back at once (v1.73.0)
   ===================================================================== */
section('🖼 The picture the marking reads');
{
  const PIC_SRC = between('/* =====================================================================\n   🖼 THE PICTURE THE MARKING READS',
                          '/* =====================================================================\n   ⛓ THE PAPER, PUT BACK TOGETHER', 'the marking picture');
  const canvases = [];
  const drawn = [];
  let failNext = 0;          // how many canvases in a row come back empty
  let renderGate = null;     // a promise every render waits on, to see the line
  let rendering = 0, maxRendering = 0;
  const pc = {
    console: { warn() {} }, Promise, Math, String, Object, Date, Error, setTimeout, clearTimeout,
    MARK_PAGE_PX: 1600, MARK_PAGE_PX_SMALL: 1100, MARK_PIC_MIN: 600, MARK_PIC_MS: 20000,
    _pdfDraws: 0, scanOn: () => false, pageTidy: () => {},          // what gives a page's decoded pictures back (needs pdf.js)
    annotations: [{ page: 1, type: 'pen' }],
    syncActiveTextEditValue: () => {},
    drawAnnsOnCtx: (ctx, kx, ky, anns, num) => drawn.push({ kx, ky, num }),
    premarkInkSig: num => 'ink' + num,
    ensurePageRaster: async () => {},
    compositeJpeg: () => 'S'.repeat(5000),
    document: {
      createElement: () => {
        const c = { width: 0, height: 0 };
        c.getContext = () => ({ fillRect() {}, fillStyle: '' });
        c.toDataURL = () => {
          if (failNext > 0) { failNext--; return 'data:,'; }
          return 'data:image/jpeg;base64,' + 'J'.repeat(4000);
        };
        canvases.push(c);
        return c;
      }
    }
  };
  vm.createContext(pc);
  vm.runInContext(PIC_SRC, pc, { filename: 'index.html' });
  const viewports = [];
  const page = (num, extra = {}) => ({
    num, baseW: 595, baseH: 842,
    page: {
      getViewport: ({ scale }) => { viewports.push(scale); return { width: 595 * scale, height: 842 * scale }; },
      render: () => ({ promise: (async () => {
        rendering++; maxRendering = Math.max(maxRendering, rendering);
        if (renderGate) await renderGate;
        if (extra.throws) { rendering--; throw new Error('render failed'); }
        rendering--;
      })() })
    },
    ...extra
  });

  const one = await pc.markPagePicture(page(1));
  ok('a page is rendered FROM THE PDF at the marking\'s own size, whatever the screen zoom',
     Math.abs(viewports[0] - 1600 / 842) < 1e-9, String(viewports[0]));
  ok('…with the ink drawn on at that size', drawn.length === 1 && Math.abs(drawn[0].kx - Math.floor(595 * 1600 / 842) / 595) < 1e-9);
  ok('…and the fingerprint of exactly that ink comes back with it', one && one.ink === 'ink1' && /^J+$/.test(one.data));
  ok('…and its canvas is given back at once', canvases.every(c => c.width === 0 && c.height === 0),
     'iOS budgets canvas memory for the whole tab — a run that keeps twenty of them is a page that comes back blank');

  failNext = 1;
  canvases.length = 0; viewports.length = 0;
  const small = await pc.markPagePicture(page(2));
  ok('a canvas that comes back EMPTY is never sent to be marked as a blank page — the smaller size is tried',
     small && /^J+$/.test(small.data) && Math.abs(viewports[1] - 1100 / 842) < 1e-9, JSON.stringify(viewports));
  failNext = 2;
  const road = await pc.markPagePicture(page(3));
  ok('…and the screen canvas is the last road, not the first', road && /^S+$/.test(road.data) && road.ink === 'ink3');
  pc.compositeJpeg = () => '';
  failNext = 2;
  eq('a page that will not draw any of three ways is null, for the run to report', await pc.markPagePicture(page(4)), null);
  pc.compositeJpeg = () => 'S'.repeat(5000);

  canvases.length = 0;
  const thrown = await pc.markPagePicture(page(5, { throws: true }));
  ok('a render that THROWS still gives its canvas back', canvases.length >= 1 && canvases.every(c => c.width === 0));
  ok('…and the page falls through to the screen road rather than sinking', thrown && /^S+$/.test(thrown.data));

  /* ONE AT A TIME: three pages asked for together are drawn one after another. */
  let open;
  renderGate = new Promise(r => { open = r; });
  rendering = 0; maxRendering = 0;
  const three = [pc.markPagePicture(page(6)), pc.markPagePicture(page(7)), pc.markPagePicture(page(8))];
  await new Promise(r => setTimeout(r, 5));
  eq('pictures asked for together are DRAWN one at a time', maxRendering, 1);
  open(); renderGate = null;
  const done3 = await Promise.all(three);
  ok('…and every one of them still arrives', done3.every(p => p && p.data));

  /* The on-screen raster in flight is waited for, not raced. */
  let screenDone = false;
  const busy = page(9, { renderTask: { promise: new Promise(r => setTimeout(() => { screenDone = true; r(); }, 5)) } });
  let sawScreen = null;
  const origRender = busy.page.render;
  busy.page.render = (...a) => { sawScreen = screenDone; return origRender(...a); };
  await pc.markPagePicture(busy);
  ok('a page whose screen raster is mid-render is drawn only after it', sawScreen === true);

  /* A render that NEVER settles (a suspended tab) is cancelled, and the line moves on. */
  pc.MARK_PIC_MS = 30;
  let cancelled = 0;
  const stuck = page(10);
  stuck.page.render = () => ({ promise: new Promise(() => {}), cancel: () => { cancelled++; } });
  const stuckPic = await pc.markPagePicture(stuck);
  ok('a render that never finishes is given up on and cancelled, and the screen road is tried',
     cancelled >= 1 && stuckPic && /^S+$/.test(stuckPic.data));
  const after = await pc.markPagePicture(page(11));
  ok('…and the page after it is drawn as normal — one stuck page is not every page stuck', after && /^J+$/.test(after.data));
  pc.MARK_PIC_MS = 20000;

  ok('the picture never comes off the screen canvas first',
     PIC_SRC.indexOf('markRenderPage(p, MARK_PAGE_PX)') < PIC_SRC.indexOf('ensurePageRaster(p)') &&
     /finally \{[\s\S]{0,200}if \(c\) \{ c\.width = 0; c\.height = 0; \}/.test(PIC_SRC));
  ok('the ink is drawn and fingerprinted in ONE tick, nothing awaited between',
     /syncActiveTextEditValue\(\);\n\s*drawAnnsOnCtx\(ctx, c\.width \/ p\.baseW, c\.height \/ p\.baseH, annotations, p\.num\);\n\s*var ink = premarkInkSig\(p\.num\);/.test(PIC_SRC));
  ok('compositeJpeg itself is untouched by any of this', !/MARK_PAGE_PX/.test(between('function compositeJpeg(p, maxDim, quality)', 'function bandDataUrl(', 'compositeJpeg')));
}

/* =====================================================================
   ⛓ THE PAPER, PUT BACK TOGETHER — markAssemble, markCarryBefore and
   markSettledTest, against the REAL `_markFoldRows`
   ===================================================================== */
section('⛓ The paper, put back together');
const _realConsole = S.console;
S.console = { warn() {}, info() {}, log() {}, error() {} };
{
  const Q = (number, question, extra = {}) => ({ number, question, answer: 'A' + number, studentAnswer: 'x', verdict: 'wrong', marks: '0/1', ...extra });
  const C = (question, extra = {}) => ({ continuation: true, question, answer: 'whole answer', studentAnswer: 'y', verdict: 'correct', ...extra });
  const nums = items => items.map(it => it.number || ('(' + it.question + ')'));

  let items = S.markAssemble([1, 2, 3], { 3: { rows: [Q('5', 'five')] }, 1: { rows: [Q('1', 'one'), Q('2', 'two')] } }, {}, undefined, {});
  eq('pages that land out of order are put back in PAPER order', nums(items), ['1', '2', '5']);
  eq('…each question carrying its own page', items.map(it => it.page), [1, 1, 3]);

  items = S.markAssemble([1, 2], { 1: { rows: [Q('1', 'one'), Q('2', 'The first half')] }, 2: { rows: [C('the second half.'), Q('3', 'three')] } }, {}, undefined, {});
  eq('a question over the page break is JOINED, not filed twice', nums(items), ['1', '2', '3']);
  ok('…with both halves of its wording and the answer of the half that saw all of it',
     items[1].question === 'The first half the second half.' && items[1].answer === 'whole answer' && items[1].endPage === 2);
  ok('…and the verdict of the half that was written on', items[1].verdict === 'correct');

  items = S.markAssemble([1, 2], { 2: { rows: [C('the tail'), Q('3', 'three')] } }, {}, undefined, {});
  eq('a continuation whose page before has NOT landed yet is held back, neither shown nor filed', nums(items), ['3']);
  items = S.markAssemble([1, 2], { 2: { rows: [C('the tail'), Q('3', 'three')] } }, {}, undefined, { lost: { 1: 1 } });
  eq('…but stands as its own question when that page could not be read', nums(items), ['(the tail)', '3']);
  items = S.markAssemble([1, 2], { 2: { rows: [C('the tail'), Q('3', 'three')] } }, {}, undefined, { final: true });
  eq('…and when the run is over', nums(items), ['(the tail)', '3']);
  items = S.markAssemble([1, 2], { 1: { rows: [] }, 2: { rows: [C('the tail'), Q('3', 'three')] } }, {}, undefined, {});
  eq('a continuation after a page with NO questions (a cover) stands as its own', nums(items), ['(the tail)', '3']);
  items = S.markAssemble([2], { 2: { rows: [C('starts mid-question')] } }, {}, undefined, {});
  eq('…and so does one on the first page of the paper', nums(items), ['(starts mid-question)']);

  /* A RE-READ of page 2 when its question was already joined onto page 1's. */
  const keptQ = Object.assign(S._markNewItem(Q('2', 'The first half the second half.'), [1]), { endPage: 2 });
  const kept = { 1: [S._markNewItem(Q('1', 'one'), [1]), keptQ] };
  items = S.markAssemble([1, 2], { 2: { rows: [C('the second half.'), Q('3', 'three')] } }, kept, undefined, {});
  eq('a re-read page whose first question was ALREADY joined is not joined twice', nums(items), ['1', '2', '3']);
  ok('…so the question\'s wording is not doubled', items[1].question === 'The first half the second half.', items[1].question);
  items[0].question = 'changed';
  ok('…and the questions kept from before are COPIES — assembling never edits the paper in place',
     kept[1][0].question === 'one');
  items = S.markAssemble([1, 2, 3], { 2: { rows: [Q('4', 'four')] } }, { 1: [S._markNewItem(Q('1', 'one'), [1])], 3: [S._markNewItem(Q('9', 'nine'), [3])] }, undefined, {});
  eq('kept pages and re-read pages are woven back in paper order', nums(items), ['1', '4', '9']);

  /* 🪞 The same question twice — what v1.72.0's page-before picture did. */
  items = S.markAssemble([1, 2], { 1: { rows: [Q('1', 'one'), Q('2', 'How many apples did Ali buy in all?')] },
                                   2: { rows: [Q('2', 'How many apples did Ali buy in all?'), Q('3', 'three')] } }, {}, undefined, {});
  eq('a question the next page lists AGAIN is on the paper once', nums(items), ['1', '2', '3']);
  items = S.markAssemble([1, 3], { 1: { rows: [Q('1', 'Find the area of the rectangle shown below.')] },
                                   3: { rows: [Q('1', 'A train leaves the station at 9 am. When does it arrive?')] } }, {}, undefined, {});
  eq('…but Booklet B restarting at Q1 with different wording is two questions', nums(items), ['1', '1']);
  items = S.markAssemble([4, 9], { 4: { rows: [Q('5', 'Find the value of x in the figure.')] },
                                   9: { rows: [Q('5', 'Find the value of x in the figure.')] } }, {}, undefined, {});
  eq('…and the same wording pages apart is two questions', nums(items).length, 2);
  const twin = S.markDedupe([
    { number: '2', question: 'How many apples did Ali buy in all?', page: 1, marked: false },
    { number: '2', question: 'How many apples did Ali buy in all?', page: 2, marked: true, verdict: 'correct', studentAnswer: '24', marks: '2/2' }]);
  ok('a twin\'s marking is kept when the first copy had none', twin.length === 1 && twin[0].verdict === 'correct' && twin[0].studentAnswer === '24');
  ok('markAssemble always returns the paper through markDedupe', /return markFromSheet\(markDedupe\(out\), !!how\.final\);/.test(html.slice(html.indexOf('function markAssemble('), html.indexOf('function markCarryBefore('))));
  ok('a saved paper is cleaned of v1.72.0\'s twins when it is opened', /function applyMarkingBody\(m\) \{[\s\S]{0,200}markDedupe\(m\.items\)/.test(html) && /applyMarkingBody\(body\.marking\);/.test(html));

  /* The carry a page that starts mid-question is asked again under. */
  const got2 = { 1: { rows: [Q('1', 'one'), Q('2', 'The first half')] } };
  eq('the carry is the question the page before ENDED on', S.markCarryBefore([1, 2], 2, got2, {}, undefined), 'The first half');
  eq('…nothing on the first page', S.markCarryBefore([1, 2], 1, got2, {}, undefined), '');
  eq('…nothing after a page with no questions', S.markCarryBefore([1, 2], 2, { 1: { rows: [] } }, {}, undefined), '');
  eq('…and it is cut to the size the run has always carried',
     S.markCarryBefore([1, 2], 2, { 1: { rows: [Q('1', 'w'.repeat(500))] } }, {}, undefined).length, 300);

  /* Which marked questions are FINISHED, for the book. */
  const settled = S.markSettledTest([1, 2, 3], { 3: 1 });
  ok('a question is finished once the page AFTER it has landed', settled({ page: 2 }) === true);
  ok('…not before', settled({ page: 1 }) === false);
  ok('…and one on the last page of the paper always is', settled({ page: 3 }) === true);
  ok('…and one that runs over a break is measured from its LAST page', S.markSettledTest([1, 2, 3], { 2: 1 })({ page: 1, endPage: 2 }) === false);
  ok('…and a question on no page of this paper never is', settled({ page: 7 }) === false);

  eq('pages are named the way a person says them',
     [S.markPageList([3]), S.markPageList([3, 4]), S.markPageList([3, 4, 7])], ['3', '3 and 4', '3, 4 and 7']);
}

/* =====================================================================
   ⚡ EVERY PAGE AT ONCE — markReadPaper, driven with fake pages, fake
   pictures and a fake model
   ===================================================================== */
section('⚡ Every page at once');
{
  const tick = () => new Promise(r => setImmediate(r));
  const settle = async (n = 30) => { for (let i = 0; i < n; i++) await tick(); };
  const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
  const P = n => ({ num: n });
  const whole = (num, extra = []) => ({ rows: [{ number: String(num), question: 'Q' + num }].concat(extra), complete: true });

  /* ① Three in the air, never more, and the next starts the moment one lands. */
  {
    const waits = {};
    const reads = [];
    let inFlight = 0, most = 0;
    const lands = [];
    const run = S.markReadPaper({
      order: [1, 2, 3, 4, 5, 6], targets: [1, 2, 3, 4, 5, 6].map(P),
      parallel: 3, tries: 3, retryWait: 1, stitchMax: 2,
      stale: () => false, wait: async () => {},
      picture: async p => ({ data: 'P' + p.num, ink: 'i' + p.num }),
      read: (pic, num, carry, t) => {
        reads.push(num); inFlight++; most = Math.max(most, inFlight);
        waits[num] = deferred();
        return waits[num].promise.then(v => { inFlight--; return v; });
      },
      onLand: (got, lost, num) => lands.push(num)
    });
    await settle();
    eq('three pages are read at the same moment', reads, [1, 2, 3]);
    waits[2].resolve(whole(2));
    await settle();
    eq('…and the next one starts as soon as ANY of them lands', reads, [1, 2, 3, 4]);
    [1, 3, 4].forEach(n => waits[n].resolve(whole(n)));
    await settle();
    [5, 6].forEach(n => waits[n].resolve(whole(n)));
    const res = await run;
    eq('…never more than three in the air', most, 3);
    eq('every page lands, in whatever order it was ready', lands.slice().sort(), [1, 2, 3, 4, 5, 6]);
    ok('…and the first to land was page 2, which was quickest', lands[0] === 2);
    eq('…with nothing lost', Object.keys(res.lost), []);
  }

  /* ② Tries, the cut-off reply, the page that never comes back, the picture that will not draw. */
  {
    const tries = {};
    const waited = [];
    const kept = [];
    const states = {};
    const script = {
      1: ['ok'],
      2: ['throw', 'throw', 'ok'],
      3: ['cut', 'cut', 'cut'],
      4: ['throw', 'throw', 'throw'],
      6: ['cut', 'ok']
    };
    const res = await S.markReadPaper({
      order: [1, 2, 3, 4, 5, 6], targets: [1, 2, 3, 4, 5, 6].map(P),
      parallel: 2, tries: 3, retryWait: 100, stitchMax: 2,
      stale: () => false, wait: async ms => { waited.push(ms); },
      picture: async p => (p.num === 5 ? null : { data: 'P' + p.num, ink: 'ink' + p.num }),
      read: async (pic, num, carry, t) => {
        (tries[num] = tries[num] || []).push(t);
        const step = script[num][t - 1];
        if (step === 'throw') throw new Error('route refused');
        if (step === 'cut') return { rows: [{ number: String(num), question: 'half of ' + num }], complete: false };
        return whole(num);
      },
      keep: (num, ink, rows) => kept.push(num + ':' + ink),
      onPage: (num, s) => { (states[num] = states[num] || []).push(s); }
    });
    eq('a page that fails twice is read a THIRD time, and lands', tries[2], [1, 2, 3]);
    ok('…after a short wait that grows', waited.includes(100) && waited.includes(200));
    ok('…and the strip says it is being read again', states[2].includes('retry') && states[2].at(-1) === 'done');
    ok('a page cut off every time is SHOWN, as the best it gave', res.got[3] && res.got[3].complete === false && res.state[3] === 'cut');
    ok('…and never kept for the next press of Mark', !kept.some(k => k.startsWith('3:')));
    ok('a page cut off once and whole the second time is whole', res.got[6] && res.got[6].complete === true && tries[6].length === 2);
    ok('a page that never comes back at all is UNREAD — a state, not a toast', !res.got[4] && res.lost[4] === 1 && res.state[4] === 'unread');
    eq('…after exactly MARK_TRIES reads', tries[4], [1, 2, 3]);
    ok('a page whose picture will not draw is unread without a single call', res.lost[5] === 1 && !tries[5]);
    ok('a whole page is kept, with the fingerprint of the ink its picture carried', kept.includes('1:ink1') && kept.includes('2:ink2'));
    ok('…and a one-shot page lands first time with no wait', tries[1].length === 1);
  }

  /* ③ ⏩ A page kept ahead costs no picture and no call. */
  {
    const pics = [], reads = [];
    const res = await S.markReadPaper({
      order: [1, 2], targets: [P(1), P(2)], parallel: 2, tries: 3, retryWait: 1, stitchMax: 2,
      stale: () => false, wait: async () => {},
      reuse: num => (num === 1 ? [{ number: '1', question: 'kept' }] : null),
      picture: async p => { pics.push(p.num); return { data: 'P', ink: 'i' }; },
      read: async (pic, num) => { reads.push(num); return whole(num); }
    });
    ok('a page kept ahead is folded straight in', res.state[1] === 'ahead' && res.got[1].rows[0].question === 'kept');
    ok('…with no picture taken and no call made for it', pics.join() === '2' && reads.join() === '2');
  }

  /* ④ ⛓ THE STITCH: the page that starts mid-question waits for the page before, then is asked again with it in hand. */
  {
    const gate = deferred();
    const reads = [];
    const states = [];
    let carryAsked = null;
    const pending = S.markReadPaper({
      order: [1, 2, 3], targets: [P(1), P(2), P(3)], parallel: 3, tries: 2, retryWait: 1, stitchMax: 4,
      stale: () => false, wait: async () => {},
      picture: async p => ({ data: 'P' + p.num, ink: 'i' }),
      read: async (pic, num, carry) => {
        reads.push(num + (carry ? '+' + carry : ''));
        if (num === 1) { await gate.promise; return whole(1, [{ number: '2', question: 'The first half' }]); }
        if (num === 2 && !carry) return { rows: [{ continuation: true, question: 'tail' }, { number: '3', question: 'Q3' }], complete: true };
        if (num === 2 && carry) return { rows: [{ continuation: true, question: 'tail, read whole' }, { number: '3', question: 'Q3' }], complete: true };
        return whole(num);
      },
      carry: (num, got) => { carryAsked = { num, had: Object.keys(got).sort() }; return 'The first half'; },
      onPage: (num, s) => states.push(num + s)
    });
    await settle();
    ok('…nothing is joined while the page before is still being read',
       !reads.includes('2+The first half') && !states.includes('2done'), reads.join(' | '));
    gate.resolve();
    const res = await pending;
    ok('the page before is still being read when the continuation comes back — so it WAITS',
       reads.indexOf('2+The first half') > reads.indexOf('1') && states.indexOf('2stitch') > states.indexOf('1done'),
       reads.join(' | ') + ' // ' + states.join(' '));
    ok('…and is asked again only once the page before has LANDED',
       carryAsked && carryAsked.num === 2 && carryAsked.had.includes('1'));
    ok('…with the question that page ended on carried in', reads.includes('2+The first half'));
    ok('…and lands with the rows that saw the whole question', res.got[2].rows[0].question === 'tail, read whole' && res.got[2].stitched === true);
    ok('…and landing means FINISHED: page 2 lands only after its stitch',
       states.indexOf('2done') > states.indexOf('2stitch'));
  }

  /* ⑤ The stitch is bounded, and a stitch that fails keeps what the page said on its own. */
  {
    const reads = [];
    const res = await S.markReadPaper({
      order: [1, 2, 3], targets: [P(1), P(2), P(3)], parallel: 1, tries: 1, retryWait: 1, stitchMax: 1,
      stale: () => false, wait: async () => {},
      picture: async p => ({ data: 'P', ink: 'i' }),
      read: async (pic, num, carry) => {
        reads.push(num + (carry ? '+' : ''));
        if (carry && num === 2) throw new Error('could not join');
        if (num > 1) return { rows: [{ continuation: true, question: 'tail ' + num }], complete: true };
        return whole(num);
      },
      carry: () => 'before'
    });
    eq('MARK_STITCH_MAX bounds the pages asked again', reads.filter(r => r.endsWith('+')).length, 1);
    ok('…and a stitch that FAILED keeps what the page said on its own, rather than losing it',
       res.got[2] && res.got[2].rows[0].question === 'tail 2' && res.state[2] === 'done');
  }

  /* ⑥ A run that goes stale stops, lets go, and never hangs. */
  {
    let staleNow = false;
    const first = deferred();
    const reads = [];
    const lands = [];
    const run = S.markReadPaper({
      order: [1, 2, 3, 4], targets: [1, 2, 3, 4].map(P), parallel: 2, tries: 2, retryWait: 1, stitchMax: 2,
      stale: () => staleNow, wait: async () => {},
      picture: async p => ({ data: 'P', ink: 'i' }),
      read: async (pic, num, carry) => {
        reads.push(num + (carry ? '+' : ''));
        if (num === 1) return first.promise;
        return { rows: [{ continuation: true, question: 'tail' }], complete: true };
      },
      carry: () => 'before',
      onLand: (got, lost, num) => lands.push(num)
    });
    await settle();
    staleNow = true;
    first.resolve(whole(1));
    const res = await Promise.race([run.then(() => 'finished'), new Promise(r => setTimeout(() => r('HUNG'), 300))]);
    eq('a run that went stale finishes rather than waiting for ever', res, 'finished');
    ok('…lands nothing once it is stale', !lands.includes(1) && !lands.includes(2));
    ok('…and starts no page it had not started', !reads.includes(3) && !reads.includes(4));
  }

  /* ⑦ The deadline stops new tries — not the reads in flight. */
  {
    const tries = [];
    const res = await S.markReadPaper({
      order: [1], targets: [P(1)], parallel: 1, tries: 3, retryWait: 1, stitchMax: 0,
      deadline: Date.now() - 1, stale: () => false, wait: async () => {},
      picture: async p => ({ data: 'P', ink: 'i' }),
      read: async (pic, num, carry, t) => { tries.push(t); throw new Error('every engine refused'); }
    });
    eq('past the run\'s deadline a failing page is not tried again', tries, [1]);
    ok('…and is named unread rather than left spinning', res.lost[1] === 1);
  }

  /* ⑧ 📕 The book's line: one pass at a time, one waiting, nothing when stale. */
  {
    const passes = [];
    const gates = [];
    const filedTotal = [];
    let staleNow = false;
    const fake = vm.createContext({
      console: { warn() {} }, Promise,
      fileMistakes: opts => { passes.push(opts); const d = deferred(); gates.push(d); return d.promise; }
    });
    vm.runInContext(between('function markFileBehind(filer, stale, settled, add) {', 'function markPageList(', 'the filing line'), fake);
    const filer = { line: Promise.resolve(), queued: false };
    const settledFn = () => true;
    fake.markFileBehind(filer, () => staleNow, settledFn, r => filedTotal.push(r.filed));
    fake.markFileBehind(filer, () => staleNow, settledFn, r => filedTotal.push(r.filed));
    await settle();
    eq('pages landing together start ONE pass', passes.length, 1);
    ok('…a marked-only, quiet one, told which questions are finished',
       passes[0].marked === true && passes[0].quiet === true && passes[0].settled === settledFn);
    fake.markFileBehind(filer, () => staleNow, settledFn, r => filedTotal.push(r.filed));
    fake.markFileBehind(filer, () => staleNow, settledFn, r => filedTotal.push(r.filed));
    await settle();
    eq('…pages landing while it runs queue exactly ONE more, never a second in flight', passes.length, 1);
    gates[0].resolve({ filed: 2, wentPast: 0 });
    await settle();
    eq('…which starts when the first has finished', passes.length, 2);
    gates[1].reject(new Error('quota'));
    await settle();
    let threw = false;
    try { await filer.line; } catch (e) { threw = true; }
    ok('a pass that FAILS never breaks the line or the marking', !threw);
    eq('…and the counts come back to the run', filedTotal, [2]);
    staleNow = true;
    fake.markFileBehind(filer, () => staleNow, settledFn, () => {});
    await settle();
    eq('a run that went stale files nothing more', passes.length, 2);
  }
}

/* =====================================================================
   🧯 THE EDGES — a cut page, a lone tail, a re-read's reach, a keep or a
   carry that throws, and a picture that never finishes drawing
   ===================================================================== */
section('🧯 The edges of the marking run');
{
  const Q = (number, question, extra = {}) => ({ number, question, answer: 'A' + number, studentAnswer: 'x', verdict: 'wrong', marks: '0/1', ...extra });
  const C = (question, extra = {}) => ({ continuation: true, question, answer: 'whole', studentAnswer: 'y', verdict: 'correct', ...extra });
  let items = S.markAssemble([1, 2], { 1: { rows: [Q('3', 'three')], complete: false }, 2: { rows: [C('the tail of five'), Q('6', 'six')] } }, {}, undefined, {});
  eq('a continuation after a page that was CUT OFF is never joined onto whatever question that reply stopped at',
     items.map(it => it.number || '(' + it.question + ')'), ['3', '(the tail of five)', '6']);
  ok('…so question 3 keeps its own answer and verdict', items[0].answer === 'A3' && items[0].verdict === 'wrong');
  ok('…and the lone tail is TAGGED, so a later re-read can join it back', items[1].cont === true && !items[2].cont);
  eq('…and the stitch is never asked under the cut page\'s last question',
     S.markCarryBefore([1, 2], 2, { 1: { rows: [Q('3', 'three')], complete: false } }, {}, undefined), '');

  const span = [{ page: 1, endPage: 2 }, { page: 2 }, { page: 3 }, { page: 4, cont: true }, { page: 5, endPage: 7 }];
  eq('a re-read of a page takes in the whole question that runs off it', S.markWidenPages([1], span, [1, 2, 3, 4, 5, 6, 7]), [1, 2]);
  eq('…and the whole question that runs ONTO it', S.markWidenPages([2], span, [1, 2, 3, 4, 5, 6, 7]), [1, 2]);
  eq('…and the page after it whose first question is a lone tail', S.markWidenPages([3], span, [1, 2, 3, 4, 5, 6, 7]), [3, 4]);
  eq('…and every page of a question three pages long', S.markWidenPages([6], span, [1, 2, 3, 4, 5, 6, 7]), [5, 6, 7]);
  eq('…and nothing else', S.markWidenPages([4], span, [1, 2, 3, 4, 5, 6, 7]), [4]);
  eq('…measured over the student\'s pages, so a hidden key page between is stepped over',
     S.markWidenPages([2], [{ page: 2, endPage: 4 }], [1, 2, 4]), [2, 4]);

  /* A keep or a carry that throws never costs a page that was read. */
  const res = await S.markReadPaper({
    order: [1, 2], targets: [{ num: 1 }, { num: 2 }], parallel: 1, tries: 2, retryWait: 1, stitchMax: 2,
    stale: () => false, wait: async () => {},
    picture: async p => ({ data: 'P', ink: 'i' }),
    read: async (pic, num) => ({ rows: num === 2 ? [{ continuation: true, question: 'tail' }] : [{ number: '1', question: 'one' }], complete: true }),
    keep: () => { throw new Error('cache full'); },
    carry: () => { throw new Error('assembly broke'); }
  });
  ok('a keep that THROWS never turns a page that was read into an unread one', res.got[1] && !res.lost[1]);
  ok('…nor does a carry that throws', res.got[2] && !res.lost[2] && res.state[2] === 'done');
}

S.console = _realConsole;

/* =====================================================================
   ⏱ THE ROUTES — one ChatGPT call starts at a time, and a SLOW answer is
   not a refusal (v1.73.0)
   ===================================================================== */
section('⏱ One ChatGPT call starts at a time, and slow is not down');
{
  const GATE_SRC = between('const AI_SERVER_GAP_MS = 1700;', 'async function _aiServerAsk(', 'the ChatGPT gate');
  let clock = 1000;
  const timers = [];
  const g = {
    Date: { now: () => clock }, Promise, Error,
    setTimeout: (fn, ms) => { timers.push({ fn, at: clock + ms }); return timers.length; }
  };
  vm.createContext(g);
  vm.runInContext(GATE_SRC.replace(/^const /gm, 'var '), g);
  const advance = async ms => {
    clock += ms;
    for (let guard = 0; guard < 20; guard++) {
      const due = timers.filter(t => t.at <= clock && !t.fired);
      if (!due.length) break;
      due.forEach(t => { t.fired = true; t.fn(); });
    }
    for (let i = 0; i < 10; i++) await Promise.resolve();
  };
  const order = [];
  g.aiServerTurn('askOpenAi', 'fg').then(() => order.push('a@' + clock));
  g.aiServerTurn('askOpenAi', 'fg').then(() => order.push('b@' + clock));
  g.aiServerTurn('askOpenAi', 'fg').then(() => order.push('c@' + clock));
  await advance(0);
  eq('the first call goes at once', order, ['a@1000']);
  await advance(1700);
  eq('…the next a gap later, before the server can answer "one request at a time"', order, ['a@1000', 'b@2700']);
  await advance(1700);
  eq('…and the next a gap after that', order.length, 3);

  /* The background lane. */
  const lanes = [];
  g.aiServerTurn('askOpenAi', 'bg').then(() => lanes.push('rebuild'));
  g.aiServerTurn('askOpenAi', 'fg').then(() => lanes.push('page'));
  await advance(1700);
  eq('a foreground call waiting goes before a background one queued earlier', lanes, ['page']);
  await advance(1700);
  eq('…and the background call goes when nobody is waiting', lanes, ['page', 'rebuild']);

  /* Kimi has its own gate. */
  const kimi = [];
  g.aiServerTurn('askOpenAi', 'fg').then(() => kimi.push('openai'));
  g.aiServerTurn('askKimi', 'fg').then(() => kimi.push('kimi'));
  await advance(0);
  eq('each callable has its OWN gate — the server counts each one separately', kimi, ['kimi']);
  await advance(1700);

  /* A cancelled call leaves the queue. */
  const ac = new AbortController();
  let rejected = false;
  g.aiServerTurn('askOpenAi', 'fg', ac.signal).catch(() => { rejected = true; });
  const after = [];
  g.aiServerTurn('askOpenAi', 'fg').then(() => after.push('next'));
  ac.abort();
  await advance(1700);
  ok('a call cancelled while it waits is rejected and leaves its turn to the next', rejected && after.join() === 'next');

  ok('every server route waits its turn BEFORE the callable is made',
     /await aiServerTurn\(name, opts\.lane, opts\.signal\);\n\s*aiThrowIfAborted\(opts\.signal\);\n\s*const call = _aiCallable\(/.test(html));
  ok('…and the lane is never sent to the server',
     !/lane/.test(between('const res = await call(Object.assign({', '}, extra || {}));', 'the server payload')));

  /* ⏱ Slow is not down — until it is slow again and again. */
  const R_SRC = between('const AI_SLOW_RE = ', '\nasync function aiAskRoutes(', 'the refusal rule');
  const down = [];
  let now = 1000000;
  const r = { _aiWhy: {}, AI_TASK_MODEL: { light: 'luna' }, _aiMarkDown: (e, why, ms) => down.push(e + (ms ? '@' + ms : '')),
              String, Error, Date: { now: () => now } };
  vm.createContext(r);
  vm.runInContext(R_SRC.replace(/^const /gm, 'var '), r);
  const timeout = () => Object.assign(new Error('This check took too long. Please try again.'), { name: 'TimeoutError' });
  r._aiRefused('openai', { keepOnTimeout: true }, timeout());
  r._aiRefused('openai', { keepOnTimeout: true }, new Error('ChatGPT response was incomplete.'));
  r._aiRefused('openai', { keepOnTimeout: true }, new Error('One request at a time — give it a couple of seconds.'));
  eq('a marking route that is SLOW once, cut short or told to wait is not marked down', down, []);
  ok('…but what it said is kept for the engine panel', /request at a time/.test(r._aiWhy.openai));
  now += 4 * 60 * 1000;
  r._aiRefused('openai', { keepOnTimeout: true }, Object.assign(new Error('deadline-exceeded'), { code: 'functions/deadline-exceeded' }));
  eq('…but a SECOND timeout inside the window rests it — for minutes, not the ten a refusal costs',
     down, ['openai@' + r.AI_SLOW_REST_MS]);
  ok('…and the rest is short', r.AI_SLOW_REST_MS > 0 && r.AI_SLOW_REST_MS < 10 * 60 * 1000 && r.AI_SLOW_STRIKES === 2);
  down.length = 0;
  r._aiRefused('gemini', { keepOnTimeout: true }, timeout());
  now += 6 * 60 * 1000;
  r._aiRefused('gemini', { keepOnTimeout: true }, timeout());
  eq('two timeouts FURTHER apart than the window are two slow pages, not a hanging engine', down, []);
  r._aiRefused('openai', { keepOnTimeout: true }, new Error('ChatGPT API error 429: You exceeded your current quota'));
  eq('a REAL refusal on the same call is marked down as it always was', down, ['openai']);
  r._aiRefused('kimi', {}, timeout());
  eq('a HINT that times out once is not marked down either — a timeout is slow, not refused (v1.72.0)', down, ['openai']);
  r._aiRefused('kimi', {}, new Error('ChatGPT response was incomplete.'));
  eq('…but a hint is let off ONLY for a timeout: an incomplete reply still marks it down', down, ['openai', 'kimi']);
  r._aiRefused('kimi', {}, timeout());
  eq('…and a hint\'s second timeout inside the window rests the engine too', down, ['openai', 'kimi', 'kimi@' + r.AI_SLOW_REST_MS]);
  down.length = 0;
  r._aiRefused('openai', { keepOnTimeout: true }, Object.assign(new Error('ChatGPT API error 429: busy, please try again.'), { code: 'upstream_busy' }));
  r._aiRefused('openai', {}, new Error('ChatGPT API error 429: Rate limit reached for gpt-6.1-sol on tokens per min. Please try again in 1.2s.'));
  eq('🚦 "slow down" rests an engine for seconds, by either door', down, ['openai@' + r.AI_RUSH_REST_MS, 'openai@' + r.AI_RUSH_REST_MS]);
  ok('…and seconds is what it is', r.AI_RUSH_REST_MS <= 30000);
  eq('…while money, the day\'s allowance and anything else are refusals as before',
     ['ChatGPT API error 429: the account is out of credit (quota).', 'ChatGPT API error 429: You exceeded your current quota', 'ChatGPT API error 429: Rate limit reached on requests per day (RPD)', 'ChatGPT API error 500', 'busy, please try again'].map(m => r.aiRushed(new Error(m))),
     [false, false, false, false, false]);
  down.length = 0; down.push('openai', 'kimi', 'kimi@' + r.AI_SLOW_REST_MS);
  r._aiRefused('openai', { task: 'light' }, new Error('model refused'));
  eq('…and the light model\'s refusal rule is untouched', down, ['openai', 'kimi', 'kimi@' + r.AI_SLOW_REST_MS]);

  ok('the marking call asks for its own deadlines and keeps the engine on a timeout',
     /timeoutMs: MARK_CALL_MS, routeTimeoutMs: MARK_ROUTE_MS, keepOnTimeout: true,/.test(between('async function markBatchAsk(', 'function markSystemPrompt()', 'the batch call')));
  ok('…long enough for a page at high thinking, and inside the server\'s own 180 s',
     (() => { const m = /var MARK_ROUTE_MS = (\d+);/.exec(html); return !!m && +m[1] >= 120000 && +m[1] < 180000; })());
}

/* =====================================================================
   ⚡ THE RUN ITSELF — runMarking end to end, with a fake model
   ===================================================================== */
section('⚡ The run, end to end');
{
  const RUN_SRC = between('/* =====================================================================\n   ⏩ MARKING AHEAD', 'function markTally() {', 'the marking machinery');
  const toasts = [], progress = [], filings = [], usage = [], owed = [];
  let renders = 0;
  const askLog = [];
  const R = {
    scanOn: () => false,
    console: { warn() {}, info() {} }, JSON, Math, Date, Promise, Array, String, Object, Number,
    setTimeout, clearTimeout, setImmediate,
    document: { hidden: false },
    wsEpoch: 1, wsMeta: { subject: 'english', level: 'P3', guidance: 'full' }, docName: 'P3 English',
    annotations: [{ page: 1, type: 'pen' }, { page: 3, type: 'text', text: 'raining' }],
    marking: { items: [], runAt: null, running: false }, _markFiling: false, _markRun: 0,
    MARK_SYS: 'SYS', markBlankRule: () => '', aiGrounding: () => '', keyRuleBlock: () => '', tutorMethodRule: () => '',
    markSyllabusBlock: () => '', markKeyFirstRule: () => '', markConceptBlock: () => '', markLoLevel: () => '', markPrompt: (nums, total, carry) => 'page ' + nums.join(',') + (carry ? ' carry=' + carry : ''),
    MARK_PARALLEL: 3, markParallel: () => 3, MARK_LEAD_MS: 0, renderMarkingSoon: () => { renders++; }, MARK_TRIES: 3, MARK_ROUTE_MS: 150000, MARK_CALL_MS: 210000, MARK_RUN_MS: 360000,
    MARK_RETRY_WAIT_MS: 1, MARK_STITCH_MAX: 6, MARK_PAGE_PX: 1600, MARK_PAGE_PX_SMALL: 1100, MARK_PIC_MIN: 600,
    HINT_RUNGS: [1, 2, 3, 4], guidanceDepth: () => 4,
    StudyAdventure: undefined,
    toast: (m) => toasts.push(m), aiAvailable: () => true, commitActiveTextEdit: () => {}, openBuddy: () => {},
    renderMarking: () => { renders++; }, renderMarkPagesOnly: () => {},
    markProgress: (d, t, text) => progress.push(text), aiEngineName: () => 'Chung GPT',
    aiFailText: e => e.message,
    aiWithDeadline: fn => fn(), loadTeachingNotes: async () => [], keyEnsureReady: async () => true, markRefsReady: async () => {}, markDropReferred: rows => rows,
    paperLevelEnsure: async () => '', loSheetSync: () => null, paperOfAnother: () => '',
    _markFields: S._markFields, markUnsure: S.markUnsure, MARK_SHEET_WORDS: S.MARK_SHEET_WORDS,
    usageNote: (k) => usage.push(k), usageAdd: () => {}, usageFlush: () => {}, keyWasCarry: () => {}, keyMovedShow: () => {},
    markTally: () => ({ correct: 0, partial: 0, wrong: 0, blank: 0 }), markMarkTally: () => ({ has: false }),
    setDirty: () => {}, scheduleRaster: () => {},
    $: () => ({ classList: { add() {}, remove() {} }, style: {} }),
    _parseAIJson: S._parseAIJson, _jsonEndIndex: S._jsonEndIndex, _mkStr: S._mkStr, _markFoldRows: S._markFoldRows,
    fileMistakes: async opts => { filings.push(opts); return { filed: 1, wentPast: 0 }; },
    markNumKey: S.markNumKey, markNumClean: S.markNumClean, markCarriesOn: S.markCarriesOn,
    markSheetNow: () => ({ docId: 'd', runAt: R.marking.runAt, items: R.marking.items.slice() }), mistOwe: s => { owed.push(s); }, mistOwedSoon: () => {},
    window: {}
  };
  const pages = [1, 2, 3, 4].map(n => ({ num: n }));
  R.pages = pages;
  R.studentPages = () => pages;
  let script = {};
  R.window.askGemini = async (prompt, cfg) => {
    askLog.push({ prompt, cfg });
    const num = +/page (\d+)/.exec(prompt)[1];
    const step = (script[num] || ['ok']).shift() || 'ok';
    if (step === 'throw') throw new Error('route refused');
    return JSON.stringify({ questions: [{ number: String(num * 10), question: 'Question on page ' + num, answer: 'a',
      studentAnswer: num === 2 ? '' : 'x', verdict: num === 2 ? '' : 'wrong', marks: '0/2', page: 1 }] });
  };
  vm.createContext(R);
  vm.runInContext(RUN_SRC, R, { filename: 'index.html' });
  R.markPagePicture = async p => ({ data: 'P' + p.num, ink: R.premarkInkSig(p.num) });
  R.markWait = async () => {};

  /* A paper where page 3 never comes back. */
  script = { 3: ['throw', 'throw', 'throw'] };
  await R.runMarking({ type: 'click' });
  eq('a click hands its event in and is a FULL run', askLog.filter(a => !/carry=/.test(a.prompt)).length, 6);
  ok('…every page asked for on its own', askLog.every(a => a.cfg.images.length === 1));
  ok('…every try at a stubborn page thinks at low, as marking does since v1.128.0',
     askLog.filter(a => /page 3/.test(a.prompt)).map(a => a.cfg.thinkingLevel).join() === 'low,low,low');
  eq('the paper comes back in paper order, without the page that could not be read',
     R.marking.items.map(it => it.page), [1, 2, 4]);
  eq('…and that page is NAMED on the marking, to be read again', R.marking.unread, [3]);
  ok('…and said once, with where to go', toasts.some(t => /Page 3 could not be read/.test(t) && /Read it again/.test(t)), toasts.join(' | '));
  ok('the run is over and the marks are published', R.marking.running === false && !!R.marking.runAt);

  /* ⚡ EACH QUESTION AS IT IS WRITTEN (v1.106.0): the same paper, answered
     whole and answered a few letters at a time, must end up with exactly the
     same marks — and the early look must never be filed, kept or counted. */
  {
    const was = { marking: R.marking, pages: R._premark.pages, missed: R._premark.missed, usage: usage.slice(), filings: filings.slice(), owed: owed.slice(), toasts: toasts.slice(), asks: askLog.length };
    const plainAsk = R.window.askGemini, reset = () => { R._premark.pages = {}; R._premark.missed = {}; R.marking = { items: [], runAt: null, running: false }; R._markFiling = false; };
    const row = (n, extra) => Object.assign({ continuation: false, number: String(n), question: 'Q' + n + ' {with a brace} "and a quote" \\ [', answer: 'a}', studentAnswer: 'x', verdict: n % 3 ? 'correct' : 'wrong', marks: (n % 3 ? 2 : 0) + '/2', page: 1 }, extra);
    const paper = { 1: [row(1), row(2), row(3)], 2: [row(4), row(5)], 3: [row(5, { continuation: true, question: 'the rest of five', answer: 'whole five', verdict: 'wrong', marks: '0/2' }), row(6)], 4: [row(7), row(8), row(9)] };
    const seen = [], early = { filed: 0 };
    const run = async stream => {
      reset(); filings.length = 0; seen.length = 0;
      R.window.askGemini = async (prompt, cfg) => {
        const num = +/page (\d+)/.exec(prompt)[1], text = JSON.stringify({ questions: paper[num] });
        if (stream && cfg.onPartial) for (let i = 7; i < text.length; i += 7) { cfg.onPartial(text.slice(0, i)); await null; }
        return text;
      };
      R.fileMistakes = async opts => { filings.push(opts); if (opts.settled && R.marking.items.some(it => opts.settled(it) && it.page === 2 && it.number === '5' && it.answer !== 'whole five')) early.filed++; return { filed: 0, wentPast: 0 }; };
      R.renderMarkingSoon = () => { seen.push(R.marking.items.map(it => it.question === 'the rest of five' ? '99' : it.number).join(',')); };
      await R.runMarking({ type: 'click' });
      return JSON.stringify(R.marking.items);
    };
    const whole = await run(false), quiet = seen.length, streamed = await run(true);
    eq('a paper answered as it is written ends with exactly the marks of one answered whole', streamed, whole);
    ok('…and a run with nothing streamed shows nothing early', quiet === 0);
    ok('…its first question was on screen before any page was finished', seen.length > 4 && seen[0].split(',').length === 1, seen.slice(0, 4).join(' | '));
    ok('…never a question that begins half-way, while the page before is still being written', seen.every(x => !/99/.test(x)), seen.join(' | '));
    ok('…in paper order all the way', seen.every(x => { const n = x.split(',').map(Number); return n.every((v, i) => !i || v > n[i - 1]); }));
    eq('…and an unfinished question is never filed in the mistake book', early.filed, 0);
    R.window.askGemini = plainAsk; reset();
    R.fileMistakes = async opts => { filings.push(opts); return { filed: 1, wentPast: 0 }; };
    R.marking = was.marking; R._premark.pages = was.pages; R._premark.missed = was.missed;
    usage.splice(0, usage.length, ...was.usage); filings.splice(0, filings.length, ...was.filings); owed.splice(0, owed.length, ...was.owed); toasts.splice(0, toasts.length, ...was.toasts);
  }
  {
    const got = []; const feed = R.markRowFeed(rows => got.push(rows.length));
    const text = ' ```json\n{"questions": [{"a":"]}{[","o":[{"x":1}]}, {"b":"\\"}"}, {"c":1}]}';
    for (let i = 1; i <= text.length; i++) feed(text.slice(0, i));
    eq('questions are read out of the reply one at a time, whatever is inside them', got, [1, 2, 3]);
    feed('{"questions":[{"z":1}'); eq('…and a second engine\'s reply is read from its own beginning', got, [1, 2, 3, 1]);
    const bad = []; const f2 = R.markRowFeed(rows => bad.push(rows.length)); f2('{"questions":[{"a":1},{a:2},{"b":3}');
    ok('…one it cannot read ends the early look and raises nothing', bad.length <= 1);
  }
  ok('the book was filed behind the reading, and once more at the end over the whole paper',
     filings.some(f => f.marked === true && typeof f.settled === 'function') && filings.at(-1).marked === undefined);
  ok('…from the marking as it stood when the marks landed, written down as owed first', filings.at(-1).sheet === owed.at(-1) && owed.at(-1).items.length === R.marking.items.length);
  eq('a full run is counted once', usage, ['mark']);
  ok('the progress says how many pages are being read at a time', progress.some(t => /your 4 pages, 3 at a time/.test(t)), progress.join(' | '));

  /* ↻ Read it again: page 3 only; every other question stays as it is. */
  askLog.length = 0; toasts.length = 0; usage.length = 0;
  const p1 = R.marking.items[0];
  await R.runMarking({ only: [3], fresh: true });
  eq('↻ Read it again reads ONLY the pages it names', askLog.map(a => a.prompt), ['page 3']);
  eq('…and puts that page back in its place in the paper', R.marking.items.map(it => it.page), [1, 2, 3, 4]);
  ok('…leaving every other question exactly as it was', R.marking.items[0].question === p1.question && R.marking.items[0] !== p1);
  eq('…and nothing is unread any more', R.marking.unread, []);
  eq('…and a repair is not counted as a second sitting', usage, []);
  ok('…and says nothing when it worked', !toasts.some(t => /could not be read/.test(t)));

  /* ✅ Mark it again with nothing changed: nothing is asked for again. */
  askLog.length = 0;
  await R.runMarking({ type: 'click' });
  eq('✅ Mark it again with no ink changed reads NOTHING again — every page was kept', askLog.length, 0);
  eq('…and the paper is the same paper', R.marking.items.map(it => it.page), [1, 2, 3, 4]);

  /* …one answer fixed on page 4: only page 4 is read. */
  R.annotations.push({ page: 4, type: 'text', text: 'fixed' });
  askLog.length = 0;
  await R.runMarking({ type: 'click' });
  eq('fix one answer and ✅ Mark it again reads only the page that changed', askLog.map(a => a.prompt), ['page 4']);

  /* Tapping a page reads it afresh even though nothing changed. */
  askLog.length = 0;
  await R.runMarking({ only: [2], fresh: true });
  eq('tapping a page in the strip reads it AFRESH even when nothing on it changed', askLog.map(a => a.prompt), ['page 2']);

  /* A paper whose second page starts mid-question. */
  askLog.length = 0;
  R.wsEpoch = 2;
  R.window.askGemini = async (prompt, cfg) => {
    askLog.push({ prompt, cfg });
    const num = +/page (\d+)/.exec(prompt)[1];
    if (num === 2) {
      return JSON.stringify({ questions: [
        { continuation: true, question: /carry=/.test(prompt) ? 'the rest, seen whole' : 'the rest', answer: 'B', studentAnswer: 'B', verdict: 'correct', marks: '2/2' },
        { number: '7', question: 'Question seven', answer: 'c', studentAnswer: '', verdict: '', marks: '0/1' }] });
    }
    return JSON.stringify({ questions: [{ number: String(num * 10), question: 'Question on page ' + num, answer: 'a', studentAnswer: 'x', verdict: 'wrong', marks: '0/2' }] });
  };
  await R.runMarking({ type: 'click' });
  ok('a page that starts mid-question is asked again with the question before it in hand',
     askLog.some(a => a.prompt === 'page 2 carry=Question on page 1'), askLog.map(a => a.prompt).join(' | '));
  const joined = R.marking.items.find(it => it.number === '10');
  ok('…and the two halves are ONE question on the paper, judged by the half that saw it whole',
     joined && joined.endPage === 2 && /the rest, seen whole/.test(joined.question) && joined.verdict === 'correct',
     JSON.stringify(joined));
  eq('…with nothing filed twice', R.marking.items.map(it => it.number), ['10', '7', '30', '40']);

  /* ↻ RE-READS READ WHOLE QUESTIONS (the review's cases). Q2 starts on page 1
     and is answered on page 2. */
  const spanModel = (failing) => async (prompt, cfg) => {
    askLog.push({ prompt, cfg });
    const num = +/page (\d+)/.exec(prompt)[1];
    if (failing[num] === 'throw') throw new Error('route refused');
    if (failing[num] === 'cut') return '{"questions":[{"number":"' + num + '9","question":"half a page","answer":"z","studentAnswer":"q","verdict":"wrong","marks":"0/1"}';
    if (num === 1) return JSON.stringify({ questions: [
      { number: '1', question: 'One.', answer: 'a', studentAnswer: 'a', verdict: 'correct', marks: '1/1' },
      { number: '2', question: 'Two starts here', answer: '', studentAnswer: '', verdict: '', marks: '0/2' }] });
    if (num === 2) return JSON.stringify({ questions: [
      { continuation: true, question: /carry=/.test(prompt) ? 'and ends here.' : 'ends here.', answer: 'B', studentAnswer: 'B', verdict: 'correct', marks: '2/2' },
      { number: '3', question: 'Three.', answer: 'c', studentAnswer: 'x', verdict: 'wrong', marks: '0/1' }] });
    return JSON.stringify({ questions: [{ number: String(num * 10), question: 'Q' + num, answer: 'a', studentAnswer: 'x', verdict: 'wrong', marks: '0/1' }] });
  };
  const cards = () => R.marking.items.map(it => (it.number || '·') + '@' + it.page + (it.endPage && it.endPage !== it.page ? '-' + it.endPage : '') + (it.cont ? '(tail)' : ''));

  R.wsEpoch = 3; toasts.length = 0; R.marking = { items: [], runAt: null, running: false };   // another paper, as loadPdf leaves it
  R.window.askGemini = spanModel({ 1: 'throw' });
  await R.runMarking({ type: 'click' });
  eq('page 1 unread: the tail of its last question stands alone on page 2, tagged as a tail',
     cards(), ['·@2(tail)', '3@2', '30@3', '40@4']);
  R.window.askGemini = spanModel({});
  askLog.length = 0;
  await R.runMarking({ only: [1], fresh: true });
  ok('↻ Read page 1 again also reads page 2, whose first question is the rest of page 1\'s last',
     askLog.some(a => /^page 2/.test(a.prompt)), askLog.map(a => a.prompt).join(' | '));
  eq('…and the two halves are ONE question again, with no blank half and no orphan tail',
     cards(), ['1@1', '2@1-2', '3@2', '30@3', '40@4']);
  ok('…judged by the half that was answered', R.marking.items[1].verdict === 'correct' && R.marking.items[1].studentAnswer === 'B');

  askLog.length = 0;
  await R.runMarking({ only: [1], fresh: true });
  ok('tapping page 1 reads page 2 too, because question 2 runs onto it', askLog.some(a => /^page 2/.test(a.prompt)));
  eq('…so question 2 keeps its answer instead of reading "Not attempted"', cards(), ['1@1', '2@1-2', '3@2', '30@3', '40@4']);
  ok('…and its verdict', R.marking.items[1].verdict === 'correct');
  ok('…and page 1, which was ASKED for, is read afresh while page 2 comes from what was kept',
     askLog.filter(a => /^page 1$/.test(a.prompt)).length === 1 && !askLog.some(a => a.prompt === 'page 2'),
     askLog.map(a => a.prompt).join(' | '));

  askLog.length = 0;
  await R.runMarking({ only: [2], fresh: true });
  ok('tapping page 2 reads page 1 too, so the question is joined afresh rather than left as it was',
     askLog.some(a => /^page 2/.test(a.prompt)) && cards().join() === '1@1,2@1-2,3@2,30@3,40@4', cards().join());

  /* A failed re-read keeps the marks the page had. */
  const beforeFail = cards().join();
  R.window.askGemini = spanModel({ 4: 'throw' });
  toasts.length = 0;
  await R.runMarking({ only: [4], fresh: true });
  eq('a re-read that FAILS keeps the questions the page already had', cards().join(), beforeFail);
  eq('…and does not call a marked page unread', R.marking.unread, []);
  ok('…and says the earlier marks are kept', toasts.some(t => /could not be read again/.test(t) && /already had are kept/.test(t)), toasts.join(' | '));
  R.window.askGemini = spanModel({ 4: 'cut' });
  await R.runMarking({ only: [4], fresh: true });
  eq('…and a re-read that comes back CUT OFF keeps them too', cards().join(), beforeFail);

  /* 🔁 / ✅ REMARK ALL, OR MARK WHAT IS LEFT (v1.75.0). Page 1 has Q1
     answered and Q2 blank; page 3 has Q4 blank. The student answers Q2 and
     Q4 and chooses ✅ Mark remaining questions. */
  {
    R.wsEpoch = 4; toasts.length = 0; usage.length = 0;
    let phase = 'first';
    const Qr = (number, question, verdict, sa) => ({ number, question, answer: 'k', studentAnswer: sa == null ? (verdict ? 'x' : '') : sa,
      verdict: verdict || '', marks: verdict === 'correct' ? '1/1' : '0/1' });
    R.window.askGemini = async (prompt, cfg) => {
      askLog.push({ prompt, cfg });
      const num = +/page (\d+)/.exec(prompt)[1];
      const later = phase !== 'first';
      const rows = {
        1: [Qr('1', 'One, page one.', later ? 'wrong' : 'correct'), Qr('2', 'Two, page one.', later ? 'correct' : '')],
        2: [Qr('3', 'Three, page two.', later ? 'correct' : 'wrong')],
        3: [Qr('4', 'Four, page three.', later ? 'correct' : '')],
        4: [Qr('5', 'Five, page four.', 'correct')]
      }[num];
      return JSON.stringify({ questions: rows });
    };
    const vd = () => R.marking.items.map(it => it.number + ':' + (it.marked ? it.verdict : 'blank'));
    await R.runMarking({ type: 'click' });
    eq('the first sitting marks what was answered and leaves the blanks blank', vd(), ['1:correct', '2:blank', '3:wrong', '4:blank', '5:correct']);

    eq('markRemainingPages: the pages with a blank on them, in paper order',
       R.markRemainingPages(R.marking.items, [], [1, 2, 3, 4]), [1, 3]);
    eq('…plus a page that could not be read and a page with no question on it',
       R.markRemainingPages(R.marking.items.filter(it => it.page !== 4), [2], [1, 2, 3, 4, 5]), [1, 2, 3, 4, 5]);
    eq('…and every page a blank question runs over',
       R.markRemainingPages([{ page: 1, marked: true }, { page: 2, endPage: 3, marked: false }, { page: 4, marked: true }], [], [1, 2, 3, 4]), [2, 3]);
    eq('…and nothing when every question is marked',
       R.markRemainingPages([{ page: 1, marked: true }, { page: 2, marked: true }], [], [1, 2]), []);

    /* The student writes the two missing answers. */
    R.annotations.push({ page: 1, type: 'text', text: 'two' }, { page: 3, type: 'text', text: 'four' });
    phase = 'second'; askLog.length = 0; usage.length = 0; toasts.length = 0;
    await R.runMarking({ mode: 'remaining' });
    eq('✅ Mark remaining reads ONLY the pages that still had something to mark', askLog.map(a => a.prompt).sort(), ['page 1', 'page 3']);
    eq('…marks the questions that were blank, and keeps every earlier mark exactly as it was',
       vd(), ['1:correct', '2:correct', '3:wrong', '4:correct', '5:correct']);
    ok('…even Q1, on a page that WAS read again and came back with another verdict',
       R.marking.items[0].verdict === 'correct' && R.marking.items[0].marks === '1/1');
    eq('…and it counts as a sitting, for the new questions', usage, ['mark']);
    ok('…and says how many more were marked, and that the rest are kept',
       toasts.some(t => /2 more questions marked/.test(t) && /earlier marks are kept/.test(t)), toasts.join(' | '));
    eq('markNewlyMarked names only what was not marked before',
       R.markNewlyMarked(R.marking.items, [{ number: '1', question: 'One, page one.', page: 1, marked: true }]).map(it => it.number), ['2', '3', '4', '5']);

    /* Nothing left: nothing is asked. */
    askLog.length = 0; toasts.length = 0;
    await R.runMarking({ mode: 'remaining' });
    eq('✅ Mark remaining on a fully marked paper asks for NOTHING', askLog.length, 0);
    ok('…and says so, pointing at 🔁 Remark all', toasts.some(t => /already marked/.test(t) && /Remark all/.test(t)), toasts.join(' | '));

    /* 🔁 Remark all: every page, fresh, the earlier marks gone. */
    askLog.length = 0; usage.length = 0;
    await R.runMarking({ mode: 'all' });
    eq('🔁 Remark all reads EVERY page again, even with no ink changed', askLog.map(a => a.prompt).sort(), ['page 1', 'page 2', 'page 3', 'page 4']);
    eq('…and the earlier marks are thrown away for the new reading', vd(), ['1:wrong', '2:correct', '3:correct', '4:correct', '5:correct']);
    eq('…and counted as a full sitting', usage, ['mark']);

    /* A kept mark never depends on the model listing the question again. */
    const kept = R.markKeepMarked([{ number: '2', question: 'Two, page one.', page: 1, marked: true, verdict: 'wrong' }],
      [{ number: '1', question: 'One, page one.', page: 1, marked: true, verdict: 'wrong' },
       { number: '2', question: 'Two, page one.', page: 1, marked: true, verdict: 'correct' },
       { number: '6', question: 'Six, page two.', page: 2, marked: true, verdict: 'partial' }]);
    eq('markKeepMarked puts back a marked question the reading left out, in paper order, and keeps the old verdict',
       kept.map(it => it.number + ':' + it.verdict), ['1:wrong', '2:correct', '6:partial']);
    ok('…a copy, never the earlier object itself', kept[0] !== undefined && Object.isFrozen(kept[0]) === false);
    ok('…the same number on the same page is the same question even when the wording came back different',
       R.markKeepSameQ({ number: 'Q7', question: 'Ali has 5 apples.', page: 3 }, { number: 'q7', question: 'Ali had five apples', page: 3 }) &&
       !R.markKeepSameQ({ number: '7', question: 'x', page: 3 }, { number: '7', question: 'x', page: 9 }));
  }

  /* 📝 TREAT BLANKS AS WRONG — EXAM CONDITIONS (v1.77.0). A pass over the
     finished items, reversible, and a blank counted wrong is still "left". */
  {
    const items = [
      { number: '1', question: 'One.', page: 1, marked: true, verdict: 'correct', studentAnswer: '4', marks: '1/1' },
      { number: '2', question: 'Two.', page: 2, marked: false, verdict: '', studentAnswer: '', marks: '0/2', answer: '7' }
    ];
    const on = R.markApplyBlanks(items, true);
    eq('📝 ticked: a blank comes out marked wrong, 0 of what was printed', on.map(it => it.number + ':' + (it.marked ? it.verdict : 'blank') + ':' + it.marks),
       ['1:correct:1/1', '2:wrong:0/2']);
    ok('…flagged so it can be put back, and the answer is kept', on[1].blankWrong === true && on[1].answer === '7' && /exam conditions/.test(on[1].feedback));
    ok('…the answered question is the very same object', on[0] === items[0]);
    ok('…and the items handed in are not changed', items[1].marked === false && !items[1].blankWrong);
    const off = R.markApplyBlanks(on, false);
    eq('📝 unticked: it is a plain blank again', off.map(it => it.number + ':' + (it.marked ? it.verdict : 'blank') + ':' + it.marks), ['1:correct:1/1', '2:blank:0/2']);
    ok('…with no flag, no answer of theirs and no feedback', !('blankWrong' in off[1]) && off[1].studentAnswer === '' && off[1].feedback === '');
    eq('📝 applying it twice changes nothing more', R.markApplyBlanks(on, true), on);
    eq('📝 a blank counted wrong is still a page ✅ Mark remaining reads', R.markRemainingPages(on, [], [1, 2]), [2]);
    eq('📝 …and is not one of the kept marks', R.markKeepMarked([], on).map(it => it.number), ['1']);
    eq('📝 …so it is counted as new when it is marked for real', R.markNewlyMarked([{ number: '2', question: 'Two.', page: 2, marked: true, verdict: 'correct' }], on).length, 1);

    R.wsEpoch = 77;
    R.marking.items = [];
    ok('📝 a worksheet starts unticked', R.markBlanksWrongOn() === false);
    R.marking.items = on;
    ok('📝 …and opens ticked when its saved marks were made that way', R.markBlanksWrongOn() === true);
    R.markBlanksWrongSet(false);
    ok('📝 unticking puts the marks on screen back at once', R.markBlanksWrongOn() === false && R.marking.items[1].marked === false);
    R.markBlanksWrongSet(true);
    ok('📝 ticking again counts it wrong again', R.marking.items[1].marked === true && R.marking.items[1].verdict === 'wrong');
    R.wsEpoch = 78;
    R.marking.items = [];
    ok('📝 another worksheet does not inherit the box', R.markBlanksWrongOn() === false);
    // 🔒 Round 7: a marker that answered a blank all the same does not get past the help level.
    const deep = R.guidanceDepth; R.guidanceDepth = () => 3;
    const held = R.markHoldBlanks([{ marked: true, verdict: 'wrong', answer: '8' }, { marked: false, answer: '7', explanation: 'It is 7.' }, { marked: true, blankWrong: true, answer: '9', explanation: 'x' }, { marked: false, answer: '', explanation: 'Look at the units.' }]);
    ok('🔒 a blank has no answer and no working below the top level, in exam conditions too', held[1].answer === '' && !/7/.test(held[1].explanation) && held[2].answer === '' && held[2].explanation !== 'x');
    ok('…what was answered keeps its answer, and a place to start stays', held[0].answer === '8' && held[3].explanation === 'Look at the units.');
    R.guidanceDepth = deep; ok('…and “Full answers” still gives them', R.markHoldBlanks([{ marked: false, answer: '7' }])[0].answer === '7');
    ok('📝 the run applies it after every assembly', (RUN_SRC.match(/markApplyBlanks\(markHoldBlanks\(marking\.items\), markBlanksWrongOn\(\)\)/g) || []).length === 3);
    ok('📝 the checkbox is in the marking foot and on the choice card',
       (html.match(/appendChild\(markBlanksToggleNode\(\)\)/g) || []).length === 2 && /Treat blanks as wrong \(exam conditions\)/.test(html));
  }

  /* 🛟 A run that ends badly, or is saved half-way, never costs a mark; and the teacher's totals. */
  {
    const totals = {}; const keepAsk = R.window.askGemini, keepAdd = R.usageAdd, keepTally = [R.markTally, R.markMarkTally];
    R.usageAdd = (k, n) => { totals[k] = (totals[k] || 0) + n; };
    R.markTally = () => { const c = { correct: 0, partial: 0, wrong: 0, blank: 0 }; R.marking.items.forEach(it => { if (!it.marked) c.blank++; else c[it.verdict]++; }); return c; };
    R.markMarkTally = () => { const t = { awarded: 0, attempted: 0, has: true }; R.marking.items.forEach(it => { const [a, b] = it.marks.split('/').map(Number); if (it.marked) { t.awarded += a; t.attempted += b; } }); return t; };
    const Q = (n, v) => ({ number: String(n), question: 'Question ' + n + ' here.', answer: 'k', studentAnswer: v ? 'x' : '', verdict: v, marks: v === 'correct' ? '2/2' : '0/2' });
    let verdicts = { 1: 'correct', 2: 'wrong', 3: 'correct', 4: '' }, bad = {};
    R.window.askGemini = async prompt => { const n = +/page (\d+)/.exec(prompt)[1]; if (bad[n] === 'throw') throw new Error('offline'); const s = JSON.stringify({ questions: [Q(n, verdicts[n])] }); return bad[n] === 'cut' ? s.slice(0, -2) : s; };
    const vd = m => (m || R.marking).items.map(it => it.number + ':' + (it.marked ? it.verdict : 'blank'));
    const fresh = () => { R.wsEpoch++; R._premark.pages = {}; R._premark.missed = {}; R.marking = { items: [], runAt: null, running: false }; for (const k in totals) delete totals[k]; toasts.length = 0; usage.length = 0; };

    fresh(); await R.runMarking({ type: 'click' });
    const had = JSON.stringify(R.marking.items), at = R.marking.runAt;
    eq('a full run counts its questions and its marks', totals, { questions: 4, correct: 2, partial: 0, wrong: 1, blank: 1, awarded: 4, total: 6 });
    bad = { 1: 'throw', 2: 'throw', 3: 'throw', 4: 'throw' }; usage.length = 0;
    await R.runMarking({ mode: 'all' });
    ok('🔁 Remark all with nothing readable puts every mark back', JSON.stringify(R.marking.items) === had && R.marking.runAt === at && !R.marking.unread.length, vd().join());
    ok('…says so, and is not a sitting', toasts.some(t => /already had are kept/.test(t)) && !usage.length, toasts.join(' | '));
    bad = { 2: 'throw', 3: 'cut' }; verdicts = { 1: 'wrong', 2: 'correct', 3: 'wrong', 4: 'correct' };
    await R.runMarking({ mode: 'all' });
    eq('…and where only some pages fail, those keep their old marks and the rest are new', vd(), ['1:wrong', '2:wrong', '3:correct', '4:correct']);
    const notes = R.loadTeachingNotes; R.loadTeachingNotes = async () => { throw new Error('Teaching notes took too long to load.'); };
    const was = JSON.stringify(R.marking.items); toasts.length = 0;
    await R.runMarking({ mode: 'all' });
    ok('a run that fails before it reads anything leaves the marks alone', JSON.stringify(R.marking.items) === was && R.marking.running === false && toasts.some(t => /marks you had are kept/.test(t)));
    R.loadTeachingNotes = notes; bad = {};

    /* Half-way through a first run: what a save would write. */
    fresh(); verdicts = { 1: 'correct', 2: 'wrong', 3: 'correct', 4: 'wrong' };
    const mid = []; const file = R.fileMistakes, plain = R.window.askGemini;
    let let4 = null; const held = new Promise(r => { let4 = r; });
    R.window.askGemini = async (p, cfg) => { const n = +/page (\d+)/.exec(p)[1]; if (n === 4) { cfg.onPartial && cfg.onPartial(JSON.stringify({ questions: [Q(4, 'wrong')] }).slice(0, -1)); await held; } return plain(p); };
    const going = R.runMarking({ type: 'click' });
    for (let i = 0; i < 400 && !(R.marking.safe && R.marking.safe.items.length === 3); i++) await new Promise(r => setTimeout(r, 2));
    ok('⚡ the screen already shows the question still being written', R.marking.items.length === 4, vd().join());
    eq('🛟 …the save does not', vd(R.marking.safe), ['1:correct', '2:wrong', '3:correct']);
    eq('…it names the page nobody has marked', R.marking.safe.unread, [4]);
    eq('…and has no finishing time', R.marking.safe.runAt, null);
    const half = JSON.parse(JSON.stringify(R.marking.safe));
    let4(); await going;
    ok('…and the finished paper carries nothing of it', !('safe' in R.marking) && R.marking.items.length === 4 && !!R.marking.runAt);
    /* Opened again after the page was closed there. */
    fresh(); R.window.askGemini = plain; R.marking = Object.assign({ running: false }, half);
    await R.runMarking({ only: [4], fresh: true });
    eq('▶ carrying on reads only what was left', vd(), ['1:correct', '2:wrong', '3:correct', '4:wrong']);
    eq('…and counts the whole paper, which was never counted', totals, { questions: 4, correct: 2, partial: 0, wrong: 2, blank: 0, awarded: 4, total: 8 });

    /* ✅ Mark remaining: the marks go into the totals with the questions. */
    fresh(); verdicts = { 1: 'correct', 2: 'wrong', 3: '', 4: '' }; await R.runMarking({ type: 'click' });
    for (const k in totals) delete totals[k];
    verdicts = { 1: 'correct', 2: 'wrong', 3: 'correct', 4: 'wrong' }; R._premark.pages = {}; await R.runMarking({ mode: 'remaining' });
    eq('✅ Mark remaining adds the marks as well as the questions', totals, { questions: 0, correct: 1, partial: 0, wrong: 1, blank: -2, awarded: 2, total: 4 });   // its 4 questions were counted the first time, 2 of them blank

    /* 📝 the box survives 🔁 Remark all, which starts from no marks at all. */
    fresh(); verdicts = { 1: 'correct', 2: 'wrong', 3: '', 4: '' }; await R.runMarking({ type: 'click' });
    R.wsEpoch++; R.marking.items = R.markApplyBlanks(R.marking.items, true);   // as opened again: ticked only by its marks
    ok('📝 the box is ticked', R.markBlanksWrongOn());
    await R.runMarking({ mode: 'all' });
    ok('📝 …and still is after 🔁 Remark all, with the blanks counted', R.markBlanksWrongOn() && vd().join() === '1:correct,2:wrong,3:wrong,4:wrong', vd().join());
    R.wsEpoch++; R.marking = { items: [], runAt: null, running: false }; R.markBlanksFrom({ blanksWrong: true });
    ok('📝 …and is read back from the save', R.markBlanksWrongOn()); R.wsEpoch++; R.markBlanksFrom({}); ok('📝 …an old save says nothing', !R.markBlanksWrongOn());

    /* Another paper's mistake book still saving is not this paper's wait. */
    fresh(); R._markFiling = R.wsEpoch - 1; await R.runMarking({ type: 'click' });
    ok('a paper is marked while the last one\'s mistake book is still saving', R.marking.items.length === 4);
    toasts.length = 0; R._markFiling = R.wsEpoch; const n0 = R._markRun; await R.runMarking({ type: 'click' });
    ok('…but not while its OWN is', R._markRun === n0 && toasts.some(t => /mistake book is still saving/.test(t))); R._markFiling = false;
    R.window.askGemini = keepAsk; R.usageAdd = keepAdd; [R.markTally, R.markMarkTally] = keepTally; R.fileMistakes = file;
  }
  ok('the pages that could not be read are saved with the worksheet, and read back',
     /marking: markForSave\(\),/.test(html) && /unread: m\.unread \|\| \[\]/.test(html) &&
     /unread: markUnreadFrom\(m\)/.test(html));
  ok('six pages at once is for the streamed route only, and the callable keeps its three',
     (() => { const src = between('function markParallel() {', '\nvar MARK_TRIES', 'the page count');
       const n = on => new Function('window', 'MARK_PARALLEL', 'MARK_PARALLEL_FAST', src + '; return markParallel();')(on === null ? {} : { askStreamReady: () => on }, 3, 6);
       return n(true) === 6 && n(false) === 3 && n(null) === 3; })());
  ok('MARK_PARALLEL is a handful, not the whole centre\'s ChatGPT instances',
     (() => { const m = /var MARK_PARALLEL = (\d+);/.exec(html); return !!m && +m[1] >= 2 && +m[1] <= 4; })());
}

/* =====================================================================
   📄 THE PAGE STRIP — against index.html itself
   ===================================================================== */
section('📄 The page strip');
{
  const STRIP = between('var MARK_PAGE_STATES = {', 'function renderMarking() {', 'the page strip');
  ok('every state has a mark as well as a colour', ['queued', 'reading', 'retry', 'stitch', 'done', 'ahead', 'cut', 'unread']
     .every(s => new RegExp('\\b' + s + ':\\s*\\{ mark: ').test(STRIP)));
  ok('a chip is the PDF\'s own page number, with its state spoken', /b\.title = 'Page ' \+ s\.num \+ ' — ' \+ meta\.word;/.test(STRIP) &&
     /b\.setAttribute\('aria-label', b\.title\);/.test(STRIP));
  ok('tapping a chip reads that page afresh', /markReadPagesAgain\(\[s\.num\]\)/.test(STRIP) &&
     /runMarking\(\{ only: nums\.slice\(\), fresh: true \}\);/.test(STRIP));
  ok('…and the chips are dead while a run is going', /b\.disabled = !!marking\.running;/.test(STRIP));
  ok('a page that could not be read gets a card above the score, with ↻ on it',
     /markReadPagesAgain\(lost\)/.test(STRIP) && /var unreadCard = markUnreadNode\(\);\n\s*if \(unreadCard\) sum\.appendChild\(unreadCard\);/.test(html));
  ok('the strip is redrawn on its own while pages change state', /function renderMarkPagesOnly\(\)/.test(STRIP) &&
     /old\.parentNode\.replaceChild\(node, old\);/.test(STRIP));
  ok('the strip only lists the student\'s pages, never the answer key', /studentPages\(\)\.forEach\(function \(p\) \{\n\s*var s = live\[p\.num\];/.test(STRIP));
  ok('the reading chip stops breathing for a student who asked for less motion',
     /@media \(prefers-reduced-motion: reduce\) \{ \.markPage\.mp-reading \{ animation: none; \} \}/.test(html));
}

/* =====================================================================
   🔑 KEY-FIRST MARKING and 🎯 CONCEPT TAGS (v1.76.0)

   The tags come back inside the marking call that already runs — so the
   one thing this section must catch is a tag that quietly cost a call of
   its own, or one that lands on a correct answer or a blank.
   ===================================================================== */
section('🔑 Key-first marking and 🎯 concept tags');
{

  const req = createRequire(import.meta.url);
  const CT = req('../concept-tags.js');
  S.ConceptTags = CT;
  const keepKey = S.wsKey;
  const keepMeta = S.wsMeta;
  S.wsMeta = { level: 'P5', subject: 'math', guidance: 'answer' };

  /* The item carries the tag, through the ONE door. */
  S.wsKey = { rows: [] };
  let it = S._markNewItem({ number: '4', question: 'q', answer: '12', studentAnswer: '-12', verdict: 'wrong',
                            marks: '0/2', tag: 'sign-error', tagWhy: 'took 20 from 8', keyed: true },
                          [3], { subject: 'math', level: 'P5' });
  eq('a wrong answer carries its tag and its reason', [it.tag, it.tagWhy], ['sign-error', 'took 20 from 8']);
  eq('…and a key it was never handed is not believed', it.keyed, false);
  S.wsKey = { rows: [{ number: '4', answer: '12', working: '20 - 8 = 12', marks: '2' }] };
  it = S._markNewItem({ number: '4', question: 'q', answer: '12', studentAnswer: '12', verdict: 'correct',
                        marks: '2/2', tag: 'sign-error', tagWhy: 'x', keyed: true }, [3], { subject: 'math', level: 'P5' });
  eq('a correct answer carries NO tag whatever came back', [it.tag, it.tagWhy], ['', '']);
  eq('…and a key-marked question says so when the paper has a key', it.keyed, true);
  it = S._markNewItem({ number: '5', question: 'q', answer: '7', studentAnswer: '', verdict: 'wrong',
                        tag: 'calc-slip', tagWhy: 'x' }, [3], { subject: 'math', level: 'P5' });
  eq('a blank carries no tag either (the verdict that survived `_markFields` decides)', it.tag, '');
  it = S._markNewItem({ number: '6', question: 'q', answer: '7', studentAnswer: '8', verdict: 'partial',
                        tag: 'made-up-tag', tagWhy: 'x' }, [3], { subject: 'math', level: 'P5' });
  eq('a tag off the list becomes the tag of last resort, never a new id', it.tag, 'concept-gap');
  it = S._markNewItem({ number: '6', question: 'q', answer: '7', studentAnswer: '8', verdict: 'wrong',
                        tag: 'Forgot or wrong units' }, [3], { subject: 'math', level: 'P5' });
  eq('a reply that gave the LABEL is read as its id', it.tag, 'forgot-units');

  /* The fold: the half that judged carries the tag; a verdict that became
     correct takes it off. */
  const into = [];
  S._markFoldRows([{ number: '9', question: 'first half', answer: '', studentAnswer: '3', verdict: 'wrong', tag: 'calc-slip', page: 1 }], [1], into, { subject: 'math' });
  S._markFoldRows([{ continuation: true, question: 'second half', answer: '30', studentAnswer: '30', verdict: 'correct', page: 1 }], [2], into, { subject: 'math' });
  eq('a question that came right on its second half has its tag taken off', [into[0].verdict, into[0].tag], ['correct', '']);

  /* Key-first is in the SYSTEM prompt, only when there is a key, and it says
     it replaces "work it out yourself first" for keyed questions. */
  S.wsKey = { rows: [] };
  eq('no key, no key-first block', S.markKeyFirstRule(), '');
  S.wsKey = { rows: [{ number: '1', answer: '3' }] };
  const kf = S.markKeyFirstRule();
  ok('with a key, the key leads', /KEY-FIRST MARKING/.test(kf) && /REPLACES the rule above/.test(kf) && /"keyed" is true/.test(kf));
  ok('…the key\'s working is the rubric, and a sound other method still counts', /RUBRIC/.test(kf) && /different method/.test(kf));
  ok('…its marks are the allocation', /use its total and award one mark/.test(kf));
  ok('the key rows carry the key\'s own marks', /\[marks: 2\]/.test((S.wsKey = { rows: [{ number: '1', answer: '3', marks: '2' }] }, S.keyContext())));

  /* 🎯 The concept block is the fixed list, in the same call. */
  const cb = S.markConceptBlock();
  ok('the concept block lists the subject\'s tags', /sign-error/.test(cb) && /concept-gap/.test(cb) && /unlike-denominators/.test(cb));
  ok('…and not another subject\'s', !/heat-vs-temperature/.test(cb));
  const sysExpr = html.slice(html.indexOf('async function markBatchAsk('), html.indexOf('function premarkHash('));
  ok('💰 the tags ride the marking call that already runs: one askGemini in markBatchAsk, and the concept block in its system',
     (sysExpr.match(/window\.askGemini\(/g) || []).length === 1 && /markConceptBlock\(\),\n/.test(sysExpr));
  ok('💰 …and markSystemPrompt (the cache key) carries the same blocks, so a kept page is never a page without tags',
     /return MARK_SYS \+ markKeyFirstRule\(\) \+ markBlankRule\(\)[\s\S]*markConceptBlock\(\);/.test(sysExpr));
  const ctSrc = readFileSync(join(here, '..', 'concept-tags.js'), 'utf8');
  ok('💰 concept-tags.js makes no call of any kind', !/askGemini|fetch\(|XMLHttpRequest|firebase/.test(ctSrc.replace(/\/\*[\s\S]*?\*\//g, '')));

  /* The hint is told the student's real gaps, in the same call. */
  const hintSys = html.slice(html.indexOf('var raw = await window.askGemini(lines.join'), html.indexOf('var raw = await window.askGemini(lines.join') + 900);
  ok('the hint carries the student\'s own gaps beside the key', /keyRuleBlock\(\) \+ tutorMethodRule\(\) \+ gapHintBlock\(\)/.test(hintSys));
  const hb = CT.hintBlock(CT.fromMistakes([
    { id: 'a', tag: 'sign-error', subject: 'math', at: Date.now(), why: 'took 20 from 8' },
    { id: 'b', tag: 'sign-error', subject: 'math', at: Date.now() }
  ], { subject: 'math' }));
  ok('…and the gap line never lifts the help level', /never give more of the answer than their help level allows/.test(hb) && /Sign or direction error \(2 times\)/.test(hb));

  /* The worksheet entry: wiring checked against the source. */
  ok('the gaps are written AFTER the book is filed, so each one can link to its mistake',
     /var endGot = await markFileSheet\(filer, sheet\);[\s\S]{0,900}if \(!stale\(\)\) gapSheetSync\(\);/.test(html));
  const gapSrc = html.slice(html.indexOf('async function _gapSheetWrite()'), html.indexOf('/* 🖼 THE CATCH-UP'));
  ok('…as a MERGE onto the roster row, never from the teacher\'s own device',
     /\}, \{ merge: true \}\);/.test(gapSrc) && /isAdmin\(currentUser\)/.test(gapSrc) && /peopleRef\(uid\)/.test(gapSrc));
  ok('…keyed by the worksheet, so a re-mark replaces rather than adds', /gaps\[docId\] = entry;/.test(gapSrc));
  ok('…and the oldest sheets beyond the cap are deleted in the same write',
     /pruneIds\(_gapSeen\.map, ConceptTags\.SHEETS_MAX\)/.test(gapSrc) && /FieldValue\.delete\(\)/.test(gapSrc));
  ok('the filed mistake keeps its tag (a skipped blank has none)',
     /tag: skipped \? '' : \(it\.tag \|\| ''\),/.test(html) && /tagWhy: skipped \? '' : \(it\.tagWhy \|\| ''\),/.test(html));
  ok('the script is loaded, versioned with the app', (function () {
    var sv = html.match(/<script src="concept-tags\.js\?v=([0-9.]+)"><\/script>/);
    var av = html.match(/var APP_VERSION = 'v([0-9.]+)';/);
    return !!(sv && av && sv[1] === av[1]);
  })());

  /* The two copies are one file. */
  const sib = join(here, '..', '..', 'anskey', 'concept-tags.js');
  let other = null;
  try { other = readFileSync(sib, 'utf8'); } catch (e) { other = null; }
  if (other !== null) ok('concept-tags.js is Ans Key\'s, byte for byte', other === ctSrc);

  S.wsKey = keepKey;
  S.wsMeta = keepMeta;
  delete S.ConceptTags;
}

/* =====================================================================
   📐 THE PAPER'S OWN YEAR, AND MARKS BY OBJECTIVE FOR THE TEACHER (v1.78.0)
   ===================================================================== */
{
  section('📐 The year printed on the paper picks the objectives');
  eq('"Primary 5" on the cover is P5', S.paperPrintedLevel('Primary 5'), 'P5');
  eq('…and so is "pri 5"', S.paperPrintedLevel('pri 5'), 'P5');
  eq('P1 and P2 are years a paper can be set for', S.paperPrintedLevel('P2'), 'P2');
  eq('Sec 1 is not a primary year', S.paperPrintedLevel('Sec 1'), '');
  eq('the read at upload keeps what it printed', S.paperReadClean({ level: 'Primary 2' }, []).printed, 'P2');
  eq('…while the shelf level stays one of ours', S.paperReadClean({ level: 'Primary 2' }, []).level, '');
  eq('a cover\'s text names the year', S.paperLevelFromText('NAN HUA PRIMARY SCHOOL\nPRIMARY 5 MATHEMATICS\nSA2 2024'), 'P5');
  eq('…in words too', S.paperLevelFromText('Primary Four Mathematics'), 'P4');
  eq('"Paper 1" is never a year', S.paperLevelFromText('PSLE Mathematics Paper 1 Booklet A P1'), '');
  const keepMeta2 = S.wsMeta;
  S.wsMeta = { level: 'P6', paperLevel: 'P5', subject: 'math' };
  eq('the paper\'s year wins over the student\'s', S.markLoLevel(), 'P5');
  S.wsMeta = { level: 'P6', paperLevel: '', subject: 'math' };
  eq('…and the student\'s stands when the cover says nothing', S.markLoLevel(), 'P6');
  S.wsMeta = keepMeta2;

  const ch = S.diagChoices('math', 'P5');
  ok('a P5 paper is offered P5 objectives first', ch.entries[0].level === 'P5' && ch.level === 'P5');
  ok('…then the earlier years, latest first', ch.earlier.length > 0 &&
     ch.earlier.map(e => e.level).filter((v, i, a) => a.indexOf(v) === i).join() === 'P4,P3,P2,P1');
  ok('…and NEVER a P6 objective', ch.entries.every(e => e.level !== 'P6'));
  eq('a P3 paper falls back to P2 and P1', [...new Set(S.diagChoices('math', 'P3').earlier.map(e => e.level))], ['P2', 'P1']);
  eq('science keeps its one level (its blocks are not a ladder)', S.diagChoices('science', 'P5').earlier.length, 0);
  const blk5 = S.markSyllabusBlock('math', 'P5');
  ok('the prompt says P5 first, earlier years only when none fits, never later',
     /FIRST choose a P5 objective/.test(blk5) && /EARLIER YEARS — only when no P5 objective above fits/.test(blk5) &&
     /Never choose an objective from a later year than P5/.test(blk5));
  ok('…and lists no P6 objective at all', !/\[P6\]/.test(blk5) && !/P6\.\w+\.\d/.test(blk5));
  ok('…with the P5 list BEFORE the earlier years', blk5.indexOf('[P5]') < blk5.indexOf('[P4]'));
  eq('a later year\'s objective coming back anyway is refused', S.diagPlace('math', 'P5', '', 'P6.PCT.1.1').lo, '');
  eq('an earlier year\'s is kept', S.diagPlace('math', 'P5', '', 'P4.WN.1.1').lo, 'P4.WN.1.1');
  eq('a paper with no year can still take any', S.diagPlace('math', '', '', 'P6.PCT.1.1').lo, 'P6.PCT.1.1');
  ok('a bare topic on a P4 paper never lands in P5', !/^P[56]\./.test(S.diagPlace('math', 'P4', 'Angles', '').sylTopic));

  section('📐 Against index.html — the year, the marking and the roster row');
  ok('the marking asks the paper\'s year in both prompts',
     (html.match(/markSyllabusBlock\(wsMeta\.subject, markLoLevel\(\)\)/g) || []).length === 2);
  ok('the run reads the cover\'s text for an older paper before it marks', /keyEnsureReady\(\), paperLevelEnsure\(\),\n[^\n]*paperNewest\(\) : null\]\);/.test(html));
  ok('the cover\'s year is saved with the worksheet and read back', /paperLevel: wsMeta\.paperLevel \|\| '',/.test(html) &&
     /wsMeta\.paperLevel = paperPrintedLevel\(w\.paperLevel\);/.test(html) && /wsMeta\.paperLevel = got\.printed \|\| '';/.test(html));
  ok('the summary is filed by the paper\'s year', /level: markLoLevel\(\),\n    at: marking\.runAt/.test(html));
  ok('each summary row names its questions', /qs: diagQsOf\(r\.items\) \};/.test(html));
  ok('the objective marks are written after the gaps, at the end of the run',
     /if \(!stale\(\)\) gapSheetSync\(\);[\s\S]{0,300}if \(!stale\(\)\) loSheetSync\(\);/.test(html));
  const loSrc = html.slice(html.indexOf('async function _loSheetWrite('), html.indexOf('/* The student\'s own table is drawn'));
  ok('…as a MERGE onto the roster row, never from the teacher\'s device',
     /tutorLos: out,/.test(loSrc) && /\}, \{ merge: true \}\);/.test(loSrc) && /isAdmin\(currentUser\)/.test(loSrc) && /peopleRef\(uid\)/.test(loSrc));
  ok('…bounded, the oldest deleted in the same write', /LoMarks\.pruneIds\(_loSeen\.map, LoMarks\.SHEETS_MAX\)/.test(loSrc) && /FieldValue\.delete\(\)/.test(loSrc));
  ok('…and a catch-up that writes nothing when every paper is there', /if \(!Object\.keys\(out\)\.length\) return null;/.test(loSrc) &&
     /onlyMissing && had && sameData\(had, x\.entry\)/.test(loSrc));
  ok('the catch-up runs once the shelf has loaded', /loadWorksheets\(\)\.then\(function \(x\) \{[\s\S]{0,300}loSheetCatchUp\(\);/.test(html));
  ok('My progress draws the dense table', /LoMarks\.mount\(host, \{\s*sheets: loSheets/.test(html));
  ok('lo-marks.js and its CSS are loaded, versioned with the app', (function () {
    var v = (html.match(/var APP_VERSION = 'v([0-9.]+)';/) || [])[1];
    return !!v && html.includes('<script src="lo-marks.js?v=' + v + '"></script>') &&
      html.includes('<link rel="stylesheet" href="lo-marks.css?v=' + v + '">');
  })());
  ok('💰 no new model call: lo-marks.js never asks one', !/askGemini|aiAsk|fetch\(/.test(readFileSync(join(here, '..', 'lo-marks.js'), 'utf8')));
  /* The roster row entry, end to end through the module. */
  const LM = (await import('node:module')).createRequire(import.meta.url)('../lo-marks.js');
  const e = LM.sheetEntry({ name: 'P5 WA1', subject: 'math', diagnostic: { subject: 'math', level: 'P5', at: 1,
    rows: [{ t: '', n: '', lo: 'P5.FR.2.6', q: 2, tot: 4, got: 3, att: 4, qs: '1=2/2 2=1/2' }] } });
  ok('a maths summary becomes one roster entry', e && e.r[0].l === 'P5.FR.2.6' && e.r[0].s === '1=2/2 2=1/2');
}

/* =====================================================================
   ✏️ PRACTISE WHAT THE DIAGNOSTIC FOUND (v1.79.0)
   ===================================================================== */
{
  section('✏️ Objectives and topics open their mistakes as practice');
  const lpSrc = readFileSync(join(here, '..', 'lo-practice.js'), 'utf8');
  ok('lo-practice.js and its CSS are loaded, versioned with the app',
     (function () {
       var v = (html.match(/var APP_VERSION = 'v([0-9.]+)';/) || [])[1];
       return !!v && html.includes('<script src="lo-practice.js?v=' + v + '"></script>') &&
         html.includes('<link rel="stylesheet" href="lo-practice.css?v=' + v + '">');
     })());
  ok('💰 lo-practice.js never reaches a model by itself — the app hands it askGemini',
     !/askGemini|fetch\(|XMLHttpRequest/.test(lpSrc));
  ok('the one ask is grounded like every other', /function lpAsk\(prompt, opts\) \{[\s\S]{0,400}aiGrounding\('teach'/.test(html));
  ok('the diagnostic table takes an onRow door', /if \(opts\.onRow\) diagGoable\(tr, tc,/.test(html) &&
     /if \(opts\.onRow\) diagGoable\(rr, oc,/.test(html));
  ok('📈 shows one subject at a time', /progressPickSubject\(subs\)/.test(html) &&
     /subs\.filter\(function \(x\) \{ return x\.subject === cur; \}\)/.test(html));
  ok('…and Copy copies that subject only', /subs\.filter\(function \(s\) \{ return s\.subject === cur; \}\)\.forEach/.test(html));
  ok('📐 the dense table is drawn on the maths page only', /var loSheets = diagLadder\(subj\) \? loLocalSheets\(\) : \[\];/.test(html));
  ok('📐 the control panel has the worksheet\'s objective report', /lor\.addEventListener\('click', openSheetLoReport\)/.test(html));
  ok('…which exports (report: true gives ⬇ Export PDF)', /function openSheetLoReport\(\) \{[\s\S]{0,900}report: true/.test(html));

  section('✏️ Which mistakes a row stands for');
  vm.runInContext(between('/* ================= ✏️ PRACTISE WHAT THE DIAGNOSTIC FOUND', 'function renderProgress() {', 'the practice doors'),
                  sandbox, { filename: 'index.html#practice' });
  eq('an objective row is its id', JSON.stringify(S.lpSelOfDiag({ lo: 'P5.FR.2.6', sylTopic: 'x', topic: 'Fractions' }).los), '["P5.FR.2.6"]');
  eq('a topic-only row is its topic key', JSON.stringify(S.lpSelOfDiag({ lo: '', sylTopic: 'P5.FR Fractions: Four Operations', topic: 'Fractions' }).tkeys),
     '["P5.FR Fractions: Four Operations"]');
  const grp = S.lpSelOfDiag({ topic: 'Fractions', sylTopic: 'T1', rows: [{ lo: 'A' }, { lo: 'B' }, { lo: '', sylTopic: 'T1' }] });
  eq('a topic is every objective in it', JSON.stringify(grp.los), '["A","B"]');
  ok('…and its topic-only mistakes', grp.tkeys.indexOf('T1') >= 0);
  const g = S.lpGroupOfDiag({ key: '#k', lo: 'P5.FR.2.6', objective: 'word problems', topic: 'Fractions', level: 'P5',
                              order: 3, awarded: 3, attempted: 6, total: 8, n: 4 });
  eq('a row becomes a practice group with its rate', g.pct, 50);
  eq('…its code is the objective id', g.code, 'P5.FR.2.6');

  section('✏️ The topics in the order asked for');
  const rowsA = [
    { topic: 'A', order: 1, total: 10, awarded: 9, attempted: 10, rows: [{ lo: 'a1', order: 1, total: 10, awarded: 9, attempted: 10 }] },
    { topic: 'B', order: 2, total: 10, awarded: 2, attempted: 10, rows: [{ lo: 'b1', order: 2, total: 4, awarded: 2, attempted: 4 },
                                                                        { lo: 'b2', order: 3, total: 6, awarded: 0, attempted: 6 }] },
    { topic: 'C', order: 3, total: 20, awarded: 10, attempted: 20, rows: [{ lo: 'c1', order: 4, total: 20, awarded: 10, attempted: 20 }] }
  ];
  eq('syllabus order is left alone', S.progressSortGroups(rowsA, 'syllabus').map(x => x.topic).join(''), 'ABC');
  eq('weakest topic first', S.progressSortGroups(rowsA, 'weak').map(x => x.topic).join(''), 'BCA');
  eq('…and its weakest objective first inside it', S.progressSortGroups(rowsA, 'weak')[0].rows.map(x => x.lo).join(','), 'b2,b1');
  eq('most marks lost first', S.progressSortGroups(rowsA, 'lost').map(x => x.topic).join(''), 'CBA');
  eq('the caller\'s list is not reordered in place', rowsA.map(x => x.topic).join(''), 'ABC');
}

/* =====================================================================
   🖼 THE QUESTION WITH ITS FIGURE, and 👆 THE CELLS OPEN (v1.80.0)
   ===================================================================== */
{
  section('🖼 Practice questions carry the figure, cut out and cleaned');
  ok('the window resolves the book\'s picture paths', /picUrl: lpPicUrl,/.test(html) &&
     /async function lpPicUrl\(path\) \{[\s\S]{0,400}storage\.ref\(p\)\.getDownloadURL\(\)/.test(html));
  ok('✂️ a text-only mistake is set out again on the ONE ✨ line',
     /rebuild: lpRebuild,/.test(html) && /async function lpRebuild\(nm\) \{[\s\S]{0,500}await mcLine\(\)\.once\(id\)/.test(html));
  ok('…and the window never cuts a picture itself (cropBox / _mbCropBox stay in the app)',
     !/_mbCropBox|cropBox2d|askGeminiImage/.test(readFileSync(join(here, '..', 'lo-practice.js'), 'utf8')));
  ok('the worksheet report brings each filed question\'s pictures', /function lpFiledOf\(it\) \{/.test(html) &&
     /blocks: lpFiledOf\(it\) \? lpFiledOf\(it\)\.blocks : \[\]/.test(html));

  section('👆 A coloured cell opens its questions, and hovering previews one to try');
  ok('the dense table is handed the cell doors', /onCell: hooks\.onCell, onCellHover: hooks\.onCellHover, onCellLeave: hooks\.onCellLeave/.test(html));
  ok('a tap opens the practice window on that paper\'s questions', /function lpCellOpen\(pick\) \{[\s\S]{0,200}lpOpen\(pick\.groups,/.test(html));
  ok('a hover shows the question card with its pictures', /LoPractice\.preview\(\{[\s\S]{0,200}picUrl: lpPicUrl/.test(html));
}

{
  section('🐛 The progress tabs are not clipped (v1.80.1)');
  ok('renderProgress gives the toolbar its own class', /bar\.className = 'progTools';/.test(html));
  ok('.progTools is declared', /\.progTools \{/.test(html));
  ok('…and the toolbar never wears the 7px meter class', !/bar\.className = 'progBar'/.test(html));
}

{
  section('🧹 Start fresh — a student clears their own slate (v1.81.0)');
  const src = between('/* =====================================================================\n   🧹 START FRESH', '/* ---- Uploading ---- */', 'start fresh');
  const ctx = { console, mistakeBlocks: (m) => (m && Array.isArray(m.blocks) ? m.blocks : []) };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(here, '..', 'mistake-clean.js'), 'utf8'), ctx);
  vm.runInContext(between('function mistakeIsFor(', 'var _mineOf =', 'whose mistake it is'), ctx);
  vm.runInContext("function studentSubjectList(k) { return k.subject === 'both' ? ['math', 'science'] : [k.subject]; }\n" + between('function paperIsFor(', 'function canSeeWorksheet(', 'whose paper it is'), ctx);
  vm.runInContext(between('function mcReady() {', '/* Files a mistake no longer points at.', 'every file a mistake owns'), ctx);
  vm.runInContext(src, ctx);
  const sheets = [
    { id: 'a', ownerUid: 'u1', level: 'P5', subject: 'math', diagnostic: { rows: [{}] } },
    { id: 'b', ownerUid: 'u1', level: 'P5', subject: 'science' },
    { id: 'c', ownerUid: 'u1', level: 'P3', subject: 'science' },
    { id: 'd', ownerUid: 'u1' },
    { id: 'x', ownerUid: 'someoneElse', level: 'P5', subject: 'math' }
  ];
  const book = [
    { id: 'm1', docId: 'a', level: 'P5', subject: 'math' },
    { id: 'm2', docId: 'c', level: 'P3', subject: 'science' },
    { id: 'm3', docId: 'gone', level: 'P5', subject: 'math' },
    { id: 'm4', docId: 'gone', level: 'P3', subject: 'science' },
    { id: 'm5', docId: 'gone' }
  ];
  const ids = (l) => l.map((x) => x.id).sort();
  let p = ctx.freshPick(sheets, book, { level: 'P5', subject: 'math' }, ['math'], false, 'u1');
  eq('one student on the account: every paper the uid owns goes', ids(p.sheets), ['a', 'b', 'c', 'd']);
  eq('…never a paper another uid owns', p.sheets.some((w) => w.ownerUid !== 'u1'), false);
  eq('…and the whole mistake book', ids(p.book), ['m1', 'm2', 'm3', 'm4', 'm5']);
  p = ctx.freshPick(sheets, book, { level: 'P5', subject: 'both' }, ['math', 'science'], true, 'u1');
  eq('two students: only the active student\'s level and subjects', ids(p.sheets), ['a', 'b']);
  eq('…a sibling\'s P3 paper and an untagged one are kept', p.left, 2);
  // m3 went too, on its level alone. After January that is a sibling's last year: it is kept, and the window says so.
  eq('…their mistakes: from their papers, never one on its level alone', [ids(p.book), p.leftBook], [['m1'], 1]);
  p = ctx.freshPick(sheets, book, { level: 'P5', subject: 'math' }, ['math'], true, 'u1');
  eq('…a subject they do not take stays', ids(p.sheets), ['a']);
  p = ctx.freshPick([{ id: 'old', ownerUid: 'u1', level: 'P4', subject: 'math', child: 'Ann' }, { id: 'his', ownerUid: 'u1', level: 'P5', subject: 'math', child: 'Ben' }, { id: 'left', ownerUid: 'u1', level: 'P5', subject: 'math', child: 'Cat' }], [],
    { name: 'Ann', level: 'P5', subject: 'math' }, ['math'], true, 'u1', ['Ann', 'Ben']);
  eq('two in one level: only what is hers goes, never a brother\'s, nor a paper of a child who has left', [ids(p.sheets), p.left], [['old'], 2]);
  eq('nothing in, nothing out', JSON.parse(JSON.stringify(ctx.freshPick(null, null, null, null, false, 'u1'))), { sheets: [], book: [], left: 0, leftBook: 0 });
  {
    const kids = [{ name: 'Ann', level: 'P5', subject: 'math' }, { name: 'Ben', level: 'P5', subject: 'both' }, { name: 'Cat', level: 'P3', subject: 'science' }];
    const pick = (st, w, b = []) => { const x = ctx.freshPick(w.map(o => ({ ownerUid: 'u1', ...o })), b, kids[st], ['math', 'science'], true, 'u1', kids.map(k => k.name), kids); return [ids(x.sheets), ids(x.book), x.leftBook]; };
    eq('a paper with no name that a sister in the same level may have written on is not one brother’s to delete', pick(0, [{ id: 'w', level: 'P5', subject: 'math' }]), [[], [], 0]);
    eq('…nor any without a name once a paper shows that somebody has been moved up', pick(2, [{ id: 'w', level: 'P3', subject: 'science' }, { id: 'old', level: 'P4' }]), [[], [], 0]);
    eq('…while a plain one goes, with its questions', pick(2, [{ id: 'w', level: 'P3', subject: 'science' }], [{ id: 'm', docId: 'w', level: 'P3' }]), [['w'], ['m'], 0]);
    eq('a question with their name goes; one kept for two does not', pick(0, [], [{ id: 'm', child: 'Ann' }, { id: 'n', children: ['Ann', 'Ben'] }, { id: 'o', child: 'Ben' }]), [[], ['m'], 1]);
  }

  const del = () => '<del>', stamp = () => '<now>';
  eq('roster: a whole clear drops both maps', JSON.parse(JSON.stringify(ctx.freshRosterPatch(['a'], true, del, stamp))),
     { tutorLos: '<del>', tutorGaps: '<del>', tutorLosAt: '<now>', tutorGapsAt: '<now>' });
  eq('roster: a sibling clear drops only the cleared papers\' keys', JSON.parse(JSON.stringify(ctx.freshRosterPatch(['a', 'b'], false, del, stamp))),
     { tutorLos: { a: '<del>', b: '<del>' }, tutorGaps: { a: '<del>', b: '<del>' }, tutorLosAt: '<now>', tutorGapsAt: '<now>' });
  eq('roster: nothing cleared, nothing written', JSON.parse(JSON.stringify(ctx.freshRosterPatch([], false, del, stamp))), {});
  eq('a mistake\'s files: the card picture and each block figure, once each',
     JSON.parse(JSON.stringify(ctx.freshMistakePaths({ imagePath: 'p/1', blocks: [{ path: 'p/2' }, { path: 'p/1' }, { text: 'x' }] }))), ['p/1', 'p/2']);
  eq('…and the paper\'s own picture behind each redrawn one', JSON.parse(JSON.stringify(ctx.freshMistakePaths({ imagePath: 'p/1', imageOrig: 'p/0',
     blocks: [{ type: 'image', path: 'p/2', orig: 'p/3' }] }))), ['p/1', 'p/0', 'p/2', 'p/3']);

  ok('the teacher never gets the button', /function freshAllowed\(\) \{\s*return !!\(currentUser && db && !isAdmin\(currentUser\) && !papersAsFamily\(currentUser\)\);/.test(src));
  ok('the window says it is permanent', /This is permanent\. It cannot be undone\./.test(src));
  ok('the delete button starts off and waits for "I understand"', /id="freshGo" type="button" disabled/.test(html) &&
     /go\.disabled = !box\.checked/.test(src) && /if \(!plan \|\| _freshBusy \|\| !box \|\| !box\.checked\) return;/.test(src));
  ok('every read and write is under the signed-in uid', !/collection\('users'\)\.doc\((?!uid\))/.test(src) &&
     /where\('ownerUid', '==', uid\)/.test(src) && /peopleRef\(plan\.uid\)\.set\(patch, \{ merge: true \}\)/.test(src));
  ok('a set paper keeps the class\'s PDF (the same rule as deleteWorksheet)', /var own = !w\.sharedPdf && !classReads;/.test(src));
  ok('Escape never hides a sweep half done', /:not\(#onboardModal\):not\(\.freshBusy\)/.test(html));
  ok('both doors are wired', /\$\('progFresh'\)\.addEventListener\('click', freshOpen\)/.test(html) &&
     /\$\('mistFresh'\)\.addEventListener\('click', freshOpen\)/.test(html));
}

console.log('\n' + (failures
  ? '✗ ' + failures + ' of ' + checks + ' checks failed'
  : '✓ all ' + checks + ' checks passed'));
process.exit(failures ? 1 : 0);
