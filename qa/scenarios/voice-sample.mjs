import { publishSample, sample, sampleState as st, LINE, micSpy } from '../voice-help.mjs';
import { said, words, saidBy, reply, openCalls } from '../live-help.mjs';
const none = (lab, S) => lab.ok('no script errors', !S.errors.length, S.errors);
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
