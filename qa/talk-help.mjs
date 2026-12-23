/* Papers and prepared hints for the live tutor's checks of round 5. Not a scenario file. */
import { begin } from './live-help.mjs';
const q = (n, t, gap = 190) => `<p style="margin:14px 0 ${gap}px"><b>${n}.</b>&nbsp; ${t} <span style="float:right">(3)</span></p>`;
const cn = 'font-family:"Noto Sans CJK SC","Noto Sans SC","WenQuanYi Zen Hei",sans-serif';
export const PENS = 'Mrs Lim bought 6 pens and 4 files for $26';
const PAPERS = {
  // Four questions spread over each page, as on a real paper: 1 to 4, 5 to 8, 9 to 12.
  tall: { level: 'P5', subject: 'math', pages: [1, 2, 3].map(p => [0, 1, 2, 3].map(i => q(p * 4 - 3 + i, ['A baker shares 72 tarts equally among 3 boxes. How many tarts are in each box?', PENS + '. Find the cost of a pen.', 'A tank holds 24 litres when it is 3/5 full. How much does it hold when full?', 'The average of 4 numbers is 35. Three of them are 28, 40 and 33. Find the fourth.'][i] + ' [' + 'ABC'[p - 1] + (i + 1) + ']')).join('')) },
  science: { level: 'P6', subject: 'science', pages: [q(1, 'A puddle of water on the pavement became smaller in the afternoon. Explain why.', 120) + q(2, 'State two conditions that would make the puddle dry up faster.', 120) + q(3, 'Water droplets formed on the outside of a cold can. Explain how the droplets were formed.', 120)] },
  chinese: { level: 'P5', subject: 'chinese', pages: [`<div style='${cn}'><h2>五年级华文练习</h2>` + q('第1题', '小明每天早上都________去跑步。（坚持 / 坚决 / 坚强）', 100) + q('第2题', '用“虽然……但是……”造句。', 100) + q('第3题', '读短文，回答问题：小红为什么没有去学校？', 60) + '</div>'] },
};
export async function paper(lab, kid, name, extra = {}) { const P = PAPERS[name]; return lab.worksheet(kid, { name: 'Paper ' + name, level: P.level, subject: P.subject, pdf: await lab.pdf(P.pages.slice()), pageCount: P.pages.length, ...extra }); }
export async function lesson(lab, name, { extra, ...opts } = {}) { const kid = await lab.student({ level: PAPERS[name].level }); return begin(lab, { user: kid, id: await paper(lab, kid, name), extra, ...opts }); }
/* Three hints prepared for every question; a fresh look answers with `fresh(request)`. Nothing prepared fits a free question. */
export function prepared(lab, fresh) {
  const old = lab.ai.responses, pack = ls => JSON.stringify({ questions: ls.map(l => ({ label: String(l), summary: 'Question ' + l, responses: ['nudge', 'concepts', 'method'].map((level, i) => ({ level, kind: 'hint', text: 'Question ' + l + ', step ' + (i + 1) + ' of the prepared hints for you to try now.', when: 'Working on question ' + l })) })) });
  lab.ai.responses = b => b.text?.format?.name === 'teaching_pack' ? pack(b.input[0].content[0].text.includes('"page":1') ? [1, 2, 3, 4] : [5, 6, 7, 8]) : b.text?.format ? old(b) : fresh(JSON.parse(b.input[0].content[0].text));
  lab.ai.decide = x => x.choices.find(c => c.value === 'FRESH')?.value || x.choices[0].value;
}
export const ready = (lab, page) => lab.until(page, () => /Hints are ready/.test(document.getElementById('livePreparation').textContent), null, 15000);
// What the teaching AI was given for the last spoken question.
export const given = lab => JSON.parse(lab.ai.log.filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1).body.input[0].content[0].text);
// Question 2 near the top of what the child sees, where they put the question they are reading.
export const reading = (page, share = 0.27, gap = 60) => page.evaluate(([f, g]) => { const s = pages[0].svg.getBoundingClientRect(), a = document.getElementById('viewerArea'); a.scrollTop += s.top + s.height * f - a.getBoundingClientRect().top - g; }, [share, gap]);
// Is the highlighted line on the screen, with nothing over it?
export const seen = page => page.evaluate(() => { const g = document.querySelector('g[data-focus] rect'); if (!g) return { ok: false, why: 'nothing is highlighted' }; const r = g.getBoundingClientRect(), v = document.getElementById('viewerArea'), a = v.getBoundingClientRect(); let on = 0; for (let i = 1; i < 10; i++) { const y = (r.top + r.bottom) / 2, h = document.elementFromPoint(r.left + r.width * i / 10, y); if (y >= a.top && h && v.contains(h)) on++; } return { ok: on >= 6, line: [Math.round(r.top), Math.round(r.bottom)], page: Math.round(a.top) }; });
