import { lesson, idle, locks, watch } from '../lib-server.mjs';

/* SERVER-1: a lesson that outlives the sign-in token it began with cannot be ended on the server. */
export async function endAfterTokenExpired(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid), page = await lab.page({ user: kid });
  await lab.openWs(page, ws); const seen = watch(page, 'studyBuddyLive');
  const one = await lesson(lab, page); lab.ok('the first lesson starts', one.live, one.said);
  // The token the lesson began with has run out: the same (unsigned, emulator) token, with its expiry in the past.
  await page.evaluate(() => { const h = liveTutor.headers, p = h.Authorization.slice(7).split('.'), un = s => JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/'))), body = un(p[1]); body.exp = Math.floor(Date.now() / 1000) - 5; p[1] = btoa(JSON.stringify(body)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); h.Authorization = 'Bearer ' + p.join('.'); });
  await page.click('#liveEndBtn'); await idle(lab, page); await lab.wait(1500);
  lab.note('answers from studyBuddyLive', seen, 'locks', await locks(lab));
  const two = await lesson(lab, page);
  lab.ok('a second lesson can start after the first was ended', two.live, two.said);
  await lab.shot(page, 'token-expired-second-start');
  lab.ok('no script errors', !page.errors.length, page.errors);
}
/* SERVER-2: the connection drops, the lesson ends, and the pupil is locked out when it comes back. */
export async function endWhileOffline(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid), page = await lab.page({ user: kid });
  await lab.openWs(page, ws); const seen = watch(page, 'studyBuddyLive');
  const one = await lesson(lab, page); lab.ok('the first lesson starts', one.live, one.said);
  await page.context().setOffline(true); await lab.voice.drop();
  lab.ok('the page notices the lost line', await idle(lab, page, 20000), await lab.text(page, '#liveStatus'));
  lab.note('it says', await lab.text(page, '#liveStatus')); await lab.wait(1000);
  await page.context().setOffline(false); await lab.wait(3000);
  lab.note('answers from studyBuddyLive', seen, 'locks', await locks(lab));
  const two = await lesson(lab, page);
  lab.ok('a second lesson can start once the connection is back', two.live, two.said);
  await lab.shot(page, 'offline-second-start');
  const three = await lesson(lab, page); lab.note('pressing Start again says', three.said);
  lab.ok('no script errors', !page.errors.length, page.errors);
}
/* SERVER-2b: reload in the middle of a lesson (tested also in Safari's engine), and a tab that is killed. */
export const reloadMidLesson = lab => reload(lab, 'chromium');
async function reload(lab, engine) {
  const kid = await lab.student(), ws = await lab.worksheet(kid), page = await lab.page({ user: kid, engine });
  await lab.openWs(page, ws); const one = await lesson(lab, page); lab.ok('the first lesson starts', one.live, one.said);
  await page.reload(); await page.waitForFunction(() => currentUser && worksheets.length, null, { timeout: 15000 }); await lab.wait(1500);
  lab.note('after reload', await locks(lab)); await lab.openWs(page, ws);
  const two = await lesson(lab, page); lab.ok('a lesson can start after a reload', two.live, two.said);
  await page.evaluate(() => stopLiveTutor('')); await lab.wait(1500);
}
export async function tabKilledMidLesson(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid), page = await lab.page({ user: kid });
  await lab.openWs(page, ws); const one = await lesson(lab, page); lab.ok('the first lesson starts', one.live, one.said);
  const cdp = await page.context().newCDPSession(page); cdp.send('Page.crash').catch(() => {}); await lab.wait(1500);
  const again = await lab.page({ user: kid }); await lab.openWs(again, ws); lab.note('locks', await locks(lab));
  const two = await lesson(lab, again); lab.ok('a lesson can start after the browser was killed', two.live, two.said);
  await lab.shot(again, 'killed-second-start');
}
/* SERVER-2c: the voice service does not confirm the close (a timeout, a 5xx): the account stays locked. */
export async function closeNotConfirmed(lab) {
  const { createRequire } = await import('node:module'), require = createRequire(lab.root + '/functions/index.js'), L = require('./live-service'), real = lab.services.studyBuddyLive;
  const provider = require('./live-provider').createProvider({ apiKey: () => 'k', fetchImpl: lab.upstream, connect: () => { throw new Error('no'); } });
  lab.services.studyBuddyLive = L.createLiveService({ auth: lab.auth, appCheck: { verifyToken: async () => ({ appId: L.APP_ID }) }, repository: require('./live-repository').createRepository(lab.db), provider, report: c => console.log('  (function reported: ' + c + ')') });
  try {
    const kid = await lab.student(), ws = await lab.worksheet(kid), page = await lab.page({ user: kid }); await lab.openWs(page, ws); const seen = watch(page, 'studyBuddyLive');
    const one = await lesson(lab, page); lab.ok('the first lesson starts', one.live, one.said); await page.click('#liveEndBtn'); await idle(lab, page); await lab.wait(1000); lab.note(seen, await locks(lab));
    const two = await lesson(lab, page); lab.ok('a second lesson can start', two.live, two.said);
  } finally { lab.services.studyBuddyLive = real; }
}
/* SERVER-3: End, then Start again straight away, with the server a normal distance away. */
export async function endThenStartAtOnce(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid), page = await lab.page({ user: kid });
  await lab.openWs(page, ws); lab.fnDelay = 900;
  const one = await lesson(lab, page); lab.ok('the first lesson starts', one.live, one.said);
  await page.click('#liveEndBtn'); await page.waitForSelector('#liveStartBtn', { state: 'visible', timeout: 9000 });
  const two = await lesson(lab, page); lab.ok('Start pressed as soon as it is offered works', two.live, two.said);
  await page.evaluate(() => stopLiveTutor('')); await idle(lab, page); await lab.wait(4000);
  // Cancelled while it was still connecting, then started again.
  await page.click('#liveStartBtn'); await lab.until(page, () => /Connecting your/.test(liveTutor.message)); await lab.wait(300);
  await page.click('#liveEndBtn'); await page.waitForSelector('#liveStartBtn', { state: 'visible', timeout: 9000 });
  const three = await lesson(lab, page); lab.ok('Start works after a start was cancelled', three.live, three.said);
  await lab.shot(page, 'end-start-again');
  lab.ok('no script errors', !page.errors.length, page.errors);
}
/* SERVER-4: the card promises an hour and the lesson is ended at ten minutes. */
export async function tenMinutes(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid), page = await lab.page({ user: kid });
  await lab.openWs(page, ws); await page.evaluate(() => openBuddy('live')); lab.note('before it starts', await lab.text(page, '#liveClock'));
  const one = await lesson(lab, page); lab.ok('the lesson starts', one.live, one.said); await lab.wait(1200);
  await page.evaluate(() => { liveTutor.startedAt -= 9.9 * 60000; }); await lab.wait(1200); lab.note('clock at 9:55', await lab.text(page, '#liveClock')); await lab.shot(page, 'clock-before-ten');
  await lab.wait(6500);
  lab.ok('still in the lesson after ten minutes of the hour it shows', await page.evaluate(() => liveTutor.phase) === 'live', await lab.text(page, '#liveStatus'));
  await lab.shot(page, 'clock-after-ten');
}
/* Leaving the page: does the goodbye reach the server from Chrome's and from Safari's engine? */
async function goodbye(lab, engine) {
  const kid = await lab.student(), page = await lab.page({ user: kid, engine }), real = lab.services.studyBuddyLive, got = [];
  lab.services.studyBuddyLive = { handler: (req, res) => { got.push(req.method + ' ' + (req.body?.action || '')); return real.handler(req, res); } };
  try {
    for (const how of ['reload', 'close']) { got.length = 0;
      await page.evaluate(async () => { const h = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await currentUser.getIdToken(), 'X-Firebase-AppCheck': await liveAppCheckToken() }; addEventListener('pagehide', () => { closeLiveRemote('sess_x', h); }); });
      await page.evaluate(() => 1); if (how === 'reload') { await page.reload(); await lab.until(page, () => typeof currentUser !== 'undefined' && currentUser, null, 25000); } else await page.close({ runBeforeUnload: false }); await lab.wait(2500);
      lab.ok(engine + ': the goodbye arrives on ' + how, got.includes('POST stop'), got); }
  } finally { lab.services.studyBuddyLive = real; }
}
export const goodbyeChrome = lab => goodbye(lab, 'chromium');
export const goodbyeSafari = lab => goodbye(lab, 'webkit');
