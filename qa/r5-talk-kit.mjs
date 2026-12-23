/* An ordinary live lesson, as the child sees and hears it. Not a scenario file.
   The tutor takes 3 s to begin, the voice reads its words aloud at a person's speed, and everything on the screen is written down. */
import { wait } from './lab.mjs';
const q = (n, t, m = 2, gap = 120) => `<p style="margin:14px 0 ${gap}px"><b>${n}.</b>&nbsp; ${t} <span style="float:right">(${m})</span></p>`;
const cn = 'font-family:"Noto Sans CJK SC","Noto Sans SC","WenQuanYi Zen Hei",sans-serif';
export const PAPERS = {
  math: { name: 'P5 Maths WA2', level: 'P5', pages: [
    '<h2>P5 Mathematics WA2</h2>' + q(1, 'A baker shares 72 tarts equally among 3 boxes. How many tarts are in each box?') + q(2, 'Ali has 3/4 as many stickers as Bala. Bala has 96 stickers. How many stickers do they have altogether?', 3) + q(3, 'The perimeter of a rectangle is 48 cm. Its length is 15 cm. Find its breadth.', 3),
    q(4, 'A tank holds 24 litres when it is 3/5 full. How much water does it hold when it is full?', 3) + q(5, 'Mrs Lim bought 6 pens and 4 files for $26. A file cost $1.50 more than a pen. Find the cost of a pen.', 4) + q(6, '(a) Find the area of the shaded triangle. (b) What fraction of the rectangle is shaded?', 4),
    q(7, 'The average of 4 numbers is 35. Three of them are 28, 40 and 33. Find the fourth number.', 3) + q(8, 'A train left at 09 45 and arrived at 13 10. How long was the journey?', 2) + q(9, 'There were 40% more boys than girls. There were 60 girls. How many boys were there?', 3)] },
  science: { name: 'P6 Science Revision', level: 'P6', pages: [
    '<h2>P6 Science Revision</h2>' + q(1, 'A puddle of water on the pavement became smaller in the afternoon. Explain why.') + q(2, 'State two conditions that would make the puddle dry up faster.') + q(3, 'Water droplets formed on the outside of a cold can. Explain how the droplets were formed.', 2),
    q(4, 'Study the food chain: grass, grasshopper, frog, snake. What would happen to the number of grasshoppers if all the frogs died? Explain your answer.', 2) + q(5, 'Peter pushed a box across a rough floor. Name the force that opposed the motion of the box.', 1) + q(6, 'Explain why adding oil to the hinge made the door easier to open.', 2)] },
  english: { name: 'P5 English Paper 2', level: 'P5', pages: [
    '<h2>P5 English: Grammar</h2>' + q(1, 'Neither the teacher nor the pupils _______ in the hall yesterday. (was / were / is / are)', 1, 90) + q(2, 'By the time we arrived, the show _______ . (begin)', 1, 90) + q(3, 'Rewrite the sentence using "although": It rained heavily. The match went on.', 2, 90),
    '<h2>Comprehension</h2><p style="line-height:1.7">The wind rose over the harbour as Mei Ling hurried home with the parcel under her raincoat. Twice she looked over her shoulder. When her brother came to the door, she slid the parcel under the stairs and smiled too quickly.</p>' + q(4, 'Which phrase tells you that Mei Ling did not want her brother to know about the parcel?', 2, 100) + q(5, 'Why do you think Mei Ling looked over her shoulder twice?', 2, 100)] },
  chinese: { name: 'P5 华文练习', level: 'P5', pages: [
    `<div style='${cn}'><h2>五年级华文练习</h2>` + q('第1题', '小明每天早上都________去跑步。（坚持 / 坚决 / 坚强）', 2, 100) + q('第2题', '用“虽然……但是……”造句。', 2, 100) + q('第3题', '读短文，回答问题：小红为什么没有去学校？', 2, 60) + '<p>短文：昨天晚上下了大雨，小红没有带雨伞，全身都湿透了。今天早上，她发烧了，妈妈带她去看医生。</p></div>',
    `<div style='${cn}'>` + q('第4题', '写出“高兴”的反义词。', 1, 100) + q('第5题', '用自己的话说说这个故事告诉我们什么道理。', 3, 100) + '</div>'] },
};
const pdfs = {};
export async function sheet(lab, kid, subject, extra = {}) {
  const P = PAPERS[subject]; if (subject === 'tall') extra = { subject: 'math', ...extra }; pdfs[subject] = pdfs[subject] || await lab.pdf(P.pages.slice());
  return lab.worksheet(kid, { name: P.name, level: P.level, subject: extra.subject || subject, pdf: pdfs[subject], pageCount: P.pages.length, ...extra });
}
/* The teaching AI: each lesson has a list of replies, by subject. What it was asked is kept. */
export function teacherAi(lab) {
  lab.ai.times.respFirst = 2600; lab.ai.times.respToken = 45; lab.ai.times.chatFirst = 3000; lab.ai.times.chatToken = 25; lab.ai.times.decide = 350;
  lab.T = { next: {}, asked: [], packs: {}, hint: null, quiz: null };
  const old = lab.ai.responses, oldChat = lab.ai.chat;
  lab.ai.responses = async body => {
    let d = {}; try { d = JSON.parse(body.input[0].content[0].text); } catch { /* another kind */ }
    if (body.text?.format?.name === 'teaching_pack') { await wait(5000); const p = lab.T.packs[d.subject + d.page]; return p ? JSON.stringify(p) : JSON.stringify({ questions: [{ label: '1', summary: 'the page', responses: [{ level: 'nudge', kind: 'hint', text: 'PREPARED ' + d.subject + ' page ' + d.page, when: 'Starting' }] }] }); }
    if (body.text?.format) return old(body);
    const r = lab.T.next[d.subject]; lab.T.asked.push({ at: Date.now(), subject: d.subject, page: d.page, pages: d.attachedPages, ask: d.studentRequest, work: d.currentStudentWork, history: d.recentConversation, images: body.input[0].content.filter(c => c.type === 'input_image').length });
    if (r instanceof Error) throw lab.ai.fail(503, {});
    return (typeof r === 'function' ? r(d) : r) || 'NO REPLY SET';
  };
  lab.ai.chat = async (b, e) => {
    const s = String(b.messages.find(m => m.role === 'system')?.content || '');
    if (/ONE short fill-in-the-blank reminder/.test(s)) { lab.T.quizAsk = (lab.T.quizAsk || []).concat(JSON.stringify(b.messages[1].content)); return JSON.stringify(lab.T.quiz || { concept: '', sentence: '', blanks: [] }); }
    if (/who is stuck on ONE/.test(s) && lab.T.hint) return JSON.stringify(lab.T.hint);
    if (/typed ONE line of their own working/.test(s)) return JSON.stringify(lab.T.line || { verdict: 'right', note: 'Good, that step works.', next: 'What comes next?', done: false });
    if (s.startsWith('You are Chung GPT, a friendly')) { lab.T.chatAsk = (lab.T.chatAsk || []).concat(JSON.stringify(b.messages)); return lab.T.chat || oldChat(b, e); }
    return oldChat(b, e);
  };
}
/* One child's lesson. L.say(words) speaks; the voice reads the tutor's reply out loud; L.log is what was on the screen. */
export async function lesson(lab, page, tag, { wps = 4.5 } = {}) {
  const L = { page, tag, id: null, t0: Date.now(), heard: [], seenEvents: 0, on: true, dlg: 0 };
  await page.evaluate(() => {
    if (window.__scr) return; window.__scr = []; let last = '';
    const vis = n => n && n.checkVisibility({ visibilityProperty: true }) && n.getBoundingClientRect().width > 2;
    const txt = s => { const n = document.querySelector(s); return vis(n) ? n.innerText.replace(/\s+/g, ' ').trim() : ''; };
    setInterval(() => {
      const o = { card: txt('#liveStatus'), orb: typeof liveOrbState === 'function' ? liveOrbState() : '', subs: txt('#liveSubs'), focus: txt('#tutorFocus').slice(0, 110), pad: vis(document.getElementById('mthPad')) ? 'PAD ' + mthPad.mode + ' ask=' + mthPad.ask.slice(0, 60) + ' steps=' + mthPad.steps.length + ' typed=' + mthPad.typed : '', quiz: vis(document.getElementById('kwQuiz')) ? 'QUIZ ' + kwQuiz.quiz.sentence.slice(0, 70) : '', note: tutorWork ? 'NOTE p' + tutorWork.page + ' ' + tutorWorkSteps(tutorWork) + '/' + tutorWork.lines.length + ' ' + tutorWork.lines[0] : '', chip: txt('#workStep').slice(0, 80), toast: txt('#toast.show'), panel: document.getElementById('buddy').classList.contains('closed') ? 'folded' : buddyPane, phase: liveTutor.phase };
      const k = JSON.stringify({ ...o, subs: o.subs ? 'S' : '' }); if (k === last) { window.__scr.at(-1).subs = o.subs; return; } last = k; window.__scr.push({ t: Date.now(), ...o });
    }, 200);
  });
  const send = (e, id) => lab.voice.send(e, id);
  async function readOut(text) {
    L.talking = true; await lab.voice.talk(true, L.id).catch(() => {});
    const w = text.split(/(?<=\s)|(?<=[。，！？])/), step = 3;
    for (let i = 0; i < w.length && L.on && !L.cut; i += step) { const at = Date.now() - L.at; await send({ type: 'session.output_transcript.delta', delta: (i ? '' : ' ') + w.slice(i, i + step).join(''), start_ms: at, end_ms: at + 500 }, L.id); await wait(step * 1000 / wps); }
    await lab.voice.talk(false, L.id).catch(() => {}); L.talking = false;
  }
  (async () => { while (L.on) { await wait(80); if (!L.id) continue; const all = lab.voice.events.filter(e => e.id === L.id && e.type === 'session.commentary.append' && !e.__done); for (const e of all) { e.__done = true; L.heard.push({ t: e.at, text: e.content }); await readOut(e.content).catch(() => {}); L.read = (L.read || 0) + 1; } } })();
  L.start = async () => { const ok = await (async () => { await page.locator('#liveStartBtn').click({ timeout: 8000 }); return lab.until(page, () => liveTutor.phase === 'live', null, 25000); })(); const c = lab.voice.calls.at(-1); L.id = c?.id; L.read = 0; L.at = c?.at; await wait(500); return ok; };
  L.hello = (text = 'Hi! Which question would you like to work on?') => readOut(text);
  L.words = async (text, breaks) => { for (const piece of breaks || text.match(/(?:\S+\s*){1,3}/g) || [text]) { const at = Date.now() - L.at; await send({ type: 'session.input_transcript.delta', delta: ' ' + piece.trim(), start_ms: at - 300, end_ms: at }, L.id); await wait(350); } };
  L.say = async (text, { delegate = true, reply, breaks } = {}) => { L.mark = Date.now(); if (reply !== undefined) lab.T.next[L.subject] = reply; L.said = text; await L.words(text, breaks); if (delegate) { await wait(250); await send({ type: 'session.delegation.created', delegation: { id: 'd' + ++L.dlg + '_' + Math.random().toString(36).slice(2, 7), target: 'client' } }, L.id); } };
  // everything the tutor answers to the last thing said, read out to the end
  L.answer = async (ms = 25000) => { const t = Date.now(); while (Date.now() - t < ms && !L.heard.some(h => h.t >= L.mark)) await wait(80); await lab.until(page, () => !liveTutor.working, null, 12000); await wait(400); while ((L.talking || (L.read || 0) < lab.voice.events.filter(e => e.id === L.id && e.type === 'session.commentary.append').length) && Date.now() - t < ms + 25000) await wait(100); await wait(300); return L.heard.filter(h => h.t >= L.mark).map(h => h.text).join(' ').replace(/\s+/g, ' '); };
  L.turn = async (text, reply, o = {}) => { await L.say(text, { ...o, reply }); if (o.during) await o.during(); const out = await L.answer(); const h = L.heard.find(x => x.t >= L.mark), a = lab.T.asked.filter(x => x.subject === L.subject && x.at >= L.mark).at(-1); lab.note(tag + ' ▸ child: ' + text + '\n         tutor (' + (h ? ((h.t - L.mark) / 1000).toFixed(1) + ' s from first word' : 'NOTHING') + '): ' + out + (a ? '\n         was shown pages ' + a.pages + ', asked: ' + a.ask : '\n         (no look at the page)')); return out; };
  L.dump = async () => { const s = await page.evaluate(() => window.__scr.splice(0)); let prev = {}; for (const x of s) { const d = Object.entries(x).filter(([k, v]) => k !== 't' && v !== prev[k]).map(([k, v]) => k + '=' + (v || '—')); prev = x; console.log('  ' + tag + ' ' + ((x.t - L.t0) / 1000).toFixed(1).padStart(6) + '  ' + d.join(' | ')); } };
  L.scr = () => page.evaluate(() => window.__scr.at(-1));
  return L;
}
export const show = (lab, page, n, y = 60) => page.evaluate(([i, b]) => { const a = document.getElementById('viewerArea'), v = a.getBoundingClientRect(); a.scrollTop += pages[i - 1].wrap.getBoundingClientRect().top + b * scale - v.top - 20; }, [n, y]);
/* A picture named after the lesson. */
export const camera = (lab, L) => n => lab.shot(L.page, L.tag + '-' + n);
/* Questions spread over the whole page, as on a real paper. */
export const tall = { name: 'P5 Maths Paper 2', level: 'P5', pages: [1, 2, 3].map(p => [0, 1, 2, 3].map(i => q(p * 4 - 3 + i, ['A baker shares 72 tarts equally among 3 boxes. How many tarts are in each box?', 'Mrs Lim bought 6 pens and 4 files for $26. Find the cost of a pen.', 'A tank holds 24 litres when it is 3/5 full. How much does it hold when full?', 'The average of 4 numbers is 35. Three of them are 28, 40 and 33. Find the fourth.'][i] + ' [' + 'ABC'[p - 1] + (i + 1) + ']', 3, 190)).join('')) };
PAPERS.tall = tall;
/* The hints prepared ahead for one page: three steps for every question. */
export const packFor = labels => ({ questions: labels.map(l => ({ label: String(l), summary: 'Question ' + l, responses: ['nudge', 'concepts', 'method'].map((level, i) => ({ level, kind: 'hint', text: 'Question ' + l + ', step ' + (i + 1) + ' of the prepared hints for you to try now.', when: 'Working on question ' + l })) })) });
