import { paper, quiet } from '../look-kit.mjs';
/* With a keyboard alone: every window takes the focus, is announced by name, keeps Tab, closes on Escape and gives the focus back. */
export async function windowsTakeTheKeyboardAndGiveItBack(lab) {
  const { page, id } = await paper(lab, { size: 'laptop' }); const bad = [];
  const go = async (opener, sel) => {
    await page.evaluate(s => document.querySelector(s).focus(), opener); await page.keyboard.press('Enter'); const f = [];
    if (!await lab.until(page, s => { const m = document.querySelector(s); return m && m.classList.contains('open') && m.contains(document.activeElement); }, sel, 4000)) f.push('focus not in it');
    const said = await page.evaluate(s => { const m = document.querySelector(s), d = m.matches('[role]') ? m : m.querySelector('[role*=dialog]'); return d && (d.getAttribute('aria-label') || document.getElementById(d.getAttribute('aria-labelledby'))?.textContent.trim()); }, sel); if (!said) f.push('no name');
    for (let i = 0; i < 25; i++) { await page.keyboard.press('Tab'); const out = await page.evaluate(s => { const a = document.activeElement; return a !== document.body && !document.querySelector(s).contains(a) ? a.id || a.className : ''; }, sel); if (out) { f.push('Tab reached ' + out); break; } }
    await page.keyboard.press('Escape'); if (!await lab.until(page, s => !document.querySelector(s).classList.contains('open'), sel, 1500)) f.push('Escape leaves it open');
    const back = await page.evaluate(s => document.activeElement === document.querySelector(s) && !document.getElementById('app').inert, opener); if (!back) f.push('focus not given back');
    if (f.length) bad.push(sel + ': ' + f.join(', ')); await page.evaluate(s => document.querySelector(s).classList.remove('open'), sel);
  };
  for (const x of [['#printBtn', '#printModal'], ['#keyChip', '#keyModal']]) await go(...x);
  await page.evaluate(() => showView('home')); await lab.wait(100);
  for (const x of [['#uploadBtn', '#uploadModal'], ['#progressBtn', '#progressModal']]) await go(...x);
  lab.ok('every window', !bad.length, bad);
  // One window over another: Escape takes the top one only.
  await page.evaluate(() => { document.getElementById('progressModal').classList.add('open'); }); await lab.wait(50); await page.evaluate(() => document.getElementById('printModal').classList.add('open')); await lab.wait(50);
  await page.keyboard.press('Escape'); const s = await page.evaluate(() => [document.getElementById('printModal').classList.contains('open'), document.getElementById('progressModal').classList.contains('open'), document.getElementById('progressModal').inert]); lab.ok('Escape takes the top window only, and the one under it is alive again', !s[0] && s[1] && !s[2], s);
  await page.keyboard.press('Escape'); lab.ok('and nothing is left dead', await page.evaluate(() => !document.getElementById('app').inert && !document.querySelector('.modalBack.open'))); quiet(lab, page);
}
/* The first sign-in's questions still hold until they are answered, and can be answered. */
export async function theFirstSignInStillHolds(lab) {
  const kid = await lab.student({ onboarded: false }), page = await lab.page({ user: kid, size: 'phone' });
  lab.ok('it is asked', await lab.until(page, () => document.querySelector('#onboardModal.open'))); await page.keyboard.press('Escape'); await lab.wait(150);
  lab.ok('Escape does not get past it', await page.evaluate(() => document.querySelector('#onboardModal').classList.contains('open'))); await page.locator('#onboardModal input, #onboardModal button').first().click(); lab.ok('it can be answered', await page.evaluate(() => document.getElementById('onboardModal').contains(document.activeElement))); quiet(lab, page);
}
/* What is on is said as well as coloured, lists have their arrow, a drag paints nothing blue, and no emoji comes back. */
export async function smallThings(lab) {
  const { page } = await paper(lab, { size: 'laptop' }); await page.click('.toolBtn[data-tool="highlight"]'); await page.click('#colorGroup .swatch >> nth=2'); await page.click('.bTab[data-bpane="chat"]');
  const s = await page.evaluate(() => { const on = q => [...document.querySelectorAll(q)].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.tool || b.dataset.bpane || b.getAttribute('aria-label')); return { tool: on('#wsTop [data-tool]'), tab: on('.bTab'), ink: on('.swatch') }; }); lab.ok('the tool, the tab and the ink in hand are said', s.tool + '|' + s.tab + '|' + s.ink === 'highlight|chat|Blue ink', s);
  const p = await page.evaluate(() => { const r = document.querySelector('.pageWrap').getBoundingClientRect(); return [r.left + 60, r.top + 200]; });
  for (const [what, a, b] of [['off the page', p, [1250, 420]], ['from the desk', [6, 500], [1250, 640]], ['across the tools', [300, 60], [900, 90]]]) { await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 6 }); const t = await page.evaluate(() => getSelection().toString().trim()); await page.mouse.up(); lab.ok('a drag ' + what + ' selects no words', !t, t); }
  await page.evaluate(() => { showView('home'); }); const emoji = await page.evaluate(() => { const b = document.getElementById('consultLogBtn'); b.textContent = '🎬 My answers · 2 new'; return new Promise(r => setTimeout(() => r(/\p{Extended_Pictographic}/u.test(b.textContent) || !b.querySelector('svg')), 60)); }); lab.ok('a repainted button keeps its drawn icon', !emoji);
  const flat = await page.evaluate(() => { for (const c of ['shelfPick', 'mistPickBox', 'filesTools']) { const d = document.createElement('div'); d.className = c; d.innerHTML = '<select class="qa"></select>'; document.getElementById('homeSignedIn').append(d); } const p = document.createElement('select'); p.className = 'progSort qa'; document.getElementById('homeSignedIn').append(p); return [...document.querySelectorAll('select.qa')].filter(x => getComputedStyle(x).backgroundImage === 'none').map(x => x.parentElement.className + ' ' + x.className); }); lab.ok('every list has its arrow', !flat.length, flat); quiet(lab, page);
}
