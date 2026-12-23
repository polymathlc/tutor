/* An ordinary evening: a whole paper with the live tutor, hints, the box, Ask, then marking and going over the mistakes. */
import * as K from './r6-kit.mjs';
import { book } from './practice-help.mjs';
const S = 'science';
export async function evening(lab, { release, size, subject = 'math', engine, touch = true, tag }) {
  lab.release = release; K.brains(lab, subject); const sci = subject === S, fresh = release !== 'classic';
  const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }), id = await K.sheet(lab, kid, subject), P = await lab.page({ user: kid, size, engine, touch }), name = sci ? 'Water and materials' : 'Review paper', snap = n => K.snap(lab, P, tag + '-' + n);
  try {
    await K.openCard(lab, P, name); await snap('01open');
    await K.lookAt(lab, P, 1); await K.live(lab, P); await snap('02live');
    let r = await K.speak(lab, P, 'Hello, how do I start question one'); lab.ok('Q1 answered about Q1', K.about(r, 1), r.out); await snap('03first'); await K.heardOut(lab, P); await snap('04after');
    if (!sci) { for (let i = 0; i < 4 && await P.locator('#workStep .btnPrimary').first().isVisible().catch(() => false); i++) { await P.locator('#workStep .btnPrimary').first().click(); await lab.wait(300); } await snap('05work');
      if (await P.evaluate(() => mthPad.open)) { await P.fill('#mthPad .mthLine', '72 ÷ 3'); await P.click('#mthPad .mthFoot .btnPrimary'); await lab.until(P, () => mthPad.steps.length && !mthPad.busy, null, 9000); await lab.wait(400); await snap('06pad'); r = await K.speak(lab, P, 'Is what I typed in the box right'); lab.ok('the tutor sees the box', /72 ÷ 3/.test(r.given?.work || '')); await K.heardOut(lab, P); if (await P.evaluate(() => mthPad.open)) await P.click('#mthPad .mthClose'); } else lab.note('no maths box came'); }
    else { await lab.until(P, () => kwQuiz.open, null, 5000); await snap('05quiz'); if (await P.evaluate(() => kwQuiz.open)) { await P.fill('#kwQuiz .kwqBlank', 'gained'); await P.keyboard.press('Enter'); await lab.wait(500); await snap('06quizdone'); } }
    // She puts the panel away to write, and goes on talking.
    const covers = await P.evaluate(() => buddyCoversPage()); if (covers) { await P.click('#buddyClose'); await lab.wait(400); await snap('07shut'); }
    await K.answer(lab, P, 1); await K.lookAt(lab, P, 2); r = await K.speak(lab, P, 'OK I have done that. How about this one'); lab.ok('"this one" is Q2', K.about(r, 2), r); await K.heardOut(lab, P); await snap('08two'); await K.answer(lab, P, 2);
    await K.lookAt(lab, P, 3); await K.answer(lab, P, 3); r = await K.speak(lab, P, 'Is my working here right'); lab.ok('Q3, page 1 first', r.given?.pages[0] === 1, r.given?.pages);
    await K.lookAt(lab, P, 4); await K.heardOut(lab, P); r = await K.speak(lab, P, 'What do I do for this question'); lab.ok('page 2 is shown for Q4', r.given?.pages[0] === 2 && K.about(r, 4), r); await K.heardOut(lab, P); await snap('09four'); r = await K.speak(lab, P, 'What should I do next'); lab.ok('"next" stays on Q4', K.about(r, 4), r); await K.heardOut(lab, P);
    if (await P.evaluate(() => mthPad.open)) await P.click('#mthPad .mthClose'); if (await P.evaluate(() => !kwQuiz.solved && kwQuiz.open)) await P.click('#kwQuiz button[aria-label*="lose"], #kwQuiz .kwqClose');
    await K.answer(lab, P, 4);
    // A hint on question 5 from the Hints tab: the lesson ends, and says so.
    await K.lookAt(lab, P, 5); await K.tab(P, 'hints'); await lab.wait(300); await snap('10hints'); let s = await K.screen(P); lab.ok('the lesson has ended and says so', !s.mic && /ended/.test(s.toast || ''), s);
    await P.click('#buddyFoot .btnPrimary'); await lab.wait(400); await snap('11aim'); const b = await P.evaluate(y => { const r = pages[1].svg.getBoundingClientRect(); return { x: r.left + r.width * .35, y: r.top + y * r.height / pages[1].baseH }; }, K.yOf(5, 14)); await P.mouse.click(b.x, b.y); await lab.wait(900); await snap('12hinting'); await lab.until(P, () => hints.length && !hints[0].working, null, 15000); await lab.wait(500); await snap('13hint');
    lab.note('hint buttons: ' + await P.evaluate(() => [...document.querySelectorAll('#hintList button, .hintCard button')].filter(x => x.checkVisibility()).map(x => x.innerText).join(' | ')));
    await K.tab(P, 'chat'); await P.fill('#chatInput', 'I still do not get this question'); await snap('14ask'); await P.keyboard.press('Enter'); await lab.until(P, () => chat.length > 1 && !chat.at(-1).pending, null, 15000); await lab.wait(400); await snap('15asked'); lab.note('Ask was given: ' + (lab.chatAsks.at(-1) || '').slice(0, 900));
    if (await P.evaluate(() => buddyCoversPage() || mthPad.open)) { if (await P.evaluate(() => mthPad.open)) await P.click('#mthPad .mthClose'); await P.click('#buddyClose'); } await lab.wait(300); await K.answer(lab, P, 5);
    if (fresh) { await K.tab(P, 'marking'); await P.click('label[for="cmToggle"]'); await lab.wait(400); await snap('16asIgo'); if (await P.evaluate(() => buddyCoversPage())) await P.click('#buddyClose'); }
    await K.lookAt(lab, P, 6); await K.answer(lab, P, 6); await K.lookAt(lab, P, 7); await lab.wait(1200); await snap('17seven'); await K.answer(lab, P, 7);
    if (fresh) { await lab.wait(12000); await snap('18checked'); lab.note('as I go: ' + await P.evaluate(() => [...document.querySelectorAll('.cmPin')].map(x => x.title).join(' | ')), 'pages asked', lab.markAsks); }
    await K.lookAt(lab, P, 9); await K.live(lab, P); if (await P.evaluate(() => buddyCoversPage())) await P.click('#buddyClose'); r = await K.speak(lab, P, 'Give me a hint for question nine'); lab.ok('Q9', K.about(r, 9), r); await K.heardOut(lab, P); await snap('19nine'); if (await P.evaluate(() => mthPad.open)) await P.click('#mthPad .mthClose'); await K.answer(lab, P, 9);
    // Marking, with the lesson still on.
    lab.markAsks = []; await K.mark(lab, P); await snap('20marking'); s = await K.screen(P); lab.ok('marking ends the lesson and says so', !s.mic, s); lab.ok('it is marked', await K.marked(lab, P)); await lab.wait(600); await snap('21marked'); lab.note('pages read for the marks', lab.markAsks);
    const panel = await P.evaluate(() => document.getElementById('markSummary').innerText.replace(/\s+/g, ' ')); lab.note('panel: ' + panel); lab.note('book now', (await book(lab, kid.uid)).map(x => x.number + ' ' + x.marks), P.logs.filter(l => !/Failed to load/.test(l)).slice(-5)); lab.ok('8 of 16', /8 \/ 16 marks/.test(panel), panel);
    // Going over question 3 with the tutor.
    const c3 = P.locator('#markList .ansCard', { hasText: K.words(subject, 3).slice(0, 30) }); await c3.scrollIntoViewIfNeeded(); await lab.wait(300); await snap('22card'); await c3.locator('button', { hasText: 'Show me on the page' }).click(); await lab.wait(1300); await snap('23shown'); lab.at = 3;
    await K.live(lab, P); await lab.wait(300); if (await P.evaluate(() => buddyCoversPage())) await P.click('#buddyClose'); r = await K.speak(lab, P, 'Why did I get this one wrong'); lab.ok('the tutor knows the mark of Q3', /"question":"Q3"[^}]*"result":"wrong"/.test(r.given?.work || ''), (r.given?.work || '').slice(-900)); lab.note('told: ' + (r.given?.work || '').slice(0, 1500)); await K.heardOut(lab, P); await snap('24over');
    r = await K.speak(lab, P, 'And why was question five wrong'); lab.note('Q5 from page 1: ' + JSON.stringify([r.given?.pages, r.out]));
    if (await P.evaluate(() => mthPad.open)) await P.click('#mthPad .mthClose'); await K.lookAt(lab, P, 3); await K.answer(lab, P, 3, 170); lab.plan[3] = ['correct', 2];
    await K.mark(lab, P, 'Remark all'); await K.marked(lab, P); await lab.wait(600); await snap('25again'); const p2 = await P.evaluate(() => document.getElementById('markSummary').innerText.replace(/\s+/g, ' ')); lab.ok('10 of 16 now', /10 \/ 16 marks/.test(p2), p2);
    await P.click('#markSummary button:has-text("My report")'); await lab.wait(500); await snap('26report'); const rep = await P.evaluate(() => document.getElementById('reportBody').innerText.replace(/\s+/g, ' ')); lab.ok('the report agrees', /10\s*\/\s*16|10 out of 16/.test(rep), rep.slice(0, 500)); await P.evaluate(() => closeReport());
    await lab.wait(2500); if (await P.evaluate(() => buddyCoversPage())) await P.click('#buddyClose'); await P.click('#backBtn'); await lab.until(P, () => view !== 'ws'); await lab.wait(1200); await snap('27shelf'); lab.note('shelf card: ' + await P.evaluate(n => [...document.querySelectorAll('.wsCard')].find(c => c.innerText.includes(n))?.innerText.replace(/\s+/g, ' '), name));
    const m = await book(lab, kid.uid); lab.note('book', m.map(x => x.number + ' ' + x.verdict + ' ' + x.marks + (x.cleared ? ' done' : ''))); const d = await lab.saved(id); lab.note('saved score', d.score); s = await K.screen(P); lab.ok('no microphone at home', !s.mic && s.phase === 'idle', s);
    await P.evaluate(() => openProgress()); await lab.wait(1500); await snap('28progress'); lab.note('progress: ' + await P.evaluate(() => document.querySelector('.modalBack.open, #view-progress, main')?.innerText.replace(/\s+/g, ' ').slice(0, 700)));
  } finally { lab.hush(); }
  lab.note('calls', lab.voice.calls.map(c => c.closedBy || (lab.voice.events.some(e => e.id === c.id && e.type === 'session.close') ? 'page' : 'OPEN'))); lab.ok('no script errors', !P.errors.length, P.errors);
}
