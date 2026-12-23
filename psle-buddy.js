'use strict';
/* Study Buddy for PSLE paper buyers (psle.html v1.0.0).
   Opens one exported PSLE sheet (a PDF made on polymathlc.com.sg/psle), lets the
   buyer write on it, and asks Study Buddy about the page in front of them.
   See the comment at the top of psle.html for how a buyer is signed in.        */
(() => {
  const VERSION = '1.1.0';
  const ENDPOINT = 'https://us-central1-mathgen--app.cloudfunctions.net/pslePortal';
  const PORTAL = 'https://polymathlc.com.sg/psle/';
  const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  // Chinese in a PDF often names a character map it does not carry: pdf.js is told where its own are.
  const PDFJS_FILES = { cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/', cMapPacked: true, standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/standard_fonts/' };
  const STORE = 'psle-buddy:';
  const SHEET_ID = /^[A-Za-z0-9_-]{22}$/;
  const KEY_RE = /^[A-Za-z0-9_-]{43}$/;
  const CODE_RE = /^[A-Z0-9]{4}-?[A-Z0-9]{4}$/;
  const MAX_LINES_PAGE = 400, MAX_POINTS_LINE = 3000, HISTORY = 6, MAX_IMAGE_CHARS = 1750000;
  const $ = id => document.getElementById(id);

  const WORDS = {
    'signed-out': 'Please sign in to your PSLE portal again.',
    'code-revoked': 'This access code has been switched off. Please contact Polymath.',
    'sheet-not-found': 'This sheet could not be found. Export it again from your PSLE portal.',
    'sheet-not-ready': 'This sheet is still being saved. Wait a moment, then reload this page.',
    'buddy-limit': 'You have used all of today\'s Study Buddy help. It comes back tomorrow.',
    'mark-limit': 'You have used all of today\'s markings. They come back tomorrow.',
    'ai-busy': 'Study Buddy is busy just now. Please try again in a moment.',
    'ai-unavailable': 'Study Buddy is not available just now.',
    'invalid-page': 'Study Buddy could not read this page. Please try again.',
    'too-many-attempts': 'Too many tries. Please wait a while and try again.',
    'temporarily-unavailable': 'Study Buddy could not answer just now. Please try again in a moment.',
    offline: 'You seem to be offline. Check your connection and try again.'
  };
  const say = code => WORDS[code] || 'Something went wrong. Please try again.';

  /* ---------- storage (this device only) ---------- */
  function local(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(STORE + key);
      if (value === null) localStorage.removeItem(STORE + key); else localStorage.setItem(STORE + key, value);
    } catch (e) { /* private mode or full: the page still works, it just forgets */ }
    return null;
  }
  function localJson(key, fallback) { try { const v = JSON.parse(local(key) || 'null'); return v == null ? fallback : v; } catch (e) { return fallback; } }

  /* ---------- the address: #s=CODE.KEY&w=SHEET&p=PAGE ---------- */
  function readHash() {
    const out = {};
    String(location.hash || '').replace(/^#/, '').split('&').forEach(part => {
      const i = part.indexOf('='); if (i < 1) return;
      let v = part.slice(i + 1); try { v = decodeURIComponent(v); } catch (e) { v = ''; }
      out[part.slice(0, i)] = v;
    });
    return out;
  }
  function sessionFrom(params) {
    if (params.s) {
      const dot = params.s.indexOf('.');
      const code = params.s.slice(0, dot).toUpperCase(), key = params.s.slice(dot + 1);
      if (dot > 0 && CODE_RE.test(code) && KEY_RE.test(key)) local('session', JSON.stringify({ code, key }));
    }
    const s = localJson('session', null);
    return s && CODE_RE.test(String(s.code || '')) && KEY_RE.test(String(s.key || '')) ? s : null;
  }

  const params = readHash();
  const sheetId = SHEET_ID.test(params.w || '') ? params.w : '';
  const session = sessionFrom(params);
  // The key leaves the address bar at once: a reload, a bookmark or a screenshot carries only the sheet.
  try { history.replaceState(null, '', location.pathname + location.search + (sheetId ? '#w=' + sheetId : '')); } catch (e) { /* old browser */ }

  /* ---------- state ---------- */
  const state = {
    pdf: null, sheet: null, pages: [], index: 0, zoom: Number(local('zoom')) || 1,
    tool: 'pen', ink: new Map(), chats: new Map(), working: new Map(), marks: new Map(), showMarks: local('showMarks') !== '0', marking: false,
    asking: false, thinking: 0, rendering: false, renderAgain: false
  };
  const canvas = $('pdfCanvas'), ink = $('inkCanvas'), markCanvas = $('markCanvas'), paper = $('paper');
  let stroke = null, saveTimer = null;
  const page = () => state.pages[state.index];

  function toast(text, ms = 3800) {
    const t = $('toast'); t.textContent = text; t.hidden = false;
    clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, ms);
  }

  async function request(body) {
    let response;
    try {
      response = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({ code: session.code, key: session.key }, body)), signal: AbortSignal.timeout ? AbortSignal.timeout(130000) : undefined });
    } catch (e) { return { ok: false, error: 'offline' }; }
    let data = null; try { data = await response.json(); } catch (e) { /* not JSON */ }
    if (!data) return { ok: false, error: 'server' };
    // problems[0] on 'ai-busy' is the real reason (e.g. timeout), shown small so a
    // screenshot of the message says what went wrong.
    if (!response.ok || data.ok === false) return { ok: false, error: data.error || 'server', reason: Array.isArray(data.problems) ? String(data.problems[0] || '').slice(0, 30) : '' };
    return data;
  }

  /* ---------- the sign-in gate ---------- */
  function gate(title, text, href, label) {
    $('notice').hidden = true;
    $('workspace').hidden = true;
    $('gate').hidden = false;
    $('gateTitle').textContent = title;
    $('gateText').textContent = text;
    $('gateGo').href = href || PORTAL;
    $('gateGo').textContent = label || 'Go to my PSLE portal';
  }

  /* ---------- ink (kept per sheet, per page, on this device) ---------- */
  const round = n => Math.round(n * 10000) / 10000;
  const list = v => (Array.isArray(v) ? v : null);
  // What this device keeps of a sheet, each under its own name: how a page is written down, and how it is read back.
  const KEPT = {
    ink: { map: state.ink, out: lines => (lines.length ? lines.map(l => ({ tool: l.tool, points: l.points.map(pt => [round(pt[0]), round(pt[1])]) })) : undefined), read: list },
    chat: { map: state.chats, out: chat => (chat.length ? chat.slice(-30) : undefined), read: v => (Array.isArray(v) ? v.slice(-30) : null) },
    work: { map: state.working, out: text => text || undefined, read: v => (typeof v === 'string' ? v : null) },
    marks: { map: state.marks, out: m => m || undefined, read: v => cleanResult(v) }
  };
  const seen = {};              // each as this window last read or wrote it
  const SAVES_KEPT = 12;        // how many saves a kept sheet names
  const joined = {};            // the saves of both, after two in the same instant
  const wrote = {};             // the last few this window read or wrote, by the name of the save
  function pagesIn(text) { try { const v = JSON.parse(text || 'null'); return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => /^\d+$/.test(k))) : {}; } catch (e) { return {}; } }
  // The saves a kept sheet has in it, oldest first.
  function savesIn(text) { try { const v = JSON.parse(text || 'null'); return v && Array.isArray(v._v) ? v._v.map(String) : []; } catch (e) { return []; } }
  function remember(kind, text) {
    const id = savesIn(text).pop(); seen[kind] = text; if (!id) return;
    const kept = (wrote[kind] = (wrote[kind] || []).filter(w => w.id !== id)); kept.push({ id, text }); kept.splice(0, kept.length - SAVES_KEPT);
  }
  function loadInk() { takeOthers(); }
  /* The same sheet can be open in two windows. Whatever another one has saved since
     this one last looked is taken in, page by page: a page not touched here becomes
     theirs; one written on in both keeps the lines (and messages) of both, less what
     either of them rubbed out. When two windows save in the same instant the later
     save does not have the earlier one in it (`_v` says which it has): it is
     compared with what both had before, or this window's line would read as rubbed
     out by the other, and both are saved again. Returns true when something new came. */
  function takeOthers() {
    let news = false;
    Object.keys(KEPT).forEach(kind => {
      const { map, out, read } = KEPT[kind], now = local(kind + ':' + sheetId);
      if (now == null || now === seen[kind]) return;      // nothing kept, or nothing new
      const has = savesIn(now), had = savesIn(seen[kind]), last = had[had.length - 1];
      // Only the last SAVES_KEPT are named. A full list with none of ours in it is a sheet saved many times
      // since (this tab was asleep), not one saved in the same instant: it is newer than what is here.
      const apart = !!last && has.length > 0 && !has.includes(last) && (has.length < SAVES_KEPT || had.some(id => has.includes(id)));
      const before = apart ? (wrote[kind] || []).filter(w => has.includes(w.id)).pop() : null;
      const theirs = pagesIn(now), base = pagesIn(apart ? before && before.text : seen[kind]);
      const all = apart ? [...new Set(had.concat(has))] : null;
      remember(kind, now); if (all) { joined[kind] = all; saveSoon(); }
      new Set(Object.keys(theirs).concat(Object.keys(base))).forEach(k => {
        const p = Number(k), mine = map.get(p), text = v => JSON.stringify(v) || '';
        const was = text(base[k]), is = text(theirs[k]), here = text(mine === undefined || mine === null ? undefined : out(mine));
        if (is === was || is === here) return;
        const got = theirs[k] === undefined ? null : read(theirs[k]);
        if (here === was && !(stroke && kind === 'ink')) {      // (a line being drawn stays the line being drawn)
          news = true;
          if (Array.isArray(mine)) mine.splice(0, mine.length, ...(got || []));     // the same list: a reply may be waiting to go in it
          else if (got) map.set(p, got); else map.delete(p);
        } else if (Array.isArray(mine)) {
          const old = new Set((list(base[k]) || []).map(text)), kept = new Set((list(theirs[k]) || []).map(text)), have = new Set((out(mine) || []).map(text));
          const written = out(mine) || [], stay = mine.filter((v, i) => !written[i] || !old.has(text(written[i])) || kept.has(text(written[i])));
          const more = (got || []).filter(v => !old.has(text(v)) && !have.has(text(v)));
          news = true; mine.splice(0, mine.length, ...stay, ...more);
        }
      });
    });
    return news;
  }
  function showOthers() {
    if (!takeOthers() || !state.pages.length || $('workspace').hidden) return;
    const work = state.working.get(page()) || '';
    if ($('working').value.trim() !== work) $('working').value = work;
    if (!state.rendering) { paintInk(); paintMarks(); }
    drawChat(); syncMarkBar();
  }
  function saveNow() {
    clearTimeout(saveTimer); saveTimer = null;
    showOthers();
    Object.keys(KEPT).forEach(kind => {
      const { map, out } = KEPT[kind], name = kind + ':' + sheetId, pages = {};
      map.forEach((v, p) => { const o = v && out(v); if (o) pages[p] = o; });
      const before = local(name), some = Object.keys(pages).length > 0;
      if (!joined[kind] && JSON.stringify(pagesIn(before)) === JSON.stringify(pages)) { remember(kind, before); return; }
      const text = JSON.stringify(Object.assign(pages, { _v: (joined[kind] || savesIn(before)).slice(1 - SAVES_KEPT).concat(Date.now().toString(36) + Math.random().toString(36).slice(2, 7)) }));
      local(name, text); remember(kind, local(name)); delete joined[kind];
      if (kind === 'ink' && seen.ink === before && some && before !== text) toast('This device is out of space, so your writing may not be kept.');
    });
  }
  function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); }
  // The last line before the page is closed or put away does not wait for the timer.
  const saveIfWaiting = () => { if (saveTimer) saveNow(); };
  window.addEventListener('pagehide', saveIfWaiting);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveIfWaiting(); else showOthers(); });
  window.addEventListener('storage', event => { if (event.key && Object.keys(KEPT).some(kind => event.key === STORE + kind + ':' + sheetId)) showOthers(); });
  function linesOf(p) { if (!state.ink.has(p)) state.ink.set(p, []); return state.ink.get(p); }
  function paintInk() {
    const ctx = ink.getContext('2d');
    ctx.clearRect(0, 0, ink.width, ink.height);
    const scale = ink.width / 1000;
    for (const line of state.ink.get(page()) || []) {
      const hi = line.tool === 'highlighter';
      ctx.strokeStyle = hi ? 'rgba(251,196,39,.38)' : '#176b50';
      ctx.lineWidth = (hi ? 16 : 2.6) * scale * 1.4;
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      line.points.forEach((pt, i) => { const x = pt[0] * ink.width, y = pt[1] * ink.height; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.stroke();
    }
  }
  function pointOf(event) {
    const r = ink.getBoundingClientRect();
    return [Math.max(0, Math.min(1, (event.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (event.clientY - r.top) / r.height))];
  }
  function eraseAt(pt) {
    const lines = linesOf(page());
    const r = ink.getBoundingClientRect(), radius = 14;
    const near = line => line.points.some(q => Math.hypot((q[0] - pt[0]) * r.width, (q[1] - pt[1]) * r.height) < radius);
    const keep = lines.filter(l => !near(l));
    if (keep.length !== lines.length) { state.ink.set(page(), keep); paintInk(); saveSoon(); }
  }
  ink.addEventListener('pointerdown', event => {
    if (state.rendering || !state.pdf || state.tool === 'scroll' || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    ink.setPointerCapture(event.pointerId);
    const pt = pointOf(event);
    if (state.tool === 'eraser') { stroke = { erase: true }; eraseAt(pt); return; }
    stroke = { tool: state.tool, points: [pt] };
    const lines = linesOf(page());
    if (lines.length >= MAX_LINES_PAGE) lines.shift();
    lines.push(stroke);
  });
  ink.addEventListener('pointermove', event => {
    if (!stroke) return;
    const pt = pointOf(event);
    if (stroke.erase) { eraseAt(pt); return; }
    if (stroke.points.length < MAX_POINTS_LINE) stroke.points.push(pt);
    paintInk();
  });
  function endStroke() {
    if (!stroke) return;
    if (!stroke.erase && stroke.points.length === 1) { const p0 = stroke.points[0]; stroke.points.push([p0[0] + 0.001, p0[1] + 0.001]); paintInk(); }
    stroke = null; saveSoon();
  }
  ink.addEventListener('pointerup', endStroke);
  ink.addEventListener('pointercancel', endStroke);

  function setTool(tool) {
    state.tool = tool;
    document.querySelectorAll('.tool').forEach(b => { const on = b.dataset.tool === tool; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
    paper.classList.toggle('scrolling', tool === 'scroll');
  }
  document.querySelectorAll('.tool').forEach(b => { b.onclick = () => setTool(b.dataset.tool); });
  // What 🗑 Clear took off, page by page: Undo on another page must never find it.
  const cleared = new Map();
  $('undo').onclick = () => {
    const p = page(), lines = linesOf(p), kept = cleared.get(p) || [];
    if (lines.length) lines.pop();
    else if (kept.length) lines.push(...kept.pop());
    else return;
    paintInk(); saveSoon();
  };
  $('clear').onclick = () => {
    const p = page(), lines = linesOf(p); if (!lines.length) return;
    cleared.set(p, (cleared.get(p) || []).concat([lines.splice(0, lines.length)]));
    paintInk();
    state.marks.delete(p); paintMarks(); syncMarkBar(); saveSoon();
    toast('Page cleared. Tap Undo to bring your writing back.');
  };

  /* ---------- pages ---------- */
  async function render() {
    if (!state.pdf) return;
    if (state.rendering) { state.renderAgain = true; return; }
    state.rendering = true;
    try {
      const pdfPage = await state.pdf.getPage(page());
      const base = pdfPage.getViewport({ scale: 1 });
      const room = Math.max(280, $('paperScroll').clientWidth - 22);
      const cssWidth = Math.round(Math.min(room, 1100) * state.zoom);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const viewport = pdfPage.getViewport({ scale: (cssWidth / base.width) * dpr });
      canvas.width = ink.width = markCanvas.width = Math.round(viewport.width);
      canvas.height = ink.height = markCanvas.height = Math.round(viewport.height);
      const cssHeight = Math.round(cssWidth * base.height / base.width);
      [canvas, ink, markCanvas].forEach(c => { c.style.width = cssWidth + 'px'; c.style.height = cssHeight + 'px'; });
      paper.style.width = cssWidth + 'px';
      await pdfPage.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      paintInk();
      paintMarks();
    } catch (e) {
      toast('This page could not be drawn. Try the next one.');
    } finally {
      state.rendering = false;
      if (state.renderAgain) { state.renderAgain = false; render(); }
    }
    $('previous').disabled = state.index === 0;
    $('next').disabled = state.index === state.pages.length - 1;
    $('pageSelect').value = String(state.index);
  }
  function go(index) {
    if (index < 0 || index >= state.pages.length || index === state.index) return;
    state.working.set(page(), $('working').value.trim()); saveSoon();
    state.index = index;
    local('page:' + sheetId, String(index));
    $('working').value = state.working.get(page()) || '';
    $('paperScroll').scrollTop = 0;
    render();
    drawChat();
    syncMarkBar();
  }
  $('previous').onclick = () => go(state.index - 1);
  $('next').onclick = () => go(state.index + 1);
  $('pageSelect').onchange = () => go(Number($('pageSelect').value));
  $('zoomIn').onclick = () => { state.zoom = Math.min(2.5, Math.round((state.zoom + 0.25) * 100) / 100); local('zoom', String(state.zoom)); render(); };
  $('zoomOut').onclick = () => { state.zoom = Math.max(0.6, Math.round((state.zoom - 0.25) * 100) / 100); local('zoom', String(state.zoom)); render(); };
  $('working').addEventListener('input', () => { state.working.set(page(), $('working').value.trim()); saveSoon(); });
  let resizeTimer = null;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(render, 200); });

  /* ---------- Study Buddy ---------- */
  function chatOf(p) { if (!state.chats.has(p)) state.chats.set(p, []); return state.chats.get(p); }
  function bubble(text, kind) {
    const node = document.createElement('div');
    node.className = 'message ' + kind;
    node.textContent = text;
    $('conversation').appendChild(node);
    node.scrollIntoView({ block: 'nearest' });
    return node;
  }
  function drawChat() {
    const box = $('conversation');
    box.textContent = '';
    const list = state.chats.get(page()) || [];
    bubble('Page ' + (state.index + 1) + ' of ' + state.pages.length, 'note');
    if (!list.length) bubble('Have a go at the questions on this page. Write on the sheet, then ask me for a hint or a check whenever you need one.', 'buddy');
    list.forEach(m => { if (m.role === 'mark') markCard(cleanResult(m.result)); else bubble(m.text, m.role === 'student' ? 'student' : 'buddy'); });
    if (state.thinking === page()) dots();
  }
  // The dots under a question that is still being answered. They come back with its page.
  function dots() { bubble('', 'buddy typing').innerHTML = '<span>•</span><span>•</span><span>•</span>'; }
  function thinking(p) {
    state.thinking = p;
    if (p) dots(); else $('conversation').querySelectorAll('.typing').forEach(n => n.remove());
  }
  // A page the student has left shows nothing of its own, so it is said over the one they are on.
  function notDone(r, p) {
    const text = say(r.error) + (r.reason ? ' (' + r.reason + ')' : '');
    if (page() === p) bubble(text, 'error'); else toast(text);
    if (r.error === 'signed-out' || r.error === 'code-revoked') signedOut(r.error);
  }
  // The page as the buyer sees it, writing included: what Study Buddy reads.
  function snapshot() {
    let width = Math.min(1100, canvas.width), quality = 0.72;
    for (let tries = 0; tries < 5; tries++) {
      const shot = document.createElement('canvas');
      const scale = width / canvas.width;
      shot.width = Math.round(canvas.width * scale); shot.height = Math.round(canvas.height * scale);
      const ctx = shot.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, shot.width, shot.height);
      ctx.drawImage(canvas, 0, 0, shot.width, shot.height);
      ctx.drawImage(ink, 0, 0, shot.width, shot.height);
      const url = shot.toDataURL('image/jpeg', quality);
      if (url.length <= MAX_IMAGE_CHARS) return url;
      width = Math.round(width * 0.8); quality = Math.max(0.5, quality - 0.08);
    }
    return '';
  }
  function setBusy(on) {
    state.asking = on;
    ['ask', 'hint', 'check', 'explain', 'markPage'].forEach(id => { $(id).disabled = on; });
  }
  async function ask(message, typed) {
    if (state.asking || !state.pdf) return;
    setBusy(true);                       // before any wait: a second question must not slip in beside this one
    while (state.rendering) await new Promise(r => setTimeout(r, 30));
    const p = page(), giveBack = () => { if (typed && !$('question').value.trim()) $('question').value = message; };
    const image = snapshot();
    if (!image) { setBusy(false); giveBack(); toast(say('invalid-page')); return; }
    state.working.set(p, $('working').value.trim());
    const history = chatOf(p).slice(-HISTORY).map(m => ({ role: m.role === 'student' ? 'student' : 'buddy', text: String(m.role === 'mark' ? markSummary(m.result) : m.text).slice(0, 2000) }));
    // On its page at once, so that it is still there when the student turns away and back before the reply.
    const mine = { role: 'student', text: message };
    chatOf(p).push(mine); if (chatOf(p).length > 30) chatOf(p).shift();
    saveSoon(); bubble(message, 'student'); thinking(p);
    const r = await request({ action: 'sheetAsk', sheet: sheetId, page: p, image, message: message.slice(0, 1000), working: (state.working.get(p) || '').slice(0, 2000), history });
    thinking(0);
    setBusy(false);
    const chat = chatOf(p);
    if (!r.ok) {
      // An unanswered question is not part of the talk Study Buddy is sent next time.
      const at = chat.indexOf(mine); if (at >= 0) { chat.splice(at, 1); saveSoon(); }
      giveBack(); notDone(r, p); return;
    }
    chat.push({ role: 'buddy', text: r.text });
    while (chat.length > 30) chat.shift();
    saveSoon();
    if (page() === p) bubble(r.text, 'buddy');
  }
  $('askForm').onsubmit = event => {
    event.preventDefault();
    const t = $('question').value.trim(); if (!t || state.asking || !state.pdf) return;      // still thinking: it stays in the box
    $('question').value = ''; ask(t, true);
  };
  $('question').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('askForm').requestSubmit(); } });
  $('hint').onclick = () => ask('Give me one small hint for the question I am working on, on this page.');
  $('check').onclick = () => ask('Check my working on this page and tell me one thing to improve. Ask me which question if it is unclear.');
  $('explain').onclick = () => ask('Explain the science idea behind the question I am working on, on this page, without giving me the answer.');

  /* ---------- ✅ Mark this page (v1.1.0) ----------
     Study Buddy's own ✅ Mark my work, one page at a time: pslePortal sheetMark marks
     every question on the page against the PSLE key of THAT page (the browser never
     sees or sends the key). Ticks and crosses go on #markCanvas, a layer of their own,
     so the next mark or question reads the page and the writing WITHOUT them. A
     question left blank comes back with a nudge to start, never its answer.
     Everything shown is written with textContent. */
  const VERDICT_WORD = { correct: 'Correct', partial: 'Partly right', wrong: 'Not quite' };
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const str = (v, cap) => String(v == null ? '' : v).slice(0, cap);
  // What is kept and drawn: the server's reply, checked again (it is also read back
  // from this device's storage, which anything on the device can change).
  function cleanResult(r) {
    if (!r || typeof r !== 'object' || !Array.isArray(r.questions)) return null;
    const questions = r.questions.slice(0, 30).filter(q => q && typeof q === 'object').map(q => ({
      number: str(q.number, 12), verdict: ['correct', 'partial', 'wrong'].includes(q.verdict) ? q.verdict : '',
      got: Math.max(0, num(q.got)), total: Math.max(0, num(q.total)), question: str(q.question, 300),
      studentAnswer: str(q.studentAnswer, 400), answer: str(q.answer, 500), explanation: str(q.explanation, 600),
      feedback: str(q.feedback, 500), keyed: q.keyed === true,
      at: Array.isArray(q.at) && q.at.length === 2 && q.at.every(v => Number.isFinite(Number(v)) && v >= 0 && v <= 1000) ? [Number(q.at[0]), Number(q.at[1])] : null
    }));
    const tried = questions.filter(q => q.verdict);
    return { at: num(r.at) || Date.now(), questions,
      got: tried.reduce((a, q) => a + q.got, 0), triedTotal: tried.reduce((a, q) => a + q.total, 0),
      total: questions.reduce((a, q) => a + q.total, 0), attempted: tried.length };
  }
  const marksText = (got, total) => (Math.round(got * 10) / 10) + '/' + (Math.round(total * 10) / 10);
  // The card as one line, for Study Buddy's chat history: it can then talk about the marking.
  function markSummary(m) {
    if (!m || !m.questions) return 'Marked this page.';
    if (!m.questions.length) return 'Marked this page: no questions found on it.';
    return 'Marked this page: ' + marksText(m.got, m.triedTotal) + ' on the questions tried. ' + m.questions.map(q =>
      'Q' + q.number + ' ' + (q.verdict ? q.verdict + ' ' + marksText(q.got, q.total) : 'not tried')).join('; ') + '.';
  }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function markCard(m) {
    if (!m) return null;
    const card = el('div', 'message markCard');
    const head = el('div', 'markHead');
    head.appendChild(el('b', '', '✅ Page marked'));
    if (m.attempted) head.appendChild(el('span', 'markScore', marksText(m.got, m.triedTotal) + ' marks'));
    card.appendChild(head);
    if (!m.questions.length) card.appendChild(el('p', 'markNote', 'I could not find a question on this page to mark.'));
    else {
      const blank = m.questions.length - m.attempted;
      card.appendChild(el('p', 'markNote', m.attempted
        ? 'You tried ' + m.attempted + ' of ' + m.questions.length + ' question' + (m.questions.length === 1 ? '' : 's') + ' here.' + (blank ? ' The ones left blank have a tip to start, not the answer.' : '')
        : 'Nothing written on this page yet. Here is how to start each question.'));
    }
    m.questions.forEach(q => {
      const row = el('details', 'markRow ' + (q.verdict || 'blank'));
      if (q.verdict && q.verdict !== 'correct') row.open = true;
      const sum = el('summary');
      sum.appendChild(el('span', 'markIcon', q.verdict === 'correct' ? '✓' : q.verdict === 'partial' ? '◐' : q.verdict === 'wrong' ? '✗' : '○'));
      sum.appendChild(el('span', 'markQ', 'Q' + (q.number || '?')));
      sum.appendChild(el('span', 'markWord', q.verdict ? VERDICT_WORD[q.verdict] : 'Not tried yet'));
      if (q.verdict) sum.appendChild(el('span', 'markPts', marksText(q.got, q.total)));
      row.appendChild(sum);
      const body = el('div', 'markBody');
      if (q.verdict) {
        if (q.studentAnswer) body.appendChild(el('p', '', 'You wrote: ' + q.studentAnswer));
        if (q.feedback) body.appendChild(el('p', '', q.feedback));
        if (q.verdict !== 'correct' && q.answer) body.appendChild(el('p', 'markAns', 'Answer: ' + q.answer));
        if (q.verdict !== 'correct' && q.explanation) body.appendChild(el('p', 'markWhy', q.explanation));
      } else body.appendChild(el('p', '', q.explanation || 'Have a go first, then mark the page again.'));
      row.appendChild(body);
      card.appendChild(row);
    });
    $('conversation').appendChild(card);
    card.scrollIntoView({ block: 'nearest' });
    return card;
  }
  // Ticks and crosses at each answer, in the teacher's red, on their own layer.
  function paintMarks() {
    const ctx = markCanvas.getContext('2d');
    ctx.clearRect(0, 0, markCanvas.width, markCanvas.height);
    const m = state.marks.get(page());
    if (!m || !state.showMarks) return;
    const W = markCanvas.width, H = markCanvas.height, s = W / 1000;
    ctx.lineCap = ctx.lineJoin = 'round';
    for (const q of m.questions) {
      if (!q.verdict || !q.at) continue;
      const x = Math.min(W - 70 * s, q.at[1] / 1000 * W + 14 * s), y = q.at[0] / 1000 * H;
      ctx.strokeStyle = ctx.fillStyle = q.verdict === 'correct' ? '#1a7f37' : q.verdict === 'partial' ? '#c26a00' : '#c62828';
      ctx.lineWidth = 4 * s;
      ctx.beginPath();
      if (q.verdict === 'wrong') {
        ctx.moveTo(x, y - 12 * s); ctx.lineTo(x + 22 * s, y + 10 * s);
        ctx.moveTo(x + 22 * s, y - 12 * s); ctx.lineTo(x, y + 10 * s);
      } else {
        ctx.moveTo(x, y); ctx.lineTo(x + 8 * s, y + 10 * s); ctx.lineTo(x + 26 * s, y - 16 * s);
        if (q.verdict === 'partial') { ctx.moveTo(x + 6 * s, y - 10 * s); ctx.lineTo(x + 18 * s, y + 4 * s); }
      }
      ctx.stroke();
      ctx.font = '600 ' + Math.round(15 * s) + 'px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(marksText(q.got, q.total), x + 30 * s, y - 2 * s);
    }
  }
  function syncMarkBar() {
    const m = state.marks.get(page());
    const has = !!(m && m.questions.some(q => q.verdict && q.at));
    $('markToggle').hidden = !has;
    $('markToggle').textContent = state.showMarks ? 'Hide ticks' : 'Show ticks';
    $('markPage').textContent = m ? '✅ Mark this page again' : '✅ Mark this page';
  }
  async function markThisPage() {
    if (state.asking || !state.pdf) return;
    setBusy(true);
    while (state.rendering) await new Promise(r => setTimeout(r, 30));
    const p = page(), image = snapshot();
    if (!image) { setBusy(false); toast(say('invalid-page')); return; }
    state.working.set(p, $('working').value.trim());
    $('markPage').textContent = 'Marking…';
    thinking(p);
    const r = await request({ action: 'sheetMark', sheet: sheetId, page: p, image, working: (state.working.get(p) || '').slice(0, 2000) });
    thinking(0);
    setBusy(false);
    if (!r.ok) { syncMarkBar(); notDone(r, p); return; }
    const result = cleanResult(Object.assign({ at: Date.now() }, r));
    if (!result) { syncMarkBar(); notDone({ error: 'invalid-page' }, p); return; }
    const chat = chatOf(p);
    state.marks.set(p, result);
    chat.push({ role: 'mark', result });
    while (chat.length > 30) chat.shift();
    saveSoon();
    if (page() !== p) return;
    state.showMarks = true; local('showMarks', '1');
    paintMarks();
    syncMarkBar();
    markCard(result);
  }
  $('markPage').onclick = markThisPage;
  $('markToggle').onclick = () => {
    state.showMarks = !state.showMarks; local('showMarks', state.showMarks ? '1' : '0');
    paintMarks(); syncMarkBar();
  };

  function signedOut(code) {
    local('session', null);
    gate(code === 'code-revoked' ? 'This access code is switched off' : 'Please sign in again',
      say(code), PORTAL + '#sb=' + sheetId, 'Sign in to the PSLE portal');
  }

  /* ---------- start ---------- */
  function base64ToBytes(b64) {
    const bin = atob(b64), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function waitFor(test, ms) { const end = Date.now() + ms; while (!test() && Date.now() < end) await new Promise(r => setTimeout(r, 50)); return test(); }
  async function boot() {
    if (!sheetId) { gate('Open a sheet from your PSLE portal', 'Export a paper on your PSLE portal and it opens here, ready to write on with Study Buddy.', PORTAL, 'Go to my PSLE portal'); return; }
    if (!session) { gate('Sign in to open this sheet', 'This sheet is from the Polymath PSLE portal. Sign in there with your email and access code, and it opens here.', PORTAL + '#sb=' + sheetId, 'Sign in to the PSLE portal'); return; }
    $('backLink').href = $('portalLink').href = PORTAL;
    const r = await request({ action: 'sheetOpen', sheet: sheetId });
    if (!r.ok) {
      if (r.error === 'signed-out' || r.error === 'code-revoked') { signedOut(r.error); return; }
      $('notice').textContent = say(r.error);
      return;
    }
    state.sheet = r.sheet;
    document.title = r.sheet.title + ' · Study Buddy';
    $('title').textContent = r.sheet.title;
    if (!(await waitFor(() => window.pdfjsLib, 15000))) { $('notice').textContent = 'The PDF reader could not load. Refresh this page to try again.'; return; }
    pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
    try { state.pdf = await pdfjsLib.getDocument({ data: base64ToBytes(r.pdf), isEvalSupported: false, ...PDFJS_FILES }).promise; }
    catch (e) { $('notice').textContent = 'This sheet could not be opened. Export it again from your PSLE portal.'; return; }
    const keyPages = new Set(r.sheet.keyPages || []);
    // The answer-key pages stay in the file (they print) but never show here.
    for (let n = 1; n <= state.pdf.numPages; n++) if (!keyPages.has(n)) state.pages.push(n);
    if (!state.pages.length) { $('notice').textContent = 'This sheet has no question pages.'; return; }
    $('pageSelect').innerHTML = state.pages.map((n, i) => '<option value="' + i + '">Page ' + (i + 1) + ' of ' + state.pages.length + '</option>').join('');
    loadInk();
    const wanted = Number(params.p) > 0 ? state.pages.indexOf(Number(params.p)) : Number(local('page:' + sheetId)) || 0;
    state.index = Math.max(0, Math.min(state.pages.length - 1, wanted < 0 ? 0 : wanted));
    $('working').value = state.working.get(page()) || '';
    $('notice').textContent = 'Write on the sheet with your finger, a stylus or the mouse. Ask Study Buddy whenever you are stuck.' + (keyPages.size ? ' The answer key pages are hidden here.' : '');
    $('workspace').hidden = false;
    await render();
    drawChat();
    syncMarkBar();
  }
  window.PsleBuddy = { VERSION, cleanResult, markSummary };
  boot();
})();
