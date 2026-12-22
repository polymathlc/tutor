// The crawler's eyes: what one screen, as it stands now, has wrong with it. Not a scenario file.
export const SIZES8 = [[360, 740], [390, 844], [844, 390], [744, 1133], [820, 1180], [1180, 820], [1366, 768], [1920, 1080]];
export const auditInit = () => {
  window.__shift = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => { if (e.value > .008) window.__shift.push([+e.value.toFixed(3), e.hadRecentInput ? 'after input' : '', (e.sources || []).slice(0, 3).map(s => { const n = s.node && (s.node.nodeType === 1 ? s.node : s.node.parentElement); return (n ? (n.id ? '#' + n.id : n.tagName + '.' + String(n.className).slice(0, 30)) : '?') + ' ' + Math.round(s.previousRect.top) + '→' + Math.round(s.currentRect.top); }).join(', ')]); })).observe({ type: 'layout-shift', buffered: true }); } catch { /* Safari has none */ }
  window.__audit = ({ touch = true, focus = false } = {}) => {
    const out = [], W = innerWidth, H = innerHeight, R = Math.round;
    const words = n => (n.getAttribute?.('aria-label') || n.textContent || n.value || n.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 26);
    const nm = n => { if (n.id) return '#' + n.id; const c = String(n.getAttribute('class') || '').trim().split(/\s+/).slice(0, 2).join('.'); let p = n.parentElement; while (p && !p.id) p = p.parentElement; return (p ? '#' + p.id + ' ' : '') + n.tagName.toLowerCase() + (c ? '.' + c : ''); };
    const add = (k, n, d) => out.push([k, nm(n), '“' + words(n) + '” ' + (d || '')]);
    const tops = [...document.querySelectorAll('.lpBack,.caLogBack,.pwa-sheet-backdrop,.adv-modal-backdrop,.lsBack,.lot-focusBack,.snipVeil,#wbEditor.open')].filter(n => n.checkVisibility()), top = tops.at(-1);
    const seen = n => (!top || top.contains(n) || !!n.closest('#toast')) && n.checkVisibility({ opacityProperty: true, visibilityProperty: true, checkOpacity: true, checkVisibilityCSS: true }) && !n.closest('[inert]');
    const clip = n => { let c = { l: 0, t: 0, r: W, b: H }, hard = { l: -1e9, t: -1e9, r: 1e9, b: 1e9 }, p = n, scrollX = false, scrollY = false;
      for (;;) { if (getComputedStyle(p).position === 'fixed') break; p = p.parentElement; if (!p || p === document.documentElement) break; const s = getComputedStyle(p); if (/hidden|auto|scroll|clip/.test(s.overflowX + s.overflowY)) { const r = p.getBoundingClientRect(); const sx = /auto|scroll/.test(s.overflowX), sy = /auto|scroll/.test(s.overflowY); if (sx) scrollX = true; if (sy) scrollY = true;
        if (s.overflowX !== 'visible') { c.l = Math.max(c.l, r.left); c.r = Math.min(c.r, r.right); if (!sx && !scrollX) { hard.l = Math.max(hard.l, r.left); hard.r = Math.min(hard.r, r.right); } } if (s.overflowY !== 'visible') { c.t = Math.max(c.t, r.top); c.b = Math.min(c.b, r.bottom); if (!sy && !scrollY) { hard.t = Math.max(hard.t, r.top); hard.b = Math.min(hard.b, r.bottom); } } } }
      return { c, hard, scrollX, scrollY }; };
    if (document.documentElement.scrollWidth > W + 1) out.push(['sideways', 'html', document.documentElement.scrollWidth + ' > ' + W]);
    document.querySelectorAll('main,.view.on,.modalCard,.modalBody,#buddyBody,.buddyPane.on,[role=dialog]').forEach(n => { if (seen(n) && n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(n).overflowX)) add('sideways', n, n.scrollWidth + ' in ' + n.clientWidth); });
    const sel = 'button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=switch],[role=menuitem],[role=radio],[contenteditable=true],[tabindex]:not([tabindex="-1"])';
    const ctl = [...document.querySelectorAll(sel)].filter(n => seen(n) && n.getBoundingClientRect().width > 0 && !n.closest('svg.overlay'));
    const vis = [];
    for (const n of ctl) {
      const r = n.getBoundingClientRect(), { c, hard, scrollX, scrollY } = clip(n), l = Math.max(r.left, c.l), t = Math.max(r.top, c.t), rr = Math.min(r.right, c.r), b = Math.min(r.bottom, c.b), a = Math.max(0, rr - l) * Math.max(0, b - t), full = r.width * r.height;
      const named = (n.getAttribute('aria-label') || '').trim() || (n.getAttribute('aria-labelledby') || '').split(' ').map(i => document.getElementById(i)?.textContent.trim()).join('') || (n.labels && [...n.labels].map(x => x.textContent.trim()).join('')) || (/^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName) ? '' : (n.textContent || '').trim()) || n.title || n.placeholder || n.querySelector?.('img[alt]')?.alt || (/submit|button/.test(n.type) && n.value);
      if (!named) add('no name', n, n.type || ''); else if (n.tagName !== 'INPUT' && !/\p{L}|\p{N}/u.test(String(named)) && !n.title) add('name is a sign', n, String(named));
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName) && touch && parseFloat(getComputedStyle(n).fontSize) < 16 && !/checkbox|radio|range|color|file/.test(n.type) && n.tagName !== 'SELECT') add('iPhone zooms in', n, getComputedStyle(n).fontSize);
      if (!scrollX && (r.right > Math.min(W, hard.r) + 2 || r.left < Math.max(0, hard.l) - 2)) add('off the side', n, R(r.left) + '..' + R(r.right) + ' of ' + W);
      if (!scrollY && (r.bottom > Math.min(H, hard.b) + 2 || r.top < Math.max(0, hard.t) - 2)) add('off the top or bottom', n, R(r.top) + '..' + R(r.bottom) + ' of ' + H);
      if (touch && Math.min(r.width, r.height) < 39.5 && !/checkbox|radio/.test(n.type) && !(n.tagName === 'A' && getComputedStyle(n).display === 'inline')) add('small to tap', n, R(r.width) + 'x' + R(r.height));
      if (touch && /checkbox|radio/.test(n.type)) { const lb = n.closest('label') || n.labels?.[0]; const q = (lb || n).getBoundingClientRect(); if (Math.min(q.width, q.height) < 39.5) add('small to tap', n, 'tick ' + R(q.width) + 'x' + R(q.height)); }
      if (full && a / full > .6 && !n.disabled) { const x = (l + rr) / 2, y = (t + b) / 2, h = document.elementFromPoint(x, y); if (h && h !== n && !n.contains(h) && !h.contains(n) && !(n.labels && [...n.labels].some(q => q.contains(h)))) add('covered', n, 'by ' + nm(h)); vis.push([n, { l, t, r: rr, b }]); }
      if (n.tagName === 'BUTTON' || n.tagName === 'SUMMARY') { const g = document.createRange(); g.selectNodeContents(n); const q = g.getBoundingClientRect(); if (n.textContent.trim() && (q.right > r.right + 2 || q.left < r.left - 2 || q.bottom > r.bottom + 3 || q.top < r.top - 3)) add('words leave the button', n, [R(q.left - r.left), R(q.right - r.right), R(q.top - r.top), R(q.bottom - r.bottom)].join(',')); }
    }
    vis.forEach(([a, p], i) => vis.slice(i + 1).forEach(([b, q]) => { if (a.contains(b) || b.contains(a)) return; const x = Math.min(p.r, q.r) - Math.max(p.l, q.l), y = Math.min(p.b, q.b) - Math.max(p.t, q.t); if (x > 3 && y > 3) add('overlap', a, 'with ' + nm(b) + ' ' + R(x) + 'x' + R(y)); }));
    /* ---- words ---- */
    const rgb = s => { const m = /rgba?\(([^)]+)\)/.exec(s); if (m) { const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; } const o = /color\(srgb ([^)]+)\)/.exec(s); if (o) { const v = o[1].split(/[ /]+/).filter(Boolean).map(Number); return [v[0] * 255, v[1] * 255, v[2] * 255, v[3] ?? 1]; } return null; };
    const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
    const mix = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
    const under = n => { const st = []; let p = n; while (p) { const s = getComputedStyle(p); if (s.backgroundImage !== 'none' && !/url\("?data:image\/svg/.test(s.backgroundImage)) return null; const c = rgb(s.backgroundColor); if (c && c[3] > 0) { st.push(c); if (c[3] >= .99) break; } p = p.parentElement; } let b = [255, 255, 255, 1]; for (const c of st.reverse()) b = mix(c, b); return b; };
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), texts = [];
    while (w.nextNode()) { const t = w.currentNode, n = t.parentElement; if (!t.data.trim() || !n || /SCRIPT|STYLE|OPTION|TEMPLATE|NOSCRIPT/.test(n.tagName) || n.closest('svg') || !seen(n)) continue; const g = document.createRange(); g.selectNodeContents(t); const r = g.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      const s = getComputedStyle(n), { c, hard } = clip(n); if (/inset\(50%|rect\(/.test(s.clipPath + s.clip)) continue; const size = parseFloat(s.fontSize);
      const ell = (q => { while (q && q !== document.body) { const z = getComputedStyle(q); if (z.textOverflow === 'ellipsis' && q.scrollWidth > q.clientWidth + 1) return 1; if (z.webkitLineClamp !== 'none' && z.webkitLineClamp && q.scrollHeight > q.clientHeight + 2) return 2; if (getComputedStyle(q).display.startsWith('block') && q !== n) break; q = q.parentElement; } return 0; })(n);
      if (ell) add('shortened …', n, n.closest('[title]') ? 'has a title' : ''); else if (r.right > hard.r + 2 || r.left < hard.l - 2 || r.bottom > hard.b + 3 || r.top < hard.t - 3) { if (Math.min(hard.r - hard.l, hard.b - hard.t) > 2) add('words cut off', n, [R(r.right - hard.r), R(r.bottom - hard.b)].join(',')); }
      if (size < 11.5) add('tiny words', n, size + 'px');
      if (!n.closest(':disabled,[aria-disabled=true]') && !/^[^\p{L}\p{N}]*$/u.test(t.data)) { const bg = under(n), fg = rgb(s.color); if (bg && fg) { let op = 1, q = n; while (q) { op *= +getComputedStyle(q).opacity; q = q.parentElement; } const f = mix([fg[0], fg[1], fg[2], fg[3] * op], bg), a = lum(f), b = lum(bg), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), need = size >= 24 || (size >= 18.6 && +s.fontWeight >= 700) ? 3 : 4.5; if (k < need - .02) add('pale words', n, k.toFixed(2) + ' ' + s.color + ' on ' + bg.slice(0, 3).map(R)); } }
      const L = Math.max(r.left, c.l), T = Math.max(r.top, c.t), RR = Math.min(r.right, c.r), B = Math.min(r.bottom, c.b); if (RR - L > 4 && B - T > 4 && texts.length < 500) texts.push([n, [...g.getClientRects()].slice(0, 6), { L, T, RR, B }]);
    }
    texts.forEach(([a, ra, ca], i) => { for (const [b, rb, cb] of texts.slice(i + 1)) { if (Math.min(ca.RR, cb.RR) - Math.max(ca.L, cb.L) < 4 || Math.min(ca.B, cb.B) - Math.max(ca.T, cb.T) < 4) continue; for (const p of ra) for (const q of rb) { const x = Math.min(p.right, q.right, ca.RR, cb.RR) - Math.max(p.left, q.left, ca.L, cb.L), top = Math.max(p.top, q.top, ca.T, cb.T), y = Math.min(p.bottom, q.bottom, ca.B, cb.B) - top; if (x > 5 && y > 7) { const hx = Math.max(p.left, q.left, ca.L, cb.L) + x / 2, h = document.elementFromPoint(hx, top + y / 2); if (h && (h === a || a.contains(h) || h.contains(a)) && (h === b || b.contains(h) || h.contains(b))) { add('words on words', a, 'with ' + nm(b) + ' “' + words(b) + '” ' + R(x) + 'x' + R(y)); return; } } } } });
    if (focus) { const st = document.createElement('style'); st.textContent = '*{transition:none!important;animation:none!important}'; document.head.append(st); const was = document.activeElement, look = n => { const s = getComputedStyle(n); return [s.outlineStyle === 'none' || !parseFloat(s.outlineWidth) ? '' : s.outlineWidth + s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor].join('|'); };
      ctl.filter(n => !n.disabled && n.tabIndex >= 0).slice(0, 120).forEach(n => { was?.blur?.(); document.activeElement?.blur?.(); const a = look(n); n.focus({ preventScroll: true, focusVisible: true }); if (document.activeElement === n && look(n) === a) add('focus not seen', n); }); document.activeElement?.blur?.(); if (was && was !== document.body) was.focus({ preventScroll: true }); st.remove(); }
    const open = [...document.querySelectorAll('.modalBack.open,.lpBack.open,.lsBack.open,[aria-modal=true]')].filter(n => n.checkVisibility());
    if (document.getElementById('app')?.inert && !open.length) out.push(['DEAD SCREEN', '#app', 'inert with no window open']);
    document.querySelectorAll('img').forEach(n => { if (seen(n) && !n.hasAttribute('alt')) add('picture with no alt', n); if (seen(n) && n.complete && !n.naturalWidth && n.getBoundingClientRect().width > 4) add('broken picture', n, n.src.slice(0, 60)); });
    return out;
  };
};
/* Walks the list of states on one page. tell(state) prints; sheets become one picture with four sizes. */
export async function crawl(lab, page, states, { sizes = SIZES8, touch = true, base = [1180, 820], tag = '', focusAt = 1366, pics = [[390, 844], [844, 390], [820, 1180], [1366, 768]], every = true, skip = /^$/ } = {}) {
  const all = new Map(), sheets = [];
  for (const s of states) {
    const [name, open, close, opt = {}] = s; if (skip.test(name)) continue;
    await page.setViewportSize({ width: base[0], height: base[1] }); await lab.wait(120);
    await page.evaluate(() => { window.__shift = []; });
    try { await open(page); } catch (e) { console.log('  !! could not open ' + name + ': ' + String(e.message).split('\n').slice(0, 3).join(' / ')); await lab.shot(page, tag + 'noopen-' + name); await close?.(page).catch(() => {}); await page.keyboard.press('Escape').catch(() => {}); continue; }
    await lab.wait(opt.wait || 350); const jumps = await page.evaluate(() => window.__shift).catch(() => []); if (jumps.length) lab.note(tag + name + ' JUMPS', jumps.slice(0, 6));
    const row = [];
    for (const [w, h] of [...sizes].sort((a, b) => (b[0] === base[0]) - (a[0] === base[0]))) {
      await page.setViewportSize({ width: w, height: h }); await lab.wait(130);
      let r = []; try { r = await page.evaluate(o => __audit(o), { touch: touch && w < 1300, focus: w === focusAt }); } catch (e) { console.log('  !! audit ' + name + ' ' + w + ': ' + e.message.split('\n')[0]); }
      for (const [k, el, d] of r) { const key = k + ' | ' + el; if (!all.has(key)) all.set(key, new Map()); const m = all.get(key); if (!m.has(name)) m.set(name, { d, w: new Set() }); m.get(name).w.add(w); }
      if (every && pics.some(p => p[0] === w && p[1] === h)) row.push([w, h, name, await page.screenshot({ type: 'jpeg', quality: 60, scale: 'css', timeout: 9000 }).catch(() => null)]);
    }
    if (row.length) sheets.push(row.filter(x => x[3]).sort((a, b) => a[0] - b[0]));
    await page.setViewportSize({ width: base[0], height: base[1] }); await lab.wait(100);
    try { await close?.(page); } catch (e) { console.log('  !! could not close ' + name + ': ' + String(e.message).split('\n').slice(0, 3).join(' / ')); await lab.shot(page, tag + 'noclose-' + name); await page.keyboard.press('Escape'); }
    await lab.wait(120); const dead = await page.evaluate(() => { const o = [...document.querySelectorAll('.modalBack.open,[aria-modal=true]')].filter(n => n.checkVisibility()).map(n => n.id || n.className); return { inert: document.getElementById('app').inert, open: o, at: document.activeElement.id || document.activeElement.className || document.activeElement.tagName }; }).catch(() => null);
    if (dead && dead.inert && !dead.open.length) lab.ok(tag + name + ': the screen is alive after it closes', false, dead); else if (dead?.open.length && !opt.stays) lab.note(tag + name + ' left open', dead);
  }
  console.log('  @@AUDIT ' + tag);
  for (const [k, m] of [...all].sort()) console.log('  @ ' + tag + k + ' | ' + [...m].slice(0, 4).map(([n, x]) => n + ' [' + [...x.w].join(',') + '] ' + x.d).join('  ;; ') + (m.size > 4 ? '  ;; +' + (m.size - 4) + ' more screens' : ''));
  for (let i = 0; i < sheets.length; i += 2) await sheet(lab, tag + sheets.slice(i, i + 2).map(r => r[0]?.[2]).join('+'), sheets.slice(i, i + 2));
}
export async function sheet(lab, name, rows, k = .5) {
  const p = await lab.browser.newPage({ viewport: { width: 1200, height: 800 } });
  await p.setContent('<style>body{margin:0;background:#667;display:inline-block;padding:6px}div{display:flex;gap:8px;align-items:flex-start;margin-bottom:8px}p{margin:0;color:#fff;font:12px sans-serif}</style>' + rows.map(r => '<div>' + r.map(([w, h, n, b]) => '<span><p>' + n + ' ' + w + '</p><img width=' + Math.round(w * k) + ' src="data:image/jpeg;base64,' + b.toString('base64') + '"></span>').join('') + '</div>').join(''));
  const b = await p.evaluate(async () => { await Promise.all([...document.images].map(i => i.decode())); const r = document.body.getBoundingClientRect(); return [Math.ceil(r.width), Math.ceil(r.height)]; });
  await p.setViewportSize({ width: b[0], height: b[1] }); await lab.shot(p, name, { quality: 62 }); await p.close();
}
