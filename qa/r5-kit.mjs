/* Round 5: a Sec 1 pupil's laptop and phone. Not a scenario file. Made-up people only. */
import { marks as fake } from './help-marking.mjs';
export const LAPTOP = [1366, 650], PHONE = [390, 664];          // what is left of the screen under a browser's own bars
export const KID = 'Aiden Koh';
const Q = [['Simplify 3a + 5b − a + 2b.', '2a + 7b'], ['Expand 4(2x − 3).', '8x − 12'], ['Solve 5x − 7 = 18.', 'x = 5'], ['Find the value of 2p² when p = −3.', '18'], ['Factorise 6xy + 9x.', '3x(2y + 3)'], ['Solve 3(x + 2) = 21.', 'x = 5'], ['Express 0.45 as a fraction in its simplest form.', '9/20'], ['The perimeter of a square is (12y + 8) cm. Find the length of one side.', '(3y + 2) cm'], ['Evaluate −8 + 3 × (−2).', '−14'], ['Solve x/4 = 9.', 'x = 36'], ['Subtract 2a − 5 from 7a + 1.', '5a + 6'], ['A pen costs $k. Write an expression for the cost of 12 pens.', '$12k']];
export const QS = Q;
export const paperPdf = (lab, title = 'Secondary 1 Mathematics: Algebra', n = 3) => lab.pdf(Array.from({ length: n }, (_, p) => '<h2>' + title + ' &nbsp; page ' + (p + 1) + '</h2>' + [0, 1, 2, 3].map(i => `<p style="margin:18px 0 130px"><b>${p * 4 + i + 1}.</b> ${Q[(p * 4 + i) % 12][0]} <span style="float:right">[2]</span></p>`).join('')));
/* What the AI says, at the pace it says it. wrong: question numbers answered wrongly; blank: not answered. */
export function people(lab, { wrong = [3, 6], blank = [], hintMs = 3000, markMs = 6000, chatMs = 3000 } = {}) {
  lab.marked = { wrong, blank };
  const row = (p, i) => { const n = (p - 1) * 4 + i, [q, a] = Q[(n - 1) % 12], w = lab.marked.wrong.includes(n), b = lab.marked.blank.includes(n);
    return { continuation: false, number: String(n), page: 1, type: 'open', question: q, options: [], option: '', answer: a, explanation: 'Work it through one step at a time: the answer is ' + a + '.', studentAnswer: b ? '' : w ? 'x = 4' : a, verdict: b ? '' : w ? 'wrong' : 'correct', marks: (b || w ? 0 : 2) + '/2', at: [70 + i * 150, 420], feedback: b ? '' : w ? 'Check the sign when you move a number to the other side.' : 'Well done.', tag: w ? 'calculation' : '', tagWhy: '', keyed: false, topic: n % 2 ? 'Algebraic expressions' : 'Linear equations', lo: '', objective: 'Work with algebra' }; };
  const inner = lab.ai.chat;
  fake(lab, async p => { await lab.wait(markMs); return JSON.stringify({ questions: [1, 2, 3, 4].map(i => row(p, i)) }); });
  const next = lab.ai.chat;
  lab.ai.chat = async (b, e) => { const s = String(b.messages.find(m => m.role === 'system')?.content || ''), u = JSON.stringify(b.messages.at(-1).content);
    if (s.includes('who is stuck on ONE')) { await lab.wait(hintMs); return JSON.stringify({ question: Q[2][0], number: '3', rungs: [['nudge', 'What could you do to both sides to get rid of the 7?'], ['concepts', 'An equation stays true when the same thing is done to both sides.'], ['method', 'Add 7 to both sides, then divide both sides by 5.'], ['answer', 'x = 5']].map(([key, text]) => ({ key, text, keywords: [] })), point: [], work: null }); }
    if (s.includes('marking one question a student has come back to')) { await lab.wait(3000); return JSON.stringify({ verdict: 'correct', feedback: 'Yes, that is right now.' }); }
    if (/picture is page \d+/.test(u)) return next(b, e);
    if (!b.response_format && s.startsWith('You are Chung GPT')) { await lab.wait(chatMs); return 'Think about what the 7 is doing to 5x. What is the opposite of taking away 7?'; }
    await lab.wait(1500); return inner(b, e); };
  lab.ai.keyPage = () => ({ kind: 'question', confidence: 0.98 });
  lab.ai.paper = { subject: 'math', level: 'S1', title: 'Sec 1 Algebra', school: '', exam: false, topic: 'Algebra', keyPages: [] };
}
export const spy = page => page.addInitScript(() => { window.__said = []; const go = () => { if (typeof toast !== 'function') return setTimeout(go, 30); const t0 = toast; window.toast = toast = (m, n) => { window.__said.push(String(m)); return t0(m, n); }; }; setTimeout(go, 0); addEventListener('load', go, { once: true }); });
export const spyNow = page => page.evaluate(() => { window.__said = window.__said || []; const t0 = toast; toast = (m, n) => { window.__said.push(String(m)); return t0(m, n); }; });
export const said = page => page.evaluate(() => { const s = window.__said || []; window.__said = []; return s; }).catch(() => []);
export const home = (lab, page) => lab.until(page, () => currentUser && worksheetsLoaded && assignmentsLoaded && view === 'home', null, 25000).then(() => lab.wait(500));
export const see = async (lab, page, name) => { lab.note(name, 'said:', await said(page)); await lab.shot(page, name); };
export const setPaper = async (lab, id, name, { level = 'S1', subject = 'math', pdf, pages = 3, ...more } = {}) => { const p = 'tutor-worksheets/' + id + '.pdf'; await lab.bucket.file(p).save(pdf || await paperPdf(lab, name, pages), { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } }); await lab.db.collection('tutorAssignments').doc(id).set({ name, level, subject, active: true, setBy: 'Mr Chung', storagePath: p, keyPages: [], keyRows: [], keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: pages, createdAt: lab.Timestamp.now(), ...more }); };
export const pt = (page, n, x, y) => page.evaluate(([i, a, b]) => { const A = document.getElementById('viewerArea'), v = A.getBoundingClientRect(); let r = pages[i - 1].svg.getBoundingClientRect(); const k = r.width / pages[i - 1].baseW, Y = r.top + b * k; if (Y < v.top + 60 || Y > v.bottom - 60) { A.scrollTop += Y - v.top - v.height / 2; r = pages[i - 1].svg.getBoundingClientRect(); } return [r.left + a * k, r.top + b * k]; }, [n, x, y]);
export const ended = (lab, page, ms = 60000) => lab.until(page, () => !marking.running && !(typeof _markFiling === 'number' ? _markFiling === wsEpoch : _markFiling), null, ms);
export const texts = page => page.evaluate(() => annotations.filter(a => a.type === 'text').map(a => a.text));
export const calm = (lab, page, ms = 20000) => lab.until(page, () => !dirty && !savingNow, null, ms);
export const noErrors = (lab, page, who = '') => lab.ok('no script errors ' + who, !page.errors.filter(e => !/ResizeObserver/.test(e)).length, page.errors);
