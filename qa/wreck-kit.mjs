/* An impatient child, by the numbers. `plan(seed)` makes a list of things to do; `live(lab, …)` does them with real clicks,
   keys and mouse on one or two devices over a connection that comes and goes, keeps ITS OWN record of what was written and
   rubbed out, and answers with what does not agree. The same seed is the same list, so a list can be cut down (`shrink`). */
import { KEY } from './help-marking.mjs';
export const rnd = seed => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const W = [['draw', 26], ['type', 9], ['more', 4], ['erase', 5], ['undo', 5], ['redo', 2], ['zoom', 3], ['turn', 4], ['open', 9], ['home', 3], ['back', 4], ['fwd', 2], ['reload', 2.5], ['hide', 3],
  ['mark', 3], ['hint', 3], ['ask', 2], ['again', 1.5], ['board', 4], ['child', 2.5], ['person', 1.5], ['book', 2], ['save', 1], ['twice', 2], ['ok', 7], ['slow', 2.5], ['refuse', 2], ['dead', 2.5], ['half', 3], ['offline', 2.5]];
export function plan(seed, { steps = 90, devices = 1, only, without = [], extra = {}, hurry = 1 } = {}) {
  const r = rnd(seed), w = W.map(x => [x[0], extra[x[0]] ?? x[1]]).filter(x => (!only || only.includes(x[0])) && !without.includes(x[0])), sum = w.reduce((s, x) => s + x[1], 0);
  return Array.from({ length: steps }, () => { let x = r() * sum, i = 0; while ((x -= w[i][1]) > 0) i++; return { d: Math.floor(r() * devices), w: w[i][0], a: r(), b: r(), p: Math.round(r() * r() * 900 * hurry) }; });
}
const LABEL = s => { const m = /\b(P\d)\b[^.\n]{0,12}?(Maths|Mathematics|Science)/i.exec(s); return m ? m[1] + ' ' + (/sci/i.test(m[2]) ? 'science' : 'math') : ''; };
/* Every mark says which paper it was read from. */
export function labelled(lab) {
  const chat = lab.ai.chat; let n = 0;
  lab.ai.row = (page, q) => ({ continuation: false, number: String((page - 1) * 4 + q), page: 1, type: 'open', question: 'Question ' + ((page - 1) * 4 + q) + ' of the paper.', options: [], option: '', answer: '24 beads', explanation: '72 / 3 = 24.', studentAnswer: '23', verdict: q === 1 ? 'wrong' : 'correct', marks: (q === 1 ? 0 : 2) + '/2', at: [120 + q * 180, 500], feedback: 'FROM[' + lab.ai.from + '] ' + (++n), tag: '', tagWhy: '', keyed: false, topic: 'Division', lo: '', objective: 'Divide' });
  lab.ai.chat = (b, e) => { const u = b.messages.find(m => m.role === 'user')?.content, said = typeof u === 'string' ? u : (u || []).map(x => x.text || '').join('\n'); lab.ai.from = /picture is page/.test(said) ? LABEL(said) : '?'; return chat(b, e); };
}
const init = () => { window.__toasts = []; };
/* What the page itself shows and holds, without touching it. */
const look = page => page.evaluate(() => {
  const o = { uid: currentUser && currentUser.uid, view, doc: null, items: [], ep: wsEpoch, undrawn: [], ghosts: [] };
  if (view === 'ws' && currentDocId && pages.length && !wsOpening) {
    o.doc = currentDocId; o.child = activeStudent() && activeStudent().level; o.level = wsMeta.level;
    for (const a of annotations) { let t = a.text || ''; if (a.id === editingId) { const n = document.querySelector('g[data-id="' + a.id + '"] .annText'); if (n) t = n.innerText; }
      if (a.type === 'text') (t.match(/\bw\d+\b/g) || []).forEach(x => o.items.push(x)); else o.items.push(a.id); }
    for (const h of hints) if (!h.working) o.items.push(h.id);
    for (const c of chat) if (c.who === 'me') (String(c.text).match(/\bq\d+\b/g) || []).forEach(x => o.items.push(x));
    const shown = new Set([...document.querySelectorAll('#viewerArea svg g[data-id], #viewerArea svg [data-id]')].map(n => n.getAttribute('data-id'))), have = new Set(annotations.map(a => a.id));
    o.undrawn = [...have].filter(i => !shown.has(i)); o.ghosts = [...document.querySelectorAll('#viewerArea svg g[data-id]')].map(n => n.getAttribute('data-id')).filter(i => !have.has(i) && !hints.some(h => h.id === i));
    o.runAt = marking.running ? 0 : marking.runAt || 0; o.marks = marking.items.map(i => (/FROM\[(.*?)\]/.exec(i.feedback || '') || [])[1]).filter(x => x !== undefined); o.attempts = attempts;
    o.save = document.getElementById('saveBtn').textContent; o.dirty = dirty;
  }
  if (view === 'board' && wb.rec && wb.inst) { o.doc = 'b:' + wb.rec.id; o.items = wb.inst.board().strokes.map(s => s.id); }
  return o;
});
const soon = (p, ms) => Promise.race([Promise.resolve(p).catch(e => { if (/__stop/.test(e.message)) throw e; return undefined; }), new Promise(r => setTimeout(r, ms))]);
export async function live(lab, { seed = 1, ops, devices = 1, engine = 'chromium', size, sabotage = -1 } = {}) {
  const bad = [], say = (kind, x) => bad.push({ kind, ...x }), log = [];
  const TWO = [{ name: 'Mei', level: 'P5', subject: 'both' }, { name: 'Jun', level: 'P6', subject: 'math' }];
  const fam = await lab.student({ name: 'Mei', students: TWO }), other = await lab.student({ name: 'Ravi', level: 'P4', subject: 'math' });
  lab.wreckPdf = lab.wreckPdf || {}; const pdf = async n => lab.wreckPdf[n] || (lab.wreckPdf[n] = await lab.pdf(n));
  const mk = async (u, name, level, subject, n) => ({ id: await lab.worksheet(u, { name, level, subject, pageCount: n, pdf: await pdf(n), body: { annotations: [], hints: [], marking: { items: [] }, chat: [], key: KEY } }), uid: u.uid, name, label: level + ' ' + subject, level, n });
  const docs = [await mk(fam, 'Apple', 'P5', 'math', 2), await mk(fam, 'Banana', 'P5', 'science', 3), await mk(fam, 'Cherry', 'P6', 'math', 1), await mk(other, 'Durian', 'P4', 'math', 2)], byId = Object.fromEntries(docs.map(d => [d.id, d]));
  /* THE RECORD: paper → item → { on, step, dev, how } */
  const rec = {}, boards = {}, runs = {}, wiped = {}, of = k => (rec[k] = rec[k] || new Map());
  const dev = []; let n = 0, k = 0;
  for (let i = 0; i < devices; i++) {
    const p = await lab.page({ user: fam, engine, size: size || (i ? 'laptop' : 'ipadWide'), init }); p.i = i; p.who = fam; p.net = 'ok'; p.held = []; p.has = {}; p.saidOut = [];
    p.on('dialog', d => { p.saidOut.push(d.type() + ':' + d.message().slice(0, 60)); d.accept().catch(() => {}); });
    const wire = async r => { const q = r.request(), m = p.net; if (m === 'ok' || q.method() === 'OPTIONS') return r.fallback().catch(() => {});
      if (m === 'refuse') return r.abort('connectionfailed').catch(() => {});
      if (m === 'slow') { await lab.wait(300 + (++k * 379) % 2600); return r.fallback().catch(() => {}); }
      if (m === 'half') { if (!/:commit|\/o\?|\/o\/|:9199/.test(q.url()) || q.method() === 'GET' || ++k % 2) return r.fallback().catch(() => {}); try { await r.fetch(); } catch { /* the page went */ } return r.abort('connectionreset').catch(() => {}); }
      const lost = await new Promise(go => p.held.push(go)); return (lost ? r.abort('connectionreset') : r.fallback()).catch(() => {}); };
    await p.route(/127\.0\.0\.1:(8080|9199)\//, wire); await p.route('https://firebasestorage.googleapis.com/**', wire); await p.route(lab.api + '/**', wire);
    dev.push(p);
  }
  const net = async (p, m) => { if (p.net === 'offline') await p.context().setOffline(false); const was = p.net; p.net = m; if (was === 'dead') p.held.splice(0).forEach((go, i) => go(i % 2 === 1)); if (m === 'offline') await p.context().setOffline(true); };
  const see = async (p, what, step, may) => {            // after (or before) an act: what changed, and was it ours to change
    const s = await look(p); if (!s.doc) { p.was = s; return s; }
    if (s.uid && byId[s.doc] && byId[s.doc].uid !== s.uid) say('SOMEBODY ELSE’S PAPER', { step, dev: p.i, doc: byId[s.doc].name });
    if (byId[s.doc] && s.child && s.child !== byId[s.doc].level) say('THE OTHER CHILD’S PAPER ON SCREEN', { step, dev: p.i, doc: byId[s.doc].name, child: s.child });
    const R = of(s.doc), now = new Set(s.items), same = p.was && p.was.doc === s.doc && p.was.ep === s.ep, before = new Set(same ? p.was.items : p.has[s.doc] || []);
    for (const i of now) if (!before.has(i)) { const r = R.get(i); if (!r) { if (same && what) R.set(i, { on: true, step, dev: p.i, how: what }); else R.set(i, { on: true, step, dev: p.i, how: 'seen' }); R.get(i).h = [step + '/' + p.i + '+' + (what || 'seen')]; } else if (!r.on && what && may) { Object.assign(r, { on: true, step, how: what }); r.h.push(step + '/' + p.i + '+' + what); } else if (!r.on) r.h.push(step + '/' + p.i + ' came back on screen'); }
    for (const i of before) if (!now.has(i)) { const r = R.get(i); if (!r || !r.on) continue; if (what && may && same) { Object.assign(r, { on: false, step, how: what }); r.h.push(step + '/' + p.i + '-' + what); } else { say('GONE FROM THE SCREEN', { step, dev: p.i, doc: byId[s.doc]?.name || s.doc, item: i, written: r, during: what || 'between', reopened: !same, net: p.net }); r.told = true; } }
    if (s.undrawn.length && what !== 'open') { const again = await (lab.wait(250), look(p)); if (again.undrawn.length) say('HELD BUT NOT DRAWN', { step, dev: p.i, items: again.undrawn.slice(0, 5) }); }
    if (s.ghosts.length) { await lab.wait(250); const again = await look(p); if (again.ghosts.length && !again.items.some(i => again.ghosts.includes(i))) say('DRAWN BUT NOT HELD', { step, dev: p.i, items: again.ghosts.slice(0, 5) }); }
    if (byId[s.doc]) { const alien = s.marks.filter(m => m && m !== byId[s.doc].label); if (alien.length) say('ANOTHER PAPER’S MARKS', { step, dev: p.i, doc: byId[s.doc].name, alien }); if (s.runAt) runs[s.doc] = Math.max(runs[s.doc] || 0, s.runAt); }
    p.was = s; p.has[s.doc] = s.items; return s;
  };
  const kids = p => p.evaluate(() => ({ level: activeStudent() && activeStudent().level, uid: currentUser && currentUser.uid, list: worksheets.map(w => w.id) }));
  const at = (p, pg, x, y) => p.evaluate(([i, a, b]) => { i = Math.min(i, pages.length); const pgs = pages[i - 1], area = document.getElementById('viewerArea'); let r = pgs.svg.getBoundingClientRect(); const v = area.getBoundingClientRect(), z = r.width / pgs.baseW; const X = r.left + a * z, Y = r.top + b * z; if (Y < v.top + 30 || Y > v.bottom - 60) area.scrollTop += Y - v.top - v.height / 3; if (X < v.left + 20 || X > v.right - 90) area.scrollLeft += X - v.left - v.width / 3; r = pgs.svg.getBoundingClientRect();
    const q = [r.left + a * z, r.top + b * z], hit = document.elementFromPoint(q[0], q[1]); return { x: q[0], y: q[1], z, free: !!hit && (hit === pgs.svg || pgs.svg.contains(hit) || pgs.wrap.contains(hit)), over: hit ? (hit.id || String(hit.className.baseVal ?? hit.className) || hit.tagName) + ' in ' + (hit.closest('[id]')?.id || '') : 'off the screen' }; }, [pg, x, y]);
  const spot = async (p, pg, x, y) => { let q = await at(p, pg, x, y); if (!q.free) { await p.keyboard.press('Escape'); await p.evaluate(() => { document.querySelector('.adv-celebration')?.remove(); if (buddyCoversPage()) closeBuddy(); }); q = await at(p, pg, x, y); } return q; };
  const waitOpen = async (p, id, ms) => lab.until(p, i => currentDocId === i && view === 'ws' && !wsOpening && pages.length && !wsKey.scanPending, id, ms);
  const enter = async (p, u) => { const now = await p.evaluate(() => currentUser && currentUser.uid); if (now === u.uid) return true; if (now) { await p.evaluate(() => document.getElementById('signOutBtn').click()); await lab.until(p, () => !currentUser, null, 20000); } await p.evaluate(x => { window.__qaUser = x; }, { sub: u.sub, uid: u.uid, email: u.email, name: u.name }); await lab.until(p, () => document.getElementById('signInBtn2').checkVisibility(), null, 8000); await p.evaluate(() => document.getElementById('signInBtn2').click()); return lab.until(p, i => currentUser && currentUser.uid === i && worksheetsLoaded && worksheets.length, u.uid, 20000); };
  async function act(p, o, step) {
    if (/^(draw|type|more|mark|hint|ask|undo|erase)$/.test(o.w) && o.p % 4 && !(await p.evaluate(() => view === 'ws' && currentDocId || wb.rec || wsOpening))) { log.push('(open)'); await act(p, { ...o, w: 'open', b: 0 }, step); }
    let s = await see(p, '', step); const here = byId[s.doc], ink = here && !p.busyOpen;
    const place = () => { n++; return [1 + Math.floor(o.b * here.n), 50 + (n % 6) * 85, 110 + (Math.floor(n / 6) % 28) * 25]; };
    switch (o.w) {
      case 'draw': {
        if (s.doc?.startsWith('b:')) { const b = await p.locator('.wbStage').boundingBox(); if (!b) return; n++; const x = b.x + 60 + (n % 5) * 110, y = b.y + 60 + (Math.floor(n / 5) % 14) * 28; await p.evaluate(() => wb.inst.setTool && wb.inst.setTool('pen')); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 60, y + 8, { steps: 3 }); await p.mouse.up(); await see(p, 'board line', step, true); return; }
        if (!ink) return 'no paper'; const [pg, x, y] = place(); await p.evaluate(() => { commitActiveTextEdit(); setTool('pen'); }); await see(p, 'draw', step, true); const q = await spot(p, pg, x, y); if (!q.free) return 'covered by ' + q.over;
        const was = new Set(p.was.items); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x + 25 * q.z, q.y + 5, { steps: 2 }); await p.mouse.move(q.x + 50 * q.z, q.y - 4, { steps: 2 }); if (o.a < 0.12) await lab.wait(500 + o.b * 2500); await p.mouse.up();
        s = await see(p, 'draw', step); if (s.doc === here.id && !s.items.some(i => !was.has(i))) return 'the stroke is not there'; return; }
      case 'type': { if (!ink) return 'no paper'; const [pg, x, y] = place(); await p.evaluate(() => { commitActiveTextEdit(); setTool('text'); }); await see(p, 'type', step, true); const q = await spot(p, pg, x, y); if (!q.free) return 'covered by ' + q.over;
        const word = 'w' + (++n); await p.mouse.click(q.x, q.y); await p.keyboard.type(word + ' ', { delay: o.a < 0.3 ? 120 : 0 }); s = await see(p, 'type', step); if (o.b > 0.5) { await p.keyboard.press('Escape'); s = await see(p, 'type', step); } if (s.doc === here.id && !s.items.includes(word)) { say('A TYPED WORD IS NOT THERE', { step, dev: p.i, word, net: p.net, now: await p.evaluate(() => [editingId, document.activeElement.className, annotations.filter(a => a.type === 'text').map(a => a.text)]) }); } return; }
      case 'more': { if (!ink) return 'no paper'; const box = await p.evaluate(a => { const t = annotations.filter(x => x.type === 'text' && /w\d/.test(x.text)); if (!t.length) return null; const x = t[Math.floor(a * t.length)]; return [x.page, x.x + 8, x.y + 10, x.id]; }, o.a); if (!box) return; await p.evaluate(() => { commitActiveTextEdit(); setTool('text'); }); await see(p, 'more', step, true); const q = await spot(p, ...box); if (!q.free) return 'covered by ' + q.over; await p.mouse.click(q.x, q.y); await p.keyboard.press('End'); const word = 'w' + (++n); await p.keyboard.type(' ' + word); s = await see(p, 'more', step); if (s.doc === here.id && !s.items.includes(word)) say('A WORD ADDED TO A BOX IS NOT THERE', { step, dev: p.i, word, box }); return; }
      case 'erase': { if (!ink) return; const t = await p.evaluate(a => { commitActiveTextEdit(); const l = annotations.filter(x => x.type === 'pen'); if (!l.length) return null; const x = l[Math.floor(a * l.length)], m = x.points[Math.floor(x.points.length / 2)]; setTool('eraser'); return [x.page, m.x, m.y, x.id]; }, o.a); if (!t) return; await see(p, 'erase', step, true); const q = await spot(p, ...t); if (!q.free) return 'covered by ' + q.over; await p.mouse.move(q.x, q.y - 14); await p.mouse.down(); await p.mouse.move(q.x, q.y + 14, { steps: 5 }); await p.mouse.up(); s = await see(p, 'erase', step, true); if (s.items.includes(t[3])) return 'the eraser left it'; return; }
      case 'undo': case 'redo': { if (!ink) return; await see(p, o.w, step, true); await p.evaluate(w => document.getElementById(w + 'Btn').click(), o.w); if (o.a > 0.6) await p.evaluate(w => document.getElementById(w + 'Btn').click(), o.w); await see(p, o.w, step, true); return; }
      case 'zoom': if (ink) await p.evaluate(a => document.getElementById(a < 0.4 ? 'zoomInBtn' : a < 0.8 ? 'zoomOutBtn' : 'fitBtn').dispatchEvent(new MouseEvent('click', { bubbles: true })), o.a); if (ink) await p.keyboard.down('Control'), await p.mouse.move(500, 400), await p.mouse.wheel(0, o.b > 0.5 ? 120 : -120), await p.keyboard.up('Control'); return;
      case 'turn': if (ink) { await p.mouse.move(500, 400); await p.mouse.wheel(0, (o.a - 0.4) * 3000); } return;
      case 'open': case 'twice': { const w = await kids(p), can = docs.filter(d => w.list.includes(d.id)); if (!can.length) return 'empty shelf'; const d = can[Math.floor(o.a * can.length)]; await p.evaluate(([i, j]) => { openWorksheet(i); if (j) openWorksheet(j); }, [d.id, o.w === 'twice' ? can[Math.floor(o.b * can.length)].id : '']); const t = o.w === 'twice' ? can[Math.floor(o.b * can.length)] : d; if (o.b < 0.75) { await waitOpen(p, t.id, 4500); await see(p, '', step); } return; }
      case 'home': await p.evaluate(() => { const b = document.getElementById(view === 'board' ? 'wbBackBtn' : view === 'mistake' ? 'mistBackBtn' : 'backBtn'); b.click(); }); return;
      case 'back': { await see(p, 'typing', step); await soon(p.evaluate(() => { history.back(); }), 2000); await lab.wait(250); if (!p.url().startsWith(lab.site)) { log.push('(left the app)'); await lab.wait(o.a * 800); if (p.net !== 'slow') await net(p, 'ok'); await p.goForward({ waitUntil: 'load', timeout: 9000 }).catch(() => {}); if (!p.url().startsWith(lab.site)) await p.goto(lab.site + '/index.html', { waitUntil: 'load' }); p.was = null; await lab.until(p, () => typeof currentUser !== 'undefined' && (worksheetsLoaded || document.getElementById('signedOutCard').checkVisibility()), null, 9000); if (p.was === null && !await p.evaluate(() => !!currentUser)) await enter(p, p.who); } return; }
      case 'fwd': await soon(p.evaluate(() => { history.forward(); }), 2000); return;
      case 'save': if (ink) await p.evaluate(() => document.getElementById('saveBtn').click()); return;
      case 'hide': await p.evaluate(() => { for (const x of ['hidden', 'visible']) { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => x }); document.dispatchEvent(new Event('visibilitychange')); if (x === 'hidden') window.dispatchEvent(new PageTransitionEvent('pagehide')); else window.dispatchEvent(new PageTransitionEvent('pageshow')); } }); return;
      case 'reload': { if (o.a < 0.75) await net(p, 'ok'); if (p.net === 'offline') await net(p, 'ok'); await see(p, 'typing', step, false); await p.reload({ waitUntil: 'load' }); p.was = null; await lab.until(p, () => typeof currentUser !== 'undefined' && (currentUser || document.getElementById('signedOutCard').checkVisibility()) && (worksheetsLoaded || !currentUser), null, 9000); return; }
      case 'mark': if (!ink || !s.items.length) return; await p.evaluate(() => { commitActiveTextEdit(); openBuddy('marking'); }); await see(p, 'mark', step, true); await soon(p.click('#buddyFoot .footRow .btnPrimary', { timeout: 1500 }), 2000); await soon(p.locator('.markChoiceBtn', { hasText: 'Remark all' }).click({ timeout: 500 }), 800); if (o.b < 0.5) await lab.until(p, () => !marking.running, null, 6000); return;
      case 'hint': { if (!ink) return; const [pg] = place(); await p.evaluate(() => { commitActiveTextEdit(); setTool('hint'); }); const q = await spot(p, pg, 250, 120 + o.a * 500); if (!q.free) return 'covered by ' + q.over; await p.mouse.click(q.x, q.y); if (o.b < 0.6) await lab.until(p, () => hints.every(h => !h.working), null, 4000); return; }
      case 'ask': if (!ink) return; await p.evaluate(() => { commitActiveTextEdit(); openBuddy('chat'); }); await soon(p.fill('#chatInput', 'why is q' + (++n), { timeout: 1500 }), 2000); await soon(p.press('#chatInput', 'Enter', { timeout: 1000 }), 1500); await see(p, 'ask', step); return;
      case 'again': if (!ink || !s.items.length) return; await p.evaluate(() => { commitActiveTextEdit(); openBuddy('marking'); }); await see(p, 'again', step, true); await soon(p.locator('#buddyFoot button', { hasText: 'Practise again' }).click({ timeout: 1000 }), 1500); wiped[here.id] = step; { const kept = p.was.items.filter(i => /^q\d/.test(i)); s = await see(p, 'again', step, true); kept.forEach(i => { if (!s.items.includes(i)) say('PRACTISE AGAIN TOOK THE CHAT', { step, i }); }); } return;
      case 'board': { const w = await p.evaluate(() => currentUser && currentUser.uid); if (!w) return; const mine = Object.keys(boards).filter(i => boards[i] === w);
        if (s.doc?.startsWith('b:') && o.a < 0.3) { await p.click('#wbCloseBtn', { timeout: 1500 }).catch(() => {}); return; }
        if (!mine.length || (o.a > 0.93 && mine.length < 3)) { await p.evaluate(() => { showView('board'); return soon2(wbShowList()); function soon2(x) { return Promise.race([x, new Promise(r => setTimeout(r, 2500))]); } }); await soon(p.click('.wbListNew', { timeout: 2000 }), 2500); if (await lab.until(p, () => wb.rec && document.getElementById('wbEditor').classList.contains('open'), null, 4000)) boards[await p.evaluate(() => wb.id)] = w; }
        else { await p.evaluate(i => { wbOpen(i); }, mine[Math.floor(o.b * mine.length)]); await lab.until(p, () => !!wb.rec, null, 4000); }
        await see(p, '', step); if (p.was.doc?.startsWith('b:')) for (let i = 0; i < 2; i++) await act(p, { ...o, w: 'draw' }, step); return; }
      case 'child': if (p.who !== fam) return; await see(p, 'typing', step); await p.evaluate(() => document.getElementById('whoAmI').click()); await lab.until(p, () => view !== 'ws', null, 2000); return;
      case 'person': { const was = p.who; await see(p, 'typing', step); await p.evaluate(() => document.getElementById('signOutBtn').click()); if (!await lab.until(p, () => !currentUser, null, 30000)) return say('CANNOT SIGN OUT', { step, dev: p.i, net: p.net, said: p.saidOut.slice(-2) }); await net(p, 'ok'); p.who = was === fam ? other : fam; const u = p.who; p.was = null;
        const left = await p.evaluate(() => [annotations.length && view === 'ws', document.querySelectorAll('#wsView.on').length]); if (left[0] || left[1]) say('THE LAST PUPIL’S PAPER STAYS UP', { step, left });
        await p.evaluate(x => { window.__qaUser = x; }, { sub: u.sub, uid: u.uid, email: u.email, name: u.name }); await lab.until(p, () => document.getElementById('signInBtn2').checkVisibility(), null, 8000); await p.evaluate(() => document.getElementById('signInBtn2').click()); if (!await lab.until(p, i => currentUser && currentUser.uid === i && worksheetsLoaded && worksheets.length, u.uid, 20000)) say('CANNOT SIGN IN AGAIN', { step }); return; }
      case 'book': await see(p, 'typing', step); await p.evaluate(() => document.getElementById('mistakesBtn').click()); if (o.a < 0.7 && await lab.until(p, () => mistakes.length && document.querySelectorAll('#mistList .mistCard').length, null, 3000)) { await soon(p.locator('#mistTools button', { hasText: 'Practise all' }).first().click({ timeout: 1000 }), 1300); await soon(p.fill('#pracAnswer', '24 beads', { timeout: 1200 }), 1500); await soon(p.locator('#pracFoot button', { hasText: 'Check my answer' }).click({ timeout: 1000 }), 1300); if (o.b < 0.6) await lab.wait(900); await p.evaluate(() => { document.querySelector('.adv-celebration')?.remove(); if (document.getElementById('pracModal').classList.contains('open')) document.getElementById('pracX').click(); }); } return;
      default: await net(p, o.w);
    }
  }
  const t0 = Date.now();
  for (const [step, o] of ops.entries()) {
    if (sabotage === step) await dev[0].evaluate(() => { annotations = annotations.slice(1); editCount++; setDirty(true); });
    const p = dev[o.d % devices]; let r;
    try { r = await Promise.race([act(p, o, step), new Promise((_, no) => setTimeout(() => no(new Error('an act of 45 s')), 45000))]); } catch (e) { r = 'THREW ' + String(e.message).split('\n')[0]; if (!/navigation|context was destroyed/.test(r)) say('THE DRIVER THREW', { step, op: o.w, dev: p.i, why: String(e.stack).slice(0, 400) }); }
    log.push(step + '/' + p.i + ':' + o.w + (r ? '(' + r + ')' : '')); if (bad.length > 12) break; log[log.length - 1] += '@' + (Date.now() - t0); await lab.wait(o.p);
  }
  const lines = Date.now() - t0;
  /* Quiet again. Every device goes round every paper and board, which is what sends anything it still keeps. */
  for (const p of dev) { await net(p, 'ok'); await p.evaluate(() => window.dispatchEvent(new Event('online'))).catch(() => {}); }
  await lab.wait(1500);
  const visit = async (p, d, tag) => { for (let i = 0; i < 2; i++) { if (await p.evaluate(x => worksheets.some(w => w.id === x), d.id)) break; await p.evaluate(() => { if (myStudents.length > 1) document.getElementById('whoAmI').click(); }); await lab.until(p, x => worksheetsLoaded && worksheets.some(w => w.id === x), d.id, 6000); }
    for (let i = 0; i < 3; i++) { await p.evaluate(x => { openWorksheet(x); }, d.id); if (await waitOpen(p, d.id, 12000)) break; if (i === 2) { say('DOES NOT OPEN', { doc: d.name, dev: p.i ?? tag, state: await p.evaluate(() => [view, currentDocId, dirty, savingNow, saveFails, worksheets.map(w => w.name), document.getElementById('toast').textContent]) }); return null; } }
    if (!await lab.until(p, () => !dirty && !savingNow && !marking.running && /Saved|Save$/.test(document.getElementById('saveBtn').textContent), null, 30000)) say('NEVER SAVED', { doc: d.name, dev: p.i ?? tag, state: await p.evaluate(() => [dirty, savingNow, saveFails, marking.running, document.getElementById('saveBtn').textContent, document.getElementById('toast').textContent]) }); return look(p); };
  try {
    for (const round of [0, 1]) for (const p of dev) { for (const u of round ? [fam] : [other, fam]) { if (!await enter(p, u)) { say('CANNOT SIGN IN AT THE END', { dev: p.i }); continue; } for (const d of docs.filter(x => x.uid === u.uid)) { p.was = null; const s = await visit(p, d); if (s && round) await see(p, '', 'end'); } for (const b of Object.keys(boards).filter(x => boards[x] === u.uid)) { await p.evaluate(i => { wbOpen(i); }, b); await lab.until(p, () => !!wb.rec, null, 8000); await lab.until(p, () => wb.rec && !wbDirty() && !wb.rec.saving && !wb.rec.looking, null, 15000); } } await p.evaluate(() => { if (view !== 'home') goHome(); }); }
    await lab.wait(2500);
    /* ON THE SERVER */
    const books = {}, final = {};
    for (const d of docs) { const w = await lab.saved(d.id), R = of(d.id), b = w.body || {}, items = []; (b.annotations || []).forEach(a => { if (a.type === 'text') (String(a.text).match(/\bw\d+\b/g) || []).forEach(x => items.push(x)); else items.push(a.id); }); (b.hints || []).forEach(h => items.push(h.id)); (b.chat || []).forEach(c => { if (c.who === 'me') (String(c.text).match(/\bq\d+\b/g) || []).forEach(x => items.push(x)); });
      const have = new Set(items); final[d.id] = have; const hintIds = new Set((b.hints || []).map(h => h.id)); const lost = [...R].filter(([i, r]) => r.on && !have.has(i)), back = [...R].filter(([i, r]) => !r.on && have.has(i)), alien = [...have].filter(i => !R.has(i) && !hintIds.has(i)), dup = items.filter((x, i) => items.indexOf(x) !== i);
      if (lost.length) say('NOT ON THE SERVER', { doc: d.name, lost: lost.slice(0, 6), of: R.size, wipedAt: wiped[d.id] }); if (back.length) say('RUBBED OUT, AND BACK', { doc: d.name, back: back.slice(0, 6) }); if (alien.length) say('NEVER WRITTEN HERE', { doc: d.name, alien: alien.slice(0, 6) }); if (dup.length) say('TWICE', { doc: d.name, dup: dup.slice(0, 6) });
      const wrong = ((b.marking || {}).items || []).map(i => (/FROM\[(.*?)\]/.exec(i.feedback || '') || [])[1]).filter(x => x && x !== d.label); if (wrong.length) say('MARKS OF ANOTHER PAPER ON THE SERVER', { doc: d.name, wrong });
      if (runs[d.id] && wiped[d.id] === undefined && !((b.marking || {}).runAt >= runs[d.id])) say('THE MARKING IS GONE', { doc: d.name, seen: runs[d.id], now: (b.marking || {}).runAt }); if (w.name !== d.name || w.level !== d.level) say('RENAMED', { doc: d.name, now: [w.name, w.level] });
      books[d.name] = R.size + '/' + [...R.values()].filter(r => r.on).length; }
    for (const u of [fam, other]) { const m = (await lab.db.collection('users').doc(u.uid).collection('mistakes').get()).docs.map(x => x.data()); const keys = {}; m.forEach(x => { const d = byId[x.docId], from = (/FROM\[(.*?)\]/.exec(x.feedback || '') || [])[1]; if (!d || d.uid !== u.uid) say('A MISTAKE IN THE WRONG BOOK', { doc: x.docName, u: u.name }); else if ((from && from !== d.label) || (x.child && x.child !== (d.uid === other.uid ? 'Ravi' : d.level === 'P5' ? 'Mei' : 'Jun'))) say('A MISTAKE FILED WRONGLY', { doc: d.name, from, child: x.child }); const key = x.docId + '|' + x.number; if (keys[key]) say('THE SAME MISTAKE TWICE', { doc: x.docName, number: x.number, keys: [keys[key], x.key] }); keys[key] = x.key; }); books['book ' + u.uid.slice(0, 4)] = m.length; }
    for (const b of Object.keys(boards)) { let j = null; try { j = JSON.parse((await lab.bucket.file('tutor-mistakes/' + boards[b] + '/boards/' + b + '.json').download())[0].toString()); } catch { /* none */ } const have = new Set((j?.strokes || []).map(s => s.id)), lost = [...of('b:' + b)].filter(([i, r]) => r.on && !have.has(i)); if (lost.length || !j) say('A BOARD LOST LINES', { board: b, there: !!j, lost: lost.slice(0, 6), of: of('b:' + b).size }); books['board'] = (books.board || '') + ' ' + have.size; }
    /* A DEVICE THAT HAS NEVER SEEN ANY OF IT */
    const c = await lab.page({ user: fam, engine, init }); c.i = 'new'; dev.fresh = c;
    for (const d of docs.slice(0, 3)) { const s = await visit(c, d, 'new'); if (!s) continue; const now = new Set(s.items), miss = [...final[d.id]].filter(i => !now.has(i)); if (miss.length || s.undrawn.length) say('ON THE SERVER, NOT ON A NEW DEVICE', { doc: d.name, miss, undrawn: s.undrawn }); }
    for (const p of [...dev, c]) { const e = [...new Set(p.errors.filter(x => !/due to access control checks/.test(x)))]; if (e.length) say('SCRIPT ERROR', { dev: p.i, e: e.slice(0, 4) }); }
    for (const p of dev) { const left = await p.evaluate(() => [Object.keys(localStorage).filter(x => /unsaved/.test(x)), Object.keys(strays)]); if (left[0].length || left[1].length) say('LEFT ON THE DEVICE', { dev: p.i, left }); }
    log.push('| ' + JSON.stringify(books));
  } catch (e) { say('THE END THREW', { why: String(e.stack).slice(0, 500) }); }
  for (const p of [...dev, dev.fresh].filter(Boolean)) await p.context().close().catch(() => {});
  return { bad, log, secs: Math.round(lines / 1000) };
}
export const told = (lab, seed, out) => { const kinds = {}; out.bad.forEach(b => { (kinds[b.kind] = kinds[b.kind] || []).push(b); }); lab.ok('seed ' + seed + ' (' + out.secs + ' s): nothing lost, nothing mixed up', !out.bad.length, Object.entries(kinds).map(([k, l]) => k + ' ×' + l.length + ' ' + JSON.stringify(l.slice(0, 2))).join('\n         ').slice(0, 2400)); const odd = out.log.filter(l => /\(/.test(l)); lab.note('seed', seed, out.log.length + ' acts', 'odd: ' + odd.slice(0, 10).join(' ')); lab.note('  end', out.log.at(-1)); if (out.bad.length) lab.note('  LOG', out.log.join(' ').slice(0, 700), ' … ' + out.log.join(' ').slice(-3300)); };
/* Several children at once, each on their own. */
export const many = (seeds, o = {}) => Object.assign(async lab => { labelled(lab); await Promise.all(seeds.map(async s => { const out = await live(lab, { ...o, seed: s, ops: plan(s, o) }).catch(e => ({ bad: [{ kind: 'THREW', e: String(e.stack).slice(0, 500) }], log: [], secs: 0 })); told(lab, s, out); })); }, { limit: o.limit || 290000 });
/* Halves, then quarters, … are left out as long as `kind` still happens. */
export const shrink = (seed, kind, o = {}, first) => Object.assign(async lab => {
  labelled(lab); let ops = first || plan(seed, o); const end = Date.now() + (o.limit || 400000) - 60000, hit = async l => { const r = await live(lab, { ...o, seed, ops: l }); return r.bad.find(b => b.kind === kind); };
  for (let size = Math.ceil(ops.length / 2); size >= 1 && Date.now() < end; size = size === 1 ? 0 : Math.ceil(size / 2)) for (let i = 0; i < ops.length && Date.now() < end;) { const chunks = [i, i + size, i + 2 * size].filter(j => j < ops.length).map(j => [...ops.slice(0, j), ...ops.slice(j + size)]), r = await Promise.all(chunks.map(c => hit(c).catch(() => null))), w = r.findIndex(Boolean); if (w >= 0) { ops = chunks[w]; lab.note(ops.length + ' left', JSON.stringify(r[w]).slice(0, 300)); i += w * size; } else i += size * chunks.length; }
  lab.note('SHRUNK', JSON.stringify(ops)); 
}, { limit: o.limit || 400000 });
