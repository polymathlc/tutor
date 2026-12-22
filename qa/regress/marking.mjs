/* Marking a paper when something else happens in the middle of it. */
import { start, press, choose, ended, said, marks, door, four, row, blank, paper, until } from '../help-marking.mjs';

/* MARK-4. The page is closed with half the paper marked. */
export async function closedHalfWay(lab) {
  let slow = true; marks(lab, async p => { if (slow && p > 2) await new Promise(() => {}); return four(p); });
  const { id, page } = await start(lab, { pages: 4 }); await press(page);
  lab.ok('two pages are marked', await lab.until(page, () => marking.pages && marking.pages[1] === 'done' && marking.pages[2] === 'done', null, 20000));
  await lab.write(page, 1, [[60, 500], [200, 505], [300, 500]]);                  // the pupil goes on writing: it saves itself
  const d = await until(async () => { const s = await lab.saved(id); return s.body.annotations.length === 5 && s; });
  lab.ok('it is saved mid-run', !!d); const m = d.body.marking;
  lab.ok('the save holds the finished pages only', m.items.length === 8 && m.items.every(i => i.page < 3), m.items.map(i => i.page));
  lab.ok('…names the two nobody marked', String(m.unread) === '3,4', m.unread);
  lab.ok('…and half a paper has no score', !d.score.attempted && !d.diagnostic, d.score);
  slow = false; await page.reload({ waitUntil: 'load' }); await lab.signIn(page); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking'));
  const strip = await page.evaluate(() => [...document.querySelectorAll('.markPage')].map(b => b.className.includes('mp-unread')));
  lab.ok('opened again, those two pages do not say they were marked', String(strip) === 'false,false,true,true', strip);
  lab.asked = []; await page.click('.markUnread .btn'); lab.ok('one press finishes the paper', await ended(lab, page) && await page.evaluate(() => marking.items.length === 16 && !marking.unread.length));
  lab.ok('…reading only what was left', lab.asked.every(a => a.p > 2), lab.asked);
  lab.ok('…and now it has a score', await until(async () => { const s = await lab.saved(id); return s.score?.attempted === 16; }), (await lab.saved(id)).score);
  lab.ok('no script errors', !page.errors.length, page.errors);
}
/* A paper saved in the middle of a run by an older version: no finishing time, no list. */
export async function anOldHalfSaveIsMended(lab) {
  marks(lab); const item = (page, n) => ({ ...row(page, n), page, marked: true, at: [] });
  const { page } = await start(lab, { pages: 3, body: { marking: { items: [item(1, 1), item(1, 2)], runAt: null, unread: [] } } });
  lab.ok('the pages with nothing on them are listed as not marked', await page.evaluate(() => String(marking.unread)) === '2,3');
  lab.ok('its marks are still there', await said(page) === '1:correct 2:correct', await said(page));
}
/* MARK-10. 🔁 Remark all when nothing, or not everything, can be read. */
export async function remarkAllNeverLosesMarks(lab) {
  marks(lab); const { id, page } = await start(lab, { pages: 2 }); await press(page); await ended(lab, page); const had = await said(page);
  const score = await until(async () => { const s = await lab.saved(id); return s.score?.attempted === 8 && s.score; });
  marks(lab, () => { throw lab.ai.fail(500, {}); }); await choose(page, 'Remark all');
  lab.ok('the run ends', await ended(lab, page, 90000)); lab.ok('every mark is still there', await said(page) === had, await said(page));
  await lab.write(page, 1, [[60, 500], [200, 505]]);
  const d = await until(async () => { const s = await lab.saved(id); return s.body.annotations.length === 3 && s; });
  lab.ok('…and in the save', d && d.body.marking.items.length === 8 && d.score.correct === score.correct, d && d.score);
}
remarkAllNeverLosesMarks.limit = 170000;
/* MARK-7 and MARK-8. Home and back in the middle, then the next paper while the first one's book is saving. */
export async function twoPapersInARow(lab) {
  const page2 = door(), book = door(); marks(lab, async p => { if (p === 2) await page2; return four(p); });
  const chat = lab.ai.chat; lab.ai.chat = async (b, e) => { if (/reproducing ONE question/.test(String(b.messages[0].content))) await book; return chat(b, e); };
  const { kid, page } = await start(lab, { pages: 2, name: 'First paper' }), two = await paper(lab, kid, { pages: 2, name: 'Second paper' });
  await press(page); await lab.until(page, () => marking.pages && marking.pages[1] === 'done', null, 20000);
  await page.click('#backBtn'); await lab.until(page, () => view === 'home');
  await page.click('#wsList .wsCard:has-text("First paper") button:has-text("Open")');
  lab.ok('opening the paper being marked shows it, still being marked', await lab.until(page, () => view === 'ws' && marking.running && marking.items.length >= 4 && document.getElementById('markProgress').classList.contains('on')));
  page2.open(); lab.ok('…and it finishes', await lab.until(page, () => !marking.running && marking.items.length === 8, null, 30000)); lab.ok('…without a page being read twice', lab.asked.map(a => a.p).join() === '1,2', lab.asked);
  await page.click('#backBtn'); await lab.openWs(page, two); await page.evaluate(() => openBuddy('marking'));
  lab.ok('the next paper has no marking bar', !(await page.evaluate(() => document.getElementById('markProgress').classList.contains('on'))));
  await press(page); lab.ok('…and is marked while the first one’s book is still being saved', await lab.until(page, () => marking.runAt && marking.items.length === 8, null, 30000), await lab.text(page, '#toast'));
  book.open(); lab.ok('no script errors', !page.errors.length, page.errors);
}
/* MARK-11. The exam-conditions box is the paper's, whatever happens to its marks. */
export async function blanksCountAsWrongStays(lab) {
  marks(lab, p => JSON.stringify({ questions: [row(p, 1), blank(p, 2), row(p, 4), blank(p, 3)] }));
  const { id, page } = await start(lab, { pages: 1 }); await press(page); await ended(lab, page); await page.click('.markBlanksToggle input');
  const want = '1:correct 2:wrong 4:correct 3:wrong'; lab.ok('ticked', await said(page) === want, await said(page));
  await until(async () => (await lab.saved(id)).body.marking.blanksWrong === true); lab.ok('the box is saved', (await lab.saved(id)).body.marking.blanksWrong === true);
  await page.reload({ waitUntil: 'load' }); await lab.signIn(page); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking'));
  lab.ok('still ticked when it is opened again', await page.isChecked('.markBlanksToggle input'));
  await choose(page, 'Remark all'); await lab.until(page, () => marking.running); await ended(lab, page);
  lab.ok('…and after Remark all, with the blanks still wrong', await page.isChecked('.markBlanksToggle input') && await said(page) === want, await said(page));
}
/* MARK-14. The report is of the finished paper, and a real tap opens it. */
export async function theReportWaitsForTheMarking(lab) {
  const last = door(); marks(lab, async p => { if (p === 2) await last; return four(p); });
  const { page } = await start(lab, { pages: 2, page: { size: 'ipad' } }); await press(page); await lab.until(page, () => marking.items.length >= 4, null, 20000);
  lab.ok('no report is offered of half a paper', !(await page.locator('.markTools').count()));
  await page.evaluate(() => openReport()); lab.ok('…by any door', !(await page.locator('#reportModal.open').count()));
  last.open(); await ended(lab, page); await page.tap('.markTools .btnPrimary');
  lab.ok('the finished one opens at a tap, whole', await lab.until(page, () => document.querySelectorAll('#reportModal.open .repRow').length === 8));
}
/* MARK-9. The stream says a few words and goes silent: the same question goes to the same engine by the other road. */
export async function aStreamThatGoesQuiet(lab) {
  marks(lab); const real = lab.services.studyBuddyAsk.handler;
  lab.services.studyBuddyAsk.handler = async (req, res) => {
    if (req.method === 'OPTIONS' || req.body?.action === 'warm' || !/picture is page/.test(req.body?.prompt || '')) return real(req, res);
    res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Content-Type', 'application/x-ndjson'); res.flushHeaders();
    res.write('{"type":"started"}\n'); res.write(JSON.stringify({ type: 'delta', delta: four(1).slice(0, 1200) }) + '\n');
  };
  try {   // the app waits 25 s before it calls a line dead: 3 s here
    const { page } = await start(lab, { pages: 1, page: { init: () => { const t = window.setTimeout.bind(window); window.setTimeout = (f, ms, ...a) => t(f, ms === 25000 ? 3000 : ms, ...a); } } });
    await press(page); lab.ok('the paper is marked', await ended(lab, page) && await page.evaluate(() => marking.items.length === 4));
    lab.ok('ChatGPT was asked again, by the ordinary road', lab.asked.length === 1 && lab.asked[0].engine === 'openai' && !lab.asked[0].stream, lab.asked);
    lab.ok('…and is not put away for one quiet line', !(await page.evaluate(() => window.aiLeadDown())));
  } finally { lab.services.studyBuddyAsk.handler = real; }
}
