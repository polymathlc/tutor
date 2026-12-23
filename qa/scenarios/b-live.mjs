/* An evening with the live tutor on an iPad: two papers, a lock, a dead line, marking, practice and a whiteboard in one lesson. Made-up. */
import * as K from '../learn-kit.mjs';
import { settled } from '../live-help.mjs';
const micSpy = () => { window.__mics = []; const md = navigator.mediaDevices, real = md.getUserMedia.bind(md); md.getUserMedia = async c => { const s = await real(c); window.__mics.push(s); return s; }; };
const hide = (page, on) => page.evaluate(h => { if (h) for (const [k, v] of [['hidden', true], ['visibilityState', 'hidden']]) Object.defineProperty(document, k, { value: v, configurable: true }); else { delete document.hidden; delete document.visibilityState; } document.dispatchEvent(new Event('visibilitychange')); if (!h) window.dispatchEvent(new Event('focus')); }, on);
async function evening(lab, size) {
  const M = K.make('math'), S = K.make('science'); K.brains(lab, M); const kid = await lab.student({ name: 'Aisha Tan', level: 'P5' }); S.level = 'P5'; await K.sheet(lab, kid, M); await K.sheet(lab, kid, S);
  const page = await lab.page({ user: kid, size, init: micSpy }), s = n => K.snap(lab, page, size + '-' + n), said = async (what, r, x) => { lab.note(what, r.out.slice(0, 220), r.given && { pages: r.given.pages, q: r.given.x }); if (x) lab.ok(what + ': about question ' + x.n, r.out.includes('question ' + x.n), r.out); };
  try {
    await K.openCard(lab, page, M.name); const [a, b, c, d] = M.qs; await K.look(lab, page, c); await K.live(lab, page); await s('01on');
    await said('how do I start', await K.speak(lab, page, 'How do I start question three'), c); await K.heardOut(lab, page); await s('02told'); await K.shutBoxes(page); await K.clear(lab, page); lab.ok('she writes under it', await K.write(lab, page, c)); await lab.wait(2500); await s('03wrote');
    await said('is my working right', await K.speak(lab, page, 'Is my working right'), c); await K.heardOut(lab, page);
    // The iPad is locked for a few seconds.
    await hide(page, true); await lab.wait(4000); await hide(page, false); await lab.wait(1500); await s('04unlocked'); await K.shutBoxes(page);
    await K.look(lab, page, d); await said('after the lock', await K.speak(lab, page, 'What do I do for question four'), d); await K.heardOut(lab, page); await K.shutBoxes(page); await K.write(lab, page, d);
    // The wifi goes for five seconds while she is asking.
    lab.offlineFns.add('*'); await page.context().setOffline(true); await lab.voice.ask(' and then what do I do'); await lab.wait(5000); await s('05nowifi'); await page.context().setOffline(false); lab.offlineFns.clear(); await lab.wait(4000); await s('06wifi');
    const ph = await page.evaluate(() => [liveTutor.phase, liveTutor.message, liveTutor.working]); lab.note('after the wifi', ph); if (ph[0] !== 'live') { await K.live(lab, page); }
    await said('after the wifi', await K.speak(lab, page, 'What do I do for question four'), d); await K.heardOut(lab, page); await K.shutBoxes(page); await K.clear(lab, page);
    for (const x of [a, b, ...M.qs.slice(4)]) if (x.plan[0]) { await K.look(lab, page, x); await K.write(lab, page, x); }
    await K.mark(lab, page); await s('07marking'); const mid = await K.speak(lab, page, 'How many more pages'); lab.note('while marking', mid.out.slice(0, 200)); await K.marked(lab, page); await s('08marked'); await K.checkMarks(lab, page, M, size);
    const w = M.qs.find(x => x.plan[0] === 'wrong'); const r = await K.speak(lab, page, 'Which ones did I get wrong'); lab.note('told of the marks', JSON.stringify(r.given?.d || {}).slice(0, 1500)); await K.heardOut(lab, page);
    // Home with the lesson on, the science paper, the same lesson.
    await K.clear(lab, page); await page.click('#backBtn'); await lab.until(page, () => view !== 'ws'); await lab.wait(1200); await s('09home'); lab.note('home: lesson', await page.evaluate(() => [liveTutor.phase, [...document.querySelectorAll('button')].filter(b => b.checkVisibility() && /lesson|live|end/i.test(b.innerText + b.title)).map(b => b.innerText || b.title)]));
    lab.P = S; await K.openCard(lab, page, S.name); lab.at = S.qs[2]; await K.look(lab, page, S.qs[2]); await lab.wait(1000); await s('10science'); if (await page.evaluate(() => liveTutor.phase) !== 'live') { lab.note('the lesson had ended'); await K.live(lab, page); }
    await said('the other paper', await K.speak(lab, page, 'What does this question want'), S.qs[2]); await K.heardOut(lab, page); await s('11sci'); await K.shutBoxes(page); await K.clear(lab, page);
    // The mistakes, with the tutor still there.
    await page.click('#backBtn'); await lab.until(page, () => view !== 'ws'); await lab.wait(800); await page.click('#quickPracBtn'); await lab.wait(900); await page.locator('#qpFoot .btnPrimary').click(); await lab.wait(900); await s('12practice'); lab.note('in practice', await page.evaluate(() => [liveTutor.phase, liveTutor.message]));
    const pr = await K.speak(lab, page, 'I do not get this one'); lab.note('practice, asked', pr.out.slice(0, 200), JSON.stringify(pr.given?.d || {}).slice(0, 500)); await s('13practice-said'); if (await page.locator('#pracX').isVisible()) await page.click('#pracX'); await lab.wait(500); const dn = page.locator('#pracFoot button', { hasText: 'Done' }); if (await dn.isVisible()) await dn.click();
    await lab.wait(400); await s('14after'); lab.note('ends', await page.evaluate(() => { const b = document.getElementById('liveStartBtn'); return [liveTutor.phase, b && b.checkVisibility(), b && b.innerText]; }));
    if (await page.evaluate(() => liveTutor.phase) === 'live') { const e = page.locator('button:visible', { hasText: /^(End|End lesson|End the lesson|Stop)/ }).first(); if (await e.count()) await e.click(); else { lab.note('no End in sight on', await page.evaluate(() => view)); await K.openCard(lab, page, S.name); await K.tab(lab, page, 'live'); await s('15end'); await page.locator('#liveStartBtn, #liveEndBtn').locator('visible=true').first().click(); } }
    await lab.wait(1500); await settled(lab, 'after End', page); await s('16ended'); await K.report(lab, page, size);
  } finally { lab.hush(); }
}
export const eveningIpad = lab => evening(lab, 'ipad'); eveningIpad.limit = 260000;
export const eveningPhone = lab => evening(lab, 'phone'); eveningPhone.limit = 260000;
