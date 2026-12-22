// Shared by qa/regress/help-*.mjs: opening worksheets, asking for a hint, and holding an AI reply in the air.
export const KEY = { pages: [], rows: [], path: '', name: '', scanned: true, shared: false, scanVersion: 2, scanCursor: 0, scanFound: [], scanPending: false, scanHoldFrom: 1, manualShown: [] };
let pdf;
export async function setup(lab, { sheets = [{}], size = 'ipadWide', open = true, level = 'P5' } = {}) {
  pdf = pdf || await lab.pdf(2);
  const kid = await lab.student({ level }), ids = [];
  for (const s of sheets) ids.push(await lab.worksheet(kid, { pdf, pageCount: 2, ...s, body: { annotations: [], hints: [], marking: { items: [], runAt: null, unread: [] }, chat: [], key: KEY, ...s.body } }));
  const page = await lab.page({ user: kid, size });
  await lab.until(page, n => worksheets.length >= n, ids.length);
  if (open) await lab.openWs(page, ids[0]);
  return { kid, ids, page };
}
export const tab = (page, name) => page.click('.bTab[data-bpane="' + name + '"]');
export async function tapPaper(lab, page, n, x, y) {
  const b = await page.evaluate(([i, yy]) => { const a = document.getElementById('viewerArea'), r0 = pages[i - 1].svg.getBoundingClientRect(), v = a.getBoundingClientRect(); a.scrollTop += r0.top + yy * r0.height / pages[i - 1].baseH - v.top - v.height / 3; const r = pages[i - 1].svg.getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / pages[i - 1].baseW }; }, [n, y]);
  await page.mouse.click(b.x + x * b.k, b.y + y * b.k);
}
export async function askHint(lab, page, n = 1, x = 200, y = 110) {
  await page.evaluate(() => { if (document.getElementById('buddy').classList.contains('closed')) document.getElementById('buddyFab').click(); });
  await tab(page, 'hints'); await page.click('#buddyFoot .btnPrimary'); await tapPaper(lab, page, n, x, y);
}
export const hintDone = (lab, page, n = 1) => lab.until(page, k => hints.length >= k && hints.every(h => !h.working), n);
export const sys = b => String(b.messages[0].content);
export const HINT = s => s.includes('who is stuck on ONE'), CHAT = s => s.startsWith('You are Chung GPT, a friendly'), WORK = s => s.includes('typed ONE line of their own working'), MODEL = s => s.includes('Draw the BAR MODEL');
// Calls that match wait until free(); free(new Error) makes them fail.
export function gate(lab, match) {
  const real = lab.ai.chat, g = { waiting: 0, on: true }; let go; const p = new Promise(r => { go = r; });
  g.free = v => { g.on = false; go(v); };
  g.held = async () => { for (let i = 0; i < 100 && !g.waiting; i++) await lab.wait(80); return g.waiting > 0; };
  lab.ai.chat = async (b, e) => { if (g.on && match(sys(b))) { g.waiting++; const v = await p; if (v instanceof Error) throw v; } return real(b, e); };
  return g;
}
export const down = lab => { lab.ai.chat = () => { throw lab.ai.fail(429, { error: { code: 'insufficient_quota' } }); }; lab.ai.gemini = () => { throw lab.ai.fail(429, {}); }; };
export const toastText = page => page.evaluate(() => { const t = document.getElementById('toast'); return t.classList.contains('show') ? t.textContent : ''; });
export const clean = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
