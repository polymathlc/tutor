import { fixture, quiet, hear, said, makePdf, scan } from '../files-help.mjs';
const pick = async (page, files, name = '') => { await page.click('#uploadBtn'); if (name) await page.fill('#upName', name); const [c] = await Promise.all([page.waitForEvent('filechooser', { timeout: 9000 }), page.click('#upGo')]); await c.setFiles(files); };
const f = (name, buffer, mimeType = 'application/pdf') => ({ name, buffer, mimeType });
/* Every sort of file that is not a good PDF: what is the pupil told, and is anything left behind? */
async function badFiles(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); await hear(page); const jpg = await scan(lab, 600, 800);
  for (const [what, file] of [['locked', f('locked.pdf', fixture('locked.pdf'))], ['cut short', f('cut.pdf', fixture('cut.pdf'))], ['empty', f('empty.pdf', Buffer.alloc(0))], ['a photo called .pdf', f('photo.pdf', jpg)], ['a photo', f('IMG_0123.jpg', jpg, 'image/jpeg')], ['HEIC', f('IMG_0123.HEIC', Buffer.from('....ftypheic'), 'image/heic')], ['Word', f('paper.docx', Buffer.from('PK'), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')], ['no pages', f('none.pdf', makePdf([]))]]) {
    await pick(page, [file]); await lab.wait(2500); await lab.shot(page, 'bad-' + what); lab.note(what, '→', await said(page), '| view', await page.evaluate(() => view), '| shelf', (await lab.db.collection('tutorWorksheets').get()).size);
    if (await page.evaluate(() => view !== 'home')) await page.evaluate(() => showView('home')); await page.evaluate(() => document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open')));
  }
  lab.ok('nothing is left on the shelf', (await lab.db.collection('tutorWorksheets').get()).size === 0, (await lab.db.collection('tutorWorksheets').get()).docs.map(d => d.data().name)); quiet(lab, page);
}
/* Odd but good PDFs open. */
async function oddButGood(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); await hear(page); lab.ai.paper = {};
  for (const n of ['noprint', 'badxref', 'form', 'chinese', 'symbol']) {
    await pick(page, [f(n + '.pdf', fixture(n + '.pdf'))], n); lab.ok(n + ' opens', await lab.until(page, x => view === 'ws' && docName === x && !wsKey.scanPending && pages[0].canvas.width > 50 && !pages[0].renderTask, n, 20000), await said(page)); await lab.wait(600); await page.evaluate(() => closeBuddy()); await lab.wait(300); await lab.shot(page, 'odd-' + n); lab.note(n, JSON.stringify((await page.evaluate(() => pageText(pages[0]))).slice(0, 400)));
    if (n === 'chinese') { // the same file with the character maps pdf.js ships
      const r = await page.evaluate(async () => { const d = await pdfjsLib.getDocument({ data: pdfBytes.slice(), cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/', cMapPacked: true }).promise, p = await d.getPage(1), t = (await p.getTextContent()).items.map(i => i.str).join(''); const v = p.getViewport({ scale: 1 }), draw = async q => { const c = document.createElement('canvas'); c.width = v.width; c.height = v.height; const x = c.getContext('2d'); await q.render({ canvasContext: x, viewport: v }).promise; const a = x.getImageData(55, 842 - 625, 400, 80).data; let k = 0; for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 60 && a[i] < 128) k++; return { k, url: c.toDataURL('image/png') }; }; const now = await draw(await (await pdfjsLib.getDocument({ data: pdfBytes.slice() }).promise).getPage(1)), then = await draw(p); const i = new Image(); i.src = then.url; i.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#fff;height:100%'; await i.decode(); document.body.append(i); return { t, now: now.k, then: then.k }; });
      lab.ok('the Chinese is on the page', r.now > 200, r); await lab.shot(page, 'odd-chinese-with-maps');
    }
    if (n === 'chinese') { await page.reload(); await lab.again(page, kid); await hear(page); } else await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await lab.wait(500);
  }
  quiet(lab, page);
}
oddButGood.limit = 200000;
/* An embedded font that names one of Adobe's own character maps, as Chinese publishers' files do. */
export async function embeddedFontWithANamedMap(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Embedded', pdf: fixture('embedded.pdf'), pageCount: 1 });
  for (const engine of ['chromium', 'webkit']) { const page = await lab.page({ user: kid, engine }); await lab.openWs(page, id); await page.evaluate(() => closeBuddy()); await lab.wait(500); await lab.shot(page, 'embedded-' + engine);
    const r = await page.evaluate(async () => { const go = async o => { const d = await pdfjsLib.getDocument({ data: pdfBytes.slice(), ...o }).promise, p = await d.getPage(1), v = p.getViewport({ scale: 1 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; const x = c.getContext('2d'); await p.render({ canvasContext: x, viewport: v }).promise; const a = x.getImageData(55, 842 - 622, 400, 30).data; let k = 0; for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 60 && a[i] < 128) k++; return k; }; return { now: await go({}), withMaps: await go({ cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/', cMapPacked: true }) }; }); lab.ok(engine + ': the printed line is on the page', r.now > 100, r); await page.context().close(); }
}
/* A pile with odd names, two the same, one photo and one broken: every good one is on the shelf under a name that can be told apart. */
async function aPileWithOddNames(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid }); await hear(page); lab.ai.paper = {}; const pdf = makePdf([{ w: 595, h: 842 }, { w: 595, h: 842 }]);
  const names = ['P5 Maths.pdf', 'P5 Maths.pdf', '.pdf', '../../etc/a%2F#?b.pdf', '华文 练习 🐼.PDF', '<img src=x onerror=window.__xss=1>.pdf', 'x'.repeat(230) + '.pdf', 'scan.pdf.pdf'];
  await pick(page, [...names.map(n => f(n, pdf)), f('IMG_1.jpg', Buffer.from('x'), 'image/jpeg'), f('broken.pdf', Buffer.from('%PDF-1.4 no'))]);
  const all = await lab.until(page, () => window.__said.some(m => /uploaded/.test(m)), null, 120000); const words = await said(page); lab.ok('the pile finishes', all, words); lab.note(words); await lab.wait(800); await lab.shot(page, 'pile-shelf'); await lab.shot(page, 'pile-shelf-full', { full: true });
  const got = (await lab.db.collection('tutorWorksheets').get()).docs.map(d => d.data().name); lab.note(got.map(n => n.slice(0, 40))); lab.ok('eight are on the shelf', got.length === 8, got.length); lab.ok('none has an empty name', got.every(n => n.trim()), got); lab.ok('nothing in a name runs', !await page.evaluate(() => window.__xss));
  lab.note('sideways', await lab.sideways(page)); await page.evaluate(() => { const w = worksheets.find(x => /华文/.test(x.name)); openWorksheet(w.id); }); await lab.wsReady(page); await page.click('#filesBtn'); await lab.wait(500); await lab.shot(page, 'pile-files'); await page.fill('#filesSearch', '练习'); lab.ok('found by its Chinese name', await page.evaluate(() => document.querySelectorAll('#filesList .filesRow').length) === 1); quiet(lab, page);
}
aPileWithOddNames.limit = 200000;
/* The name a downloaded paper really has: long, and not one space in it. */
export async function aLongNameWithNoSpaces(lab) {
  const kid = await lab.student(), pdf = makePdf([{ w: 595, h: 842 }, { w: 595, h: 842 }]), names = ['2024_P5_Science_SA2_Nan_Hua_Primary_School_Exam_Papers_with_Answers', 'P5-Maths-2023-CA1-Raffles-Girls', 'P5 Science Heat']; for (const n of names) await lab.worksheet(kid, { name: n, pdf, pageCount: 2 });
  for (const size of ['ipadWide', 'ipad', 'phone', 'laptop']) { const page = await lab.page({ user: kid, size }); await lab.until(page, () => document.querySelectorAll('#wsList .wsCard').length >= 3); await page.locator('#wsList .wsCard').first().scrollIntoViewIfNeeded(); await lab.wait(400); await lab.shot(page, 'longname-' + size); const w = await page.evaluate(() => [...document.querySelectorAll('#wsList .wsCard')].slice(0, 3).map(c => [c.querySelector('h3').textContent.slice(0, 12), Math.round(c.getBoundingClientRect().width)])); lab.ok(size + ': every card is the same width', Math.max(...w.map(x => x[1])) - Math.min(...w.map(x => x[1])) < 3, w); await page.context().close(); }
}
