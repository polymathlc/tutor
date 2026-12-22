import { open, press, finished, seen, book, saved, clean, marks, four, row, KEY, ink } from '../help.mjs';
const quiet = (lab, cut) => { const real = lab.services.studyBuddyAsk.handler; lab.streams = 0; lab.services.studyBuddyAsk.handler = async (req, res) => { const m = /picture is page (\d+)/.exec(req.body?.prompt || ''); if (!m) return real(req, res); lab.streams++; res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Content-Type', 'application/x-ndjson'); res.flushHeaders(); res.write('{"type":"started"}\n'); res.write(JSON.stringify({ type: 'delta', delta: four(+m[1]).slice(0, 1200) }) + '\n'); if (cut) setTimeout(() => res.destroy(), 1200); }; return () => { lab.services.studyBuddyAsk.handler = real; }; };
const engines = page => page.evaluate(() => { const x = window.aiEngines(); return { last: x.last, why: x.why.openai, down: window.aiLeadDown() }; });

export async function safariDeadAir(lab) {
  marks(lab, p => four(p)); const undo = quiet(lab);
  try { const { page } = await open(lab, { pages: 2, engine: 'webkit' }); await press(page); lab.ok('ends', await finished(lab, page, 80000)); const e = await engines(page); lab.note(lab.streams, lab.asked, e); lab.ok('Safari: the ordinary ChatGPT road is asked, and ChatGPT stays on', lab.asked[0]?.engine === 'openai' && !e.down, e); clean(lab, page); } finally { undo(); }
}
export async function safariAskWhileMarking(lab) {
  marks(lab, p => four(p)); lab.ai.times.chatToken = 30; const { page } = await open(lab, { pages: 6, engine: 'webkit', size: 'ipad' });
  await lab.shot(page, 'ipad-before'); await press(page); await lab.wait(300); await page.evaluate(() => openBuddy('chat')); await page.click('#chatInput'); const text = 'Why do we divide here?'; await page.keyboard.type(text, { delay: 140 });
  const got = await page.evaluate(() => ({ v: document.getElementById('chatInput').value, tool: document.querySelector('.tool.active, .toolBtn.active')?.title, running: marking.running })); lab.note(got); lab.ok('Safari: the question typed in Ask is still there', got.v === text, got);
  await page.evaluate(() => openBuddy('marking')); lab.ok('ends', await finished(lab, page)); await lab.wait(400); await lab.shot(page, 'ipad-marked'); const s = await seen(page); lab.ok('24 marks', s.items.length === 24, s); clean(lab, page);
}

export async function showMeOnAPhone(lab) {
  marks(lab, p => four(p)); const { page } = await open(lab, { pages: 2, size: 'phone' }); await press(page); await finished(lab, page); await lab.wait(6500);
  await page.locator('.ansCard .btn:has-text("Show me on the page")').nth(6).click(); await lab.wait(900); await lab.shot(page, 'phone-show-me-q7');
  const r = await page.evaluate(() => { const pin = document.querySelector('g[data-mark="6"] .markPin').getBoundingClientRect(), hit = document.elementFromPoint(pin.x + pin.width / 2, pin.y + pin.height / 2); return { y: Math.round(pin.y), h: innerHeight, onTop: hit && (hit.closest('.markPin') ? 'the mark' : (hit.id || hit.className)), closed: document.getElementById('buddy').classList.contains('closed') }; });
  lab.ok('Q7’s mark can be seen after “Show me on the page”', r.onTop === 'the mark', r); clean(lab, page);
}
export async function reportWhileMarkingGoesStale(lab) {
  marks(lab, p => four(p)); lab.ai.times.chatToken = 25; const { page } = await open(lab, { pages: 4 }); await press(page); await lab.until(page, () => marking.items.length >= 5, null, 20000);
  await page.evaluate(() => document.querySelector('.markTools .btnPrimary').click()); await lab.wait(300); const a = await lab.text(page, '.repBig'); await finished(lab, page); await lab.wait(800); const b = await lab.text(page, '.repBig'), s = (await seen(page)).score; lab.note(a, b, s); await lab.shot(page, 'report-left-open'); lab.ok('a report opened during the run shows the final score when the run ends, or could not be opened', b === '24 / 32', b); clean(lab, page);
}
