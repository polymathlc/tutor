import { setup, tab, tapPaper, toastText, clean } from '../help-lab.mjs';
import { status } from '../live-help.mjs';
const mic = page => page.evaluate(() => ({ on: voice.on, busy: voice.busy, rec: !!voice.rec, bar: document.getElementById('voiceBar').innerText, btn: (document.getElementById('chatMicBtn') || {}).textContent, live: !!(voice.stream && voice.stream.getTracks().some(t => t.readyState === 'live')), box: (document.getElementById('chatInput') || {}).value }));

/* The headphones are pulled out (or a call takes the microphone) while a child is speaking an answer. */
export async function theMicrophoneIsUnpluggedWhileSpeaking(lab) {
  const { page } = await setup(lab); await tab(page, 'chat');
  await page.click('#chatMicBtn'); await lab.until(page, () => voice.on); await lab.wait(1200);
  await page.evaluate(() => voice.stream.getTracks().forEach(t => t.stop())); await lab.wait(2500);
  const a = await mic(page); lab.note('after the unplug', a); await lab.shot(page, 'unplugged');
  lab.ok('the bar no longer says it is listening', !/Listening/.test(a.bar), a);
  await lab.wait(1500); if (await page.locator('#voiceStopBtn').isVisible()) { await page.click('#voiceStopBtn'); await lab.wait(300); lab.note('after Done', await mic(page)); }
  if (await page.locator('#voiceCancelBtn').isVisible()) { await page.click('#voiceCancelBtn'); await lab.wait(300); lab.note('after Throw it away', await mic(page)); }
  await page.click('#chatMicBtn'); await lab.wait(900); const b = await mic(page); lab.note('after 🎤 again', b);
  lab.ok('the microphone can be used again', b.on && b.live, b);
  if (b.on && b.live) { await page.click('#voiceStopBtn'); await lab.until(page, () => !voice.busy); }
  await tab(page, 'live'); await page.click('#liveStartBtn'); await lab.until(page, () => liveTutor.phase === 'live', null, 9000);
  lab.ok('a live lesson can start afterwards', await page.evaluate(() => liveTutor.phase === 'live'), await status(page)); await lab.shot(page, 'unplugged-live');
  clean(lab, page);
}
export async function theOrdinaryWays(lab) {
  const { page } = await setup(lab, { size: 'ipad' }); await tab(page, 'chat');
  // double tap
  await page.click('#chatMicBtn'); await page.click('#chatMicBtn'); await lab.wait(900); lab.note('double tap', await mic(page)); await lab.shot(page, 'mic-on');
  if ((await mic(page)).on) await page.click('#voiceStopBtn'); await lab.until(page, () => !voice.busy && !voice.on); lab.note('…then', await mic(page));
  // the minute runs out
  await page.evaluate(() => { VOICE_MAX_MS = 1500; }); await page.click('#chatMicBtn'); await lab.until(page, () => voice.on); lab.ok('the time limit writes down what was said', await lab.until(page, () => !voice.on && !voice.busy && /Seventy.*Seventy/.test(document.getElementById('chatInput').value), null, 8000), await mic(page)); await page.evaluate(() => { VOICE_MAX_MS = 60000; });
  // refused, in use
  for (const [name, fail] of [['refused', 'NotAllowedError'], ['in use', 'NotReadableError'], ['none', 'NotFoundError']]) { await page.evaluate(f => { const md = navigator.mediaDevices; window.__real = window.__real || md.getUserMedia.bind(md); md.getUserMedia = async () => { throw new DOMException('x', f); }; }, fail); await page.click('#chatMicBtn'); await lab.wait(300); lab.note(name, await toastText(page), await mic(page)); }
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = window.__real; });
  // the writer is down
  const gem = lab.ai.gemini; lab.ai.gemini = () => { throw lab.ai.fail(503, {}); }; await page.click('#chatMicBtn'); await lab.until(page, () => voice.on); await lab.wait(700); await page.click('#voiceStopBtn'); await lab.until(page, () => !voice.busy); lab.note('writer down', await toastText(page), await mic(page)); lab.ai.gemini = gem;
  // silence
  lab.ai.gemini = q => /transcri/i.test(q.text) ? '' : gem(q); await page.click('#chatMicBtn'); await lab.until(page, () => voice.on); await lab.wait(700); await page.click('#voiceStopBtn'); await lab.until(page, () => !voice.busy); lab.note('silence', await toastText(page), await mic(page)); lab.ai.gemini = gem;
  // on the page
  await page.click('#speakToolBtn'); await tapPaper(lab, page, 1, 200, 300); await lab.until(page, () => voice.on); await lab.wait(700); await lab.shot(page, 'mic-page'); await page.click('#voiceStopBtn'); lab.ok('spoken on the page', await lab.until(page, () => annotations.some(a => /Seventy/.test(a.text)), null, 6000)); await lab.wait(400); await lab.shot(page, 'mic-page-done');
  // other tab of the panel while it writes
  let go; const hold = new Promise(r => { go = r; }); lab.ai.gemini = async q => { if (/transcri/i.test(q.text)) await hold; return gem(q); }; await tab(page, 'chat'); await page.click('#chatMicBtn'); await lab.until(page, () => voice.on); await lab.wait(500); await page.click('#voiceStopBtn'); await tab(page, 'live'); await page.click('#liveStartBtn'); await lab.wait(300); lab.note('Start while it is being written down', await status(page)); go(); await lab.until(page, () => !voice.busy); await lab.wait(400); lab.note('pane after', await page.evaluate(() => buddyPane), await status(page));
  clean(lab, page);
}
export async function onAPhone(lab) {
  const { page } = await setup(lab, { size: 'phone' }); await lab.shot(page, 'phone-ws'); await page.evaluate(() => openBuddy('chat')); await page.click('#chatMicBtn'); await lab.until(page, () => voice.on); await lab.wait(600); await lab.shot(page, 'phone-mic'); await page.click('#voiceCancelBtn'); await lab.wait(500); lab.note(await mic(page)); clean(lab, page);
}
