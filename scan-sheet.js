/* =====================================================================
   📄 SCAN WORKSHEET — PHOTOS, FILES OR THE CAMERA            (v1.125.0)
   ---------------------------------------------------------------------
   Zhi Kai, 31 December 2026:

     “add scan worksheet as the 4th button to the polymathlc.com.sg/papers
      and it allows uploading of photos, files or use camera. available on
      phone or ipad or desktop. after scanning, system will mark and extract
      mistakes.”

   THIS FILE IS LOADED BY papers.html ONLY, before papers-home.js, which
   gives it the screen behind the fourth button.

   WHAT IT DOES. A paper worksheet that has been done by hand comes in one of
   three ways:
     • Take a photo      the phone's or the iPad's own camera, a page a time;
     • Photos or a PDF   from the device, several at once, or dropped here;
     • Live camera       Da Vinci, which watches the page as it is written on.
   Photos and PDFs wait in a tray, in order, until “Mark it” is pressed. Then
   Da Vinci's own way in (`DaVinci.feed`, davinci.js) cuts each page out of
   its photo, turns it the right way up, opens them as one worksheet, marks
   it, and files what went wrong with its question and diagram. Nothing here
   marks, files or saves anything itself.

   WHAT IS KEPT is what a camera scan keeps: the mistakes, each with its own
   part of the page. The photos are not uploaded or saved by the app: they are
   read in this tab, and let go of when they have been looked at.

   A SHEET OF MISTAKES printed from this app (📄 PDF to print) comes back the
   same way. Its small codes say which mistakes they are, and right answers
   count exactly as practising here does (index.html `redoOf`).

   The pure half is exported for node: tools/scan-sheet-tests.mjs.
   ===================================================================== */
(function (root) {
  'use strict';

  var VERSION = '1.126.1';
  var PAGES = 12;                              // as many as one scan holds (davinci-core.js `maxPages`)
  var BIGGEST = 60 * 1024 * 1024;              // a file bigger than this is not opened: an iPad would run out of memory
  var LONG = 2560;                             // the longest side a photo is worked on at

  /* ==================================================================
     PURE
     ================================================================== */
  function kindOf(f) {
    var type = String((f && f.type) || '').toLowerCase(), name = String((f && f.name) || '').toLowerCase();
    if (type === 'application/pdf' || (!/^image\//.test(type) && /\.pdf$/.test(name))) return 'pdf';
    if (/^image\/svg/.test(type)) return '';
    if (/^image\//.test(type) || (!type && /\.(?:hei[cf]|jpe?g|png|gif|webp|bmp|tiff?|avif)$/.test(name))) return 'photo';
    return '';
  }
  function same(a, b) { return a.name === b.name && a.size === b.size && a.lastModified === b.lastModified; }
  /* WHAT GOES INTO THE TRAY of what was picked, and why the rest does not.
     `tray` and `files` hold { name, size, type, lastModified }; gives { take: [{ file, kind }], why: [words] }. */
  function sift(tray, files) {
    var take = [], wrong = 0, big = 0, twice = 0, room = PAGES - tray.length, over = 0;
    Array.prototype.slice.call(files || []).forEach(function (f) {
      var kind = kindOf(f);
      if (!kind || !(f.size > 0)) { wrong++; return; }
      if (f.size > BIGGEST) { big++; return; }
      if (tray.some(function (t) { return same(t.file, f); }) || take.some(function (t) { return same(t.file, f); })) { twice++; return; }
      if (take.length >= room) { over++; return; }
      take.push({ file: f, kind: kind });
    });
    var why = [];
    if (wrong) why.push(wrong === 1 ? 'One file is not a photo or a PDF, so it was left out.' : wrong + ' files are not photos or PDFs, so they were left out.');
    if (big) why.push(big === 1 ? 'One file is too big to open here.' : big + ' files are too big to open here.');
    if (twice) why.push(twice === 1 ? 'One is in the list already.' : twice + ' are in the list already.');
    if (over) why.push('One scan holds ' + PAGES + ' pages, so ' + over + (over === 1 ? ' was' : ' were') + ' left out.');
    return { take: take, why: why };
  }
  /* Every page of the tray in order: [{ item, page }], `page` 0 for a photo. `n(item)` is how many pages a PDF has. */
  function pagesOf(tray, n) {
    var out = [];
    tray.forEach(function (t) { if (t.kind === 'photo') out.push({ item: t, page: 0 }); else for (var i = t.from || 1; i <= (n(t) || 0); i++) out.push({ item: t, page: i }); });
    return out;
  }
  /* After the first `used` of those pages: what is still to be scanned stays, a long PDF from the page it has come to. */
  function rest(tray, list, used) {
    var left = list.slice(used), out = [];
    left.forEach(function (x) { if (out.indexOf(x.item) < 0) { if (x.page) x.item.from = x.page; out.push(x.item); } });
    return out;
  }
  function nameWords(tray) {
    var photos = tray.filter(function (t) { return t.kind === 'photo'; }).length, pdfs = tray.length - photos;
    return [photos ? photos + (photos === 1 ? ' photo' : ' photos') : '', pdfs ? pdfs + (pdfs === 1 ? ' PDF' : ' PDFs') : ''].filter(Boolean).join(' and ');
  }
  /* What is said at the end, beyond what the marking itself says. `res` is what `DaVinci.feed` gave. */
  function endWords(res) {
    var bits = [];
    function which(list) { return (list.length === 1 ? 'Page ' : 'Pages ') + list.map(function (i) { return i + 1; }).join(', ').replace(/, (\d+)$/, ' and $1'); }
    if (res.bad.length) bits.push(which(res.bad) + ' could not be opened. Save the photo as a JPG and try again.');
    if (res.left.length) bits.push(which(res.left) + ' did not show a worksheet, so ' + (res.left.length === 1 ? 'it was' : 'they were') + ' left out.');
    if (res.over) bits.push('One scan holds ' + PAGES + ' pages. The other ' + res.over + (res.over === 1 ? ' is' : ' are') + ' waiting in Scan worksheet.');
    return bits.join(' ');
  }

  var pure = { VERSION: VERSION, PAGES: PAGES, BIGGEST: BIGGEST, kindOf: kindOf, sift: sift, pagesOf: pagesOf, rest: rest, nameWords: nameWords, endWords: endWords };
  if (typeof module !== 'undefined' && module.exports) module.exports = pure;
  if (typeof document === 'undefined') return;

  /* ==================================================================
     THE SCREEN
     ================================================================== */
  function g(name) { return root[name]; }
  function call(name) {
    var fn = root[name];
    return typeof fn === 'function' ? fn.apply(root, Array.prototype.slice.call(arguments, 1)) : undefined;
  }
  function make(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function button(cls, text, press) {
    var b = make('button', cls, text);
    b.type = 'button';
    if (press) b.addEventListener('click', press);
    return b;
  }
  function put(n, text) { if (n && n.textContent !== text) n.textContent = text; }

  var ui = null, tray = [], who = '', subject = '', busy = null, said = '';

  function touch() { try { return root.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }
  function empty(keep) {
    keep = keep || [];
    tray.forEach(function (t) { if (keep.indexOf(t) >= 0) return; if (t.url) { try { URL.revokeObjectURL(t.url); } catch (e) {} } t.url = ''; if (t.doc) { try { t.doc.destroy(); } catch (e) {} } t.doc = null; });
    tray = keep;
  }

  function build(box, icon) {
    box.textContent = '';
    ui = { box: box };
    box.appendChild(ui.lead = make('p', 'paLead', 'Do the worksheet on paper, then scan it here. Every page is marked, and what went wrong goes into Practice mistakes with its question.'));
    var ways = ui.ways = make('div', 'ssWays');
    function way(id, pic, title, words, press) {
      var b = button('ssWay', null, press), i = make('span', 'paBigIcon'), t = make('span', 'paBigText');
      b.id = id;
      if (icon) i.appendChild(icon(pic));
      t.appendChild(make('b', '', title)); t.appendChild(make('small', '', words));
      b.appendChild(i); b.appendChild(t);
      ways.appendChild(b);
      return b;
    }
    function input(id, more) {
      var f = make('input', 'ssFile');
      f.type = 'file'; f.id = id; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true');
      Object.keys(more).forEach(function (k) { f.setAttribute(k, more[k]); });
      f.addEventListener('change', function () { var list = Array.prototype.slice.call(f.files || []); f.value = ''; add(list); });
      box.appendChild(f);
      return f;
    }
    ui.snap = input('ssSnap', { accept: 'image/*', capture: 'environment' });
    ui.pick = input('ssPick', { accept: 'image/*,application/pdf,.pdf,.heic,.heif', multiple: '' });
    ui.photo = way('ssPhoto', 'camera', 'Take a photo', 'One page at a time', function () { ui.snap.click(); });
    ui.files = way('ssFiles', 'upload', 'Photos or a PDF', 'Choose one or many', function () { ui.pick.click(); });
    ui.live = way('ssLive', 'eye', 'Live camera', 'Marks while you write', function () { if (root.DaVinci) root.DaVinci.open(); });
    box.appendChild(ways);
    ui.say = make('p', 'ssSay'); ui.say.setAttribute('role', 'status');
    box.appendChild(ui.say);
    ui.tray = make('ol', 'ssTray'); ui.tray.id = 'ssTray';
    box.appendChild(ui.tray);
    var end = ui.end = make('div', 'ssEnd');
    var f = make('label', 'paField ssSubject');
    f.appendChild(make('span', '', 'Subject'));
    ui.subject = make('select'); ui.subject.id = 'ssSubject';
    ui.subject.addEventListener('change', function () { subject = ui.subject.value; });
    f.appendChild(ui.subject);
    end.appendChild(f);
    ui.go = button('paPrimary ssGo', 'Mark it', go); ui.go.id = 'ssGo';
    ui.clear = button('paPlain', 'Clear', function () { if (busy) { busy.stop = true; if (root.DaVinci && root.DaVinci.active()) root.DaVinci.close('close'); busy = null; } else empty(); said = ''; draw(); });
    ui.clear.id = 'ssClear';
    end.appendChild(ui.go); end.appendChild(ui.clear);
    box.appendChild(end);
    ui.note = make('p', 'ssNote', 'Lay each page flat in good light, with all of it in the photo. Each page is cut out of its photo and goes to ChatGPT or Google Gemini to be marked. When its edges cannot be made out, all of the photo goes. The app does not keep the photos: it keeps each mistake, with its own part of the page.');
    box.appendChild(ui.note);
    /* Dropped anywhere on this screen, on a computer. */
    ['dragover', 'drop'].forEach(function (n) {
      box.addEventListener(n, function (e) {
        var dt = e.dataTransfer;
        if (!dt || Array.prototype.indexOf.call(dt.types || [], 'Files') < 0) return;
        e.preventDefault(); e.stopPropagation();
        box.classList.toggle('ssOver', n === 'dragover');
        if (n === 'drop') add(Array.prototype.slice.call(dt.files || []));
      });
    });
    box.addEventListener('dragleave', function (e) { if (!box.contains(e.relatedTarget)) box.classList.remove('ssOver'); });
  }

  function add(files) {
    if (busy || !files.length) return;
    var got = sift(tray, files);
    got.take.forEach(function (t) {
      if (t.kind === 'photo') { try { t.url = URL.createObjectURL(t.file); } catch (e) { t.url = ''; } }
      tray.push(t);
      if (t.kind === 'pdf') count(t);
    });
    said = got.why.join(' ');
    draw();
  }
  /* How many pages a PDF has, so that it can be said before it is marked. */
  function count(t) {
    t.opening = t.file.arrayBuffer().then(function (b) { return call('pdfOpen', new Uint8Array(b)).promise; }).then(function (doc) {
      if (tray.indexOf(t) < 0) { doc.destroy(); return; }
      t.doc = doc; t.pages = doc.numPages; draw();
    }).catch(function (e) {
      console.warn('A PDF could not be opened', e);
      t.pages = 0; t.broken = e && e.name === 'PasswordException' ? 'It has a password' : 'It could not be opened';
      draw();
    });
  }
  function many() { return pagesOf(tray, function (t) { return t.pages; }).length; }

  function draw(box, icon) {
    if (box && (!ui || ui.box !== box || !ui.end.isConnected)) build(box, icon);
    if (!ui) return;
    var me = (g('currentUser') ? g('currentUser').uid : '') + '|' + (call('scanWho') || '');
    if (me !== who) { if (who) { if (busy) busy.stop = true; busy = null; empty(); said = ''; } who = me; subject = ''; }
    ui.photo.hidden = !touch();
    ui.live.hidden = !root.DaVinci || !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    ui.ways.classList.toggle('ssMore', tray.length > 0);
    [ui.photo, ui.files, ui.live].forEach(function (b) { b.disabled = !!busy; });
    var start = call('scanStart') || { subjects: [], subject: '' }, sig = JSON.stringify(start.subjects);
    if (ui.subject.dataset.sig !== sig) {
      ui.subject.dataset.sig = sig; ui.subject.textContent = '';
      start.subjects.forEach(function (s) { var o = make('option', '', s.label); o.value = s.value; ui.subject.appendChild(o); });
    }
    if (!start.subjects.some(function (s) { return s.value === subject; })) subject = start.subject;
    ui.subject.value = subject;
    ui.subject.disabled = !!busy;
    put(ui.say, busy ? busy.words : said);
    ui.say.classList.toggle('busy', !!busy);
    drawTray();
    var n = many(), waiting = tray.some(function (t) { return t.kind === 'pdf' && t.pages === undefined; });
    ui.end.hidden = !tray.length;
    ui.go.disabled = !!busy || waiting || !n;
    put(ui.go, busy ? 'Working…' : waiting ? 'Opening…' : n > PAGES ? 'Mark the first ' + PAGES + ' pages' : n > 1 ? 'Mark these ' + n + ' pages' : 'Mark it');
    put(ui.clear, busy ? 'Stop' : 'Clear');
  }
  function drawTray() {
    Array.prototype.slice.call(ui.tray.children).forEach(function (li) { if (!tray.some(function (t) { return t.li === li; })) li.remove(); });
    tray.forEach(function (t, i) {
      var li = t.li;
      if (!li) {
        li = t.li = make('li', 'ssItem');
        var pic = make('span', 'ssPic');
        if (t.url) { var im = make('img'); im.alt = ''; im.src = t.url; im.onerror = function () { im.remove(); pic.textContent = 'Photo'; }; pic.appendChild(im); }
        else pic.textContent = t.kind === 'pdf' ? 'PDF' : 'Photo';
        li.appendChild(pic);
        li.appendChild(make('span', 'ssName'));
        var x = button('ssOut', '✕', function () { if (busy) return; tray.splice(tray.indexOf(t), 1); if (t.url) URL.revokeObjectURL(t.url); if (t.doc) t.doc.destroy(); said = ''; draw(); });
        x.setAttribute('aria-label', 'Take ' + (t.kind === 'pdf' ? t.file.name : 'this photo') + ' out');
        li.appendChild(x);
      }
      put(li.querySelector('.ssName'), t.kind === 'photo' ? 'Page ' + (i + 1) : t.file.name + (t.broken ? '. ' + t.broken : t.pages ? (t.from > 1 ? ', pages ' + t.from + ' to ' + t.pages : ', ' + t.pages + (t.pages === 1 ? ' page' : ' pages')) : ''));
      li.classList.toggle('bad', !!t.broken);
      li.querySelector('.ssOut').disabled = !!busy;
      if (ui.tray.children[i] !== li) ui.tray.insertBefore(li, ui.tray.children[i] || null);
    });
  }

  /* ---------------- one page of the tray, as a picture ---------------- */
  async function photo(file) {
    var src = null, url = '';
    if (typeof root.createImageBitmap === 'function') { try { src = await root.createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { src = null; } }
    if (!src) {                                        // Safari opens some photos only this way
      url = URL.createObjectURL(file);
      src = await new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { no(new Error('not a picture this browser opens')); }; im.src = url; });
    }
    try {
      var w = src.naturalWidth || src.width, h = src.naturalHeight || src.height, k = Math.min(1, LONG / Math.max(w, h));
      return paint(w * k, h * k, function (ctx, W, H) { ctx.imageSmoothingQuality = 'high'; ctx.drawImage(src, 0, 0, W, H); });
    } finally { if (src.close) src.close(); if (url) URL.revokeObjectURL(url); }
  }
  async function pdfPage(t, n) {
    var page = await t.doc.getPage(n), v = page.getViewport({ scale: 1 }), k = Math.min(4, 2000 / Math.max(v.width, v.height)), job = null;
    v = page.getViewport({ scale: k });
    var c = paint(v.width, v.height, function (ctx) { job = page.render({ canvasContext: ctx, viewport: v }).promise; });
    await job;
    try { page.cleanup(); } catch (e) { /* it is let go of with the file */ }
    return c;
  }
  function paint(w, h, how) {
    var c = document.createElement('canvas'), ctx;
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    ctx = c.getContext('2d');
    if (!ctx) throw new Error('no room to draw a page');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    how(ctx, c.width, c.height);
    return c;
  }

  async function go() {
    if (busy || !tray.length) return;
    var D = root.DaVinci, list = pagesOf(tray, function (t) { return t.pages; });
    if (!list.length) return;
    if (!D || !D.feed) { call('toast', 'Scanning has not loaded. Reload the page, then try again.', 6000); return; }
    var may = call('scanAllowed') || { ok: false, why: 'Try again in a moment.' };
    if (!may.ok) { call('toast', may.why, 6500); return; }
    var job = busy = { stop: false, words: 'Getting the pages ready…' }, res = null;
    said = '';
    draw();
    // A sheet of mistakes answers the ones in the book, so the book has to be here first.
    if (!call('mistakesKnown')) { try { await call('loadMistakes', true); } catch (e) { console.warn(e); } if (busy !== job) return; }
    try {
      res = await D.feed({
        count: list.length,
        get: async function (i) {
          var x = list[i];
          if (job.stop) return null;
          return x.page ? { canvas: await pdfPage(x.item, x.page), file: true } : { canvas: await photo(x.item.file) };
        }
      }, { subject: subject }, function (n, of) { job.words = 'Getting page ' + n + ' of ' + of + ' ready…'; if (busy === job) draw(); });
    } catch (e) { console.error('The scan did not finish', e); }
    if (busy !== job) return;                          // stopped, or another student by now
    busy = null;
    var words = res ? endWords(res) : '';
    if (res && res.ok) { var keep = rest(tray, list, list.length - res.over); empty(keep); said = ''; if (words) call('toast', words, 8000); }
    else said = words || (res ? '' : 'That did not work just now. Your pages are still here: try again.');
    draw();
  }

  root.ScanSheet = { version: VERSION, draw: draw, add: add, busy: function () { return !!busy; }, pure: pure };
})(typeof window !== 'undefined' ? window : globalThis);
