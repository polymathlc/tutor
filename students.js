/* =====================================================================
   👥 MY STUDENTS, AND “WHO IS THIS FOR?”  (v1.116.0)
   ---------------------------------------------------------------------
   Zhi Kai asked, for Study Buddy and for the new Polymath Papers site
   (papers.html, served at polymathlc.com.sg/papers):

     “allow creating students under each account. Track all mistakes for
      the corresponding student. Whenever someone is doing something, ask
      which student it is for.”

   What was there already, and is NOT rebuilt here:
   - A sign-in can carry up to eight children (`myStudents`, read from the
     shared roster row studentProfiles/{uid}.tutorOnboard.students), but
     they could only be typed in ONCE, in the first-sign-in questions.
   - Every paper and every mistake is filed under a child's NAME
     (`childToKeep`, `paperChild`), and the shelf, the mistake book and the
     practice read only the active child's (`paperIsFor`, `myMistakes`).
   - The header named the active child and a tap moved to the NEXT one.

   What this file adds:

   1. 👥 MY STUDENTS — a window that lists every child on the sign-in with
      their papers and mistakes counted, lets the family ADD a child at any
      time (name, level, subject), and change a child's level and subject.
      A NAME IS NEVER CHANGED OR TAKEN OFF here: the name is what every
      paper and every mistake of theirs is filed under, so a renamed child
      would lose their book, and a removed one would hand it to everybody.
      The roster is changed in a transaction on what the server holds, so a
      child added on the iPad is not wiped out by the laptop, and every paper
      and mistake with no name is given its owner first, or nothing changes
      (`studentsSave` in index.html).

   2. WHO IS THIS FOR? — before anything a child does from the home screen
      or the header (open a paper, find or bring in a paper, upload, the
      mistake book, progress, quick practice, whiteboards, the adventure),
      a window asks which child it is for. The tap that started it is held
      back, the child is made the active one (which re-files everything the
      app does next under them), and the same tap is then let through. It
      is one tap with one child, and it carries ➕ Add a student so a new
      child can be made on the spot and start at once.

      It is never asked of the teacher (who is nobody's child), in the
      centre's practice session (the child is fixed there by the teacher),
      before the roster has arrived (the first-sign-in questions cover the
      screen then) or of an account with no child yet.

   3. Every count shown is the app's own reading — `mistakesByStudent` and
      `papersByStudent` in index.html go through `mistakeIsFor` and
      `paperIsFor`, the very rules the book and the shelf use — so the
      number beside a child is the number they find when they open it.

   THIS FILE NEVER WRITES TO FIRESTORE ITSELF. It asks index.html, which
   owns the roster (`studentsSave`, `pickStudent`), so there is one writer
   of studentProfiles in the app and it is the one that already knows the
   shared row's rules (Ans Key and Scan & Answer read the same row).

   The pure half (names, drafts, lists, which button is which activity)
   is exported for node: tools/students-tests.mjs.
   📚 ON POLYMATH PAPERS (v1.117.0) the student stands at the top left of
   every screen (papers-home.js), so the question comes once a visit and only
   with two students or more; five can be added there; and the teacher's own
   sign-in may carry students too, which Study Buddy never sees.
   👧 A SIGN-IN NAMED AFTER A CHILD (v1.118.0) opens on that child (`childOfVisit`
   in index.html). A child the centre has approved for the family who was
   never typed in here (`childrenNotHere`) is a row of their own, added with
   one tap; and when the sign-in is that very child's, the window comes up
   by itself, once a visit, instead of their brother or sister standing at
   the top of the page.
   ===================================================================== */
(function (root) {
  'use strict';

  var VERSION = '1.126.1';
  var MAX_STUDENTS = 8;          // the roster's own cap (`onboardClean`)
  var MAX_ON_PAPERS = 5;         // 📚 Polymath Papers adds up to five; a family that has more keeps every one of them
  var NAME_MAX = 80;

  /* ------------------------------------------------------------------
     PURE: names
     ------------------------------------------------------------------ */

  /* A name as it is kept: trimmed, inner runs of spaces made one, and no
     longer than the roster takes. Pure. */
  function cleanName(raw) {
    return String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  }
  /* Two names are the same child when they read the same, whatever the
     case: “mei” and “Mei” on one sign-in would be one book split in two. */
  function sameName(a, b) {
    return cleanName(a).toLowerCase() === cleanName(b).toLowerCase();
  }
  function hasName(list, name) {
    return (list || []).some(function (st) { return st && sameName(st.name, name); });
  }

  /* ------------------------------------------------------------------
     PURE: what is wrong with a draft child, in words a parent can act on
     `rules` = { levels: [...], subjectsFor: fn(level) -> [subject values] }
     '' when it may be saved.
     ------------------------------------------------------------------ */
  function draftProblem(list, draft, rules) {
    var d = draft || {};
    var name = cleanName(d.name);
    if (!name) return 'Type the student’s name.';
    if (hasName(list, name)) return name + ' is on this account already.';
    var most = (rules && rules.max) || MAX_STUDENTS;
    if ((list || []).length >= most) return 'An account can have up to ' + most + ' students.';
    var levels = (rules && rules.levels) || [];
    if (!d.level || levels.indexOf(d.level) === -1) return 'Choose ' + name + '’s level.';
    var subs = rules && typeof rules.subjectsFor === 'function' ? rules.subjectsFor(d.level) : [];
    if (!d.subject || subs.indexOf(d.subject) === -1) return 'Choose the subject ' + name + ' studies.';
    return '';
  }

  /* The list with one more child on the end. Pure: the old list is left
     alone, and a draft with a problem gives the list back unchanged. */
  function withAdded(list, draft, rules) {
    var before = (list || []).slice();
    if (draftProblem(before, draft, rules)) return before;
    before.push({ name: cleanName(draft.name), level: draft.level, subject: draft.subject });
    return before;
  }

  /* The list with ONE child's level and subject changed. The name is how
     their papers and mistakes are found, so it is never changed here, and
     a child not on the list changes nothing. A level that no longer offers
     the subject takes the level's first subject (P3 is Science only). */
  function withEdited(list, name, patch, rules) {
    var levels = (rules && rules.levels) || [];
    var subjectsFor = (rules && rules.subjectsFor) || function () { return []; };
    return (list || []).map(function (st) {
      if (!st || !sameName(st.name, name)) return st;
      var p = patch || {};
      var level = p.level && levels.indexOf(p.level) !== -1 ? p.level : st.level;
      var subs = subjectsFor(level);
      var subject = p.subject && subs.indexOf(p.subject) !== -1 ? p.subject
        : (subs.indexOf(st.subject) !== -1 ? st.subject : (subs[0] || ''));
      return { name: st.name, level: level, subject: subject };
    });
  }

  /* NOBODY LEAVES. Whatever the server already holds stays, in its place;
     `wanted` can only change a child's level and subject or add children
     after them. This is what is written, so a second device's new child is
     never lost to this one's older copy of the list. Pure. */
  function keepEveryone(stored, wanted) {
    // Each stored entry is kept AS IT IS (a field another app keeps on it
    // stays); only its level and subject can change. A name-only entry from
    // before v1.9.0 becomes an object only if it is changed.
    var out = (stored || []).map(function (st) {
      var name = typeof st === 'string' ? st : (st && st.name);
      var w = (wanted || []).filter(function (x) { return x && sameName(x.name, name); })[0];
      if (!w || !w.level) return st;
      var base = typeof st === 'string' ? { name: cleanName(st) } : st;
      return Object.assign({}, base, { level: w.level, subject: w.subject });
    });
    var named = out.map(function (st) { return { name: typeof st === 'string' ? st : (st && st.name) }; });
    (wanted || []).forEach(function (w) {
      if (!w || !cleanName(w.name) || hasName(named, w.name) || out.length >= MAX_STUDENTS) return;
      named.push({ name: cleanName(w.name) });
      out.push({ name: cleanName(w.name), level: w.level, subject: w.subject });
    });
    return out;
  }

  /* ------------------------------------------------------------------
     PURE: WHOSE IS EVERY RECORD THAT HAS NO NAME YET
     Before the roster changes (a child added, a level changed), every
     paper and mistake on the sign-in that carries neither `child` nor
     `children` is given one, so the change cannot move it into another
     child's book: unnamed records are otherwise read BY LEVEL, and the
     levels are what is about to change.
       - one child on the sign-in: it is theirs, certainly;
       - several: the one child in the record's level (and subject) where
         there is exactly one; else `children`, everyone it could be (those
         in its level, or all of them when nobody is), which the book shows
         to each of them, as the server does when the teacher moves a child.
       - a mistake whose paper is named goes with its paper.
     `papers`, `mistakes`: records `{ id, level, subject, child, children,
     docId }`. `kids`: `{ name, level, subject }`. `subjectsOf(kid)`: the
     subjects the kid takes. Returns `{ papers: [...], mistakes: [...] }`,
     each `{ id, child }` or `{ id, children }`. Pure.
     ------------------------------------------------------------------ */
  function ownersForUnnamed(papers, mistakes, kids, subjectsOf) {
    kids = (kids || []).filter(function (k) { return k && cleanName(k.name); });
    var subs = typeof subjectsOf === 'function' ? subjectsOf : function () { return []; };
    function bare(x) { return x && x.id && !x.child && !(x.children && x.children.length); }
    function word(x) {
      if (kids.length === 1) return { child: kids[0].name };
      var could = kids.filter(function (k) { return x.level && k.level === x.level; });
      var takes = could.filter(function (k) { return !x.subject || subs(k).indexOf(x.subject) !== -1; });
      if (takes.length) could = takes;
      if (could.length === 1) return { child: could[0].name };
      return { children: (could.length ? could : kids).map(function (k) { return k.name; }) };
    }
    var out = { papers: [], mistakes: [] }, owner = {};
    if (!kids.length) return out;
    (papers || []).forEach(function (w) {
      if (!w || !w.id) return;
      if (!bare(w)) { owner[w.id] = w.child ? { child: w.child } : { children: w.children.slice() }; return; }
      var o = word(w);
      owner[w.id] = o;
      out.papers.push(Object.assign({ id: w.id }, o));
    });
    (mistakes || []).forEach(function (m) {
      if (!bare(m)) return;
      var o = (m.docId && owner[m.docId]) || word(m);
      out.mistakes.push(Object.assign({ id: m.id }, o.child ? { child: o.child } : { children: o.children.slice() }));
    });
    return out;
  }

  /* ------------------------------------------------------------------
     PURE: which taps are “doing something”
     Each row: the selector the tap lands in, its kind, and what the
     window says it is for (“Who is this for? · Open the mistake book”).
     The first that matches wins, so the narrow ones come first.
     ------------------------------------------------------------------ */
  var GATES = [
    { sel: '#paNew', kind: 'find', words: 'Start a new paper' },
    { sel: '#paMistakes', kind: 'practice', words: 'Practise mistakes' },
    { sel: '#paContinue', kind: 'continue', words: 'Continue a worksheet' },
    { sel: '#wsList .wsCardFoot .btnPrimary', kind: 'open', words: 'Open this paper' },
    { sel: '.filesPanel .filesGo', kind: 'open', words: 'Open this paper' },
    { sel: '#wbPaperBtn', kind: 'open', words: 'Open this whiteboard’s paper' },
    { sel: '#findPaperBtn', kind: 'find', words: 'Find a paper' },
    { sel: '#uploadBtn', kind: 'upload', words: 'Upload a worksheet' },
    { sel: '#mistakesBtn', kind: 'mistakes', words: 'Open the mistake book' },
    { sel: '#progressBtn', kind: 'progress', words: 'See progress' },
    { sel: '#quickPracBtn', kind: 'practice', words: 'Quick practice' },
    { sel: '#boardBtn', kind: 'board', words: 'Open the whiteboards' },
    { sel: '#adventureNav', kind: 'adventure', words: 'Go on the adventure' }
  ];
  /* `el` anything with `closest` (an element). Returns the row, with the
     element the selector matched as `at`, or null for a tap that is not an
     activity. Pure over the element. */
  function gateOf(el, papersApp) {
    if (!el || typeof el.closest !== 'function') return null;
    for (var i = 0; i < GATES.length; i++) {
      var at = el.closest(GATES[i].sel);
      if (at) {
        var words = GATES[i].words;
        if (papersApp && GATES[i].sel === '#findPaperBtn') words = 'Browse the paper library';
        return { kind: GATES[i].kind, words: words, at: at };
      }
    }
    return null;
  }

  /* What a child's line under their name says. Pure. */
  function statLine(papers, mistakes) {
    var p = Number(papers) || 0, m = Number(mistakes) || 0;
    return (p === 1 ? '1 paper' : p + ' papers') + ' · ' + (m === 1 ? '1 mistake' : m + ' mistakes');
  }

  var pure = {
    VERSION: VERSION, MAX_STUDENTS: MAX_STUDENTS, MAX_ON_PAPERS: MAX_ON_PAPERS, GATES: GATES,
    cleanName: cleanName, sameName: sameName, hasName: hasName,
    draftProblem: draftProblem, withAdded: withAdded, withEdited: withEdited,
    keepEveryone: keepEveryone, ownersForUnnamed: ownersForUnnamed, gateOf: gateOf, statLine: statLine
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = pure;
  if (typeof document === 'undefined') return;     // node: the pure half only

  /* ==================================================================
     THE PAGE HALF. Everything below reads index.html's own globals at
     the moment it needs them (this file loads after its inline script),
     and does nothing at all if one of them is missing — an older
     index.html with this file is simply the app without the windows.
     ================================================================== */
  function g(name) { return root[name]; }
  function call(name) {
    var fn = root[name];
    if (typeof fn !== 'function') return undefined;
    return fn.apply(root, Array.prototype.slice.call(arguments, 1));
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function papersApp() { return root.POLYMATH_PAPERS_APP === true; }
  function practice() { return typeof root.CentreAdmin !== 'undefined' && root.CentreAdmin.isPractice && root.CentreAdmin.isPractice(); }
  /* 📚 The teacher's sign-in on Polymath Papers: his own students, before one of them is working. */
  function teacherOnPapers() { return papersApp() && !!root.PapersHome && !!g('currentUser') && !!call('isAdmin', g('currentUser')); }
  function students() {
    if (teacherOnPapers()) return root.PapersHome.kids();
    var s = g('myStudents');
    return Array.isArray(s) ? s : [];
  }
  function most() { return papersApp() ? MAX_ON_PAPERS : MAX_STUDENTS; }
  function activeIndex() {
    var st = call('activeStudent');
    var list = students();
    return st ? list.indexOf(st) : -1;
  }
  function rules() {
    return {
      max: most(),
      levels: (g('STUDENT_LEVELS') || ['P3', 'P4', 'P5', 'P6']).slice(),
      subjectsFor: function (level) { return call('levelSubjects', level) || []; }
    };
  }
  function subjectWords(value) { return call('subjectLabel', value) || value; }
  function levelWords(value) { return call('levelLabel', value) || value; }
  function say(words, ms) { if (typeof root.toast === 'function') root.toast(words, ms); }

  /* Who may be asked at all. */
  function askable() {
    var user = g('currentUser');
    if (!user || call('isAdmin', user) || practice()) return false;
    /* 📚 On Polymath Papers the student stands at the top left of every screen, so the
       question comes once a visit, and only where there is more than one to choose from. */
    if (papersApp() && root.PapersHome && !root.PapersHome.mustAsk()) return false;
    return students().length > 0;
  }

  /* ------------------------------------------------------------------
     THE WINDOW. One modal, drawn afresh for each use: the picker (“Who
     is this for?”) and the manager (👥 My students) are two faces of it,
     so a child added from either is added the same way.
     ------------------------------------------------------------------ */
  var modal = null, ask = null, addOpen = false, addOnly = false, editing = '', busy = false;

  function build() {
    if (modal) return modal;
    modal = el('div', 'modalBack stuBack');
    modal.id = 'studentsModal';
    var card = el('div', 'modalCard stuCard');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'stuTitle');
    var head = el('div', 'modalHead');
    var h = el('h2', '', 'Who is this for?');
    h.id = 'stuTitle';
    head.appendChild(h);
    var sub = el('p', 'sub stuFor');
    sub.id = 'stuFor';
    head.appendChild(sub);
    var body = el('div', 'modalBody');
    body.id = 'stuBody';
    var foot = el('div', 'modalFoot');
    foot.id = 'stuFoot';
    card.appendChild(head);
    card.appendChild(body);
    card.appendChild(foot);
    modal.appendChild(card);
    // A tap on the dim backdrop is “not now”: the held tap is dropped.
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
    document.body.appendChild(modal);
    // Escape and the browser's Back shut it by its class (index.html's dialogClose): forget the held tap then too.
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(function () { if (!modal.classList.contains('open')) forget(); })
        .observe(modal, { attributes: true, attributeFilter: ['class'] });
    }
    return modal;
  }
  /* The window going away without a choice: a held tap is dropped, and a
     caller waiting on `askFirst` is told no. */
  function forget() {
    var held = ask;
    ask = null; addOpen = false; addOnly = false; editing = ''; busy = false;
    if (held && typeof held.done === 'function') held.done(false);
  }
  function close() {
    if (modal) modal.classList.remove('open');
    forget();
  }
  function isOpen() { return !!(modal && modal.classList.contains('open')); }

  /* The counts beside each child: index.html's own rules, or nothing. */
  function counts() {
    var m = call('mistakesByStudent') || [], p = call('papersByStudent') || [];
    return students().map(function (_, i) { return { mistakes: m[i] || 0, papers: p[i] || 0 }; });
  }

  /* ---- the chips: level, then the subjects that level offers ---- */
  function chips(values, chosen, words, pick) {
    var row = el('div', 'chipRow');
    values.forEach(function (v) {
      var b = el('button', 'pickChip' + (v === chosen ? ' on' : ''), words(v));
      b.type = 'button';
      b.setAttribute('aria-pressed', v === chosen ? 'true' : 'false');
      b.addEventListener('click', function () { pick(v); });
      row.appendChild(b);
    });
    return row;
  }
  function levelSubjectPicker(draft, redraw) {
    var box = el('div', 'stuPick');
    var r = rules();
    box.appendChild(el('div', 'obChipLabel', 'Level'));
    box.appendChild(chips(r.levels, draft.level, levelWords, function (v) {
      draft.level = v;
      var subs = r.subjectsFor(v);
      if (subs.indexOf(draft.subject) === -1) draft.subject = subs.length === 1 ? subs[0] : '';
      redraw();
    }));
    if (draft.level) {
      var subs = r.subjectsFor(draft.level);
      box.appendChild(el('div', 'obChipLabel', 'Subject'));
      box.appendChild(chips(subs, draft.subject, subjectWords, function (v) { draft.subject = v; redraw(); }));
      if (draft.level === 'P3' && subs.length === 1) box.appendChild(el('p', 'hint stuWhy', 'P3 is Science only: there is no P3 maths class at the centre.'));
    }
    return box;
  }

  /* ---- ➕ Add a student ---- */
  var draft = { name: '', level: '', subject: '' };
  function addForm(after) {
    var box = el('div', 'stuAdd');
    box.id = 'stuAdd';
    if (!addOnly) box.appendChild(el('div', 'obSectionHead', 'Add a student'));
    var f = el('div', 'field obField');
    var lab = el('label', '', 'Student’s name');
    lab.setAttribute('for', 'stuName');
    var input = el('input');
    input.type = 'text';
    input.id = 'stuName';
    input.maxLength = NAME_MAX;
    input.autocomplete = 'off';
    input.placeholder = 'e.g. Mei Ling';
    input.value = draft.name;
    input.addEventListener('input', function () { draft.name = input.value; sync(); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); save.click(); } });
    f.appendChild(lab);
    f.appendChild(input);
    box.appendChild(f);
    var pick = el('div');
    box.appendChild(pick);
    function paintPick() {
      pick.innerHTML = '';
      pick.appendChild(levelSubjectPicker(draft, function () { paintPick(); sync(); }));
    }
    paintPick();
    var msg = el('p', 'hint stuMsg');
    msg.id = 'stuAddMsg';
    msg.setAttribute('role', 'status');
    box.appendChild(msg);
    var row = el('div', 'stuAddRow');
    var cancel = el('button', 'btn', 'Cancel');
    cancel.type = 'button';
    cancel.addEventListener('click', function () { if (addOnly) { draft = { name: '', level: '', subject: '' }; close(); return; } addOpen = false; draft = { name: '', level: '', subject: '' }; paint(); });
    var save = el('button', 'btn btnPrimary', ask ? 'Add and continue' : 'Add student');
    save.type = 'button';
    save.id = 'stuAddSave';
    save.addEventListener('click', function () { addNow(save, msg, after); });
    row.appendChild(cancel);
    row.appendChild(save);
    box.appendChild(row);
    function sync() {
      var why = draftProblem(students(), draft, rules());
      save.disabled = busy || !!why;
      // Only once there is something typed: an empty form is not an error.
      msg.textContent = cleanName(draft.name) ? why : '';
      msg.classList.toggle('bad', !!why && !!cleanName(draft.name));
    }
    sync();
    setTimeout(function () { try { input.focus(); } catch (e) { /* ignore */ } }, 30);
    return box;
  }
  async function addNow(btn, msg, after) {
    var why = draftProblem(students(), draft, rules());
    if (why) { msg.textContent = why; msg.classList.add('bad'); return; }
    if (typeof root.studentsSave !== 'function') { msg.textContent = 'This version of the app cannot add students. Reload the page.'; return; }
    var want = { name: cleanName(draft.name), level: draft.level, subject: draft.subject };
    busy = true;
    btn.disabled = true;
    btn.textContent = 'Saving…';
    try {
      await root.studentsSave(function (stored) { return withAdded(stored, want, rules()); });
    } catch (e) {
      busy = false;
      btn.disabled = false;
      btn.textContent = ask ? 'Add and continue' : 'Add student';
      msg.textContent = (e && e.message) || 'Could not save just now. Check the internet and try again.';
      msg.classList.add('bad');
      return;
    }
    busy = false;
    addOpen = false;
    draft = { name: '', level: '', subject: '' };
    var at = -1;
    students().forEach(function (st, i) { if (sameName(st.name, want.name)) at = i; });
    if (teacherOnPapers()) { close(); root.PapersHome.act(want.name); return; }     // the page opens again as that student's
    say(want.name + ' is on this account now.', 3500);
    if (after) after(at); else paint();
  }

  /* ---- one child's row ---- */
  function studentRow(st, i, n, mode, nobody) {
    var current = !nobody && i === activeIndex();
    var row = el(mode === 'pick' ? 'button' : 'div', 'stuRow' + (current ? ' on' : ''));
    row.setAttribute('data-student', String(i));
    if (mode === 'pick') {
      row.type = 'button';
      row.addEventListener('click', function () { choose(i); });
    }
    var av = el('span', 'stuAv', (cleanName(st.name).charAt(0) || '?').toUpperCase());
    av.setAttribute('aria-hidden', 'true');
    row.appendChild(av);
    var main = el('span', 'stuMain');
    main.appendChild(el('span', 'stuName', st.name + (current ? ' · working now' : '')));
    main.appendChild(el('span', 'stuWhat', levelWords(st.level) + ' ' + subjectWords(call('studentSubject', st) || st.subject)));
    main.appendChild(el('span', 'stuStats', statLine(n.papers, n.mistakes)));
    row.appendChild(main);
    if (mode === 'pick') {
      row.appendChild(el('span', 'stuGo', current ? 'Continue ▸' : 'This is ' + st.name + ' ▸'));
      row.setAttribute('aria-label', 'For ' + st.name + ', ' + levelWords(st.level) + ' ' + subjectWords(st.subject) + ', ' + statLine(n.papers, n.mistakes));
      return row;
    }
    var acts = el('span', 'stuActs');
    if (!current) {
      var work = el('button', 'btn btnSm', 'Work as ' + st.name);
      work.type = 'button';
      work.addEventListener('click', function () { call('pickStudent', i); paint(); });
      acts.appendChild(work);
    }
    var edit = el('button', 'btn btnSm btnGhost', editing === st.name ? 'Close' : '✎ Level & subject');
    edit.type = 'button';
    edit.addEventListener('click', function () { editing = editing === st.name ? '' : st.name; paint(); });
    acts.appendChild(edit);
    row.appendChild(acts);
    return row;
  }
  function editBox(st) {
    var box = el('div', 'stuEdit');
    var want = { level: st.level, subject: call('studentSubject', st) || st.subject };
    var pick = el('div');
    var msg = el('p', 'hint stuMsg');
    var save = el('button', 'btn btnPrimary btnSm', 'Save ' + st.name + '’s class');
    save.type = 'button';
    function paintPick() {
      pick.innerHTML = '';
      pick.appendChild(levelSubjectPicker(want, function () { paintPick(); save.disabled = !want.level || !want.subject; }));
    }
    paintPick();
    box.appendChild(pick);
    box.appendChild(el('p', 'hint', 'The name stays as it is, so ' + st.name + '’s papers and mistakes stay with them.'));
    box.appendChild(msg);
    save.addEventListener('click', async function () {
      save.disabled = true;
      save.textContent = 'Saving…';
      try {
        await root.studentsSave(function (stored) { return withEdited(stored, st.name, want, rules()); });
        editing = '';
        say(st.name + ' is ' + levelWords(want.level) + ' ' + subjectWords(want.subject) + ' now.', 3500);
        paint();
      } catch (e) {
        save.disabled = false;
        save.textContent = 'Save ' + st.name + '’s class';
        msg.textContent = (e && e.message) || 'Could not save just now. Try again.';
        msg.classList.add('bad');
      }
    });
    box.appendChild(save);
    return box;
  }

  /* ---- a child of the family the centre has approved, not in Study Buddy yet ---- */
  function newRow(kid, theirs) {
    var row = el('button', 'stuRow stuNew' + (theirs ? ' on' : ''));
    row.type = 'button';
    var av = el('span', 'stuAv', (cleanName(kid.name).charAt(0) || '?').toUpperCase());
    av.setAttribute('aria-hidden', 'true');
    row.appendChild(av);
    var main = el('span', 'stuMain');
    main.appendChild(el('span', 'stuName', kid.name));
    main.appendChild(el('span', 'stuWhat', levelWords(kid.level) + ' ' + subjectWords(kid.subject)));
    var line = el('span', 'stuStats', 'New here. Gets their own papers and mistakes.');
    line.setAttribute('role', 'status');
    main.appendChild(line);
    row.appendChild(main);
    var go = el('span', 'stuGo', ask ? 'This is ' + kid.name + ' ▸' : 'Add ' + kid.name + ' ▸');
    row.appendChild(go);
    row.addEventListener('click', async function () {
      if (busy || typeof root.studentsSave !== 'function') return;
      var held = ask, words = go.textContent;
      busy = true;
      go.textContent = 'Adding…';
      try {
        await root.studentsSave(function (stored) { return withAdded(stored, kid, rules()); });
      } catch (e) {
        busy = false;
        go.textContent = words;
        line.textContent = (e && e.message) || 'Could not save just now. Check the internet and try again.';
        line.classList.add('bad');
        return;
      }
      busy = false;
      if (!isOpen() || ask !== held) return;       // closed meanwhile: they are on the list, and nobody was chosen
      var at = -1;
      students().forEach(function (st, i) { if (sameName(st.name, kid.name)) at = i; });
      if (held && at >= 0) choose(at); else paint();
    });
    return row;
  }

  /* ---- drawing the window for what it is being used for now ---- */
  function paint() {
    build();
    var body = document.getElementById('stuBody'), foot = document.getElementById('stuFoot');
    body.innerHTML = '';
    foot.innerHTML = '';
    var list = students(), n = counts();
    var picking = !!ask;
    // 👧 The family's approved children who are not in Study Buddy yet, as many as there is room for.
    var coming = addOnly || teacherOnPapers() ? [] : (call('childrenNotHere') || []).slice(0, Math.max(0, most() - list.length));
    document.getElementById('stuTitle').textContent = picking ? 'Who is this for?' : '👥 My students';
    var forLine = document.getElementById('stuFor');
    if (addOnly) {
      document.getElementById('stuTitle').textContent = 'Add a student';
      forLine.textContent = 'Each student has their own papers and their own mistakes.';
      body.appendChild(addForm(function (at) { close(); if (at >= 0) root.PapersHome.pick(at); }));
      return;
    }
    forLine.textContent = picking ? ask.words + (list.length + coming.length > 1 ? ' — tap the student.' : '.')
      : 'Everyone on this sign-in. Each student has their own papers, mistake book and progress.';
    var user = g('currentUser');
    if (user && !teacherOnPapers()) {
      body.appendChild(el('p', 'hint stuAccount', 'Signed in as ' + ((picking && user.displayName) || user.email || user.displayName || 'this account')));
    }
    var rows = el('div', 'stuList');
    rows.id = 'stuList';
    // The child whose sign-in it is, not here yet: first and in hand, and nobody else is “working now”.
    var theirs = picking && coming.length ? call('childMissing', coming) : null;
    if (theirs) rows.appendChild(newRow(theirs, true));
    list.forEach(function (st, i) {
      rows.appendChild(studentRow(st, i, n[i] || {}, picking ? 'pick' : 'manage', !!theirs));
      if (!picking && editing === st.name) rows.appendChild(editBox(st));
    });
    coming.forEach(function (kid) { if (kid !== theirs) rows.appendChild(newRow(kid)); });
    body.appendChild(rows);
    if (addOpen) {
      body.appendChild(addForm(picking ? function (at) { if (at >= 0) choose(at); else paint(); } : null));
    } else if (list.length < most()) {
      var add = el('button', 'btn stuAddBtn', '➕ Add a student');
      add.type = 'button';
      add.id = 'stuAddOpen';
      add.addEventListener('click', function () { addOpen = true; paint(); });
      body.appendChild(add);
    } else {
      body.appendChild(el('p', 'hint', 'This account has ' + list.length + ' students, the most it can have.'));
    }
    if (picking) {
      var manage = el('button', 'btn btnGhost', '👥 Manage students');
      manage.type = 'button';
      manage.addEventListener('click', function () { ask = null; addOpen = false; paint(); });
      foot.appendChild(manage);
    }
    var shut = el('button', 'btn', picking ? 'Not now' : 'Done');
    shut.type = 'button';
    shut.id = 'stuClose';
    shut.addEventListener('click', close);
    foot.appendChild(shut);
  }

  /* ------------------------------------------------------------------
     CHOOSING: make the child the active one, then let the held tap go.
     ------------------------------------------------------------------ */
  var passOnce = null;          // the one element whose next click is let through
  function choose(i) {
    var held = ask;
    var list = students();
    if (!list[i]) return;
    var was = activeIndex();
    ask = null;               // chosen, so closing is not “Not now”
    if (papersApp() && root.PapersHome) root.PapersHome.chosen();
    close();
    /* The page under the window is made usable again NOW, not when the
       page's window watcher next looks: the tap let through below may open
       something that remembers what was shut while it is up (✦ Adventure
       does), and it would remember the page as shut and leave it so. */
    call('dialogSync');
    if (i !== was) call('pickStudent', i);
    else call('setActiveIdx', i);       // the same child, now by somebody's choice: it holds for the visit
    if (!held) return;
    // A caller that asked in code (`askFirst`: a link, a dropped PDF) goes on by itself.
    if (typeof held.done === 'function') { held.done(true); return; }
    var st = students()[i];
    /* A paper card belongs to the child whose shelf it is on. Choosing
       ANOTHER child shows that child's own shelf instead, and the paper
       they meant is one tap away there; nothing is opened under the wrong
       name. */
    if (held.kind === 'open' && i !== was) {
      say('Now showing ' + st.name + '’s papers. Tap the one to work on.', 5000);
      return;
    }
    // The same button, once more, past this gate. It may have been drawn again
    // by the change of child: the live one with the same id is used then.
    var target = held.at;
    if (target && !document.contains(target) && target.id) target = document.getElementById(target.id);
    if (!target || !document.contains(target) || target.disabled) return;
    /* AT ONCE, inside the tap on the child's name: a page the tap opens in
       a new tab (🔎 with no list opens the paper website) is then still
       “opened by the tap”, which Safari requires of a new window. */
    passOnce = target;
    // The keyboard's place goes back to the button that was pressed, as if the window had never come up.
    try { target.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    try { target.click(); } finally { passOnce = null; }
  }

  function onTap(e) {
    if (e.button && e.button !== 0) return;
    var gate = gateOf(e.target, papersApp());
    if (!gate) return;
    if (passOnce && (gate.at === passOnce || passOnce.contains(gate.at))) return;   // the replay
    if (!askable()) return;
    if (gate.at.disabled) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openPicker(gate);
  }

  /* “Who is this for?” for one held tap. `gate` from gateOf. */
  function openPicker(gate) {
    if (!askable()) return false;
    ask = gate || { kind: 'switch', words: 'Choose who is working', at: null };
    addOpen = addOnly = false;
    editing = '';
    paint();
    modal.classList.add('open');
    // The child working now is one Enter away.
    setTimeout(function () {
      var on = modal.querySelector('.stuRow.on') || modal.querySelector('.stuRow');
      try { if (on) on.focus(); } catch (e) { /* ignore */ }
    }, 30);
    return true;
  }
  /* For work that starts in code rather than from a tap (a worksheet named
     on the link, a PDF dropped on the page): resolves true once a child is
     chosen (and is working), false on “Not now”, and true at once when there
     is nobody to ask (the teacher, centre practice, no child yet). */
  function askFirst(words) {
    if (!askable()) return Promise.resolve(true);
    if (isOpen()) close();
    return new Promise(function (resolve) {
      var settled = false;
      function done(yes) { if (!settled) { settled = true; resolve(!!yes); } }
      if (!openPicker({ kind: 'code', words: words, at: null, done: done })) done(true);
    });
  }
  function openManager() {
    var user = g('currentUser');
    if (!user) return false;
    if (call('isAdmin', user)) { say('The teacher’s account has no students of its own. 👥 People lists the class.', 5000); return false; }
    if (practice()) { say('In centre practice the student is chosen by the teacher.', 4000); return false; }
    ask = null;
    addOnly = false;
    addOpen = students().length === 0;
    editing = '';
    paint();
    modal.classList.add('open');
    return true;
  }

  /* 📚 ➕ on Polymath Papers: the form by itself. The new student is the one working next. */
  function openAdd() {
    var user = g('currentUser');
    if (!user || practice() || !root.PapersHome || students().length >= most()) return false;
    ask = null; editing = ''; addOpen = true; addOnly = true;
    paint();
    modal.classList.add('open');
    return true;
  }

  /* 👧 The sign-in is a child's who is not on it here: ask who is working, once a visit, on the home
     screen and never over another window. Called when the roster is known and when the gate has the record. */
  var greeted = '', greetWait = 0;
  function arrived() {
    var user = g('currentUser');
    refresh();
    clearTimeout(greetWait);
    if (!user || greeted === user.uid || papersApp() || !askable()) return;
    var kid = call('childMissing', call('childrenNotHere') || []);
    if (!kid) return;
    if (g('view') !== 'home' || document.querySelector('.modalBack.open')) { greetWait = setTimeout(arrived, 1500); return; }
    greeted = user.uid;
    openPicker({ kind: 'switch', words: 'This sign-in is ' + kid.name + '’s', at: null });
  }
  root.addEventListener('load', function () {
    // The gate is a deferred script of its own; without it (offline) nobody is offered.
    try { if (root.PolymathAccess && root.PolymathAccess.onChange) root.PolymathAccess.onChange(function () { setTimeout(arrived, 0); }); } catch (e) { /* ignore */ }
  });

  document.addEventListener('click', onTap, true);

  /* Something on the sign-in changed while the window is open (another
     device added a child, a paper was marked): the counts follow. */
  function refresh() { if (isOpen() && !busy && !addOpen && !editing) paint(); }

  root.TutorStudents = {
    version: VERSION,
    openPicker: openPicker,
    askFirst: askFirst,
    openManager: openManager,
    openAdd: openAdd,
    close: close,
    isOpen: isOpen,
    refresh: refresh,
    arrived: arrived,
    askable: askable,
    pure: pure
  };
})(typeof window !== 'undefined' ? window : globalThis);
