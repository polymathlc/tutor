import { reply, quiet, fresh, said, saidBy, status, idle } from '../live-help.mjs';
import { LINE, micSpy } from '../voice-help.mjs';
/* The same steps in v1.107.0 (qa/old) and today, with every server call 400 ms away. */
async function run(lab, name, path) {
  const kid = await lab.student(), id = await lab.worksheet(kid), out = {}; reply(lab, LINE);
  const page = await lab.page({ user: kid, path, init: micSpy }), calls = [];
  page.on('request', r => { if (/cloudfunctions|127\.0\.0\.1:\d+\/studyBuddy/.test(r.url()) && r.method() === 'POST') { let a = ''; try { a = JSON.parse(r.postData()).action; } catch {} calls.push([Date.now(), r.url().split('/').pop(), a]); } });
  await lab.openWs(page, id); lab.fnDelay = 400; await page.evaluate(() => openBuddy('live')); await lab.wait(2500);
  const since = async (what, from, go, until) => { const n = calls.length, t = Date.now(); await go(); await until(); out[what] = Date.now() - t; const c = calls.slice(n).map(([at, f, a]) => f.replace('studyBuddy', '') + ':' + a + '@' + (at - t)); lab.note(name, what, out[what] + ' ms', c); };
  await since('Start to listening', 0, () => page.click('#liveStartBtn'), () => lab.until(page, () => liveTutor.phase === 'live', null, 20000));
  await lab.wait(5000);
  for (const q of [' help me with question 1', ' I still do not get it', ' what is a remainder']) { await fresh(lab); const t = Date.now(); await since('ask' + q, 0, () => lab.voice.ask(q), () => saidBy(lab, t)); await quiet(lab, page); }
  { const t = Date.now(); await since('say that again', 0, () => lab.voice.ask(' say that again'), () => saidBy(lab, t)); await quiet(lab, page); }
  await lab.wait(500); await since('End to Start shown', 0, () => page.click('#liveEndBtn'), () => page.locator('#liveStartBtn').waitFor({ state: 'visible' }));
  await since('Start again at once', 0, () => page.click('#liveStartBtn'), () => lab.until(page, () => liveTutor.phase === 'live', null, 20000)); await lab.wait(500);
  await page.click('#liveEndBtn'); await idle(lab, page); await page.context().close(); lab.fnDelay = 0; return out;
}
export async function thenAndNow(lab) {
  const a = await run(lab, 'v1.107.0', '/qa/old/index.html'), b = await run(lab, 'today', '/index.html'); lab.note('before', a); lab.note('today', b);
  for (const k of Object.keys(a)) lab.ok(k + ': no slower by a whole trip', b[k] <= a[k] + 350, { before: a[k], today: b[k] });
}
thenAndNow.limit = 200000;
