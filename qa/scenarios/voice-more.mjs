import { begin, go, status, said, saidBy, words, ask, reply, quiet, fresh, idle, settled, noErrors, openCalls, held } from '../live-help.mjs';
import { LINE } from '../voice-help.mjs';
const now = lab => Date.now() - lab.voice.calls.at(-1).at;
const speak = async (lab, t) => { for (const w of t.match(/\S+\s*/g)) await lab.voice.send({ type: 'session.output_transcript.delta', delta: w, start_ms: now(lab), end_ms: now(lab) + 80 }); };
/* The working the tutor writes on the page: can the child see it while the tutor talks about it? */
const NOTE = () => { const g = document.querySelector('g[data-work]'); if (!g) return null; const r = g.getBoundingClientRect(), a = document.getElementById('viewerArea').getBoundingClientRect(), subs = document.getElementById('liveSubs'), s = subs.hidden ? null : subs.getBoundingClientRect(); let n = 0, k = 0, by = {}; for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { const x = r.left + r.width * i / 10, y = r.top + r.height * j / 10; n++; if (x < a.left || x > a.right || y < a.top || y > a.bottom) { by.offscreen = (by.offscreen || 0) + 1; continue; } if (s && x > s.left && x < s.right && y > s.top && y < s.bottom) { by.subtitles = (by.subtitles || 0) + 1; continue; } const h = document.elementFromPoint(x, y); if (h && document.getElementById('viewerArea').contains(h)) k++; else { const c = h && h.closest('#mthPad,#buddy,#workStep,#kwQuiz,.buddy'); by[c ? c.id : h ? h.id || h.className : 'none'] = (by[c ? c.id : 'other'] || 0) + 1; } } return { seen: Math.round(100 * k / n), hiddenBy: by }; };
export async function theWorkingCanBeSeen(lab) {
  for (const [size, dims] of [['iPad upright', 'ipad'], ['iPad sideways', 'ipadWide'], ['laptop', 'laptop'], ['phone', 'phone']]) {
    const { page } = await begin(lab, { size: dims }); const bad = [];
    for (const y of [150, 300, 420]) {
      await page.evaluate(() => { mthClose(); mthPad.lastLiveAt = 0; document.getElementById('viewerArea').scrollTop = 0; }); await fresh(lab);
      reply(lab, `[[focus p1 | 1 | 3 equal groups contain 72 beads]] [[work p1 ${y},520 | 3 groups = 72 | 1 group = 72 ÷ 3 | 1 group = ?]] ` + LINE); await ask(lab, page, ' help me with question 1'); await speak(lab, LINE); await lab.wait(300);
      const a = await page.evaluate(NOTE); if (await page.locator('#workStep .btn').isVisible()) { await page.locator('#workStep .btn').click(); await lab.wait(300); } const b = await page.evaluate(NOTE); lab.note(size, 'y=' + y, a, 'after Next step', b); if (!b || b.seen < 50) bad.push([y, b]); if (y === 300) await lab.shot(page, 'work-' + dims);
    }
    lab.ok(size + ': after Next step the new line can be seen', !bad.length, bad); noErrors(lab, page); await page.context().close();
  }
}
theWorkingCanBeSeen.limit = 200000;
/* A long lesson. */
export async function fortyTurns(lab) {
  const { page } = await begin(lab, { size: 'ipadWide' }); const miss = [], slow = []; await lab.fnDelay;
  const n0 = lab.ai.log.length;
  for (let i = 1; i <= 40; i++) { const text = 'This is reply number ' + i + ' about the beads. ' + 'Think about the groups again and tell me what you see. '.repeat(6) + 'What comes next?'; reply(lab, text); const t = Date.now(), at = now(lab); await lab.voice.send({ type: 'session.input_transcript.delta', delta: ' My question number ' + i + ' is about beads', start_ms: at, end_ms: at + 200 }); await lab.voice.send({ type: 'session.delegation.created', delegation: { id: 'd' + i + '_' + t, target: 'client' } }); const s = await saidBy(lab, t, 1, 12000); if (!s.length || !s[0].includes('number ' + i)) miss.push([i, s]); slow.push(Date.now() - t); await quiet(lab, page); await speak(lab, words(said(lab, t))); if (i === 12) await lab.wait(300); }
  lab.ok('forty questions in a row, faster than the allowance: every one answered', !miss.length, miss.slice(0, 5)); lab.note('ms to first word', slow.join(' ')); const kinds = {}; lab.ai.log.slice(n0).forEach(x => { const k = x.kind + (x.body.text?.format ? ':' + x.body.text.format.name : ''); kinds[k] = (kinds[k] || 0) + 1; }); lab.note('paid calls', kinds);
  const last = lab.ai.log.filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1); lab.note('last asked as', JSON.stringify(last.body.input).match(/studentRequest\\":\\"([^\\]*)/)?.[1]);
  // reading back while the tutor goes on
  await page.evaluate(() => { document.getElementById('liveTranscript').scrollTop = 100; }); await lab.wait(1500); await speak(lab, 'More words from the tutor.'); await lab.wait(300); lab.ok('reading back is not pulled away', await page.evaluate(() => Math.abs(document.getElementById('liveTranscript').scrollTop - 100) < 5), await page.evaluate(() => { const l = document.getElementById('liveTranscript'); return [l.scrollTop, l.scrollHeight, l.clientHeight]; })); await lab.shot(page, 'long');
  const cost = await page.evaluate(() => { const t = performance.now(); for (let i = 0; i < 50; i++) renderLiveTutor(); return (performance.now() - t) / 50; }); lab.note('one repaint ms', cost.toFixed(1)); await page.click('#liveEndBtn'); await settled(lab, 'End', page); noErrors(lab, page);
}
fortyTurns.limit = 220000;
/* Everything that should end a lesson, and leave nothing open. */
export async function leavingInTheMiddle(lab) {
  const kid = await lab.student({ students: [{ name: 'Caius Tan', level: 'P5', subject: 'both' }, { name: 'Mia Tan', level: 'P3', subject: 'both' }] }), a = await lab.worksheet(kid), b = await lab.worksheet(kid, { name: 'Paper B' }); lab.ai.times.respFirst = 2500; reply(lab, LINE);
  const { page } = await begin(lab, { user: kid, id: a });
  const ways = { 'the Ask tab': () => page.click('.bTab[data-bpane="chat"]'), 'closing the panel': () => page.evaluate(() => document.getElementById('buddyClose') ? document.getElementById('buddyClose').click() : closeBuddy()), 'back to the shelf': () => page.click('#backBtn'), 'another worksheet': () => page.evaluate(i => openWorksheet(i), b), 'the other child': () => page.evaluate(() => { const c = document.querySelector('#whoSelect,#studentPick'); if (c) { c.value = '1'; c.dispatchEvent(new Event('change', { bubbles: true })); } else setActiveIdx(1); }), 'help level': () => page.evaluate(() => { wsMeta.guidance = 'nudge'; }), 'the tab hidden': () => page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }) };
  for (const [name, leave] of Object.entries(ways)) {
    if (await page.evaluate(() => view !== 'ws')) await lab.openWs(page, a); await page.evaluate(() => openBuddy('live')); if (await page.evaluate(() => liveTutor.phase === 'idle')) await go(lab, page); const t = Date.now(); await fresh(lab); await lab.voice.ask(' help me'); await lab.wait(500); await leave(); const left = Date.now(); await idle(lab, page); await settled(lab, name, page); lab.note(name, '→', await status(page)); await lab.wait(1200); lab.ok(name + ': nothing is said afterwards', !said(lab, left + 60).length, said(lab, left + 60));
  }
  await page.evaluate(() => setActiveIdx(0)); if (await page.evaluate(() => view !== 'ws')) await lab.openWs(page, a); await page.evaluate(() => openBuddy('live')); await go(lab, page); await page.reload(); await lab.again(page); await settled(lab, 'reload', page);
  await lab.openWs(page, a); await page.evaluate(() => openBuddy('live')); await go(lab, page); await page.click('#signOutBtn'); await lab.until(page, () => !currentUser); await settled(lab, 'signing out', page); noErrors(lab, page);
}
leavingInTheMiddle.limit = 200000;
/* Noises, and the reply breaking off. */
export async function smallWordsAndBrokenReplies(lab) {
  const { page } = await begin(lab); reply(lab, LINE); lab.ai.times.respFirst = 900;
  for (const w of [' okay', ' okay lah', ' orh', ' oh I see', ' can can', ' 好', ' hmm wait', ' yes please']) { await fresh(lab); const t = Date.now(); await lab.voice.ask(' Is question 1 right'); await lab.wait(250); await lab.voice.ask(w, { delegate: false }); const s = await saidBy(lab, t, 1, 9000); lab.note(JSON.stringify(w), s.length ? (Date.now() - t) + ' ms' : 'NEVER'); await quiet(lab, page); }
  // the tutor's stream breaks after the second sentence was written
  const F = lab.services.studyBuddyTeach; lab.services.studyBuddyTeach = { handler: async (req, res) => { if (req.body?.action !== 'reply' || req.method === 'OPTIONS') return F.handler(req, res); const w = res.write.bind(res); let sent = ''; res.write = x => { sent += x; if (/first/.test(sent)) { res.destroy(); return false; } return w(x); }; return F.handler(req, res); } };
  await fresh(lab); lab.ai.times.respToken = 60; const t = Date.now(); await lab.voice.ask(' And question 2'); await lab.wait(6000); lab.note('stream broke', said(lab, t), await status(page)); lab.ok('a reply that breaks off is finished or explained', said(lab, t).length > 1, said(lab, t)); lab.services.studyBuddyTeach = F; noErrors(lab, page);
}
/* Science: the keyword check with the voice. */
export async function science(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { subject: 'science', name: 'Heat' }); for (const size of ['ipad', 'phone']) { const { page } = await begin(lab, { user: kid, id, size }); reply(lab, LINE); await ask(lab, page, ' why does it evaporate'); await speak(lab, LINE); await lab.until(page, () => kwQuiz.open, null, 6000); await lab.wait(300); await lab.shot(page, 'science-' + size); noErrors(lab, page); await page.click('#liveEndBtn'); await settled(lab, size, page); await page.context().close(); }
}
/* Does the page ask the tablet to stay awake during a hands-free lesson? */
export async function theScreenGoesToSleep(lab) {
  const { page } = await begin(lab, { start: false, extra: { init: () => { window.__wake = 0; Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__wake++; return { released: false, release: async () => {}, addEventListener() {} }; } } }); } } });
  await page.click('#liveStartBtn'); await lab.until(page, () => liveTutor.phase === 'live', null, 20000); await lab.wait(1500); lab.ok('the screen is asked to stay on', await page.evaluate(() => window.__wake > 0), await page.evaluate(() => window.__wake)); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await idle(lab, page); lab.note('after it slept', await status(page));
}
