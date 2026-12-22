import { crawl, auditInit, SIZES8 } from '../look-audit.mjs';
import { LONG } from '../look-kit.mjs';
import { mine, card, tap } from '../help-teacher.mjs';
const js = f => page => page.evaluate(f), esc = async page => { await page.keyboard.press('Escape'); };
const click = (sel, w = 300) => async page => { await page.locator(sel).first().click({ timeout: 5000 }); await page.waitForTimeout(w); };
export async function teacherAll(lab) {
  await lab.teacher(); for (const [n, l] of [['Beads paper', 'P5'], ['Rosyth School Preliminary Examination Mathematics Paper 2 with a long name 2024', 'P6'], ['小学五年级数学期末考试练习卷第二部分应用题', 'P5']]) await mine(lab, n, [4], { level: l });
  await lab.student({ name: LONG }); await lab.student({ name: '陈小明', level: 'P3' }); await lab.student({ name: 'Ana', onboarded: true });
  const page = await lab.page({ user: lab.TEACHER, size: [1180, 820], init: auditInit }); await lab.until(page, () => worksheets.length >= 3); await lab.wait(1000);
  const T = [
    ['home', async () => {}, null], ['upload', click('#uploadBtn'), esc],
    ['set paper', js(() => openPushModal(worksheets[0].id)), esc], ['set done', async p => { await p.evaluate(() => openPushModal(worksheets[0].id)); await p.click('#pushGo'); await p.waitForFunction(() => assignments.length, null, { timeout: 8000 }); await p.waitForTimeout(500); }, null],
    ['set list', click('#assignToggle'), click('#assignToggle')],
    ['rename', js(() => openRenameModal(worksheets[1].id)), esc], ['shelf pick', js(() => openShelfPick(worksheets[1].id)), esc], ['new shelf', js(() => openShelfNameModal()), esc],
    ['people', js(() => document.getElementById('peopleBtn').click()), esc], ['person', async p => { await p.evaluate(() => document.getElementById('peopleBtn').click()); await p.waitForTimeout(900); await p.locator('#peopleModal button', { hasText: /usage|Work|Open|See|did/i }).first().click({ timeout: 3000 }); await p.waitForTimeout(700); }, async p => { await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); }],
    ['add student', async p => { await p.evaluate(() => document.getElementById('peopleBtn').click()); await p.waitForTimeout(400); await p.click('#peopleAddStudent'); await p.waitForTimeout(500); }, async p => { await p.keyboard.press('Escape'); await p.waitForTimeout(100); await p.keyboard.press('Escape'); }],
    ['class mistakes', async p => { await p.evaluate(() => document.getElementById('peopleBtn').click()); await p.waitForTimeout(400); await p.click('#peopleMist'); await p.waitForTimeout(900); }, async p => { await p.keyboard.press('Escape'); await p.waitForTimeout(100); await p.keyboard.press('Escape'); }],
    ['notes', js(() => document.getElementById('notesBtn').click()), esc], ['quick note', js(() => openQuickNoteModal()), esc], ['engine', js(() => document.getElementById('engineBtn').click()), esc],
    ['consults', js(() => document.getElementById('consultLogBtn').click()), async p => { await p.keyboard.press('Escape'); await p.waitForTimeout(100); }],
    ['ws', async p => { await p.evaluate(() => { showView('home'); return openWorksheet(worksheets[0].id); }); await p.waitForFunction(() => view === 'ws' && pages.length && !wsKey.scanPending, null, { timeout: 20000 }); await p.waitForTimeout(700); }, null],
    ['ws key', click('#keyChip', 500), esc], ['ws record', js(() => document.getElementById('lessonRecordBtn').click()), esc],
  ];
  await crawl(lab, page, T, { sizes: SIZES8, touch: true, tag: 'T ', skip: /^(home|upload|set |rename|shelf|new shelf|quick note|ws)/ }); lab.ok('no script errors', !page.errors.length, page.errors);
}
teacherAll.limit = 280000;
