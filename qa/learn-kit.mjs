/* Round 7, learning with it. Not a scenario file. Papers in four subjects (choices, parts, a passage, blanks), everybody behind the app,
   watchers in the page (does the paper move by itself, is an answer on the screen too early, does a "…" stay), and what a child does. */
import { KEY, HINT, CHAT, WORK, sys } from './help-lab.mjs';
export { KEY };
const cn = 'font-family:"Noto Sans CJK SC","Noto Sans SC","WenQuanYi Zen Hei",sans-serif';
const Q = (n, h, text, ans, plan, said, x = {}) => ({ n, h, text, ans, plan, said, kind: 'open', max: 2, ...x });
const mc = (n, text, opts, right, chose, x = {}) => Q(n, 170, text, '(' + right + ') ' + opts[right - 1], !chose ? ['', 0] : chose === right ? ['correct', x.max || 1] : ['wrong', 0], '(' + chose + ')', { kind: 'mcq', opts, option: String(right), max: 1, ...x });
export const PAPERS = {
  math: { name: 'P5 Maths Mock 3', level: 'P5', subject: 'math', topic: 'Fractions', pages: [
    [mc('1', 'Which of these is equal to 3/4 of 48?', ['12', '16', '36', '64'], 3, 3), mc('2', 'What is the value of 7 in 57 312?', ['7', '70', '700', '7000'], 4, 3), Q('3', 300, 'A shop packed 156 muffins into boxes of 6. How many boxes were filled?', '26 boxes', ['correct', 2], '156 ÷ 6 = 26 boxes')],
    [Q('4', 420, 'Sally spent 3/7 of her money on a bag. She had $48 left. How much money did she have at first?', '$84', ['wrong', 0], '48 ÷ 3 = 16, 16 × 7 = $112', { max: 4 }), Q('5(a)', 260, 'A tank is 60 cm long, 30 cm wide and 40 cm tall. It is 2/5 filled with water. Find the height of the water.', '16 cm', ['correct', 1], '40 ÷ 5 × 2 = 16 cm', { max: 1 }), Q('5(b)', 260, 'How much more water is needed to fill the tank to the brim? Give your answer in litres.', '43.2 litres', ['partial', 1], '60 × 30 × 24 = 43 200', { max: 2 })],
    [Q('6', 420, 'Ali had 5 times as many stamps as Ben. After Ali gave Ben 40 stamps, they had the same number. How many stamps did they have altogether?', '120 stamps', ['wrong', 0], '40 × 5 = 200 stamps', { max: 4 }), Q('7', 420, 'A printer prints 18 pages in 3 minutes. How many pages does it print in 1 hour?', '360 pages', ['', 0], '', { max: 3 })]] },
  science: { name: 'P6 Science Practice', level: 'P6', subject: 'science', topic: 'Water cycle', pages: [
    [mc('1', 'Which one of the following is a poor conductor of heat?', ['copper wire', 'steel spoon', 'wooden stick', 'iron nail'], 3, 3, { max: 2 }), mc('2', 'In which stage does a butterfly do most of its feeding?', ['egg', 'larva', 'pupa', 'adult'], 2, 4, { max: 2 }), Q('3', 300, 'Water droplets formed on the outside of a cold can. Explain how the droplets were formed.', 'Water vapour in the warmer surrounding air touched the cooler can, lost heat and condensed.', ['partial', 1], 'The water vapour touched the can and became water.')],
    [Q('4(a)', 300, 'Mei left two identical wet towels to dry, A folded and B spread out. Which towel dried first?', 'Towel B', ['correct', 1], 'Towel B', { max: 1 }), Q('4(b)', 300, 'Explain your answer in (a).', 'Towel B had a larger exposed surface area so its water evaporated faster.', ['wrong', 0], 'Because it is bigger.'), Q('5', 300, 'Why does a plant wilt when most of its roots are cut off?', 'It cannot absorb enough water from the soil.', ['', 0], '')]] },
  english: { name: 'P5 English Paper 2', level: 'P5', subject: 'english', topic: 'Grammar', pages: [
    [mc('1', 'Neither the boys nor their teacher ______ late for the show.', ['are', 'is', 'were', 'have'], 2, 1), mc('2', 'The parcel ______ to the wrong house yesterday.', ['delivers', 'delivered', 'was delivered', 'is delivering'], 3, 3), Q('3', 150, 'Combine: Tom was tired. He finished his homework. (Although)', 'Although Tom was tired, he finished his homework.', ['correct', 1], 'Although Tom was tired, he finished his homework.', { max: 1 }), Q('4', 150, 'Correct the spelling: The queue was very orderlee.', 'orderly', ['wrong', 0], 'ordaly', { max: 1 })],
    { passage: '<h3>Read the passage and answer questions 5 to 7.</h3><p style="line-height:1.9">Mei Ling hurried along the quay with the parcel under her coat. The wind rose and the lamps swung. She had promised Grandpa that nobody would see it before Sunday, not even her brother. When Wei called her name from the steps she froze, then slipped behind the ice cart and held her breath.</p>' },
    [Q('5', 280, 'Why did Mei Ling hide behind the ice cart?', 'She did not want her brother Wei to see the parcel.', ['partial', 1], 'Because she was scared.'), Q('6', 280, 'Which word in the passage tells you that Mei Ling stopped moving suddenly?', 'froze', ['correct', 1], 'froze', { max: 1 }), Q('7', 280, 'What had Mei Ling promised Grandpa?', 'That nobody would see the parcel before Sunday.', ['', 0], '')]] },
  chinese: { name: 'P5 华文练习三', level: 'P5', subject: 'chinese', topic: '阅读理解', pages: [
    [mc('1', '妈妈每天都________为我们准备早餐。', ['坚持', '坚决', '坚强', '坚固'], 1, 2, { max: 2 }), mc('2', '这件衣服又便宜又________。', ['好吃', '好看', '好听', '好玩'], 2, 2, { max: 2 }), Q('3', 300, '用“虽然……但是……”造句。', '虽然下着大雨，但是他还是准时到学校。', ['correct', 2], '虽然下着大雨，但是他还是准时到学校。')],
    [Q('4', 480, '读短文：星期六早上，小红发烧了，妈妈带她去看医生。医生叫她多喝水，在家休息两天。小红为什么没有去参加生日会？', '因为她发烧了，医生叫她在家休息。', ['wrong', 0], '因为她不喜欢。', { max: 3 }), Q('5', 420, '如果你是小红的朋友，你会怎么做？', '我会打电话问候她，叫她好好休息。', ['', 0], '', { max: 3 })]] },
};
const TOP = 60;
/* The paper as an object: every question with its page and its place on it (points). */
export function make(key) {
  const P = structuredClone(PAPERS[key]); P.key = key; P.qs = [];
  P.html = P.pages.map((list, i) => { if (list.passage) return list.passage; let y = TOP + 40; const zh = key === 'chinese' ? ` style='${cn}'` : '';
    return `<div${zh}><div style="height:${TOP}px;font-weight:bold;font-size:20px;line-height:1.2">${P.name} &nbsp; page ${i + 1}</div>` + list.map(q => { q.page = i + 1; q.y = y * 0.75; q.hpt = q.h * 0.75; y += q.h; P.qs.push(q);
      return `<div style="height:${q.h}px;box-sizing:border-box;overflow:hidden;font-size:17px"><b>${key === 'chinese' ? '第' + q.n + '题' : q.n + '.'}</b>&nbsp; ${q.text} <span style="float:right">(${q.max})</span>` + (q.opts || []).map((o, k) => `<div style="margin-top:7px">(${k + 1}) ${o}</div>`).join('') + '</div>'; }).join('') + '</div>'; });
  return P;
}
export const q = (P, n) => P.qs.find(x => x.n === String(n));
export async function sheet(lab, kid, P, extra = {}) { return lab.worksheet(kid, { name: P.name, subject: P.subject, level: P.level, pdf: await lab.pdf(P.html.slice()), pageCount: P.html.length, body: { annotations: [], hints: [], chat: [], marking: { items: [] }, key: KEY }, ...extra }); }
export function markRow(P, x) {
  const [verdict, got] = x.plan, said = verdict ? x.said : '';
  return { continuation: false, number: x.n, page: 1, type: x.kind, question: x.text, options: (x.opts || []).map((text, i) => ({ label: String(i + 1), text })), option: x.option || '', answer: x.ans, explanation: 'Worked through, this gives: ' + x.ans, studentAnswer: said, verdict, marks: got + '/' + x.max, at: [Math.round((x.y + Math.min(x.hpt * .6, 130)) / 842 * 1000), 620], feedback: !verdict ? '' : verdict === 'correct' ? 'Clear and complete.' : 'Look again at what the question asks for (' + x.n + ').', tag: '', tagWhy: '', keyed: false, topic: P.topic, lo: '', objective: 'Answer question ' + x.n };
}
/* Everybody behind the app. lab.at = the question the child is on. A hint takes 3 s, a page of marking 6 s. */
export function brains(lab, P) {
  lab.P = P; lab.at = P.qs[0]; Object.assign(lab, { hintAsks: [], chatAsks: [], markAsks: [], pracAsks: [], padAsks: [], kwAsks: [], liveAsks: [], newAsks: [] });
  Object.assign(lab.ai.times, { chatFirst: 300, chatToken: 8, respFirst: 1200, respToken: 10, decide: 300 });
  const old = lab.ai.chat, zh = () => lab.P.subject === 'chinese', find = s => lab.P.qs.filter(x => s.includes(x.text.slice(0, 24)));
  const named = s => { const m = /(?:question|number|\bq|第)\s*(\d+)\s*(?:题)?\s*(\([a-z]\))?/i.exec(s || ''); return m ? q(lab.P, m[1] + (m[2] || '')) || lab.P.qs.find(x => x.n.startsWith(m[1] + '(')) : null; };
  lab.ai.chat = async (b, e) => {
    const s = sys(b), u = b.messages.find(m => m.role === 'user')?.content, said = typeof u === 'string' ? u : (u || []).map(x => x.text || '').join('\n'), pics = Array.isArray(u) ? u.filter(x => x.image_url).length : 0, P = lab.P, at = lab.at;
    const mp = Number(/picture is page (\d+)/.exec(said)?.[1] || 0);
    if (mp && !HINT(s)) { lab.markAsks.push(mp); await lab.wait(5500); return JSON.stringify({ questions: P.qs.filter(x => x.page === mp).map(x => markRow(P, x)) }); }
    if (HINT(s)) { lab.hintAsks.push({ at, said }); await lab.wait(2700); if (lab.hintFail) { lab.hintFail--; throw lab.ai.fail(500, {}); } const T = zh() ? ['先看第' + at.n + '题在问什么？', '第' + at.n + '题考的是一个重要的词语。', '回答第' + at.n + '题时，先找出关键句子。'] : ['Read question ' + at.n + ' again. What does it ask you to find?', 'Question ' + at.n + ' is about one big idea that you have learnt.', 'For question ' + at.n + ', start from what is given and take one step at a time.'];
      return JSON.stringify({ question: at.text, number: at.n, rungs: [['nudge', T[0]], ['concepts', T[1]], ['method', T[2]], ['answer', 'SPILT: ' + at.ans]].map(([key, text]) => ({ key, text, keywords: key === 'concepts' ? ['key idea'] : [] })), point: [{ at: [Math.round((at.y + 12) / 842 * 1000), 90], to: [Math.round((at.y + 12) / 842 * 1000), 600], shape: 'underline' }], work: P.subject === 'math' && at.kind === 'open' ? { at: [Math.round((at.y + 60) / 842 * 1000), 520], lines: ['total = given', '1 unit = ?'] } : null }); }
    if (/ONE short fill/.test(s)) { lab.kwAsks.push({ at, said }); await lab.wait(1500); return JSON.stringify(zh() ? { concept: '找出原因。', sentence: '回答“为什么”的问题时，要写出 [1] 和结果。', blanks: [{ n: 1, answer: '原因', alt: [], clue: '“因为”后面的部分' }], praise: '很好！' } : { concept: 'Say what happens and why (' + at.n + ').', sentence: 'A full answer gives the [1] and then the [2].', blanks: [{ n: 1, answer: 'cause', alt: ['reason'], clue: 'Why it happens' }, { n: 2, answer: 'effect', alt: ['result'], clue: 'What happens' }], praise: 'Well remembered!' }); }
    if (WORK(s)) { lab.padAsks.push({ at, said }); await lab.wait(1500); const l = said.split('THE LINE THEY HAVE JUST TYPED:\n')[1].split('\n')[0]; return JSON.stringify(/^wrong|\+/.test(l) ? { verdict: 'wrong', note: 'That does not follow from the question. Look at it again.', next: 'What should you do with the numbers?', done: false } : { verdict: 'right', note: 'Yes, that step works.', next: 'What does that tell you?', done: false }); }
    if (/^You write practice questions/.test(s)) { lab.newAsks.push(said); await lab.wait(2500); return JSON.stringify({ question: 'A baker shares 48 buns equally among 4 trays. How many buns are on each tray?', options: [], answer: '12 buns', working: ['48 ÷ 4 = 12'], method: 'Unitary method' }); }
    if (/marking one question a student has come back to/.test(s)) { const x = find(said)[0], now = said.split('What they have written NOW: ')[1]?.trim() || ''; lab.pracAsks.push({ q: x?.n, now, pics, said }); await lab.wait(2500); const ok = !!x && now === x.ans; return JSON.stringify({ verdict: ok ? 'correct' : 'wrong', feedback: ok ? 'Yes, that is right now.' : 'Not yet. Look at the numbers once more.' }); }
    if (CHAT(s)) { const last = said.split('\n').filter(l => /^Student/.test(l)).at(-1) || ''; lab.chatAsks.push({ last, said, pics, s, at }); await lab.wait(1200); if (lab.chatFail) { lab.chatFail--; throw lab.ai.fail(500, {}); } const x = named(last) || at; return zh() ? '我们一起看第' + x.n + '题。你觉得哪个词最重要？' : 'Let us look at question ' + x.n + ' together. Which part of it is not clear yet?'; }
    return old(b, e);
  };
  const resp = lab.ai.responses; let turn = 0;
  lab.ai.responses = b => {
    const fmt = b.text?.format?.name, txt = b.input[0].content[0].text, P = lab.P;
    if (fmt === 'teaching_pack') { const p = JSON.parse(txt).page; return JSON.stringify({ questions: P.qs.filter(x => x.page === p).map(x => ({ label: x.n, summary: x.text.slice(0, 80), responses: [['nudge', zh() ? '先看第' + x.n + '题问什么。' : 'First look at question ' + x.n + '. What is it asking you to find?'], ['concepts', zh() ? '第' + x.n + '题考词语。' : 'Question ' + x.n + ' is about one idea. Which words tell you that?']].map(([level, text]) => ({ level, kind: 'hint', text, when: 'Working on question ' + x.n })) })) }); }
    if (fmt === 'practice_verification') { const c = JSON.parse(txt); lab.pracVer = (lab.pracVer || []).concat(c); return '{"relevant":true,"correct":true,"confident":true}'; }
    if (fmt) return resp(b);
    const d = JSON.parse(txt), x = named(d.studentRequest) || lab.at, shown = d.attachedPages.includes(x.page); lab.liveAsks.push({ said: d.studentRequest, x: x.n, pages: d.attachedPages, work: d.currentStudentWork, d });
    if (!shown) return zh() ? '请把第' + x.n + '题放在屏幕上。' : 'I can only see page ' + d.attachedPages.join(' and ') + '. Can you scroll to question ' + x.n + '?';
    turn++; return `[[focus p${x.page} | ${x.n} | ${x.text.slice(0, 22)}]] ` + (P.subject === 'math' && x.kind === 'open' && turn % 2 ? `[[work p${x.page} ${Math.round((x.y + 70) / 842 * 1000)},480 | What we know | = ?]] ` : '') + (zh() ? `第${x.n}题，先读一读问题，再找出关键词。你会先写什么？` : `For question ${x.n}, read the first sentence again. What does it tell you? Tell me the first thing you would write.`);
  };
  let n = 0, busy = false; const speaker = setInterval(async () => { if (busy) return; busy = true; try { const list = lab.voice.heard?.('session.commentary.append') || []; while (n < list.length) { const x = list[n++]; if (!x.content) continue; await lab.voice.talk(true); for (const s of x.content.match(/.{1,40}(?:\s|$)|.{1,20}/g) || []) { const t0 = Date.now() - lab.voice.calls.at(-1).at; await lab.voice.send({ type: 'session.output_transcript.delta', delta: s, start_ms: t0, end_ms: t0 + 300 }, x.id); await lab.wait(350); } await lab.voice.talk(false); } } catch { /* over */ } busy = false; }, 100);
  lab.hush = () => clearInterval(speaker);
}
/* ---------------- the watchers ---------------- */
export async function watch(page, P) {
  await page.evaluate(({ answers }) => {
    const Z = window.__z = { moves: [], toasts: [], gave: {}, waits: {}, slow: [], mine: 0, marked: false, own: '' }, norm = s => s.replace(/\s+/g, ' ');
    addEventListener('wheel', () => { Z.mine = Date.now(); }, true);
    let last = null, was = '';
    const frame = () => { requestAnimationFrame(frame); if (typeof view === 'undefined' || view !== 'ws' || !pages.length || !pages[0].svg) { last = null; return; } const a = document.getElementById('viewerArea').getBoundingClientRect(), r = pages[0].svg.getBoundingClientRect(), now = { id: currentDocId, top: r.top, left: r.left, w: r.width, a: a.top, ah: a.height };
      if (last && last.id === now.id && (Math.abs(now.top - last.top) > 3 || Math.abs(now.w - last.w) > 3) && Date.now() - Z.mine > 900) { const m = Z.moves.at(-1); if (m && Date.now() - m.t1 < 400) { m.t1 = Date.now(); m.dy = Math.round(now.top - m.y0); m.dw = Math.round(now.w - m.w0); } else Z.moves.push({ t: Date.now(), t1: Date.now(), y0: last.top, w0: last.w, dy: Math.round(now.top - last.top), dw: Math.round(now.w - last.w), pen: !!drawing, doing: Z.doing || '', sincePen: Date.now() - (Z.pen || 0) }); } last = now; };
    frame(); addEventListener('pointerup', () => { Z.pen = Date.now(); }, true);
    setInterval(() => { const t = document.getElementById('toast'), s = t && t.classList.contains('show') ? t.textContent : ''; if (s && s !== was) Z.toasts.push(s); was = s;
      const all = norm(document.body.innerText); if (!Z.marked) for (const [n, a] of answers) if (all.includes(a) && !Z.gave[n]) { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let k, at = ''; while ((k = w.nextNode())) if (norm(k.data).includes(a) && k.parentElement.checkVisibility() && !k.parentElement.closest('.textLayer,.pageWrap svg,.wsCard')) { at = (k.parentElement.closest('[id]')?.id || '') + ' .' + k.parentElement.className + ' “' + norm(k.data).slice(0, 90) + '”'; break; } if (at) Z.gave[n] = at + ' while ' + (Z.doing || ''); }
      const busyNow = new Set(); document.querySelectorAll('button,div,span,p').forEach(n => { if (n.children.length || !/(…|\.\.\.)$/.test(n.textContent.trim()) || n.textContent.length > 90 || n.textContent.length < 6) return; if (!n.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return; const s = norm(n.textContent.trim()); busyNow.add(s); Z.waits[s] = Z.waits[s] || Date.now(); });
      for (const s of Object.keys(Z.waits)) if (!busyNow.has(s)) { const ms = Date.now() - Z.waits[s]; if (ms > 9000) Z.slow.push(s + ' ' + Math.round(ms / 1000) + ' s'); delete Z.waits[s]; } }, 250);
  }, { answers: P.qs.filter(x => x.kind === 'open' && x.ans !== x.text && !P.html.join(' ').replace(/<[^>]+>/g, '').includes(x.ans)).map(x => [x.n, x.ans]) });
}
export const doing = (page, s) => page.evaluate(x => { if (window.__z) { __z.doing = x; __z.mine = Date.now(); } }, s);
export const markedNow = page => page.evaluate(() => { __z.marked = true; });
/* What the watchers saw: written down, and judged at the end. */
export async function report(lab, page, tag, { giveaway = true } = {}) {
  const z = await page.evaluate(() => ({ moves: __z.moves, toasts: __z.toasts, gave: __z.gave, slow: __z.slow, stuck: Object.entries(__z.waits).map(([s, t]) => s + ' ' + Math.round((Date.now() - t) / 1000) + ' s') }));
  lab.note(tag + ' toasts', z.toasts); lab.note(tag + ' waits over 9 s', z.slow, 'still up', z.stuck);
  const m = z.moves.filter(x => Math.abs(x.dy) > 6 || Math.abs(x.dw) > 6); lab.note(tag + ' the page moved by itself', m.map(x => `${x.dy}px/${x.dw}w after pen ${x.sincePen}ms${x.pen ? ' PEN DOWN' : ''} [${x.doing}]`));
  lab.ok(tag + ': never moved under the pen or within 2 s of it', !m.some(x => x.pen || x.sincePen < 1900), m.filter(x => x.pen || x.sincePen < 1900));
  if (giveaway) lab.ok(tag + ': no answer was on the screen before marking', !Object.keys(z.gave).length, z.gave);
  lab.ok(tag + ': no script errors', !page.errors.filter(x => !/access control/.test(x)).length, page.errors); return z;
}
/* ---------------- the child ---------------- */
export const screen = page => page.evaluate(() => {
  const vis = s => { const n = document.querySelector(s); return n && n.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ? n.innerText.replace(/\s+/g, ' ').trim().slice(0, 170) : ''; }, out = {};
  for (const [k, s] of Object.entries({ toast: '#toast.show', live: '#liveStatus', subs: '#liveSubs', pad: '#mthPad', quiz: '#kwQuiz', chip: '#workStep', look: '.focusShow', fab: '#buddyFab', cm: '#cmStatus', save: '#saveState' })) { const t = vis(s); if (t) out[k] = t; }
  out.at = 'p' + (visiblePage() && visiblePage().num); out.pane = document.getElementById('buddy').classList.contains('closed') ? 'shut' : buddyPane; out.mic = !!liveTutor.stream && liveTutor.stream.getTracks().some(t => t.readyState === 'live' && t.enabled); return out;
});
export async function snap(lab, page, name) { lab.note(name, await screen(page)); await lab.shot(page, name); }
export const covers = page => page.evaluate(() => buddyCoversPage());
export const clear = async (lab, page) => { if (await covers(page)) { await page.click('#buddyClose'); await lab.wait(350); } };
/* Question x near the top of the paper, as a finger would put it. */
export async function look(lab, page, x, gap = 24) { lab.at = x; await doing(page, 'looks at ' + x.n); await page.evaluate(([n, y, g]) => { const a = document.getElementById('viewerArea'), r = pages[n - 1].svg.getBoundingClientRect(); a.scrollTop += r.top + y * r.height / pages[n - 1].baseH - a.getBoundingClientRect().top - g; }, [x.page, x.y, gap]); await lab.wait(1000); }
export const place = (page, x, dy) => page.evaluate(([n, y]) => { const r = pages[n - 1].svg.getBoundingClientRect(), k = r.width / pages[n - 1].baseW; return { x: r.left, y: r.top + y * k, k }; }, [x.page, x.y + dy]);
/* Writes two lines under it where the paper stands, like a hand. False when something else took the pen. */
export async function write(lab, page, x, dy = null) {
  await doing(page, 'writes ' + x.n); const d = dy ?? Math.min(x.hpt * .45, 110), before = await page.evaluate(() => annotations.length); await page.evaluate(() => setTool('pen'));
  for (const l of [0, 24]) { const b = await place(page, x, d + l); await page.mouse.move(b.x + 90 * b.k, b.y); await page.mouse.down(); for (let i = 1; i <= 10; i++) await page.mouse.move(b.x + (90 + i * 14) * b.k, b.y + (i % 2 ? 5 : -5)); await page.mouse.up(); await lab.wait(180); }
  const now = await page.evaluate(() => annotations.length); if (now - before !== 2) { const b = await place(page, x, d); lab.note('!! the pen made ' + (now - before) + ' of 2 strokes at question ' + x.n + '; under it: ' + await page.evaluate(([X, Y]) => { const e = document.elementFromPoint(X, Y); return e ? e.tagName + '#' + e.id + '.' + (e.className.baseVal ?? e.className) + ' in ' + (e.closest('[id]')?.id || '') + ' at ' + Math.round(X) + ',' + Math.round(Y) : 'nothing'; }, [b.x + 90 * b.k, b.y])); } return now - before === 2;
}
export const tab = async (lab, page, pane) => { if (await page.evaluate(() => document.getElementById('buddy').classList.contains('closed'))) { await page.click('#buddyFab'); await lab.wait(300); } await page.click('.bTab[data-bpane="' + pane + '"]'); await lab.wait(200); };
export async function hint(lab, page, x, { wait = true } = {}) {
  await doing(page, 'asks a hint for ' + x.n); const k = await page.evaluate(() => hints.length); await tab(lab, page, 'hints'); await page.click('#buddyFoot .btnPrimary'); await lab.wait(500); const b = await place(page, x, 12); await page.mouse.click(b.x + 200 * b.k, b.y); await lab.wait(300);
  if (!wait) return; const ok = await lab.until(page, n => hints.length > n && !hints.at(-1).working, k, 15000); await lab.wait(600); const h = await page.evaluate(() => { const h = hints.at(-1); return h && { n: h.number, page: h.page, y: h.y, shown: h.shown, rungs: h.rungs.map(r => r.key) }; });
  lab.ok('hint for ' + x.n + ' is about it', ok && h && h.n === x.n && h.page === x.page && Math.abs(h.y - x.y - 12) < 30, h); return h;
}
export const lastCard = page => page.locator('#hintList .hintCard').last();
export async function ask(lab, page, text, { wait = true } = {}) { await doing(page, 'asks “' + text.slice(0, 20) + '”'); await tab(lab, page, 'chat'); const k = lab.chatAsks.length; await page.fill('#chatInput', text); await page.keyboard.press('Enter'); if (!wait) return; await lab.until(page, () => chat.length > 1 && !chat.at(-1).pending, null, 20000); await lab.wait(300); const a = lab.chatAsks[k]; lab.note('Ask “' + text + '” → ' + await page.evaluate(() => chat.at(-1).text)); return a; }
export async function openCard(lab, page, name) { const c = page.locator('.wsCard', { has: page.locator('h3', { hasText: name }) }).first(); await c.locator('button', { hasText: /^Open$|Carry on|Start it/ }).first().click({ timeout: 9000 }); await lab.wsReady(page); await lab.wait(400); await watch(page, lab.P); }
export async function mark(lab, page, how) { await doing(page, 'marks it'); await tab(lab, page, 'marking'); await page.click('#buddyFoot .footRow .btnPrimary'); if (how) await page.click('.markChoiceBtn:has-text("' + how + '")'); await markedNow(page); await lab.wait(1200); }
export const marked = async (lab, page) => { const ok = await lab.until(page, () => !marking.running && !_markLooking && _markFiling !== wsEpoch, null, 60000); await lab.wait(700); return ok; };
export const panel = page => page.evaluate(() => document.getElementById('markSummary').innerText.replace(/\s+/g, ' ').trim());
export const wanted = P => { const t = { got: 0, att: 0, tot: 0, r: 0, p: 0, w: 0, b: 0 }; for (const x of P.qs) { t.tot += x.max; const v = x.plan[0]; if (v) { t.att += x.max; t.got += x.plan[1]; } t[v ? v[0] === 'c' ? 'r' : v[0] : 'b']++; } return t; };
export async function checkMarks(lab, page, P, tag) { const s = await panel(page), t = wanted(P); lab.note(tag + ' panel', s); lab.ok(tag + ': the score is right', s.includes(t.got + ' / ' + t.att + ' marks') && s.includes(t.r + ' ✅ right') && s.includes(t.w + ' ❌'), [t, s]); const cards = await page.evaluate(() => [...document.querySelectorAll('#markList .ansCard')].map(c => c.innerText.replace(/\s+/g, ' ').slice(0, 150))); lab.ok(tag + ': a card for each question in order', cards.length === P.qs.length, cards.length); return cards; }
export const home = async (lab, page) => { await clear(lab, page); await page.click('#backBtn'); await lab.until(page, () => view !== 'ws'); await lab.wait(900); };
/* Speaks in a lesson; the answer, and what the teaching AI was given. */
export async function speak(lab, page, text) { await doing(page, 'says “' + text.slice(0, 20) + '”'); const since = Date.now(), k = lab.liveAsks.length; await lab.voice.ask(' ' + text, { pieces: 2 }); await lab.wait(500); await lab.until(page, () => !liveTutor.working, null, 20000); await lab.wait(300); const out = lab.voice.heard('session.commentary.append', since).map(e => e.content).join(' ').replace(/\s+/g, ' ').trim(); lab.note('says “' + text + '” → ' + out.slice(0, 160)); return { out, given: lab.liveAsks[k] || null }; }
export const heardOut = async (lab, page) => { await lab.until(page, () => liveOrbState() !== 'talking' && !liveTutor.working, null, 12000); await lab.wait(1200); };
export const live = async (lab, page) => { await doing(page, 'starts the lesson'); await tab(lab, page, 'live'); await page.click('#liveStartBtn'); const ok = await lab.until(page, () => liveTutor.phase === 'live', null, 20000); await lab.wait(1200); return lab.ok('the lesson starts', ok); };

/* Types an answer on the paper with the T tool, as on a laptop. */
export async function type(lab, page, x, text) { await doing(page, 'types ' + x.n); await page.evaluate(() => setTool('text')); const b = await place(page, x, Math.min(x.hpt * .45, 110)); await page.mouse.click(b.x + 90 * b.k, b.y); await lab.wait(250); await page.keyboard.type(text, { delay: 25 }); await lab.wait(200); await page.keyboard.press('Escape'); await lab.wait(200); }
export const shutBoxes = async page => { for (const c of ['#kwQuiz .kwqClose', '#mthPad .mthClose']) if (await page.locator(c).isVisible()) await page.click(c); };
