/* Optional feedback while working. It shares the normal one-page marking
   request and cache, but never files a mistake, awards points, or changes
   the worksheet's saved marking. Those belong to the explicit batch run. */

/* Would these words give the answer away? What the pupil wrote already is hers.
   Hiding one line too many costs little, since a hint is one tap away. PURE. */
function feedbackTells(item) {
  function plain(t) {
    return String(t || '').replace(/([0-9])([¼½¾⅓⅔⅛])/g, '$1 $2').normalize('NFKC').replace(/⁄/g, '/').toLowerCase().replace(/(\d),(?=\d{3})/g, '$1');
  }
  function all(re, t) { return t.match(re) || []; }
  var NUM = /\d+(?:[.:\/]\d+)*/g, HAN = /[\u3400-\u9fff]+/g;
  var says = plain(item.feedback), hers = plain(item.studentAnswer), right = plain(item.answer), opt = plain(item.option).replace(/[^a-z0-9]/g, '');
  function fresh(list, among) { return list.filter(function (x) { return among.indexOf(x) < 0; }); }
  var nums = fresh(all(NUM, right), all(NUM, hers)), said = all(NUM, says);
  if (nums.some(function (n) { return said.indexOf(n) >= 0; })) return true;
  // “Choose B”, “option (2)”: never the letter alone, which may be the word “a”.
  if (opt && new RegExp('(?:\\b(?:option|answer|choice|choose|pick)\\s*(?:is\\s*)?\\(?' + opt + '\\b|\\(' + opt + '\\))').test(says)) return true;
  var words = all(/[a-zÀ-ɏ]{2,}/g, right).filter(function (w) {
    return !/^(?:the|an?|and|or|of|to|in|on|is|are|was|were|it|its|be|by|for|as|at|that|this|with|from|so)$/.test(w);
  });
  // “24 beads”: the unit is no secret when the question prints it.
  words = fresh(words, all(/[a-zÀ-ɏ]{2,}/g, hers + (all(NUM, right).length ? ' ' + plain(item.question) : '')));
  all(HAN, right).forEach(function (h) {
    if (h.length === 1) words.push(h);
    for (var i = 0; i + 1 < h.length; i++) words.push(h.slice(i, i + 2));
  });
  words = words.filter(function (w, i) { return words.indexOf(w) === i && (!/[\u3400-\u9fff]/.test(w) || hers.indexOf(w) < 0); });
  // “The water evaporated” says “evaporation”.
  function kin(a, b) {
    var m = Math.min(a.length, b.length), n = 0;
    while (n < m && a[n] === b[n]) n++;
    return a === b || (m >= 4 && n >= Math.max(4, m - 3));
  }
  var told = words.filter(function (w) {
    return /[\u3400-\u9fff]/.test(w) ? says.indexOf(w) >= 0 : all(/[a-zÀ-ɏ]{2,}/g, says).some(function (x) { return kin(x, w); });
  });
  return words.length > 0 && told.length * 2 >= words.length;
}
/* From the printed words alone: is the last question of `here` still going at the top
   of `next`? Told only when the pages say so plainly: this one's last question shows no
   marks and no answer line, and the next opens with options, or in the middle of a
   sentence. A page wrongly said to run on would lose its last question's mark. PURE. */
function pageRunsOver(here, next) {
  var MARKS = '[\\[(]\\s*\\d{1,2}\\s*(?:m|marks?)?\\s*[\\])]';
  function lines(t) {
    return String(t || '').split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(function (l) {
      return l && !/^(?:page\b.*|.*\bpage ?\d+|[-–—]?\s*\d{1,3}\s*[-–—]?|\d+\s*(?:\/|of)\s*\d+|(?:please )?turn over.*|go on to.*|©.*|(?:name|class|date)\b.*)$/i.test(l);
    });
  }
  // The same heading on every page, but for its number, is no part of a question.
  function bare(l) { return l.replace(/\d+/g, '#'); }
  var a = lines(here), heads = a.map(bare), alone = new RegExp('^' + MARKS + '$', 'i'), marked = new RegExp(MARKS + '\\s*$', 'i');
  var b = lines(next).filter(function (l) { return heads.indexOf(bare(l)) < 0 && !alone.test(l); }), at = -1;
  a.forEach(function (l, i) { if (/^(?:q(?:uestion)?\s*)?\d{1,2}\s*(?:[.)]|\()|^\(?[a-z]\s*\)/i.test(l)) at = i; });
  if (at < 0 || !b.length) return false;
  // Some PDFs put the marks at the right of a line down before its words.
  if (at > 0 && alone.test(a[at - 1])) return false;
  var last = a.slice(at);
  if (last.some(function (l) { return marked.test(l) || /\bans(?:wer)?\b\s*[:.]|_{3,}|\.{5,}|\(\s*\)/i.test(l); })) return false;
  if (/^\(\s*1\s*\)/.test(b[0])) return !last.some(function (l) { return /^\(\s*1\s*\)/.test(l); });       // its options
  if (/^[a-z]{2,}[ ,]/.test(b[0])) return true;
  return /^[\u3400-\u9fff]{4}/.test(b[0]) && /[\u3400-\u9fff，、；]$/.test(last[last.length - 1]) && !/^第|^[一二三四五六七八九十]+、/.test(b[0]);
}
function installContinuousMarking(root) {
  'use strict';
  if (!studyUpdated() || root.ContinuousMarking) return;
  var toggle = $('cmToggle'), status = $('cmStatus'), review = $('cmReview');
  var session = null;
  var delay = 320;
  /* How long a page still in sight is left alone after its last stroke or letter:
     the last question is often written with the next page filling more of the screen.
     An open text box waits longer: the words in it are not finished until it is shut. */
  var QUIET_MS = 6000, QUIET_BOX_MS = 15000;
  // After a check that failed, the next is this much later, and longer each time.
  var AGAIN_MS = 30000, AGAIN_MAX_MS = 240000;
  var MAX_CALLS = 40;            // page checks on one paper: a page changed twenty times is asked about twenty times
  var LAST_PAGE = 'This is the last page: use Mark my work when you finish it.';

  function owner() {
    return premarkOwner() + '|' + wsEpoch;
  }
  function current(s) {
    return !!s && session === s && view === 'ws' && s.owner === owner();
  }
  function allowed(p) {
    return p && studentPages().indexOf(p) >= 0 && !pageIsKey(p.num) && !keyPageHeld(p.num);
  }
  function attempted(num) {
    return annotations.some(function (a) {
      if (!a || a.page !== num) return false;
      if (a.type === 'text') return !!String(a.text || '').trim();
      if (a.type === 'pen') return a.points && a.points.length > 1;
      return ['rect', 'ellipse', 'arrow', 'line', 'image'].indexOf(a.type) >= 0;
    });
  }
  function say(message, checking) {
    status.dataset.checking = checking ? 'yes' : 'no';
    status.hidden = !message;
    status.textContent = message;
  }
  function reviewLink(s) {
    var last = Array.from(s.notes.keys()).pop();
    review.hidden = !last;
    review.textContent = last ? 'Review page ' + last.num : '';
  }
  function clearNotes(s) {
    var on = Array.from(s.notes.keys());
    s.notes.forEach(function (entry) { entry.layer.remove(); });
    s.notes.clear();
    on.forEach(pinsAgain);
    reviewLink(s);
  }
  // The saved mark of a question stands aside while this has a newer one (see `covers`).
  function pinsAgain(p) {
    if (marking.items.length && p.svg && pages.indexOf(p) >= 0) renderMarksOn(p);
  }
  function sameNumber(a, b) { return !!markNumKey(a.number) && markNumKey(a.number) === markNumKey(b.number); }
  /* A question put right since Mark my work says 2/2 here and 0/2 in the panel. Both are
     true, and only a new marking joins them: the line that says "checked" says that too. */
  function behind(s) {
    var from = marking.items.filter(function (it) { return it && it.marked; }), differs = false;
    s.notes.forEach(function (entry) {
      entry.items.forEach(function (item) {
        from.forEach(function (it) {
          if ((it.atPage || it.page) === entry.page.num && sameNumber(it, item) &&
            (it.verdict !== item.verdict || (it.marks && item.marks && it.marks !== item.marks))) differs = true;
        });
      });
    });
    return differs ? ' Mark it again to update your score.' : '';
  }
  function reset() {
    var s = session;
    session = null;
    toggle.checked = false;
    say('');
    if (!s) return;
    clearTimeout(s.timer);
    clearTimeout(s.later);
    s.controller.abort();
    s.queue.clear();
    clearNotes(s);
  }
  function changed() {
    var s = session;
    if (!s) return;
    if (!current(s)) { reset(); return; }
    if (s.hand) s.touched.set(s.hand, Date.now());
    lookLater(s, QUIET_MS);          // a page already left may have been written on again
    if (s.syncing || !s.notes.size) return;
    // The edit path calls here for every stroke. Compare once per frame,
    // without committing a contenteditable or rerendering the learner's SVG.
    s.syncing = true;
    requestAnimationFrame(function () {
      s.syncing = false;
      if (!current(s)) return;
      var ctx = premarkCtxSig(), removed = false;
      s.notes.forEach(function (entry, p) {
        entry.layer.hidden = !showMarkPins;
        if (valid(entry, ctx)) return;
        entry.layer.remove();
        s.notes.delete(p);
        pinsAgain(p);
        removed = true;
      });
      if (removed) {
        reviewLink(s);
        say('Page changed. Move on again to update the feedback.');
      }
    });
  }
  function ready() {
    return !wsKey.reading && !wsKey.scanPending &&
      (!(wsKey.pages.length || wsKey.path) || wsKey.rows.length > 0);
  }
  function valid(entry, ctx) {
    var p = entry.page;
    return allowed(p) && ready() && entry.source === keySourceStamp(wsKey) && entry.guidance === wsMeta.guidance &&
      entry.ink === premarkInkSig(p.num) &&
      entry.context === ctx && entry.ask === premarkPageSig(p.num);
  }
  function onLast(s) {
    var list = studentPages();
    return list.length > 0 && list[list.length - 1] === s.here;
  }
  function idle(s) { say((onLast(s) ? LAST_PAGE : 'Ready for your next page.') + behind(s)); }
  function away() {
    return marking.running || _markFiling === wsEpoch || document.hidden || lessonPlayback || lessonCapture || wsInkHidden;
  }
  function held(p) {
    return [drawing, moving, erasing, resizingPic].some(function (h) { return !!h && (!p || h.page === p); });
  }
  /* How much of what is on the screen is this page, from 0 to 1. */
  function share(p) {
    var area = $('viewerArea').getBoundingClientRect(), r = p.wrap.getBoundingClientRect();
    return Math.max(0, Math.min(r.bottom, area.bottom) - Math.max(r.top, area.top)) / Math.max(1, area.bottom - area.top);
  }
  /* How long until this page may be taken as finished: 0 is now. */
  function writing(s, p) {
    if (held(p)) return 1000;
    if (share(p) < .15) return 0;
    var box = editingId && annotations.some(function (a) { return a && a.id === editingId && a.page === p.num; });
    return Math.max(0, (box ? QUIET_BOX_MS : QUIET_MS) - (Date.now() - (s.touched.get(p) || 0)));
  }
  /* A page Mark my work has marked keeps those marks until something on it changes. */
  function settle(s) {
    marking.items.forEach(function (it) {
      if (!it || !it.marked) return;
      studentPages().forEach(function (p) {
        if (p.num === it.page || p.num === it.atPage || p.num === it.endPage) s.settled.set(p, premarkInkSig(p.num));
      });
    });
  }
  /* EVERY PAGE BEHIND THEM THAT IS WRITTEN ON AND HAS NO MARK FOR WHAT IT SAYS NOW.
     Only the page just left was ever looked at, once, as it was then: a last question
     written with the next page already filling the screen was never checked, nor was
     a page passed while the AI could not be reached. `first`: the page just left. */
  function look(s, first) {
    clearTimeout(s.later);
    if (!current(s) || away() || !s.here || s.full) return;
    var wait = s.trouble.until - Date.now();
    if (wait > 0) { lookLater(s, wait); return; }
    wait = 0;
    syncActiveTextEditValue();
    var ctx = premarkCtxSig(), todo = [];
    studentPages().forEach(function (p) {
      if (p.num >= s.here.num || !allowed(p) || !attempted(p.num)) return;
      var ink = premarkInkSig(p.num), note = s.notes.get(p);
      if (s.settled.get(p) === ink || s.none.get(p) === ink + '|' + ctx) return;
      if ((s.now && s.now.page === p && s.now.ink === ink) || (note && valid(note, ctx))) return;
      var ms = writing(s, p);
      if (ms) { wait = wait ? Math.min(wait, ms) : ms; return; }
      if (p === first) todo.unshift([p, ink]); else todo.push([p, ink]);
    });
    s.queue = new Map(todo);
    if (wait) lookLater(s, wait + 50);
    drain(s);
  }
  function lookLater(s, ms) {
    clearTimeout(s.later);
    s.later = setTimeout(function () { look(s); }, ms);
  }
  function pageMoved() {
    var s = session;
    if (!s) return;
    clearTimeout(s.timer);
    s.timer = setTimeout(function () {
      if (!current(s)) return;
      var before = s.here, after = visiblePage(), on = !!(after && before && after.num > before.num);
      if (!after) return;
      s.here = after;
      if (on && !away()) {           // moving on from a page asks for it, whatever became of it before
        s.trouble.until = 0;
        s.none.delete(before);
        if (!s.firm) s.settled.delete(before);
      }
      look(s, on ? before : null);
      if (after !== before && !s.draining && !marking.running && (onLast(s) || status.textContent.indexOf(LAST_PAGE) === 0)) idle(s);
    }, delay);
  }
  /* A check that failed is told once in each spell of trouble, where it can be read
     with the panel shut. `page`: it is this page's own fault, and the rest go on. */
  function failed(s, p, ink, e) {
    var words = e.away ? 'Page checks are unavailable right now. You can still use Mark my work.' :
      e.code === 'ANSWER_KEY_NOT_READY' ? e.message : 'Page ' + p.num + ' could not be checked. Try Mark my work when you’re ready.';
    say(words);
    if (e.page) s.none.set(p, ink + '|' + premarkCtxSig());
    else {
      s.queue.clear();
      s.trouble.until = Date.now() + Math.min(AGAIN_MAX_MS, AGAIN_MS * Math.pow(2, s.trouble.n++));
      lookLater(s, s.trouble.until - Date.now());
    }
    if (s.trouble.told || document.hidden) return;
    s.trouble.told = true;
    toast(e.page || e.code === 'ANSWER_KEY_NOT_READY' ? words
      : 'Page ' + p.num + ' could not be checked just now. Carry on: it is tried again by itself, and Mark my work marks every page.', 6000);
  }
  async function drain(s) {
    if (s.draining) return;
    s.draining = true;
    try {
      while (current(s) && s.queue.size && !marking.running && _markFiling !== wsEpoch && !document.hidden) {
        // Never under a hand that is writing: the picture is drawn by the same machine.
        if (held()) { await new Promise(function (go) { setTimeout(go, 250); }); continue; }
        if (_premark.busy) {
          try { await _premark.busy; } catch (_) {}
          continue;
        }
        var p = s.queue.keys().next().value, ink = s.queue.get(p);
        s.queue.delete(p);
        s.now = { page: p, ink: ink };
        var job = check(s, p, ink);
        _premark.busy = job;
        _premark.num = p.num;      // the page a full run waits for; the others go ahead
        try {
          await job;
        } catch (e) {
          if (current(s) && !marking.running && e.name !== 'AbortError') failed(s, p, ink, e);
        } finally {
          s.now = null;
          if (_premark.busy === job) { _premark.busy = null; _premark.num = 0; }
          if (current(s) && !marking.running && status.dataset.checking === 'yes') {
            say('The page changed. The latest answer is checked when you stop writing or move on.');
          }
        }
      }
    } finally { s.draining = false; }
  }
  async function check(s, p, ink) {
    var signal = s.controller.signal;
    function same() {
      return current(s) && allowed(p) && ink === premarkInkSig(p.num) && !lessonPlayback && !lessonCapture;
    }
    if (!same()) return;
    // ChatGPT being down is no reason to stop: the stand-ins mark a page as well.
    if (!aiAvailable(true)) throw Object.assign(new Error('No AI'), { away: true });
    say('Checking page ' + p.num + '…', true);
    await Promise.all([
      aiWithDeadline(function () { return loadTeachingNotes(); }, 10000, signal),
      keyEnsureReady(signal),
      aiWithDeadline(function () { return paperLevelEnsure(); }, 10000, signal)
    ]);
    if (typeof markRefsReady === 'function') await markRefsReady();
    if (!same() || document.hidden || marking.running || wsInkHidden || !ready()) {
      if (current(s) && !ready()) lookLater(s, 5000);
      return;
    }
    var entry = { page: p, ink: ink, context: premarkCtxSig(), ask: premarkPageSig(p.num),
      source: keySourceStamp(wsKey), guidance: wsMeta.guidance };
    if (!entry.context || !entry.ask) throw new Error('Missing marking instructions');
    var saved = premarkPageReuse(p.num, entry.context), rows;
    if (saved) rows = saved.rows;
    else {
      if (_premark.calls >= MAX_CALLS) {
        s.full = true;
        s.queue.clear();
        say('That is ' + MAX_CALLS + ' page checks on this paper, which is the most. Use Mark my work for the rest.');
        toast('That is ' + MAX_CALLS + ' page checks on this paper, which is the most. Use Mark my work for the rest.', 6000);
        return;
      }
      // A PDF render may already be queued. Let a cancellation release the
      // shared marking slot immediately without altering that render queue.
      var picture = await aiWithDeadline(function () { return markPagePicture(p); }, MARK_CALL_MS, signal);
      if (!same() || marking.running || document.hidden || wsInkHidden || !valid(entry, premarkCtxSig())) return;
      if (!picture || picture.ink !== ink) throw Object.assign(new Error('Unreadable page'), { page: true });
      // Only explicit page transitions with an attempt can reach this lane.
      // They also count against the speculative premark allowance.
      _premark.calls++;
      var raw = await aiWithDeadline(function (requestSignal) {
        return markBatchAsk([{ mimeType: 'image/jpeg', data: picture.data }],
          [p.num], studentPages().length, '', { lane: 'bg', signal: requestSignal });
      }, MARK_CALL_MS, signal);
      var got = markReadRows(raw, p.num);
      if (!current(s)) return;
      syncActiveTextEditValue();
      if (!same() || !valid(entry, premarkCtxSig())) return;
      if (!got.complete || !Array.isArray(got.rows) || !got.rows.length ||
          got.rows.some(function (row) { return !row || typeof row !== 'object' || Array.isArray(row); })) {
        _premark.missed[p.num] = ink + '|' + entry.context;
        throw Object.assign(new Error('Incomplete response'), { page: true });
      }
      rows = got.rows;
      // A foreground batch arriving during this read awaits _premark.busy.
      premarkPageKeep(p.num, ink, entry.context, rows);
    }
    if (marking.running || !same()) return;
    var again = s.trouble.n > 0;
    s.trouble = { until: 0, n: 0, told: false };
    var ctx = { subject: wsMeta.subject, level: markLoLevel() }, ends = rows[rows.length - 1];
    // Split questions need the batch run's previous-page context and stitch.
    var items = rows.filter(function (row) {
      return row && !row.continuation && (typeof row.studentAnswer === 'string' || typeof row.studentAnswer === 'number');
    })
      .map(function (row) { var item = _markNewItem(row, [p.num], ctx); if (item) item.ends = row === ends; return item; })
      .filter(function (item) { return item && item.marked && ['correct', 'partial', 'wrong'].indexOf(item.verdict) >= 0; });
    var list = studentPages(), at = list.indexOf(p), before = s.notes.get(list[at - 1]), half = before && before.items[before.items.length - 1];
    // This page carries on the last question of the one before, which was marked on half of it.
    if (half && half.ends && rows[0].continuation === true && markCarriesOn(half, rows[0])) {
      put(s, before, before.items.slice(0, -1));
    }
    var over = '';
    half = items[items.length - 1];
    if (half && half.ends && list[at + 1] && runsOver(p, list[at + 1], half)) {
      items.pop();
      over = (half.number ? 'Question ' + half.number : 'The last question') + ' may go on to the next page, so Mark my work checks it.';
    }
    if (again) look(s);              // the pages passed while nothing could be checked
    var last = onLast(s) ? ' ' + LAST_PAGE : '';
    if (!items.length) {
      s.none.set(p, ink + '|' + entry.context);
      put(s, entry, items);
      say((over || 'No complete answer identified on page ' + p.num + '. Mark my work can check across pages.') + last);
      return;
    }
    put(s, entry, items);
    say((showMarkPins ? 'Page ' + p.num + ' checked. Select a mark to read about it.' :
      'Page ' + p.num + ' checked. Turn on ticks to see the feedback.') + (over ? ' ' + over : '') + behind(s) + last);
    if (!document.hidden && !wsInkHidden && showMarkPins) toast('Page ' + p.num + ' marked', 2400);
  }

  /* This page's marks, in place of any it had. */
  function put(s, entry, items) {
    var old = s.notes.get(entry.page);
    if (old) { old.layer.remove(); s.notes.delete(entry.page); }
    if (items.length) {
      entry.items = items;
      draw(entry, items);
      s.notes.set(entry.page, entry);
    }
    pinsAgain(entry.page);
    reviewLink(s);
  }
  /* Does the last question of this page go on at the top of the next? Half of it must
     not be marked as the whole. Told from what is in hand already, never by asking:
     the next page's own marking when it is kept, or else the printed words. */
  function runsOver(p, next, half) {
    var kept = premarkPageReuse(next.num, premarkCtxSig());
    if (kept && kept.rows[0]) return kept.rows[0].continuation === true && markCarriesOn(half, kept.rows[0]);
    var words = typeof _markWords === 'undefined' || _markWords.epoch !== wsEpoch ? {} : _markWords.by;
    return pageRunsOver(words[p.num], words[next.num]);
  }

  function element(tag, cls, text) {
    var el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    return el;
  }
  function button(cls, label, text, click) {
    var el = element('button', cls, text);
    el.type = 'button';
    el.setAttribute('aria-label', label);
    el.addEventListener('click', click);
    return el;
  }
  // Sibling of the SVG. Neither a saved pen stroke nor part of the next
  // model image, printout or exported worksheet. Coordinates follow zoom.
  function draw(entry, items) {
    var p = entry.page, index = 0;
    var layer = entry.layer = element('div', 'cmLayer');
    layer.hidden = !showMarkPins;
    var note = element('section', 'cmNote');
    note.id = 'cmNote' + p.num;
    note.setAttribute('aria-label', 'Page ' + p.num + ' feedback');
    var pins = [], occupied = [];
    function close() {
      note.hidden = true;
      pins[index].setAttribute('aria-expanded', 'false');
      pins[index].focus({ preventScroll: true });
    }
    function show(i, focus) {
      index = (i + items.length) % items.length;
      var item = items[index], pin = pins[index];
      pins.forEach(function (b) { b.setAttribute('aria-expanded', String(b === pin)); });
      note.replaceChildren();
      note.hidden = false;
      note.dataset.result = item.verdict;
      var head = element('div', 'cmHeading');
      head.append(element('strong', '', pin.title), button('cmClose', 'Close explanation', '×', close));
      note.append(head);
      /* WHAT IS STILL WRONG IS STILL HERS TO PUT RIGHT. The explanation carries the working
         and the answer, and it stood under “Try again” while she was working. */
      if (item.verdict !== 'correct') {
        note.append(element('p', 'cmFeedback', item.feedback && !feedbackTells(item) ? item.feedback :
          item.verdict === 'partial' ? 'Part of this is right. Read the question again and look for what is missing.' :
            'This is not right yet. Read the question again and check each step.'));
        note.append(button('cmHint', 'Get a hint for this question', '💡 Get a hint', function () {
          close();
          setTool('hint');
          toast(HINT_TAP_SAYS, 4000);
        }), element('p', 'cmMore', 'Mark my work shows the full working.'));
      } else {
        if (item.feedback) note.append(element('p', 'cmFeedback', item.feedback));
        if (item.explanation && item.explanation !== item.feedback) note.append(element('p', '', item.explanation));
        if (!item.explanation && !item.feedback) note.append(element('p', '', 'No explanation was returned. Ask your tutor about this step.'));
      }
      if (items.length > 1) {
        var nav = element('div', 'cmNav');
        nav.append(button('', 'Previous answer', '‹', function () { show(index - 1, true); }),
          element('span', '', (index + 1) + ' of ' + items.length),
          button('', 'Next answer', '›', function () { show(index + 1, true); }));
        note.append(nav);
      }
      note.scrollTop = 0;            // the one before may have been read to its end
      place();
      if (focus) {
        note.tabIndex = -1;
        note.focus({ preventScroll: true });
        // Only an explicit review moves the viewport. A phone can fit a
        // whole page; scrolling to the note alone selects the next page.
        var area = $('viewerArea'), viewport = area.getBoundingClientRect();
        var paper = p.wrap.getBoundingClientRect(), box = note.getBoundingClientRect();
        var target = paper.height <= area.clientHeight ? paper : box;
        // “Open control panel” stands at the foot of a phone's screen, on top of ‹ and ›.
        area.scrollTop += target.top + target.height / 2 - viewport.top - (area.clientHeight - (target === box ? foot() : 0)) / 2;
        if (box.left < viewport.left || box.right > viewport.right) {
          area.scrollLeft += box.left + box.width / 2 - viewport.left - area.clientWidth / 2;
        }
      }
    }
    function foot() {
      var fab = $('buddyFab'), area = $('viewerArea').getBoundingClientRect(), r = fab.getBoundingClientRect();
      return r.width && r.top < area.bottom && r.top > (area.top + area.bottom) / 2 && r.right > area.left && r.left < area.right ? area.bottom - r.top + 8 : 0;
    }
    function place() {
      if (note.hidden || layer.hidden) return;
      var room = $('viewerArea').clientHeight - foot() - 12;
      note.style.maxHeight = room < 270 && room > 0 ? 'min(46%, ' + Math.max(110, room) + 'px)' : '';
      var pin = pins[index], y = pin.offsetTop, h = note.offsetHeight;
      var top = y + 24 + h < p.wrap.clientHeight - 6 ? y + 24 : y - h - 24;
      note.style.top = Math.max(6, top) + 'px';
    }
    entry.place = place;
    layer.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    layer.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') close(); });
    items.forEach(function (item, i) {
      var word = { correct: 'Correct', partial: 'Partly right', wrong: 'Try again' }[item.verdict];
      var symbol = { correct: '✓', partial: '½', wrong: '×' }[item.verdict];
      var q = item.number ? 'Q' + item.number.replace(/^q\s*/i, '') : 'Answer ' + (i + 1);
      var title = q + ' · ' + word + (item.marks ? ' · ' + item.marks : '');
      var pin = button('cmPin', title + '. Show ' + (item.verdict === 'correct' ? 'explanation' : 'feedback'), symbol + ' ' + (item.marks || q), function () {
        if (!note.hidden && index === i) close(); else show(i, true);
      });
      pin.title = title;
      pin.dataset.result = item.verdict;
      pin.setAttribute('aria-controls', note.id);
      var x = item.at ? item.at.x / 10 : 86, y = item.at ? item.at.y / 10 : 5;
      // Missing/coincident locations get a compact stack; the note navigator
      // also reaches every result on densely printed answer sheets.
      var step = 38 / Math.max(p.wrap.offsetHeight, 1) * 100;
      for (var j = 0; j < i && occupied.some(function (pt) {
        return Math.abs(pt.x - x) * p.wrap.offsetWidth < 8200 && Math.abs(pt.y - y) < step;
      }); j++) y = y + step < 97 ? y + step : 4;
      occupied.push({ x: x, y: y });
      pin.style.left = 'clamp(40px, ' + x + '%, 100% - 40px)';
      pin.style.top = Math.min(97, Math.max(3, y)) + '%';
      pins.push(pin);
      layer.append(pin);
    });
    layer.append(note);
    p.wrap.append(layer);
    entry.show = function () { show(index, true); };
    /* The first one that is NOT right is opened by itself. The praise for a right answer lay
       over the cross of the question below it; that one is a tap on its ✓ away. Nor does a
       note come up on a page she is writing on again. */
    var open = items.findIndex(function (item) { return item.verdict !== 'correct'; });
    index = Math.max(0, open);
    if (open < 0 || (typeof handBusy === 'function' && handBusy() && handLast.page === p.num)) note.hidden = true;
    else show(open, false);
  }

  toggle.addEventListener('change', function () {
    if (!toggle.checked || view !== 'ws' || !pages.length) { reset(); return; }
    premarkCancel();
    session = { owner: owner(), controller: new AbortController(), queue: new Map(), notes: new Map(), here: visiblePage(),
      touched: new Map(), none: new Map(), settled: new Map(), trouble: { until: 0, n: 0, told: false } };
    settle(session);
    idle(session);
  });
  review.addEventListener('click', function () {
    if (!current(session)) return;
    var last = Array.from(session.notes.values()).pop();
    if (!last || !valid(last, premarkCtxSig())) { changed(); return; }
    if (wsInkHidden || !showMarkPins) { say('Show your workings and ticks to review the feedback.'); return; }
    if (buddyCoversPage() && buddyPane === 'marking') closeBuddy();
    last.show();
  });
  $('viewerArea').addEventListener('scroll', pageMoved, { passive: true });
  // Which page the hand is on: a change is told without saying where.
  $('viewerArea').addEventListener('pointerdown', function (event) {
    if (!session) return;
    session.hand = pages.find(function (p) { return p.wrap.contains(event.target); }) || null;
  }, { capture: true, passive: true });
  $('viewerArea').addEventListener('input', function (event) {
    if (!current(session) || !event.target.closest('.annText')) return;
    pages.forEach(function (p) { if (p.wrap.contains(event.target)) session.touched.set(p, Date.now()); });
    lookLater(session, QUIET_BOX_MS);
    session.notes.forEach(function (entry, p) {
      if (!p.wrap.contains(event.target)) return;
      entry.layer.remove();
      session.notes.delete(p);
      pinsAgain(p);
      reviewLink(session);
      say('Answer changed. Move on again for new feedback.');
    });
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && current(session)) { changed(); look(session); }
  });
  root.ContinuousMarking = {
    get enabled() { return !!session; },
    changed: changed, reset: reset,
    // Has this page a check of that question? Then its older, saved mark is not drawn.
    covers: function (p, it) {
      var entry = current(session) && session.notes.get(p);
      return !!entry && entry.items.some(function (item) { return sameNumber(item, it); });
    },
    // What the notes on the page say, for the tutors. A pointer that gives the answer away is left out, as it is there.
    told: function () {
      if (!current(session) || !session.notes.size) return [];
      var ctx = premarkCtxSig(), out = [];
      session.notes.forEach(function (entry) {
        if (valid(entry, ctx)) entry.items.forEach(function (item) {
          out.push({ page: entry.page.num, number: item.number, verdict: item.verdict, marks: item.marks, studentAnswer: item.studentAnswer,
            feedback: item.verdict === 'correct' || !feedbackTells(item) ? item.feedback : '' });
        });
      });
      return out;
    },
    layout: function () {
      if (!current(session)) return;
      session.notes.forEach(function (entry) {
        entry.layer.hidden = !showMarkPins;
        entry.place();
      });
    },
    batchStarted: function () {
      if (!session) return;
      clearTimeout(session.timer);
      clearTimeout(session.later);
      session.queue.clear();
      clearNotes(session);
      say('Mark my work is checking the booklet.');
    },
    batchEnded: function () {
      if (!current(session)) return;
      session.here = visiblePage();
      session.firm = true;
      settle(session);
      idle(session);
    }
  };
}
