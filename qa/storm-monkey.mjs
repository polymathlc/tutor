/* The storm: one family's papers on three screens (two tabs of an iPad, a laptop that changes hands), and a line that drops, crawls, answers
   late, twice or not at all; tabs that crash, are closed, reloaded, put away. After every step: what the button says is true, and nobody sees
   anybody else's ink. At the end: every stroke drawn and not rubbed out is on the server, in its own paper, once. */
import { KEYED, line, rnd, crash } from './storm-help.mjs';
const MODES = ['ok', 'ok', 'ok', 'dead', 'slow', 'refuse', 'lost', 'twice', 'busy'];
export const storm = (seed, { engine, big = 0, steps = 70, limit = 230000, tabs = 3, noCrash } = {}) => Object.assign(async lab => {
  lab.engine = engine || null; const r = rnd(seed), pick = a => a[Math.floor(r() * a.length) % a.length], t0 = Date.now(), log = []; let n = 0, now = '';
  const A = await lab.student({ name: 'Caius Tan' }), B = await lab.student({ name: 'Devi Raj' }), pdf = await lab.pdf(1);
  const papers = { [A.uid]: [await lab.worksheet(A, { name: 'Apple', body: KEYED, pdf, pageCount: 1 }), await lab.worksheet(A, { name: 'Banana', body: KEYED, pdf, pageCount: 1 })], [B.uid]: [await lab.worksheet(B, { name: 'Cherry', body: KEYED, pdf, pageCount: 1 })] };
  const all = [...papers[A.uid], ...papers[B.uid]], nameOf = Object.fromEntries(all.map((id, i) => [id, ['Apple', 'Banana', 'Cherry'][i]])), owner = Object.fromEntries(all.map(id => [id, papers[A.uid].includes(id) ? A.uid : B.uid]));
  const drawn = {}, erased = {}, excused = new Set(); for (const id of all) { drawn[id] = new Set(); erased[id] = new Set(); }
  const say = w => { now = w; log.push(((Date.now() - t0) / 1000).toFixed(1) + ' ' + w); }, bad = new Set(), fail = (name, note) => { if (bad.has(name)) return; bad.add(name); lab.ok('seed ' + seed + ': ' + name, false, { note, after: now, log: log.slice(-25).join(' | ') }); };
  const errors = [], dev = [];
  async function start(d, user) {
    const p = await lab.page({ user, size: d.size, ...(d.ctx ? { context: d.ctx } : {}) }); d.ctx = p.context(); d.p = p; d.user = user; p.on('dialog', x => { say(d.i + ' asked: ' + x.message().slice(0, 60)); x.accept().catch(() => {}); });
    d.line = await line(p); await lab.until(p, () => worksheetsLoaded, null, 15000);
  }
  for (const [i, size] of [[0, 'ipadWide'], [1, 'ipadWide'], [2, 'laptop']].slice(0, tabs)) { const d = { i, size, ctx: i === 1 ? dev[0].ctx : null }; dev.push(d); await start(d, A); }
  const open = (d, id) => d.p.evaluate(i => { openWorksheet(i); }, id).catch(() => {});
  const isOpen = (d, id, ms = 40000) => lab.until(d.p, i => currentDocId === i && view === 'ws' && !wsOpening, id, ms);
  await Promise.all(dev.map(async d => { await open(d, all[0]); await isOpen(d, all[0]); }));
  if (big) { await dev[0].p.evaluate(b => { annotations.push({ id: 'photo', page: 1, type: 'image', x: 50, y: 400, w: 200, h: 100, src: 'data:image/png;base64,' + 'A'.repeat(b) }); setDirty(true); }, big); drawn[all[0]].add('photo'); await lab.wait(4000); }
  async function act(d, what, arg) {
    const res = await d.p.evaluate(([w, a]) => { if (!currentDocId || view !== 'ws') return null; const ids = () => annotations.map(x => x.id), before = ids();
      if (w === 'draw') { pushUndo(); annotations.push({ id: a, page: 1, type: 'pen', color: '#111', width: 3, points: [{ x: 50, y: 50 }, { x: 90, y: 60 }] }); renderAllOverlays(); setDirty(true); }
      if (w === 'erase') { const pens = annotations.filter(x => x.type === 'pen'); if (!pens.length) return null; const v = pens[Math.floor(pens.length * a)].id; pushUndo(); annotations = annotations.filter(x => x.id !== v); renderAllOverlays(); setDirty(true); }
      if (w === 'undo') undo(); if (w === 'redo') redo(); return { doc: currentDocId, before, after: ids() }; }, [what, arg]);
    if (!res) return; res.after.filter(i => !res.before.includes(i)).forEach(i => { drawn[res.doc].add(i); erased[res.doc].delete(i); }); res.before.filter(i => !res.after.includes(i)).forEach(i => erased[res.doc].add(i));
  }
  const server = async id => { for (let k = 0; k < 4; k++) { try { return (await lab.saved(id)).body.annotations.map(a => a.id); } catch { await lab.wait(120); } } return null; };
  const look = d => d.p.evaluate(() => ({ label: document.getElementById('saveBtn').textContent, shown: view === 'ws', doc: currentDocId, ids: annotations.map(a => a.id), edit: editCount, uid: currentUser && currentUser.uid, opening: !!wsOpening, st: { dirty, savingNow, saveFlightId, saveFails, saveStuck, dirtySince: !!dirtySince, view, epoch: wsEpoch, strays: Object.keys(strays), sync: wsSync && { ids: wsSync.ids.slice(-6), path: wsSync.path, sent: wsSync.sent.length }, gone: wsGone.slice(-8), toast: document.getElementById('toast').textContent } })).catch(() => null);
  async function check(d) {
    const s = await look(d); if (!s || !s.doc || !s.uid) return;
    if (s.uid !== owner[s.doc]) fail('nobody is shown another account’s paper', s);
    const alien = s.ids.filter(i => !drawn[s.doc].has(i)); if (alien.length) fail('no ink from another paper is on the page', { alien, paper: nameOf[s.doc] });
    if (s.shown && /✓ Saved/.test(s.label)) { const have = await server(s.doc); if (!have) return; let miss = s.ids.filter(i => !have.includes(i) && !erased[s.doc].has(i)); if (!miss.length) return;
      await lab.wait(400); const s2 = await look(d), h2 = await server(s.doc); miss = miss.filter(i => h2 && !h2.includes(i)); if (s2 && s2.edit === s.edit && s2.doc === s.doc && /✓ Saved/.test(s2.label) && miss.length) fail('“✓ Saved” is true', { miss, paper: nameOf[s.doc], server: h2, first: s.st, then: s2.st, doc: await lab.saved(s.doc).then(x => ({ path: x.bodyPath, gone: x.body.gone })) }); }
  }
  async function gone(d, how) {      // what was never sent nor kept on the device may go with a crash, and with nothing else
    const s = await d.p.evaluate(() => ({ doc: currentDocId, ids: annotations.map(a => a.id), kept: Object.keys(localStorage).filter(k => /unsaved/.test(k)).flatMap(k => { try { return JSON.parse(JSON.parse(localStorage.getItem(k)).body).annotations.map(a => a.id); } catch { return []; } }) })).catch(() => null);
    if (how === 'crash' && s && s.doc) { const have = await server(s.doc) || []; s.ids.filter(i => !have.includes(i) && !s.kept.includes(i)).forEach(i => excused.add(i)); }
    d.line.set('ok', { drop: true }); if (how === 'crash') await Promise.race([crash(d.p), lab.wait(4000)]); else await d.p.close({ runBeforeUnload: false }); errors.push(...d.p.errors);
    lab.open = lab.open.filter(x => x !== d.p); await start(d, d.user);
  }
  async function change(d, user) { d.line.set('ok'); await d.p.evaluate(() => { signOut(); }); await lab.until(d.p, () => !currentUser, null, 25000); await d.p.evaluate(u => { window.__qaUser = u; }, { sub: user.sub, uid: user.uid, email: user.email, name: user.name }); await lab.signIn(d.p); d.user = user; await lab.until(d.p, () => worksheetsLoaded, null, 15000); }
  for (let k = 0; k < steps && Date.now() - t0 < limit - 110000; k++) {
    const d = pick(dev), x = r(), w = (t, f) => { say(d.i + ' ' + t); return f(); };
    try {
      if (x < 0.40) { const id = 's' + d.i + '_' + (++n); await w('draw ' + id, () => act(d, 'draw', id)); }
      else if (x < 0.46) await w('erase', () => act(d, 'erase', r())); else if (x < 0.51) await w('undo', () => act(d, 'undo')); else if (x < 0.53) await w('redo', () => act(d, 'redo'));
      else if (x < 0.56) await w('home', () => d.p.evaluate(() => document.getElementById('backBtn').click()));
      else if (x < 0.68) { const id = pick(papers[d.user.uid]); await w('open ' + nameOf[id], () => open(d, id)); if (r() < 0.6) await lab.wait(r() * 900); }
      else if (x < 0.82) { const m = pick(MODES), drop = r() < 0.5; await w('line ' + m + (m === 'ok' && drop ? ' (what waited is dropped)' : ''), () => d.line.set(m, { drop, slow: 400 + r() * 2500 })); }
      else if (x < 0.86) await w('hide and show', () => d.p.evaluate(() => { for (const s of ['hidden', 'visible']) { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s }); document.dispatchEvent(new Event('visibilitychange')); } }));
      else if (x < 0.89) { await w('wifi off and on', () => d.p.context().setOffline(true)); await lab.wait(1500 * r()); await d.p.context().setOffline(false); }
      else if (x < 0.92) await w('press save', () => d.p.evaluate(() => document.getElementById('saveBtn').click()));
      else if (x < 0.945) await w('close the tab', () => gone(d, 'close')); else if (x < 0.965) { if (!noCrash) await w('crash', () => gone(d, 'crash')); }
      else if (d.i === 2) await w('changes hands', () => change(d, d.user === A ? B : A)); else await lab.wait(1500 * r());
    } catch (e) { say('!! ' + e.message.split('\n')[0]); if (/crashed|closed/.test(e.message)) await start(d, d.user).catch(() => {}); }
    await lab.wait(r() * 350); await check(d);
  }
  say('the storm is over'); for (const d of dev) { d.line.set('ok'); await d.p.evaluate(() => { window.dispatchEvent(new Event('online')); }).catch(() => {}); }
  const visit = async (d, list) => { for (const id of list) { await open(d, id); if (!await isOpen(d, id)) fail('every paper opens again', { i: d.i, paper: nameOf[id], state: await d.p.evaluate(() => [view, currentDocId, dirty, savingNow, saveFails, !!wsOpening, document.getElementById('toast').textContent]) }); await lab.until(d.p, () => !dirty && !savingNow, null, 20000); await check(d); } };
  if (dev[2] && dev[2].user === A) await visit(dev[2], papers[A.uid]);
  if (dev[2]) { await change(dev[2], B); await visit(dev[2], papers[B.uid]); await change(dev[2], A); }
  await Promise.all(dev.map(d => visit(d, papers[A.uid]))); for (const d of dev) await visit(d, papers[A.uid].slice().reverse());
  await lab.wait(1200); let strokes = 0;
  for (const id of all) { const have = await server(id) || [], must = [...drawn[id]].filter(i => !erased[id].has(i) && !excused.has(i)), lost = must.filter(i => !have.includes(i)), alien = have.filter(i => !drawn[id].has(i)), twice = have.filter((i, k) => have.indexOf(i) !== k); strokes += must.length;
    if (lost.length) fail('nothing written is missing from ' + nameOf[id], { lost, whole: log.join(' | ') }); if (alien.length) fail('nothing is in the wrong paper', { alien, paper: nameOf[id] }); if (twice.length) fail('nothing is there twice', { twice, paper: nameOf[id] }); }
  for (const d of dev) { const left = await d.p.evaluate(() => [Object.keys(localStorage).filter(k => /unsaved/.test(k)), Object.keys(strays), [...document.querySelectorAll('button')].filter(b => b.checkVisibility() && /…$/.test(b.innerText)).map(b => b.innerText)]); if (left.some(x => x.length)) fail('nothing is left waiting on the device', left); errors.push(...d.p.errors); }
  for (let i = errors.length; i--;) if (/access control checks/.test(errors[i])) errors.splice(i, 1);   // WebKit's word for a request the lab refused
  if (errors.length) fail('no script errors', errors.slice(0, 3));
  lab.ok('seed ' + seed + (engine ? ' ' + engine : '') + (big ? ' heavy' : '') + ': ' + log.length + ' steps, ' + strokes + ' strokes, ' + excused.size + ' lost in a crash', !bad.size, [...bad]); lab.engine = null;
}, { limit });
