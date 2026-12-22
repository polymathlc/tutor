import { status, clean, leases, locks, reply, ask, micsOpen, go } from '../live-help.mjs';
const toneMic = () => { window.__mics = []; if (!navigator.mediaDevices) return; navigator.mediaDevices.getUserMedia = async () => { const c = new AudioContext(), o = c.createOscillator(), d = c.createMediaStreamDestination(); o.connect(d); o.start(); window.__mics.push(d.stream); return d.stream; }; };
export async function safari(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid), page = await lab.page({ user: kid, size: 'ipad', engine: 'webkit', init: toneMic }); await lab.until(page, () => worksheets.length, null, 20000); await lab.openWs(page, id); await page.evaluate(() => openBuddy('live')); await lab.wait(400);
  page.on('pageerror', e => lab.note('page error', e.message)); lab.note('has', await page.evaluate(() => ({ rtc: typeof RTCPeerConnection, md: !!navigator.mediaDevices, secure: isSecureContext, timeout: typeof AbortSignal.timeout }))); await lab.shot(page, 'safari-live-tab');
  const up = await go(lab, page, 12000).catch(e => (lab.note(e.message.split('\n')[0]), false)); lab.note('started', up, await status(page)); await lab.shot(page, 'safari-started');
  if (up) {  reply(lab, 'Three equal groups hold 72 beads altogether. What would you do to find one group?'); lab.note(await ask(lab, page, ' Is my working for question 1 right')); await lab.shot(page, 'safari-answer'); await page.goto('about:blank'); await lab.wait(2500); lab.ok('Safari: leaving the page gives the lease back', !(await leases(lab)) && !(await locks(lab)), [await leases(lab), await locks(lab)]); }
  lab.note('errors', page.errors);
}
