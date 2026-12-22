/* Two pupils ask at once; the teacher's camera; the answer recorded. */
import { said } from '../help-teacher.mjs';
import { on } from '../saving-help.mjs';
const cons = async lab => (await lab.db.collection('tutorConsults').get()).docs.map(d => ({ id: d.id, ...d.data() }));
const pb = (p, t) => p.locator('#consultPanel button', { hasText: t }).first(), clean = (lab, ...ps) => lab.ok('no script errors', !ps.flatMap(p => p.errors).length, ps.flatMap(p => p.errors));
const alertOf = (T, name) => T.locator('.consultAlert', { hasText: name });
const spy = p => p.evaluate(() => { window.__said = []; const t = toast; toast = (m, n) => { window.__said.push(m); return t(m, n); }; });
const slowCam = () => { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); window.__streams = []; window.__camMs = 0; navigator.mediaDevices.getUserMedia = async c => { if (window.__camMs) await new Promise(r => setTimeout(r, window.__camMs)); if (window.__no) throw Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' }); const s = await g(c); window.__streams.push(s); return s; }; };
const lit = p => p.evaluate(() => window.__streams.filter(s => s.getTracks().some(t => t.readyState === 'live')).length);
async function pupil(lab, name, o = {}) { const kid = await lab.student({ name }), id = await lab.worksheet(kid, { name: name.split(' ')[0] + ' paper', pageCount: 2 }), P = await lab.page({ user: kid, size: 'ipad', ...o }); await spy(P); await lab.openWs(P, id); return { P, kid, id }; }
const ask = async (lab, P) => { await P.click('#consultBtn'); await pb(P, 'Ask for help').click(); return lab.until(P, () => TutorConsult.state().student.status === 'waiting'); };

export async function twoPupilsAskAtOnce(lab) {
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop', init: slowCam }); await spy(T);
  const a = await pupil(lab, 'Aisha Rahman'), b = await pupil(lab, 'Bryan Koh'); await a.P.click('#consultBtn'); await lab.wait(200); await lab.shot(a.P, 'ask'); await pb(a.P, 'Not now').click();
  await Promise.all([ask(lab, a.P), ask(lab, b.P)]); lab.ok('both ring', await lab.until(T, () => document.querySelectorAll('.consultAlert').length === 2)); await lab.shot(T, 'two-rings'); await lab.shot(a.P, 'waiting');
  await T.evaluate(() => { window.__camMs = 1500; }); await alertOf(T, 'Aisha').locator('button', { hasText: 'Join' }).click(); await lab.wait(700); await lab.shot(T, 'room-while-the-camera-opens'); lab.note('status while the camera is opening', await lab.text(T, '.cRoomStatus'));
  lab.ok('the call connects', await lab.until(a.P, () => { const v = document.querySelector('#consultPanel video'); return v && v.videoWidth > 0; }, null, 20000)); await lab.wait(800); await lab.shot(T, 'room'); await lab.shot(a.P, 'pupil-live');
  lab.ok('Bryan is still offered while the room is open', await alertOf(T, 'Bryan').isVisible());
  lab.ok('…where he can see and press it', await T.evaluate(() => { const b = [...document.querySelectorAll('.consultAlert button')].find(x => x.textContent === 'Join'), r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return hit === b; }));
  const over = await T.evaluate(() => { const c = document.querySelector('.consultAlert').getBoundingClientRect(); return [...document.querySelectorAll('#consultRoom button')].filter(b => b.checkVisibility()).filter(b => { const r = b.getBoundingClientRect(); return r.right > c.left && r.left < c.right && r.bottom > c.top && r.top < c.bottom; }).map(b => b.textContent); }); lab.ok('the ring covers no button of the room', !over.length, over);
  // End is pressed for Aisha while Bryan rings; then Bryan is joined and ended before the camera is up
  await T.locator('#consultRoom button', { hasText: 'End' }).first().click(); await lab.until(T, () => !document.getElementById('consultRoom')); lab.ok('the camera is off after End', await lit(T) === 0, await lit(T));
  await T.evaluate(() => { window.__camMs = 2500; }); await alertOf(T, 'Bryan').locator('button', { hasText: 'Join' }).click(); await lab.wait(500); await T.locator('#consultRoom button', { hasText: 'End' }).first().click(); await lab.wait(4000);
  lab.ok('End before the camera is up leaves no camera on', await lit(T) === 0, await lit(T)); lab.note('consults', (await cons(lab)).map(c => [c.studentName, c.status]), await said(T)); await lab.shot(b.P, 'ended'); clean(lab, T, a.P, b.P);
}
twoPupilsAskAtOnce.limit = 200000;

export async function theTeacherSwitchesBetweenTwo(lab) {
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop', init: slowCam }); await spy(T); const a = await pupil(lab, 'Aisha Rahman'), b = await pupil(lab, 'Bryan Koh'); await ask(lab, a.P); await ask(lab, b.P);
  await alertOf(T, 'Aisha').locator('button', { hasText: 'Join' }).click(); await lab.until(a.P, () => { const v = document.querySelector('#consultPanel video'); return v && v.videoWidth > 0; }, null, 20000);
  await alertOf(T, 'Bryan').locator('button', { hasText: 'Join' }).evaluate(b => b.click()); lab.ok('Bryan has the teacher', await lab.until(b.P, () => { const v = document.querySelector('#consultPanel video'); return v && v.videoWidth > 0; }, null, 20000)); await lab.wait(500);
  lab.note('Aisha now sees', await lab.text(a.P, '#consultPanel')); await lab.shot(a.P, 'left-for-another'); lab.ok('one camera only', await lit(T) === 1, await lit(T)); await lab.shot(T, 'second-room');
  // the internet goes while the room is open, and End is pressed
  await T.context().setOffline(true); await T.locator('#consultRoom button', { hasText: 'End' }).first().click(); await lab.wait(15000); await lab.shot(T, 'end-with-no-internet'); lab.ok('End closes the room with no internet', !await T.evaluate(() => !!document.getElementById('consultRoom')), await said(T)); lab.ok('…and turns the camera off', await lit(T) === 0, await lit(T)); await T.context().setOffline(false); clean(lab, T, a.P, b.P);
}
theTeacherSwitchesBetweenTwo.limit = 200000;

export async function aQuestionAndItsRecordedAnswer(lab) {
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop', init: slowCam }); await spy(T); const a = await pupil(lab, 'Aisha Rahman'), b = await pupil(lab, 'Bryan Koh', { size: 'phone' }); await ask(lab, a.P);
  await alertOf(T, 'Aisha').locator('button', { hasText: 'Not now' }).click(); lab.ok('she is asked for the question', await lab.until(a.P, () => /Tap the page/.test(document.getElementById('consultPanel').innerText))); await lab.shot(a.P, 'show-where');
  const r = await a.P.evaluate(() => { const b = pages[0].wrap.getBoundingClientRect(); return [b.x, Math.max(b.y, 160)]; }); await a.P.mouse.move(r[0] + 60, r[1] + 60); await a.P.mouse.down(); await a.P.mouse.move(r[0] + 380, r[1] + 180, { steps: 5 }); await a.P.mouse.up(); await a.P.fill('#consultPanel textarea', '为什么要除? Why do we divide <b>here</b>?'); await lab.shot(a.P, 'the-question'); await pb(a.P, 'Send to').click();
  await alertOf(T, 'left a question').waitFor(); await lab.shot(T, 'question-card'); await alertOf(T, 'left a question').locator('button', { hasText: 'Answer' }).click(); await T.locator('.caCard').waitFor(); await lab.wait(500); await lab.shot(T, 'recorder');
  await T.locator('.caCard .caRec').click(); await lab.wait(800); const c = await T.locator('.caCard canvas').first().boundingBox(); await T.mouse.move(c.x + 100, c.y + 100); await T.mouse.down(); await T.mouse.move(c.x + 220, c.y + 140, { steps: 8 }); await T.mouse.up(); await lab.wait(1200); await T.locator('.caCard .caRec').click(); await lab.wait(1200); await lab.shot(T, 'review');
  await T.locator('.caCard button', { hasText: 'Send' }).first().click(); lab.ok('sent', await on(lab, async () => (await cons(lab))[0].status === 'answered', 20000), await said(T)); lab.ok('nothing of the camera or microphone stays on', await lit(T) === 0, await lit(T));
  lab.ok('it arrives by itself', await lab.until(a.P, () => /Watch/.test(document.body.innerText))); await lab.wait(400); await lab.shot(a.P, 'answer-card'); lab.ok('Bryan is not told', !await b.P.evaluate(() => /answered|Aisha/i.test(document.body.innerText)));
  await a.P.locator('button', { hasText: 'Watch' }).first().click(); await lab.wait(1500); await lab.shot(a.P, 'watching'); lab.note('video', await a.P.evaluate(() => { const v = [...document.querySelectorAll('video')].find(x => x.src); return v && [v.readyState, v.duration, v.error && v.error.message]; }));
  await b.P.evaluate(() => TutorConsult && document.getElementById('consultLogBtn').click()); await lab.wait(1200); await lab.shot(b.P, 'bryans-answers'); lab.ok('Bryan’s shelf is empty', /No answers yet/.test(await b.P.locator('.caLogCard').innerText()));
  await T.click('#consultLogBtn'); await lab.wait(1000); await T.locator('.caChip', { hasText: 'All (' }).click(); await lab.shot(T, 'the-log'); clean(lab, T, a.P, b.P);
}
aQuestionAndItsRecordedAnswer.limit = 200000;

export async function theQuestionIsAboutThePaperItWasMadeOn(lab) {
  await lab.teacher(); const a = await pupil(lab, 'Aisha Rahman'), other = await lab.worksheet(a.kid, { name: 'Ribbons paper', pageCount: 2 }); await a.P.evaluate(() => loadWorksheets()); await ask(lab, a.P); await pb(a.P, 'Leave a question').click();
  await a.P.evaluate(() => pages[1].wrap.scrollIntoView()); await lab.wait(300); const r = await a.P.evaluate(() => { const b = pages[1].wrap.getBoundingClientRect(); return [b.x, b.y]; }); await a.P.mouse.click(r[0] + 200, r[1] + 200); await lab.wait(200); await a.P.fill('#consultPanel textarea', 'Why do we divide here?');
  await a.P.click('#backBtn'); await lab.wait(1500); await lab.shot(a.P, 'form-on-the-shelf'); lab.note('panel on the shelf', await lab.text(a.P, '#consultPanel')); await a.P.evaluate(i => openWorksheet(i), other); await lab.wsReady(a.P); await lab.shot(a.P, 'form-on-another-paper'); await pb(a.P, 'Send to').click(); await lab.wait(2000);
  const c = (await cons(lab))[0]; lab.ok('the question goes with the paper it was asked on, or is not sent', c.status !== 'question' || /Aisha/.test(c.worksheetName), { status: c.status, name: c.worksheetName, page: c.question?.page }); lab.note('said', await said(a.P)); clean(lab, a.P);
}
export async function joiningInTheMiddleOfARecording(lab) {
  await lab.teacher(); const id = await lab.worksheet(lab.TEACHER, { name: 'Lesson paper', pageCount: 1 }), T = await lab.page({ user: lab.TEACHER, size: 'laptop', init: slowCam }); await spy(T); await lab.openWs(T, id); await T.click('#lessonRecordBtn'); await lab.wait(1200); await lab.shot(T, 'record-window'); await T.click('#lessonStartBtn'); lab.ok('(recording)', await lab.until(T, () => lessonCapture && lessonCapture.phase === 'recording', null, 15000)); await lab.wait(700); await lab.shot(T, 'recording');
  const a = await pupil(lab, 'Aisha Rahman'); await ask(lab, a.P); await alertOf(T, 'Aisha').waitFor(); await lab.shot(T, 'ring-while-recording'); await alertOf(T, 'Aisha').locator('button', { hasText: 'Join' }).click(); await lab.wait(4000); await lab.shot(T, 'joined-while-recording');
  const s = await T.evaluate(() => ({ room: !!document.getElementById('consultRoom'), rec: !!(lessonCapture && lessonCapture.phase === 'recording') })); lab.ok('a talk with one pupil is not recorded into the class’s video', !(s.room && s.rec), s); lab.note(await said(T)); clean(lab, T, a.P);
}
joiningInTheMiddleOfARecording.limit = 120000;

/* No camera and no microphone allowed, on either side; the pupil walks off; the pupil reloads. */
export async function nothingAllowed(lab) {
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop', init: slowCam }); await spy(T); const a = await pupil(lab, 'Aisha Rahman', { init: slowCam }); await T.evaluate(() => { window.__no = true; }); await a.P.evaluate(() => { window.__no = true; });
  lab.ok('asking works with no microphone', await ask(lab, a.P)); await lab.shot(a.P, 'no-mic-waiting'); await alertOf(T, 'Aisha').locator('button', { hasText: 'Join' }).click();
  lab.ok('the page still comes', await lab.until(T, () => { const v = document.querySelector('#consultRoom video.cRemote'); return v && v.videoWidth > 0; }, null, 20000)); await lab.wait(1000); await lab.shot(T, 'no-camera-room'); await lab.shot(a.P, 'no-camera-pupil'); lab.note('teacher heard', await said(T), await lab.text(T, '.cRoomStatus'), '| pupil reads', await lab.text(a.P, '#consultPanel'));
  // the pupil goes home and comes back, then starts the live tutor
  await a.P.click('#backBtn'); await lab.wait(1800); await lab.shot(T, 'pupil-went-home'); lab.note('room says', await lab.text(T, '.cRoomWhere')); await a.P.evaluate(i => openWorksheet(i), a.id); await lab.wsReady(a.P); await lab.wait(1500); lab.ok('the page is back on the teacher’s screen', /page 1/.test(await lab.text(T, '.cRoomWhere')), await lab.text(T, '.cRoomWhere'));
  const b = await T.locator('#consultRoom .cInk').boundingBox(); await T.mouse.move(b.x + b.width * .3, b.y + b.height * .3); await T.mouse.down(); await T.mouse.move(b.x + b.width * .6, b.y + b.height * .35, { steps: 8 }); await T.mouse.up(); lab.ok('and what he writes lands on it', await lab.until(a.P, () => document.querySelectorAll('svg.consultInk path').length === 1));
  await a.P.reload(); await lab.again(a.P, a.kid); await lab.wait(1500); lab.note('after a reload', (await cons(lab)).map(c => [c.status, c.endedBy]), 'room open', await T.evaluate(() => !!document.getElementById('consultRoom')), await said(T)); clean(lab, T, a.P);
}
nothingAllowed.limit = 120000;
export async function theLiveTutorDuringAConsult(lab) {
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop' }), a = await pupil(lab, 'Aisha Rahman', { init: slowCam }); await ask(lab, a.P); await alertOf(T, 'Aisha').locator('button', { hasText: 'Join' }).click(); await lab.until(a.P, () => TutorConsult.state().student.connection === 'connected', null, 20000);
  await a.P.evaluate(() => openBuddy('live')); await lab.wait(300); await a.P.locator('#liveStart, #liveStartBtn, button:has-text("Start live tutoring")').first().click(); await lab.wait(5000); await lab.shot(a.P, 'live-in-a-consult');
  lab.ok('the live tutor does not listen in on a talk with the teacher', !(await a.P.evaluate(() => liveActive() && TutorConsult.state().student.status === 'live')), await a.P.evaluate(() => [liveActive(), TutorConsult.state().student.status])); lab.note(await said(a.P)); clean(lab, T, a.P);
}
theLiveTutorDuringAConsult.limit = 100000;

/* The pupil's page reloads in the middle of a call (an iPad does that by itself), and they ask again. */
export async function thePupilsPageReloadsMidCall(lab) {
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop' }); await spy(T); const a = await pupil(lab, 'Aisha Rahman'); await ask(lab, a.P); await alertOf(T, 'Aisha').locator('button', { hasText: 'Join' }).click(); await lab.until(a.P, () => TutorConsult.state().student.connection === 'connected', null, 20000);
  await a.P.reload(); await lab.again(a.P, a.kid); await lab.openWs(a.P, a.id); const t0 = Date.now(); await lab.wait(1500); lab.note('the pupil’s button now says', await lab.text(a.P, '#consultBtn'), '| consult', (await cons(lab)).map(c => c.status), '| teacher reads', await lab.text(T, '.cRoomStatus')); await ask(lab, a.P); await lab.wait(3000); await lab.shot(T, 'asked-again-behind-the-old-room'); await lab.shot(a.P, 'asked-again');
  const seen = () => T.evaluate(() => { const b = [...document.querySelectorAll('.consultAlert button')].find(x => x.textContent === 'Join'); if (!b) return false; const r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; });
  let ok = false; while (Date.now() - t0 < 20000 && !(ok = await seen())) await lab.wait(500); lab.ok('the teacher can see her second call within 20 seconds', ok, { waiting: await T.evaluate(() => document.querySelectorAll('.consultAlert').length), room: await lab.text(T, '.cRoomStatus') });
  while (Date.now() - t0 < 70000 && !/left|lost/.test(await lab.text(T, '.cRoomStatus') || '')) await lab.wait(1000); lab.note('after', Math.round((Date.now() - t0) / 1000), 's the room says', await lab.text(T, '.cRoomStatus'), 'consults', (await cons(lab)).map(c => c.status)); clean(lab, T, a.P);
}
thePupilsPageReloadsMidCall.limit = 140000;
export async function stillWaitingAfterHalfAnHour(lab) {
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop' }), a = await pupil(lab, 'Aisha Rahman'); await ask(lab, a.P); await alertOf(T, 'Aisha').waitFor(); await lab.db.collection('tutorConsults').doc((await cons(lab))[0].id).update({ at: Date.now() - 31 * 60000, seen: Date.now() }); await lab.wait(2500); await lab.shot(a.P, 'half-an-hour'); lab.note('pupil reads', await lab.text(a.P, '#consultPanel'));
  lab.ok('a pupil who is still there and still told to wait still rings', await alertOf(T, 'Aisha').count() === 1); await T.click('#consultLogBtn'); await lab.wait(800); await lab.shot(T, 'half-an-hour-log'); lab.note('log', (await T.locator('.caLogCard').innerText()).slice(0, 300)); clean(lab, T, a.P);
}
