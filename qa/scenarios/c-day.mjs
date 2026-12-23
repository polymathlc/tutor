/* An ordinary lesson with a call to the teacher in it, a wifi that drops, and starting again. */
import { teacherAi, lesson, show, sheet, camera } from '../r5-talk-kit.mjs';
import { ask as callHim, join, linked, clean, slowCam } from '../class-help.mjs';
import { tab } from '../help-lab.mjs';
export async function theTeacherInTheMiddle(lab) {
  teacherAi(lab); await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop' });
  const kid = await lab.student({ name: 'Aisha Rahman', level: 'P6' }), id = await sheet(lab, kid, 'science'), page = await lab.page({ user: kid, size: 'ipad', touch: true, init: slowCam }), L = await lesson(lab, page, 'day'), shot = camera(lab, L); L.subject = 'science';
  await lab.openWs(page, id); await page.evaluate(() => openBuddy()); await tab(page, 'live'); lab.ok('starts', await L.start()); await L.hello();
  await L.turn('I need help with question three the cold can', '[[focus p1 | 3 | Water droplets formed on the outside of a cold can]] The droplets are on the outside, so the water did not come from the can. What is in the air around it?');
  await callHim(lab, page); await lab.wait(800); await shot('1calling'); await L.turn('is it water vapour', 'Yes, water vapour. What happens to it when it touches the cold can?'); await shot('2whilewaiting');
  await join(T, 'Aisha'); lab.ok('the call connects', await linked(lab, page)); await lab.wait(1200); await shot('3incall'); await T.locator('#consultRoom .cEnd').click(); await lab.wait(1500); await shot('4aftercall');
  await page.locator('#consultPanel button', { hasText: /Keep it|Close|Done|OK/ }).first().click({ timeout: 2500 }).catch(() => lab.note('nothing to put away')); await L.dump(); await page.evaluate(() => { if (document.getElementById('buddy').classList.contains('closed')) document.getElementById('buddyFab').click(); });
  lab.ok('starts again after the call', await L.start()); await L.hello(); await L.turn('ok carry on from just now', 'Water vapour loses heat to the cold can. What does it change into?'); const a = lab.T.asked.at(-1); lab.note('the tutor knows what they were doing before the call? ' + /water vapour|cold can/i.test(JSON.stringify(a.history)), a.history);
  await page.context().setOffline(true); await L.say('does it condense', { reply: 'Yes. Now put the three ideas in one sentence.' }); await lab.wait(5000); await shot('5wifi'); await page.context().setOffline(false); lab.note('wifi gone for 5 s → ' + await L.answer()); await L.turn('does it condense', 'Yes. Now put the three ideas in one sentence.'); await shot('6back');
  await page.click('#liveEndBtn'); await L.dump(); L.on = false; clean(lab, page, T);
}
/* The same lesson as in r5-lessons, on the phone in today's look and on a laptop in the new one, with nobody cutting in. */
export async function twoMore(lab) {
  teacherAi(lab); for (const [release, size] of [['classic', 'phone'], ['published', 'laptop']]) {
    lab.release = release; const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }), id = await sheet(lab, kid, 'tall'), page = await lab.page({ user: kid, size, touch: size === 'phone' }), L = await lesson(lab, page, release[0] + '-' + size), shot = camera(lab, L); L.subject = 'math';
    await lab.openWs(page, id); if (size === 'phone') await page.click('#buddyFab'); await tab(page, 'live'); lab.ok(L.tag + ' starts', await L.start()); await L.hello(); if (size === 'phone') await page.click('#buddyClose');
    await L.turn('question one please', '[[focus p1 | 1 | 72 tarts equally among 3 boxes]] Equal sharing is a kind of sum you know. Which sum shares 72 among 3?'); await lab.wait(800); await shot('1');
    if (await page.locator('#mthPad .mthLine').isVisible()) { await page.fill('#mthPad .mthLine', '72 ÷ 3 = 24'); await page.click('#mthPad .mthFoot .btnPrimary'); await lab.until(page, () => mthPad.steps.length && !mthPad.busy, null, 9000); }
    await L.turn('I got twenty four', 'That works. Write it with its unit, then go on to the next one.'); await shot('2'); await lab.write(page, 1, [[80, 130], [160, 136], [240, 130]]);
    await L.turn('ok the next one', '[[focus p1 | 2 | Mrs Lim bought 6 pens and 4 files for $26]] [[work p1 480,120 | 4 files = 4 pens + extra | 10 pens = $26 - extra | 1 pen = ?]] Suppose the files cost the same as the pens. What would change in the bill?'); await lab.wait(600); await shot('3'); await page.locator('#workStep .btnPrimary').first().click(); await lab.wait(500); await shot('4');
    await L.turn('why take away the extra', 'Because then every item costs the same as a pen, and you can share the money equally. What do you get?'); await page.locator('#workStep .btnPrimary').first().click(); await lab.wait(500); await shot('5'); await page.locator('#workStep .btnPrimary').first().click().catch(() => {}); await lab.wait(500); await shot('6myturn');
    await L.dump(); L.on = false; clean(lab, page); await page.context().close();
  }
}
theTeacherInTheMiddle.limit = 170000; twoMore.limit = 230000;
