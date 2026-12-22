/* What lies on what: every size, step by step, a picture each time. */
import { evening, answered, air, playSolution, watch, startLive, crossing } from './mixed-help.mjs';
import { clean, ask, join, linked, pb } from './class-help.mjs';
import { askHint, hintDone, gate, HINT, tab } from './help-lab.mjs';
import { reply, ask as say } from './live-help.mjs';
import { free } from './look-kit.mjs';
const NOTE = '[[work p1 400,500 | 3 groups = 72 | 1 group = 72 ÷ 3 | 1 group = ?]] Look at the beads. How would you share them equally?';
export async function story(lab, size) {
  const { P, T, kid } = await evening(lab, { size, seconds: 40 }), look = async n => { await lab.wait(350); const c = await crossing(P); lab.note(size + ' / ' + n, c.out); await lab.shot(P, size + '-' + n); return c; };
  if (size === 'phone') await P.evaluate(() => closeBuddy());
  await askHint(lab, P); await hintDone(lab, P); await look('1-hint'); if (!await P.evaluate(() => mthPad.open)) await P.locator('.hintCard').first().getByText('Work it out step by step').click(); await P.fill('#mthPad .mthLine', '72 ÷ 3'); await look('2-box');
  await ask(lab, P); await look('3-called'); for (const [w, s] of [['the box line', '#mthPad .mthLine'], ['Check my step', '#mthPad .btnPrimary'], ['the 💡 button', '#buddyFoot .btnPrimary'], ['Next step', '#workStep .btnPrimary'], ['open panel', '#buddyFab']]) lab.note('  ' + w, await free(P, s));
  await answered(lab, kid); await look('4-called-and-answered'); await P.evaluate(() => openBuddy('chat')); await look('5-ask'); lab.note('  Ask box', await free(P, '#chatInput'), 'send', await free(P, '#buddyFoot .chatRow .iconBtn:last-child'));
  lab.ok(size + ': (live)', await startLive(lab, P)); reply(lab, NOTE); await say(lab, P, ' How do I start question 1'); await lab.voice.say('Look at the beads. How would you share them equally?'); await look('6-live'); lab.note('  End', await free(P, '#liveEndBtn'), 'Mute', await free(P, '#liveMuteBtn'), 'Next', await free(P, '#workStep .btnPrimary'));
  await join(T, 'Caius'); lab.ok(size + ': (he joins)', await linked(lab, P)); await look('7-call'); lab.note('  air', await air(P)); await T.locator('#consultRoom .cEnd').click(); await lab.until(P, () => TutorConsult.state().student.status === 'ended'); await look('8-after-call'); lab.note('  panel', await lab.text(P, '#consultPanel'));
  await P.evaluate(() => { [...document.querySelectorAll('#consultPanel button')].forEach(b => /Keep/.test(b.textContent) && b.click()); }); if (await P.evaluate(() => !mthPad.open)) await P.evaluate(() => { openBuddy('hints'); mthOpenForHint(hints[0].id); });
  lab.ok(size + ': (solution)', await playSolution(lab, P)); await look('9-solution'); lab.note('  close player', await free(P, '#lessonPlayerClose')); await P.locator('#lessonPlayerClose').click({ timeout: 4000 }).catch(e => lab.ok(size + ': the player can be closed', false, e.message.slice(0, 300))); await look('10-after-solution');
  await P.evaluate(() => performSave(true)); await P.reload(); await lab.again(P, kid); await P.evaluate(() => openWorksheet(worksheets.find(w => w.name === 'Beads paper').id)); await lab.wsReady(P); await look('11-reloaded'); lab.note('  kept', await P.evaluate(() => ({ hints: hints.length, shown: hints[0]?.shown, chat: chat.length, pad: mthPad.open, work: !!tutorWork, status: TutorConsult.state().student.status }))); clean(lab, P, T);
}
