/* Round 3: a child who walks away, and a lesson on a phone. */
import { begin, status, said, saidBy, words, ask, reply, quiet, fresh, noErrors, openCalls } from '../live-help.mjs';
import { LINE } from '../voice-help.mjs';
export async function nobodyInTheRoom(lab) {
  const { page } = await begin(lab, { extra: { init: () => { window.__wake = 0; Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__wake++; return { release: async () => { window.__wake--; }, addEventListener() {} }; } } }); } } }); reply(lab, LINE); await ask(lab, page, ' How do I start question 1');
  // Nobody has said a word for forty minutes: the page's own clock is moved on, which is all the app looks at.
  await page.evaluate(() => { const real = Date.now, gap = 40 * 60000; Date.now = () => real.call(Date) + gap; }); await lab.wait(3500);
  lab.ok('after forty silent minutes the lesson has asked, or ended', await page.evaluate(() => liveTutor.phase !== 'live') || said(lab).some(t => /still there/i.test(t)), { status: await status(page), paidCalls: openCalls(lab), screenHeldOn: await page.evaluate(() => __wake) }); noErrors(lab, page);
}
export async function thePageOnAPhone(lab) {
  for (const release of ['classic', 'published']) { const { page } = await begin(lab, { release, size: 'phone', extra: { touch: true } }); reply(lab, LINE); await ask(lab, page, ' How do I start question 1'); await lab.wait(400);
    const share = await page.evaluate(() => { const v = document.getElementById('viewerArea'), a = v.getBoundingClientRect(); let k = 0, n = 0; for (let y = a.top + 4; y < innerHeight; y += 12) for (let x = 8; x < innerWidth; x += 12) { n++; const h = document.elementFromPoint(x, y); if (h && v.contains(h)) k++; } return Math.round(100 * k / n); });
    lab.ok(release + ': some of the worksheet can be seen while the tutor talks about it', share >= 15, share + '% of the space under the toolbar'); await page.click('#mthPad .mthClose'); await lab.wait(300); await lab.shot(page, 'e-phone-' + release); noErrors(lab, page); await page.context().close(); }
}
/* One sentence from somebody else while the tutor thinks. */
export async function oneInterruption(lab) {
  for (const release of ['classic', 'published']) { const { page } = await begin(lab, { release }); reply(lab, LINE); lab.ai.times.respFirst = 1200; await fresh(lab); const t = Date.now(); await lab.voice.ask(' How do I start question 1'); await lab.wait(500); await lab.voice.ask(' Dinner is nearly ready', { delegate: false }); await saidBy(lab, t, 1, 9000); const ms = Date.now() - t; await quiet(lab, page);
    const s = JSON.stringify(lab.ai.log.filter(x => x.kind === 'responses' && !x.body.text?.format).at(-1).body.input).replace(/data:image[^"\\]+/g, '').replace(/\\+"/g, '"'); lab.ok(release + ': the question is still answered', /beads/.test(words(said(lab, t))), said(lab, t)); lab.note(release, ms + ' ms', /"studentRequest":"[^"]*"/.exec(s)?.[0], /"recentConversation":\[[^\]]*\]/.exec(s)?.[0]); noErrors(lab, page); await page.context().close(); }
}
