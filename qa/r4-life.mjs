/* Whole-life marking tester: realistic papers, a scripted marker with small imperfections, and a ledger. Not a scenario file. */
import { AsyncLocalStorage } from 'node:async_hooks';
import { KEY } from './help-marking.mjs';
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
let uidN = 1000;
const HUES = [0, 40, 80, 130, 180, 220, 270, 310];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
export const tok = s => (/K[xX](\d{4})/.exec(String(s || '')) || [])[1] || '';
export const TOPICS = { english: ['Grammar: tenses', 'Vocabulary', 'Comprehension: inference', 'Cloze passage'], chinese: ['语文应用', '阅读理解', '词语搭配'] };
const STEM = {
  math: [(t, r) => `A baker packs ${60 + r} tarts from tray ${t} into boxes of 6. How many boxes are needed?`, (t, r) => `The figure shows rectangle ${t}. Its length is ${r + 9} cm and its breadth is 4 cm. Find its area.`, (t, r) => `Find the value of ${r + 2} × 25 − 30 ÷ 5 in sum ${t}.`, (t, r) => `Mrs Lim spent 2/5 of her money on set ${t} and had $${r}.40 left. How much did she have at first?`],
  science: [t => `Aisha heated beaker ${t} of water for ten minutes and measured its temperature. Explain what happened to the water level.`, t => `Study the food web in diagram ${t}. Name one organism that is both a predator and a prey.`, t => `Two magnets were placed near object ${t}. State what property of the object this shows.`],
  english: [t => `Why did Mei Ling hide the parcel marked ${t} before her brother came home?`, t => `Which phrase in the paragraph about ${t} tells you that the boy was afraid?`, t => `Rewrite the sentence about ${t} in the past tense.`],
  chinese: [t => `小明为什么把${t}号的书包放在桌子上？请用完整的句子回答。`, t => `根据短文，${t}号车站发生了什么事情？`]
};
const SAME = { math: 'Which of the following is correct?', science: 'Which one of the following statements is correct?', english: 'Choose the correct word to complete the sentence.', chinese: '选出正确的答案。' };
/* sections: [{ title, n, type, marks, from, parts: {idx:[marks…]}, same, span: idx }] */
export function makePaper({ id, name, subject, level, seed, sections, passage, sheet, key, los = [] }) {
  const r = rng(seed), qs = []; let pg = 1, y = 90, html = ['<h2>' + esc(name) + '</h2>'], pages = [], slot = 0, onSlot = 0;
  const flush = () => { pages.push((pages.length ? '<div style="height:50px"></div>' : '') + html.join('')); html = []; pg++; y = 90; slot = 0; };
  const pick = (a, i) => a[i % a.length];
  let li = 0;
  for (const S of sections) {
    if (S.newPage && html.length > 1) flush();
    if (S.passage) { if (html.length > 1 || pages.length) flush(); pages.push('<h2>' + S.title + '</h2><p>Read the passage below and answer questions ' + S.passage + '.</p><p style="font-size:17px;line-height:1.8">' + 'The wind rose over the harbour as Mei Ling hurried home with the parcel under her arm. '.repeat(12) + '</p>'); pg++; y = 90; slot = 0; html = []; }
    if (y > 900) flush();
    html.push('<h3 style="height:30px;margin:6px 0">' + S.title + '</h3>'); y += 42;
    for (let i = 0; i < S.n; i++) {
      const base = (S.from || 1) + i, parts = (S.parts || {})[i], list = parts ? parts.map((m, k) => [base + '(' + 'abcdef'[k] + ')', m]) : [[String(base), S.marks]];
      for (const [k, [num, marks]] of list.entries()) {
        const uid = String(++uidN), T = 'Kx' + uid, mcq = S.type === 'mcq', h = mcq ? 170 : S.cloze ? 90 : 190, span = S.span === i && !k;
        if (y + h > 1040 || slot >= 8) flush();
        const text = S.cloze ? '(' + num + ') ________' : S.same ? SAME[subject] : pick(STEM[subject], qs.length)(T, 3 + Math.floor(r() * 40)).replace(/^/, '');
        const opts = mcq ? [1, 2, 3, 4].map(n => ({ label: String(n), text: subject === 'math' && !S.same ? String(12 * n + (base % 5)) + ' ' + pick(['cm', 'kg', 'boxes'], qs.length) : 'choice ' + 'ABCD'[n - 1] + ' of ' + T })) : [];
        const opt = mcq ? 1 + Math.floor(r() * 4) : 0;
        const place = los.length ? los[(li += 1 + (r() < 0.4 ? 1 : 0)) % los.length] : { topic: pick(TOPICS[subject] || ['General'], qs.length >> 2), id: '' };
        const q = { uid, T, sec: S.title, num, page: pg, endPage: pg, type: mcq ? 'mcq' : 'open', text, opts, option: mcq ? String(opt) : '', answer: mcq ? '(' + opt + ') ' + opts[opt - 1].text : S.cloze ? 'word' + T : subject === 'chinese' ? '因为下大雨，' + T : `${7 + base} units for ${T}`, marks, topic: place.topic, lo: place.id, cloze: !!S.cloze, hue: HUES[slot], y: Math.round((y + 0.55 * h) / 1123 * 1000), span };
        const mk = p => `<div style="width:120px;height:9px;background:hsl(${q.hue} 100% ${p}%)"></div>`;
        const body = `<b>${num}.</b>&nbsp; ${esc(text)} <span style="float:right">(${marks})</span>` + (mcq ? opts.map(o => `<br>(${o.label}) ${esc(o.text)}`).join('') : '');
        html.push(`<div style="height:${h - 12}px;margin:0 0 12px;font-size:17px;position:relative;overflow:hidden"><div>${body}</div>${mk(50)}<div style="position:absolute;bottom:0;left:300px">${mk(25)}</div></div>`); y += h; slot++;
        if (span) { flush(); q.endPage = pg; html.push('<div style="height:110px;font-size:17px">Show your working for the question above in this space.</div>'); y += 110; }
        qs.push(q);
      }
    }
  }
  flush();
  let sheetPage = 0, keyPage = 0;
  if (sheet) { sheetPage = pages.length + 1; pages.push('<h2>Optical Answer Sheet</h2>' + qs.filter(q => q.type === 'mcq').map(q => `<p>${q.num} (1) (2) (3) (4)</p>`).join('')); }
  if (key) { keyPage = pages.length + 1; pages.push('<h2>Answer Key</h2>' + qs.map(q => `<p>${q.num}. ${esc(q.answer)}</p>`).join('')); }
  return { id, name, subject, level, seed, qs, pages, sheetPage, keyPage, last: sheet ? sheetPage - 1 : pages.length - (key ? 1 : 0) };
}
/* ---- what the child wrote, phase by phase: { uid: { v, got, said } } ---- */
export function answer(q, v, r, n) {
  if (v === 'blank') return { v, got: 0, said: '' };
  if (q.type === 'mcq') { const w = String(1 + (+q.option + (n || 0)) % 4); const c = v === 'correct' ? q.option : w; return { v: v === 'correct' ? 'correct' : 'wrong', got: v === 'correct' ? q.marks : 0, said: '(' + c + ')' }; }
  if (v === 'correct') return { v, got: q.marks, said: q.answer };
  if (v === 'partial') return { v, got: q.marks > 1 ? Math.max(0.5, Math.floor(q.marks / 2) - (q.marks > 3 && r() < 0.5 ? 0.5 : 0)) : 0.5, said: 'nearly ' + (30 + Math.floor(r() * 60)) + ' ' + q.T };
  return { v: 'wrong', got: 0, said: 'I think ' + (100 + Math.floor(r() * 800)) + ' ' + q.T };
}
export const roll = (r, w = [0.6, 0.12, 0.2]) => { const x = r(); return x < w[0] ? 'correct' : x < w[0] + w[1] ? 'partial' : x < w[0] + w[1] + w[2] ? 'wrong' : 'blank'; };
const NUM = [n => n, n => 'Q' + n, n => n + '.', n => n.replace(/\((\w)\)/, '$1'), n => 'Question ' + n.replace('(', ' (')];
const VERD = { correct: ['correct', 'Correct.', 'correct', '✅ correct'], partial: ['partial', 'partially correct', 'Partly correct'], wrong: ['wrong', 'Incorrect', 'wrong.'] };
/* The marker's reply for one page. `style` changes how it writes, never what it means. */
export function rowsFor(P, state, page, style = 0) {
  const r = rng(P.seed * 31 + page * 7 + style * 977), out = [];
  const rowOf = (q, s, x = {}) => { const v = s.v === 'blank' ? '' : VERD[s.v][Math.floor(r() * VERD[s.v].length)], blank = s.v === 'blank';
    let t = q.text; if (style && r() < 0.5) t = t.replace(/\?$/, '') + (r() < 0.5 ? ' [' + q.marks + 'm]' : ''); if (style && r() < 0.15) t = t.replace(/ × /g, ' x ').replace(/^The figure shows rectangle/, 'Rectangle');
    return { continuation: false, number: NUM[style ? Math.floor(r() * NUM.length) : 0](q.num), page: 1, type: q.type, question: t, options: q.opts, option: blank && r() < 0.5 ? '' : s.option || q.option, answer: blank ? '' : s.answer || q.answer, explanation: blank ? 'Look at what ' + q.T + ' gives you first.' : 'Because of the rule for ' + q.T + '.', studentAnswer: s.said, verdict: v,
      marks: (blank ? '0' : s.got) + (r() < 0.2 ? ' / ' : '/') + q.marks + (style && r() < 0.2 ? ' marks' : ''), at: [Math.max(1, q.y + Math.round(r() * 16 - 8)), 780 + Math.round(r() * 60)], feedback: blank ? '' : 'A word about ' + q.T + '.', tag: s.v === 'wrong' ? 'calculation' : '', tagWhy: s.v === 'wrong' ? 'slip in ' + q.T : '', keyed: !!P.keyPage && !blank, topic: s.topic || q.topic, lo: q.lo, objective: 'Do what ' + q.num + ' asks', ...x }; };
  for (const q of P.qs) {
    const s = state[q.uid];
    if (q.page === page) out.push(q.type === 'mcq' && P.sheetPage ? rowOf(q, { ...s, v: 'blank', said: '' }, { option: q.option, answer: '' }) : q.span ? rowOf(q, { v: 'blank', said: '', got: 0 }) : rowOf(q, s));
    else if (q.span && q.endPage === page) out.unshift(rowOf(q, s, { continuation: true, number: '', question: 'Show your working for the question above in this space.', at: [100, 700] }));
  }
  if (page === P.sheetPage) for (const q of P.qs.filter(x => x.type === 'mcq')) { const s = state[q.uid]; out.push(rowOf(q, s, { question: 'Answer sheet', options: [], option: '', answer: '', verdict: '', explanation: '', feedback: '', tag: '', tagWhy: '', marks: '0/' + q.marks })); }
  return JSON.stringify({ questions: out });
}
/* ---- the lab, wired: whose request is it, and which paper are they on ---- */
export function wire(lab) {
  const als = new AsyncLocalStorage(), W = lab.W = { now: {}, all: new Map(), shiftOf: {}, asks: {}, prac: [] };
  const wrap = name => { const h = lab.services[name].handler.__raw || lab.services[name].handler; const f = (req, res) => { let u = ''; try { u = JSON.parse(Buffer.from(String(req.headers.authorization || '').split('.')[1], 'base64url').toString()).user_id; } catch { /* none */ } return als.run({ u, who: decodeURIComponent((/[?&]who=([^&]+)/.exec(req.url) || [])[1] || u) }, () => h(req, res)); }; f.__raw = h; lab.services[name] = { ...lab.services[name], handler: f }; };
  const G = lab.require('./gamification-service'), appCheck = { verifyToken: async () => ({ appId: lab.require('./live-service').APP_ID }) };
  lab.services.studyBuddyGame = G.createGameService({ auth: lab.auth, appCheck, repository: lab.require('./gamification-repository').createGameRepository(lab.db), provider: lab.require('./gamification-provider').createGameProvider({ apiKey: () => 'k', geminiApiKey: () => 'g', kimiApiKey: () => 'm', fetchImpl: lab.upstream }), now: () => Date.now() + (W.shiftOf[als.getStore()?.u] || 0), report: c => console.log('  (game: ' + c + ')') });
  // A story of four days runs in a minute: the 40-a-minute and 120-a-day allowances are not what is tested here.
  const M = lab.require('./ask-service'); lab.services.studyBuddyAsk = M.createAskService({ auth: lab.auth, appCheck, repository: { ...M.createAskRepository(lab.db), reserve: async () => {} }, provider: M.createAskProvider({ apiKey: () => 'k', fetchImpl: lab.upstream }), report: c => console.log('  (ask: ' + c + ')') });
  wrap('studyBuddyAsk'); wrap('studyBuddyGame');
  Object.assign(lab.ai.times, { chatFirst: 60, chatToken: 0, respFirst: 15, respToken: 0, gemini: 60 });
  const chat = lab.ai.chat, resp = lab.ai.responses, strangers = new Set();
  lab.ai.chat = (body, engine) => {
    const u = als.getStore()?.who, user = body.messages.find(m => m.role === 'user')?.content, said = typeof user === 'string' ? user : (user || []).map(x => x.text || '').join('\n');
    const p = Number(/picture is page (\d+)/.exec(said)?.[1] || 0), on = W.now[u] || (u ? null : Object.values(W.now).find(o => o.gem));   // the backups are asked by a door that does not say who asks
    if (p && W.markWait && on) return new Promise(r => setTimeout(r, W.markWait)).then(() => { if (W.trouble && W.trouble(u, p)) throw lab.ai.fail(500, {}); (W.asks[u] = W.asks[u] || []).push(p); return rowsFor(on.P, on.state, p, on.style); });
    if (p) { if (!on) { console.log('  (marking asked by a stranger ' + u + ')'); return '{"questions":[]}'; } (W.asks[u] = W.asks[u] || []).push(p); return rowsFor(on.P, on.state, p, on.style); }
    if (String(body.messages[0].content).includes('marking one question a student has come back to')) { const q = W.all.get(tok(said)); const now = /What they have written NOW: ([\s\S]*)$/.exec(said)?.[1]?.trim() || ''; const ok = !!q && now === q.answer; W.prac.push({ uid: q?.uid, ok, said }); return JSON.stringify({ verdict: ok ? 'correct' : 'wrong', feedback: ok ? 'Yes.' : 'Not yet.' }); }
    const own = W.hook && W.hook(body, said, on, u); if (own != null) return own;
    if (said.includes('Which option is correct was not recorded')) { const q = W.all.get(tok(said)); if (q) return JSON.stringify({ correct: q.option, options: q.opts.map(o => ({ n: o.label, why: 'Not this one, look at ' + q.T })) }); }
    return chat(body, engine);
  };
  lab.ai.responses = body => { if (body.text?.format?.name !== 'practice_verification') return resp(body); const c = JSON.parse(body.input[0].content[0].text), q = W.all.get(tok(c.question) || tok(c.studentAnswer)), a = c.studentAnswer; const ok = !!q && (a === q.answer || (q.type === 'mcq' && a.startsWith('(' + q.option + ')'))); return JSON.stringify({ relevant: true, correct: ok, confident: true }); };
  return W;
}
export const dayInit = days => ({ content: `(() => { const off = ${days} * 86400000, R = Date; if (!off) return; class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } } window.Date = D; })();` });
export async function seat(lab, W, kid, P, state, extra = {}) {
  P.qs.forEach(q => { q.subj = P.subject; W.all.set(q.uid, q); });
  const ink = (p, y) => ({ id: 'i' + p + '-' + y, page: p, type: 'pen', color: '#0d47a1', width: 3, points: [{ x: 80, y }, { x: 200, y: y + 8 }, { x: 320, y: y + 2 }] });
  const pagesInked = [...new Set(P.qs.filter(q => state[q.uid].v !== 'blank').flatMap(q => [q.type === 'mcq' && P.sheetPage ? P.sheetPage : q.endPage]))];
  P.id = await lab.worksheet(kid, { name: P.name, subject: P.subject, level: P.level, pageCount: P.pages.length, pdf: await lab.pdf(P.pages.slice()), extra, body: { annotations: pagesInked.map(p => ink(p, 300)), hints: [], chat: [], marking: { items: [] }, key: { ...KEY, ...(P.keyPage ? { pages: [P.keyPage], rows: P.qs.map(q => ({ number: q.num, answer: q.answer, working: '', marks: String(q.marks) })) } : {}) } } });
}
/* ---- the ledger ---- */
export const sums = list => { const t = { n: 0, correct: 0, partial: 0, wrong: 0, blank: 0, got: 0, att: 0, tot: 0 }; for (const { q, s } of list) { t.n++; t[s.v]++; t.tot += q.marks; if (s.v !== 'blank') { t.att += q.marks; t.got += s.got; } } return t; };
export const listOf = (P, state) => P.qs.map(q => ({ q, s: state[q.uid] }));
const near = (a, b) => Math.abs(a - b) < 0.01;
/* Everything the open paper says, from the DOM as well as from memory. */
export const readPaper = page => page.evaluate(() => {
  const T = (n, s) => (n.querySelector(s)?.innerText || '').replace(/\s+/g, ' ').trim(), out = { items: marking.items.map(i => ({ uid: (/K[xX](\d{4})/.exec([i.question, JSON.stringify(i.options), i.answer, i.studentAnswer, i.explanation].join(' ')) || [])[1] || '', num: i.number, page: i.page, end: i.endPage, v: i.marked ? i.verdict : 'blank', mk: i.marks, said: i.studentAnswer, topic: i.topic, lo: i.lo, answer: i.answer, option: i.option, at: i.at, atPage: i.atPage })), unread: marking.unread };
  out.tally = [...document.querySelectorAll('#markSummary .tallyBox')].map(n => n.innerText.replace(/\s+/g, ' ')).join(' | '); out.line = T(document, '#markSummary .scoreLine');
  out.cards = [...document.querySelectorAll('#markList .ansCard')].map(c => T(c, '.ansNum') + ' ' + T(c, '.verdict') + ' ' + T(c, '.ansMarks'));
  openReport(); const R = document.getElementById('reportBody'); out.big = T(R, '.repBig'); out.sub = T(R, '.repBigSub'); out.counts = T(R, '.repCounts');
  out.rows = [...R.querySelectorAll('.repRow')].map(tr => T(tr, '.repQn') + ' ' + T(tr, '.repMarks') + ' ' + T(tr, '.repVerdict')).filter(x => x.trim()); out.repTotal = [...R.querySelectorAll('.repTotal')].map(n => n.innerText.replace(/\s+/g, ' ')); out.text = reportAsText(); closeReport();
  out.docId = currentDocId; out.diag = diagSummary(); out.gap = gapSheetEntry(); out.lo = loCurrentSheet()[0]?.entry || null; return out;
});
const G = n => String(Math.round(n * 100) / 100);
const WORD = { correct: /Correct/, partial: /Almost/, wrong: /Not quite/, blank: /Not attempted/ };
export function checkPaper(lab, tag, P, state, d) {
  const L = listOf(P, state), t = sums(L), bad = [];
  if (d.items.length !== L.length) bad.push('items ' + d.items.length + ' want ' + L.length + ': ' + d.items.map(i => i.num).join());
  const norm = n => String(n).toLowerCase().replace(/[^a-z0-9]/g, '');
  L.forEach(({ q, s }, i) => { const it = d.items[i]; if (!it) return; const w = (s.v === 'blank' ? '0' : G(s.got)) + '/' + q.marks; if (norm(it.num) !== norm(q.num) || it.v !== s.v || it.mk !== w || it.page !== q.page || (s.v !== 'blank' && it.said !== s.said)) bad.push(`#${i} ${q.sec} ${q.num} want ${s.v} ${w} "${s.said}" p${q.page}; got ${it.num} ${it.v} ${it.mk} "${it.said}" p${it.page}`);
    const c = d.cards[i] || ''; if (!WORD[s.v].test(c) || (s.v !== 'blank' && !c.endsWith(' ' + w))) bad.push('card ' + q.num + ' says ' + c + ', want ' + s.v + ' ' + w); });
  if (!d.tally.startsWith(`${t.correct} ✅ right | ${t.partial} 🟡 nearly | ${t.wrong} ❌ to redo`) || (t.blank ? !d.tally.includes(t.blank + ' ○ blank') : /blank/.test(d.tally))) bad.push('tally ' + d.tally + ' want ' + JSON.stringify(t));
  if (!d.line.startsWith(G(t.got) + ' / ' + G(t.att) + ' marks') || (t.tot > t.att && !d.line.includes(G(t.tot - t.att) + ' more mark'))) bad.push('score line ' + d.line + ' want ' + JSON.stringify(t));
  if (d.big !== G(t.got) + ' / ' + G(t.att)) bad.push('report ' + d.big); if (!d.repTotal.some(x => x.includes(G(t.got) + '/' + G(t.tot)))) bad.push('report total ' + d.repTotal);
  if (!d.repTotal.some(x => x.includes(' ' + G(t.tot) + ' ' + G(t.got) + ' '))) bad.push('diagnostic total ' + d.repTotal + ' want ' + t.tot + ' ' + t.got);
  if (!d.text.includes(G(t.got) + ' / ' + G(t.att) + ' marks') || !d.text.includes(`${t.correct} correct · ${t.partial} partly right · ${t.wrong} wrong · ${t.blank} blank`)) bad.push('copied report ' + d.text.slice(0, 200));
  const D = (d.diag?.rows || []).reduce((a, r) => ({ q: a.q + r.q, tot: a.tot + r.tot, got: a.got + r.got, att: a.att + r.att }), { q: 0, tot: 0, got: 0, att: 0 }); if (!near(D.q, t.n) || !near(D.tot, t.tot) || !near(D.got, t.got) || !near(D.att, t.att)) bad.push('diagnostic ' + JSON.stringify(D) + ' want ' + JSON.stringify(t));
  lab.ok(tag + ': paper, panel, cards, report', !bad.length, bad.slice(0, 14)); return t;
}
/* The book this paper should have made: only what the marks alone say (sorted entries are followed by the caller). */
export function bookAfter(P, state, had = {}, { go = 1 } = {}) {
  const L = listOf(P, state), out = { ...had }; let last = -1; L.forEach(({ s }, i) => { if (s.v !== 'blank') last = i; });
  L.forEach(({ q, s }, i) => { const h = had[q.uid];
    if (s.v === 'wrong' || s.v === 'partial') { if (h?.done && h.by === 'pupil' && h.go === go && h.said === s.said) return; out[q.uid] = { done: false, v: s.v, mk: G(s.got) + '/' + q.marks, said: s.said, answer: s.answer || q.answer, option: s.option || q.option, topic: s.topic || q.topic, go }; }
    else if (s.v === 'blank') { if (i < last && !h) out[q.uid] = { done: false, v: 'skipped', mk: '0/' + q.marks, said: '', go }; }
    else if (h && !h.done) out[q.uid] = { ...h, done: true, by: 'marks', go }; });
  return out;
}
export const dbBook = async (lab, uid) => (await lab.db.collection('users').doc(uid).collection('mistakes').get()).docs.map(d => ({ id: d.id, ...d.data() }));
export const uidOf = m => tok([m.question, JSON.stringify(m.options || []), m.answer, m.studentAnswer, m.explanation].join(' '));
export async function checkBook(lab, tag, uid, want, subject) {
  const rows = (await dbBook(lab, uid)).filter(m => !subject || m.subject === subject), bad = [], by = {}; for (const m of rows) { const u = uidOf(m) || '?' + m.number; if (by[u]) bad.push('twice: ' + m.number + ' ' + u); by[u] = m; }
  for (const [u, w] of Object.entries(want)) { const m = by[u]; if (!m) { bad.push('missing ' + u + ' ' + JSON.stringify(w)); continue; } const v = m.skipped ? 'skipped' : m.verdict;
    if (!!m.cleared !== w.done) bad.push(`${m.number} (${u}) cleared ${m.cleared} want ${w.done}`); if (w.done) continue;
    if (v !== w.v || m.marks !== w.mk || (m.studentAnswer || '') !== w.said) bad.push(`${m.number} (${u}) ${v} ${m.marks} "${m.studentAnswer}" want ${w.v} ${w.mk} "${w.said}"`);
    if (w.v !== 'skipped') { if (m.answer !== w.answer) bad.push(`${m.number} answer ${m.answer} want ${w.answer}`); if (w.option && m.option !== w.option && !lab.known) bad.push(`${m.number} (${u}) RIGHT OPTION kept as ${m.option} while the answer says ${m.answer}`); if (m.topic !== w.topic && !lab.known) bad.push(`${m.number} (${u}) topic ${m.topic} want ${w.topic}`); } }
  for (const u of Object.keys(by)) if (!want[u]) bad.push('not wanted: ' + by[u].docName + ' ' + by[u].number + ' ' + u + ' ' + by[u].verdict + ' skipped ' + by[u].skipped + ' cleared ' + by[u].cleared);
  lab.ok(tag + ': mistake book (' + Object.keys(want).length + ')', !bad.length, bad.slice(0, 14)); return rows;
}
export const profile = async (lab, uid) => (await lab.db.collection('studentProfiles').doc(uid).get()).data() || {};
export async function checkTeacher(lab, tag, kid, P, d, usage, want) {
  const bad = []; let p; for (let i = 0; i < 25; i++) { p = await profile(lab, kid.uid); if ((p.tutorUsage?.questions || 0) === usage.questions && (p.tutorMistakes || []).length === Object.keys(want).length && (p.tutorMistakes || []).filter(r => r.done).length === Object.values(want).filter(w => w.done).length && Math.abs((p.tutorUsage?.awarded || 0) - usage.awarded) < 0.01) break; await lab.wait(300); }
  const u = p.tutorUsage || {}; for (const k of Object.keys(usage)) if (!near(u[k] || 0, usage[k])) bad.push('usage ' + k + ' ' + (u[k] || 0) + ' want ' + usage[k]);
  const M = p.tutorMistakes || []; if (M.length !== Object.keys(want).length || p.tutorMistakeCount !== M.length) bad.push('mirror ' + M.length + ' want ' + Object.keys(want).length);
  for (const r of M) { const w = want[tok([r.q, r.ans, r.mine].join(' '))]; if (w && (!!r.done !== w.done || (!w.done && (r.v !== w.v || r.mk !== w.mk)))) bad.push('mirror Q' + r.n + ' ' + r.v + ' ' + r.mk + ' done ' + r.done + ' want ' + JSON.stringify(w)); }
  if (P && d) { const lo = p.tutorLos?.[P.id]; if (d.lo && JSON.stringify(sortKeys(lo)) !== JSON.stringify(sortKeys(d.lo))) bad.push('teacher objectives ' + JSON.stringify(lo).slice(0, 300) + ' screen ' + JSON.stringify(d.lo).slice(0, 300)); const g = p.tutorGaps?.[P.id]; if (d.gap && (!g || g.n !== d.gap.n || JSON.stringify(sortKeys(g)).length !== JSON.stringify(sortKeys(d.gap)).length)) bad.push('gaps ' + JSON.stringify(g).slice(0, 300) + ' screen ' + JSON.stringify(d.gap).slice(0, 300)); }
  lab.ok(tag + ': the teacher’s copies', !bad.length, bad.slice(0, 12)); return p;
}
const sortKeys = o => Array.isArray(o) ? o.map(sortKeys) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sortKeys(o[k])])) : o;
/* Home card, My progress and the tracker. `totals`: subject → { papers, got, att, tot }; `scores`: paper name → "12/20". */
export async function checkHome(lab, tag, page, { totals, scores, book }) {
  const bad = []; if (await page.evaluate(() => view === 'ws')) { await page.click('#backBtn'); await lab.until(page, () => view === 'home'); } await page.evaluate(() => { if (view !== 'home') { document.getElementById('mistBackBtn')?.click(); if (view !== 'home') showView('home'); } }); await page.evaluate(() => loadWorksheets(true)); await lab.wait(400);
  const cards = await page.evaluate(() => [...document.querySelectorAll('.wsCard')].map(c => (c.querySelector('h3')?.innerText || '') + ' :: ' + (c.querySelector('.chipScore')?.innerText || '-')));
  for (const [n, s] of Object.entries(scores)) { const c = cards.filter(x => x.startsWith(n)); if (!c.length || !c.every(x => x.split(' :: ')[1].replace(/[^\w/ ]/g, '').replace(/ +/g, ' ').trim() === s)) bad.push('card ' + n + ' ' + JSON.stringify(c) + ' want ' + s); }
  await page.click('#progressBtn'); await lab.until(page, () => document.querySelector('#progressModal.open .repTotal')); 
  for (const [sub, w] of Object.entries(totals)) { const x = await page.evaluate(s => { progressSubject = s; renderProgress(); return [document.querySelector('#progressBody .repWhen').innerText, [...document.querySelectorAll('#progressBody .repTotal')][0].innerText.replace(/\s+/g, ' ')]; }, sub); const pct = w.att ? Math.round(w.got / w.att * 100) + '%' : '—', need = `${w.papers} ${G(w.tot)} ${G(w.got)} ${pct}`; if (!x[1].includes(need) || !x[0].includes('across ' + w.papers + ' marked')) bad.push('My progress ' + sub + ': ' + x + ' want ' + need); }
  await page.evaluate(() => closeProgress()); await page.click('#mistakesBtn'); await lab.until(page, n => view === 'mistake' && mistakesKnown() && myMistakes().length === n, Object.keys(book).length);
  for (const [sub, w] of Object.entries(totals)) { const mine = Object.entries(book).filter(([u]) => lab.W.all.get(u).subj === sub).map(([, b]) => b), open = mine.filter(b => !b.done).length, done = mine.length - open;
    const x = await page.evaluate(s => { lotSubject = s; mistSubject = 'all'; mistFilter = 'all'; renderMistakes(); const h = document.querySelector('.lot-hero'); return { k: [...h.querySelectorAll('.lot-kpiNum')].map(n => n.innerText), ring: h.querySelector('.lot-ringNum').innerText, title: h.querySelector('.lot-eyebrow').innerText, cards: [...document.querySelectorAll('[data-lot]')].map(n => n.innerText.replace(/\s+/g, ' ').slice(0, 90)) }; }, sub);
    const pct = w.att ? String(Math.round(w.got / w.att * 100)) : '—'; if (x.k[0] !== String(open) || x.k[1] !== String(done) || x.ring.replace('%', '') !== pct) bad.push('tracker ' + sub + ' ' + JSON.stringify(x) + ' want ' + open + ' open ' + done + ' sorted ' + pct); }
  const f = await page.evaluate(() => { const o = {}; for (const k of ['open', 'done', 'all']) { mistFilter = k; renderMistakes(); o[k] = mistakesShown().length + '/' + document.querySelectorAll('#mistList .mistCard').length; } mistFilter = 'open'; renderMistakes(); return o; }); const op = Object.values(book).filter(b => !b.done).length, al = Object.keys(book).length;
  if (f.open !== op + '/' + op || f.done !== (al - op) + '/' + (al - op) || f.all !== al + '/' + Math.min(60, al)) bad.push('book lists ' + JSON.stringify(f) + ' want ' + op + ' open of ' + al);
  lab.ok(tag + ': home card, My progress, tracker, book lists', !bad.length, bad.slice(0, 12));
}
/* The picture of each entry: the bars of its own question, and nobody else's. */
export async function checkPictures(lab, tag, page, want, ms = 60000) {
  await lab.until(page, () => mistakes.length && myMistakes().every(m => !m.clean || m.clean.state === 'done'), null, ms);
  const info = Object.fromEntries(Object.keys(want).map(u => { const q = lab.W.all.get(u); return [u, { hue: q.hue, span: q.span }]; }));
  const res = await page.evaluate(async info => { const out = []; for (const m of mistakes) { const u = (/K[xX](\d{4})/.exec([m.question, JSON.stringify(m.options), m.answer, m.studentAnswer, m.explanation].join(' ')) || [])[1]; const i = info[u]; if (!i) continue; const blocks = (m.blocks || []).filter(b => b.type === 'text').map(b => b.text).join(' '); const url = m.imagePath ? await mistakeImageUrl(m) : ''; const r = { u, n: m.number, p: m.page, doc: m.docName, state: m.clean?.state, shot: m.shot, blocks: blocks.slice(0, 80) }; out.push(r); if (!url) { r.pic = 'none'; continue; }
    const im = new Image(); im.crossOrigin = 'anonymous'; const ok = await new Promise(d => { im.onload = () => d(1); im.onerror = () => d(0); im.src = url; }); if (!ok) { r.pic = 'broken'; continue; } const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, seen = {};
    for (let y = 0; y < c.height; y += 3) for (let k = 0; k < c.width; k += 5) { const o = (y * c.width + k) * 4, R = d[o], g = d[o + 1], b = d[o + 2], mx = Math.max(R, g, b), mn = Math.min(R, g, b); if (mx - mn < 90) continue; const h = mx === R ? ((g - b) / (mx - mn) * 60 + 360) % 360 : mx === g ? 120 + (b - R) / (mx - mn) * 60 : 240 + (R - g) / (mx - mn) * 60; const near = [0, 40, 80, 130, 180, 220, 270, 310].map(v => [Math.min(Math.abs(v - h), 360 - Math.abs(v - h)), v]).sort((a, b2) => a[0] - b2[0])[0]; if (near[0] > 14) continue; const t = near[1] + (mx > 190 ? 'top' : 'end'); seen[t] = (seen[t] || 0) + 1; }
    r.seen = Object.entries(seen).filter(([, n]) => n > 15).map(([t]) => t); r.size = im.width + 'x' + im.height; r.want = i.hue; const own = r.seen.filter(t => parseInt(t) === i.hue); r.pic = own.includes(i.hue + 'top') && !r.seen.some(t => t.endsWith('top') && parseInt(t) !== i.hue && !/[a-z]/.test(r.n)) ? 'ok' : 'WRONG'; } return out; }, info);
  const bad = res.filter(r => r.pic !== 'ok'); lab.ok(tag + ': pictures (' + res.length + ')', !bad.length, bad.slice(0, 10)); return res;
}
/* One practice session as it is on screen now: right(q) says whether this one is answered rightly. */
export async function session(lab, page, right) {
  const did = []; for (let n = 0; n < 60; n++) {
    await page.evaluate(() => document.querySelector('.adv-celebration')?.remove());
    const at = await page.evaluate(() => { const m = prac && pracCurrent(); return m && { id: m.id, mcq: pracIsMcq(m), all: [m.question, JSON.stringify(m.options), m.answer, m.studentAnswer, m.explanation].join(' '), n: prac.ids.length, i: prac.i, shown: document.getElementById('pracBody').innerText.replace(/\s+/g, ' ') }; }); if (!at) break; const q = lab.W.all.get(tok(at.all)), ok = right(q, n); did.push({ q, ok, id: at.id });
    if (at.mcq) { const lab2 = ok ? q.option : String(1 + +q.option % 4); await page.locator('#pracBody .cmq-opt[data-n="' + lab2 + '"]').click(); await page.locator('#pracBody .cmq-btn-check').click(); }
    else { await page.fill('#pracAnswer', ok ? q.answer : 'maybe ' + n); await page.locator('#pracFoot button', { hasText: 'Check my answer' }).click(); }
    if (!await lab.until(page, () => prac && prac.revealed, null, 20000)) { lab.ok('practice is marked', false, at); break; } const v = await page.evaluate(() => prac.result && prac.result.verdict); did.at(-1).v = v; if ((v === 'correct') !== ok) lab.ok(`practising ${q.sec} ${q.num}: the ${ok ? 'right' : 'wrong'} answer is marked ${ok ? 'right' : 'wrong'}`, false, { v, option: q.option, all: at.all.slice(0, 300) });
    await page.evaluate(() => document.querySelector('.adv-celebration')?.remove()); const end = at.i >= at.n - 1; await page.locator('#pracFoot button', { hasText: end ? 'Finish' : 'Next question' }).click(); if (end) break;
  }
  const t = (await page.evaluate(() => document.getElementById('pracBody').innerText)).replace(/\s+/g, ' '), right2 = did.filter(d => d.v === 'correct').length; lab.ok(`practice ends: ${right2} of ${did.length} right`, t.includes(right2 + ' of ' + did.length + ' right'), t.slice(0, 200)); await page.locator('#pracFoot button', { hasText: 'Done' }).click(); return did;
}

import { press, choose, ended } from './help-marking.mjs';
export const phases = (P, share = 0.6) => { const r = rng(P.seed * 13), cut = Math.max(1, Math.ceil(P.last * share)), one = {}, two = {}; let anyLate = false;
  P.qs.forEach(q => { const late = q.page > cut || (q.type === 'mcq' && P.sheetPage ? false : q.endPage > cut); anyLate = anyLate || late; one[q.uid] = answer(q, late ? 'blank' : roll(r), r); });
  if (!anyLate) P.qs.slice(-Math.ceil(P.qs.length / 3)).forEach(q => { one[q.uid] = answer(q, 'blank', r); });
  P.qs.forEach(q => { two[q.uid] = one[q.uid].v !== 'blank' ? one[q.uid] : answer(q, r() < 0.06 ? 'blank' : roll(r, [0.6, 0.15, 0.25]), r, 1); }); return [one, two]; };
/* The paper read a third time: the marker thinks again about a few. What the child wrote is the same. */
export function thinksAgain(P, st) { const out = { ...st }, log = [], find = f => P.qs.find(q => !log.some(l => l[0] === q.uid) && f(q, st[q.uid])); let q;
  if (q = find((q, s) => q.type === 'open' && s.v === 'wrong')) { out[q.uid] = { ...st[q.uid], v: 'correct', got: q.marks }; log.push([q.uid, q.num, 'wrong is right']); }
  if (q = find((q, s) => q.type === 'open' && s.v === 'correct')) { out[q.uid] = { ...st[q.uid], v: 'wrong', got: 0 }; log.push([q.uid, q.num, 'right is wrong']); }
  if (q = find((q, s) => q.type === 'mcq' && s.v === 'wrong')) { const said = s1(st[q.uid].said), o = ['1', '2', '3', '4'].find(x => x !== said && x !== q.option); out[q.uid] = { ...st[q.uid], option: o, answer: '(' + o + ') ' + q.opts[o - 1].text }; q.option = o; q.answer = out[q.uid].answer; log.push([q.uid, q.num, 'another right option ' + o]); }
  for (let i = 0; i < 2; i++) if (q = find((q, s) => s.v === 'wrong' || s.v === 'partial')) if (TOPICS[P.subject]) { const T2 = TOPICS[P.subject].find(t => t !== q.topic); out[q.uid] = { ...out[q.uid], topic: T2 }; q.topic = T2; log.push([q.uid, q.num, 'topic ' + T2]); }
  return [out, log]; }
const s1 = s => s.replace(/\D/g, '');
export const settle = async (lab, page) => { await ended(lab, page); await lab.until(page, () => !dirty && !savingNow, null, 20000); await page.evaluate(() => usageFlush()); await lab.wait(200); };
export const touch = (page, nums, y) => page.evaluate(([ns, y]) => { ns.forEach(n => annotations.push({ id: 't' + n + '-' + y, page: n, type: 'pen', color: '#0d47a1', width: 3, points: [{ x: 90, y }, { x: 210, y: y + 6 }, { x: 330, y: y + 1 }] })); renderAllOverlays(); setDirty(true); }, [nums, y]);
export const addTo = (u, t, was) => { for (const k of ['correct', 'partial', 'wrong', 'blank']) u[k] += t[k] - (was ? was[k] : 0); u.questions += t.n - (was ? was.n : 0); u.awarded += t.got - (was ? was.got : 0); u.total += t.att - (was ? was.att : 0); };
/* A pupil's whole story with one paper, up to the third marking. `A` is what the ledger holds of the pupil. */
export async function life(lab, page, kid, P, A, { again = true } = {}) {
  const W = lab.W, [one, two] = phases(P), tag = P.name; await seat(lab, W, kid, P, one, P.extra); W.now[kid.uid] = { P, state: one, style: 0 }; A.book = A.book || {}; const mine = () => Object.fromEntries(Object.entries(A.book).filter(([u]) => P.qs.some(q => q.uid === u)));
  await page.evaluate(() => loadWorksheets(true)); await lab.openWs(page, P.id); await page.evaluate(() => openBuddy('marking'));
  await press(page); await settle(lab, page); let d = await readPaper(page), t = checkPaper(lab, tag + ' · first marking', P, one, d); addTo(A.usage, t); Object.assign(A.book, bookAfter(P, one, mine())); await checkBook(lab, tag + ' · first marking', kid.uid, A.book); await checkTeacher(lab, tag + ' · first marking', kid, P, d, A.usage, A.book);
  if (A.shots) await lab.shot(page, P.id0 + '-first');
  W.now[kid.uid] = { P, state: two, style: 1 }; const ch = [...new Set(P.qs.filter(q => one[q.uid].v === 'blank' && two[q.uid].v !== 'blank').map(q => q.type === 'mcq' && P.sheetPage ? P.sheetPage : q.endPage))]; await touch(page, ch, 420);
  await choose(page, 'Mark remaining'); await lab.until(page, () => marking.running, null, 5000); await settle(lab, page); d = await readPaper(page); let t2 = checkPaper(lab, tag + ' · the rest', P, two, d); addTo(A.usage, t2, t); Object.assign(A.book, bookAfter(P, two, mine())); await checkBook(lab, tag + ' · the rest', kid.uid, A.book); await checkTeacher(lab, tag + ' · the rest', kid, P, d, A.usage, A.book);
  let st = two, t3 = t2;
  if (again) { const [three, log] = thinksAgain(P, two); st = three; lab.note(tag, 'read again:', log.map(l => l.slice(1).join(' ')).join('; ')); W.now[kid.uid] = { P, state: three, style: 2 }; await choose(page, 'Remark all'); await lab.until(page, () => marking.running, null, 5000); await settle(lab, page); d = await readPaper(page); t3 = checkPaper(lab, tag + ' · all again', P, three, d); addTo(A.usage, t3); Object.assign(A.book, bookAfter(P, three, mine())); await checkBook(lab, tag + ' · all again', kid.uid, A.book); await checkTeacher(lab, tag + ' · all again', kid, P, d, A.usage, A.book); }
  const T = A.totals[P.subject] = A.totals[P.subject] || { papers: 0, got: 0, att: 0, tot: 0 }; A.done = (A.done || []).concat(P); T.papers++; T.got += t3.got; T.att += t3.att; T.tot += t3.tot; A.scores[P.name] = t3.correct + '/' + (t3.n - t3.blank);
  const s = await lab.saved(P.id); lab.ok(tag + ': what is saved', s.score?.correct === t3.correct && s.score?.attempted === t3.n - t3.blank && s.body.marking.items.length === P.qs.length, [s.score, t3]); P.state = st; P.sum = t3; return d;
}
export const ledger = () => ({ usage: { questions: 0, correct: 0, partial: 0, wrong: 0, blank: 0, awarded: 0, total: 0 }, book: {}, totals: {}, scores: {} });
export const los = (page, subject, level, n = 7) => page.evaluate(([s, l, k]) => { const a = syllabusEntries(s).filter(e => (!l || e.level === l) && !e.unasked), out = []; for (let i = 0; i < k && a.length; i++) out.push(a[Math.floor(i * a.length / k)]); return out.map(e => ({ id: e.id, topic: e.topic })); }, [subject, level, n]);

/* Another day: the same browser, a new visit. */
export async function nextDay(lab, page, kid, day) { lab.W.shiftOf[kid.uid] = day * 86400000; const p = await lab.page({ user: kid, context: page.context(), init: dayInit(day) }); p.on('dialog', d => d.accept().catch(() => {})); await page.close(); await lab.until(p, () => mistakesKnown(), null, 15000); return p; }
export async function quick(lab, page, n) { await page.click('#mistakesBtn'); await lab.until(page, () => view === 'mistake' && mistakesKnown()); await page.locator('.lot-hero button', { hasText: 'Quick practice' }).click(); await page.fill('#qpOwn', String(n)); await page.click('#qpGo'); await lab.until(page, () => !!prac); }
export const sorted = (A, did, day) => { for (const d of did) { const b = A.book[d.q.uid]; if (d.v === 'correct' && !b.done) { b.done = true; b.by = 'pupil'; A.usage.cleared = (A.usage.cleared || 0) + 1; } if (d.v) A.usage.practice = (A.usage.practice || 0) + 1; if (d.v === 'correct') A.usage.practiceRight = (A.usage.practiceRight || 0) + 1; b.seen = day * 1000 + did.indexOf(d); } };
export const game = async (lab, uid, ms = 70000) => { let last = '', since = Date.now(), v; for (const end = Date.now() + ms; Date.now() < end;) { v = (await lab.db.collection('tutorGameProfiles').where('uid', '==', uid).get()).docs.map(d => d.data())[0]; const s = JSON.stringify(v); if (s !== last) { last = s; since = Date.now(); } else if (Date.now() - since > 6000) break; await lab.wait(500); } return v; };
export async function printed(lab, tag, page, want) { if (!Object.values(want).some(b => !b.done)) return lab.note(tag + ': nothing left to print');
  await page.evaluate(() => { window.print = () => { window.__sheet = document.getElementById('mistSheet').innerText; }; mistFilter = 'open'; mistSubject = 'all'; renderMistakes(); }); await page.check('#mwsKey'); await page.locator('#mistTools button', { hasText: 'Worksheet from all' }).click(); const ok = await lab.until(page, () => window.__sheet, null, 20000); const t = await page.evaluate(() => (window.__sheet || '').replace(/\s+/g, ' ')), bad = []; if (!ok) bad.push('nothing printed');
  const open = Object.entries(want).filter(([, b]) => !b.done); if (!t.includes(open.length + ' question')) bad.push('says ' + t.slice(0, 120)); const key = t.split(' Answers ')[1] || ''; for (const [u, b] of open) { const q = lab.W.all.get(u); if (!q.cloze && !t.split(' Answers ')[0].includes(q.T) && !await page.evaluate(() => document.querySelectorAll('#mistSheet .mwsQ img').length)) bad.push('not on the sheet: ' + q.sec + ' ' + q.num); if (b.v !== 'skipped' && !key.includes(q.answer)) bad.push('answer missing: ' + q.num + ' ' + q.answer); } lab.ok(tag + ': the printed worksheet (' + open.length + ')', !bad.length, bad.slice(0, 10)); if (bad.length) lab.note(t.slice(0, 1500)); return t; }
