/* 🗒 One board, three screens (two tabs of an iPad and a laptop), everything at random. */
import { cloud, newBoard, line, poll } from '../practice-help.mjs';
const rnd = seed => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const storage = /127\.0\.0\.1:9199\//;
const monkey = (seed, steps = 45, engine) => Object.assign(async lab => {
  lab.engine = engine || null;
  const r = rnd(seed), kid = await lab.student(), a = await lab.page({ user: kid }), id = await newBoard(lab, a), dev = [a, await lab.page({ user: kid, context: a.context() }), await lab.page({ user: kid, size: 'laptop' })], drawn = new Set(), gone = new Set(), log = [];
  const gates = dev.map(() => ({ mode: 'ok', held: [] })); const wire = async i => { await dev[i].route(storage, async x => { const g = gates[i]; if (g.mode === 'cut') return x.abort().catch(() => {}); if (g.mode === 'hold' && x.request().method() !== 'GET') await new Promise(go => g.held.push(go)); return x.fallback().catch(() => {}); }); }; for (let i = 0; i < 3; i++) await wire(i);
  const free = i => { gates[i].mode = 'ok'; gates[i].held.splice(0).forEach(go => go()); };
  const ids = p => p.evaluate(() => wb.rec && wb.inst ? wb.inst.board().strokes.map(s => s.id) : null);
  const open = async p => { await p.evaluate(i => { if (wb.id !== i) wbOpen(i); }, id); return lab.until(p, i => wb.rec && wb.id === i, id, 15000); };
  for (let step = 0; step < steps; step++) {
    const i = Math.floor(r() * 3), p = dev[i], x = r(); let what;
    if (x < 0.5) { what = 'draw'; if (gates[i].mode === 'ok' || await p.evaluate(() => !!wb.rec)) if (await open(p)) { const before = await ids(p) || []; await line(p, 60 + r() * 400, 100 + r() * 300); (await ids(p) || []).filter(s => !before.includes(s)).forEach(s => drawn.add(s)); } }
    else if (x < 0.56) { what = 'undo'; const before = await ids(p); if (before) { await p.evaluate(() => { const b = [...document.querySelectorAll('.wbBar button')].find(n => /undo/i.test(n.title || n.getAttribute('aria-label') || '')); b && !b.disabled && b.click(); }); const now = await ids(p) || []; before.filter(s => !now.includes(s)).forEach(s => gone.add(s)); } }
    else if (x < 0.66) { what = 'close'; await p.evaluate(() => { document.getElementById('wbCloseBtn').click(); }); }
    else if (x < 0.71) { what = 'home'; await p.evaluate(() => showView('home')); }
    else if (x < 0.78) { what = 'cut'; gates[i].mode = 'cut'; }
    else if (x < 0.84) { what = 'hold'; gates[i].mode = 'hold'; }
    else if (x < 0.94) { what = 'mend'; free(i); await p.evaluate(() => window.dispatchEvent(new Event('online'))); }
    else { what = 'reload'; free(i); await p.reload(); await lab.signIn(p); }
    log.push(i + ':' + what); await lab.wait(r() * 700);
  }
  for (let i = 0; i < 3; i++) free(i); for (const p of dev) { await p.evaluate(() => window.dispatchEvent(new Event('online'))); await open(p); }
  const must = [...drawn].filter(s => !gone.has(s)); let last = null; const ok = await poll(lab, async () => { last = await cloud(lab, kid.uid, id); const have = new Set(last.strokes.map(s => s.id)); return must.every(s => have.has(s)); }, 45000);
  lab.ok('seed ' + seed + ': every line is in the cloud (' + must.length + ')', ok, { missing: must.filter(s => !last.strokes.some(t => t.id === s)), log: log.join(' ') });
  lab.ok('and on every screen', await poll(lab, async () => { for (const p of dev) { await p.evaluate(() => wbLook()); const h = await ids(p) || []; if (!must.every(s => h.includes(s))) return false; } return true; }, 30000)); lab.note('rubbed out', gone.size, 'came back', last.strokes.filter(s => gone.has(s.id)).length); for (const p of dev) lab.ok('no script errors', !p.errors.length, p.errors.slice(0, 2));
}, { limit: 220000 });
export const one = monkey(41, 60); export const two = monkey(42, 60); export const three = monkey(43, 60); export const safari = monkey(44, 45, 'webkit');
