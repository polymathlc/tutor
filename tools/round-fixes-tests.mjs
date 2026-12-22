/* Faults a full test of the app found on 22 Dec 2026, each pinned so it stays fixed. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fn = name => { const at = html.search(new RegExp('(async )?function ' + name + '\\(')); assert.ok(at >= 0, name); return html.slice(at, html.indexOf('\n}\n', at) + 2); };

test('opening a worksheet ends quietly: nothing after the catch names a variable that is not there', () => {
  assert.doesNotMatch(fn('openWorksheet'), /\bmsg\b/);
});
test('the silence timer\'s own abort is not taken for ChatGPT\'s refusal (a DOMException carries a numeric code)', () => {
  const src = fn('_aiStreamAsk');
  assert.match(src, /typeof e\.code === "string" && e\.code/);
  assert.doesNotMatch(src, /e\.askRoute \|\| e\.code\)/);
});
test('the score in a tick has no layer of its own, which Safari paints elsewhere inside a foreignObject', () => {
  const rules = [...html.matchAll(/^\s*\.markPin[^{]*\{([^}]*)\}/gm)].map(m => m[1]).join(';');
  assert.ok(rules.length > 100);
  assert.doesNotMatch(rules, /opacity|filter|transform|will-change/);
});
test('a live lesson ends when its own clock does, in both interfaces', () => {
  assert.match(fn('classicHandleLiveEvent'), /liveMaxSeconds\(\) \* 1000/);
  assert.match(fn('handleLiveEvent'), /liveMaxSeconds\(\) \* 1000/);
});

/* The second round: the live tutor, voice typing and the public sample page. */
const sampleJs = fs.readFileSync(new URL('../sample.js', import.meta.url), 'utf8');
test('a listener\'s noises are the same on the sample page as in the app, and a question is never one of them', () => {
  const app = /var LIVE_BACKCHANNEL_RE = (\/.*\/i);/.exec(html)[1], page = /const BACKCHANNEL = (\/.*\/i);/.exec(sampleJs)[1];
  assert.equal(page, app);
  const noise = new Function('text', html.slice(html.indexOf('var LIVE_BACKCHANNEL_RE'), html.indexOf('function liveBackchannel')) + fn('liveBackchannel') + ';return liveBackchannel(text);');
  for (const t of [' okay lah', ' orh', ' can can', ' 好', ' 好的，谢谢', ' yes please', ' mm-hmm', ' oh okay, got it.', ' ']) assert.ok(noise(t), t);
  for (const t of [' no', ' wait', ' okay but why', ' can you help me', ' can’t we divide', ' right angle', ' please wait', ' or should I add', ' 好难', ' 是不是', ' 对不起', ' question 2']) assert.ok(!noise(t), t);
  const t = Date.now(); noise('嗯'.repeat(3000) + 'x'); noise('okay '.repeat(700) + 'x'); assert.ok(Date.now() - t < 300, 'and never slow');
});
test('a reply that breaks off: the whole sentences in hand are said, never the broken one', () => {
  const off = new Function('rest', 'spoken', 'var liveSpeechText = function (t) { return String(t).replace(/\\[\\[[\\s\\S]*?\\]\\]/g, " ").replace(/\\[\\[[\\s\\S]*$/, " ").trim(); };' +
    'var LIVE_LOST = "LOST";' + fn('liveBrokenOff') + ';return liveBrokenOff(rest, spoken);');
  assert.equal(off('Share them equally. What would you wri', 'x'), 'Share them equally. LOST');
  assert.equal(off('Then divide. ', 'x'), 'Then divide. LOST');
  assert.equal(off('Look first. The rope is 2.', ''), 'Look first. LOST', '"2." may have been 2.5');
  assert.equal(off('Look at 2.5 kg, e.g. the first', ''), '', 'no whole sentence, nothing said yet: the ordinary sentence is used');
  assert.equal(off('', 'x'), 'LOST'); assert.equal(off('[[work p1 1,2 | a', 'x'), 'LOST'); assert.equal(off('先看题目。再', 'x'), '先看题目。 LOST');
});
test('every rule that lets the tutor write on the page says which number is down', () => {
  const rules = html.split('[[work p').slice(1).filter(part => /^\d \d+,\d+ \| 3 units = 12 \| 1 unit = 12 ÷ 3/.test(part));
  assert.equal(rules.length, 3); for (const r of rules) assert.match(r.slice(0, 700), /first (?:number )?is how far down the page \(0 top, 1000 bottom\), the second how far across \(0 left, 1000 right\)/);
});
test('a link copied by somebody with two Google accounts is a link to a paper, and a folder is still a folder', () => {
  const check = new Function('raw', 'var window = { URL: URL }, PAPER_HOSTS = ["drive.google.com", "docs.google.com"];' + fn('paperLinkCheck') + ';return paperLinkCheck(raw);');
  assert.ok(check('https://drive.google.com/file/u/1/d/1AbCdEfGhIjKlMnOpQrSt/view').ok);
  assert.match(check('https://drive.google.com/drive/u/0/folders/1AbCdEfGhIjKlMnOpQrSt').why, /folder/);
});
test('the deploy is tried again only while nothing has been deployed', () => {
  const yml = fs.readFileSync(new URL('../.github/workflows/deploy-functions.yml', import.meta.url), 'utf8');
  assert.match(yml, /for try in 1 2 3; do/); assert.match(yml, /successful \(create\|update\|delete\) operation[\s\S]{0,220}?exit 1/); assert.doesNotMatch(yml, /deploy[^#]*--force/);
});
