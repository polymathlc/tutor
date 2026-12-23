/* The five days themselves: shared by scenarios/ipad-up.mjs (upright, a pencil) and ipad-wide.mjs (sideways, a finger). */
import { BOOK, pdf, pagesOf, ordinary, ipad, diary, seen, btn, press, wait, pane, ready, hand, type, lock, morning, game, saved, end, drag, tapPage } from './days-kit.mjs';
import { mine, set, reach, card, keyed } from './help-teacher.mjs';
import { tool } from './view2-kit.mjs';
const tt = async (page, sel) => { if (!await page.locator(sel).isVisible()) { await page.tap('#wsMoreBtn'); await page.waitForTimeout(250); } await page.tap(sel); };
const marked = (lab, page) => wait(lab, page, () => !marking.running && marking.items.length && !(typeof _markFiling === 'number' ? _markFiling === wsEpoch : _markFiling), null, 60000);
export async function setPaper(lab, T, P) { const p = await pdf(lab, P, true), n = pagesOf(P) + 1; await mine(lab, P.name, [n], { subject: P.subject, pdf: p, pageCount: n, body: keyed([n], P.qs.map(q => ({ number: q[0], answer: q[4], working: '', marks: String(q[7]) }))) }); await T.evaluate(() => loadWorksheets()); await reach(lab, T, P.name); return set(lab, T, P.name); }
export async function setup(lab, o) {
  ordinary(lab); game(lab); await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop' }); lab.ok('the teacher sets the first paper', await setPaper(lab, T, BOOK.whole));
  const kid = await lab.student({ name: 'Tan Mei Lin', level: 'P5' }), page = await ipad(lab, kid, o); return { T, kid, page };
}
const top = page => page.evaluate(() => window.scrollTo(0, 0));
export const dayOne = async (lab, page, d, kind) => {
  lab.cur = BOOK.whole;
  await d.step('home, first look', async () => { await lab.wait(1500); return (await seen(page, '#homeSignedIn')).slice(0, 700); });
  await d.step('shelf', async () => { await page.evaluate(() => document.getElementById('wsList').scrollIntoView()); await lab.wait(500); return seen(page, '#wsList'); });
  await d.step('Start it, 0.8 s later', async () => { await card(page, 'Whole Numbers').locator('button', { hasText: 'Start it' }).tap(); await lab.wait(800); });
  await d.step('the paper is open', async () => { const r = await ready(lab, page); await lab.wait(2500); return r; });
  if (kind === 'finger') await d.step('writes with a finger', async () => { await drag(page, 'touch', 1, [[90, 300], [150, 302]]); await drag(page, 'touch', 1, [[90, 310], [160, 306]]); await lab.wait(500); const b = page.locator('#fingerWriteBtn'); const offered = await b.isVisible(); if (offered) await b.tap(); return { offered }; });
  const h = (n, x, y) => hand(page, n, x, y, kind === 'finger' ? 'touch' : 'pen');
  await d.step('writes Q1, Q2', async () => { await h(1, 330, 175); await h(1, 80, 290); await lab.wait(2500); return page.evaluate(() => annotations.length); });
  await d.step('types Q3', async () => { await type(lab, page, 1, 80, 430, '95 / 4 = 23.75'); return page.evaluate(() => [annotations.length, tool, editingId]); });
  await d.step('pencil again: does it write?', async () => { await tt(page, '.toolBtn[data-tool="pen"]'); const a = await page.evaluate(() => annotations.length); await h(1, 80, 590); return { before: a, after: await page.evaluate(() => annotations.length) }; });
  await d.step('hint: tool, tap Q3, 1 s later', async () => { await tt(page, '#hintToolBtn'); await lab.wait(300); await tapPage(page, 1, 250, 400); await lab.wait(1000); return { list: await seen(page, '#hintList') }; });
  await d.step('hint has come', async () => { const t = await wait(lab, page, () => hints.length && !hints.some(h => h.working)); await lab.wait(1800); return { t, list: await seen(page, '#hintList'), pad: await seen(page, '#mthPad') }; });
  await d.step('still stuck', async () => { await page.locator('.rungNext').first().tap(); await lab.wait(900); return seen(page, '.hintCard'); });
  await d.step('model for this', async () => { const b = btn(page, /model/i, '.hintCard'); if (!await b.count()) return 'no button: ' + await seen(page, '.hintCard button'); await b.tap(); await lab.wait(1000); await lab.shot(page, 'model-wait'); await wait(lab, page, () => !mthPad.busy && !Object.keys(mthBusyHints).length); await lab.wait(600); return seen(page, '#mthPad'); });
  await d.step('writes on beside the hint', async () => { const c = page.locator('#mthPad .mthClose'); if (await c.isVisible()) await c.tap(); const a = await page.evaluate(() => annotations.length); await h(1, 300, 470); return { before: a, after: await page.evaluate(() => [annotations.length, tool]) }; });
  await d.step('page 2', async () => { await h(2, 80, 130); await h(2, 80, 290); await saved(lab, page); });
  await d.step('mark: the choices', async () => { await pane(page, 'marking'); await lab.wait(400); return seen(page, '#pane-marking,#buddyFoot'); });
  await d.step('marking, 2 s in', async () => { await page.tap('#buddyFoot .footRow .btnPrimary'); await lab.wait(400); if (await page.locator('.markChoiceBtn').first().isVisible()) { await lab.shot(page, 'choice'); await page.locator('.markChoiceBtn').first().tap(); } await lab.wait(2000); return seen(page, '#markProgText,#buddyFoot'); });
  await d.step('marked', async () => { const t = await marked(lab, page); await lab.wait(2500); return { t, sum: await seen(page, '#markSummary'), list: (await seen(page, '#markList')).slice(0, 600) }; });
  await d.step('show me on the page', async () => { const b = page.locator('#markList button:visible', { hasText: 'Show me on the page' }); if (!await b.count()) return 'none'; await b.nth(Math.min(2, await b.count() - 1)).scrollIntoViewIfNeeded(); await b.nth(Math.min(2, await b.count() - 1)).tap(); await lab.wait(1300); });
  await d.step('back to my worksheets', async () => { await page.tap('#backBtn'); const t = await wait(lab, page, () => view === 'home'); await lab.wait(1500); return { t, card: await seen(page, '#wsList .wsCard') }; });
  await d.step('top of home', async () => { await top(page); await lab.wait(500); return (await seen(page, '#adventureHome')).slice(0, 600); });
};
export const dayTwo = async (lab, page, d, kind) => {
  await d.step('DAY 2: the iPad is opened, same tab', async () => { await morning(lab, page, 1, false); await lab.wait(2500); return (await seen(page, '#adventureHome')).slice(0, 500); });
  await d.step('mistakes, 0.6 s later', async () => { await page.tap('#mistakesBtn'); await lab.wait(600); });
  await d.step('mistakes', async () => { await lab.wait(3500); return (await seen(page, '#mistakeView')).slice(0, 1200); });
  await d.step('the cards', async () => { await page.evaluate(() => document.getElementById('mistTools').scrollIntoView()); await lab.wait(600); return (await seen(page, '#mistList')).slice(0, 900); });
  await d.step('practise all', async () => { await press(page, /Practise all/, '#mistTools'); await lab.wait(1200); return seen(page, '#pracModal'); });
  for (let i = 0; i < 6; i++) {
    const q = await page.evaluate(() => typeof prac !== 'undefined' && prac && prac.ids[prac.i] && (m => m && { q: m.question, mcq: m.type === 'mcq' })(pracCurrent())).catch(() => null); if (!q) break;
    const Q = BOOK.whole.qs.find(x => x[2] === q.q) || [];
    await d.step('practice ' + (i + 1) + ': ' + Q[0], async () => {
      if (q.mcq) { const o = page.locator('#pracBody button:visible,#pracBody label:visible').filter({ hasText: i ? '6' : '5' }).first(); await o.tap(); } else await page.locator('#pracBody textarea:visible').first().fill(i === 1 ? 'I do not know' : Q[4] || '20');
      await lab.wait(200); const c = page.locator('#pracFoot .btnPrimary:visible').first(); await c.tap(); await lab.wait(900); if (i < 2) await lab.shot(page, 'prac-wait'); await lab.wait(3800); return seen(page, '#pracBody,#pracFoot'); }, i < 3);
    await d.step('next', async () => { const n = page.locator('#pracFoot button:visible', { hasText: /Next|Finish|Done|Skip/ }).first(); const w = await n.innerText(); await n.tap(); await lab.wait(700); return w; }, i > 3);
  }
  await d.step('practice over', async () => { await lab.wait(800); const s = await seen(page, '#pracModal'); const b = page.locator('#pracModal button:visible', { hasText: /Done|Close|Back/ }).first(); if (await b.count()) { await lab.shot(page, 'prac-end'); await b.tap(); } await lab.wait(800); return s; });
  await d.step('adventure', async () => { await page.tap('#adventureNav'); await lab.wait(1200); return (await seen(page, '.adv-dialog,[class*=adv-][role=dialog],dialog[open]')).slice(0, 900); });
  await d.step('close adventure', async () => { await page.locator('.adv-close:visible').first().tap(); await lab.wait(300); await page.tap('#mistBackBtn'); await lab.wait(900); }, false);
  lab.cur = BOOK.water;
  await d.step('upload window', async () => { await press(page, 'Upload a worksheet', '#homeView'); await lab.wait(600); return (await seen(page, '#uploadModal')).slice(0, 700); });
  await d.step('uploading, 1 s in', async () => { const [c] = await Promise.all([page.waitForEvent('filechooser', { timeout: 6000 }), page.tap('#upGo')]); await c.setFiles([{ name: 'scan0001.pdf', mimeType: 'application/pdf', buffer: await pdf(lab, BOOK.water, false) }]); await lab.wait(1000); });
  await d.step('uploaded and open', async () => { const t = await ready(lab, page); await lab.wait(3000); return { t, title: await seen(page, '#wsTitle'), key: await seen(page, '#keyChip') }; });
  const h = (n, x, y) => hand(page, n, x, y, kind === 'finger' ? 'touch' : 'pen');
  await d.step('writes, iPad locked in between', async () => { await tt(page, '.toolBtn[data-tool="pen"]'); await h(1, 80, 200); await lock(lab, page, 4000); await h(1, 80, 380); await h(2, 80, 150); await saved(lab, page); await lab.wait(600); return page.evaluate(() => annotations.length); });
  await d.step('ask about this', async () => { await tt(page, '#snipBtn'); await lab.wait(300); await drag(page, kind === 'finger' ? 'touch' : 'pen', 1, [[50, 120], [500, 230]]); await lab.wait(900); return { chat: await seen(page, '#pane-chat,#buddyFoot') }; });
  await d.step('asks', async () => { await page.fill('#chatInput', 'Why is there water outside the can?'); await press(page, /Send|➤/, '#buddyFoot'); await lab.wait(1000); await lab.shot(page, 'ask-wait'); await wait(lab, page, () => !aiBusy); await lab.wait(800); return seen(page, '#chatThread'); });
  await d.step('mark the homework', async () => { await pane(page, 'marking'); await page.tap('#buddyFoot .footRow .btnPrimary'); await lab.wait(400); if (await page.locator('.markChoiceBtn').first().isVisible()) await page.locator('.markChoiceBtn').first().tap(); await lab.wait(1000); const t = await marked(lab, page); await lab.wait(2500); return { t, sum: await seen(page, '#markSummary') }; });
  await d.step('home by itself', async () => { await page.tap('#backBtn'); await wait(lab, page, () => view === 'home'); await lab.wait(1200); return seen(page, '#wsList .wsCard'); });
};
export const dayThree = async (lab, page, d, kind, T) => {
  const h = (n, x, y) => hand(page, n, x, y, kind === 'finger' ? 'touch' : 'pen'); lab.cur = BOOK.whole;
  lab.ok('the teacher sets a second paper', await setPaper(lab, T, BOOK.frac));
  await d.step('DAY 3: reloaded', async () => { const t = Date.now(); await morning(lab, page, 2, true); const s = Date.now() - t; await lab.wait(2500); return { s, home: (await seen(page, '#homeSignedIn')).slice(0, 900) }; });
  await d.step('quick practice', async () => { await page.locator('#quickPracBtn').scrollIntoViewIfNeeded(); await page.tap('#quickPracBtn'); await lab.wait(2500); return seen(page, '#qpModal'); });
  await d.step('quick practice, go', async () => { await page.locator('#qpFoot .btnPrimary').tap(); await lab.wait(1500); return seen(page, '#pracModal'); });
  await d.step('draws the answer', async () => { const r = await page.evaluate(async () => { const c = document.querySelector('#pracBody .pdInk'); if (!c) return 'no ink'; c.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 200)); const b = c.getBoundingClientRect(); const f = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: 'pen', isPrimary: true, bubbles: true, cancelable: true, button: t === 'pointermove' ? -1 : 0, buttons: t === 'pointerup' ? 0 : 1, pressure: .5, clientX: b.left + x, clientY: b.top + y })); f('pointerdown', 60, 50); for (let i = 1; i < 14; i++) f('pointermove', 60 + i * 9, 50 + (i % 4) * 7); f('pointerup', 190, 52); return [Math.round(b.width), Math.round(b.height)]; }); await lab.wait(400); return r; });
  await d.step('stops half way', async () => { const b = page.locator('#pracModal button:visible', { hasText: /✕|Close|Stop|Finish/ }).first(); await b.tap(); await lab.wait(900); const s = await seen(page, '#pracModal'); const e = page.locator('#pracModal button:visible', { hasText: /Done|Close|Back/ }).first(); if (await e.count()) await e.tap(); await lab.wait(700); return { s, v: await page.evaluate(() => view) }; });
  await d.step('back to the first paper', async () => { if (await page.evaluate(() => view !== 'home')) { await page.tap('#mistBackBtn').catch(() => {}); await lab.wait(800); } await card(page, 'Whole Numbers').locator('button', { hasText: /Open|Carry on/ }).first().tap(); const t = await ready(lab, page); await lab.wait(2500); return { t, tool: await page.evaluate(() => tool) }; });
  await d.step('puts Q3 right', async () => { await tt(page, '.toolBtn[data-tool="pen"]'); await h(1, 300, 440); await h(2, 80, 420); lab.fixed.add(BOOK.whole.name + '3'); await saved(lab, page); await pane(page, 'marking'); await lab.wait(300); await page.tap('#buddyFoot .footRow .btnPrimary'); await lab.wait(500); return seen(page, '#buddyFoot,.modalBack.open'); });
  await d.step('marked again', async () => { const b = page.locator('.markChoiceBtn', { hasText: 'Remark' }).first(); await b.tap(); await lab.wait(1500); await lab.shot(page, 'remark-wait'); const t = await marked(lab, page); await lab.wait(2500); return { t, sum: await seen(page, '#markSummary') }; });
  await d.step('to the whiteboard', async () => { await tt(page, '#wsBoardBtn'); await lab.wait(400); await drag(page, kind === 'finger' ? 'touch' : 'pen', 1, [[50, 340], [520, 470]]); await lab.wait(1500); return { w: await seen(page, '.modalBack.open'), v: await page.evaluate(() => view) }; });
  await d.step('on the board', async () => { const n = page.locator('.modalBack.open button:visible', { hasText: /New/ }).first(); if (await n.count()) await n.tap(); await lab.wait(2500); return { v: await page.evaluate(() => view), w: (await seen(page, '#wbEditor,#boardView')).slice(0, 500) }; });
  await d.step('writes on the board', async () => { const r = await page.evaluate(async () => { const s = document.querySelector('.wbStage'); if (!s) return 'no board'; const b = s.getBoundingClientRect(), n0 = wb.inst.board().strokes.length, X = b.left + b.width * .3, Y = b.top + b.height * .7, t = document.elementFromPoint(X, Y); const f = (k, x, y) => t.dispatchEvent(new PointerEvent(k, { pointerId: 7, pointerType: 'pen', isPrimary: true, bubbles: true, cancelable: true, composed: true, button: k === 'pointermove' ? -1 : 0, buttons: k === 'pointerup' ? 0 : 1, pressure: .5, clientX: x, clientY: y })); f('pointerdown', X, Y); for (let i = 1; i < 16; i++) { f('pointermove', X + i * 8, Y + (i % 3) * 9); await new Promise(r => setTimeout(r, 8)); } f('pointerup', X + 130, Y); return [n0, wb.inst.board().strokes.length]; }); await lab.wait(3000); return r; });
  await d.step('back from the board', async () => { await page.tap('#wbBackBtn').catch(() => page.tap('#wbCloseBtn')); await lab.wait(1500); return { v: await page.evaluate(() => [view, docName]) }; });
  await d.step('home, day 3', async () => { if (await page.evaluate(() => view === 'ws')) await page.tap('#backBtn'); else await page.tap('#brandHome'); await wait(lab, page, () => view === 'home'); await lab.wait(1200); return seen(page, '#wsList .wsCard'); });
};
export const dayFour = async (lab, page, d, kind) => {
  const h = (n, x, y) => hand(page, n, x, y, kind === 'finger' ? 'touch' : 'pen'); lab.cur = BOOK.frac;
  await d.step('DAY 4: same tab, sees the new paper', async () => { await morning(lab, page, 3, false); await lab.wait(2500); await top(page); return seen(page, '#wsList .wsCard'); });
  await d.step('starts it', async () => { await card(page, 'Fractions').locator('button', { hasText: 'Start it' }).tap(); const t = await ready(lab, page); await lab.wait(1500); return t; });
  await d.step('page 1, wifi drops', async () => { await tt(page, '.toolBtn[data-tool="pen"]'); await h(1, 80, 190); page.wifi = false; await h(1, 80, 330); await lab.wait(5000); return seen(page, '#saveBtn'); });
  await d.step('wifi back', async () => { page.wifi = true; await page.evaluate(() => window.dispatchEvent(new Event('online'))); await saved(lab, page); await lab.wait(500); return seen(page, '#saveBtn'); });
  await d.step('marks page 1 only', async () => { lab.half = q => q[1] === 2; await pane(page, 'marking'); await page.tap('#buddyFoot .footRow .btnPrimary'); await lab.wait(400); await lab.shot(page, 'half-choice'); if (await page.locator('.markChoiceBtn').first().isVisible()) await page.locator('.markChoiceBtn').first().tap(); await lab.wait(1000); const t = await marked(lab, page); await lab.wait(2000); return { t, sum: await seen(page, '#markSummary'), list: await seen(page, '#markList') }; });
  await d.step('tab reloaded in the middle of writing', async () => { await h(2, 80, 130); await page.reload(); const t = Date.now(); await lab.signIn(page); await lab.wait(2500); return { s: Date.now() - t, v: await page.evaluate(() => [view, docName]), c: await seen(page, '#wsList .wsCard') }; });
  await d.step('carries on', async () => { await card(page, 'Fractions').locator('button', { hasText: /Open|Carry on/ }).first().tap(); const t = await ready(lab, page); await lab.wait(2000); return { t, ink: await page.evaluate(() => [annotations.filter(a => a.page === 1).length, annotations.filter(a => a.page === 2).length]), bottom: await page.evaluate(() => lessonView().page) }; });
  await d.step('turns the iPad', async () => { const v = page.viewportSize(); await page.setViewportSize({ width: v.height, height: v.width }); await lab.wait(900); });
  await d.step('turns it back', async () => { const v = page.viewportSize(); await page.setViewportSize({ width: v.height, height: v.width }); await lab.wait(900); await saved(lab, page); }, false);
};
export const dayFive = async (lab, page, d, kind, kid) => {
  const h = (n, x, y) => hand(page, n, x, y, kind === 'finger' ? 'touch' : 'pen'); lab.half = null;
  await d.step('DAY 5: the paper is still open', async () => { await morning(lab, page, 4, false); await lab.wait(2500); return { v: await page.evaluate(() => [view, docName, annotations.length]) }; });
  await d.step('writes the rest', async () => { await tt(page, '.toolBtn[data-tool="pen"]'); await h(2, 80, 290); await saved(lab, page); });
  await d.step('mark what is left', async () => { await pane(page, 'marking'); await page.tap('#buddyFoot .footRow .btnPrimary'); await lab.wait(500); const w = await seen(page, '#buddyFoot,.modalBack.open'); await lab.shot(page, 'left-choice'); await page.locator('.markChoiceBtn', { hasText: /left/i }).first().tap(); await lab.wait(1000); const t = await marked(lab, page); await lab.wait(2500); return { w, t, sum: await seen(page, '#markSummary') }; });
  await d.step('my report', async () => { await press(page, 'My report', '#pane-marking'); await lab.wait(800); return (await seen(page, '#reportModal')).slice(0, 900); });
  await d.step('report closed, home', async () => { await press(page, 'Done', '#reportModal'); await page.tap('#backBtn'); await wait(lab, page, () => view === 'home'); await lab.wait(1500); return seen(page, '#wsList .wsCard'); });
  await d.step('my progress', async () => { await page.tap('#progressBtn'); await lab.wait(1200); return (await seen(page, '#progressModal')).slice(0, 700); });
  await d.step('mistakes, sorted', async () => { await press(page, 'Done', '#progressModal'); await page.tap('#mistakesBtn'); await lab.wait(3000); return (await seen(page, '#mistakeView')).slice(0, 1000); });
  await d.step('rewards', async () => { await page.tap('#adventureNav'); await lab.wait(1200); const s = (await seen(page, '.adv-dialog,[class*=adv-][role=dialog],dialog[open]')).slice(0, 500); await page.locator('.adv-close:visible').first().tap(); return s; });
  await d.step('deletes the homework', async () => { await page.tap('#mistBackBtn'); await lab.wait(800); const c = card(page, 'Water'); lab.note(await c.innerText()); await c.locator('button', { hasText: /🗑|Delete/ }).first().tap(); await lab.wait(700); await lab.shot(page, 'delete-ask'); const s = await seen(page, '#delModal'); await page.locator('#delYes').tap(); await lab.wait(2500); return { s, cards: await seen(page, '#wsList .wsCard h3') }; });
  const m = (await lab.db.collection('users').doc(kid.uid).collection('mistakes').get()).docs.map(x => x.data()); lab.note('the book in the database', m.map(x => [x.docName, x.number, x.verdict, x.skipped, x.cleared, x.removed].join('/')));
  lab.note('papers', (await lab.db.collection('tutorWorksheets').where('ownerUid', '==', kid.uid).get()).docs.map(x => [x.data().name, JSON.stringify(x.data().score)]));
};
export async function week(lab, o, tag, days = [1, 2, 3, 4, 5]) {
  const { T, kid, page } = await setup(lab, o), d = diary(lab, page, tag), k = o.kind;
  if (days.includes(1)) await dayOne(lab, page, d, k); if (days.includes(2)) await dayTwo(lab, page, d, k); if (days.includes(3)) await dayThree(lab, page, d, k, T); if (days.includes(4)) await dayFour(lab, page, d, k); if (days.includes(5)) await dayFive(lab, page, d, k, kid);
  end(lab, page, tag); lab.note('what the AI was asked', lab.asked.reduce((o, x) => (o[x] = (o[x] || 0) + 1, o), {}));
}
