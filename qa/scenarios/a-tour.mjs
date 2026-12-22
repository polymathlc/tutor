import { crowd, marker, audit } from '../r3-look.mjs';
import { controls, look, status, pins, goOn, goTo, checked } from '../r4-new.mjs';
import { mine, set, open } from '../help-teacher.mjs';
/* One pupil, both looks, the same screens: the picture, what is wrong on it, and every control that is in one and not the other. */
async function walk(lab, release, engine, size, kid, shots) {
  lab.release = release; marker(lab); const page = await lab.page({ user: kid, size, engine }), seen = {}, tag = release + '-' + size, bad = new Set();
  const step = async (name, fn, opts = {}) => { try { await fn(); } catch (e) { lab.note(tag + ' ' + name + ' DID NOT WORK: ' + e.message.split('\n')[0].slice(0, 200)); } await lab.wait(opts.wait || 450); seen[name] = await controls(page); for (const f of await audit(page)) if (/^(COVERED|OFFSIDE|UNREACH|CUT |CONTRAST!|ONTOP|TEXTOFF|SIDE)/.test(f)) bad.add(name + ' ' + f); if (shots.includes(name)) await lab.shot(page, tag + '-' + name, { quality: 40 }); };
  lab.ok(tag + ' look', await look(page) === (release === 'classic' ? 'classic' : 'new'));
  await lab.until(page, () => worksheets.length >= 30);
  await step('home', () => page.evaluate(() => toast('')), { wait: 1200 });
  await step('more', async () => { const m = page.locator('.studyTools summary'); if (await m.isVisible().catch(() => false)) await m.click(); });
  await page.keyboard.press('Escape'); await page.mouse.click(5, size === 'phone' ? 600 : 740).catch(() => {});
  await step('progress', () => page.evaluate(() => document.getElementById('progressBtn')?.click())); await page.evaluate(() => document.getElementById('progClose')?.click());
  await step('book', () => page.click('#mistakesBtn'), { wait: 1200 });
  await step('paper', async () => { await lab.openWs(page, 'ws0'); });
  await step('files', () => page.click('#filesBtn')); await page.keyboard.press('Escape');
  await step('moretools', () => page.click('#wsMoreBtn')); await page.keyboard.press('Escape');
  await step('hints', () => page.evaluate(() => openBuddy('hints')));
  await step('ask', () => page.evaluate(() => openBuddy('chat')));
  await step('live', () => page.evaluate(() => openBuddy('live')), { wait: 1000 });
  await step('marking', () => page.evaluate(() => openBuddy('marking')));
  await step('marked', async () => { await page.evaluate(() => runMarking()); await lab.until(page, () => !marking.running && marking.items.length > 5 && _markFiling !== wsEpoch, null, 40000); await page.evaluate(() => { document.getElementById('buddyBody').scrollTop = 0; }); });
  await step('report', () => page.evaluate(() => openReport())); await page.evaluate(() => closeReport());
  await step('page', () => page.evaluate(() => closeBuddy()));
  if (engine !== 'webkit') await step('livecall', async () => { await page.evaluate(() => openBuddy('live')); await page.click('#liveStartBtn'); await lab.until(page, () => liveTutor.phase === 'live', null, 15000); await lab.voice.ask('How do I start question 1'); await lab.wait(3500); });
  lab.ok(tag + ' no errors', !page.errors.length, page.errors); console.log('  ## ' + tag + '\n     ' + [...bad].slice(0, 45).join('\n     ')); await page.context().close(); return seen;
}
const both = (engine, size, shots) => async lab => {
  const kid = await crowd(lab); const a = await walk(lab, 'classic', engine, size, kid, shots.filter(s => ['home', 'paper', 'marked', 'livecall'].includes(s)));
  await lab.db.collection('tutorWorksheets').doc('ws0').get().then(async d => d.ref.update({ body: (await lab.db.collection('tutorWorksheets').doc('ws1').get()).data().body, bodyPath: lab.FieldValue.delete() }).catch(e => lab.note(e.message)));
  const b = await walk(lab, 'published', engine, size, kid, shots);
  for (const k of Object.keys(a)) { const gone = a[k].filter(x => !b[k]?.includes(x)), more = (b[k] || []).filter(x => !a[k].includes(x)); if (gone.length || more.length) lab.note(size + ' ' + k + ': only classic ' + JSON.stringify(gone) + '   only new ' + JSON.stringify(more)); }
};
export const ipadUp = both('webkit', 'ipad', ['home', 'more', 'progress', 'book', 'paper', 'files', 'moretools', 'live', 'marking', 'marked', 'report']); ipadUp.limit = 240000;
export const ipadSide = both('webkit', 'ipadWide', ['home', 'paper', 'hints', 'ask', 'live', 'marked', 'book']); ipadSide.limit = 240000;
export const phone = both('chromium', 'phone', ['home', 'more', 'paper', 'hints', 'live', 'marking', 'marked', 'livecall', 'page']); phone.limit = 240000;
export const laptop = both('chromium', 'laptop', ['home', 'paper', 'marked', 'livecall']); laptop.limit = 240000;
/* The first visit ever, in the new look. */
export async function firstVisit(lab) {
  lab.release = 'published'; const kid = await lab.student({ onboarded: false }), page = await lab.page({ user: kid, size: 'ipad', engine: 'webkit', signIn: false }); await lab.wait(1500); await lab.shot(page, 'first-door'); await lab.signIn(page); await lab.wait(800); await lab.shot(page, 'first-questions'); lab.note(await controls(page)); lab.note(await look(page)); lab.ok('no errors', !page.errors.length, page.errors);
}
export async function teacher(lab) {
  const t = await lab.teacher(), kid = await lab.student({ name: 'Mei Lin' }); await mine(lab, 'Mock paper'); const out = {};
  for (const release of ['classic', 'owner', 'published']) for (const size of ['laptop', 'ipad']) { lab.release = release; const p = await open(lab, t, { size }); await lab.wait(1500); const s = p.locator('.studyTools summary'); if (await s.isVisible().catch(() => false)) await s.click(); await lab.wait(300); out[release + size] = await controls(p); await lab.shot(p, 'teacher-' + release + '-' + size); 
    if (size === 'laptop') { await p.keyboard.press('Escape'); await lab.until(p, () => worksheets.length); await lab.openWs(p, await p.evaluate(() => worksheets[0].id)); await p.evaluate(() => openBuddy('marking')); await lab.wait(500); out[release + 'ws'] = await controls(p); await lab.shot(p, 'teacher-ws-' + release); }
    lab.ok(release + size + ' no errors', !p.errors.length, p.errors); await p.context().close(); }
  for (const k of ['laptop', 'ipad', 'ws']) for (const r of ['owner', 'published']) lab.note(r + ' ' + k + ' only classic: ' + JSON.stringify(out['classic' + k].filter(x => !out[r + k].includes(x))) + ' only new: ' + JSON.stringify(out[r + k].filter(x => !out['classic' + k].includes(x))));
} teacher.limit = 200000;
