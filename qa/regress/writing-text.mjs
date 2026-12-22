import { paper, at, body, quiet } from '../look-kit.mjs';
const ZH = '小明每天早上六点起床，先帮妈妈浇花，然后才吃早餐。因为他觉得帮助别人是一件快乐的事，所以他从来不觉得辛苦。“你真懂事！”邻居说。';
const text = (t, more = {}) => ({ id: 't' + Math.random().toString(36).slice(2, 7), type: 'text', page: 1, x: 230, y: 90, w: 320, h: 30, text: t, color: '#1A1A1A', fontSize: 20, ...more });
/* The words in the picture sent to marking stand on the lines the screen has, and inside the paper. */
export async function typedWordsAreTheSameOnScreenAndInThePicture(lab) {
  const list = [text(ZH), text('A   gap of three, then a very-long-hyphenated-word-that-breaks and averyveryverylongwordwithoutanyspacesatallinit end', { y: 300, w: 200, fontSize: 16 }), text('line one\n\n第三行 has both 中文和英文 in it, 你看。', { y: 520, w: 180, fontSize: 24 })];
  const { page } = await paper(lab, { annotations: list });
  const r = await page.evaluate(() => annotations.map(a => {
    const div = document.querySelector('g[data-id="' + a.id + '"] .annText'), node = div.firstChild, range = document.createRange(), seen = []; let top = null;
    for (let i = 0; i < a.text.length; i++) { if (a.text[i] === '\n') { seen.push(''); top = null; continue; } range.setStart(node, i); range.setEnd(node, i + 1); const b = range.getClientRects()[0]; if (!seen.length) seen.push(''); if (b && b.height) { if (top !== null && b.top - top > 6) seen.push(''); top = b.top; } seen[seen.length - 1] += a.text[i]; }
    const drawn = [], ctx = document.createElement('canvas').getContext('2d'); ctx.fillText = (t, x, y) => drawn.push([t, x + ctx.measureText(t).width, y]); drawAnnsOnCtx(ctx, 2, 2, [a], 1);
    return { seen: seen.map(s => s.replace(/\s+$/, '')).filter(Boolean), drawn: drawn.map(d => d[0]), right: Math.max(...drawn.map(d => d[1])) / 2, edge: a.x + a.w };
  }));
  for (const [i, x] of r.entries()) { lab.ok('box ' + (i + 1) + ': the same lines', JSON.stringify(x.seen) === JSON.stringify(x.drawn), x); lab.ok('box ' + (i + 1) + ': inside its box', x.right <= x.edge + 3, [x.right, x.edge]); }
  const plain = await page.evaluate(z => annWrapText(z, 200, t => t.length * 20), ZH); lab.ok('and without a browser to measure with, no line is too long or starts with a comma', plain.length > 4 && plain.every(l => l.length <= 11 && !/^[，。！”]/.test(l)), plain); quiet(lab, page);
}
/* 🅣 on words already typed opens them; one step of undo each; a tap that writes nothing is no step at all. */
export async function aTypedAnswerCanBePutRight(lab) {
  const { page } = await paper(lab); await page.click('.toolBtn[data-tool="text"]'); const tap = async (x, y) => page.mouse.click(...await at(page, 1, x, y));
  await tap(150, 200); await page.keyboard.type('72 / 3 = 23'); await tap(400, 500); await page.keyboard.press('Escape');
  let s = await page.evaluate(() => [annotations.length, undoStack.length]); lab.ok('one answer, one undo step', s[0] === 1 && s[1] === 1, s);
  const end = await page.evaluate(() => { const d = document.querySelector('.annText'), g = document.createRange(); g.selectNodeContents(d); const r = g.getBoundingClientRect(); return [r.right - 2, (r.top + r.bottom) / 2]; });
  await page.mouse.click(...end); lab.ok('a tap on it opens it', await page.evaluate(() => annotations.length === 1 && editingId === annotations[0].id && document.activeElement.classList.contains('annText')));
  await page.keyboard.press('End'); await page.keyboard.press('Backspace'); await page.keyboard.type('4'); await tap(400, 600); await page.keyboard.press('Escape');
  s = await page.evaluate(() => annotations.map(a => a.text)); lab.ok('and it is put right', s.length === 1 && s[0] === '72 / 3 = 24', s);
  await page.click('#undoBtn'); lab.ok('undo goes back one correction', await page.evaluate(() => annotations[0].text === '72 / 3 = 23')); await tap(300, 650); await page.keyboard.press('Escape'); await page.click('#redoBtn'); lab.ok('an empty tap keeps redo', await page.evaluate(() => annotations.length === 1 && annotations[0].text === '72 / 3 = 24'));
  await tap(260, 206); lab.ok('beside a short answer is a new one', await page.evaluate(() => annotations.length === 2)); quiet(lab, page);
}
/* The page is drawn again and again while a child types (a hint lands, marks arrive). The caret and a half-made Chinese word stay put. */
export async function typingSurvivesARedraw(lab) {
  const { page } = await paper(lab, { annotations: body([]).annotations }); await page.click('.toolBtn[data-tool="text"]'); await page.mouse.click(...await at(page, 1, 150, 200));
  await page.keyboard.type('72 / 3 = '); await page.evaluate(() => renderAllOverlays()); await page.keyboard.type('2'); await page.evaluate(() => { renderAllOverlays(); renderOverlay(pages[0]); }); await page.keyboard.type('4');
  lab.ok('the caret stays where it was', await page.evaluate(() => document.querySelector('.annText').textContent.replace(/\u00a0/g, ' ')) === '72 / 3 = 24', await page.evaluate(() => document.querySelector('.annText').textContent));
  const cdp = await page.context().newCDPSession(page); await cdp.send('Input.imeSetComposition', { text: 'ni', selectionStart: 2, selectionEnd: 2 }); await page.evaluate(() => renderAllOverlays()); await cdp.send('Input.imeSetComposition', { text: 'nihao', selectionStart: 5, selectionEnd: 5 }); await page.evaluate(() => renderAllOverlays()); await cdp.send('Input.insertText', { text: '你好' });
  const t = await page.evaluate(() => { commitActiveTextEdit(); return annotations[0].text; }); lab.ok('a Chinese word in the making is not broken off', t === '72 / 3 = 24你好', t); quiet(lab, page);
}
