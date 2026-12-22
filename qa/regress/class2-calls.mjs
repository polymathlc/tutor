/* 🙋 More than one pupil, more than one screen, clocks that are wrong and pages that reload. */
import { open, said } from '../help-teacher.mjs';
import { on } from '../saving-help.mjs';
import { clean, consults, alertOf, join, linked, ask, pupil, covered, slowCam, lit, clock } from '../class-help.mjs';

/* CLASS-2, 5, 6 and the words of 12: a second pupil, the camera, and End. */
export async function aSecondPupilAsksDuringACall(lab) {
  await lab.teacher(); const [T, a, b] = [await open(lab, lab.TEACHER, { size: 'laptop', init: slowCam }), await pupil(lab, 'Aisha Rahman'), await pupil(lab, 'Bryan Koh')];
  await ask(lab, a.P); await T.evaluate(() => { window.__camMs = 1200; }); await join(T, 'Aisha'); lab.ok('while the camera opens, it says so', await lab.until(T, () => /Opening your camera/.test(document.querySelector('.cRoomStatus')?.textContent || ''))); await linked(lab, a.P); await T.evaluate(() => { window.__camMs = 0; });
  lab.ok('nobody else is asking, and nothing says so', !await T.locator('.cRoomAsking').isVisible()); await ask(lab, b.P);
  lab.ok('Bryan is announced inside the room', await lab.until(T, () => /Bryan Koh is also asking/.test(document.querySelector('.cRoomAsking').innerText))); lab.ok('…where Join can be pressed', await covered(T, '.cRoomAsking button', 'Join') === null, await covered(T, '.cRoomAsking button', 'Join'));
  for (const t of ['End consult', 'Clear', 'Undo', 'Fit']) lab.ok('…and covers no ' + t, await covered(T, '#consultRoom .cRoomBar button', t) === null, await covered(T, '#consultRoom .cRoomBar button', t));
  await T.locator('.cRoomAsking button').click(); lab.ok('Bryan has the teacher', await linked(lab, b.P)); lab.ok('one camera only', await lit(T) === 1, await lit(T));
  lab.ok('Aisha is told that he had to step away', await lab.until(a.P, () => /had to step away/.test(document.getElementById('consultPanel').innerText)), await lab.text(a.P, '#consultPanel')); lab.ok('…and is offered in the new room', await lab.until(T, () => /Aisha Rahman is also asking/.test(document.querySelector('.cRoomAsking').innerText)));
  // End with no internet: the room and the camera go at once, and the pupil hears of it when it is back.
  await T.context().setOffline(true); await T.locator('#consultRoom .cEnd').click(); lab.ok('End closes the room with no internet', await lab.until(T, () => !document.getElementById('consultRoom'), null, 1500)); lab.ok('…and the camera is off', await lit(T) === 0, await lit(T));
  await T.context().setOffline(false); const bryan = async () => (await consults(lab)).find(c => /Bryan/.test(c.studentName)); lab.ok('…and it is ended for the pupil afterwards', await on(lab, async () => (await bryan()).status === 'ended' && (await bryan()).endedBy === 'teacher', 40000), (await bryan()).status);
  // End straight after Join: the camera that comes up afterwards belongs to nobody.
  await T.evaluate(() => { window.__camMs = 1500; }); await join(T, 'Aisha'); await T.locator('#consultRoom .cEnd').click(); const n = await T.evaluate(() => window.__streams.length); await lab.until(T, k => window.__streams.length > k, n); await lab.wait(200);
  lab.ok('End before the camera is up leaves no camera on', await lit(T) === 0, await lit(T)); lab.ok('…and ends it for her', await on(lab, async () => (await consults(lab)).every(c => c.status === 'ended'))); clean(lab, T, a.P, b.P);
}
aSecondPupilAsksDuringACall.limit = 150000;

/* STORM-5: an iPad five minutes slow and a laptop five minutes fast, at once. */
export async function theClocksDisagree(lab) {
  await lab.teacher(); const early = await pupil(lab, 'Early Asker', { init: clock(-3e5) }); await ask(lab, early.P); const T = await open(lab, lab.TEACHER, { size: 'laptop', init: clock(3e5) }), a = await pupil(lab, 'Slow Ipad', { init: clock(-3e5) });
  await ask(lab, a.P); lab.ok('a call from a slow iPad rings on a fast laptop', await lab.until(T, () => /Slow Ipad/.test(document.getElementById('consultAlerts')?.innerText || ''), null, 8000)); lab.ok('…and one made before he opened the page, with its next beat', await lab.until(T, () => /Early Asker/.test(document.getElementById('consultAlerts')?.innerText || ''), null, 30000));
  await T.click('#consultLogBtn'); lab.ok('the list says both are calling', await lab.until(T, () => document.querySelectorAll('.caPill-ringing').length === 2), await T.evaluate(() => document.querySelector('.caLogList').innerText)); await T.locator('.caLogTeacher .caClose').click();
  await join(T, 'Slow Ipad'); lab.ok('the call connects', await linked(lab, a.P)); const rev = (await consults(lab)).find(c => /Slow/.test(c.studentName)).rev; await lab.wait(2500); lab.ok('and is not dropped for a teacher “gone” five minutes', (await consults(lab)).find(c => /Slow/.test(c.studentName)).rev === rev && await a.P.evaluate(() => TutorConsult.state().student.status) === 'live');
  // An app from before (v1.108.0) sends its own clock's number, and rings too.
  await T.locator('#consultRoom .cEnd').click(); await lab.db.collection('tutorConsults').doc('oldclientcallaaaa').set({ v: 1, status: 'waiting', studentUid: 'x', studentName: 'Old App', worksheetName: 'P', at: Date.now() - 6e5, seen: Date.now() - 6e5, rev: 0 }); lab.ok('a number from an older app rings', await lab.until(T, () => /Old App/.test(document.getElementById('consultAlerts')?.innerText || ''), null, 8000)); clean(lab, T, a.P, early.P);
}
theClocksDisagree.limit = 120000;

/* CLASS-2: the pupil's page reloads in the middle of a call, and its goodbye does not get out. */
export async function thePupilsPageReloadsMidCall(lab) {
  await lab.teacher(); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), a = await pupil(lab, 'Aisha Rahman'); await ask(lab, a.P); await join(T, 'Aisha'); await linked(lab, a.P); const crash = () => a.P.evaluate(() => { TutorConsult._internals.S.ref = null; });
  await crash(); await a.P.reload(); await lab.again(a.P, a.kid); lab.ok('her page ends the call it left behind', await on(lab, async () => (await consults(lab))[0].status === 'ended', 8000), (await consults(lab))[0].status); lab.ok('the teacher’s old room closes', await lab.until(T, () => !document.getElementById('consultRoom')));
  await lab.openWs(a.P, a.id); await ask(lab, a.P); await join(T, 'Aisha'); lab.ok('and her next call is answered', await linked(lab, a.P));
  // The same again with nothing remembered: the new call is offered as a reconnect.
  await crash(); await a.P.evaluate(() => sessionStorage.removeItem('tutorConsultMine')); await a.P.reload(); await lab.again(a.P, a.kid); await lab.openWs(a.P, a.id); await ask(lab, a.P); lab.ok('the new call is offered in the old room', await lab.until(T, () => /asked again/.test(document.querySelector('.cRoomAsking')?.innerText || ''))); await T.locator('.cRoomAsking button', { hasText: 'Reconnect' }).click();
  lab.ok('Reconnect joins it', await linked(lab, a.P)); lab.ok('…and the old one is over, not waiting', await on(lab, async () => (await consults(lab)).filter(c => c.status === 'live').length === 1 && (await consults(lab)).filter(c => c.status === 'ended').length === 2), (await consults(lab)).map(c => c.status)); clean(lab, T, a.P);
}
thePupilsPageReloadsMidCall.limit = 120000;

/* CLASS-7 and 13: the call goes to the teacher's phone. */
export async function theCallMovesToAnotherScreen(lab) {
  await lab.teacher(); const T = await open(lab, lab.TEACHER, { size: 'laptop', init: slowCam }), ph = await open(lab, lab.TEACHER, { size: 'phone' }), a = await pupil(lab, 'Aisha Rahman'); await ask(lab, a.P); await join(T, 'Aisha'); await linked(lab, a.P);
  await ph.evaluate(id => { TutorConsult.openRoom(id); }, (await consults(lab))[0].id); lab.ok('the first screen puts its room away', await lab.until(T, () => !document.getElementById('consultRoom'), null, 15000)); lab.ok('…says why', /another screen/.test(await said(T)), await said(T)); lab.ok('…and turns its camera off', await lit(T) === 0);
  lab.ok('the phone has the call', await lab.until(ph, () => /Live/.test(document.querySelector('.cRoomStatus')?.textContent || ''), null, 20000)); lab.ok('the pupil still has the teacher', await linked(lab, a.P) && (await consults(lab))[0].status === 'live');
  for (const s of ['.cEnd', '.cMic']) lab.ok('on a phone ' + s + ' is beside the name', await ph.evaluate(q => { const r = document.querySelector('#consultRoom ' + q).getBoundingClientRect(), n = document.querySelector('.cRoomName').getBoundingClientRect(); return r.width > 20 && r.right <= innerWidth && r.top < n.bottom + 20 && n.width > 40; }, s)); lab.ok('nothing runs off the side', !(await lab.sideways(ph)).filter(x => /End|🎤/.test(x)).length, await lab.sideways(ph));
  await ph.locator('#consultRoom .cEnd').click(); lab.ok('End ends it', await lab.until(a.P, () => /ended/.test(document.getElementById('consultPanel').innerText))); clean(lab, T, ph, a.P);
}
theCallMovesToAnotherScreen.limit = 90000;

/* CLASS-12: an hour of waiting, and calls that nobody can end any more. */
export async function whoIsStillWaiting(lab) {
  await lab.teacher(); const T = await open(lab, lab.TEACHER, { size: 'laptop' }), a = await pupil(lab, 'Aisha Rahman'); await ask(lab, a.P); await alertOf(T, 'Aisha').waitFor(); const c = (await consults(lab))[0], ref = lab.db.collection('tutorConsults').doc(c.id), min = m => Date.now() - m * 60000;
  await ref.update({ at: min(61), createdAt: lab.Timestamp.fromMillis(min(61)), seen: lab.Timestamp.now() }); await lab.until(T, () => /hour ago/.test(document.getElementById('consultAlerts')?.innerText || '')); lab.ok('a pupil still there after an hour still rings', await alertOf(T, 'Aisha').count() === 1);
  const old = (id, status, m, x) => lab.db.collection('tutorConsults').doc(id).set({ v: 1, status, studentUid: 'x', studentName: id, at: min(m), seen: min(m), rev: 1, ...x }); await old('bothcrashedaaaa', 'live', 90, { joinedAt: min(89), tseen: min(80) }); await old('notnowclosedaaaa', 'later', 90); await old('notnowstillaaaa', 'later', 5, { seen: Date.now() });
  await T.click('#consultLogBtn'); await lab.until(T, () => document.querySelectorAll('.caLogRow').length >= 2); const text = await lab.text(T, '.caLogList'); lab.ok('To do holds who is really waiting', /Aisha/.test(text) && /notnowstill/.test(text) && !/bothcrashed|notnowclosed/.test(text), text); await T.locator('.caLogTeacher .caClose').click();
  // The answer recorder covers the cards: whoever asks is said in it as well.
  await old('leftaquestionaaa', 'question', 1, { studentName: 'Question Kid', question: { text: 'Why?', page: 1, ws: 'w', box: null, at: Date.now() } }); await alertOf(T, 'Question Kid').locator('button', { hasText: 'Answer' }).click(); await T.locator('.caCard').waitFor(); lab.ok('a call is seen from the recorder', await lab.until(T, () => /Aisha/.test(document.querySelector('.caCard .consultAsking').innerText)) && await covered(T, '.caCard .consultAsking button', 'Join') === null);
  await T.locator('.caCard .consultAsking button').click(); lab.ok('and joined from it', await linked(lab, a.P) && !await T.locator('.caCard').count()); clean(lab, T, a.P);
}
whoIsStillWaiting.limit = 90000;
