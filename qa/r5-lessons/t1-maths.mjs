/* A half-hour maths lesson, on an iPad (classic) and on a phone (new look). */
import { sheet, teacherAi, lesson, show } from '../r5-talk-kit.mjs';
import { tapPaper } from '../help-lab.mjs';
import { tool } from '../view2-kit.mjs';
const HINT = { question: 'Mrs Lim bought 6 pens and 4 files for $26. A file cost $1.50 more than a pen. Find the cost of a pen.', number: '5', rungs: [{ key: 'nudge', text: 'Imagine every file cost the same as a pen. How much less would she pay?', keywords: [] }, { key: 'concepts', text: 'This is a make-them-the-same question.', keywords: ['difference'] }, { key: 'method', text: 'Take away the extra for the 4 files, then share.', keywords: [] }], point: [{ at: [420, 100], to: [420, 700], shape: 'underline' }], work: { at: [560, 120], lines: ['4 files = 4 pens + extra', 'extra = 4 x $1.50', '10 pens = ?'] } };
async function maths(lab, release, size, o = {}) {
  lab.release = release; const kid = await lab.student({ name: 'Aisha Rahman', level: 'P5' }), id = await sheet(lab, kid, 'math'), page = await lab.page({ user: kid, size, touch: true, ...o }), L = await lesson(lab, page, release[0] + '-' + size); L.subject = 'math';
  const shot = n => lab.shot(page, 'm-' + L.tag + '-' + n), panel = async () => { if (await page.evaluate(() => document.getElementById('buddy').classList.contains('closed'))) await page.click('#buddyFab'); };
  await lab.openWs(page, id); await show(lab, page, 1); await panel(); await page.click('.bTab[data-bpane="live"]'); await lab.wait(400); await shot('1ready'); lab.ok(L.tag + ' starts', await L.start()); await L.hello(); await shot('2live');
  await L.turn('I need help with question 2', '[[focus p1 | 2 | Ali has 3/4 as many stickers as Bala]] [[work p1 560,120 | Bala = 4 units = 96 | 1 unit = 96 ÷ 4 | Total = 7 units = ?]] Bala has 4 equal units and Ali has 3 of the same units. The 96 stickers belong to Bala, so how many units is that? What could you find first?'); await shot('3note');
  await L.say('okay', { delegate: false }); await lab.wait(1500); await page.locator('#workStep .btnPrimary').first().click({ timeout: 3000 }).catch(e => lab.note('no next step: ' + e.message.split('\n')[0])); await lab.wait(500); await shot('4step');
  await L.turn('I do not understand the second line', 'The 96 stickers are shared among 4 equal units. So which sum tells you the size of one unit?');
  await show(lab, page, 2); await lab.wait(1200); await shot('5page2');
  await L.turn('what about this one the tank', '[[focus p2 | 4 | 24 litres when it is 3/5 full]] The tank is cut into 5 equal parts, and 3 of them hold 24 litres. What would you do to find one part?'); await lab.wait(1500); await shot('6pad');
  if (await page.locator('#mthPad .mthLine').isVisible().catch(() => false)) { await page.fill('#mthPad .mthLine', '24 ÷ 3 = 8'); await page.click('#mthPad .mthFoot .btnPrimary'); await lab.until(page, () => mthPad.steps.length && !mthPad.busy, null, 9000); await lab.wait(500); await shot('7checked'); } else lab.note(L.tag + ': no working box');
  await L.turn('I typed it in the box is it right', 'Yes, one part is 8 litres. The full tank has five parts. What will you do next?'); await lab.write(page, 2, [[80, 190], [160, 196], [240, 190]]);
  await L.turn('Now question 5 I do not know how to start', '[[focus p2 | 5 | A file cost $1.50 more than a pen]] Suppose the files cost the same as the pens. How much money would come off the bill?'); await lab.wait(1200); await shot('8q5');
  await L.dump();
  lab.T.hint = HINT; await panel(); await page.click('.bTab[data-bpane="hints"]'); await page.click('#buddyFoot .btnPrimary'); await lab.wait(300); await tapPaper(lab, page, 2, 200, 330); await lab.until(page, () => hints.length && !hints.at(-1).working, null, 15000); await lab.wait(1200); await shot('9hint');
  await panel(); await page.click('.bTab[data-bpane="live"]'); await lab.wait(500); await shot('10back'); lab.ok(L.tag + ' starts again', await L.start()); await L.hello();
  await L.turn('what does the hint mean', 'It wants you to pretend that a file costs the same as a pen. How much extra did the four files cost?'); const a = lab.T.asked.at(-1); lab.note(L.tag + ' told about the hint? ' + /Imagine every file/.test(a.work) + ' history ' + JSON.stringify(a.history)); await shot('11after');
  await page.click('#buddyClose'); await lab.wait(700); await shot('12folded');
  await L.turn('Can I do 26 minus 6', 'That is a good start. You took away the extra for the files. What do the twenty dollars pay for now?'); await shot('13foldedanswer'); await page.click('#buddyFab'); await lab.wait(400); await page.click('#liveEndBtn'); await lab.until(page, () => liveTutor.phase === 'idle'); await lab.wait(300); await shot('14ended');
  await L.dump(); L.on = false; lab.ok(L.tag + ' no script errors', !page.errors.length, page.errors);
}
export async function mathsTwo(lab) { teacherAi(lab); await maths(lab, 'classic', 'ipad'); }
export async function mathsPhone(lab) { teacherAi(lab); await maths(lab, 'published', 'phone'); }
mathsTwo.limit = mathsPhone.limit = 230000;
