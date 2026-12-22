import { teacherPage, pupilPage, paper, doc, cardBtn, cardText, toastText, toasts, setPaper, reload, clean } from '../teach.mjs';
const mails = async lab => (await lab.db.collection('tutorCentreAdmin').doc('consultMail').collection('messages').get()).docs.map(d => ({ id: d.id, ...d.data() }));
const consults = async lab => (await lab.db.collection('tutorConsults').get()).docs.map(d => ({ id: d.id, ...d.data() }));
const pb = (p, t) => p.locator('#consultPanel button', { hasText: t }).first();
async function start(lab, kidO = {}, pageO = {}) { const T = await teacherPage(lab); const kid = await lab.student({ name: 'Caius Tan', ...kidO }); await paper(lab, 'Beads paper'); await reload(lab, T); await setPaper(T, 'Beads paper'); await lab.until(T, () => window.__toasts.some(t => /Set at/.test(t))); const P = await pupilPage(lab, kid, pageO); await cardBtn(P, 'Beads paper', 'Start it'); await lab.wsReady(P); await lab.write(P, 1); return { T, P, kid }; }

export async function callWriteEndAndAskAgain(lab) {
  const { T, P } = await start(lab);
  await P.click('#consultBtn'); await lab.wait(300); await lab.shot(P, 'consult-ask'); await pb(P, 'Ask for help').dblclick(); await lab.wait(2500); await lab.shot(P, 'consult-waiting');
  lab.ok('one consult', (await consults(lab)).length === 1); const m = await mails(lab); lab.ok('one email, to the teacher', m.length === 1 && m[0].to.join() === 'chungzhikai@gmail.com', m.map(x => [x.id, x.to])); lab.note(m[0]?.message.text);
  await T.locator('.consultAlert').first().waitFor({ timeout: 8000 }).catch(() => {}); await lab.shot(T, 'consult-popup'); await T.locator('.consultAlert button', { hasText: 'Join' }).dblclick(); 
  lab.ok('the room opens', await lab.until(T, () => !!document.getElementById('consultRoom'), null, 10000));
  lab.ok('the call connects', await lab.until(P, () => { const v = document.querySelector('#consultPanel video'); return v && v.videoWidth > 0; }, null, 20000)); await lab.wait(2500);
  await lab.shot(T, 'consult-room'); await lab.shot(P, 'consult-live'); lab.note('panel', await lab.text(P, '#consultPanel'), 'room', (await lab.text(T, '#consultRoom') || '').replace(/\s+/g, ' '));
  const st = await T.evaluate(() => { const c = [...document.querySelectorAll('#consultRoom canvas, #consultRoom svg, #consultRoom video')].map(n => { const r = n.getBoundingClientRect(); return [n.tagName, String(n.className.baseVal ?? n.className), r.x, r.y, r.width, r.height]; }); return c; }); lab.note('stage', st);
  const ink = st.filter(x => /ink/i.test(x[1])).at(-1) || st.sort((a, b) => b[4] * b[5] - a[4] * a[5])[0];
  await T.mouse.move(ink[2] + ink[4] * .3, ink[3] + ink[5] * .4); await T.mouse.down(); await T.mouse.move(ink[2] + ink[4] * .6, ink[3] + ink[5] * .45, { steps: 10 }); await T.mouse.up(); await lab.wait(1500);
  lab.ok('the teacher\'s line is on the pupil\'s page', await P.evaluate(() => document.querySelectorAll('svg.consultInk path').length) === 1, await P.evaluate(() => document.querySelectorAll('svg.consultInk path').length)); lab.ok('…and not in their answers', await P.evaluate(() => annotations.length) === 1); await lab.shot(P, 'consult-ink');
  await T.locator('#consultRoom button', { hasText: 'End' }).first().click(); await lab.wait(2000); await lab.shot(P, 'consult-ended'); lab.note('after end', await lab.text(P, '#consultPanel'), 'button', await lab.text(P, '#consultBtn'));
  await pb(P, 'Keep it').click(); await lab.wait(300); await P.click('#consultBtn'); await lab.wait(600); await lab.shot(P, 'consult-again');
  lab.ok('Consult can be asked for again', !!(await lab.text(P, '#consultPanel')), await P.evaluate(() => { const n = document.getElementById('consultPanel'); return n && { hidden: n.hidden, text: n.textContent.slice(0, 80) }; }));
  lab.note('page stayed interactive', await P.evaluate(() => document.body.className)); clean(lab, T, P);
}
callWriteEndAndAskAgain.limit = 150000;

export async function typingAQuestion(lab) {
  const { T, P, kid } = await start(lab, {}, { size: 'ipad' });
  await P.click('#consultBtn'); await pb(P, 'Ask for help').click(); await lab.wait(1500); await pb(P, 'Leave a question').click(); await lab.wait(300); await lab.shot(P, 'q-pick');
  const r = await P.evaluate(() => { const b = pages[0].wrap.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; }); await P.mouse.move(r[0] + 60, Math.max(r[1], 160) + 60); await P.mouse.down(); await P.mouse.move(r[0] + 300, Math.max(r[1], 160) + 200, { steps: 6 }); await P.mouse.up(); await lab.wait(500);
  lab.ok('no ink from the pick', await P.evaluate(() => annotations.length) === 1); await P.evaluate(() => { window.__blur = 0; document.addEventListener('focusout', e => { if (e.target.classList?.contains('consultQText')) window.__blur++; }, true); window.__made = 0; new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => { if (n.classList?.contains('consultQText')) window.__made++; }))).observe(document.getElementById('consultPanel'), { childList: true, subtree: true }); });
  await P.click('#consultPanel textarea'); let sent = ''; const words = 'Why do we divide by three here and not multiply by three because I thought equal groups means times 为什么'.split(' ');
  for (const w of words) { await P.keyboard.type(w + ' ', { delay: 20 }); sent += w + ' '; await lab.wait(1400); }
  const got = await P.evaluate(() => { const t = document.querySelector('#consultPanel textarea'); return { value: t && t.value, focused: document.activeElement === t, made: window.__made, blur: window.__blur }; });
  lab.ok('every word typed is in the box', got.value?.trim() === sent.trim(), got); lab.ok('the box keeps the keyboard while they type', got.made === 0 && got.focused, got); await lab.shot(P, 'q-typed');
  await P.fill('#consultPanel textarea', 'Why do we divide by three here?'); await pb(P, 'Send to').dblclick(); await lab.wait(2500); lab.note('sent', await toastText(P)); const m = await mails(lab); lab.note('mails', m.map(x => [x.id, x.message.subject]));
  await T.locator('.consultAlertQ').waitFor({ timeout: 8000 }).catch(() => {}); await lab.shot(T, 'q-popup'); await T.locator('.consultAlertQ button', { hasText: 'Answer' }).click(); await T.locator('.caCard').waitFor({ timeout: 8000 }); await lab.wait(500);
  await T.locator('.caCamBtn').click(); await lab.wait(1200); await T.locator('.caRec').click(); await lab.wait(1200); const c = await T.evaluate(() => { const n = [...document.querySelectorAll('.caBack canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0].getBoundingClientRect(); return [n.x, n.y, n.width, n.height]; }); await T.mouse.move(c[0] + 50, c[1] + 80); await T.mouse.down(); await T.mouse.move(c[0] + 180, c[1] + 120, { steps: 8 }); await T.mouse.up(); await lab.wait(2500); await lab.shot(T, 'q-recording'); await T.locator('.caRec').click(); await T.locator('.caReview').waitFor({ state: 'visible', timeout: 10000 }).catch(() => {}); await lab.wait(800); await lab.shot(T, 'q-review');
  await T.locator('.caSend').dblclick(); await lab.wait(4000); lab.note('teacher told', await toastText(T)); const cs = await consults(lab); lab.ok('answered', cs[0].status === 'answered', cs[0]); await lab.wait(800); await lab.shot(P, 'q-reply-card'); lab.note('pupil', await P.evaluate(() => [...document.querySelectorAll('[class*=consultRepl]')].map(n => n.innerText).slice(0, 2)));
  await P.locator('button', { hasText: 'Watch' }).last().click(); await lab.wait(3500); lab.ok('the answer plays for the pupil', await P.evaluate(() => [...document.querySelectorAll('video')].some(v => v.currentSrc && v.videoWidth > 0 && v.currentTime > 0)), await P.evaluate(() => [...document.querySelectorAll('video')].map(v => [v.className, v.currentSrc.slice(0, 80), v.videoWidth, v.currentTime, v.error && v.error.message]))); await lab.shot(P, 'q-watching');
  const other = await lab.student({ name: 'Mei' }), O = await pupilPage(lab, other); await O.click('#consultLogBtn'); await lab.wait(800); lab.note('another pupil\'s answers', await O.evaluate(() => (document.querySelector('.caBack,[class*=caLib],[class*=caLog]') || document.body).innerText.slice(0, 200))); lab.ok('a second pupil sees no answers', !(await O.evaluate(() => /divide by three/.test(document.body.innerText)))); await lab.shot(O, 'q-other');
  await T.click('#consultLogBtn'); await lab.wait(1000); await lab.shot(T, 'consult-log'); clean(lab, T, P, O);
}
typingAQuestion.limit = 200000;

export async function changedMindAndDrops(lab) {
  // the permission prompt sits there; the pupil presses Not now
  const { T, P } = await start(lab, {}, { init: () => { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async c => { if (window.__slowMic) await new Promise(r => setTimeout(r, 3000)); return g(c); }; } });
  await P.evaluate(() => { window.__slowMic = true; }); await P.click('#consultBtn'); await pb(P, 'Ask for help').click(); await lab.wait(700); await lab.shot(P, 'mic-prompt-up'); lab.note('while the prompt is up', await lab.text(P, '#consultPanel')); await pb(P, 'Not now').click(); await lab.wait(4500);
  const c1 = await consults(lab); lab.ok('Not now means not now: nobody was called', !c1.some(c => c.status === 'waiting') && !(await mails(lab)).length, [c1.map(c => c.status), (await mails(lab)).length, await lab.text(P, '#consultPanel')]);
  await P.evaluate(() => { window.__slowMic = false; }); if (await pb(P, 'Cancel').isVisible().catch(() => false)) await pb(P, 'Cancel').click(); await lab.wait(800);
  await P.click('#consultBtn'); await pb(P, 'Ask for help').click(); await lab.wait(2000); lab.note('second ask', await lab.text(P, '#consultPanel'));
  await T.locator('.consultAlert button', { hasText: 'Join' }).first().click(); await lab.until(P, () => { const v = document.querySelector('#consultPanel video'); return v && v.videoWidth > 0; }, null, 15000);
  lab.ok('the pupil\'s microphone is released', await P.evaluate(() => !document.getElementById('consultPanel'))); clean(lab, T, P);
}
changedMindAndDrops.limit = 120000;

export async function teacherReloadsMidCall(lab) {
  const { T, P } = await start(lab);
  await P.click('#consultBtn'); await pb(P, 'Ask for help').click();
  await T.locator('.consultAlert button', { hasText: 'Join' }).first().click(); await lab.until(P, () => { const v = document.querySelector('#consultPanel video'); return v && v.videoWidth > 0; }, null, 15000);
  // the pupil goes back to the shelf in the middle of the call, then the teacher's tab reloads
  await P.click('#backBtn'); await lab.wait(2500); await lab.shot(P, 'call-on-home'); await lab.shot(T, 'room-pupil-on-home'); lab.note('room head', (await lab.text(T, '#consultRoom') || '').replace(/\s+/g, ' ').slice(0, 300));
  await cardBtn(P, 'Beads paper', 'Open'); await lab.wsReady(P); await lab.wait(1500);
  await T.reload({ waitUntil: 'load' }); await lab.until(T, () => currentUser, null, 15000); await lab.wait(3500); lab.note('pupil panel after the teacher\'s tab reloads', await lab.text(P, '#consultPanel')); const t0 = Date.now(); const quick = await T.locator('.consultAlert button', { hasText: 'Join' }).first().waitFor({ timeout: 10000 }).then(() => true, () => false); lab.note('pupil panel', await lab.text(P, '#consultPanel'), 'consult', (await consults(lab)).map(c => [c.status, !!c.teacherLeft])); lab.ok('the teacher can join again within 10 s of a reload', quick); if (!quick) { await T.locator('.consultAlert button', { hasText: 'Join' }).first().waitFor({ timeout: 100000 }).catch(() => {}); lab.note('pop-up came after s', Math.round((Date.now() - t0) / 1000), await lab.text(T, '.consultAlert')); } await T.locator('.consultAlert button', { hasText: 'Join' }).first().click(); lab.ok('the call comes back', await lab.until(P, () => { const v = document.querySelector('#consultPanel video'); return v && v.videoWidth > 0; }, null, 20000), await lab.text(P, '#consultPanel'));
  clean(lab, T, P);
}
teacherReloadsMidCall.limit = 200000;

export async function pupilSignsOutMidCall(lab) {
  const { T, P } = await start(lab);
  await P.click('#consultBtn'); await pb(P, 'Ask for help').click();
  await T.locator('.consultAlert button', { hasText: 'Join' }).first().click(); await lab.until(P, () => { const v = document.querySelector('#consultPanel video'); return v && v.videoWidth > 0; }, null, 15000);
  // the pupil signs out mid-call
  await P.click('#signOutBtn'); await lab.wait(3500); const left = await consults(lab); lab.note('after the pupil signs out', left.map(c => [c.status, c.endedBy])); lab.note('teacher', (await lab.text(T, '#consultRoom') || 'room closed').slice(0, 200)); lab.ok('signing out ends the call for the teacher', !(await T.evaluate(() => !!document.getElementById('consultRoom'))), left.map(c => c.status)); await lab.shot(T, 'pupil-signed-out');
  lab.ok('the pupil\'s microphone is released', await P.evaluate(() => !document.getElementById('consultPanel'))); clean(lab, T, P);
}
pupilSignsOutMidCall.limit = 120000;
