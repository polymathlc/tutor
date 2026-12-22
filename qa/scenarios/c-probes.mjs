import { livedIn, looker, LONG } from '../look.mjs';
const headerNow = () => {
  const h = document.querySelector('#app > header'), W = innerWidth;
  const kids = ['.brandMark', '.brandText', '#whoAmI', ...[...h.querySelectorAll('.btn, summary')].filter(b => !b.closest('.studyTools > div')).map(b => '#' + b.id)].map(s => [s, s === '#' ? h.querySelector('summary') : h.querySelector(s)]).filter(([, n]) => n && n.checkVisibility() && n.getBoundingClientRect().width > 1).map(([s, n]) => { const r = n.getBoundingClientRect(); return { s, l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; });
  const over = [], off = []; kids.forEach((a, i) => { if (a.r > W + 1 || a.l < -1) off.push(a.s + ' ' + a.l + '..' + a.r); kids.slice(i + 1).forEach(b => { const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), hh = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (w > 1 && hh > 4) over.push(a.s + ' under ' + b.s + ' by ' + w + 'px'); }); });
  return { height: Math.round(h.getBoundingClientRect().height), over, off, rows: new Set(kids.filter(k => k.s.startsWith('#') && k.s !== '#whoAmI').map(k => Math.round(k.t / 14))).size };
};
/* LOOK-2: the header at every width a device really has */
export async function headerFits(lab) {
  for (const release of ['classic', 'published']) {
    lab.release = release;
    for (const name of ['Caius Tan', 'Nur Aisyah Binte Mohammad', LONG]) {
      const kid = await lab.student({ name, level: 'P5' }), page = await lab.page({ user: kid, size: [1180, 820], touch: true }), bad = {};
      await lab.wait(1200);
      for (const [w, h] of [[1366, 1024], [1194, 834], [1180, 820], [1112, 834], [1080, 810], [1024, 768], [932, 430], [844, 390], [834, 1194], [820, 1180], [810, 1080], [768, 1024], [744, 1133], [667, 375], [430, 932], [414, 896], [390, 844], [375, 667], [360, 640]]) {
        await page.setViewportSize({ width: w, height: h }); await lab.wait(150); const r = await page.evaluate(headerNow);
        if (r.over.length || r.off.length || (w <= 720 && r.rows > 1)) bad[w] = [...r.over, ...r.off.map(x => 'OFF ' + x), ...(r.rows > 1 ? [r.rows + ' rows, ' + r.height + 'px'] : [])].join('; ');
        if ([820, 390, 844].includes(w) && name === LONG) await lab.shot(page, 'header-' + release + '-' + w, { clip: { x: 0, y: 0, width: w, height: 130 } });
      }
      lab.ok('LOOK-2 ' + release + ', ' + name + ': nothing in the header lies over anything else', !Object.keys(bad).length, Object.entries(bad).map(([k, v]) => '\n           ' + k + ': ' + v).join(''));
      await page.context().close();
    }
  }
}
/* LOOK-3: the reward card and a message, as a pupil meets them after marking */
export async function rewardOverToast(lab) {
  for (const size of ['ipadWide', 'phone']) {
    const kid = await lab.student(), page = await lab.page({ user: kid, size }), id = await lab.worksheet(kid, { pageCount: 1 });
    await page.evaluate(() => loadWorksheets()); await lab.wait(400); await lab.openWs(page, id); await lab.wait(3000); await lab.write(page, 1); await page.evaluate(() => { openBuddy('marking'); });
    await page.evaluate(() => { window.__over = []; window.__lines = []; const t0 = performance.now(); setInterval(() => { const t = document.querySelector('#toast'), c = document.querySelector('.adv-celebration'); const on = t.classList.contains('show') && Number(getComputedStyle(t).opacity) > .8; if (on && !__lines.includes(t.textContent)) __lines.push(t.textContent); if (on && c) { const a = t.getBoundingClientRect(), b = c.getBoundingClientRect(); const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 0 && h > 0) __over.push([Math.round(performance.now() - t0), Math.round(w * h / (a.width * a.height) * 100), t.textContent]); } }, 100); });
    await page.locator('#buddyFoot .btnPrimary').click();
    const met = await lab.until(page, () => __over.length > 2, null, 25000); if (met) await lab.shot(page, 'reward-over-toast-' + size);
    await lab.wait(6000); const over = await page.evaluate(() => __over);
    lab.note('toasts seen', await page.evaluate(() => __lines));
    lab.ok('LOOK-3 ' + size + ': a reward never lies over a message', !over.length, over.length + ' samples of 100 ms, e.g. ' + JSON.stringify(over[0]) + ' … ' + JSON.stringify(over.at(-1)));
    lab.ok('no script errors', !page.errors.length, page.errors); await page.context().close();
  }
}
/* LOOK-4: a phone held sideways */
export async function phoneSideways(lab) {
  const { kid, id } = await livedIn(lab);
  for (const [w, h] of [[844, 390], [667, 375], [932, 430]]) {
    const page = await lab.page({ user: kid, size: [w, h] }); await lab.wait(500);
    await page.locator('#appsBtn').click(); await lab.wait(200);
    const spot = await page.evaluate(() => { const r = document.querySelector('#appsPanel').getBoundingClientRect(); return [r.left + 60, r.top + 60]; }); await page.mouse.move(...spot); await page.mouse.wheel(0, 600); await lab.wait(300); await lab.shot(page, 'sideways-apps-' + w);
    const menu = await page.evaluate(() => { const p = document.querySelector('#appsPanel'), last = [...p.querySelectorAll('.appsOpt')].at(-1); const r = last.getBoundingClientRect(); return { bottom: Math.round(r.bottom), seen: innerHeight, scrolls: p.scrollHeight > p.clientHeight + 1 }; });
    await page.keyboard.press('Escape');
    await lab.openWs(page, id); await lab.wait(3200);
    const paper = await page.evaluate(() => ({ header: Math.round(document.querySelector('#app > header').offsetHeight), bar: document.querySelector('#wsTop').offsetHeight, paper: document.querySelector('#viewerArea').clientHeight, all: innerHeight }));
    await lab.shot(page, 'sideways-paper-' + w);
    const left = {}; for (const pane of ['hints', 'marking', 'chat', 'live']) { await page.evaluate(p => openBuddy(p), pane); await lab.wait(300); left[pane] = await page.evaluate(() => document.querySelector('#buddyBody').clientHeight); }
    const start = await page.evaluate(() => { const b = document.querySelector('#liveStartBtn').getBoundingClientRect(), f = document.querySelector('#buddyBody').getBoundingClientRect(); return { hiddenBelow: Math.round(b.bottom - f.bottom) }; });
    await page.evaluate(() => openBuddy('chat')); await page.locator('#chatInput').fill('What is 72 divided by 3?'); await page.keyboard.press('Enter'); await lab.wait(3000); await lab.shot(page, 'sideways-ask-' + w);
    lab.note(w + 'x' + h, menu, paper, left, start);
    lab.ok('LOOK-4 ' + w + ': the whole Apps menu can be reached', menu.bottom <= menu.seen + 1, menu);
    lab.ok('LOOK-4 ' + w + ': at least half the screen is worksheet', paper.paper >= paper.all / 2, paper);
    lab.ok('LOOK-4 ' + w + ': Start live tutoring is in view', start.hiddenBelow <= 0, start);
    await page.context().close();
  }
}
/* LOOK-5: a message on a phone uses half the width and stands in a column */
export async function toastOnAPhone(lab) {
  const kid = await lab.student(), page = await lab.page({ user: kid, size: 'phone' });
  await lab.worksheet(kid, { name: 'P5 Mathematics Continual Assessment 2 Nan Hua Primary School 2024', pageCount: 1 }); await page.evaluate(() => loadWorksheets()); await lab.wait(500);
  await page.locator('.wsCard .btnPrimary').first().click(); await lab.until(page, () => view === 'ws'); await lab.wait(300);
  const r = await page.evaluate(() => { const t = document.querySelector('#toast').getBoundingClientRect(); return { width: Math.round(t.width), height: Math.round(t.height), screen: innerWidth, words: document.querySelector('#toast').textContent }; });
  await lab.shot(page, 'phone-toast'); lab.ok('LOOK-5 a message may use most of a phone’s width', r.width > r.screen * .7 || r.height < 60, r);
}
/* LOOK-6: what is under the on-screen keyboard of an iPad or iPhone (the way tools/panel-fit-browser-check.mjs fakes it) */
export async function underTheKeyboard(lab) {
  const { kid, id } = await livedIn(lab);
  const init = () => { const l = {}; const fake = { width: innerWidth, height: innerHeight, offsetTop: 0, offsetLeft: 0, scale: 1, addEventListener: (t, f) => (l[t] = l[t] || []).push(f), removeEventListener() {} }; Object.defineProperty(window, 'visualViewport', { value: fake, configurable: true }); window.__kb = k => { fake.width = innerWidth; fake.height = innerHeight - k; (l.resize || []).forEach(f => f()); }; };
  for (const [name, size, kb] of [['iPhone', [390, 844], 336], ['iPad sideways', [1180, 820], 420], ['iPad upright', [820, 1180], 330]]) {
    const page = await lab.page({ user: kid, size, init }), hid = [];
    await page.evaluate(() => { window.open = () => null; });
    const look = async (what, sel) => { await page.locator(sel).first().focus(); await page.evaluate(k => __kb(k), kb); await lab.wait(350); const r = await page.evaluate(([s, k]) => { const n = [...document.querySelectorAll(s)].find(x => x.checkVisibility()), b = n.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), seen: innerHeight - k }; }, [sel, kb]); const ok = r.top < r.seen - 24 && r.top >= -4; if (!ok || what === 'Ask box') hid.push(what + (ok ? ' (seen)' : ' HIDDEN') + ' ' + r.top + '..' + r.bottom + ' of ' + r.seen); if (!ok) { await page.evaluate(k => { const d = document.createElement('div'); d.id = '__kbd'; d.style.cssText = 'position:fixed;z-index:99999;left:0;right:0;bottom:0;height:' + k + 'px;background:#c9ccd3;display:grid;place-items:center;font:20px sans-serif'; d.textContent = 'on-screen keyboard'; document.body.append(d); }, kb); await lab.shot(page, 'keyboard-' + name + '-' + what); await page.evaluate(() => document.querySelector('#__kbd').remove()); } await page.evaluate(() => __kb(0)); await lab.wait(150); return ok; };
    const shut = () => page.evaluate(() => document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open')));
    const go = async (what, open, sel) => { try { await page.evaluate(open); await lab.wait(700); await look(what, sel); } catch (e) { lab.note(name + ' ' + what + ': ' + e.message.split('\n')[0]); } await shut(); };
    await go('quick practice: my own number', () => document.querySelector('#quickPracBtn').click(), '#qpBody input');
    await go('practice answer', () => { document.querySelector('#mistakesBtn').click(); [...document.querySelectorAll('#mistTools button')].find(b => /Practise all/.test(b.textContent)).click(); }, '#pracAnswer');
    await page.evaluate(() => showView('home'));
    await go('exam paper search', () => document.querySelector('#findPaperBtn').click(), '#upPickSearch');
    await lab.openWs(page, id);
    await go('Ask box', () => openBuddy('chat'), '#chatInput');
    await go('maths working line', () => { openBuddy('hints'); mthShow({ number: '1', ask: 'What is the first step?' }); }, '#mthPad .mthLine');
    await go('keyword blank', () => { kwQuizShow({ concept: 'Sharing equally is division.', sentence: 'To share a total into equal groups we use [1].', blanks: [{ n: 1, answer: 'division', alt: [], clue: 'x' }], praise: 'Well done!' }, { number: '1' }); }, '#kwQuiz .kwqBlank');
    lab.ok('LOOK-6 ' + name + ': the box being typed in stays above the keyboard', !hid.some(x => /HIDDEN/.test(x)), hid);
    await page.context().close();
  }
}
export async function newPupilNameUnderKeyboard(lab) {
  const kid = await lab.student({ onboarded: false }), L = looker(lab, 'onboard');
  for (const [n, s] of [['phone', [390, 844]], ['small', [360, 640]], ['ipad', [820, 1180]]]) { const page = await lab.page({ user: kid, size: s }); await lab.wait(800); await L.at(page, 'onboarding', n, { scope: '#onboardModal' }); await page.evaluate(() => { document.querySelector('#onboardBody').scrollTop = 1e6; }); await L.at(page, 'onboarding end', n, { scope: '#onboardModal' });
    lab.note(n, await page.evaluate(() => [...document.querySelectorAll('#onboardBody input,#onboardBody select')].map(i => (i.id || i.type) + '@' + Math.round(i.getBoundingClientRect().top)))); await page.context().close(); }
  await L.sheets(); L.report();
}
