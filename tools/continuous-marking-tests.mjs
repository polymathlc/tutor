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
    append(...els) { this.children.push(...els); }, replaceChildren() { this.children = []; },
    remove() { this.removed = true; }, setAttribute(k, v) { this[k] = v; },
    addEventListener(name, fn) { events[name] = fn; }, fire(name) { events[name](); }
  };
}
const flush = async () => { for (let i = 0; i < 70; i++) await Promise.resolve(); };
const row = { number: '2', studentAnswer: '4', verdict: 'correct', marked: true, marks: '1/1',
  feedback: 'Great.', explanation: 'Two pairs make four.', at: { x: 800, y: 350 } };
const good = { rows: [row], complete: true };
const ink = page => ({ type: 'pen', page, points: [{ x: 0, y: 0 }, { x: 3, y: 4 }] });
function harness() {
  const nodes = {}, requests = [], timers = new Map(), pages = [1, 2, 3, 4].map(num => ({ num, wrap: node() }));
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
    syncActiveTextEditValue() {}, premarkCancel() {}, toast() {},
    loadTeachingNotes: async () => {}, keyEnsureReady: async () => {}, paperLevelEnsure: async () => {},
    markPagePicture: async p => ({ data: 'page' + p.num, ink: c.premarkInkSig(p.num) }),
    markBatchAsk: (images, nums, total, carry, how) => new Promise(resolve => {
      requests.push({ resolve, num: nums[0], lane: how.lane, signal: how.signal });
    }),
    markReadRows: raw => raw, _markNewItem: r => r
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

test('checks run one at a time, with no speculative call for an unvisited page', async () => {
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

test('an unreadable key blocks marking, without calling the teaching model', async () => {
  const h = harness();
  h.c.keyEnsureReady = async () => { throw Object.assign(new Error('Key unavailable'), { code: 'ANSWER_KEY_NOT_READY' }); };
  h.toggle(true); await h.go(2);
  assert.equal(h.requests.length, 0);
  assert.equal(h.nodes.cmStatus.textContent, 'Key unavailable');
  assert.equal(h.c._premark.busy, null);
});
