/* Read with fresh eyes, round three: the browser's Back over windows that are not the app's own dialogs (a press used to do nothing at all, for as long as one was open), and an older version of the app that had seen what this one saved. */
import { KEYED, words, quiet, noErrors } from '../saving-help.mjs';
import * as P from '../practice-help.mjs';
export async function backClosesEveryWindow(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Apple', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }); await words(page); await lab.openWs(page, id);
  const there = sel => page.evaluate(s => [view, !!document.querySelector(s)].join(), sel), back = async () => { await page.goBack().catch(() => {}); await lab.wait(300); };
  await page.evaluate(() => document.getElementById('consultLogBtn').click()); await lab.until(page, () => document.querySelector('.caLogBack')); await back(); lab.ok('Back closes 🎬 My answers, and the paper stays', await there('.caLogBack') === 'ws,false', await there('.caLogBack'));
  await page.evaluate(() => PwaInstall.install()); await lab.until(page, () => document.querySelector('.pwa-sheet-backdrop')); await back(); lab.ok('and how to install the app', await there('.pwa-sheet-backdrop') === 'ws,false', await there('.pwa-sheet-backdrop'));
  // The objective report writes one practice question a mistake: shut, it must stop asking.
  let asked = 0; const chat = lab.ai.chat; lab.ai.chat = async (b, e) => { asked++; await lab.wait(700); return chat(b, e); }; for (let i = 0; i < 9; i++) await P.mistake(lab, kid.uid, { id: 'm' + i, number: String(i + 1), ago: i, question: i + 3 + ' equal groups contain ' + (i + 3) * 24 + ' beads. How many beads are in each group?' });
  await page.evaluate(() => loadMistakes(true)); await lab.until(page, () => mistakes.length === 9); await page.evaluate(() => lpOpen([{ kind: 'topic', title: 'Division', topic: 'Division', sel: { topic: 'Division' } }], { title: 'Division', subject: 'math', book: mistakes, report: true })); lab.ok('(the report is asking)', await lab.until(page, () => document.querySelector('.lpBack.open')) && await P.poll(lab, async () => asked > 0));
  await back(); const n = asked; lab.ok('and the objective report', await there('.lpBack.open') === 'ws,false', await there('.lpBack.open')); await lab.wait(4000); lab.ok('which asks for nothing more once it is shut', asked <= n + 3, [n, asked]);
  await back(); lab.ok('and then Back leaves the paper', await lab.until(page, () => view === 'home')); noErrors(lab, page);
}
/* An iPad still on v1.107 opens the paper AFTER this device has saved and shut it, rubs a line out and changes a typed answer. It had seen all there was: the line does not come back, and the old answer does not stand under the new one. */
export async function anOlderVersionOpenedItAfterUs(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Apple', body: KEYED, pageCount: 1 }), page = await lab.page({ user: kid }), doc = lab.db.collection('tutorWorksheets').doc(id); await lab.openWs(page, id);
  const line = (i, y) => ({ id: i, page: 1, type: 'pen', color: '#1A1A1A', width: 3, points: [{ x: 60, y }, { x: 200, y: y + 6 }] }), box = text => ({ id: 'typed', page: 1, type: 'text', x: 60, y: 300, w: 200, h: 30, text, color: '#1A1A1A', fontSize: 16 });
  await page.evaluate(a => { annotations.push(...a); renderAllOverlays(); setDirty(true); }, [line('wrong', 140), box('12 beads')]); await quiet(lab, page); await page.click('#backBtn');
  const { gone, ...body } = (await lab.saved(id)).body, now = lab.Timestamp.now(); body.annotations = [box('15 beads'), line('right', 200)]; await doc.update({ body: JSON.stringify(body), lastOpenedAt: now, updatedAt: now });
  await lab.openWs(page, id); const have = await page.evaluate(() => annotations.map(x => x.text || x.id).sort().join()); lab.ok('the page is as the iPad left it', have === '15 beads,right', have); await page.click('#backBtn'); await lab.wait(600); await lab.openWs(page, id); const again = await page.evaluate(() => annotations.map(x => x.text || x.id).sort().join()); lab.ok('and stays so when it is opened once more', again === '15 beads,right', again); noErrors(lab, page);
}
