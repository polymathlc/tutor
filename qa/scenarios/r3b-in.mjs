/* Files of every sort coming in, and what the pupil is told. */
import * as K from '../r3-kit.mjs';
const put = async (lab, page, files, name = '') => { await K.toasts(page); await K.said(page); await lab.upload(page, { name, files: files.map(([n, b, t]) => ({ name: n, buffer: b, mimeType: t ?? 'application/pdf' })) }); };
const state = page => page.evaluate(() => ({ view, name: docName, pages: pages.length, shown: studentPages().length, pending: wsKey.scanPending, id: !!currentDocId }));
export async function oddFiles(lab) {
  const kid = await lab.student(); await Promise.all([['owner-locked.pdf'], ['form.pdf'], ['bad-page.pdf'], ['half.pdf'], ['password.pdf'], ['sideways.pdf'], ['scan.pdf']].map(async ([n], i) => {
    await lab.wait(i * 400); const page = await lab.page({ user: await lab.student(), size: 'ipad' }); await put(lab, page, [[n, K.file(n)]]); await lab.until(page, () => view === 'ws' && currentDocId && !wsKey.scanPending, null, 22000); await lab.wait(1500); lab.note(n, await state(page), await K.said(page)); await lab.shot(page, 'in-' + n); K.quiet(lab, page); if (n === 'bad-page.pdf') { await page.evaluate(() => { document.getElementById('viewerArea').scrollTop = pages[1].wrap.offsetTop; }); await lab.wait(800); await lab.shot(page, 'bad-page-2'); lab.note('bad page logs', page.logs.slice(0, 6)); }
  }));
}
export async function notPdfsAndPiles(lab) {
  const page = await lab.page({ user: await lab.student(), size: 'laptop' }); const jpg = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
  await put(lab, page, [['IMG_0001.HEIC', jpg, '']]); await lab.wait(700); lab.note('a photo', await K.said(page), await state(page)); await lab.shot(page, 'a-photo-chosen');
  await page.evaluate(() => document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open')));
  await put(lab, page, [['Term 2 WA.PDF', K.file('mixed.pdf'), ''], ['page 2.jpg', jpg, 'image/jpeg'], ['Term 1 WA.pdf', K.file('turned.pdf')], ['locked.pdf', K.file('password.pdf')], ['Term 1 WA.pdf', K.file('boxes.pdf')]]); await lab.until(page, () => view === 'home' && worksheets.length >= 3, null, 60000); await lab.wait(1500); lab.note('a pile', await K.said(page), await page.evaluate(() => worksheets.map(w => [w.name, w.pageCount]))); await lab.shot(page, 'after-the-pile'); K.quiet(lab, page);
}
/* A PDF dragged from the computer onto the page. */
export async function draggedIn(lab) {
  const page = await lab.page({ user: await lab.student(), size: 'laptop' }); await K.toasts(page);
  const drop = (sel, type) => page.evaluate(([s, t]) => { const dt = new DataTransfer(); dt.items.add(new File(['%PDF-1.4'], 'paper.' + t.split('/')[1], { type: t })); const n = document.querySelector(s), over = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }), dr = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }); n.dispatchEvent(over); n.dispatchEvent(dr); return { over: over.defaultPrevented, drop: dr.defaultPrevented }; }, [sel, type]);
  lab.note('PDF on home', await drop('#homeSignedIn', 'application/pdf'), await K.said(page)); await page.click('#uploadBtn'); lab.note('PDF on the upload window', await drop('#uploadModal', 'application/pdf'), await K.said(page)); await page.evaluate(() => document.getElementById('uploadModal').classList.remove('open'));
  const { page: w } = await K.open(lab, await lab.student(), 'boxes.pdf', { pages: 2 }); await K.toasts(w); const d2 = (sel, type) => w.evaluate(([s, t]) => { const dt = new DataTransfer(); dt.items.add(new File(['x'], 'p', { type: t })); const n = document.querySelector(s), over = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }), dr = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }); n.dispatchEvent(over); n.dispatchEvent(dr); return { over: over.defaultPrevented, drop: dr.defaultPrevented }; }, [sel, type]);
  lab.note('PDF on a worksheet', await d2('#viewerArea', 'application/pdf')); await lab.wait(500); lab.note(await K.said(w)); lab.note('PDF on the toolbar', await d2('#wsTitle', 'application/pdf')); lab.note('picture on the toolbar', await d2('#wsTitle', 'image/png'));
  // for real: the browser's own drop of a file
  const fs = await import('node:fs'); fs.writeFileSync('/tmp/dropped.pdf', K.file('boxes.pdf')); const cdp = await page.context().newCDPSession(page), data = { items: [], files: ['/tmp/dropped.pdf'], dragOperationsMask: 1 }; let went = ''; page.on('framenavigated', f => { if (f === page.mainFrame()) went = f.url(); }); page.context().on('page', p => { went = 'new tab ' + p.url(); });
  for (const type of ['dragEnter', 'dragOver', 'drop']) await cdp.send('Input.dispatchDragEvent', { type, x: 500, y: 400, data }).catch(e => lab.note(type, e.message)); await lab.wait(2500); lab.note('a real drop on the shelf: went to', went || 'nowhere', page.isClosed() ? 'closed' : page.url());
}
export async function sixtyPages(lab) {
  const page = await lab.page({ user: await lab.student(), size: 'ipad', touch: true }); await K.toasts(page); const t = Date.now(); await lab.upload(page, { name: 'Sixty', pdf: K.file('sixty.pdf') }); await lab.wsReady(page); lab.note('open after', Date.now() - t); await lab.until(page, () => !wsKey.scanPending, null, 60000); lab.note('checked after', Date.now() - t, await state(page));
  await page.evaluate(() => { closeBuddy(); }); const live = async () => page.evaluate(() => pages.filter(p => p.canvas.width).map(p => p.num)); for (const n of [30, 60, 1]) { await page.evaluate(i => { document.getElementById('viewerArea').scrollTop = pages[i - 1].wrap.offsetTop; }, n); await lab.wait(900); lab.note('at page', n, 'drawn', await live()); }
  await lab.write(page, 60, [[60, 300], [200, 320]]); const t2 = Date.now(); const got = await page.evaluate(() => new Promise(r => { window.print = () => r(document.querySelectorAll('#printSheet img').length); printWorksheet(false); })); lab.ok('sixty sheets', got === 60, got); lab.note('print ready after', Date.now() - t2, await K.said(page)); K.quiet(lab, page);
}
sixtyPages.limit = 240000;
/* A phone scan whose page is as many points as it has pixels: 3024 x 4032. And one the size of a stamp. */
export async function pagesOfOddSize(lab) {
  const kid = await lab.student(); for (const [name, n, size, engine] of [['photo-size.pdf', 2, 'ipad', 'webkit'], ['photo-size.pdf', 2, 'laptop', 'chromium'], ['photo-size.pdf', 2, 'phone', 'chromium'], ['tiny.pdf', 1, 'ipad', 'chromium']]) {
    const { page } = await K.open(lab, kid, name, { pages: n, opts: { size, engine } }), who = name + ' ' + size; const at = (x, y) => page.evaluate(([a, b]) => { const r = pages[0].wrap.getBoundingClientRect(); return [r.left + r.width * a, r.top + r.height * b]; }, [x, y]);
    lab.note(who, await page.evaluate(() => { const a = document.getElementById('viewerArea'); return { scale, sideways: a.scrollWidth - a.clientWidth, w: pages[0].baseW }; }));
    const [x, y] = await at(.2, .12); await page.evaluate(() => setTool('pen')); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 60, y + 10, { steps: 6 }); await page.mouse.move(x + 100, y - 8, { steps: 6 }); await page.mouse.up(); await page.evaluate(() => setTool('text')); await page.mouse.click(...await at(.2, .17)); await page.keyboard.type('72 / 3 = 24 beads'); await page.evaluate(() => { commitActiveTextEdit(); setTool('pen'); });
    lab.note(who, 'on the screen: pen', await page.evaluate(() => { const p = pages[0], k = p.wrap.getBoundingClientRect().width / p.baseW; return annotations.map(a => [a.type, 'px', Math.round((a.fontSize || a.width) * k * 10) / 10]); })); await lab.shot(page, 'size-' + who); const m = await page.evaluate(async () => { const p = pages[0]; return 'data:image/jpeg;base64,' + (await markRenderPage(p, MARK_PAGE_PX)).data; }); if (size === 'laptop') await K.wall(lab, 'marker-' + name, [['what the marker sees', m]], 700); K.quiet(lab, page); await page.context().close();
  }
}
pagesOfOddSize.limit = 200000;
