import { open, stored, count, drag, tool, S, slowAck, refuse, normal, clean, settle, pen } from '../w.mjs';
const paste = (page, w, h, noise = true) => page.evaluate(async ([w, h, noise]) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (noise) { const d = x.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 110 + 40 * Math.sin(i / 9000) + Math.random() * 60; d.data[i] = v; d.data[i + 1] = v - 10; d.data[i + 2] = v - 30; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }
  else { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c00'; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12); x.fillStyle = '#06c'; x.font = '60px sans-serif'; x.fillText('diagram', 40, h / 2); }
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)), dt = new DataTransfer(); dt.items.add(new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
  document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); return blob.size;
}, [w, h, noise]);
export async function pictures(lab) {
  const { page, id } = await open(lab, { size: 'laptop' });
  await paste(page, 600, 400, false); lab.ok('the picture lands', await lab.until(page, () => annotations.length === 1)); await lab.wait(300); await lab.shot(page, 'picture');
  const g = () => page.evaluate(() => { const a = annotations.find(q => q.type === 'image'); return a && { x: a.x, y: a.y, w: a.w, h: a.h, locked: a.locked, page: a.page }; });
  const a0 = await g(); await drag(page, 1, [[a0.x + 40, a0.y + 40], [a0.x + 90, a0.y + 90]]); const a1 = await g();
  lab.ok('it drags', Math.abs(a1.x - a0.x - 50) < 2 && Math.abs(a1.y - a0.y - 50) < 2, [a0, a1]);
  await drag(page, 1, [[a1.x + a1.w, a1.y + a1.h], [a1.x + a1.w - 90, a1.y + a1.h - 60]]); const a2 = await g(); lab.ok('it resizes and keeps its shape', a2.w < a1.w - 60 && Math.abs(a2.w / a2.h - 1.5) < 0.05, a2);
  await page.click('.picTool >> nth=0'); lab.ok('it locks', (await g()).locked === true);
  await drag(page, 1, [[a2.x + 40, a2.y + 40], [a2.x + 90, a2.y + 90]]); lab.ok('locked: it stays put', (await g()).x === a2.x);
  await tool(page, 'pen'); await drag(page, 1, [[a2.x + 20, a2.y + 50], [a2.x + 120, a2.y + 55]]); await tool(page, 'eraser'); await drag(page, 1, [[a2.x + 60, a2.y + 30], [a2.x + 60, a2.y + 80]], 20);
  lab.ok('the eraser takes the stroke and leaves the locked picture', await page.evaluate(() => annotations.length === 1 && annotations[0].type === 'image'), await page.evaluate(() => annotations.map(a => a.type)));
  await page.click('#undoBtn'); lab.ok('undo brings the stroke back', await page.evaluate(() => annotations.length) === 2);
  await lab.shot(page, 'picture-inked'); lab.ok('saved', await settle(lab, page)); lab.note('server', await count(lab, id)); clean(lab, page);
}
export async function overflowToStorage(lab) {
  const { page, id } = await open(lab);
  const size = await paste(page, 1600, 1200); lab.ok('a photo lands', await lab.until(page, () => annotations.length === 1)); lab.ok('it saves', await settle(lab, page), await S(page));
  const d = (await lab.db.collection('tutorWorksheets').doc(id).get()).data(); lab.note('photo bytes', size, 'body path', d.bodyPath || '-', 'inline', (d.body || '').length); lab.ok('it went to Storage', !!d.bodyPath);
  await tool(page, 'pen'); await slowAck(page, 2500, 0); await drag(page, 1, [[60, 60], [180, 70]]);
  await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await lab.wait(400);
  await page.evaluate(i => { openWorksheet(i).catch(() => {}); }, id); await lab.wsReady(page); lab.note('open again', await S(page));
  await lab.wait(3500); const n = await page.evaluate(() => annotations.length);
  lab.ok('the last stroke is on the page when a heavy worksheet is opened again at once', n === 2, { page: n, server: await count(lab, id) });
  await normal(page); await drag(page, 1, [[300, 60], [380, 70]]); await settle(lab, page); await lab.wait(500);
  lab.ok('…and the server ends with all three', await count(lab, id) === 3, await count(lab, id));
  clean(lab, page);
}
export async function reopenAtOnceSmall(lab) {
  const { page, id } = await open(lab);
  // The write really leaves late: the emulator's own write channel is held back.
  await page.route(/127\.0\.0\.1:8080\/.*Write\/channel/, async r => { await lab.wait(2500); r.continue().catch(() => {}); });
  await drag(page, 1, [[60, 60], [180, 70]]); await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await lab.wait(300);
  await page.evaluate(i => { openWorksheet(i).catch(() => {}); }, id);
  await lab.wsReady(page); await lab.wait(3500); const n = await page.evaluate(() => annotations.length);
  lab.ok('a small worksheet opened again at once has the last stroke', n === 1, { page: n, server: await count(lab, id) });
  await page.unroute(/127\.0\.0\.1:8080\/.*Write\/channel/); await drag(page, 1, [[300, 60], [380, 70]]); await settle(lab, page); await lab.wait(500);
  lab.ok('…and the server ends with both', await count(lab, id) === 2, await count(lab, id));
}
export async function keptOnThisDeviceIsTrue(lab) {
  const { page, id } = await open(lab);
  for (let i = 0; i < 3; i++) { await paste(page, 2000, 1500); await lab.until(page, n => annotations.length === n, i + 1); }
  await settle(lab, page); lab.note('body bytes', await page.evaluate(() => bodyByteLength(worksheetBody())));
  await refuse(page); await tool(page, 'pen'); await drag(page, 1, [[60, 60], [180, 70]]); await lab.until(page, () => saveFails > 0); await lab.wait(300);
  await lab.shot(page, 'not-saved'); const s = await S(page), k = await page.evaluate(i => !!localStorage.getItem('polymath.tutor.unsaved:' + i), id);
  lab.note(s, await page.evaluate(() => document.getElementById('saveBtn').title), await page.evaluate(() => [...document.querySelectorAll('[class*=toast],[id*=toast]')].map(n => n.textContent)));
  lab.ok('it says the work is kept on this device only when it is', k, 'nothing was written to the device');
  clean(lab, page);
}
export async function memoryOfUndo(lab) {
  const { page } = await open(lab, { size: 'laptop' }); await paste(page, 2000, 1500); await lab.until(page, () => annotations.length === 1); await paste(page, 2000, 1500); await lab.until(page, () => annotations.length === 2); await tool(page, 'pen');
  const cdp = await page.context().newCDPSession(page); const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6); };
  const h0 = await heap(); for (let i = 0; i < 60; i++) await drag(page, 1, [[40 + (i % 10) * 50, 40 + Math.floor(i / 10) * 30], [70 + (i % 10) * 50, 50 + Math.floor(i / 10) * 30]], 2);
  const h1 = await heap(); lab.note('script memory MB before / after 60 strokes on a page with two photos', h0, h1, 'undo steps', await page.evaluate(() => undoStack.length), 'undo chars', await page.evaluate(() => undoStack.reduce((s, x) => s + x.length, 0)));
  lab.ok('sixty strokes do not take 100 MB', h1 - h0 < 100, { h0, h1 });
}
