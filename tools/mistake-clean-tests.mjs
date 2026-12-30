/* ✨ MISTAKE CLEAN (v1.107.0): the line every filed mistake goes down.
   mistake-clean.js knows nothing of Firebase, so the WHOLE of it runs here on
   stand-ins: a reader, an artist, a checker, a store and a clock. No AI, no
   network, no browser. What the pixels look like is
   tools/mistake-clean-browser-check.mjs; what the server says is
   functions/test/mistake-clean-service.test.js.
   Run: node --test tools/mistake-clean-tests.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const html = read('index.html');
const ctx = vm.createContext({ console, setTimeout, clearTimeout });
vm.runInContext(read('mistake-clean.js'), ctx);
const MC = ctx.MistakeClean, P = MC.pure;
const plain = v => JSON.parse(JSON.stringify(v));
const settle = async () => { for (let i = 0; i < 400; i++) await new Promise(r => setImmediate(r)); };

/* The world a line runs in. `script` says how each stand-in answers. */
function world(script = {}) {
  const store = {}, files = {}, log = [], gone = [];
  let clock = Date.UTC(2026, 11, 22, 4), uid = 'pupil', serial = 0;
  const w = { store, files, log, gone, drained: [], painted: [], tick: ms => { clock += ms; }, signOut: () => { uid = ''; }, become: u => { uid = u; }, get now() { return clock; } };
  w.file = (id, extra) => { store[id] = { id, number: '7', question: 'Name the part labelled X.', imagePath: 'm/' + id + '.jpg', shot: 'question', blocks: [], clean: P.fresh(), ...extra };
    (P.pathsOf(store[id])).forEach(p => { files[p] = 'cut:' + p; }); return store[id]; };
  const figure = (extra) => ({ blocks: [{ type: 'text', text: 'Name the part labelled X.' }, { type: 'image', page: 1, box: [100, 100, 500, 900], ...extra }], qbox: null, qpage: 1 });
  const same = { w: 400, h: 200, ink: Array.from({ length: 256 }, (_, i) => i % 5 === 0 ? 1 : 0) };
  w.same = same;
  const host = {
    uid: () => uid, byId: id => store[id] || null, now: () => clock, warn: (a, e) => log.push('warn ' + ((e && e.message) || a)),
    source: async m => { log.push('source ' + m.id); return script.source ? script.source(m) : { shots: [{ canvas: 'page' }], band: 'band:' + m.id, release: () => log.push('release ' + m.id) }; },
    ask: async (action, payload) => { log.push('ask ' + action); w.lastAsk = { action, payload }; (w.asks = w.asks || []).push({ action, payload });
      if (script.ask) { const said = await script.ask(action, payload, w); if (said) return said; }
      return { engine: 'openai', model: 'reader', result: action === 'read' ? figure() : action === 'refine' ? { clean: true } : { faithful: true, differences: [] } }; },
    jpeg: c => ({ mimeType: 'image/jpeg', data: 'J' + c }), inline: u => ({ mimeType: 'image/png', data: String(u) }),
    build: r => r, crop: (c, box, whole, options) => { log.push('crop' + (whole ? ' whole' : options ? ' options' : '')); return script.crop ? script.crop(box, whole) : 'cut' + (++serial); },
    trim: async (u, box) => { log.push('trim'); return u + ':trimmed'; }, needsFigure: t => /diagram below/.test(t),
    upload: async (u, name) => { if (script.upload && !script.upload(u, name)) return ''; const p = 'm/' + name; files[p] = u; return p; },
    load: async p => { if (!files[p]) throw new Error('no file ' + p); return files[p]; },
    remove: async p => { gone.push(p); delete files[p]; },
    links: async patch => { if (patch.imagePath) patch.imageUrl = 'https://' + patch.imagePath; },
    save: async (id, patch) => { if (!store[id]) throw new Error('not found'); log.push('save ' + Object.keys(patch).sort().join(',')); (w.saved = w.saved || []).push(plain(patch)); },
    changed: (m, pictures) => { if (m) w.painted.push(m.id + (pictures ? '*' : '')); }, drained: (n, stopped) => w.drained.push([n, stopped]),
    draw: async (prompt, url, avoid) => { log.push('draw ' + (avoid || '-')); w.prompt = prompt; if (script.draw) return script.draw(avoid, url, w); return { url: 'drawn(' + url + ')', engine: avoid === 'openai' ? 'gemini' : 'openai' }; },
    finish: async (url) => 'fin(' + url + ')', measure: async u => (script.measure ? script.measure(u) : same), basePrompt: 'BASE'
  };
  if (script.latest) host.latest = async id => script.latest(id, w);
  w.host = host;
  w.line = MC.create(host);
  return w;
}

test('a mistake goes all the way: read, cut, redrawn, checked, and the paper\'s cut kept behind the clean one', async () => {
  const w = world();
  w.file('a');
  assert.equal(w.line.add(['a']), 1);
  await settle();
  const m = w.store.a, fig = m.blocks[1];
  assert.equal(m.clean.state, 'done');
  assert.equal(m.clean.by, 'openai');
  assert.equal(m.blocks[0].text, 'Name the part labelled X.');
  assert.match(w.files[fig.path], /^fin\(drawn\(cut1\)\)$/, 'the clean one is what is shown');
  assert.equal(w.files[fig.orig], 'cut1', 'the paper\'s own is one tap away');
  assert.ok(!fig.todo && !fig.kept);
  assert.equal(m.imagePath && w.files[m.imagePath], 'band:a', 'the whole question, cut by its printed number, stands behind the blocks');
  assert.ok(!m.imageOrig, 'and is not redrawn: nobody is shown it');
  assert.deepEqual(w.log.filter(l => /^(ask|draw)/.test(l)), ['ask read', 'ask refine', 'draw -', 'ask compare']);
  assert.ok(w.log.includes('release a'), 'the page canvases are let go');
  assert.deepEqual(w.gone, ['m/a.jpg'], 'the first picture goes only once the new one is written');
  assert.deepEqual(w.drained, [[1, '']]);
  assert.equal(w.line.left(), 0);
});

test('the student has the question set out before the redraw starts', async () => {
  let halfway = null;
  const w = world({ draw: (avoid, url, world) => { halfway = plain(world.store.a); return { url: 'x', engine: 'openai' }; } });
  w.file('a');
  w.line.add(['a']);
  await settle();
  assert.equal(halfway.clean.state, 'draw');
  assert.equal(halfway.blocks[1].todo, 1);
  assert.ok(halfway.blocks[1].path);
});

test('a redraw that changed something is never used: the other engine gets one go, then the paper\'s picture stays', async () => {
  let compares = 0;
  const w = world({ ask: action => action === 'compare' ? (compares++, { engine: 'openai', result: { faithful: false, differences: ['label B is missing'] } }) : null });
  w.file('a');
  w.line.add(['a']);
  await settle();
  const fig = w.store.a.blocks[1];
  assert.deepEqual(w.log.filter(l => /^draw/.test(l)), ['draw -', 'draw openai'], 'the second go is the OTHER engine\'s');
  assert.equal(compares, 2);
  assert.equal(w.files[fig.path], 'cut1');
  assert.equal(fig.kept, 'changed');
  assert.ok(!fig.orig, 'one picture, so no switch');
  assert.equal(w.store.a.clean.state, 'done');
  assert.equal(P.keptOf(w.store.a), 1);
  assert.ok(P.canClean(w.store.a), 'and the student can ask for another go');
});

test('"faithful" with a difference listed is not faithful', async () => {
  const w = world({ ask: action => action === 'compare' ? { engine: 'openai', result: { faithful: true, differences: ['the arrow points the other way'] } } : null });
  w.file('a'); w.line.add(['a']); await settle();
  assert.equal(w.store.a.blocks[1].kept, 'changed');
});

test('a second go that passes is used', async () => {
  let n = 0;
  const w = world({ ask: action => action === 'compare' ? { engine: 'openai', result: { faithful: ++n === 2, differences: n === 2 ? [] : ['x'] } } : null });
  w.file('a'); w.line.add(['a']); await settle();
  assert.ok(w.store.a.blocks[1].orig);
  assert.ok(!w.store.a.blocks[1].kept);
});

test('ink in the wrong places is refused without paying for the check', async () => {
  const w = world({ measure: u => /fin/.test(u) ? { w: 400, h: 200, ink: Array.from({ length: 256 }, (_, i) => i < 40 ? 1 : 0) } : { w: 400, h: 200, ink: Array.from({ length: 256 }, (_, i) => i > 200 ? 1 : 0) } });
  w.file('a'); w.line.add(['a']); await settle();
  assert.equal(w.log.filter(l => l === 'ask compare').length, 0);
  assert.equal(w.store.a.blocks[1].kept, 'changed');
});

test('no picture service at all: tried again on later visits, three goes, and then it says so', async () => {
  const w = world({ draw: () => { throw new Error('busy'); } });
  w.file('a');
  for (let visit = 1; visit <= 3; visit++) {
    w.line.sweep([w.store.a]);
    await settle();
    if (visit < 3) {
      assert.equal(w.store.a.clean.state, 'draw', 'visit ' + visit);
      assert.equal(w.store.a.blocks[1].todo, 1);
      assert.equal(w.line.sweep([w.store.a]), 0, 'not hammered: it rests first');
    }
    w.tick(6 * 60000);
  }
  /* The first visit read the page AND tried to draw, so the read is never paid for twice. */
  w.line.sweep([w.store.a]); await settle();
  assert.equal(w.log.filter(l => l === 'ask read').length, 1);
  assert.equal(w.store.a.clean.state, 'done');
  assert.equal(w.store.a.blocks[1].kept, 'failed');
});

test('the day\'s allowance spent: everything waits, nothing is lost, and tomorrow it carries on', async () => {
  let capped = true;
  const w = world({ ask: action => { if (action === 'read' && capped) throw Object.assign(new Error('cap'), { kind: 'cap' }); return null; } });
  ['a', 'b', 'c', 'd', 'e'].forEach(id => w.file(id));
  w.line.add(['a', 'b', 'c', 'd', 'e']);
  await settle();
  assert.equal(w.store.a.clean.state, 'wait');
  assert.equal(w.store.a.clean.tries, 0, 'a refusal is not a go');
  assert.equal(w.line.status(w.store.a), 'tomorrow');
  assert.equal(w.line.status(w.store.e), 'tomorrow');
  assert.ok(w.log.filter(l => l === 'ask read').length <= 3, 'the rest never ask');
  assert.equal(w.drained.at(-1)[1], 'cap');
  capped = false;
  w.tick(11 * 60000);
  w.line.sweep(Object.values(w.store));
  await settle();
  assert.ok(Object.values(w.store).every(m => m.clean.state === 'done'));
});

test('at most three side by side, and their pages one at a time', async () => {
  let live = 0, peak = 0, pages = 0, pagePeak = 0;
  const w = world({
    ask: async action => { if (action !== 'read') return null; live++; peak = Math.max(peak, live); await new Promise(r => setTimeout(r, 4)); live--; return null; },
    source: async () => { pages++; pagePeak = Math.max(pagePeak, pages); await new Promise(r => setTimeout(r, 1)); pages--; return { shots: [{ canvas: 'p' }], band: 'b' }; }
  });
  const ids = 'abcdefgh'.split('');
  ids.forEach(id => w.file(id));
  w.line.add(ids);
  for (let i = 0; i < 60 && w.line.left(); i++) await new Promise(r => setTimeout(r, 5));
  assert.equal(w.line.left(), 0);
  assert.ok(peak <= 3 && peak > 1, String(peak));
  assert.equal(pagePeak, 1, 'two pages rendered at once is the tab Safari throws away');
});

test('more than ten wrong answers are all cleaned up', async () => {
  const w = world(), ids = Array.from({ length: 23 }, (_, i) => 'q' + i);
  ids.forEach(id => w.file(id));
  w.line.add(ids);
  await settle(); await settle(); await settle();
  assert.equal(Object.values(w.store).filter(m => m.clean.state === 'done').length, 23);
});

test('words only: set out, and nothing drawn', async () => {
  const w = world({ ask: action => action === 'read' ? { engine: 'openai', result: { blocks: [{ type: 'text', text: 'What is 3 + 4?' }], qbox: null, qpage: 1 } } : null });
  w.file('a'); w.line.add(['a']); await settle();
  assert.equal(w.store.a.clean.state, 'done');
  assert.deepEqual(plain(w.store.a.blocks), [{ type: 'text', text: 'What is 3 + 4?' }]);
  assert.ok(!w.log.some(l => /^draw/.test(l)));
  assert.equal(P.keptOf(w.store.a), 0);
});

test('a question whose figure was not found is shown whole, redrawn whole, with every word kept', async () => {
  const w = world({ ask: action => action === 'read' ? { engine: 'gemini', result: { blocks: [{ type: 'text', text: 'Study the diagram below. What is X?' }], qbox: null, qpage: 1 } } : null });
  w.file('a'); w.line.add(['a']); await settle();
  const m = w.store.a;
  assert.equal(m.blocks.length, 0);
  assert.equal(w.files[m.imageOrig], 'band:a');
  assert.match(w.files[m.imagePath], /^fin\(drawn\(band:a\)\)$/);
  assert.equal(m.clean.q, 'done');
  assert.match(w.prompt, /ONE WHOLE PRINTED QUESTION/);
  assert.doesNotMatch(w.prompt, /ONE EXCEPTION|must NOT be printed/, 'told to leave the wording out, it would');
  assert.equal(w.asks.filter(a => a.action === 'compare')[0].payload.wording, '', 'and the checker is not told that missing words are fine');
});

/* Round 7: "(b) Explain your answer in (a)." was practised without part (a). */
test('a part that leans on an earlier part has it, or is shown as the whole question', async () => {
  const lean = (n, t) => P.leansOut(n, t);
  for (const [n, t] of [['4(b)', 'Two towels dried in the sun.\n(b) Explain your answer in (a).'], ['13b', 'Give a reason for your answer to part a.'], ['5(b)(ii)', 'Using your answer in (i), find x.'], ['2(ii)', 'Explain (i).'], ['4（b）', '根据（a）的答案，说明原因。'], ['4(c)', '(b) What dried first?\n(c) Compare (a) and (b).']]) assert.equal(lean(n, t), true, n + ' ' + t);
  for (const [n, t] of [['4(b)', 'Two towels. (a) Which dried first? (b) Explain your answer in (a).'], ['5(b)(ii)', '(i) Find y.\n(ii) Using (i), find x.'], ['4(a)', 'Explain (a).'], ['7', 'Study part (a) of the diagram.'], ['4(b)', 'How much more water is needed?'], ['', 'Explain your answer in (a).']]) assert.equal(lean(n, t), false, n + ' ' + t);
  const said = text => ({ ask: action => action === 'read' ? { engine: 'openai', result: { blocks: [{ type: 'text', text }], qbox: [1, 1, 9, 9], qpage: 1 } } : null });
  let w = world(said('Two towels.\n(b) Explain your answer in (a).')); w.file('a', { number: '4(b)', question: 'Explain your answer in (a).' }); w.line.add(['a']); await settle();
  assert.equal(w.store.a.blocks.length, 0); assert.equal(w.files[w.store.a.imageOrig], 'band:a', 'the cut by its printed number has every part');
  w = world(said('Two towels.\n(a) Which dried first?\n(b) Explain your answer in (a).')); w.file('a', { number: '4(b)' }); w.line.add(['a']); await settle(); assert.equal(w.store.a.blocks.length, 1);
  // A scan: the rectangle round "this question" may be the part alone, so the picture it has stays; and with none at all, the words are better than nothing.
  const scan = { ...said('(b) Explain your answer in (a).'), source: () => ({ shots: [{ canvas: 'p' }], band: '' }) };
  w = world(scan); w.file('a', { number: '4(b)', shot: 'page' }); w.line.add(['a']); await settle(); assert.equal(w.store.a.blocks.length, 0); assert.equal(w.store.a.imagePath, 'm/a.jpg'); assert.ok(!w.log.includes('crop whole'));
  w = world(scan); w.file('a', { number: '4(b)', imagePath: '', shot: '' }); w.line.add(['a']); await settle(); assert.equal(w.store.a.blocks.length, 1);
});

test('a whole page is never handed to an image model', async () => {
  const w = world({ source: () => ({ shots: [{ canvas: 'p' }], band: '' }), ask: action => action === 'read' ? { engine: 'openai', result: { blocks: [{ type: 'text', text: 'Study the diagram below.' }], qbox: null, qpage: 1 } } : null });
  w.file('a', { shot: 'page' }); w.line.add(['a']); await settle();
  assert.ok(!w.log.some(l => /^draw/.test(l)));
  assert.equal(w.store.a.clean.state, 'done');
  assert.equal(w.store.a.imagePath, 'm/a.jpg');
  assert.equal(P.keptOf(w.store.a), 1, 'and it can be asked for again');
});

test('picture options are cut as one band, with no second trim', async () => {
  const w = world({ ask: action => action === 'read' ? { engine: 'openai', result: { blocks: [{ type: 'text', text: 'Which?' }, { type: 'image', role: 'options', page: 1, box: [1, 1, 500, 900] }], qbox: null, qpage: 1 } } : null });
  w.file('a'); w.line.add(['a']); await settle();
  assert.ok(w.log.includes('crop options'));
  assert.ok(!w.log.includes('ask refine'));
  assert.equal(w.store.a.blocks[1].role, 'options');
  assert.ok(w.store.a.blocks[1].orig);
});

test('one figure of two failing never costs the other', async () => {
  let compares = 0;
  const w = world({ ask: action => action === 'read' ? { engine: 'openai', result: { blocks: [{ type: 'text', text: 'Compare.' }, { type: 'image', page: 1, box: [1, 1, 400, 900] }, { type: 'image', page: 1, box: [500, 1, 900, 900] }], qbox: null, qpage: 1 } }
    : action === 'compare' ? { engine: 'openai', result: ++compares === 1 ? { faithful: true, differences: [] } : { faithful: false, differences: ['x'] } } : null });
  w.file('a'); w.line.add(['a']); await settle();
  const [, one, two] = w.store.a.blocks;
  assert.ok(one.orig && !one.kept);
  assert.ok(two.kept === 'changed' && !two.orig);
});

test('the worksheet cannot be opened just now: it waits. The worksheet is gone and there is no picture: it stops asking', async () => {
  const w = world({ source: m => m.id === 'a' ? { shots: [], later: true } : { shots: [] } });
  w.file('a'); w.file('b', { imagePath: '', shot: '' });
  w.line.add(['a', 'b']); await settle();
  assert.equal(w.store.a.clean.state, 'wait');
  assert.equal(w.store.a.clean.run, 0, 'the claim is let go');
  assert.equal(w.store.b.clean.state, 'done');
});

test('a stored picture that is already just the question is not cut a second time', async () => {
  const w = world({ source: () => ({ shots: [{ canvas: 'stored' }], band: '', keep: true }), ask: a => a === 'read' ? { engine: 'openai', result: { blocks: [{ type: 'text', text: 'Hi' }], qbox: [10, 10, 900, 900], qpage: 1 } } : null });
  w.file('a'); w.line.add(['a']); await settle();
  assert.equal(w.store.a.imagePath, 'm/a.jpg');
  assert.ok(!w.log.includes('crop whole'));
  assert.deepEqual(w.gone, []);
});

test('removed or signed out half way: nothing is written afterwards', async () => {
  for (const leave of [w => { delete w.store.a; }, w => w.signOut(), w => w.become('sister')]) {
    let world_ = null;
    world_ = world({ ask: (action, p, w) => { if (action === 'read') leave(w); return null; } });
    world_.file('a');
    world_.line.add(['a']);
    await settle();
    assert.deepEqual(world_.log.filter(l => /^save/.test(l)), ['save clean'], 'the claim, before it left, and no more');
    assert.ok(!world_.log.some(l => /^draw/.test(l)));
  }
});

test('another tab has it: what is STORED decides, not what this one remembers', async () => {
  const w = world({ latest: (id, w) => ({ clean: { v: 1, state: 'draw', tries: 1, run: w.now - 1000 }, blocks: [{ type: 'text', text: 'done over there' }] }) });
  w.file('a'); w.line.add(['a']); await settle();
  assert.ok(!w.log.some(l => /^(ask|save)/.test(l)));
  assert.equal(w.store.a.blocks[0].text, 'done over there');
  const stale = world({ latest: (id, w) => ({ clean: { v: 1, state: 'wait', tries: 1, run: w.now - 11 * 60000 } }) });
  stale.file('a'); stale.line.add(['a']); await settle();
  assert.equal(stale.store.a.clean.state, 'done', 'a claim ten minutes old was a tab that closed');
  const removed = world({ latest: () => null });
  removed.file('a'); removed.line.add(['a']); await settle();
  assert.ok(!removed.log.some(l => /^save/.test(l)));
});

test('asked for by hand: an old one is done in full, a kept picture is only drawn again', async () => {
  let faithful = false;
  const w = world({ ask: a => a === 'compare' ? { engine: 'openai', result: { faithful, differences: faithful ? [] : ['x'] } } : null });
  w.file('old', { clean: undefined, blocks: [{ type: 'text', text: 'as it was' }, { type: 'image', path: 'm/old_f1.png' }] });
  assert.ok(P.canClean(w.store.old));
  assert.equal(w.line.sweep([w.store.old]), 0, 'never by itself: three hundred of them is real money');
  assert.equal(await w.line.again(['old']), 1);
  await settle();
  assert.equal(w.store.old.blocks[1].kept, 'changed');
  assert.ok(w.gone.includes('m/old_f1.png'), 'the old redraw, whose original was thrown away, goes');
  const reads = w.log.filter(l => l === 'ask read').length;
  faithful = true;
  assert.equal(await w.line.again(['old']), 1);
  await settle();
  assert.equal(w.log.filter(l => l === 'ask read').length, reads, 'the page is not read again');
  assert.ok(w.store.old.blocks[1].orig && !w.store.old.blocks[1].kept);
  assert.equal(await w.line.again(['old']), 0, 'done is done');
});

test('once() hands back the word it ended on, for the objective window', async () => {
  const w = world();
  w.file('a');
  assert.equal(await w.line.once('a'), 'done');
  assert.equal(await w.line.once('a'), 'no');
  w.file('b');
  w.line.add(['b']);
  assert.equal(await w.line.once('b'), 'done', 'already on the line is waited for, not started twice');
});

test('every question has a picture before any of them is read, and on a day with no AI at all', async () => {
  const w = world({ ask: () => { throw Object.assign(new Error('cap'), { kind: 'cap' }); } });
  w.host.photo = async m => { w.log.push('photo ' + m.id); w.files['m/' + m.id + '-p'] = 'page'; return { imagePath: 'm/' + m.id + '-p', shot: 'question', cropV: 2 }; };
  const ids = 'abcdefg'.split('');
  ids.forEach(id => w.file(id, { imagePath: '', shot: '' }));
  w.file('has');
  w.line.add([...ids, 'has']);
  await settle();
  assert.ok(ids.every(id => w.store[id].imagePath === 'm/' + id + '-p' && w.store[id].imageUrl));
  assert.ok(!w.log.includes('photo has'), 'one that has a picture is left alone');
  assert.ok(w.log.indexOf('photo a') < w.log.indexOf('ask read'));
  assert.ok(w.line.status(w.store.g) === 'tomorrow');
});

test('signing out empties the queue', async () => {
  const w = world();
  ['a', 'b', 'c', 'd', 'e'].forEach(id => w.file(id));
  w.line.add(['a', 'b', 'c', 'd', 'e']);
  w.signOut(); w.line.reset();
  await settle();
  assert.ok(!w.store.e.clean.run);
});

test('an upload the bucket refused shows the question whole rather than with a hole in it', async () => {
  const w = world({ upload: (u, name) => !/-r/.test(name) });
  w.file('a'); w.line.add(['a']); await settle();
  assert.equal(w.store.a.blocks.length, 0);
  assert.ok(w.store.a.imagePath);
});

/* ---- pure ---- */
test('the redraw is asked for black line work with clear labels, and told what not to touch', () => {
  const cut = P.drawPrompt('BASE', 'Name the "part" labelled X.');
  assert.match(cut, /^BASE /);
  assert.match(cut, /Pure black on pure white/);
  assert.match(cut, /MAKE THE LABELS CLEAR/);
  assert.match(cut, /never add, drop, translate or correct one/);
  assert.match(cut, /Leave those stray sentence fragments and the question number OUT/);
  assert.match(cut, /must NOT be printed in it, is: "Name the 'part' labelled X\."/);
  const whole = P.drawPrompt('BASE', 'Name it.', true);
  assert.match(whole, /Keep EVERY word/);
  assert.doesNotMatch(whole, /Name it\.|ONE EXCEPTION/);
});

/* 📷 A question cut from a page the pupil wrote on (Da Vinci, v1.122.0). */
test('a question with a pupil\'s pencil on it: every step is told, and the redraw may be without it', async () => {
  const cut = { w: 400, h: 200, ink: Array.from({ length: 256 }, (_, i) => i < 150 && i % 2 ? 1 : 0) }, drawn = { w: 400, h: 200, ink: cut.ink.map((x, i) => (x && i < 34 ? 1 : 0)) };
  assert.equal(P.looksFaithful(cut, drawn), false, 'on clean paper that is a figure with most of it gone'); assert.equal(P.looksFaithful(cut, drawn, true), true, 'with writing round it, it is the figure without the writing');
  const elsewhere = { w: 400, h: 200, ink: cut.ink.map((x, i) => (i > 170 && i < 220 ? 1 : 0)) }, nothing = { w: 400, h: 200, ink: cut.ink.map(() => 0) }; assert.equal(P.looksFaithful(cut, elsewhere, true), false); assert.equal(P.looksFaithful(cut, nothing, true), false);
  for (const pen of [true, false]) {
    const w = world({ measure: u => (/^fin/.test(u) ? drawn : cut) }); w.host.written = () => pen; w.file('a'); w.line.add(['a']); await settle();
    assert.ok(w.asks.every(a => a.payload.written === pen), 'read, refine and compare'); assert.equal(/A PUPIL HAS WRITTEN ON THIS PAPER BY HAND/.test(w.prompt), pen); assert.equal(!!w.store.a.blocks[1].orig, pen);
  }
});
test('the redraw of a written-on cut is laid whichever way sits better on it', async () => {
  const cut = { w: 400, h: 200, ink: Array.from({ length: 256 }, (_, i) => i % 5 === 0 ? 1 : 0) }, off = { w: 400, h: 200, ink: cut.ink.map((x, i) => (i % 5 === 2 ? 1 : 0)) }, w = world({ measure: u => (/^byInk/.test(u) ? off : cut) });
  w.host.written = () => true; w.host.finish = async (url, c, frame) => (frame ? 'byFrame(' : 'byInk(') + url + ')'; w.file('a'); w.line.add(['a']); await settle(); const fig = w.store.a.blocks[1]; assert.ok(fig.orig); assert.match(w.files[fig.path], /^byFrame/);
});

test('the ink test', () => {
  const g = f => Array.from({ length: 256 }, (_, i) => f(i) ? 1 : 0), a = { w: 400, h: 200, ink: g(i => i % 4 === 0) };
  assert.ok(P.looksFaithful(a, a));
  assert.ok(!P.looksFaithful(a, { w: 200, h: 200, ink: a.ink }), 'reshaped');
  assert.ok(!P.looksFaithful(a, { w: 400, h: 200, ink: g(() => false) }), 'drawn as nothing');
  assert.ok(!P.looksFaithful(a, null), 'nothing to judge on is not a pass');
  const px = new Uint8ClampedArray(64 * 64 * 4).fill(255);
  for (let x = 0; x < 64; x++) for (let y = 0; y < 4; y++) { const i = (y * 64 + x) * 4; px[i] = px[i + 1] = px[i + 2] = 0; }
  const grid = P.inkGrid(px, 64, 64);
  assert.equal(grid.slice(0, 16).reduce((x, y) => x + y), 16);
  assert.equal(grid.slice(16).reduce((x, y) => x + y), 0);
});

test('no colour survives', () => {
  const px = P.monochrome(new Uint8ClampedArray([255, 0, 0, 255, 10, 200, 90, 255]));
  assert.ok(px[0] === px[1] && px[1] === px[2] && px[4] === px[5] && px[5] === px[6]);
  assert.equal(px[3], 255);
});

test('the second look at a crop: a sliver, the whole thing and nonsense are all "leave it"', () => {
  assert.equal(P.refineBox({ clean: true, box_2d: [0, 0, 500, 500] }), null);
  assert.equal(P.refineBox({ clean: false, box_2d: [0, 0, 50, 900] }), null);
  assert.equal(P.refineBox({ clean: false, box_2d: [5, 5, 990, 990] }), null);
  assert.equal(P.refineBox({ clean: false, box_2d: [0, 'x', 9, 9] }), null);
  assert.equal(P.refineBox(null), null);
  const b = P.refineBox({ clean: false, box_2d: [200, 100, 900, 950] });
  assert.ok(b.y < 0.2 && b.y > 0.17 && b.x + b.w <= 1 && b.y + b.h <= 1);
});

test('every file a mistake owns, once each', () => {
  assert.deepEqual(plain(P.pathsOf({ imagePath: 'a', imageOrig: 'b', blocks: [{ type: 'image', path: 'c', orig: 'd' }, { type: 'image', path: 'a' }, null] })), ['a', 'b', 'c', 'd']);
  assert.deepEqual(plain(P.pathsOf(null)), []);
});

/* ---- the switch ---- */
function fakeDoc() {
  const make = tag => {
    const el = { tag, children: [], attrs: {}, on: {}, className: '', classList: null,
      setAttribute(k, v) { el.attrs[k] = v; }, addEventListener(k, f) { el.on[k] = f; }, appendChild(c) { el.children.push(c); return c; } };
    const set = new Set();
    el.classList = { add: c => set.add(c), remove: c => set.delete(c), toggle: (c, on) => on ? set.add(c) : set.delete(c), contains: c => set.has(c) };
    if (tag === 'img') Object.defineProperty(el, 'src', { set(v) { el._src = v; setImmediate(() => (/broken/.test(v) ? el.onerror : el.onload)?.()); }, get: () => el._src });
    return el;
  };
  return { createElement: make };
}
test('Clean is what every visit starts on; Original is one press; a link that will not load changes nothing', async () => {
  const doc = fakeDoc(), img = doc.createElement('img'), side = {}, ev = { stopPropagation() {} };
  img._src = 'clean.png';
  let failed = 0, orig = 'orig.png';
  const node = MC.toggle(doc, img, side, { clean: () => 'clean.png', orig: () => orig }, () => failed++);
  const [clean, original] = node.children;
  assert.deepEqual([clean.textContent, original.textContent], ['Clean', 'Original']);
  assert.equal(clean.attrs['aria-pressed'], 'true');
  original.on.click(ev); await settle();
  assert.equal(img._src, 'orig.png');
  assert.equal(side._show, 'orig');
  assert.equal(original.attrs['aria-pressed'], 'true');
  clean.on.click(ev); await settle();
  assert.equal(img._src, 'clean.png');
  orig = 'broken.png';
  original.on.click(ev); await settle();
  assert.equal(img._src, 'clean.png', 'the one on screen stays');
  assert.equal(side._show, 'clean');
  assert.equal(failed, 1);
});

/* ---- joined to the app ---- */
test('index.html loads it, and shows both pictures wherever a question is drawn', () => {
  const v = html.match(/var APP_VERSION = 'v([0-9.]+)';/)[1];
  assert.ok(html.includes('<script src="mistake-clean.js?v=' + v + '"></script>'));
  assert.ok(html.includes('<link rel="stylesheet" href="mistake-clean.css?v=' + v + '">'));
  assert.match(html, /mcSwitch\(im, b, b\.path, b\.orig\)/, 'a figure in a question');
  assert.match(html, /mcSwitch\(shot, m, m\.imagePath, m\.imageOrig\)/, 'the picture on the card');
  assert.match(html, /mcSwitch\(pic, m, m\.imagePath, m\.imageOrig\)/, 'and in a practice session');
  assert.match(html, /kind === 'sheet' \? null/, 'paper has nothing to press');
  assert.match(html, /if \(b\._show === 'orig' && b\.orig\) return mcOrigUrl\(b, b\.orig\);/);
  assert.doesNotMatch(read('mistake-clean.js'), /localStorage/, 'the choice is never saved, so Clean is always the default');
});
test('a crop by hand is cut from the paper\'s picture and only its picture is redrawn', () => {
  const crop = html.slice(html.indexOf('async function openCrop(id) {'), html.indexOf('🎤 SPEAKING AN ANSWER'));
  assert.match(crop, /m\.imageOrig \? await mcOrigUrl\(m, m\.imageOrig\) : await mistakeImageUrl\(m\)/);
  assert.match(crop, /clean: \{ v: 1, state: 'draw', tries: 0, q: 'todo' \}/);
  assert.ok(crop.indexOf('.update(patch)') < crop.indexOf('mcDrop(before, m)'), 'the old files go last');
});
