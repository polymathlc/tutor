import { wire, makePaper, los, life, ledger, checkHome, checkBook, checkTeacher, quick, session, sorted, nextDay } from '../r4-life.mjs';
import { SPECS } from '../r4-papers.mjs';
import { quiet } from '../mark2-help.mjs';
/* Two children on one login, each with a paper of their own, marked one after the other and practised by each. */
export async function twoChildrenEachWithTheirOwn(lab) {
  wire(lab); lab.known = true; const kid = await lab.student({ students: [{ name: 'Mei Tan', level: 'P5', subject: 'math' }, { name: 'Jun Tan', level: 'P4', subject: 'both' }] }); let page = await lab.page({ user: kid }); page.on('dialog', d => d.accept().catch(() => {})); const A = ledger(), part = {};
  const who = async n => { if (await page.evaluate(() => view === 'ws')) { await page.click('#backBtn'); await lab.until(page, () => view === 'home'); } for (let i = 0; i < 3 && await page.evaluate(() => activeStudent().name) !== n; i++) { await page.click('#whoAmI'); await lab.wait(500); } };
  for (const [n, k] of [['Mei Tan', 'p5math'], ['Jun Tan', 'p4math']]) { await who(n); const P = makePaper({ ...SPECS[k], los: await los(page, 'math', SPECS[k].level) }); P.id0 = 'fam' + k; P.extra = { child: n }; await life(lab, page, kid, P, A); part[n] = P; }
  const mine = n => ({ totals: { math: { papers: 1, got: part[n].sum.got, att: part[n].sum.att, tot: part[n].sum.tot } }, scores: { [part[n].name]: part[n].sum.correct + '/' + (part[n].sum.n - part[n].sum.blank) }, book: Object.fromEntries(Object.entries(A.book).filter(([u]) => part[n].qs.some(q => q.uid === u))) });
  for (const n of ['Mei Tan', 'Jun Tan']) { await who(n); await checkHome(lab, n, page, mine(n)); }
  for (const day of [1, 2]) { page = await nextDay(lab, page, kid, day); for (const n of ['Jun Tan', 'Mei Tan']) { await who(n); await quick(lab, page, 4); const did = await session(lab, page, (q, i) => i % 2 === 0); lab.ok(n + ' day ' + day + ' practises only their own', did.every(d => part[n].qs.includes(d.q)), did.map(d => d.q.num)); sorted(A, did, day); await page.evaluate(() => usageFlush()); await lab.wait(300); await checkHome(lab, n + ' day ' + day, page, mine(n)); } await checkBook(lab, 'family day ' + day, kid.uid, A.book); await checkTeacher(lab, 'family day ' + day, kid, null, null, A.usage, A.book); }
  quiet(lab, page);
}
twoChildrenEachWithTheirOwn.limit = 230000;
