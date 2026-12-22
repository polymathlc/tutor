import { open, press, finished, seen, book, saved, clean, marks, four, row, KEY, ink } from '../help.mjs';
const quiet = (lab, cut) => { const real = lab.services.studyBuddyAsk.handler; lab.streams = 0; lab.services.studyBuddyAsk.handler = async (req, res) => { const m = /picture is page (\d+)/.exec(req.body?.prompt || ''); if (!m) return real(req, res); lab.streams++; res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Content-Type', 'application/x-ndjson'); res.flushHeaders(); res.write('{"type":"started"}\n'); res.write(JSON.stringify({ type: 'delta', delta: four(+m[1]).slice(0, 1200) }) + '\n'); if (cut) setTimeout(() => res.destroy(), 1200); }; return () => { lab.services.studyBuddyAsk.handler = real; }; };
const engines = page => page.evaluate(() => { const x = window.aiEngines(); return { last: x.last, why: x.why.openai, down: window.aiLeadDown() }; });

export async function safariDeadAir(lab) {
  marks(lab, p => four(p)); const undo = quiet(lab);
  try { const { page } = await open(lab, { pages: 2, engine: 'webkit' }); await press(page); lab.ok('ends', await finished(lab, page, 80000)); const e = await engines(page); lab.note(lab.streams, lab.asked, e); lab.ok('Safari: the ordinary ChatGPT road is asked, and ChatGPT stays on', lab.asked[0]?.engine === 'openai' && !e.down, e); clean(lab, page); } finally { undo(); }
}
export async function lineDropsHalfWay(lab) {
  marks(lab, p => four(p)); const undo = quiet(lab, true);
  try { const { kid, page } = await open(lab, { pages: 3 }); await press(page); lab.ok('ends', await finished(lab, page)); const e = await engines(page), s = await seen(page); lab.note(lab.streams, lab.asked, e); lab.ok('a dropped line goes to the ordinary road', lab.asked.length === 3 && lab.asked.every(a => a.engine === 'openai') && !e.down); lab.ok('12 questions, 3 mistakes', s.items.length === 12 && (await book(lab, kid)).length === 3, s.items); clean(lab, page); } finally { undo(); }
}
export async function safariAskWhileMarking(lab) {
  marks(lab, p => four(p)); lab.ai.times.chatToken = 30; const { page } = await open(lab, { pages: 6, engine: 'webkit', size: 'ipad' });
  await lab.shot(page, 'ipad-before'); await press(page); await lab.wait(300); await page.evaluate(() => openBuddy('chat')); await page.click('#chatInput'); const text = 'Why do we divide here?'; await page.keyboard.type(text, { delay: 140 });
  const got = await page.evaluate(() => ({ v: document.getElementById('chatInput').value, tool: document.querySelector('.tool.active, .toolBtn.active')?.title, running: marking.running })); lab.note(got); lab.ok('Safari: the question typed in Ask is still there', got.v === text, got);
  await page.evaluate(() => openBuddy('marking')); lab.ok('ends', await finished(lab, page)); await lab.wait(400); await lab.shot(page, 'ipad-marked'); const s = await seen(page); lab.ok('24 marks', s.items.length === 24, s); clean(lab, page);
}
export async function typedAnswerWhileMarksLand(lab) {
  marks(lab, p => four(p)); lab.ai.times.chatToken = 25; const { page } = await open(lab, { pages: 4 }); await press(page); await lab.wait(200);
  await page.evaluate(() => setTool('text')); const b = await page.evaluate(() => { const r = pages[0].svg.getBoundingClientRect(); return [r.left + 120, r.top + 460]; }); await page.mouse.click(...b); const text = '72 divided by 3 is 24 beads'; await page.keyboard.type(text, { delay: 90 });
  const running = await page.evaluate(() => marking.running); await finished(lab, page); await page.keyboard.press('Escape'); await lab.wait(200); const got = await page.evaluate(() => annotations.filter(a => a.type === 'text').map(a => a.text)); lab.note(got, 'was still running', running); lab.ok('typed answer kept whole', got[0]?.trim() === text, got); await lab.shot(page, 'typed-answer'); clean(lab, page);
}
export async function goHomeAndWait(lab) {
  marks(lab, async p => { await lab.wait(p * 1200); return four(p); }); const { kid, id, page } = await open(lab, { pages: 3 }); await press(page); await lab.wait(600); await page.click('#backBtn'); await lab.wait(12000); await lab.shot(page, 'home-after-marking');
  const d = await saved(lab, id); lab.ok('marks are saved though the pupil went to the shelf', d.items.length === 12 && d.runAt, d); lab.ok('3 mistakes', (await book(lab, kid)).length === 3); lab.note((await seen(page)).toast);
  await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); lab.ok('there when it is opened again', (await seen(page)).items.length === 12); clean(lab, page);
}
export async function twoTabsMarkOnePaper(lab) {
  marks(lab, p => four(p)); const { kid, id, page } = await open(lab, { pages: 2 }); const two = await lab.page({ user: kid }); await lab.openWs(two, id); await two.evaluate(() => openBuddy('marking')); await lab.wait(300);
  await press(page); await finished(lab, page); await press(two); await finished(lab, two); const b = await book(lab, kid); lab.ok('marked on two devices, each mistake once', b.length === 2, b.map(x => x.key)); clean(lab, page);
}
export async function aBookOfOver300(lab) {
  marks(lab, p => four(p)); const kid = await lab.student({ name: 'Caius Tan' }), id = 'oldpaper1', col = lab.db.collection('users').doc(kid.uid).collection('mistakes');
  const put = (n, key, daysAgo) => col.doc('m' + n).set({ key, docId: key.split('|')[0], docName: 'Older', level: 'P5', subject: 'math', page: 1, number: key.split('|')[2], question: 'Question ' + n, type: 'open', options: [], studentAnswer: 'x', answer: 'y', verdict: 'wrong', marks: '0/2', topic: 'Division', blocks: [], imagePath: '', cropV: 2, createdAt: lab.Timestamp.fromMillis(Date.now() - daysAgo * 864e5) });
  await Promise.all([put(0, id + '|1|3', 200), ...Array.from({ length: 300 }, (_, i) => put(i + 1, 'other' + i + '|1|' + i, 1 + i / 10))]);
  const page = await lab.page({ user: kid }); await lab.worksheet(kid, { id, pageCount: 1, body: { annotations: [ink(1)], hints: [], chat: [], marking: { items: [] }, key: KEY } }); await page.evaluate(() => loadWorksheets()); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); await press(page); await finished(lab, page);
  const b = (await book(lab, kid)).filter(x => x.key === id + '|1|3'); lab.ok('a paper from term 1 marked again: its mistake is still in the book once', b.length === 1, b.length + ' copies'); clean(lab, page);
}
export async function chinesePaperOnAPhoneAndPrint(lab) {
  marks(lab, p => JSON.stringify({ questions: [row(1, 1, { number: '1', type: 'mcq', question: '他每天早上都（　）时起床，从不迟到。', options: [{ label: '1', text: '准' }, { label: '2', text: '淮' }], option: '1', answer: '准', studentAnswer: '(2) 淮', verdict: 'wrong', marks: '0/2', topic: '汉字辨认', objective: '分辨形近字。', feedback: '再看看左边的偏旁。', explanation: '“准时”的“准”是两点水。' }), row(1, 2, { number: '2(a)', question: '用“虽然……但是……”造句。', studentAnswer: '虽然下雨，但是我去学校。', marks: '1.5/2', verdict: 'partial', topic: '造句' }), row(1, 4, { number: '2(b)', question: '用“虽然……但是……”造句。', studentAnswer: '虽然我累，但是我开心。', marks: '2/2', topic: '造句' })] }));
  const { kid, page } = await open(lab, { pages: 1, size: 'phone', subject: 'chinese', name: '华文练习' }); await press(page); lab.ok('ends', await finished(lab, page)); const s = await seen(page); lab.note(s); lab.ok('3 questions, half mark kept', s.items.length === 3 && /3\.5 \/ 6/.test(s.score), s); lab.ok('2 mistakes', (await book(lab, kid)).length === 2); await lab.wait(6000);
  await page.locator('.ansCard').first().scrollIntoViewIfNeeded(); await lab.shot(page, 'phone-card'); await page.locator('.ansCard .btn:has-text("Show me on the page")').first().click(); await lab.wait(900); await lab.shot(page, 'phone-show-me'); lab.note('panel closed', await page.evaluate(() => document.getElementById('buddy').classList.contains('closed')));
  await page.evaluate(() => openReport()); await lab.wait(300); await lab.shot(page, 'phone-report'); await page.evaluate(() => { window.print = () => {}; const st = window.setTimeout; window.setTimeout = (f, t) => t === 800 ? 0 : st(f, t); }); await page.click('#repPrint'); await page.emulateMedia({ media: 'print' }); await page.setViewportSize({ width: 794, height: 1123 }); await lab.wait(300); await lab.shot(page, 'report-printed'); await page.emulateMedia({ media: 'screen' }); clean(lab, page);
}
export async function practiseAgainThenUndo(lab) {
  marks(lab, p => four(p)); const { kid, id, page } = await open(lab, { pages: 2 }); page.on('dialog', d => { lab.note(d.message().replace(/\n+/g, ' / ')); d.accept(); }); await press(page); await finished(lab, page); await page.click('#buddyFoot .btn:has-text("Practise again")'); await lab.wait(1500);
  let s = await seen(page); lab.ok('blank again, attempt 2', !s.items.length && !s.pins && (await page.evaluate(() => attempts)) === 2 && !(await page.evaluate(() => annotations.length)), s); await page.keyboard.press('Control+z'); await lab.wait(300); lab.ok('Ctrl+Z brings the ink back', (await page.evaluate(() => annotations.length)) === 2);
  await press(page); await finished(lab, page); s = await seen(page); lab.ok('marked again', s.items.length === 8); lab.ok('mistakes not filed twice', (await book(lab, kid)).length === 2); await lab.wait(3000); lab.note(await saved(lab, id)); clean(lab, page);
}
export async function publishedReopen(lab) {
  lab.release = 'published'; marks(lab, p => four(p)); const { id, page } = await open(lab, { pages: 2 }); await press(page); await finished(lab, page); await lab.wait(500); await page.click('#backBtn'); await lab.wait(1000); await page.evaluate(i => { openWorksheet(i).catch(e => { window.__openThrew = String(e); }); }, id); await lab.wait(5000);
  lab.note(await page.evaluate(() => ({ view, doc: currentDocId, n: pages.length, pend: wsKey.scanPending, cw: pages[0]?.canvas.width, list: worksheets.length, threw: window.__openThrew, toast: [...document.querySelectorAll('.toast,#toast')].map(t => t.innerText).join('|') })), page.logs.slice(-4)); lab.ok('opens again', await page.evaluate(() => view === 'ws')); clean(lab, page);
}
