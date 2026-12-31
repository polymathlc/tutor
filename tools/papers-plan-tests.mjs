/* =====================================================================
   💳 POLYMATH PAPERS' PLAN (v1.123.0): the pure half of papers-plan.js,
   where it is loaded, and what must never be in it.
     node --test tools/papers-plan-tests.mjs
   The page half, with the real server code and the real sign-in gate, is
   driven in a real browser by qa/regress/papers-plan.mjs; the server's side
   by functions/test/papers-plan-guard.test.js and, in polymathlc/cer,
   shop-function/functions/test/papers-plan.test.js.
   ===================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const P = require('../papers-plan.js');
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const code = read('papers-plan.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const TRIAL = { kind: 'trial', price: 'S$49.90', trialDays: 7, firstCharge: '7 January 2027', students: 5 };
const PAID = { ...TRIAL, kind: 'paid', trialDays: 0, firstCharge: '31 December 2026' };
const plan = over => ({ state: 'trial', ending: false, untilWords: '7 January 2027', price: 'S$49.90', ...over });

test('the gate opens for a running plan, offers the prices to everybody else, and never stands in a student’s way', () => {
  assert.equal(P.gateAnswer({ access: 'member', ready: true }), 'open');
  assert.equal(P.gateAnswer({ access: 'none', ready: true }), 'choose');
  for (const access of ['student', 'staff', 'pass']) assert.equal(P.gateAnswer({ access, ready: true }), '', access);
});

test('while cards cannot be taken nobody is shown a price: the gate goes on as it always did', () => {
  assert.equal(P.gateAnswer({ access: 'none', ready: false }), '');
  assert.equal(P.gateAnswer(null, false), '', 'no answer at all, and never a plan here');
  assert.equal(P.gateAnswer({ access: 'none', ready: false, plan: plan({ state: 'owing' }) }), 'choose', 'somebody who owes still sees what is wrong');
});

test('a dropped line is not an ended plan: a family that has had one is told it could not be checked', () => {
  assert.equal(P.gateAnswer(null, true), 'choose');
  assert.equal(P.screenOf(null), 'trouble');
  assert.equal(P.screenOf({ access: 'none', trouble: true, offer: TRIAL }), 'trouble');
  assert.equal(P.gateAnswer({ access: 'none', ready: true, trouble: true }), 'choose');
  assert.equal(P.screenOf({ access: 'none', plan: plan({ state: 'owing' }), offer: PAID }), 'owing', 'what is owed comes before a new plan');
  assert.equal(P.screenOf({ access: 'none', offer: TRIAL }), 'offer');
  assert.equal(P.screenOf({ access: 'none', plan: plan({ state: 'ended' }), offer: PAID }), 'offer');
});

test('before the card: what today costs, the first payment with its date, every month after, and how to stop', () => {
  const trial = Object.fromEntries(P.moneyLines(TRIAL));
  assert.equal(trial.Today, 'S$0.00');
  assert.equal(trial['First payment'], 'S$49.90 on 7 January 2027');
  assert.equal(trial['After that'], 'S$49.90 every month, until you cancel');
  assert.match(trial['To cancel'], /^Menu, then Plan and billing, then Cancel subscription\. Cancel in the free trial and you pay nothing$/);
  const paid = Object.fromEntries(P.moneyLines(PAID));
  assert.equal(paid.Today, 'S$49.90', 'somebody whose free days are used pays today, and is told so');
  assert.ok(!('First payment' in paid) && !/free trial/.test(JSON.stringify(paid)));
});

test('the plan in words, whatever state it is in', () => {
  assert.deepEqual(P.planWords(plan()), { title: 'Free trial', text: 'Free until 7 January 2027. Your card is then charged S$49.90 every month until you cancel.' });
  assert.deepEqual(P.planWords(plan({ ending: true })), { title: 'Free trial, cancelled', text: 'Papers stays open until 7 January 2027. You will not be charged.' });
  assert.match(P.planWords(plan({ state: 'active' })).text, /next payment of S\$49\.90 is on 7 January 2027/);
  assert.match(P.planWords(plan({ state: 'active', ending: true })).text, /No more payments will be taken/);
  assert.match(P.planWords(plan({ state: 'owing' })).text, /did not go through/);
  assert.match(P.planWords(plan({ state: 'ended' })).text, /saved papers and mistakes are still here/);
  assert.deepEqual(P.planWords(null), { title: '', text: '' });
});

test('every refusal of the server has words, and none is a code or a promise', () => {
  const codes = ['sign-in-required', 'offer-changed', 'already-opening', 'already-subscribed', 'free-for-you', 'payment-owed', 'email-needed', 'no-subscription', 'card-payments-off'];
  const said = codes.map(P.wrongWords);
  assert.equal(new Set(said).size, codes.length);
  for (const words of said.concat(P.wrongWords('anything else'), P.wrongWords())) { assert.match(words, /^[A-Z].*\.$/); assert.ok(!/refund|guarantee|undefined|-[a-z]+-/.test(words), words); }
});

test('the card is Stripe’s business: no field for one, no key, and only Stripe’s own address is followed', () => {
  assert.ok(!/cc-|cardnumber|card-number|cvc|cvv|expiry|sk_live|pk_live|js\.stripe\.com|Stripe\(/i.test(code));
  assert.deepEqual([...code.matchAll(/\.type = '(\w+)'/g)].map(m => m[1]).sort(), ['button', 'checkbox'], 'a tick box is the only thing to fill in');
  assert.ok(code.includes('/^https:\\/\\/checkout\\.stripe\\.com\\//.test(said.url)'));
  assert.ok(!/innerHTML|insertAdjacentHTML|document\.write/.test(code), 'the server’s words are written as words');
});

test('the price, the free days and the terms are the server’s: none is written in the page', () => {
  assert.ok(!/49[.\s]?90|39[.\s]?90|19[.\s]?90|4990/.test(code + read('papers-plan.css')));
  assert.ok(!/\b7 days\b|seven/i.test(code));
  assert.match(code, /offer\.terms\.lines\.forEach/);
  assert.match(code, /termsVersion: offer\.terms\.version/, 'what was read is what is agreed to');
  assert.match(code, /tick\.checked = agreed;[\s\S]*next\.disabled = busy \|\| !agreed;/, 'the box starts empty and holds the button');
});

test('only papers.html loads it, before a sign-in gate new enough to ask it; Study Buddy is as it was', () => {
  const index = read('index.html'), papers = read('papers.html'), v = index.match(/APP_VERSION = 'v([\d.]+)'/)[1];
  assert.ok(!/<(?:script|link)[^>]*papers-plan/.test(index));
  assert.ok(index.includes('access-gate.js?v=1.0.0" data-app="tutor"'));
  assert.ok(papers.includes(`<script src="papers-plan.js?v=${v}"></script>`) && papers.includes(`href="papers-plan.css?v=${v}"`));
  const gate = papers.match(/<script defer src="https:\/\/polymathlc\.github\.io\/cer\/student\/access-gate\.js\?v=(\d+)\.(\d+)\.\d+" data-app="papers">/);
  assert.ok(gate && (Number(gate[1]) > 1 || Number(gate[2]) >= 5), 'the gate knows POLYMATH_ACCESS_PLAN from 1.5.0');
  assert.equal((papers.match(/access-gate\.js\?v=/g) || []).length, 1);
  assert.ok(papers.indexOf('src="papers-plan.js') < papers.indexOf(gate[0]) && papers.indexOf('src="papers-plan.js') > papers.indexOf('src="papers-home.js'));
  const css = read('papers-plan.css').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const sel of css.match(/[^{}]+(?=\{)/g).map(s => s.trim()).filter(s => s && !s.startsWith('@')))
    for (const one of sel.split(/,(?![^(]*\))/)) assert.match(one, /\.pp[A-Z]|\.papersMember/, one);
});

test('what index.html does for a family on a plan is behind the Papers switch', () => {
  const html = read('index.html');
  for (const line of html.split('\n').filter(l => /PapersPlan/.test(l))) assert.match(line, /PAPERS_APP && !*(?:window\.)?/, line);
  assert.match(html, /if \(PAPERS_APP && window\.PapersPlan && window\.PapersPlan\.outsider\(\)\) \{\n    assignments = \[\];/, 'the class’s worksheets stay the class’s');
});
