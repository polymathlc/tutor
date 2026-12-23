/* Shared by the marking scenarios in qa/regress (and qa/scenarios while a fault is being chased). */
export const KEY = { pages: [], rows: [], path: '', name: '', scanned: true, shared: false, scanVersion: 2, scanCursor: 0, scanFound: [], scanPending: false, scanHoldFrom: 1, manualShown: [] };
export const ink = (n, y = 200) => ({ id: 'ink' + n + y, page: n, type: 'pen', color: '#0d47a1', width: 3, points: [{ x: 80, y }, { x: 200, y: y + 8 }, { x: 320, y: y + 2 }] });
export const row = (page, q, extra = {}) => ({ continuation: false, number: String((page - 1) * 4 + q), page: 1, type: 'open', question: 'Question ' + ((page - 1) * 4 + q) + ' of the paper asks for the beads in each group.', options: [], option: '', answer: '24 beads', explanation: '72 divided by 3 is 24.', studentAnswer: '72 / 3 = 23', verdict: q % 3 ? 'correct' : 'wrong', marks: (q % 3 ? 2 : 0) + '/2', at: [120 + q * 180, 500], feedback: 'Look again at the last line.', tag: '', tagWhy: '', keyed: false, topic: 'Division', lo: '', objective: 'Divide a total into equal groups', ...extra });
export const blank = (page, q) => row(page, q, { studentAnswer: '', verdict: '', feedback: '', marks: '0/2' });
export const four = p => JSON.stringify({ questions: [1, 2, 3, 4].map(q => row(p, q)) });
const pageOf = body => { const u = body.messages?.find(m => m.role === 'user')?.content; const s = body.text || (typeof u === 'string' ? u : (u || []).map(x => x.text || '').join('\n')); return Number(/picture is page (\d+)/.exec(s)?.[1] || 0); };
/* What the AI says about page p: fn(page, engine) → the reply. lab.asked keeps what was asked. */
export function marks(lab, fn = four) {
  const chat = lab.ai.chat, gem = lab.ai.gemini; lab.asked = [];
  lab.ai.chat = async (body, engine) => { const p = pageOf(body); if (!p) return chat(body, engine); lab.asked.push({ p, engine, stream: !!body.stream }); return fn(p, engine); };
  lab.ai.gemini = async req => { const p = pageOf(req); if (!p) return gem(req); lab.asked.push({ p, engine: 'gemini' }); return fn(p, 'gemini'); };
}
/* A door the scenario opens itself, instead of a guess at how long something takes. */
export const door = () => { let open; const shut = new Promise(r => { open = r; }); shut.open = open; return shut; };
export const paper = (lab, kid, { pages = 3, name = 'Division practice', id, body = {} } = {}) => lab.worksheet(kid, { ...(id ? { id } : {}), name, pageCount: pages, body: { annotations: Array.from({ length: pages }, (_, i) => ink(i + 1)), hints: [], chat: [], marking: { items: [] }, key: KEY, ...body } });
export async function start(lab, o = {}) {
  const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }), id = await paper(lab, kid, o), page = await lab.page({ user: kid, ...(o.page || {}) });
  await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking'));
  return { kid, id, page };
}
export const press = page => page.click('#buddyFoot .footRow .btnPrimary');
export const choose = async (page, words) => { await press(page); await page.click('.markChoiceBtn:has-text("' + words + '")'); };
// (↻ and ✅ Mark remaining look at the other devices first, for a moment: that is part of it.)
export const ended = (lab, page, ms = 60000) => lab.until(page, () => !marking.running && !_markLooking && !(typeof _markFiling === 'number' ? _markFiling === wsEpoch : _markFiling), null, ms);
export const said = page => page.evaluate(() => marking.items.map(i => i.number + ':' + (i.marked ? i.verdict : 'blank')).join(' '));
export const until = async (fn, ms = 12000) => { for (const end = Date.now() + ms; Date.now() < end;) { const v = await fn(); if (v) return v; await new Promise(r => setTimeout(r, 200)); } return false; };
