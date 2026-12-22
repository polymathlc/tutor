/* 🙋 Consult: asked for, changed minds, dropped calls, and asked for again. Two real pages and a real call. */
const consults = async lab => (await lab.db.collection('tutorConsults').get()).docs.map(d => ({ id: d.id, ...d.data() }));
const mails = async lab => (await lab.db.collection('tutorCentreAdmin').doc('consultMail').collection('messages').get()).size;
const pb = (p, t) => p.locator('#consultPanel button', { hasText: t }).first();
const quiet = (lab, ...pages) => pages.forEach(p => lab.ok('no script errors', !p.errors.length, p.errors));
const onCall = (lab, P) => lab.until(P, () => { const v = document.querySelector('#consultPanel video'); return v && v.videoWidth > 0; }, null, 20000);
const join = async T => { const b = T.locator('.consultAlert button', { hasText: 'Join' }).first(); await b.waitFor({ timeout: 12000 }); await b.click(); };
async function pupil(lab, o = {}) { const kid = await lab.student({ name: 'Caius Tan' }), id = await lab.worksheet(kid, { name: 'Beads paper', pageCount: 1 }), P = await lab.page({ user: kid, ...o }); await lab.openWs(P, id); return { P, kid, id }; }
async function both(lab, o) { await lab.teacher(); const { P, kid, id } = await pupil(lab, o), T = await lab.page({ user: lab.TEACHER, size: 'laptop' }); return { T, P, kid, id }; }
async function call(lab, o) { const x = await both(lab, o); await x.P.click('#consultBtn'); await pb(x.P, 'Ask for help').click(); await join(x.T); lab.ok('the call connects', await onCall(lab, x.P)); return x; }

export async function askingAgainAfterTheTeacherWrote(lab) {
  const { T, P } = await call(lab); const b = await T.locator('#consultRoom .cInk').boundingBox();
  await T.mouse.move(b.x + b.width * .3, b.y + b.height * .4); await T.mouse.down(); await T.mouse.move(b.x + b.width * .6, b.y + b.height * .45, { steps: 8 }); await T.mouse.up();
  lab.ok('the teacher’s writing arrives', await lab.until(P, () => document.querySelectorAll('svg.consultInk path').length === 1)); await T.locator('#consultRoom button', { hasText: 'End' }).first().click(); await pb(P, 'Keep it').click();
  lab.ok('Keep it puts the panel away', await lab.until(P, () => !document.getElementById('consultPanel').checkVisibility())); await P.click('#consultBtn');
  lab.ok('Consult can be asked for again', await pb(P, 'Ask for help').isVisible()); await pb(P, 'Not now').click(); lab.ok('Not now keeps the writing', await P.evaluate(() => document.querySelectorAll('svg.consultInk path').length) === 1 && !await P.locator('#consultPanel').isVisible());
  await P.click('#consultBtn'); await pb(P, 'Ask for help').click(); await join(T); lab.ok('and the second call connects', await onCall(lab, P)); quiet(lab, T, P);
}
askingAgainAfterTheTeacherWrote.limit = 100000;

export async function typingAQuestionIsNotInterrupted(lab) {
  await lab.teacher(); const { P } = await pupil(lab, { size: 'ipad' }); await P.click('#consultBtn'); await pb(P, 'Ask for help').click(); await lab.until(P, () => TutorConsult.state().student.status === 'waiting'); await pb(P, 'Leave a question').click();
  const r = await P.evaluate(() => { const b = pages[0].wrap.getBoundingClientRect(); return [b.x, Math.max(b.y, 160)]; }); await P.mouse.move(r[0] + 60, r[1] + 60); await P.mouse.down(); await P.mouse.move(r[0] + 280, r[1] + 180, { steps: 5 }); await P.mouse.up();
  await P.click('#consultPanel textarea'); const tool = await P.evaluate(() => window.tool), ref = lab.db.collection('tutorConsults').doc((await consults(lab))[0].id); let want = '';
  await P.evaluate(() => { window.__box = document.querySelector('#consultPanel textarea'); });
  for (const w of ['Why ', 'do we ', 'divide ', 'here?']) { await P.keyboard.type(w, { delay: 15 }); want += w; await ref.update({ seen: Date.now() }); if (w === 'divide ') await ref.update({ status: 'later' }); await lab.until(P, v => TutorConsult._internals.S.data.seen >= v, (await ref.get()).data().seen); }
  const got = await P.evaluate(() => { const t = document.querySelector('#consultPanel textarea'); return { value: t.value, same: t === window.__box, focused: document.activeElement === t, tool: window.tool }; });
  lab.ok('every word is there and the box was never rebuilt', got.value === want && got.same && got.focused, got); lab.ok('no letter reached the worksheet’s shortcuts', got.tool === tool, got.tool);
  await pb(P, 'Send to').click(); let c; for (let i = 0; i < 40; i++) { c = (await consults(lab))[0]; if (c.status === 'question') break; await lab.wait(200); } lab.ok('and it is sent', c.status === 'question' && c.question.text === want, c.question); quiet(lab, P);
}

export async function notNowMeansNobodyIsCalled(lab) {
  await lab.teacher(); const { P } = await pupil(lab, { init: () => { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); window.__mics = []; navigator.mediaDevices.getUserMedia = async c => { if (window.__hold) await new Promise(r => { window.__allow = r; }); const s = await g(c); window.__mics.push(s); return s; }; } });
  await P.evaluate(() => { window.__hold = true; }); await P.click('#consultBtn'); await pb(P, 'Ask for help').click(); await lab.until(P, () => window.__allow); await pb(P, 'Not now').click(); await P.evaluate(() => { window.__hold = false; window.__allow(); });
  lab.ok('the microphone allowed afterwards is turned off again', await lab.until(P, () => window.__mics.length === 1 && window.__mics[0].getTracks().every(t => t.readyState === 'ended'))); await lab.wait(600); lab.ok('nobody was called or emailed', !(await consults(lab)).length && !await mails(lab), await consults(lab));
  await P.click('#consultBtn'); await pb(P, 'Ask for help').click(); lab.ok('asking for real still works', await lab.until(P, () => TutorConsult.state().student.status === 'waiting' && TutorConsult.state().student.mic)); quiet(lab, P);
}

export async function theTeachersTabReloadsMidCall(lab) {
  const { T, P } = await call(lab); await T.evaluate(() => { TutorConsult._internals.T.ending = true; });   // its goodbye does not get out, as on a real crash
  await T.reload(); await lab.until(T, () => currentUser); const t0 = Date.now(); await T.locator('.consultAlert button', { hasText: 'Join' }).first().waitFor({ timeout: 20000 }).catch(() => {});
  lab.ok('Join is back within seconds', Date.now() - t0 < 12000, Date.now() - t0); lab.ok('the pupil is told what happened', await lab.until(P, () => /connection dropped/.test(document.getElementById('consultPanel').innerText)), await lab.text(P, '#consultPanel'));
  await join(T); lab.ok('the call comes back', await onCall(lab, P) && await lab.until(P, () => TutorConsult.state().student.connection === 'connected')); quiet(lab, T, P);
}
theTeachersTabReloadsMidCall.limit = 90000;

export async function thePupilLeavesMidCall(lab) {
  const { T, P } = await call(lab); const p = await P.evaluate(async () => { const x = TutorConsult.endStudent('left'), isP = typeof x?.then === 'function'; await x; return [isP, !!document.getElementById('consultPanel'), TutorConsult.state().student.mic]; });
  lab.ok('leaving can be waited for, and nothing of the call stays', p[0] && !p[1] && !p[2], p); lab.ok('the teacher’s room closes', await lab.until(T, () => !document.getElementById('consultRoom'))); lab.ok('the consult is ended', (await consults(lab))[0].status === 'ended', (await consults(lab))[0].status);
  lab.ok('leaving with no consult is quiet', await P.evaluate(() => TutorConsult.endStudent('left').then(() => true))); quiet(lab, T, P);
}
export async function thePupilIsSignedOutElsewhere(lab) {
  const { T, P } = await call(lab); await P.evaluate(() => auth.signOut()); lab.ok('the teacher’s room closes', await lab.until(T, () => !document.getElementById('consultRoom'))); await lab.wait(300);
  const c = (await consults(lab))[0]; lab.ok('ended, by the pupil', c.status === 'ended' && c.endedBy === 'student', c.status); lab.ok('nothing of the call is left on the pupil’s screen', !await P.evaluate(() => !!document.getElementById('consultPanel'))); quiet(lab, T, P);
}
