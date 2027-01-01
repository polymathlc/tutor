/* =====================================================================
   📚 POLYMATH PAPERS — FIVE BUTTONS  (v1.117.0, two more in v1.125.0)
   ---------------------------------------------------------------------
   Zhi Kai, 28 December 2026:

     “I want just 3 buttons. New Paper which brings up the menu to choose
      which paper … level, subject, schools … Then the other one is
      practice mistakes … split up to math and science, Chinese and
      English. Then you can also continue worksheet … Top left corner, you
      can choose which student under your account, which you can add. Allow
      them to add 5 students … each will have their own mistake list …
      they will remember when you load it so that users don't keep doing
      the same paper … the date, and the time it was last opened …
      This is only for the polymathlc.com.sg/papers platform.”

   and on 31 December: “add scan worksheet as the 4th button”, “add a 5th
   button mistakes analysis”. What stands behind those two is in files of
   their own, scan-sheet.js and mistakes-analysis.js.

   THIS FILE IS LOADED BY papers.html ONLY (tools/papers-app.mjs puts it
   there). Study Buddy never sees it, and it does nothing at all unless
   window.POLYMATH_PAPERS_APP is set.

   WHAT IT DRAWS
   • the header: the student at the top left, the name in the middle, Menu
     at the right. Study Buddy's own header buttons stay in the page,
     hidden, and Menu presses them, so each still has one place that runs it;
   • the home screen: New paper · Practice mistakes · Continue worksheet ·
     Scan worksheet · Mistakes analysis;
   • one screen behind each of them, and “All my papers” (the shelves Study
     Buddy has, whole) behind Menu.

   WHAT IT DOES NOT DO. It saves nothing itself. A paper is brought in by
   `paperFetch` and `handleUpload`, opened by `openWorksheet`, practised by
   `qpOpen`: index.html's own doors, with index.html's own rules.

   HOW A PAPER IS REMEMBERED. A paper taken from the library carries
   `paperUrl`, its address in the library, and every paper carries
   `lastOpenedAt`, written each time it is opened (it always was). So the
   library can say “Opened 27 Dec 2026, 3:15 pm” beside a paper this student
   has had open, on every device. A paper from before `paperUrl` is found by
   its name, and only when the name can mean one paper and no other. A paper
   with no date on it says so: a date is never made up.

   The pure half is exported for node: tools/papers-home-tests.mjs.
   ===================================================================== */
(function (root) {
  'use strict';

  var VERSION = '1.126.2';
  var PAGE = 40;                       // papers drawn at a time
  var ASK_AGAIN_MS = 4 * 36e5;         // “Who is this for?” once a visit; an iPad left open since the morning asks again
  var LOG_MAX = 400;                   // papers this device remembers by itself, for each student

  /* ==================================================================
     PURE
     ================================================================== */

  /* “27 Dec 2026, 3:15 pm”, or '' when there is no time to tell. */
  function when(ms) {
    var n = Number(ms) || 0;
    if (!(n > 0)) return '';
    var d = new Date(n);
    if (isNaN(d.getTime())) return '';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var h = d.getHours(), m = d.getMinutes();
    return d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear() + ', ' +
      ((h % 12) || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' am' : ' pm');
  }

  /* The library calls one exam by a dozen names (“SA2”, “Semestral Assessment 2”,
     “End Of Year Exam”). These are the ones a family looks for. */
  var EXAMS = ['Prelim', 'End of year (SA2)', 'Mid-year (SA1)', 'WA1', 'WA2', 'WA3', 'CA1', 'CA2', 'Tests and practice'];
  function examKind(e) {
    var t = String(e || '').toLowerCase().replace(/[\s_-]+/g, ' ');
    if (/prelim/.test(t)) return 'Prelim';
    if (/\bsa ?2\b|semestral assessment 2|end of year|\beoy\b/.test(t)) return 'End of year (SA2)';
    if (/\bsa ?1\b|semestral assessment 1|mid ?year/.test(t)) return 'Mid-year (SA1)';
    var wa = /(?:\bwa|weighted assessment) ?([123])\b/.exec(t);
    if (wa) return 'WA' + wa[1];
    var ca = /\bca ?([12])\b/.exec(t);
    if (ca) return 'CA' + ca[1];
    return 'Tests and practice';
  }

  /* What a library paper is called once it is the student's. */
  function titleOf(p) {
    return [p.sc, p.l, p.sl, p.e, p.y].filter(Boolean).join(' ').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  }

  /* Which papers the choices let through. */
  function choose(list, f) {
    f = f || {};
    var terms = String(f.q || '').toLowerCase().split(/\s+/).filter(Boolean);
    return (list || []).filter(function (p) {
      if (f.level && p.l !== f.level) return false;
      if (f.subject && p.sl !== f.subject) return false;
      if (f.school && p.sc !== f.school) return false;
      if (f.exam && examKind(p.e) !== f.exam) return false;
      if (f.year && String(p.y) !== String(f.year)) return false;
      if (f.fresh && f.opened && f.opened(p)) return false;
      if (!terms.length) return true;
      var hay = (p.sc + ' ' + p.e + ' ' + examKind(p.e) + ' ' + p.sl + ' ' + p.l + ' ' + p.y + ' ' + p.t).toLowerCase();
      return terms.every(function (t) { return hay.indexOf(t) !== -1; });
    });
  }

  /* Words of a paper's name, so that one title can be looked for in another. */
  function words(s) {
    return String(s || '').toLowerCase().replace(/\.pdf$/, '').replace(/primary\s*([1-6])/g, 'p$1')
      .replace(/mathematics|maths/g, 'math').split(/[^a-z0-9\u4e00-\u9fff]+/).filter(Boolean);
  }
  var NOISE = { paper: 1, exam: 1, examination: 1, school: 1, sch: 1, primary: 1, the: 1, and: 1, of: 1, pdf: 1, sg: 1, sgexam: 1, com: 1, download: 1 };

  /* WHICH PAPER OF THE LIBRARY AN OLDER WORKSHEET IS, by its name alone. Every word
     of the library's title must be in the worksheet's name (its school may stand
     beside the name instead), the title with the most words wins, and two titles
     that fit equally well are nobody's: better no mark than a wrong one. A number
     left over (“Test 2” against a plain “Test”) says it is another paper. */
  function findOld(w, rows) {
    var have = {}, best = null, most = 0, tie = false;
    words(w && w.name).concat(words(w && w.school)).forEach(function (x) { have[x] = 1; });
    var named = words(w && w.name);
    if (named.length < 4) return null;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i], t = r.words, ok = true;
      if (!have[r.year]) continue;
      for (var k = 0; k < t.length; k++) { if (!have[t[k]]) { ok = false; break; } }
      if (!ok || t.length < most) continue;
      var own = {};
      t.forEach(function (x) { own[x] = 1; });
      if (named.some(function (x) { return !own[x] && /^\d{1,2}$/.test(x); })) continue;
      if (t.length > most) { most = t.length; best = r.p; tie = false; }
      else tie = true;
    }
    return tie ? null : best;
  }
  function libraryWords(list) {
    return (list || []).map(function (p) {
      var seen = {};
      return { p: p, year: String(p.y), words: words(titleOf(p)).filter(function (x) {
        if (NOISE[x] || seen[x]) return false;
        seen[x] = 1;
        return true;
      }) };
    });
  }

  /* HOW FAR A PAPER HAS COME. Finished = marked, all of it: a run that stopped
     half-way is not, nor a paper being done again, nor one marked with a quarter or
     more of its questions still blank (a child who marks as they go along). */
  function progressOf(w) {
    var s = (w && w.score) || {};
    if (s.half) return { done: false, words: 'Marking not finished' };
    if (!(Number(s.attempted) > 0)) return { done: false, words: 'Not marked yet' };
    var got = s.correct + ' out of ' + s.attempted + ' right';
    if (s.last) return { done: false, words: 'Doing it again. Last time: ' + got };
    var blank = 0, all = 0, rows = (w.diagnostic && Array.isArray(w.diagnostic.rows)) ? w.diagnostic.rows : [];
    rows.forEach(function (r) {
      blank += Number(r && r.blank) || 0;
      all += (Number(r && r.blank) || 0) + (Number(r && r.ok) || 0) + (Number(r && r.half) || 0) + (Number(r && r.no) || 0);
    });
    if (blank && blank * 4 >= all) return { done: false, words: got + ', ' + blank + (blank === 1 ? ' question' : ' questions') + ' still blank' };
    return { done: true, words: got };
  }

  /* When a paper was last opened, in words. `opened` and `saved` in ms, either 0. */
  function openedWords(opened, saved) {
    if (opened > 0) return 'Last opened ' + when(opened);
    if (saved > 0) return 'Last saved ' + when(saved);
    return 'No opening date kept';
  }

  /* The four the mistakes are split into, in the order they are offered. */
  var SUBJECTS = [
    { key: 'math', name: 'Math', icon: 'math' },
    { key: 'science', name: 'Science', icon: 'science' },
    { key: 'english', name: 'English', icon: 'english' },
    { key: 'chinese', name: 'Chinese', icon: 'chinese' }
  ];
  /* `rows` as `qpCounts(...).subjects`: { key, open, total }. What has no subject is
     offered as “Others”, and only when there is something in it. */
  function subjectTiles(rows) {
    var by = {}, out, rest = [];
    (rows || []).forEach(function (r) { by[r.key] = r; });
    out = SUBJECTS.map(function (s) {
      var r = by[s.key] || { open: 0, total: 0 };
      delete by[s.key];
      return { key: s.key, name: s.name, icon: s.icon, open: r.open, total: r.total, wait: r.wait || 0 };
    });
    Object.keys(by).forEach(function (k) { if (by[k].total) rest.push({ key: k, name: k === 'both' ? 'Maths & Science' : 'Others', icon: 'other', open: by[k].open, total: by[k].total, wait: by[k].wait || 0 }); });
    return out.concat(rest);
  }
  function tileWords(t) {
    if (!t.total) return 'No mistakes yet';
    if (!t.open) return t.wait ? 'None today, ' + t.wait + ' coming back' : 'All ' + t.total + ' sorted';
    return t.open + ' to redo';
  }

  var pure = {
    VERSION: VERSION, EXAMS: EXAMS, SUBJECTS: SUBJECTS,
    when: when, examKind: examKind, titleOf: titleOf, choose: choose, words: words, findOld: findOld, libraryWords: libraryWords,
    progressOf: progressOf, openedWords: openedWords, subjectTiles: subjectTiles, tileWords: tileWords
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = pure;
  if (typeof document === 'undefined' || root.POLYMATH_PAPERS_APP !== true) return;

  /* ==================================================================
     THE PAGE HALF. index.html's globals are read at the moment they are
     needed; this file stands after its script.
     ================================================================== */
  function $id(id) { return document.getElementById(id); }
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
  var ICONS = {
    add: 'M12 5v14 M5 12h14',
    paper: 'M6 3h9l4 4v14H6z M15 3v4h4 M12.5 11v6 M9.5 14h6',
    again: 'M4 12a8 8 0 1 0 2.6-5.9 M4 4v4.5h4.5',
    on: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M10 8.5v7l5.5-3.5z',
    down: 'M6 9l6 6 6-6',
    back: 'M19 12H5 M11 6l-6 6 6 6',
    menu: 'M4 7h16 M4 12h16 M4 17h16',
    tick: 'M5 12.5l4.5 4.5L19 7.5',
    math: 'M5 7h6 M8 4v6 M14 7h5 M5.5 14.5l5 5 M10.5 14.5l-5 5 M14 15.5h5 M14 18.5h5',
    science: 'M9.5 3.5h5 M10.5 3.5v6L5 18.5a1.6 1.6 0 0 0 1.4 2.5h11.2a1.6 1.6 0 0 0 1.4-2.5l-5.5-9v-6 M8 15h8',
    english: 'M4 18l4.5-12L13 18 M5.6 14h5.8 M20 11.5v6.5 M20 14.7a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    chinese: 'M12 3.5v3 M4.5 6.5h15 M7 6.5c1 6 5 11 11.5 13.5 M17 6.5c-1 6-5 11-11.5 13.5',
    other: 'M6 12h.01 M12 12h.01 M18 12h.01',
    book: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z M5 18a2 2 0 0 1 2-2h12 M9 8h6',
    folder: 'M3 18V6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    upload: 'M12 16V4 M7 9l5-5 5 5 M5 20h14',
    camera: 'M4 8h3l2-3h6l2 3h3v11H4z M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7',
    chart: 'M5 20V11 M12 20V4 M19 20v-6',
    board: 'M4 4h16v12H4z M9 20l3-4 3 4',
    star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
    hand: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8 M12 16.6h.01',
    people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2.5 20a6.5 6.5 0 0 1 13 0 M16 4a4 4 0 0 1 0 7 M18.5 14.5c2 .8 3 2.6 3 5.5',
    notes: 'M6 3h13v18H6z M3 8h4 M3 16h4 M11 8h5 M11 12h5',
    engine: 'M8 8h8v8H8z M12 3v3 M12 18v3 M3 12h3 M18 12h3',
    eye: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    scan: 'M4 8V5a1 1 0 0 1 1-1h3 M16 4h3a1 1 0 0 1 1 1v3 M20 16v3a1 1 0 0 1-1 1h-3 M8 20H5a1 1 0 0 1-1-1v-3 M8 9h8 M8 12.5h8 M8 16h5',
    look: 'M4 5h16 M4 10h7 M4 15h5 M15.5 17.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M18.5 16.5L21 19',
    card: 'M3 6h18v12H3z M3 10h18 M7 14.5h4',
    install: 'M12 3v11 M8 10l4 4 4-4 M4 17v3h16v-3',
    apps: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
    out: 'M10 4H5v16h5 M14 8l4 4-4 4 M18 12H9'
  };
  function icon(name, cls) {
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'paIcon' + (cls ? ' ' + cls : ''));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    p.setAttribute('d', ICONS[name] || ICONS.other);
    svg.appendChild(p);
    return svg;
  }
  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function keep(key, value) { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); return true; } catch (e) { return false; } }

  /* ---------------- who is here ---------------- */
  function user() { return g('currentUser') || null; }
  function teacher() { return !!user() && !!call('isAdmin', user()); }
  function acting() { return !!user() && !!call('papersAsFamily', user()); }     // one of the teacher's own students
  function practising() { var c = g('CentreAdmin'); return !!(c && c.isPractice && c.isPractice()); }
  function family() { var s = g('myStudents'); return Array.isArray(s) ? s : []; }
  function student() { return teacher() ? null : call('activeStudent') || null; }
  function whoKey() { var st = student(); return (user() ? user().uid : '') + '|' + (st ? st.name : ''); }

  /* The teacher's own students, while he is the teacher here (index.html, `papersKidsRead`). */
  var teacherKids = { uid: '', list: null, asked: false, failed: 0 };
  function kids() { return teacher() && teacherKids.uid === user().uid && teacherKids.list ? teacherKids.list : (acting() ? family() : []); }
  function kidsLook() {
    if (!teacher() || (teacherKids.uid === user().uid && (teacherKids.asked || Date.now() - teacherKids.failed < 15000))) return;
    var uid = user().uid;
    teacherKids = { uid: uid, list: null, asked: true, failed: 0 };
    Promise.resolve(call('papersKidsRead', uid)).then(function (list) {
      if (teacherKids.uid !== uid) return;
      teacherKids.list = list || [];
      refresh();
    }, function (e) { console.warn('papers: the students could not be read', e); if (teacherKids.uid === uid) { teacherKids.asked = false; teacherKids.failed = Date.now(); } });
  }

  /* “Who is this for?” is asked once a visit, and only with two students or more. */
  function askKey() { return 'papersChosen:' + (user() ? user().uid : ''); }
  function chosen() { try { sessionStorage.setItem(askKey(), String(Date.now())); } catch (e) { chosen.at = Date.now(); } }
  function mustAsk() {
    if (teacher() || practising() || family().length < 2) return false;
    var at = 0;
    try { at = Number(sessionStorage.getItem(askKey())) || 0; } catch (e) { at = chosen.at || 0; }
    return !(Date.now() - at < ASK_AGAIN_MS);
  }

  /* The teacher's page and a student's page are two pages: what may be seen is settled as
     the page loads (`papersAsFamily`), so going from one to the other loads it again. */
  async function act(name) {
    var u = user();
    if (!u || u.email !== g('ADMIN_EMAIL')) return;
    if (call('workOnItsWay') && g('view') !== 'ws') { call('toast', 'Your work is still being saved. Try again in a moment.', 5000); return; }
    try { await call('leaveWorksheet', 6000); } catch (e) { console.warn(e); }
    var kept = name ? keep('tutorActiveName:' + u.uid, name) && keep('papersActing:' + u.uid, '1') : keep('papersActing:' + u.uid, null);
    if (!kept) { call('toast', 'This browser is not letting the page remember who is working. Allow storage for this site, then try again.', 8000); return; }
    if (name) chosen();
    root.location.reload();
  }
  /* Student `i` of the list at the top left. */
  function pick(i) {
    if (practising()) return;
    if (teacher()) { var k = kids()[i]; if (k) act(k.name); return; }
    if (!family()[i]) return;
    chosen();
    letGo();
    call('pickStudent', i);
    refresh();
  }

  /* ---------------- which screen ---------------- */
  var panel = 'home';               // home | new | mistakes | continue | scan | analysis | shelf
  var TITLES = { 'new': 'New paper', mistakes: 'Practice mistakes', 'continue': 'Continue worksheet', scan: 'Scan worksheet', analysis: 'Mistakes analysis', shelf: 'All my papers' };
  function inside() { return panel !== 'home' && !!user(); }
  function go(to) {
    if (!user()) { call('signIn'); return; }
    if (panel === 'new' && to !== 'new') letGo();
    if (panel === 'analysis' && to !== 'analysis') leaveAnalysis();
    if (g('view') !== 'home') call('goHome');
    panel = to;
    drawNow();
    toTop();
    if ((to === 'mistakes' || to === 'analysis') && !call('mistakesKnown')) call('loadMistakes', true);
    call('navSync');
    var h = to === 'home' ? $id('paHello') : $id('paTitle');
    if (h) { try { h.focus({ preventScroll: true }); } catch (e) { /* old Safari */ } }
  }
  function back() { go('home'); }
  function toTop() { var v = $id('homeView'); if (v) v.scrollTop = 0; }
  /* index.html is showing another of its views: coming home from it is coming to the five buttons. */
  function seen(view) {
    if (view !== 'home') { if (panel === 'analysis') leaveAnalysis(); panel = 'home'; popShut(); taking = null; say(''); }
    refresh();
  }

  /* A remark still being typed is saved on the way out. */
  function leaveAnalysis() { if (root.MistakesAnalysis) root.MistakesAnalysis.leave(); }

  /* ---------------- the header ---------------- */
  var head = null, shown = {};
  function buildHeader() {
    var header = document.querySelector('#app > header');
    if (!header || head) return;
    head = { header: header };
    var wrap = make('div', 'paWhoWrap');
    wrap.id = 'paWhoWrap';
    head.who = button('paWho', null, function () { if (head.pop.hidden) popOpen(); else popShut(); });
    head.who.id = 'paWho';
    head.who.setAttribute('aria-haspopup', 'true');
    head.who.setAttribute('aria-expanded', 'false');
    head.pop = make('div', 'paPop');
    head.pop.id = 'paWhoPop';
    head.pop.hidden = true;
    head.pop.setAttribute('role', 'group');
    head.pop.setAttribute('aria-label', 'Choose a student');
    wrap.appendChild(head.who);
    wrap.appendChild(head.pop);
    head.brand = button('paBrand', 'Polymath Papers', function () { panel = 'home'; if (g('view') === 'home') go('home'); else call('goHome'); });
    head.brand.id = 'paBrand';
    head.brand.title = 'Back to the five buttons';
    head.menu = button('paMenuBtn', null, menuOpen);
    head.menu.id = 'paMenuBtn';
    head.menu.setAttribute('aria-haspopup', 'dialog');
    head.menu.appendChild(icon('menu'));
    head.menu.appendChild(make('span', '', 'Menu'));
    header.insertBefore(head.menu, header.firstChild);
    header.insertBefore(head.brand, header.firstChild);
    header.insertBefore(wrap, header.firstChild);
    document.addEventListener('pointerdown', function (e) { if (!head.pop.hidden && !wrap.contains(e.target)) popShut(); }, true);
    document.addEventListener('focusin', function (e) { if (!head.pop.hidden && !wrap.contains(e.target)) popShut(); });
    wrap.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || head.pop.hidden) return;
      e.preventDefault(); e.stopPropagation(); popShut(); head.who.focus();
    });
  }
  function initial(name) { return (Array.from(String(name || '').trim())[0] || '?').toUpperCase(); }
  function avatar(name) { var a = make('span', 'paAv', initial(name)); a.setAttribute('aria-hidden', 'true'); return a; }
  function drawHeader() {
    if (!head) return;
    var on = !!user(), st = student(), name = teacher() ? g('ADMIN_DISPLAY_NAME') || 'Teacher' : (st ? st.name : 'Add a student');
    var what = teacher() ? 'Teacher' : (st ? call('levelLabel', st.level) : '');
    head.who.hidden = !on;
    head.menu.hidden = !on;
    var sig = [on, name, what, practising()].join('|');
    if (shown.head === sig) return;
    shown.head = sig;
    head.who.textContent = '';
    head.who.appendChild(avatar(name));
    var t = make('span', 'paWhoText');
    t.appendChild(make('b', '', name));
    if (what) t.appendChild(make('small', '', what));
    head.who.appendChild(t);
    if (!practising()) head.who.appendChild(icon('down', 'paDown'));
    head.who.disabled = practising();
    head.who.setAttribute('aria-label', 'Student: ' + name + (what ? ', ' + what : '') + (practising() ? '' : '. Change or add a student'));
  }
  function popShut() { if (head && !head.pop.hidden) { head.pop.hidden = true; head.who.setAttribute('aria-expanded', 'false'); } }
  function popOpen() {
    if (!user() || practising()) return;
    drawPop();
    head.pop.hidden = false;
    head.who.setAttribute('aria-expanded', 'true');
  }
  function popRow(name, what, on, press) {
    var b = button('paPopRow' + (on ? ' on' : ''), null, function () { popShut(); press(); });
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.appendChild(avatar(name));
    var t = make('span', 'paWhoText');
    t.appendChild(make('b', '', name));
    t.appendChild(make('small', '', what));
    b.appendChild(t);
    if (on) b.appendChild(icon('tick', 'paTick'));
    return b;
  }
  function drawPop() {
    var box = head.pop, most = 5, list = teacher() ? kids() : family(), now = student();
    try { most = root.TutorStudents.pure.MAX_ON_PAPERS; } catch (e) { /* students.js did not load */ }
    box.textContent = '';
    box.appendChild(make('p', 'paPopHead', 'Who is working?'));
    if (teacher() || acting()) box.appendChild(popRow(g('ADMIN_DISPLAY_NAME') || 'Teacher', 'Teacher', teacher(), function () { if (!teacher()) act(''); }));
    var papers = teacher() ? [] : call('papersByStudent') || [], wrong = teacher() ? [] : call('mistakesByStudent') || [];
    list.forEach(function (st, i) {
      var bits = [call('levelLabel', st.level)];
      if (papers[i] !== undefined) bits.push(papers[i] + (papers[i] === 1 ? ' paper' : ' papers'));
      if (wrong[i] !== undefined) bits.push(wrong[i] + (wrong[i] === 1 ? ' mistake' : ' mistakes'));
      box.appendChild(popRow(st.name, bits.filter(Boolean).join(' · '), !teacher() && st === now, function () { pick(i); }));
    });
    if (teacher() && !teacherKids.list) {
      box.appendChild(make('p', 'paPopNote', teacherKids.asked ? 'Loading your students…' : 'Your students could not be loaded. Close this and open it again.'));
      kidsLook();
    } else if (list.length < most) {
      var add = button('paPopAdd', null, function () { popShut(); if (root.TutorStudents) root.TutorStudents.openAdd(); });
      add.id = 'paAddStudent';
      add.appendChild(icon('add'));
      add.appendChild(make('span', '', 'Add a student'));
      box.appendChild(add);
      box.appendChild(make('p', 'paPopNote', list.length ? list.length + ' of ' + most + ' students' : 'Up to ' + most + ' students'));
    } else box.appendChild(make('p', 'paPopNote', list.length > most ? 'This account has ' + list.length + ' students. All of them stay.' : 'This account has ' + most + ' students, the most it can have.'));
    if (!teacher() && list.length) {
      var edit = button('paPopEdit', 'Change a level or subject', function () { popShut(); if (root.TutorStudents) root.TutorStudents.openManager(); });
      edit.id = 'paEditStudents';
      box.appendChild(edit);
    }
  }

  /* ---------------- the screens' frame ---------------- */
  var body = null;
  function buildBody() {
    var home = $id('homeSignedIn');
    if (!home || body) return;
    body = {};
    body.root = make('div', 'paHome');
    body.root.id = 'paHome';
    // The two lines that must be seen wherever one is: a newer version, and a paper on its way up.
    var after = $id('newVersion'), up = $id('upState');
    if (after) { var says = after.querySelector('span'); if (says) says.textContent = 'There is a newer Polymath Papers.'; after.after(body.root); } else home.insertBefore(body.root, home.firstChild);
    if (up) body.root.before(up);
    /* the five buttons */
    body.home = make('section', 'paScreen paScreenHome');
    body.home.id = 'paScreenHome';
    body.hello = make('h1', 'paHello');
    body.hello.id = 'paHello';
    body.hello.tabIndex = -1;
    body.home.appendChild(body.hello);
    var three = make('div', 'paThree');
    body.big = {};
    [['new', 'paNew', 'paper', 'New paper'], ['mistakes', 'paMistakes', 'again', 'Practice mistakes'], ['continue', 'paContinue', 'on', 'Continue worksheet'],
     ['scan', 'paScan', 'scan', 'Scan worksheet'], ['analysis', 'paAnalysis', 'look', 'Mistakes analysis']].forEach(function (x) {
      var b = button('paBig paBig-' + x[0], null, function () { go(x[0]); });
      b.id = x[1];
      if ((x[0] === 'scan' && !root.ScanSheet) || (x[0] === 'analysis' && !root.MistakesAnalysis)) b.hidden = true;      // its file did not load: no button that does nothing
      var i = make('span', 'paBigIcon');
      i.appendChild(icon(x[2]));
      b.appendChild(i);
      var t = make('span', 'paBigText');
      t.appendChild(make('b', '', x[3]));
      var says = make('small', '');
      t.appendChild(says);
      b.appendChild(t);
      body.big[x[0]] = says;
      three.appendChild(b);
    });
    body.home.appendChild(three);
    body.root.appendChild(body.home);
    /* everything behind them: one bar with Back, then the screen */
    body.bar = make('div', 'paBar');
    var bk = button('paBack', null, back);
    bk.id = 'paBack';
    bk.appendChild(icon('back'));
    bk.appendChild(make('span', '', 'Back'));
    body.title = make('h1', 'paTitle');
    body.title.id = 'paTitle';
    body.title.tabIndex = -1;
    body.bar.appendChild(bk);
    body.bar.appendChild(body.title);
    body.root.appendChild(body.bar);
    ['new', 'mistakes', 'continue', 'scan', 'analysis'].forEach(function (k) {
      body[k] = make('section', 'paScreen paScreen-' + k);
      body[k].id = 'paScreen-' + k;
      body.root.appendChild(body[k]);
    });
    buildNew();
  }
  function put(node, text) { if (node && node.textContent !== text) node.textContent = text; }

  /* ---------------- the home screen ---------------- */
  function drawHome() {
    var st = student();
    put(body.hello, st ? 'Hi ' + st.name : (teacher() ? 'Hi ' + (g('ADMIN_DISPLAY_NAME') || '') : 'Hello'));
    put(body.big['new'], 'Pick by level, subject and school');
    var c = counts(), known = call('mistakesKnown');
    put(body.big.mistakes, !c.total ? (known ? 'No mistakes yet' : 'Math, Science, English, Chinese') : (c.open ? c.open + ' to redo' : c.wait ? 'None today, ' + c.wait + ' coming back' : 'All ' + c.total + ' sorted'));
    put(body.big.scan, 'Photos, files or camera');
    put(body.big.analysis, !c.total ? 'Look back and learn' : 'Look back on ' + (c.total === 1 ? '1 question' : 'all ' + c.total));
    var list = mine().filter(function (x) { return !x.at.done; });
    put(body.big['continue'], !loaded() ? (g('listOffline') ? 'You are offline' : 'Loading your papers…')
      : !list.length ? 'Nothing unfinished'
      : list.length === 1 ? '1 unfinished paper' : list.length + ' unfinished papers');
  }
  function loaded() { return !!g('worksheetsLoaded') && !(g('listOffline') && !(g('worksheets') || []).length); }
  function counts() { return call('qpCounts', call('myMistakes') || [], 'all') || { open: 0, total: 0, subjects: [] }; }

  /* ---------------- the student's papers ---------------- */
  function stamp(v) { return call('stampOf', v) || 0; }
  function nameOf(w) { return call('worksheetName', w, g('assignments'), g('assignmentsLoaded')) || w.name || 'Untitled'; }
  function mine() {
    return (g('worksheets') || []).map(function (w) {
      var opened = stamp(w.lastOpenedAt), saved = stamp(w.updatedAt);
      return { w: w, opened: opened, saved: saved, last: Math.max(opened, saved), at: progressOf(w) };
    }).sort(function (a, b) { return b.last - a.last; });
  }

  /* What this device remembers by itself: { address: ms }. It is only ever a help: for a
     paper that was deleted since, which the shelf cannot tell about any more. */
  function logKey() { return 'papersOpened:' + whoKey(); }
  function log() { try { var o = JSON.parse(read(logKey()) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function logNote(url) {
    var o = log(), all;
    o[url] = Date.now();
    all = Object.keys(o);
    if (all.length > LOG_MAX) all.sort(function (a, b) { return o[a] - o[b]; }).slice(0, all.length - LOG_MAX).forEach(function (k) { delete o[k]; });
    keep(logKey(), JSON.stringify(o));
  }

  /* Library address → this student's worksheet of it (the one opened last). */
  var opened = { of: null, n: -1, list: null, who: '', by: {}, log: {} }, libWords = { of: null, rows: [] };
  function openedNow() {
    var sheets = g('worksheets') || [], list = g('paperList');
    if (opened.of === sheets && opened.n === sheets.length && opened.list === list && opened.who === whoKey()) return opened;
    var by = {};
    function take(url, w) { var had = by[url]; if (!had || Math.max(stamp(w.lastOpenedAt), stamp(w.updatedAt)) > Math.max(stamp(had.lastOpenedAt), stamp(had.updatedAt))) by[url] = w; }
    sheets.forEach(function (w) { if (w && w.paperUrl) take(w.paperUrl, w); });
    if (Array.isArray(list)) {
      if (libWords.of !== list) libWords = { of: list, rows: libraryWords(list) };
      sheets.forEach(function (w) { if (w && !w.paperUrl && !w.assignmentId) { var p = findOld(w, libWords.rows); if (p) take(p.u, w); } });
    }
    opened = { of: sheets, n: sheets.length, list: list, who: whoKey(), by: by, log: log() };
    return opened;
  }
  /* { w, words, done } for a library paper this student has had open, or null. */
  function hadOpen(p) {
    var o = openedNow(), w = o.by[p.u];
    if (w) { var at = progressOf(w); return { w: w, words: openedWords(stamp(w.lastOpenedAt), stamp(w.updatedAt)), done: at.done, at: at }; }
    return o.log[p.u] ? { w: null, words: openedWords(o.log[p.u], 0), done: false, at: null } : null;
  }

  /* ---------------- 📄 New paper ---------------- */
  var filter = null, showing = PAGE, parts = {};
  function filterKey() { return 'papersFilter:' + whoKey(); }
  function filterNow() {
    if (filter) return filter;
    var st = student(), was = {};
    try { was = JSON.parse(read(filterKey()) || '{}') || {}; } catch (e) { was = {}; }
    var only = st ? { math: 'Maths', science: 'Science', english: 'English', chinese: 'Chinese' }[st.subject] || '' : '';
    filter = {
      level: typeof was.level === 'string' ? was.level : (st && /^P[1-6]$/.test(st.level) ? st.level : ''),
      subject: typeof was.subject === 'string' ? was.subject : only,
      school: '', exam: '', year: '', q: '', fresh: false
    };
    // Moved up a year since: the level is the student's again.
    if (st && was.at && was.at !== st.level && /^P[1-6]$/.test(st.level)) filter.level = st.level;
    showing = PAGE;
    return filter;
  }
  function filterSet(key, value) {
    var f = filterNow(), st = student();
    f[key] = value;
    if (key === 'level' || key === 'subject') keep(filterKey(), JSON.stringify({ level: f.level, subject: f.subject, at: st ? st.level : '' }));
    showing = PAGE;
    drawNew();
  }
  function buildNew() {
    var s = body['new'];
    parts.set = make('div', 'paSet');
    parts.set.id = 'paSet';
    s.appendChild(parts.set);
    var bar = make('div', 'paFilters');
    [['level', 'Level'], ['subject', 'Subject'], ['school', 'School'], ['exam', 'Exam'], ['year', 'Year']].forEach(function (x) {
      var lab = make('label', 'paField');
      lab.appendChild(make('span', '', x[1]));
      var sel = make('select');
      sel.id = 'paPick-' + x[0];
      sel.addEventListener('change', function () { filterSet(x[0], sel.value); });
      lab.appendChild(sel);
      parts[x[0]] = sel;
      bar.appendChild(lab);
    });
    var find = make('label', 'paField paFieldFind');
    find.appendChild(make('span', '', 'Search'));
    parts.q = make('input');
    parts.q.type = 'search';
    parts.q.id = 'paFind';
    parts.q.placeholder = 'School or exam';
    parts.q.autocomplete = 'off';
    parts.q.setAttribute('autocapitalize', 'off');
    parts.q.setAttribute('autocorrect', 'off');
    parts.q.spellcheck = false;
    parts.q.setAttribute('enterkeyhint', 'search');
    parts.q.addEventListener('input', function () { filterNow().q = parts.q.value; showing = PAGE; drawPapers(); });
    find.appendChild(parts.q);
    bar.appendChild(find);
    s.appendChild(bar);
    var line = make('div', 'paLine');
    parts.count = make('span', 'paCount');
    parts.count.id = 'paCount';
    parts.count.setAttribute('role', 'status');
    line.appendChild(parts.count);
    var hide = make('label', 'paHide');
    parts.fresh = make('input');
    parts.fresh.type = 'checkbox';
    parts.fresh.id = 'paFresh';
    parts.fresh.addEventListener('change', function () { filterSet('fresh', parts.fresh.checked); });
    hide.appendChild(parts.fresh);
    hide.appendChild(make('span', '', 'Hide papers already opened'));
    line.appendChild(hide);
    s.appendChild(line);
    parts.msg = make('p', 'paMsg');
    parts.msg.id = 'paMsg';
    parts.msg.setAttribute('role', 'status');
    s.appendChild(parts.msg);
    parts.list = make('div', 'paList');
    parts.list.id = 'paPapers';
    s.appendChild(parts.list);
    parts.more = button('paMore', 'Show more papers', function () { showing += PAGE; drawPapers(); });
    parts.more.id = 'paMorePapers';
    s.appendChild(parts.more);
    var own = make('p', 'paOwn', 'Not in the list? ');
    var up = button('paLink', 'Use your own PDF', function () { press('uploadBtn'); });
    up.id = 'paOwnPdf';
    own.appendChild(up);
    s.appendChild(own);
  }
  function options(sel, rows, value) {
    var sig = JSON.stringify(rows);
    if (sel.dataset.sig !== sig) {
      sel.dataset.sig = sig;
      sel.textContent = '';
      rows.forEach(function (r) { var o = make('option', '', r[1]); o.value = r[0]; sel.appendChild(o); });
    }
    sel.value = value;
    if (sel.value !== value) sel.value = '';
  }
  function say(text, bad) {
    if (!parts.msg) return;
    put(parts.msg, text || '');
    parts.msg.classList.toggle('bad', !!bad);
  }
  function drawNew() {
    var f = filterNow(), list = g('paperList');
    drawSet();
    if (!Array.isArray(list) || !list.length) {
      body['new'].classList.add('paWaiting');
      if (list === false) {
        // It could not be read: said, with the way in that is left, and tried again when asked.
        put(parts.count, '');
        parts.list.textContent = '';
        var none = empty('The list of papers could not be loaded', 'Check the internet connection, then try again.');
        none.appendChild(button('paPrimary', 'Try again', function () { root.paperList = null; drawNew(); }));
        parts.list.appendChild(none);
      } else {
        put(parts.count, 'Loading the papers…');
        parts.list.textContent = '';
        Promise.resolve(call('paperListLoad')).then(function () { if (panel === 'new') drawNew(); });
      }
      parts.more.hidden = true;
      return;
    }
    body['new'].classList.remove('paWaiting');
    var levels = [['', 'All levels']];
    for (var n = 1; n <= 6; n++) levels.push(['P' + n, 'P' + n]);
    options(parts.level, levels, f.level);
    options(parts.subject, [['', 'All subjects']].concat((g('PAPER_PICK_SUBJECTS') || []).map(function (x) { return [x, x === 'Maths' ? 'Math' : x]; })), f.subject);
    // Each list offers only what the choices before it leave.
    var here = choose(list, { level: f.level, subject: f.subject }), schools = {}, exams = {}, years = {};
    here.forEach(function (p) { if (p.sc) schools[p.sc] = 1; });
    if (f.school && !schools[f.school]) f.school = '';
    options(parts.school, [['', 'All schools']].concat(Object.keys(schools).sort(function (a, b) { return a.localeCompare(b); }).map(function (x) { return [x, x]; })), f.school);
    here = choose(here, { school: f.school });
    here.forEach(function (p) { exams[examKind(p.e)] = 1; });
    if (f.exam && !exams[f.exam]) f.exam = '';
    options(parts.exam, [['', 'All exams']].concat(EXAMS.filter(function (x) { return exams[x]; }).map(function (x) { return [x, x]; })), f.exam);
    here = choose(here, { exam: f.exam });
    here.forEach(function (p) { years[p.y] = 1; });
    if (f.year && !years[f.year]) f.year = '';
    options(parts.year, [['', 'All years']].concat(Object.keys(years).sort(function (a, b) { return b - a; }).map(function (x) { return [x, x]; })), String(f.year || ''));
    if (document.activeElement !== parts.q && parts.q.value !== f.q) parts.q.value = f.q;
    parts.fresh.checked = !!f.fresh;
    drawPapers();
  }
  function drawPapers() {
    var list = g('paperList');
    if (!Array.isArray(list)) return;
    var f = filterNow(), hits = choose(list, Object.assign({}, f, { opened: hadOpen }));
    put(parts.count, hits.length ? hits.length.toLocaleString('en-SG') + (hits.length === 1 ? ' paper' : ' papers') : '');
    parts.list.textContent = '';
    hits.slice(0, showing).forEach(function (p) { parts.list.appendChild(paperRow(p)); });
    if (!hits.length) parts.list.appendChild(empty('No paper matches', f.fresh ? 'You may have opened them all. Untick “Hide papers already opened”, or change a choice above.' : 'Try another level, subject, school or year.'));
    parts.more.hidden = hits.length <= showing;
  }
  function empty(title, words) {
    var box = make('div', 'paEmpty');
    box.appendChild(make('b', '', title));
    if (words) box.appendChild(make('p', '', words));
    return box;
  }
  function paperRow(p) {
    var had = hadOpen(p), busy = taking && taking.u === p.u;
    var b = button('paRow' + (had ? ' paRowHad' : '') + (busy ? ' paRowBusy' : ''), null, function () { tap(p); });
    b.setAttribute('data-url', p.u);
    b.disabled = !!taking;
    var main = make('span', 'paRowMain');
    main.appendChild(make('b', '', p.sc || p.t));
    main.appendChild(make('span', 'paRowWhat', [p.l + ' ' + (p.sl === 'Maths' ? 'Math' : p.sl), String(p.e || '').replace(/_/g, ', '), p.y].filter(Boolean).join(' · ')));
    if (had) {
      var h = make('span', 'paRowHadLine', had.words);
      if (had.at && had.at.done) h.appendChild(make('i', '', 'Finished'));
      main.appendChild(h);
    }
    b.appendChild(main);
    b.appendChild(make('span', 'paRowGo', busy ? 'Opening…' : !had ? 'Start' : had.w && !had.done ? 'Continue' : had.w ? 'Open' : 'Start again'));
    return b;
  }

  /* 📌 What the teacher has set and this student has not begun: it stands above the library. */
  var setAll = false;
  function setForMe() {
    if (teacher() || !user()) return [];
    return (call('shelfEntries', g('worksheets') || [], call('assignmentsForMe') || []) || []).filter(function (w) { return w && w.set; });
  }
  function drawSet() {
    var list = setForMe(), box = parts.set;
    box.textContent = '';
    box.hidden = !list.length;
    if (!list.length) return;
    box.appendChild(make('h2', 'paSub', 'Set by ' + (call('setterName') || 'your teacher')));
    var rows = make('div', 'paList');
    list.slice(0, setAll ? list.length : 2).forEach(function (w) {
      var a = w.set, b = button('paRow', null, function () { letGo(); call('startAssignment', a.id); });
      b.setAttribute('data-set', a.id);
      var m = make('span', 'paRowMain');
      m.appendChild(make('b', '', a.name || w.name || 'Worksheet'));
      m.appendChild(make('span', 'paRowWhat', [call('levelLabel', w.level), subjectName(w.subject)].filter(Boolean).join(' ')));
      b.appendChild(m);
      b.appendChild(make('span', 'paRowGo', 'Start'));
      rows.appendChild(b);
    });
    box.appendChild(rows);
    if (list.length > 2 && !setAll) box.appendChild(button('paMore', 'Show all ' + list.length, function () { setAll = true; drawSet(); }));
    box.appendChild(make('h2', 'paSub', 'All papers'));
  }
  function subjectName(key) { var s = SUBJECTS.filter(function (x) { return x.key === key; })[0]; return s ? s.name : call('subjectLabel', key) || ''; }

  /* A paper tapped. One already had open asks first, with the day it was opened. */
  function tap(p) {
    if (taking) return;
    var had = hadOpen(p);
    if (had) againOpen(p, had); else bringIn(p);
  }
  var again = null;
  function againOpen(p, had) {
    if (!again) {
      again = make('div', 'modalBack paAgain');
      again.id = 'paAgain';
      again.addEventListener('click', function (e) { if (e.target === again) againShut(); });
      document.body.appendChild(again);
    }
    again.textContent = '';
    var card = make('div', 'modalCard paAgainCard');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'paAgainTitle');
    var t = make('h2', '', had.done ? 'You have done this paper' : 'You have opened this paper before');
    t.id = 'paAgainTitle';
    card.appendChild(t);
    card.appendChild(make('p', 'paAgainName', titleOf(p)));
    card.appendChild(make('p', 'paAgainWhen', had.words + (had.at ? '. ' + had.at.words + '.' : '.')));
    var acts = make('div', 'paAgainActs');
    if (had.w) acts.appendChild(button('paPrimary', had.done ? 'Look at it again' : 'Continue it', function () { againShut(); open(had.w.id); }));
    acts.appendChild(button(had.w ? 'paPlain' : 'paPrimary', had.w ? 'Start a new copy' : 'Start it again', function () { againShut(); bringIn(p); }));
    acts.appendChild(button('paPlain', 'Choose another paper', againShut));
    card.appendChild(acts);
    again.appendChild(card);
    again.classList.add('open');
  }
  function againShut() { if (again) again.classList.remove('open'); }
  function open(id) { letGo(); return call('openWorksheet', id); }

  /* A library paper, fetched and handed to the one door every upload goes through. */
  var taking = null;                   // { u, stop }: the paper on its way in
  function letGo() {
    if (!taking) return;
    var t = taking;
    taking = null;
    if (t.goingUp) call('openLetGo');       // it finishes behind, onto the shelf, and opens over nothing
    else if (t.stop) t.stop();
    say('');
  }
  async function bringIn(p) {
    if (taking || !user()) return;
    if (g('paperBusy')) { call('toast', 'Another paper is still on its way in. Try again in a moment.', 4000); return; }
    var me = taking = { u: p.u, stop: null }, who = whoKey(), st = student();
    say('Getting ' + titleOf(p) + '. This takes a few seconds.');
    drawPapers();
    var got = await call('paperFetch', p.u, me);
    if (taking !== me || whoKey() !== who) return;            // another screen or another student by now
    if (!got || !got.ok) {
      taking = null;
      say(String(call('paperFailWords', got && got.code, got && got.message) || 'That paper could not be opened. Try again.').replace(/Study Buddy/g, 'Polymath Papers')
        .replace(/, or download it and upload it below/, ''), true);
      drawPapers();
      return;
    }
    say('Opening ' + titleOf(p) + '…');
    var title = titleOf(p), file;
    try { file = new File([got.blob], title.replace(/[\\/:*?"<>|]+/g, ' ') + '.pdf', { type: 'application/pdf' }); }
    catch (e) { file = got.blob; try { file.name = title + '.pdf'; } catch (e2) { /* the name is in the settings too */ } }
    logNote(p.u);
    opened.of = null;
    call('usageNote', 'paperlink', 'SG Exam');
    root.upGiven = {
      typedName: title,
      // Its own student's level, as for every upload; the teacher has none, so the paper's own.
      level: st && st.level ? st.level : ((g('LEVELS') || []).indexOf(p.l) !== -1 ? p.l : ''),
      subject: p.s, subjects: null,
      grade: g('HINT_DEFAULT'), push: false, shelf: '', keyFile: null, paperUrl: p.u
    };
    me.goingUp = true;
    /* The page of the paper comes up by itself (`seen`). If it never does (no internet, no
       room), handleUpload has said why, and the list can be tapped again. */
    Promise.resolve(call('handleUpload', [file])).catch(function (e) { console.error(e); }).then(function () {
      if (taking === me) { taking = null; say(''); }
      refresh();
    });
  }

  /* ---------------- 📕 Practice mistakes ---------------- */
  function drawMistakes() {
    var s = body.mistakes, c = counts(), known = call('mistakesKnown'), st = student();
    s.textContent = '';
    if (!c.total && !known) {
      s.appendChild(g('mistUnread') ? empty('Your mistakes could not be loaded', 'Nothing is lost. Check the internet connection, then try again.') : empty('Loading your mistakes…'));
      if (g('mistUnread')) s.lastChild.appendChild(button('paPrimary', 'Try again', function () { call('loadMistakes', true); }));
      return;
    }
    s.appendChild(make('p', 'paLead', c.total ? 'Choose a subject. The questions ' + (st ? st.name : 'you') + ' got wrong come back to try again.'
      : 'When a paper is marked, the questions ' + (st ? st.name : 'you') + ' got wrong are kept here, by subject.'));
    var grid = make('div', 'paSubjects');
    subjectTiles(c.subjects).forEach(function (t) {
      var cell = make('div', 'paSubject paSubject-' + (/^\w+$/.test(t.key) ? t.key : 'other') + (t.total ? '' : ' paNone'));
      var b = button('paSubjectGo', null, function () { practise(t.key, t.name); });
      b.setAttribute('data-subject', t.key);
      b.disabled = !t.total;
      var i = make('span', 'paBigIcon');
      i.appendChild(icon(t.icon));
      b.appendChild(i);
      var x = make('span', 'paBigText');
      x.appendChild(make('b', '', t.name));
      x.appendChild(make('small', '', tileWords(t)));
      b.appendChild(x);
      cell.appendChild(b);
      if (t.total) {
        var see = button('paLink paSee', 'See the list', function () { book(t.key); });
        see.setAttribute('aria-label', 'See the list of ' + t.name + ' mistakes');
        cell.appendChild(see);
        /* 📄 v1.122.0: the ones still to redo, as a PDF to print or write on. */
        if (call('mpdfReady')) {
          var pdf = button('paLink paPdf', 'PDF to print', function () { asPdf(t.key); });
          pdf.setAttribute('aria-label', 'A PDF of ' + t.name + ' mistakes, to print');
          cell.appendChild(pdf);
        }
      }
      grid.appendChild(cell);
    });
    s.appendChild(grid);
  }
  /* ⚡ Quick practice, on this subject alone. */
  async function practise(key, name) {
    await call('qpOpen', !call('mistakesKnown'));
    var q = g('qp'), st = student();
    if (!q) return;
    q.subject = key;
    q.only = true;
    put($id('qpTitle'), 'Practice ' + name + ' mistakes' + (st && family().length > 1 ? ' for ' + st.name : ''));
    call('qpRender');
  }
  /* 📄 This subject's, still to redo; every one of them once all are sorted. */
  async function asPdf(key) {
    if (!call('mistakesKnown')) await call('loadMistakes', true);
    var all = (call('myMistakes') || []).filter(function (m) { return (call('qpSubjectOf', m) || '') === key; }), open = all.filter(function (m) { return root.MistakeRule.ready(m, Date.now()); });
    call('mpdfOpen', (open.length ? open : all).map(function (m) { return m.id; }));
  }
  /* 📕 The student's own list, on this subject. */
  function book(key) {
    call('mistAnyWhen');
    root.mistSubject = key; root.mistTopic = 'all'; root.mistLo = 'all'; root.mistGap = 'all'; root.mistQuery = ''; root.mistFilter = 'open';
    if (!(counts().subjects.filter(function (s) { return s.key === key; })[0] || {}).open) root.mistFilter = 'all';
    press('mistakesBtn');
    call('renderMistakes');
  }

  /* ---------------- ▶ Continue worksheet ---------------- */
  var doneOpen = false;
  function drawContinue() {
    var s = body['continue'], all = mine(), going = all.filter(function (x) { return !x.at.done; }), done = all.filter(function (x) { return x.at.done; });
    var at = document.activeElement && s.contains(document.activeElement) ? document.activeElement.getAttribute('data-id') : '';
    s.textContent = '';
    if (!loaded()) {
      s.appendChild(g('listOffline') ? empty('You are offline', 'Your papers will come back when the internet does.') : empty('Loading your papers…'));
      return;
    }
    if (going.length) {
      var list = make('div', 'paList');
      list.id = 'paGoing';
      going.forEach(function (x) { list.appendChild(sheetRow(x, 'Continue')); });
      s.appendChild(list);
    } else {
      var none = empty('Nothing unfinished', done.length ? 'Every paper has been marked. Time for a new one?' : 'A paper you start and do not finish waits for you here.');
      none.appendChild(button('paPrimary', 'New paper', function () { go('new'); }));
      s.appendChild(none);
    }
    if (done.length) {
      var fold = make('details', 'paDone');
      fold.id = 'paDone';
      fold.open = doneOpen;
      fold.addEventListener('toggle', function () { doneOpen = fold.open; });
      fold.appendChild(make('summary', '', 'Finished papers (' + done.length + ')'));
      var l2 = make('div', 'paList');
      done.forEach(function (x) { l2.appendChild(sheetRow(x, 'Open')); });
      fold.appendChild(l2);
      s.appendChild(fold);
    }
    if (at) { var same = s.querySelector('[data-id="' + (root.CSS && CSS.escape ? CSS.escape(at) : at) + '"]'); if (same) same.focus({ preventScroll: true }); }
  }
  function sheetRow(x, verb) {
    var w = x.w, b = button('paRow paSheet', null, function () { open(w.id); });
    b.setAttribute('data-id', w.id);
    var pic = make('span', 'paCover'), url = call('coverOf', w);
    pic.setAttribute('aria-hidden', 'true');
    if (url && /^data:image\//i.test(url)) {
      var img = make('img');
      img.alt = '';
      img.loading = 'lazy';
      img.src = url;
      img.onerror = function () { img.remove(); pic.appendChild(icon('paper')); };
      pic.appendChild(img);
    } else pic.appendChild(icon('paper'));
    b.appendChild(pic);
    var m = make('span', 'paRowMain');
    m.appendChild(make('b', '', nameOf(w)));
    m.appendChild(make('span', 'paRowWhat', [[call('levelLabel', w.level), subjectName(w.subject)].filter(Boolean).join(' '), x.at.words].filter(Boolean).join(' · ')));
    m.appendChild(make('span', 'paRowWhen', openedWords(x.opened, x.saved)));
    b.appendChild(m);
    b.appendChild(make('span', 'paRowGo', verb));
    return b;
  }

  /* ---------------- ☰ Menu: everything else Study Buddy can do ---------------- */
  /* The real button is pressed, wherever the header has put it, so what it does and who may
     do it stay in one place. */
  function press(id) { var b = $id(id); if (b) b.click(); }
  function offered(id) { var b = $id(id); return !!b && !b.hidden && !b.classList.contains('hidden') && !b.hasAttribute('data-pwa-hidden'); }
  function wordsOf(id) { var b = $id(id); return b ? String(b.textContent || '').replace(/^[^\p{L}\p{N}]+/u, '').trim() : ''; }
  var menu = null;
  function menuRows() {
    var rows = [
      { icon: 'folder', text: 'All my papers', id: 'paGoShelf', run: function () { go('shelf'); } },
      { icon: 'book', text: 'Mistake book', run: function () { press('mistakesBtn'); } },
      { icon: 'chart', text: 'My progress', run: function () { press('progressBtn'); } },
      { icon: 'upload', text: 'Use my own PDF', run: function () { press('uploadBtn'); } },
      { icon: 'camera', text: 'Da Vinci (Beta): scan a paper worksheet', run: function () { press('davinciBtn'); } },
      { icon: 'board', text: 'Whiteboards', run: function () { press('boardBtn'); } }
    ];
    if (offered('adventureNav') && !teacher()) rows.push({ icon: 'star', text: 'Adventure', run: function () { press('adventureNav'); } });
    var pays = root.PapersPlan && root.PapersPlan.outsider();      // 💳 a family on a plan: consults are for the centre's students
    if (offered('consultLogBtn') && !pays) rows.push({ icon: 'hand', text: wordsOf('consultLogBtn') || 'Consults', run: function () { press('consultLogBtn'); } });
    if (offered('peopleBtn')) rows.push({ icon: 'people', text: 'People', run: function () { press('peopleBtn'); } });
    if (offered('notesBtn')) rows.push({ icon: 'notes', text: 'Teaching notes', run: function () { press('notesBtn'); } });
    if (offered('engineBtn')) rows.push({ icon: 'engine', text: 'AI engine: ' + (wordsOf('engineBtn') || 'choose'), run: function () { press('engineBtn'); } });
    if (root.PapersPlan && !teacher() && !practising()) rows.push({ icon: 'card', text: 'Plan and billing', id: 'paPlan', run: function () { root.PapersPlan.open(); } });
    if (offered('installAppBtn')) rows.push({ icon: 'install', text: 'Install as an app', run: function () { press('installAppBtn'); } });
    rows.push({ icon: 'out', text: practising() ? 'End practice' : 'Sign out', id: 'paSignOut', run: function () { press('signOutBtn'); } });
    return rows;
  }
  function menuShut() { if (menu) menu.classList.remove('open'); }
  function menuOpen() {
    popShut();
    if (!menu) {
      menu = make('div', 'modalBack paMenu');
      menu.id = 'paMenu';
      menu.addEventListener('click', function (e) { if (e.target === menu) menuShut(); });
      document.body.appendChild(menu);
    }
    menu.textContent = '';
    var card = make('div', 'modalCard paMenuCard');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'paMenuTitle');
    var top = make('div', 'paMenuTop'), t = make('h2', '', 'Menu');
    t.id = 'paMenuTitle';
    top.appendChild(t);
    var x = button('paPlain', 'Close', menuShut);
    x.id = 'paMenuClose';
    top.appendChild(x);
    card.appendChild(top);
    var list = make('div', 'paMenuList');
    menuRows().forEach(function (r) {
      var b = button('paMenuRow', null, function () { menuShut(); call('dialogSync'); r.run(); });
      if (r.id) b.id = r.id;
      b.appendChild(icon(r.icon));
      b.appendChild(make('span', '', r.text));
      list.appendChild(b);
    });
    card.appendChild(list);
    var apps = (g('POLYMATH_APPS') || []);
    if (apps.length) {
      card.appendChild(make('h3', 'paSub', 'Other Polymath apps'));
      var row = make('div', 'paApps');
      apps.forEach(function (a) {
        var l = make('a', 'paApp', a.label);
        l.href = a.url;
        if (call('appsIsFramed')) l.target = '_top';
        row.appendChild(l);
      });
      card.appendChild(row);
    }
    card.appendChild(make('p', 'paMenuFoot', 'Polymath Papers ' + (g('APP_VERSION') || '')));
    menu.appendChild(card);
    menu.classList.add('open');
  }

  /* ---------------- drawing ---------------- */
  var due = false;
  /* Whatever the page has just learned: drawn once, a moment later, however many things said so. */
  function refresh() {
    if (due) return;
    due = true;
    setTimeout(function () { due = false; drawNow(); }, 0);
  }
  var lastWho = null;
  function drawNow() {
    if (!head || !body) return;
    if (lastWho !== whoKey()) {
      // Another student, or another account: nothing the last one chose is carried over.
      if (lastWho !== null) { letGo(); setAll = false; doneOpen = false; if (!user()) panel = 'home'; }
      filter = null;
      lastWho = whoKey();
      toTop();            // a small screen may still stand where the sign-in button was
    }
    if (user()) kidsLook();
    drawHeader();
    if (!head.pop.hidden) drawPop();
    document.documentElement.setAttribute('data-pa', panel);
    if (g('view') !== 'home' || !user()) return;
    put(body.title, TITLES[panel] || '');
    if (panel === 'home') drawHome();
    else if (panel === 'new') drawNew();
    else if (panel === 'mistakes') drawMistakes();
    else if (panel === 'continue') drawContinue();
    else if (panel === 'scan' && root.ScanSheet) root.ScanSheet.draw(body.scan, icon);
    else if (panel === 'analysis' && root.MistakesAnalysis) root.MistakesAnalysis.draw(body.analysis);
  }

  root.PapersHome = {
    version: VERSION, refresh: refresh, seen: seen, inside: inside, back: back, go: go,
    mustAsk: mustAsk, chosen: chosen, pick: pick, act: act, kids: kids, hadOpen: hadOpen, panel: function () { return panel; }, pure: pure
  };
  buildHeader();
  buildBody();
  document.documentElement.setAttribute('data-pa', panel);
  drawNow();
})(typeof window !== 'undefined' ? window : globalThis);
