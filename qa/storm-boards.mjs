/* The storm, on whiteboards. */
import { line, rnd, crash } from './storm-help.mjs';
import * as P from './practice-help.mjs';
const MODES = ['ok', 'ok', 'ok', 'dead', 'slow', 'refuse', 'lost', 'twice', 'busy'];
export const boards = (seed, { engine, steps = 60, limit = 230000, apart, noCrash } = {}) => Object.assign(async lab => {
  lab.engine = engine || null; const r = rnd(seed), pick = a => a[Math.floor(r() * a.length) % a.length], t0 = Date.now(), log = [], bad = new Set(), errors = [], excused = new Set();
  const say = w => log.push(((Date.now() - t0) / 1000).toFixed(1) + ' ' + w), fail = (name, note) => { if (bad.has(name)) return; bad.add(name); lab.ok('boards ' + seed + ': ' + name, false, { note, log: log.slice(-30).join(' | ') }); };
  const A = await lab.student({ name: 'Caius Tan' }), B = await lab.student({ name: 'Devi Raj' }), dev = [], own = {}, drawn = {}, erased = {}, who = {};
  async function start(d, user) { const p = await lab.page({ user, size: d.size, ...(d.ctx ? { context: d.ctx } : {}) }); d.ctx = p.context(); d.p = p; d.user = user; p.on('dialog', x => x.accept().catch(() => {})); d.line = await line(p, /:9199\/|firebasestorage/); }
  for (const [i, size] of [[0, 'ipadWide'], [1, 'ipadWide'], [2, 'laptop']]) { const d = { i, size, ctx: i === 1 && !apart ? dev[0].ctx : null }; dev.push(d); await start(d, A); }
  const made = async (d, u) => { const id = await P.newBoard(lab, d.p); await P.closeBoard(lab, d.p); drawn[id] = new Set(); erased[id] = new Set(); (own[u.uid] = own[u.uid] || []).push(id); return id; };
  await made(dev[0], A); await made(dev[0], A); await lab.wait(1500);
  const change = async (d, user) => { d.line.set('ok'); await d.p.evaluate(() => { signOut(); }); await lab.until(d.p, () => !currentUser, null, 25000); await d.p.evaluate(u => { window.__qaUser = u; }, { sub: user.sub, uid: user.uid, email: user.email, name: user.name }); await lab.signIn(d.p); d.user = user; };
  await change(dev[2], B); await made(dev[2], B); await lab.wait(1000); await change(dev[2], A); const all = Object.values(own).flat();
  const state = d => d.p.evaluate(() => wb.rec && wb.inst && document.getElementById('wbEditor').classList.contains('open') ? { id: wb.id, ids: wb.inst.board().strokes.map(s => s.id), said: document.getElementById('wbStatus').textContent, dirty: wbRecDirty(wb.rec), rev: wb.rec.rev, uid: currentUser?.uid } : null).catch(() => null);
  const track = (a, b) => { if (!a || !b || a.id !== b.id) return; b.ids.filter(i => !a.ids.includes(i)).forEach(i => { drawn[b.id].add(i); erased[b.id].delete(i); }); a.ids.filter(i => !b.ids.includes(i)).forEach(i => { erased[a.id].add(i); say('   off ' + short(i)); }); };
  const short = i => i.slice(-5);
  const cloud = async id => ((await P.cloud(lab, Object.keys(own).find(u => own[u].includes(id)), id)) || { strokes: [] }).strokes.map(s => s.id);
  const known = () => new Set(all.flatMap(id => [...drawn[id]]));
  async function check(d) { const s = await state(d); if (!s) return; if (!own[d.user.uid].includes(s.id)) fail('nobody sees another account’s board', s); const alien = s.ids.filter(i => !drawn[s.id].has(i)); if (alien.length) fail('no line from another board is on this one', { alien, id: s.id });
    if (/^Saved ✓/.test(s.said) && !s.dirty) { const c = await cloud(s.id), miss = s.ids.filter(i => !c.includes(i) && !erased[s.id].has(i)); if (miss.length) { await lab.wait(500); const s2 = await state(d), c2 = await cloud(s.id); if (s2 && s2.rev === s.rev && /^Saved ✓/.test(s2.said) && miss.some(i => !c2.includes(i))) fail('“Saved ✓” is true', { miss, cloud: c2 }); } } }
  const synced = async (d, f) => d.p.evaluate(([name]) => { const get = () => wb.rec ? { id: wb.id, ids: wb.inst.board().strokes.map(s => s.id) } : null, a = get(); if (!a) return null; if (name === 'undo') wb.inst.undo(); else if (name === 'redo') wb.inst.redo(); return [a, get()]; }, [f]).then(x => x && track(x[0], x[1]));
  const draw = async d => { const a = await state(d); if (!a) return; const y = 90 + r() * 420; d.p.evaluate(() => { wb.inst.setTool('pen'); }); const before = known(); await P.line(d.p, y, 120 + r() * 300); await lab.wait(60); const b = await state(d); if (b && b.id === a.id) b.ids.filter(i => !before.has(i)).forEach(i => { drawn[b.id].add(i); who[i] = d.i; say('   ' + short(i) + ' by ' + d.i + ' on ' + all.indexOf(b.id) + ' “' + b.said + '”'); }); };
  const openB = (d, id) => d.p.evaluate(i => { if (view !== 'board') showView('board'); wbOpen(i); }, id);
  for (const d of dev) await openB(d, own[A.uid][0]); await lab.wait(2000);
  for (let k = 0; k < steps && Date.now() - t0 < limit - 100000; k++) {
    const d = pick(dev), x = r(), w = (t, f) => { say(d.i + ' ' + t); return f(); };
    try {
      if (x < 0.42) await w('draw', () => draw(d)); else if (x < 0.50) await w('undo', () => synced(d, 'undo')); else if (x < 0.52) await w('redo', () => synced(d, 'redo'));
      else if (x < 0.58) await w('close', () => d.p.evaluate(() => { document.getElementById('wbCloseBtn').click(); }));
      else if (x < 0.72) { const id = pick(own[d.user.uid]); await w('open ' + all.indexOf(id), () => openB(d, id)); if (r() < 0.7) await lab.wait(r() * 1200); }
      else if (x < 0.85) { const m = pick(MODES), drop = r() < 0.5; await w('line ' + m, () => d.line.set(m, { drop, slow: 300 + r() * 1800 })); }
      else if (x < 0.90) { await w('wifi', () => d.p.context().setOffline(true)); await lab.wait(1500 * r()); await d.p.context().setOffline(false); }
      else if (x < 0.95) { const how = r() < 0.5 && !noCrash ? 'crash' : 'close tab'; await w(how, async () => { const s = await state(d); if (how === 'crash' && s) { const c = await cloud(s.id); s.ids.filter(i => !c.includes(i)).forEach(i => excused.add(i)); } d.line.set('ok', { drop: true }); if (how === 'crash') await Promise.race([crash(d.p), lab.wait(4000)]); else await d.p.close(); errors.push(...d.p.errors); lab.open = lab.open.filter(q => q !== d.p); await start(d, d.user); }); }
      else if (d.i === 2) await w('changes hands', () => change(d, d.user === A ? B : A));
    } catch (e) { say('!! ' + e.message.split('\n')[0]); }
    await lab.wait(r() * 500); await check(d);
  }
  say('over'); for (const d of dev) { d.line.set('ok'); await d.p.evaluate(() => window.dispatchEvent(new Event('online'))).catch(() => {}); }
  const visit = async (d, u) => { for (const id of own[u.uid]) { await openB(d, id); if (!await lab.until(d.p, i => wb.id === i && wb.rec, id, 40000)) fail('every board opens again', { i: d.i, said: await d.p.evaluate(() => [document.getElementById('wbStatus').textContent, document.getElementById('toast').textContent]) }); await lab.until(d.p, () => !wbDirty() && !wb.rec?.saving, null, 25000); await lab.wait(300); await check(d); } await d.p.evaluate(() => document.getElementById('wbCloseBtn').click()); await lab.wait(800); };
  if (dev[2].user === A) await visit(dev[2], A); await change(dev[2], B); await visit(dev[2], B); await change(dev[2], A); for (const d of dev) await visit(d, A);
  await lab.wait(1500); let n = 0; for (const id of all) { const c = await cloud(id), must = [...drawn[id]].filter(i => !erased[id].has(i) && !excused.has(i)), lost = must.filter(i => !c.includes(i)), alien = c.filter(i => !drawn[id].has(i)); n += must.length; if (lost.length) fail('no line is missing', { board: all.indexOf(id), lost: lost.map(i => short(i) + ' by ' + who[i]), whole: log.join(' | ') }); if (alien.length) fail('no line is on the wrong board', alien); if (new Set(c).size !== c.length) fail('no line is there twice', c); }
  for (const u of [A, B]) { const l = (await P.listed(lab, u.uid)).map(e => e.id); if (l.slice().sort().join() !== own[u.uid].slice().sort().join()) fail('the list names each account’s boards, once', { l, own: own[u.uid] }); }
  for (const d of dev) errors.push(...d.p.errors); const real = errors.filter(e => !/access control checks/.test(e)); if (real.length) fail('no script errors', real.slice(0, 3));
  lab.ok('boards ' + seed + (engine ? ' ' + engine : '') + ': ' + log.length + ' steps, ' + n + ' lines, ' + excused.size + ' excused by a crash', !bad.size, [...bad]); lab.engine = null;
}, { limit });
