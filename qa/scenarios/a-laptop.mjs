import * as K from '../r5-kit.mjs';
import { tool } from '../view2-kit.mjs';
/* Monday evening. The laptop, mouse and keyboard, from the home screen to a marked paper. */
export async function mondayOnTheLaptop(lab) {
  K.people(lab); await lab.teacher(); await K.setPaper(lab, 'set1', 'Algebra homework 1');
  const kid = await lab.student({ name: K.KID, level: 'S1', subject: 'both' }), page = await lab.page({ user: kid, size: K.LAPTOP, touch: false }); await K.spyNow(page); await K.home(lab, page); await K.see(lab, page, 'lap-home');
  lab.note('home text', (await page.locator('#homeSignedIn').innerText()).replace(/\s+/g, ' ').slice(0, 900));
  await page.click('#uploadBtn'); await lab.wait(300); await K.see(lab, page, 'lap-upload'); await page.keyboard.press('Escape'); await lab.wait(200); lab.ok('Escape closes Upload', !await page.locator('#uploadModal.open').count());
  const t0 = Date.now(); await lab.upload(page, { pdf: await K.paperPdf(lab), name: 'Algebra revision' }); await lab.wait(1200); await K.see(lab, page, 'lap-uploading'); await lab.wsReady(page, 60000); lab.note('upload to page ms', Date.now() - t0); await lab.wait(400); await K.see(lab, page, 'lap-open');
  // T, type, Enter, next answer
  await page.keyboard.press('t'); lab.ok('T is the text tool', await page.evaluate(() => tool) === 'text');
  await page.mouse.click(...await K.pt(page, 1, 90, 130)); await page.keyboard.type('3a - a + 5b + 2b'); await page.keyboard.press('Enter'); await page.keyboard.type('= 2a + 7b'); await lab.shot(page, 'lap-typing');
  await page.keyboard.press('Control+z'); lab.note('after Ctrl+Z in the box', await page.evaluate(() => document.activeElement.innerText)); await page.keyboard.press('Control+y'); lab.note('after Ctrl+Y', await page.evaluate(() => document.activeElement.innerText));
  await page.mouse.click(...await K.pt(page, 1, 90, 290)); await page.keyboard.type('8x - 12'); await page.keyboard.press('Tab'); await lab.wait(150); lab.note('after Tab', await page.evaluate(() => [document.activeElement.id || document.activeElement.className || document.activeElement.tagName, editingId])); 
  lab.note('texts', await K.texts(page));
  // keys that move the page
  for (const [n, how] of [['nothing focused', async () => { await page.keyboard.press('Escape'); }], ['after a pen line', async () => { await page.keyboard.press('Escape'); await page.keyboard.press('p'); const [x, y] = await K.pt(page, 1, 90, 440); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 90, y + 6, { steps: 5 }); await page.mouse.up(); }], ['after a tool button', async () => { await page.click('.toolBtn[data-tool="pen"]'); }]]) {
    await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 0; }); await how(); await lab.wait(150); const out = [await page.evaluate(() => document.activeElement.id || document.activeElement.className || document.activeElement.tagName)]; for (const k of ['PageDown', 'ArrowDown', 'Space', 'End', 'Home']) { const a = await page.evaluate(() => document.getElementById('viewerArea').scrollTop); await page.keyboard.press(k); await lab.wait(350); out.push(k + ':' + Math.round(await page.evaluate(() => document.getElementById('viewerArea').scrollTop) - a)); } lab.note('keys,', n, out); }
  await page.mouse.move(500, 400); const s0 = await page.evaluate(() => document.getElementById('viewerArea').scrollTop); await page.mouse.wheel(0, 500); await lab.wait(400); lab.ok('the wheel scrolls', await page.evaluate(() => document.getElementById('viewerArea').scrollTop) > s0);
  // a hint
  await page.keyboard.press('d'); await page.mouse.click(...await K.pt(page, 1, 200, 440)); await lab.wait(900); await K.see(lab, page, 'lap-hint-wait'); await lab.until(page, () => hints.length && !hints[0].working); await lab.wait(300); await K.see(lab, page, 'lap-hint'); lab.note('tool after the hint', await page.evaluate(() => tool));
  await page.keyboard.press('t'); await page.mouse.click(...await K.pt(page, 1, 90, 470)); await page.keyboard.type('5x = 18 - 7, x = 4'); await page.mouse.click(...await K.pt(page, 1, 90, 620)); await page.keyboard.type('18');
  for (const [i, a] of [[0, '3x(2y + 3)'], [1, 'x + 2 = 7, x = 4'], [2, '9/20'], [3, '(3y + 2) cm']]) { await page.mouse.click(...await K.pt(page, 2, 90, 130 + i * 160)); await page.keyboard.type(a); }
  await page.click('.bTab[data-bpane="chat"]'); await page.fill('#chatInput', 'why do we add 7?'); await page.keyboard.press('Enter'); await lab.wait(500); await lab.shot(page, 'lap-chat-wait'); await lab.until(page, () => !aiBusy && document.querySelectorAll('#chatThread > *').length > 1, null, 15000); await lab.wait(800); await K.see(lab, page, 'lap-chat');
  // mark
  await page.click('.bTab[data-bpane="marking"]'); await lab.wait(200); await K.see(lab, page, 'lap-mark-before'); await page.click('#buddyFoot .footRow .btnPrimary'); await lab.wait(2500); await K.see(lab, page, 'lap-marking'); await K.ended(lab, page); await lab.wait(600); await K.see(lab, page, 'lap-marked');
  await page.evaluate(() => document.querySelector('.adv-celebration button')?.click()); await lab.wait(300);
  await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = 0; }); await lab.wait(400); await K.see(lab, page, 'lap-ticks');
  await K.calm(lab, page); await page.click('#backBtn'); await K.home(lab, page); await lab.wait(600); await K.see(lab, page, 'lap-home-after'); await page.click('#mistakesBtn'); await lab.until(page, () => view === 'mistake' && mistakes.length); await lab.wait(1500); await K.see(lab, page, 'lap-book'); lab.note('book', await page.evaluate(() => myMistakes().map(m => [m.number, m.verdict]))); K.noErrors(lab, page);
}
mondayOnTheLaptop.limit = 200000;

/* What a laptop makes easy: copy, paste, screenshots, right click, zoom of the browser window. */
export async function copyAndPaste(lab) {
  K.people(lab); const kid = await lab.student({ name: K.KID, level: 'S1' }), id = await lab.worksheet(kid, { name: 'Algebra', level: 'S1', pdf: await K.paperPdf(lab), body: { annotations: [], hints: [], chat: [], marking: { items: [] }, key: { pages: [], rows: [], scanned: true, scanVersion: 2, scanPending: false } } });
  const page = await lab.page({ user: kid, size: K.LAPTOP, touch: false }); await K.spyNow(page); await lab.openWs(page, id); await page.keyboard.press('t');
  const paste = (html, text, img) => page.evaluate(async ([h, t, i]) => { const dt = new DataTransfer(); if (t) dt.setData('text/plain', t); if (h) dt.setData('text/html', h); if (i) { const c = document.createElement('canvas'); c.width = 200; c.height = 80; const x = c.getContext('2d'); x.fillStyle = '#fc0'; x.fillRect(0, 0, 200, 80); const b = await new Promise(r => c.toBlob(r)); dt.items.add(new File([b], 'image.png', { type: 'image/png' })); } const e = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }); document.activeElement.dispatchEvent(e); return e.defaultPrevented; }, [html, text, img]);
  // the real clipboard
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.mouse.click(...await K.pt(page, 1, 90, 130)); await page.evaluate(async () => { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob(['2a + 7b\nbecause like terms add up'], { type: 'text/plain' }), 'text/html': new Blob(['<h1 style="font-size:60px;color:red">2a + 7b</h1><table border=1><tr><td>because like</td><td>terms add up</td></tr></table>'], { type: 'text/html' }) })]); }); await page.keyboard.press('Control+v'); await lab.wait(300); await lab.shot(page, 'paste-rich-editing'); lab.note('in the box', await page.evaluate(() => document.activeElement.innerHTML.slice(0, 300)));
  await page.keyboard.press('Escape'); await lab.wait(200); await lab.shot(page, 'paste-rich-after'); lab.note('kept', await K.texts(page));
  // a screenshot, with a text box open
  await page.mouse.click(...await K.pt(page, 1, 90, 300)); await page.keyboard.type('see my sketch'); await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = 240; c.height = 90; const x = c.getContext('2d'); x.fillStyle = '#fc0'; x.fillRect(0, 0, 240, 90); x.fillStyle = '#000'; x.font = '30px serif'; x.fillText('my sketch', 20, 50); const b = await new Promise(r => c.toBlob(r)); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); });
  await page.keyboard.press('Control+v'); await lab.wait(500); await lab.shot(page, 'paste-shot-editing'); const inBox = await page.evaluate(() => (document.activeElement.innerHTML || '').slice(0, 80)); await page.keyboard.press('Escape'); await lab.wait(500); await K.see(lab, page, 'paste-shot-after'); lab.note('image: box, kept', inBox, await page.evaluate(() => annotations.map(a => a.type)));
  // nothing open: it lands on the page
  await page.keyboard.press('Control+v'); await lab.wait(1200); await K.see(lab, page, 'paste-shot-page'); lab.note('types', await page.evaluate(() => annotations.map(a => a.type)));
  // with the tutor's Ask box in use
  await page.click('.bTab[data-bpane="chat"]'); await page.click('#chatInput'); await page.keyboard.press('Control+v'); await lab.wait(800); await K.see(lab, page, 'paste-shot-chat'); lab.note('types', await page.evaluate(() => annotations.map(a => a.type)));
  // right click with the pen and with the text tool; middle; leaving the window with the button down
  await page.keyboard.press('Escape'); await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('p'); const n = await page.evaluate(() => annotations.length); await page.mouse.click(...await K.pt(page, 1, 300, 500), { button: 'right' }); await lab.wait(200); lab.note('right click adds', await page.evaluate(() => annotations.length) - n); await page.keyboard.press('Escape');
  const [x, y] = await K.pt(page, 1, 300, 560); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 100, y); await page.mouse.move(-5, -5); await page.mouse.up(); await page.mouse.move(x, y + 30); await page.mouse.move(x + 60, y + 60); await lab.wait(100); lab.note('still drawing after leaving?', await page.evaluate(() => !!drawing), await page.evaluate(() => annotations.length) - n);
  for (const [w, h] of [[1093, 520], [911, 433], [683, 650], [1920, 940]]) { await page.setViewportSize({ width: w, height: h }); await lab.wait(500); await lab.shot(page, 'win-' + w); lab.note(w, 'off the side:', await lab.sideways(page)); }
  await K.calm(lab, page); K.noErrors(lab, page);
}
copyAndPaste.limit = 120000;
