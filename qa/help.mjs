// Shared by the marking scenarios.
export const KEY = { pages: [], rows: [], path: '', name: '', scanned: true, shared: false, scanVersion: 2, scanCursor: 0, scanFound: [], scanPending: false, scanHoldFrom: 1, manualShown: [] };
export const ink = (n, page = n, y = 200) => ({ id: 'ink' + n, page, type: 'pen', color: '#0d47a1', width: 3, points: [{ x: 80, y }, { x: 200, y: y + 8 }, { x: 320, y: y + 2 }] });
export const row = (page, q, extra = {}) => ({ continuation: false, number: String((page - 1) * 4 + q), page: 1, type: 'open', question: 'Question ' + ((page - 1) * 4 + q) + ' of the paper asks for the beads in each group.', options: [], option: '', answer: '24 beads', explanation: '72 divided by 3 is 24.', studentAnswer: '72 / 3 = 23', verdict: q % 3 ? 'correct' : 'wrong', marks: (q % 3 ? 2 : 0) + '/2', at: [120 + q * 180, 500], feedback: 'Look again at the last line.', tag: '', tagWhy: '', keyed: false, topic: 'Division', lo: '', objective: 'Divide a total into equal groups', ...extra });
export const pageOf = body => { const u = body.messages?.find(m => m.role === 'user')?.content; const s = body.text || (typeof u === 'string' ? u : (u || []).map(x => x.text || '').join('\n')); return Number(/picture is page (\d+)/.exec(s)?.[1] || 0); };
// Marking replies by page: fn(page, engine, body) → string (or undefined for the lab's own)
export function marks(lab, fn) {
  const chat = lab.ai.chat, gem = lab.ai.gemini;
  lab.asked = [];
  lab.ai.chat = async (body, engine) => { const p = pageOf(body); if (p) { lab.asked.push({ p, engine, stream: !!body.stream, at: Date.now() }); const r = await fn(p, engine, body); if (r !== undefined) return r; } return chat(body, engine); };
  lab.ai.gemini = async req => { const p = pageOf(req); if (p) { lab.asked.push({ p, engine: 'gemini', at: Date.now() }); const r = await fn(p, 'gemini', req); if (r !== undefined) return r; return JSON.stringify({ questions: [1, 2, 3, 4].map(q => row(p, q)) }); } return gem(req); };
}
export const four = p => JSON.stringify({ questions: [1, 2, 3, 4].map(q => row(p, q)) });
export async function open(lab, { pages = 3, body = {}, size = 'ipadWide', name = 'Division practice', kid, page, engine, inkOn, extra, guidance, subject = 'math', level = 'P5', pdf } = {}) {
  kid = kid || await lab.student({ name: 'Caius Tan', level, subject: 'both' });
  const id = await lab.worksheet(kid, { name, pageCount: pages, subject, level, guidance, pdf, extra, body: { annotations: (inkOn || Array.from({ length: pages }, (_, i) => i + 1)).map(n => ink(n)), hints: [], chat: [], marking: { items: [] }, key: KEY, ...body } });
  if (!page) page = await lab.page({ user: kid, size, ...(engine ? { engine } : {}) });
  else await page.evaluate(() => loadWorksheets());
  await lab.openWs(page, id);
  await page.evaluate(() => openBuddy('marking')); await lab.wait(250);
  return { kid, id, page };
}
export const press = page => page.click('#buddyFoot .footRow .btnPrimary');
export const finished = (lab, page, ms = 60000) => lab.until(page, () => !marking.running && !_markFiling && !!marking.runAt, null, ms);
export const seen = page => page.evaluate(() => ({ running: marking.running, filing: _markFiling, runAt: !!marking.runAt, unread: marking.unread || [], bar: document.getElementById('markProgress').classList.contains('on'), barText: document.getElementById('markProgText').textContent, items: marking.items.map(i => 'p' + i.page + ' q' + i.number + ' ' + (i.verdict || (i.marked ? 'marked' : 'blank')) + ' ' + i.marks), tally: (document.querySelector('#markSummary .tally') || {}).innerText || '', score: (document.querySelector('#markSummary .scoreLine') || {}).innerText || '', strip: [...document.querySelectorAll('.markPage')].map(b => b.title), foot: document.getElementById('buddyFoot').innerText, pins: document.querySelectorAll('g[data-mark]').length, mistakes: (window.mistakes || []).length, toast: [...document.querySelectorAll('.toast,#toast')].map(t => t.innerText).join(' | ') }));
export const book = async (lab, kid) => (await lab.db.collection('users').doc(kid.uid).collection('mistakes').get()).docs.map(d => d.data());
export const saved = async (lab, id) => { const d = (await lab.db.collection('tutorWorksheets').doc(id).get()).data(); let b = {}; try { b = JSON.parse(d.body); } catch { /* */ } return { score: d.score, attempts: d.attempts, items: (b.marking?.items || []).map(i => 'p' + i.page + ' q' + i.number + ' ' + (i.verdict || 'blank')), runAt: b.marking?.runAt, unread: b.marking?.unread, ink: (b.annotations || []).length }; };
export const clean = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
