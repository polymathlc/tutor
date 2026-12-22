import { open, said, card, tap, reach, secretKey, noLeak } from '../evening-kit.mjs';
import { mine, set } from '../help-teacher.mjs';
import { clean, consults, alertOf, join, linked, ask, pupil, covered } from '../class-help.mjs';
import { on } from '../saving-help.mjs';
const doc = async (lab, c, id) => (await lab.db.collection(c).doc(id).get()).data();
const active = async lab => (await lab.db.collection('tutorAssignments').where('active', '==', true).get()).docs.map(d => d.data());
const pick = async (T, files) => { await T.click('#uploadBtn'); const [ch] = await Promise.all([T.waitForEvent('filechooser'), T.click('#upGo')]); await ch.setFiles(files); };
const read5 = (lab, last = 4) => { secretKey(lab, last); lab.ai.paper = { subject: 'math', level: 'P5', title: '', school: '', exam: false, topic: 'Division', keyPages: [last] }; };


const file = (n, b) => [{ name: n + '.pdf', mimeType: 'application/pdf', buffer: b }];
const cardOf = (T, n) => T.evaluate(x => [...document.querySelectorAll('#wsList .wsCard')].find(c => c.innerText.includes(x))?.innerText.replace(/\n+/g, ' | '), n);
const settled = async (lab, T, n) => { await on(lab, async () => (await lab.db.collection('tutorWorksheets').get()).size === n, 30000); await lab.until(T, () => currentDocId && !wsKey.scanPending && !wsKey.reading && !dirty && !savingNow, null, 40000); await lab.wait(9000); };
const told = (t, name) => new RegExp(name + '[^|]*(not set|NOT set|not been set|class)', 'i').test(t);

/* ⬆ One paper after another, each with “Put it on my students’ shelves” ticked. `ms` is how long one AI answer takes. */
async function twoInARow(lab, ms, wait) {
  await lab.teacher(); read5(lab); lab.ai.times.chatFirst = ms; const T = await open(lab, lab.TEACHER, { size: 'laptop' }), pdf = await lab.pdf(3, { key: true }); await pick(T, file('Monday paper', pdf)); await lab.until(T, () => currentDocId && view === 'ws', null, 15000); await lab.wait(wait); await T.click('#backBtn'); await lab.until(T, () => view === 'home'); await pick(T, file('Tuesday paper', pdf)); await settled(lab, T, 2);
  const names = (await active(lab)).map(a => a.name), s = await said(T); lab.note('set for the class', names); lab.note('said', s); if (await T.locator('#backBtn').isVisible()) await T.click('#backBtn'); await reach(lab, T, 'Monday paper'); await lab.wait(600); const c = await cardOf(T, 'Monday paper'); lab.note('card', c); await lab.shot(T, 'two-' + ms); lab.ok('the first paper is set for the class too, or he is told that it is not', names.includes('Monday paper') || told(s, 'Monday paper'), [names, s]);
  await tap(T, 'Monday paper', 'Set for my students').then(async () => { await T.click('#pushGo'); await lab.wait(2500); lab.note('and setting it by hand says', (await said(T)).split(' | ').slice(-2)); }).catch(() => {}); clean(lab, T);
}
export async function twoPapersOneAfterTheOther(lab) { await twoInARow(lab, 1500, 2500); }
twoPapersOneAfterTheOther.limit = 120000;
export async function twoPapersOnAFastAi(lab) { await twoInARow(lab, 500, 300); }
twoPapersOnAFastAi.limit = 120000;
/* …and an old paper opened while the new one is read. */
export async function anotherPaperOpenedMeanwhile(lab) {
  await lab.teacher(); read5(lab); lab.ai.times.chatFirst = 1500; await mine(lab, 'Old paper'); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), pdf = await lab.pdf(3, { key: true }); await reach(lab, T, 'Old paper'); await pick(T, file('Monday paper', pdf)); await lab.until(T, () => currentDocId && view === 'ws', null, 15000); await lab.wait(2500); await T.click('#backBtn'); await tap(T, 'Old paper', 'Open'); await lab.wsReady(T); await lab.wait(12000); const names = (await active(lab)).map(a => a.name), s = await said(T); lab.ok('the new paper is set, or he is told that it is not', names.includes('Monday paper') || told(s, 'Monday paper'), [names, s]); await T.click('#backBtn'); await lab.wait(500); lab.note('card', await cardOf(T, 'Monday paper')); clean(lab, T);
}
anotherPaperOpenedMeanwhile.limit = 90000;

/* 👻 He presses Join on a pupil whose iPad has gone. */
export async function joiningAPupilWhoHasGone(lab) {
  await lab.teacher(); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), a = await pupil(lab, 'Aisha Rahman'); await ask(lab, a.P); await alertOf(T, 'Aisha').waitFor(); await a.P.context().close(); await join(T, 'Aisha'); await T.locator('#consultRoom').waitFor(); lab.ok('within 75 seconds the room says that she has gone', await lab.until(T, () => !document.getElementById('consultRoom') || /left|lost|gone|no longer|not answer/i.test(document.querySelector('.cRoomStatus').textContent), null, 75000), await lab.text(T, '.cRoomStatus')); await lab.shot(T, 'ghost'); clean(lab, T);
}
joiningAPupilWhoHasGone.limit = 120000;

/* 💻📱 Laptop and phone: what was changed on one is not put back by the other. */
export async function theOldNameComesBack(lab) {
  await lab.teacher(); const id = await mine(lab, 'Beads paper'), L = await open(lab, lab.TEACHER, { size: 'laptop' }); await reach(lab, L, 'Beads paper'); await set(lab, L, 'Beads paper'); const F = await open(lab, lab.TEACHER, { size: 'phone' }); await reach(lab, F, 'Beads paper'); const a = () => doc(lab, 'tutorAssignments', id);
  await tap(F, 'Beads paper', 'Rename'); await F.fill('#wsNameInput', 'Division WA1'); await F.click('#wsNameGo'); await on(lab, async () => (await a()).name === 'Division WA1'); await tap(F, 'Division WA1', 'Level for the class'); await F.locator('#pushGradeGrid button').first().click(); await F.click('#pushGo'); await on(lab, async () => (await a()).guidance === 'nudge');
  await L.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }); await lab.wait(1200); await tap(L, 'Beads paper', 'Rename').catch(() => tap(L, 'Division WA1', 'Rename')); await L.selectOption('#wsNameSubject', 'science'); await L.click('#wsNameGo'); await on(lab, async () => (await a()).subject === 'science'); await lab.wait(1500); lab.ok('choosing the subject on the laptop leaves the name given on the phone', (await a()).name === 'Division WA1', (await a()).name);
  const n = await L.evaluate(() => document.querySelector('#wsList .wsCard h3').textContent); await tap(L, n, 'Level for the class'); await L.click('#pushLockOff'); await L.click('#pushGo'); await on(lab, async () => (await a()).guidanceLocked === false); lab.ok('…and unlocking it there leaves the level', (await a()).guidance === 'nudge', (await a()).guidance); clean(lab, L, F);
}
theOldNameComesBack.limit = 90000;

/* 🎬 A recorded answer, watched on a phone; answered again; deleted. */
export async function anAnswerWatchedAndMadeAgain(lab) {
  await lab.teacher(); const T = await open(lab, lab.TEACHER, { size: 'phone' }), b = await pupil(lab, 'Bryan Koh', { size: 'phone' }), P = b.P; await lab.db.collection('tutorConsults').doc('leftaquestionaaa').set({ v: 1, status: 'question', studentUid: b.kid.uid, studentName: 'Bryan Koh', worksheetName: 'Bryan paper', worksheetId: b.id, at: Date.now(), seen: Date.now(), question: { text: 'Why?', page: 1, ws: b.id, box: null, at: Date.now() } });
  const rec = async () => { await T.locator('.caCard').waitFor(); await lab.wait(600); await T.locator('.caRec').click(); await lab.until(T, () => /Stop/.test(document.querySelector('.caRec').textContent), null, 15000); await lab.wait(2000); await T.locator('.caRec').click(); await T.locator('.caSend').click({ timeout: 15000 }); await lab.until(T, () => !document.querySelector('.caCard') || /Sent/.test(document.body.innerText), null, 15000); };
  await alertOf(T, 'Bryan').locator('button', { hasText: 'Answer' }).click(); await rec(); await P.locator('button', { hasText: '▶ Watch' }).first().click({ timeout: 15000 }); await lab.wait(1500); await lab.shot(P, 'watch'); lab.note('video', await P.evaluate(() => { const v = [...document.querySelectorAll('video')].find(x => x.checkVisibility()); return v && [v.videoWidth, v.currentTime, v.error && v.error.code]; })); lab.note('seen', !!(await doc(lab, 'tutorConsults', 'leftaquestionaaa')).replySeen);
  const first = (await doc(lab, 'tutorConsults', 'leftaquestionaaa')).reply.path; await P.keyboard.press('Escape'); if (await T.locator('.caCard .caClose').isVisible().catch(() => false)) await T.locator('.caCard .caClose').click(); const lb = T.locator('#consultLogBtn'); if (!await lb.isVisible()) await T.locator('#moreBtn').click(); await lb.click(); await lab.wait(700); await T.locator('.caChip', { hasText: 'Answered' }).click(); await lab.shot(T, 'log-phone'); await T.locator('button', { hasText: 'Answer again' }).click(); await rec(); await on(lab, async () => (await doc(lab, 'tutorConsults', 'leftaquestionaaa')).reply.path !== first); lab.ok('the new answer is announced as new', await lab.until(P, () => /1 new/.test(document.getElementById('consultLogBtn').textContent)), await P.evaluate(() => document.getElementById('consultLogBtn').textContent)); await lab.shot(P, 'again'); clean(lab, T, P);
}
anAnswerWatchedAndMadeAgain.limit = 120000;
