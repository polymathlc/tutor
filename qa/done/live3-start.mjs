import { begin, go, status, said, saidBy, quiet, ask, reply, noErrors, clean, micsOpen, leases, locks, through, fresh } from '../live-help.mjs';
const st = page => page.evaluate(() => liveTutor.phase);
async function tryStart(lab, page, what, ms = 9000) { await page.locator('#liveStartBtn').click(); await lab.wait(300); await lab.until(page, () => liveTutor.phase === 'live' || liveTutor.phase === 'idle', null, ms); await lab.wait(200); lab.note(what + ' ->', await status(page)); return st(page); }

async function refusals(lab, release) {
  const { page } = await begin(lab, { release, start: false });
  await page.evaluate(() => { window.__micPlan = { fail: 'NotAllowedError', text: 'Permission denied' }; }); await tryStart(lab, page, 'microphone refused'); await lab.shot(page, release + '-mic-refused');
  for (const n of ['NotFoundError', 'NotReadableError', 'OverconstrainedError', 'AbortError']) { await page.evaluate(f => { window.__micPlan = { fail: f, text: 'Could not start audio source' }; }, n); await tryStart(lab, page, n); }
  await page.evaluate(() => { window.__micPlan = {}; });
  await page.evaluate(() => { window.__noAppCheck = true; }); await tryStart(lab, page, 'App Check refused'); lab.ok(release + ' an App Check refusal is said in words', !/ReCAPTCHA|appCheck\//i.test(await status(page)), await status(page)); await lab.shot(page, release + '-appcheck'); await page.evaluate(() => { window.__noAppCheck = false; });
  for (const c of [429, 402, 500]) { lab.voice.refuse = c; await tryStart(lab, page, 'the voice service answers ' + c); } lab.voice.refuse = null;
  lab.offlineFns.add('studyBuddyLive'); await tryStart(lab, page, 'the server cannot be reached'); lab.offlineFns.clear();
  lab.fn.studyBuddyLive = async () => ({ status: 200, json: { sessionId: 'x', sdp: '' } }); await tryStart(lab, page, 'a broken start reply'); 
  lab.fn.studyBuddyLive = async () => ({ status: 502, json: {} }); await tryStart(lab, page, 'a proxy page'); delete lab.fn.studyBuddyLive;
  await clean(lab, page, release + ' after every refusal');
  lab.ok(release + ' and then it starts', await tryStart(lab, page, 'normal') === 'live');
  await page.evaluate(() => stopLiveTutor('')); await clean(lab, page, 'ended');
  // a double tap on Start
  const calls = lab.voice.calls.length; await page.locator('#liveStartBtn').dblclick().catch(e => lab.note('second tap: ' + e.message.split('\n')[0])); await lab.until(page, () => liveTutor.phase === 'live'); await lab.wait(400); lab.ok('a double tap is one lesson', lab.voice.calls.length === calls + 1 && await micsOpen(page) === 1, { calls: lab.voice.calls.length - calls, mics: await micsOpen(page), status: await status(page) });
  await page.evaluate(() => stopLiveTutor('')); await clean(lab, page, 'ended again');
  // permission slow, End pressed while it is asked, then allowed
  await page.evaluate(() => { window.__micPlan = { wait: 2500 }; }); await page.click('#liveStartBtn'); await lab.wait(500); await lab.shot(page, release + '-asking'); await page.click('#liveEndBtn'); await lab.wait(3000); await clean(lab, page, 'End while the microphone is being asked for');
  await page.evaluate(() => { window.__micPlan = {}; }); lab.fnDelay = 3000; lab.ok('a slow server still connects', await tryStart(lab, page, 'slow server', 20000) === 'live'); lab.fnDelay = 0;
  noErrors(lab, page);
}
export async function refusalsClassic(lab) { await refusals(lab, 'classic'); }
export async function refusalsPublished(lab) { await refusals(lab, 'published'); }
refusalsClassic.limit = refusalsPublished.limit = 200000;

async function upsets(lab, release) {
  const { page } = await begin(lab, { release }); const line = 'Look at how many beads there are altogether. What would you do to share them equally?'; reply(lab, line);
  await lab.voice.send({ type: 'error', error: { code: 'x', message: 'oops' } }); await lab.wait(300); lab.note('error event ->', await status(page));
  let out = await ask(lab, page, ' Is my working for question 1 right'); lab.ok(release + ' still answers after an error event', out.join(' ') === line, [out, await status(page)]);
  lab.ai.times.respFirst = 2000; let since = Date.now(); await lab.voice.ask(' Is my working for question 1 right'); await lab.wait(500); await lab.voice.send({ type: 'error', error: { code: 'y' } }); await lab.wait(300); lab.note('error while thinking ->', await status(page)); await lab.wait(3500); lab.note('said', said(lab, since), await status(page));
  // the network blips and comes back
  await page.evaluate(() => { const pc = liveTutor.pc; window.__s = 'disconnected'; Object.defineProperty(pc, 'connectionState', { configurable: true, get: () => window.__s }); pc.onconnectionstatechange(); }); await lab.wait(300); lab.note('interrupted ->', await status(page)); await lab.shot(page, release + '-interrupted');
  await page.evaluate(() => { window.__s = 'connected'; liveTutor.pc.onconnectionstatechange(); }); await lab.wait(1500); const back = await status(page); lab.ok(release + ' the "reconnecting" message goes once it is back', !/reconnecting/i.test(back), back);
  // sound blocked by the browser, then allowed
  await page.evaluate(() => { const a = liveTutor.audio; window.__play = a.play; a.play = () => Promise.reject(new DOMException('no', 'NotAllowedError')); playLiveAudio(); }); await lab.wait(300); lab.note('sound blocked ->', await status(page), await page.locator('#livePlaybackBtn').isVisible()); await lab.shot(page, release + '-sound-blocked');
  await page.evaluate(() => { liveTutor.audio.play = window.__play; }); await page.click('#livePlaybackBtn'); await lab.wait(1200); const on = await status(page); lab.ok(release + ' "Tap Enable sound" goes once sound is on', !/Enable sound/i.test(on), on);
  // mute
  await page.click('#liveMuteBtn'); await lab.wait(200); lab.ok(release + ' mute turns the track off', await page.evaluate(() => liveTutor.stream.getAudioTracks().every(t => !t.enabled))); await lab.voice.talk(true); await lab.wait(900); lab.note('muted, tutor speaking: orb', await page.evaluate(() => liveOrbState()), await status(page)); await lab.shot(page, release + '-muted-speaking'); await lab.voice.talk(false); await page.click('#liveMuteBtn'); lab.ok('unmute', await page.evaluate(() => liveTutor.stream.getAudioTracks().every(t => t.enabled)));
  await lab.voice.talk(true); await lab.wait(900); lab.ok(release + ' the orb talks when the tutor does', await page.evaluate(() => liveOrbState()) === 'talking', await status(page)); await lab.voice.say('Look at how many beads there are altogether, and then think about sharing them out into equal groups so that every group has the same number of beads in it. What would you write down first of all, before you do any dividing at all, to show me what you know already?'); await lab.wait(500); await lab.shot(page, release + '-speaking-subtitles'); lab.note('subtitle', await lab.text(page, '#liveSubs')); await lab.voice.talk(false);
  // the microphone is pulled out
  await page.evaluate(() => { const t = liveTutor.stream.getAudioTracks()[0]; t.onended(); }); await clean(lab, page, release + ' microphone unplugged'); lab.note(await status(page));
  await go(lab, page); await lab.voice.send({ type: 'session.closed' }); await clean(lab, page, release + ' the service closes the session'); lab.note(await status(page));
  await go(lab, page); await lab.voice.drop(); await lab.until(page, () => liveTutor.phase === 'idle', null, 20000); await clean(lab, page, release + ' the line drops'); lab.note(await status(page));
  noErrors(lab, page);
}
export async function upsetsClassic(lab) { await upsets(lab, 'classic'); }
export async function upsetsPublished(lab) { await upsets(lab, 'published'); }
upsetsClassic.limit = upsetsPublished.limit = 200000;
