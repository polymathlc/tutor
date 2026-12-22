import { LONG, box, free, quiet } from '../look-kit.mjs';
const WIDTHS = [[1366, 768], [1180, 820], [1024, 768], [932, 430], [844, 390], [834, 1194], [820, 1180], [768, 1024], [744, 1133], [430, 932], [390, 844], [360, 640]];
const row = () => {
  const h = document.querySelector('#app > header'), W = innerWidth;
  const kids = ['.brandMark', '.brandText', '#whoAmI', '.btn, summary'].flatMap(s => [...h.querySelectorAll(s)]).filter(n => n.checkVisibility() && n.getBoundingClientRect().width > 1).map(n => { const r = n.getBoundingClientRect(); return { s: n.id || String(n.className).split(' ')[0], l: r.left, r: r.right, t: r.top, b: r.bottom, m: (r.top + r.bottom) / 2 }; });
  const bad = []; kids.forEach((a, i) => { if (a.r > W + 1 || a.l < -1) bad.push(a.s + ' off the screen'); kids.slice(i + 1).forEach(b => { if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 4) bad.push(a.s + ' over ' + b.s); }); });
  const mid = kids.filter(k => k.s !== 'brandText').map(k => k.m); if (Math.max(...mid) - Math.min(...mid) > 10) bad.push('more than one row');
  return bad.join('; ');
};
/* One row, nothing over anything, nothing off the side: every width, short and long names, pupil and teacher, both looks. */
export async function theHeaderFits(lab) {
  await lab.teacher();
  for (const [release, who] of [['classic', 'Caius Tan'], ['classic', 'Nur Aisyah Binte Mohammad'], ['classic', LONG], ['published', LONG], ['classic', 'teacher']]) {
    lab.release = release; const user = who === 'teacher' ? lab.TEACHER : await lab.student({ name: who });
    const page = await lab.page({ user, size: [1366, 768], touch: true }), bad = {};
    await lab.until(page, () => !document.querySelector('#consultLogBtn').hidden);
    for (const [w, h] of WIDTHS) { await page.setViewportSize({ width: w, height: h }); await lab.wait(60); const r = await page.evaluate(row); if (r) bad[w] = r; }
    lab.ok(release + ', ' + who + ': the header fits at every width', !Object.keys(bad).length, bad); quiet(lab, page); await page.context().close();
  }
}
theHeaderFits.limit = 120000;
/* What the row has no room for is in ⋯ More, and works from there. */
export async function everythingInTheHeaderCanBeReached(lab) {
  const t = await lab.teacher(), kid = await lab.student({ name: LONG });
  for (const [user, ids] of [[kid, ['adventureNav', 'mistakesBtn', 'consultLogBtn', 'appsBtn', 'signOutBtn']], [t, ['adventureNav', 'mistakesBtn', 'consultLogBtn', 'peopleBtn', 'notesBtn', 'engineBtn', 'appsBtn', 'signOutBtn']]]) {
    const page = await lab.page({ user, size: [360, 640] }); await lab.until(page, () => !document.querySelector('#consultLogBtn').hidden);
    for (const [w, h] of [[360, 640], [844, 390], [744, 1133], [1180, 820]]) {
      await page.setViewportSize({ width: w, height: h }); await lab.wait(80); const lost = [];
      for (const id of ids) { let f = await free(page, '#' + id); if (!f.free && (await free(page, '#moreBtn')).free) { if ((await page.getAttribute('#moreBtn', 'aria-expanded')) !== 'true') await page.click('#moreBtn'); await page.locator('#' + id).scrollIntoViewIfNeeded({ timeout: 1500 }).catch(() => {}); f = await free(page, '#' + id); } if (!f.free) lost.push(id + ' ' + JSON.stringify(f)); }
      lab.ok((user === t ? 'teacher ' : 'pupil ') + w + ': every header button can be pressed', !lost.length, lost);
      await page.keyboard.press('Escape'); await page.evaluate(() => document.body.click());
    }
    await page.setViewportSize({ width: 390, height: 844 }); await lab.wait(80); await page.click('#moreBtn'); await page.click('#adventureNav');
    lab.ok('a button in ⋯ More does its job and the menu closes', await page.evaluate(() => document.getElementById('morePanel').hidden) && await lab.until(page, () => document.querySelector('.adv-modal-backdrop, #peopleModal.open')));
    quiet(lab, page); await page.context().close();
  }
}
everythingInTheHeaderCanBeReached.limit = 100000;
/* A phone held sideways: one row of tools, at least half the screen is paper, the whole Apps menu, Start in view. */
export async function aPhoneHeldSideways(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { pageCount: 1 });
  for (const [w, h] of [[844, 390], [667, 375], [683, 384]]) {
    const page = await lab.page({ user: kid, size: [w, h] }); await page.click('#appsBtn'); await page.locator('#appsPanel .appsOpt').last().scrollIntoViewIfNeeded();
    const last = await page.evaluate(() => [...document.querySelectorAll('#appsPanel .appsOpt')].at(-1).getBoundingClientRect().bottom <= innerHeight + 1); lab.ok(w + ': the last app can be reached', last); await page.keyboard.press('Escape');
    await lab.openWs(page, id); const v = await box(page, '#viewerArea'); lab.ok(w + ': at least half the screen is worksheet', v.h >= h / 2, v);
    await page.evaluate(() => openBuddy('live')); await lab.wait(150); const s = await free(page, '#liveStartBtn'); lab.ok(w + ': Start live tutoring is in view', s.free, s); const x = await free(page, '#buddyClose'); lab.ok(w + ': the panel can be closed', x.free, x);
    quiet(lab, page); await page.context().close();
  }
}
/* An iPad standing up: Start, Mute and End are on the screen. */
export async function liveButtonsOnAnUprightIpad(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { pageCount: 1 });
  for (const release of ['classic', 'published']) for (const size of [[744, 1133], [820, 1180]]) {
    lab.release = release; const page = await lab.page({ user: kid, size }); await lab.openWs(page, id); await page.evaluate(() => openBuddy('live')); await lab.wait(200);
    const s = await free(page, '#liveStartBtn'); lab.ok(release + ' ' + size[0] + ': Start is in view', s.free, s);
    if (s.free) { await page.click('#liveStartBtn'); await lab.until(page, () => liveTutor.phase === 'live'); await lab.wait(200); const m = await free(page, '#liveMuteBtn'), e = await free(page, '#liveEndBtn'); lab.ok(release + ' ' + size[0] + ': Mute and End are in view', m.free && e.free, { m, e, status: await lab.text(page, '#liveStatus') }); if (e.free) await page.click('#liveEndBtn'); await lab.until(page, () => liveTutor.phase === 'idle'); }
    quiet(lab, page); await page.context().close();
  }
}
