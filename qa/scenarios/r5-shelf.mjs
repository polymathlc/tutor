/* The shelf on an ordinary home line (10 Mbit/s): three papers, then three weeks of them, each written on by hand. */
import { KEY } from '../help-marking.mjs';
/* About ten lines of handwriting a page, as an iPad's pencil gives it: many points a letter. */
const hand = (pages, perPage) => { const out = []; let n = 0; for (let p = 1; p <= pages; p++) for (let s = 0; s < perPage; s++) { const x0 = 60 + (s % 40) * 12, y0 = 120 + Math.floor(s / 40) * 60; out.push({ id: 'w' + n++, page: p, type: 'pen', color: '#1A1A1A', width: 3, points: Array.from({ length: 22 }, (_, i) => ({ x: Math.round((x0 + Math.sin(i / 3 + s) * 5 + i * 0.3) * 100) / 100, y: Math.round((y0 + Math.cos(i / 2.3 + s) * 8) * 100) / 100 })) }); } return out; };
export async function theShelfAfterThreeWeeks(lab) {
  const pdf = await lab.pdf(3), ann = hand(3, 170), body = { annotations: ann, hints: [], chat: [], marking: { items: [] }, key: KEY }; lab.note('one paper is ' + Math.round(JSON.stringify(body).length / 1000) + ' KB, ' + ann.length + ' pen strokes on 3 pages');
  const out = {};
  for (const n of [3, 21]) {
    const kid = await lab.student({ name: n === 3 ? 'First Week' : 'Third Week' }); for (let i = 0; i < n; i++) await lab.worksheet(kid, { name: 'Paper ' + (i + 1), pdf, body });
    const page = await lab.page({ user: kid, size: 'ipadWide', signIn: false }), c = await page.context().newCDPSession(page); let bytes = 0; const db = new Set(); await c.send('Network.enable'); c.on('Network.requestWillBeSent', e => { if (/:8080/.test(e.request.url)) db.add(e.requestId); }); c.on('Network.dataReceived', e => { if (db.has(e.requestId)) bytes += e.dataLength; });
    await c.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 1.25e6, uploadThroughput: 0.6e6 });
    const shelf = () => lab.until(page, k => worksheetsLoaded && worksheets.length === k && document.querySelectorAll('#wsList .wsCard').length > 0, n, 60000); let t = Date.now(); await lab.signIn(page); await shelf(); const r = out[n] = { signIn: Date.now() - t, signInKB: Math.round(bytes / 1000) }; await lab.wait(2500);
    await lab.shot(page, 'shelf-' + n); const id = await page.evaluate(() => worksheets[0].id); await page.evaluate(i => openWorksheet(i), id); await lab.wsReady(page); await lab.wait(1500);
    r.back = []; for (let k = 0; k < 3; k++) { bytes = 0; await page.evaluate(() => { window.__list = 0; const j = loadWorksheets; }); t = Date.now(); const before = await page.evaluate(() => _listSeq); await page.click('#backBtn'); await lab.until(page, () => view === 'home'); const seen = Date.now() - t; await page.evaluate(() => _listJob); r.back.push({ home: seen, fresh: Date.now() - t, KB: Math.round(bytes / 1000), reads: await page.evaluate(b => _listSeq - b, before) }); if (k < 2) { await page.evaluate(i => openWorksheet(i), id); await lab.wsReady(page); await lab.wait(800); } }
    lab.note(n + ' papers', r); lab.ok(n + ' papers: no script errors', !page.errors.length, page.errors); await page.context().close();
  }
  lab.ok('the third week signs in about as quickly as the first', out[21].signIn < out[3].signIn + 1500, out); lab.ok('and a press on ← costs about the same', out[21].back[1].KB < out[3].back[1].KB * 2 + 200, [out[3].back, out[21].back]);
}
theShelfAfterThreeWeeks.limit = 180000;
