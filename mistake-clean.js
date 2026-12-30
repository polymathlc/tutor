/* =====================================================================
   ✨ MISTAKE CLEAN — every mistake through Rapid add Plus's steps (v1.107.0)
   ---------------------------------------------------------------------
   Zhi Kai, 22 Dec 2026: "When a mistake is made in the /tutor app, the
   question is automatically cropped and processed through an identical
   system as /cer rapid add plus's. The diagram should be processed by ai to
   clean lines and a black and white diagram with clear labels. The picture
   should have a toggle to toggle the processed image with the not processed
   one. Processed one should be the default."

   This file is the LINE every filed mistake goes down, in the background:

     ① READ    its page is read by the server (`studyBuddyMistake`: GPT-6.3
               Astra, then Gemini, then Kimi) into blocks, with a rectangle
               round each figure; each figure is cut out of the CLEAN page
               and looked at once more for stray question text. The cuts are
               saved at once: the student already has the question set out,
               with the paper's own figures in it.
     ② REDRAW  each cut is redrawn as black line work with clear labels
               (ChatGPT Images, Gemini behind it), forced to pure black and
               white, and CHECKED against the cut, twice: its ink has to sit
               where the paper's does, and the server compares every label,
               number and arrow.
     ③ SAVED   A redraw that passes becomes the picture (`path`) and the cut
               is kept beside it (`orig`), one tap away. A redraw that
               changed anything gets one more go on the other engine; if that
               fails too, the paper's own picture stays and says so.

   WHY IT IS NOT IN THE MARKING RUN ANY MORE. It was, one question after
   another, with a ration of ten: a paper with fifteen wrong left five as
   photographs of a page for ever, and a tab closed early lost the rest. Now
   filing takes a moment, every mistake is on the line, and the line picks up
   where it stopped (`clean.state` on the mistake) on the next visit.

   📷 A QUESTION FROM DA VINCI (v1.122.0) goes down the same line, from the
   piece of the page that was cut out as it was filed. The pupil's own pencil
   is on that piece, so `host.written(m)` says so and every step is told to
   leave handwriting out: the words, the redraw and the check on it.

   IT KNOWS NOTHING OF FIREBASE. Everything comes in through `create(host)`,
   so the harness can run the whole line on stand-ins.

   On the mistake: `clean: { v, state: 'wait' | 'draw' | 'done', tries, run,
   at, by, model }`. On an image block: `path` (what is shown), `orig` (the
   paper's own cut, only when `path` is a redraw), `todo` (not redrawn yet),
   `kept` (why the paper's picture stayed: 'changed' | 'failed'). The
   whole-question picture says the same with `imagePath`, `imageOrig` and
   `clean.q`.
   ===================================================================== */
(function (root) {
  'use strict';

  var V = 1;
  var TRIES_MAX = 3;                    // goes at one step before the paper's own picture stands
  var RUN_MS = 10 * 60 * 1000;          // a claim older than this was a tab that closed
  var REST_MS = 5 * 60 * 1000;          // a mistake that failed is not asked again before this
  var AT_ONCE = 3;                      // questions on the line side by side
  var WORDING_CHARS = 600;
  var GRID = 16;
  var ASPECT_MAX = 1.25;                // reshaped by more than this: a different picture
  var INK_MIN = 0.3;                    // the share of inked cells the two must have in common

  /* ---- pure ---- */
  function str(v, cap) { return String(v == null ? '' : v).slice(0, cap || 4000); }
  function wordingOf(blocks) {
    return (blocks || []).filter(function (b) { return b && b.type === 'text' && b.text; })
      .map(function (b) { return str(b.text).replace(/\s+/g, ' ').trim(); }).join(' ').slice(0, WORDING_CHARS);
  }

  /* DOES A PART LEAN ON AN EARLIER PART THAT IS NOT THERE? "(b) Explain your answer in (a)."
     was practised without (a). `number` is the paper's own ("4(b)", "13b", "5(b)(ii)"), `text`
     the wording with its line breaks. An earlier letter or roman number is LOOKED FOR where it
     is spoken of, and is there when some line or sentence begins with it. */
  function leansOut(number, text) {
    var own = String(number || '').toLowerCase().replace(/^[^0-9]*\d+/, '').match(/[ivx]{2,}|[a-z]/g) || [];
    if (!own.length) return false;
    var t = String(text || '').toLowerCase().replace(/（/g, '(').replace(/）/g, ')');
    var before = [];
    [['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], ['i', 'ii', 'iii', 'iv', 'v', 'vi']].forEach(function (list) {
      var at = Math.max.apply(null, own.slice(0, 2).map(function (x) { return list.indexOf(x); }));
      if (at > 0) before = before.concat(list.slice(0, at));
    });
    return before.some(function (x) {
      var said = new RegExp('(?:^|[^a-z0-9])\\(?' + x + '\\)|\\bparts?\\s+\\(?' + x + '\\b').test(t);
      return said && !new RegExp('(?:^|[\\n.?!:;\\]。？！：；])[ \\t]*(?:\\d+\\s*)?\\(?' + x + '\\)[ \\t]*[^\\s.,;?!。，]').test(t);
    });
  }

  /* THE REDRAW'S WORDS. The base is the app's own clean-up prompt (what is
     damage, what is the drawing, invent nothing), which is Rapid add's; the
     two additions are the ones /cer makes for a question cut out of a
     student's paper, and the labels are what was asked for here. `whole` is
     the picture of the WHOLE question, where every word printed on it is the
     question and has to stay: the leaving-out is never said there. */
  /* `written` is a question cut from a page the pupil has WRITTEN on (Da Vinci,
     v1.122.0): their pencil is on the cut, and it is the one thing on it that
     must not come back in print. */
  var BY_HAND = ' A PUPIL HAS WRITTEN ON THIS PAPER BY HAND. Everything handwritten is NOT part of the question: working, answers, numbers and words in ' +
    'pencil or pen, circles round options, ticks, crosses, crossings-out, sketched lines and smudges, and a finger or shadow at the edge. Leave ALL of it out and leave ' +
    'white paper where it was: an answer box comes back EMPTY, an answer line comes back BLANK, a table cell that was filled in by hand comes back empty. Where the handwriting crosses ' +
    'something printed, draw the printed line, letter or number whole again. PRINT is in one even typeface or ruled dead straight; handwriting is uneven. Never set the pupil\'s writing in print.';
  function drawPrompt(base, wording, whole, written) {
    var w = str(wording, WORDING_CHARS).replace(/\s+/g, ' ').replace(/"/g, "'").trim();
    return str(base, 12000) + (written ? BY_HAND : '') + (whole ?
      ' THIS PICTURE IS ONE WHOLE PRINTED QUESTION. Keep EVERY word, number, option and mark allocation of it, in the same place and ' +
      'the same order, spelt exactly as printed. Leave nothing out.' :
      ' ONE EXCEPTION: this picture was cut out of a printed question, and the cut may have caught words of the QUESTION\'S OWN ' +
      'SENTENCES at its edges, or the question number. Leave those stray sentence fragments and the question number OUT, and leave ' +
      'white paper where they were. Keep every label, letter, number, unit, key and caption that belongs to the diagram itself.') +
      ' DRAW IT AS A WORKSHEET DIAGRAM: flat, front-on, crisp black ink on plain white, as printed in a primary-school worksheet. ' +
      'If the picture is slanted, shadowed, blurred or grey, draw the same figure square-on, evenly lit and sharp.' +
      ' MAKE THE LABELS CLEAR: set every label, letter, number and unit in plain, upright, solid black sans-serif print that is easy ' +
      'to read on a phone, beside exactly the part it names, with its pointer line one thin straight line that touches that part. ' +
      'The same words, the same spelling, the same numbers and the same count as the paper: never add, drop, translate or correct one.' +
      ' Pure black on pure white: no grey, no colour. Where the paper uses shading to tell parts apart, use simple black hatching or dots in the same places.' +
      (w && !whole ? ' The question\'s wording, which is typed beside the picture and must NOT be printed in it, is: "' + w + '"' : '');
  }

  /* Rapid add's own test of a redraw (`_rapidRedrawLooksFaithful`): the same
     shape, and ink in roughly the same places. a/b = { w, h, ink }. */
  function looksFaithful(a, b, written) {
    if (!a || !b || !a.w || !a.h || !b.w || !b.h) return false;     // nothing to judge on is not a pass
    var ra = a.w / a.h, rb = b.w / b.h;
    if (Math.max(ra, rb) / Math.min(ra, rb) > ASPECT_MAX) return false;
    var both = 0, either = 0, n = Math.min(a.ink.length, b.ink.length);
    for (var i = 0; i < n; i++) { if (a.ink[i] || b.ink[i]) either++; if (a.ink[i] && b.ink[i]) both++; }
    var inkA = a.ink.some(Boolean), inkB = b.ink.some(Boolean);
    if (inkA && !inkB) return false;                                // drawn as nothing at all
    if (either < 4) return true;
    /* The pupil's writing is on the cut and rightly NOT on the redraw, so the two
       can never share all their ink. What the redraw HAS must then stand where the
       cut has ink, and there must still be a drawing's worth of it. */
    if (written) {
      var drawn = b.ink.reduce(function (n, x) { return n + (x ? 1 : 0); }, 0);
      return both / drawn >= 0.6 && both / either >= INK_MIN / 2;
    }
    return both / either >= INK_MIN;
  }
  /* How much of the ink the two share: which of two placings is the better one. */
  function inkShared(a, b) {
    var both = 0, either = 0, n = a && b ? Math.min(a.ink.length, b.ink.length) : 0;
    for (var i = 0; i < n; i++) { if (a.ink[i] || b.ink[i]) either++; if (a.ink[i] && b.ink[i]) both++; }
    return either ? both / either : 0;
  }
  function inkGrid(px, w, h) {
    var sums = [], cnt = [], i, x, y, k, max = 0, ys = new Float32Array(w * h);
    for (k = 0; k < GRID * GRID; k++) { sums.push(0); cnt.push(0); }
    for (i = 0; i < w * h; i++) {
      ys[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
      if (ys[i] > max) max = ys[i];
    }
    var line = max * 0.75;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      k = Math.min(GRID - 1, (y * GRID / h) | 0) * GRID + Math.min(GRID - 1, (x * GRID / w) | 0);
      cnt[k]++;
      if (ys[y * w + x] < line) sums[k]++;
    }
    return sums.map(function (s, j) { return cnt[j] && s / cnt[j] >= 0.02 ? 1 : 0; });
  }
  /* Every pixel its own brightness, so a tint an image model added cannot
     survive (the import worker does the same to every black-and-white one). */
  function monochrome(px) {
    for (var i = 0; i < px.length; i += 4) {
      var v = Math.round(0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]);
      px[i] = px[i + 1] = px[i + 2] = v;
    }
    return px;
  }

  /* What the second look at a crop came back with, as the piece to keep, in
     fractions of the crop, or null to keep it whole. The refusals are Rapid
     add's: a sliver, the whole thing, or a cut that throws nearly all of it
     away is a confused reply, not a tidier crop. */
  function refineBox(reply) {
    var b = reply && reply.clean !== true && Array.isArray(reply.box_2d) && reply.box_2d.length === 4 ? reply.box_2d.map(Number) : null;
    if (!b || !b.every(function (n) { return isFinite(n) && n >= 0 && n <= 1000; })) return null;
    var h = b[2] - b[0], w = b[3] - b[1];
    if (h < 100 || w < 150 || (h > 960 && w > 960) || (w * h) / 1e6 < 0.12) return null;
    var x = Math.max(0, b[1] / 1000 - 0.012), y = Math.max(0, b[0] / 1000 - 0.012);
    return { x: x, y: y, w: Math.min(1 - x, w / 1000 + 0.024), h: Math.min(1 - y, h / 1000 + 0.024) };
  }

  /* WHERE A MISTAKE STANDS. One reader, so the card, the line and the button
     never disagree about whether there is anything left to do. */
  function stateOf(m) {
    var c = m && m.clean;
    return c && typeof c === 'object' && (Number(c.v) || 0) >= V ? String(c.state || '') : '';
  }
  function wants(m, now) {
    var s = stateOf(m);
    if (s !== 'wait' && s !== 'draw') return false;
    return !(Number(m.clean.run) > (now || Date.now()) - RUN_MS);
  }
  function figuresOf(m) { return (Array.isArray(m && m.blocks) ? m.blocks : []).filter(function (b) { return b && b.type === 'image' && b.path; }); }
  function keptOf(m) {
    if (stateOf(m) !== 'done') return 0;
    return figuresOf(m).filter(function (b) { return b.kept; }).length + (m.clean.q === 'changed' || m.clean.q === 'failed' ? 1 : 0);
  }
  /* A question the button is offered on: filed before this existed, or left
     with the paper's own picture. */
  function canClean(m) { return !!m && !!m.id && (!stateOf(m) || keptOf(m) > 0); }
  function fresh() { return { v: V, state: 'wait', tries: 0 }; }

  /* Every file a mistake owns, once each. */
  function pathsOf(m) {
    var out = [];
    function add(p) { if (p && typeof p === 'string' && out.indexOf(p) < 0) out.push(p); }
    if (!m) return out;
    add(m.imagePath); add(m.imageOrig);
    (Array.isArray(m.blocks) ? m.blocks : []).forEach(function (b) { if (b) { add(b.path); add(b.orig); } });
    return out;
  }
  function bare(b) {
    var o = {};
    ['type', 'text', 'path', 'orig', 'role', 'todo', 'kept'].forEach(function (k) { if (b[k]) o[k] = b[k]; });
    return o;
  }

  /* ---- the line ---- */
  function create(host) {
    var queue = [], busy = {}, waiting = {}, failedAt = {}, inHand = {}, running = 0, stopped = '', stoppedAt = 0, done = 0;
    var sourceTurn = Promise.resolve(), photos = {};
    function now() { return host.now ? host.now() : Date.now(); }
    /* Cut from a page the pupil wrote on: the server is told so with every step. */
    function byHand(m) { return !!(host.written && host.written(m)); }
    function later(message) { var e = new Error(message); e.kind = 'later'; return e; }

    function status(m) {
      if (!m || !m.id) return '';
      if (busy[m.id]) return 'working';
      if (queue.indexOf(m.id) >= 0) return stopped === 'cap' ? 'tomorrow' : 'waiting';
      return stopped === 'cap' && (stateOf(m) === 'wait' || stateOf(m) === 'draw') ? 'tomorrow' : '';
    }
    function left() { return Object.keys(busy).length + queue.length; }

    /* The step this mistake is on, `tries` counted before the work starts,
       so a page that kills the tab every time does not do it for ever. */
    async function claim(m) {
      var c = Object.assign({}, m.clean || fresh(), { v: V, run: now(), tries: (Number(m.clean && m.clean.tries) || 0) + 1 });
      await host.save(m.id, { clean: c });
      m.clean = c;
      return c;
    }
    async function put(id, patch) {
      await host.save(id, patch);
      var m = host.byId(id);
      if (m) {
        Object.keys(patch).forEach(function (k) { m[k] = patch[k]; });
        // What is remembered ABOUT the pictures and the wording goes with them.
        m._url = ''; m._origUrl = ''; m._hay = null; m._urlTried = false;
        host.changed(m, !!(patch.blocks || patch.imagePath));
      }
      return m;
    }
    function mine(uid, id) {
      if (host.uid() !== uid) throw Object.assign(new Error('signed out'), { kind: 'gone' });
      var m = host.byId(id);
      if (!m) throw Object.assign(new Error('removed'), { kind: 'gone' });
      return m;
    }

    /* ⓪ The first picture, for a question that has none yet: no AI, one after
       another and ahead of the reading, so a paper with ten wrong has ten
       pictures in the book in a few seconds, whatever the AI is doing. */
    function photo(uid, id) {
      if (photos[id] || !host.photo) return;
      photos[id] = sourceTurn = sourceTurn.then(async function () {
        var m = mine(uid, id);
        if (m.imagePath || figuresOf(m).length) return;
        var patch = await host.photo(m);
        if (!patch) return;
        m = mine(uid, id);
        await host.links(patch);
        await put(id, patch);
      }).catch(function (e) { if (!e || e.kind !== 'gone') host.warn && host.warn('no first picture', e); })
        .then(function () { delete photos[id]; });
    }

    /* ① */
    async function read(uid, id) {
      var m = mine(uid, id), pen = byHand(m);
      /* One page rendered at a time: two at 2200px side by side is what makes
         Safari throw the tab away. The answers are waited for side by side. */
      var turn = sourceTurn.then(function () { return host.source(m); });
      sourceTurn = turn.catch(function () {});
      var src = await turn;
      mine(uid, id);
      if (!src || !src.shots || !src.shots.length) {
        if (src && src.later) throw later('the worksheet could not be opened');
        return finishWithout(uid, id);
      }
      try {
        var got = await host.ask('read', {
          number: str(m.number, 16), question: str(m.question, 1200), written: pen,
          images: src.shots.map(function (s) { return host.jpeg(s.canvas); })
        });
        mine(uid, id);
        var built = host.build(got.result);
        var wording = wordingOf(built.blocks);
        var stamp = now().toString(36), blocks = [], lost = false;
        for (var i = 0; i < built.blocks.length; i++) {
          var b = built.blocks[i];
          if (b.type !== 'image') { blocks.push({ type: 'text', text: b.text }); continue; }
          var shot = src.shots[(b.page || 1) - 1] || src.shots[0];
          var cut = host.crop(shot.canvas, b.box, false, b.role === 'options');
          if (cut && b.role !== 'options') cut = await second(cut, wording, pen);
          mine(uid, id);
          if (!cut) { lost = true; continue; }
          var path = await host.upload(cut, id + '-r' + stamp + blocks.length);
          if (!path) { lost = true; continue; }
          inHand[path] = cut;
          var made = { type: 'image', path: path, todo: 1 };
          if (b.role) made.role = b.role;
          blocks.push(made);
        }
        /* A question that lost its figure, or whose words lean on one that was
           never found, cannot be answered from its wording alone. It is shown
           as the picture of the whole question instead. */
        var pics = blocks.some(function (x) { return x.type === 'image'; });
        if (lost || (!pics && host.needsFigure && host.needsFigure(wording))) blocks = [];
        /* …and so is a part whose earlier part was left out. The rectangle round "this question"
           may be round the part alone, so only a cut that is known to have it all will do. */
        var leans = !lost && leansOut(m.number, built.blocks.map(function (b) { return b.text || ''; }).join('\n'));
        if (leans && (src.band || m.imagePath)) blocks = [];
        var whole = src.keep ? '' : src.band || (built.qbox && !(leans && m.imagePath) ? host.crop((src.shots[(built.qpage || 1) - 1] || src.shots[0]).canvas, built.qbox, true) : '');
        var patch = { blocks: blocks, imageOrig: '' };
        m = mine(uid, id);
        if (whole) {
          var wp = await host.upload(whole, id + '-q' + stamp);
          if (wp) { patch.imagePath = wp; patch.shot = 'question'; inHand[wp] = whole; }
        }
        /* Set out again with no new picture of the whole question: a stored
           redraw goes back to the paper's own, which is what is redrawn. */
        if (!patch.imagePath && m.imageOrig) patch.imagePath = m.imageOrig;
        var before = pathsOf(m);
        var todo = blocks.some(function (x) { return x.todo; });
        var pic = patch.imagePath || m.imagePath;
        // A whole page is never redrawn: two other questions are on it.
        var q = !blocks.length && pic && (patch.shot || m.shot) === 'question' ? 'todo' : '';
        patch.clean = { v: V, state: todo || q ? 'draw' : 'done', tries: 0, run: todo || q ? now() : 0, at: now(),
          by: str(got.engine, 12), model: str(got.model, 40), q: q || (!blocks.length && pic ? 'failed' : '') };
        await host.links(patch);
        m = await put(id, patch);
        await tidy(before, m);
        return patch.clean.state;
      } finally { if (src.release) src.release(); }
    }
    /* No worksheet and no picture to read: whatever the card has is what it keeps. */
    async function finishWithout(uid, id) {
      var m = mine(uid, id);
      await put(id, { clean: { v: V, state: 'done', tries: 0, run: 0, at: now(), by: '', model: '', q: m.imagePath && !figuresOf(m).length ? 'failed' : '' } });
      return 'done';
    }
    async function second(cut, wording, pen) {
      try {
        var r = await host.ask('refine', { wording: wording, written: pen, images: [host.inline(cut)] });
        var box = refineBox(r && r.result);
        return box ? (await host.trim(cut, box)) || cut : cut;
      } catch (e) { return cut; }              // a crop with a stray word is still the question
    }
    async function tidy(before, m) {
      if (!m) return;
      var keep = pathsOf(m);
      for (var i = 0; i < before.length; i++) {
        if (keep.indexOf(before[i]) >= 0) continue;
        try { await host.remove(before[i]); } catch (e) { /* untidy, never unreadable */ }
      }
    }

    /* ② One picture. { path } of the redraw, { kept } when the paper's own
       stays, or a throw when it could not be judged and is worth asking again. */
    async function redraw(id, path, wording, name, whole, pen) {
      var cut = inHand[path] || await host.load(path);
      if (!cut) return { kept: 'failed' };
      var avoid = '', drew = false, unsure = null;
      for (var go = 0; go < 2; go++) {
        var out = null;
        try { out = await host.draw(drawPrompt(host.basePrompt, wording, whole, pen), cut, avoid); }
        catch (e) { unsure = e; break; }
        if (!out || !out.url) break;
        drew = true;
        avoid = out.engine || 'openai';
        var was = await host.measure(cut), pic = await host.finish(out.url, cut), now2 = pic && await host.measure(pic);
        /* The redraw is laid over the cut by its ink, and a pupil's writing round
           the figure moves the edges of that ink. Laid by its frame instead, it may
           sit better: whichever shares more with the cut is the one that is judged. */
        if (pen) {
          var framed = await host.finish(out.url, cut, true), f2 = framed && await host.measure(framed);
          if (f2 && (!now2 || inkShared(was, f2) > inkShared(was, now2))) { pic = framed; now2 = f2; }
        }
        if (!pic || !looksFaithful(was, now2, pen)) continue;
        var said = await host.ask('compare', { wording: whole ? '' : wording, written: pen, images: [host.inline(cut), host.inline(pic)] });
        if (said.result.faithful === true && !said.result.differences.length) {
          var p = await host.upload(pic, name);
          if (p) return { path: p };
          throw later('the picture could not be saved');
        }
      }
      if (!drew) throw later('no picture came back: ' + ((unsure && unsure.message) || ''));
      return { kept: 'changed' };
    }
    async function draw(uid, id) {
      var m = mine(uid, id), last = (Number(m.clean.tries) || 0) >= TRIES_MAX, stamp = now().toString(36);
      var words = wordingOf(m.blocks) || str(m.question, WORDING_CHARS), trouble = null;
      async function one(path, name, isWhole) {
        try { return await redraw(id, path, words, name, isWhole, byHand(m)); }
        catch (e) {
          if (e && e.kind === 'cap') throw e;
          if (last) return { kept: 'failed' };
          trouble = e;
          return null;
        }
      }
      var figs = figuresOf(m).filter(function (b) { return b.todo; });
      for (var i = 0; i < figs.length; i++) {
        var got = await one(figs[i].path, id + '-c' + stamp + i);
        m = mine(uid, id);
        if (!got) continue;
        var raw = figs[i].path;
        /* Saved one by one: the second figure failing must not cost the first. */
        var blocks = (m.blocks || []).map(function (b) {
          if (b.path !== raw || !b.todo) return bare(b);
          var n = bare(b);
          delete n.todo; delete n.kept;
          if (got.path) { n.path = got.path; n.orig = raw; } else n.kept = got.kept;
          return n;
        });
        await settle(id, { blocks: blocks });
      }
      if (m.clean.q === 'todo') {
        words = str(m.question, WORDING_CHARS);
        var whole = await one(m.imagePath, id + '-w' + stamp, true);
        m = mine(uid, id);
        if (whole) {
          var c = Object.assign({}, m.clean, { q: whole.path ? 'done' : whole.kept });
          await settle(id, whole.path ? { imagePath: whole.path, imageOrig: m.imagePath, clean: c } : { clean: c });
        }
      }
      if (trouble) throw trouble;
      m = mine(uid, id);
      await put(id, { clean: Object.assign({}, m.clean, { state: 'done', tries: 0, run: 0, at: now() }) });
      return 'done';
    }
    async function settle(id, patch) { await host.links(patch); return put(id, patch); }

    async function run(id) {
      var uid = host.uid(), m = host.byId(id);
      if (!uid || !m) return 'gone';
      if (photos[id]) await photos[id];
      if (!(m = host.byId(id)) || host.uid() !== uid) return 'gone';
      try {
        if ((Number(m.clean && m.clean.tries) || 0) >= TRIES_MAX && stateOf(m) === 'wait') {
          await finishWithout(uid, id);
          return 'failed';
        }
        /* Another tab or the phone may have it already: what is STORED decides,
           not the copy this tab loaded an hour ago. */
        if (host.latest) {
          var live = await host.latest(id);
          m = mine(uid, id);
          if (live === null) return 'gone';
          if (live) {
            ['clean', 'blocks', 'imagePath', 'imageOrig', 'shot'].forEach(function (k) { if (live[k] !== undefined) m[k] = live[k]; });
            if (!wants(m, now())) { m._url = ''; m._origUrl = ''; m._hay = null; host.changed(m, true); return stateOf(m) === 'done' ? 'done' : 'elsewhere'; }
          }
        }
        await claim(m);
        if (stateOf(m) === 'wait') { if (await read(uid, id) === 'done') return 'done'; }
        return await draw(uid, id);
      } catch (e) {
        if (e && e.kind === 'gone') return 'gone';
        if (host.uid() === uid && (m = host.byId(id)) && m.clean) {
          var c = Object.assign({}, m.clean, { run: 0 });
          if (e && e.kind === 'cap') { stopped = 'cap'; stoppedAt = now(); c.tries = Math.max(0, (Number(c.tries) || 1) - 1); }
          else { failedAt[id] = now(); host.warn && host.warn('mistake not cleaned yet', e); }
          try { await put(id, { clean: c }); } catch (x) { /* claimed again when the claim runs out */ }
        }
        return e && e.kind === 'cap' ? 'cap' : 'later';
      } finally {
        figuresOf(host.byId(id)).forEach(function (b) { delete inHand[b.path]; delete inHand[b.orig]; });
      }
    }

    function pump() {
      while (running < AT_ONCE && queue.length && stopped !== 'cap' && host.uid()) {
        (function (id) {
          running++;
          busy[id] = 1;
          host.changed(host.byId(id));
          run(id).then(function (word) {
            if (word === 'done') done++;
            (waiting[id] || []).forEach(function (f) { f(word); });
          }).finally(function () {
            delete busy[id]; delete waiting[id];
            running--;
            host.changed(host.byId(id));
            if (!left() || stopped === 'cap') { var n = done; done = 0; if (n || stopped) host.drained(n, stopped); }
            pump();
          });
        })(queue.shift());
      }
      if (stopped === 'cap' && queue.length) queue.forEach(function (id) { (waiting[id] || []).forEach(function (f) { f('cap'); }); delete waiting[id]; });
    }
    function add(ids, front) {
      var next = (ids || []).filter(function (id) {
        var m = host.byId(id);
        return m && !busy[id] && queue.indexOf(id) < 0 && wants(m, now()) && !(failedAt[id] > now() - REST_MS);
      });
      next.forEach(function (id) { photo(host.uid(), id); });
      if (next.length) queue = front ? next.concat(queue) : queue.concat(next);
      pump();
      return next.length;
    }
    /* Asked for by hand: an older mistake, or one whose paper picture stayed.
       A question already set out has only its pictures drawn again. */
    async function again(ids) {
      var ready = [];
      for (var i = 0; i < ids.length; i++) {
        var m = host.byId(ids[i]);
        if (!m || busy[m.id] || !canClean(m)) continue;
        var patch = keptOf(m) && figuresOf(m).length ? {
          blocks: (m.blocks || []).map(function (b) { var n = bare(b); if (n.kept) { delete n.kept; n.todo = 1; } return n; }),
          clean: Object.assign({}, m.clean, { state: 'draw', tries: 0, run: 0, q: /^(changed|failed)$/.test(m.clean.q || '') ? 'todo' : (m.clean.q || '') })
        } : { clean: fresh() };
        try { await put(m.id, patch); } catch (e) { continue; }
        delete failedAt[m.id];
        ready.push(m.id);
      }
      return add(ready, true);
    }
    /* Resolves with the word the mistake ended on. */
    function once(id) {
      return new Promise(function (resolve) {
        (waiting[id] = waiting[id] || []).push(resolve);
        if (busy[id] || queue.indexOf(id) >= 0) return;
        delete failedAt[id];
        (wants(host.byId(id), now()) ? Promise.resolve(add([id], true)) : again([id])).then(function (n) { if (!n) { delete waiting[id]; resolve('no'); } });
      });
    }
    return {
      add: add, again: again, once: once, status: status, left: left,
      sweep: function (list) {
        if (stopped && now() - stoppedAt > RUN_MS) stopped = '';     // a new day may have begun
        return add((list || []).filter(function (m) { return wants(m, now()); }).map(function (m) { return m.id; }));
      },
      reset: function () { queue = []; photos = {}; failedAt = {}; inHand = {}; stopped = ''; }
    };
  }

  /* ---- Clean | Original ---- */
  /* One picture's switch. `side` is the object the choice lives on (the block
     or the mistake), so the card, ✏️ Practise and the printed sheet show the
     same one; it is never saved, so every visit starts on Clean. The new
     picture is fetched BEFORE it is swapped in: a link that will not load
     leaves the one on screen where it is. */
  function toggle(doc, img, side, urls, onFail) {
    var box = doc.createElement('div');
    box.className = 'mcSwitch';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Which picture to show');
    var buttons = {};
    function paint() {
      ['clean', 'orig'].forEach(function (k) {
        var on = (side._show === 'orig' ? 'orig' : 'clean') === k;
        buttons[k].classList.toggle('on', on);
        buttons[k].setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      img.alt = side._show === 'orig' ? 'The picture as it was printed' : 'The picture, redrawn in black and white';
    }
    [['clean', 'Clean'], ['orig', 'Original']].forEach(function (row) {
      var b = doc.createElement('button');
      b.type = 'button';
      b.className = 'mcSide';
      b.textContent = row[1];
      b.title = row[0] === 'clean' ? 'The picture redrawn in clean black and white' : 'The picture as it was on your paper';
      // On a whiteboard the card itself listens for a drag.
      b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var was = side._show === 'orig' ? 'orig' : 'clean';
        if (row[0] === was) return;
        box.classList.add('mcBusy');
        Promise.resolve(urls[row[0]]()).then(function (url) {
          return new Promise(function (resolve, reject) {
            if (!url) { reject(new Error('no link')); return; }
            var probe = doc.createElement('img');
            if (img.crossOrigin) probe.crossOrigin = img.crossOrigin;
            probe.onload = function () { resolve(url); };
            probe.onerror = function () { reject(new Error('not loaded')); };
            probe.src = url;
          });
        }).then(function (url) { side._show = row[0]; img.src = url; paint(); }, function () { if (onFail) onFail(); })
          .then(function () { box.classList.remove('mcBusy'); });
      });
      buttons[row[0]] = b;
      box.appendChild(b);
    });
    paint();
    return box;
  }

  root.MistakeClean = {
    create: create, toggle: toggle,
    pure: { leansOut: leansOut, V: V, TRIES_MAX: TRIES_MAX, RUN_MS: RUN_MS, wordingOf: wordingOf, drawPrompt: drawPrompt, looksFaithful: looksFaithful, inkShared: inkShared, inkGrid: inkGrid,
      monochrome: monochrome, refineBox: refineBox, stateOf: stateOf, wants: wants, keptOf: keptOf, canClean: canClean, fresh: fresh, pathsOf: pathsOf, bare: bare }
  };
})(typeof window !== 'undefined' ? window : globalThis);
