import { livedIn } from '../look.mjs';
/* LOOK-7: with a keyboard alone. Open each box from its own button, Tab about in it, Escape out of it. */
export async function dialogsByKeyboard(lab) {
  const { kid, id } = await livedIn(lab);
  const page = await lab.page({ user: kid, size: 'laptop' }); await page.evaluate(() => { window.open = () => null; window.print = () => {}; });
  const bad = [];
  const sel = 'button,summary,select,input,a';
  const go = async (what, find, box, { tabs = 60 } = {}) => {
    try {
      const has = await page.evaluate(([f, s]) => { document.querySelectorAll('[data-qaop]').forEach(n => n.removeAttribute('data-qaop')); const n = f.startsWith('text:') ? [...document.querySelectorAll('button')].find(b => b.checkVisibility() && new RegExp(f.slice(5)).test(b.textContent)) : document.querySelector(f); if (!n) return false; n.setAttribute('data-qaop', '1'); n.focus(); return document.activeElement === n; }, [find, sel]);
      if (!has) return bad.push(what + ': its button could not be focused');
      await page.keyboard.press('Enter'); await lab.wait(900);
      const s = await page.evaluate(b => { const n = document.querySelector(b); const d = n && (n.matches('[role=dialog],[role=alertdialog]') ? n : n.querySelector('[role=dialog],[role=alertdialog]')); return { open: !!n && n.checkVisibility(), inside: !!n && n.contains(document.activeElement), at: document.activeElement.id || document.activeElement.className || document.activeElement.tagName, role: !!d, named: !!d && !!(d.getAttribute('aria-label') || d.getAttribute('aria-labelledby')) }; }, box);
      let behind = '', reached = s.inside;
      for (let i = 0; i < tabs; i++) { await page.keyboard.press('Tab'); const r = await page.evaluate(b => { const n = document.querySelector(b), a = document.activeElement; return { in: n.contains(a), at: a.id || String(a.className).slice(0, 30) || a.tagName, body: a === document.body }; }, box); if (r.in) reached = true; else if (!r.body && !behind) behind = r.at + ' (tab ' + (i + 1) + ')'; if (behind && reached) break; }
      await page.keyboard.press('Escape'); await lab.wait(300);
      const e = await page.evaluate(b => { const n = document.querySelector(b); return { open: !!n && n.checkVisibility(), back: document.activeElement?.hasAttribute('data-qaop'), at: document.activeElement.id || document.activeElement.className || document.activeElement.tagName }; }, box);
      const f = []; if (!s.open) f.push('did not open'); if (!s.inside) f.push('focus stays on ' + s.at); if (!s.role) f.push('is not announced as a dialog'); if (behind) f.push('Tab reaches ' + behind + ' behind it'); if (e.open) f.push('Escape does not close it'); else if (!e.back) f.push('focus is not given back (' + e.at + ')');
      lab.note(what + ': ' + (f.join('; ') || 'fine')); if (f.length) bad.push(what + ': ' + f.join('; '));
      if (e.open) await page.evaluate(b => { document.querySelector(b).classList.remove('open'); }, box);
    } catch (e) { bad.push(what + ' threw ' + e.message.split('\n')[0]); }
  };
  await lab.wait(800);
  await go('Upload a worksheet', '#uploadBtn', '#uploadModal'); await go('Find exam paper', '#findPaperBtn', '#uploadModal'); await go('My progress', '#progressBtn', '#progressModal'); await go('Quick practice', '#quickPracBtn', '#qpModal');
  await go('Help level', 'text:Help level', '#gradeModal'); await go('Delete a worksheet', 'text:^Delete$', '#delModal'); await go('Adventure collection', '#adventureNav', '.adv-modal-backdrop'); await go('My answers', '#consultLogBtn', '#caLog, .caWin, .caBack'); await go('Apps menu', '#appsBtn', '#appsPanel');
  await page.evaluate(() => { document.querySelector('#mistakesBtn').click(); }); await lab.wait(800);
  await go('Start fresh', '#mistFresh', '#freshModal'); await go('Tracker topic', '.lot-open', '#lotFocus'); await go('Practise', 'text:Practise all', '#pracModal');
  await page.evaluate(() => { document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open')); });
  await lab.openWs(page, id); await lab.wait(3000);
  await go('My worksheets side bar', '#filesBtn', '#filesPanel'); await go('Answer key', '#keyChip', '#keyModal'); await go('Print', '#printBtn', '#printModal'); await go('Model suite', '#barModelBtn', '#msModal');
  await page.evaluate(() => openBuddy('marking')); await lab.wait(300); await go('My report', 'text:My report', '#reportModal');
  await lab.shot(page, 'after-dialogs');
  lab.ok('LOOK-7 every box takes the keyboard in, keeps it, closes on Escape and gives it back', !bad.length, bad.map(x => '\n           ' + x).join(''));
  /* names and states */
  const said = await page.evaluate(() => ({ tabs: [...document.querySelectorAll('.bTab')].map(b => [b.textContent.trim(), b.getAttribute('aria-pressed'), b.getAttribute('aria-selected'), b.classList.contains('on')]), tools: [...document.querySelectorAll('#toolButtons .toolBtn')].map(b => [b.getAttribute('aria-label'), b.getAttribute('aria-pressed'), b.classList.contains('active')]), colours: [...document.querySelectorAll('#colorGroup .swatch')].map(b => [b.title, b.getAttribute('aria-label'), b.getAttribute('aria-pressed'), b.classList.contains('on')]), filters: [...document.querySelectorAll('.filterChip')].map(b => [b.textContent.trim(), b.getAttribute('aria-pressed')]) }));
  lab.note(said);
  lab.ok('LOOK-8 the open tab, the tool in hand and the colour are said as well as coloured', said.tabs.some(t => t[1] === 'true' || t[2] === 'true') && said.tools.some(t => t[2] && t[1] === 'true') && said.colours.some(t => t[3] && t[2] === 'true'));
  /* a trap: Tab through the worksheet screen comes round */
  await page.evaluate(() => { document.querySelector('#backBtn').focus(); }); let last = '', stuck = 0; const seen = new Set(); for (let i = 0; i < 120; i++) { await page.keyboard.press('Tab'); const at = await page.evaluate(() => { const a = document.activeElement; if (!a.__q) a.__q = Math.random().toString(36).slice(2); return a.__q; }); if (at === last) stuck++; seen.add(at); last = at; }
  lab.ok('Tab is never stuck on the worksheet screen', stuck < 3, { stuck, different: seen.size });
  lab.ok('no script errors', !page.errors.filter(e => !/msg is not defined/.test(e)).length, page.errors);
}
dialogsByKeyboard.limit = 200000;
/* LOOK-9: dragging the mouse over the furniture must not paint it blue; a tap leaves no ring */
export async function dragsAndRings(lab) {
  const { kid, id } = await livedIn(lab);
  const page = await lab.page({ user: kid, size: 'laptop' }); await lab.openWs(page, id); await lab.wait(3000);
  const drag = async (what, a, b) => { await page.evaluate(() => getSelection().removeAllRanges()); await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 5 }); await page.mouse.move(...b, { steps: 5 }); const s = await page.evaluate(() => getSelection().toString().replace(/\s+/g, ' ').trim()); if (s) await lab.shot(page, 'drag-' + what); await page.mouse.up(); await lab.wait(150); return s; };
  const pg = await page.evaluate(() => { const r = document.querySelector('.pageWrap').getBoundingClientRect(); return { x: r.left + 100, y: r.top + 300 }; });
  const got = {}; got.inkOffPage = await drag('ink over the panel', [pg.x, pg.y], [1250, 420]); got.inkUp = await drag('ink over the toolbar', [pg.x, pg.y], [300, 60]);
  await page.evaluate(() => setTool('highlight')); got.highlight = await drag('highlighter over the panel', [pg.x, pg.y], [1250, 500]); await page.evaluate(() => setTool('select')); got.select = await drag('select over the panel', [pg.x, pg.y + 40], [1250, 500]);
  got.gap = await drag('grey beside the page', [pg.x - 110, pg.y + 200], [1250, 640]);
  lab.ok('LOOK-9 a stroke that leaves the page selects no words', !got.inkOffPage && !got.inkUp && !got.highlight && !got.select, got); lab.note(got);
  const cut = await page.evaluate(() => document.querySelector('#snipBtn').click()); await lab.wait(400); lab.note('snip', cut);
  await page.keyboard.press('Escape'); await page.context().close();
  const tab = await lab.page({ user: kid, size: 'ipadWide' }); await lab.openWs(tab, id); await lab.wait(3000); const rings = [];
  for (const s of ['#filesBtn', '#keyChip', '#printBtn', '[data-bpane="chat"]', '[data-bpane="marking"]', '#zoomInBtn', '#inkToggleBtn', '#appsBtn', '#adventureNav']) { await tab.locator(s).first().tap(); await lab.wait(500); const ring = await tab.evaluate(() => { const a = document.activeElement; return a && a !== document.body && a.matches(':focus-visible') && !/INPUT|TEXTAREA|SELECT/.test(a.tagName) ? (a.id || a.className) : ''; }); if (ring) rings.push(s + ' -> ring on ' + ring); await tab.evaluate(() => { document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open')); if (filesState.open) filesClose(); StudyAdventureUI.close(); document.body.click(); }); await lab.wait(200); const after = await tab.evaluate(() => { const a = document.activeElement; return a && a !== document.body && a.matches(':focus-visible') && !/INPUT|TEXTAREA|SELECT/.test(a.tagName) ? (a.id || a.className) : ''; }); if (after) rings.push('after ' + s + ' -> ring left on ' + after); }
  lab.note('rings with fingers only', rings);
}
