/* Folded away: what is on the screen while the lesson goes on, and when it ends. */
import { begin, ask, reply, noErrors, idle } from '../live-help.mjs';
import { LINE } from '../voice-help.mjs';
import { open } from '../help-teacher.mjs';
import { clean, alertOf, join, ask as call, pupil } from '../class-help.mjs';

export async function afterACallWithSomebodyWhoLeft(lab) {
  await lab.teacher(); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), a = await pupil(lab, 'Aisha Rahman'); await call(lab, a.P); await alertOf(T, 'Aisha').waitFor(); await a.P.context().close(); await join(T, 'Aisha'); await T.locator('#consultRoom').waitFor(); await T.evaluate(() => { const n = Date.now.bind(Date); Date.now = () => n() + 45000; });
  await lab.until(T, () => /End the call/.test(document.querySelector('#consultRoom .consultAsking')?.innerText || ''), null, 30000); await T.locator('#consultRoom .consultAsking button').click(); await lab.until(T, () => !document.getElementById('consultRoom'));
  await lab.db.collection('tutorConsults').doc('leftaquestionaaaaaaa').set({ v: 1, status: 'question', studentUid: 'q', studentName: 'Question Kid', worksheetName: 'P', worksheetId: 'w', at: Date.now(), seen: lab.Timestamp.now(), createdAt: lab.Timestamp.now(), question: { text: 'Why?', page: 1, ws: 'w', box: null, at: Date.now() } });
  await alertOf(T, 'Question Kid').locator('button', { hasText: 'Answer' }).click(); await T.locator('.caCard').waitFor(); await lab.wait(300);
  const s = await T.evaluate(() => { const n = document.querySelector('.caCard .consultAsking'); return [n.hidden, n.innerText]; }); lab.ok('the next window says nothing of a call that is over', s[0] && !s[1], s); clean(lab, T);
}
export async function foldedAndTheLineIsLost(lab) {
  for (const release of ['classic', 'published']) {
    const { page } = await begin(lab, { release, size: 'phone' }); await page.click('#buddyClose'); await lab.wait(300); await page.evaluate(() => toast(''));
    await page.evaluate(() => { const pc = liveTutor.pc; Object.defineProperty(pc, 'connectionState', { configurable: true, get: () => 'failed' }); pc.onconnectionstatechange(); }); await idle(lab, page);
    const s = await page.evaluate(() => document.querySelector('#toast.show')?.textContent || ''); lab.ok(release + ': folded away, a lesson that is lost says so', /audio connection was lost/.test(s), s); noErrors(lab, page); await page.context().close();
  }
}
export async function foldedAndPutAway(lab) {
  const { page } = await begin(lab, { size: 'phone' }); await page.click('#buddyClose'); await page.evaluate(() => { toast(''); window.__h = true; Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__h }); document.dispatchEvent(new Event('visibilitychange')); }); await idle(lab, page); await lab.wait(300);
  await page.evaluate(() => { window.__h = false; document.dispatchEvent(new Event('visibilitychange')); }); await lab.wait(200); const s = await page.evaluate(() => document.querySelector('#toast.show')?.textContent || ''); lab.ok('back again, they are told that it ended', /put away or the screen went off/.test(s), s);
  await page.evaluate(() => { toast(''); window.__h = true; document.dispatchEvent(new Event('visibilitychange')); window.__h = false; document.dispatchEvent(new Event('visibilitychange')); }); lab.ok('…once', !await page.locator('#toast.show').count()); noErrors(lab, page);
}
export async function foldedOnAPhoneSideways(lab) {
  const { page } = await begin(lab, { size: [667, 375] }); reply(lab, '[[work p1 400,500 | 3 groups = 72 | 1 group = 72 ÷ 3 | 1 group = ?]] ' + LINE); await ask(lab, page, ' How do I start question 1'); await lab.until(page, () => !document.getElementById('workStep').hidden, null, 5000); await page.click('#buddyClose'); await page.evaluate(() => { mthClose(); toast(''); }); await lab.wait(300);
  const over = () => page.evaluate(() => { const a = document.getElementById('buddyFab').getBoundingClientRect(), b = document.getElementById('workStep').getBoundingClientRect(); return Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top); });
  lab.ok('“Next step” does not stand on the button of the live lesson', !await over()); await page.click('#buddyFab'); lab.ok('…which opens the panel again', await page.locator('#liveEndBtn').isVisible()); noErrors(lab, page);
}
afterACallWithSomebodyWhoLeft.limit = 100000; foldedAndTheLineIsLost.limit = 90000;

/* A hint is asked for on a page seen whole, and the pupil scrolls on while an old iPad is still drawing that page to be read. */
export async function scrolledOnWhileItIsRead(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { pageCount: 8 }), page = await lab.page({ user: kid, size: 'ipad' }); await lab.openWs(page, id);
  await page.evaluate(() => { scale = 0.6; applyScale(); const g = pages[0].page, real = g.render.bind(g); g.render = o => { if (o.canvasContext.canvas.isConnected) return real(o); const t = real(o); return { promise: new Promise(r => setTimeout(r, 900)).then(() => t.promise), cancel: () => t.cancel() }; }; }); await lab.wait(500);
  const n = lab.ai.log.length; await page.evaluate(() => { askHintAt(pages[0], { x: 200, y: 150 }); $('viewerArea').scrollTop = 99999; }); await lab.wait(600); lab.ok('the page has been let go of', await page.evaluate(() => !pages[0].canvas.width));
  await lab.until(page, () => hints.length && !hints[0].working, null, 12000); const b = JSON.stringify(lab.ai.log.slice(n).find(x => x.kind === 'chat' && /who is stuck on ONE/.test(JSON.stringify(x.body.messages[0])))?.body || ''), pics = (b.match(/data:image/g) || []).length; lab.ok('the tutor is still shown the question', pics >= 2, pics); noErrors(lab, page);
}
