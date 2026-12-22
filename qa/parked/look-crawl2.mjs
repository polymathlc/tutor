import * as S from '../look-states.mjs';
import { crawl, auditInit } from '../look-audit.mjs';
const { js, click, esc } = S;
const few = [[390, 844], [820, 1180], [1180, 820], [683, 384], [410, 590]], pics = [[390, 844], [683, 384], [820, 1180], [410, 590]];
export async function homeCards(lab) { const { page } = await S.pupil(lab); await crawl(lab, page, S.HOME.filter(s => /card|delete|rename|shelf|help level|start fresh/.test(s[0])), { sizes: few, pics, tag: 'P-home2 ' }); lab.ok('no script errors', !page.errors.length, page.errors); }
export async function bookPractise(lab) { const { page } = await S.pupil(lab); await crawl(lab, page, S.BOOK.filter(s => /^mistakes$|pract|crop/.test(s[0])), { sizes: few, pics, tag: 'P-book2 ' }); lab.ok('no script errors', !page.errors.length, page.errors); }
homeCards.limit = bookPractise.limit = 150000;
/* Safari's engine, a device set to dark. */
export async function safariDark(lab) {
  lab.engine = 'webkit'; const { page, ids } = await S.pupil(lab, { dark: true });
  const T = [['home', async () => {}, null], ['upload', click('#uploadBtn'), esc], ['mistakes list', async p => { await p.evaluate(() => { showView('mistake'); loadMistakes(); }); await p.waitForTimeout(1500); await p.evaluate(() => document.getElementById('mistBookHead').scrollIntoView()); }, js(() => showView('home'))],
    ['ws', async p => { await p.evaluate(i => { openWorksheet(i); }, ids[0]); await lab.wsReady(p); await p.evaluate(() => openBuddy('hints')); }, null], ['ws ask', js(() => showBuddyPane('chat')), null], ['ws live', js(() => showBuddyPane('live')), null], ['ws print', js(() => openPrintModal()), esc], ['ws text', async p => { await p.evaluate(() => { closeBuddy(); setTool('text'); }); const b = await p.evaluate(() => { const r = pages[0].svg.getBoundingClientRect(); return [r.left + 150 * scale, r.top + 150 * scale]; }); await p.mouse.click(...b); await p.keyboard.type('72 / 3 = 24 小明'); }, async p => { await p.keyboard.press('Escape'); }]];
  await crawl(lab, page, T, { sizes: [[390, 844], [820, 1180], [1180, 820], [844, 390]], pics: [[390, 844], [820, 1180], [844, 390]], tag: 'Safari dark ' }); lab.ok('no script errors', !page.errors.length, page.errors);
}
safariDark.limit = 200000;
/* A live lesson, running; and with everything in the air. */
export async function liveRunning(lab) {
  const { page, ids } = await S.pupil(lab); await lab.openWs(page, ids[0]); await page.evaluate(() => openBuddy('live')); await page.click('#liveStartBtn'); await lab.until(page, () => liveTutor.phase === 'live', null, 20000); await lab.voice.ask('How do I do question one?'); await lab.wait(3500);
  await crawl(lab, page, [['live on', async () => {}, null], ['live subtitles', js(() => { const s = document.getElementById('liveSubs'); s.hidden = false; s.classList.add('on'); s.textContent = 'Three equal groups hold 72 beads altogether. What would you do to find one group?'; floatBoxLayout(); }), null]], { sizes: [...few, [844, 390], [1366, 768]], pics: [[390, 844], [844, 390], [820, 1180], [1366, 768]], tag: 'P-live ' }); lab.ok('no script errors', !page.errors.length, page.errors);
}
/* What only the owner sees now. */
export async function newLook(lab) {
  lab.release = 'published'; const { page, ids } = await S.pupil(lab);
  await crawl(lab, page, [['home', async () => {}, null], ['ws', async p => { await p.evaluate(i => { openWorksheet(i); }, ids[0]); await lab.wsReady(p); await p.evaluate(() => openBuddy('hints')); }, null], ['ws live', js(() => showBuddyPane('live')), null], ['ws marking', js(() => showBuddyPane('marking')), null]], { sizes: [[390, 844], [820, 1180], [1180, 820], [844, 390], [1366, 768]], tag: 'New ' }); lab.ok('no script errors', !page.errors.length, page.errors);
}
liveRunning.limit = newLook.limit = 150000;
