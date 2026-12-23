/* Round 5, the teacher's lists: two devices on one sign-in, a page left open since yesterday, what the class gets wrong, the printed sheet. */
import * as K from '../teach-kit.mjs';
import { mistake, poll, openBook } from '../practice-help.mjs';
const { open, doc, errs } = K, DAY = 86400000;
const row = (lab, uid) => doc(lab, 'studentProfiles', uid);
const copy = async (lab, uid) => ((await row(lab, uid)).tutorMistakes || []).map(m => m.id + (m.done ? '✓' : '')).sort().join(' ');
const tick = (page, id) => page.evaluate(i => setMistakeCleared(i, true), id);

/* Her book is open on the laptop; his paper goes in on the iPad; then she sorts one of hers. */
export async function oneChildsTickKeepsTheOthersMistakes(lab) {
  const fam = await lab.student({ students: [{ name: 'Mei Tan', level: 'P6', subject: 'both' }, { name: 'Jun Tan', level: 'P4', subject: 'both' }] }); for (const i of [1, 2, 3]) await mistake(lab, fam.uid, { id: 'mei' + i, child: 'Mei Tan', level: 'P6', number: String(i), ago: 60 + i });
  const A = await open(lab, fam, { size: 'laptop' }); lab.ok('a visit puts the teacher’s copy right by itself', await poll(lab, async () => await copy(lab, fam.uid) === 'mei1 mei2 mei3'), await copy(lab, fam.uid));
  for (const i of [1, 2]) await mistake(lab, fam.uid, { id: 'jun' + i, child: 'Jun Tan', level: 'P4', number: String(i), ago: i }); const B = await open(lab, fam, { size: 'ipad' }); lab.ok('his are there', await poll(lab, async () => await copy(lab, fam.uid) === 'jun1 jun2 mei1 mei2 mei3'), await copy(lab, fam.uid));
  await tick(A, 'mei2'); lab.ok('her tick reaches the teacher, and his stay', await poll(lab, async () => await copy(lab, fam.uid) === 'jun1 jun2 mei1 mei2✓ mei3'), await copy(lab, fam.uid));
  await tick(B, 'jun1'); lab.ok('and his keeps hers', await poll(lab, async () => await copy(lab, fam.uid) === 'jun1✓ jun2 mei1 mei2✓ mei3'), await copy(lab, fam.uid));
  await Promise.all([tick(A, 'mei1'), tick(A, 'mei3'), tick(B, 'jun2')]); lab.ok('all at once', await poll(lab, async () => await copy(lab, fam.uid) === 'jun1✓ jun2✓ mei1✓ mei2✓ mei3✓'), await copy(lab, fam.uid));
  const s = await A.evaluate(() => mistakes.map(m => m.id + !!m.cleared).sort().join(' ')); lab.ok('no tick comes off on her screen', /mei1true mei2true mei3true/.test(s), s); errs(lab, A, B);
}
/* The iPad was open last night. The laptop was used today; then the iPad again. */
export async function aPageLeftOpenCountsNoDayTwice(lab) {
  const kid = await lab.student({ name: 'Priya Nair' }), P = await open(lab, kid, { size: 'ipad' }), u = async () => { const d = await row(lab, kid.uid); return { days: d.tutorUsage?.activeDays, last: d.tutorUsage?.lastDay, feed: (d.tutorRecent || []).map(r => r.d).filter(Boolean) }; };
  await P.evaluate(() => { usageNote('mark', 'Last night'); usageFlush(); }); await poll(lab, async () => (await u()).days === 1 && (await u()).feed.length === 1); const today = (await u()).last;
  // It was yesterday; another device has been used today.
  const ref = lab.db.collection('studentProfiles').doc(kid.uid); await ref.update({ 'tutorUsage.activeDays': 2, tutorRecent: [...(await row(lab, kid.uid)).tutorRecent, { t: Date.now(), k: 'mark', d: 'On the laptop' }] }); await P.evaluate(() => { _usage.day = '2020-01-01'; usageNote('mark', 'On the iPad'); usageFlush(); });
  lab.ok('nothing another device did is lost', await poll(lab, async () => (await u()).feed.join() === 'Last night,On the laptop,On the iPad'), await u()); await lab.until(P, d => _usage.day === d, today); lab.ok('and today is one day', (await u()).days === 2 && (await u()).last === today, await u());
  await ref.update({ 'tutorUsage.lastDay': '2020-01-01', tutorRecent: Array.from({ length: 200 }, (_, i) => ({ t: i + 1, k: 'mark', d: 'L' + i })) }); await P.evaluate(() => { _usage.day = ''; usageNote('mark', 'The next day'); usageFlush(); });
  lab.ok('the next day is one more, and a long list is cut', await poll(lab, async () => { const x = await u(); return x.days === 3 && x.feed.length <= 151 && x.feed.at(-1) === 'The next day'; }), [(await u()).days, (await u()).feed.length]); errs(lab, P);
}
/* A class after some weeks: every topic, true counts, ten at a time, and a filter. */
export async function whatAWholeClassGetsWrong(lab) {
  await lab.teacher(); const T5 = ['Fractions', 'Ratio', 'Heat', 'Angles', 'Volume', 'Plants']; let n = 0;
  for (let k = 0; k < 8; k++) { const kid = await lab.student({ name: 'Pupil ' + (k + 1) }), rows = []; for (let i = 0; i < 50; i++) { const t = i < 25 ? 0 : i < 45 ? 1 : i - 43; rows.push({ id: 'm' + i, q: 'Question ' + ++n, n: String(i + 1), doc: 'Weekly', lvl: t === 3 ? 'P6' : 'P5', sub: t === 2 || t === 5 ? 'science' : 'math', top: T5[Math.min(t, 5)], v: 'wrong', mk: '0/2', mine: 'x', ans: 'y', done: i === 0, at: Date.now() - (t < 2 ? 20 * DAY : 3600e3) - i * 1000 }); } await lab.db.collection('studentProfiles').doc(kid.uid).set({ tutorMistakes: rows, tutorMistakeCount: 50 }, { merge: true }); }
  const T = await open(lab, lab.TEACHER, { size: 'ipad' }); await T.evaluate(() => openPeople()); await lab.until(T, () => document.querySelectorAll('.peopleRow').length === 8); await T.click('#peopleMist'); await lab.until(T, () => document.querySelector('#personBody .mmTopic'));
  const see = () => T.evaluate(() => ({ heads: [...document.querySelectorAll('#personBody .mmTopic')].map(x => x.innerText), rows: document.querySelectorAll('#personBody .mmRow').length, sorted: document.querySelectorAll('#personBody .mmRow.done').length })); let s = await see(); await lab.shot(T, 'class-list');
  lab.ok('every topic has its heading', s.heads.length === 6 && T5.every(t => s.heads.some(h => h.startsWith(t))), s.heads); lab.ok('…with the count of what is still wrong', /192 questions/.test(s.heads[0]) && /160 questions/.test(s.heads[1]), s.heads); lab.ok('ten at most of each are drawn, and none that is sorted', s.rows === 10 * 3 + 8 * 3 && !s.sorted, s);
  await T.locator('#personBody .mmMore').first().click(); lab.ok('ten more when he asks', (await see()).rows === s.rows + 10); await T.selectOption('#personBody [data-pick=sub]', 'science'); s = await see(); lab.ok('one subject', s.heads.length === 2 && s.heads.every(h => /Heat|Plants/.test(h)), s.heads);
  await T.selectOption('#personBody [data-pick=sub]', ''); await T.selectOption('#personBody [data-pick=lvl]', 'P6'); s = await see(); lab.ok('one level', s.heads.length === 1 && /Angles/.test(s.heads[0]), s.heads); await T.selectOption('#personBody [data-pick=lvl]', ''); await T.selectOption('#personBody [data-pick=done]', 'all'); s = await see(); lab.ok('and the sorted ones when he asks', /200 questions/.test(s.heads[0]), s.heads); errs(lab, T);
}
/* The printed sheet: the picture of a whole question has its options in it. */
export async function optionsArePrintedOnce(lab) {
  const kid = await lab.student(), o = { type: 'mcq', question: 'Which is the largest number?', options: ['12', '21', '20', '19'].map((text, i) => ({ label: String(i + 1), text })), option: '2', answer: '(2) 21', studentAnswer: '(1) 12' }, pic = '<p>1) Which is the largest number?</p><p>(1) 12 &nbsp; (2) 21 &nbsp; (3) 20 &nbsp; (4) 19</p>';
  await mistake(lab, kid.uid, { id: 'whole', pic, ...o }); await mistake(lab, kid.uid, { id: 'words', number: '2', ...o }); await mistake(lab, kid.uid, { id: 'page', number: '3', pic, ...o }); await lab.db.doc('users/' + kid.uid + '/mistakes/page').update({ shot: 'page' }); await mistake(lab, kid.uid, { id: 'hand', number: '4', pic, ...o });
  const P = await open(lab, kid, { size: 'laptop' }); await openBook(lab, P, 4); const r = await P.evaluate(() => { const m = id => mistakeById(id); m('hand').imagePath = m('hand').imagePath.replace('hand.jpg', 'hand-hm1x2.jpg'); mwsBuild(['whole', 'words', 'page', 'hand'].map(m), false); return [...document.querySelectorAll('#mistSheet .mwsQ')].map(q => q.querySelectorAll('.mwsOpt, .mwsTable tr').length > 0); });
  lab.ok('not under a picture of the whole question; still under words, a page, and a picture cut by hand', r.join() === 'false,true,true,true', r); errs(lab, P);
}
