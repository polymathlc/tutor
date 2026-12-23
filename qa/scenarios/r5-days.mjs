/* One ordinary evening at a time. qa/r5-weeks.mjs */
import * as K from '../r5-weeks.mjs';
import { settle, readPaper } from '../r4-life.mjs';
import { press, ended } from '../help-marking.mjs';
const FAM = { students: [{ name: 'Mei Tan', level: 'P6', subject: 'both' }, { name: 'Jun Tan', level: 'P4', subject: 'both' }] };
const people = (...Ds) => Ds.forEach(D => { D.A = K.ledger(); D.skill = 1; D.n = 1; });
const paper = async (lab, D, name, level, seed, o = {}) => K.paperOf({ name, subject: 'science', level, seed, shape: 0, los: await K.los(D.page, 'science', level, 6), ...o });
const clean = p => p.errors.filter(m => !/access control checks|ResizeObserver loop/.test(m));
/* A sister has her mistake book open on the laptop; her brother marks a paper on the iPad; she gets one right. Then Mr Chung looks. */
export async function bothAtHomeOnTwoDevices(lab) {
  const W = K.setup(lab, { mark: 800 }), fam = await lab.student(FAM), mei = await K.device(lab, fam, 'Mei Tan', { size: 'laptop' }), jun = await K.device(lab, fam, 'Jun Tan', { engine: 'webkit', size: 'ipad' }); people(mei, jun);
  await K.visit(lab, mei, 0); const a = await paper(lab, mei, 'P6 Science Weekly', 'P6', 61), sa = K.stateOf(a, [0.5, 0.1, 0.4]); await K.open(lab, mei, a, sa, true); await K.mark(lab, mei, a, sa); await lab.until(mei.page, () => mistakes.every(m => !m.clean || m.clean.state === 'done'), null, 30000); await lab.wait(1500);
  await K.checkCopy(lab, 'one child so far', fam, [mei]); await K.book(lab, mei);
  await K.visit(lab, jun, 0); const b = await paper(lab, jun, 'P4 Science Weekly', 'P4', 41), sb = K.stateOf(b, [0.4, 0.1, 0.5]); await K.open(lab, jun, b, sb, true); await K.mark(lab, jun, b, sb); await lab.until(jun.page, () => mistakes.every(m => !m.clean || m.clean.state === 'done'), null, 30000); await lab.wait(1500);
  await K.checkCopy(lab, 'he has marked his', fam, [mei, jun]);
  await mei.page.locator('#mistList .mistCard button', { hasText: /Sorted|Got it|Tick|✓/ }).first().waitFor({ timeout: 4000 }).catch(() => {}); await mei.page.locator('[data-lot] button', { hasText: /Practise/ }).first().click(); await lab.until(mei.page, () => !!prac); await K.drill(lab, mei, 'practice'); await lab.wait(2500);
  await K.checkCopy(lab, 'she has practised hers', fam, [mei, jun]); await K.checkUse(lab, 'the evening', fam, [mei, jun], 1);
  await lab.teacher(); const T = await lab.page({ user: lab.TEACHER, size: 'laptop' }); await T.click('#peopleBtn'); await T.locator('.peopleRow', { hasText: 'Jun Tan' }).click(); await lab.until(T, () => document.querySelector('#personModal.open .mmRow')); const seen = await T.evaluate(() => [document.querySelector('.mmSec').innerText, [...document.querySelectorAll('.mmWho')].filter(n => n.innerText === 'Jun Tan').length]); lab.ok('on the teacher’s screen: ' + Object.keys(jun.A.book).length + ' of Jun’s', seen[1] === Object.keys(jun.A.book).length, seen); await T.evaluate(() => document.querySelector('.mmSec').scrollIntoView()); await lab.shot(T, 'teacher-family');
  // He only looks at his book the next time: does it put itself right?
  await K.visit(lab, jun, 0); await K.book(lab, jun); await lab.wait(3000); await K.checkCopy(lab, 'after his next visit', fam, [mei, jun]); lab.ok('no script errors', !clean(mei.page).length && !clean(jun.page).length && !T.errors.length, [clean(mei.page), clean(jun.page), T.errors]);
}
bothAtHomeOnTwoDevices.limit = 200000;
/* The iPad was left open last night. Today the laptop is used first, then the iPad again. */
export async function theIPadWasLeftOpen(lab) {
  K.setup(lab, { mark: 500 }); const kid = await lab.student({ name: 'Priya Nair', level: 'P5' }), pad = await K.device(lab, kid, 'Priya Nair', { size: 'ipad' }), lap = await K.device(lab, kid, 'Priya Nair', { size: 'laptop' }); people(pad, lap); const since = Date.now();
  await K.visit(lab, pad, 1); const a = await paper(lab, pad, 'P5 Science Weekly', 'P5', 51), sa = K.stateOf(a, [0.3, 0.1, 0.6]); await K.open(lab, pad, a, sa, true); await K.mark(lab, pad, a, sa); await lab.wait(3500); await K.dayOver(lab, kid, 1, since);
  const use = async () => { const d = (await lab.db.collection('studentProfiles').doc(kid.uid).get()).data(); return { days: d.tutorUsage.activeDays, last: d.tutorUsage.lastDay, feed: (d.tutorRecent || []).map(r => r.k + ' ' + r.d) }; }; lab.note('last night', await use());
  await K.visit(lab, lap, 0); const b = await paper(lab, lap, 'P5 Science Quiz', 'P5', 52), sb = K.stateOf(b, [0.8, 0.1, 0.1]); lap.A = pad.A; await K.open(lab, lap, b, sb, true); await K.mark(lab, lap, b, sb); await lab.wait(3500); const x = await use(); lab.note('the laptop, today', x); lab.ok('two days', x.days === 2, x.days);
  await pad.page.evaluate(() => { window.__off = 0; document.dispatchEvent(new Event('visibilitychange')); }); await lab.wait(1500); await K.book(lab, pad); await pad.page.click('#mistBackBtn'); await pad.page.click('#progressBtn'); await lab.wait(1000); await pad.page.click('#progClose'); await pad.page.evaluate(() => usageFlush()); await lab.wait(1500); const y = await use(); lab.note('and the iPad again', y); lab.ok('still two days', y.days === 2, y.days); lab.ok('what the laptop did is still in the list', y.feed.some(f => f === 'mark P5 Science Quiz'), y.feed);
}
theIPadWasLeftOpen.limit = 120000;
/* One mishap each while a paper is being marked, then on with it. */
const mishap = (kinds, ms = 5000) => { const f = async lab => {
  const W = K.setup(lab, { mark: 4000 });
  await Promise.all(kinds.map(async ([kind, who, o], i) => {
    const kid = await lab.student({ name: who, level: 'P5' }), D = await K.device(lab, kid, who, o), tag = kind + (o.engine ? ' (Safari)' : ''); people(D); let page = await K.visit(lab, D, 0); const P = await paper(lab, D, 'P5 Science ' + who.split(' ')[0], 'P5', 70 + i, { shape: 1 }), st = K.stateOf(P, [0.6, 0.1, 0.25]); await K.open(lab, D, P, st, true); if (kind === 'wifi') W.now[who].gem = true; await page.evaluate(() => openBuddy('marking')); await press(page); await lab.until(page, () => marking.running); await lab.wait(1500);
    if (kind === 'wifi') { await D.context.setOffline(true); await lab.wait(ms); await lab.shot(page, tag + '-out'); await D.context.setOffline(false); }
    if (kind === 'lock') { const c = await D.context.newCDPSession(page); await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__vis || 'visible' }); window.__vis = 'hidden'; document.dispatchEvent(new Event('visibilitychange')); }); await c.send('Page.setWebLifecycleState', { state: 'frozen' }); await lab.wait(8000); await c.send('Page.setWebLifecycleState', { state: 'active' }); await page.evaluate(() => { window.__vis = 'visible'; document.dispatchEvent(new Event('visibilitychange')); }); }
    if (kind === 'reload') { await page.reload(); await lab.signIn(page); await K.open(lab, D, P, st); await page.evaluate(() => openBuddy('marking')); }
    await settle(lab, page); await lab.wait(1500);
    for (let k = 0; k < 3; k++) {
      const s = await page.evaluate(() => ({ n: marking.items.length, unread: (marking.unread || []).map(x => x.page || x), at: !!marking.runAt, foot: document.getElementById('buddyFoot').innerText.replace(/\s+/g, ' '), body: document.getElementById('buddyBody')?.innerText.replace(/\s+/g, ' ').slice(0, 260) })); lab.note(tag, 'then', s); await lab.shot(page, tag + '-then' + k); if (s.at && !s.unread.length) break;
      await press(page); const c = page.locator('.markChoiceBtn:has-text("Mark remaining")'); if (await c.waitFor({ timeout: 1200 }).then(() => true, () => false)) await c.click(); await lab.until(page, () => marking.running, null, 4000); await settle(lab, page);
    }
    K.tally(lab, tag, D, P, st, await readPaper(page)); await K.checkMine(lab, tag, D); await lab.wait(1500); await K.checkCopy(lab, tag, kid, [D]); await K.checkUse(lab, tag, kid, [D]); await K.checkHome(lab, tag, page, { totals: D.A.totals, scores: D.A.scores, book: D.A.book }); lab.ok(tag + ': no script errors', !clean(page).length, clean(page));
  })); lab.note('the backups were asked', W.by);
}; f.limit = 200000; return f; };
export const wifiDropsWhileMarking = mishap([['wifi', 'Hana Yeo', {}]]);
export const wifiDropsWhileMarkingSafari = mishap([['wifi', 'Ravi Kumar', { engine: 'webkit' }]]);
export const wifiGoneForHalfAMinute = mishap([['wifi', 'Hana Yeo', {}]], 30000);
export const reloadedOrLocked = mishap([['reload', 'Emma Koh', { engine: 'webkit' }], ['lock', 'Ben Ong', { size: 'ipad' }]]);
/* One iPad for two: she sees her marks and hands it over at once; he marks his, and hands it back. */
export async function handedOverAtOnce(lab) {
  K.setup(lab, { mark: 2500 }); const fam = await lab.student(FAM), D = await K.device(lab, fam, 'Mei Tan', { engine: 'webkit', size: 'ipadWide' }); await K.visit(lab, D, 0); const page = D.page, mei = { ...D }, jun = { ...D, who: 'Jun Tan' }; people(mei, jun);
  const a = await paper(lab, D, 'P6 Science Paper', 'P6', 81), sa = K.stateOf(a, [0.5, 0.1, 0.4]), b = await paper(lab, D, 'P4 Science Paper', 'P4', 82), sb = K.stateOf(b, [0.5, 0.1, 0.4]); D.now = 'Mei Tan'; await K.open(lab, mei, a, sa, true); await page.evaluate(() => openBuddy('marking')); await press(page); await lab.until(page, () => marking.running); await lab.until(page, () => !marking.running, null, 30000);
  await page.click('#backBtn'); await lab.until(page, () => view === 'home', null, 15000); await K.asChild(lab, page, 'Jun Tan'); D.now = 'Jun Tan'; await K.open(lab, jun, b, sb, true); lab.note('handed over after her marks showed'); await K.mark(lab, jun, b, sb);
  await page.click('#backBtn'); await lab.until(page, () => view === 'home', null, 15000); await K.asChild(lab, page, 'Mei Tan'); D.now = 'Mei Tan'; await K.open(lab, mei, a, sa); await page.evaluate(() => openBuddy('marking')); K.tally(lab, 'hers, when it is back', mei, a, sa, await readPaper(page)); await K.checkMine(lab, 'Mei', mei); await K.checkMine(lab, 'Jun', jun); await lab.wait(2500); await K.checkCopy(lab, 'both', fam, [mei, jun]); await K.checkUse(lab, 'both', fam, [mei, jun], 1);
  await K.checkHome(lab, 'Mei', page, { totals: mei.A.totals, scores: mei.A.scores, book: mei.A.book }); await page.evaluate(() => showView('home')); await K.asChild(lab, page, 'Jun Tan'); await K.checkHome(lab, 'Jun', page, { totals: jun.A.totals, scores: jun.A.scores, book: jun.A.book }); lab.ok('no script errors', !clean(page).length, clean(page));
}
handedOverAtOnce.limit = 150000;
