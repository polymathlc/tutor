/* Shared by qa/scenarios/teach-*.mjs: a week of papers. Not a scenario file. */
import { open, said, mine, card, tap, set, reach } from './help-teacher.mjs';
import { on } from './saving-help.mjs';
export { open, said, mine, card, tap, set, reach, on };
export const doc = async (lab, c, id) => (await lab.db.collection(c).doc(id).get()).data();
export const sets = async lab => (await lab.db.collection('tutorAssignments').get()).docs.map(d => ({ id: d.id, ...d.data() })).filter(a => a.active);
export const own = async lab => (await lab.db.collection('tutorWorksheets').where('ownerUid', '==', lab.TEACHER.uid).get()).docs.map(d => ({ id: d.id, ...d.data() }));
/* code: [pages of questions, pages of key, what the AI says of it]. The number of pages is what tells one paper from another to the stand-in AI. */
export const PAPERS = {
  M5A: [3, 1, { subject: 'math', level: 'P5', title: 'P5 Maths WA1 Whole Numbers', topic: 'Whole Numbers' }],
  M5B: [3, 0, { subject: 'math', level: 'P5', title: 'P5 Maths Fractions Drill', topic: 'Fractions' }],
  M6: [5, 1, { subject: 'math', level: 'P6', title: 'P6 Maths Ratio Revision', topic: 'Ratio' }],
  M4: [7, 1, { subject: 'math', level: 'P4', title: 'P4 Maths Area and Perimeter', topic: 'Area' }],
  S5: [8, 2, { subject: 'science', level: 'P5', title: 'P5 Science Water Cycle', topic: 'Cycles' }],
  S6: [2, 0, { subject: 'science', level: 'P6', title: 'P6 Science Energy', topic: 'Energy' }],
  E4: [1, 0, { subject: 'english', level: 'P4', title: 'P4 English Grammar Cloze', topic: 'Grammar' }],
  C4: [4, 1, { subject: 'chinese', level: 'P4', title: '四年级华文 阅读理解（一）', topic: '阅读理解' }],
  E6: [9, 0, { subject: 'english', level: 'P6', title: 'P6 English Synthesis', topic: 'Synthesis' }],
  S5B: [10, 1, { subject: 'science', level: 'P5', title: 'P5 Science Heat Practice', topic: 'Heat' }] };
const q = (code, p, n) => /^C/.test(code) ? `<p style="margin:18px 0 100px"><b>${p * 3 + n})</b> 阅读短文，回答问题。小明为什么很高兴？ <span style="float:right">(2)</span></p>` : `<p style="margin:18px 0 100px"><b>${p * 3 + n})</b> ${p * 3 + n + 2} equal groups contain ${(p * 3 + n + 2) * 24} beads. How many beads are in each group? <span style="float:right">(2)</span></p>`;
export async function pdfOf(lab, code) {
  const [n, k] = PAPERS[code], font = /^C/.test(code) ? 'font-family:"Noto Sans CJK SC","Noto Sans SC",sans-serif' : '';
  return lab.pdf([...Array.from({ length: n }, (_, p) => `<div style='${font}'><h2>PAPER ${code} page ${p + 1}</h2>${[1, 2, 3].map(i => q(code, p, i)).join('')}</div>`), ...Array.from({ length: k }, (_, p) => `<h2>Answer Key ${code} ${p + 1}</h2>` + Array.from({ length: 12 }, (_, i) => `<p>${i + 1}) 24 beads</p>`).join(''))]);
}
export const file = (name, buffer) => ({ name, mimeType: 'application/pdf', buffer });
/* The stand-in AI knows a paper by its number of pages. fail(n) may throw. */
export function ai(lab, { ms = 400, fail } = {}) {
  lab.ai.times.chatFirst = ms; lab.aiBad = fail || null; let turn = 0;
  const by = n => Object.values(PAPERS).find(p => p[0] + p[1] === n), chat = lab.ai.chat, gem = lab.ai.gemini;
  const reply = (sys, said) => {
    const whole = Number(/ of an? (\d+)-page paper/.exec(said)?.[1]), m = /original page (\d+) of (\d+)/.exec(said);
    if (whole) { const p = by(whole); if (!p) return null; return JSON.stringify({ school: '', exam: false, ...p[2], keyPages: Array.from({ length: p[1] }, (_, i) => p[0] + i + 1) }); }
    if (m) { const p = by(Number(m[2])); return JSON.stringify({ kind: p && Number(m[1]) > p[0] ? 'key' : 'question', confidence: 0.98 }); }
    return null;
  };
  lab.ai.chat = async (body, engine) => { turn++; if (lab.aiBad) { const w = await lab.aiBad(turn, engine); if (w) throw lab.ai.fail(w, {}); } const sys = String(body.messages.find(m => m.role === 'system')?.content || ''), u = body.messages.find(m => m.role === 'user')?.content, t = typeof u === 'string' ? u : (u || []).map(x => x.text || '').join('\n'); return reply(sys, t) ?? chat(body, engine); };
  lab.ai.gemini = async req => { turn++; if (lab.aiBad) { const w = await lab.aiBad(turn, 'gemini'); if (w) throw lab.ai.fail(w, {}); } return reply('', req.text) ?? gem(req); };
}
export async function pick(T, files, { key, name, level, subject, shelf, push, drop } = {}) {
  await T.click('#uploadBtn'); await T.locator('#uploadModal.open').waitFor();
  if (name) await T.fill('#upName', name); if (level) await T.selectOption('#upLevel', level); if (subject) await T.selectOption('#upSubject', subject); if (shelf) await T.selectOption('#upShelf', await T.evaluate(n => [...document.querySelectorAll('#upShelf option')].find(o => o.textContent.includes(n)).value, shelf));
  if (push !== undefined) await T.setChecked('#upPush', push);
  if (key) { const [k] = await Promise.all([T.waitForEvent('filechooser'), T.click('#upKeyBtn')]); await k.setFiles(key); }
  const [ch] = await Promise.all([T.waitForEvent('filechooser'), T.click('#upGo')]); await ch.setFiles(files);
}
/* Every card on this screen, in the words that are on it. */
export const cards = p => p.evaluate(() => { const out = {}; for (const c of document.querySelectorAll('#wsList .wsCard')) { const sh = c.closest('.shelf'), head = sh && (sh.querySelector('.shelfHead h3, .shelfTitle, .shelfHead') || {}).textContent || ''; if (/Recently/.test(head)) continue; const chips = [...c.querySelectorAll('.wsMeta > *')].map(x => x.textContent.trim()); out[c.querySelector('h3').textContent] = { shelf: head.replace(/\s+/g, ' ').trim().slice(0, 60), chips, foot: [...c.querySelectorAll('.wsCardFoot button')].map(b => b.textContent.trim()), pages: (c.querySelector('.hint') || {}).textContent }; } return out; });
export const show = (lab, title, o) => { lab.note(title); for (const [n, c] of Object.entries(o)) console.log('        ' + n + ' | ' + c.shelf + ' | ' + c.chips.join(' ; ') + ' | ' + (c.pages || '') + ' | ' + c.foot.join(', ')); };
/* What a pupil has in the open paper. */
export const inside = P => P.evaluate(async () => ({ name: docName, title: (document.getElementById('wsTitle') || document.querySelector('.wsTitle') || {}).textContent, pages: studentPages().map(p => p.num).join(), seen: pages.filter(p => getComputedStyle(p.wrap).display !== 'none').map(p => p.num).join(), code: (/PAPER (\w+)/.exec(await pageText(pages[0])) || [])[1], level: wsMeta.guidance, locked: wsMeta.guidanceLocked, rows: wsKey.rows.length, pending: wsKey.scanPending, videos: (typeof wsVideos !== 'undefined' ? wsVideos : []).length }));
export const errs = (lab, ...ps) => { const e = ps.flatMap(p => p.errors).filter(m => !/access control checks|ResizeObserver loop/.test(m)); lab.ok('no script errors', !e.length, e); };
export const shelf = async (T, name, level, subject) => { await T.locator('#shelfBar button', { hasText: 'New shelf' }).click(); await T.fill('#shelfNameInput', name); if (level !== undefined) await T.selectOption('#shelfNameLevel', level); if (subject !== undefined) await T.selectOption('#shelfNameSubject', subject); await T.click('#shelfNameGo'); };
export const rename = async (T, was, now, { level, subject } = {}) => { await tap(T, was, 'Rename'); await T.fill('#wsNameInput', now || was); if (level) await T.selectOption('#wsNameLevel', level); if (subject) await T.selectOption('#wsNameSubject', subject); await T.click('#wsNameGo'); };
export const level = async (T, name, i, open) => { await tap(T, name, /Level for the class|Set for my students/); await T.locator('#pushModal.open').waitFor(); await T.locator('#pushGradeGrid button').nth(i).click(); await T.click(open ? '#pushLockOff' : '#pushLockOn'); await T.click('#pushGo'); };
export const off = async (T, name) => { await tap(T, name, 'take it off'); await T.locator('#delYes:enabled').click(); };
export const toShelf = async (T, name, sh) => { await tap(T, name, '🗂 Shelf'); await T.locator('#shelfPickList button', { hasText: sh }).first().click(); };
