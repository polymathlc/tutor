/* A pupil's day in the new interface, screen by screen, and Mark as I go. */
import { ink, marks, ended, four, row, KEY } from '../help-marking.mjs';
import { mistake, openBook, btn, poll } from '../practice-help.mjs';
import { begin, ask, idle, settled } from '../live-help.mjs';
const quiet = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
const body = n => ({ annotations: Array.from({ length: n }, (_, i) => ink(i + 1)), hints: [], chat: [], marking: { items: [] }, key: KEY });
const toPage = (page, n) => page.evaluate(i => { const a = document.getElementById('viewerArea'), r = pages[i - 1].wrap.getBoundingClientRect(); a.scrollTop += r.top - a.getBoundingClientRect().top + 4; }, n);
const cm = page => page.evaluate(() => ({ on: document.getElementById('cmToggle').checked, status: document.getElementById('cmStatus').textContent, notes: document.querySelectorAll('.cmLayer').length, pins: document.querySelectorAll('.cmPin').length, review: document.getElementById('cmReview').hidden }));
async function day(lab, size) {
  lab.release = 'published'; marks(lab); const kid = await lab.student({ name: 'Caius Tan' }); await mistake(lab, kid.uid, { id: 'm1' });
  const id = await lab.worksheet(kid, { pageCount: 3, body: body(3) }), page = await lab.page({ user: kid, size });
  lab.ok('the new interface is on', await page.evaluate(() => studyUpdated())); await lab.wait(800); await lab.shot(page, size + '-home');
  await lab.openWs(page, id); await lab.shot(page, size + '-paper');
  await page.evaluate(() => openBuddy('marking')); await lab.wait(400); await lab.shot(page, size + '-marking');
  await page.click('label[for=cmToggle]'); await lab.wait(200); lab.note('after switching on', await cm(page));
  if (size === 'phone') await page.evaluate(() => closeBuddy());
  await toPage(page, 1); await lab.wait(600); await toPage(page, 2);
  const ok = await lab.until(page, () => document.querySelectorAll('.cmLayer').length === 1, null, 15000); lab.ok('page 1 is marked when page 2 is reached', ok, await cm(page)); await lab.wait(400);
  await toPage(page, 1); await lab.wait(500); await lab.shot(page, size + '-asigo');
  const stored = (await lab.saved(id)); lab.ok('nothing is filed by it', !stored.body.marking.items.length, stored.body.marking);
  // read a mark
  await page.locator('.cmPin').nth(2).click({ timeout: 4000 }).catch(e => lab.ok('a mark can be pressed', false, e.message.slice(0, 200))); await lab.wait(300); await lab.shot(page, size + '-note');
  lab.note('note', await lab.text(page, '.cmNote'));
  // carry on writing: the feedback for that page goes
  await page.keyboard.press('Escape'); await lab.write(page, 1, [[60, 600], [200, 605], [300, 600]]); await lab.wait(400); lab.note('after writing on page 1', await cm(page)); lab.ok('stale feedback is taken off', !(await cm(page)).notes, await cm(page));
  // now the real marking
  await page.evaluate(() => openBuddy('marking')); await page.click('#buddyFoot .footRow .btnPrimary'); await lab.wait(300);
  lab.ok('Mark my work finishes', await ended(lab, page)); await lab.wait(800); lab.note('after the whole run', await cm(page)); await lab.shot(page, size + '-marked');
  lab.ok('saved', await poll(lab, async () => (await lab.saved(id)).body.marking.items.length === 12)); lab.ok('Mark as I go is ready again', /Ready|checked/.test((await cm(page)).status), await cm(page));
  for (const t of ['hints', 'chat', 'live']) { await page.click('.bTab[data-bpane="' + t + '"]'); await lab.wait(350); await lab.shot(page, size + '-' + t); }
  if (size === 'phone') await page.evaluate(() => closeBuddy());
  await openBook(lab, page, 1); await lab.wait(600); await lab.shot(page, size + '-book'); quiet(lab, page); return { page, kid, id };
}
export const dayIpad = lab => day(lab, 'ipadWide'); dayIpad.limit = 200000;
export const dayPhone = lab => day(lab, 'phone'); dayPhone.limit = 200000;
export async function asIGoCorners(lab) {
  lab.release = 'published'; marks(lab); const kid = await lab.student({ name: 'Caius Tan' }), id = await lab.worksheet(kid, { pageCount: 4, body: body(4) }), id2 = await lab.worksheet(kid, { name: 'Second paper', pageCount: 2, body: body(2) }), page = await lab.page({ user: kid });
  await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); await page.click('label[for=cmToggle]'); await toPage(page, 1); await lab.wait(500);
  // a reply that lands after another paper is open
  let free; const shut = new Promise(r => { free = r; }); marks(lab, async p => { await shut; return four(p); });
  await toPage(page, 2); await lab.until(page, () => /Checking/.test(document.getElementById('cmStatus').textContent)); lab.note('checking', await cm(page));
  await page.evaluate(i => { openWorksheet(i); }, id2); await lab.wsReady(page); free(); await lab.wait(1500); const a = await cm(page); lab.ok('nothing of the first paper lands on the second', a.notes === 0 && !a.on && !a.status, a);
  // the AI is down
  lab.ai.chat = () => { throw lab.ai.fail(500, {}); }; lab.ai.gemini = () => { throw lab.ai.fail(500, {}); };
  await page.evaluate(i => { openWorksheet(i); }, id); await lab.wsReady(page); await page.evaluate(() => openBuddy('marking')); await page.click('label[for=cmToggle]'); await toPage(page, 1); await lab.wait(500); await toPage(page, 2); await lab.wait(9000); lab.note('AI down', await cm(page)); lab.ok('the pupil is told in plain words', /could not be checked|unavailable/.test((await cm(page)).status), await cm(page)); await lab.shot(page, 'asigo-down');
  // turned off
  await page.click('label[for=cmToggle]'); lab.ok('off is off', !(await cm(page)).on && !(await cm(page)).status, await cm(page));
  // reload: is the choice remembered, and is the writing there
  await page.click('label[for=cmToggle]'); await page.reload(); await lab.signIn(page); await lab.openWs(page, id); await page.evaluate(() => openBuddy('marking')); lab.note('after a reload', await cm(page)); quiet(lab, page);
}
asIGoCorners.limit = 200000;
/* Classic today, published tomorrow, and the other way: one account, two devices. */
export async function oldAndNewTogether(lab) {
  marks(lab); const kid = await lab.student({ name: 'Caius Tan' }), id = await lab.worksheet(kid, { pageCount: 2, body: body(2) });
  lab.release = 'classic'; const old = await lab.page({ user: kid }); await lab.openWs(old, id); lab.release = 'published'; const neu = await lab.page({ user: kid, size: 'laptop' }); await lab.openWs(neu, id); lab.ok('one classic, one new', !(await old.evaluate(() => studyUpdated())) && await neu.evaluate(() => studyUpdated()));
  await lab.write(old, 1, [[60, 500], [200, 505]]); await lab.write(neu, 1, [[60, 560], [200, 565]]); const n = await poll(lab, async () => (await lab.saved(id)).body.annotations.length === 4, 20000); lab.ok('writing from both is kept', n, (await lab.saved(id)).body.annotations.length);
  // two pupils on one new-look device
  const other = await lab.student({ name: 'Dana Lim', level: 'P3', subject: 'science' }); await neu.click('#signOutBtn'); await lab.until(neu, () => !currentUser); await lab.wait(800); await lab.shot(neu, 'new-signedout'); await lab.again(neu, other); lab.ok('the next pupil has the new look and nothing of the last one', await neu.evaluate(() => studyUpdated() && !worksheets.length), await neu.evaluate(() => worksheets.map(w => w.name))); await lab.wait(500); await lab.shot(neu, 'new-second-pupil'); quiet(lab, neu); quiet(lab, old);
}
/* The owner's preview, then somebody else on the same computer. */
export async function ownerThenPupil(lab) {
  lab.release = 'owner'; const t = await lab.teacher(), kid = await lab.student({ name: 'Caius Tan' }), page = await lab.page({ user: t, size: 'laptop' }); lab.ok('the teacher sees the preview', await page.evaluate(() => studyUpdated())); await lab.wait(500); await lab.shot(page, 'owner-home');
  await page.click('#signOutBtn'); await page.waitForLoadState('load').catch(() => {}); await lab.wait(1500);
  lab.note('after sign-out', await page.evaluate(() => [typeof studyMounted, studyMounted, document.querySelector('.brandSub').textContent.trim(), !!document.getElementById('cmToggle'), document.documentElement.style.visibility, document.documentElement.inert]));
  await lab.again(page, kid); lab.ok('the pupil has the classic app', await page.evaluate(() => !studyUpdated() && !document.getElementById('cmToggle') && !/preview/i.test(document.body.innerText)));
  // and a pupil never gets it by asking
  const p2 = await lab.page({ user: kid, path: '/index.html?preview=1&release=owner', init: () => { localStorage.setItem('interfaceRelease', 'owner'); } }); lab.ok('no trick on the address turns it on', await p2.evaluate(() => !studyUpdated())); quiet(lab, page);
}
export async function newLive(lab) {
  const { page } = await begin(lab, { release: 'published' }); await lab.shot(page, 'live-on'); lab.note('said', await ask(lab, page, 'How do I start question one')); await lab.wait(300); await lab.shot(page, 'live-talk'); await page.click('#liveEndBtn'); await idle(lab, page); await settled(lab, 'ended', page); await lab.shot(page, 'live-over'); quiet(lab, page);
}
