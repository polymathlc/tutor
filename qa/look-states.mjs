import { crawl, auditInit, SIZES8 } from './look-audit.mjs';
import { LONG, KEYED, pen } from './look-kit.mjs';
import { mistake, mcq } from './practice-help.mjs';
import * as M from './help-marking.mjs';
const ZH = '小明每天早上六点起床，先帮妈妈浇花，然后才吃早餐。因为他觉得帮助别人是一件快乐的事，所以他从来不觉得辛苦。';
export const js = f => page => page.evaluate(f);
export const click = (sel, w = 300) => async page => { await page.locator(sel).first().click({ timeout: 5000 }); await page.waitForTimeout(w); };
export const esc = async page => { await page.keyboard.press('Escape'); };
const shut = id => js(`document.getElementById('${id}').classList.remove('open')`);
export async function seedPupil(lab, name = LONG) {
  const kid = await lab.student({ name, students: [{ name, level: 'P5', subject: 'both' }, { name: '陈小明', level: 'P3', subject: 'science' }] }), pdf = await lab.pdf(2);
  const ids = []; for (const [n, x] of [['Division practice', { subject: 'math' }], ['A paper with a very much longer name than the others have, Rosyth School Preliminary Examination Paper 2 2024', { subject: 'math' }], ['小学五年级数学期末考试练习卷第二部分应用题', { subject: 'math' }], ['Heat_revision_final_final_v3_scan_2025_12_01_1234567890.pdf', { subject: 'science' }], ['Light and shadows', { subject: 'science' }], ['Fractions', { subject: 'math', level: 'P6' }]])
    ids.push(await lab.worksheet(kid, { name: n, pdf, pageCount: 2, ...x, body: { annotations: [pen(1, 80, 160)], hints: [], marking: { items: [] }, chat: [], key: KEYED } }));
  await mistake(lab, kid.uid, { id: 'm1', ago: 5, pic: '<b>4)</b> A rectangular tank 40 cm by 20 cm by 30 cm is two-thirds full of water. How much water is in the tank?', question: 'A rectangular tank is two-thirds full.', topic: 'Volume', feedback: 'Find the volume of the whole tank first, then two-thirds of it.' });
  await mistake(lab, kid.uid, { id: 'm2', ago: 3000, question: ZH, studentAnswer: ZH.slice(0, 20), answer: ZH, explanation: ZH, topic: '应用题', number: '12(a)(ii)' });
  await mcq(lab, kid.uid, 3); await mcq(lab, kid.uid, 4); await mistake(lab, kid.uid, { id: 'm5', ago: 9000, subject: 'science', topic: 'Heat', question: 'Why does the metal spoon feel colder than the wooden spoon?', answer: 'Metal is a better conductor of heat than wood, so it conducts heat away from the hand faster.', studentAnswer: 'It is cold.', cleared: true });
  return { kid, ids };
}
export const HOME = [
  ['home', async () => {}, null],
  ['home end', js(() => { const v = document.getElementById('homeView'); v.scrollTop = v.scrollHeight; const m = v.querySelector('main'); m.scrollTop = m.scrollHeight; }), js(() => { document.getElementById('homeView').scrollTop = 0; })],
  ['apps', click('#appsBtn'), esc],
  ['more', async p => { await p.setViewportSize({ width: 744, height: 1133 }); await p.waitForTimeout(200); await p.click('#moreBtn', { timeout: 3000 }); }, async p => { await p.keyboard.press('Escape'); await p.mouse.click(5, 700); }],
  ['adventure', js(() => document.getElementById('adventureNav').click()), async p => { await p.keyboard.press('Escape'); }],
  ['upload', click('#uploadBtn'), esc], ['upload advanced', async p => { await p.click('#uploadBtn'); await p.evaluate(() => { document.querySelectorAll('#uploadModal details').forEach(d => { d.open = true; }); }); }, esc],
  ['find paper', click('#findPaperBtn', 600), esc],
  ['progress', click('#progressBtn', 800), esc],
  ['who switch LAST', js(() => switchStudent()), async p => { await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open'))); }],
  ['quick practice', click('#quickPracBtn', 700), click('#qpClose')],
  ['card menu', async p => { await p.locator('#wsList .wsCard button').last().scrollIntoViewIfNeeded(); }, null],
  ['delete asks', async p => { await p.locator('#wsList .wsCard button', { hasText: /Delete|🗑/ }).first().click({ timeout: 3000 }); }, click('#delNo')],
  ['rename', js(() => openRenameModal(worksheets[1].id)), esc], ['shelf', js(() => openShelfPick(worksheets[1].id)), esc], ['help level', js(() => openGradeModal(worksheets[1].id)), esc],
  ['start fresh', js(() => freshOpen()), esc],
  ['install', js(() => document.getElementById('installAppBtn')?.click()), async p => { await p.keyboard.press('Escape'); }],
];
export const BOOK = [
  ['mistakes', async p => { await p.evaluate(() => { showView('mistake'); loadMistakes(); }); await p.waitForTimeout(1200); }, null, { stays: true }],
  ['mistakes list', js(() => document.getElementById('mistBookHead').scrollIntoView()), null], ['mistakes last', js(() => { const c = document.querySelectorAll('#mistList .mistCard'); c[c.length - 1]?.scrollIntoView(); }), null],
  ['objective', async p => { await p.locator('#lotHost [role=button]').first().click({ timeout: 3000 }); }, esc],
  ['practise open', async p => { await p.evaluate(() => pracStart(['m1', 'm2'])); await p.waitForTimeout(900); }, null, { stays: true }],
  ['practise checked', async p => { await p.locator('#pracModal textarea, #pracModal input[type=text]').first().fill('72 / 3 = 24'); await p.locator('#pracModal button', { hasText: /Check|Mark/ }).first().click({ timeout: 3000 }); await p.waitForTimeout(1500); }, js(() => pracClose())],
  ['practise mcq', async p => { await p.evaluate(() => pracStart(['q3', 'q4'])); await p.waitForTimeout(900); }, js(() => pracClose())],
  ['crop', async p => { await p.evaluate(() => openCrop('m1')); await p.waitForTimeout(900); }, esc],
  ['boards none', async p => { await p.evaluate(() => wbShowList()); await p.waitForTimeout(900); }, null],
  ['board', async p => { await p.click('.wbListNew'); await p.waitForFunction(() => wb.rec && document.getElementById('wbEditor').classList.contains('open'), null, { timeout: 6000 }); }, click('#wbCloseBtn', 900)],
  ['boards one', async p => { await p.evaluate(() => wbShowList()); await p.waitForTimeout(900); }, js(() => showView('home'))],
];
const opts = lab => ({ sizes: SIZES8, touch: true, ...(lab.crawl || {}) });
export async function pupil(lab, o = {}) { const { kid, ids } = await seedPupil(lab); const page = await lab.page({ user: kid, size: [1180, 820], init: auditInit, ...o }); await lab.until(page, () => worksheets.length >= 6); await lab.wait(1200); return { page, kid, ids }; }
export async function pupilHome(lab) { const { page } = await pupil(lab); lab.note('jumps while home opened', await page.evaluate(() => __shift)); await crawl(lab, page, HOME, { ...opts(lab), tag: 'P-home ' }); lab.ok('no script errors', !page.errors.length, page.errors); }
export async function pupilBook(lab) { const { page } = await pupil(lab); await crawl(lab, page, BOOK, { ...opts(lab), tag: 'P-book ' }); lab.ok('no script errors', !page.errors.length, page.errors); }
export async function pupilPage(lab) {
  M.marks(lab, (p) => JSON.stringify({ questions: [M.row(p, 1, { verdict: 'wrong', feedback: ZH }), M.row(p, 2), M.row(p, 3, { verdict: 'partial', marks: '1/2' }), M.blank(p, 4)] }));
  const { page, ids } = await pupil(lab); await lab.openWs(page, ids[1]); await page.evaluate(() => openBuddy('hints'));
  const tab = n => click('.bTab[data-bpane="' + n + '"]');
  const ST = [
    ['ws hints none', tab('hints'), null],
    ['ws hint', async p => { await p.click('#buddyFoot .btnPrimary'); const b = await p.evaluate(() => { const r = pages[0].svg.getBoundingClientRect(); return [r.left + 200 * scale, r.top + 110 * scale]; }); await p.mouse.click(...b); await p.waitForFunction(() => hints.length && !hints[0].working, null, { timeout: 15000 }); await p.waitForTimeout(500); }, null],
    ['ws hint all rungs', async p => { for (let i = 0; i < 4; i++) { await p.locator('#hintList button', { hasText: /more|next|Another|Get/i }).first().click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(250); } }, null],
    ['ws marking none', tab('marking'), null],
    ['ws mark choice', async p => { await p.click('#buddyFoot .footRow .btnPrimary'); await p.waitForTimeout(300); }, null],
    ['ws marked', async p => { await p.locator('.markChoiceBtn').first().click({ timeout: 2000 }).catch(() => {}); await p.waitForFunction(() => marking.items.length >= 8 && !marking.running, null, { timeout: 40000 }); await p.waitForTimeout(2500); }, null],
    ['ws report', js(() => openReport()), esc], ['ws objectives sheet', js(() => openSheetLoReport()), esc],
    ['ws ask none', tab('chat'), null],
    ['ws ask', async p => { await p.fill('#chatInput', ZH); await p.keyboard.press('Enter'); await p.waitForTimeout(2500); }, null],
    ['ws live idle', tab('live'), null],
    ['ws files', click('#filesBtn', 500), js(() => filesClose())], ['ws print', click('#printBtn'), esc], ['ws snip', js(() => snipStart()), async p => { await p.keyboard.press('Escape'); }],
    ['ws model suite', js(() => openModelStudio()), js(() => closeModelStudio())],
    ['ws maths pad', js(() => { closeBuddy(); mthShow({ number: '1', ask: 'What would you do to find one group?', question: '3 equal groups contain 72 beads.' }); }), js(() => mthClose())],
    ['ws keyword', js(() => kwQuizShow({ concept: 'Sharing equally is division.', sentence: 'To share a total into equal groups we use [1].', blanks: [{ n: 1, answer: 'division', alt: [], clue: 'The opposite of multiplying' }], praise: 'Well done!' }, { number: '1' })), js(() => { kwQuizClose(); openBuddy('hints'); })],
    ['ws crop', js(() => {}), null], ['ws select', js(() => { setTool('select'); selectedId = annotations[0].id; renderAllOverlays(); }), js(() => setTool('pen'))],
    ['ws toast', js(() => toast('That worksheet could not be saved just now. It is kept on this device and will be tried again.', 20000)), js(() => document.getElementById('toast').classList.remove('show'))],
    ['ws consult', async p => { if (await p.locator('#consultBtn').isVisible()) await p.click('#consultBtn'); }, async p => { await p.locator('#consultPanel button', { hasText: 'Not now' }).click({ timeout: 1500 }).catch(() => {}); }],
  ];
  await crawl(lab, page, ST, { ...opts(lab), tag: 'P-ws ' }); lab.ok('no script errors', !page.errors.length, page.errors);
}
pupilHome.limit = pupilBook.limit = pupilPage.limit = 280000;
export async function outside(lab) {
  const page = await lab.page({ size: [1180, 820], init: auditInit }); await lab.wait(800);
  await crawl(lab, page, [['signed out', async () => {}, null], ['apps out', click('#appsBtn'), esc]], { ...opts(lab), tag: 'Out ' });
  const kid = await lab.student({ onboarded: false }), q = await lab.page({ user: kid, size: [1180, 820], init: auditInit }); await lab.until(q, () => document.querySelector('#onboardModal.open'));
  await crawl(lab, q, [['first questions', async () => {}, null, { stays: true }], ['first questions 2', async p => { await p.locator('#onboardModal button.btnPrimary').last().click({ timeout: 2000 }).catch(() => {}); }, null, { stays: true }]], { ...opts(lab), tag: 'Out ' });
  const k2 = await lab.student({ name: 'Ana' }), e = await lab.page({ user: k2, size: [1180, 820], init: auditInit }); await lab.wait(800);
  await crawl(lab, e, [['home empty', async () => {}, null], ['book empty', async p => { await p.evaluate(() => { showView('mistake'); loadMistakes(); }); await p.waitForTimeout(900); }, js(() => showView('home'))], ['progress empty', click('#progressBtn', 600), esc]], { ...opts(lab), tag: 'Out ' });
}
outside.limit = 200000;
