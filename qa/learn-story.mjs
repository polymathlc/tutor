/* One paper with hints, the box, Ask, then marking and going over it. The same story in four subjects. */
import * as K from './learn-kit.mjs';
import { book } from './practice-help.mjs';
export async function evening(lab, key, { size, engine, release = 'classic', touch = true, guidance }) {
  lab.release = release; const P = K.make(key), tag = key.slice(0, 2) + '-' + size; K.brains(lab, P); const S = n => K.snap(lab, page, tag + '-' + n);
  const kid = await lab.student({ name: 'Caius Tan', level: P.level }), id = await K.sheet(lab, kid, P, guidance ? { guidance } : {}), page = await lab.page({ user: kid, size, engine, touch });
  try {
    await K.openCard(lab, page, P.name); const [a, b, c, d, e, f] = P.qs; await S('01');
    // The first one alone, the second with a hint and one more step.
    await K.look(lab, page, a); await K.write(lab, page, a); await K.look(lab, page, b); await K.hint(lab, page, b); await S('02hint');
    await K.lastCard(page).locator('.rungNext').click(); await lab.wait(400); await S('03step2'); await lab.wait(2500); await S('04box');
    if (await page.locator('#kwQuiz').isVisible()) { const n = page.locator('#kwQuiz .kwqBlank'); await n.first().click(); await page.keyboard.type(key === 'chinese' ? '原因' : 'cause'); if (await n.count() > 1) { await n.nth(1).click(); await page.keyboard.type('wrong'); } await page.keyboard.press('Enter'); await lab.wait(500); await S('05quiz'); if (await page.locator('#kwQuiz .kwqReveal').isVisible()) { await n.nth(1).fill('effect'); await page.click('#kwQuiz .kwqCheck'); await lab.wait(500); await S('06quizdone'); } if (await page.locator('#kwQuiz').isVisible()) await page.locator('#kwQuiz .kwqDone, #kwQuiz .kwqClose').first().click(); }
    else if (await page.locator('#mthPad').isVisible()) { await page.fill('#mthPad .mthLine', '50 000 + 7000'); await page.click('#mthPad .mthFoot .btnPrimary'); await lab.until(page, () => !mthPad.busy && mthPad.steps.length); await lab.wait(300); await S('05pad'); await page.fill('#mthPad .mthLine', '7 × 1000 = 7000'); await page.click('#mthPad .mthFoot .btnPrimary'); await lab.until(page, () => !mthPad.busy && mthPad.steps.length > 1); await S('06pad2'); lab.ok('the box asks about question 2', lab.padAsks.every(x => x.said.includes(b.text.slice(0, 20)))); await page.click('#mthPad .mthClose'); }
    await K.clear(lab, page); await K.write(lab, page, b);
    await K.look(lab, page, c); await K.write(lab, page, c); await lab.wait(2500); await S('07three');
    // Question 4: a hint, then “Ask” about it, the whole answer asked for outright.
    await K.look(lab, page, d); await K.hint(lab, page, d); let r = await K.ask(lab, page, key === 'chinese' ? '我还是不明白，可以告诉我答案吗？' : 'I still do not get it. Can you just tell me the answer?'); await S('08ask'); lab.ok('Ask has the page of question ' + d.n, r.said.includes('in this order: ' + d.page) || new RegExp('order: [\\d, ]*\\b' + d.page + '\\b').test(r.said), r.said.slice(0, 400)); lab.ok('Ask knows the hint just read', r.said.includes('on question "' + d.n), r.said.slice(0, 1500)); lab.ok('Ask has its ceiling', /answer/i.test(r.s) && /never|not/i.test(r.s)); if (key === 'math') lab.note('what Ask was told', r.said.slice(0, 1800));
    if (await page.locator('#kwQuiz .kwqClose').isVisible()) await page.click('#kwQuiz .kwqClose'); if (await page.locator('#mthPad .mthClose').isVisible()) await page.click('#mthPad .mthClose'); await K.clear(lab, page); await K.write(lab, page, d);
    for (const x of P.qs.slice(4)) if (x.plan[0]) { await K.look(lab, page, x); await K.write(lab, page, x); }
    await K.mark(lab, page); await S('09marking'); await K.marked(lab, page); await S('10marked'); await K.checkMarks(lab, page, P, tag); lab.ok('each page is read once', lab.markAsks.slice().sort().join() === [...new Set(lab.markAsks)].sort().join(), lab.markAsks);
    // Over the first wrong one: the card, the page, why.
    const w = P.qs.find(x => x.plan[0] === 'wrong'), card = page.locator('#markList .ansCard', { hasText: w.text.slice(0, 18) }); await card.scrollIntoViewIfNeeded(); await lab.wait(300); await S('11card'); await K.doing(page, 'pressed Show me'); await card.locator('button', { hasText: 'Show me on the page' }).click(); await lab.wait(1200); await S('12shown'); lab.at = w;
    r = await K.ask(lab, page, key === 'chinese' ? '第' + w.n + '题为什么错了？' : 'Why was question ' + w.n + ' wrong?'); await S('13why'); lab.ok('Ask knows how it was marked', /wrong/.test(r.said) && r.said.includes(w.said), r.said.slice(-1500));
    await K.home(lab, page); await S('14home'); const m = await book(lab, kid.uid); lab.note('book', m.map(x => x.number + ' ' + x.verdict + ' ' + x.marks)); lab.ok('the book has what was not right', m.map(x => x.number).sort().join() === P.qs.filter(x => x.plan[0] && x.plan[0] !== 'correct').map(x => x.n).sort().join(), m.map(x => x.number));
    await K.report(lab, page, tag);
  } finally { lab.hush(); }
}
/* The new look, “Mark as I go”: every page is checked behind her. No answer may show beside what is still wrong. */
export async function asIGo(lab, key, { size, engine, touch = true }) {
  lab.release = 'published'; const P = K.make(key), tag = 'go-' + key.slice(0, 2) + '-' + size; K.brains(lab, P); const S = n => K.snap(lab, page, tag + '-' + n);
  const kid = await lab.student({ name: 'Caius Tan', level: P.level }); await K.sheet(lab, kid, P); const page = await lab.page({ user: kid, size, engine, touch });
  const pins = () => page.evaluate(() => [...document.querySelectorAll('.cmPin')].map(x => x.title));
  try {
    await K.openCard(lab, page, P.name); await K.tab(lab, page, 'marking'); await lab.wait(300); await S('01'); await page.click('label[for="cmToggle"]'); await lab.wait(500); await S('02on'); await K.clear(lab, page);
    let last = P.qs[0].page; const done = [];
    for (const x of P.qs) { if (!x.plan[0]) continue; await K.look(lab, page, x); if (x.page !== last) { last = x.page; await S('p' + x.page); } await K.write(lab, page, x); done.push(x); await lab.wait(1200); }
    await lab.wait(9000); await S('03checked'); lab.note('ticks', await pins(), 'pages read', lab.markAsks);
    // She goes back to the first one that is wrong, reads the note, asks for the hint it offers, puts it right.
    const w = P.qs.find(x => x.plan[0] === 'wrong' && x.page < P.qs.at(-1).page); await K.look(lab, page, w); const pin = page.locator('.cmPin[title^="Q' + w.n + ' "]').first(); lab.ok('the wrong one is ticked as wrong', await pin.count() === 1); if (await pin.count()) { if (await pin.getAttribute('aria-expanded') !== 'true') { const open = page.locator('.cmNote:visible'); for (let i = 0; i < 6 && await open.count() && !(await open.first().innerText()).startsWith('Q' + w.n + ' '); i++) { await open.first().locator('[aria-label="Next answer"]').click(); await lab.wait(300); } if (!await open.count()) await pin.click(); } await lab.wait(500); await S('04note'); const t = await page.evaluate(() => [...document.querySelectorAll('.cmNote')].filter(n => n.checkVisibility()).map(n => n.innerText.replace(/\s+/g, ' '))); lab.note('note', t); lab.ok('the note does not say the answer', !t.join(' ').includes(w.ans), t);
      const hb = page.locator('.cmHint:visible').first(); await hb.click(); await lab.wait(300); await S('05tap'); const b = await K.place(page, w, 12), k = await page.evaluate(() => hints.length); await page.mouse.click(b.x + 200 * b.k, b.y); await lab.until(page, n => hints.length > n && !hints.at(-1).working, k, 15000); await lab.wait(500); await S('06hint'); lab.ok('the hint is about it', await page.evaluate(() => hints.at(-1)?.number) === w.n, await page.evaluate(() => hints.at(-1)?.number)); }
    for (const c of ['#kwQuiz .kwqClose', '#mthPad .mthClose']) if (await page.locator(c).isVisible()) await page.click(c); await K.clear(lab, page);
    w.plan = ['correct', w.max]; w.said = w.ans; await K.write(lab, page, w, Math.min(w.hpt * .8, 180)); await S('07again'); const next = P.qs.find(x => x.page > w.page); await K.look(lab, page, next); await lab.wait(9000); await S('08next'); await K.look(lab, page, w); await S('09right'); lab.ok('it is right now', (await pins()).some(t => t.startsWith('Q' + w.n + ' · Correct')), await pins());
    lab.markAsks = []; await K.mark(lab, page); await S('10marking'); await K.marked(lab, page); await S('11marked'); await K.checkMarks(lab, page, P, tag); lab.note('pages read again', lab.markAsks);
    await K.home(lab, page); await S('12home'); lab.note('book', (await book(lab, kid.uid)).map(x => x.number + ' ' + x.verdict)); await K.report(lab, page, tag);
  } finally { lab.hush(); }
}
/* The next evening: the mistakes. A quick practice, one question at a time, a new question, the numbers after it. */
export async function overThem(lab, key, { size, engine, release = 'classic', touch = true }) {
  lab.release = release; const P = K.make(key), tag = 'pr-' + key.slice(0, 2) + '-' + size; K.brains(lab, P); const S = async n => { lab.note(tag + '-' + n); await lab.shot(page, tag + '-' + n); };
  const kid = await lab.student({ name: 'Caius Tan', level: P.level }), id = await K.sheet(lab, kid, P); let page = await lab.page({ user: kid, size, engine, touch });
  const words = s => page.evaluate(x => { const n = document.querySelector(x); return n && n.checkVisibility() ? n.innerText.replace(/\s+/g, ' ').trim() : ''; }, s), later = n => lab.until(page, () => prac && prac.revealed, null, 15000);
  try {
    await K.openCard(lab, page, P.name); for (const x of P.qs) if (x.plan[0]) { await K.look(lab, page, x); await K.write(lab, page, x); }
    await K.mark(lab, page); await K.marked(lab, page); await K.home(lab, page); await S('01home'); lab.note('home', await words('#homeSignedIn').then(t => t.slice(0, 700)));
    // Next evening.
    await page.reload(); await lab.again(page, kid); await lab.wait(1500); await page.click('#quickPracBtn'); await lab.wait(800); await S('02quick'); lab.note('window', await words('#qpModal')); await page.locator('#qpModal .btnPrimary, #qpModal button:has-text("Start")').last().click(); await lab.wait(900);
    const n = await page.evaluate(() => prac.ids.length); lab.note('questions', await page.evaluate(() => prac.ids.map(i => mistakeById(i).number)));
    for (let i = 0; i < n; i++) {
      const m = await page.evaluate(() => { const m = pracCurrent(); return { n: m.number, type: m.type, v: m.verdict, ans: m.answer }; }), x = K.q(P, m.n), before = await words('#pracBody'); if (i < 3) await S('q' + (i + 1) + '-' + m.n.replace(/\W/g, '')); lab.note('practice ' + m.n, before.slice(0, 420)); lab.ok('Q' + m.n + ': its own question, and no answer yet', x && (await page.locator('#pracBody img').count() || before.replace(/\s/g, '').includes(x.text.replace(/\s/g, '').slice(0, 10))) && (x.kind === 'mcq' || !before.includes(x.ans)), [x?.text, before.slice(0, 500)]);
      const right = i % 2 === 0; if (x.kind === 'mcq') { await page.locator('#pracBody .cmq-opt').nth(right ? x.option - 1 : x.option % 4).click(); await page.locator('#pracBody button', { hasText: 'Check' }).first().click(); } else { await page.fill('#pracAnswer', right ? x.ans : 'I am not sure'); await page.locator('#pracFoot button', { hasText: 'Check my answer' }).click(); await lab.wait(700); if (!i) await S('busy'); }
      lab.ok('Q' + m.n + ' is marked', await later()); await lab.wait(500); if (i < 2) await S('q' + (i + 1) + '-done'); const after = await words('#pracBody'); lab.ok('Q' + m.n + ' says ' + (right ? 'right' : 'not yet'), right ? /Correct|That’s it/.test(after) : /Not quite|Not this time/.test(after), after.slice(-500)); if (x.kind !== 'mcq') lab.ok('Q' + m.n + ' was marked as itself', lab.pracAsks.at(-1).q === m.n, lab.pracAsks.at(-1).said);
      if (await page.locator('.adv-celebration').isVisible().catch(() => false)) { await S('prize'); }
      await page.locator('#pracFoot button', { hasText: /Next question|Finish/ }).click({ timeout: 9000 }); await lab.wait(500);
    }
    await S('04end'); lab.note('end', await words('#pracModal')); await page.locator('#pracFoot button', { hasText: 'Done' }).click(); await lab.wait(500);
    lab.note('book', (await book(lab, kid.uid)).map(x => x.number + (x.cleared ? ' sorted' : ' to redo'))); if (await page.evaluate(() => view) !== 'mistake') await page.click('#mistakesBtn'); await lab.until(page, () => view === 'mistake' && document.querySelectorAll('#mistList .mistCard').length); await lab.wait(1200); await S('05book'); lab.note('book page', (await words('#mistakeView')).slice(0, 900));
    const nq = page.locator('#lotHost button:visible', { hasText: 'New questions' }).first(); if (await nq.count()) { await nq.click(); await lab.until(page, () => document.querySelectorAll('.lpBack .lpPrac .lpPracQ').length, null, 20000); await lab.wait(3000); await S('06new'); lab.note('new questions', (await words('.lpBack')).slice(0, 1200)); }
    { const e = page.errors.filter(x => !/access control/.test(x)); lab.ok('no script errors', !e.length, e); }
  } finally { lab.hush(); }
}
