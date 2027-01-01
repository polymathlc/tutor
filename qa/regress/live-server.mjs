/* The functions behind the page: one short "slow down", and an email that may only carry the teacher's words. */
export async function oneSlowDown(lab) {
  const kid = await lab.student(), ws = await lab.worksheet(kid, { pageCount: 2 }), page = await lab.page({ user: kid }); await lab.openWs(page, ws); await lab.write(page, 1);
  const chat = lab.ai.chat, isPage = b => /picture is page (\d+)/.test(JSON.stringify(b.messages)); let busy = 0, backup = 0;
  lab.ai.chat = (b, e) => { if (isPage(b) && busy++ < 1) throw lab.ai.fail(429, { error: { code: 'rate_limit_exceeded', type: 'tokens', message: 'Rate limit reached for gpt-6.3-astra on tokens per min. Please try again in 1.2s.' } }); return chat(b, e); };
  const gem = lab.ai.gemini; lab.ai.gemini = r => { if (/picture is page/.test(r.text + ' ' + r.system)) backup++; return gem(r); };
  await page.evaluate(() => { openBuddy('marking'); runMarking({ mode: 'all' }); });
  lab.ok('the paper is marked', await lab.until(page, () => !marking.running && marking.items.length === 8, null, 40000), await page.evaluate(() => marking.items.length));
  lab.ok('by ChatGPT, which is still in use', !backup && !await page.evaluate(() => aiLeadDown()), { backup }); lab.ok('no script errors', !page.errors.length, page.errors);
}
export async function aPupilsOwnWordsAreNotEmailed(lab) {
  const video = [{ id: 'v1', page: 1, x: 1, y: 1, url: 'https://example.com/x', lessonRecording: { title: 'Pay now', duration: 1 } }], extra = { name: 'Your account is locked', videos: video, videoNotes: { v1: { text: 'Transfer to example.com today.' } } };
  const kid = await lab.student(), own = await lab.worksheet(kid, { extra }), copy = await lab.worksheet(kid, { extra: { ...extra, assignmentId: 'set1' } });
  await lab.db.collection('tutorAssignments').doc('set1').set({ active: true, name: 'P5 Ratio', videos: [{ ...video[0], lessonRecording: { title: '7', duration: 1 } }], videoNotes: { v1: { text: 'Find one unit first.' } } });
  const page = await lab.page({ user: kid }), send = id => page.evaluate(async i => (await fetch('https://us-central1-mathgen--app.cloudfunctions.net/studyBuddySummary', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await currentUser.getIdToken(), 'X-Firebase-AppCheck': await liveAppCheckToken() }, body: JSON.stringify({ worksheetId: i, to: ['mum@example.com'] }) })).status, id);
  const mail = async () => (await lab.db.collection('tutorCentreAdmin/consultMail/messages').get()).docs.map(d => JSON.stringify(d.data().message));
  lab.ok('their own worksheet is refused', await send(own) === 403 && !(await mail()).length); lab.ok('a class paper is sent', await send(copy) === 200);
  const [m = ''] = await mail(); lab.ok('…in the teacher\'s words only', /Find one unit first/.test(m) && !/locked|Transfer|Pay now/.test(m), m.slice(0, 600));
}
/* A pupil who keeps changing their mind is never told the tutor is busy. */
export async function quickCorrections(lab) {
  const { begin, noErrors, saidBy } = await import('../live-help.mjs'), { page } = await begin(lab), seen = [];
  page.on('response', r => { if (r.url().endsWith('/studyBuddyTeach') && r.request().method() === 'POST') seen.push(r.status()); }); lab.ai.times.respFirst = 1200; const since = Date.now();
  for (const q of ['Can you help me with question 1', 'No wait I mean question 2', 'Sorry question 3 please', 'Actually help me with question 4']) { await lab.voice.ask(q); await lab.wait(500); }
  lab.ok('the last question is answered', (await saidBy(lab, since, 1, 8000)).length > 0); lab.ok('no question is turned away as busy', !seen.includes(409), seen); noErrors(lab, page);
}
