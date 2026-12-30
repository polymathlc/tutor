// Drive the browser controller with a manual scroll clock and delayed AI.
// The companion browser suite checks the actual PDF renderer, ink and UI.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const app = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const controller = readFileSync(new URL('../continuous-marking.js', import.meta.url), 'utf8');
const cut = (a, b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a) + 1));
const code = [
  cut('/* ================= AI request deadlines ================= */', '/* ================= End AI request deadlines ================= */'),
  cut('function premarkHash(', 'function premarkInk('),
  cut('function premarkPageKeep(', 'function premarkNext('),
  cut('function keySourceStamp(', 'function keyRefreshRows('), controller
].join('\n');
function node() {
  const events = {};
  return { hidden: false, style: {}, dataset: {}, children: [], offsetTop: 100, offsetHeight: 700, offsetWidth: 490,
    getBoundingClientRect: () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }), contains: () => false,
    append(...els) { this.children.push(...els); }, replaceChildren() { this.children = []; },
    remove() { this.removed = true; }, setAttribute(k, v) { this[k] = v; },
    addEventListener(name, fn) { events[name] = fn; }, fire(name, e) { events[name](e); }
  };
}
const flush = async () => { for (let i = 0; i < 70; i++) await Promise.resolve(); };
const row = { number: '2', studentAnswer: '4', verdict: 'correct', marked: true, marks: '1/1',
  feedback: 'Great.', explanation: 'Two pairs make four.', at: { x: 800, y: 350 } };
const good = { rows: [row], complete: true };
const ink = page => ({ type: 'pen', page, points: [{ x: 0, y: 0 }, { x: 3, y: 4 }] });
function harness() {
  const nodes = {}, requests = [], timers = new Map(), pages = [1, 2, 3, 4].map(num => ({ num, wrap: node() }));
  const said = [];
  let i = 0, here = 1;
  const c = vm.createContext({ studyUpdated: () => true,
    window: {}, document: { ...node(), hidden: false, createElement: node },
    $: id => nodes[id] ||= node(), requestAnimationFrame: fn => fn(),
    setTimeout(fn, ms) { timers.set(++i, { fn, ms }); return i; }, clearTimeout(id) { timers.delete(id); },
    pages, visiblePage: () => pages[here - 1], studentPages: () => pages.filter(p => !c.pageIsKey(p.num) && !c.keyPageHeld(p.num)),
    pageIsKey: n => c.wsKey.pages.includes(n), keyPageHeld: n => n === c.held, held: 0,
    currentUser: { uid: 'one' }, currentDocId: 'reading', _activeIdx: 0, wsEpoch: 3, view: 'ws',
    wsKey: { pages: [], rows: [], path: '' }, wsMeta: { subject: 'math', guidance: 'nudge' },
    annotations: [ink(1)], marking: { items: [], running: false }, _markFiling: false, showMarkPins: true,
    _premark: { epoch: -1, pages: {}, missed: {}, busy: null, calls: 0 }, MARK_CALL_MS: 240000,
    AbortController, lessonPlayback: null, lessonCapture: null, wsInkHidden: false,
    aiAvailable: () => true, markLoLevel: () => 'P4', markSystemPrompt: () => c.notes || 'standard', markPrompt: ([n]) => String(n),
    drawing: null, moving: null, erasing: null, resizingPic: null, editingId: null, Date: class extends Date { static now() { return c.clock; } }, clock: 1e6,
    markCarriesOn: (prev, r) => !r.number || r.number === prev.number, setTool() {}, HINT_TAP_SAYS: 'Tap it',
    syncActiveTextEditValue() {}, premarkCancel() {}, toast(m) { said.push(m); }, said,
    loadTeachingNotes: async () => {}, keyEnsureReady: async () => {}, paperLevelEnsure: async () => {},
    markPagePicture: async p => ({ data: 'page' + p.num, ink: c.premarkInkSig(p.num) }),
    markBatchAsk: (images, nums, total, carry, how) => new Promise(resolve => {
      requests.push({ resolve, num: nums[0], lane: how.lane, signal: how.signal });
    }),
    markReadRows: raw => raw, _markNewItem: r => r, scanOn: () => false
  });
  vm.runInContext(code + '\ninstallContinuousMarking(window);', c);
  const toggle = checked => { nodes.cmToggle.checked = checked; nodes.cmToggle.fire('change'); };
  const go = async n => {
    here = n;
    nodes.viewerArea.fire('scroll');
    for (const [id, t] of timers) if (t.ms === 320) { timers.delete(id); t.fn(); }
    await flush();
  };
  const resolve = async (out = good) => { requests.at(-1).resolve(out); await flush(); };
  const layers = n => pages[n - 1].wrap.children.filter(n => !n.removed);
  return { c, nodes, toggle, go, requests, resolve, layers, timers, mode: c.window.ContinuousMarking };
}

test('only moving forward from a visible attempt opts into a page check', async () => {
  const h = harness();
  await h.go(2); await h.go(1);
  assert.equal(h.requests.length, 0);
  h.toggle(true);
  h.c.annotations = [{ page: 1, type: 'highlight' }, { page: 2, type: 'text', text: ' ' }, ink(3)];
  await h.go(2); await h.go(3);
  h.c.held = 3;
  await h.go(4);
  assert.equal(h.requests.length, 0);
  h.c.held = 0; h.c.wsKey.pages = [3];
  await h.go(3); await h.go(4);
  assert.equal(h.requests.length, 0);
  h.c.wsKey.pages = [];
  await h.go(3); await h.go(4);
  assert.equal(h.requests.length, 1);
  assert.equal(h.requests[0].lane, 'bg');
  await h.resolve();
  assert.equal(h.layers(3).length, 1);
  assert.equal(h.c.marking.items.length, 0);
  assert.equal(h.timers.size, 0);
});

for (const [kind, change] of [
  ['edit', c => { c.annotations[0].points[0].x++; }],
  ['different account', c => { c.currentUser.uid = 'other'; }],
  ['sibling', c => { c._activeIdx++; }],
  ['reopened document', c => { c.wsEpoch++; }],
  ['guidance change', c => { c.wsMeta.guidance = 'method'; }],
  ['teacher notes', c => { c.notes = 'new notes'; }],
  ['page becoming a key', c => { c.wsKey.pages = [1]; }],
  ['PDF replacement', c => { c.wsKey.revision = 2; }],
  ['key scan', c => { c.wsKey.scanPending = true; }],
  ['leaving the worksheet', c => { c.view = 'home'; }]
]) {
  test(kind + ' during a request discards the late result and cached rows', async () => {
    const h = harness();
    h.toggle(true); await h.go(2); change(h.c); await h.resolve();
    assert.equal(h.layers(1).length, 0);
    assert.equal(h.c._premark.pages[1], undefined);
    assert.equal(h.c._premark.busy, null);
    assert.doesNotMatch(h.nodes.cmStatus.textContent, /Page 1 checked/);
  });
}

test('in-flight cancellation releases the shared lane even if a transport ignores abort', async () => {
  const h = harness();
  h.toggle(true); await h.go(2); h.toggle(false); await flush();
  assert.equal(h.requests[0].signal.aborted, true);
  assert.equal(h.c._premark.busy, null);
  assert.equal(h.timers.size, 0);
  await h.resolve();
  assert.equal(h.layers(1).length, 0);
  assert.equal(h.c._premark.pages[1], undefined);
});

for (const step of ['paperLevelEnsure', 'markPagePicture']) {
  test('disabling the mode during ' + step + ' immediately releases the marking slot', async () => {
    const h = harness();
    let started = false;
    h.c[step] = () => new Promise(() => { started = true; });
    h.toggle(true); await h.go(2);
    assert.ok(started);
    assert.ok(h.c._premark.busy);
    h.toggle(false); await flush();
    assert.equal(h.c._premark.busy, null);
    assert.equal(h.timers.size, 0);
    assert.equal(h.requests.length, 0);
  });
}

test('checks run one at a time, and a page nobody has gone past is not asked about', async () => {
  const h = harness();
  h.c.annotations.push({ page: 2, type: 'text', text: 'answer' }, ink(3));
  h.toggle(true); await h.go(2); await h.go(4);
  assert.deepEqual(h.requests.map(r => r.num), [1]);
  await h.resolve();
  assert.deepEqual(h.requests.map(r => r.num), [1, 2]);
  await h.resolve();
  assert.equal(h.layers(1).length, 1);
  assert.equal(h.layers(2).length, 1);
  h.c.notes = 'updated'; h.mode.changed();
  assert.equal(h.layers(1).length + h.layers(2).length, 0);
  assert.equal(h.nodes.cmReview.hidden, true);
});

test('a partial response never becomes a mark or a cached batch result', async () => {
  const h = harness();
  h.toggle(true); await h.go(2); await h.resolve({ ...good, complete: false });
  assert.equal(h.layers(1).length, 0);
  assert.equal(h.c._premark.pages[1], undefined);
  assert.match(h.nodes.cmStatus.textContent, /Mark my work/);
});

test('an empty or malformed reply leaves the page available for a fresh batch check', async () => {
  for (const rows of [[], [null], [row, 'not a question']]) {
    const h = harness();
    h.toggle(true); await h.go(2); await h.resolve({ rows, complete: true });
    assert.equal(h.layers(1).length, 0);
    assert.equal(h.c._premark.pages[1], undefined);
    assert.equal(h.c._premark.busy, null);
    assert.match(h.nodes.cmStatus.textContent, /Mark my work/);
  }
});

test('multiple attempts on a page have individual marks, without blank or split questions', async () => {
  const h = harness();
  h.toggle(true); await h.go(2);
  await h.resolve({ rows: [row, { ...row, at: null, number: '3', verdict: 'partial' },
    { ...row, marked: false, studentAnswer: '', explanation: 'not for display' }, { ...row, continuation: true }], complete: true });
  const pins = h.layers(1)[0].children.filter(el => el.className === 'cmPin');
  assert.equal(pins.length, 2);
  assert.equal(pins[1].dataset.result, 'partial');
  h.c.showMarkPins = false; h.mode.layout();
  assert.ok(h.layers(1)[0].hidden);
});

test('the first answer that is not right is opened by itself, and nothing when all are right', async () => {
  const note = h => h.layers(1)[0].children.find(el => el.className === 'cmNote');
  let h = harness(); h.toggle(true); await h.go(2);
  await h.resolve({ rows: [row, { ...row, number: '3', verdict: 'wrong', marks: '0/2' }], complete: true });
  assert.equal(note(h).hidden, false); assert.equal(note(h).dataset.result, 'wrong', 'the praise of question 2 does not lie over the cross of question 3');
  h = harness(); h.toggle(true); await h.go(2); await h.resolve({ rows: [row, { ...row, number: '3' }], complete: true }); assert.equal(note(h).hidden, true);
  note(h).focus = () => {}; h.layers(1)[0].children.find(el => el.className === 'cmPin').fire('click'); assert.equal(note(h).hidden, false, 'a tap on its tick opens it');
});

test('an unreadable key blocks marking, without calling the teaching model', async () => {
  const h = harness();
  h.c.keyEnsureReady = async () => { throw Object.assign(new Error('Key unavailable'), { code: 'ANSWER_KEY_NOT_READY' }); };
  h.toggle(true); await h.go(2);
  assert.equal(h.requests.length, 0);
  assert.equal(h.nodes.cmStatus.textContent, 'Key unavailable');
  assert.equal(h.c._premark.busy, null);
});

// What stands beside “Try again” must not be the answer.
const pure = harness().c;
const wrong = (answer, studentAnswer, feedback, more = {}) => pure.feedbackTells({ answer, studentAnswer, feedback, ...more });
test('a feedback that gives the answer away is told apart from one that helps', () => {
  for (const [a, h, f, more] of [
    ['24 beads', '23 beads', 'You should get 24.'],
    ['1,200 g', '120 g', 'It is 1200 g: check the zeros.'],
    ['3½', '3', 'Do not forget the half: 3 1/2.'],
    ['3/8', '3/5', 'The whole is 8 parts, so 3/8.'],
    ['evaporation', 'it dries up', 'Name the process: evaporation.'],
    ['evaporation', 'it dries up', 'The water evaporated: name that process.'],
    ['condensation', 'melting', 'Water vapour condenses here.'],
    ['its own wording', '(1)', 'Look again: the answer is (3).', { option: '3' }],
    ['B', 'A', 'Choose B because it is the only insulator.', { option: 'B' }],
    ['他很高兴', '他很生气', '应该是高兴，不是生气。']
  ]) assert.equal(wrong(a, h, f, more), true, f);
  for (const [a, h, f, more] of [
    ['24 beads', '23 beads', 'Check the ones digit of your division.', { question: '72 beads are shared' }],
    ['24 beads', '23 beads', 'Count the beads left over.', { question: '72 beads are shared' }],
    ['24 cm', '24', 'Your 24 is right, but something is missing after it.'],
    ['Water vapour loses heat and condenses into droplets on the cold glass', 'It is cold', 'Say what happens to the vapour, and why.'],
    ['conduction', 'melting', 'Look at the condition of the rod.'],
    ['a plant', '(2)', 'This is a common slip: read the stem again.', { option: 'A' }],
    ['他很高兴', '他很生气', '再读一读第二段。'],
    ['', 'my story', 'Tell us more of how he felt.']
  ]) assert.equal(wrong(a, h, f, more), false, f);
});
test('a question that goes on at the top of the next page is told from the words of both', () => {
  const end = '3. A whole question? (2)\n4. Mei had 14 red beads. She put all of them into 3 boxes';
  assert.equal(pure.pageRunsOver(end, 'so that each box had the same number. How many beads had she? (3)\n5. Next'), true);
  assert.equal(pure.pageRunsOver(end, '(3)\nso that each box had the same number.\n5. Next'), true, 'marks put down before the words');
  assert.equal(pure.pageRunsOver('16. Which of these is an insulator?', 'Page 5\n(1) copper wire\n(2) rubber band'), true);
  assert.equal(pure.pageRunsOver('4. 小明为什么很高兴，因为', '他的朋友来看他了。'), true);
  for (const [a, b] of [
    [end, '5. The next question'], [end, 'Section B: Structured questions'], [end, 'P5 Mathematics: Division'],
    ['P5 Division page 1\n4. How many beads are in each group? (2)', 'P5 Division page 2\n5. How many?'],
    ['3. One?\n(2)\n4. How many beads are in each group?', 'so that it begins with a small letter'],
    ['4. Explain. ________', 'because the page starts so'], ['16. Which?\n(1) wood\n(2) wire', '(1) an odd thing'],
    ['', 'so that'], ['4. Something', '']
  ]) assert.equal(pure.pageRunsOver(a, b), false, b);
});

test('a page passed while nothing could be checked is caught up on, told once, and never asked for over and over', async () => {
  const h = harness();
  const later = async () => { for (const [id, t] of [...h.timers]) { h.timers.delete(id); h.c.clock += t.ms + 1; t.fn(); await flush(); } };
  h.c.annotations.push(ink(2));
  const answer = h.c.markBatchAsk; let down = true, calls = 0;
  h.c.markBatchAsk = (...a) => { calls++; return down ? Promise.reject(new Error('down')) : answer(...a); };
  h.toggle(true); await h.go(2); assert.equal(calls, 1); assert.equal(h.layers(1).length, 0);
  await h.go(2); await h.go(2); assert.equal(calls, 1, 'standing still does not ask again');
  await later(); assert.equal(calls, 2, 'it is tried again by itself');
  down = false; await h.go(3); await h.resolve(); await h.resolve();
  assert.equal(h.layers(1).length + h.layers(2).length, 2);
  assert.equal(h.c.said.filter(m => /could not be checked/.test(m)).length, 1);
});
test('a first half already marked is taken back when the next page says it goes on', async () => {
  const h = harness();
  h.c.annotations.push(ink(2));
  h.toggle(true); await h.go(2); await h.resolve({ rows: [{ ...row, number: '1' }, row], complete: true });
  assert.equal(h.layers(1)[0].children.filter(el => el.className === 'cmPin').length, 2);
  await h.go(3); await h.resolve({ rows: [{ ...row, continuation: true }, { ...row, number: '3' }], complete: true });
  assert.equal(h.layers(1)[0].children.filter(el => el.className === 'cmPin').length, 1);
  assert.equal(h.layers(2)[0].children.filter(el => el.className === 'cmPin').length, 1);
});

/* Round 6: the tutors know what it says, its mark stands in place of the older one, and it says that the score is behind. */
test('its notes are told to the tutors without a pointer that gives the answer, and the saved mark stands aside', async () => {
  const h = harness(), drawn = []; Object.assign(h.c, { markNumKey: n => String(n || '').toLowerCase(), renderMarksOn: p => drawn.push(p.num) }); h.c.pages.forEach(p => { p.svg = {}; });
  h.c.marking.items = [{ number: '3', page: 1, marked: true, verdict: 'wrong', marks: '0/2' }]; assert.equal(h.mode.told().length, 0);
  h.toggle(true); h.c.annotations.push(ink(1)); h.mode.changed(); await h.go(2);
  await h.resolve({ complete: true, rows: [{ ...row, number: '3', marks: '2/2' }, { ...row, number: '4', verdict: 'wrong', marks: '0/2', studentAnswer: '5', answer: '60', feedback: 'It is 60.' }] });
  assert.equal(JSON.stringify(h.mode.told().map(x => [x.page, x.number, x.verdict, x.feedback])), JSON.stringify([[1, '3', 'correct', 'Great.'], [1, '4', 'wrong', '']]));
  assert.equal(h.mode.covers(h.c.pages[0], { number: '3' }), true); assert.equal(h.mode.covers(h.c.pages[0], { number: '5' }), false); assert.ok(drawn.includes(1), 'the saved marks are drawn again without it');
  assert.match(h.nodes.cmStatus.textContent, /Mark it again to update your score/);
  h.c.annotations.push(ink(1)); assert.equal(h.mode.told().length, 0, 'the page has changed since'); h.toggle(false); assert.equal(h.mode.covers(h.c.pages[0], { number: '3' }), false);
});
