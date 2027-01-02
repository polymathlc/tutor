/* =====================================================================
   📕 WHEN A MISTAKE LEAVES THE BOOK                           (v1.125.0)
   ---------------------------------------------------------------------
   Zhi Kai, 31 December 2026: "mistakes only get taken out after 2 times
   getting correct in a row. interval of 2 weeks required get one time
   correct then the mistakes will be pushed 2 weeks later get another time
   correct and its out. practicising here as exported pdf must count as
   practicising mistakes and if correct it is the same effect as other
   options".

   So there is ONE rule, and every way of doing a question again goes
   through it: ✏️ Practise, ⚡ Quick practice, a paper marked again, and a
   printed sheet that comes back through the camera.

     to redo    never right since it was last wrong
     waiting    right once. It is put away until `due`, two weeks on
     sorted     right again, on or after that day: out of the book

   Wrong or half right at any of them, and it starts again from the
   beginning. Right a second time BEFORE the two weeks are up changes
   nothing: the point of the gap is that it is still known after it.

   WHAT IS KEPT, on the mistake's own document and nowhere else:
     run       1 while it is waiting, else 0
     due       ms: the start of the day it may be done again
     rightAt   ms: when it was right
     go        which piece of work that was, so that marking the same page
               twice is never two answers
     cleared   true once it is sorted (as it always was; `sortedBy: 'twice'`)
   A mistake sorted before this rule stays sorted.

   PURE: no clock, no page, no network. `now` is handed in.

   THE CODE ON PAPER. A printed question has to say which mistake it is, for
   it may come back in a month as a photograph. `codeOf` makes five letters
   and digits out of the mistake's own id (no 0 O 1 I L S 5 B 8, which pencil
   and cameras mix up), so nothing has to be kept anywhere to read it back:
   `find` looks for it among THIS student's mistakes and nobody else's.
   ===================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MistakeRule = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '1.129.0';
  var GOES = 12;                               // pieces of work remembered on one mistake
  var DAYS = 14, TIMES = 2, DAY = 864e5;
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* Two weeks on, from the START of the day it was right: done at five one Thursday, it can be done at four the Thursday it comes back. */
  function dueAfter(now) {
    var d = new Date(now);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + DAYS).getTime();
  }
  function runOf(m) { return m && !m.cleared && Number(m.run) >= 1 ? 1 : 0; }
  /* 'redo' | 'wait' | 'back' (right once, and the two weeks are up) | 'done' */
  function stateOf(m, now) {
    if (!m || m.cleared) return 'done';
    if (!runOf(m)) return 'redo';
    return (Number(m.due) || 0) > now ? 'wait' : 'back';
  }
  /* Is it asked for today? What waits is not; what is sorted is not. */
  function ready(m, now) { var s = stateOf(m, now); return s === 'redo' || s === 'back'; }

  /* ONE ANSWER to a question of the book. Gives { patch, did }: `patch` is what to write, or null when nothing changes.
       did  'once'   right the first time: put away until `due`
            'out'    right the second time, two weeks on: sorted
            'early'  right again too soon: it still waits
            'back'   wrong, or half right, after it had been right: it starts again
            'still'  wrong, and it was to be done again anyway
            'kept'   sorted already, and right (or half right) once more
            'again'  this piece of work said the same before: it was counted then
     `go` names the piece of work the answer is on ('' for one that can only be marked once, like ✏️ Practise). A sheet is
     marked more than once (the rest of it, a page again), and brings its old marks along every time: `goes` remembers what
     each piece of work last said, counted or not, and the same again is no news. An answer that was CHANGED on it is. */
  function answered(m, verdict, now, go) {
    if (verdict !== 'correct' && verdict !== 'partial' && verdict !== 'wrong') return { patch: null, did: '' };
    var had = Array.isArray(m.goes) ? m.goes : [], key = go ? String(go).slice(0, 80) + '=' : '';
    if (key && had.indexOf(key + verdict) >= 0) return { patch: null, did: 'again' };
    var r = counted(m, verdict, now);
    if (r.patch) r.patch.saidAt = now;
    if (key) r.patch = Object.assign(r.patch || { saidAt: now }, { goes: had.filter(function (x) { return String(x).indexOf(key) !== 0; }).concat(key + verdict).slice(-GOES) });
    return r;
  }
  function counted(m, verdict, now) {
    if (m.cleared) return verdict === 'wrong' ? { patch: { cleared: false, sortedBy: '', run: 0, due: 0 }, did: 'back' } : { patch: null, did: 'kept' };
    if (verdict !== 'correct') return runOf(m) ? { patch: { run: 0, due: 0 }, did: 'back' } : { patch: null, did: 'still' };
    if (!runOf(m)) return { patch: { run: 1, due: dueAfter(now), rightAt: now, cleared: false }, did: 'once' };
    if ((Number(m.due) || 0) > now) return { patch: null, did: 'early' };
    return { patch: { cleared: true, sortedBy: 'twice', run: 0, due: 0, rightAt: now }, did: 'out' };
  }
  /* Brought up again by hand: from the beginning, whatever it was. */
  function again() { return { cleared: false, sortedBy: 'pupil', run: 0, due: 0 }; }

  function day(ms) { var d = new Date(Number(ms) || 0); return isNaN(d.getTime()) || !(ms > 0) ? '' : d.getDate() + ' ' + MONTHS[d.getMonth()]; }
  /* Where it stands, in a few words for a chip. */
  function chip(m, now) {
    var s = stateOf(m, now);
    return s === 'done' ? 'Sorted' : s === 'wait' ? 'Right once, back on ' + day(m.due) : s === 'back' ? 'Right once, ready for the second time' : 'To redo';
  }
  /* What an answer did, said to the student. `m` as it was before. */
  function says(did, m, now) {
    if (did === 'once') return 'Right once. It comes back on ' + day(dueAfter(now)) + '. Get it right again then and it leaves your mistakes.';
    if (did === 'out') return 'Right twice in a row, two weeks apart. It has left your mistakes.';
    if (did === 'early') return 'Right again, and it still comes back on ' + day(m && m.due) + ', to see if it has stuck.';
    if (did === 'back') return 'It goes back to the start: right twice in a row, two weeks apart, and it is out.';
    return '';
  }
  /* The whole of a list: { redo, back, wait, done, next } and `next` is the first day one of the waiting ones comes back. */
  function count(list, now) {
    var c = { redo: 0, back: 0, wait: 0, done: 0, next: 0 };
    (list || []).forEach(function (m) {
      if (!m) return;
      var s = stateOf(m, now);
      c[s]++;
      if (s === 'wait' && (!c.next || m.due < c.next)) c.next = Number(m.due);
    });
    c.ready = c.redo + c.back;
    return c;
  }

  /* ---------------- the code on paper ---------------- */
  var SIGNS = '234679ACDEFGHJKMNPQRTUVWXYZ', LONG = 5;         // 27 signs, 5 of them: 14 million
  function codeOf(id) {
    var h = 0x811c9dc5, g = 0x9e3779b9, t = String(id || ''), i, c, out = '';
    if (!t) return '';
    for (i = 0; i < t.length; i++) { c = t.charCodeAt(i); h = Math.imul(h ^ c, 16777619); g = Math.imul(g ^ c, 2654435761); g ^= g >>> 13; }
    h = Math.imul(h ^ (h >>> 15), 2246822507); g = Math.imul(g ^ (g >>> 16), 3266489909);
    var n = (h >>> 0) * 1024 + ((g >>> 0) % 1024);
    for (i = 0; i < LONG; i++) { out += SIGNS[n % SIGNS.length]; n = Math.floor(n / SIGNS.length); }
    return out;
  }
  function printed(id) { var c = codeOf(id); return c ? '#' + c : ''; }
  /* As a reader may give it back: "#K7M2P", "# k7m2p", "(#K7M2P)". */
  function clean(said) {
    var t = String(said == null ? '' : said).toUpperCase().replace(/[^0-9A-Z]/g, '');
    return t.length === LONG ? t : '';
  }
  /* The mistake with this code among `list`, or null. Exactly it; or, one sign misread, the only one that is one sign away. */
  function find(said, list) {
    var t = clean(said), near = [], hit = null;
    if (!t) return null;
    (list || []).forEach(function (m) {
      if (!m || !m.id || hit) return;
      var c = m._code || (m._code = codeOf(m.id));
      if (c === t) { hit = m; return; }
      var off = 0;
      for (var i = 0; i < LONG; i++) if (c[i] !== t[i]) off++;
      if (off === 1) near.push({ m: m, c: c });
    });
    if (hit) return hit;
    // One sign wrong is believed when that sign is one we never print, or when nothing else is as near.
    return near.length === 1 ? near[0].m : null;
  }

  return { VERSION: VERSION, DAYS: DAYS, TIMES: TIMES, LONG: LONG, SIGNS: SIGNS, dueAfter: dueAfter, runOf: runOf, stateOf: stateOf, ready: ready, answered: answered, again: again,
           day: day, chip: chip, says: says, count: count, codeOf: codeOf, printed: printed, clean: clean, find: find };
});
