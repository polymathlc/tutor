// 👥 Who is on an account: nobody is dropped from it, and nobody is asked again because of a slow line.
// The functions are cut out of index.html and run; the browser half is qa/regress/people-signin.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const src = html.slice(html.indexOf('var PEOPLE_COL ='), html.indexOf('/* ---- WHO IS WORKING RIGHT NOW ----'));
const save = html.slice(html.indexOf('function onboardMerge('), html.indexOf('/* The write itself. The row is read again first'));
function page(gets) {
  const store = new Map(), asked = [];
  const ctx = { console: { warn() {} }, setTimeout: (fn, ms) => setTimeout(fn, Math.min(ms, 5)), clearTimeout, Promise, JSON, Date, Error, Math, Object, String, Number, Array, parseInt,
    localStorage: new Proxy({}, { get: (_, k) => k === 'setItem' ? (a, b) => store.set(a, String(b)) : k === 'getItem' ? a => store.has(a) ? store.get(a) : null : k === 'removeItem' ? a => store.delete(a) : store.get(k), ownKeys: () => [...store.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }),
    db: { collection: () => ({ doc: () => ({ get: opts => { asked.push(opts); const g = gets.shift(); return g instanceof Error ? Promise.reject(g) : Promise.resolve({ exists: !!g, data: () => g, metadata: { hasPendingWrites: !!(g && g.__pending) } }); } }) }) } };
  vm.createContext(ctx); vm.runInContext(src + save, ctx); return { ctx, store, asked };
}
const plain = x => JSON.parse(JSON.stringify(x));
const A = { name: 'Mei', level: 'P5', subject: 'math' }, B = { name: 'Jun', level: 'P3', subject: 'science' };

test('answering never drops a child, and nobody changes places', () => {
  const { ctx } = page([]), names = (row, answers) => plain(ctx.onboardMerge(row, answers)).map(s => s.name).join();
  assert.equal(names([A, B], [{ was: '', name: 'Tan Parent', level: 'P5', subject: 'math' }]), 'Mei,Jun,Tan Parent', 'the bug: one child named after the Google account used to replace both');
  assert.equal(names([A, B], [{ was: 'Jun', name: 'Jun Wei', level: 'P4', subject: 'math' }, { was: 'Mei', name: 'Mei', level: 'P5', subject: 'math' }]), 'Mei,Jun Wei', 'a corrected name is the same child');
  assert.deepEqual(plain(ctx.onboardMerge([B], [{ was: 'Jun', name: 'Jun', level: 'P4', subject: 'both' }]))[0], { name: 'Jun', level: 'P4', subject: 'both' }, 'the newer level is kept');
  assert.equal(names([A, B], []), 'Mei,Jun'); assert.equal(names([], [{ was: '', name: 'New', level: 'P5', subject: 'math' }]), 'New');
  assert.equal(plain(ctx.onboardMerge([A, B], Array.from({ length: 9 }, (_, i) => ({ was: '', name: 'n' + i, level: 'P5', subject: 'math' })))).length, 8, 'still eight at most, the ones there first');
});

test('only the server can say a family has not answered', async () => {
  const { ctx, asked } = page([new Error('offline'), new Error('from cache'), { tutorOnboard: { v: 2, students: [A, B] } }]);
  const got = await ctx.rosterAsk('u1', () => false);
  assert.equal(got.profile.tutorOnboard.students.length, 2, 'a failed read is asked again, not taken for "no answer"');
  assert.deepEqual(plain(asked), Array(3).fill({ source: 'server' }));
  assert.deepEqual(plain(await page([null]).ctx.rosterAsk('u1', () => false)), { profile: null }, 'the server saying "no row" is an answer');
  const own = row => ({ ...row, __pending: true });       // answered with this device's own writes on top, still on their way
  assert.equal((await page([own({ tutorLastSeen: 1 }), { tutorOnboard: { v: 2, students: [A, B] } }]).ctx.rosterAsk('u1', () => false)).profile.tutorOnboard.students.length, 2, 'a row that is only what this device is still sending is no answer');
  assert.ok((await page([own({ tutorOnboard: { v: 2, students: [A] } })]).ctx.rosterAsk('u1', () => false)).profile.tutorOnboard, '…and one with the answers in it is');
  assert.equal(await page([new Error('x')]).ctx.rosterAsk('u1', () => true), null, 'nothing is asked for somebody who has left');
  assert.equal(await page([new Error('x'), new Error('x')]).ctx.rosterAsk('u1', () => false, 2), null, 'and the practice session gives up');
});

test('the children a device remembers are one account’s, whole, and gone at sign-out', () => {
  const { ctx, store } = page([]); ctx.myStudents = [A, B]; ctx.rosterRemember('u1');
  assert.equal(plain(ctx.rosterRemembered('u1')).length, 2); assert.equal(ctx.rosterRemembered('u2'), null);
  ctx.myStudents = [{ name: 'Half', level: '', subject: '' }]; ctx.rosterRemember('u3'); assert.equal(ctx.rosterRemembered('u3'), null, 'a child with no level is not enough to go on');
  store.set('other', 'kept'); ctx.rosterForget(); assert.deepEqual([...store.keys()], ['other']);
  assert.match(html, /usageStop\(\);\n\s*rosterForget\(\);/, 'the auth hook forgets them when somebody signs out');
});
