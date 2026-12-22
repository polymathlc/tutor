/* Monday: twelve pupils of three levels, and the teacher among them. */
import * as K from '../teach-kit.mjs';
import { tool } from '../view2-kit.mjs';
import { askHint, hintDone } from '../help-lab.mjs';
import { ask, join, linked, alertOf, consults, pb } from '../class-help.mjs';
import { marks, row } from '../help-marking.mjs';
const { open, said, on, doc, sets, cards, show, inside, errs, reach, tap } = K;
const NAMES = ['Dina', 'Chen', 'Eva', 'Gopal', 'Aisha', 'Bryan', 'Hui Min', 'Ismail', 'Farid', 'Jolene', 'Kumar', 'Lydia'], SIZE = ['ipad', 'phone', 'laptop', 'ipadWide', 'ipad', 'smallPhone', 'ipadWide', 'laptop', 'ipad', 'ipadWide', 'phone', 'ipad'];
const people = async (lab, T) => { if (!await T.locator('#peopleBtn').isVisible()) await T.click('#moreBtn'); await T.click('#peopleBtn'); await lab.until(T, () => document.querySelectorAll('.peopleRow').length >= 1); await lab.wait(300); };
const markIt = async (lab, P, again) => { await P.evaluate(() => openBuddy('marking')); await P.locator('#buddyFoot .footRow .btnPrimary').click(); await lab.wait(300); const c = P.locator('.markChoiceBtn').first(); if (await c.count() && await c.isVisible()) await c.click(); };
const done = (lab, P) => lab.until(P, () => marking.items.length > 0 && !marking.running && !_markFiling, null, 90000);

export async function twelvePupilsOnMonday(lab) {
  await lab.teacher(); K.ai(lab); const ids = {};
  for (const [n, level, subject] of [['Four paper', 'P4', 'math'], ['Five paper', 'P5', 'math'], ['Six paper', 'P6', 'science']]) ids[level] = await K.mine(lab, n, [4], { level, subject });
  const T = await open(lab, lab.TEACHER, { size: 'laptop' }), F = await open(lab, lab.TEACHER, { size: 'phone' }); await reach(lab, T, 'Four paper');
  await K.level(T, 'Four paper', 0); await on(lab, async () => (await sets(lab)).length === 1); await K.level(T, 'Five paper', 2); await on(lab, async () => (await sets(lab)).length === 2); await K.level(T, 'Six paper', 3, true); await on(lab, async () => (await sets(lab)).length === 3);
  lab.note('levels', (await sets(lab)).map(a => [a.name, a.guidance, a.guidanceLocked]));
  const kids = await Promise.all(NAMES.map((name, i) => lab.student({ name, level: ['P4', 'P5', 'P6'][Math.floor(i / 4)], subject: 'both' }))), Ps = [];
  for (let i = 0; i < 12; i += 4) Ps.push(...await Promise.all([0, 1, 2, 3].map(j => open(lab, kids[i + j], { size: SIZE[i + j], engine: i + j === 4 || i + j === 8 ? 'webkit' : 'chromium' }))));
  const paperOf = i => ['Four paper', 'Five paper', 'Six paper'][Math.floor(i / 4)];
  const all = await Promise.all(Ps.map((P, i) => reach(lab, P, paperOf(i)))); lab.ok('every pupil has it on the shelf', all.every(Boolean), all);
  await Promise.all(Ps.map((P, i) => tap(P, paperOf(i), 'Start it'))); await Promise.all(Ps.map(P => lab.wsReady(P, 60000)));
  for (const [i, P] of Ps.entries()) { const x = await inside(P); lab.ok(NAMES[i] + ' has three pages and the help he chose', x.pages === '1,2,3' && x.seen === '1,2,3' && x.level === (await doc(lab, 'tutorAssignments', ids[['P4', 'P5', 'P6'][Math.floor(i / 4)]])).guidance, x); }
  for (const [i, P] of Ps.entries()) await lab.write(P, 1, [[70, 150 + i * 6], [240, 160 + i * 6]]);
  await lab.shot(Ps[1], 'c1-phone-in'); await lab.shot(Ps[5], 'c1-small-in');
  /* Two ask for help; two hints; the teacher changes papers under them. */
  marks(lab); await askHint(lab, Ps[4], 1).catch(e => lab.note('hint', e.message.split('\n')[0])); await askHint(lab, Ps[9], 1).catch(e => lab.note('hint', e.message.split('\n')[0]));
  await ask(lab, Ps[0]); await ask(lab, Ps[5]); await lab.wait(1200); await lab.shot(T, 'c2-asking');
  await Promise.all([6, 7, 8, 10].map(i => markIt(lab, Ps[i])));
  await K.level(T, 'Five paper', 0); await on(lab, async () => (await doc(lab, 'tutorAssignments', ids.P5)).guidance === 'nudge'); await K.rename(T, 'Six paper', 'Science Monday'); await lab.wait(1500);
  for (const i of [4, 5, 6, 7]) { const x = await inside(Ps[i]); lab.ok(NAMES[i] + ' is on the new level', x.level === 'nudge' && x.locked, x); } for (const i of [8, 9, 10, 11]) { const x = await inside(Ps[i]); lab.ok(NAMES[i] + ' reads the new name', x.name === 'Science Monday', x.name); }
  await join(T, 'Dina'); lab.ok('Dina has him', await linked(lab, Ps[0])); await lab.shot(T, 'c3-room'); await lab.shot(Ps[0], 'c3-dina'); await T.locator('#consultRoom .cRoomAsking button').click().catch(() => {}); lab.ok('Bryan has him', await linked(lab, Ps[5])); await lab.shot(Ps[5], 'c4-bryan'); await T.locator('#consultRoom .cEnd').click(); await lab.wait(800);
  for (const i of [6, 7, 8, 10]) lab.ok(NAMES[i] + '’s paper is marked', await done(lab, Ps[i]), await Ps[i].evaluate(() => [marking.items.length, marking.running, document.getElementById('buddyBody')?.innerText.slice(0, 200)]));
  /* Taken off in the middle, and set again at another level. */
  await K.off(T, 'Four paper'); await on(lab, async () => (await doc(lab, 'tutorAssignments', ids.P4)).active === false); await lab.wait(1000); lab.note('Dina, taken off', await inside(Ps[0])); await lab.write(Ps[0], 2); await K.level(T, 'Four paper', 1); await on(lab, async () => (await doc(lab, 'tutorAssignments', ids.P4)).active === true); await lab.wait(1200);
  for (const i of [0, 1, 2, 3]) { const x = await inside(Ps[i]); lab.ok(NAMES[i] + ' is on the level it was set again at', x.level === 'concepts' && x.locked, x); }
  await pb(Ps[0], 'Cancel').click({ timeout: 5000 }).catch(e => lab.note('no Cancel', e.message.split('\n')[0])); await pb(Ps[5], 'Close').click({ timeout: 5000 }).catch(e => lab.note('no Close', e.message.split('\n')[0]));
  await Promise.all([0, 1, 2, 3, 4, 5, 9, 11].map(i => markIt(lab, Ps[i]))); for (const i of [0, 1, 2, 3, 4, 5, 9, 11]) lab.ok(NAMES[i] + '’s paper is marked', await done(lab, Ps[i]), await Ps[i].evaluate(() => [marking.items.length, marking.running]));
  await Promise.all(Ps.map(P => lab.until(P, () => !dirty && !savingNow, null, 30000))); await lab.wait(6000);
  await lab.shot(Ps[4], 'c5-marked-ipad'); await lab.shot(Ps[10], 'c5-marked-phone');
  /* What he reads of them. */
  const real = {}; for (const [i, P] of Ps.entries()) real[NAMES[i]] = await P.evaluate(() => { const m = markMarkTally(), by = v => marking.items.filter(x => x.marked && x.verdict === v).length; return { q: marking.items.filter(x => x.marked).length, ok: by('correct'), wrong: by('wrong'), part: by('partial'), awarded: m.awarded, book: mistakes.length }; });
  await people(lab, T); await lab.shot(T, 'c6-people'); const rows = await T.evaluate(() => [...document.querySelectorAll('.peopleRow')].map(r => [...r.children].map(c => c.innerText.replace(/\n/g, ' '))));
  for (const [i, n] of NAMES.entries()) { const r = rows.find(x => x[0].startsWith(n)), w = real[n], u = (await doc(lab, 'studentProfiles', kids[i].uid)); lab.ok('People is right about ' + n, r && Number(r[4]) === w.q && r[5] === Math.round((w.ok + w.part / 2) / w.q * 100) + '%' && Number(r[3]) === 1 && (u.tutorMistakeCount || 0) === w.book, [r, w, u.tutorMistakeCount]); }
  await T.click('#peopleMist'); await lab.wait(400); await lab.shot(T, 'c7-class-gets-wrong'); lab.note('class', (await T.evaluate(() => document.getElementById('personBody').innerText)).slice(0, 700)); await T.click('#personClose'); await T.locator('.peopleRow', { hasText: 'Aisha' }).click(); await lab.wait(400); await lab.shot(T, 'c8-aisha'); await T.click('#personClose'); await T.click('#peopleClose');
  /* The two screens of his, and the pupils’ shelves. */
  show(lab, 'laptop', await cards(T)); await F.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await lab.wait(1500); show(lab, 'phone', await cards(F));
  await Promise.all(Ps.map(P => P.click('#backBtn'))); await lab.wait(3500); for (const i of [0, 4, 8]) show(lab, NAMES[i], await cards(Ps[i])); await lab.shot(Ps[8], 'c9-home-after');
  await Ps[4].click('#mistakesBtn'); await lab.wait(1500); await lab.shot(Ps[4], 'c10-book'); await Ps[4].evaluate(() => openProgress && openProgress()).catch(e => lab.note(e.message.split('\n')[0])); await lab.wait(1500); await lab.shot(Ps[4], 'c11-progress');
  /* All of them open it again: nothing is missing. */
  for (const i of [0, 5, 8]) { await Ps[i].reload(); await lab.again(Ps[i], kids[i]); await tap(Ps[i], ['Four paper', 'Five paper', 'Science Monday'][Math.floor(i / 4)], 'Open').catch(() => tap(Ps[i], ['Four paper', 'Five paper', 'Science Monday'][Math.floor(i / 4)], 'Carry on')); await lab.wsReady(Ps[i]); lab.ok(NAMES[i] + ' finds the writing and the marks again', await Ps[i].evaluate(() => annotations.length >= 1 && marking.items.length >= 12), await Ps[i].evaluate(() => [annotations.length, marking.items.length])); }
  errs(lab, T, F, ...Ps);
}
twelvePupilsOnMonday.limit = 460000;
