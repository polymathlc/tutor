/* Round 8, two weeks at school: days one after the other, some pupils in the new look. Not a scenario file. */
import { K, first, tally, words, markIt, marked, people, rows, step, open, on, doc, sets, cards, errs, reach, tap, log, logText } from './r7c-kit.mjs';
import { ai7, watch } from './r7-kit.mjs';
import { row } from './help-marking.mjs';
import { book } from './practice-help.mjs';
/* name, level, subject, device, engine, new look */
export const SIX = [['Aisha Rahman', 'P5', 'both', 'ipad', 'webkit', false], ['Bryan Koh', 'P5', 'both', 'phone', 'chromium', false], ['Caius Tan', 'P5', 'both', 'laptop', 'chromium', true],
  ['Dina Lim', 'P5', 'both', 'ipadWide', 'webkit', true], ['Gopal Nair', 'P6', 'math', 'phone', 'chromium', true], ['Hui Min Lee', 'P6', 'math', 'ipad', 'chromium', false]];
const spy = () => { try { const md = navigator.mediaDevices, g = md.getUserMedia.bind(md); window.__streams = []; md.getUserMedia = async c => { const s = await g(c); window.__streams.push(s); return s; }; } catch { /* none */ } };
export const HOUR = 3600e3, DAY = 86400e3;
/* The whole device lives `off` ms from now. */
export const clockOf = off => `(() => { const off = ${off}, R = Date; if (!off) return; class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } } window.Date = D; })();`;
/* A sharper watch than r7's: answers beside “Try again” and answers of blanks, in the new look too. */
const more = () => { const once = {}, say = s => { if (!once[s.slice(0, 60)]) { once[s.slice(0, 60)] = 1; (window.__leaks = window.__leaks || []).push(s); } };
  setInterval(() => { try { if (typeof view === 'undefined' || view !== 'ws') return; const full = wsMeta.guidance === 'answer'; if (full) return; for (const n of document.querySelectorAll('.cmNote')) if (!n.hidden && n.dataset.result !== 'correct' && n.checkVisibility() && /ANS\d/.test(n.innerText)) say('mark-as-I-go note: ' + n.innerText.replace(/\s+/g, ' ').slice(0, 160) + ' [' + wsMeta.guidance + ']'); for (const c of document.querySelectorAll('.hintCard')) if (/ANS\d/.test(c.innerText)) say('hint card: ' + c.innerText.slice(0, 120)); } catch { /* loading */ } }, 200); };
export const initOf = (off, pupil) => clockOf(off) + (pupil ? '(' + watch + ')();(' + more + ')();' : '') + '(' + spy + ')();';
export async function devices(lab, kids, who, off, sizes) {
  const Ps = []; for (const [i, w] of who.entries()) Ps.push((async () => { lab.release = w[5] ? 'published' : 'classic'; const p = open(lab, kids[i], { size: sizes?.[i] || w[3], engine: w[4], init: initOf(off, true) }); return p; })());
  const out = await Promise.all(Ps); lab.release = 'classic'; for (const [i, p] of out.entries()) { p.who = who[i]; p.kid = kids[i]; } return out;
}
export const teacher = (lab, size, off) => { lab.release = 'classic'; return open(lab, lab.TEACHER, { size, init: initOf(off, false) }); };
/* One step of the story: when it cannot be done, that is written down with a picture, and the day goes on. */
export const go = async (lab, name, page, fn) => { try { return await fn(); } catch (e) { lab.ok('STEP ' + name, false, e.message.split('\n').slice(0, 3).join(' / ')); if (page) { lab.note('said', await page.evaluate(() => window.__said).catch(() => '?')); await lab.shot(page, 'stuck-' + name.replace(/\W+/g, '-').slice(0, 30)); await page.keyboard.press('Escape').catch(() => {}); } return null; } };
export const calm = (lab, P, ms = 60000) => lab.until(P, () => !marking.running && !_markFiling && !dirty && !savingNow, null, ms);
export const enter = async (lab, P, name) => { await reach(lab, P, name); await lab.wait(700); await tap(P, name, /Start it|Open|Carry on/); await lab.wsReady(P, 40000); };
export const leavePaper = async (lab, P) => { if (await P.evaluate(() => view === 'ws')) { await P.click('#backBtn', { timeout: 6000 }); await lab.until(P, () => view === 'home', null, 15000); } };
export const inkOf = P => P.evaluate(() => annotations.length);
/* What the papers, the books, his table and his lists say of each child: all must be the same. */
export async function agree(lab, T, kids, who, tag, shot, o = {}) {
  await people(lab, T); await lab.wait(500); const R = await rows(T); if (shot) await lab.shot(T, shot);
  for (const [i, k] of kids.entries()) {
    const ws = (await lab.db.collection('tutorWorksheets').where('ownerUid', '==', k.uid).get()).docs, it = []; for (const d of ws) { const b = (await lab.saved(d.id)).body; if (b?.marking) it.push(...b.marking.items); }
    const by = v => it.filter(x => x.marked && x.verdict === v).length, n = by('correct') + by('partial') + by('wrong'), pc = n ? Math.round((by('correct') + by('partial') / 2) / n * 100) : null, r = R.find(x => x.startsWith(who[i][0])) || '';
    const u = await doc(lab, 'studentProfiles', k.uid), b = await book(lab, k.uid);
    if (!o.again) lab.ok(tag + ': his table is ' + first(who[i][0]) + '’s papers', !n || (r.includes('| ' + it.length + ' |') && r.includes(pc + '%')), { r, all: it.length, pc, usage: u.tutorUsage });
    const f = (l, g) => l.map(g).sort().join(); lab.ok(tag + ': his list is ' + first(who[i][0]) + '’s book', f(u.tutorMistakes || [], m => m.id + !!m.done) === f(b, m => m.id + !!m.cleared) && (u.tutorMistakeCount || 0) === b.length, [(u.tutorMistakes || []).length, b.length, (u.tutorMistakes || []).filter(m => m.done).length, b.filter(m => m.cleared).length]);
  }
  return R;
}
/* The class’s record against the paper on the screen. */
export async function follows(lab, P, tag) {
  const x = await P.evaluate(() => ({ view, aid: wsMeta.assignmentId, name: docName, level: wsMeta.guidance, keys: wsKey.pages.slice().sort((a, b) => a - b).join(), vids: wsVideos.length })); if (x.view !== 'ws') return; const a = await doc(lab, 'tutorAssignments', x.aid) || {};
  lab.ok(tag + ' ' + first(P.who[0]) + ': the open paper is the class’s', a.name === x.name && a.guidance === x.level && (a.keyPages || []).join() === x.keys && (a.videos || []).length === x.vids, { x, a: [a.name, a.guidance, a.keyPages, (a.videos || []).length] });
}
/* ai7 with one question left blank on the second page asked for. */
export function ai8(lab, o) { ai7(lab, o); const chat = lab.ai.chat; lab.ai.chat = async (b, e) => { const out = await chat(b, e); try { const j = JSON.parse(out); if (j.questions && j.questions.length === 4) { const pg = Number(/picture is page (\d+)/.exec(JSON.stringify(b.messages))?.[1]); if (pg && lab.blankOn !== false && (pg === 2 || pg === 5)) { j.questions[3] = row(pg, 4, { ...j.questions[3], studentAnswer: '', verdict: '', marks: '0/2', feedback: '' }); return JSON.stringify(j); } } } catch { /* words */ } return out; }; }
export const micOff = async (lab, tag, ...ps) => { for (const p of ps) if (p && !p.isClosed()) lab.ok(tag + ': no microphone or camera is left on', await p.evaluate(() => (window.__streams || []).every(s => s.getTracks().every(t => t.readyState !== 'live'))), p.who ? p.who[0] : 'Mr Chung'); };
