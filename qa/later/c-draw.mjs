import { open, stored, count, at, drag, tapAt, tool, S, clean, settle, scrollTo } from '../w.mjs';
const types = page => page.evaluate(() => annotations.map(a => a.type));
export async function everyTool(lab) {
  const { page, id } = await open(lab, { size: 'laptop' }); await page.click('#buddyClose'); await lab.wait(300);
  const kinds = [['pen', 'pen'], ['highlight', 'highlight'], ['line', 'line'], ['arrow', 'arrow'], ['rect', 'rect'], ['ellipse', 'ellipse']];
  for (const [i, [t]] of kinds.entries()) {
    await tool(page, t); await page.click(`.swatch >> nth=${i % 6}`); await page.fill('#sizeInput', String(2 + i)); await page.keyboard.press('Enter');
    await drag(page, 1, [[60 + i * 80, 60], [90 + i * 80, 90], [110 + i * 80, 70]]);
    const a = await page.evaluate(() => annotations.at(-1)); lab.ok(t + ' draws in its colour and size', a && a.type === kinds[i][1] && a.color === await page.evaluate(n => PEN_COLORS[n], i % 6) && a.width === (t === 'highlight' ? Math.max(3 * (2 + i), 12) : 2 + i), a && { type: a.type, color: a.color, width: a.width });
  }
  await tool(page, 'text'); await tapAt(page, 1, 80, 200); await page.keyboard.type('24 beads'); await tool(page, 'pen'); lab.ok('typed answer kept', (await page.evaluate(() => annotations.at(-1))).text === '24 beads');
  await lab.shot(page, 'every-tool'); lab.ok('saves', await settle(lab, page)); lab.ok('seven on the server', await count(lab, id) === 7);
  const full = await page.evaluate(() => JSON.stringify(annotations));
  const counts = []; for (let i = 0; i < 9; i++) { await page.click('#undoBtn'); counts.push(await page.evaluate(() => annotations.length)); } lab.note('undo steps', counts);
  for (let i = 0; i < 9; i++) await page.click('#redoBtn'); lab.ok('redo puts everything back exactly', await page.evaluate(() => JSON.stringify(annotations)) === full, await types(page));
  // rub out, by dragging across the first three
  await tool(page, 'eraser'); await drag(page, 1, [[50, 75], [260, 75]], 30); lab.note('after the eraser', await types(page)); await page.keyboard.press('Control+z'); lab.ok('one Ctrl+Z brings the rubbed-out ink back', (await types(page)).length === 7, await types(page)); await page.keyboard.press('Control+Shift+Z'); lab.note('redo', await types(page)); await page.keyboard.press('Control+z');
  // move, recolour, resize a selected shape
  await tool(page, 'select'); const g = () => page.evaluate(() => { const a = annotations.find(x => x.type === 'rect'); return { x: a.x, y: a.y, c: a.color, w: a.width }; }); const r0 = await g();
  await drag(page, 1, [[405, 65], [405, 165]]); const r1 = await g(); lab.ok('a box moves with the select tool', Math.abs(r1.y - r0.y - 100) < 2, [r0, r1]);
  await page.click('.swatch >> nth=1'); lab.ok('a selected box takes a new colour', (await g()).c === '#E53935', await g()); await page.click('#sizeUp'); lab.ok('…and a new size', (await g()).w === r1.w + 1, await g()); await lab.shot(page, 'selected');
  await page.keyboard.press('Delete'); lab.ok('the Delete key takes a selected box away', !(await types(page)).includes('rect'), await types(page));
  await page.keyboard.press('Backspace');
  for (const [k, t] of Object.entries({ p: 'pen', h: 'highlight', t: 'text', l: 'line', a: 'arrow', r: 'rect', o: 'ellipse', e: 'eraser', v: 'select', d: 'hint', m: 'speak' })) { await page.keyboard.press(k); const got = await page.evaluate(() => tool); if (got !== t) lab.ok('key ' + k, false, got); }
  await page.keyboard.press('p'); const w0 = await page.evaluate(() => strokeW); await page.keyboard.press(']'); lab.ok('] makes the pen bigger', await page.evaluate(() => strokeW) === w0 + 1);
  clean(lab, page);
}
export async function typedAnswers(lab) {
  const { page, id } = await open(lab); const box = () => page.evaluate(() => annotations.map(a => a.text));
  await tool(page, 'text'); await tapAt(page, 1, 80, 160); const c = await page.evaluate(() => { const d = document.activeElement, r = d.getBoundingClientRect(); return { cls: d.className, x: r.left, y: r.top + r.height / 2 }; }); const want = await at(page, 1, 80, 160); lab.ok('the caret is where it was tapped', c.cls === 'annText' && Math.abs(c.y - want[1]) < 12 && Math.abs(c.x - want[0]) < 12, { c, want });
  await page.keyboard.type('24 beds'); await tapAt(page, 1, 80, 300); await page.keyboard.press('Escape'); lab.ok('an empty box goes away', (await box()).length === 1, await box());
  // Correct it: tap back on the word
  await tapAt(page, 1, 100, 160); await page.keyboard.press('End'); await page.keyboard.type(' (I mean beads)'); await page.keyboard.press('Escape'); await lab.shot(page, 'edit-again');
  lab.ok('tapping a typed answer again edits it', (await box()).length === 1 && (await box())[0].startsWith('24 beds'), await box());
  await tool(page, 'select'); const p = await at(page, 1, 100, 160); await page.mouse.dblclick(p[0], p[1]); await page.keyboard.type('x'); lab.note('double-click with the select tool then type', await box(), await page.evaluate(() => editingId));
  // Undo steps that do nothing
  await page.evaluate(() => { annotations = []; undoStack = []; redoStack = []; renderAllOverlays(); }); await tool(page, 'pen'); await drag(page, 1, [[60, 60], [160, 70]]);
  await tool(page, 'text'); for (const y of [200, 240, 280]) await tapAt(page, 1, 300, y); await tool(page, 'pen'); const before = await S(page); await page.click('#undoBtn'); const after = await S(page);
  lab.ok('after three stray taps with the text tool, one undo takes the last stroke back', after.n === 0, { before: [before.n, before.undo], after: [after.n, after.undo] });
  // Undo while still in the box
  await page.evaluate(() => { annotations = []; undoStack = []; redoStack = []; renderAllOverlays(); }); await tool(page, 'text'); await tapAt(page, 1, 80, 160); await page.keyboard.type('half an answer'); await page.click('#undoBtn'); const u = await box(); await page.click('#redoBtn'); const r = await box();
  lab.ok('undo then redo while typing brings the words back', r[0] === 'half an answer', { undo: u, redo: r });
  await page.evaluate(() => { annotations = []; undoStack = []; redoStack = []; editingId = null; renderAllOverlays(); });
  // Two answers, a new colour for the second
  await tool(page, 'text'); await tapAt(page, 1, 80, 160); await page.keyboard.type('first'); await page.click('.swatch >> nth=1'); await tapAt(page, 1, 80, 300); await page.keyboard.type('second'); await page.keyboard.press('Escape');
  lab.note('type, choose red, tap elsewhere, type', await page.evaluate(() => annotations.map(a => [a.text, a.color])));
  // Rich paste
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']); await tapAt(page, 1, 80, 420);
  await page.evaluate(() => navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob(['<h1 style="color:red;font-size:60px">Title</h1><table><tr><td>a</td><td>b</td></tr></table><p>Line <b>two</b></p>'], { type: 'text/html' }), 'text/plain': new Blob(['Title\na\tb\nLine two'], { type: 'text/plain' }) })]));
  await page.keyboard.press('Control+v'); await lab.wait(200); await lab.shot(page, 'rich-paste'); lab.note('pasted html inside the box', await page.evaluate(() => (document.querySelector('.annText[contenteditable=true]') || {}).innerHTML)); await page.keyboard.press('Escape'); await lab.wait(200); await lab.shot(page, 'rich-paste-done'); lab.note(await box()); clean(lab, page);
}
// What the screen shows against what is printed and what the marking reads.
const inkOf = (page, idx) => page.evaluate(i => { const a = annotations[i], p = pages[a.page - 1], k = 2, c = document.createElement('canvas'); c.width = p.baseW * k; c.height = p.baseH * k; const x = c.getContext('2d'); drawAnnsOnCtx(x, k, k, [a], a.page); const d = x.getImageData(0, 0, c.width, c.height).data; let l = 1e9, r = 0, t = 1e9, b = 0; for (let y = 0; y < c.height; y++) for (let q = 0; q < c.width; q++) if (d[(y * c.width + q) * 4 + 3] > 40) { if (q < l) l = q; if (q > r) r = q; if (y < t) t = y; if (y > b) b = y; }
  const div = p.svg.querySelector('g[data-id="' + a.id + '"] .annText'), rg = document.createRange(); rg.selectNodeContents(div); const s = p.svg.getBoundingClientRect(), z = s.width / p.baseW, rs = [...rg.getClientRects()]; return { flat: { left: Math.round(l / k), right: Math.round(r / k), top: Math.round(t / k), bottom: Math.round(b / k) }, screen: { left: Math.round((Math.min(...rs.map(q => q.left)) - s.left) / z), right: Math.round((Math.max(...rs.map(q => q.right)) - s.left) / z), top: Math.round((Math.min(...rs.map(q => q.top)) - s.top) / z), bottom: Math.round((Math.max(...rs.map(q => q.bottom)) - s.top) / z) }, pageW: p.baseW, pageH: p.baseH }; }, idx);
export async function typedAnswerOnPaper(lab) {
  const { page } = await open(lab, { size: 'laptop' }); await page.click('#buddyClose'); await tool(page, 'text');
  const say = [['Chinese', 60, 130, '我最喜欢的动物是小狗，因为它很可爱，也很聪明。每天放学回家，它都会在门口等我，看见我就摇尾巴，我觉得非常开心。'], ['English', 60, 260, 'I like dogs best because they are clever and wait for me at the door every day after school, wagging their tails.'], ['Sum set out with spaces', 60, 400, '   7 2\n ÷   3\n = 2 4'], ['Near the right edge', 540, 200, 'twenty four beads']];
  for (const [n, x, y, t] of say) { await scrollTo(page, 1, y); await lab.wait(120); await tapAt(page, 1, x, y); if (t.includes('\n')) for (const [i, l] of t.split('\n').entries()) { if (i) await page.keyboard.press('Enter'); await page.keyboard.type(l); } else await page.keyboard.insertText(t); }
  await page.keyboard.press('Escape'); await lab.wait(300); await lab.shot(page, 'typed-on-screen');
  for (const [i, [n]] of say.entries()) { const r = await inkOf(page, i); lab.note(n, r); lab.ok(n + ': the printed / marked copy stays inside the page and matches the screen', r.flat.right <= r.pageW - 2 && Math.abs(r.flat.right - r.screen.right) < 25 && Math.abs(r.flat.bottom - r.screen.bottom) < 25, r); }
  await page.evaluate(() => { window.print = () => { window.__printed = [...document.querySelectorAll('#printSheet img')].map(i => [i.naturalWidth, i.naturalHeight, i.src]); }; });
  await page.click('#printBtn'); await lab.wait(300); await lab.shot(page, 'print-box'); await page.click('#printPlain'); lab.ok('it prints', await lab.until(page, () => window.__printed, null, 20000)); const pr = await page.evaluate(() => window.__printed); lab.note('printed pages', pr.map(x => x.slice(0, 2)));
  const v = await lab.browser.newPage({ viewport: { width: 620, height: 440 } }); await v.setContent(`<body style="margin:0"><img src="${pr[0][2]}" width=620>`); await lab.shot(v, 'printed-page-1', { quality: 70 }); await v.close(); clean(lab, page);
}
// Chinese pinyin input, the real way (composition), while saves and re-renders land on it.
export async function chineseInput(lab) {
  const { page, id } = await open(lab); const cdp = await page.context().newCDPSession(page);
  await tool(page, 'text'); await tapAt(page, 1, 80, 160);
  for (const t of ['n', 'ni', 'nih', 'nihao']) { await cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length }); await lab.wait(120); }
  await page.evaluate(() => { renderAllOverlays(); syncMarkPins(); }); await lab.wait(100); const mid = await page.evaluate(() => [document.activeElement.className, document.activeElement.innerText]);
  await cdp.send('Input.insertText', { text: '你好' }); lab.note('during composition', mid); await lab.wait(4000);
  for (const t of ['m', 'ma', 'mama']) { await cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length }); await lab.wait(900); }
  await cdp.send('Input.insertText', { text: '妈妈' }); await page.keyboard.press('Escape'); await lab.wait(200);
  const t = await page.evaluate(() => annotations.map(a => a.text)); lab.ok('Chinese typed through pinyin is whole', t[0] === '你好妈妈', t); await settle(lab, page); lab.note((await stored(lab, id)).annotations.map(a => a.text)); clean(lab, page);
}
// Writing and typing while hints, marks and saves arrive.
export async function writingWhileThingsArrive(lab) {
  const { page, id } = await open(lab); await drag(page, 1, [[60, 100], [160, 110]]);
  await page.evaluate(() => { openBuddy('marking'); runMarking(); }); let n = 1; const t = Date.now();
  while (Date.now() - t < 9000 || !(await page.evaluate(() => marking.items.length))) { const y = 60 + (n % 18) * 40, x = 60 + Math.floor(n / 18) * 110; await scrollTo(page, 1, y); const a = await at(page, 1, x, y); await page.mouse.move(a[0], a[1]); await page.mouse.down(); for (let i = 1; i <= 12; i++) { await page.mouse.move(a[0] + i * 6, a[1] + (i % 2) * 8); await lab.wait(12); } await page.mouse.up(); n++; if (Date.now() - t > 40000) break; }
  const s = await page.evaluate(() => ({ n: annotations.length, short: annotations.slice(1).filter(a => a.points.length < 12).map(a => a.points.length), items: marking.items.length })); lab.ok('every stroke is there and whole', s.n === n && !s.short.length, { drew: n, ...s });
  await page.evaluate(() => { runMarking(true).catch(() => {}); }); await tool(page, 'text'); await scrollTo(page, 1, 200); await lab.wait(150); await tapAt(page, 1, 80, 200); await page.keyboard.type('I think the answer is twenty four because seventy two shared by three', { delay: 60 }); await lab.wait(300);
  lab.note('typed while re-marking', await page.evaluate(() => [document.activeElement.className, document.activeElement.innerText.slice(0, 90), editingId])); await page.keyboard.press('Escape');
  lab.ok('every letter is there', (await page.evaluate(() => annotations.at(-1).text)) === 'I think the answer is twenty four because seventy two shared by three', await page.evaluate(() => annotations.at(-1).text)); await lab.shot(page, 'written-while-marking'); clean(lab, page);
}
export async function startASetPaper(lab) {
  const kid = await lab.student(); const t = await lab.teacher(); const src = await lab.worksheet(t, { name: 'Set paper' }); const w = (await lab.db.collection('tutorWorksheets').doc(src).get()).data();
  await lab.db.collection('tutorAssignments').doc(src).set({ active: true, name: 'Set paper', level: 'P5', subject: 'math', guidance: 'method', storagePath: w.storagePath, keyPages: [], keyRows: [], keyScanVersion: 2, pageCount: 3, createdAt: w.createdAt });
  const page = await lab.page({ user: kid }); await lab.until(page, () => assignments.length); await page.evaluate(() => { window.__t = []; const r = toast; toast = (m, ...x) => { if (m) window.__t.push(m); return r(m, ...x); }; });
  await page.evaluate(i => startAssignment(i), src); await lab.until(page, () => view === 'ws' && pages.length); await lab.wait(400); await lab.shot(page, 'started-set-paper'); const said = await page.evaluate(() => window.__t); lab.ok('starting a set paper does not say it failed', !said.some(x => /could not/i.test(x)), said);
}
