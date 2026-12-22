import { begin, go, status, said, saidBy, quiet, ask, reply, noErrors, clean, micsOpen, leases, locks, through } from '../live-help.mjs';

/* LIVE-3: the clock says an hour, the lesson ends at ten minutes. */
async function tenMinutes(lab, release) {
  const { page } = await begin(lab, { release });
  lab.note('before', await lab.text(page, '#liveClock'));
  await page.evaluate(() => { liveTutor.startedAt = Date.now() - (9 * 60 + 57) * 1000; }); await lab.wait(1300);
  const clock = await lab.text(page, '#liveClock'); await lab.shot(page, release + '-clock-near-ten');
  await lab.wait(4500);
  lab.ok(release + ' the lesson is still going at 10:01 when the clock says ' + clock, await page.evaluate(() => liveTutor.phase === 'live'), await status(page));
  await lab.shot(page, release + '-after-ten'); noErrors(lab, page);
}
export async function clockClassic(lab) { await tenMinutes(lab, 'classic'); }
export async function clockPublished(lab) { await tenMinutes(lab, 'published'); }

/* LIVE-4: a lesson that ends while the network is away locks the account. */
export async function lockedOutAfterWifiDrop(lab) {
  const { page, kid, id } = await begin(lab);
  await page.context().setOffline(true); await lab.wait(300); await page.click('#liveEndBtn'); await lab.until(page, () => liveTutor.phase === 'idle'); await lab.wait(1500);
  await page.context().setOffline(false); await lab.wait(3000);
  lab.note('leases, locks', await leases(lab), await locks(lab), 'mics', await micsOpen(page));
  lab.ok('back online, a new lesson starts', await go(lab, page, 8000), await status(page)); await lab.shot(page, 'locked-out');
  // The same, with the page reloaded, is no way round it.
  await page.reload(); await lab.until(page, () => currentUser && worksheets.length, null, 20000); await lab.openWs(page, id); await page.evaluate(() => openBuddy('live')); await lab.wait(300);
  lab.ok('after a reload, a new lesson starts', await go(lab, page, 8000), await status(page));
  noErrors(lab, page);
}
export async function reloadAndSwipeAway(lab) {
  const { page, kid, id } = await begin(lab);
  await page.reload(); await lab.wait(2500); lab.ok('a reload mid-lesson gives the lease back', !(await leases(lab)) && !(await locks(lab)), [await leases(lab), await locks(lab)]);
  await lab.until(page, () => currentUser && worksheets.length, null, 20000); await lab.openWs(page, id); await page.evaluate(() => openBuddy('live')); await lab.wait(300);
  lab.ok('a lesson starts after the reload', await go(lab, page, 8000), await status(page));
  // the tab is closed
  const other = await page.context().newPage(); await page.close({ runBeforeUnload: false }); await lab.wait(3000);
  lab.ok('closing the tab gives the lease back', !(await leases(lab)) && !(await locks(lab)), [await leases(lab), await locks(lab)]); await other.close();
}

/* LIVE-5: End, then Start again at once. The stop takes a second and a half to come back. */
export async function startAgainStraightAway(lab) {
  lab.fn.studyBuddyLive = async (body, req) => { if (body.action === 'stop') await lab.wait(1500); return through(lab, 'studyBuddyLive', req); };
  const { page } = await begin(lab);
  await page.click('#liveEndBtn'); await page.locator('#liveStartBtn').waitFor({ state: 'visible' });
  lab.ok('End then Start: the second lesson starts', await go(lab, page, 9000), await status(page)); await lab.shot(page, 'end-start');
  await page.evaluate(() => stopLiveTutor('')); await lab.wait(3500);
  // changing your mind while it connects
  lab.fn.studyBuddyLive = async (body, req) => { if (body.action === 'start') await lab.wait(1200); return through(lab, 'studyBuddyLive', req); };
  await page.click('#liveStartBtn'); await lab.until(page, () => /Connecting/.test(document.getElementById('liveStatus').textContent)); await lab.wait(1000); await page.click('#liveEndBtn'); await page.locator('#liveStartBtn').waitFor({ state: 'visible' });
  lab.ok('Start, End, Start: the lesson starts', await go(lab, page, 9000), await status(page));
  await page.evaluate(() => stopLiveTutor('')); await clean(lab, page, 'after start, end, start'); noErrors(lab, page);
}

/* The sign-in pass a lesson started with is used to end it, however old it has become. */
export async function endAfterPassExpires(lab) {
  const { page } = await begin(lab, { start: false });
  await page.evaluate(() => { const real = currentUser.getIdToken.bind(currentUser); let first = true; currentUser.getIdToken = async f => { const t = await real(f); if (!first) return t; first = false; const [h, p] = t.split('.'), b = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/'))); b.exp = Math.floor(Date.now() / 1000) + 14; return h + '.' + btoa(JSON.stringify(b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') + '.'; }; });
  lab.ok('the lesson starts on a pass with 14 s left', await go(lab, page), await status(page)); await lab.wait(15000);
  await page.click('#liveEndBtn'); await lab.until(page, () => liveTutor.phase === 'idle'); await lab.wait(1500);
  await clean(lab, page, 'ended after the pass ran out'); lab.ok('a new lesson starts', await go(lab, page, 8000), await status(page)); noErrors(lab, page);
}

/* Every other way a lesson ends. */
export async function waysToEnd(lab) {
  const { page, kid, id } = await begin(lab); const id2 = await lab.worksheet(kid, { name: 'Second paper' }); await page.evaluate(() => loadWorksheets()); lab.ai.times.respFirst = 1500;
  const again = async what => lab.ok(what + ': starts again', await go(lab, page, 9000), await status(page));
  await page.click('#liveEndBtn'); await clean(lab, page, 'End'); await again('after End');
  await lab.voice.ask(' Is my working for question 1 right'); await lab.wait(500); let since = Date.now(); await page.click('#liveEndBtn'); await clean(lab, page, 'End while a reply is on its way'); await lab.wait(2500); lab.ok('nothing more is said after End', !said(lab, since).length, said(lab, since)); await again('after that');
  await page.evaluate(() => document.querySelector('.bTab[data-bpane="chat"]').click()); await clean(lab, page, 'switch to Ask'); lab.ok('Ask is showing', await page.locator('#chatInput').isVisible()); await page.evaluate(() => document.querySelector('.bTab[data-bpane="live"]').click()); await lab.wait(200); await again('after Ask');
  await page.evaluate(() => { wsMeta.guidance = 'nudge'; }); await lab.until(page, () => liveTutor.phase === 'idle', null, 6000); lab.note('help level', await status(page)); await clean(lab, page, 'help level changed'); await page.evaluate(() => { wsMeta.guidance = 'method'; }); await again('after the help level');
  await lab.openWs(page, id2); await page.evaluate(() => openBuddy('live')); await clean(lab, page, 'another worksheet opened'); lab.note('status on the new paper', await status(page)); await again('on the second paper');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await clean(lab, page, 'tab hidden'); await page.evaluate(() => { delete document.hidden; }); lab.note('after hiding', await status(page)); await again('after hiding');
  await page.locator('#backBtn').first().click().catch(e => lab.note(e.message)); await clean(lab, page, 'worksheet closed'); lab.note('view', await page.evaluate(() => view)); await lab.openWs(page, id); await page.evaluate(() => openBuddy('live')); await lab.wait(200); await again('after closing the paper');
  await page.evaluate(() => auth.signOut()); await clean(lab, page, 'signed out'); await lab.shot(page, 'signed-out'); noErrors(lab, page);
}
waysToEnd.limit = 200000;
/* Outside my area: every open of a worksheet ends in a ReferenceError, and "Start it" on a class paper says it failed. */
export async function startAClassPaper(lab) {
  const t = await lab.teacher(), tid = await lab.worksheet(t, { name: 'Class paper' }), src = (await lab.db.collection('tutorWorksheets').doc(tid).get()).data();
  await lab.db.collection('tutorAssignments').doc('as1').set({ name: 'Class paper', level: 'P5', subject: 'math', guidance: 'method', active: true, storagePath: src.storagePath, pageCount: 3, createdAt: lab.Timestamp.now(), updatedAt: lab.Timestamp.now(), worksheetId: tid });
  const kid = await lab.student(), page = await lab.page({ user: kid }); await lab.wait(1500);
  await page.evaluate(() => { window.__t = []; const real = toast; toast = function (m) { window.__t.push(String(m)); return real.apply(this, arguments); }; });
  await page.evaluate(() => startAssignment('as1')); await lab.wait(2500); lab.note('toasts', await page.evaluate(() => window.__t));
  lab.ok('a class paper that opened does not say it could not be started', !(await page.evaluate(() => window.__t)).some(m => /could not be started/.test(m)), await page.evaluate(() => window.__t)); await lab.shot(page, 'start-class-paper');
}
