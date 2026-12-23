/* Whole evenings with the tutor (round 6). Not a scenario file.
   A paper of nine questions, a tutor, a hint maker and a marker who know the paper, and a child who does what children do. */
import { KEY, HINT, CHAT, WORK, sys } from './help-lab.mjs';
export { KEY };
const M = ['A baker shares 72 tarts equally among 3 boxes. How many tarts are in each box?', 'Mrs Lim bought 6 pens and 4 files for $26. Each file cost $2. Find the cost of a pen.', 'A tank holds 24 litres when it is 3/5 full. How much does it hold when full?', 'The average of 4 numbers is 35. Three of them are 28, 40 and 33. Find the fourth.', 'Ali had 5 times as many stamps as Ben. They had 144 stamps altogether. How many did Ali have?', 'A rectangle is 12 cm long and 7 cm wide. Find its perimeter.', 'A train left at 09 45 and arrived at 13 10. How long was the journey?', 'Sally spent 3/7 of her money on a bag and had $48 left. How much did she have at first?', 'There are 156 pupils and 3/4 of them are girls. How many boys are there?'];
const MA = ['24 tarts', '$3', '40 litres', '39', '120 stamps', '38 cm', '3 h 25 min', '$84', '39 boys'];
const S = ['A puddle of water on the pavement became smaller in the afternoon. Explain why.', 'State two conditions that would make the puddle dry up faster.', 'Water droplets formed on the outside of a cold can. Explain how the droplets were formed.', 'Why does a plant wilt when its roots are cut off?', 'Name the part of the plant that makes food and explain your choice.', 'A magnet picked up a pin but not an eraser. Explain why.', 'The bulb in the circuit does not light up. Give one reason.', 'Why does the shadow become longer when the torch is lowered?', 'Explain why a metal spoon feels colder than a wooden spoon.'];
const SA = ['The water gained heat and evaporated.', 'Higher temperature and stronger wind.', 'Water vapour lost heat and condensed.', 'No water is absorbed by the roots.', 'The leaves, because they contain chlorophyll.', 'The pin is a magnetic material.', 'The circuit is open.', 'The light is blocked at a lower angle.', 'Metal is a better conductor of heat.'];
// What the child wrote and what it is worth: 1 mark-pair a question. Question 8 is left blank.
export const PLAN = () => ({ 1: ['correct', 2], 2: ['partial', 1], 3: ['wrong', 0], 4: ['correct', 2], 5: ['wrong', 0], 6: ['correct', 2], 7: ['partial', 1], 8: ['', 0], 9: ['wrong', 0] });
export const pageOf = q => Math.ceil(q / 3);
const slot = q => (q - 1) % 3, TOP = 100, H = 315;
export const yOf = (q, dy = 110) => (TOP + slot(q) * H + dy) * 0.75;      // in points, where the child writes
export const words = (subject, q) => (subject === 'science' ? S : M)[q - 1];
export const answerOf = (subject, q) => (subject === 'science' ? SA : MA)[q - 1];
export async function pdf(lab, subject, key = false) {
  const p = [0, 1, 2].map(i => `<div style="height:${TOP - 40}px;font:bold 20px Georgia">P5 ${subject === 'science' ? 'Science' : 'Mathematics'} Review, page ${i + 1}</div>` + [1, 2, 3].map(k => { const q = i * 3 + k; return `<div style="height:${H}px;box-sizing:border-box"><b>${q}.</b>&nbsp; ${words(subject, q)} <span style="float:right">(2)</span></div>`; }).join(''));
  if (key) p.push('<h2>Answer Key</h2>' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(q => `<p>${q}. ${answerOf(subject, q)}</p>`).join(''));
  return lab.pdf(p);
}
/* Everybody behind the app. lab.at: the question the child is really looking at. lab.plan: what they have written so far. */
export function brains(lab, subject) {
  lab.plan = PLAN(); lab.at = 1; lab.asks = []; lab.hintAsks = []; lab.chatAsks = []; lab.markAsks = [];
  const t = lab.ai.times; t.respFirst = 1500; t.respToken = 12; t.chatFirst = 300; t.chatToken = 6; t.decide = 400;
  const w = q => words(subject, q), quote = q => w(q).split(' ').slice(0, 7).join(' ').replace(/[.?]$/, '');
  const named = s => { const m = /(?:question|number|\bq)\s*(\d|one|two|three|four|five|six|seven|eight|nine)\b/i.exec(s || ''); return m ? Number(m[1]) || ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'].indexOf(m[1].toLowerCase()) + 1 : 0; };
  let turn = 0;
  lab.ai.responses = b => {
    const fmt = b.text?.format?.name, txt = b.input[0].content[0].text;
    if (fmt === 'teaching_pack') { const d = JSON.parse(txt), p = d.page; return JSON.stringify({ questions: [1, 2, 3].map(k => p * 3 - 3 + k).map(q => ({ label: String(q), summary: w(q), responses: ['nudge', 'concepts', 'method'].map((level, i) => ({ level, kind: 'hint', text: ['First look at question ' + q + '. What is it asking you to find?', 'Question ' + q + ' is about one idea. Which words in it tell you that?', 'For question ' + q + ', write down the first thing you know. What comes after it?'][i], when: 'Working on question ' + q })) })) }); }
    if (fmt) return '{"relevant":true,"correct":true,"confident":true}';
    const d = JSON.parse(txt), n = named(d.studentRequest), q = n || lab.at, shown = d.attachedPages.includes(pageOf(q));
    lab.asks.push({ said: d.studentRequest, q, pages: d.attachedPages, work: d.currentStudentWork, history: d.recentConversation, pics: b.input[0].content.filter(x => x.type === 'input_image').length });
    if (!shown) return 'I can only see page ' + d.attachedPages.join(' and ') + ' just now. Can you scroll to question ' + q + ' so that we can look at it together?';
    turn++; const calc = subject === 'math' && turn % 3 === 1;
    return `[[focus p${pageOf(q)} | ${q} | ${quote(q)}]] ` + (calc ? `[[work p${pageOf(q)} ${Math.round((yOf(q, 60) / 842) * 1000)},480 | What we know | What we want | = ?]] ` : '') + `For question ${q}, read the numbers in the first sentence again. What do they tell you about the whole amount? Tell me the first step you would write down.`;
  };
  const old = lab.ai.chat;
  lab.ai.chat = async (b, e) => {
    const s = sys(b), u = b.messages.find(m => m.role === 'user')?.content, said = typeof u === 'string' ? u : (u || []).map(x => x.text || '').join('\n');
    const mp = Number(/picture is page (\d+)/.exec(said)?.[1] || 0);
    if (mp && !HINT(s)) { lab.markAsks.push(mp); await lab.wait(5000); return JSON.stringify({ questions: mp > 3 ? [] : [1, 2, 3].map(k => mp * 3 - 3 + k).map(q => markRow(subject, q, lab.plan[q])) }); }
    if (HINT(s)) { const q = lab.at; lab.hintAsks.push({ q, said }); await lab.wait(2500); return JSON.stringify({ question: w(q), number: String(q), rungs: [['nudge', 'Read question ' + q + ' again. What are you asked to find?'], ['concepts', 'Question ' + q + ' uses one idea you know well.'], ['method', 'In question ' + q + ', begin with what is given and work one step at a time.'], ['answer', 'It is ' + answerOf(subject, q)]].map(([key, text]) => ({ key, text, keywords: [] })), point: null, work: null }); }
    if (/ONE short fill/.test(s)) { await lab.wait(1200); return JSON.stringify({ concept: 'Water changes state.', sentence: 'The puddle got smaller because the water [1] heat and evaporated.', blanks: [{ n: 1, answer: 'gained', alt: ['gains'], clue: 'It took heat in.' }], praise: 'Well done!' }); }
    if (WORK(s)) { lab.padAsks = (lab.padAsks || []).concat(said); await lab.wait(1200); return '{"verdict":"right","note":"Good, that step works.","next":"What will you do with that number?","done":false}'; }
    if (CHAT(s)) { lab.chatAsks.push(said); await lab.wait(1500); const q = named(said.split('\n').filter(l => /^Student/.test(l)).at(-1)) || lab.at; return 'Let us look at question ' + q + ' together. Which part of it is not clear yet?'; }
    return old(b, e);
  };
  // As the service does it: what the page hands over is spoken, and comes back as words and sound.
  let n = 0, busy = false; const speaker = setInterval(async () => { if (busy) return; busy = true; try { const list = lab.voice.heard?.('session.commentary.append') || []; while (n < list.length) { const x = list[n++]; if (!x.content) continue; await lab.voice.talk(true); for (const s of x.content.match(/.{1,40}(?:\s|$)/g) || []) { const t0 = Date.now() - lab.voice.calls.at(-1).at; await lab.voice.send({ type: 'session.output_transcript.delta', delta: s, start_ms: t0, end_ms: t0 + 300 }, x.id); await lab.wait(350); } await lab.voice.talk(false); } } catch { /* the call is over */ } busy = false; }, 100);
  lab.hush = () => clearInterval(speaker);
}
export function markRow(subject, q, [verdict, got]) {
  const a = answerOf(subject, q);
  return { continuation: false, number: String(q), page: 1, type: 'open', question: words(subject, q), options: [], option: '', answer: a, explanation: 'Working it through gives ' + a + '.', studentAnswer: verdict ? (verdict === 'correct' ? a : 'my try at ' + q) : '', verdict, marks: got + '/2', at: [Math.round(yOf(q, 120) / 842 * 1000), 560], feedback: !verdict ? '' : verdict === 'correct' ? 'Clear working.' : 'Check your second line against the question.', tag: '', tagWhy: '', keyed: false, topic: subject === 'science' ? 'Water' : 'Whole numbers', lo: '', objective: 'Solve word problems' };
}
export async function sheet(lab, kid, subject, extra = {}) { return lab.worksheet(kid, { name: subject === 'science' ? 'Water and materials' : 'Review paper', subject, level: 'P5', pdf: await pdf(lab, subject), pageCount: 3, body: { annotations: [], hints: [], chat: [], marking: { items: [] }, key: KEY }, ...extra }); }
/* The child puts question q near the top of the paper they can see. */
export async function lookAt(lab, page, q) { lab.at = q; await page.evaluate(([n, y]) => { const a = document.getElementById('viewerArea'), r = pages[n - 1].svg.getBoundingClientRect(); a.scrollTop += r.top + y * r.height / pages[n - 1].baseH - a.getBoundingClientRect().top - 24; }, [pageOf(q), yOf(q, 0)]); await lab.wait(450); }
/* …and writes two lines under it, without moving the paper. */
export async function answer(lab, page, q, dy = 90) {
  const box = await page.evaluate(n => { setTool('pen'); const r = pages[n - 1].svg.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / pages[n - 1].baseW }; }, pageOf(q)), before = await page.evaluate(() => annotations.length);
  for (const l of [0, 30]) { const y = yOf(q, dy + l); await page.mouse.move(box.x + 60 * box.k, box.y + y * box.k); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + (60 + i * 16) * box.k, box.y + (y + (i % 2 ? 5 : -5)) * box.k); await page.mouse.up(); await lab.wait(120); }
  const now = await page.evaluate(() => annotations.length); if (now - before !== 2) lab.note('!! the pen made ' + (now - before) + ' strokes of 2 at question ' + q); return now - before;
}
/* What is on the child's screen, in words. */
export const screen = page => page.evaluate(() => {
  const vis = s => { const n = document.querySelector(s); return n && n.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ? n.innerText.replace(/\s+/g, ' ').trim().slice(0, 170) : ''; }, out = {};
  for (const [k, s] of Object.entries({ toast: '#toast.show', live: '#liveStatus', clock: '#liveClock', subs: '#liveSubs', pad: '#mthPad', quiz: '#kwQuiz', chip: '#workStep', look: '.focusShow', idle: '#liveIdle', fab: '#buddyFab', cm: '#cmStatus' })) { const t = vis(s); if (t) out[k] = t; }
  out.at = 'p' + (visiblePage() && visiblePage().num); out.pane = document.getElementById('buddy').classList.contains('closed') ? 'shut' : buddyPane; out.phase = liveTutor.phase; out.mic = !!liveTutor.stream && liveTutor.stream.getTracks().some(t => t.readyState === 'live' && t.enabled); return out;
});
let n = 0;
export async function snap(lab, page, name) { lab.note(name, await screen(page)); await lab.shot(page, name); }
/* The child speaks; the tutor thinks and answers; the child listens. Returns the answer and what the teaching AI was given (null: a prepared hint). */
export async function speak(lab, page, text, { during } = {}) {
  const since = Date.now(), k = lab.asks.length; await lab.voice.ask(' ' + text, { pieces: 2 });
  await lab.wait(700); const think = await screen(page); if (during) await during();
  const ok = await lab.until(page, () => !liveTutor.working, null, 20000); await lab.wait(300);
  const out = lab.voice.heard('session.commentary.append', since).map(e => e.content).join(' ').replace(/\s+/g, ' ').trim(), r = { out, ms: 0, given: lab.asks[k] || null, thinking: think.live, ok };
  const first = lab.voice.heard('session.commentary.append', since)[0]; r.ms = first ? first.at - since : 0;
  lab.note('child: "' + text + '" → (' + r.ms + ' ms, ' + (r.given ? 'looked at p' + r.given.pages.join('+') : 'prepared') + ', "' + r.thinking + '") ' + out.slice(0, 150)); return r;
}
export const about = (r, q) => new RegExp('question ' + q + '\\b').test(r.out) && !new RegExp('question [' + '123456789'.replace(String(q), '') + ']\\b').test(r.out);
export const heardOut = async (lab, page) => { await lab.until(page, () => liveOrbState() !== 'talking' && !liveTutor.working, null, 9000); await lab.wait(1500); };
export async function openCard(lab, page, name) { const c = page.locator('.wsCard', { has: page.locator('h3', { hasText: name }) }).first(); await c.locator('button', { hasText: /^Open$|Carry on|Start it/ }).first().click({ timeout: 9000 }); await lab.wsReady(page); await lab.wait(400); }
export const tab = async (page, pane) => { if (await page.evaluate(() => document.getElementById('buddy').classList.contains('closed'))) await page.click('#buddyFab'); await page.click('.bTab[data-bpane="' + pane + '"]'); };
export const live = async (lab, page) => { await tab(page, 'live'); await page.click('#liveStartBtn'); const ok = await lab.until(page, () => liveTutor.phase === 'live', null, 20000); await lab.wait(1500); return lab.ok('the lesson starts', ok); };
export const mark = async (lab, page, how) => { await tab(page, 'marking'); await page.click('#buddyFoot .footRow .btnPrimary'); if (how) await page.click('.markChoiceBtn:has-text("' + how + '")'); await lab.wait(1500); };
export const marked = (lab, page) => lab.until(page, () => !marking.running && _markFiling !== wsEpoch, null, 60000);
