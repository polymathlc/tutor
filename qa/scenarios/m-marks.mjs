/* The storm, on marking: two papers marked at random on two screens while the line and the AI misbehave. */
import { line, rnd, crash, until } from '../storm-help.mjs';
import * as M from '../help-marking.mjs';
import * as P from '../practice-help.mjs';
const MODES = ['ok', 'ok', 'dead', 'slow', 'refuse', 'lost', 'twice', 'busy'];
const marksStorm = (seed, { engine, steps = 45, limit = 230000 } = {}) => Object.assign(async lab => {
  lab.engine = engine || null; const r = rnd(seed), pick = a => a[Math.floor(r() * a.length) % a.length], t0 = Date.now(), log = [], bad = new Set(), errors = [];
  const say = w => log.push(((Date.now() - t0) / 1000).toFixed(1) + ' ' + w), fail = (name, note) => { if (bad.has(name)) return; bad.add(name); lab.ok('marking ' + seed + ': ' + name, false, { note, log: log.slice(-40).join(' | ') }); };
  let ai = 'ok'; const wrong = (p, q) => (p * 4 + q) % 3 === 0;                 // the truth: which questions are wrong
  M.marks(lab, async p => { if (ai === 'slow') await lab.wait(1500 + r() * 3000); if (ai === 'fail' && r() < 0.6) throw lab.ai.fail(429, { error: {} }); return JSON.stringify({ questions: [1, 2, 3, 4].map(q => M.row(p, q, { verdict: wrong(p, q) ? 'wrong' : 'correct', marks: (wrong(p, q) ? 0 : 2) + '/2' })) }); });
  const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }), pdf = await lab.pdf(3), papers = []; for (const name of ['Apple', 'Banana']) papers.push(await lab.worksheet(kid, { name, pdf, pageCount: 3, body: { annotations: [1, 2, 3].map(i => M.ink(i)), hints: [], chat: [], marking: { items: [] }, key: M.KEY } }));
  const dev = []; const start = async d => { const p = await lab.page({ user: kid, size: d.size, ...(d.ctx ? { context: d.ctx } : {}) }); d.ctx = p.context(); d.p = p; p.on('dialog', x => x.accept().catch(() => {})); d.line = await line(p); await lab.until(p, () => worksheetsLoaded, null, 15000); };
  for (const [i, size] of [[0, 'ipadWide'], [1, 'laptop']]) { const d = { i, size }; dev.push(d); await start(d); }
  const open = (d, id) => d.p.evaluate(i => { openWorksheet(i); }, id), isOpen = (d, id) => lab.until(d.p, i => view === 'ws' && currentDocId === i && !wsOpening, id, 45000);
  for (const d of dev) { await open(d, papers[0]); await isOpen(d, papers[0]); }
  const bookNow = () => P.book(lab, kid.uid);
  for (let k = 0; k < steps && Date.now() - t0 < limit - 130000; k++) { const d = pick(dev), x = r(), w = (t, f) => { say(d.i + ' ' + t); return f(); };
    try {
      if (x < 0.30) await w('mark', () => d.p.evaluate(() => { if (view === 'ws' && currentDocId) runMarking(); })); else if (x < 0.38) await w('remark all', () => d.p.evaluate(() => { if (view === 'ws' && currentDocId) runMarking({ mode: 'all' }); })); else if (x < 0.46) await w('mark what is left', () => d.p.evaluate(() => { if (view === 'ws' && currentDocId) runMarking({ mode: 'remaining' }); }));
      else if (x < 0.60) { const id = pick(papers); await w('open ' + papers.indexOf(id), () => open(d, id)); await lab.wait(r() * 2000); } else if (x < 0.64) await w('home', () => d.p.evaluate(() => { document.getElementById('backBtn').click(); }));
      else if (x < 0.78) { const m = pick(MODES), drop = r() < 0.5; await w('line ' + m, () => d.line.set(m, { drop, slow: 300 + r() * 1500 })); } else if (x < 0.88) { ai = pick(['ok', 'ok', 'slow', 'fail']); say('AI ' + ai); }
      else if (x < 0.92) await w('sort one', () => d.p.evaluate(() => { const m = mistakes.find(m => !m.cleared); if (m) setMistakeCleared(m.id, true); }));
      else if (x < 0.96) { await w('wifi', () => d.p.context().setOffline(true)); await lab.wait(2500 * r()); await d.p.context().setOffline(false); } else { const how = r() < 0.5 ? 'crash' : 'close'; await w(how, async () => { d.line.set('ok', { drop: true }); if (how === 'crash') await Promise.race([crash(d.p), lab.wait(4000)]); else await d.p.close(); errors.push(...d.p.errors); lab.open = lab.open.filter(q => q !== d.p); await start(d); }); }
    } catch (e) { say('!! ' + e.message.split('\n')[0]); }
    await lab.wait(r() * 900);
    const s = await d.p.evaluate(() => currentDocId ? { doc: currentDocId, nums: marking.items.map(i => i.page + '/' + i.number), label: document.getElementById('saveBtn').textContent } : null).catch(() => null); if (s && new Set(s.nums).size !== s.nums.length) fail('no question is marked twice on the page', s.nums);
  }
  say('over'); ai = 'ok'; for (const d of dev) { d.line.set('ok'); await d.p.evaluate(() => window.dispatchEvent(new Event('online'))).catch(() => {}); }
  for (const d of dev) if (!await lab.until(d.p, () => !marking.running && !_markFiling, null, 60000)) fail('a run always ends', await d.p.evaluate(() => [marking.running, _markFiling, document.getElementById('markProgress').innerText]));
  // What a pupil sees next: each paper opened, and finished with the button it offers.
  const d = dev[0]; for (const id of papers) { await open(d, id); if (!await isOpen(d, id)) fail('every paper opens again', id); await lab.until(d.p, () => !dirty && !savingNow, null, 20000); const before = await d.p.evaluate(() => ({ n: marking.items.length, at: marking.runAt, unread: marking.unread }));
    if (before.n && before.n < 12 && !before.unread?.length) fail('a half-marked paper says which pages are left', before);
    const was = (await bookNow()).filter(m => m.docId === id), shown = await d.p.evaluate(() => marking.items.filter(i => i.verdict === 'wrong').map(i => String(i.number)).sort()); const missing = shown.filter(n => !was.some(m => String(m.number) === n)); if (missing.length) { lab.note('wrong on the paper and not in the book before it is marked again', papers.indexOf(id), missing, log.join(' | ')); }
    await d.p.evaluate(() => { runMarking({ mode: 'all' }); }); await lab.wait(300); if (!await lab.until(d.p, () => !marking.running && !_markFiling && marking.runAt, null, 45000)) fail('it marks to the end', await d.p.evaluate(() => document.getElementById('toast').textContent)); await lab.until(d.p, () => !dirty && !savingNow, null, 20000); }
  await lab.wait(1500); for (const id of papers) { const b = (await bookNow()).filter(m => m.docId === id).map(m => m.page + '/' + m.number).sort(), want = [1, 2, 3].flatMap(p => [1, 2, 3, 4].filter(q => wrong(p, q)).map(q => p + '/' + ((p - 1) * 4 + q))).sort(); if (b.join() !== want.join()) fail('the book holds each wrong answer once', { b, want }); const m = (await lab.saved(id)).body.marking; if (m.items.length !== 12) fail('twelve questions are marked on the server', m.items.length); }
  for (const d of dev) errors.push(...d.p.errors); const real = errors.filter(e => !/access control checks/.test(e)); if (real.length) fail('no script errors', real.slice(0, 3)); lab.ok('marking ' + seed + (engine ? ' ' + engine : '') + ': ' + log.length + ' steps', !bad.size, [...bad]); lab.engine = null;
}, { limit });
export const m1 = marksStorm(1); export const m5 = marksStorm(5, { steps: 80 }); export const m6 = marksStorm(6, { steps: 80, engine: "webkit" });
