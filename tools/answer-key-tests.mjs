/* Synthetic PDFs and model classifications only. No student files or model calls. */
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
function cut(a, b) {
  const start = html.indexOf(a), end = html.indexOf(b, start + a.length);
  assert.ok(start >= 0 && end > start, a);
  return html.slice(start, end);
}
const src = cut('var KEY_SCAN_VERSION =', '/* =====================================================================\n   THE STUDY BUDDY');
const deadlines = cut('/* ================= AI request deadlines ================= */', '/* ================= End AI request deadlines ================= */');
const body = cut('function worksheetBody()', 'function bodyByteLength(');
const restore = cut('function applyWorksheetBody(', '/* 📄 THE ONE PLACE THE OPEN PAPER');
const flush = async () => { for (let i = 0; i < 80; i++) await Promise.resolve(); };
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const plain = x => JSON.parse(JSON.stringify(x));
function harness(count = 10, kinds = {}, options = {}) {
  const calls = [], renders = [], saved = [], dom = new Map();
  const node = () => ({ style: {}, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, appendChild() {}, addEventListener() {} });
  dom.set('keyChip', node());
  dom.set('viewerArea', { ...node(), insertBefore(n) { dom.set(n.id, n); } });
  const c = vm.createContext({ console, studyUpdated: () => true, AbortController, Promise, Set, Number, JSON, Error,
    // The half-minute retry (keyRetryLater) is not waited for: a test that wants it calls keyRetryNow.
    setTimeout: (fn, ms) => ms >= 30000 && ms !== 90000 ? 0 : setTimeout(fn, ms === 150 ? 0 : ms), clearTimeout,
    window: {}, document: { hidden: false, addEventListener() {}, createElement(kind) {
      if (kind !== 'canvas') return node();
      return { width: 600, height: 800, getContext: () => ({}), toDataURL: () => 'data:image/jpeg;base64,c3ludGhldGlj' };
    } }, $: id => dom.get(id), view: 'ws', currentUser: { uid: 'fixture-user' }, wsEpoch: 1,
    annotations: [], hints: [], marking: { items: [] }, chat: [], wsMeta: {}, pages: [], goneNow: () => [],
    pdfDoc: { async getPage(n) { return {
      getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale }),
      render() { renders.push(n); return { promise: options.render ? options.render(n) : Promise.resolve(), cancel() {} }; }
    }; } },
    aiEngineName: () => 'Chung GPT', setterName: () => 'Mr Chung',
    aiAvailable: () => true, _parseAIJson: JSON.parse, toast() {}, scheduleRaster() {}, tutorFocusSync() {},
    releasePageCanvas(p) { p.canvas.width = 0; }, renderAllOverlays() {}, renderKeyModal() {},
    setDirty() { saved.push(plain(c.wsKey)); }
  });
  vm.runInContext(deadlines + '\n' + src + '\n' + body + '\n' + restore, c);
  c.pages = Array.from({ length: count }, (_, i) => ({ num: i + 1, wrap: node(), canvas: { width: 600 },
    page: { getTextContent: async () => ({ items: [] }) } }));
  c.keyReset();
  c.keyRefreshRows = async () => {};
  c.window.askGemini = async (prompt, opts) => {
    const n = Number(prompt.match(/page (\d+)/)[1]); calls.push({ n, opts });
    const value = options.classify ? await options.classify(n, calls.length) : (kinds[n] || 'question');
    return JSON.stringify(typeof value === 'string' ? { kind: value, confidence: 0.98 } : value);
  };
  return { c, calls, renders, saved, dom };
}

test('starts at the real last page and crosses blank footer plus known key before headingless solutions', async () => {
  const h = harness(10, { 10: 'blank', 9: 'key', 7: 'key', 6: 'key' });
  h.c.wsKey.pages = [8]; h.c.wsKey.scanned = true; // pre-migration partial result
  await h.c.keyAutoScan(true);
  assert.deepEqual(h.calls.map(x => x.n), [10, 9, 7, 6, 5]);
  assert.deepEqual(plain(h.c.wsKey.pages), [6, 7, 8, 9]);
  assert.equal(h.c.wsKey.scanPending, false);
  assert.deepEqual(plain(h.c.studentPages().map(p => p.num)), [1, 2, 3, 4, 5, 10]);
  assert.match(h.calls[0].opts.system, /WITHOUT an Answer Key heading/);
  assert.match(h.calls[0].opts.system, /Student handwriting/);
});

test('highest known tail page cannot skip later worked-solution pages', async () => {
  const h = harness(12, { 12: 'key', 11: 'key', 10: 'key', 8: 'key', 7: 'key' });
  h.c.wsKey.pages = [9];
  await h.c.keyAutoScan(true);
  assert.deepEqual(h.calls.map(x => x.n), [12, 11, 10, 8, 7, 6]);
  assert.deepEqual(plain(h.c.wsKey.pages), [7, 8, 9, 10, 11, 12]);
});

test('unknown tail is hidden from DOM, live page selection and export until classification finishes', async () => {
  const gate = deferred(), h = harness(3, {}, { classify: async n => n === 3 ? gate.promise : 'question' });
  const pending = h.c.keyAutoScan(true); await flush();
  assert.equal(h.c.studentPages().length, 0);
  assert.ok(h.c.pages.every(p => p.wrap.style.display === 'none'));
  assert.equal(h.dom.get('keyScanStatus').hidden, false);
  gate.resolve('key'); await pending;
  assert.deepEqual(plain(h.c.studentPages().map(p => p.num)), [1, 2]);
  assert.equal(h.c.pages[2].wrap.style.display, 'none');
});

test('uncertain and low-confidence question pages get only two tries and keep the tail held', async () => {
  for (const answer of ['uncertain', { kind: 'question', confidence: 0.5 }]) {
    const h = harness(4, {}, { classify: () => answer });
    await h.c.keyAutoScan(true);
    assert.equal(h.calls.length, 2);
    assert.equal(h.c.wsKey.scanned, false);
    assert.equal(h.c.wsKey.scanPaused, true);
    assert.equal(h.c.wsKey.scanCursor, 4);
    assert.equal(h.c.studentPages().length, 0);
    await h.c.keyAutoScan(true); assert.equal(h.calls.length, 2, 'no automatic retry loop');
    await assert.rejects(h.c.keyEnsureReady(), e => e.code === 'ANSWER_KEY_NOT_READY');
  }
});

test('retry resumes the uncertain page and releases only question pages', async () => {
  let ready = false;
  const h = harness(4, {}, { classify: n => !ready ? 'uncertain' : n >= 3 ? 'key' : 'question' });
  await h.c.keyAutoScan(true); ready = true;
  await h.c.keyAutoScan(true, null, true);
  assert.deepEqual(h.calls.map(x => x.n), [4, 4, 4, 3, 2]);
  assert.deepEqual(plain(h.c.wsKey.pages), [3, 4]);
  assert.equal(h.c.wsKey.scanPending, false);
});

test('more than one batch continues automatically and never treats sixty pages as completion', async () => {
  const h = harness(132, {}, { classify: n => n >= 2 ? 'key' : 'question' });
  await h.c.keyAutoScan(true);
  assert.equal(h.calls.length, 132);
  assert.equal(h.c.wsKey.pages.length, 131);
  assert.equal(h.c.wsKey.scanned, true);
  assert.ok(h.saved.some(k => k.scanCursor === 72 && k.scanPending && !k.scanned));
});

test('saved cursor always includes provisional labels, including interruption in a later batch', async () => {
  const gate = deferred(), h = harness(80, {}, { classify: n => n === 17 ? gate.promise : n > 5 ? 'key' : 'question' });
  const first = h.c.keyAutoScan(true);
  for (let i = 0; i < 20 && h.calls.at(-1)?.n !== 17; i++) await new Promise(r => setTimeout(r, 2));
  assert.equal(h.calls.at(-1).n, 17);
  const savedBody = JSON.parse(h.c.worksheetBody());
  assert.equal(savedBody.key.scanCursor, 17);
  assert.ok(savedBody.key.scanFound.includes(18) && savedBody.key.scanFound.includes(80));
  h.c.wsEpoch++; gate.resolve('key'); await first;
  const resumed = harness(80, {}, { classify: n => n > 5 ? 'key' : 'question' });
  resumed.c.applyWorksheetBody(savedBody, {});
  await resumed.c.keyAutoScan(true);
  assert.equal(resumed.calls[0].n, 17);
  assert.equal(resumed.c.wsKey.pages.length, 75);
  assert.ok(resumed.c.wsKey.pages.includes(18));
});

test('old scanned saves repair once; current complete saves avoid duplicate model calls', async () => {
  const h = harness(4, { 4: 'key', 3: 'key' });
  h.c.applyWorksheetBody({ key: { pages: [3], rows: [], scanned: true } }, {});
  assert.equal(h.c.keyScanRequired(), true);
  await h.c.keyAutoScan(true);
  const saved = JSON.parse(h.c.worksheetBody());
  h.c.keyReset(); h.c.applyWorksheetBody(saved, {});
  assert.equal(h.c.keyScanRequired(), false);
  const n = h.calls.length; await h.c.keyAutoScan(true); assert.equal(h.calls.length, n);
});

// It used to pause for good with every page hidden, which left a one-page sheet read wrongly unusable for ever.
test('all-key predictions on the pupil’s own paper finish with every page shown, and are remembered', async () => {
  for (const count of [1, 70]) {
    const h = harness(count, {}, { classify: () => 'key' });
    await h.c.keyAutoScan(true);
    assert.deepEqual(plain(h.c.wsKey.pages), []);
    assert.equal(h.c.wsKey.scanPending, false);
    assert.equal(h.c.wsKey.scanned, true);
    assert.equal(h.c.wsKey.wholeKey, true);
    assert.equal(h.c.studentPages().length, count);
    assert.equal(JSON.parse(h.c.worksheetBody()).key.wholeKey, true);
  }
});

/* ---- No AI could be reached: that is not the same as an uncertain page. ---- */
const down = () => { throw Error('fixture offline'); };
const text = str => ({ getTextContent: async () => ({ items: [{ str, transform: [1, 0, 0, 1, 0, 700] }] }) });
const shown = h => plain(h.c.studentPages().map(p => p.num));
const set = h => { h.c.wsKey.shared = true; h.c.setterName = () => 'Mr Chung'; h.c.aiEngineName = () => 'Chung GPT'; return h; };
const own = h => { h.c.setterName = () => 'Mr Chung'; h.c.aiEngineName = () => 'Chung GPT'; return h; };

test('with no AI the pupil’s own pages show, except the ones the text check calls a key', async () => {
  const h = own(harness(5, {}, { classify: down }));
  h.c.pages[4].page = text('Answer Key');
  await h.c.keyAutoScan(true);
  assert.equal(h.calls.length, 2);
  assert.deepEqual(shown(h), [1, 2, 3, 4]);
  assert.equal(h.c.wsKey.scanPaused && h.c.wsKey.scanPending && !h.c.wsKey.scanned, true);
  assert.equal(h.c.wsKey.scanOffline, true);
  // …and a text check that calls the whole of it a key still leaves something to work on.
  const all = own(harness(2, {}, { classify: down }));
  all.c.pages.forEach(p => { p.page = text('Answer Key'); });
  await all.c.keyAutoScan(true);
  assert.deepEqual(shown(all), [1, 2]);
});

test('with no AI a set paper holds the back half of the unchecked pages, known keys and text keys, and says which', async () => {
  const h = set(harness(8, {}, { classify: down }));
  h.c.wsKey.pages = [8]; h.c.pages[3].page = text('Marking Scheme');
  await h.c.keyAutoScan(true);
  assert.deepEqual(shown(h), [1, 2, 3]);
  assert.match(h.c.keyStatusText(h.c.keyHeldPages()), /Pages 4, 5, 6, 7 are/);
});

test('a set paper with no AI never comes out blank, unless its only words say it is the key', async () => {
  for (const [count, want] of [[1, [1]], [2, [1]], [3, [1]], [4, [1, 2]]]) {
    const h = set(harness(count, {}, { classify: down })); await h.c.keyAutoScan(true);
    assert.deepEqual(shown(h), want, count + ' pages');
  }
  const key = set(harness(1, {}, { classify: down })); key.c.pages[0].page = text('Answer Key');
  await key.c.keyAutoScan(true);
  assert.deepEqual(shown(key), []);
  assert.match(key.c.keyStatusText([1]), /ask Mr Chung/);
});

test('nothing of a set paper shows before the text check has run', async () => {
  const gate = deferred(), h = set(harness(4, {}, { classify: down }));
  h.c.pages[3].page = { getTextContent: () => gate.promise };
  const scan = h.c.keyAutoScan(true); await flush();
  assert.deepEqual(shown(h), []);
  assert.equal(h.c.wsKey.scanOpen, false);
  gate.resolve({ items: [] }); await scan;
  assert.deepEqual(shown(h), [1, 2]);
});

test('the quiet retry keeps the pages on screen, and hides the key once it can be found', async () => {
  let up = false; const gate = deferred();
  const h = set(harness(8, {}, { classify: async n => { if (!up) down(); if (n === 8) await gate.promise; return n >= 5 ? 'key' : 'question'; } }));
  await h.c.keyAutoScan(true); up = true;
  assert.deepEqual(shown(h), [1, 2, 3, 4]);
  const scan = h.c.keyAutoScan(true, null, true); await flush();
  assert.deepEqual(shown(h), [1, 2, 3, 4], 'a retry in the air takes nothing away');
  gate.resolve(); await scan;
  assert.deepEqual(shown(h), [1, 2, 3, 4]);
  assert.deepEqual(plain(h.c.wsKey.pages), [5, 6, 7, 8]);
  assert.equal(h.c.wsKey.scanPending || h.c.wsKey.scanOpen || h.c.wsKey.scanOffline, false);
});

test('reopened while the AI is still down, the same pages show at once and the same ones stay back', async () => {
  const h = set(harness(6, {}, { classify: down }));
  h.c.pages[1].page = text('Suggested Answers');
  await h.c.keyAutoScan(true);
  assert.deepEqual(shown(h), [1, 3]);
  const again = set(harness(6, {}, { classify: down }));
  again.c.pages[1].page = text('Suggested Answers');
  again.c.applyWorksheetBody(JSON.parse(h.c.worksheetBody()), { sharedPdf: true });
  assert.deepEqual(shown(again), [1, 3]);
  await again.c.keyAutoScan(false);
  assert.deepEqual(shown(again), [1, 3]);
});

test('an uncertain page of a set paper is held by itself: the pages up to the last question page show', async () => {
  const h = set(harness(9, { 9: 'key', 8: 'uncertain', 7: 'key', 6: 'question' }));
  await h.c.keyAutoScan(true);
  assert.deepEqual(shown(h), [1, 2, 3, 4, 5, 6]);
  assert.equal(h.c.wsKey.scanPending, true);
  assert.equal(h.c.wsKey.scanCursor, 8, 'a retry starts at the page in doubt');
  const none = set(harness(3, {}, { classify: () => 'uncertain' }));
  await none.c.keyAutoScan(true);
  assert.deepEqual(shown(none), [1]);
  // The AI goes away half way through: what it was unsure of, and the back half of the rest, stay back.
  const half = set(harness(9, {}, { classify: n => { if (n <= 6) down(); return n === 9 ? 'uncertain' : 'blank'; } }));
  await half.c.keyAutoScan(true);
  assert.deepEqual(shown(half), [1, 2, 3, 7, 8]);
});

test('a set paper’s page in doubt never shows for a moment while a later try is still walking', async () => {
  let up = false; const seen = [], gate = deferred();
  const h = set(harness(6, {}, { classify: async n => { if (!up) down(); if (n === 3) await gate.promise; return n === 6 ? 'uncertain' : n === 1 ? 'question' : 'key'; } }));
  await h.c.keyAutoScan(true); up = true;
  const scan = h.c.keyAutoScan(true, null, true);
  for (let i = 0; i < 20 && h.calls.at(-1).n !== 3; i++) { await flush(); seen.push(...shown(h)); }
  assert.equal(h.calls.at(-1).n, 3); assert.ok(!seen.includes(6) && !seen.includes(5));
  gate.resolve(); await scan;
  assert.deepEqual(shown(h), [1]);
});

test('put to sleep after a page in doubt, a set paper picks the walk up and still holds that page', async () => {
  const h = set(harness(6, {}, { classify: n => { if (n === 5 && !h.c.woke) h.c.document.hidden = true; return n === 6 ? 'uncertain' : n === 5 ? 'key' : 'question'; } }));
  h.c.currentDocId = 'fixture';
  await h.c.keyAutoScan(true);
  assert.equal(h.c.wsKey.scanPaused, false); assert.deepEqual(shown(h), []);
  h.c.document.hidden = false; h.c.woke = true; h.c.keyRetryNow(); await h.c.keyScanJob.promise;
  assert.deepEqual(shown(h), [1, 2, 3, 4]);
  assert.equal(h.c.wsKey.scanPending, true); assert.equal(h.c.wsKey.scanCursor, 6);
});

test('a set paper called all key gives back page 1 only, and nothing where its own words and a look agree', async () => {
  const h = set(harness(3, {}, { classify: () => 'key' }));
  await h.c.keyAutoScan(true);
  assert.deepEqual(shown(h), [1]); assert.equal(h.c.wsKey.scanPending, false);
  const key = set(harness(2, {}, { classify: () => 'key' })); key.c.pages.forEach(p => { p.page = text('Answer Key'); });
  await key.c.keyAutoScan(true);
  assert.deepEqual(shown(key), []); assert.equal(key.c.wsKey.scanned, false);
  const sheet = set(harness(2, {}, { classify: () => 'question' })); sheet.c.pages.forEach(p => { p.page = text('Answer Sheet'); });
  await sheet.c.keyAutoScan(true);
  assert.deepEqual(shown(sheet), [1]); assert.equal(sheet.c.wsKey.scanned, true);
});

test('“Show my pages” is the pupil’s own paper only, and never puts a known key page back', async () => {
  const h = own(harness(4, {}, { classify: () => 'uncertain' })); h.dom.set('keyModal', { classList: { contains: () => false } });
  h.c.pages[3].page = text('Answer Key');
  await h.c.keyAutoScan(true);
  assert.deepEqual(shown(h), []);
  await h.c.keyShowMyPages(); await flush();
  assert.deepEqual(shown(h), [1, 2, 3]);
  assert.equal(h.c.wsKey.scanPending, false);
  const locked = set(harness(4, {}, { classify: () => 'uncertain' }));
  await locked.c.keyAutoScan(true); const before = shown(locked);
  await locked.c.keyShowMyPages();
  assert.deepEqual(shown(locked), before);
});

test('un-ticking one page while others are held never brings back a page the text check called a key', async () => {
  const h = own(harness(4, {}, { classify: down })); h.c.keyRefreshRows = async () => {};
  h.c.pages[3].page = text('Answer Key'); h.c.pages[1].page = text('Answer Key');
  await h.c.keyAutoScan(true);
  assert.deepEqual(shown(h), [1, 3]);
  h.c.toggleKeyPage(2, false);
  assert.deepEqual(shown(h), [1, 2, 3]);
});

test('coming back to the app, or online, resumes a check that never got an answer, but not an uncertain one', async () => {
  for (const [answer, resumes] of [['down', true], ['uncertain', false]]) {
    let up = false;
    const h = own(harness(3, {}, { classify: () => { if (up) return 'question'; if (answer === 'down') down(); return answer; } }));
    h.c.currentDocId = 'fixture';
    await h.c.keyAutoScan(true); up = true; const calls = h.calls.length;
    h.c.keyRetryNow(); if (h.c.keyScanJob) await h.c.keyScanJob.promise;
    assert.equal(h.calls.length > calls, resumes, answer);
    assert.equal(h.c.wsKey.scanPending, !resumes);
  }
});

test('a pupil asking for help sends the check out again; getting ready in the background does not', async () => {
  const h = own(harness(3, {}, { classify: down })); await h.c.keyAutoScan(true); const n = h.calls.length;
  await assert.rejects(h.c.keyEnsureReady(null, true), e => e.code === 'ANSWER_KEY_NOT_READY'); assert.equal(h.calls.length, n);
  await assert.rejects(h.c.keyEnsureReady(), e => /cannot be reached/.test(e.message)); assert.equal(h.calls.length, n + 2);
});

test('a class cannot be given a paper whose every page looks like a key until the teacher has said which are', async () => {
  const h = harness(); let writes = 0;
  const pushStart = html.indexOf('async function pushWorksheet(');
  Object.assign(h.c, {
    worksheets: [{ id: 'fixture', storagePath: 'synthetic.pdf' }], isAdmin: () => true, HINT_DEFAULT: 'nudge',
    currentDocId: null, COLLECTION: 'worksheet', ASSIGN_COLLECTION: 'assignment', ASSIGN_ROWS_MAX: 200,
    db: { collection: () => ({ doc: () => ({ get: async () => ({ exists: true, data: () => ({ storagePath: 'synthetic.pdf' }) }), set: async () => { writes++; } }) }) },
    readBody: async () => ({ key: { pages: [], rows: [], scanVersion: 2, scanned: true, wholeKey: true } })
  });
  vm.runInContext(html.slice(pushStart, html.indexOf('\n}\n', pushStart) + 3), h.c);
  const result = await h.c.pushWorksheet('fixture');
  assert.equal(result.ok, false); assert.match(result.reason, /every page looks like/); assert.equal(writes, 0);
});

/* 📌 A paper the teacher has left is checked behind the open one: same steps, its own PDF, pages and key (`options.on`). */
test('a paper that is not on the screen is checked by the same rules and never touches the one that is', async () => {
  const h = harness(2); h.c.wsKey.pages = [2]; const before = JSON.stringify(h.c.wsKey), drawn = [], cleaned = [];
  const kinds = { 6: 'key', 5: 'key', 4: 'question' };
  h.c.window.askGemini = async prompt => { const [, n, of] = prompt.match(/page (\d+) of (\d+)/); assert.equal(of, '6'); return JSON.stringify({ kind: kinds[n], confidence: 0.98 }); };
  const key = { pages: [], manualShown: [], scanFound: [], scanUnsure: [], textFlagged: null, textMaybe: [] };
  const source = { getPage: async n => ({ getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale }), render() { drawn.push(n); return { promise: Promise.resolve(), cancel() {} }; }, cleanup() { cleaned.push(n); } }) };
  const pages = [1, 2, 3, 4, 5, 6].map(num => ({ num, page: { getTextContent: async () => ({ items: [] }) } }));
  let waits = 0; const opt = { source, check() {}, ready: async () => { waits++; }, on: { key, pages, ink: [{ page: 5 }], locked: false } };
  const found = await h.c.keyScanPdf(null, opt);
  assert.deepEqual(plain(found), [6], 'a page written on is never put away'); assert.equal(found.scanComplete, true); assert.equal(found.scanBoundary, 4);
  assert.deepEqual(drawn, [6, 5, 4]); assert.deepEqual(cleaned, drawn, 'each page gives its pictures back'); assert.equal(waits, 3);
  assert.equal(JSON.stringify(h.c.wsKey), before); assert.deepEqual(h.renders, []);
});

test('manual shown pages and student handwriting survive automatic classification', async () => {
  const h = harness(6, { 6: 'key', 5: 'key', 4: 'key', 3: 'key' });
  h.c.wsKey.manualShown = [5]; h.c.annotations = [{ page: 4, text: 'student work' }];
  await h.c.keyAutoScan(true);
  assert.deepEqual(plain(h.c.wsKey.pages), [3, 6]);
  assert.ok(!h.calls.some(x => x.n === 5));
  assert.ok(h.c.studentPages().some(p => p.num === 4));
  assert.ok(h.c.studentPages().some(p => p.num === 5));
});

test('teacher key rows and locked provenance are preserved during recovery', async () => {
  const h = harness(5, { 5: 'key', 3: 'key' });
  h.c.wsKey.pages = [4]; h.c.wsKey.shared = true;
  h.c.wsKey.rows = [{ number: '1', answer: 'teacher answer' }];
  await h.c.keyAutoScan(false);
  assert.equal(h.c.keyLocked(), true);
  assert.deepEqual(plain(h.c.wsKey.pages), [3, 4, 5]);
  assert.equal(h.c.wsKey.rows[0].answer, 'teacher answer');
});

test('closing the worksheet or changing accounts prevents late results and late save writes', async () => {
  for (const change of [c => { c.wsEpoch++; }, c => { c.currentUser = { uid: 'another-user' }; }, c => c.keyReset()]) {
    const gate = deferred(), h = harness(3, {}, { classify: () => gate.promise });
    const pending = h.c.keyAutoScan(true); await flush();
    const old = h.c.wsKey; change(h.c); const saves = h.saved.length;
    gate.resolve('key'); await pending;
    assert.equal(h.saved.length, saves);
    assert.deepEqual(plain(old.pages), []);
  }
});

test('background tabs stop before the next model call and resume at the saved cursor', async () => {
  const h = harness(5, {}, { classify: n => { if (n === 5) h.c.document.hidden = true; return n >= 3 ? 'key' : 'question'; } });
  await h.c.keyAutoScan(true);
  assert.deepEqual(h.calls.map(x => x.n), [5]);
  assert.equal(h.c.wsKey.scanPaused, false);
  assert.equal(h.c.wsKey.scanCursor, 4);
  h.c.document.hidden = false;
  await h.c.keyAutoScan(true);
  assert.deepEqual(h.calls.map(x => x.n), [5, 4, 3, 2]);
});

test('classification uses its own PDF render while viewer canvases are released', async () => {
  const gate = deferred(), h = harness(2, {}, { render: () => gate.promise });
  const pending = h.c.keyAutoScan(true); await flush();
  h.c.applyKeyVisibility();
  assert.ok(h.c.pages.every(p => p.canvas.width === 0));
  gate.resolve(); await pending;
  assert.deepEqual(h.renders, [2]);
  assert.equal(h.calls.length, 1);
  assert.equal(h.c.wsKey.scanPending, false);
});

test('model unavailable never falsely completes the scan', async () => {
  const h = harness(3); h.c.aiAvailable = () => false;
  await h.c.keyAutoScan(true);
  assert.equal(h.calls.length, 0);
  assert.equal(h.c.wsKey.scanPaused, true);
  assert.equal(h.c.wsKey.scanned, false);
});

test('a pending or legacy unchecked worksheet cannot be set for the class', async () => {
  const pushStart = html.indexOf('async function pushWorksheet(');
  const pushSource = html.slice(pushStart, html.indexOf('\n}\n', pushStart) + 3);
  for (const key of [{ pages: [8], rows: [], scanned: true }, { pages: [], rows: [], scanVersion: 2, scanned: false, scanPending: true }]) {
    const h = harness(); let writes = 0;
    Object.assign(h.c, {
      worksheets: [{ id: 'fixture', storagePath: 'synthetic.pdf' }], isAdmin: () => true, HINT_DEFAULT: 'nudge',
      currentDocId: null, COLLECTION: 'worksheet', ASSIGN_COLLECTION: 'assignment', ASSIGN_ROWS_MAX: 200,
      db: { collection: () => ({ doc: () => ({ get: async () => ({ exists: true, data: () => ({ storagePath: 'synthetic.pdf' }) }), set: async () => { writes++; } }) }) },
      readBody: async () => ({ key })
    });
    vm.runInContext(pushSource, h.c);
    const result = await h.c.pushWorksheet('fixture');
    assert.equal(result.ok, false);
    assert.match(result.reason, /answer-key check/);
    assert.equal(writes, 0);
  }
});

test('new class copies inherit a completed teacher scan while legacy assignments still recover', () => {
  const start = html.indexOf('async function startAssignment(');
  const objectStart = html.indexOf('key: {', start) + 'key: '.length;
  const objectEnd = html.indexOf('\n      }', objectStart) + '\n      }'.length;
  const keyObject = html.slice(objectStart, objectEnd);
  for (const version of [undefined, 2]) {
    const h = harness();
    h.c.a = { keyPages: [8, 9], keyRows: [{ number: '8', answer: '48' }], keyScanVersion: version };
    vm.runInContext('var copiedKey = ' + keyObject + ';', h.c);
    h.c.applyWorksheetBody({ key: h.c.copiedKey }, { sharedPdf: true });
    assert.equal(h.c.keyScanRequired(), version !== 2);
    assert.equal(h.c.wsKey.shared, true);
    assert.deepEqual(plain(h.c.wsKey.pages), [8, 9]);
  }
});

test('transcription rejects truncated/malformed batches and ignores labels with no answer or working', async () => {
  const { c } = harness();
  vm.runInContext(cut('function _jsonEndIndex(', 'function _repairAIJson(') + cut('function _mkStr(', 'var MARK_VERDICTS'), c);
  const read = raw => { c.window.askGemini = async () => raw; return c.keyReadImages([{}], 'a key'); };
  await assert.rejects(read('{"rows":{"answer":"0"}}'), /KEY_FORMAT/);
  await assert.rejects(read('{"rows":[{"answer":"not complete"}'), /KEY_FORMAT/);
  assert.deepEqual(plain(await read('{"rows":[{"number":"2"},{"answer":{}},{"number":3,"answer":0}]}')),
    [{ number: '3', answer: '0', working: '', marks: '' }]);
});

test('a bad second batch cannot reuse the first four pages of an answer key', async () => {
  const { c } = harness();
  vm.runInContext(cut('function _jsonEndIndex(', 'function _repairAIJson(') + cut('function _mkStr(', 'var MARK_VERDICTS'), c);
  const pages = Array.from({ length: 5 }, () => ({}));
  const first = '{"rows":[{"number":"1","answer":"20"}]}';
  for (const last of ['', '{"rows":[', '{"rows":oops}']) {
    const replies = [first, last];
    c.window.askGemini = async () => replies.shift();
    await assert.rejects(c.keyReadImages(pages, 'a key'), /KEY_FORMAT/);
    assert.equal(replies.length, 0);
  }
  const good = [first, '{"rows":[{"number":"19","answer":"42"}]}'];
  c.window.askGemini = async () => good.shift();
  assert.deepEqual(plain(await c.keyReadImages(pages, 'a key')).map(row => row.answer), ['20', '42']);
});

test('an attached key uses its private PDF, cleans up on success and failure and never adds it to the student pages', async () => {
  const { c, renders } = harness(3);
  let destroyed = 0, fail = false;
  const canvases = [], create = c.document.createElement;
  c.document.createElement = tag => { const result = create(tag); canvases.push(result); return result; };
  c.pdfOpen = () => ({ promise: Promise.resolve({ numPages: 2, getPage: async () => ({
    getViewport: ({ scale }) => ({ width: 500 * scale, height: 700 * scale }),
    render: () => ({ promise: fail ? Promise.reject(new Error('PDF failure')) : Promise.resolve(), cancel() {} })
  }) }), destroy() { destroyed++; } });
  assert.equal((await c.keyRenderPdfImages(new Uint8Array())).length, 2);
  fail = true;
  await assert.rejects(c.keyRenderPdfImages(new Uint8Array()), /PDF failure/);
  assert.equal(destroyed, 2);
  assert.equal(renders.length, 0);
  assert.equal(c.pages.length, 3);
  assert.ok(canvases.every(canvas => canvas.width === 0 && canvas.height === 0));
});

test('a line that only talks about an answer sheet or a key is never read as the key’s own heading', () => {
  const says = text => vm.runInContext('keyPageSays', harness(1).c)(text);
  for (const t of ['Make your choice (1, 2, 3 or 4). Shade your answer on the Optical Answer Sheet.\n1. Which', 'Shade the correct oval on the Optical\nAnswer Sheet.\n1. Which', '(1, 2, 3 or 4) on the\nAnswer Sheet. (10 marks)\n1. Which', 'Write your answers in the answer sheet provided.', '一 语文应用\n选出正确的答案，把答案的号码写在括号里。', '从所提供的四个选项中选出最适当的答案']) assert.equal(says(t), '', t);
  for (const t of ['The answer key is on page 12', 'compare it with the\nmodel answer below']) assert.equal(says(t), 'maybe', t);
  for (const t of ['ANSWER KEY\n1 (3)', 'P6 science\nAnswer Key', 'Answer Sheet\n1. 3', 'Primary 5 Science Answer Sheet', 'Paper 1, Marking Scheme', 'Suggested Answers for the P6 Science Prelim', 'Worked Solutions:', 'Answer Key (OAS)', '答案\n1 (3)', '小六华文预考 答案卷', '参考答案']) assert.equal(says(t), 'key', t);
});

test('a page whose words only talk about a key is looked at: questions stay, a key goes, and with no AI it is held', async () => {
  const run = async kind => { const h = own(harness(4, {}, { classify: n => n === 2 ? kind : 'question' })); h.c.pages[1].page = text('The answer key is on page 12'); await h.c.keyAutoScan(true); return h; };
  assert.deepEqual(shown(await run('question')), [1, 2, 3, 4]);
  assert.deepEqual(shown(await run('key')), [1, 3, 4]);
  assert.deepEqual(shown(await run('uncertain')), [1, 3, 4]);
});
