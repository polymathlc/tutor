/* A word is typed and the page is loaded again that very moment, many times over. */
import { many } from '../wreck-kit.mjs';
import { KEYED } from '../saving-help.mjs';
import { at } from '../look-kit.mjs';
const init = () => { try { window.__left = Object.keys(localStorage).filter(k => /unsaved/.test(k)).map(k => (localStorage.getItem(k).match(/\bw\d+\b/g) || []).join()); } catch (e) { window.__left = [String(e)]; } };
const typeAndReload = (engine, stroke) => Object.assign(async lab => {
  const kid = await lab.student(); await Promise.all([0, 1, 2].map(async lane => {
    const id = await lab.worksheet(kid, { name: 'Lane ' + lane, pageCount: 1, body: KEYED }), page = await lab.page({ user: kid, engine, init }); let asked = 0; page.on('dialog', d => { asked++; d.accept().catch(() => {}); }); await lab.openWs(page, id); const lost = [], end = Date.now() + 110000; let i = 0, had = 0;
    for (; i < 30 && Date.now() < end; i++) { const word = 'w' + (100 + i); await page.evaluate(() => setTool('text')); const q = await at(page, 1, 60 + (i % 4) * 120, 120 + Math.floor(i / 4) * 40); if (stroke) { await page.evaluate(() => setTool('pen')); await page.mouse.move(...q); await page.mouse.down(); await page.mouse.move(q[0] + 40, q[1] + 5, { steps: 3 }); await page.mouse.up(); } else { await page.mouse.click(...q); await page.keyboard.type(word + ' '); }
      const before = await page.evaluate(() => [annotations.length, dirty, editingId, savingNow]); if (lane) await lab.wait(lane * 20); await page.reload({ waitUntil: 'load' }); const left = await page.evaluate(() => window.__left); await lab.signIn(page); await lab.openWs(page, id);
      const now = await page.evaluate(() => [annotations.length, annotations.map(a => a.text || '').join(' ')]); if (stroke ? now[0] < i + 1 - lost.length : !now[1].includes(word)) lost.push({ i, word, before, left, asked, server: ((await lab.saved(id)).body.annotations || []).length, now: now[0] }); if (left.length) had++; }
    lab.ok((engine || 'chromium') + ' lane ' + lane + ': ' + i + ' times, nothing lost (' + had + ' copies kept, ' + asked + ' questions)', !lost.length, lost.slice(0, 5)); lab.note('errors', [...new Set(page.errors)].slice(0, 2).join(' | ').slice(0, 200)); }));
}, { limit: 170000 });
export const inSafari = typeAndReload('webkit'), inChrome = typeAndReload();
export const strokeInSafari = typeAndReload('webkit', true);
/* A question is asked and the paper is left before the answer. */
export async function askedAndLeft(lab) {
  lab.ai.times.chatFirst = 6000; const kid = await lab.student(), id = await lab.worksheet(kid, { pageCount: 1, body: KEYED }), page = await lab.page({ user: kid }); await lab.openWs(page, id); await page.click('.bTab[data-bpane="chat"]'); await page.fill('#chatInput', 'Why do I divide and not multiply here?'); await page.press('#chatInput', 'Enter'); await lab.wait(1500); await lab.shot(page, 'asked'); await page.click('#backBtn'); await lab.wait(9000); await lab.openWs(page, id); await page.click('.bTab[data-bpane="chat"]'); await lab.wait(500); await lab.shot(page, 'back-again');
  lab.ok('the question is still there, sent or in the box', await page.evaluate(() => chat.some(c => /Why do I divide/.test(c.text)) || /Why do I divide/.test(document.getElementById('chatInput').value)), await page.evaluate(() => [chat, document.getElementById('chatInput').value]));
}
