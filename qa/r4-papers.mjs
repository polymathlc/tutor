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
  await checkPictures(lab, name, page, A.book, 90000); quiet(lab, page); return { kid, page, A };
}
export const run = (...list) => { const f = async lab => { wire(lab); await Promise.all(list.map(a => pupil(lab, ...a))); }; f.limit = 230000; return f; };
