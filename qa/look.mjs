/* Shared by the LOOK scenarios: an in-page audit of what is on the screen, contact sheets, and a lived-in account. */
import fs from 'node:fs';
import path from 'node:path';
export const SCREENS = { laptop: [1366, 768], ipadWide: [1180, 820], ipad: [820, 1180], phone: [390, 844], small: [360, 640], sideways: [844, 390], desktop: [1920, 1080] };
export const LONG = 'Muhammad Danish Iskandar bin Abdul Rahman Al-Farouqi';

/* Runs in the page. Everything it reports is visible and on top. */
export function auditPage([scopeSel, touch]) {
  const W = innerWidth, H = innerHeight, out = {}, add = (k, v) => { (out[k] = out[k] || new Set()).add(v); };
  const scope = scopeSel ? document.querySelector(scopeSel) : document.body;
  if (!scope) return { missing: [scopeSel] };
  const tag = n => { if (!n) return '?'; if (n.id) return '#' + n.id; const c = String(n.className && n.className.baseVal === undefined ? n.className : '').trim().split(/\s+/).slice(0, 2).join('.'); const up = n.closest('[id]'); return n.tagName.toLowerCase() + (c ? '.' + c : '') + (up ? ' in #' + up.id : ''); };
  const words = n => (n.innerText || n.value || n.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const seen = n => n.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const parse = c => { const m = /rgba?\(([^)]+)\)/.exec(c); if (m) { const p = m[1].split(/[ ,/]+/).map(Number); return [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]]; } const s = /color\(srgb ([^)]+)\)/.exec(c); if (s) { const p = s[1].split(/[ /]+/).map(Number); return [p[0] * 255, p[1] * 255, p[2] * 255, p[3] === undefined ? 1 : p[3]]; } return null; };
  const over = (a, b) => { const t = a[3]; return [0, 1, 2].map(i => a[i] * t + b[i] * (1 - t)).concat(1); };
  const lum = c => { const f = c.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const back = n => { const stack = []; let img = false; for (let q = n; q; q = q.parentElement) { const s = getComputedStyle(q); if (/gradient|url/.test(s.backgroundImage) && !/select/i.test(q.tagName)) { img = true; break; } const c = parse(s.backgroundColor); if (c && c[3] > 0) { stack.push(c); if (c[3] >= 1) break; } } let b = [255, 255, 255, 1]; for (const c of stack.reverse()) b = over(c, b); return img ? null : b; };
  const clipBox = n => { let r = { left: 0, top: 0, right: W, bottom: H }; for (let q = n.parentElement; q; q = q.parentElement) { const s = getComputedStyle(q); if (/auto|scroll|hidden|clip/.test(s.overflowX + s.overflowY)) { const b = q.getBoundingClientRect(); r = { left: Math.max(r.left, b.left), top: Math.max(r.top, b.top), right: Math.min(r.right, b.right), bottom: Math.min(r.bottom, b.bottom) }; } } return r; };
  const scrollsX = n => { for (let q = n.parentElement; q; q = q.parentElement) if (/auto|scroll/.test(getComputedStyle(q).overflowX) && q.scrollWidth > q.clientWidth + 1) return true; return false; };
  if (document.documentElement.scrollWidth > W + 1) add('pageWide', document.documentElement.scrollWidth + '>' + W);
  /* text */
  const walk = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT), leaves = [];
  while (walk.nextNode()) {
    const t = walk.currentNode, n = t.parentElement; if (!t.textContent.trim() || !n || /SCRIPT|STYLE|OPTION|TITLE/i.test(n.tagName) || n.closest('.pageWrap,#mistSheet,#printSheet') || !seen(n)) continue;
    const range = document.createRange(); range.selectNodeContents(t); const r = range.getBoundingClientRect(); if (!r.width || r.height < 3) continue;
    const s = getComputedStyle(n), c = parse(s.color), b = back(n), size = parseFloat(s.fontSize);
    if (size < 11) add('smallText', size + 'px ' + tag(n) + ' "' + t.textContent.trim().slice(0, 30) + '"');
    if (c && b && !n.closest(':disabled,[aria-disabled=true]')) { let op = 1; for (let q = n; q; q = q.parentElement) op *= parseFloat(getComputedStyle(q).opacity); const f = over([c[0], c[1], c[2], c[3] * op], b), a = lum(f), z = lum(b), k = (Math.max(a, z) + .05) / (Math.min(a, z) + .05), big = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700); if (k < (big ? 3 : 4.5) && /[\p{L}\p{N}]/u.test(t.textContent)) add('contrast', k.toFixed(2) + ' ' + tag(n) + ' "' + t.textContent.trim().slice(0, 30) + '" ' + s.color + ' on rgb(' + b.slice(0, 3).map(Math.round) + ')'); }
    if ((r.right > W + 2 || r.left < -2) && !scrollsX(n)) add('offSide', tag(n) + ' "' + t.textContent.trim().slice(0, 30) + '" ' + Math.round(r.left) + '..' + Math.round(r.right));
    const cb = clipBox(n);
    if (r.right > cb.right + 3 && r.left < cb.right - 3 && !scrollsX(n) && s.textOverflow !== 'ellipsis' && r.top < cb.bottom && r.bottom > cb.top && s.whiteSpace !== 'pre') add('cutWords', tag(n) + ' "' + t.textContent.trim().slice(0, 30) + '"');
    leaves.push({ n, r, cb });
  }
  /* controls */
  const controls = [...scope.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=switch],[role=tab],[role=menuitem]')].filter(n => seen(n) && !n.closest('.pageWrap'));
  for (const n of controls) {
    const r = n.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const name = (n.getAttribute('aria-label') || (n.getAttribute('aria-labelledby') || '').split(/\s+/).map(i => document.getElementById(i)?.innerText || '').join(' ') || n.innerText || (n.labels && [...n.labels].map(l => l.innerText).join(' ')) || n.title || n.querySelector?.('img[alt]')?.alt || '').trim();
    if (!name) add('noName', tag(n) + (n.placeholder ? ' placeholder "' + n.placeholder.slice(0, 20) + '"' : ''));
    else if (!/[\p{L}\p{N}]/u.test(n.getAttribute('aria-label') || n.innerText || (n.labels?.length ? 'a' : '')) && !n.title && !/INPUT|SELECT|TEXTAREA/.test(n.tagName)) add('noWordsName', tag(n) + ' "' + name + '"');
    let hitR = r; if (/checkbox|radio/.test(n.type) && n.labels?.[0]) hitR = n.labels[0].getBoundingClientRect();
    if (touch && (hitR.width < 38 || hitR.height < 38)) add('tiny', tag(n).replace(/-\w{16,}/, '') + ' ' + Math.round(hitR.width) + 'x' + Math.round(hitR.height) + ' "' + words(n).slice(0, 18) + '"');
    if (n.querySelector?.('svg.uiIcon,svg.studyIcon') && /\p{Extended_Pictographic}/u.test(n.textContent.replace(/[0-9#*©®™↗✕✓]/g, ''))) add('twoIcons', tag(n) + ' "' + words(n) + '"');
    if (n.scrollWidth > n.clientWidth + 2 && /BUTTON|SUMMARY/.test(n.tagName) && getComputedStyle(n).textOverflow !== 'ellipsis' && getComputedStyle(n).overflow !== 'visible') add('cutButton', tag(n) + ' "' + words(n) + '" ' + n.scrollWidth + '>' + n.clientWidth);
    const cb = clipBox(n), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
    if (x > cb.left && x < cb.right && y > cb.top && y < cb.bottom) { const h = document.elementFromPoint(x, y); if (h && h !== n && !n.contains(h) && !h.contains(n) && !(n.labels && [...n.labels].some(l => l.contains(h)))) add('covered', tag(n) + ' "' + words(n) + '" by ' + tag(h)); }
    else if ((r.right > W + 2 || r.left < -2) && !scrollsX(n)) add('offSide', tag(n) + ' "' + words(n) + '" ' + Math.round(r.left) + '..' + Math.round(r.right));
  }
  /* words over words */
  const onTop = leaves.filter(({ n, r, cb }) => { const x = (Math.max(r.left, cb.left) + Math.min(r.right, cb.right)) / 2, y = (Math.max(r.top, cb.top) + Math.min(r.bottom, cb.bottom)) / 2; if (r.right < cb.left || r.left > cb.right || r.bottom < cb.top || r.top > cb.bottom) return false; const h = document.elementFromPoint(x, y); return h && (h === n || h.contains(n) || n.contains(h)); }).slice(0, 700);
  for (let i = 0; i < onTop.length; i++) for (let j = i + 1; j < onTop.length; j++) { const a = onTop[i], b = onTop[j]; if (a.n === b.n || a.n.contains(b.n) || b.n.contains(a.n)) continue; const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top); if (w > 4 && h > 5) { if (getComputedStyle(a.n).display === 'inline' && a.n.parentElement === b.n.parentElement) continue; add('wordsOverWords', tag(a.n) + ' "' + a.n.textContent.trim().slice(0, 20) + '" × ' + tag(b.n) + ' "' + b.n.textContent.trim().slice(0, 20) + '"'); } }
  const res = {}; for (const k in out) res[k] = [...out[k]].slice(0, 40); return res;
}

export function looker(lab, title) {
  const agg = {}, pics = {};
  const L = {
    async at(page, screen, size, { scope = '', shot = true, audit = true } = {}) {
      if (audit) try {
        const r = await page.evaluate(auditPage, [scope, page.viewportSize().width < 1300]);
        for (const k in r) for (const v of r[k]) { const key = k + ' | ' + v.replace(/\d+\.\.\d+$/, ''); (agg[key] = agg[key] || []).push(size + '/' + screen); }
      } catch (e) { lab.note('audit failed at ' + size + '/' + screen + ': ' + e.message.split('\n')[0]); }
      if (shot) try { const buf = await page.screenshot({ type: 'jpeg', quality: 60, scale: 'css', timeout: 8000 }); (pics[size] = pics[size] || []).push([size + ' · ' + screen, buf, page.viewportSize()]); } catch (e) { lab.note('no picture ' + size + '/' + screen + ' ' + e.message.split('\n')[0]); }
    },
    async step(page, name, fn) { try { await fn(); return true; } catch (e) { lab.note('STEP ' + name + ' threw: ' + String(e.message || e).split('\n')[0]); return false; } },
    async sheets({ maxW = 1560, maxH = 1800, scale = {}, quality = 52 } = {}) {
      for (const size in pics) {
        const k = scale[size] || (size === 'laptop' ? .56 : size === 'desktop' ? .4 : size === 'ipadWide' ? .65 : size === 'ipad' ? .62 : size === 'sideways' ? .92 : .8);
        let rows = [], part = 0; const list = pics[size];
        const cell = list.map(([n, b, v]) => ({ n, b, w: Math.round(v.width * k), h: Math.round(v.height * k) }));
        const per = Math.max(1, Math.floor(maxW / (cell[0].w + 8))), down = Math.max(1, Math.floor(maxH / (cell[0].h + 26)));
        for (let i = 0; i < cell.length; i += per * down) {
          const some = cell.slice(i, i + per * down), p = await lab.browser.newPage({ viewport: { width: Math.min(per, some.length) * (cell[0].w + 8), height: Math.ceil(some.length / per) * (cell[0].h + 26) } });
          await p.setContent('<body style="margin:0;background:#444;font:14px sans-serif;color:#fff;display:flex;flex-wrap:wrap;gap:0 8px;align-content:flex-start">' + some.map(c => `<div style="width:${c.w}px;height:${c.h + 26}px"><div style="height:24px;line-height:24px;overflow:hidden">${c.n}</div><img style="width:${c.w}px;height:${c.h}px;display:block" src="data:image/jpeg;base64,${c.b.toString('base64')}"></div>`).join(''));
          await p.waitForTimeout(150); await lab.shot(p, title + '-' + size + '-' + (part++), { quality }); await p.close();
        }
      }
    },
    report() {
      const by = {}; for (const key in agg) { const [k, v] = key.split(' | '); (by[k] = by[k] || []).push([v, agg[key]]); }
      for (const k in by) { console.log('  ## ' + k + ' (' + by[k].length + ')'); for (const [v, where] of by[k].sort((a, b) => b[1].length - a[1].length).slice(0, 60)) console.log('     ' + v + '   @ ' + where.slice(0, 5).join(', ') + (where.length > 5 ? ' +' + (where.length - 5) : '')); }
    }
  };
  return L;
}

/* A pupil who has been here a while: papers with ordinary and very long names, one of them written on, hinted and marked. */
export async function livedIn(lab, { name = 'Caius Tan', subject = 'math' } = {}) {
  const kid = await lab.student({ name, level: 'P5' });
  const page = await lab.page({ user: kid, size: 'laptop' });
  const id = await lab.worksheet(kid, { name: 'P5 Mathematics Continual Assessment 2 (Paper 1, Booklet A and B) Nan Hua Primary School 2024 with corrections', pageCount: 3, subject });
  for (const [i, n] of ['Heat revision', 'Fractions drill', 'Light and shadows', 'Decimals and money word problems for the holidays', 'Angles'].entries()) await lab.worksheet(kid, { name: n, subject: i % 2 ? 'math' : 'science', pageCount: 1 });
  await page.evaluate(() => loadWorksheets()); await lab.wait(500);
  await lab.openWs(page, id);
  await lab.write(page, 1); await lab.write(page, 1, [[60, 300], [240, 310]]); await lab.write(page, 2);
  await page.evaluate(() => { openBuddy('marking'); runMarking(); });
  if (!await lab.until(page, () => marking.items.length >= 12 && !marking.running, null, 60000)) lab.note('marking did not finish', await page.evaluate(() => [marking.items.length, marking.running]));
  await page.evaluate(() => performSave()); await lab.wait(2500);
  await page.context().close();
  return { kid, id };
}
