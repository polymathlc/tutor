import { wire, makePaper, life, ledger, los, checkHome, checkPictures, session, dbBook, profile, checkBook } from './r4-life.mjs';
import { quiet } from './mark2-help.mjs';
const SPECS = {
  p3sci: { name: 'P3 Magnets WA1', subject: 'science', level: 'P3', seed: 3, sections: [{ title: 'Section A', n: 5, type: 'mcq', marks: 2 }, { title: 'Section B', n: 2, type: 'open', marks: 2, from: 6, parts: { 1: [1, 2] } }] },
  p4math: { name: 'P4 Maths CA1', subject: 'math', level: 'P4', seed: 41, sections: [{ title: 'Section A', n: 8, type: 'mcq', marks: 1 }, { title: 'Section B', n: 8, type: 'open', marks: 2 }, { title: 'Section C', n: 4, type: 'open', marks: 4, parts: { 1: [1, 3], 3: [2, 2] }, span: 2 }] },
  p4sci: { name: 'P4 Heat and Light', subject: 'science', level: 'P4', seed: 42, sections: [{ title: 'Booklet A', n: 10, type: 'mcq', marks: 2, same: true }, { title: 'Booklet B', n: 4, type: 'open', marks: 3, from: 11, parts: { 0: [1, 2], 2: [1, 1, 2] } }] },
  p5math: { name: 'P5 Maths SA1', subject: 'math', level: 'P5', seed: 51, key: true, sections: [{ title: 'Paper 1 Booklet A', n: 10, type: 'mcq', marks: 1 }, { title: 'Paper 1 Booklet B', n: 8, type: 'open', marks: 2, from: 11 }, { title: 'Paper 2', n: 5, type: 'open', marks: 4, parts: { 2: [2, 3] }, span: 1 }] },
  p5eng: { name: 'P5 English Paper 2', subject: 'english', level: 'P5', seed: 52, sections: [{ title: 'Grammar', n: 8, type: 'mcq', marks: 1, same: true }, { title: 'Cloze', n: 6, type: 'open', marks: 1, from: 9, cloze: true }, { title: 'Comprehension passage', n: 0, passage: '15 to 20', type: 'open' }, { title: 'Comprehension', n: 6, type: 'open', marks: 2, from: 15 }] },
  p6math: { name: 'P6 Maths Prelim', subject: 'math', level: 'P6', seed: 61, sheet: true, sections: [{ title: 'Booklet A', n: 15, type: 'mcq', marks: 1 }, { title: 'Booklet B', n: 15, type: 'open', marks: 2, from: 16 }, { title: 'Paper 2', n: 8, type: 'open', marks: 3, newPage: true, parts: { 4: [1, 2], 6: [2, 3] } }] },
  p6sci: { name: 'P6 Science Prelim', subject: 'science', level: 'P6', seed: 62, key: true, sections: [{ title: 'Booklet A', n: 20, type: 'mcq', marks: 2, same: true }, { title: 'Booklet B', n: 8, type: 'open', marks: 3, from: 21, parts: { 0: [1, 1], 3: [1, 2], 5: [1, 1, 2] }, span: 4 }] },
  p6chi: { name: 'P6 华文试卷二', subject: 'chinese', level: 'P6', seed: 63, sections: [{ title: '一、语文应用', n: 10, type: 'mcq', marks: 2, same: true }, { title: '二、阅读理解', n: 8, type: 'open', marks: 3 }] },
  s1math: { name: 'Sec 1 Maths CT1', subject: 'math', level: 'S1', seed: 71, sections: [{ title: 'Section A', n: 6, type: 'open', marks: 2 }, { title: 'Section B', n: 4, type: 'open', marks: 6, parts: { 0: [1, 2, 3], 1: [2, 3], 3: [1, 2, 2, 1] } }] },
  s1sci: { name: 'Sec 1 Science CT1', subject: 'science', level: 'S1', seed: 72, sections: [{ title: 'Section A', n: 10, type: 'mcq', marks: 1, same: true }, { title: 'Section B', n: 6, type: 'open', marks: 3, parts: { 1: [1, 2], 4: [2, 2] } }] },
};
export { SPECS };
export async function pupil(lab, name, level, subject, specs, o = {}) {
  const kid = await lab.student({ name, level, subject }), page = await lab.page({ user: kid, size: o.size || 'ipadWide', engine: o.engine }), A = ledger();
  page.on('dialog', d => d.accept().catch(() => {}));
  for (const k of specs) { const s = SPECS[k], L = ['math', 'science'].includes(s.subject) ? await los(page, s.subject, s.level === 'S1' ? (s.subject === 'math' ? 'P6' : '') : s.level) : []; const P = makePaper({ ...s, los: L }); P.id0 = k; (A.papers = A.papers || []).push(P); A.shots = true; lab.note(name + ': ' + s.name + ', ' + P.qs.length + ' questions on ' + P.pages.length + ' pages, objectives ' + L.length); await life(lab, page, kid, P, A); if (P.sheetPage || k === 'p5eng') await lab.shot(page, k + '-third'); }
  await checkHome(lab, name, page, { totals: A.totals, scores: A.scores, book: A.book }); await lab.shot(page, 'book-' + specs[0]);
  if (!o.noPics) await checkPictures(lab, name, page, A.book, 90000); quiet(lab, page); return { kid, page, A };
}
export const run = (...list) => { const f = async lab => { wire(lab); await Promise.all(list.map(a => pupil(lab, ...a))); }; f.limit = 230000; return f; };

/* The whole story: marked three times, practised over days, done again. */
import { nextDay, quick, sorted, game, printed, listOf, sums, answer, roll, rng, touch, settle, readPaper, checkPaper, bookAfter, checkTeacher, addTo, seat } from './r4-life.mjs';
import { press } from './help-marking.mjs';
export async function story(lab, name, level, subject, specs, o = {}) {
  const r = await pupil(lab, name, level, subject, specs, { ...o, noPics: true }); let { kid, page, A } = r; const P = A.papers[0];
  for (let day = 1; day <= 3; day++) {
    page = await nextDay(lab, page, kid, day); const open = Object.entries(A.book).filter(([, b]) => !b.done), never = open.filter(([, b]) => !b.seen).map(([u]) => u), n = Math.min(Object.keys(A.book).length, 5);
    await quick(lab, page, n); const ids = await page.evaluate(() => prac.ids.map(i => { const m = mistakeById(i); return [m.question, JSON.stringify(m.options), m.answer, m.studentAnswer, m.explanation].join(' '); })).then(a => a.map(x => (/K[xX](\d{4})/.exec(x) || [])[1])); const wantOpen = Math.min(n, open.length), gotOpen = ids.filter(u => !A.book[u].done).length, gotNew = ids.filter(u => never.includes(u)).length;
    lab.ok(name + ' day ' + day + ': the daily five are the ones to redo, never practised first', ids.length === n && gotOpen === wantOpen && gotNew === Math.min(n, never.length), { ids, wantOpen, gotOpen, gotNew, never: never.length });
    const did = await session(lab, page, (q, i) => (i + day) % 3 !== 0); sorted(A, did, day); lab.note(name + ' day ' + day + ': ' + did.map(d => d.q.num + (d.v === 'correct' ? '✓' : '✗')).join(' ')); await page.evaluate(() => usageFlush()); await lab.wait(300);
    await checkBook(lab, name + ' day ' + day, kid.uid, A.book); await checkTeacher(lab, name + ' day ' + day, kid, null, null, A.usage, A.book); await checkHome(lab, name + ' day ' + day, page, { totals: A.totals, scores: A.scores, book: A.book });
  }
  await printed(lab, name, page, A.book);
  // the paper done again, better, on day 3
  await page.evaluate(() => { showView('home'); loadWorksheets(true); }); await lab.openWs(page, P.id); await page.evaluate(() => openBuddy('marking')); const rr = rng(P.seed + 5), go = {}; P.qs.forEach(q => { go[q.uid] = answer(q, roll(rr, [0.75, 0.08, 0.1]), rr, 2); }); lab.W.now[kid.uid] = { P, state: go, style: 3 };
  await page.locator('#buddyFoot button', { hasText: 'Practise again' }).click(); await lab.until(page, () => !marking.items.length && !dirty && !savingNow); A.usage.again = 1;
  await checkHome(lab, name + ' cleared to do again', page, { totals: A.totals, scores: { [P.name]: 'Last go ' + P.sum.correct + '/' + (P.sum.n - P.sum.blank) }, book: A.book });
  await page.evaluate(() => { showView('home'); }); await lab.openWs(page, P.id); await page.evaluate(() => openBuddy('marking')); await touch(page, [...new Set(P.qs.map(q => q.type === 'mcq' && P.sheetPage ? P.sheetPage : q.endPage))], 500); await press(page); await settle(lab, page); const d = await readPaper(page), t = checkPaper(lab, name + ' second go', P, go, d); addTo(A.usage, t);
  Object.assign(A.book, bookAfter(P, go, Object.fromEntries(Object.entries(A.book).filter(([u]) => P.qs.some(q => q.uid === u))), { go: 2 })); await checkBook(lab, name + ' second go', kid.uid, A.book); await checkTeacher(lab, name + ' second go', kid, P, d, A.usage, A.book);
  const T = A.totals[P.subject]; T.got += t.got - P.sum.got; T.att += t.att - P.sum.att; T.tot += t.tot - P.sum.tot; A.scores[P.name] = t.correct + '/' + (t.n - t.blank); await checkHome(lab, name + ' second go', page, { totals: A.totals, scores: A.scores, book: A.book });
  const g = await game(lab, kid.uid); lab.note(name + ' game', { xp: g?.xp, completed: g?.completed, corrected: g?.corrected, days: g?.studyDays, streak: g?.streak, daily: g?.daily }, 'questions', A.papers.reduce((n, x) => n + x.qs.length, 0)); lab.ok(name + ': four days in a row', g?.studyDays === 4 && g?.streak === 4, [g?.studyDays, g?.streak]); quiet(lab, page); return { kid, page, A };
}
export const tell = (...list) => { const f = async lab => { wire(lab); lab.known = true; const all = await Promise.all(list.map(a => story(lab, ...a))); await teacherSees(lab, all); }; f.limit = 290000; return f; };
/* Mr Chung opens the list, one pupil, and the class's mistakes. */
export async function teacherSees(lab, all) {
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop' }), bad = [];
  await T.click('#peopleBtn'); await lab.until(T, () => document.querySelector('.peopleRow'));
  for (const { kid, A } of all) { const u = A.usage, name = kid.students[0].name, row = T.locator('.peopleRow', { hasText: name }), cells = await row.locator('td').allInnerTexts(), acc = Math.round((u.correct + u.partial / 2) / (u.correct + u.partial + u.wrong) * 100) + '%'; if (cells[4] !== String(u.questions) || cells[5] !== acc) bad.push(name + ' row ' + cells.join('|') + ' want ' + u.questions + ' ' + acc);
    await row.click(); await lab.until(T, () => document.querySelector('#personModal.open .mmRow')); const x = await T.evaluate(() => ({ box: Object.fromEntries([...document.querySelectorAll('#personBody .usageBox')].map(b => [b.lastChild.textContent, b.firstChild.textContent])), counts: document.querySelector('#personBody .repCounts')?.innerText.replace(/\s+/g, ' '), score: document.querySelector('#personBody .scoreLine')?.innerText, head: document.querySelector('#personBody .mmSec')?.innerText, rows: document.querySelectorAll('#personBody .mmRow').length, done: document.querySelectorAll('#personBody .mmRow.done').length }));
    const al = Object.values(A.book), done = al.filter(b => b.done).length; if (x.box.Questions !== String(u.questions) || x.box['Mistakes practised'] !== String(u.practice) || x.box['Got right on the retry'] !== String(u.practiceRight) || x.box.Sorted !== String(u.cleared) || !x.counts.includes(`${u.correct} correct`) || !x.counts.includes(`${u.wrong} wrong`) || !x.score.startsWith(u.awarded + ' / ' + u.total) || x.rows !== al.length || x.done !== done || !x.head.includes('(' + al.length + ')')) bad.push(name + ' panel ' + JSON.stringify(x) + ' want ' + JSON.stringify([u, al.length, done])); await lab.shot(T, 'teacher-' + name.split(' ')[0]); await T.click('#personClose'); }
  lab.ok('the teacher’s list and panels', !bad.length, bad); quiet(lab, T);
}
