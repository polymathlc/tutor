/* The third round of testing, on the screen: what did not fit a phone, a phone held sideways, or an iPad standing up. */
import { mistake, quiet } from '../practice-help.mjs';
import { box } from '../look-kit.mjs';
import { NAMES, over, rows } from '../look3-help.mjs';
const FIG = h => '<svg width=640 height=' + h + '><rect x=10 y=10 width=600 height=' + (h - 40) + ' fill=none stroke=black /></svg>';
const LONG = 'Mei Ling had 3/5 as many stickers as Danish. After he gave 48 stickers to his sister they had the same number. How many did Mei Ling have at first? ';
const practise = async (lab, page, n) => { await lab.until(page, k => mistakes.length === k, n); await page.evaluate(() => pracStart(mistakes.map(m => m.id))); await lab.until(page, () => document.querySelector('#pracModal.open') && [...document.querySelectorAll('#pracBody img')].every(i => i.complete && i.naturalWidth)); await lab.wait(250); };
/* The next question opens at its first line; the same one, with its answer shown, stays where it was read. */
async function longNamesFitTheirBox(lab) {
  const kid = await lab.student({ name: 'Muhammad_Danish_Iskandar_bin_Abdul_Rahman_Al-Farouqi', level: 'P6' }), doc = 'Raffles_Girls_Primary_School_P5_SA2_2024_Science_Booklet_A_and_B_final_v3_SCANNED', q = 'antidisestablishmentarianism_72/3=24_without_any_spaces_at_all_in_it_whatsoever_here';
  for (let i = 0; i < 2; i++) await mistake(lab, kid.uid, { id: 'm' + i, number: String(i + 1), ago: i, docName: doc, question: q, subject: 'science', level: 'P6', docId: '', topic: 'Interaction of Forces (Frictional, Gravitational and Elastic Spring Force)' });
  const page = await lab.page({ user: kid, size: 'phone', engine: 'webkit' }), out = root => page.evaluate(s => { const bad = [], top = document.querySelector(s), w = document.createTreeWalker(top, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const t = w.currentNode, p = t.parentElement; if (!t.data.trim() || !p.checkVisibility() || /SCRIPT|STYLE|OPTION/.test(p.tagName) || p.closest('[aria-hidden=true]')) continue; const cut = getComputedStyle(p); if (cut.textOverflow === 'ellipsis') continue; const g = document.createRange(); g.selectNodeContents(t); const r = g.getBoundingClientRect(), c = (p.closest('.mistCard, .lot-hero, .lot-sheetActs, .lot-sheet') || top).getBoundingClientRect(); if (r.width && r.right > c.right + 1) bad.push([p.className, t.data.slice(0, 30), Math.round(r.right), Math.round(c.right)]); } return bad; }, root);
  await page.click('#mistakesBtn'); await lab.until(page, () => document.querySelectorAll('#lotHost .lot-card').length && document.querySelectorAll('#mistList .mistCard').length === 2); const cards = await out('#mistList'); lab.ok('the mistake cards hold their words', !cards.length, cards);
  const ring = await page.evaluate(() => { const g = document.createRange(); g.selectNodeContents(document.querySelector('.lot-heroTitle')); const t = g.getBoundingClientRect(), r = document.querySelector('.lot-heroSide .lot-ring').getBoundingClientRect(), h = document.querySelector('.lot-hero').getBoundingClientRect(); return { inside: t.right <= h.right, clear: t.right <= r.left + 1 || t.bottom <= r.top + 1 }; }); lab.ok('the name is clear of the ring', ring.inside && ring.clear, ring);
  await page.locator('#lotHost .lot-card .lot-open').first().click(); await lab.until(page, () => document.querySelector('.lot-sheetActs .lot-btn')); await lab.wait(400); const sheet = await out('.lot-sheetActs'); lab.ok('the topic’s buttons say its whole name', !sheet.length, sheet); await lab.shot(page, 'topic-phone'); await page.keyboard.press('Escape');
  await practise(lab, page, 2); const prac = await out('#pracBody'); lab.ok('and so does ▶ Practise', !prac.length, prac); quiet(lab, page);
}

import { execSync } from 'node:child_process';
const busy = () => { try { return execSync("ps -eo pcpu,time,etimes,rss,args --sort=-pcpu | cut -c1-110 | head -8; sleep 3; top -b -n1 | head -16 | tail -10").toString(); } catch (e) { return e.message; } };
export async function again(lab) {
  let n = 0; const until = Date.now() + 8 * 60000;
  while (Date.now() < until) { n++;
    try { await longNamesFitTheirBox(lab); } catch (e) {
      lab.note('stopped at', n, e.message.slice(0, 300)); lab.note(busy());
      for (const p of lab.open) { const a = await Promise.race([p.evaluate(() => [view, mistakes.length, document.getElementById('lotHost').innerHTML.length, document.getElementById('lotHost').innerText.slice(0, 500)]).catch(x => x.message), new Promise(r => setTimeout(() => r('NO ANSWER in 8 s'), 8000))]); lab.note('the page says', a); }
      lab.ok('go ' + n, false); }
    await Promise.race([lab.closeAll(), lab.wait(15000)]);
  }
  lab.ok('goes', n > 20, n);
}
again.limit = 640000;
