/* 📱💻 The join of two devices' work on one worksheet, and the copy kept on the device, driven for real
   out of index.html. What must never happen here is a pupil's ink going missing. The whole road, with a
   real database and two real pages, is qa/regress/saving*.mjs. */
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i + a.length); assert.ok(i >= 0 && j > i, a); return html.slice(i, j); };
const store = new Map();
let full = false;
const c = vm.createContext({
  console: { warn() {}, error() {} }, JSON, Math, Object, Array, String, Number, Date, Promise, setTimeout, clearTimeout,
  STORAGE_DIR: 'tutor-worksheets', annotations: [], hints: [], currentDocId: 'w1', wsEpoch: 1, docName: 'Beads', currentUser: { uid: 'kid' },
  stampOf: t => t || 0, bodyByteLength: s => s.length, $: () => null, navigator: { onLine: true }, window: { addEventListener() {} }, document: { addEventListener() {} },
  localStorage: { key: i => [...store.keys()][i] ?? null, get length() { return store.size; }, getItem: k => store.has(k) ? store.get(k) : null, removeItem: k => { store.delete(k); },
    setItem: (k, v) => { if (full && v.length > full) throw new Error('QuotaExceededError'); store.set(k, String(v)); } }
});
vm.runInContext(cut('function bodyStoragePath(', 'function worksheetBody()') + cut('function bodyParse(', 'async function readBody(') +
  cut('/* ================= TWO DEVICES', '/* ================= End of two devices') + cut('function bodyMoved(', '/* ONE CHECKED WRITE') +
  cut('/* ================= AUTO-SAVE', '/* THE ONE WAY OFF A PAPER'), c);
const pen = (id, x = 1) => ({ id, page: 1, type: 'pen', points: [{ x, y: 1 }, { x: x + 5, y: 2 }] });
const text = (id, t, y = 100) => ({ id, page: 1, type: 'text', x: 10, y, h: 20, text: t });
const body = (annotations, more = {}) => ({ annotations, hints: [], gone: [], marking: { items: [], runAt: null, unread: [] }, chat: [], key: { pages: [], rows: [] }, ...more });
const ids = m => Array.from(m.annotations, a => a.id);
// `was` is the body both sides started from.
const join = (ours, theirs, was, hold) => c.bodyMerge(ours, theirs, was ? c.bodyHashes(was) : null, hold);

test('writing on two devices is all there, and the join knows who still has to save', () => {
  const was = body([pen('a')]);
  let m = join(body([pen('a'), pen('mine')]), body([pen('a'), pen('theirs')]), was);
  assert.deepEqual(ids(m).sort(), ['a', 'mine', 'theirs']); assert.equal(m.fromUs, true); assert.equal(m.fromThem.ink, true);
  m = join(body([pen('a')]), body([pen('a'), pen('theirs')]), was);
  assert.deepEqual(ids(m), ['a', 'theirs']); assert.equal(m.fromUs, false, 'an idle page has nothing to send back');
  m = join(body([pen('a')]), body([pen('a')]), was);
  assert.equal(m.fromUs, false); assert.equal(m.fromThem.any, false);
});

test('a stroke rubbed out stays out, on whichever side it was rubbed out', () => {
  const was = body([pen('a'), pen('b')]);
  let m = join(body([pen('a')], { gone: ['b'] }), body([pen('a'), pen('b'), pen('t')]), was);
  assert.deepEqual(ids(m), ['a', 't']); assert.ok(m.gone.includes('b'));
  m = join(body([pen('a'), pen('b'), pen('m')]), body([pen('a')], { gone: ['b'] }), was);
  assert.deepEqual(ids(m), ['a', 'm']); assert.ok(m.gone.includes('b'));
});

test('in doubt, ink is kept', () => {
  const was = body([pen('a'), pen('b')]);
  assert.ok(ids(join(body([pen('a')], { gone: ['b'] }), body([pen('a'), pen('b', 90)]), was)).includes('b'), 'rubbed out here, moved there');
  assert.ok(ids(join(body([pen('a'), pen('b', 90)]), body([pen('a')], { gone: ['b'] }), was)).includes('b'), 'moved here, rubbed out there');
  assert.ok(ids(join(body([pen('a')]), body([pen('a')], { gone: ['b'] }), body([pen('a')]))).length === 1);
  // Put back with undo after it had been rubbed out and saved.
  const m = join(body([pen('a'), pen('b')]), body([pen('a')], { gone: ['b'] }), body([pen('a')]));
  assert.ok(ids(m).includes('b')); assert.ok(!m.gone.includes('b'), 'and it is no longer on the list of what is gone');
});

test('an older version of the app, which says nothing about what was rubbed out, drops nothing', () => {
  const was = body([pen('a'), pen('b')]), old = body([pen('a'), pen('old')]); delete old.gone;
  let m = join(body([pen('a'), pen('b')]), old, was);
  assert.deepEqual(ids(m).sort(), ['a', 'b', 'old']); assert.equal(m.fromUs, true, 'and what it lost is sent back');
  m = join(body([pen('a')], { gone: ['b'] }), { ...old, annotations: [pen('a'), pen('b')] }, body([pen('a')]));
  assert.deepEqual(ids(m), ['a'], 'a stroke rubbed out here does not come back out of its stale page');
});

test('one text box, two answers: the longer when it holds the other, both when they differ', () => {
  const was = body([text('t', '24')]);
  assert.equal(join(body([text('t', '24 beads')]), body([text('t', '24 beads in each')]), was).annotations[0].text, '24 beads in each');
  let m = join(body([text('t', '24 beads')]), body([text('t', '18 beads')]), was);
  assert.deepEqual(Array.from(m.annotations, a => a.text), ['24 beads', '18 beads']);
  assert.notEqual(m.annotations[0].id, m.annotations[1].id); assert.ok(m.annotations[1].y >= m.annotations[0].y + 20, 'not on top of each other');
  assert.equal(join(body([text('t', '24')]), body([text('t', '18')]), was).annotations.length, 1, 'only they changed it');
  m = join(body([text('t', '24')]), body([text('t', '18')]), was, { t: 1 });
  assert.equal(m.annotations[0].text, '24', 'the box being typed in is never replaced');
});

test('the same objects stay on the page, so a caret or a finger is not left on nothing', () => {
  const mine = pen('mine'), a = pen('a'), was = body([pen('a')]);
  const m = join(body([a, mine]), body([pen('a'), pen('t')]), was);
  assert.equal(m.annotations.find(x => x.id === 'a'), a); assert.equal(m.annotations.find(x => x.id === 'mine'), mine);
});

test('a photo pasted on one device goes under what was written on the other', () => {
  const was = body([pen('a')]), photo = { id: 'p', page: 1, type: 'image', src: 'x' };
  assert.deepEqual(ids(join(body([pen('a'), pen('ink')]), body([pen('a'), photo, pen('onphoto')]), was)), ['a', 'p', 'ink', 'onphoto']);
});

test('the newest marking run wins, and an untouched one never beats a new one', () => {
  const run = (n, at) => ({ items: [{ number: String(n), verdict: 'correct' }], runAt: at, unread: [] }), was = body([]);
  assert.equal(join(body([], { marking: run(1, 5) }), body([], { marking: run(2, 9) }), was).marking.runAt, 9);
  assert.equal(join(body([], { marking: run(1, 12) }), body([], { marking: run(2, 9) }), was).marking.runAt, 12);
  const old = body([], { marking: run(1, 50) });
  assert.equal(join(body([], { marking: run(1, 50) }), body([]), old).marking.runAt, null, 'started again over there');
  assert.equal(join(body([], { marking: run(1, 5) }), body([], { marking: run(2, 9) }), was, { '#marking': 1 }).marking.runAt, 5, 'a run on the go is left alone');
});

test('hints and the chat keep both sides', () => {
  const h = (id, at, shown = 1) => ({ id, page: 1, at, shown, rungs: [1, 2, 3] }), say = t => ({ who: 'me', text: t });
  const was = body([], { hints: [h('h1', 1)], chat: [say('hello')] });
  const m = join(body([], { hints: [h('h1', 1, 2), h('h3', 9)], chat: [say('hello'), say('mine')] }), body([], { hints: [h('h1', 1, 3), h('h2', 5)], chat: [say('hello'), say('theirs')] }), was);
  assert.deepEqual(Array.from(m.hints, x => x.id), ['h1', 'h2', 'h3']); assert.equal(m.hints[0].shown, 3, 'the most that was read');
  assert.deepEqual(Array.from(m.chat, x => x.text), ['hello', 'theirs', 'mine']);
});

test('in doubt an answer-key page stays hidden', () => {
  const key = (pages, more = {}) => ({ pages, rows: [], scanned: true, scanPending: false, ...more }), was = body([], { key: { pages: [], rows: [] } });
  const m = join(body([], { key: key([8]) }), body([], { key: key([9], { manualShown: [8] }) }), was);
  assert.deepEqual(Array.from(m.key.pages), [8, 9]);
  assert.deepEqual(Array.from(join(body([], { key: key([8]) }), body([], { key: key([]) }), body([], { key: key([8]) })).key.pages), [], 'only they changed it: their choice');
});

test('what the server moved on from is seen without a version number', () => {
  const at = (d, json) => c.syncMake('w1', d, json, [], {});
  assert.equal(c.bodyMoved({ body: 'x' }, at({}, 'x')), false); assert.equal(c.bodyMoved({ body: 'y' }, at({}, 'x')), true);
  assert.equal(c.bodyMoved({ body: '' }, at({}, '')), false); assert.equal(c.bodyMoved({}, at({}, '')), false);
  const fixed = 'tutor-worksheets/w1.body.json';
  assert.equal(c.bodyMoved({ body: '', bodyPath: fixed, updatedAt: 5 }, at({ bodyPath: fixed, updatedAt: 5 }, 'big')), false);
  assert.equal(c.bodyMoved({ body: '', bodyPath: fixed, updatedAt: 6 }, at({ bodyPath: fixed, updatedAt: 5 }, 'big')), true, 'an older version writes over the one file');
  assert.equal(c.bodyMoved({ body: '', bodyPath: 'tutor-worksheets/w1.body.k2.json' }, at({ bodyPath: 'tutor-worksheets/w1.body.k1.json' }, 'big')), true);
});

test('the copy on the device says truthfully whether it was kept, and is never a part dressed as the whole', () => {
  store.clear(); full = false;
  const was = body([pen('a')]);
  const page = b => { c.worksheetBody = () => JSON.stringify(b); c.wsSync = c.syncMake('w1', {}, JSON.stringify(was), ['a'], {}); };
  page(body([pen('a'), pen('new')]));
  assert.equal(c.localBackupWrite('w1'), true); assert.equal(c.copyKept, true);
  assert.equal(JSON.parse(JSON.parse(store.get('polymath.tutor.unsaved:w1')).body).annotations.length, 2);
  c.localBackupClear('w1'); assert.equal(store.size, 0);
  // Too big whole (a pasted photo already on the server): only what the server lacks, under another key.
  const photo = { id: 'a', type: 'image', src: 'x'.repeat(c.LOCAL_BACKUP_MAX) };
  was.annotations = [photo]; page(body([photo, pen('new')]));
  assert.equal(c.localBackupWrite('w1'), true);
  assert.equal(store.has('polymath.tutor.unsaved:w1'), false, 'an older version would put a part back as the whole page');
  const kept = JSON.parse(store.get('polymath.tutor.unsavedPart:w1')), put = c.bodyMerge(JSON.parse(kept.body), was, kept.base);
  assert.deepEqual(ids(put), ['a', 'new']);
  store.clear(); full = 10; assert.equal(c.localBackupWrite('w1'), false); assert.equal(c.copyKept, false); full = false;
});

test('one tab\'s save does not throw away another tab\'s unsaved work', () => {
  store.clear();
  const was = body([pen('a')]), base = c.bodyHashes(was);
  store.set('polymath.tutor.unsaved:w1', JSON.stringify({ tab: 'another', at: 1, uid: 'kid', body: JSON.stringify(body([pen('a'), pen('other')])), base }));
  c.localBackupClear('w1'); assert.equal(store.size, 1);
  c.worksheetBody = () => JSON.stringify(body([pen('a'), pen('mine')])); c.wsSync = c.syncMake('w1', {}, JSON.stringify(was), ['a'], {});
  c.localBackupWrite('w1');
  assert.equal(store.size, 2, 'each tab keeps its own copy');
  c.localBackupClear('w1'); assert.equal(store.size, 1, 'our save landed: theirs is still there');
  c.localBackupWrite('w1');
  assert.deepEqual(ids(c.joinDeviceCopies('w1', was).body), ['a', 'mine', 'other'], 'and opening the paper puts both back');
  const newer = JSON.stringify({ tab: 'another', at: 2, uid: 'kid', body: JSON.stringify(body([pen('a'), pen('later')])), base });
  store.set('polymath.tutor.unsaved:w1', newer);
  c.localBackupClear('w1'); assert.deepEqual([...store.values()], [newer], 'what that tab wrote since is not ours to clear');
});

test('a save that landed without its answer is known on the next opening: what was rubbed out or put right since stays so', () => {
  store.clear();
  const base = body([pen('a')]), sent = body([pen('a'), pen('b'), text('t', '72 / 3 = 23')]), raw = JSON.stringify(sent), now = body([pen('a'), text('t', '72 / 3 = 24')]);
  c.wsSync = c.syncMake('w1', {}, JSON.stringify(base), ['a'], {}); c.wsSync.sent.push({ mark: c.bodyMark(raw), ids: [], gone: [] });
  c.worksheetBody = () => JSON.stringify(now); c.localBackupWrite('w1');
  const put = c.joinDeviceCopies('w1', sent, {}, raw).body;
  assert.deepEqual(ids(put), ['a', 't']); assert.equal(put.annotations[1].text, '72 / 3 = 24'); assert.ok(put.gone.includes('b'));
  // Somebody else's writing on the server is not ours: joined, never rubbed out.
  const other = body([pen('a'), pen('theirs')]);
  assert.deepEqual(ids(c.joinDeviceCopies('w1', other, {}, JSON.stringify(other)).body).sort(), ['a', 't', 'theirs']);
  store.clear();
});

test('a copy belongs to the account that wrote it', () => {
  store.clear();
  const was = body([pen('a')]), base = c.bodyHashes(was);
  store.set('polymath.tutor.unsaved:w1', JSON.stringify({ tab: 'x', at: 1, uid: 'somebody else', body: JSON.stringify(body([pen('a'), pen('theirs')])), base }));
  assert.equal(c.joinDeviceCopies('w1', was).changed, false);
  store.set('polymath.tutor.unsaved:w1', JSON.stringify({ tab: 'x', at: 1, uid: 'kid', body: JSON.stringify(body([pen('a'), pen('mine')])), base }));
  assert.deepEqual(ids(c.joinDeviceCopies('w1', was).body), ['a', 'mine']);
});

test('a pupil who never pauses is still saved, and a failing save is counted from the last try', () => {
  c.saveFails = 0; c.dirtySince = Date.now(); assert.ok(Math.abs(c.autoSaveWait() - c.AUTOSAVE_DELAY) < 50);
  c.dirtySince = Date.now() - c.AUTOSAVE_LATEST + 400; assert.ok(c.autoSaveWait() <= 400);
  c.saveFails = 3; c.lastTryAt = Date.now() - 60000; assert.equal(c.autoSaveWait(), 0); c.saveFails = 0;
});
