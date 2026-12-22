import { publishSample, sample, sampleState } from '../voice-help.mjs';
import { status } from '../live-help.mjs';
export async function safari(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid); const page = await lab.page({ user: kid, size: 'ipad', engine: 'webkit' }); await lab.openWs(page, id); await page.evaluate(() => openBuddy('live')); await lab.wait(400); await lab.shot(page, 'webkit-live');
  lab.note(await page.evaluate(() => ({ rtc: !!window.RTCPeerConnection, md: !!navigator.mediaDevices, rec: !!window.MediaRecorder, mic: !document.getElementById('speakToolBtn').hidden }))); await page.click('#liveStartBtn'); await lab.wait(3000); lab.note(await status(page)); await page.evaluate(() => openBuddy('chat')); lab.note('chat mic shown', await page.locator('#chatMicBtn').isVisible()); lab.ok('no script errors', !page.errors.length, page.errors);
  await publishSample(lab); const S = await sample(lab, { live: false, size: 'ipad', engine: 'webkit' }); await lab.wait(4000); lab.note(await sampleState(S)); await lab.shot(S, 'webkit-sample'); await S.fill('#question', 'How?'); await S.click('#ask'); await lab.wait(2500); lab.note(await sampleState(S)); lab.ok('no script errors', !S.errors.length, S.errors);
}
