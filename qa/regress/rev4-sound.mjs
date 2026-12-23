/* The fourth round, read once more: the PSLE sheet in two windows, the card that waits for the teacher, and the microphone. */
import { keyboardInit, keyboard, at } from '../look-kit.mjs';
import { answered } from '../mixed-help.mjs';
import { clean, ask, pb, pupil, slowCam, lit, consults } from '../class-help.mjs';
const W = 'AbCdEfGhIjKlMnOpQrStUv', AT = '/psle.html#s=ABCD-1234.' + 'k'.repeat(43) + '&w=' + W;
const both = (...fs) => new Function('(' + fs.map(f => f.toString()).join(')();(') + ')();');
const sheet = async (lab, o = {}) => { const pdf = (await lab.pdf(2)).toString('base64'); lab.fn.pslePortal = async () => ({ json: { ok: true, sheet: { title: 'PSLE Science 2024 Paper 2', keyPages: [] }, pdf } }); const page = await lab.page({ size: 'ipad', signIn: false, path: AT, ...o }); await lab.until(page, () => !document.getElementById('workspace').hidden && document.getElementById('pdfCanvas').width > 100 && !document.getElementById('next').disabled, null, 15000); return page; };
const line = async (page, y, x = 60) => { await page.evaluate(() => document.getElementById('paper').scrollIntoView({ block: 'start' })); const b = await page.locator('#inkCanvas').boundingBox(); await page.mouse.move(b.x + x, b.y + y); await page.mouse.down(); await page.mouse.move(b.x + x + 160, b.y + y + 8, { steps: 4 }); await page.mouse.up(); };
const kept = page => page.evaluate(w => ({ lines: (JSON.parse(localStorage.getItem('psle-buddy:ink:' + w) || '{}')[1] || []).length, work: JSON.parse(localStorage.getItem('psle-buddy:work:' + w) || '{}')[1] || '' }), W);
/* An iPad puts a tab nobody looks at to sleep: it hears nothing, and comes back to a sheet saved many times since. */
export async function aTabThatSlept(lab) {
  const a = await sheet(lab, { init: () => window.addEventListener('storage', e => { if (window.__asleep) e.stopImmediatePropagation(); }, true) }); await line(a, 200); await line(a, 260); await a.fill('#working', 'first try'); await lab.wait(700);
  const b = await sheet(lab, { context: a.context() }); lab.ok('(both have it)', await b.inputValue('#working') === 'first try'); await a.evaluate(() => { window.__asleep = true; });
  await b.click('.tool[data-tool="eraser"]'); const r = await b.locator('#inkCanvas').boundingBox(); await b.mouse.click(r.x + 100, r.y + 202); await lab.wait(600); await b.click('.tool[data-tool="pen"]');
  for (let i = 0; i < 13; i++) { await b.fill('#working', 'the other window, line ' + i); await line(b, 330 + i * 22); await lab.wait(480); }
  const was = await kept(b); lab.ok('(one rubbed out, thirteen written)', was.lines === 14 && was.work === 'the other window, line 12', was);
  await a.evaluate(() => { window.__asleep = false; document.dispatchEvent(new Event('visibilitychange')); }); await lab.wait(300); lab.ok('awake again, it shows the newer working', await a.inputValue('#working') === 'the other window, line 12', await a.inputValue('#working'));
  await line(a, 680); await lab.wait(1200); const now = await kept(a); lab.ok('what was rubbed out stays out, and the new line is added', now.lines === 15, now); lab.ok('the newer working is kept', now.work === 'the other window, line 12', now); lab.ok('and shown in both', await b.inputValue('#working') === 'the other window, line 12'); clean(lab, a, b);
}
/* Both windows are written on at the same moments, over and over, with a line rubbed out in between. */
export async function writtenInBothAtOnce(lab) {
  const a = await sheet(lab), b = await sheet(lab, { context: a.context() }); let want = 0; const saves = p => p.evaluate(() => { const s = Storage.prototype.setItem; window.__saves = 0; Storage.prototype.setItem = function (k, v) { if (/:ink:/.test(k)) window.__saves++; return s.call(this, k, v); }; }); await saves(a); await saves(b);
  for (let i = 0; i < 8; i++) { await Promise.all([line(a, 160 + i * 30), line(b, 160 + i * 30, 320)]); want += 2; if (i % 3 === 2) { await lab.wait(900); await Promise.all([a.click('#undo'), line(b, 450 + i * 20)]); want += 0; } await lab.wait([0, 150, 380, 420][i % 4]); }
  await lab.wait(2000); const [x, y] = [await kept(a), await kept(b)]; lab.ok('nothing is lost and nothing comes back', x.lines === want && y.lines === want, [x, y, want]);
  const n = [await a.evaluate(() => window.__saves), await b.evaluate(() => window.__saves)]; await lab.wait(2500); lab.ok('and they stop saving', (await a.evaluate(() => window.__saves)) === n[0] && (await b.evaluate(() => window.__saves)) === n[1], n); clean(lab, a, b);
}
/* On a phone his answer stands over the waiting card. A press on it moved it from under the finger. */
export async function oneAnswerToWatchWhileWaiting(lab) {
  await lab.teacher(); const { P, kid } = await pupil(lab, 'Caius Tan', { size: 'phone', init: slowCam }); await answered(lab, kid); await P.evaluate(() => closeBuddy()); await ask(lab, P); const b = P.locator('.consultReplies .consultAlertAll'); await b.waitFor(); lab.ok('(the waiting card is open)', !await P.locator('#consultPanel.consultPill').count());
  const r = await b.boundingBox(); await P.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await P.mouse.down(); await lab.wait(80); await P.mouse.up(); lab.ok('the first press opens it', await lab.until(P, () => document.querySelector('.consultReply'), null, 1500)); await lab.shot(P, 'phone-answer-waiting'); clean(lab, P);
}
/* The question typed on an iPad, with the keyboard up and the panel open. */
export async function typingItOnAnIpad(lab) {
  await lab.teacher(); for (const size of ['ipadWide', 'ipad']) {
    const { P } = await pupil(lab, 'Caius Tan', { size, init: both(keyboardInit, slowCam) }); await ask(lab, P); await P.evaluate(() => { closeBuddy(); TutorConsult._internals.startPick(); }); await P.mouse.click(...await at(P, 1, 80, 120)); await P.locator('.consultQText').waitFor(); await P.evaluate(() => openBuddy('chat'));
    await P.click('.consultQText'); await keyboard(P, size === 'ipad' ? 340 : 400); await lab.wait(400); await P.keyboard.type('Why?'); const m = await P.evaluate(() => { const n = document.getElementById('consultPanel'), r = n.getBoundingClientRect(); return { top: Math.round(r.top), high: Math.round(r.height), needs: n.scrollHeight, seen: visualViewport.height, foot: Math.round(r.bottom) }; }); await lab.shot(P, 'kb-' + size);
    lab.ok(size + ': the box and its buttons use the room there is', m.top >= 0 && (m.high >= m.needs - 4 || m.top < 40), m); clean(lab, P);
  }
}
/* A question begun and the iPad put down: two hours later nobody is coming, and nothing listens. */
export async function aQuestionBegunAndLeft(lab) {
  await lab.teacher(); const { P } = await pupil(lab, 'Aisha Rahman', { init: slowCam }); await ask(lab, P); await P.evaluate(() => TutorConsult._internals.startPick()); lab.ok('its microphone is on, and the card says so', await lit(P) === 1 && /microphone is on/.test(await lab.text(P, '#consultPanel'))); await P.evaluate(() => closeBuddy()); await P.mouse.click(...await at(P, 1, 80, 120)); await P.locator('.consultQText').fill('Why do we'); lab.ok('on the form too', /microphone is on/.test(await lab.text(P, '#consultPanel'))); const c = (await consults(lab))[0]; await lab.db.collection('tutorConsults').doc(c.id).update({ createdAt: lab.Timestamp.fromMillis(Date.now() - 3 * 3600000) });
  lab.ok('the microphone goes off', await lab.until(P, () => !window.__streams.some(s => s.getTracks().some(t => t.readyState === 'live')), null, 5000), await lit(P)); lab.ok('and the question is still there to finish', await P.inputValue('.consultQText') === 'Why do we' && !/microphone is on/.test(await lab.text(P, '#consultPanel'))); clean(lab, P);
}
for (const f of [aTabThatSlept, writtenInBothAtOnce, typingItOnAnIpad]) f.limit = 100000;
