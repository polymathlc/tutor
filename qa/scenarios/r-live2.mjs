/* The live tutor after marking, a dead line in a lesson, and the second lesson of the evening. Made-up. */
import * as K from '../learn-kit.mjs';
export async function goingOverIt(lab) {
  const M = K.make('science'); K.brains(lab, M); const kid = await lab.student({ name: 'Aisha Tan', level: 'P6' }); await K.sheet(lab, kid, M); const page = await lab.page({ user: kid, size: 'ipad' }), s = n => K.snap(lab, page, 'over-' + n);
  try {
    await K.openCard(lab, page, M.name); for (const x of M.qs) if (x.plan[0]) { await K.look(lab, page, x); await K.write(lab, page, x); } await K.mark(lab, page); await K.marked(lab, page); await K.checkMarks(lab, page, M, 'over'); await K.markedNow(page);
    await K.live(lab, page); let r = await K.speak(lab, page, 'Which ones did I get wrong'); lab.note('told', JSON.stringify(r.given?.d || {}).slice(0, 2500)); await K.heardOut(lab, page); await s('1'); const w = M.qs.find(x => x.plan[0] === 'wrong'); await K.look(lab, page, w); r = await K.speak(lab, page, 'Why is this one wrong'); lab.note('this one', r.given && [r.given.x, r.given.pages]); await K.heardOut(lab, page); await K.shutBoxes(page);
    lab.offlineFns.add('*'); await page.context().setOffline(true); await lab.voice.ask(' and what should I write'); await lab.wait(5000); await s('2nowifi'); lab.note('no wifi', await page.evaluate(() => [liveTutor.phase, liveTutor.message])); await page.context().setOffline(false); lab.offlineFns.clear(); await lab.wait(4000); await s('3wifi'); lab.note('wifi', await page.evaluate(() => [liveTutor.phase, liveTutor.message, liveTutor.working]));
    if (await page.evaluate(() => liveTutor.phase) !== 'live') await K.live(lab, page); r = await K.speak(lab, page, 'What should I write for question four b'); await K.heardOut(lab, page); await s('4'); await K.shutBoxes(page); await page.click('#liveEndBtn'); await lab.until(page, () => liveTutor.phase === 'idle'); await lab.wait(800); await s('5ended');
    const a = await K.ask(lab, page, 'Is that enough for two marks?'); lab.note('Ask was told', a?.said.slice(-1200)); await s('6ask'); await K.live(lab, page); r = await K.speak(lab, page, 'Let us go on'); lab.note('second lesson told', JSON.stringify(r.given?.d || {}).slice(0, 1800)); await K.heardOut(lab, page); await s('7second'); await K.report(lab, page, 'over', { giveaway: false });
  } finally { lab.hush(); }
}
goingOverIt.limit = 200000;
