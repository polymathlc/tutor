/* The small rules behind hints and Ask, driven without a page. The behaviours on screen are in qa/regress/help-*.mjs. */
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function cut(a, b) { const i = html.indexOf(a), j = html.indexOf(b, i + a.length); assert.ok(i >= 0 && j > i, a); return html.slice(i, j); }

test('the arithmetic check speaks only when it is sure', () => {
  const c = vm.createContext({});
  vm.runInContext('var MTH_ARITH_TOL = 1e-9;' + cut('function mthArithNorm(', '/* ---- The symbol palette ----'), c);
  const ok = s => { const r = c.mthArith(s); return r && r.ok; };
  for (const s of ['12 × 5 = 60', '10 ÷ 4 = 2.5', '1,200 + 300 = 1500', '3/4 = 0.75', '0.1 + 0.2 = 0.3']) assert.equal(ok(s), true, s);
  for (const s of ['12 × 5 = 70', '10 ÷ 4 = 2.4', '10 ÷ 3 = 3', '20 ÷ 3 = 6.8', '3.33 × 3 = 10']) assert.equal(ok(s), false, s);
  // Mixed numbers and rounded quotients: the tutor's to judge.
  for (const s of ['1 1/2 = 1.5', '10 ÷ 3 = 3 1/3', '10 ÷ 3 = 3.33', '20 ÷ 3 = 6.67', '20 ÷ 3 = 6.66', '1 ÷ 8 = 0.13']) assert.equal(ok(s), null, s);
});

test('a failed call names engines to the teacher only', () => {
  const said = 'ChatGPT: out of credit (quota) · Gemini: 503';
  const make = (admin, onLine = true) => { const c = vm.createContext({ isAdmin: () => admin, currentUser: {}, navigator: { onLine } }); vm.runInContext(cut('function aiFailText(', '/* ================= End AI request deadlines'), c); return c.aiFailText; };
  assert.equal(make(true)(new Error(said)), said);
  const kid = make(false), of = (message, extra) => Object.assign(new Error(message), extra);
  for (const e of [of(said), of('Unexpected token S in JSON', { name: 'SyntaxError' }), of('This check took too long.', { name: 'TimeoutError' }), undefined]) assert.doesNotMatch(kid(e), /ChatGPT|Gemini|quota|JSON|token/i);
  assert.match(make(false, false)(of(said)), /offline/);
  assert.equal(kid(of('The answer key is still being read.', { code: 'ANSWER_KEY_NOT_READY' })), 'The answer key is still being read.');
});

test('a turn belongs to its worksheet, and an old reply cannot put down a new one', () => {
  const c = vm.createContext({ wsEpoch: 1, aiBusy: false });
  vm.runInContext(cut('var aiTurn = null;', '/* ⚡ EVERY PAGE AT ONCE'), c);
  const a = c.aiTurnStart(); assert.equal(c.aiTurnTaken(), true);
  c.wsEpoch = 2; assert.equal(c.aiTurnTaken(), false);
  const b = c.aiTurnStart(); c.aiTurnEnd(a); assert.equal(c.aiTurnTaken(), true, 'the old one ending changes nothing');
  c.aiTurnEnd(b); assert.equal(c.aiBusy, false);
});
