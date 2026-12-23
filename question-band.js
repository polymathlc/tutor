/* =====================================================================
   ✂️ THE QUESTION'S OWN BAND — question-band.js (window.QBand, v1.98.0)
   ---------------------------------------------------------------------
   Zhi Kai, about a ⚡ Quick practice question: "the question has
   question 9 also that means the cropping failed to work". The picture
   for Q10 "Match." carried the end of Q9 ("Wendy can give 6 stickers to
   [ ] friends."), the section line "Questions 10 to 14 carry 2 marks
   each." and the page footer — because the mistake had fallen to tier ③,
   the WHOLE page, and the model's own rectangle (tier ②) is a guess made
   by eye that overshoots in exactly that way when it is made at all.

   A PDF that came from a school or SG Exam almost always carries its
   words as TEXT, with their positions. So the question can be found the
   way a person finds it: the line that starts with its number in the
   left margin is the top, and the next thing that is NOT this question —
   the next number in the same margin, a section line ("Questions 11 to
   15 carry 3 marks each", "Section B", "End of paper"), or the page
   footer (page number, website, "Go on to the next page") — is the
   bottom. Every figure, box and answer line between them is kept,
   because the band runs the full width of the page and is only then
   pulled in to the ink.

   NO AI CALL, NO GUESS. It is free, instant and gives the same picture
   every time. A scanned PDF has no text, `locate` finds nothing, and the
   caller keeps whatever it had — never a crop of the wrong half.

   EVERYTHING ABOVE `cropBand` IS PURE (numbers in, numbers out), so
   tools/question-band-tests.mjs pins it without a browser. The canvas
   half is three small functions and the browser check drives them.
   ===================================================================== */
(function (root) {
  'use strict';

  var MARGIN_X = 0.24;      // a question number sits in the left quarter of the page
  var COL_SLACK = 0.045;    // …and the next one in the same column, give or take
  var HEADER_B = 0.075;     // a running header ends this far down
  var FOOTER_Y = 0.9;       // a footer starts this far down
  var PAD_TOP = 0.012;      // breathing space above the number's line
  var PAD_BOT = 0.006;      // …and above whatever ends the question
  var MIN_BAND = 0.03;      // a band thinner than this is not a question

  /* The question's own number: "10", "Q10", "13(a)" and "13b" are 10, 10,
     13 and 13. A part is found by its STEM's number, which is right — the
     stem is what the part cannot be answered without. */
  function numOf(label) {
    var mm = /(\d{1,3})/.exec(String(label == null ? '' : label));
    var n = mm ? parseInt(mm[1], 10) : 0;
    return n > 0 && n < 200 ? n : 0;
  }

  /* pdf.js text items → { s, x, y, w, h } as FRACTIONS of the page, y the
     TOP of the glyphs measured down from the top. `vt` is the viewport's
     transform at any scale (vw, vh its size), so nothing here needs pdf.js
     itself — the harness hands in plain arrays. */
  function mul(a, b) {
    return [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
            a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
            a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  }
  function fromPdf(items, vt, vw, vh) {
    var out = [];
    if (!Array.isArray(items) || !vt || !(vw > 0) || !(vh > 0)) return out;
    var sx = Math.sqrt(vt[0] * vt[0] + vt[1] * vt[1]) || 1;
    items.forEach(function (it) {
      var s = it && typeof it.str === 'string' ? it.str.replace(/\s+/g, ' ').trim() : '';
      if (!s || !Array.isArray(it.transform)) return;
      var m = mul(vt, it.transform);
      var fh = Math.sqrt(m[2] * m[2] + m[3] * m[3]) || (Number(it.height) || 0) * sx;
      if (!(fh > 0)) return;
      var x = m[4], base = m[5];
      out.push({ s: s, x: x / vw, y: (base - fh) / vh, w: Math.max(0, (Number(it.width) || 0) * sx) / vw, h: fh / vh });
    });
    return out;
  }

  /* The words as they are SET: pieces that touch are one word. A PDF may hand
     "5.12 kg" over as "5." and "12 kg", and with a space put in it that reads as
     question 5. A piece's width is a fraction of the page's width and its height
     of the page's height, so a "touch" is measured generously small. */
  function joined(parts) {
    var out = '';
    parts.forEach(function (p, i) {
      var q = parts[i - 1], gap = q ? p.x - (q.x + (q.w || 0)) : 0;
      out += (q && !(q.w > 0 && Math.abs(gap) < p.h * 0.12) ? ' ' : '') + p.s;
    });
    return out.replace(/\s+/g, ' ').trim();
  }
  /* Items that share a baseline are one line, read left to right. */
  function linesOf(items) {
    var list = (items || []).filter(function (it) {
      return it && typeof it.s === 'string' && it.s.trim() && isFinite(it.x) && isFinite(it.y) && it.h > 0;
    }).slice().sort(function (a, b) { return (a.y + a.h) - (b.y + b.h) || a.x - b.x; });
    var lines = [];
    list.forEach(function (it) {
      var base = it.y + it.h;
      var last = lines[lines.length - 1];
      if (last && Math.abs(last.base - base) <= Math.max(last.h, it.h) * 0.5) {
        last.parts.push(it);
        last.y = Math.min(last.y, it.y);
        last.b = Math.max(last.b, base);
        last.h = Math.max(last.h, it.h);
        return;
      }
      lines.push({ parts: [it], y: it.y, b: base, base: base, h: it.h });
    });
    return lines.map(function (l) {
      l.parts.sort(function (a, b) { return a.x - b.x; });
      return {
        s: l.parts.map(function (p) { return p.s; }).join(' ').replace(/\s+/g, ' ').trim(),
        t: joined(l.parts), parts: l.parts,
        x: l.parts[0].x,
        x1: Math.max.apply(null, l.parts.map(function (p) { return p.x + (p.w || 0); })),
        y: l.y, b: l.b, h: l.h
      };
    });
  }

  /* THE NUMBER A LINE BEGINS WITH, read once: { n, sep, open, sure } or null.
     "10. Match.", "10) …", "10 Match", "Q10", or a lone "10" in the margin. NOT
     "10 + 10 + 10" or "10 × 3" (a number at the start of working or an option
     box), and the caller also asks for the left margin.
     `sep` is the printed full stop or bracket, which is what a question number
     nearly always carries ('' for none); 、 and the wide ones of a Chinese paper
     are the same marks. `sure` is a number followed by words, as it always was.
     A maths question often begins with something else: "2. 345 + 67 = ___",
     "3. $4.50 is shared", "4. ¾ of 24", "5. 小明有". With a stop AND a space
     anything may follow; with no space a figure may not, for that is "5.12 kg".
     Those are not `sure`, because "1. 5 m" may be an answer in a list and
     "(2) 36" an option: whoever asks looks at what is round them.
     `part` is a number with its first part straight after it and no stop between,
     "4(a)", "4a)", "4 (a)": a paper that prints "3." prints those too. Without a
     stop "6 小明有" and "Q6 小明有" are question numbers, never "6 个" or "6 元". */
  var SEP_OF = { '.': '.', '．': '.', '、': '.', ')': ')', '）': ')', ':': ':', '：': ':' };
  var PART_RE = /^(?:[(（]\s*(?:[a-h]|i{1,3}|iv|v)|[a-f]|i{1,3})\s*[)）]/i;       // ("4 g)" ends a weight)
  var CJK_RE = /^[\u3400-\u9fff]/;
  var MEASURE_RE = /^(?:小时|[个只支枝本张条件元角分年月日号岁点时秒米厘毫千公克升斤双盒包箱瓶杯块颗粒次人位名群组家天周星倍页层排行棵朵辆匹头种题道段句字篇架台间座串袋筒打平立成与和到至、，])/;
  function numberAt(text) {
    var t = String(text || '').trim();
    var mm = /^(?:Q(?:uestion)?\s*)?([(（]?)(\d{1,3})(?:\s*([.):．、）：]))?(\s+|$)?/i.exec(t);
    if (!mm) return null;
    var rest = t.slice(mm[0].length), spaced = mm[4] !== undefined;
    var out = { n: parseInt(mm[2], 10), sep: mm[3] ? SEP_OF[mm[3]] : '', open: !!mm[1], sure: true };
    if (!out.sep) {
      out.part = !out.open && PART_RE.test(rest);
      if (CJK_RE.test(rest) && !out.open && (/^q/i.test(t) || (spaced && !MEASURE_RE.test(rest)))) { out.sure = false; return out; }
      return out.part || rest === '' || (/^[A-Za-z(\[“"']/.test(rest) && !/^(?:cm|mm|m|km|kg|g|ml|l|h|min|s|am|pm|x)\b/i.test(rest)) ? out : null;
    }
    if (rest === '' || /^[A-Za-z(\[“"']/.test(rest)) return out;
    out.sure = false;
    if (/^[+×÷=*\/<>]/.test(rest)) return null;                 // "(5) + 3": working
    return spaced || /^[$€£_½¼¾⅓⅔\u3400-\u9fff]/.test(rest) ? out : null;
  }
  /* Does this line START question `n`? `strict` wants the stop or bracket. */
  function startsQ(text, n, strict) {
    var q = numberAt(text);
    return !!q && q.n === n && (!strict || !!q.sep);
  }
  /* Any question number at all, and which. */
  function qNumOf(text, strict) {
    var q = numberAt(text);
    return q && (!strict || q.sep) ? q.n : 0;
  }
  /* Is this line ANOTHER question, so that question `n` is over? `st` is how
     question n's own number is printed, null on a page that carries it on.
     Options and answers are numbered too, close under the question and close to
     its margin: "(2) 36" is not question 2 of a paper that prints "1.", and
     neither is the "2)" of a short list. A number with no words after it must
     also be the one that would come next. */
  function isNext(line, n, st) {
    var q = numberAt(line.t || line.s);
    if (!q || q.n === n) return false;
    if (st && st.sep && q.part && q.n === n + 1) return true;      // "3." and then "4(a)"
    if (st && st.sep && !q.sep) return false;
    if (q.open && !(st && st.open)) return false;
    if (st && q.sep !== st.sep && q.n <= 5) return false;
    if (q.sure) return true;
    return !q.open && (!st || !st.sep || q.sep === st.sep) && q.n > n && q.n <= n + 3 && (!!st || q.sep === '.' || q.n > 5);
  }
  var SECTION_RE = /^(?:questions?\s+\d+\s*(?:to|-|–|—|and)\s*\d+|for\s+questions?\s+\d+|section\s+[a-z0-9]\b|booklet\s+[a-z0-9]\b|paper\s+[12]\b|part\s+[a-z0-9]\b|end\s+of\s+(?:the\s+)?(?:paper|section|booklet|test|exam))/i;
  function isSection(line) { return SECTION_RE.test(String(line && line.s || '')); }
  var FOOTER_RE = /(?:www\.|https?:|\.com\b|\.sg\b|©|copyright|^page\s+\d|^\d{1,3}$|^-\s*\d+\s*-$|turn\s+over|next\s+page|go\s+on\b|continue[sd]?\s+on)/i;
  function isFooter(line) {
    if (!line) return false;
    var s = String(line.s || '');
    if (line.y >= FOOTER_Y && (s.length <= 40 || FOOTER_RE.test(s))) return true;
    return line.y >= 0.8 && /(?:turn\s+over|next\s+page|go\s+on\s+to)/i.test(s);
  }
  function isHeader(line) {
    return !!line && line.b <= HEADER_B && String(line.s || '').length <= 80;
  }

  /* How much of the question's opening is in this stretch of the page, 0 to 1.
     By threes of letters with the spaces taken out, because a PDF may hand its
     words over in pieces ("W hich"); by twos for a short or a Chinese one. */
  function squash(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9\u00c0-\uffff]+/g, ''); }
  function wordsIn(words, text) {
    var head = squash(words).slice(0, 48), all = squash(text), k = head.length < 12 || /[\u3400-\u9fff]/.test(head) ? 2 : 3;
    if (head.length < 4 || !all) return -1;          // nothing to go by
    var hit = 0, n = head.length - k + 1;
    for (var i = 0; i < n; i++) if (all.indexOf(head.substr(i, k)) >= 0) hit++;
    return hit / n;
  }
  var UNLIKE = 0.5;
  var FITS = 0.7;           // two unlike questions share a third of these, not two thirds
  /* TWO SECTIONS ON ONE PAGE both have a question 1. Which of the places its
     number stands is this question's? The one its own words follow; between two
     worded alike, the one just above where the answer was written (`y`). None
     that fits is null: the whole page is a better picture than the wrong
     question. One place only, or no words to go by, is as it always was. */
  function whichOf(cands, lines, n, opts) {
    var same = cands.filter(function (c) { return c.rank === cands[0].rank; });
    var plain = function (c) { return c.q.sure && !c.q.open; };
    if (!opts.words || (cands.length < 2 && plain(cands[0]))) return cands[0];
    cands.forEach(function (c) {
      var text = [];
      for (var i = c.i; i < lines.length && text.length < 14; i++) {
        var other = i > c.i && lines[i].x <= MARGIN_X && Math.abs(lines[i].x - c.l.x) <= COL_SLACK && (isNext(lines[i], n, c.q) || startsQ(lines[i].t, n, c.rank === 0));
        if (other || (i > c.i && isSection(lines[i]))) break;
        text.push(lines[i].s);
      }
      c.fit = wordsIn(opts.words, text.join(' '));
    });
    // "1. 5 m" in a list of answers is not question 1, nor "(2) iron" question 2:
    // such a number has to be followed by the question's own words.
    cands = cands.filter(function (c) { return plain(c) || c.fit < 0 || c.fit >= UNLIKE; });
    if (cands.length < 2) return cands[0] || null;
    same = same.filter(function (c) { return cands.indexOf(c) >= 0; });
    if (cands[0].fit < 0) return same.length < 2 ? cands[0] : null;
    var fits = cands.filter(function (c) { return c.fit >= FITS; }).sort(function (a, b) { return b.fit - a.fit || a.rank - b.rank; });
    if (!fits.length) return same.length < 2 ? cands[0] : null;
    var top = fits.filter(function (c) { return fits[0].fit - c.fit < 0.1 && c.rank === fits[0].rank; });
    if (top.length < 2) return fits[0];
    if (opts.y === null || opts.y === undefined || !isFinite(opts.y)) return null;
    var above = top.filter(function (c) { return c.l.y <= opts.y + 0.02; }).sort(function (a, b) { return b.l.y - a.l.y; });
    return above[0] || null;
  }

  /* THE BAND, as fractions of the page: { top, bot, x } or null.
     opts.words, opts.y: how the question begins and where it was answered, for a
     page with its number on it twice (`whichOf`).
     opts.cont: this page CONTINUES the question from the page before, so it
     starts at the first line under the running header rather than at a
     number. */
  function locate(items, n, opts) {
    opts = opts || {};
    var lines = linesOf(items);
    if (!lines.length) return null;
    var col = opts.cont || !(n > 0) ? null : columnOf(lines, n);
    if (col) {
      /* Read as a page of its own: the column's words, moved to its left edge. */
      var own = (items || []).filter(function (it) { return it && it.x >= col.l - 0.004 && it.x < col.r; }).map(function (it) {
        return { s: it.s, x: it.x - col.l, y: it.y, w: it.w, h: it.h };
      });
      var band = bandIn(linesOf(own), n, opts);
      if (!band) return null;
      if (col.stop < band.bot) { band.bot = col.stop - PAD_BOT; band.why = 'section'; }
      if (band.bot - band.top < MIN_BAND) return null;
      band.x += col.l; band.l = col.l; band.r = col.r;
      return band;
    }
    return bandIn(lines, n, opts);
  }

  /* TWO QUESTIONS SIDE BY SIDE: the column question `n` stands in, { l, r, stop },
     or null for a page that is read straight down. A number on the right half, at
     the height of one on the left, is a second column only when the whole page says
     so: every number down the left is larger than the one above it, and so down the
     right; no number stands twice; together they are one run; the right ones stand
     in line. Options set in two columns fail that ("1) … 3) …" under question 7, and
     again under question 8), and so does a table. `stop` is where the columns end: a
     section line, the footer, or a question that runs the full width. */
  function columnOf(lines, n) {
    var left = [], right = [];
    lines.forEach(function (l) {
      if (isHeader(l) || isFooter(l)) return;
      l.parts.forEach(function (p, i) {
        var before = l.parts[i - 1], side = i === 0 && p.x <= MARGIN_X ? left : p.x >= 0.4 && p.x <= 0.75 ? right : null;
        if (!side || (before && p.x - (before.x + (before.w || 0)) < 0.015)) return;
        var q = numberAt(joined(l.parts.slice(i)));
        if (q && q.sep && !q.open) side.push({ n: q.n, x: p.x, y: l.y, h: l.h, sep: q.sep, line: l });
      });
    });
    if (!left.length) return null;
    var same = function (q) { return q.sep === left[0].sep; };       // "1." the questions, "1)" their options
    left = left.filter(same); right = right.filter(same);
    if (!right.length) return null;
    var x = Math.min.apply(null, right.map(function (q) { return q.x; }));
    var all = left.concat(right), runs = function (list) {
      return list.every(function (q, i) { return !i || q.n > list[i - 1].n; });
    };
    if (!runs(left) || !runs(right) || right.some(function (q) { return q.x - x > COL_SLACK; })) return null;
    var nums = all.map(function (q) { return q.n; }).sort(function (a, b) { return a - b; });
    if (nums.some(function (v, i) { return i && (v === nums[i - 1] || v > nums[i - 1] + 2); })) return null;
    if (!right.some(function (q) { return left.some(function (p) { return p.n < q.n && Math.abs(p.y - q.y) <= Math.max(p.h, q.h); }); })) return null;
    var me = all.filter(function (q) { return q.n === n; })[0], cut = x - 0.008, from = right[0].y - right[0].h;
    if (!me || me.y < from) return null;
    // Words that run across the gap: a question the full width of the page.
    var wide = function (l) { return l.parts.some(function (p) { return p.x < cut - 0.02 && p.x + (p.w || 0) > cut + 0.02; }); };
    var stop = 1;
    lines.forEach(function (l) {
      if (l.y <= from || l.y >= stop) return;
      if (isSection(l) || isFooter(l) || (wide(l) && left.some(function (q) { return q.line === l; }))) stop = l.y;
    });
    if (me.y >= stop) return null;
    return right.indexOf(me) >= 0 ? { l: cut, r: 1, stop: stop } : { l: 0, r: cut, stop: stop };
  }

  function bandIn(lines, n, opts) {
    if (!lines.length) return null;
    var start = null, startIdx = -1, how = null;
    if (opts.cont) {
      for (var c = 0; c < lines.length; c++) {
        if (!isHeader(lines[c]) && !isFooter(lines[c])) { start = lines[c]; startIdx = c; break; }
      }
      if (!start || isNext(start, n, null) || isSection(start)) return null;   // nothing carried over
    } else {
      if (!(n > 0)) return null;
      var cands = [];
      lines.forEach(function (l, i) {
        if (l.x > MARGIN_X || isHeader(l) || isFooter(l)) return;
        var q = numberAt(l.t);
        if (q && q.n === n && (q.sure || !q.open)) cands.push({ l: l, i: i, q: q, rank: q.sep ? 0 : 1 });
      });
      if (!cands.length) return null;
      /* The printed "10." beats a bare "10", and between equals the one in
         the column the OTHER question numbers stand in wins — a "10 cm" in
         a table that happens to sit at the left is not question 10. */
      var nums = lines.map(function (l) { return { x: l.x, q: l.x <= MARGIN_X ? numberAt(l.t) : null }; })
                      .filter(function (l) { return l.q && l.q.sep; });
      var sure = nums.filter(function (l) { return l.q.sure; });
      var colXs = (sure.length ? sure : nums).map(function (l) { return l.x; }).sort(function (a, b) { return a - b; });
      var col = colXs.length ? colXs[Math.floor(colXs.length / 2)] : null;
      cands.sort(function (a, b) {
        if (a.rank !== b.rank) return a.rank - b.rank;
        if (col !== null) {
          var da = Math.abs(a.l.x - col), db = Math.abs(b.l.x - col);
          if (Math.abs(da - db) > 0.01) return da - db;
        }
        return a.l.y - b.l.y;
      });
      var it = whichOf(cands, lines, n, opts);
      if (!it) return null;
      start = it.l; startIdx = it.i;
      /* A paper that prints "10." is ended by the next "11." — not by a bare
         "12" in a table that happens to sit in the margin. One that prints
         bare numbers is ended by a bare number. */
      how = it.q;
    }
    var end = 1, endWhy = 'page';
    for (var k = startIdx + 1; k < lines.length; k++) {
      var l = lines[k];
      if (l.y < start.b - start.h * 0.3) continue;              // the rest of the number's own line
      if (l.x <= MARGIN_X && (opts.cont || Math.abs(l.x - start.x) <= COL_SLACK) && isNext(l, n, how)) { end = l.y; endWhy = 'next'; break; }
      if (isSection(l)) { end = l.y; endWhy = 'section'; break; }
      if (isFooter(l)) { end = l.y; endWhy = 'footer'; break; }
    }
    var top = Math.max(0, start.y - Math.max(PAD_TOP, start.h * 0.5));
    var bot = Math.min(1, end - (endWhy === 'page' ? 0 : PAD_BOT));
    if (bot - top < MIN_BAND) return null;
    return { top: top, bot: bot, x: start.x, why: endWhy };
  }

  /* ---- the pixels ---- */

  /* The rectangle round the ink in an RGBA buffer, or null for a blank one.
     Ink is anything clearly darker than paper; a row or column needs a few
     dark pixels to count, so a speck of scanner dust is not a question. */
  function inkBox(data, w, h, thr) {
    thr = thr || 200;
    var rowN = new Array(h).fill(0), colN = new Array(w).fill(0);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        var a = data[i + 3];
        if (a < 40) continue;
        var l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        if (l < thr) { rowN[y]++; colN[x]++; }
      }
    }
    var need = 2;
    var y0 = 0, y1 = h - 1, x0 = 0, x1 = w - 1;
    while (y0 < h && rowN[y0] < need) y0++;
    while (y1 > y0 && rowN[y1] < need) y1--;
    while (x0 < w && colN[x0] < need) x0++;
    while (x1 > x0 && colN[x1] < need) x1--;
    if (y0 >= h || x0 >= w || y1 <= y0 || x1 <= x0) return null;
    return { x0: x0, y0: y0, x1: x1, y1: y1 };
  }

  /* Cut the band out of a rendered page and pull it in to the ink, with a
     little white round it. Returns a canvas, or null. */
  function cropBand(doc, canvas, band, opts) {
    opts = opts || {};
    if (!doc || !canvas || !band) return null;
    var W = canvas.width, H = canvas.height;
    if (!W || !H) return null;
    var by0 = Math.max(0, Math.floor(band.top * H)), by1 = Math.min(H, Math.ceil(band.bot * H));
    var bh = by1 - by0;
    if (bh < 12) return null;
    // One of two questions side by side is cut from its own column (`locate`).
    var bx0 = Math.max(0, Math.floor((band.l || 0) * W)), bw = Math.min(W, Math.ceil((band.r || 1) * W)) - bx0;
    if (bw < 24) return null;
    var probeMax = 900;
    var s = Math.min(1, probeMax / Math.max(bw, bh));
    var pw = Math.max(1, Math.round(bw * s)), ph = Math.max(1, Math.round(bh * s));
    var probe = doc.createElement('canvas');
    probe.width = pw; probe.height = ph;
    var pctx = probe.getContext('2d', { willReadFrequently: true });
    pctx.fillStyle = '#fff';
    pctx.fillRect(0, 0, pw, ph);
    pctx.drawImage(canvas, bx0, by0, bw, bh, 0, 0, pw, ph);
    var box = inkBox(pctx.getImageData(0, 0, pw, ph).data, pw, ph);
    probe.width = 0; probe.height = 0;
    if (!box) return null;
    var pad = Math.round(Math.max(10, W * 0.018));
    var x = Math.max(bx0, bx0 + Math.floor(box.x0 / s) - pad);
    var x2 = Math.min(bx0 + bw, bx0 + Math.ceil((box.x1 + 1) / s) + pad);
    var y = Math.max(by0, by0 + Math.floor(box.y0 / s) - pad);
    var y2 = Math.min(by1, by0 + Math.ceil((box.y1 + 1) / s) + pad);
    var w = x2 - x, h = y2 - y;
    if (w < 24 || h < 24) return null;
    var maxSide = opts.maxSide || 2000;
    var f = Math.min(1, maxSide / Math.max(w, h));
    var out = doc.createElement('canvas');
    out.width = Math.max(1, Math.round(w * f));
    out.height = Math.max(1, Math.round(h * f));
    var ctx = out.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, x, y, w, h, 0, 0, out.width, out.height);
    return out;
  }

  /* A question over a page break is its two pieces, one under the other,
     with a faint rule where the page turned. */
  function stack(doc, pieces) {
    pieces = (pieces || []).filter(Boolean);
    if (!pieces.length) return null;
    if (pieces.length === 1) return pieces[0];
    var gap = 28;
    var w = Math.max.apply(null, pieces.map(function (p) { return p.width; }));
    var h = pieces.reduce(function (a, p) { return a + p.height; }, 0) + gap * (pieces.length - 1);
    var out = doc.createElement('canvas');
    out.width = w; out.height = h;
    var ctx = out.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    var y = 0;
    pieces.forEach(function (p, i) {
      ctx.drawImage(p, 0, y);
      y += p.height;
      if (i < pieces.length - 1) {
        ctx.strokeStyle = '#d6d6d6';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(12, y + gap / 2);
        ctx.lineTo(w - 12, y + gap / 2);
        ctx.stroke();
        ctx.setLineDash([]);
        y += gap;
      }
    });
    return out;
  }

  root.QBand = {
    numOf: numOf,
    fromPdf: fromPdf,
    linesOf: linesOf,
    startsQ: startsQ,
    qNumOf: qNumOf,
    columnOf: columnOf,
    isSection: isSection,
    isFooter: isFooter,
    isHeader: isHeader,
    locate: locate,
    wordsIn: wordsIn,
    inkBox: inkBox,
    cropBand: cropBand,
    stack: stack,
    MARGIN_X: MARGIN_X
  };
})(typeof window !== 'undefined' ? window : globalThis);
