/* =====================================================================
   📄 MISTAKES AS A PDF — mistake-pdf.js (window.MistakePdf, v1.122.0)
   ---------------------------------------------------------------------
   Zhi Kai, 31 Dec 2026, of the mistakes in the book: "it can also be
   uploaded as pdf to be printed".

   There was 🖨 Worksheet from all, which opens the browser's print dialog
   and leaves "Save as PDF" to be found in it. On an iPad that is three taps
   into a preview, and Papers did not offer it at all. This makes the FILE:
   A4 pages with the questions set out as they are in ✏️ Practise, their
   redrawn diagrams, and room under each to work and write the answer, which
   can be saved, printed, sent, or opened in the app and written on.

   THREE PARTS, each of which can be tested alone:
     ① `plan(sheet, measure)` — where everything goes. Pure: it is given a
       way to measure words and hands back pages of things to draw. A question
       is never parted from its room to write when the two fit on one page.
     ② `draw(ctx, page)`      — one page, onto a canvas.
     ③ `file(pictures)`       — the PDF itself, written here byte by byte.
       A PDF that is a stack of page pictures needs forty lines, not a third
       of a megabyte of library.

   WHY EACH PAGE IS A PICTURE. The questions are English, maths signs and
   Chinese. Real text in a PDF needs a font that has all three put inside it,
   several megabytes for a sheet of ten questions; the device's own fonts,
   drawn at the printer's fineness, are already here.

   ONE CANVAS, USED AGAIN FOR EVERY PAGE: an iPad gives a tab a budget for
   canvases and closes it when it is spent. It is emptied at the end. For the
   same reason a `pic` is an <img> and never a canvas of its own.

   IT KNOWS NOTHING OF THE APP: no database, no account, no AI. The app hands
   it words and pictures (`mpdfParts` in index.html) and gets a file back.

   sheet = { title, sub, foot, key, questions: [{ code, was, look, marks, mcq, subject,
             answer, parts: [ { t: 'text', text } | { t: 'pic', pic, wide }
             | { t: 'opts', rows: ['(1) …'] } ] }] }
   `code` is printed over a question so that the sheet can be marked as those
   mistakes when it comes back (mistake-rule.js). `look` [{ label, text, lines }]
   is for a sheet to look back on: what was written, the answer and the remark
   stand there in place of the room to write (index.html `mpdfLook`), and with
   `sheet.look` there is no line for a name and a score.
   ===================================================================== */
(function (root) {
  'use strict';

  /* Points, 72 to the inch, as a PDF counts: A4. */
  var PAGE = { w: 595, h: 842 };
  var EDGE = 46, TOP = 44, FOOT = 40;
  var INNER = PAGE.w - 2 * EDGE;
  var LAST = PAGE.h - FOOT - 10;                 // nothing but the page number is below this
  var FAMILY = 'Arial, "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  var TEXT = 11.5, LINE = 17.5;                  // a primary-school paper's size
  var INDENT = 26;                               // the question's number stands in the margin of it
  var NOTE_X = 58;                               // where it is from, beside the code of a question
  var PIC_TALL = 270, FIG_WIDE = 380;
  var SCALE = 2.5;                               // 180 dots to the inch
  var MOST = 60;                                 // questions on one sheet

  function font(size, bold) { return (bold ? '700 ' : '400 ') + size + 'px ' + FAMILY; }
  function str(v) { return String(v == null ? '' : v); }

  /* ================= ① WHERE EVERYTHING GOES ================= */

  /* Words into lines no wider than `room`. A line break in the text is kept: a
     question that lists A, B and C is a list. Chinese has no spaces to break
     at and is broken between any two characters, but never with a full stop or
     a closing bracket left to begin a line. */
  var OPENS = /^[，。！？；：、）》」』”’…,.!?;:)\]%]/;
  function pieces(text) {
    return str(text).match(/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]|[^\s\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]+|\s+/g) || [];
  }
  function wrap(text, room, size, bold, measure) {
    var out = [];
    str(text).replace(/\r/g, '').replace(/\t/g, '    ').split('\n').forEach(function (raw) {
      var line = '', wait = '';
      function put(p) {
        if (/^\s+$/.test(p)) { if (line) wait = ' '; return; }
        var next = line + wait + p;
        if (!line || measure(next, size, bold) <= room || OPENS.test(p)) {
          if (!line && measure(p, size, bold) > room) {     // one word longer than the page is wide: broken where it must be
            var part = '';
            Array.from(p).forEach(function (c) {
              if (part && measure(part + c, size, bold) > room) { out.push(part); part = ''; }
              part += c;
            });
            line = part; wait = '';
            return;
          }
          line = next; wait = '';
          return;
        }
        out.push(line);
        line = ''; wait = '';
        put(p);
      }
      pieces(raw).forEach(put);
      out.push(line);
    });
    while (out.length > 1 && !out[out.length - 1]) out.pop();
    return out;
  }

  /* How much room to leave. What the question is worth says how much there is to
     write: a 1-mark answer is a line, a 4-mark problem sum is half a page.
     { kind: 'work' (a box with a line for the answer) | 'lines' | 'bracket', h } */
  function roomFor(q) {
    var marks = Math.max(1, Math.min(6, Math.ceil(Number(q && q.marks) || 2))), maths = !!q && q.subject === 'math';
    if (q && q.mcq) return { kind: 'bracket', h: maths ? 84 : 26, work: maths };
    if (maths) return { kind: 'work', h: 84 + 40 * marks };
    return { kind: 'lines', h: 26 * Math.max(2, Math.min(8, marks + 1)) + 6 };
  }

  /* A picture's size on the page: a figure as wide as it needs to be, a whole
     question as wide as the page, and neither taller than a third of it. */
  function picSize(pic, wide, room) {
    var w = Number(pic && pic.width) || 0, h = Number(pic && pic.height) || 0;
    if (!(w > 0 && h > 0)) return null;
    var f = Math.min((wide ? room : Math.min(FIG_WIDE, room)) / w, (wide ? PIC_TALL * 1.7 : PIC_TALL) / h);
    if (!wide) f = Math.min(f, 1);               // a thumbnail is not blown up into a blur
    return { w: w * f, h: h * f };
  }

  /* One question as a column of things, each of which stays whole. */
  function column(q, n, measure) {
    var room = INNER - INDENT, out = [];
    function words(text, size, gap, bold, grey) {
      wrap(text, room, size, bold, measure).forEach(function (line) { out.push({ k: 'words', text: line, size: size, h: size + (gap || 6), bold: bold, grey: grey }); });
    }
    // The code says which mistake this is when the sheet comes back as a photograph: black, and big enough for a camera.
    if (q.code) {
      // Where it is from stands beside it, on the one line there is: a long paper's name is cut, never printed off the page.
      var from = str(q.was), at = wrap(from, room - NOTE_X - 10, 8.5, false, measure)[0];
      out.push({ k: 'words', text: str(q.code), size: 10.5, h: 15.5, bold: true, note: at.length < from.trim().length ? at.replace(/[\s,]+$/, '') + '…' : at });
    }
    else if (q.was) words(q.was, 8.5, 5, false, true);
    (q.parts || []).forEach(function (p) {
      if (!p) return;
      if (p.t === 'text') { if (str(p.text).trim()) { words(p.text, TEXT, LINE - TEXT); out.push({ k: 'gap', h: 4 }); } return; }
      if (p.t === 'pic') {
        var s = picSize(p.pic, p.wide, room);
        if (s) out.push({ k: 'pic', pic: p.pic, w: s.w, ph: s.h, h: s.h + 12 });
        return;
      }
      if (p.t === 'opts') { (p.rows || []).forEach(function (r) { words(r, TEXT, LINE - TEXT); }); out.push({ k: 'gap', h: 4 }); }
    });
    if (!out.some(function (x) { return (x.k === 'words' && !x.grey && x.note === undefined) || x.k === 'pic'; })) words('(This question’s words were not kept. Look at it on the paper it came from.)', TEXT, 6, false, true);
    out[0].n = n;
    /* 🔎 For looking back (Mistakes analysis): what was written, what is right and the remark stand under the question,
       and there are lines for the remark where there is none yet. */
    if (q.look) {
      q.look.forEach(function (r) {
        out.push({ k: 'gap', h: 4 });
        out.push({ k: 'words', text: r.label, size: 8.5, h: 12.5, bold: true, grey: true, keep: 32 });      // never the last line of a page
        if (str(r.text).trim()) words(r.text, 10.5, 4.5);
        else if (r.lines) out.push({ k: 'room', kind: 'lines', h: 26 * r.lines + 6 });
        else words('Not kept', 10.5, 4.5, false, true);
      });
      out.push({ k: 'gap', h: 2 });
    } else out.push(Object.assign({ k: 'room' }, roomFor(q)));
    return out;
  }

  /* Pages of { x, y, …thing }. `measure(text, size, bold)` gives a width. */
  function plan(sheet, measure) {
    var pages = [], page = null, y = 0;
    function turn() { page = []; pages.push(page); y = TOP; }
    function put(thing, x) { page.push(Object.assign({}, thing, { x: x, y: y })); y += thing.h; }
    turn();
    put({ k: 'words', text: str(sheet.title) || 'Try these again', size: 17, h: 24, bold: true }, EDGE);
    if (sheet.sub) wrap(sheet.sub, INNER, 9.5, false, measure).forEach(function (l) { put({ k: 'words', text: l, size: 9.5, h: 14, grey: true }, EDGE); });
    if (!sheet.look) put({ k: 'fields', h: 30 }, EDGE);
    put({ k: 'rule', h: 18 }, EDGE);

    (sheet.questions || []).slice(0, MOST).forEach(function (q, i) {
      var things = column(q, i + 1, measure), tall = things.reduce(function (n, t) { return n + t.h; }, 0), fresh = y <= TOP + 1;
      /* Together with its room to write whenever one page can hold both. One that
         cannot starts here if its first few lines and any picture after them do. */
      // …and a little less room to write is better than half a page left empty.
      var room = things[things.length - 1], give = room.k !== 'room' || room.kind === 'bracket' ? 0 : room.h * 0.4;
      if (!fresh && y + tall - give > LAST && (tall <= LAST - TOP || y > TOP + (LAST - TOP) * 0.6)) turn();
      things.forEach(function (t) {
        if (t.k === 'room' && y + t.h > LAST && LAST - y >= 70 && t.kind !== 'bracket') t = Object.assign({}, t, { h: LAST - y });     // a little less room beats a page of nothing
        if (y + t.h + (t.keep || 0) > LAST + (t.k === 'gap' ? t.h : 0)) turn();
        if (t.k === 'gap' && y <= TOP) return;
        put(t, EDGE + (t.k === 'room' && t.kind === 'work' ? 0 : INDENT));
      });
      y += 20;
    });

    if (sheet.key) {
      turn();                                     // on a page of its own, so it can be kept back
      put({ k: 'words', text: 'Answers', size: 14, h: 22, bold: true }, EDGE);
      put({ k: 'rule', h: 14 }, EDGE);
      (sheet.questions || []).slice(0, MOST).forEach(function (q, i) {
        wrap(str(q.answer).trim() || '(no answer was kept)', INNER - INDENT, 10.5, false, measure).forEach(function (l, k) {
          if (y + 16 > LAST) turn();
          put({ k: 'words', text: l, size: 10.5, h: 16, n: k ? 0 : i + 1 }, EDGE + INDENT);
        });
        y += 4;
      });
    }
    return pages;
  }

  /* ================= ② ONE PAGE, DRAWN ================= */
  function draw(ctx, things, opts) {
    opts = opts || {};
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, PAGE.w, PAGE.h);
    ctx.textBaseline = 'alphabetic';
    function say(text, x, y, size, bold, colour, align) {
      ctx.font = font(size, bold); ctx.fillStyle = colour || '#111'; ctx.textAlign = align || 'left';
      ctx.fillText(text, x, y);
    }
    function line(x0, y0, x1, y1, colour, wide) {
      ctx.strokeStyle = colour || '#999'; ctx.lineWidth = wide || 0.8;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    var right = PAGE.w - EDGE;
    things.forEach(function (t) {
      if (t.n) say(t.n + '.', EDGE, t.y + (t.k === 'words' ? t.size : TEXT), t.k === 'words' && !t.grey ? t.size : TEXT, true);
      if (t.k === 'words') say(t.text, t.x, t.y + t.size, t.size, t.bold, t.grey ? '#666' : '#111');
      if (t.note) say(t.note, t.x + NOTE_X, t.y + t.size, 8.5, false, '#666');
      else if (t.k === 'pic') { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(t.pic, t.x, t.y + 2, t.w, t.ph); }
      else if (t.k === 'fields') {
        say('Name:', t.x, t.y + 20, 10.5); line(t.x + 34, t.y + 21, t.x + 220, t.y + 21);
        say('Date:', t.x + 236, t.y + 20, 10.5); line(t.x + 266, t.y + 21, t.x + 360, t.y + 21);
        say('Score:', t.x + 376, t.y + 20, 10.5); line(t.x + 410, t.y + 21, right, t.y + 21);
      } else if (t.k === 'rule') line(EDGE, t.y + 6, right, t.y + 6, '#111', 1.4);
      else if (t.k === 'room' && t.kind === 'lines') { for (var ly = t.y + 24; ly <= t.y + t.h - 2; ly += 26) line(t.x, ly, right, ly); }
      else if (t.k === 'room' && t.kind === 'work') {
        ctx.strokeStyle = '#bbb'; ctx.lineWidth = 0.8; ctx.strokeRect(EDGE, t.y + 4, INNER, t.h - 8);
        say('Working', EDGE + 8, t.y + 17, 8, false, '#888');
        say('Ans:', right - 190, t.y + t.h - 18, 10.5, true); line(right - 162, t.y + t.h - 16, right - 12, t.y + t.h - 16);
      } else if (t.k === 'room') say('(            )', right, t.y + t.h - 8, 13, false, '#111', 'right');
    });
    if (opts.of) say((opts.foot ? opts.foot + '   ' : '') + 'Page ' + opts.page + ' of ' + opts.of, PAGE.w / 2, PAGE.h - 22, 8.5, false, '#777', 'center');
  }

  /* ================= ③ THE FILE ================= */
  function bytesOf(text) { var out = new Uint8Array(text.length); for (var i = 0; i < text.length; i++) out[i] = text.charCodeAt(i) & 255; return out; }
  function fromDataUrl(url) {
    var at = str(url).indexOf(',');
    if (!/^data:image\/jpeg;base64,/.test(str(url).slice(0, 23))) return null;
    return bytesOf(root.atob(url.slice(at + 1)));
  }
  /* PDF text: everything outside plain ASCII is dropped, and brackets are told apart from its own. */
  function safe(text) { return str(text).replace(/[^\x20-\x7e]/g, '').replace(/[\\()]/g, '\\$&'); }
  /* `pictures`: [{ jpeg: Uint8Array, w, h }], one a page, in dots. */
  function file(pictures, title) {
    var parts = [], size = 0, at = [0];
    function add(x) { var b = typeof x === 'string' ? bytesOf(x) : x; parts.push(b); size += b.length; }
    function object(n, head, body) {
      at[n] = size;
      add(n + ' 0 obj\n' + head);
      if (body) { add('\nstream\n'); add(body); add('\nendstream'); }
      add('\nendobj\n');
    }
    // The four odd bytes tell a mail server that this is not a text file.
    add('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
    var n = pictures.length, first = 4;            // 1 the document, 2 the pages, 3 what it is called; then three for each page
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, '<< /Type /Pages /Count ' + n + ' /Kids [' + pictures.map(function (p, i) { return (first + i * 3) + ' 0 R'; }).join(' ') + '] >>');
    object(3, '<< /Title (' + safe(title || 'Mistakes to try again') + ') /Producer (Polymath) >>');
    pictures.forEach(function (p, i) {
      var me = first + i * 3, show = bytesOf('q ' + PAGE.w + ' 0 0 ' + PAGE.h + ' 0 0 cm /P Do Q');
      object(me, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PAGE.w + ' ' + PAGE.h + '] /Resources << /XObject << /P ' + (me + 2) + ' 0 R >> >> /Contents ' + (me + 1) + ' 0 R >>');
      object(me + 1, '<< /Length ' + show.length + ' >>', show);
      object(me + 2, '<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.jpeg.length + ' >>', p.jpeg);
    });
    var start = size, count = first + n * 3;
    add('xref\n0 ' + count + '\n0000000000 65535 f \n');
    for (var k = 1; k < count; k++) add(('0000000000' + at[k]).slice(-10) + ' 00000 n \n');
    add('trailer\n<< /Size ' + count + ' /Root 1 0 R /Info 3 0 R >>\nstartxref\n' + start + '\n%%EOF\n');
    var out = new Uint8Array(size), to = 0;
    parts.forEach(function (b) { out.set(b, to); to += b.length; });
    return out;
  }

  /* The whole of it. Gives { bytes, pages }, or null when this browser cannot draw.
     `opts.each(page, of)` is told how far it is, and `opts.stop()` ends it early. */
  async function make(doc, sheet, opts) {
    opts = opts || {};
    var canvas = doc.createElement('canvas');
    canvas.width = Math.round(PAGE.w * SCALE); canvas.height = Math.round(PAGE.h * SCALE);
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    try {
      var pages = plan(sheet, function (text, size, bold) { ctx.font = font(size, bold); return ctx.measureText(text).width; });
      var pictures = [];
      for (var i = 0; i < pages.length; i++) {
        if (opts.stop && opts.stop()) return null;
        ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
        draw(ctx, pages[i], { page: i + 1, of: pages.length, foot: sheet.foot });
        var jpeg = fromDataUrl(canvas.toDataURL('image/jpeg', 0.86));
        if (!jpeg) return null;
        pictures.push({ jpeg: jpeg, w: canvas.width, h: canvas.height });
        if (opts.each) opts.each(i + 1, pages.length);
        await new Promise(function (r) { root.setTimeout(r, 0); });       // the page stays alive under a long sheet
      }
      return { bytes: file(pictures, sheet.title), pages: pages.length };
    } finally { canvas.width = 0; canvas.height = 0; }
  }

  root.MistakePdf = { PAGE: PAGE, MOST: MOST, LAST: LAST, wrap: wrap, roomFor: roomFor, picSize: picSize, plan: plan, draw: draw, file: file, make: make };
})(typeof window !== 'undefined' ? window : globalThis);
