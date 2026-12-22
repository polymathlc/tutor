import { publishSample, sample, sampleState as st, LINE, micSpy } from '../voice-help.mjs';
import { said, words, saidBy, reply, openCalls } from '../live-help.mjs';
const none = (lab, S) => lab.ok('no script errors', !S.errors.length, S.errors);
export async function theTrial(lab) {
  await publishSample(lab); reply(lab, LINE);
  const S = await sample(lab, { init: micSpy }); await lab.shot(S, 'sample-laptop');
  let t = Date.now(); await lab.voice.ask(' Can you help me with question 1'); lab.ok('a spoken question is answered', words(await saidBy(lab, t)) === LINE, said(lab, t)); lab.note(await st(S));
  // the last words of the question arrive after the voice has handed it over
  t = Date.now(); await lab.voice.ask(' Is my working for'); await lab.wait(120); await lab.voice.ask(' the last part right', { delegate: false }); await lab.wait(9000);
  lab.ok('a question finished late is still answered', said(lab, t).length > 0, await st(S)); lab.ok('…and the card does not say Thinking for ever', !/Thinking/.test((await st(S)).status), await st(S)); await lab.shot(S, 'sample-stuck');
  t = Date.now(); await lab.voice.ask(' Why do we divide'); await lab.wait(120); await lab.voice.ask(' okay', { delegate: false }); await lab.wait(5000);
  lab.ok('an "okay" while it thinks does not lose the answer', said(lab, t).length > 0, await st(S));
  // muted, then the answer comes
  await lab.voice.ask(' and question 2'); await S.click('#mute'); await lab.wait(2500); const m = await st(S); lab.ok('muted is still said when the answer comes', !/^Listening/.test(m.status), m); await S.click('#mute');
  await S.click('#stop'); lab.note(await st(S)); lab.ok('microphone off', await S.evaluate(() => window.__mics.every(s => s.getTracks().every(t => t.readyState === 'ended')))); none(lab, S);
}
export async function aClockThatIsWrong(lab) {
  await publishSample(lab);
  const fast = await sample(lab, { live: false, init: () => { const n = Date.now.bind(Date); Date.now = () => n() + 6 * 60000; } });
  await lab.until(fast, () => /Listening|ended|declined|not/.test(document.getElementById('liveStatus').textContent), null, 20000); await lab.wait(1500); const a = await st(fast); lab.note('device 6 minutes fast', a); await lab.shot(fast, 'sample-fast-clock');
  lab.ok('a device six minutes fast still gets its trial', /Listening/.test(a.status), a);
  const slow = await sample(lab, { init: () => { const n = Date.now.bind(Date), real = window.setTimeout; Date.now = () => n() - 60 * 60000; window.__long = []; window.setTimeout = (f, ms, ...r) => { if (ms > 100000) window.__long.push(ms); return real(f, ms, ...r); }; } });
  const ms = await slow.evaluate(() => window.__long); lab.ok('a device an hour slow still ends it at five minutes', ms.every(x => x <= 5 * 60000 + 5000), ms.map(x => Math.round(x / 60000) + ' min')); none(lab, slow);
}
export async function theTabIsClosedWhileItConnects(lab) {
  await publishSample(lab); const chatStart = lab.services.studyBuddySample, sent = [];
  lab.services.studyBuddySample = { handler: async (req, res) => { if (req.body?.action) sent.push(req.body.action); if (req.body?.action === 'start') await lab.wait(1500); return chatStart.handler(req, res); } };
  try {
    const S = await sample(lab, { live: false }); for (let i = 0; i < 100 && !sent.includes('start'); i++) await lab.wait(50); await S.close(); await lab.wait(5000);
    const open = openCalls(lab); lab.note('calls made', lab.voice.calls.length, 'open', open, sent);
    lab.ok('no paid call is left open', !lab.voice.calls.length || open === 0, lab.voice.calls);
    // the next visitor, straight away: does anybody close it?
    const S2 = await sample(lab); await lab.wait(1500); lab.note('after another visitor', openCalls(lab), 'made', lab.voice.calls.length); lab.ok('the first call is closed when another visitor comes', !!lab.voice.calls[0]?.closedBy, lab.voice.calls);
  } finally { lab.services.studyBuddySample = chatStart; }
}
export async function sizesAndTrouble(lab) {
  await publishSample(lab, 'math'); 
  const P = await sample(lab, { size: 'phone' }); await lab.shot(P, 'sample-phone', { full: true }); lab.ok('nothing runs off the side', !(await lab.sideways(P)).length, await lab.sideways(P));
  await P.fill('#question', 'How do I start?'); await P.click('#ask'); await lab.wait(2500); lab.note(await st(P)); await lab.voice.drop(); await lab.wait(1500); lab.note('voice dropped', await st(P)); await lab.shot(P, 'sample-phone-after');
  const I = await sample(lab, { size: 'ipad' }); await lab.shot(I, 'sample-ipad');
  const n = lab.voice.calls.length; for (let i = 0; i < 16; i++) { await I.fill('#question', 'Question ' + i); await I.click('#ask'); await lab.until(I, () => !document.getElementById('ask').disabled, null, 9000); } lab.note('after sixteen questions', await st(I));
  const t = Date.now(); await lab.voice.ask(' one more'); await lab.wait(1500); lab.note('by voice', said(lab, t), await st(I)); await lab.shot(I, 'sample-used-up');
  lab.voice.refuse = 429; const R = await sample(lab, { live: false }); await lab.wait(5000); lab.note('voice busy', await st(R)); lab.voice.refuse = null; await R.click('#start'); await lab.until(R, () => /Listening/.test(document.getElementById('liveStatus').textContent), null, 12000); lab.note('tried again', await st(R));
  none(lab, P); none(lab, I); none(lab, R);
}
sizesAndTrouble.limit = 200000;
