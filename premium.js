/* =====================================================================
   LINE ICONS ON THE MAIN CONTROLS (v1.106.0)
   ---------------------------------------------------------------------
   Emoji are drawn by whichever device opens the page, so the same toolbar
   was glossy on an iPad, flat on Windows and boxes on an old Android. These
   are drawn here instead: one weight, one size, in the text's own colour.

   WHY IT IS DONE AFTER THE PAGE HAS LOADED, AND NOT IN index.html
   • The words on every control stay exactly as they are, because students,
     teachers and the lesson notes all call them by those names.
   • If this file does not arrive on a school's wifi, the page keeps the
     emoji it was written with and nothing is missing.
   • The buttons themselves are never replaced, only what is drawn on them,
     so every listener, title and keyboard shortcut stays attached.
   ===================================================================== */
(function () {
  'use strict';

  /* Every drawing is on the same 24-unit square. */
  var ICON_PATHS = {
    book: 'M12 6.5C9.5 4.7 6 4.5 3 5v14c3-.5 6.5-.3 9 1.5 2.5-1.8 6-2 9-1.5V5c-3-.5-6.5-.3-9 1.5z M12 6.5v14',
    hand: 'M8 13V5.5a1.5 1.5 0 0 1 3 0V11 M11 10.5v-6a1.5 1.5 0 0 1 3 0V11 M14 10.5V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6.5c-3 0-4.3-1.5-5.7-4L3.6 13.3a1.4 1.4 0 0 1 2.3-1.5L8 14',
    people: 'M13 7.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M2 20.5v-1.5a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1.5 M16 3.8a4 4 0 0 1 0 7.4 M18.5 14.3a5 5 0 0 1 3.5 4.7v1.5',
    notes: 'M7 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M9 8h7 M9 12h7 M9 16h4',
    install: 'M12 3v11 M7.5 10L12 14.5 16.5 10 M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2',
    apps: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
    pin: 'M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z M14.5 9.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
    bolt: 'M13 2.5L4.5 13.5H11l-1 8L19.5 10H13z',
    board: 'M4 4h16v12H4z M12 16v5 M8 21h8 M8 9h5 M8 12h8',
    chart: 'M4 20V4 M4 20h16 M8 16v-4 M12.5 16V8 M17 16v-6',
    search: 'M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z M16 16l4.5 4.5',
    upload: 'M12 16V4.5 M7.5 9L12 4.5 16.5 9 M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
    back: 'M20 12H4.5 M11 5l-7 7 7 7',
    folder: 'M3 18V6.5A1.5 1.5 0 0 1 4.5 5H9l2.5 2.5h8A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z',
    pen: 'M4 20l1-4.5L16.5 4a2.4 2.4 0 0 1 3.5 3.5L8.5 19z M14 6.5l3.5 3.5',
    highlighter: 'M9 11l-3 3v3l-2 3h5l1.5-1.5h1L15 15 M9 11l7.5-7.5 5 5L15 15z',
    text: 'M5 7V4.5h14V7 M12 4.5v15 M9 19.5h6',
    line: 'M5 19L19 5',
    arrow: 'M6 18L18.5 5.5 M9.5 5.5h9v9',
    box: 'M4 6h16v12H4z',
    circle: 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0z',
    pointer: 'M5 3.5l6 16.5 2.5-6.5L20 11z',
    stylus: 'M4 20c3-1 4.5-.5 6-2s0-3.5 1.5-5L19 5.5a1.8 1.8 0 0 1 2.5 2.5L14 15.5 M3 20.5h7',
    bulb: 'M9 17.5h6 M10 21h4 M9 17.5c0-3-3.5-4-3.5-8a6.5 6.5 0 0 1 13 0c0 4-3.5 5-3.5 8',
    mic: 'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5.5 11.5a6.5 6.5 0 0 0 13 0 M12 18v3',
    key: 'M12.5 15a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0z M11.2 11.8L19.5 3.5 M16 7l3 3 M13.5 9.5l2 2',
    scissors: 'M8.5 6.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M8.5 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M8 8l12.5 9 M8 16L20.5 7',
    camera: 'M4 8h3.5L9 5.5h6L16.5 8H20a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z M15.5 13.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z',
    eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    eyeOff: 'M4 4l16 16 M9.8 6a9 9 0 0 1 2.2-.3c6 0 9.5 6.3 9.5 6.3a16 16 0 0 1-2.7 3.3 M6.3 8A15.5 15.5 0 0 0 2.5 12S6 18.3 12 18.3a9 9 0 0 0 4-.9 M10 10.2a3 3 0 0 0 4 4',
    print: 'M7 9V3.5h10V9 M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2 M7 14h10v6.5H7z',
    marking: 'M9 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3 M9 2.5h6V6H9z M8.5 14l2.5 2.5 4.5-5',
    chat: 'M4 19.5V7a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 7v7a2.5 2.5 0 0 1-2.5 2.5H8z M8.5 9h7 M8.5 12h4.5',
    wave: 'M4 10v4 M8 6.5v11 M12 3.5v17 M16 7.5v9 M20 10v4',
    send: 'M12 19V5.5 M6 11l6-6 6 6',
    play: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M10 9v6l5-3z'
  };

  /* Which control wears which drawing. `label` is the control's own words
     without the emoji; a control with no words keeps its accessible name in
     aria-label, taken from its title when it has none. */
  var CONTROLS = [
    ['#mistakesBtn', 'book', 'Mistakes'],
    ['#consultLogBtn', 'hand', 'Consults'],
    ['#peopleBtn', 'people', 'People'],
    ['#notesBtn', 'notes', 'Notes'],
    ['#appsBtn', 'apps', 'Apps'],
    ['#setAllBtn', 'pin', 'Set all for my class'],
    ['#quickPracBtn', 'bolt', 'Quick practice'],
    ['#boardBtn', 'board', 'Whiteboard'],
    ['#progressBtn', 'chart', 'My progress'],
    // 📚 Polymath Papers (papers.html, v1.116.0): the library is its main door, under its own name.
    ['#findPaperBtn', 'search', window.POLYMATH_PAPERS_APP === true ? 'Browse papers' : 'Find exam paper'],
    ['#studentsBtn', 'people', 'My students'],
    ['#uploadBtn', 'upload', 'Upload a worksheet'],
    ['#backBtn', 'back', ''],
    ['#filesBtn', 'folder', ''],
    ['#wsTop [data-tool="pen"]', 'pen', ''],
    ['#wsTop [data-tool="highlight"]', 'highlighter', ''],
    ['#wsTop [data-tool="text"]', 'text', ''],
    ['#wsTop [data-tool="line"]', 'line', ''],
    ['#wsTop [data-tool="arrow"]', 'arrow', ''],
    ['#wsTop [data-tool="rect"]', 'box', ''],
    ['#wsTop [data-tool="ellipse"]', 'circle', ''],
    ['#wsTop [data-tool="select"]', 'pointer', ''],
    ['#stylusBtn', 'stylus', ''],
    ['#wsTop [data-tool="hint"]', 'bulb', ''],
    ['#wsTop [data-tool="speak"]', 'mic', ''],
    ['.bTab[data-bpane="hints"]', 'bulb', 'Hints'],
    ['.bTab[data-bpane="marking"]', 'marking', 'Marking'],
    ['.bTab[data-bpane="chat"]', 'chat', 'Ask'],
    ['.bTab[data-bpane="live"]', 'wave', 'Live']
  ];

  /* These say more than one thing over a lesson, so only the emoji at the
     front is swapped and the words after it are left to the app. */
  var LEADING = [
    ['#snipBtn', 'scissors', '✂️'],
    ['#wsBoardBtn', 'camera', '📸'],
    ['#inkToggleBtn', 'eye', '👁'],
    ['#inkToggleBtn', 'eyeOff', '🙈'],
    ['#consultBtn', 'hand', '🙋'],
    ['#consultLogBtn', 'hand', '🙋'],
    ['#consultLogBtn', 'play', '🎬'],
    ['#setAllBtn', 'pin', '📌'],
    ['#printBtn', 'print', '🖨'],
    ['#keyChip', 'key', '🔑']
  ];

  function drawing(name) {
    var space = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(space, 'svg');
    svg.setAttribute('class', 'uiIcon');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var path = document.createElementNS(space, 'path');
    path.setAttribute('d', ICON_PATHS[name]);
    svg.appendChild(path);
    return svg;
  }

  function nameFromTitle(button) {
    return String(button.getAttribute('title') || '').split(' — ')[0].replace(/^[^\p{L}]+/u, '').trim();
  }

  function dress(selector, icon, label) {
    var button = document.querySelector(selector);
    /* The owner's preview draws its own icons on some of these. */
    if (!button || button.querySelector('svg')) return;
    if (!label && !button.getAttribute('aria-label')) {
      var name = nameFromTitle(button);
      if (name) button.setAttribute('aria-label', name);
    }
    button.textContent = label;
    if (!label) button.classList.add('uiIconOnly');
    button.insertBefore(drawing(icon), button.firstChild);
  }

  function dressLeading(selector, icon, emoji) {
    var button = document.querySelector(selector);
    if (!button || button.querySelector('svg')) return;
    var words = button.firstChild;
    if (!words || words.nodeType !== Node.TEXT_NODE || words.textContent.trim().indexOf(emoji) !== 0) return;
    words.textContent = words.textContent.trim().slice(emoji.length).replace(/^\uFE0F?\s*/, '');
    button.insertBefore(drawing(icon), words);
  }

  function dressInstall() {
    var glyph = document.querySelector('#installAppBtn > span[aria-hidden="true"]');
    if (!glyph || glyph.querySelector('svg')) return;
    glyph.textContent = '';
    glyph.appendChild(drawing('install'));
  }

  CONTROLS.forEach(function (row) { dress(row[0], row[1], row[2]); });
  function dressAllLeading() {
    LEADING.forEach(function (row) { dressLeading(row[0], row[1], row[2]); });
  }
  dressAllLeading();
  dressInstall();

  /* Buttons the app draws again and again as a lesson goes on: the foot of
     the study buddy, and the foot of each paper in the library. The first
     mark on the button says which drawing it gets; a button that starts with
     anything else is left alone. */
  var FIRST_MARK = {
    '➤': 'send', '✂': 'scissors', '🎤': 'mic', '💡': 'bulb', '✅': 'marking', '💬': 'chat', '🎧': 'wave',
    '🗒': 'board', '⚡': 'bolt', '📸': 'camera', '🖨': 'print', '🔎': 'search', '📈': 'chart'
  };
  function dressDrawn(root) {
    var buttons = root.querySelectorAll('.btn, .iconBtn');
    for (var i = 0; i < buttons.length; i++) {
      var words = buttons[i].firstChild;
      if (!words || words.nodeType !== Node.TEXT_NODE) continue;
      var text = words.textContent.trim();
      var mark = Object.keys(FIRST_MARK).filter(function (m) { return text.indexOf(m) === 0; })[0];
      if (!mark) continue;
      var rest = text.slice(mark.length).replace(/^\uFE0F?\s*/, '');
      if (!rest && !buttons[i].getAttribute('aria-label')) buttons[i].setAttribute('aria-label', nameFromTitle(buttons[i]));
      words.textContent = rest;
      buttons[i].insertBefore(drawing(FIRST_MARK[mark]), words);
    }
  }
  ['buddyFoot', 'wsList', 'mistakeView'].forEach(function (id) {
    var root = document.getElementById(id);
    if (!root) return;
    dressDrawn(root);
    if (typeof MutationObserver !== 'function') return;
    new MutationObserver(function () { dressDrawn(root); }).observe(root, { childList: true, subtree: true });
  });

  /* The answer-key chip, the Workings switch, Consults and Set all write their
     own words as a lesson goes on, emoji included. Each time they do, the drawing is put
     back. Putting it back is itself a change, but by then the button has its
     drawing and the second look finds nothing to do. */
  if (typeof MutationObserver === 'function') {
    var watcher = new MutationObserver(dressAllLeading);
    ['#keyChip', '#inkToggleBtn', '#consultBtn', '#consultLogBtn', '#setAllBtn'].forEach(function (selector) {
      var button = document.querySelector(selector);
      if (button) watcher.observe(button, { childList: true });
    });
  }
})();
