/* A P5 pupil's days on an iPad. Not a scenario file. */
import { drag, tapPage } from './week-kit.mjs';
export { drag, tapPage };
const page = qs => qs.map(q => `<p style="margin:16px 0 0"><b>${q[0]})</b> ${q[2]} <span style="float:right">(${q[7]})</span></p>${q[8] ? '<p style="margin:8px 0 0 24px">' + q[8].map((o, i) => `(${i + 1}) ${o}`).join(' &nbsp; &nbsp; ') + ' &nbsp; ( &nbsp; &nbsp; )</p>' : ''}<div style="height:120px"></div>`).join('');
/* number, page, printed question, what the pupil wrote, right answer, verdict, got, out of, options, topic */
export const BOOK = {
  whole: { name: 'P5 Maths WA1 Whole Numbers', subject: 'math', topic: 'Whole Numbers', qs: [
    ['1', 1, 'Which digit in 47 652 is in the hundreds place?', '(2)', '6', 'wrong', 0, 2, ['7', '5', '6', '2'], 'Whole Numbers'],
    ['2', 1, '3 equal groups contain 72 beads. How many beads are in each group?', '24', '24 beads', 'correct', 2, 2, null, 'Whole Numbers'],
    ['3', 1, 'Mei has 4 times as many stickers as Ali. They have 95 stickers altogether. How many stickers does Mei have?', '95 ÷ 4 = 23.75', '76 stickers', 'wrong', 0, 3, null, 'Whole Numbers'],
    ['4', 1, '5 pens cost $12.50. What is the cost of 8 pens?', '$20', '$20', 'correct', 3, 3, null, 'Whole Numbers'],
    ['5', 2, 'Find the value of 48 − 6 × 5 + 2.', '212', '20', 'partial', 1, 2, null, 'Whole Numbers'],
    ['6', 2, 'Round 47 652 to the nearest hundred.', '47 700', '47 700', 'correct', 1, 1, null, 'Whole Numbers'],
    ['7', 2, 'A baker packs 144 buns equally into 6 boxes. How many buns are in each box?', '', '24 buns', '', 0, 2, null, 'Whole Numbers']] },
  water: { name: 'Water cycle homework', subject: 'science', topic: 'Water', qs: [
    ['1', 1, 'Water droplets formed on the outside of a cold can. Explain how they formed.', 'The can leaked.', 'Water vapour in the air touched the cold can, lost heat and condensed.', 'wrong', 0, 2, null, 'Cycles'],
    ['2', 1, 'Name the process when a puddle dries up on a hot day.', 'evaporation', 'Evaporation', 'correct', 1, 1, null, 'Cycles'],
    ['3', 2, 'State two things that make water evaporate faster.', 'wind', 'Wind and a higher temperature', 'partial', 1, 2, null, 'Cycles']] },
  frac: { name: 'P5 Maths Fractions Drill', subject: 'math', topic: 'Fractions', qs: [
    ['1', 1, 'A tank is 2/5 full. It holds 60 litres when full. How much water is in it?', '24', '24 litres', 'correct', 2, 2, null, 'Fractions'],
    ['2', 1, 'What is 3/4 of 48?', '32', '36', 'wrong', 0, 2, null, 'Fractions'],
    ['3', 2, 'Ali ate 1/3 of a cake and Mei ate 1/4 of it. What fraction was left?', '5/12', '5/12', 'correct', 3, 3, null, 'Fractions'],
    ['4', 2, 'Arrange 0.45, 0.405 and 0.54 from the smallest.', '0.45, 0.405, 0.54', '0.405, 0.45, 0.54', 'wrong', 0, 2, null, 'Decimals']] } };
export const pagesOf = P => Math.max(...P.qs.map(q => q[1]));
export const pdf = (lab, P, key) => lab.pdf([...Array.from({ length: pagesOf(P) }, (_, i) => `<h2>${P.name}${i ? ' &nbsp; page ' + (i + 1) : ''}</h2>${i ? '' : '<p>Name: ______________ &nbsp; Class: ________</p>'}` + page(P.qs.filter(q => q[1] === i + 1))), ...(key ? ['<h2>Answer Key</h2>' + P.qs.map(q => `<p>${q[0]}) ${q[4]}</p>`).join('')] : [])]);
const words = b => { const u = b.messages.find(m => m.role === 'user')?.content; return typeof u === 'string' ? u : (u || []).map(x => x.text || '').join('\n'); };
/* An AI at its ordinary speed. lab.cur is the paper in hand, lab.redo(q) → true once the pupil has put a question right. */
export function ordinary(lab) {
  Object.assign(lab.ai.times, { chatFirst: 300, chatToken: 12, respFirst: 2000, respToken: 15, gemini: 2500, decide: 300 }); lab.fnDelay = 120; lab.fixed = new Set(); lab.asked = [];
  lab.ai.paper = { subject: 'science', level: 'P5', title: 'P5 Science Water Cycle', school: '', exam: false, topic: 'Water', keyPages: [] };
  const real = lab.ai.chat;
  lab.ai.chat = async (b, e) => { const s = String(b.messages[0].content), t = words(b), p = Number(/picture is page (\d+)/.exec(t)?.[1] || 0); lab.asked.push(p ? 'mark page ' + p : s.slice(0, 70).replace(/\s+/g, ' '));
    if (p) { await lab.wait(4500); const P = lab.cur, mine = P.qs.filter(q => q[1] === p); return JSON.stringify({ questions: mine.map((q, i) => { const ok = lab.fixed.has(P.name + q[0]), v = ok ? 'correct' : lab.half?.(q) ? '' : q[5]; return { continuation: false, number: q[0], page: 1, type: q[8] ? 'mcq' : 'open', question: q[2], options: (q[8] || []).map((text, k) => ({ label: String(k + 1), text })), option: q[8] ? '3' : '', answer: q[4], explanation: 'Work it out step by step. The answer is ' + q[4] + '.', studentAnswer: ok ? q[4] : v ? q[3] : '', verdict: v, marks: (ok ? q[7] : v ? q[6] : 0) + '/' + q[7], at: [Math.min(900, 190 + i * 200), 420], feedback: v === 'correct' ? 'Well done, every step is clear.' : v === 'wrong' ? 'Read the question once more. What is it asking you to find?' : v === 'partial' ? 'You are close. Check the order of your steps.' : '', tag: '', tagWhy: '', keyed: false, topic: q[9], lo: '', objective: 'Solve it' }; }) }); }
    if (s.includes('who is stuck on ONE')) { await lab.wait(2700); const sci = lab.cur.subject === 'science'; return JSON.stringify({ ...JSON.parse(await real(b, e)), question: sci ? lab.cur.qs[0][2] : lab.cur.qs[2][2], number: sci ? '1' : '3', rungs: (sci ? [['nudge', 'What is all around the can that you cannot see?'], ['concepts', 'Think about what happens when a gas touches something cold.', ['water vapour', 'condensation']], ['method', 'Say what touched the can, what it lost, and what it became.'], ['answer', 'Water vapour in the air lost heat to the cold can and condensed into droplets.']] : [['nudge', 'Who has more stickers? How many times as many?'], ['concepts', 'Four units for Mei and one unit for Ali make five equal units.', ['equal units', 'total']], ['method', 'Find one unit first: divide the total by the number of units.'], ['answer', '95 ÷ 5 = 19, and 19 × 4 = 76 stickers.']]).map(([key, text, keywords = []]) => ({ key, text, keywords })) }); }
    if (s.includes('Draw the BAR MODEL')) { await lab.wait(2500); return JSON.stringify({ why: 'Four equal units for Mei and one for Ali.', bars: [{ label: 'Mei', segments: [{ text: '?', units: 1, unknown: true }, { text: '19', units: 1, ask: true }, { text: '', units: 1 }, { text: '', units: 1 }] }, { label: 'Ali', segments: [{ text: '19', units: 1, ask: true }] }], total: '95', note: 'Find one unit first.' }); }
    if (s.includes('typed ONE line of their own working')) { await lab.wait(1800); return JSON.stringify({ verdict: 'right', note: 'Yes, that is one unit.', next: 'What do you need to find now?', done: false }); }
    if (s.includes('marking one question a student has come back to')) { await lab.wait(2500); const q = Object.values(BOOK).flatMap(P => P.qs).find(q => t.includes(q[2])), now = /What they have written NOW: ([\s\S]*)$/.exec(t)?.[1] || ''; const ok = !!q && now.includes(q[4].split(' ')[0]); return JSON.stringify({ verdict: ok ? 'correct' : 'wrong', feedback: ok ? 'Yes. That is right.' : 'Not yet. Look at the first step again.' }); }
    await lab.wait(1700); return real(b, e); };
  lab.ai.responses = (r => async b => { if (b.text?.format?.name === 'practice_verification') { const c = JSON.parse(b.input[0].content[0].text), q = Object.values(BOOK).flatMap(P => P.qs).find(q => c.question.includes(q[2])); return JSON.stringify({ relevant: true, correct: !!q && c.studentAnswer.includes(q[4].split(' ')[0]), confident: true }); } return r(b); })(lab.ai.responses);
}
/* A day later: the page's clock can be moved without a reload, and so can the server's for the adventure. */
export const clock = `(() => { const R = Date; let off = 0; try { off = +localStorage.getItem('__day') || 0; } catch {} class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off * 864e5); } static now() { return R.now() + off * 864e5; } } window.Date = D; window.__day = d => { off = d; localStorage.setItem('__day', d); }; })();`;
/* THE TAPE. What the screen did by itself: messages, words that changed, windows, and things that moved while nobody touched it. */
export const tape = `(() => { const T = window.__tape = [], t0 = performance.now(), now = () => Math.round(performance.now() - t0); let touched = -9e9, last = {}, where = new Map(), jump = null;
  const s = Element.prototype.setPointerCapture; Element.prototype.setPointerCapture = function (i) { try { s.call(this, i); } catch {} };
  Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5, configurable: true });
  for (const e of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'keydown', 'input', 'click']) addEventListener(e, () => { touched = now(); }, true); window.__touch = () => { touched = now(); };
  const vis = n => n && n.checkVisibility({ visibilityProperty: true, opacityProperty: true }), txt = n => (n.innerText || '').trim().replace(/\\s+/g, ' ');
  const W = { save: '#saveBtn', key: '#keyChip', prog: '#markProgText', up: '#upState', wait: '#authWait', reward: '#adventureRewardStatus', foot: '#buddyFoot', prac: '#pracFoot', qp: '#qpFoot', board: '.wbSaveState,#wbStatus,#wbState', newer: '#newVersion', empty: '#wsList .empty,#wsList .sub' };
  const put = (k, v) => { if (last[k] === v) return; last[k] = v; T.push([now(), k, v]); };
  setInterval(() => { if (!document.body) return; const t = document.getElementById('toast'); put('TOAST', t && t.classList.contains('show') ? txt(t) : ''); try { put('view', view); } catch {} put('windows', [...document.querySelectorAll('.modalBack.open,.lpBack.open,dialog[open],.adv-dialog,.adv-celebration')].filter(vis).map(n => n.id || n.className).join(','));
    for (const [k, q] of Object.entries(W)) { const n = document.querySelector(q); put(k, vis(n) ? txt(n).slice(0, 110) : ''); }
    const seen = new Map(), moves = {}; let any = 0; for (const n of document.querySelectorAll('button,.wsCard h3,.pageWrap,h2,h3,textarea,input,.hintCard,.ansCard,.mistCard,#buddy')) { const r = n.getBoundingClientRect(); if (r.width < 4 || r.bottom < 0 || r.top > innerHeight || !vis(n)) continue; seen.set(n, [r.left, r.top]); const w = where.get(n); if (w) { const dx = Math.round(r.left - w[0]), dy = Math.round(r.top - w[1]); if (Math.abs(dx) + Math.abs(dy) > 5) { const k = dx + ',' + dy; (moves[k] = moves[k] || []).push((n.id || txt(n) || n.className || n.tagName).slice(0, 24)); any++; } } }
    const sy = scrollY + (document.getElementById('viewerArea') ? document.getElementById('viewerArea').scrollTop : 0) + (document.getElementById('buddyBody') ? document.getElementById('buddyBody').scrollTop : 0), sc = sy !== last.sy; last.sy = sy; where = seen; if (any && !(sc && !jump && window.__mine) && now() - touched > 450) { jump = jump || { t: now(), after: now() - touched, n: 0, d: {} }; jump.n++; jump.end = now(); for (const [k, v] of Object.entries(moves)) { const g = jump.d[v[0]] = jump.d[v[0]] || [0, 0, v.length]; const [x, y] = k.split(',').map(Number); g[0] += x; g[1] += y; g[2] = Math.max(g[2], v.length); } } else if (jump && now() - jump.end > 300) { const d = Object.entries(jump.d).filter(([, g]) => Math.abs(g[0]) + Math.abs(g[1]) > 5).slice(0, 6).map(([k, g]) => k + '(' + g[2] + ') ' + g[0] + ',' + g[1]); if (d.length) T.push([jump.t, 'MOVED by itself, ' + jump.after + ' ms after the last touch', d.join(' · ')]); jump = null; }
  }, 90); })();`;
export async function ipad(lab, user, { size = [820, 1180], init = '' } = {}) {
  const door = await lab.page({ engine: 'webkit', signIn: false, path: '/offline.html' }), b = door.context().browser(); await door.context().close();
  const context = await b.newContext({ serviceWorkers: 'block', viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await lab.page({ context, user, size, init: clock + tape + init }); page.setDefaultTimeout(7000); page.asked = []; page.on('dialog', d => { page.asked.push(d.type() + ': ' + d.message()); d.accept().catch(() => {}); });
  page.wifi = true; await page.route(/127\.0\.0\.1:(8080|9199)\//, async r => { if (!page.wifi) return r.abort('connectionfailed').catch(() => {}); await lab.wait(90); return r.fallback().catch(() => {}); }); return page;
}
export const seen = (page, sel) => page.evaluate(s => [...document.querySelectorAll(s)].filter(n => n.checkVisibility()).map(n => n.innerText.trim().replace(/\s+/g, ' ')).join(' ¦ '), sel);
export const btn = (page, words, root = '') => page.locator(root + ' button:visible', { hasText: words }).first();
export const press = async (page, words, root = '') => { const b = btn(page, words, root); await b.scrollIntoViewIfNeeded({ timeout: 5000 }); await b.tap({ timeout: 6000 }); };
export const roll = async page => { const t = await page.evaluate(() => { const t = window.__tape || []; const o = t.splice(0); return [o, performance.now()]; }); return t[0]; };
export function diary(lab, page, tag) {
  const d = { page, n: 0, bad: 0 };
  d.step = async (name, fn, shot = true) => {
    await roll(page).catch(() => []); const t = Date.now(); let v, err;
    try { v = await fn(); } catch (e) { err = e; }
    const ms = Date.now() - t; if (err) { d.bad++; lab.ok('STEP ' + tag + ' ' + name, false, String(err.message).split('\n').slice(0, 4).join(' | ')); } else lab.note('[' + tag + '] ' + name + ' (' + ms + ' ms)' + (v !== undefined ? ' → ' + (typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 1100) : ''));
    const r = await roll(page).catch(() => []); for (const [at, k, w] of r) if (w || k === 'TOAST') console.log('         ' + String(at).padStart(6) + '  ' + k + ': ' + w); 
    if (shot || err) await lab.shot(page, tag + String(++d.n).padStart(2, '0') + (err ? '-STUCK' : '') + '-' + name.slice(0, 30), { quality: 38 }); return v; };
  return d;
}
/* Press, and say how long until the thing asked for is there. mid: a picture of the wait. */
export const wait = async (lab, page, fn, arg, ms = 15000) => { const t = Date.now(), ok = await lab.until(page, fn, arg, ms); return ok ? Date.now() - t : 'NOT AFTER ' + ms; };
export const pane = async (page, p) => { await page.evaluate(() => { if (document.getElementById('buddy').classList.contains('closed')) document.getElementById('buddyFab').click(); }); await page.tap('.bTab[data-bpane="' + p + '"]'); };
export const ready = async (lab, page) => { const t = Date.now(), ok = await lab.until(page, () => view === 'ws' && currentDocId && pages.length && pages[0].canvas && pages[0].canvas.width > 50, null, 20000); return ok ? Date.now() - t : 'NOT OPEN'; };
/* Words in the pupil's own hand: a few strokes of the pencil. */
export const hand = async (page, n, x, y, kind = 'pen') => { await drag(page, kind, n, [[x, y], [x + 14, y - 14], [x + 22, y]]); await drag(page, kind, n, [[x + 34, y - 14], [x + 48, y - 8], [x + 34, y + 1], [x + 50, y + 2]]); await drag(page, kind, n, [[x + 64, y - 6], [x + 82, y - 6]]); };
export const type = async (lab, page, n, x, y, text) => { await page.tap('.toolBtn[data-tool="text"]'); await tapPage(page, n, x, y); await lab.wait(250); await page.keyboard.type(text, { delay: 45 }); await lab.wait(200); };
/* The iPad is locked for a while, and opened again. */
export const lock = async (lab, page, ms = 2500) => { await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); page.wifi = false; await lab.wait(ms); page.wifi = true; await page.evaluate(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }); };
export const morning = async (lab, page, day, reload) => { lab.shift = day * 864e5; await page.evaluate(d => __day(d), day); if (reload) { await page.reload(); await lab.signIn(page); } else await lock(lab, page, 1500); };
export const game = lab => { const G = lab.require('./gamification-service'); lab.shift = 0; lab.services.studyBuddyGame = G.createGameService({ auth: lab.auth, appCheck: { verifyToken: async () => ({ appId: lab.require('./live-service').APP_ID }) }, repository: lab.require('./gamification-repository').createGameRepository(lab.db), provider: lab.require('./gamification-provider').createGameProvider({ apiKey: () => 'k', geminiApiKey: () => 'g', kimiApiKey: () => 'm', fetchImpl: lab.upstream }), now: () => Date.now() + lab.shift, report: c => console.log('  (game: ' + c + ')') }); };
export const saved = (lab, page) => lab.until(page, () => !dirty && !savingNow, null, 15000);
export const end = (lab, page, t) => { const e = page.errors.filter(x => !/access control checks|ResizeObserver/.test(x)); lab.ok(t + ': no script errors', !e.length, e); if (page.asked.length) lab.note('asked', page.asked); lab.note('console', page.logs.filter(x => !/dropbox|Failed to load|preconnect/.test(x)).slice(0, 8)); };
