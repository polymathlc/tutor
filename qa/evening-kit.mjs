/* Shared by qa/scenarios/evening-*.mjs. */
import { open, said, card, tap, reach } from './help-teacher.mjs';
export { open, said, card, tap, reach };
/* Page `last` is the key, and every answer read off it is a word no question holds. */
export function secretKey(lab, last) {
  const chat = lab.ai.chat; lab.ai.keyPage = n => ({ kind: n === last ? 'key' : 'question', confidence: 0.98 });
  lab.ai.chat = async (body, engine) => { const sys = String(body.messages.find(m => m.role === 'system')?.content || ''); if (sys.includes('transcribing the ANSWER KEY')) return JSON.stringify({ rows: Array.from({ length: 12 }, (_, i) => ({ number: String(i + 1), answer: 'SECRETKEY' + (i + 1), working: 'SECRETWORK', marks: '2' })) }); return chat(body, engine); };
}
/* What a pupil could read on the screen now that they should not. */
export const leak = P => P.evaluate(() => { const bad = []; const t = document.body.innerText; for (const w of ['SECRETKEY', 'SECRETWORK', 'Answer Key', 'People', 'chungzhikai', 'Zhi Kai']) if (t.includes(w)) bad.push(w); for (const p of (typeof pages === 'undefined' ? [] : pages)) if (wsKey.pages.includes(p.num) && getComputedStyle(p.wrap).display !== 'none') bad.push('key page ' + p.num); return bad; });
export const noLeak = async (lab, when, ...ps) => { for (const [i, P] of ps.entries()) { const l = await leak(P); lab.ok('nothing private on pupil ' + (i + 1) + '’s screen ' + when, !l.length, l); } };
export const visBtns = p => p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.checkVisibility()).map(b => (b.id || '') + ':' + b.innerText.trim().slice(0, 30)).join(' | '));
