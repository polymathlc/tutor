/* The rules behind saving and the shelf that need no browser: node --test tools/store-tests.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const between = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return html.slice(i, j); };

const c = vm.createContext({ LEVELS: ['P3', 'P4', 'P5', 'P6', 'S1'], SUBJECT_OK: { math: 1, science: 1 }, SHELF_MAX: 120, isFinite, shelfCleanName: n => String(n || '').trim(), shelfStampOf: v => Number(v) || 0, shelfYearOf: s => String((s && s.year) || '') });
vm.runInContext(between('function shelfNorm(raw)', 'function shelfLabel(') + between('function shelfReorder(', '/* 🗂 WHICH SHELF A PAPER IS ON'), c);
const S = (id, o = {}) => ({ id, name: id, level: 'P6', subject: 'math', year: '2026', createdAt: 1, ...o }), list = (...a) => a.map((s, i) => ({ ...(typeof s === 'string' ? S(s) : s), order: i })), ids = l => l.map(s => s.id).join();
const join = (was, want, server) => JSON.parse(JSON.stringify(c.shelfJoin(was, want, server)));

test('a shelf made on a list that could not be read takes nothing off the server', () => assert.equal(ids(join([], list('new'), list('a', 'b', 'c'))), 'a,b,c,new'));
test('two people arranging: each change goes onto the other', () => {
  const was = list('a', 'b', 'c');
  assert.equal(ids(join(was, list('a', 'c'), list('a', 'b', 'c', 'theirs'))), 'a,c,theirs', 'taken off');
  assert.equal(ids(join(was, c.shelfReorder(was, 'c', 0), list('a', 'b', 'c', 'theirs'))), 'c,a,b,theirs', 'moved');
  assert.equal(ids(join(was, c.shelfReorder(was, 'c', 0), list('a', 'c'))), 'c,a', 'one that is gone over there does not come back');
  const renamed = join(was, list('a', S('b', { name: 'WA2' }), 'c'), list(S('a', { name: 'theirs' }), 'b', 'c'));
  assert.deepEqual(renamed.map(s => s.name), ['theirs', 'WA2', 'c'], 'renamed here, renamed there');
  assert.deepEqual(renamed.map(s => s.order), [0, 1, 2]);
});
test('moving a shelf keeps its class and its year', () => { const m = c.shelfReorder(list('a', 'b'), 'b', 0); assert.equal(ids(m), 'b,a'); assert.ok(m.every(s => s.level === 'P6' && s.subject === 'math' && s.year === '2026')); });

test('a Firestore transaction has a time limit, and stands above the SDK it is for', () => {
  const src = between('/* ONE REQUEST THAT IS NEVER ANSWERED', '</script>');
  assert.ok(html.indexOf('ONE REQUEST THAT IS NEVER ANSWERED') < html.indexOf('firebase-app-compat.js'));
  class X { constructor() { this.on = {}; this.readyState = 1; } open() {} send() {} abort() { this.aborted = true; } addEventListener(n, f) { this.on[n] = f; } }
  let timers = []; const run = { XMLHttpRequest: X, Math, String, setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.at(-1); }, clearTimeout: t => { timers = timers.filter(x => x !== t); } };
  vm.runInNewContext(src, run);
  const ask = (url, body) => { timers = []; const x = new X(); x.open('POST', url, true); x.send(body); return x; };
  const at = 'https://firestore.googleapis.com/v1/projects/p/databases/(default)/documents';
  let x = ask(at + ':commit', ''); assert.equal(timers[0].ms, 12000); timers[0].f(); assert.ok(x.aborted, 'given up on, and the SDK asks again');
  ask(at + ':batchGet', '{}'); assert.equal(timers.length, 1);
  x = ask(at + ':commit', 'x'.repeat(700000)); assert.ok(timers[0].ms > 35000 && timers[0].ms < 60000, 'a heavy body has longer: ' + timers[0].ms);
  x.on.progress(); assert.deepEqual(timers.map(t => t.ms), [12000], 'an answer that is coming, slowly, is let finish');
  x.on.loadend(); assert.equal(timers.length, 0);
  ask('https://firestore.googleapis.com/google.firestore.v1.Firestore/Listen/channel?x', ''); assert.equal(timers.length, 0, 'never the line everything else is read on');
});

test('which copy of a set paper is opened', () => {
  const k = vm.createContext({ Date, JSON });
  vm.runInContext(between('function copyToOpen(', '/* A paper just learned of') + between('function blankStarterCopy(', '/* Which of a student\'s copies') + between('function stampOf(', '/* THE CLASS READS THIS FILE'), k);
  const blank = (id, at) => ({ id, assignmentId: 'a', sharedPdf: true, body: '{"annotations":[]}', createdAt: at, updatedAt: at }), worked = (id, at) => ({ ...blank(id, 1), body: '{"annotations":[{"id":"x"}]}', updatedAt: at });
  assert.equal(k.copyToOpen([]), null);
  assert.equal(k.copyToOpen([blank('late', 9), blank('first', 5)]).id, 'first', 'both devices choose the one made first');
  assert.equal(k.copyToOpen([blank('b', 1), worked('w', 5), worked('w2', 8)]).id, 'w2', 'work before a blank, the newest of it');
});

test('what this device saved is joined to an older version\u2019s body only when that one had not seen it', () => {
  let now = 1e9; const kept = new Map(), store = { get length() { return kept.size; }, key: i => [...kept.keys()][i] ?? null, getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: k => kept.delete(k) };
  const k = vm.createContext({ JSON, Math, Object, Array, Number, String, parseInt, Date: class extends Date { static now() { return now; } }, localStorage: store, currentUser: { uid: 'u' }, worksheets: [{ id: 'w', createdAt: 5 }] });
  vm.runInContext(between('function bodyParse(', 'async function readBody(') + between('function textHash(', 'function syncMake(') + between('function syncHashes(', 'function syncSeen(') + between('function stampOf(', '/* THE CLASS READS THIS FILE') + between("var LANDED_PRE =", '/* ---- Papers left before'), k);
  const body = (...a) => ({ annotations: a.map(x => typeof x === 'string' ? { id: x } : x), hints: [] }), save = (was, is) => k.landedKeep({ id: 'w', uid: 'u', payload: {}, opened: 100, base: { json: JSON.stringify(body(...was)) }, body: JSON.stringify(body(...is)) });
  const join = (theirs, opened) => !!k.landedToJoin('w', body(...theirs), { body: 'x', createdAt: 5, lastOpenedAt: opened });
  save(['old'], ['old', 'a', 'b']);
  assert.equal(join(['old', 'pad'], 100), true, 'open over there since before: ours is missing, not rubbed out');
  assert.equal(join(['old', 'a'], 100), true, 'it saw the first stroke and not the second');
  assert.equal(join(['old', 'a', 'pad'], 9e6), false, 'opened after our save: b was rubbed out there');
  assert.equal(join(['old', 'a', 'pad'], 100), false, 'and that is settled');
  save(['old'], ['old', 'a', 'b']);
  assert.equal(join(['old', 'pad'], 9e6), true, 'opened later by a third device, and this body holds nothing of ours');
  k.landedReopened('w', k.landedRead('w')); assert.equal(join(['old', 'a'], now + 900), true, 'the later opening was our own');
  assert.equal(join(['old', 'a'], now + 9e5), false, '\u2026and this one was not');
});
