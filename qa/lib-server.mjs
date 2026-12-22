/* Shared helpers for the server scenarios. */
export async function lesson(lab, page) {
  await page.evaluate(() => openBuddy('live')); await page.click('#liveStartBtn');
  const live = await lab.until(page, () => liveTutor.phase === 'live' || (liveTutor.phase === 'idle' && !/Allow|Connecting|Ready/.test(liveTutor.message)), null, 20000);
  return { live: live && await page.evaluate(() => liveTutor.phase === 'live'), said: await lab.text(page, '#liveStatus') };
}
export const idle = (lab, page, ms = 9000) => lab.until(page, () => liveTutor.phase === 'idle', null, ms);
export async function locks(lab) { return (await lab.db.collection('studyBuddyLiveLimits').get()).docs.map(d => [d.id.slice(0, 7), d.data().currentLease ? 'LOCKED' : 'free']); }
export function watch(page, name) { const seen = []; page.on('response', r => { if (r.url().endsWith('/' + name) && r.request().method() === 'POST') seen.push(r.status()); }); page.on('requestfailed', r => { if (r.url().endsWith('/' + name) && r.method() === 'POST') seen.push('failed'); }); return seen; }
