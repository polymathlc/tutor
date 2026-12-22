/* One pupil, two devices, two papers, and everything that can go wrong at once: writing, rubbing out, undo, leaving, reopening,
   a save held up or refused, the wifi going, the tab reloaded. At the end every stroke that nobody rubbed out must be on the
   server, in its own paper. A new way of losing work usually shows up here first: add a seed when hunting one (1 to 10 minutes of
   seeds were run in Chromium and WebKit when this was written). */
import { KEYED, COMMIT, gate } from '../saving-help.mjs';
const rnd = seed => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const monkey = (seed, { engine, big, steps = 100 } = {}) => Object.assign(async lab => {
  lab.engine = engine || null; const r = rnd(seed), kid = await lab.student(), ids = [await lab.worksheet(kid, { name: 'Apple', body: KEYED, pageCount: 1 }), await lab.worksheet(kid, { name: 'Banana', body: KEYED, pageCount: 1 })];
  const drawn = { [ids[0]]: new Set(), [ids[1]]: new Set() }, erased = { [ids[0]]: new Set(), [ids[1]]: new Set() }; let n = 0; const log = [];
  const ctx = await lab.page({ user: kid }), dev = [ctx, await lab.page({ user: kid, size: 'laptop' })];
  dev.forEach((p, i) => { p.n = i; p.on('dialog', d => { p.asked = d.type(); d.accept().catch(() => {}); }); });
  const gates = []; for (const p of dev) { const g = await gate(p, COMMIT); g.open(); gates.push(g); }
  const open = async (p, id) => { await p.evaluate(i => { openWorksheet(i); }, id); return lab.until(p, i => currentDocId === i && view === 'ws' && !wsOpening, id, 25000); };
  for (const p of dev) await open(p, ids[0]);
  if (big) await dev[0].evaluate(() => { annotations.push({ id: 'photo', page: 1, type: 'image', x: 50, y: 400, w: 200, h: 100, src: 'data:image/png;base64,' + 'A'.repeat(620000) }); setDirty(true); });
  if (big) { drawn[ids[0]].add('photo'); await lab.wait(3500); }
  const act = async (p, what, arg) => {
    const res = await p.evaluate(([w, a]) => { if (!currentDocId || view !== 'ws') return null; const before = annotations.map(x => x.id);
      if (w === 'draw') { pushUndo(); annotations.push({ id: a, page: 1, type: 'pen', color: '#111', width: 3, points: [{ x: 50, y: 50 }, { x: 90, y: 60 }] }); renderAllOverlays(); setDirty(true); }
      if (w === 'erase') { const pens = annotations.filter(x => x.type === 'pen'); if (!pens.length) return null; const v = pens[Math.floor(pens.length * a)].id; pushUndo(); annotations = annotations.filter(x => x.id !== v); renderAllOverlays(); setDirty(true); }
      if (w === 'undo') undo(); if (w === 'redo') redo();
      return { doc: currentDocId, before, after: annotations.map(x => x.id) }; }, [what, arg]);
    if (!res) return; res.after.filter(i => !res.before.includes(i)).forEach(i => { drawn[res.doc].add(i); erased[res.doc].delete(i); }); res.before.filter(i => !res.after.includes(i)).forEach(i => erased[res.doc].add(i));
  };
  for (let step = 0; step < steps; step++) {
    const p = dev[r() < 0.5 ? 0 : 1], g = gates[p.n], x = r(); let what;
    if (x < 0.42) { what = 'draw'; await act(p, 'draw', 's' + p.n + '_' + (++n)); }
    else if (x < 0.5) { what = 'erase'; await act(p, 'erase', r()); }
    else if (x < 0.56) { what = 'undo'; await act(p, 'undo'); }
    else if (x < 0.59) { what = 'redo'; await act(p, 'redo'); }
    else if (x < 0.62) { what = 'home'; await p.evaluate(() => { document.getElementById('backBtn').click(); }); }
    else if (x < 0.75) { what = 'open'; const id = ids[r() < 0.6 ? 0 : 1]; await p.evaluate(i => { openWorksheet(i); }, id); if (r() < 0.6) await lab.wait(r() * 900); }
    else if (x < 0.8) { what = 'hold'; g.shut = true; }
    else if (x < 0.86) { what = 'let go'; g.open(); }
    else if (x < 0.89) { what = 'refuse'; g.refuse = true; }
    else if (x < 0.93) { what = 'accept'; g.refuse = false; }
    else if (x < 0.96) { what = 'hide and show'; await p.evaluate(() => { for (const s of ['hidden', 'visible']) { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s }); document.dispatchEvent(new Event('visibilitychange')); } }); }
    else if (x < 0.98) { what = 'wifi off and on'; await p.context().setOffline(true); await lab.wait(1200 * r()); await p.context().setOffline(false); }
    else { what = 'reload'; g.open(); g.refuse = false; await p.reload(); await lab.signIn(p); await lab.until(p, () => worksheetsLoaded); }
    log.push(p.n + ':' + what); await lab.wait(r() * 300);
  }
  gates.forEach(g => { g.open(); g.refuse = false; });
  for (const p of dev) await p.evaluate(() => { window.dispatchEvent(new Event('online')); });
  // Each device ends by visiting both papers, which is what sends anything it was still keeping.
  for (const p of [...dev, ...dev]) for (const id of ids) { if (!await open(p, id)) lab.note('did not open', p.n, id, await p.evaluate(() => [view, currentDocId, dirty, savingNow, saveFails, document.getElementById('toast').textContent])); await lab.until(p, () => !dirty && !savingNow, null, 20000); }
  for (const id of ids) { const have = new Set(((await lab.saved(id)).body.annotations || []).map(a => a.id)); const must = [...drawn[id]].filter(i => !erased[id].has(i)), lost = must.filter(i => !have.has(i)), back = [...have].filter(i => erased[id].has(i)), alien = [...have].filter(i => !drawn[id].has(i));
    lab.ok('seed ' + seed + ': nothing written is missing (' + must.length + ' strokes)', !lost.length, { lost, log: log.join(' ') }); lab.ok('and nothing is in the wrong paper', !alien.length, alien); lab.note('rubbed out', erased[id].size, 'came back', back.length); }
  for (const p of dev) { lab.ok('no script errors', !p.errors.length, p.errors.slice(0, 3)); lab.ok('nothing left on the device', await p.evaluate(() => !Object.keys(localStorage).some(k => /unsaved/.test(k)) && !Object.keys(strays).length), await p.evaluate(() => [Object.keys(localStorage).filter(k => /unsaved/.test(k)), Object.keys(strays)])); }
  lab.engine = null;
}, { limit: 200000 });
export const writingAndLeavingAtRandom = monkey(301, { steps: 45 });
