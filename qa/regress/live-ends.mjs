/* Live lessons: however one ends, the next one starts, and the account never holds two paid calls. */
import { begin, go, status, idle, held, openCalls, settled, noErrors } from '../live-help.mjs';

export async function endedWhileOffline(lab) {
  const { page, id } = await begin(lab);
  await page.context().setOffline(true); await page.click('#liveEndBtn'); await idle(lab, page);
  lab.ok('the server has not heard', (await held(lab)).locks === 1);
  await page.context().setOffline(false);
  await settled(lab, 'back online, without anybody pressing anything', page);
  lab.ok('and a new lesson starts', await go(lab, page, 9000), await status(page));
  // The same again, and this time Start is pressed before the page has caught up.
  await page.context().setOffline(true); await page.click('#liveEndBtn'); await idle(lab, page); await page.evaluate(() => { liveUnclosedSoon = () => {}; }); await page.context().setOffline(false);
  lab.ok('Start straight after the connection is back works', await go(lab, page, 9000), await status(page)); lab.ok('one paid call', openCalls(lab) === 1, lab.voice.calls);
  // …and over a reload.
  await page.context().setOffline(true); await page.click('#liveEndBtn'); await idle(lab, page); await page.context().setOffline(false); await page.reload(); await lab.again(page);
  await settled(lab, 'opening the app again finishes what the last page could not', page); noErrors(lab, page);
}

export async function theSignInRanOut(lab) {
  const { page } = await begin(lab);
  await page.evaluate(() => { const h = liveTutor.headers, p = h.Authorization.slice(7).split('.'), un = s => JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/'))), b = un(p[1]); b.exp = Math.floor(Date.now() / 1000) - 5; p[1] = btoa(JSON.stringify(b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); h.Authorization = 'Bearer ' + p.join('.'); });
  await page.click('#liveEndBtn'); await idle(lab, page); await settled(lab, 'ended after the sign-in it began with ran out', page);
  lab.ok('a new lesson starts', await go(lab, page, 9000), await status(page)); noErrors(lab, page);
}

export async function theTabWasKilled(lab) {
  const { page, kid, id } = await begin(lab);
  page.context().newCDPSession(page).then(c => c.send('Page.crash')).catch(() => {}); await lab.wait(800);
  const { page: again } = await begin(lab, { user: kid, id });
  lab.ok('the lost call was closed for the new one', openCalls(lab) === 1 && lab.voice.calls[0].closedBy === 'server', lab.voice.calls.map(c => c.closedBy)); lab.ok('one lock, one session', JSON.stringify(await held(lab)) === '{"sessions":1,"locks":1}', await held(lab));
  noErrors(lab, again);
}

export async function theNewestDeviceWins(lab) {
  const { page: ipad, kid, id } = await begin(lab, { release: 'published' }); const { page: laptop } = await begin(lab, { user: kid, id, size: 'laptop' });
  lab.ok('the older one ends', await idle(lab, ipad)); lab.ok('…and says where the lesson went', await lab.until(ipad, () => /another device/.test(document.getElementById('liveStatus').textContent), null, 5000), await status(ipad));
  await lab.wait(300); lab.ok('the newer one goes on', await laptop.evaluate(() => liveTutor.phase === 'live'), await status(laptop)); lab.ok('one paid call', openCalls(lab) === 1);
  await laptop.click('#liveEndBtn'); await settled(lab, 'after both', laptop); noErrors(lab, ipad); noErrors(lab, laptop);
}

export async function startAgainAtOnce(lab) {
  // The server is a long way off, and a goodbye takes longer than a child does.
  const real = lab.services.studyBuddyLive; lab.services.studyBuddyLive = { handler: async (req, res) => { if (req.body?.action) await lab.wait(req.body.action === 'stop' ? 1500 : 900); return real.handler(req, res); } };
  try {
  const { page } = await begin(lab, { start: false });
  lab.ok('a lesson starts', await go(lab, page), await status(page));
  await page.click('#liveEndBtn'); await page.locator('#liveStartBtn').waitFor({ state: 'visible' });
  lab.ok('End, then Start at once', await go(lab, page), await status(page)); lab.ok('one paid call', openCalls(lab) === 1);
  await page.click('#liveEndBtn'); await idle(lab, page);
  await page.click('#liveStartBtn'); await lab.until(page, () => /Connecting your/.test(liveTutor.message)); await lab.wait(800); await page.click('#liveEndBtn'); await page.locator('#liveStartBtn').waitFor({ state: 'visible' });
  lab.ok('changed their mind while it connected, then Start', await go(lab, page), await status(page)); await lab.wait(1500); lab.ok('one paid call', openCalls(lab) === 1, lab.voice.calls.length);
  await page.click('#liveEndBtn'); await settled(lab, 'at the end', page); noErrors(lab, page);
  } finally { lab.services.studyBuddyLive = real; }
}

/* The voice service does not confirm a close. The pupil is not held up by it, and the call is closed by whoever comes next. */
export async function aCloseThatIsNotConfirmed(lab) {
  const require = lab.require, L = require('./live-service'), real = lab.services.studyBuddyLive, P = require('./live-provider'), up = P.createProvider({ apiKey: () => 'k', fetchImpl: lab.upstream, connect: () => { throw new Error('no line'); } });
  const wrap = close => L.createLiveService({ auth: lab.auth, appCheck: { verifyToken: async () => ({ appId: L.APP_ID }) }, repository: require('./live-repository').createRepository(lab.db), provider: { create: up.create, close }, report: () => {} });
  const closed = []; try {
    lab.services.studyBuddyLive = wrap(up.close); const { page } = await begin(lab);
    await page.click('#liveEndBtn'); await idle(lab, page); lab.ok('the account is free', await (async () => { for (let i = 0; i < 40; i++) { if (!(await held(lab)).locks) return true; await lab.wait(100); } })());
    lab.ok('the call is still on record', (await held(lab)).sessions === 1);
    lab.ok('a new lesson starts', await go(lab, page), await status(page));
    lab.services.studyBuddyLive = wrap(async id => { closed.push(id); }); await page.click('#liveEndBtn'); await idle(lab, page);
    // Somebody else's lesson, a minute on. (A new instance: one looks for old calls at most every ten seconds.)
    lab.services.studyBuddyLive = wrap(async id => { closed.push(id); }); const other = await lab.student({ name: 'Mei Lin' }); for (const d of (await lab.db.collection('studyBuddyLiveSessions').get()).docs) await d.ref.update({ cleanupAt: Date.now() - 1 }).catch(() => {});   // one closed this moment is gone already
    const { page: second } = await begin(lab, { user: other }); lab.ok('every old call was closed in the end', new Set(closed).size === 2, closed); lab.ok('only the new lesson is on record', (await held(lab)).sessions === 1, await held(lab)); noErrors(lab, page); noErrors(lab, second);
  } finally { lab.services.studyBuddyLive = real; }
}
