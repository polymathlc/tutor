import { paper, box, free, at, quiet, LONG } from '../look-kit.mjs';
import * as M from '../help-marking.mjs';
import { auditInit } from '../look-audit.mjs';
import { mine } from '../help-teacher.mjs';
/* Every sheet that is not a .modalBack: Tab stays in it, Escape closes it, the focus comes back. */
const tour = async (lab, page, name, opener, sel, { menu = false } = {}) => {
  const f = []; await page.evaluate(s => document.querySelector(s).focus(), opener).catch(() => {}); await page.keyboard.press('Enter'); if (!await lab.until(page, s => { const m = document.querySelector(s); return m && m.checkVisibility(); }, sel, 5000)) { lab.ok(name + ' opens from the keyboard', false); return; }
  await lab.wait(500); if (!await page.evaluate(s => document.querySelector(s).contains(document.activeElement), sel)) f.push('the focus is not moved into it (it is on ' + await page.evaluate(() => document.activeElement.id || document.activeElement.className || document.activeElement.tagName) + ')');
  const out = []; for (let i = 0; i < 45; i++) { await page.keyboard.press('Tab'); const o = await page.evaluate(s => { const a = document.activeElement; return a !== document.body && !document.querySelector(s)?.contains(a) ? '#' + (a.id || a.className) : ''; }, sel); if (o && !out.includes(o)) out.push(o); } if (out.length) f.push('Tab goes behind it to ' + out.slice(0, 6).join(', ') + (out.length > 6 ? ' and ' + (out.length - 6) + ' more' : ''));
  const d = await page.evaluate(s => { const m = document.querySelector(s), r = m.matches('[role]') ? m : m.querySelector('[role*=dialog]'); return { name: r && (r.getAttribute('aria-label') || document.getElementById(r.getAttribute('aria-labelledby'))?.textContent.trim()), role: r && r.getAttribute('role') }; }, sel); if (!d.name || !/dialog/.test(d.role)) f.push('not announced as a window: ' + JSON.stringify(d));
  await page.keyboard.press('Escape'); if (!await lab.until(page, s => { const m = document.querySelector(s); return !m || !m.checkVisibility(); }, sel, 1500)) f.push('Escape leaves it open'); else { await lab.wait(150); const b = await page.evaluate(s => document.activeElement === document.querySelector(s) ? '' : document.activeElement.id || document.activeElement.className || document.activeElement.tagName, opener); if (b) f.push('the focus is not given back (it is on ' + b + ')'); }
  lab.ok(name + ': works from the keyboard', !f.length, f);
};
export async function sheetsAndTheKeyboard(lab) {
  M.marks(lab); const kid = await lab.student({ name: 'Caius Tan' }), id = await M.paper(lab, kid, { pages: 1 }), page = await lab.page({ user: kid, size: 'laptop' }); await lab.until(page, () => !document.querySelector('#consultLogBtn').hidden);
  await tour(lab, page, 'My answers', '#consultLogBtn', '.caLogBack'); await page.evaluate(() => document.querySelector('.caLogBack')?.remove());
  await tour(lab, page, 'Adventure', '#adventureNav', '.adv-modal-backdrop'); await tour(lab, page, 'Install', '#installAppBtn', '.pwa-sheet-backdrop');
  await lab.openWs(page, id); await tour(lab, page, 'My worksheets side bar', '#filesBtn', '#filesPanel');
  await page.evaluate(() => openBuddy('marking')); await M.press(page); await M.ended(lab, page); await lab.wait(800); await page.evaluate(() => { [...document.querySelectorAll('#markSummary button')].find(b => /Objective report/.test(b.textContent)).id = 'qaObj'; }); await tour(lab, page, 'Objective report', '#qaObj', '.lpBack');
  await page.evaluate(() => { document.querySelector('.lpBack')?.remove(); showView('mistake'); loadMistakes(); }); await lab.until(page, () => document.querySelector('#lotHost [role=button]')); await lab.wait(500); await page.evaluate(() => { document.querySelector('#lotHost [role=button]').id = 'qaLot'; }); await tour(lab, page, 'Topic', '#qaLot', '.lot-focusBack'); quiet(lab, page);
}
sheetsAndTheKeyboard.limit = 150000;
/* A phone held sideways: the panel gets out of the way of the page it asks you to touch. */
export async function sidewaysPhoneCanCutAPart(lab) {
  const kid = await lab.student({ name: 'Ana' }), id = await lab.worksheet(kid, { pageCount: 1 });
  for (const size of [[844, 390], [390, 844]]) {
    const page = await lab.page({ user: kid, size }); await lab.openWs(page, id); await page.evaluate(() => closeBuddy()); await lab.wait(200); await page.click('#buddyFab'); await page.click('.bTab[data-bpane="chat"]'); await lab.wait(200); await page.locator('#buddyFoot button').first().click(); await lab.until(page, () => document.querySelector('.snipVeil')); await lab.wait(300); await lab.shot(page, 'snip-' + size[0]);
    const seen = await page.evaluate(() => { const v = document.getElementById('viewerArea').getBoundingClientRect(), b = document.getElementById('buddy'), r = b.checkVisibility() ? b.getBoundingClientRect() : null; return { page: Math.round(v.height), hidden: r ? Math.round(Math.max(0, v.bottom - Math.max(v.top, r.top))) : 0 }; });
    lab.ok(size[0] + ' wide: ✂ shows the page to cut from', seen.page - seen.hidden > 120, seen); quiet(lab, page); await page.context().close();
  }
}
/* A file name with no spaces, as a scanner writes it, does not stretch its card. */
export async function aLongFileNameKeepsItsCard(lab) {
  const kid = await lab.student({ name: 'Ana' }), pdf = await lab.pdf(1); await lab.worksheet(kid, { pdf, pageCount: 1 }); await lab.worksheet(kid, { pdf, pageCount: 1, name: 'P5_Science_Heat_Revision_Worksheet_final_scan_2026_12_01.pdf' });
  for (const size of ['ipad', 'laptop', 'phone']) { const page = await lab.page({ user: kid, size }); await lab.until(page, () => document.querySelectorAll('#wsList .wsCard').length >= 2); await lab.wait(800); const w = await page.evaluate(() => [...document.querySelectorAll('#wsList .wsCard')].map(c => Math.round(c.getBoundingClientRect().width))); lab.ok(size + ': the cards are one width', Math.max(...w) - Math.min(...w) < 4, w); await page.evaluate(() => document.querySelector('#wsList').scrollIntoView()); await lab.shot(page, 'longname-' + size); await page.context().close(); }
}
/* The shelf stays where it was while the adventure arrives. */
export async function theShelfDoesNotRunAway(lab) {
  const kid = await lab.student({ name: 'Ana' }), pdf = await lab.pdf(1); for (let i = 0; i < 3; i++) await lab.worksheet(kid, { pdf, pageCount: 1, name: 'Paper ' + i });
  for (const slow of [0, 1500]) { lab.fnDelay = slow; const page = await lab.page({ user: kid, size: 'ipad', signIn: false, init: auditInit }); await page.evaluate(() => { window.__tops = []; const t = () => { const c = document.querySelector('#wsList .wsCard'); if (c && c.checkVisibility()) { const y = Math.round(c.getBoundingClientRect().top), l = window.__tops.at(-1); if (!l || Math.abs(l[1] - y) > 4) window.__tops.push([Math.round(performance.now()), y]); } requestAnimationFrame(t); }; t(); });
    await lab.signIn(page); await lab.wait(3500 + slow); const t = await page.evaluate(() => __tops); lab.ok('functions ' + slow + ' ms slower: the first paper stays where it first appeared', t.length === 1, 'ms, top: ' + JSON.stringify(t)); await page.context().close(); }
}
/* The teacher's home on a phone has no empty hole. */
export async function theTeachersPhone(lab) {
  await lab.teacher(); await mine(lab, 'Beads'); const page = await lab.page({ user: lab.TEACHER, size: 'phone' }); await lab.until(page, () => worksheets.length); await lab.wait(1500);
  const r = await page.evaluate(() => { const c = document.querySelector('#adventureHome .adv-hero, #adventureHome section, #adventureHome > *'), b = [...c.querySelectorAll('*')].filter(n => n.checkVisibility() && !n.children.length && (n.textContent.trim() || (n.tagName === 'IMG' && n.naturalWidth && +getComputedStyle(n).opacity))).map(n => n.getBoundingClientRect().bottom), q = c.getBoundingClientRect(); return { cls: c.className, height: Math.round(q.height), empty: Math.round(q.bottom - Math.max(...b)), art: [...c.querySelectorAll('*')].filter(n => n.getBoundingClientRect().height > 150).map(n => n.className + ' ' + Math.round(n.getBoundingClientRect().height)) }; });
  lab.ok('no hole under Manage learners', r.empty < 60, r); await lab.shot(page, 'teacher-phone');
}
/* Boards and the model suite on a phone held sideways and on a laptop at 200 %: there is somewhere to draw, all of it on the screen. */
export async function shortScreensHaveRoomToDraw(lab) {
  const { page } = await paper(lab, { size: [844, 390] }); await page.evaluate(() => closeBuddy());
  for (const [w, h] of [[844, 390], [683, 384]]) { await page.setViewportSize({ width: w, height: h }); await lab.wait(200); await page.evaluate(() => openModelStudio()); await lab.wait(400); const m = await page.evaluate(() => { const c = document.getElementById('msCanvas') || document.querySelector('#msCard canvas'), f = c.closest('.canvas-frame') || c.parentElement, a = f.getBoundingClientRect(); let t = a.top, b = Math.min(a.bottom, innerHeight), p = f.parentElement; while (p) { if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowY)) { const q = p.getBoundingClientRect(); t = Math.max(t, q.top); b = Math.min(b, q.bottom); } p = p.parentElement; } return Math.round(b - t); }); await lab.shot(page, 'model-' + w); lab.ok(w + ': the model suite shows a board to draw on', m >= 100, m + ' px'); await page.evaluate(() => closeModelStudio()); }
  await page.evaluate(() => wbShowList()); await lab.until(page, () => wb.list !== null); await page.click('.wbListNew'); await lab.until(page, () => wb.rec && document.getElementById('wbEditor').classList.contains('open')); await lab.wait(300);
  for (const [w, h] of [[844, 390], [683, 384], [390, 844]]) { await page.setViewportSize({ width: w, height: h }); await lab.wait(300); const s = await box(page, '.wbStage'); await lab.shot(page, 'board-' + w); lab.ok(w + ': all of the whiteboard is on the screen', s.b <= h + 1, s); lab.ok(w + ': half the screen is board', Math.min(s.b, h) - s.t >= h * .5, Math.min(s.b, h) - s.t + ' of ' + h); }
  quiet(lab, page);
}
/* On a phone, a hint leaves some of the question it is about on the screen. */
export async function aHintOnAPhone(lab) {
  const kid = await lab.student({ name: 'Ana' }), id = await lab.worksheet(kid, { pageCount: 1 });
  for (const size of [[390, 844], [360, 740], [844, 390]]) {
    const page = await lab.page({ user: kid, size }); await lab.openWs(page, id); await page.evaluate(() => closeBuddy()); await lab.wait(150); await page.click('#buddyFab'); await page.click('.bTab[data-bpane="hints"]'); await page.click('#buddyFoot .btnPrimary'); await lab.wait(300); const p = await at(page, 1, 200, 110); await page.mouse.click(...p); await lab.until(page, () => hints.length && !hints[0].working); await lab.wait(1200); await lab.shot(page, 'hint-' + size[0]);
    const r = await page.evaluate(() => { const v = document.getElementById('viewerArea').getBoundingClientRect(); let n = 0; for (let y = v.top; y < v.bottom; y += 4) { const h = document.elementFromPoint(innerWidth / 2, y); if (h && h.closest('#viewerArea')) n += 4; } const q = pages[0].svg.getBoundingClientRect(); const y = q.top + 110 * scale; const h = document.elementFromPoint(Math.min(innerWidth - 5, q.left + 150 * scale), y); return { paper: n, question: !!h && !!h.closest('#viewerArea') }; });
    lab.ok(size[0] + ': the question the hint is about can be seen', r.question && r.paper >= 100, r); quiet(lab, page); await page.context().close();
  }
}
/* My report on an iPad standing up: every column is there. */
export async function theReportFits(lab) {
  M.marks(lab); const { page } = await M.start(lab, { pages: 1, page: { size: 'ipad' } }); await M.press(page); await M.ended(lab, page); await page.evaluate(() => openReport()); await lab.wait(300);
  for (const [w, h] of [[820, 1180], [744, 1133], [390, 844]]) { await page.setViewportSize({ width: w, height: h }); await lab.wait(200); const r = await page.evaluate(() => [...document.querySelectorAll('#reportBody table')].map(t => { let p = t.parentElement; while (p && !/auto|scroll|hidden/.test(getComputedStyle(p).overflowX)) p = p.parentElement; return [t.offsetWidth, p.clientWidth, p.className || p.id]; })); await lab.shot(page, 'report-' + w); lab.ok(w + ': the tables fit', r.every(x => x[0] <= x[1] + 2), r); }
}
