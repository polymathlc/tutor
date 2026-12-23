/* Ordinary teaching days: shared by qa/scenarios/r5t-*.mjs. Not a scenario file. */
import * as K from './teach-kit.mjs';
import { marks, row, ink } from './help-marking.mjs';
import { ask, join, linked, alertOf, consults, pb, clock } from './class-help.mjs';
import { tool } from './view2-kit.mjs';
export { K, marks, row, ink, ask, join, linked, alertOf, consults, pb, clock, tool };
export const { open, said, on, doc, sets, own, cards, show, inside, errs, reach, tap, pick, file, pdfOf } = K;
export const KIDS = [['Aisha Rahman', 'P5', 'ipad', 'webkit'], ['Bryan Koh', 'P5', 'phone'], ['Caius Tan', 'P5', 'laptop'], ['Dina Lim', 'P5', 'ipadWide'], ['Eva Ng', 'P5', 'ipad'], ['Farid Osman', 'P6', 'ipad'], ['Gopal Nair', 'P6', 'phone'], ['Hui Min Lee', 'P6', 'ipadWide']];
export const TOPIC = ['Fractions of a set', 'Area of a triangle', 'Ratio', 'Percentage', 'Volume'];
/* A marker that gets something different wrong for each paper and page, as a real class does. */
let n = 0;
export const mixed = (p) => { const k = n++; return JSON.stringify({ questions: [1, 2, 3, 4].map(q => { const v = ['wrong', 'correct', 'partial', 'correct'][(q + k) % 4]; const at = (q + p + (k >> 1)) % 5; return row(p, q, { verdict: v, marks: (v === 'correct' ? 2 : v === 'partial' ? 1 : 0) + '/2', topic: TOPIC[at], objective: 'Solve word problems on ' + TOPIC[at].toLowerCase(), question: 'Question ' + ((p - 1) * 4 + q) + '. A box holds ' + (12 + q * 7 + p) + ' marbles. ' + (q + 1) + '/5 of them are red. How many marbles are red?', studentAnswer: v === 'correct' ? '24' : '2' + k % 10, answer: (12 + q) + ' marbles' }); }) }); };
export const markIt = async (lab, P) => { await P.evaluate(() => openBuddy('marking')); await P.locator('#buddyFoot .footRow .btnPrimary').click({ timeout: 8000 }); await lab.wait(300); const c = P.locator('.markChoiceBtn').first(); if (await c.count() && await c.isVisible()) await c.click(); };
export const marked = (lab, P, ms = 120000) => lab.until(P, () => marking.items.length > 0 && !marking.running && !_markFiling, null, ms);
export const header = async (T, sel) => { if (!await T.locator(sel).isVisible()) await T.locator('#moreBtn, summary[aria-label="More"]').first().click({ timeout: 8000 }); await T.click(sel); };
export const people = async (lab, T) => { await header(T, '#peopleBtn'); await lab.until(T, () => document.querySelectorAll('.peopleRow').length >= 1); await lab.wait(400); };
export const rows = T => T.evaluate(() => [...document.querySelectorAll('.peopleRow')].map(r => [...r.children].map(c => c.innerText.replace(/\n/g, ' ')).join(' | ')));
export const log = async (lab, T) => { await header(T, '#consultLogBtn'); await lab.until(T, () => document.querySelector('.caChips') && !/Loading/.test(document.querySelector('.caLogList')?.innerText || 'Loading')); await lab.wait(300); };
export const logText = T => T.evaluate(() => document.querySelector('.caChips').innerText.replace(/\n/g, ' ') + ' || ' + [...document.querySelectorAll('.caLogRow')].map(r => r.innerText.replace(/\n+/g, ' / ')).join('  ##  ') + ([...document.querySelectorAll('.caEmpty')].map(x => x.innerText).join()));
/* The pupil's side of ✍️ Leave a question. The panel is up and the call is waiting, or was put off. */
export async function leave(lab, P, words, y = 160) {
  await lab.until(P, () => [...document.querySelectorAll('#consultPanel button')].some(b => /Leave a question/.test(b.textContent)) || document.body.classList.contains('consultPicking'));
  const b = P.locator('#consultPanel button', { hasText: 'Leave a question' }).first(); if (await b.count()) await b.click();
  const s = await P.evaluate(yy => { const r = pages[0].svg.getBoundingClientRect(), k = r.width / pages[0].baseW, v = document.getElementById('viewerArea').getBoundingClientRect(); const top = Math.max(v.top + 30, r.top + yy * k); return { x: r.left + 60 * k, y: top, w: 300 * k, h: 60 * k }; }, y);
  await P.mouse.move(s.x, s.y); await P.mouse.down(); await P.mouse.move(s.x + s.w, s.y + s.h, { steps: 6 }); await P.mouse.up();
  await P.locator('.consultQText').waitFor({ timeout: 8000 }); await P.fill('.consultQText', words); await lab.wait(200);
}
export const send = P => P.locator('.consultQSend').click();
/* The teacher's side: he records and sends. The window is open. */
export async function answer(lab, T, { ms = 2500, note, shot } = {}) {
  await T.locator('.caCard').waitFor({ timeout: 10000 }); await lab.wait(500); if (shot) await lab.shot(T, shot + '-open');
  await T.locator('.caRec').click(); await lab.wait(1200); const b = await T.locator('.caStage').boundingBox(); await T.mouse.move(b.x + b.width * .3, b.y + Math.min(b.height, 300) * .5); await T.mouse.down(); await T.mouse.move(b.x + b.width * .6, b.y + Math.min(b.height, 300) * .6, { steps: 8 }); await T.mouse.up(); await lab.wait(ms);
  if (shot) await lab.shot(T, shot + '-recording'); await T.locator('.caRec').click(); await T.locator('.caSend').waitFor({ timeout: 15000 }); await lab.wait(700); if (note) await T.fill('.caNote', note); if (shot) await lab.shot(T, shot + '-review');
  await T.locator('.caSend').click(); return lab.until(T, () => !document.querySelector('.caCard'), null, 30000);
}
/* ⏺ a video solution on the paper that is open. */
export async function record(lab, T, page = 1, ms = 1500, shot) {
  await lab.until(T, () => !lessonPending && !lessonCapture, null, 15000); await tool(T, '#lessonRecordBtn'); await lab.until(T, () => document.querySelector('#lessonModal.open')); await lab.wait(700); if (shot) await lab.shot(T, shot + '-window');
  await T.click('#lessonStartBtn'); const ok = await lab.until(T, () => lessonCapture && lessonCapture.phase === 'recording', null, 15000); await lab.write(T, page, [[80, 160], [240, 170]]); await lab.wait(ms); if (shot) await lab.shot(T, shot + '-recording'); return ok;
}
export const step = (lab, t) => lab.note('--- ' + t);
/* ---- round 6: a class of ten, four subjects ---- */
delete K.PAPERS.C4; delete K.PAPERS.E4; Object.assign(K.PAPERS, { E5: [1, 0, { subject: 'english', level: 'P5', title: 'P5 English Grammar Cloze', topic: 'Grammar' }], C5: [4, 1, { subject: 'chinese', level: 'P5', title: '五年级华文 阅读理解', topic: '阅读理解' }], S3: [7, 0, { subject: 'science', level: 'P3', title: 'P3 Science Living Things', topic: 'Diversity' }] });
export const CLASS = [['Aisha Rahman', 'P5', 'both', 'ipad', 'webkit'], ['Bryan Koh', 'P5', 'math', 'phone'], ['Caius Tan', 'P5', 'both', 'laptop'], ['Dina Lim', 'P5', 'both', 'ipadWide'], ['陈美玲', 'P5', 'chinese', 'ipad'], ['Eva Ng', 'P5', 'english', 'laptop'], ['Farid Osman', 'P6', 'math', 'phone'], ['Gopal Nair', 'P6', 'both', 'ipad'], ['Hui Min Lee', 'P3', 'science', 'ipadWide'], ['Ismail bin Abdullah', 'P5', 'science', 'ipad']];
export const first = s => s.split(' ')[0];
const ABOUT = { math: ['Fractions of a set', 'P5.FR.2.6', 'A box holds 60 marbles. 2/5 of them are red. How many marbles are red?', '24 marbles', '30'], science: ['Heat', '', 'Water is heated for ten minutes. Explain what happens to its temperature.', 'It gains heat, so its temperature rises.', 'It gets hot.'], english: ['Grammar: tenses', '', 'She ______ (go) to school every day.', 'goes', 'go'], chinese: ['阅读理解', '', '小明为什么很高兴？', '因为他得到了奖品。', '不知道'] };
/* A marker that knows which subject it reads. Question 1 of each page is wrong, 2 nearly, 3 right, 4 blank. */
export function marker(lab, wait = 3000) { const chat = lab.ai.chat; lab.asked = [];
  lab.ai.chat = async (b, e) => { const all = b.messages.map(m => typeof m.content === 'string' ? m.content : (m.content || []).map(x => x.text || '').join('\n')).join('\n'), p = Number(/picture is page (\d+)/.exec(all)?.[1] || 0); if (!p) return chat(b, e); lab.asked.push(all); await lab.wait(wait); const s = /Chinese/i.test(all.slice(0, 1200)) ? 'chinese' : 'math', sub = lab.subOf?.(all) || s, A = ABOUT[sub];
    return JSON.stringify({ questions: [1, 2, 3, 4].map(q => row(p, q, { number: String((p - 1) * 4 + q), question: A[2] + ' [' + p + '.' + q + ']', answer: A[3], studentAnswer: q === 4 ? '' : q === 3 ? A[3] : A[4], verdict: ['', 'wrong', 'partial', 'correct', ''][q], marks: ['', '0/2', '1/2', '2/2', '0/2'][q], topic: A[0], lo: A[1], objective: A[0], explanation: 'Because ' + A[3], feedback: q === 3 ? 'Well done.' : 'Look again.' })) }); }; }
/* Which paper a prompt is about, told by the words that only that paper has. */
export const tally = P => P.evaluate(() => { const by = v => marking.items.filter(x => x.marked && x.verdict === v).length; return { ok: by('correct'), part: by('partial'), wrong: by('wrong'), blank: marking.items.filter(x => !x.marked).length, all: marking.items.length, book: mistakes.length, line: document.querySelector('#markSummary .scoreLine')?.innerText }; });
export const words = (P, sel) => P.evaluate(s => { const n = document.querySelector(s); return n ? n.innerText.replace(/\n+/g, ' / ') : null; }, sel);
