'use strict';
/* Study Buddy for PSLE paper buyers (psle.html v1.0.0).
   Opens one exported PSLE sheet (a PDF made on polymathlc.com.sg/psle), lets the
   buyer write on it, and asks Study Buddy about the page in front of them.
   See the comment at the top of psle.html for how a buyer is signed in.        */
(() => {
  const VERSION = '1.0.1';
  const ENDPOINT = 'https://us-central1-mathgen--app.cloudfunctions.net/pslePortal';
  const PORTAL = 'https://polymathlc.com.sg/psle/';
  const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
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
    tool: 'pen', ink: new Map(), chats: new Map(), working: new Map(),
    asking: false, rendering: false, renderAgain: false
  };
  const canvas = $('pdfCanvas'), ink = $('inkCanvas'), paper = $('paper');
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
  function loadInk() {
    const saved = localJson('ink:' + sheetId, {});
    Object.keys(saved).forEach(p => { if (Array.isArray(saved[p])) state.ink.set(Number(p), saved[p]); });
    const chats = localJson('chat:' + sheetId, {});
    Object.keys(chats).forEach(p => { if (Array.isArray(chats[p])) state.chats.set(Number(p), chats[p].slice(-30)); });
    const work = localJson('work:' + sheetId, {});
    Object.keys(work).forEach(p => { if (typeof work[p] === 'string') state.working.set(Number(p), work[p]); });
  }
  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const round = n => Math.round(n * 10000) / 10000;
      const inkOut = {};
      state.ink.forEach((lines, p) => { if (lines.length) inkOut[p] = lines.map(l => ({ tool: l.tool, points: l.points.map(pt => [round(pt[0]), round(pt[1])]) })); });
      const before = local('ink:' + sheetId);
      local('ink:' + sheetId, JSON.stringify(inkOut));
      if (local('ink:' + sheetId) === before && Object.keys(inkOut).length && before !== JSON.stringify(inkOut)) toast('This device is out of space, so your writing may not be kept.');
      const chatOut = {}; state.chats.forEach((list, p) => { if (list.length) chatOut[p] = list.slice(-30); });
      local('chat:' + sheetId, JSON.stringify(chatOut));
      const workOut = {}; state.working.forEach((t, p) => { if (t) workOut[p] = t; });
      local('work:' + sheetId, JSON.stringify(workOut));
    }, 400);
  }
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
  $('undo').onclick = () => { const lines = state.ink.get(page()); if (lines && lines.length) { lines.pop(); paintInk(); saveSoon(); } };
  $('clear').onclick = () => {
    const lines = state.ink.get(page()); if (!lines || !lines.length) return;
    const kept = lines.slice();
    state.ink.set(page(), []); paintInk(); saveSoon();
    toast('Page cleared. Tap Undo to bring it back.');
    $('undo').onclick = () => { if (!(state.ink.get(page()) || []).length) { state.ink.set(page(), kept); paintInk(); saveSoon(); } $('undo').onclick = undoOne; };
  };
  const undoOne = () => { const lines = state.ink.get(page()); if (lines && lines.length) { lines.pop(); paintInk(); saveSoon(); } };
  $('undo').onclick = undoOne;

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
      canvas.width = ink.width = Math.round(viewport.width);
      canvas.height = ink.height = Math.round(viewport.height);
      const cssHeight = Math.round(cssWidth * base.height / base.width);
      [canvas, ink].forEach(c => { c.style.width = cssWidth + 'px'; c.style.height = cssHeight + 'px'; });
      paper.style.width = cssWidth + 'px';
      await pdfPage.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      paintInk();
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
    list.forEach(m => bubble(m.text, m.role === 'student' ? 'student' : 'buddy'));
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
    ['ask', 'hint', 'check', 'explain'].forEach(id => { $(id).disabled = on; });
  }
  async function ask(message) {
    if (state.asking || !state.pdf) return;
    while (state.rendering) await new Promise(r => setTimeout(r, 30));
    const p = page(), list = chatOf(p);
    const image = snapshot();
    if (!image) { toast(say('invalid-page')); return; }
    state.working.set(p, $('working').value.trim());
    setBusy(true);
    bubble(message, 'student');
    const typing = bubble('', 'buddy typing');
    typing.innerHTML = '<span>•</span><span>•</span><span>•</span>';
    const history = list.slice(-HISTORY).map(m => ({ role: m.role === 'student' ? 'student' : 'buddy', text: String(m.text).slice(0, 2000) }));
    const r = await request({ action: 'sheetAsk', sheet: sheetId, page: p, image, message: message.slice(0, 1000), working: (state.working.get(p) || '').slice(0, 2000), history });
    typing.remove();
    setBusy(false);
    if (!r.ok) {
      bubble(say(r.error) + (r.reason ? ' (' + r.reason + ')' : ''), 'error');
      if (r.error === 'signed-out' || r.error === 'code-revoked') signedOut(r.error);
      return;
    }
    if (page() !== p) { list.push({ role: 'student', text: message }, { role: 'buddy', text: r.text }); saveSoon(); return; }
    list.push({ role: 'student', text: message }, { role: 'buddy', text: r.text });
    while (list.length > 30) list.shift();
    saveSoon();
    bubble(r.text, 'buddy');
  }
  $('askForm').onsubmit = event => { event.preventDefault(); const t = $('question').value.trim(); if (t) { $('question').value = ''; ask(t); } };
  $('question').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('askForm').requestSubmit(); } });
  $('hint').onclick = () => ask('Give me one small hint for the question I am working on, on this page.');
  $('check').onclick = () => ask('Check my working on this page and tell me one thing to improve. Ask me which question if it is unclear.');
  $('explain').onclick = () => ask('Explain the science idea behind the question I am working on, on this page, without giving me the answer.');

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
    try { state.pdf = await pdfjsLib.getDocument({ data: base64ToBytes(r.pdf), isEvalSupported: false }).promise; }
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
  }
  window.PsleBuddy = { VERSION };
  boot();
})();
