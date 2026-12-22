/* Optional feedback while working. It shares the normal one-page marking
   request and cache, but never files a mistake, awards points, or changes
   the worksheet's saved marking. Those belong to the explicit batch run. */
function installContinuousMarking(root) {
  'use strict';
  if (!studyUpdated() || root.ContinuousMarking) return;
  var toggle = $('cmToggle'), status = $('cmStatus'), review = $('cmReview');
  var session = null;
  var delay = 320;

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
    s.notes.forEach(function (entry) { entry.layer.remove(); });
    s.notes.clear();
    reviewLink(s);
  }
  function reset() {
    var s = session;
    session = null;
    toggle.checked = false;
    say('');
    if (!s) return;
    clearTimeout(s.timer);
    s.controller.abort();
    s.queue.clear();
    clearNotes(s);
  }
  function changed() {
    var s = session;
    if (!s) return;
    if (!current(s)) { reset(); return; }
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
  function pageMoved() {
    var s = session;
    if (!s) return;
    clearTimeout(s.timer);
    s.timer = setTimeout(function () {
      if (!current(s)) return;
      var before = s.here, after = visiblePage();
      if (!after || after === before) return;
      s.here = after;
      if (!allowed(before) || after.num <= before.num || marking.running || _markFiling === wsEpoch ||
          document.hidden || lessonPlayback || lessonCapture || wsInkHidden) return;
      syncActiveTextEditValue();
      if (!attempted(before.num)) return;
      var existing = s.notes.get(before);
      if (existing && valid(existing, premarkCtxSig())) return;
      s.queue.set(before, premarkInkSig(before.num));
      drain(s);
    }, delay);
  }
  async function drain(s) {
    if (s.draining) return;
    s.draining = true;
    try {
      while (current(s) && s.queue.size && !marking.running && _markFiling !== wsEpoch && !document.hidden) {
        if (_premark.busy) {
          try { await _premark.busy; } catch (_) {}
          continue;
        }
        var p = s.queue.keys().next().value, ink = s.queue.get(p);
        s.queue.delete(p);
        var job = check(s, p, ink);
        _premark.busy = job;
        _premark.num = p.num;      // the page a full run waits for; the others go ahead
        try {
          await job;
        } catch (e) {
          if (current(s) && !marking.running && e.name !== 'AbortError') {
            say(e.code === 'ANSWER_KEY_NOT_READY' ? e.message :
              'Page ' + p.num + ' could not be checked. Try Mark my work when you’re ready.');
          }
        } finally {
          if (_premark.busy === job) { _premark.busy = null; _premark.num = 0; }
          if (current(s) && !marking.running && status.dataset.checking === 'yes') {
            say('The page changed. Move on again to check the latest answer.');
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
    if (!aiAvailable(true) || (typeof root.aiLeadDown === 'function' && root.aiLeadDown())) {
      say('Page checks are unavailable right now. You can still use Mark my work.');
      return;
    }
    say('Checking page ' + p.num + '…', true);
    await Promise.all([
      aiWithDeadline(function () { return loadTeachingNotes(); }, 10000, signal),
      keyEnsureReady(signal),
      aiWithDeadline(function () { return paperLevelEnsure(); }, 10000, signal)
    ]);
    if (typeof markRefsReady === 'function') await markRefsReady();
    if (!same() || document.hidden || marking.running || wsInkHidden || !ready()) return;
    var entry = { page: p, ink: ink, context: premarkCtxSig(), ask: premarkPageSig(p.num),
      source: keySourceStamp(wsKey), guidance: wsMeta.guidance };
    if (!entry.context || !entry.ask) throw new Error('Missing marking instructions');
    var saved = premarkPageReuse(p.num, entry.context), rows;
    if (saved) rows = saved.rows;
    else {
      // A PDF render may already be queued. Let a cancellation release the
      // shared marking slot immediately without altering that render queue.
      var picture = await aiWithDeadline(function () { return markPagePicture(p); }, MARK_CALL_MS, signal);
      if (!same() || marking.running || document.hidden || wsInkHidden || !valid(entry, premarkCtxSig())) return;
      if (!picture || picture.ink !== ink) throw new Error('Unreadable page');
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
        throw new Error('Incomplete response');
      }
      rows = got.rows;
      // A foreground batch arriving during this read awaits _premark.busy.
      premarkPageKeep(p.num, ink, entry.context, rows);
    }
    if (marking.running || !same()) return;
    var ctx = { subject: wsMeta.subject, level: markLoLevel() };
    // Split questions need the batch run's previous-page context and stitch.
    var items = rows.filter(function (row) {
      return row && !row.continuation && (typeof row.studentAnswer === 'string' || typeof row.studentAnswer === 'number');
    })
      .map(function (row) { return _markNewItem(row, [p.num], ctx); })
      .filter(function (item) { return item && item.marked && ['correct', 'partial', 'wrong'].indexOf(item.verdict) >= 0; });
    if (!items.length) {
      say('No complete answer identified on page ' + p.num + '. Mark my work can check across pages.');
      return;
    }
    var old = s.notes.get(p);
    if (old) { old.layer.remove(); s.notes.delete(p); }
    draw(entry, items);
    s.notes.set(p, entry);
    reviewLink(s);
    say(showMarkPins ? 'Page ' + p.num + ' checked. Select a mark to read the explanation.' :
      'Page ' + p.num + ' checked. Turn on ticks to see the feedback.');
    if (!document.hidden && !wsInkHidden && showMarkPins) toast('Page ' + p.num + ' marked', 2400);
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
      if (item.feedback) note.append(element('p', 'cmFeedback', item.feedback));
      if (item.explanation && item.explanation !== item.feedback) note.append(element('p', '', item.explanation));
      if (!item.explanation && !item.feedback) note.append(element('p', '', 'No explanation was returned. Ask your tutor about this step.'));
      if (items.length > 1) {
        var nav = element('div', 'cmNav');
        nav.append(button('', 'Previous answer', '‹', function () { show(index - 1, true); }),
          element('span', '', (index + 1) + ' of ' + items.length),
          button('', 'Next answer', '›', function () { show(index + 1, true); }));
        note.append(nav);
      }
      place();
      if (focus) {
        note.tabIndex = -1;
        note.focus({ preventScroll: true });
        // Only an explicit review moves the viewport. A phone can fit a
        // whole page; scrolling to the note alone selects the next page.
        var area = $('viewerArea'), viewport = area.getBoundingClientRect();
        var paper = p.wrap.getBoundingClientRect(), box = note.getBoundingClientRect();
        var target = paper.height <= area.clientHeight ? paper : box;
        area.scrollTop += target.top + target.height / 2 - viewport.top - area.clientHeight / 2;
        if (box.left < viewport.left || box.right > viewport.right) {
          area.scrollLeft += box.left + box.width / 2 - viewport.left - area.clientWidth / 2;
        }
      }
    }
    function place() {
      if (note.hidden || layer.hidden) return;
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
      var pin = button('cmPin', title + '. Show explanation', symbol + ' ' + (item.marks || q), function () {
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
    show(0, false);
  }

  toggle.addEventListener('change', function () {
    if (!toggle.checked || view !== 'ws' || !pages.length) { reset(); return; }
    premarkCancel();
    session = { owner: owner(), controller: new AbortController(), queue: new Map(), notes: new Map(), here: visiblePage() };
    say('Ready for your next page.');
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
  $('viewerArea').addEventListener('input', function (event) {
    if (!current(session) || !event.target.closest('.annText')) return;
    session.notes.forEach(function (entry, p) {
      if (!p.wrap.contains(event.target)) return;
      entry.layer.remove();
      session.notes.delete(p);
      reviewLink(session);
      say('Answer changed. Move on again for new feedback.');
    });
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && current(session)) { changed(); drain(session); }
  });
  root.ContinuousMarking = {
    get enabled() { return !!session; },
    changed: changed, reset: reset,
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
      session.queue.clear();
      clearNotes(session);
      say('Mark my work is checking the booklet.');
    },
    batchEnded: function () {
      if (!current(session)) return;
      session.here = visiblePage();
      say('Ready for your next page.');
    }
  };
}
