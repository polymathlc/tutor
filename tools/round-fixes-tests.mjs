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
