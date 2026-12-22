import { PAPER, goodAi, DONE, inkOn, markIt } from '../story-kit.mjs';
/* Safari: a pupil who marks a paper is never signed out by herself. */
export async function nobodyIsSignedOutWhileMarking(lab) {
  let out = 0, n = 0; const pdf = await lab.pdf(PAPER); goodAi(lab);
  const one = async k => {
    lab.engine = 'webkit'; const u = await lab.student({ name: 'Tan Mei Lin' }), id = await lab.worksheet(u, { pdf, body: { ...DONE, annotations: [inkOn(1), inkOn(2), inkOn(3)] } });
    const page = await lab.page({ user: u, size: 'ipad', signIn: false }), log = []; const t0 = Date.now(); page.setDefaultTimeout(9000);
    page.on('framenavigated', f => log.push([Date.now() - t0, 'nav ' + f.url()])); page.on('crash', () => log.push([Date.now() - t0, 'CRASH'])); page.on('response', async r => { if (/:9099/.test(r.url()) && r.request().method() !== 'OPTIONS') log.push([Date.now() - t0, r.status() + ' ' + r.url().split('?')[0].slice(-40) + (r.status() > 299 ? ' ' + (await r.text().catch(() => '')).slice(0, 200) : '')]); }); page.on('requestfailed', r => { if (/:9099/.test(r.url())) log.push([Date.now() - t0, 'failed ' + r.url().slice(0, 90) + ' ' + r.failure()?.errorText]); });
    await page.evaluate(() => { window.__out = []; const s = auth.signOut.bind(auth); auth.signOut = () => { window.__out.push('signOut called: ' + new Error().stack.split('\n').slice(0, 5).join(' < ')); return s(); }; auth.onAuthStateChanged(x => { window.__out.push('auth: ' + (x ? x.uid : 'NOBODY') + ' at ' + Math.round(performance.now())); }); });
    await lab.signIn(page); await lab.openWs(page, id); await markIt(lab, page).catch(e => log.push(['mark', e.message.split('\n')[0]])); await lab.wait(4000); n++;
    const s = await page.evaluate(() => ({ u: currentUser && currentUser.uid, o: window.__out })); if (!s.u) { out++; lab.note('SIGNED OUT', k, s, log); await lab.shot(page, 'soak-' + k); } await page.context().close();
  };
  for (let r = 0; r < 8; r++) { await Promise.all([0, 1, 2].map(k => one(r + '.' + k).catch(e => lab.note('x', r, k, e.message.split('\n')[0])))); if (out > 2) break; }
  lab.ok('nobody was signed out in ' + n + ' lives', !out, out);
}
nobodyIsSignedOutWhileMarking.limit = 330000;
