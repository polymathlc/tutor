import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crowd, Walk } from '../r3-look.mjs';
import { book, sheet } from '../r3-steps.mjs';
import { prep } from '../r3-prep.mjs';
import { tool } from '../view2-kit.mjs';
/* Browser zoom 150% on a small laptop, and a device in dark mode. */
export async function biggerWordsAndTheDark(lab) {
  const kid = await crowd(lab), set = await lab.page({ user: kid, size: 'laptop' }); await prep(lab, set); await set.context().close();
  const w = new Walk(lab, (s, n) => s === 'zoom' ? /^(home|more|upload|progress|mistakes|mistakes-tools|practice-open|practice-mcq|crop|ws|marking|mark-choice|report|quiz|model|mathpad|live|key|delete|board)$/.test(n) : /^(home|upload|mistakes-tools|practice-open|ws|mark-choice|report|ask|board|install)$/.test(n));
  await Promise.all([['zoom', { size: [911, 480], touch: false }], ['dark', { size: 'ipad', engine: 'webkit', dark: true }]].map(async ([n, o]) => { const p = await lab.page({ user: kid, ...o }); await w.go(p, n, book); await w.go(p, n, sheet(lab, 'ws0')); })); w.say();
}
biggerWordsAndTheDark.limit = 420000;
/* What a printer would get. */
export async function onPaper(lab) {
  const kid = await crowd(lab), page = await lab.page({ user: kid, size: 'laptop' }); await prep(lab, page); await page.evaluate(() => { window.__n = 0; window.print = () => { window.__n++; }; });
  const keep = async (name, go) => { const n = await page.evaluate(() => window.__n); try { await go(); } catch (e) { lab.note(name + ' ' + e.message.split('\n')[0]); } const ok = await lab.until(page, k => window.__n > k, n, 25000); lab.ok(name + ': it asks the printer', ok); if (ok) { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pr-')), name + '.pdf'); fs.writeFileSync(f, await page.pdf({ preferCSSPageSize: true, format: 'A4' })); lab.shots.push([name, f]); } await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open')); }); await lab.wait(300); };
  await keep('p-worksheet', async () => { await tool(page, '#printBtn'); await page.click('#printPlain'); });
  await keep('p-report', async () => { await page.evaluate(() => openReport()); await page.click('#repPrint'); });
  await keep('p-objectives', async () => { await page.evaluate(() => openSheetLoReport()); await page.locator('.lpBack button', { hasText: 'Export PDF' }).click(); }); await page.keyboard.press('Escape');
  await page.evaluate(() => { document.querySelector('.lpBack')?.remove(); showView('home'); });
  await keep('p-progress', async () => { await page.evaluate(() => openProgress()); await page.click('#progPrint'); });
  await keep('p-mistakes', async () => { await page.evaluate(() => { showView('mistake'); }); await page.click('#mistakesBtn'); await page.check('#mwsKey'); await page.locator('#mistTools button', { hasText: 'Worksheet from all' }).click(); });
  lab.ok('no script errors', !page.errors.length, page.errors);
}
onPaper.limit = 240000;
/* With the Tab key alone: what has the focus can be seen, in order, on three screens. And nothing moves for somebody who asked for that. */
export async function tabAndStill(lab) {
  const kid = await crowd(lab, { mistakes: 6, papers: 4 }), page = await lab.page({ user: kid, size: 'laptop' });
  const walk = async (name, n) => { const bad = new Set(), order = []; await page.evaluate(() => document.activeElement?.blur()); for (let i = 0; i < n; i++) { await page.keyboard.press('Tab'); const r = await page.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return null; const s = getComputedStyle(a), b = a.getBoundingClientRect(), ring = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 || s.boxShadow !== 'none', h = document.elementFromPoint(b.left + b.width / 2, b.top + Math.min(b.height / 2, 20)); return { n: a.id || (a.className + ' ' + a.textContent.trim().slice(0, 20)), ring, seen: b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth, hit: !!h && (a.contains(h) || h.contains(a) || !!a.closest('label')?.contains(h)) }; }); if (!r) continue; order.push(r.n); if (!r.ring) bad.add('no ring: ' + r.n); if (!r.seen) bad.add('off the screen: ' + r.n); else if (!r.hit) bad.add('under something: ' + r.n); } lab.ok(name + ': the focus can be seen', !bad.size, [...bad].slice(0, 25)); lab.note(name, order.slice(0, 40).join(' > ').slice(0, 900)); };
  await walk('home', 60); await page.click('#mistakesBtn'); await lab.wait(900); await walk('book', 60); await lab.openWs(page, 'ws0'); await page.evaluate(() => openBuddy('marking')); await walk('worksheet', 60);
  await page.emulateMedia({ reducedMotion: 'reduce' }); for (const [n, f] of [['home', () => showView('home')], ['live', () => { showView('ws'); openBuddy('live'); }], ['hint box', () => openBuddy('hints')]]) { await page.evaluate(f); await lab.wait(700); const m = await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect?.target?.checkVisibility?.() && a.effect.getComputedTiming().activeDuration > 1000).map(a => (a.animationName || a.transitionProperty) + ' on ' + (a.effect.target.id || a.effect.target.className))); lab.ok(n + ': nothing keeps moving', !m.length, m.slice(0, 8)); }
  lab.ok('no script errors', !page.errors.length, page.errors);
}
/* A lesson in the air, with the tutor's words, the step and the subtitles. */
export async function aLessonGoingOn(lab) {
  const kid = await lab.student({ name: 'Ana Lim' }), id = await lab.worksheet(kid, { pageCount: 1 }); const w = new Walk(lab, () => true);
  for (const [n, size] of [['phone', 'phone'], ['side', [844, 390]], ['ipad', 'ipad'], ['ipadWide', 'ipadWide']]) { const p = await lab.page({ user: kid, size }); await lab.openWs(p, id); await w.go(p, n, [['live-on', async q => { await q.evaluate(() => openBuddy('live')); await q.click('#liveStartBtn'); await lab.until(q, () => liveTutor.phase === 'live', null, 15000); await lab.voice.ask('I do not understand question one. Why is it divide and not times?'); await lab.until(q, () => liveTutor.transcript.length > 1, null, 9000); await lab.voice.say('Look at how many beads there are altogether. What could you do to share them equally into three groups?'); }, { wait: 1500 }], ['live-closed', async q => q.evaluate(() => closeBuddy()), { wait: 700 }], ['live-end', async q => { await q.evaluate(() => { openBuddy('live'); document.getElementById('liveEndBtn').click(); }); }, { wait: 2500 }]]); await p.context().close(); }
  w.say();
}
aLessonGoingOn.limit = 200000;
