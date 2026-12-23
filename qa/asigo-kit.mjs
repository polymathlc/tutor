/* Shared by the “Mark as I go” scenarios (new look only). Not a scenario file. */
import { KEY } from './help-marking.mjs';
import { goTo } from './view2-kit.mjs';
export { goTo };
export const J = rows => JSON.stringify({ questions: rows });
export const asked = lab => lab.asked.map(a => a.p + a.engine).join(',');
export const status = page => page.evaluate(() => { const s = document.getElementById('cmStatus'); return s && !s.hidden ? s.textContent : ''; });
/* Every page's marks: { page, pins, note } — the note as it can be read, '' when it is shut. */
export const pins = page => page.evaluate(() => [...document.querySelectorAll('.cmLayer')].filter(l => !l.hidden).map(l => ({ page: pages.find(p => p.wrap === l.parentElement)?.num, pins: [...l.querySelectorAll('.cmPin')].map(b => b.title), note: l.querySelector('.cmNote')?.hidden ? '' : l.querySelector('.cmNote')?.innerText.replace(/\s+/g, ' ') })));
export const checked = (lab, page, n, ms = 15000) => lab.until(page, k => !!pages[k - 1].wrap.querySelector('.cmLayer'), n, ms);
export const said = page => page.evaluate(() => window.__said);
export const fin = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
/* A paper open in the new look, “Mark as I go” on, the panel shut. */
export async function go(lab, { size = 'ipad', engine, pages = 3, annotations = [], guidance = 'nudge', pdf, body = {}, on = true } = {}) {
  lab.release = 'published';
  const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }), id = await lab.worksheet(kid, { pageCount: pages, pdf: pdf || await lab.pdf(pages), guidance, body: { annotations, hints: [], chat: [], marking: { items: [] }, key: KEY, ...body } });
  const page = await lab.page({ user: kid, size, engine });
  await page.evaluate(() => { window.__said = []; const t = toast; toast = (m, n) => { if (m) window.__said.push(m); return t(m, n); }; });
  await lab.openWs(page, id);
  if (on) await turnOn(lab, page);
  return { page, kid, id };
}
export async function turnOn(lab, page) {
  await page.evaluate(() => { if (document.getElementById('buddy').classList.contains('closed')) document.getElementById('buddyFab').click(); document.querySelector('.bTab[data-bpane="marking"]').click(); });
  await page.locator('label[for=cmToggle]').click(); await page.click('#buddyClose'); await lab.wait(500);
}
/* Page n's own height at `part` stands at the top of the screen. */
export const topAt = async (lab, page, n, part) => { await page.evaluate(([n, part]) => { const v = document.getElementById('viewerArea'), r = pages[n - 1].wrap.getBoundingClientRect(); v.scrollTop += r.top + r.height * part - v.getBoundingClientRect().top; }, [n, part]); await lab.wait(500); };
/* One stroke with the pen where the page stands now: nothing is scrolled first. */
export async function stroke(page, n, x, y) {
  await page.evaluate(() => setTool('pen'));
  const at = await page.evaluate(([n, x, y]) => { const r = pages[n - 1].svg.getBoundingClientRect(), k = r.width / pages[n - 1].baseW; return [r.left + x * k, r.top + y * k, k]; }, [n, x, y]);
  await page.mouse.move(at[0], at[1]); await page.mouse.down(); await page.mouse.move(at[0] + 90 * at[2], at[1] + 6, { steps: 6 }); await page.mouse.up();
}
