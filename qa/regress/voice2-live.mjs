/* The live lesson, round 2: it is heard, it is seen, and it never goes quiet without a word. */
import { begin, go, status, said, saidBy, words, ask, reply, quiet, fresh, idle, noErrors, openCalls } from '../live-help.mjs';
import { setup, tab, tapPaper, clean } from '../help-lab.mjs';
import { LINE } from '../voice-help.mjs';

/* How much of the tutor's working is in the part of the page that nothing stands over. */
const NOTE = () => { const g = document.querySelector('g[data-work]'); if (!g) return -1; const r = g.getBoundingClientRect(), v = document.getElementById('viewerArea'), a = v.getBoundingClientRect(); let k = 0; for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { const x = r.left + r.width * i / 10, y = r.top + r.height * j / 10; if (x < a.left || x > a.right || y < a.top || y > a.bottom) continue; const h = document.elementFromPoint(x, y); if (h && v.contains(h)) k++; } return Math.round(100 * k / 81); };
async function workingSeen(lab, size) {
  const { page } = await begin(lab, { size }); reply(lab, '[[focus p1 | 1 | 3 equal groups contain 72 beads]] [[work p1 400,500 | 3 groups = 72 | 1 group = 72 ÷ 3 | 1 group = ?]] ' + LINE); await ask(lab, page, ' Is my working for question 1 right');
  const seen = () => lab.until(page, '(' + NOTE + ')() >= 80', null, 3000), next = page.locator('#workStep .btn');
  if (size !== 'phone') lab.ok(size + ': the working can be seen when it is written', await seen(), await page.evaluate(NOTE)); lab.ok(size + ': the maths box is not opened over it', !await page.evaluate(() => mthPad.open));
  await next.first().click(); lab.ok(size + ': after "Next step" the new line can be seen', await seen(), await page.evaluate(NOTE)); await next.first().click();
  lab.ok(size + ': the lesson goes on', await page.evaluate(() => liveTutor.phase === 'live')); await lab.shot(page, 'working-' + size);
  // The last line is the child's, and the box is there when it is asked for.
  await page.locator('#workStep .btnPrimary').click(); lab.ok(size + ': "My turn" opens the working line', await lab.until(page, () => mthPad.open && !document.getElementById('mthPad').hidden, null, 3000)); await lab.shot(page, 'turn-' + size); noErrors(lab, page);
}
export const workingSeenIpad = lab => workingSeen(lab, 'ipad');
export const workingSeenIpadWide = lab => workingSeen(lab, 'ipadWide');
export const workingSeenPhone = lab => workingSeen(lab, 'phone');

export async function whichNumberIsDown(lab) {
  const { page } = await begin(lab), says = t => /\[\[work[\s\S]{0,900}?first[^.]{0,60}down[\s\S]{0,60}second[^.]{0,60}across/i.test(t);
  lab.ok('the quick road says which of the two numbers is down', says(await page.evaluate(() => fastTutorGrounding())));
  lab.offlineFns.add('studyBuddyTeach'); await ask(lab, page, ' Is question 1 right'); lab.ok('…and so does the older one', lab.ai.log.some(x => x.kind === 'chat' && says(String(x.body.messages[0].content)))); noErrors(lab, page);
}

/* Another app takes the microphone, or the device stops the sound. */
export async function theDevice(lab) {
  for (const release of ['classic', 'published']) {
    const { page } = await begin(lab, { release });
    await page.evaluate(() => { const t = liveTutor.stream.getAudioTracks()[0]; window.__muted = true; Object.defineProperty(t, 'muted', { configurable: true, get: () => window.__muted }); t.dispatchEvent(new Event('mute')); });
    lab.ok(release + ': a microphone taken by another app is said', await lab.until(page, () => !/Listening/.test(document.getElementById('liveStatus').textContent), null, 2500), await status(page));
    await page.evaluate(() => { window.__muted = false; liveTutor.stream.getAudioTracks()[0].dispatchEvent(new Event('unmute')); }); lab.ok(release + ': …and is over when it is back', await lab.until(page, () => /Listening/.test(document.getElementById('liveStatus').textContent), null, 2500), await status(page));
    await page.evaluate(() => liveTutor.audio.pause()); lab.ok(release + ': sound the device stopped comes back', await lab.until(page, () => !liveTutor.audio.paused, null, 3000));
    await page.evaluate(() => { const a = liveTutor.audio, real = a.play.bind(a); window.__plays = 0; a.play = async () => { window.__plays++; await real(); setTimeout(() => a.pause(), 20); }; a.pause(); });
    lab.ok(release + ': a device that keeps stopping it: the button, not an endless try', await lab.until(page, () => !document.getElementById('livePlaybackBtn').hidden && __plays < 6, null, 4000), await page.evaluate(() => __plays)); noErrors(lab, page); await page.context().close();
  }
}

export async function theScreenStaysOn(lab) {
  const { page } = await begin(lab, { extra: { init: () => { window.__wake = { on: 0, off: 0 }; Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__wake.on++; return { release: async () => { window.__wake.off++; }, addEventListener() {} }; } } }); } } });
  lab.ok('the screen is asked to stay on, once', await lab.until(page, () => __wake.on === 1 && !!liveWake, null, 3000)); await page.click('#liveEndBtn'); await idle(lab, page); lab.ok('…and let go when it ends', await page.evaluate(() => __wake.on === 1 && __wake.off === 1 && !liveWake));
  await go(lab, page); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }); await idle(lab, page);
  lab.ok('a lesson that ends because the page was put away says so', /put away/.test(await status(page)), await status(page)); noErrors(lab, page);
}

/* The connection drops with a sentence in hand. */
export async function aReplyThatBreaksOff(lab) {
  const F = lab.services.studyBuddyTeach; lab.services.studyBuddyTeach = { handler: async (req, res) => { if (req.body?.action !== 'reply' || req.method === 'OPTIONS') return F.handler(req, res); const w = res.write.bind(res); let sent = ''; res.write = x => { sent += x; if (/first/.test(sent)) { res.destroy(); return false; } return w(x); }; return F.handler(req, res); } };
  try {
    for (const release of ['classic', 'published']) { const { page } = await begin(lab, { release }); reply(lab, LINE); lab.ai.times.respToken = 60; const t = Date.now(); await lab.voice.ask(' Is question 2 right'); await saidBy(lab, t); await quiet(lab, page); const out = words(said(lab, t)); lab.ok(release + ': the whole sentences are said, not the broken one, and it owns up', /sharing them equally\./.test(out) && !/What would/.test(out) && /ask me again/i.test(out), out); noErrors(lab, page); await page.context().close(); }
  } finally { lab.services.studyBuddyTeach = F; }
}

export async function smallWordsOfSingapore(lab) {
  const { page } = await begin(lab); reply(lab, LINE); lab.ai.times.respFirst = 500; await page.evaluate(() => { LIVE_RESCUE_MS = 60000; }); const lost = [];
  for (const w of [' okay lah', ' orh', ' can can', ' 好', ' yes please']) { await fresh(lab); const t = Date.now(); await lab.voice.ask(' Is question 1 right'); await lab.wait(150); await lab.voice.ask(w, { delegate: false }); if (!(await saidBy(lab, t, 1, 4000)).length) lost.push(w); await quiet(lab, page); }
  lab.ok('a listener’s noise does not throw the answer away', !lost.length, lost); noErrors(lab, page);
}

export async function twoTabs(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid); const { page: A } = await begin(lab, { user: kid, id }), B = await lab.page({ user: null, signIn: false, context: A.context() });
  await lab.until(B, () => currentUser && worksheets.length, null, 15000); await lab.openWs(B, id); await B.evaluate(() => openBuddy('live')); lab.ok('the second tab starts', await go(lab, B)); await idle(lab, A);
  lab.ok('the first tab says where the lesson went', /another device or tab/.test(await status(A)), await status(A)); lab.ok('one paid call', openCalls(lab) === 1); await B.click('#liveEndBtn'); await idle(lab, B); lab.ok('the one that ends itself says only that', /Session ended/.test(await status(B)), await status(B)); noErrors(lab, A);
}

export async function theLastMinutes(lab) {
  for (const release of ['classic', 'published']) { const { page } = await begin(lab, { release }), t = Date.now(); await page.evaluate(() => { liveTutor.startedAt = Date.now() - (liveMaxSeconds() - 110) * 1000; }); await saidBy(lab, t, 1, 4000); await lab.wait(1300); const out = said(lab, t); lab.ok(release + ': the tutor says once that the lesson is nearly over', out.length === 1 && /two minutes/.test(out[0]), out); noErrors(lab, page); await page.context().close(); }
}
export async function startedWithNoInternet(lab) {
  const { page } = await begin(lab, { start: false }); await page.context().setOffline(true); await page.click('#liveStartBtn'); await idle(lab, page); lab.ok('no internet is said, and Mr Chung is not blamed', /internet/i.test(await status(page)) && !/Mr Chung/.test(await status(page)), await status(page)); await page.context().setOffline(false); lab.ok('…and then it starts', await go(lab, page), await status(page)); noErrors(lab, page);
}

/* 🎤 Voice typing. */
export async function theMicrophoneIsUnplugged(lab) {
  for (const where of ['Ask', 'the page']) {
    const { page } = await setup(lab); await tab(page, 'chat'); if (where === 'Ask') await page.click('#chatMicBtn'); else { await page.click('#speakToolBtn'); await tapPaper(lab, page, 1, 200, 200); }
    await lab.until(page, () => voice.on); await lab.wait(700); await page.evaluate(() => voice.stream.getTracks().forEach(t => t.stop()));
    lab.ok(where + ': the bar lets go', await lab.until(page, () => !voice.on && !voice.busy && !document.getElementById('voiceBar').innerText.trim(), null, 6000), await page.evaluate(() => document.getElementById('voiceBar').innerText));
    lab.ok(where + ': what had been said is written down', await page.evaluate(w => /Seventy/.test(w === 'Ask' ? document.getElementById('chatInput').value : annotations.map(a => a.text).join()), where));
    await page.evaluate(() => openBuddy('live')); await page.click('#liveStartBtn'); lab.ok(where + ': a live lesson can still be started', await lab.until(page, () => liveTutor.phase === 'live', null, 9000), await status(page)); clean(lab, page); await page.context().close();
  }
}
export async function tapsOnTheMicrophone(lab) {
  const { page } = await setup(lab); await tab(page, 'chat'); const mic = page.locator('#chatMicBtn'); await mic.dblclick({ delay: 5 }); await lab.until(page, () => voice.on, null, 4000); await mic.click(); await lab.wait(300); lab.ok('a double tap leaves it listening', await page.evaluate(() => voice.on));
  await lab.wait(400); let go; const hold = new Promise(r => { go = r; }), gem = lab.ai.gemini; lab.ai.gemini = async q => { if (/transcri/i.test(q.text)) await hold; return gem(q); };
  await page.click('#voiceStopBtn'); await tab(page, 'live'); go(); await lab.until(page, () => !voice.busy, null, 8000);
  lab.ok('words that come late do not pull the child off the Live tab', await page.evaluate(() => buddyPane === 'live')); await tab(page, 'chat'); lab.ok('…and are waiting in Ask', /Seventy/.test(await page.inputValue('#chatInput')), await page.inputValue('#chatInput')); clean(lab, page);
}
