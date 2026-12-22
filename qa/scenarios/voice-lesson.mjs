import { begin, go, status, said, saidBy, words, ask, reply, quiet, fresh, idle, settled, noErrors, openCalls } from '../live-help.mjs';
import { LINE } from '../voice-help.mjs';
const heardAll = async (lab, page, q, text) => { reply(lab, text); return ask(lab, page, q); };
async function story(lab, release, size) {
  const { page } = await begin(lab, { release, size }); await lab.shot(page, release + '-' + size + '-live');
  const speak = async t => { await lab.voice.talk(true); for (const w of t.match(/\S+\s*/g)) { await lab.voice.send({ type: 'session.output_transcript.delta', delta: w, start_ms: Date.now() - lab.voice.calls.at(-1).at, end_ms: Date.now() - lab.voice.calls.at(-1).at + 80 }); await lab.wait(25); } await lab.wait(150); };
  const turn = async (q, a, name) => { const out = await heardAll(lab, page, q, a); await speak(out || '(nothing)'); if (name) await lab.shot(page, release + '-' + size + '-' + name); await lab.voice.talk(false); return out; };
  let o = await turn(' Hello, can you help me with question 1', '[[focus p1 | 1 | 3 equal groups contain 72 beads]] [[work p1 150,520 | 3 groups = 72 | 1 group = 72 ÷ 3 | 1 group = ?]] Find the total number of beads first. Then share them into three equal groups. What sum would you write?', 'look');
  lab.ok('no marker is spoken', !/\[\[|focus|p1/.test(o) && /^Find the total/.test(o), o);
  lab.note('marks', await page.evaluate(() => ({ work: tutorWork && tutorWork.lines, step: !document.getElementById('workStep').hidden && document.getElementById('workStep').innerText, focus: !!document.querySelector('[data-focus],.tutorFocus,#tutorFocus:not([hidden])'), pad: mthPad.open, subs: document.getElementById('liveSubs').innerText })));
  await page.locator('#workStep .btn').first().click({ timeout: 3000 }).catch(e => lab.note('no step chip: ' + e.message.split('\n')[0])); await lab.wait(300); await lab.shot(page, release + '-' + size + '-step2');
  o = await turn(' I dont know', 'That is all right. Look at the word equal. Which sign shares things equally?'); lab.ok('"I don’t know" is answered', /^That is all right/.test(o), o);
  o = await turn(' Just tell me the answer please', 'I cannot give you the answer, but you are close. How many threes are in seventy two?'); lab.ok('asking for the answer', /^I cannot/.test(o), o);
  o = await turn(' Do you like football', 'Let us get back to the beads. What is 72 divided by 3?'); lab.ok('off topic', /beads/.test(o), o);
  // two in a row
  reply(lab, LINE); await fresh(lab); let t = Date.now(); await lab.voice.ask(' What is division'); await lab.wait(500); await lab.voice.ask(' And what is a remainder'); await quiet(lab, page); const two = said(lab, t); const last = JSON.stringify(lab.ai.log.filter(x => x.kind === 'responses').at(-1).body.input); lab.ok('two questions in a row: answered once, with both heard', words(two) === LINE && /remainder/.test(last), two); lab.note('asked as', /studentRequest\\":\\"([^\\]*)/.exec(last)?.[1]);
  // the page is changed while it answers
  t = Date.now(); o = await ask(lab, page, ' now this one', async () => { await lab.wait(200); await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 1700; }); }); lab.ok('another page meanwhile', o === LINE, o); const pg = JSON.stringify(lab.ai.log.filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1).body.input).match(/\\"page\\":(\d+)/)?.[1]; lab.note('the page sent was', pg);
  // mute, and a question on the way
  await page.click('#liveMuteBtn'); await lab.wait(200); lab.note(await status(page)); o = await ask(lab, page, ' one more'); lab.note('while muted', o === LINE, await status(page)); await page.click('#liveMuteBtn'); lab.note(await status(page));
  // long silence
  await lab.wait(3500); lab.note('after a silence', await status(page), await page.evaluate(() => document.getElementById('liveSubs').hidden));
  await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 0; }); await lab.shot(page, release + '-' + size + '-later');
  await page.click('#liveEndBtn'); await settled(lab, 'End', page); await lab.shot(page, release + '-' + size + '-ended'); lab.note(await status(page)); lab.note('left on screen', await page.evaluate(() => ({ pad: mthPad.open, work: !!tutorWork, step: !document.getElementById('workStep').hidden, subs: !document.getElementById('liveSubs').hidden })));
  noErrors(lab, page);
}
export const classicIpad = lab => story(lab, 'classic', 'ipad');
export const classicPhone = lab => story(lab, 'classic', 'phone');
export const publishedIpad = lab => story(lab, 'published', 'ipadWide');
/* What a device can do to a lesson. */
export async function theDevice(lab) {
  for (const release of ['classic', 'published']) {
    const { page } = await begin(lab, { release }); reply(lab, LINE); await ask(lab, page, ' help me');
    // iOS: another app or a call takes the microphone; the track is muted, not ended
    await page.evaluate(() => { const t = liveTutor.stream.getAudioTracks()[0]; Object.defineProperty(t, 'muted', { configurable: true, get: () => window.__muted }); window.__muted = true; t.dispatchEvent(new Event('mute')); }); await lab.wait(1300);
    lab.ok(release + ': a microphone taken by another app is said', !/^live \| Listening/.test(await status(page)), await status(page)); await page.evaluate(() => { window.__muted = false; liveTutor.stream.getAudioTracks()[0].dispatchEvent(new Event('unmute')); }); await lab.wait(1200); lab.note(release + ' given back', await status(page));
    // iOS pauses the sound when headphones are pulled out, or for a call
    await page.evaluate(() => liveTutor.audio.pause()); await lab.wait(1300); const p = await page.evaluate(() => ({ paused: liveTutor.audio.paused, btn: !document.getElementById('livePlaybackBtn').hidden })); lab.ok(release + ': sound the device paused comes back, or can be put back', !p.paused || p.btn, { ...p, status: await status(page) });
    // unplugged
    await page.evaluate(() => { const t = liveTutor.stream.getAudioTracks()[0]; t.stop(); t.dispatchEvent(new Event('ended')); }); await idle(lab, page); lab.ok(release + ': unplugged', /disconnected/.test(await status(page)), await status(page)); await settled(lab, release, page); noErrors(lab, page); await page.context().close();
  }
}
/* The hour is nearly up. */
export async function theLastMinute(lab) {
  for (const release of ['classic', 'published']) {
    const { page } = await begin(lab, { release }); reply(lab, LINE); await page.evaluate(() => { liveTutor.startedAt = Date.now() - (liveMaxSeconds() - 50) * 1000; }); await lab.wait(1500); lab.note(release + ' 50 s left', await status(page), await lab.text(page, '#liveClock')); await lab.shot(page, release + '-last-minute');
    await page.evaluate(() => { liveTutor.startedAt = Date.now() - (liveMaxSeconds() - 2) * 1000; }); lab.ai.times.respFirst = 1200; lab.ai.times.respToken = 60; const t = Date.now(); await lab.voice.ask(' Is this right'); await idle(lab, page); lab.note(release, await status(page), said(lab, t)); await settled(lab, release + ' over', page); lab.ai.times.respFirst = 300; lab.ai.times.respToken = 4; noErrors(lab, page); await page.context().close();
  }
}
