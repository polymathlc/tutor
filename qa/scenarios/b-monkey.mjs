/* One pupil on one or two devices, with the browser's own Back and Forward, ↻ Practise again, the shelf, the book and a whiteboard among it all. */
import { KEYED, COMMIT, gate } from '../saving-help.mjs';
const rnd = seed => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const monkey = (seed, { engine, steps = 60, devices = 2 } = {}) => Object.assign(async lab => {
  lab.engine = engine || null; const r = rnd(seed), kid = await lab.student(), ids = []; for (const name of ['Apple', 'Banana', 'Cherry']) ids.push(await lab.worksheet(kid, { name, body: KEYED, pageCount: 1 }));
  const drawn = {}, erased = {}; ids.forEach(i => { drawn[i] = new Set(); erased[i] = new Set(); }); let n = 0; const log = [], dev = [];
  for (let i = 0; i < devices; i++) dev.push(await lab.page({ user: kid, size: i ? 'laptop' : 'ipad' }));
  const gates = []; for (const [i, p] of dev.entries()) { p.n = i; p.on('dialog', d => d.accept().catch(() => {})); const g = await gate(p, COMMIT); g.open(); gates.push(g); }
  const open = async (p, id) => { await p.evaluate(i => { openWorksheet(i); }, id); return lab.until(p, i => currentDocId === i && view === 'ws' && !wsOpening, id, 25000); };
  for (const p of dev) await open(p, ids[0]);
  const act = async (p, what, arg) => {
    const res = await p.evaluate(async ([w, a]) => { if (!currentDocId || view !== 'ws') return null; const before = annotations.map(x => x.id), doc = currentDocId;
      if (w === 'draw') { pushUndo(); annotations.push({ id: a, page: 1, type: 'pen', color: '#111', width: 3, points: [{ x: 50, y: 50 }, { x: 90, y: 60 }] }); renderAllOverlays(); setDirty(true); }
      if (w === 'undo') undo(); if (w === 'redo') redo(); if (w === 'again') { if (!practiseAgainAvailable()) return null; practiseAgain(); }
      return { doc, before, after: annotations.map(x => x.id) }; }, [what, arg]);
    if (!res) return; res.after.filter(i => !res.before.includes(i)).forEach(i => { drawn[res.doc].add(i); erased[res.doc].delete(i); }); res.before.filter(i => !res.after.includes(i)).forEach(i => erased[res.doc].add(i));
  };
  for (let step = 0; step < steps; step++) {
    const p = dev[Math.floor(r() * dev.length)], g = gates[p.n], x = r(); let what;
    if (x < 0.36) { what = 'draw'; await act(p, 'draw', 's' + p.n + '_' + (++n)); }
    else if (x < 0.41) { what = 'undo'; await act(p, 'undo'); }
    else if (x < 0.43) { what = 'redo'; await act(p, 'redo'); }
    else if (x < 0.45) { what = 'again'; await act(p, 'again'); }
    else if (x < 0.57) { what = 'BACK'; await p.evaluate(() => { if (view !== 'home') history.back(); }); }
    else if (x < 0.60) { what = 'FORWARD'; await p.evaluate(() => { history.forward(); }); }
    else if (x < 0.63) { what = '←'; await p.evaluate(() => { document.getElementById('backBtn').click(); }); }
    else if (x < 0.78) { what = 'open'; const id = ids[Math.floor(r() * 3)]; await p.evaluate(i => { openWorksheet(i); }, id); if (r() < 0.6) await lab.wait(r() * 900); }
    else if (x < 0.81) { what = 'book'; await p.evaluate(() => { document.getElementById('mistakesBtn').click(); }); }
    else if (x < 0.84) { what = 'boards'; await p.evaluate(() => { wbShowList(); }); }
    else if (x < 0.88) { what = 'hold'; g.shut = true; }
    else if (x < 0.94) { what = 'let go'; g.open(); }
    else if (x < 0.97) { what = 'away'; await p.context().setOffline(true); await lab.wait(1200 * r()); await p.context().setOffline(false); }
    else { what = 'reload'; g.open(); await p.reload(); await lab.signIn(p); await lab.until(p, () => worksheetsLoaded); }
    log.push(p.n + ':' + what); await lab.wait(r() * 300);
  }
  gates.forEach(g => g.open()); for (const p of dev) { await p.evaluate(() => { window.dispatchEvent(new Event('online')); }); await lab.wait(800); const ok = await p.evaluate(() => (view !== 'home') === navDeep && navDeep === !!(history.state && history.state.sbDeep) && !navSkip); lab.ok('seed ' + seed + ': the history agrees with the screen', ok, [await p.evaluate(() => [view, navDeep, navSkip, history.state, history.length]), log.join(' ')]); }
  for (const p of [...dev, ...dev]) for (const id of ids) { if (!await open(p, id)) lab.ok('it opens at the end', false, [p.n, id, await p.evaluate(() => [view, currentDocId, dirty, savingNow, saveFails, document.getElementById('toast').textContent]), log.join(' ')]); await lab.until(p, () => !dirty && !savingNow, null, 20000); }
  for (const id of ids) { const have = new Set(((await lab.saved(id)).body.annotations || []).map(a => a.id)), must = [...drawn[id]].filter(i => !erased[id].has(i)), lost = must.filter(i => !have.has(i)), alien = [...have].filter(i => !drawn[id].has(i)); lab.ok('nothing written is missing (' + must.length + ')', !lost.length, { lost, log: log.join(' ') }); lab.ok('nor in the wrong paper', !alien.length, alien); lab.note('back from the dead', [...have].filter(i => erased[id].has(i)).length, 'of', erased[id].size); }
  for (const p of dev) { lab.ok('no script errors', !p.errors.length, p.errors.slice(0, 3)); lab.ok('nothing left on the device', await p.evaluate(() => !Object.keys(localStorage).some(k => /unsaved/.test(k)) && !Object.keys(strays).length)); }
  lab.engine = null;
}, { limit: 200000 });
export const one = monkey(51, { devices: 1, steps: 90 });
export const two = monkey(52, { steps: 90 });
export const three = monkey(53, { steps: 90 });
export const four = monkey(54, { steps: 90 });
export const safari = monkey(55, { engine: 'webkit', steps: 60 });
