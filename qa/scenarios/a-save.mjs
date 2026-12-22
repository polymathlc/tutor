import { open, stored, count, at, drag, tapAt, tool, S, slowAck, refuse, normal, clean, settle, pen, body } from '../w.mjs';
const back = async (lab, page, id) => { await lab.until(page, i => worksheets.some(w => w.id === i), id); await lab.openWs(page, id); await lab.wait(900); return page.evaluate(() => annotations.length); };
const kept = (page, id) => page.evaluate(i => { const r = localStorage.getItem('polymath.tutor.unsaved:' + i); return r ? JSON.parse(JSON.parse(r).body).annotations.length : null; }, id);
// Ink drawn while a save is on its way, then the tab is reloaded as soon as the button says Saved.
export async function strokeDuringSaveThenReload(lab) {
  const { page, id } = await open(lab);
  for (const round of [1, 2]) {
    await slowAck(page, 1200, 0);
    const before = await page.evaluate(() => annotations.length);
    await drag(page, 1, [[80, 100 + round * 60], [200, 110 + round * 60]]);
    await page.click('#saveBtn'); await lab.wait(300);
    await drag(page, 1, [[260, 100 + round * 60], [380, 110 + round * 60]]);
    lab.note('round', round, 'while saving', await S(page));
    await lab.until(page, () => document.getElementById('saveBtn').textContent.includes('Saved'));
    const s = await S(page), srv = await count(lab, id);
    lab.ok('the button does not say Saved while a stroke is not saved', s.n === srv, { page: s.n, server: srv, label: s.label, dirty: s.dirty });
    if (round === 1) await lab.shot(page, 'says-saved');
    let asked = false; const d = x => { asked = x.type(); x.accept(); }; page.on('dialog', d);
    await page.reload(); await lab.signIn(page); page.off('dialog', d);
    const after = await back(lab, page, id);
    lab.ok('both strokes are there after the reload (round ' + round + ')', after === before + 2, { before, after, asked });
  }
  clean(lab, page);
}
// The same, but the pupil opens another worksheet from the side bar while the save is on its way.
export async function strokeDuringSaveThenSwitch(lab) {
  const kid = await lab.student(); const other = await lab.worksheet(kid, { name: 'Fractions', body: body() });
  const { page, id } = await open(lab, { kid });
  await slowAck(page, 1800, 0);
  await drag(page, 1, [[80, 160], [200, 170]]); await page.click('#saveBtn'); await lab.wait(300);
  await drag(page, 1, [[260, 160], [380, 170]]);
  await page.click('#filesBtn'); await lab.wait(300); await lab.shot(page, 'side-bar');
  await page.locator('#filesPanel').getByText('Fractions').first().click();
  lab.ok('the other worksheet opens', await lab.until(page, i => currentDocId === i, other));
  await lab.wait(6000);
  lab.ok('both strokes of the first worksheet reached the server', await count(lab, id) === 2, await count(lab, id));
  lab.note('a copy on the device?', await kept(page, id));
  await page.evaluate(i => { openWorksheet(i).catch(() => {}); }, id); await lab.until(page, i => currentDocId === i, id); await lab.wait(800);
  lab.ok('…and are there when it is opened again', await page.evaluate(() => annotations.length) === 2, await page.evaluate(() => annotations.length));
  clean(lab, page);
}
// A save that is refused after the pupil has moved on: whose work is kept on the device?
export async function refusedSaveAfterSwitch(lab) {
  const kid = await lab.student(); const other = await lab.worksheet(kid, { name: 'Fractions', body: body([pen(1, 60, 60), pen(1, 60, 90), pen(1, 60, 120)]) });
  const { page, id } = await open(lab, { kid });
  await page.evaluate(i => { window.__bad = i; const real = writeBody; writeBody = async (...x) => { if (x[0] !== window.__bad) return real(...x); await new Promise(r => setTimeout(r, 4000)); throw new Error('The service is currently unavailable.'); }; }, id);
  await drag(page, 1, [[80, 160], [200, 170]]);
  await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await lab.wait(500);
  await page.evaluate(i => { openWorksheet(i).catch(() => {}); }, other); await lab.until(page, i => currentDocId === i, other); await lab.wait(5000);
  const k = [await kept(page, id), await kept(page, other)];
  lab.ok('the unsaved worksheet is the one kept on the device', k[0] === 1, { firstWorksheetKept: k[0], openWorksheetKept: k[1] });
  await lab.shot(page, 'refused-after-switch');
  lab.ok('the worksheet now open is not marked Not saved for the other one', !(await S(page)).label.includes('Not saved'), await S(page));
  clean(lab, page);
}
// The tab is put away while a save is on its way and never comes back (an iPad swiped home).
export async function putAwayDuringSave(lab) {
  const { page, id, kid } = await open(lab);
  await slowAck(page, 0, 1500);
  await drag(page, 1, [[80, 160], [200, 170]]); await page.click('#saveBtn'); await lab.wait(300);
  await drag(page, 1, [[260, 160], [380, 170]]);
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  lab.note('kept on the device as it is put away', await kept(page, id), await S(page));
  await lab.until(page, () => !savingNow); await lab.wait(100);
  const k = await kept(page, id), srv = await count(lab, id);
  lab.ok('the second stroke is on the server or on the device when the tab dies', k === 2 || srv === 2, { device: k, server: srv });
  const ctx = page.context(), p2 = await ctx.newPage(); await page.close(); await p2.close();
  const p3 = await lab.page({ user: kid, context: ctx }); let asked = ''; p3.on('dialog', d => { asked = d.message(); d.accept(); });
  const n = await back(lab, p3, id); lab.ok('both strokes are there on coming back', n === 2, { n, asked });
}
// One pupil, the same worksheet on an iPad and a laptop.
export async function twoDevices(lab) {
  const { page: a, id, kid } = await open(lab, { size: 'ipad' });
  const { page: b } = await open(lab, { kid, id, size: 'laptop' });
  await drag(a, 1, [[80, 160], [200, 170]]); await drag(a, 1, [[80, 200], [200, 210]]); lab.ok('iPad saved', await settle(lab, a)); lab.note('server', await count(lab, id));
  await drag(b, 1, [[300, 160], [420, 170]]); lab.ok('laptop saved', await settle(lab, b));
  lab.ok('the iPad strokes are still on the server after the laptop saves', await count(lab, id) === 3, await count(lab, id));
  lab.note('laptop screen', await S(b), 'iPad screen', await S(a)); await lab.shot(b, 'laptop'); await lab.shot(a, 'ipad');
  let asked = ''; a.on('dialog', d => { asked = d.message(); d.accept(); });
  await a.reload(); await lab.signIn(a); const n = await back(lab, a, id);
  lab.ok('the iPad still has its own two strokes after a reload', n >= 2, { n, asked });
  clean(lab, a); clean(lab, b);
}
// The connection drops for real.
export async function wifiDrops(lab) {
  const { page, id } = await open(lab);
  await page.context().setOffline(true);
  await drag(page, 1, [[80, 160], [200, 170]]); await lab.wait(9000);
  const s = await S(page); lab.note('9 s after writing with no connection', s); await lab.shot(page, 'offline');
  lab.ok('the page says the work is not saved', /not saved/i.test(s.label), s.label);
  lab.ok('a copy is on the device', await kept(page, id) === 1, await kept(page, id));
  await drag(page, 1, [[80, 220], [200, 230]]); await lab.wait(500);
  await page.context().setOffline(false);
  const t = Date.now(); let ok = false; while (Date.now() - t < 40000) { if (await count(lab, id) === 2) { ok = true; break; } await lab.wait(500); }
  lab.ok('everything is saved when it comes back', ok, { server: await count(lab, id), s: await S(page) }); lab.note('took ms', Date.now() - t);
  clean(lab, page);
}
// Writing without a pause: is anything saved?
export async function neverPausing(lab) {
  const { page, id } = await open(lab); const t = Date.now(); let first = 0;
  for (let i = 0; Date.now() - t < 30000; i++) { await drag(page, 1, [[60 + (i % 8) * 60, 120 + Math.floor(i / 8) * 40], [100 + (i % 8) * 60, 130 + Math.floor(i / 8) * 40]], 4); await lab.wait(1200); const n = await count(lab, id); if (n && !first) first = Date.now() - t; }
  lab.ok('something is saved within 30 s of steady writing', first > 0, { strokes: (await S(page)).n, server: await count(lab, id) }); lab.note('first save after ms', first);
}
// Typing, a pause, more typing: is the rest saved without leaving the box?
export async function typingAfterAPause(lab) {
  const { page, id } = await open(lab);
  await tool(page, 'text'); await tapAt(page, 1, 100, 160); await page.keyboard.type('72 divided by 3'); lab.ok('first words saved', await settle(lab, page)); await lab.wait(3500);
  lab.note((await stored(lab, id)).annotations.map(a => a.text), await S(page));
  await page.keyboard.type(' is 24 beads in each group', { delay: 30 }); await lab.wait(8000);
  const s = await stored(lab, id);
  lab.ok('the words typed after the pause are saved within 8 s', /24 beads/.test(s.annotations[0]?.text), { saved: s.annotations[0]?.text, state: await S(page) });
  await lab.shot(page, 'typed-after-pause'); clean(lab, page);
}
export async function signOutStraightAfterWriting(lab) {
  const { page, id } = await open(lab, { size: 'laptop' });
  await drag(page, 1, [[80, 160], [200, 170]]); await lab.wait(200);
  const vis = await page.locator('#signOutBtn').isVisible(); lab.note('sign out button on the worksheet screen?', vis);
  if (!vis) { await page.click('#backBtn'); await lab.wait(100); }
  await page.click('#signOutBtn'); await lab.wait(5000);
  const k = await kept(page, id), srv = await count(lab, id);
  lab.ok('the stroke is saved or kept', srv === 1 || k === 1, { server: srv, device: k }); await lab.shot(page, 'signed-out');
}
