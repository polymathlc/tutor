/* The live lesson, round 3: a real room. A television, a shy child, a phone, nobody there. */
import { begin, go, status, said, saidBy, words, ask, reply, quiet, fresh, idle, noErrors, openCalls } from '../live-help.mjs';
import { LINE } from '../voice-help.mjs';
const card = page => page.evaluate(() => document.getElementById('liveStatus').textContent);
const request = lab => JSON.parse(lab.ai.log.filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1).body.input[0].content[0].text);
const boths = async (lab, f) => { for (const r of ['classic', 'published']) await f(r); };

export async function aNoisyRoom(lab) {
  await boths(lab, async release => {
    const { page } = await begin(lab, { release }); reply(lab, LINE); await page.evaluate(() => { LIVE_ASK_MS = 4500; }); await fresh(lab); lab.ai.times.respFirst = 1200; lab.ai.times.respToken = 30; const n = lab.ai.log.length, t = Date.now(), seen = []; let i = 0;
    await lab.voice.ask(' How do I start question 1'); const tv = [' and now the weather', ' it will rain tomorrow', ' in the east', ' dinner is nearly ready', ' where are your shoes'];
    while (Date.now() - t < 11000 && words(said(lab, t)) !== LINE) { await lab.wait(1000); await lab.voice.ask(tv[i++ % tv.length], { delegate: false }); seen.push(await card(page)); }
    lab.ok(release + ': the whole answer is heard with the television on', words(said(lab, t)) === LINE, said(lab, t)); lab.ok(release + ': …and the card said what was going on', seen.some(c => /other voices/.test(c)), seen);
    const asked = request(lab); lab.ok(release + ': the child’s question was answered, not the television', asked.studentRequest === 'How do I start question 1', asked.studentRequest); lab.ok(release + ': one look, not one for every word', lab.ai.log.slice(n).filter(x => x.kind === 'responses' && !x.body.text?.format).length <= 3);
    await quiet(lab, page); noErrors(lab, page); await page.context().close(); lab.ai.times.respFirst = 300; lab.ai.times.respToken = 4;
  });
}
export async function oneStraySentence(lab) {
  await boths(lab, async release => { const { page } = await begin(lab, { release }); reply(lab, LINE); lab.ai.times.respFirst = 1500; await page.evaluate(() => { LIVE_RESCUE_MS = 800; }); await fresh(lab); const t = Date.now(); await lab.voice.ask(' How do I start question 1'); await lab.wait(1000); await lab.voice.ask(' Dinner is nearly ready', { delegate: false }); await saidBy(lab, t); await quiet(lab, page);
    const a = request(lab); lab.ok(release + ': the question keeps its place, and the rest is only something heard', a.studentRequest === 'How do I start question 1' && /somebody else[^]*Dinner is nearly ready/.test(a.currentStudentWork), a.studentRequest); lab.ok(release + ': …and it is answered', words(said(lab, t)) === LINE, said(lab, t)); noErrors(lab, page); await page.context().close(); });
}
export async function anOkayIsNotWaitedFor(lab) {
  const { page } = await begin(lab, { release: 'published' }); reply(lab, LINE); await ask(lab, page, ' help'); await lab.voice.say('Look at how many beads there are.'); await lab.wait(300); await lab.voice.ask(' okay', { delegate: false }); await lab.wait(6500); lab.ok('nothing was asked, so nothing is waited for', /Listening/.test(await card(page)), await card(page)); noErrors(lab, page);
}
/* ✕ folds the panel away; another tab ends the lesson and says so. */
export async function thePanel(lab) {
  await boths(lab, async release => { for (const size of ['phone', 'ipad']) {
    const { page } = await begin(lab, { release, size, extra: { touch: true } }); reply(lab, LINE); await ask(lab, page, ' How do I start question 1'); await lab.until(page, () => mthPad.open, null, 4000);
    if (size === 'phone') { const share = await page.evaluate(() => { const v = document.getElementById('viewerArea'), a = v.getBoundingClientRect(); let k = 0, n = 0; for (let y = a.top + 4; y < innerHeight; y += 12) for (let x = 8; x < innerWidth; x += 12) { n++; const h = document.elementFromPoint(x, y); if (h && v.contains(h)) k++; } return Math.round(100 * k / n); }); lab.ok(release + ': on a phone the page can be seen beside the panel and the box', share >= 18, share + '%'); lab.ok(release + ': …with Mute and End still there', await page.locator('#liveMuteBtn').isVisible() && await page.locator('#liveEndBtn').isVisible()); }
    await page.click('#buddyClose'); const s = await page.evaluate(() => ({ phase: liveTutor.phase, toast: document.getElementById('toast').textContent, fab: document.getElementById('buddyFab').textContent, dot: getComputedStyle(document.getElementById('buddyFab'), '::before').width, mic: liveTutor.stream.getAudioTracks()[0].enabled }));
    lab.ok(release + ' ' + size + ': the lesson goes on, and the screen says the microphone is on', s.phase === 'live' && s.mic && /still on.*hear you/.test(s.toast) && /live controls/.test(s.fab) && s.dot === '10px', s); lab.ok(release + ' ' + size + ': …and it still answers', await ask(lab, page, ' And question 2') === LINE);
    await page.click('#buddyFab'); if (size === 'phone') { await page.click('#liveEndBtn'); await idle(lab, page); lab.ok(release + ': ended from there, no dot is left', await page.evaluate(() => !document.getElementById('buddyFab').classList.contains('micOn'))); }
    else { await page.click('.bTab[data-bpane="hints"]'); lab.ok(release + ': another tab ends it, in words', await lab.until(page, () => /lesson has ended and the microphone is off/.test(document.querySelector('#toast.show')?.textContent || ''), null, 2000)); await idle(lab, page); }
    lab.ok(release + ' ' + size + ': no call is left open', openCalls(lab) === 0); noErrors(lab, page); await page.context().close();
  } });
}
export async function nobodyThere(lab) {
  const { page } = await begin(lab, { extra: { init: () => { window.__wake = 0; Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__wake++; return { release: async () => { window.__wake--; }, addEventListener() {} }; } } }); } } }), t = Date.now(), away = m => page.evaluate(x => { liveTutor.activeAt = Date.now() - x * 60000; }, m), bar = page.locator('#liveIdle');
  const tick = () => lab.wait(1300);
  await away(7); await tick(); lab.ok('seven quiet minutes are only a child working', !await bar.isVisible() && !said(lab, t).length);
  await away(9); lab.ok('after eight the tutor asks, out loud and on the screen', await lab.until(page, () => document.getElementById('liveIdle').checkVisibility(), null, 3000) && /still there/i.test(words(await saidBy(lab, t)))); await lab.shot(page, 'still-there'); await page.click('#liveIdleBtn'); lab.ok('one press and it goes on', !await bar.isVisible());
  for (const [what, f] of [['a stroke', () => lab.write(page, 1, [[60, 150], [200, 160]])], ['a scroll', async () => { await page.mouse.move(300, 400); await page.mouse.wheel(0, 200); }], ['a word', () => lab.voice.ask(' okay', { delegate: false })]]) { await away(9); await lab.until(page, () => liveTutor.idleAt > 0, null, 3000); await f(); lab.ok(what + ' is an answer', await lab.until(page, () => !liveTutor.idleAt && document.getElementById('liveIdle').hidden, null, 2000)); }
  await away(9); await lab.until(page, () => liveTutor.idleAt > 0, null, 3000); await page.evaluate(() => { liveTutor.idleAt -= 2 * 60000; }); await idle(lab, page); const s = await status(page); lab.ok('two minutes later it ends, says why, and how to go on', /quiet for ten minutes.*Start/.test(s), s); lab.ok('nothing is left on', openCalls(lab) === 0 && await page.evaluate(() => __wake === 0 && document.getElementById('liveIdle').hidden)); lab.ok('and it starts again', await go(lab, page), await status(page)); noErrors(lab, page);
}
export async function theWifiIsDown(lab) {
  await boths(lab, async release => { const { page } = await begin(lab, { release }), net = s => page.evaluate(x => { const pc = liveTutor.pc; Object.defineProperty(pc, 'connectionState', { configurable: true, get: () => x }); pc.onconnectionstatechange(); }, s); await net('disconnected'); await page.evaluate(() => liveStatus('Listening — ask a question or interrupt at any time.')); await lab.wait(200); lab.ok(release + ': the card does not say "Listening" while the line is down', /reconnecting/.test(await card(page)), await card(page)); await net('connected'); lab.ok(release + ': …and does when it is back', await lab.until(page, () => /Listening/.test(document.getElementById('liveStatus').textContent), null, 2500), await card(page)); noErrors(lab, page); await page.context().close(); });
}
export async function aPhoneSideways(lab) {
  await boths(lab, async release => { const { page } = await begin(lab, { release, size: [667, 375] }), subs = () => page.evaluate(() => { const n = document.getElementById('liveSubs'), r = n.getBoundingClientRect(); return { seen: !n.hidden && getComputedStyle(n).visibility === 'visible', top: Math.round(r.top) }; }); reply(lab, LINE); await ask(lab, page, ' Why is it divide'); await lab.until(page, () => mthPad.open, null, 4000); await lab.voice.say(LINE); await lab.wait(300); let s = await subs(); lab.ok(release + ': the subtitles are whole, or wait', !s.seen || s.top >= 0, s); await page.click('#mthPad .mthClose'); await lab.voice.say(' Try it.'); await lab.wait(300); s = await subs(); lab.ok(release + ': …and are back when there is room', s.seen && s.top >= 0, s); noErrors(lab, page); await page.context().close(); });
}
aNoisyRoom.limit = thePanel.limit = nobodyThere.limit = 150000;
