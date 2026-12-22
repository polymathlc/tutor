// Shared helpers for the HINT scenarios.
export const KEY = { pages: [], rows: [], path: '', name: '', scanned: true, shared: false, scanVersion: 2, scanCursor: 0, scanFound: [], scanPending: false, scanHoldFrom: 1, manualShown: [] };
export const body = (o = {}) => ({ annotations: [], hints: [], marking: { items: [], runAt: null, unread: [] }, chat: [], key: KEY, ...o });
let pdf;
export async function setup(lab, { sheets = [{}], size = 'ipadWide', open = true, engine = 'webkit', touch, init, permissions, level = 'P5' } = {}) {
  pdf = pdf || await lab.pdf(2);
  const kid = await lab.student({ level });
  const ids = [];
  for (const s of sheets) ids.push(await lab.worksheet(kid, { pdf, pageCount: 2, ...s, body: body(s.body) }));
  const page = await lab.page({ user: kid, size, engine, touch, init, permissions });
  await lab.until(page, n => worksheets.length >= n, ids.length);
  if (open) await lab.openWs(page, ids[0]);
  return { kid, ids, page };
}
export const tab = (page, name) => page.click('.bTab[data-bpane="' + name + '"]');
// Page units -> a real click on the paper.
export async function tapPaper(lab, page, n, x, y) {
  await page.evaluate(([i, yy]) => { const a = document.getElementById('viewerArea'), r = pages[i - 1].svg.getBoundingClientRect(), v = a.getBoundingClientRect(); a.scrollTop += r.top + yy * r.height / pages[i - 1].baseH - v.top - v.height / 3; }, [n, y]);
  await lab.wait(150);
  const b = await page.evaluate(i => { const r = pages[i - 1].svg.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / pages[i - 1].baseW }; }, n);
  await page.mouse.click(b.x + x * b.k, b.y + y * b.k);
}
export async function askHint(lab, page, n = 1, x = 200, y = 110) {
  await page.evaluate(() => { if (document.getElementById('buddy').classList.contains('closed')) document.getElementById('buddyFab').click(); });
  await tab(page, 'hints'); await page.click('#buddyFoot .btnPrimary'); await tapPaper(lab, page, n, x, y);
}
export const hintDone = (lab, page, n = 1, ms = 12000) => lab.until(page, k => hints.length >= k && hints.every(h => !h.working), n, ms);
// A gate on the AI: calls that match wait until free() (optionally failing).
export function gate(lab, match = () => true) {
  const real = lab.ai.chat, g = { waiting: 0, on: true }; let go; const p = new Promise(r => { go = r; });
  g.free = v => { g.on = false; go(v); };
  lab.ai.chat = async (b, e) => { if (g.on && match(String(b.messages[0].content), b)) { g.waiting++; const v = await p; if (v instanceof Error) throw v; if (typeof v === 'string') return v; } return real(b, e); };
  return g;
}
export const waitFor = async (lab, fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await lab.wait(100); } return false; };
export const HINT = s => s.includes('who is stuck on ONE'), CHAT = s => s.startsWith('You are Chung GPT, a friendly'), WORK = s => s.includes('typed ONE line of their own working'), MODEL = s => s.includes('Draw the BAR MODEL'), QUIZ = s => s.includes('ONE short fill-in-the-blank reminder');
export const toastText = page => page.evaluate(() => { const t = document.getElementById('toast'); return t.classList.contains('show') ? t.textContent : ''; });
export const saved = async (lab, id) => { const d = (await lab.db.collection('tutorWorksheets').doc(id).get()).data(); return d && d.body ? JSON.parse(d.body) : null; };
export const clean = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
// The stand-in's working, ending in a "?" as every level below "Full answers" needs.
export const withWork = lab => { if (lab.ai.worked) return; lab.ai.worked = true; const real = lab.ai.chat; lab.ai.chat = async (b, e) => { const r = await real(b, e); if (!HINT(String(b.messages[0].content))) return r; const o = JSON.parse(r); o.work = { at: [300, 560], lines: ['3 groups = 72', '1 group = 72 ÷ 3', '1 group = ?'] }; return JSON.stringify(o); }; };
export const at = (page, sel) => page.evaluate(s => { const n = [...document.querySelectorAll(s)].at(-1); if (!n) return 'missing'; const r = n.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { box: [r.left, r.top, r.right, r.bottom].map(Math.round), free: !!t && (n === t || n.contains(t)), on: t && (t.closest('[id]') || t).id }; }, sel);
export const keyboard = (page, kb) => page.evaluate(k => { const f = new EventTarget(); Object.assign(f, { height: innerHeight - k, width: innerWidth, scale: 1, offsetTop: 0, offsetLeft: 0 }); Object.defineProperty(window, 'visualViewport', { value: f, configurable: true }); appFitSync(); }, kb);
