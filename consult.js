/* =====================================================================
   🙋 CONSULT — a student asks for Mr Chung, who joins their page (v1.63.0)
   ---------------------------------------------------------------------
   One button on the worksheet bar. A student who is stuck presses it, a
   document goes up in `tutorConsults`, and the teacher is told twice over:

   - an EMAIL, queued by the `studyBuddyConsult` function, to the ONE
     address the function knows (`CONSULT_EMAIL` in
     functions/consult-service.js). This file never names an address and
     never sends one; the harness checks that it does not.
   - a POP-UP on any screen of Study Buddy or Ans Key the teacher already
     has open, from a live listener on the waiting consults.

   Either one opens the CONSULT ROOM: the student's page as live video
   (the page they are on, their own ink on it, and a teal frame round the
   part of it that is on their screen), with a drawing layer over it. What
   the teacher writes there appears on the STUDENT'S page as they write
   it, and the teacher's camera and microphone play in a small window on
   the student's screen.

   THE RULES THAT HOLD IT TOGETHER

   - THE TEACHER'S INK IS NEVER AN ANNOTATION. It is drawn into an SVG of
     its own (`svg.consultInk`) laid over the page, `pointer-events: none`,
     and it is never put in `annotations` — so it cannot be erased, undone
     or saved, it never prints, and `drawAnnsOnCtx` never draws it. Put it
     in `annotations` and the next marking run reads the teacher's working
     as the child's own, which is the fault the tutor's finger and its
     working already document.
   - THE PAGE IS SENT AS A PICTURE OF THE PAGE, NOT OF THE SCREEN. A canvas
     mirror of the page in view is redrawn a few times a second and sent
     with `captureStream`, because `getDisplayMedia` does not exist on the
     iPads these worksheets are written on. The mirror is the whole page,
     so the teacher's coordinates are the PAGE's (0..1 across, 0..1 down)
     and land in the same place whatever the student's zoom or scroll.
   - THE INK TRAVELS TWICE, AND THE SECOND COPY IS THE TRUTH. While the pen
     is down the stroke goes over the data channel so the child sees it
     being written; when the pen comes up it is written to
     `tutorConsults/{id}/ink/{strokeId}`, and that is what both screens
     draw from. So a connection that never forms still delivers every
     stroke, and a teacher who reloads finds their writing still there.
   - A CONNECTION THAT WILL NOT FORM FALLS BACK TO PICTURES. STUN alone
     cannot cross every school network, so after `FALLBACK_AFTER_MS`
     without a connection the student's device writes a still of the page
     to `frames/latest` every `SNAP_EVERY_MS`, and the teacher draws on
     that instead. Slower, and the drawing still works.
   - EVERYTHING THE STUDENT SEES IS TEXT, NEVER MARKUP. A name, a
     worksheet title and a status line are all `textContent`.
   - NOTHING HERE TOUCHES THE SAVE, THE MARKING OR THE MISTAKE BOOK.
   ===================================================================== */
(function (global) {
  'use strict';

  var ENDPOINT = 'https://us-central1-mathgen--app.cloudfunctions.net/studyBuddyConsult';
  var JOIN_BASE = 'https://polymathlc.github.io/tutor/';
  var COLLECTION = 'tutorConsults';
  var ICE_DEFAULT = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

  // A pupil who is still there goes on ringing, up to this long. It was half an
  // hour, and one who had been told to wait then waited for nobody.
  var WAIT_FRESH_MS = 2 * 60 * 60 * 1000;
  // …and one whose device has stopped saying it is there is not either. A
  // closed tab cannot mark its own consult ended, but it stops beating.
  var SEEN_FRESH_MS = 2 * 60 * 1000;
  var HEARTBEAT_MS = 20 * 1000;
  // A live consult whose teacher has stopped beating for this long, on a
  // connection that is not up, goes back to waiting so the pop-up returns.
  var TEACHER_GONE_MS = 75 * 1000;
  // …and sooner once a call that was up has been down for a while: two missed beats.
  var DROPPED_GONE_MS = 45 * 1000;
  var DROPPED_FOR_MS = 12 * 1000;
  // A pupil whose device has said nothing for this long, with the call down.
  var STUDENT_GONE_MS = 50 * 1000;

  // The page mirror. The long side is what makes printed text readable on
  // the teacher's screen; the frame rate is a page, not a film.
  var MIRROR_LONG = 1600;
  var MIRROR_MS = 200;
  var MIRROR_FORCE_MS = 700;      // repaint at least this often so a new joiner gets a frame
  var MIRROR_FPS = 6;
  var VIDEO_BITRATE = 2500000;

  // The picture fallback, for a network the call cannot cross.
  var FALLBACK_AFTER_MS = 12000;
  var SNAP_EVERY_MS = 2500;
  var SNAP_LONG = 1100;
  var SNAP_QUALITY = 0.6;
  var SNAP_MAX_CHARS = 700000;    // a Firestore document dies at a megabyte

  // The teacher's pen.
  var STROKE_MAX_POINTS = 600;
  var INK_COLORS = [
    { c: '#D81B60', name: 'Magenta' },
    { c: '#1E88E5', name: 'Blue' },
    { c: '#2E7D32', name: 'Green' },
    { c: '#1A1A1A', name: 'Black' }
  ];
  var INK_WIDTHS = [
    { w: 0.003, name: 'Fine' },
    { w: 0.005, name: 'Medium' },
    { w: 0.009, name: 'Thick' }
  ];
  var INK_W_MIN = 0.001, INK_W_MAX = 0.03;
  var INK_DOCS_MAX = 400;
  var LIVE_SEND_MS = 45;
  var LASER_SEND_MS = 60;
  var LASER_MS = 1600;

  var NAME_MAX = 60;
  var TITLE_MAX = 120;
  var NOTIFY_TIMEOUT_MS = 15000;

  /* ===================================================================
     PURE HELPERS — no DOM, no Firestore, no clock unless handed one. The
     harness pins these directly, so they are kept free of side effects.
     =================================================================== */

  function consultIdOk(id) {
    return typeof id === 'string' && /^[A-Za-z0-9]{12,40}$/.test(id);
  }

  function consultLink(id) {
    return consultIdOk(id) ? JOIN_BASE + '?consult=' + encodeURIComponent(id) : '';
  }

  function readConsultParam(search) {
    try {
      var id = new URLSearchParams(String(search || '')).get('consult') || '';
      return consultIdOk(id) ? id : '';
    } catch (e) { return ''; }
  }

  /* One line, no control characters, bounded. A name is a word somebody
     typed into a roster, and a title is whatever a PDF called itself. */
  function cleanText(s, max) {
    return String(s == null ? '' : s)
      .replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max || NAME_MAX);
  }

  function clamp01(v) {
    v = Number(v);
    if (!isFinite(v)) return 0;
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function round4(v) { return Math.round(clamp01(v) * 10000) / 10000; }

  /* Evenly thins a long stroke rather than cutting its end off: a stroke
     cut short is a word the teacher wrote with its last letter missing. The
     first and the last point are always kept. */
  function decimate(points, max) {
    max = max || STROKE_MAX_POINTS;
    if (!Array.isArray(points) || points.length <= max) return Array.isArray(points) ? points.slice() : [];
    var out = [], step = (points.length - 1) / (max - 1);
    for (var i = 0; i < max - 1; i++) out.push(points[Math.round(i * step)]);
    out.push(points[points.length - 1]);
    return out;
  }

  function packPoints(points) {
    var flat = [];
    decimate(points || [], STROKE_MAX_POINTS).forEach(function (pt) {
      if (!pt || pt.length < 2 || !isFinite(Number(pt[0])) || !isFinite(Number(pt[1]))) return;
      flat.push(round4(pt[0]), round4(pt[1]));
    });
    return flat;
  }

  function unpackPoints(flat) {
    var out = [];
    if (!Array.isArray(flat)) return out;
    var n = Math.min(flat.length, STROKE_MAX_POINTS * 2);
    for (var i = 0; i + 1 < n; i += 2) {
      var x = Number(flat[i]), y = Number(flat[i + 1]);
      if (!isFinite(x) || !isFinite(y)) continue;
      out.push([clamp01(x), clamp01(y)]);
    }
    return out;
  }

  function inkColorOk(c) { return typeof c === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c); }
  function inkWidth(w) {
    w = Number(w);
    if (!isFinite(w)) return INK_WIDTHS[1].w;
    return Math.min(INK_W_MAX, Math.max(INK_W_MIN, w));
  }
  function strokeIdOk(id) { return typeof id === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(id); }

  /* THE ONE DOOR A STROKE COMES IN BY — the data channel and the ink
     collection alike. A document under the shared rules can be written by
     something other than this app, so nothing is drawn that has not been
     read back through here. */
  function cleanStroke(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (!strokeIdOk(raw.id)) return null;
    var page = Number(raw.page);
    if (!(page >= 1 && page <= 2000 && Math.floor(page) === page)) return null;
    var pts = unpackPoints(raw.p);
    if (!pts.length) return null;
    return {
      id: raw.id,
      ws: typeof raw.ws === 'string' ? raw.ws.slice(0, 200) : '',
      page: page,
      c: inkColorOk(raw.c) ? raw.c : INK_COLORS[0].c,
      w: inkWidth(raw.w),
      pts: pts,
      at: Number(raw.at) || 0,
      done: raw.done !== false
    };
  }

  /* A smooth path through the points, in the drawing's own units. One point
     is a dot — a tap with the pen is a full stop, not nothing. */
  function strokePathD(pts, W, H) {
    if (!pts || !pts.length) return '';
    function f(v) { return Math.round(v * 100) / 100; }
    var p0 = pts[0];
    if (pts.length === 1) return 'M' + f(p0[0] * W) + ' ' + f(p0[1] * H) + 'l0.01 0';
    if (pts.length === 2) {
      return 'M' + f(p0[0] * W) + ' ' + f(p0[1] * H) + 'L' + f(pts[1][0] * W) + ' ' + f(pts[1][1] * H);
    }
    var d = 'M' + f(p0[0] * W) + ' ' + f(p0[1] * H);
    for (var i = 1; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      d += 'Q' + f(a[0] * W) + ' ' + f(a[1] * H) + ' ' + f(mx * W) + ' ' + f(my * H);
    }
    var last = pts[pts.length - 1];
    return d + 'L' + f(last[0] * W) + ' ' + f(last[1] * H);
  }

  /* An ICE candidate travels as a string tagged with the negotiation it
     belongs to — the shape Ans Key's live cameras already use. A teacher
     who rejoins bumps `rev`, and a candidate left over from the last
     connection must never be handed to the new one. */
  function packCandidate(c, rev) {
    if (!c || !c.candidate) return '';
    return JSON.stringify({
      r: rev,
      c: String(c.candidate),
      m: c.sdpMid == null ? null : String(c.sdpMid),
      i: c.sdpMLineIndex == null ? null : Number(c.sdpMLineIndex)
    });
  }

  function unpackCandidates(list, rev, seen) {
    var out = [];
    if (!Array.isArray(list)) return out;
    seen = seen || {};
    for (var i = 0; i < list.length; i++) {
      var raw = list[i];
      if (typeof raw !== 'string' || seen[raw]) continue;
      var v = null;
      try { v = JSON.parse(raw); } catch (e) { v = null; }
      if (!v || v.r !== rev || typeof v.c !== 'string' || !v.c) continue;
      seen[raw] = true;
      out.push({ candidate: v.c, sdpMid: v.m == null ? null : v.m, sdpMLineIndex: v.i == null ? null : v.i });
    }
    return out;
  }

  /* The student answers an offer it has not answered yet. */
  function needsAnswer(data, handledRev) {
    if (!data || data.status !== 'live' || !data.offer || typeof data.offer.sdp !== 'string' || !data.offer.sdp) return false;
    var rev = Number(data.rev);
    if (!isFinite(rev) || rev < 1) return false;
    return rev !== handledRev;
  }

  function stampMs(v) {
    if (v == null) return 0;
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (typeof v.toMillis === 'function') { try { return v.toMillis(); } catch (e) { return 0; } }
    if (v instanceof Date) return v.getTime();
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }

  /* TWO DEVICES' CLOCKS ARE NEVER COMPARED WHEN IT CAN BE HELPED. An iPad five
     minutes slow, or a laptop five minutes fast, hid every call for ever. What
     is certain is that the other device's beat CHANGED, and when that was on
     THIS page's own clock (`at`). Only a beat found already there, on the first
     look, has to be judged by the two clocks; judged wrongly it rings with the
     next beat, HEARTBEAT_MS later. `arrived` = it came while we were watching. */
  function heardNote(was, beat, arrived, now) {
    if (was && was.beat === beat) return was;
    if (was || arrived) return { beat: beat, at: now };
    return { beat: beat, at: beat && now - Math.min(beat, now) < SEEN_FRESH_MS ? Math.min(beat, now) : 0 };
  }
  /* How long a pupil has been asking, by ONE clock: their own when `seen` is
     their number (v1.108.0 and before), the server's when it is the server's. */
  function consultWaited(data) {
    var seen = stampMs(data.seen);
    var from = typeof data.seen === 'number' ? stampMs(data.at) : stampMs(data.createdAt);
    return seen && from ? seen - from : 0;
  }
  /* Whether a consult is one the teacher should be shown a pop-up for: it is
     waiting, not for longer than WAIT_FRESH_MS, and the device that asked is
     still there. `heardAt` is when this page last saw it beat (`heardNote`);
     without it the two clocks are all there is, and a stamp in the future (a
     fast clock) is read as now. */
  function consultFresh(data, now, heardAt) {
    if (!data || data.status !== 'waiting' || !stampMs(data.at)) return false;
    if (consultWaited(data) >= WAIT_FRESH_MS) return false;
    var seen = typeof heardAt === 'number' ? heardAt : Math.min(stampMs(data.seen) || stampMs(data.at), now);
    return now - seen < SEEN_FRESH_MS;
  }
  /* The same child on the line twice (an iPad that opened the page again and
     asked again). A brother or sister on the same login is somebody else. */
  function samePupil(a, b) {
    return !!a && !!b && !!a.studentUid && a.studentUid === b.studentUid &&
      cleanText(a.studentName, NAME_MAX) === cleanText(b.studentName, NAME_MAX);
  }

  function consultAgo(ms) {
    ms = Math.max(0, Number(ms) || 0);
    var m = Math.floor(ms / 60000);
    if (m < 1) return 'just now';
    if (m === 1) return '1 min ago';
    if (m < 60) return m + ' min ago';
    var h = Math.floor(m / 60);
    return h === 1 ? '1 hour ago' : h + ' hours ago';
  }

  function consultSummary(data) {
    if (!data) return '';
    var bits = [];
    var on = paperOf(data);
    if (on.about) bits.push(on.about);
    if (on.title) bits.push(on.title);
    var page = data.view && Number(data.view.page);
    if (page >= 1) bits.push('page ' + page);
    return bits.join(' · ');
  }

  /* The paper on the pupil's screen NOW. The record names the one they called from,
     and a pupil may open another: its name with the old one's subject read as one paper. */
  function paperOf(data, view) {
    var v = view || (data && data.view) || {}, on = Number(v.page) >= 1 && cleanText(v.title, TITLE_MAX) ? v : null;
    var own = on && (on.level || on.subject) ? on : data || {};
    return { title: cleanText(on ? on.title : (data || {}).worksheetName, TITLE_MAX),
             about: [cleanText(own.level, 12), subjectWord(cleanText(own.subject, 20))].filter(Boolean).join(' ') };
  }

  function subjectWord(s) {
    var map = { math: 'Maths', science: 'Science', both: 'Maths & Science', english: 'English', chinese: 'Chinese' };
    return map[s] || s;
  }

  /* A page mirror of the page's own shape, long side bounded, sides even
     (some encoders refuse an odd width). */
  function mirrorSize(baseW, baseH, long) {
    long = long || MIRROR_LONG;
    baseW = Number(baseW) || 0; baseH = Number(baseH) || 0;
    if (!(baseW > 0 && baseH > 0)) return { w: Math.round(long * 0.7071 / 2) * 2, h: long };
    var k = long / Math.max(baseW, baseH);
    return { w: Math.max(2, Math.round(baseW * k / 2) * 2), h: Math.max(2, Math.round(baseH * k / 2) * 2) };
  }

  /* The largest box of the page's shape that fits the area. */
  function fitStage(areaW, areaH, aspect) {
    areaW = Math.max(0, Number(areaW) || 0); areaH = Math.max(0, Number(areaH) || 0);
    aspect = Number(aspect) > 0 ? Number(aspect) : 1.4142;
    if (!areaW || !areaH) return { w: 0, h: 0 };
    var w = areaW, h = w * aspect;
    if (h > areaH) { h = areaH; w = h / aspect; }
    return { w: Math.floor(w), h: Math.floor(h) };
  }

  /* A pointer on the stage as a point on the page. Off the stage by more
     than a hair is not a point at all — a stroke must not be smeared along
     the edge of the page because the pen wandered past it. */
  function normFromRect(clientX, clientY, rect, slack) {
    if (!rect || !(rect.width > 0) || !(rect.height > 0)) return null;
    var x = (clientX - rect.left) / rect.width, y = (clientY - rect.top) / rect.height;
    slack = slack == null ? 0.02 : slack;
    if (x < -slack || x > 1 + slack || y < -slack || y > 1 + slack) return null;
    return [clamp01(x), clamp01(y)];
  }

  /* The part of the page on the student's screen, as a box on the page.
     Null when none of it is. */
  function visibleBox(pageRect, areaRect) {
    if (!pageRect || !areaRect || !(pageRect.width > 0) || !(pageRect.height > 0)) return null;
    var l = Math.max(pageRect.left, areaRect.left), r = Math.min(pageRect.right, areaRect.right);
    var t = Math.max(pageRect.top, areaRect.top), b = Math.min(pageRect.bottom, areaRect.bottom);
    if (r <= l || b <= t) return null;
    return [
      round4((l - pageRect.left) / pageRect.width), round4((t - pageRect.top) / pageRect.height),
      round4((r - pageRect.left) / pageRect.width), round4((b - pageRect.top) / pageRect.height)
    ];
  }

  /* What can come over the data channel, read once. Anything else is
     dropped without a word. */
  function parseMessage(raw) {
    var m = null;
    if (typeof raw !== 'string' || raw.length > 64000) return null;
    try { m = JSON.parse(raw); } catch (e) { return null; }
    if (!m || typeof m !== 'object') return null;
    if (m.t === 'ink') { var s = cleanStroke(m); return s ? { t: 'ink', stroke: s } : null; }
    if (m.t === 'drop') return strokeIdOk(m.id) ? { t: 'drop', id: m.id } : null;
    if (m.t === 'clear') return { t: 'clear' };
    if (m.t === 'bye') return { t: 'bye' };
    if (m.t === 'laser') {
      var page = Number(m.page);
      if (!(page >= 1 && page <= 2000)) return null;
      return { t: 'laser', ws: typeof m.ws === 'string' ? m.ws.slice(0, 200) : '', page: page, x: clamp01(m.x), y: clamp01(m.y) };
    }
    if (m.t === 'view') return { t: 'view', view: cleanView(m.view) };
    if (m.t === 'nav') { var n = cleanNav(m); return n ? n : null; }
    return null;
  }

  /* ---------------- The teacher moves the student's page ----------------
     A NAV is an instruction, never a picture: "zoom by this much", "fit the
     width", "next page", "put this spot in the middle", "scroll by this
     much". The student's own app does the moving, through the very same
     zoomAt / fitWidth / scroll the child's own fingers use, so nothing here
     can leave the worksheet in a state the child could not have put it in.

     Every number is clamped HERE, once: a factor past NAV_ZOOM_MAX is one
     tap turning the page into a single word, and a pan past one page is a
     teacher's slip throwing the child to the end of the paper. A nav with
     no id is refused, because the id is what stops the same instruction
     arriving twice — once on the channel and once on the document — and
     being obeyed twice. */
  var NAV_OPS = { zoom: 1, fit: 1, page: 1, center: 1, pan: 1 };
  var NAV_ZOOM_MIN = 0.5, NAV_ZOOM_MAX = 2;
  var NAV_PAN_MAX = 1;
  var NAV_FRESH_MS = 60 * 1000;
  function navIdOk(id) { return typeof id === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(id); }
  function cleanNav(m) {
    if (!m || typeof m !== 'object') return null;
    if (!navIdOk(m.id) || !NAV_OPS[m.op]) return null;
    var out = { t: 'nav', id: m.id, op: m.op, ws: typeof m.ws === 'string' ? m.ws.slice(0, 200) : '' };
    var at = Number(m.at);
    out.at = at > 0 && isFinite(at) ? Math.floor(at) : 0;
    if (m.op === 'zoom') {
      var f = Number(m.f);
      if (!(f > 0) || !isFinite(f)) return null;
      out.f = Math.round(Math.min(NAV_ZOOM_MAX, Math.max(NAV_ZOOM_MIN, f)) * 10000) / 10000;
      if (out.f === 1) return null;
      var zp = Number(m.page);
      if (zp >= 1 && zp <= 2000 && m.x != null && m.y != null && isFinite(Number(m.x)) && isFinite(Number(m.y))) {
        out.page = Math.floor(zp); out.x = clamp01(m.x); out.y = clamp01(m.y);
      }
    } else if (m.op === 'page') {
      var step = Number(m.step);
      if (step !== 1 && step !== -1) return null;
      out.step = step;
    } else if (m.op === 'center') {
      var cp = Number(m.page);
      if (!(cp >= 1 && cp <= 2000)) return null;
      if (!isFinite(Number(m.x)) || !isFinite(Number(m.y))) return null;
      out.page = Math.floor(cp); out.x = clamp01(m.x); out.y = clamp01(m.y);
    } else if (m.op === 'pan') {
      var dx = Number(m.dx), dy = Number(m.dy);
      if (!isFinite(dx)) dx = 0;
      if (!isFinite(dy)) dy = 0;
      dx = Math.max(-NAV_PAN_MAX, Math.min(NAV_PAN_MAX, dx));
      dy = Math.max(-NAV_PAN_MAX, Math.min(NAV_PAN_MAX, dy));
      if (Math.abs(dx) < 0.0005 && Math.abs(dy) < 0.0005) return null;
      // Signed: round4 clamps to 0..1, which would throw every leftward or
      // upward pan away.
      out.dx = Math.round(dx * 10000) / 10000; out.dy = Math.round(dy * 10000) / 10000;
    }
    return out;
  }

  /* Whether a nav read off the DOCUMENT is still worth obeying. The channel
     is instant; the document is the fallback, and a nav left on it from a
     minute ago — a reconnect, a reload — must never move a page the child
     has since moved for themselves. The clocks are two devices', so the
     window is generous rather than exact. */
  function navFresh(n, t) {
    if (!n || !n.at) return false;
    return Math.abs((t || Date.now()) - n.at) < NAV_FRESH_MS;
  }

  /* The zoom the teacher's toolbar shows, as a whole percentage. */
  function zoomPercent(z) {
    z = Number(z);
    if (!(z > 0) || !isFinite(z)) return '';
    return Math.round(z * 100) + '%';
  }

  /* Two continuous navs folded into one, for the DOCUMENT fallback. Over the
     channel every drag step goes as it happens; when the channel is down the
     same steps would be a Firestore write each, a dozen a second, so they are
     gathered and written as one every NAV_DOC_MS. Two pans add, two zooms
     multiply (and keep the LATEST point, which is where the fingers are
     now). Anything else does not fold, and the caller writes the first
     before starting on the second. The result is clamped exactly as
     cleanNav clamps, so a long drag cannot fold into a jump past one page. */
  var NAV_STEP = 1.25;
  var NAV_NOTE_MS = 2200;
  var NAV_DOC_MS = 400;
  function navMerge(a, b) {
    if (!a || !b || a.op !== b.op || a.ws !== b.ws) return null;
    if (a.op === 'pan') {
      var dx = Math.max(-NAV_PAN_MAX, Math.min(NAV_PAN_MAX, (Number(a.dx) || 0) + (Number(b.dx) || 0)));
      var dy = Math.max(-NAV_PAN_MAX, Math.min(NAV_PAN_MAX, (Number(a.dy) || 0) + (Number(b.dy) || 0)));
      return { t: 'nav', id: b.id, op: 'pan', ws: b.ws, at: b.at, dx: Math.round(dx * 10000) / 10000, dy: Math.round(dy * 10000) / 10000 };
    }
    if (a.op === 'zoom') {
      var f = Math.max(NAV_ZOOM_MIN, Math.min(NAV_ZOOM_MAX, (Number(a.f) || 1) * (Number(b.f) || 1)));
      var out = { t: 'nav', id: b.id, op: 'zoom', ws: b.ws, at: b.at, f: Math.round(f * 10000) / 10000 };
      var src = b.page ? b : (a.page ? a : null);
      if (src) { out.page = src.page; out.x = src.x; out.y = src.y; }
      return out;
    }
    return null;
  }

  /* Two fingers on the stage: how far apart, and the point between them. */
  function pinchSpan(p1, p2) {
    if (!p1 || !p2) return null;
    var dx = p2.x - p1.x, dy = p2.y - p1.y;
    return { d: Math.sqrt(dx * dx + dy * dy), x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  }

  /* The page after or before the one in view, among the pages the student
     HAS — a key page the teacher hid is not a page to step onto. Null at
     either end, so the caller can say so rather than doing nothing. */
  function stepPage(nums, current, step) {
    if (!Array.isArray(nums) || !nums.length) return null;
    var list = nums.filter(function (n) { return typeof n === 'number' && n >= 1; }).sort(function (a, b) { return a - b; });
    if (!list.length) return null;
    var i = list.indexOf(current);
    if (i < 0) {
      // Not on a page the student has: the nearest one in the direction asked.
      for (var k = 0; k < list.length; k++) if (step > 0 ? list[k] > current : list[list.length - 1 - k] < current) return step > 0 ? list[k] : list[list.length - 1 - k];
      return null;
    }
    var j = i + (step > 0 ? 1 : -1);
    return j >= 0 && j < list.length ? list[j] : null;
  }

  function cleanView(v) {
    if (!v || typeof v !== 'object') return { ws: '', page: 0, n: 0, aspect: 1.4142, title: '', level: '', subject: '', zoom: 0, box: null };
    var aspect = Number(v.aspect);
    return {
      ws: typeof v.ws === 'string' ? v.ws.slice(0, 200) : '',
      page: Number(v.page) >= 1 ? Math.floor(Number(v.page)) : 0,
      n: Number(v.n) >= 0 ? Math.floor(Number(v.n)) : 0,
      aspect: aspect > 0.2 && aspect < 5 ? aspect : 1.4142,
      title: cleanText(v.title, TITLE_MAX),
      level: cleanText(v.level, 12), subject: cleanText(v.subject, 20),
      zoom: cleanZoom(v.zoom),
      box: cleanBox(v.box)
    };
  }

  /* How far the student is zoomed in, and the part of the page on their
     screen. Both are what the teacher's toolbar READS, never what decides
     anything on the student's side — a zoom out of the app's own range is
     nothing at all, and a box that is not four numbers in order is no box. */
  function cleanZoom(z) {
    z = Number(z);
    return z >= 0.25 && z <= 4 ? Math.round(z * 1000) / 1000 : 0;
  }
  function cleanBox(b) {
    if (!Array.isArray(b) || b.length !== 4) return null;
    var o = b.map(function (x) { return round4(clamp01(x)); });
    if (!(o[2] > o[0]) || !(o[3] > o[1])) return null;
    return o;
  }
  /* The zoom changed enough to be worth telling the document about. A box
     changes on every scroll and goes over the channel only. */
  function sameZoom(a, b) {
    return !!a && !!b && Math.abs((a.zoom || 0) - (b.zoom || 0)) < 0.005;
  }

  function sameView(a, b) {
    return !!a && !!b && a.ws === b.ws && a.page === b.page && a.n === b.n &&
      Math.abs((a.aspect || 0) - (b.aspect || 0)) < 0.0005 && a.title === b.title &&
      (a.level || '') === (b.level || '') && (a.subject || '') === (b.subject || '');
  }

  function strokeOnView(s, view) {
    return !!s && !!view && view.page >= 1 && s.page === view.page && s.ws === view.ws;
  }

  function rid(n) {
    n = n || 16;
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', out = '';
    var bytes = null;
    try {
      if (global.crypto && global.crypto.getRandomValues) { bytes = new Uint8Array(n); global.crypto.getRandomValues(bytes); }
    } catch (e) { bytes = null; }
    for (var i = 0; i < n; i++) out += chars[(bytes ? bytes[i] : Math.floor(Math.random() * 256)) % chars.length];
    return out;
  }

  function statusWords(status, endedBy) {
    if (status === 'waiting') return 'Waiting for ' + teacherName() + '…';
    if (status === 'live') return teacherName() + ' is with you';
    if (status === 'later') return teacherName() + ' cannot take the call just now';
    if (status === 'cancelled') return 'You cancelled the consult.';
    if (status === 'ended') return endedBy === 'teacher' ? teacherName() + ' ended the consult.' : 'The consult has ended.';
    return '';
  }

  /* What the TEACHER is told when the room they were opening or sitting in
     is no longer a call, by the status a guarded write or a snapshot found.
     Pure; exported for the harness. */
  function roomGoneText(status, data) {
    var who = cleanText(data && data.studentName, NAME_MAX) || 'The student';
    switch (status) {
      case 'question': return who + ' left a question instead — answer it with a recording.';
      case 'answered': return 'That question has already been answered.';
      case 'later': return who + ' has been asked to leave a question instead.';
      case 'cancelled': return who + ' cancelled this consult.';
      case 'ended': return data && data.endedBy === 'student' ? who + ' ended the consult.' : 'The consult has ended.';
      case 'moved': return 'You took this call on another screen, so it was put away here.';
      case 'live': return 'That consult is already open on another screen.';
      case 'failed': return 'Could not reach the consult just now — try again.';
      default: return 'That consult is no longer there.';
    }
  }

  function notifyWords(result) {
    if (!result) return '';
    if (result.ok) return '📧 ' + teacherName() + ' has been emailed.';
    if (result.code === 'too_soon' || result.code === 'already') return '📧 ' + teacherName() + ' was emailed a moment ago.';
    if (result.code === 'daily_limit') return 'Today’s email alerts are used up — ' + teacherName() + ' will still see a pop-up if Study Buddy or Ans Key is open.';
    return 'The email could not be sent just now. ' + teacherName() + ' will still see a pop-up if Study Buddy or Ans Key is open.';
  }

  /* ===================================================================
     The app around this file — read lazily, so the harness can run the
     pure half with none of it present.
     =================================================================== */
  function teacherName() {
    try { if (typeof global.setterName === 'function') return global.setterName() || 'Mr Chung'; } catch (e) {}
    return 'Mr Chung';
  }
  function user() { return global.currentUser || null; }
  function admin() {
    var u = user();
    try { return !!u && typeof global.isAdmin === 'function' && global.isAdmin(u); } catch (e) { return false; }
  }
  function practice() {
    try { return typeof global.CentreAdmin !== 'undefined' && global.CentreAdmin && global.CentreAdmin.isPractice && global.CentreAdmin.isPractice(); }
    catch (e) { return false; }
  }
  function db() { return global.db || null; }
  function fv() {
    try { return global.firebase && global.firebase.firestore && global.firebase.firestore.FieldValue || null; } catch (e) { return null; }
  }
  function serverStamp() { var F = fv(); return F && F.serverTimestamp ? F.serverTimestamp() : Date.now(); }
  function arrayUnion(items) {
    var F = fv();
    return F && F.arrayUnion ? F.arrayUnion.apply(F, items) : items;
  }
  function now() { return Date.now(); }

  /* A write that must not land on a consult that has moved on. It RE-READS
     the status inside a transaction and writes only when the status is one
     of `allowed`; otherwise it writes nothing and says what it found. Two
     screens, two people and a heartbeat all write this one document, and a
     plain `update` from any of them can undo what another just did: a
     question the student left, overwritten by `live` and an offer from a
     teacher's tab that opened a moment earlier, is a question lost.
     Resolves to 'ok', the status it found, 'gone' or 'failed'; never throws.
     `rev`: the last offer this screen knows of. A newer one is another screen's
     call, and nothing is written over it ('moved'). */
  async function guardedUpdate(ref, allowed, patch, rev) {
    if (!ref) return 'gone';
    var d = db();
    try {
      if (!d || typeof d.runTransaction !== 'function') {
        // No transactions here (an old harness): the plain write, as before.
        await ref.update(patch);
        return 'ok';
      }
      return await d.runTransaction(async function (tx) {
        var snap = await tx.get(ref);
        if (!snap.exists) return 'gone';
        var x = snap.data() || {};
        var st = typeof x.status === 'string' ? x.status : '';
        if (allowed.indexOf(st) < 0) return st || 'gone';
        if (rev != null && (Number(x.rev) || 0) > rev) return 'moved';
        tx.update(ref, patch);
        return 'ok';
      });
    } catch (e) {
      console.warn('consult: a guarded write failed', e);
      return 'failed';
    }
  }
  function $(id) { return global.document ? global.document.getElementById(id) : null; }
  function el(tag, cls, text) {
    var n = global.document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function svgEl(tag, attrs) {
    var n = global.document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }
  function btn(text, cls, onClick, title) {
    var b = el('button', 'btn btnSm' + (cls ? ' ' + cls : ''), text);
    b.type = 'button';
    if (title) { b.title = title; b.setAttribute('aria-label', title); }
    b.addEventListener('click', onClick);
    return b;
  }
  function toast(msg, ms) { try { if (typeof global.toast === 'function') global.toast(msg, ms || 5000); } catch (e) {} }
  function usage(key, detail) { try { if (typeof global.usageNote === 'function') global.usageNote(key, detail); } catch (e) {} }
  function ice() { return Array.isArray(global.TUTOR_CONSULT_ICE) ? global.TUTOR_CONSULT_ICE : ICE_DEFAULT; }
  function RTC() { return global.RTCPeerConnection || null; }
  function sdpOf(d) { return d ? { type: d.type, sdp: d.sdp } : null; }
  function consultRef(id) { var d = db(); return d ? d.collection(COLLECTION).doc(id) : null; }

  function studentName() {
    try {
      if (typeof global.activeStudent === 'function') {
        var st = global.activeStudent();
        if (st && st.name) return cleanText(st.name, NAME_MAX);
      }
    } catch (e) {}
    var u = user();
    return cleanText((u && u.displayName) || 'A student', NAME_MAX) || 'A student';
  }
  function studentLevelSubject() {
    var meta = global.wsMeta || {};
    var st = null;
    try { st = typeof global.activeStudent === 'function' ? global.activeStudent() : null; } catch (e) { st = null; }
    return {
      level: cleanText(meta.level || (st && st.level) || '', 12),
      subject: cleanText(meta.subject || (st && st.subject) || '', 20)
    };
  }

  function onWorksheet() {
    // 📷 A consult keeps pictures of the page, and a Da Vinci scan's are deleted: to a consult it is no worksheet.
    if (typeof global.scanOn === 'function' && global.scanOn()) return false;
    return global.view === 'ws' && Array.isArray(global.pages) && global.pages.length > 0;
  }
  function currentPage() {
    if (!onWorksheet()) return null;
    try { if (typeof global.visiblePage === 'function') return global.visiblePage() || null; } catch (e) {}
    return null;
  }
  /* How many pages there are, or 0 for "do not say". A page is named by its number in
     the PDF, so with the key's pages hidden in the middle he read "page 5 of 4". */
  function studentPageCount() {
    var all = Array.isArray(global.pages) ? global.pages.length : 0;
    try { if (typeof global.studentPages === 'function' && global.studentPages().length !== all) return 0; } catch (e) {}
    return all;
  }
  // What each consult's pupil last beat, and when this page saw it (`heardNote`).
  var HEARD = {};
  function hear(id, data, arrived) {
    if (id && data) HEARD[id] = heardNote(HEARD[id], stampMs(data.seen) || stampMs(data.at), arrived, now());
  }
  function heardAt(id) { return HEARD[id] ? HEARD[id].at : undefined; }

  function currentView() {
    var p = currentPage();
    if (!p) return cleanView(null);
    var box = null;
    try {
      var area = global.document.getElementById('viewerArea');
      if (p.wrap && area) box = visibleBox(p.wrap.getBoundingClientRect(), area.getBoundingClientRect());
    } catch (e) { box = null; }
    var ls = studentLevelSubject();
    return cleanView({
      ws: global.currentDocId || '', page: p.num, n: studentPageCount(), level: ls.level, subject: ls.subject,
      aspect: p.baseW > 0 ? p.baseH / p.baseW : 1.4142, title: global.docName || '',
      zoom: typeof global.scale === 'number' ? global.scale : 0, box: box
    });
  }

  /* ===================================================================
     STUDENT — asking, waiting, answering, and the teacher's ink
     =================================================================== */
  var S = {
    id: '', ref: null, unsub: null, inkUnsub: null, data: null, status: '', endedBy: '',
    pc: null, handledRev: null, rev: 0, buf: [], docReady: false, seenTc: {},
    mic: null, micOn: true, micBusy: false, channel: null, remote: null,
    mirror: null, mirrorTimer: null, lastDraw: 0, lastSig: '',
    strokes: {}, live: {}, laser: null, laserTimer: null,
    heartbeat: null, supervisor: null, lastSnap: 0, liveSince: 0, connectedAt: 0,
    notify: null, panel: null, minimized: false, asking: false, busy: 0, gen: 0,
    sending: null,                    // the consult being written, until it has landed or was taken back
    waitMin: false, waitOpen: false, nudged: false, gaveUp: false,  // the waiting card folded to one line; opened again by hand
    view: null, soundBlocked: false,
    seenNav: {}, seenNavOrder: [], navNoteAt: 0, navNoteText: '', navNoteTimer: null,
    pick: null, pickBound: false, goneBusy: false,
    over: null                        // the clock of the card that says the call is over (`overWatch`)
  };

  function studentAvailable() {
    var u = user();
    return !!u && !admin() && onWorksheet();
  }

  function syncButton() {
    var b = $('consultBtn');
    if (!b) return;
    var u = user();
    b.hidden = !u || admin();
    var on = !!S.id && (S.status === 'waiting' || S.status === 'live' || S.status === 'later');
    b.classList.toggle('consultOn', on || calling());
    b.textContent = calling() ? '🙋 Calling…' : on ? (S.status === 'live' ? '🙋 With ' + teacherName() : '🙋 Waiting…') : '🙋 Consult';
    b.title = on ? 'Your consult with ' + teacherName() : 'Ask ' + teacherName() + ' to join you on this worksheet';
    syncLogButton();
  }

  /* 📚 THE ARCHIVE'S BUTTON (v1.66.0), in the header. The teacher's reads
     "🙋 Consults" and opens every call and question ever made; a student's
     reads "🎬 My answers" and opens every video answer they have been sent.
     Both windows are ConsultAnswer's, shared with Ans Key. The count is what
     is waiting NOW (the pop-up's own list, the unseen answers), so the
     button says whether opening it is worth it. */
  function logButtonFor() {
    var u = user();
    if (!u) return '';
    if (admin()) return practice() ? '' : 'teacher';
    return 'student';
  }
  function syncLogButton() {
    var b = $('consultLogBtn');
    if (!b) return;
    var who = logButtonFor();
    var CA = global.ConsultAnswer;
    b.hidden = !who || !CA || (who === 'teacher' ? typeof CA.openLog !== 'function' : typeof CA.openLibrary !== 'function');
    if (b.hidden) return;
    // The teacher's count includes the cards they HID: hiding a card is "not
    // now", and the button is where it is found again.
    var n = who === 'teacher' ? waitingCount() : (R && R.items ? myReplies().length : 0);
    if (who === 'teacher') {
      b.textContent = '🙋 Consults' + (n ? ' · ' + n : '');
      b.title = n ? n + ' waiting — every call and question students have sent you' : 'Every call and question students have sent you, and the videos you answered with';
    } else {
      b.textContent = '🎬 My answers' + (n ? ' · ' + n + ' new' : '');
      b.title = 'Every video answer ' + teacherName() + ' has sent you';
    }
    b.classList.toggle('consultOn', n > 0);
  }
  function onLogButton() {
    var who = logButtonFor();
    var CA = global.ConsultAnswer;
    if (!who || !CA) return;
    if (who === 'teacher') {
      if (typeof CA.openLog === 'function') CA.openLog({ join: function (id) { openRoom(id); renderAlerts(); }, heard: heardAt });
    } else if (typeof CA.openLibrary === 'function') {
      CA.openLibrary({ another: forAnother, openWorksheet: openAsked });
    }
  }

  function onButton() {
    if (!user()) { toast('Sign in to ask ' + teacherName() + ' for help.'); return; }
    if (admin()) { toast('This is the button students press to call you.'); return; }
    if (calling()) { renderPanel(); return; }
    if (S.id && (S.status === 'waiting' || S.status === 'live' || S.status === 'later')) { S.minimized = false; S.waitMin = false; S.waitOpen = true; renderPanel(); return; }
    if (!onWorksheet()) { toast('Open a worksheet first, so ' + teacherName() + ' can see it.'); return; }
    S.asking = true;
    S.minimized = false;
    renderPanel();
  }

  /* Between the press on "Ask for help" and the call being there to answer: the
     microphone is being asked for, or the call is on its way over a slow line. */
  function calling() { return !!S.busy && S.busy === S.gen; }
  /* A call that is given up before it is there, whoever gives it up: "Not now",
     Cancel, signing out, or a line that never answered. The microphone goes off at
     once, not when the line comes back, and the call is taken back behind its own
     write, so it never rings later. The new `gen` is what everything still on its
     way finds changed. Only ever the call being made: a newer one has its own.
     What it answers is there when the call has been taken back. */
  function dropCall() {
    if (!calling()) return null;
    var ref = S.sending;
    S.gen++; S.busy = 0; S.sending = null;
    stopMic();
    var back = ref ? takeBack(ref) : null;
    // The last consult's "Keep it" is still kept.
    if (S.status === 'ended' || S.status === 'cancelled') S.panelClosed = true;
    return back;
  }
  function takeBack(ref) {
    try { return ref.update({ status: 'cancelled', endedBy: 'student', endedAt: now() }).catch(function () {}); } catch (e) { return null; }
  }
  /* "Not now" on the question means nobody is called, also when the microphone
     prompt is already up, or the call is on its way out. */
  function closeAsk() {
    S.asking = false;
    dropCall();
    if (S.status === 'ended' || S.status === 'cancelled') S.panelClosed = true;
    renderPanel(); syncButton();
  }

  // The live tutor holds the microphone. A consult with a person replaces a
  // conversation with the machine, which must not listen to it either.
  function stopTheMachine() {
    try { if (typeof global.liveActive === 'function' && global.liveActive() && typeof global.stopLiveTutor === 'function') global.stopLiveTutor(); } catch (e) {}
  }
  /* 🔈 One thing talks or listens at a time: the app's own rule (`soundTake` in
     index.html). False when it may not begin; the page has said why. */
  function takeSound(who) {
    if (typeof global.soundTake === 'function') return global.soundTake(who) !== false;
    stopTheMachine();
    hush(who);
    return true;
  }
  /* What THIS file has that talks or listens, put away for `who`. A question being
     said is written down; the call going live has no form left to write it in. */
  function hush(who) {
    closeReplyPlayer();
    if (who !== 'question' && S.pick && S.pick.voice) voiceStopQ(who === 'call');
  }

  var CALL_WRITE_MS = 15000;    // a call that has not landed by then is given up, and says so
  async function startConsult() {
    if (calling()) return;
    var u = user(), d = db();
    if (!u || !d) { toast('Study Buddy is still connecting. Try again in a moment.'); return; }
    if (typeof global.lessonCapture !== 'undefined' && global.lessonCapture) {
      toast('Finish the recording first.'); return;
    }
    S.asking = false;
    var gen = ++S.gen;
    S.busy = gen; S.sending = null;
    S.waitMin = S.waitOpen = S.nudged = S.gaveUp = false;
    renderPanel(); syncButton();        // "Calling…", from the press itself
    try {
      takeSound('ring');
      // Asked for in the same tap, so the permission prompt is an answer to
      // the button rather than a surprise. Refused is fine: the teacher can
      // still see the page and write on it.
      await openMic();
      if (gen !== S.gen) return;
      watchMicEnd();
      renderPanel();
      var ref = d.collection(COLLECTION).doc();
      var view = currentView();
      var ls = studentLevelSubject();
      var t = now();
      var doc = {
        v: 1, status: 'waiting',
        studentUid: u.uid, studentName: studentName(),
        worksheetId: global.currentDocId || '', worksheetName: cleanText(global.docName || '', TITLE_MAX),
        level: ls.level, subject: ls.subject,
        view: view, mic: !!micTrack(), micOn: true,
        // `seen` is the SERVER's time: a tablet with a wrong clock still rings.
        at: t, seen: serverStamp(), createdAt: serverStamp(),
        rev: 0, offer: null, answer: null, arev: null, tc: [], sc: []
      };
      S.sending = ref;
      // With no line this write waits for one, for as long as that takes.
      var landed = ref.set(doc).then(function () {
        if (gen !== S.gen) takeBack(ref);     // given up meanwhile; its own taking back may have gone out as somebody else
        return true;
      }), late;
      var ok = await Promise.race([landed, new Promise(function (res) { late = setTimeout(function () { res(false); }, CALL_WRITE_MS); })]);
      clearTimeout(late);
      if (gen !== S.gen) return;
      if (!ok) {
        dropCall();
        renderPanel(); syncButton();
        toast('Could not reach ' + teacherName() + ': the internet is not answering. Your microphone is off. Check your Wi-Fi and press 🙋 Consult again.', 9000);
        return;
      }
      S.busy = 0; S.sending = null;
      S.id = ref.id; S.ref = ref; S.data = doc; S.status = 'waiting'; S.endedBy = '';
      S.view = view; S.strokes = {}; S.live = {}; S.notify = { pending: true };
      mineRemember({ id: ref.id, uid: u.uid, at: now() });
      ensureMirror();
      startHeartbeat();
      watchOwn();
      watchInk();
      renderPanel(); syncButton();
      usage('consult', cleanText(global.docName || '', 80));
      notifyTeacher(S.id).then(function (result) {
        if (gen !== S.gen) return;
        S.notify = result; renderPanel();
      });
    } catch (e) {
      console.warn('consult: could not be asked for', e);
      if (gen !== S.gen) return;
      if (calling()) dropCall(); else resetStudent(true);
      renderPanel(); syncButton();
      toast('Could not reach ' + teacherName() + ' just now: ' + ((e && e.message) || e), 7000);
    } finally {
      if (S.busy === gen) S.busy = 0;
    }
  }

  /* The email. The body carries the consult's id and NOTHING ELSE — the
     server reads everything it puts in the email off the document, and the
     address it sends to is its own constant. */
  async function notifyTeacher(id) {
    var u = user();
    if (!u || !consultIdOk(id)) return { ok: false, code: 'invalid' };
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (controller) controller.abort(); }, NOTIFY_TIMEOUT_MS);
    try {
      if (typeof global.liveAppCheckToken !== 'function') return { ok: false, code: 'app_check' };
      var tokens = await Promise.all([u.getIdToken(), global.liveAppCheckToken()]);
      var res = await global.fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tokens[0], 'X-Firebase-AppCheck': tokens[1] },
        body: JSON.stringify({ consultId: id }),
        signal: controller ? controller.signal : undefined
      });
      var body = null;
      try { body = await res.json(); } catch (e) { body = null; }
      if (res.ok) return { ok: true, code: (body && body.status) || 'queued' };
      return { ok: false, code: (body && body.error && body.error.code) || ('http_' + res.status),
        message: (body && body.error && body.error.message) || '' };
    } catch (e) {
      return { ok: false, code: 'network', message: String((e && e.message) || e) };
    } finally {
      clearTimeout(timer);
    }
  }

  async function openMic() {
    stopMic();
    var gen = S.gen;
    try {
      if (!global.navigator || !global.navigator.mediaDevices || !global.navigator.mediaDevices.getUserMedia) return null;
      var got = await global.navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false
      });
      // Allowed after they had already said "Not now": turned off again, and
      // never put over the microphone of a consult asked for since.
      if (gen !== S.gen) { got.getTracks().forEach(function (t) { t.stop(); }); return null; }
      S.mic = got;
      S.micOn = true;
      return S.mic;
    } catch (e) {
      if (gen === S.gen) S.mic = null;
      return null;
    }
  }
  function stopMic() {
    if (S.mic) { try { S.mic.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
    S.mic = null;
  }
  function toggleMic() {
    S.micOn = !S.micOn;
    if (S.mic) S.mic.getAudioTracks().forEach(function (t) { t.enabled = S.micOn; });
    tellMic();
    renderPanel();
  }

  /* TWO-WAY SOUND (v1.67.0). A call where the teacher talks and cannot hear
     the student is a lecture, so the student's microphone is part of the
     call, not an extra: opened at the press, opened AGAIN when the teacher
     joins if it was refused or has gone (an iPad ends a capture when the tab
     is put away), and attachable mid-call with one tap. The audio
     transceiver is answered `sendrecv` whether or not a microphone is there,
     which is what lets a microphone turned on later go out with
     `replaceTrack` and no renegotiation. Video stays optional: what the
     student sends as video is the page, never their camera. */
  function micTrack() {
    var t = S.mic && S.mic.getAudioTracks ? S.mic.getAudioTracks()[0] : null;
    return t && t.readyState !== 'ended' ? t : null;
  }
  function watchMicEnd() {
    var t = micTrack();
    if (!t || t._consultWatched) return;
    t._consultWatched = true;
    try {
      t.addEventListener('ended', function () {
        if (S.mic && S.mic.getAudioTracks()[0] === t) { S.mic = null; tellMic(); renderPanel(); }
        if (S.status === 'live') reopenMic();
      });
    } catch (e) {}
  }
  function attachMic() {
    var pc = S.pc, t = micTrack();
    if (!pc || !pc.getTransceivers) return false;
    var done = false;
    pc.getTransceivers().forEach(function (tr) {
      var kind = tr.receiver && tr.receiver.track ? tr.receiver.track.kind : '';
      if (kind !== 'audio' || !tr.sender) return;
      try { tr.sender.replaceTrack(t || null); done = !!t; } catch (e) {}
    });
    if (t) t.enabled = S.micOn;
    return done;
  }
  function tellMic() {
    if (!S.ref || !(S.status === 'waiting' || S.status === 'live')) return;
    S.ref.update({ mic: !!micTrack(), micOn: !!S.micOn }).catch(function () {});
  }
  async function reopenMic() {
    if (S.micBusy || micTrack()) return !!micTrack();
    S.micBusy = true;
    var gen = S.gen;
    try {
      var keepOn = S.micOn;
      await openMic();
      if (gen !== S.gen) return false;
      // The call ended, or was put off, while the microphone was being allowed.
      if (S.status !== 'waiting' && S.status !== 'live') { stopMic(); return false; }
      S.micOn = keepOn !== false;
      watchMicEnd();
      attachMic();
      tellMic();
      return !!micTrack();
    } finally {
      S.micBusy = false;
      renderPanel();
    }
  }
  async function turnOnMic() {
    var ok = await reopenMic();
    if (!ok && S.status !== 'waiting' && S.status !== 'live') return;      // the call went meanwhile
    if (!ok) toast('Your microphone could not be turned on. Allow the microphone for this site in your browser settings, then tap again.', 8000);
    else { S.micOn = true; attachMic(); tellMic(); renderPanel(); }
  }
  function micOnVisible() {
    if (global.document && global.document.visibilityState === 'visible' && S.status === 'live' && !micTrack()) reopenMic();
  }
  if (global.document && global.document.addEventListener) global.document.addEventListener('visibilitychange', micOnVisible);

  function startHeartbeat() {
    stopHeartbeat();
    S.heartbeat = setInterval(function () {
      if (!S.ref || !(S.status === 'waiting' || S.status === 'live' || S.status === 'later')) return;
      S.ref.update({ seen: serverStamp() }).catch(function () {});
    }, HEARTBEAT_MS);
    S.supervisor = setInterval(supervise, 1000);
  }
  function stopHeartbeat() {
    if (S.heartbeat) clearInterval(S.heartbeat);
    if (S.supervisor) clearInterval(S.supervisor);
    S.heartbeat = null; S.supervisor = null;
  }

  function watchOwn() {
    if (S.unsub) { try { S.unsub(); } catch (e) {} }
    var id = S.id, ref = S.ref;
    S.unsub = ref.onSnapshot(function (snap) {
      if (S.id !== id) return;
      if (!snap.exists) { finishStudent('ended', 'teacher'); return; }
      onOwn(snap.data() || {});
    }, function (err) { console.warn('consult: lost the listener', err); });
  }

  function watchInk() {
    if (S.inkUnsub) { try { S.inkUnsub(); } catch (e) {} }
    var id = S.id;
    S.inkUnsub = S.ref.collection('ink').onSnapshot(function (qs) {
      if (S.id !== id) return;
      var next = {};
      (qs.docs || []).forEach(function (d) {
        var s = cleanStroke(Object.assign({}, d.data() || {}, { id: d.id }));
        if (s) next[s.id] = s;
      });
      S.strokes = next;
      // A committed stroke replaces its own live preview.
      Object.keys(S.live).forEach(function (k) { if (next[k]) delete S.live[k]; });
      renderStudentInk();
    }, function (err) { console.warn('consult: ink listener', err); });
  }

  async function onOwn(data) {
    S.data = data;
    // When the teacher's beat last changed, by this device's own clock.
    S.tHeard = heardNote(S.tHeard, stampMs(data.tseen), true, now());
    var was = S.status;
    S.status = data.status || '';
    // He is here: the tutor, a video, his recorded answer and a recording all stop.
    if (S.status === 'live' && was !== 'live') takeSound('call');
    if (S.status === 'waiting' && was === 'live') S.waitMin = false;      // why he went is on the card
    if (S.status === 'cancelled' || S.status === 'ended') {
      stopPick();
      finishStudent(S.status, data.endedBy || '');
      return;
    }
    // A question left (here or in another tab) or answered is no longer a
    // call: the reply watcher carries it from here. sendQuestion finishes its
    // own exit, so a snapshot that lands mid-send is left to it.
    if (S.status === 'question' || S.status === 'answered') {
      if (S.pick && S.pick.sending) return;
      stopPick(); resetStudent(true);
      return;
    }
    // The teacher pressed "Not now": the call stops ringing and the student
    // is asked for the question instead.
    if (S.status === 'later' && was !== 'later') {
      closePc(); S.handledRev = null;
      stopMic();                 // nobody is coming to hear it; `answer` opens it again if he joins after all
      if (!S.pick) { S.minimized = false; startPick(); return; }
    }
    // The teacher joined after all (a "Not now" they changed their mind
    // about, or the email's link): the call is back on, so the picker that
    // was waiting for a tap on the page stands down — left up, it would
    // swallow every tap the student makes on the page they are being shown.
    // A question already on its way is left to finish; the room closes on
    // the `question` it writes.
    if (S.status === 'live' && S.pick && !S.pick.sending) stopPick();
    if (S.status === 'waiting' && was === 'live') {
      // The teacher's tab went away. Their writing stays; the call does not.
      closePc();
      S.handledRev = null;
    }
    if (needsAnswer(data, S.handledRev)) await answer(data);
    // The document's copy of a nav, for a call whose channel never opened
    // (a school network that blocks WebRTC). A stale one is never obeyed.
    if (S.status === 'live' && data.nav) {
      var nv = cleanNav(data.nav);
      if (nv && navFresh(nv, now())) applyNav(nv);
      else if (nv) navSeen(nv.id);
    }
    var pc = S.pc;
    if (pc && pc.remoteDescription && Number(data.rev) === S.rev) {
      unpackCandidates(data.tc, S.rev, S.seenTc).forEach(function (c) {
        pc.addIceCandidate(c).catch(function () {});
      });
    }
    renderPanel(); syncButton();
  }

  async function answer(data) {
    var Peer = RTC();
    var rev = Number(data.rev);
    S.handledRev = rev;
    // The teacher is here: a microphone refused at the press, or one the
    // device has since ended, is asked for again now — the moment hearing
    // the student starts to matter.
    if (!micTrack()) {
      await reopenMic();
      if (S.handledRev !== rev) return;
    }
    closePc();
    S.rev = rev; S.seenTc = {}; S.buf = []; S.docReady = false; S.liveSince = now(); S.connectedAt = 0; S.downSince = 0;
    if (!Peer) return;
    var pc;
    try { pc = new Peer({ iceServers: ice() }); } catch (e) { return; }
    S.pc = pc;
    pc.onicecandidate = function (ev) {
      if (S.pc !== pc || !ev.candidate) return;
      var s = packCandidate(ev.candidate, rev);
      if (!s) return;
      if (S.docReady) S.ref.update({ sc: arrayUnion([s]) }).catch(function () {});
      else S.buf.push(s);
    };
    pc.ontrack = function (ev) {
      if (S.pc !== pc) return;
      var stream = (ev.streams && ev.streams[0]) || null;
      if (!stream) {
        stream = S.remote && S.remote.getTracks ? S.remote : new global.MediaStream();
        try { stream.addTrack(ev.track); } catch (e) {}
      }
      S.remote = stream;
      renderPanel();
      playRemote();
    };
    pc.ondatachannel = function (ev) {
      if (S.pc !== pc) return;
      bindStudentChannel(ev.channel);
    };
    pc.onconnectionstatechange = function () {
      if (S.pc !== pc) return;
      if (pc.connectionState === 'connected') { S.connectedAt = now(); tuneSender(pc); }
      renderPanel();
    };
    try {
      await pc.setRemoteDescription(data.offer);
      var mirrorTrack = ensureMirror();
      var mic = micTrack();
      if (mic) mic.enabled = S.micOn;
      (pc.getTransceivers ? pc.getTransceivers() : []).forEach(function (tr) {
        var kind = tr.receiver && tr.receiver.track ? tr.receiver.track.kind : '';
        var track = kind === 'video' ? mirrorTrack : kind === 'audio' ? mic : null;
        try {
          if (track) tr.sender.replaceTrack(track);
          // Audio is ALWAYS answered sendrecv, so a microphone turned on
          // later goes out by replaceTrack without a second offer.
          tr.direction = (track || kind === 'audio') ? 'sendrecv' : 'recvonly';
        } catch (e) {}
      });
      var ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      if (S.pc !== pc) return;
      var buf = S.buf.slice(); S.buf = [];
      await S.ref.update({ answer: sdpOf(pc.localDescription || ans), arev: rev, sc: buf, seen: serverStamp(), mic: !!mic, micOn: !!S.micOn });
      S.docReady = true;
      if (S.buf.length) {
        var late = S.buf.slice(); S.buf = [];
        S.ref.update({ sc: arrayUnion(late) }).catch(function () {});
      }
      unpackCandidates(data.tc, rev, S.seenTc).forEach(function (c) { pc.addIceCandidate(c).catch(function () {}); });
      sendView(true);
    } catch (e) {
      console.warn('consult: could not answer', e);
    }
  }

  function tuneSender(pc) {
    try {
      pc.getSenders().forEach(function (sender) {
        if (!sender.track || sender.track.kind !== 'video' || !sender.getParameters) return;
        var params = sender.getParameters();
        if (!params.encodings || !params.encodings.length) params.encodings = [{}];
        params.encodings[0].maxBitrate = VIDEO_BITRATE;
        try { params.degradationPreference = 'maintain-resolution'; } catch (e) {}
        sender.setParameters(params).catch(function () {});
      });
    } catch (e) {}
  }

  function bindStudentChannel(ch) {
    S.channel = ch;
    ch.onopen = function () { sendView(true); };
    ch.onmessage = function (ev) {
      var m = parseMessage(ev.data);
      if (!m) return;
      if (m.t === 'ink') {
        if (!S.strokes[m.stroke.id] || !m.stroke.done) S.live[m.stroke.id] = m.stroke;
        renderStudentInk();
      } else if (m.t === 'drop') {
        delete S.live[m.id]; delete S.strokes[m.id]; renderStudentInk();
      } else if (m.t === 'clear') {
        S.live = {}; S.strokes = {}; renderStudentInk();
      } else if (m.t === 'laser') {
        S.laser = { ws: m.ws, page: m.page, x: m.x, y: m.y, at: now() };
        renderLaser();
      } else if (m.t === 'nav') {
        applyNav(m);
      }
    };
  }

  /* ---------------- The teacher moves the page ----------------
     The ONE door a nav comes in by, from the channel and the document
     alike. It is obeyed only while the call is live, only on the worksheet
     the teacher is looking at, and only once: the id is remembered, so the
     copy that arrives on the document a moment after the channel's is
     dropped rather than zooming the page a second time. */
  var NAV_SEEN_MAX = 80;
  function navSeen(id) {
    if (S.seenNav[id]) return true;
    S.seenNav[id] = 1;
    S.seenNavOrder.push(id);
    while (S.seenNavOrder.length > NAV_SEEN_MAX) delete S.seenNav[S.seenNavOrder.shift()];
    return false;
  }
  function pageByNum(n) {
    var list = Array.isArray(global.pages) ? global.pages : [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].num === n) return list[i];
    return null;
  }
  function studentPageNums() {
    var list = null;
    try { if (typeof global.studentPages === 'function') list = global.studentPages(); } catch (e) { list = null; }
    if (!Array.isArray(list)) list = Array.isArray(global.pages) ? global.pages : [];
    return list.map(function (p) { return p && p.num; }).filter(function (n) { return typeof n === 'number'; });
  }
  function applyNav(m) {
    if (!m || !m.id || navSeen(m.id)) return false;
    if (S.status !== 'live' || !onWorksheet()) return false;
    if (m.ws && m.ws !== (global.currentDocId || '')) return false;
    var area = global.document.getElementById('viewerArea');
    if (!area) return false;
    var ar = area.getBoundingClientRect();
    var cur = currentPage();
    var p = null, r = null;
    try {
      if (m.op === 'zoom') {
        var cx = ar.left + ar.width / 2, cy = ar.top + ar.height / 2;
        if (m.page) {
          p = pageByNum(m.page);
          if (p && p.wrap) {
            r = p.wrap.getBoundingClientRect();
            var px = r.left + m.x * r.width, py = r.top + m.y * r.height;
            // Zoom about the teacher's spot only when it is on the child's
            // screen; zooming about a point off the screen throws the page.
            if (px >= ar.left && px <= ar.right && py >= ar.top && py <= ar.bottom) { cx = px; cy = py; }
          }
        }
        if (typeof global.zoomAt === 'function') global.zoomAt(cx, cy, m.f);
        else if (typeof global.zoomBy === 'function') global.zoomBy(m.f);
        else return false;
      } else if (m.op === 'fit') {
        if (typeof global.fitWidth !== 'function') return false;
        global.fitWidth();
      } else if (m.op === 'page') {
        var next = stepPage(studentPageNums(), cur ? cur.num : 0, m.step);
        p = next ? pageByNum(next) : null;
        if (!p || !p.wrap) { navNote(m.step > 0 ? 'That is the last page.' : 'That is the first page.'); return false; }
        r = p.wrap.getBoundingClientRect();
        area.scrollTop += r.top - ar.top - 8;
      } else if (m.op === 'center') {
        p = pageByNum(m.page);
        if (!p || !p.wrap) return false;
        r = p.wrap.getBoundingClientRect();
        area.scrollLeft += (r.left + m.x * r.width) - (ar.left + ar.width / 2);
        area.scrollTop += (r.top + m.y * r.height) - (ar.top + ar.height / 2);
      } else if (m.op === 'pan') {
        p = cur;
        if (!p || !p.wrap) return false;
        r = p.wrap.getBoundingClientRect();
        area.scrollLeft += m.dx * r.width;
        area.scrollTop += m.dy * r.height;
      } else return false;
    } catch (e) { return false; }
    navNote();
    drawMirror(true);
    sendView(true);
    return true;
  }

  /* A page that moves by itself under a child's pencil reads as the app
     going wrong, so it SAYS who moved it — briefly, and without a timer
     per nav: one note, re-armed. */
  function navNote(text) {
    S.navNoteAt = now();
    S.navNoteText = text || '';
    var host = S.panel && S.panel.querySelector('.consultNav');
    if (host) { host.textContent = text || (teacherName() + ' moved your page'); host.hidden = false; }
    if (S.navNoteTimer) clearTimeout(S.navNoteTimer);
    S.navNoteTimer = setTimeout(function () {
      S.navNoteTimer = null;
      var h = S.panel && S.panel.querySelector('.consultNav');
      if (h) h.hidden = true;
    }, NAV_NOTE_MS);
  }

  function sendView(force) {
    var v = currentView();
    var changed = !sameView(v, S.view) || !sameZoom(v, S.view);
    S.view = v;
    if (S.channel && S.channel.readyState === 'open') {
      try { S.channel.send(JSON.stringify({ t: 'view', view: v })); } catch (e) {}
    }
    if ((changed || force) && S.ref && (S.status === 'waiting' || S.status === 'live')) {
      S.ref.update({ view: v }).catch(function () {});
    }
  }

  function closePc() {
    var pc = S.pc;
    S.pc = null;
    if (S.channel) { try { S.channel.onmessage = S.channel.onopen = null; S.channel.close(); } catch (e) {} }
    S.channel = null;
    if (pc) {
      try { pc.ontrack = pc.onicecandidate = pc.ondatachannel = pc.onconnectionstatechange = null; } catch (e) {}
      try { pc.close(); } catch (e) {}
    }
    S.remote = null;
    S.live = {};
  }

  function playRemote() {
    var v = S.panel && S.panel.querySelector('video.consultCamVideo');
    if (!v || !S.remote) return;
    if (v.srcObject !== S.remote) v.srcObject = S.remote;
    var p = null;
    try { p = v.play(); } catch (e) { p = null; }
    if (p && p.catch) p.then(function () { S.soundBlocked = false; renderSoundBtn(); }, function () { S.soundBlocked = true; renderSoundBtn(); });
  }
  function renderSoundBtn() {
    var b = S.panel && S.panel.querySelector('.consultSound');
    if (b) b.hidden = !S.soundBlocked;
  }

  /* What the supervisor watches, once a second: the teacher who stopped
     beating, and the connection that never formed. */
  function supervise() {
    if (!S.ref) return;
    var t = now();
    // Nobody is rung by a call this old. It does not go on listening for one: the iPad was put down.
    var tooLong = S.status === 'waiting' && consultWaited(S.data) >= WAIT_FRESH_MS;
    // With a question begun the form stays, to be finished. It has no microphone of the call's.
    if (tooLong && S.pick && S.mic) { stopMic(); tellMic(); renderPanel(); }
    if (tooLong && !S.pick && !S.gaveUp) {
      S.gaveUp = true;
      endStudent('cancelled');
      toast(teacherName() + ' could not come this time, so your call has ended and your microphone is off. Press 🙋 Consult to ask again.', 12000);
      return;
    }
    if (S.status === 'live') {
      var connected = !!(S.pc && S.pc.connectionState === 'connected');
      var tseen = stampMs(S.data && S.data.tseen) ? (S.tHeard && S.tHeard.at) || t : 0;
      S.downSince = connected ? 0 : (S.downSince || t);
      var dropped = S.connectedAt && !connected && t - S.downSince > DROPPED_FOR_MS;
      if (!connected && tseen && t - tseen > (dropped ? DROPPED_GONE_MS : TEACHER_GONE_MS)) {
        // Guarded: the teacher's silence may be because they pressed "Not
        // now" on another screen, and `waiting` must never undo that.
        // One at a time: the supervisor ticks every second, a transaction
        // takes longer than that.
        if (S.goneBusy) return;
        S.goneBusy = true;
        guardedUpdate(S.ref, ['live'], { status: 'waiting', teacherLeft: true, offer: null, answer: null, tc: [], sc: [] })
          .then(function () { S.goneBusy = false; });
        return;
      }
      var since = S.liveSince || t;
      if (!connected && t - since > FALLBACK_AFTER_MS && t - S.lastSnap > SNAP_EVERY_MS) {
        S.lastSnap = t;
        pushSnapshot();
      }
    }
    sendView(false);
  }

  function pushSnapshot() {
    if (!S.ref || !S.mirror || !S.mirror.canvas) return;
    try {
      drawMirror(true);
      var src = S.mirror.canvas;
      var k = Math.min(1, SNAP_LONG / Math.max(src.width, src.height));
      var c = global.document.createElement('canvas');
      c.width = Math.max(2, Math.round(src.width * k)); c.height = Math.max(2, Math.round(src.height * k));
      c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
      var url = c.toDataURL('image/jpeg', SNAP_QUALITY);
      if (url.length > SNAP_MAX_CHARS) url = c.toDataURL('image/jpeg', 0.4);
      if (url.length > SNAP_MAX_CHARS) return;
      S.ref.collection('frames').doc('latest').set({ img: url, view: S.view || currentView(), at: now() }).catch(function () {});
    } catch (e) { /* a tainted canvas or a full quota is a missed frame, nothing more */ }
  }

  /* ---------------- The page mirror ---------------- */
  function ensureMirror() {
    if (S.mirror && S.mirror.track && S.mirror.track.readyState !== 'ended') return S.mirror.track;
    var c = global.document.createElement('canvas');
    var size = mirrorSize(0, 0);
    c.width = size.w; c.height = size.h;
    var ctx = c.getContext('2d');
    S.mirror = { canvas: c, ctx: ctx, stream: null, track: null, pageNum: 0 };
    drawMirror(true);
    try {
      if (c.captureStream) {
        S.mirror.stream = c.captureStream(MIRROR_FPS);
        S.mirror.track = S.mirror.stream.getVideoTracks()[0] || null;
        if (S.mirror.track && 'contentHint' in S.mirror.track) S.mirror.track.contentHint = 'detail';
      }
    } catch (e) { S.mirror.track = null; }
    if (S.mirrorTimer) clearInterval(S.mirrorTimer);
    S.mirrorTimer = setInterval(function () { drawMirror(false); }, MIRROR_MS);
    return S.mirror.track;
  }

  function stopMirror() {
    if (S.mirrorTimer) clearInterval(S.mirrorTimer);
    S.mirrorTimer = null;
    if (S.mirror && S.mirror.stream) { try { S.mirror.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
    S.mirror = null;
  }

  function annSignature(p) {
    var anns = Array.isArray(global.annotations) ? global.annotations : [];
    var n = 0, pts = 0, last = '';
    for (var i = 0; i < anns.length; i++) {
      var a = anns[i];
      if (!a || a.page !== p.num) continue;
      n++;
      if (a.points) pts += a.points.length;
      last = a.id + ':' + (a.x || 0) + ',' + (a.y || 0) + ',' + (a.w || 0) + ',' + (a.h || 0) + ':' + String(a.text || '').length;
    }
    return n + '|' + pts + '|' + last;
  }

  function drawMirror(force) {
    var m = S.mirror;
    if (!m) return;
    var p = currentPage();
    var ctx = m.ctx, c = m.canvas;
    var t = now();
    if (!p) {
      if (!force && m.pageNum === 0 && t - S.lastDraw < MIRROR_FORCE_MS) return;
      var sz = mirrorSize(0, 0, 900);
      if (c.width !== sz.w || c.height !== sz.h) { c.width = sz.w; c.height = sz.h; }
      ctx.fillStyle = '#F7F6F4'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#55554F';
      ctx.font = '28px "Century Gothic", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(studentName() + ' is not on a worksheet', c.width / 2, c.height / 2 - 10);
      ctx.font = '20px "Century Gothic", sans-serif';
      ctx.fillText('The page will appear here when they open one.', c.width / 2, c.height / 2 + 26);
      m.pageNum = 0; S.lastDraw = t;
      return;
    }
    var vis = null;
    try {
      var area = $('viewerArea');
      if (area && p.wrap && p.wrap.getBoundingClientRect) vis = visibleBox(p.wrap.getBoundingClientRect(), area.getBoundingClientRect());
    } catch (e) { vis = null; }
    var sig = p.num + '|' + annSignature(p) + '|' + (vis ? vis.join(',') : '') + '|' + (p.canvas && p.canvas.width);
    if (!force && sig === S.lastSig && t - S.lastDraw < MIRROR_FORCE_MS) return;
    S.lastSig = sig; S.lastDraw = t;
    var size = mirrorSize(p.baseW, p.baseH);
    if (c.width !== size.w || c.height !== size.h) { c.width = size.w; c.height = size.h; }
    ctx.save();
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, c.width, c.height);
    if (p.canvas && p.canvas.width && p.canvas.height) {
      try { ctx.drawImage(p.canvas, 0, 0, c.width, c.height); } catch (e) {}
    } else if (typeof global.ensurePageRaster === 'function') {
      try { global.ensurePageRaster(p); } catch (e) {}
    }
    try {
      if (typeof global.syncActiveTextEditValue === 'function' && t - (S.lastTextSync || 0) > 900) {
        S.lastTextSync = t; global.syncActiveTextEditValue();
      }
    } catch (e) {}
    try {
      if (typeof global.drawAnnsOnCtx === 'function') global.drawAnnsOnCtx(ctx, c.width / p.baseW, c.height / p.baseH, global.annotations || [], p.num);
    } catch (e) {}
    // The part of the page on the student's screen: the rest is dimmed a
    // little and the window is framed in teal, the colour the ruler uses,
    // because it is the app's mark and not the paper's.
    if (vis && (vis[0] > 0.001 || vis[1] > 0.001 || vis[2] < 0.999 || vis[3] < 0.999)) {
      var x0 = vis[0] * c.width, y0 = vis[1] * c.height, x1 = vis[2] * c.width, y1 = vis[3] * c.height;
      ctx.fillStyle = 'rgba(26,26,26,0.10)';
      ctx.fillRect(0, 0, c.width, y0);
      ctx.fillRect(0, y1, c.width, c.height - y1);
      ctx.fillRect(0, y0, x0, y1 - y0);
      ctx.fillRect(x1, y0, c.width - x1, y1 - y0);
      ctx.strokeStyle = 'rgba(0,137,123,0.9)';
      ctx.lineWidth = Math.max(3, c.width / 300);
      ctx.strokeRect(x0 + 1, y0 + 1, Math.max(0, x1 - x0 - 2), Math.max(0, y1 - y0 - 2));
    }
    ctx.restore();
    m.pageNum = p.num;
  }

  /* ---------------- The teacher's ink on the student's page ---------------- */
  function studentStrokes() {
    var all = {};
    Object.keys(S.strokes).forEach(function (k) { all[k] = S.strokes[k]; });
    Object.keys(S.live).forEach(function (k) { all[k] = S.live[k]; });
    return Object.keys(all).map(function (k) { return all[k]; })
      .sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
  }

  function inkLayer(p, make) {
    if (!p || !p.wrap) return null;
    var layer = p.wrap.querySelector ? p.wrap.querySelector('svg.consultInk') : null;
    if (!layer && make) {
      layer = svgEl('svg', { viewBox: '0 0 ' + p.baseW + ' ' + p.baseH, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
      layer.setAttribute('class', 'consultInk');
      p.wrap.appendChild(layer);
    }
    return layer;
  }

  function renderStudentInk() {
    var list = Array.isArray(global.pages) ? global.pages : [];
    var ws = global.currentDocId || '';
    var strokes = studentStrokes();
    list.forEach(function (p) {
      var mine = strokes.filter(function (s) { return s.ws === ws && s.page === p.num; });
      var layer = inkLayer(p, mine.length > 0);
      if (!layer) return;
      while (layer.firstChild) layer.removeChild(layer.firstChild);
      mine.forEach(function (s) {
        layer.appendChild(svgEl('path', {
          d: strokePathD(s.pts, p.baseW, p.baseH), fill: 'none', stroke: s.c,
          'stroke-width': String(Math.max(0.5, s.w * p.baseW)), 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
          'data-stroke': s.id
        }));
      });
    });
    renderLaser();
  }

  function renderLaser() {
    var list = Array.isArray(global.pages) ? global.pages : [];
    var L = S.laser, ws = global.currentDocId || '';
    list.forEach(function (p) {
      var layer = inkLayer(p, !!(L && L.ws === ws && L.page === p.num));
      if (!layer) return;
      var old = layer.querySelector ? layer.querySelector('[data-laser]') : null;
      if (old) layer.removeChild(old);
      if (!L || L.ws !== ws || L.page !== p.num || now() - L.at > LASER_MS) return;
      var r = Math.max(4, p.baseW * 0.012);
      var g = svgEl('g', { 'data-laser': '1' });
      g.appendChild(svgEl('circle', { cx: String(L.x * p.baseW), cy: String(L.y * p.baseH), r: String(r * 1.9), fill: 'rgba(216,27,96,0.18)' }));
      g.appendChild(svgEl('circle', { cx: String(L.x * p.baseW), cy: String(L.y * p.baseH), r: String(r), fill: '#D81B60', 'class': 'consultLaser' }));
      layer.appendChild(g);
    });
    if (S.laserTimer) clearTimeout(S.laserTimer);
    if (L) S.laserTimer = setTimeout(function () { if (S.laser === L) { S.laser = null; renderLaser(); } }, LASER_MS + 50);
  }

  function clearStudentInk() {
    S.strokes = {}; S.live = {}; S.laser = null;
    var list = Array.isArray(global.pages) ? global.pages : [];
    list.forEach(function (p) {
      var layer = inkLayer(p, false);
      if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
    });
  }

  /* ---------------- The student's panel ---------------- */
  function panelRoot() {
    if (S.panel && S.panel.isConnected) return S.panel;
    var root = el('div', 'consultPanel');
    root.id = 'consultPanel';
    root.setAttribute('role', 'region');
    root.setAttribute('aria-label', 'Consult with ' + teacherName());
    global.document.body.appendChild(root);
    // A finger is on it: the card of a call that is over does not go from under it.
    root.addEventListener('pointerdown', function () { if (S.over) S.over.left = Math.max(S.over.left, OVER_MS); });
    S.panel = root;
    return root;
  }

  /* The panel can be DRAGGED by its head. On a phone it covers the bottom
     of the screen, which is very often exactly where the question is; a
     card that cannot be moved is a card the child has to minimise just to
     read their own page. The position is kept for the visit (S.panelPos)
     and pulled back onto the screen on every render and every resize, so a
     tablet turned on its side never leaves the panel off the edge. */
  function clampPanelPos(pos, w, h, vw, vh, margin) {
    if (!pos) return null;
    var m = margin == null ? 8 : margin;
    var x = Number(pos.x), y = Number(pos.y);
    if (!isFinite(x) || !isFinite(y)) return null;
    var maxX = Math.max(m, vw - w - m), maxY = Math.max(m, vh - h - m);
    return { x: Math.round(Math.min(maxX, Math.max(m, x))), y: Math.round(Math.min(maxY, Math.max(m, y))) };
  }

  function viewportSize() {
    var vv = global.visualViewport;
    return {
      w: (vv && vv.width) || global.innerWidth || 0,
      h: (vv && vv.height) || global.innerHeight || 0
    };
  }

  /* WHERE THE CARD STANDS WHEN NOBODY HAS MOVED IT: the bottom corner on the right,
     over the panel's buttons and never on them. "Keep working", it says, and it lay on
     the box to ask in, the button for a hint and the one for marking. Asked again
     whenever something on the screen changes size (`floatBoxLayout`). */
  function standPanel() {
    var root = S.panel;
    if (!root || !root.isConnected || root.hidden) return;
    if (S.panelPos) { root.style.maxHeight = ''; placePanel(root); return; }
    var pill = root.classList.contains('consultPill');
    // A video is there to be watched: the waiting card is one line beside it.
    if (S.status === 'waiting' && !pill && global.document.body.classList.contains('lessonUp') && foldWait()) return;
    root.style.bottom = root.style.maxHeight = '';
    var at = clearOf(root, pill ? ['buddyFoot', 'buddyFab', 'barStack', 'workStep', 'mthPad', 'kwQuiz'] : ['buddyFoot', 'buddyFab', 'barStack']);
    if (at) { root.style.bottom = at + 'px'; root.style.maxHeight = Math.max(160, Math.round((global.innerHeight || 0) - at - 10)) + 'px'; }
  }
  /* How far up from the foot of the window `n` has to stand so that it is on none of
     `ids`, or 0 when it is on none as it is. */
  function clearOf(n, ids) {
    var h = global.innerHeight || 0, r = n.getBoundingClientRect(), at = h - r.bottom, tall = r.height, was = at;
    for (var pass = 0; pass < 6; pass++) {
      var up = at;
      ids.forEach(function (id) {
        var x = $(id), b = x && x.getClientRects().length ? x.getBoundingClientRect() : null;
        if (!b || b.width < 2 || b.height < 2 || b.right <= r.left || b.left >= r.right) return;
        if (h - b.bottom >= up + tall || h - b.top <= up) return;                 // above it, or under it
        if (h - b.top + 10 + Math.min(tall, 80) < h - 60) up = h - b.top + 10;    // no room up there: it stays where it is
      });
      if (up === at) break;
      at = up;
    }
    return at === was ? 0 : Math.round(at);
  }
  /* THE WAITING CARD FOLDS ITSELF as soon as the pupil goes back to work: the first press
     anywhere else, or a video begun. It stays open while it has something they should see:
     it was opened by hand, the microphone is off, or the teacher has had to go. */
  function foldWait() {
    if (S.status !== 'waiting' || S.asking || calling() || S.pick || S.waitMin || S.waitOpen || !micTrack() || (S.data && S.data.teacherLeft)) return false;
    S.waitMin = true;
    renderPanel();
    return true;
  }
  /* The app calls this when the screen under the floating things has changed. His writing is
     kept until it is cleared, but a paper opened again is new pages with nothing drawn on them. */
  function screenMoved() {
    if (onWorksheet()) {
      var ws = global.currentDocId, bare = studentStrokes().some(function (x) { var p = x.ws === ws && pageByNum(x.page); return p && p.wrap && !p.wrap.querySelector('svg.consultInk'); });
      if (bare) renderStudentInk();
    }
    placeAll();
  }
  // Both of the pupil's floating things.
  function placeAll() {
    standPanel();
    if (R.root && R.root.isConnected) {
      R.root.style.bottom = '';
      var at = clearOf(R.root, ['buddyFoot', 'buddyFab', 'mthPad', 'kwQuiz', 'consultPanel']);
      if (at) R.root.style.bottom = at + 'px';
    }
  }

  function placePanel(root) {
    if (!root || !S.panelPos) return;
    var r = root.getBoundingClientRect ? root.getBoundingClientRect() : { width: 0, height: 0 };
    var vp = viewportSize();
    var p = clampPanelPos(S.panelPos, r.width || 0, r.height || 0, vp.w, vp.h, 8);
    if (!p) { S.panelPos = null; return; }
    S.panelPos = p;
    root.style.left = p.x + 'px';
    root.style.top = p.y + 'px';
    root.style.right = 'auto';
    root.style.bottom = 'auto';
    root.classList.add('consultMoved');
  }

  function bindPanelDrag(root, head) {
    head.classList.add('consultDrag');
    head.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      // A tap on a button in the head is a button press, never a drag.
      if (e.target && e.target.closest && e.target.closest('button')) return;
      var r = root.getBoundingClientRect();
      var drag = { id: e.pointerId, ox: e.clientX - r.left, oy: e.clientY - r.top, sx: e.clientX, sy: e.clientY, moved: false };
      try { head.setPointerCapture(e.pointerId); } catch (err) {}
      function move(ev) {
        if (ev.pointerId !== drag.id) return;
        if (!drag.moved && Math.abs(ev.clientX - drag.sx) + Math.abs(ev.clientY - drag.sy) < 6) return;
        drag.moved = true;
        S.panelPos = { x: ev.clientX - drag.ox, y: ev.clientY - drag.oy };
        root.style.maxHeight = '';
        placePanel(root);
        ev.preventDefault();
      }
      function up(ev) {
        if (ev.pointerId !== drag.id) return;
        head.removeEventListener('pointermove', move);
        head.removeEventListener('pointerup', up);
        head.removeEventListener('pointercancel', up);
        head.removeEventListener('lostpointercapture', up);
      }
      head.addEventListener('pointermove', move);
      head.addEventListener('pointerup', up);
      head.addEventListener('pointercancel', up);
      head.addEventListener('lostpointercapture', up);
    });
    if (!S.panelResizeBound && global.addEventListener) {
      S.panelResizeBound = true;
      var again = function () { placeAll(); };
      global.addEventListener('resize', again);
      global.addEventListener('orientationchange', again);
      if (global.visualViewport && global.visualViewport.addEventListener) global.visualViewport.addEventListener('resize', again);
    }
  }

  function renderPanel() {
    if (!global.document || !global.document.body) return;
    if (R.items.length && R.inCall !== inCall()) { if (inCall()) R.all = false; renderReplies(); }
    var showing = S.asking || calling() || !!S.id;
    if (!showing) {
      if (S.panel && S.panel.parentNode) S.panel.parentNode.removeChild(S.panel);
      S.panel = null;
      return;
    }
    var root = panelRoot();
    // "Keep it" puts the ended panel away; the next question brings it back.
    if (S.asking || calling() || !(S.status === 'ended' || S.status === 'cancelled')) S.panelClosed = false;
    root.hidden = !!S.panelClosed;
    /* The question being typed. Every heartbeat comes back as a snapshot, and
       building the box again under a child's fingers lost their words and sent
       the next letters to the worksheet's shortcuts. Nothing in the form has
       changed, so only the title above it may have to. */
    var typing = root.querySelector('.consultQText'), form = pickFormKey();
    if (typing && form && root._pickForm === form) {
      var head0 = root.querySelector('.consultTitle'), words0 = statusWords(S.status, S.endedBy) || 'Consult';
      if (head0 && head0.textContent !== words0) head0.textContent = words0;
      var on0 = root.querySelector('.consultQOn');
      if (on0) on0.hidden = !callListens();
      return;
    }
    root._pickForm = form;
    var caret = typing && global.document.activeElement === typing ? [typing.selectionStart, typing.selectionEnd] : null;
    var keepVideo = root.querySelector('video.consultCamVideo');
    while (root.firstChild) root.removeChild(root.firstChild);
    root.classList.toggle('consultMin', !!S.minimized && S.status === 'live' && !calling());
    var waits = S.status === 'waiting' && !S.asking && !calling() && !S.pick;
    // A minute and a half and nobody has come: what they can do instead is said once more.
    if (waits && !S.nudged && S.data && stampMs(S.data.at) && now() - stampMs(S.data.at) >= LATER_NUDGE_MS) { S.nudged = true; S.waitMin = false; }
    var pill = waits && S.waitMin;
    root.classList.toggle('consultPill', pill);

    var head = el('div', 'consultHead');
    head.appendChild(el('span', 'consultIcon', '🙋'));
    var title = el('div', 'consultTitle', S.asking ? 'Ask ' + teacherName() + ' for help?' : calling() ? 'Calling ' + teacherName() + '…' : (statusWords(S.status, S.endedBy) || 'Consult'));
    head.appendChild(title);
    if (S.status === 'live' && !calling() && !S.asking) {
      head.appendChild(btn(S.minimized ? '▢' : '–', 'btnGhost consultMinBtn', function () { S.minimized = !S.minimized; renderPanel(); },
        S.minimized ? 'Show the video' : 'Make the window smaller'));
    }
    // "Keep working", it says: so it can be one line, out of the way, that still says it is waiting.
    if (waits) {
      if (pill && micTrack()) { var on = el('span', 'consultPillMic', '🎤'); on.title = 'Your microphone is on, ready for the call'; head.appendChild(on); }
      head.appendChild(btn(pill ? '▢' : '–', 'btnGhost consultMinBtn', function () { S.waitMin = !S.waitMin; S.waitOpen = !S.waitMin; renderPanel(); },
        pill ? 'Show the buttons' : 'Make this small'));
    }
    root.appendChild(head);
    bindPanelDrag(root, head);
    if (!pill) fillPanel(root, caret, keepVideo);
    placeAll();
  }

  // Everything under the panel's heading.
  function fillPanel(root, caret, keepVideo) {
    if (calling()) {
      root.appendChild(el('p', 'consultText', S.sending ? 'Letting ' + teacherName() + ' know…' : 'If you are asked, allow the microphone, so ' + teacherName() + ' can hear you.'));
      if (micTrack()) root.appendChild(el('p', 'consultNote', '🎤 Your microphone is on for the call.'));
      var rc = el('div', 'consultRow');
      rc.appendChild(btn('Cancel', 'btnGhost', closeAsk, 'Do not call ' + teacherName()));
      root.appendChild(rc);
      return;
    }

    if (S.asking) {
      root.appendChild(el('p', 'consultText', teacherName() + ' will get an email and a pop-up. Once they join, they can see this page, write on it to show you, and talk to you on video.'));
      var row = el('div', 'consultRow');
      row.appendChild(btn('Ask for help', 'btnPrimary', function () { startConsult(); }, 'Ask ' + teacherName() + ' to join'));
      row.appendChild(btn('Not now', 'btnGhost', closeAsk));
      if (Object.keys(S.strokes).length) row.appendChild(btn('Clear ' + teacherName() + '’s writing', 'btnGhost', function () { resetStudent(true); }, 'Take what ' + teacherName() + ' wrote off your page'));
      root.appendChild(row);
      return;
    }

    if (S.pick) {
      renderPickPanel(root);
      var box = caret && root.querySelector('.consultQText');
      if (box && !box.disabled) { try { box.focus({ preventScroll: true }); box.setSelectionRange(caret[0], caret[1]); } catch (e) {} }
      return;
    }

    if (S.status === 'later') {
      root.appendChild(el('p', 'consultText', teacherName() + ' is here but cannot take a call just now. Show the part of the page you need help with and ask your question — you will get a recorded answer back.'));
      var rl = el('div', 'consultRow');
      rl.appendChild(btn('✍️ Leave a question', 'btnPrimary', startPick, 'Show where on the page and ask'));
      rl.appendChild(btn('Cancel', 'btnGhost', function () { endStudent('cancelled'); }, 'Cancel the consult'));
      root.appendChild(rl);
      return;
    }

    if (S.status === 'waiting') {
      var waitedFor = S.data && stampMs(S.data.at) ? consultAgo(now() - stampMs(S.data.at)) : '';
      root.appendChild(el('p', 'consultText', S.data && S.data.teacherLeft
        ? (S.data.teacherLeft === 'away' ? teacherName() + ' had to step away for a moment.' : teacherName() + '’s connection dropped.') + ' Stay here — they can join again.'
        : 'Keep working — ' + teacherName() + ' will appear here as soon as they join.' + (waitedFor ? ' (asked ' + waitedFor + ')' : '')));
      var note = S.notify && S.notify.pending ? 'Sending ' + teacherName() + ' an email…' : notifyWords(S.notify);
      if (note) root.appendChild(el('p', 'consultNote', note));
      if (micTrack()) root.appendChild(el('p', 'consultNote', '🎤 Your microphone is on, ready for the call.'));
      if (!micTrack()) {
        root.appendChild(el('p', 'consultNote', '🎤 Your microphone is off, so ' + teacherName() + ' will not hear you. Turn it on so you can talk to each other.'));
        var rm = el('div', 'consultRow');
        rm.appendChild(btn(S.micBusy ? '🎤 Turning on…' : '🎤 Turn on my microphone', 'btnPrimary consultMicOn', turnOnMic, 'Let ' + teacherName() + ' hear you'));
        root.appendChild(rm);
      }
      var waitedMs = S.data && stampMs(S.data.at) ? now() - stampMs(S.data.at) : 0;
      if (waitedMs >= LATER_NUDGE_MS) root.appendChild(el('p', 'consultNote', teacherName() + ' may not be on Study Buddy right now. You can leave your question and get a recorded answer back.'));
      var r2 = el('div', 'consultRow');
      r2.appendChild(btn('✍️ Leave a question instead', waitedMs >= LATER_NUDGE_MS ? 'btnPrimary' : 'btnGhost', startPick, 'Show where on the page and ask — ' + teacherName() + ' answers with a video'));
      r2.appendChild(btn('Cancel', 'btnGhost', function () { endStudent('cancelled'); }, 'Cancel the consult'));
      root.appendChild(r2);
      return;
    }

    if (S.status === 'live') {
      var cam = el('div', 'consultCam');
      var v = keepVideo || el('video', 'consultCamVideo');
      v.autoplay = true; v.setAttribute('playsinline', ''); v.playsInline = true;
      cam.appendChild(v);
      var hasVideo = !!(S.remote && S.remote.getVideoTracks && S.remote.getVideoTracks().length);
      if (!hasVideo) cam.appendChild(el('div', 'consultCamNone', S.pc && S.pc.connectionState === 'connected'
        ? teacherName() + '’s camera is off' : (S.connectedAt ? 'Waiting for ' + teacherName() + ' to come back…' : 'Connecting to ' + teacherName() + '…')));
      var sound = btn('🔊 Tap to hear ' + teacherName(), 'btnPrimary consultSound', function () { S.soundBlocked = false; playRemote(); renderSoundBtn(); });
      sound.hidden = !S.soundBlocked;
      cam.appendChild(sound);
      root.appendChild(cam);
      // Where the teacher's own hand on THIS screen is announced — "Mr Chung
      // zoomed in" — so a page that moved by itself is never a mystery.
      var navLine = el('p', 'consultNote consultNav');
      navLine.setAttribute('aria-live', 'polite');
      // The panel is rebuilt on every change of state, and a nav changes the
      // view the panel describes — so a note that is still fresh is drawn
      // again rather than lost to the very rebuild the nav caused.
      var fresh = S.navNoteAt && now() - S.navNoteAt < NAV_NOTE_MS;
      navLine.textContent = fresh ? (S.navNoteText || (teacherName() + ' moved your page')) : '';
      navLine.hidden = !fresh;
      root.appendChild(navLine);
      var state = S.pc ? S.pc.connectionState : '';
      if (state && state !== 'connected') {
        root.appendChild(el('p', 'consultNote', state === 'failed' && !S.connectedAt
          ? 'The video could not connect on this network. ' + teacherName() + ' can still see your page and write on it.'
          : S.connectedAt ? teacherName() + '’s connection dropped. Stay here — they can join again.'
          : 'Connecting…'));
      }
      var r3 = el('div', 'consultRow');
      if (micTrack()) r3.appendChild(btn(S.micOn ? '🎤 Mute me' : '🎤 Unmute me', 'btnGhost consultMute', toggleMic, S.micOn ? 'Mute your microphone' : 'Unmute your microphone'));
      else {
        root.appendChild(el('p', 'consultNote', '🎤 ' + teacherName() + ' cannot hear you — your microphone is off.'));
        r3.appendChild(btn(S.micBusy ? '🎤 Turning on…' : '🎤 Turn on my microphone', 'btnPrimary consultMicOn', turnOnMic, 'Let ' + teacherName() + ' hear you'));
      }
      r3.appendChild(btn('End', 'btnGhost consultEnd', function () { endStudent('ended'); }, 'End the consult'));
      root.appendChild(r3);
      if (S.remote && v.srcObject !== S.remote) playRemote();
      return;
    }

    // Ended or cancelled. The teacher's writing STAYS on the page until the
    // student clears it — it is guidance to work from, not a call artefact.
    var anyInk = Object.keys(S.strokes).length > 0;
    if (anyInk) root.appendChild(el('p', 'consultText', teacherName() + '’s writing stays on your page until you clear it. It is not part of your answer and it is never marked. You can also clear it later, with 🙋 Consult.'));
    var r4 = el('div', 'consultRow');
    if (anyInk) r4.appendChild(btn('Clear ' + teacherName() + '’s writing', 'btnGhost', function () { resetStudent(false); }));
    r4.appendChild(btn(anyInk ? 'Keep it' : 'Close', 'btnGhost', function () {
      if (anyInk) { S.panelClosed = true; root.hidden = true; } else resetStudent(false);
    }));
    root.appendChild(r4);
  }

  /* 'ended' and 'cancelled' are the panel's own buttons. 'left' is the pupil
     signing out: it must be called BEFORE the sign-out, while the write is
     still theirs to make, and it leaves nothing of the consult on the screen.
     It never waits longer than END_WAIT_MS on a dead connection. */
  var END_WAIT_MS = 3000;
  async function endStudent(status) {
    var back = status === 'left' ? dropCall() : null;
    var ref = S.ref, left = status === 'left', gen = S.gen;
    if (left) status = 'ended';
    stopMic();                 // from the press, however long the line takes to carry the rest
    if (back) {
      // A call still on its way out: signed out before it was taken back, it rang here with nobody in it.
      await Promise.race([back, new Promise(function (res) { setTimeout(res, END_WAIT_MS); })]);
      if (gen !== S.gen) return;
    }
    if (ref && (S.status === 'waiting' || S.status === 'live' || S.status === 'later')) {
      try {
        await Promise.race([
          ref.update({ status: status, endedBy: 'student', endedAt: now(), offer: null, answer: null, tc: [], sc: [] }),
          new Promise(function (res) { setTimeout(res, END_WAIT_MS); })
        ]);
      } catch (e) { /* the listener below still ends it locally */ }
      if (gen !== S.gen) return;   // finished by its own snapshot, and perhaps another begun
    }
    if (left) resetStudent(true);
    else finishStudent(status, 'student');
  }

  /* Signed out some other way (another tab, a class link): the account that
     could write "ended" has gone, so the teacher's side is told down the call
     itself, which is left up just long enough to carry it. */
  function sayBye() {
    var pc = S.pc, ch = S.channel;
    if (S.status !== 'live' || !pc || !ch || ch.readyState !== 'open') return;
    try { ch.send(JSON.stringify({ t: 'bye' })); } catch (e) { return; }
    S.pc = null; S.channel = null;
    try { ch.onmessage = pc.ontrack = pc.onicecandidate = pc.ondatachannel = pc.onconnectionstatechange = null; } catch (e) {}
    setTimeout(function () { try { pc.close(); } catch (e) {} }, 800);
  }

  /* The call is over: the connection, the microphone, the mirror and the
     listeners all come down. The ink is KEPT (see the ended panel). */
  function finishStudent(status, endedBy) {
    mineRemember(null);
    if (S.unsub) { try { S.unsub(); } catch (e) {} }
    if (S.inkUnsub) { try { S.inkUnsub(); } catch (e) {} }
    S.unsub = null; S.inkUnsub = null;
    stopHeartbeat();
    closePc();
    stopMic();
    stopMirror();
    S.status = status; S.endedBy = endedBy || '';
    S.handledRev = null;
    // The last stroke came down the call and its own record had not: what is on
    // the page is what is kept, and the panel's words have to know it is there.
    Object.keys(S.live).forEach(function (k) { if (!S.strokes[k]) S.strokes[k] = S.live[k]; });
    S.live = {};
    renderStudentInk();
    renderPanel(); syncButton();
    if (status === 'cancelled' && !Object.keys(S.strokes).length) resetStudent(false);
    else overWatch();
  }

  /* THE CARD THAT SAYS THE CALL IS OVER GOES BY ITSELF. It stood over the page, through
     a marking and on the shelf, until somebody pressed it. It goes when it has been read,
     when the paper is left, and when the pupil marks. His writing stays on the page, and
     "Clear" is then in the 🙋 Consult card. Time does not pass while nobody can see it. */
  var OVER_MS = 10000, OVER_TICK_MS = 500;
  function overWatch() {
    if (S.over) clearInterval(S.over.timer);
    var o = S.over = { left: Object.keys(S.strokes).length ? 2 * OVER_MS : OVER_MS, ws: onWorksheet() ? global.currentDocId : '', marks: marksNow() };
    o.timer = setInterval(function () {
      var up = S.over === o && !S.panelClosed && !S.asking && !calling() && (S.status === 'ended' || S.status === 'cancelled');
      if (up && global.document.hidden) return;
      o.left -= OVER_TICK_MS;
      if (up && o.left > 0 && marksNow() === o.marks && !(o.ws && !(onWorksheet() && global.currentDocId === o.ws))) return;
      clearInterval(o.timer);
      if (S.over === o) S.over = null;
      if (!up) return;
      if (Object.keys(S.strokes).length) { S.panelClosed = true; renderPanel(); } else resetStudent(true);
    }, OVER_TICK_MS);
  }
  // Changes when a marking begins, and when one has been.
  function marksNow() { var m = global.marking || {}; return m.running ? 'now' : String(m.runAt || ''); }

  function resetStudent(silent) {
    dropCall();
    S.gen++;
    mineRemember(null);
    stopPick();
    if (S.unsub) { try { S.unsub(); } catch (e) {} }
    if (S.inkUnsub) { try { S.inkUnsub(); } catch (e) {} }
    S.unsub = null; S.inkUnsub = null;
    stopHeartbeat(); closePc(); stopMic(); stopMirror();
    clearStudentInk();
    S.id = ''; S.ref = null; S.data = null; S.status = ''; S.endedBy = ''; S.asking = false;
    if (S.navNoteTimer) { clearTimeout(S.navNoteTimer); S.navNoteTimer = null; }
    S.seenNav = {}; S.seenNavOrder = []; S.tHeard = null;
    S.notify = null; S.minimized = false; S.waitMin = S.waitOpen = S.nudged = false; S.panelClosed = false; S.view = null; S.panelPos = null;
    renderPanel(); syncButton();
    if (!silent) { /* nothing more to say */ }
  }

  /* THE PAGE THAT WAS IN A CONSULT AND WAS OPENED AGAIN (an iPad does that by
     itself). Its goodbye very often never lands, and the call it left behind
     stayed `live`: the teacher sat in a room with nobody in it, and the pupil's
     next call rang behind it. The tab remembers its own call and ends it when it
     comes back. A second tab made from this one carries the memory too, so the
     other tabs are asked first whether the call is theirs. */
  var MINE_KEY = 'tutorConsultMine', MINE_ASK_MS = 500;
  function mineRemember(x) {
    try { if (x) global.sessionStorage.setItem(MINE_KEY, JSON.stringify(x)); else global.sessionStorage.removeItem(MINE_KEY); } catch (e) {}
  }
  var mineLine = null;
  function mineChannel() {
    if (mineLine || typeof global.BroadcastChannel !== 'function') return mineLine;
    try {
      mineLine = new global.BroadcastChannel('polymath.tutor.consult');
      mineLine.onmessage = function (e) {
        var m = e.data || {};
        if (m.ask && m.ask === S.id) mineLine.postMessage({ here: S.id });
        if (m.here && mineLine.waiting === m.here) mineLine.taken = true;
      };
    } catch (e) { mineLine = null; }
    return mineLine;
  }
  async function mineRecover(u) {
    var was = null, line = mineChannel();
    try { was = JSON.parse(global.sessionStorage.getItem(MINE_KEY) || 'null'); } catch (e) {}
    mineRemember(null);
    var ref = was && was.uid === u.uid && consultIdOk(was.id) && consultRef(was.id);
    if (!ref) return;
    if (line) {
      line.waiting = was.id; line.taken = false; line.postMessage({ ask: was.id });
      await new Promise(function (res) { setTimeout(res, MINE_ASK_MS); });
      if (line.taken) return;
    }
    if (S.id === was.id) return;
    var out = await guardedUpdate(ref, ['waiting', 'live', 'later'], { status: 'ended', endedBy: 'student', endedAt: now(), offer: null, answer: null, tc: [], sc: [] });
    if ((out === 'ok' || out === 'ended') && now() - was.at < WAIT_FRESH_MS && !S.id && !S.asking && user() && user().uid === u.uid) {
      toast('This page was opened again, so your call to ' + teacherName() + ' ended. Press 🙋 Consult to ask again.', 7000);
    }
  }

  /* The student's tab is going away: a consult nobody is in is not a pop-up
     the teacher should still be shown. Best effort — a write in `pagehide`
     may never land, and the heartbeat's silence covers that case. */
  function studentPageHide() {
    dropCall();
    if (S.ref && (S.status === 'waiting' || S.status === 'live' || S.status === 'later')) {
      try {
        var pr = S.ref.update({ status: 'ended', endedBy: 'student', endedAt: now(), offer: null, answer: null, tc: [], sc: [] });
        if (pr && pr.catch) pr.catch(function () {});
      } catch (e) {}
    }
  }

  /* ===================================================================
     STUDENT — leaving a question instead (v1.65.0)

     The teacher is not there, or is there and cannot take the call. The
     student shows WHERE on the page (a tap is the whole page, a drag is a
     box round the part), types or SAYS the question, and it goes up as
     status `question` with a picture of the page — their own ink on it and
     the box drawn in magenta — at `frames/question`. The teacher answers it
     later from Study Buddy or Ans Key (consult-answer.js) and the video
     comes back to the student (the reply watcher, R, below).

     - THE PICK NEVER WRITES ON THE PAGE. It is a capture-phase listener on
       the window that swallows the pointer before the overlay sees it, and
       the box is a div with `pointer-events: none` inside the page's own
       wrap. Nothing goes into `annotations`; nothing is saved or marked.
     - THE PANEL IS STILL NOT A MODAL. The page under it is exactly what the
       student is pointing at.
     - THE QUESTION IS TEXT AND IT IS CAPPED (`QUESTION_MAX`, 500), painted
       with textContent wherever it is shown.
     - THE EMAIL IS STILL `{ consultId }` AND NOTHING ELSE. The server reads
       the question off the document.
     =================================================================== */
  var QUESTION_MAX = 500;
  var Q_TAP_PX = 8;               // a press that moved less than this is a tap: the whole page
  var Q_SNAP_LONG = 1100;         // the picture of the page the teacher writes on
  var Q_VOICE_MAX_MS = 60000;     // one spoken question, not a lesson
  var Q_DOUBLE_TAP_MS = 400;
  var LATER_NUDGE_MS = 90 * 1000; // after this long waiting, the panel offers the question first
  var Q_BOX_COLOR = '#D81B60';

  /* Pure: a box from two points in a rect, as fractions 0..1, or null for a
     tap. Exported for the harness. */
  function qBoxFrom(x0, y0, x1, y1, w, h) {
    w = Number(w) || 0; h = Number(h) || 0;
    if (!(w > 0 && h > 0)) return null;
    if (Math.abs(x1 - x0) < Q_TAP_PX && Math.abs(y1 - y0) < Q_TAP_PX) return null;
    var c = function (v) { return Math.max(0, Math.min(1, v)); };
    var r = function (v) { return Math.round(v * 10000) / 10000; };
    var a = [c(Math.min(x0, x1) / w), c(Math.min(y0, y1) / h), c(Math.max(x0, x1) / w), c(Math.max(y0, y1) / h)].map(r);
    if (a[2] - a[0] < 0.01 || a[3] - a[1] < 0.01) return null;
    return a;
  }
  function qClean(text) {
    return String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n').trim().slice(0, QUESTION_MAX);
  }

  function pageOfWrap(wrap) {
    var list = Array.isArray(global.pages) ? global.pages : [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].wrap === wrap) return list[i];
    return null;
  }
  function startPick() {
    if (!S.id || !(S.status === 'waiting' || S.status === 'later')) return;
    if (!onWorksheet()) { toast('Open the worksheet your question is about first.'); return; }
    if (S.pick && S.pick.voice) voiceStopQ(true);
    S.pick = { page: 0, box: null, form: false, drag: null, text: (S.pick && S.pick.text) || '', voice: null, sending: false };
    S.minimized = false;
    bindPick();
    try { global.document.body.classList.add('consultPicking'); } catch (e) {}
    clearQBox();
    renderPanel();
  }
  function stopPick() {
    if (S.pick && S.pick.voice) voiceStopQ(true);
    S.pick = null;
    try { global.document.body.classList.remove('consultPicking'); } catch (e) {}
    clearQBox();
  }
  function rePick() {
    if (!S.pick) return;
    if (!onWorksheet()) { toast('Open the worksheet your question is about first.'); return; }
    // The button that stops it goes with the form. What was said is written down.
    if (S.pick.voice) voiceStopQ(false);
    S.pick.form = false; S.pick.page = 0; S.pick.box = null;
    try { global.document.body.classList.add('consultPicking'); } catch (e) {}
    clearQBox();
    renderPanel();
  }

  function pickTarget(e) {
    if (!S.pick || S.pick.form) return null;
    var t = e && e.target;
    if (!t || !t.closest) return null;
    if (t.closest('#consultPanel')) return null;
    var wrap = t.closest('.pageWrap');
    if (!wrap) return null;
    return wrap;
  }
  function pickDown(e) {
    var wrap = pickTarget(e);
    if (!wrap) return;
    if (e.button > 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var r = wrap.getBoundingClientRect();
    S.pick.drag = { wrap: wrap, r: r, x0: e.clientX - r.left, y0: e.clientY - r.top, x1: e.clientX - r.left, y1: e.clientY - r.top, id: e.pointerId };
    try { if (wrap.setPointerCapture) wrap.setPointerCapture(e.pointerId); } catch (er) {}
    drawQBox(wrap, null, S.pick.drag);
  }
  function pickMove(e) {
    var d = S.pick && S.pick.drag;
    if (!d) { if (pickTarget(e)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    e.preventDefault(); e.stopImmediatePropagation();
    d.x1 = e.clientX - d.r.left; d.y1 = e.clientY - d.r.top;
    drawQBox(d.wrap, null, d);
  }
  function pickUp(e) {
    var d = S.pick && S.pick.drag;
    if (!d) { if (pickTarget(e)) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    e.preventDefault(); e.stopImmediatePropagation();
    S.pick.drag = null;
    if (e.type === 'pointercancel') { clearQBox(); return; }
    d.x1 = e.clientX - d.r.left; d.y1 = e.clientY - d.r.top;
    var p = pageOfWrap(d.wrap);
    if (!p) { clearQBox(); return; }
    var box = qBoxFrom(d.x0, d.y0, d.x1, d.y1, d.r.width, d.r.height);
    S.pick.page = p.num; S.pick.box = box; S.pick.form = true;
    // The paper it is about, kept NOW: the form stays up while the pupil goes
    // home or opens another paper, and the question went out about that one.
    S.pick.ws = global.currentDocId || ''; S.pick.name = cleanText(global.docName || '', TITLE_MAX);
    S.pick.img = questionImage(p, box);
    try { global.document.body.classList.remove('consultPicking'); } catch (er) {}
    drawQBox(d.wrap, box, null);
    renderPanel();
    setTimeout(function () {
      var ta = S.panel && S.panel.querySelector('textarea.consultQText');
      if (ta) { try { ta.focus(); } catch (er) {} }
    }, 0);
  }
  // A touch screen's own touch events reach the navigation and the undo
  // gestures even when the pointer event was swallowed; they are swallowed too.
  function pickTouch(e) {
    if (!S.pick || S.pick.form) return;
    var t = e.target;
    if (!t || !t.closest || t.closest('#consultPanel') || !t.closest('.pageWrap')) return;
    if (e.cancelable) e.preventDefault();
    e.stopImmediatePropagation();
  }
  function bindPick() {
    if (S.pickBound) return;
    S.pickBound = true;
    global.addEventListener('pointerdown', pickDown, true);
    global.addEventListener('pointermove', pickMove, true);
    global.addEventListener('pointerup', pickUp, true);
    global.addEventListener('pointercancel', pickUp, true);
    global.addEventListener('touchstart', pickTouch, { capture: true, passive: false });
    global.addEventListener('touchmove', pickTouch, { capture: true, passive: false });
  }

  function clearQBox() {
    try {
      var old = global.document.querySelectorAll('.consultQBox');
      for (var i = 0; i < old.length; i++) if (old[i].parentNode) old[i].parentNode.removeChild(old[i]);
    } catch (e) {}
  }
  function drawQBox(wrap, box, drag) {
    clearQBox();
    if (!wrap) return;
    var n = el('div', 'consultQBox');
    n.setAttribute('aria-hidden', 'true');
    var l, t, w, h;
    if (drag) {
      var x0 = Math.min(drag.x0, drag.x1), y0 = Math.min(drag.y0, drag.y1);
      l = x0 / drag.r.width; t = y0 / drag.r.height;
      w = Math.abs(drag.x1 - drag.x0) / drag.r.width; h = Math.abs(drag.y1 - drag.y0) / drag.r.height;
    } else if (box) {
      l = box[0]; t = box[1]; w = box[2] - box[0]; h = box[3] - box[1];
    } else {
      n.classList.add('consultQBoxPage');
      l = 0; t = 0; w = 1; h = 1;
    }
    n.style.left = (l * 100) + '%'; n.style.top = (t * 100) + '%';
    n.style.width = (w * 100) + '%'; n.style.height = (h * 100) + '%';
    wrap.appendChild(n);
  }

  /* The picture the teacher answers on: the page as the student sees it,
     their own ink on it, and the box in magenta. */
  function questionImage(p, box) {
    if (!p || !global.document) return '';
    try { if (typeof global.syncActiveTextEditValue === 'function') global.syncActiveTextEditValue(); } catch (e) {}
    try { if (!(p.canvas && p.canvas.width) && typeof global.ensurePageRaster === 'function') global.ensurePageRaster(p); } catch (e) {}
    var size = mirrorSize(p.baseW, p.baseH, Q_SNAP_LONG);
    var c = global.document.createElement('canvas');
    c.width = size.w; c.height = size.h;
    var ctx = c.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, c.width, c.height);
    try { if (p.canvas && p.canvas.width && p.canvas.height) ctx.drawImage(p.canvas, 0, 0, c.width, c.height); } catch (e) {}
    try {
      if (typeof global.drawAnnsOnCtx === 'function' && p.baseW && p.baseH) {
        global.drawAnnsOnCtx(ctx, c.width / p.baseW, c.height / p.baseH, global.annotations || [], p.num);
      }
    } catch (e) {}
    if (box) {
      var x0 = box[0] * c.width, y0 = box[1] * c.height, x1 = box[2] * c.width, y1 = box[3] * c.height;
      ctx.fillStyle = 'rgba(26,26,26,0.08)';
      ctx.fillRect(0, 0, c.width, y0);
      ctx.fillRect(0, y1, c.width, c.height - y1);
      ctx.fillRect(0, y0, x0, y1 - y0);
      ctx.fillRect(x1, y0, c.width - x1, y1 - y0);
      ctx.strokeStyle = Q_BOX_COLOR;
      ctx.lineWidth = Math.max(4, c.width / 220);
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    }
    var url = '';
    try {
      url = c.toDataURL('image/jpeg', 0.82);
      if (url.length > SNAP_MAX_CHARS) url = c.toDataURL('image/jpeg', 0.55);
      if (url.length > SNAP_MAX_CHARS) url = c.toDataURL('image/jpeg', 0.35);
    } catch (e) { url = ''; }
    return url.length > SNAP_MAX_CHARS ? '' : url;
  }

  async function sendQuestion() {
    var q = S.pick;
    if (!q || q.sending || !S.ref) return;
    var text = qClean(q.text);
    if (!text) { toast('Type or say your question first.'); return; }
    if (!q.page) { toast('Show where on the page first.'); rePick(); return; }
    // Still on that paper: a new picture, with what they wrote since.
    var p = q.ws === (global.currentDocId || '') ? pageByNum(q.page) : null;
    q.sending = true; renderPanel();
    var ref = S.ref, id = S.id, gen = S.gen;
    try {
      var img = (p && questionImage(p, q.box)) || q.img;
      if (img) await ref.collection('frames').doc('question').set({ img: img, at: now() });
      // The consult is re-pointed at the worksheet the question is on: the
      // student may have moved to another paper since they first asked, and
      // the teacher's card, the email and the answer all name THIS one.
      var wsId = cleanText(q.ws || '', 80);
      var wsName = q.name || cleanText(S.data && S.data.worksheetName, TITLE_MAX);
      var question = { text: text, page: q.page, ws: wsId, box: q.box || null, at: now() };
      // Only a call still ringing (`waiting`) or one the teacher asked to
      // wait (`later`) becomes a question. A teacher who joined while the
      // student was typing has the call open, and writing `question` over it
      // would cut them off; a consult that ended is not reopened.
      var outcome = await guardedUpdate(ref, ['waiting', 'later'], {
        status: 'question', question: question, seen: serverStamp(),
        worksheetId: wsId, worksheetName: wsName,
        offer: null, answer: null, tc: [], sc: []
      });
      if (gen !== S.gen) return;
      if (outcome !== 'ok') {
        if (S.pick) S.pick.sending = false;
        if (outcome === 'live') {
          stopPick(); renderPanel();
          toast(teacherName() + ' has just joined — ask your question on the call.', 6500);
          return;
        }
        if (outcome === 'question' || outcome === 'answered') {
          stopPick(); resetStudent(true);
          toast('Your question is already with ' + teacherName() + '.', 5000);
          return;
        }
        if (outcome === 'failed') {
          renderPanel();
          toast('Your question could not be sent just now — try again.', 6500);
          return;
        }
        stopPick(); resetStudent(true);
        toast('This consult has ended, so the question was not sent. Press 🙋 Consult to ask again.', 7000);
        return;
      }
      usage('consultQuestion', cleanText(wsName, 80));
      stopPick();
      resetStudent(true);
      toast('Sent. ' + teacherName() + ' will record you an answer — it comes back here.', 6500);
      notifyTeacher(id).catch(function () {});
    } catch (e) {
      console.warn('consult: the question could not be sent', e);
      if (S.pick) { S.pick.sending = false; renderPanel(); }
      toast('Your question could not be sent: ' + ((e && e.message) || e), 7000);
    }
  }

  /* ---------------- Saying the question ---------------- */
  function voiceCanQ() {
    return !!(global.navigator && global.navigator.mediaDevices && global.navigator.mediaDevices.getUserMedia &&
      typeof global.MediaRecorder === 'function' && typeof global.transcribeAudio === 'function');
  }
  async function voiceStartQ() {
    var pick = S.pick;
    if (!pick || pick.voice || pick.sending) return;
    if (!takeSound('question')) return;
    // From the press, not from the answer to it: a second tap opened a second
    // microphone, and nothing on the screen could turn the first one off.
    var v = pick.voice = { starting: true };
    renderPanel();
    var stream;
    try { stream = await global.navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) {
      if (S.pick !== pick || pick.voice !== v) return;
      pick.voice = null; renderPanel();
      toast('The microphone is not allowed — you can type your question instead.'); return;
    }
    // Cancelled, sent, joined by the teacher or signed out while it was being allowed.
    if (S.pick !== pick || pick.voice !== v) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
    var mime = '';
    ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].some(function (m) {
      try { if (global.MediaRecorder.isTypeSupported && global.MediaRecorder.isTypeSupported(m)) { mime = m; return true; } } catch (e) {}
      return false;
    });
    var rec;
    try { rec = mime ? new global.MediaRecorder(stream, { mimeType: mime }) : new global.MediaRecorder(stream); }
    catch (e) { stream.getTracks().forEach(function (t) { t.stop(); }); pick.voice = null; renderPanel(); toast('This browser cannot record — type your question instead.'); return; }
    v = pick.voice = { rec: rec, stream: stream, chunks: [], mime: (rec.mimeType || mime || 'audio/webm'), cancelled: false, timer: null, busy: false, onAt: now() };
    rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) v.chunks.push(ev.data); };
    rec.onstop = function () { voiceDoneQ(v); };
    v.timer = setTimeout(function () { voiceStopQ(false); }, Q_VOICE_MAX_MS);
    try { rec.start(); } catch (e) { voiceStopQ(true); return; }
    renderPanel();
  }
  function voiceStopQ(cancel) {
    var v = S.pick && S.pick.voice;
    if (!v) return;
    if (v.starting) { S.pick.voice = null; renderPanel(); return; }      // `voiceStartQ` lets go of it when it comes
    if (cancel) v.cancelled = true;
    if (v.timer) { clearTimeout(v.timer); v.timer = null; }
    try { if (v.rec && v.rec.state !== 'inactive') v.rec.stop(); else voiceDoneQ(v); } catch (e) { voiceDoneQ(v); }
  }
  function blobB64(blob) {
    return new Promise(function (res, rej) {
      var fr = new global.FileReader();
      fr.onload = function () { var s = String(fr.result || ''); res(s.slice(s.indexOf(',') + 1)); };
      fr.onerror = function () { rej(fr.error || new Error('could not read the recording')); };
      fr.readAsDataURL(blob);
    });
  }
  async function voiceDoneQ(v) {
    if (v.done) return;
    v.done = true;
    try { v.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
    var pick = S.pick;
    if (v.cancelled || !pick || pick.voice !== v) { if (pick && pick.voice === v) pick.voice = null; renderPanel(); return; }
    var blob = new global.Blob(v.chunks, { type: v.mime });
    if (!blob.size) { pick.voice = null; renderPanel(); toast('Did not catch any speech — tap 🎤 and try again.'); return; }
    v.busy = true; renderPanel();
    try {
      var b64 = await blobB64(blob);
      var hint = 'The speaker is a Singapore primary or lower-secondary student, in Singapore English, asking their teacher a ' +
        'question about a worksheet. Keep units and scientific or mathematical terms exactly as they say them. Write down what ' +
        'they said and nothing else — do not answer it.';
      var said = await global.transcribeAudio(b64, v.mime, hint);
      if (S.pick !== pick) return;
      said = qClean(said);
      if (said) { pick.text = qClean((pick.text ? pick.text + ' ' : '') + said); pick.said = (pick.said || 0) + 1; }
      else toast('Did not catch any speech — tap 🎤 and try again.');
    } catch (e) {
      toast('Could not turn that into words: ' + ((e && e.message) || e), 6000);
    } finally {
      if (pick.voice === v) pick.voice = null;
      renderPanel();
    }
  }

  // The call still rings while the question is written, and its microphone is on: the card says so.
  function callListens() { return S.status === 'waiting' && !!micTrack(); }
  /* Everything the question form is drawn from except the words in it, or ''
     when it is not up. */
  function pickFormKey() {
    var q = S.pick;
    if (!q || !q.form || S.asking) return '';
    return JSON.stringify([S.id, q.page, q.box || null, !!q.sending, q.voice ? (q.voice.starting ? 'starting' : q.voice.busy ? 'writing' : 'on') : '', q.said || 0]);
  }

  /* The pick and the form, drawn inside the student's panel. */
  function renderPickPanel(root) {
    var q = S.pick;
    var on = el('p', 'consultNote consultQOn', '🎤 Your microphone is on, ready for the call.');
    on.hidden = !callListens();
    root.appendChild(on);
    if (!q.form) {
      root.appendChild(el('p', 'consultText', 'Tap the page your question is about — or drag a box round the part you need help with.'));
      var r = el('div', 'consultRow');
      r.appendChild(btn('Back', 'btnGhost', function () { stopPick(); renderPanel(); }));
      root.appendChild(r);
      return;
    }
    var of = q.name ? ' of “' + q.name + '”' : '';
    root.appendChild(el('p', 'consultNote', q.box ? '📍 Page ' + q.page + of + ' — the part in the pink box.' : '📍 The whole of page ' + q.page + of + '.'));
    var ta = global.document.createElement('textarea');
    ta.className = 'consultQText';
    ta.rows = 4;
    ta.maxLength = QUESTION_MAX;
    ta.placeholder = 'What would you like to ask ' + teacherName() + '?';
    ta.value = q.text || '';
    ta.disabled = !!q.sending || !!(q.voice && q.voice.busy);
    ta.addEventListener('input', function () { q.text = ta.value.slice(0, QUESTION_MAX); });
    // Typing here must never reach the worksheet's one-letter shortcuts.
    ta.addEventListener('keydown', function (e) { e.stopPropagation(); });
    root.appendChild(ta);
    var r2 = el('div', 'consultRow');
    if (voiceCanQ()) {
      var v = q.voice;
      var label = v ? (v.starting ? '🎤 Turning on…' : v.busy ? 'Writing it down…' : '⏹ Done speaking') : '🎤 Say it';
      var mb = btn(label, v && !v.busy && !v.starting ? 'btnPrimary consultQMic recording' : 'btnGhost consultQMic', function () {
        var on = S.pick && S.pick.voice;
        if (!on) voiceStartQ();
        else if (!on.starting && now() - on.onAt > Q_DOUBLE_TAP_MS) voiceStopQ(false);      // not the second tap of the one that began it
      }, v ? 'Stop and write down what you said' : 'Say your question instead of typing it');
      mb.disabled = !!(v && (v.busy || v.starting)) || !!q.sending;
      r2.appendChild(mb);
    }
    r2.appendChild(btn('Change the spot', 'btnGhost', rePick));
    root.appendChild(r2);
    var r3 = el('div', 'consultRow');
    var send = btn(q.sending ? 'Sending…' : 'Send to ' + teacherName(), 'btnPrimary consultQSend', sendQuestion, 'Send your question');
    send.disabled = !!q.sending || !!(q.voice);
    r3.appendChild(send);
    r3.appendChild(btn('Cancel', 'btnGhost', function () { stopPick(); renderPanel(); }));
    root.appendChild(r3);
  }

  /* ===================================================================
     STUDENT — the answer coming back (the reply watcher)

     A question the teacher has answered arrives here as status `answered`
     with `reply` (a Storage URL checked to be Firebase Storage's, a note).
     A small card says so, NOT a modal; ▶ Watch plays it in a window of its
     own. "Done" marks it seen, so it is shown once.
     =================================================================== */
  var R = { uid: '', unsub: null, items: [], hidden: {}, root: null, playing: null };

  function replyWatchStart(u) {
    replyWatchStop();
    var d = db();
    if (!u || !d) return;
    R.uid = u.uid;
    var uid = u.uid;
    try {
      R.unsub = d.collection(COLLECTION).where('studentUid', '==', uid).where('status', '==', 'answered')
        .onSnapshot(function (qs) {
          if (R.uid !== uid) return;
          var list = [];
          (qs.docs || []).forEach(function (doc) {
            var x = doc.data() || {};
            if (x.replySeen || !consultIdOk(doc.id)) return;
            var CA = global.ConsultAnswer && global.ConsultAnswer.pure;
            var reply = CA ? CA.cleanReply(x.reply) : null;
            if (!reply) return;
            var question = CA ? CA.cleanQuestion(x.question) : null;
            list.push({ id: doc.id, reply: reply, question: question, ws: cleanText(x.worksheetName, 120), at: stampMs(x.answeredAt), who: cleanText(x.studentName, NAME_MAX) });
          });
          list.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
          R.items = list;
          renderReplies();
        }, function (err) { console.warn('consult: reply listener', err); });
    } catch (e) { console.warn('consult: reply listener', e); }
  }
  function replyWatchStop() {
    if (R.unsub) { try { R.unsub(); } catch (e) {} }
    R.unsub = null; R.uid = ''; R.items = []; R.hidden = {};
    closeReplyPlayer();
    renderReplies();
  }
  /* TWO CHILDREN ON ONE SIGN-IN. An answer is for the child who asked: shown to the
     other one it was "your question", and their Done put it away for good. True when
     `name` is another child's; a name nobody here has (one of before, or renamed) is
     shown to all of them. */
  function forAnother(name) {
    var kids = global.myStudents, st = null;
    if (!name || !Array.isArray(kids) || kids.length < 2 || admin()) return false;
    try { st = typeof global.activeStudent === 'function' ? global.activeStudent() : null; } catch (e) { st = null; }
    if (!st || cleanText(st.name, NAME_MAX) === name) return false;
    return kids.some(function (k) { return k && cleanText(k.name, NAME_MAX) === name; });
  }
  function myReplies() { return R.items.filter(function (x) { return !forAnother(x.who); }); }
  // Another child has the iPad now, or the names have just been read.
  function kidChanged() {
    if (R.playing && forAnother(R.playing.who)) closeReplyPlayer();
    if (R.items.length || R.root) renderReplies();
  }
  /* The worksheet a question was about. The one already open is not opened again:
     that closed it first, and ended a live lesson on it. */
  function openAsked(ws, page) {
    if (ws && ws === global.currentDocId && onWorksheet()) {
      var p = pageByNum(page || 1);
      try { if (p && p.wrap) p.wrap.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {}
      toast('It is the worksheet you have open' + (page > 1 ? ', page ' + page : '') + '.', 3500);
      return;
    }
    try { global.openWorksheet(ws); } catch (e) {}
  }
  function renderReplies() {
    if (!global.document || !global.document.body) return;
    syncLogButton();
    var show = myReplies().filter(function (x) { return !R.hidden[x.id]; });
    /* ONE CARD, AND HOW MANY MORE. Three of them stood over most of the worksheet,
       and in a call with the teacher too, where they fold to a single line. */
    if (show.length < 2 && !inCall()) R.all = false;
    R.inCall = inCall();
    if (!show.length) {
      if (R.root && R.root.parentNode) R.root.parentNode.removeChild(R.root);
      R.root = null;
      repliesRoom();
      return;
    }
    // It does not come up under a pen: what the child wrote next landed on the card (`handBusy`).
    clearTimeout(R.wait);
    var busy = !R.root && onWorksheet() && typeof global.handBusy === 'function' ? global.handBusy() : 0;
    if (busy) { R.wait = setTimeout(renderReplies, busy); return; }
    if (!R.root || !R.root.isConnected) {
      R.root = el('div', 'consultReplies');
      R.root.setAttribute('role', 'region');
      R.root.setAttribute('aria-label', 'Answers from ' + teacherName());
      global.document.body.appendChild(R.root);
    }
    while (R.root.firstChild) R.root.removeChild(R.root.firstChild);
    var most = R.all ? show.length : R.inCall ? 0 : 1;
    show.slice(0, most).forEach(function (x) {
      var card = el('div', 'consultReply');
      card.appendChild(el('div', 'consultReplyTitle', '🎬 ' + teacherName() + ' answered your question'));
      if (x.question && x.question.text) card.appendChild(el('div', 'consultReplyQ', '“' + x.question.text + '”'));
      var where = [x.ws, x.question && x.question.page ? 'page ' + x.question.page : ''].filter(Boolean).join(' · ');
      if (where) card.appendChild(el('div', 'consultNote', where));
      var row = el('div', 'consultRow');
      row.appendChild(btn('▶ Watch', 'btnPrimary', function () { playReply(x); }));
      if (x.question && x.question.ws && typeof global.openWorksheet === 'function') {
        row.appendChild(btn('Open the worksheet', 'btnGhost', function () {
          openAsked(x.question.ws, x.question.page);
        }));
      }
      row.appendChild(btn('Done', 'btnGhost', function () { replyDone(x); }, 'I have watched it'));
      row.appendChild(btn('Later', 'btnGhost', function () { R.hidden[x.id] = true; renderReplies(); }, 'Hide it for now — it stays in 🎬 My answers'));
      card.appendChild(row);
      R.root.appendChild(card);
    });
    if (show.length > most) {
      R.root.appendChild(btn(most ? '+' + (show.length - most) + ' more' : '🎬 ' + show.length + (show.length === 1 ? ' answer' : ' answers') + ' to watch',
        'btnGhost consultAlertAll', function () { R.all = true; renderReplies(); }, 'Show the answers you have not watched'));
    }
    placeAll();
    repliesRoom();
  }
  /* The home screen and the mistake book scroll on by the height of the card, or the last
     paper's button lay under it with no way to bring it out. */
  function repliesRoom() {
    var root = global.document.documentElement, high = R.root && R.root.isConnected ? R.root.offsetHeight : 0;
    if (!root || !root.style || !root.style.setProperty) return;
    if (high) root.style.setProperty('--replies-room', (high + 36) + 'px');
    else root.style.removeProperty('--replies-room');
    if (high && !R.sized && global.addEventListener) { R.sized = true; global.addEventListener('resize', function () { repliesRoom(); }); }
  }
  function inCall() { return S.status === 'waiting' || S.status === 'live'; }
  function closeReplyPlayer() {
    var p = R.playing;
    R.playing = null;
    if (p && p.root) {
      try { var m = p.root.querySelector('video,audio'); if (m) { m.pause(); m.removeAttribute('src'); } } catch (e) {}
      if (p.root.parentNode) p.root.parentNode.removeChild(p.root);
    }
  }
  function playReply(x) {
    closeReplyPlayer();
    var rep = x.reply;
    var CA = global.ConsultAnswer && global.ConsultAnswer.pure;
    if (!rep || !CA || !CA.replyUrlOk(rep.url)) { toast('That answer cannot be played.'); return; }
    if (!takeSound('answer')) return;           // the tutor would hear it, and answer it
    var root = el('div', 'consultReplyPlayer');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Answer from ' + teacherName());
    var head = el('div', 'consultHead');
    head.appendChild(el('span', 'consultIcon', '🎬'));
    head.appendChild(el('div', 'consultTitle', teacherName() + '’s answer'));
    head.appendChild(btn('✕', 'btnGhost consultMinBtn', closeReplyPlayer, 'Close'));
    root.appendChild(head);
    var isAudio = /^audio\//i.test(rep.mime || '');
    var media = global.document.createElement(isAudio ? 'audio' : 'video');
    media.className = 'consultReplyMedia';
    media.controls = true;
    media.setAttribute('playsinline', ''); media.playsInline = true;
    media.preload = 'auto';
    media.src = rep.url;
    // Heard to the end, or as good as: "Done" is on the card behind this window, and hardly
    // anybody went back for it, so he read "Not watched yet" and it was announced again.
    media.addEventListener('ended', function () { replySeen(x); });
    media.addEventListener('timeupdate', function () { if (rep.ms > 0 && media.currentTime * 1000 >= rep.ms * 0.9) replySeen(x); });
    root.appendChild(media);
    if (x.question && x.question.text) root.appendChild(el('p', 'consultReplyQ', 'You asked: “' + x.question.text + '”'));
    if (rep.note) root.appendChild(el('p', 'consultText', rep.note));
    root.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') closeReplyPlayer(); });
    global.document.body.appendChild(root);
    R.playing = { id: x.id, root: root, who: x.who };
    try { var pr = media.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
  }
  function replyDone(x) {
    R.hidden[x.id] = true;
    renderReplies();
    if (R.playing && R.playing.id === x.id) closeReplyPlayer();
    return replySeen(x);
  }
  // Once for each answer. The card goes with the write; the player stays, to be heard again.
  async function replySeen(x) {
    var d = db();
    if (x.seen || !d || !consultIdOk(x.id)) return;
    // Answered again while the first was playing: the new one has not been seen by anybody.
    var now1 = R.items.find(function (r) { return r.id === x.id; });
    if (now1 && now1.reply.url !== x.reply.url) return;
    x.seen = true;
    try { await d.collection(COLLECTION).doc(x.id).update({ replySeen: now() }); } catch (e) { console.warn('consult: could not mark the answer seen', e); }
    usage('consultReply', x.ws);
  }


  /* ===================================================================
     TEACHER — the consult room
     =================================================================== */
  var T = {
    id: '', ref: null, unsub: null, inkUnsub: null, frameUnsub: null, data: null,
    pc: null, rev: 0, buf: [], docReady: false, seenSc: {}, channel: null,
    local: null, micOn: true, camOn: true, remote: null,
    view: null, strokes: {}, order: [], drawing: null, lastSend: 0, lastLaser: 0,
    color: INK_COLORS[0].c, width: INK_WIDTHS[1].w, mode: 'pen',
    heartbeat: null, root: null, snap: null, gen: 0, ending: false, gone: false
  };

  async function openRoom(id, endLast) {
    if (!admin()) { toast('Only the teacher can join a consult.'); return false; }
    if (!consultIdOk(id)) { toast('That consult link is not right.'); return false; }
    if (T.id === id && T.root) { T.root.hidden = false; return true; }
    var d = db();
    if (!d) { toast('Study Buddy is still connecting. Try the link again in a moment.'); return false; }
    // The call that is open now is left only once the other one is known to be
    // there to join.
    var seq = T.openSeq = (T.openSeq || 0) + 1;
    var ref = d.collection(COLLECTION).doc(id);
    var snap;
    try { snap = await ref.get(); } catch (e) { toast('Could not open the consult: ' + ((e && e.message) || e), 7000); return false; }
    if (seq !== T.openSeq || !admin()) return false;
    if (!snap.exists) { toast('That consult is no longer there.', 6000); return false; }
    var data = snap.data() || {};
    if (data.status === 'ended' || data.status === 'cancelled') {
      toast(cleanText(data.studentName, NAME_MAX) + (data.status === 'cancelled' ? ' cancelled this consult.' : '’s consult has already ended.'), 7000);
      return false;
    }
    // A consult the student turned into a QUESTION is answered from the
    // recorder, never joined: negotiating here writes `live` and an offer
    // straight over the question they left, and their page with it. The
    // email's link, an old pop-up and Ans Key's card all land here, so this
    // is the one place the two kinds part. A consult the teacher asked to
    // wait (`later`) may still be joined live — "not now" became "now".
    if (data.status === 'question' || data.status === 'answered') {
      if (T.id) { toast(roomGoneText(data.status, data), 7000); return false; }
      var api = answerApi();
      if (api) { api.open(id); return false; }
      toast(data.status === 'answered'
        ? 'That question has already been answered.'
        : (cleanText(data.studentName, NAME_MAX) || 'The student') + ' left a question instead. Reload Study Buddy to answer it.', 7000);
      return false;
    }
    // A talk with one pupil is never part of a recording: a video solution
    // still being recorded is stopped and saved, before the camera is asked for.
    // An answer nobody has sent yet asks its own question first.
    var CA = global.ConsultAnswer;
    if (CA && typeof CA.isOpen === 'function' && CA.isOpen() && !CA.close()) return false;
    if (typeof global.lessonInterrupt === 'function') {
      await global.lessonInterrupt('The recording was stopped and saved, so your talk with ' + (cleanText(data.studentName, NAME_MAX) || 'the student') + ' is not in it.');
      if (seq !== T.openSeq || !admin()) return false;
    }
    takeSound('call');         // his own video or lesson, still playing under the room
    // The same pupil asking again has a new page: the old call is over.
    if (T.id) leaveRoom(endLast === true || samePupil(data, T.data));
    var gen = ++T.gen;
    T.id = id; T.ref = ref; T.data = data; T.view = cleanView(data.view);
    T.strokes = {}; T.order = []; T.ending = false; T.gone = false;
    T.opening = true; T.docReady = false;
    hear(id, data, true);
    // The FIRST offer of a room may be made over `later` (the teacher pressed
    // "Not now" and then changed their mind) or `live` (this teacher's own
    // other screen); every later offer is only ever a reconnect.
    T.firstOffer = true;
    buildRoom();
    renderRoom();
    renderAlerts();
    await openLocalMedia(gen);
    if (gen !== T.gen) return false;
    renderSelf();
    watchRoom();
    await negotiate();
    // The offer may have found the consult turned into a question, or the
    // teacher may have opened another one while it was being written.
    if (gen !== T.gen || T.id !== id) return false;
    T.heartbeat = setInterval(function () {
      if (T.ref) T.ref.update({ tseen: serverStamp() }).catch(function () {});
      renderRoomStatus();
    }, HEARTBEAT_MS);
    return true;
  }

  async function openLocalMedia(gen) {
    stopLocal();
    var md = global.navigator && global.navigator.mediaDevices, got = null;
    if (!md || !md.getUserMedia) return;
    try {
      got = await md.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
    } catch (e) {
      if (gen !== T.gen) return;
      try { got = await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false }); }
      catch (e2) { got = null; }
    }
    // End was pressed, or another room opened, while the camera was coming up:
    // nobody holds this one, so it is turned off here or never.
    if (gen !== T.gen) { if (got) got.getTracks().forEach(function (t) { t.stop(); }); return; }
    T.local = got;
    T.micOn = true; T.camOn = !!(T.local && T.local.getVideoTracks().length);
  }
  function stopLocal() {
    if (T.local) { try { T.local.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
    T.local = null;
  }

  async function negotiate() {
    // One at a time for EACH room: a write stuck on a dead line in the last one
    // must not leave the next pupil without a call.
    var gen = T.gen;
    if (T.negotiating === gen) return;
    T.negotiating = gen;
    try {
      // Two of the teacher's screens pressed Join together and the other was
      // first: the number is asked for again, and the last press has the call.
      for (var i = 0; i < 3 && await negotiateOnce(i < 2) && T.gen === gen; i++);
    } finally { if (T.negotiating === gen) T.negotiating = 0; }
  }

  async function negotiateOnce(mayRetry) {
    var Peer = RTC(), ref = T.ref;
    closeTeacherPc();
    T.opening = false;
    if (!Peer || !T.ref) { renderRoom(); return; }
    var rev = Math.max(Number(T.data && T.data.rev) || 0, T.rev) + 1;
    T.rev = rev; T.buf = []; T.docReady = false; T.seenSc = {};
    var pc;
    try { pc = new Peer({ iceServers: ice() }); } catch (e) { renderRoom(); return; }
    T.pc = pc;
    var audio = T.local ? T.local.getAudioTracks()[0] : null;
    var video = T.local ? T.local.getVideoTracks()[0] : null;
    try {
      pc.addTransceiver(audio || 'audio', audio ? { direction: 'sendrecv', streams: [T.local] } : { direction: 'recvonly' });
      pc.addTransceiver(video || 'video', video ? { direction: 'sendrecv', streams: [T.local] } : { direction: 'recvonly' });
    } catch (e) {
      // An older engine with no transceivers: send what there is and ask
      // for the rest by offer options.
      if (T.local) T.local.getTracks().forEach(function (t) { pc.addTrack(t, T.local); });
    }
    var ch = pc.createDataChannel('ink', { ordered: true });
    bindTeacherChannel(ch);
    pc.onicecandidate = function (ev) {
      if (T.pc !== pc || !ev.candidate) return;
      var s = packCandidate(ev.candidate, rev);
      if (!s) return;
      if (T.docReady) T.ref.update({ tc: arrayUnion([s]) }).catch(function () {});
      else T.buf.push(s);
    };
    pc.ontrack = function (ev) {
      if (T.pc !== pc) return;
      var stream = (ev.streams && ev.streams[0]) || null;
      if (!stream) {
        stream = T.remote || new global.MediaStream();
        try { stream.addTrack(ev.track); } catch (e) {}
      }
      T.remote = stream;
      attachRemote();
    };
    pc.onconnectionstatechange = function () {
      if (T.pc !== pc) return;
      renderRoomStatus();
      renderStageSource();
    };
    try {
      var offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (T.pc !== pc) return;
      var buf = T.buf.slice(); T.buf = [];
      // As it is sent: the browser goes on adding to its own copy.
      var sent = sdpOf(pc.localDescription || offer);
      var allowed = T.firstOffer ? ['waiting', 'later', 'live'] : ['waiting', 'live'];
      var outcome = await guardedUpdate(T.ref, allowed, {
        status: 'live', teacherUid: (user() && user().uid) || '', teacherName: teacherName(),
        offer: sent, rev: rev, tc: buf, answer: null, arev: null, sc: [],
        joinedAt: now(), tseen: serverStamp(), teacherLeft: false
      }, rev - 1);
      if (T.pc !== pc) {
        // Left before the offer landed: a call with nobody in it goes back to ringing.
        if (outcome === 'ok') guardedUpdate(ref, ['live'], { status: 'waiting', teacherLeft: 'away', offer: null, answer: null, tc: [], sc: [] }, rev);
        return;
      }
      if (outcome === 'failed') {
        // Nothing was written; the room stays, and End still works.
        toast('Could not start the call just now — try joining again.', 7000);
        renderRoomStatus();
        return;
      }
      if (outcome === 'moved' && T.firstOffer && mayRetry) { T.data = Object.assign({}, T.data, { rev: rev }); return true; }
      if (outcome !== 'ok') {
        // The consult is not a call any more: the student left a question,
        // cancelled, or another screen asked them to. Nothing was written
        // over it; the room goes, and a question goes to the recorder.
        var goneId = T.id, goneData = T.data;
        roomEnded(roomGoneText(outcome, goneData));
        if (outcome === 'question') { var api = answerApi(); if (api) api.open(goneId); }
        return;
      }
      T.firstOffer = false;
      T.docReady = true;
      T.sdp = sent.sdp;
      roomRemember({ id: T.id, rev: rev });
      if (T.buf.length) {
        var late = T.buf.slice(); T.buf = [];
        T.ref.update({ tc: arrayUnion(late) }).catch(function () {});
      }
    } catch (e) {
      console.warn('consult: could not offer', e);
      toast('Could not start the call: ' + ((e && e.message) || e), 7000);
    }
    renderRoomStatus();
  }

  function bindTeacherChannel(ch) {
    T.channel = ch;
    ch.onmessage = function (ev) {
      var m = parseMessage(ev.data);
      if (!m) return;
      if (m.t === 'view') setTeacherView(m.view);
      // Signed out on their side, where they can no longer write it themselves.
      if (m.t === 'bye' && T.ref) guardedUpdate(T.ref, ['live'], { status: 'ended', endedBy: 'student', endedAt: now(), offer: null, answer: null, tc: [], sc: [] });
    };
    ch.onopen = function () { renderRoomStatus(); };
  }

  function closeTeacherPc() {
    var pc = T.pc;
    T.pc = null;
    if (T.channel) { try { T.channel.onmessage = T.channel.onopen = null; T.channel.close(); } catch (e) {} }
    T.channel = null;
    if (pc) {
      try { pc.ontrack = pc.onicecandidate = pc.onconnectionstatechange = null; } catch (e) {}
      try { pc.close(); } catch (e) {}
    }
    T.remote = null;
  }

  function watchRoom() {
    var id = T.id;
    if (T.unsub) { try { T.unsub(); } catch (e) {} }
    T.unsub = T.ref.onSnapshot(function (snap) {
      if (T.id !== id) return;
      if (!snap.exists) { roomEnded('The consult was removed.'); return; }
      onRoomDoc(snap.data() || {});
    }, function (err) { console.warn('consult: room listener', err); });
    if (T.inkUnsub) { try { T.inkUnsub(); } catch (e) {} }
    T.inkUnsub = T.ref.collection('ink').onSnapshot(function (qs) {
      if (T.id !== id) return;
      var next = {}, order = [];
      (qs.docs || []).forEach(function (d) {
        var s = cleanStroke(Object.assign({}, d.data() || {}, { id: d.id }));
        if (s) { next[s.id] = s; order.push(s); }
      });
      // A stroke still being written is this tab's own and is kept.
      if (T.drawing) next[T.drawing.id] = T.drawing;
      Object.keys(T.strokes).forEach(function (k) { if (T.strokes[k].pending && !next[k]) next[k] = T.strokes[k]; });
      T.strokes = next;
      T.order = order.sort(function (a, b) { return (a.at || 0) - (b.at || 0); }).map(function (s) { return s.id; });
      renderTeacherInk();
    }, function (err) { console.warn('consult: ink listener', err); });
    if (T.frameUnsub) { try { T.frameUnsub(); } catch (e) {} }
    T.frameUnsub = T.ref.collection('frames').doc('latest').onSnapshot(function (snap) {
      if (T.id !== id) return;
      var f = snap.exists ? snap.data() || {} : null;
      T.snap = f && typeof f.img === 'string' && /^data:image\/jpeg;base64,/.test(f.img) ? f : null;
      if (T.snap && T.snap.view) setTeacherView(cleanView(T.snap.view));
      renderStageSource();
    }, function () {});
  }

  function onRoomDoc(data) {
    T.data = data;
    hear(T.id, data, true);
    // THE CALL WAS TAKEN ON ANOTHER SCREEN: a newer offer than ours, or the same
    // number with somebody else's words in it. This room was left open over it,
    // and its End hung up the other. It goes, and writes nothing.
    if (T.docReady && !T.ending && (data.status === 'live' || data.status === 'waiting')) {
      var drev = Number(data.rev) || 0;
      if (drev > T.rev || (drev === T.rev && data.offer && data.offer.sdp && data.offer.sdp !== T.sdp)) {
        roomEnded(roomGoneText('moved', data));
        return;
      }
    }
    if (data.status === 'ended' || data.status === 'cancelled') {
      if (!T.ending) roomEnded(data.endedBy === 'student'
        ? cleanText(data.studentName, NAME_MAX) + ' ended the consult.'
        : 'The consult has ended.');
      return;
    }
    // The student left a question while this room was open (or it has
    // already been answered from another screen): it is not a call any more.
    // The question shows up in the pop-up's list, with 📝 Answer.
    if (data.status === 'question' || data.status === 'answered') {
      if (!T.ending) roomEnded(roomGoneText(data.status, data));
      return;
    }
    // "Not now" pressed on another screen AFTER this room's own offer had
    // landed. The first snapshot of a room opened from `later` still says
    // `later` and is not that — this tab's offer has not been written yet.
    if (data.status === 'later' && T.docReady && (Number(data.rev) || 0) >= T.rev) {
      if (!T.ending) roomEnded(roomGoneText('later', data));
      return;
    }
    if (data.view) setTeacherView(cleanView(data.view));
    var pc = T.pc;
    if (pc && data.answer && Number(data.arev) === T.rev && pc.signalingState === 'have-local-offer') {
      pc.setRemoteDescription(data.answer).catch(function (e) { console.warn('consult: bad answer', e); });
    }
    if (pc && pc.remoteDescription) {
      unpackCandidates(data.sc, T.rev, T.seenSc).forEach(function (c) { pc.addIceCandidate(c).catch(function () {}); });
    } else if (pc && data.answer && Number(data.arev) === T.rev) {
      // Candidates that arrive with the answer are added once it is set.
      setTimeout(function () {
        if (T.pc === pc && pc.remoteDescription) unpackCandidates(T.data && T.data.sc, T.rev, T.seenSc).forEach(function (c) { pc.addIceCandidate(c).catch(function () {}); });
      }, 300);
    }
    // The student's device put the consult back to waiting (the teacher's
    // tab was silent): this tab is plainly here, so it offers again.
    // Only once this tab's own offer has landed (`docReady`) and never while
    // one is being made: the first snapshot of a consult the teacher has
    // just opened still says `waiting`, and answering it with a second offer
    // would race the first.
    if (data.status === 'waiting' && T.pc && T.docReady && T.negotiating !== T.gen && !T.ending) negotiate();
    renderRoomHead();
    renderRoomStatus();
  }

  /* The view is STORED even when it is the "same" page: `sameView` ignores
     the zoom and the visible box, and those are exactly what the teacher's
     zoom label and the box on the stage show. Returning early on a same
     page is a label stuck on the zoom the consult opened at. */
  function setTeacherView(v) {
    var same = sameView(v, T.view);
    T.view = v;
    if (same) { renderZoomLabel(); renderViewBox(); return; }
    renderRoomHead();
    sizeStage();
    renderTeacherInk();
    renderZoomLabel();
    renderViewBox();
  }

  /* ---------------- The room's DOM ---------------- */
  function buildRoom() {
    if (T.root && T.root.isConnected) { T.root.hidden = false; return; }
    var root = el('div', 'consultRoom');
    root.id = 'consultRoom';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Consult');

    var bar = el('div', 'cRoomBar');
    var who = el('div', 'cRoomWho');
    who.appendChild(el('b', 'cRoomName', ''));
    who.appendChild(el('span', 'cRoomWhere', ''));
    bar.appendChild(who);
    bar.appendChild(el('div', 'cRoomStatus', 'Connecting…'));
    // The two buttons a call cannot do without stand beside the name on a phone
    // (`.cRoomKeys`): at the end of the row of tools they were off its screen.
    var keys = el('div', 'cRoomKeys');

    var tools = el('div', 'cRoomTools');
    var modes = el('div', 'cGroup');
    modes.appendChild(roomToolBtn('✏️', 'pen', 'Pen — write on the page'));
    modes.appendChild(roomToolBtn('👉', 'laser', 'Point — a dot the student sees, nothing is written'));
    modes.appendChild(roomToolBtn('✋', 'move', 'Move — drag to scroll their page, tap to bring a spot to the middle, pinch to zoom'));
    tools.appendChild(modes);
    /* 🔍 THE TEACHER STEERS THE STUDENT'S PAGE. Every button is an
       instruction the student's own app carries out (applyNav) — the same
       zoom and scroll the child's fingers use — so nothing here can put the
       worksheet somewhere the child could not have put it themselves. */
    var nav = el('div', 'cGroup cNav');
    nav.appendChild(btn('−', 'btnGhost cNavBtn', function () { navZoomStep(1 / NAV_STEP); }, 'Zoom their page out'));
    var zl = el('span', 'cZoom', '');
    zl.title = 'How far the student is zoomed in';
    nav.appendChild(zl);
    nav.appendChild(btn('+', 'btnGhost cNavBtn', function () { navZoomStep(NAV_STEP); }, 'Zoom their page in'));
    nav.appendChild(btn('↔ Fit', 'btnGhost cNavBtn', function () { sendNav('fit', {}); }, 'Fit their page to the width of their screen'));
    nav.appendChild(btn('◀', 'btnGhost cNavBtn', function () { sendNav('page', { step: -1 }); }, 'Their previous page'));
    nav.appendChild(btn('▶', 'btnGhost cNavBtn', function () { sendNav('page', { step: 1 }); }, 'Their next page'));
    tools.appendChild(nav);
    var colors = el('div', 'cGroup cColors');
    INK_COLORS.forEach(function (ic) {
      var b = el('button', 'cSwatch');
      b.type = 'button'; b.title = ic.name; b.setAttribute('aria-label', ic.name + ' ink');
      b.style.background = ic.c; b.setAttribute('data-color', ic.c);
      b.addEventListener('click', function () { T.color = ic.c; T.mode = 'pen'; renderTools(); });
      colors.appendChild(b);
    });
    tools.appendChild(colors);
    var widths = el('div', 'cGroup cWidths');
    INK_WIDTHS.forEach(function (iw) {
      var b = el('button', 'cWidth');
      b.type = 'button'; b.title = iw.name; b.setAttribute('aria-label', iw.name + ' pen');
      b.setAttribute('data-width', String(iw.w));
      var dot = el('span', 'cWidthDot'); dot.style.width = dot.style.height = Math.round(iw.w * 1400) + 'px';
      b.appendChild(dot);
      b.addEventListener('click', function () { T.width = iw.w; T.mode = 'pen'; renderTools(); });
      widths.appendChild(b);
    });
    tools.appendChild(widths);
    var edit = el('div', 'cGroup');
    edit.appendChild(btn('↶ Undo', 'btnGhost', teacherUndo, 'Take back your last stroke'));
    edit.appendChild(btn('🧹 Clear', 'btnGhost', teacherClear, 'Clear everything you wrote'));
    tools.appendChild(edit);
    var media = el('div', 'cGroup');
    media.appendChild(btn('🎤', 'btnGhost cMic', toggleTeacherMic, 'Mute or unmute your microphone'));
    media.appendChild(btn('📷', 'btnGhost cCam', toggleTeacherCam, 'Turn your camera off or on'));
    keys.appendChild(media);
    keys.appendChild(btn('End consult', 'btnPrimary cEnd', function () { leaveRoom(true); }, 'End the consult for both of you'));
    bar.appendChild(tools);
    bar.appendChild(keys);
    root.appendChild(bar);
    // Who else is asking. A row of its own under the bar, so it covers nothing.
    var others = el('div', 'consultAsking cRoomAsking');
    others.hidden = true;
    root.appendChild(others);

    var main = el('div', 'cRoomMain');
    var stage = el('div', 'cStage');
    var video = el('video', 'cRemote');
    video.autoplay = true; video.setAttribute('playsinline', ''); video.playsInline = true;
    stage.appendChild(video);
    var img = el('img', 'cSnap'); img.alt = ''; img.hidden = true;
    stage.appendChild(img);
    var ink = svgEl('svg', { viewBox: '0 0 1000 1414', preserveAspectRatio: 'none' });
    ink.setAttribute('class', 'cInk');
    stage.appendChild(ink);
    // What the student can see of the page, outlined — so the teacher knows
    // whether the spot they are about to write on is on the child's screen.
    var vb = el('div', 'cViewBox');
    vb.hidden = true;
    stage.appendChild(vb);
    stage.appendChild(el('div', 'cStageNote', ''));
    main.appendChild(stage);
    var sound = btn('🔊 Turn on sound', 'btnPrimary cSound', function () { playTeacherRemote(true); });
    sound.hidden = true;
    main.appendChild(sound);
    root.appendChild(main);

    var self = el('video', 'cSelf');
    self.muted = true; self.autoplay = true; self.setAttribute('playsinline', ''); self.playsInline = true;
    root.appendChild(self);

    global.document.body.appendChild(root);
    T.root = root;
    bindStage(ink);
    if (!T.onResize) {
      // A tablet turned on its side changes the room's shape without always
      // firing `resize` straight away (iOS fires `orientationchange` first
      // and settles the size a beat later), and the on-screen keyboard only
      // moves the VISUAL viewport. All three re-fit the stage.
      T.onResize = function () {
        sizeStage(); renderViewBox();
        if (T.resizeLate) clearTimeout(T.resizeLate);
        T.resizeLate = setTimeout(function () { T.resizeLate = null; sizeStage(); renderViewBox(); }, 350);
      };
      global.addEventListener('resize', T.onResize);
      global.addEventListener('orientationchange', T.onResize);
      if (global.visualViewport && global.visualViewport.addEventListener) global.visualViewport.addEventListener('resize', T.onResize);
    }
    renderTools();
    renderZoomLabel();
    renderViewBox();
  }

  function roomToolBtn(text, mode, title) {
    var b = btn(text, 'btnGhost cMode', function () { T.mode = mode; renderTools(); }, title);
    b.setAttribute('data-mode', mode);
    return b;
  }

  function renderTools() {
    if (!T.root) return;
    Array.prototype.forEach.call(T.root.querySelectorAll('.cMode'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-mode') === T.mode);
    });
    Array.prototype.forEach.call(T.root.querySelectorAll('.cSwatch'), function (b) {
      b.classList.toggle('on', T.mode === 'pen' && b.getAttribute('data-color') === T.color);
    });
    Array.prototype.forEach.call(T.root.querySelectorAll('.cWidth'), function (b) {
      b.classList.toggle('on', T.mode === 'pen' && Number(b.getAttribute('data-width')) === T.width);
    });
    var mic = T.root.querySelector('.cMic'), cam = T.root.querySelector('.cCam');
    var hasMic = !!(T.local && T.local.getAudioTracks().length), hasCam = !!(T.local && T.local.getVideoTracks().length);
    if (mic) { mic.disabled = !hasMic; mic.classList.toggle('off', !T.micOn || !hasMic); mic.textContent = T.micOn && hasMic ? '🎤' : '🔇'; }
    if (cam) { cam.disabled = !hasCam; cam.classList.toggle('off', !T.camOn || !hasCam); }
    var ink = T.root.querySelector('.cInk');
    if (ink) ink.setAttribute('data-mode', T.mode);
  }

  function renderRoom() { renderRoomHead(); renderRoomStatus(); sizeStage(); renderTeacherInk(); renderStageSource(); }

  function renderRoomHead() {
    if (!T.root) return;
    var d = T.data || {};
    var name = T.root.querySelector('.cRoomName'), where = T.root.querySelector('.cRoomWhere');
    if (name) name.textContent = cleanText(d.studentName, NAME_MAX) || 'A student';
    var v = T.view || cleanView(d.view);
    var bits = [];
    var ls = paperOf(d, v).about;
    if (ls) bits.push(ls);
    if (v.title) bits.push(v.title);
    if (v.page >= 1) bits.push('page ' + v.page + (v.n >= v.page ? ' of ' + v.n : ''));
    else bits.push('not on a worksheet just now');
    if (where) where.textContent = bits.join(' · ');
  }

  function renderZoomLabel() {
    if (!T.root) return;
    var z = T.root.querySelector('.cZoom');
    if (z) z.textContent = (T.view && zoomPercent(T.view.zoom)) || '—';
    var on = !!(T.view && T.view.page >= 1);
    Array.prototype.forEach.call(T.root.querySelectorAll('.cNavBtn'), function (b) { b.disabled = !on; });
  }

  function renderViewBox() {
    if (!T.root) return;
    var vb = T.root.querySelector('.cViewBox');
    if (!vb) return;
    var box = T.view && T.view.page >= 1 ? T.view.box : null;
    // A box that is the whole page says nothing worth an outline.
    var whole = box && box[0] <= 0.005 && box[1] <= 0.005 && box[2] >= 0.995 && box[3] >= 0.995;
    if (!box || whole) { vb.hidden = true; return; }
    vb.hidden = false;
    vb.style.left = (box[0] * 100) + '%';
    vb.style.top = (box[1] * 100) + '%';
    vb.style.width = Math.max(0, (box[2] - box[0]) * 100) + '%';
    vb.style.height = Math.max(0, (box[3] - box[1]) * 100) + '%';
  }

  /* Whether the teacher can hear the student, said in the bar: a silent
     student and a muted one are different things to do something about. */
  function studentMicWords(d) {
    var who = cleanText(d && d.studentName, NAME_MAX) || 'The student';
    if (!d || !d.mic) return '🔇 ' + who + '’s microphone is off';
    if (d.micOn === false) return '🔇 ' + who + ' is muted';
    return '🎤 ' + who + ' can be heard';
  }

  /* Nobody at the other end: no beat for STUDENT_GONE_MS, and no call up. Also
     before it was ever up, or Join on a pupil who had already gone said
     “Calling…” for as long as he cared to wait. */
  function roomGone() {
    var seen = heardAt(T.id);
    return !!T.id && !(T.pc && T.pc.connectionState === 'connected') && !!seen && now() - seen > STUDENT_GONE_MS;
  }
  function renderRoomStatus() {
    if (!T.root) return;
    var s = T.root.querySelector('.cRoomStatus');
    var state = T.pc ? T.pc.connectionState : '';
    var text = '';
    var gone = roomGone();
    if (gone !== T.gone) { T.gone = gone; renderAsking(); }
    if (gone) text = (cleanText(T.data && T.data.studentName, NAME_MAX) || 'The student') + ' has left or lost the connection.';
    else if (T.opening) text = 'Opening your camera…';
    else if (!T.pc) text = 'Video is not available in this browser — the page will come as pictures.';
    else if (state === 'connected') text = '● Live · ' + studentMicWords(T.data);
    else if (state === 'failed') text = 'Video could not connect — showing pictures of the page instead.';
    else if (T.data && T.data.answer && Number(T.data.arev) === T.rev) text = 'Connecting…';
    else text = 'Calling ' + (cleanText(T.data && T.data.studentName, NAME_MAX) || 'the student') + '…';
    if (s) { s.textContent = text; s.classList.toggle('live', state === 'connected'); }
    renderTools();
  }

  function sizeStage() {
    if (!T.root) return;
    var main = T.root.querySelector('.cRoomMain'), stage = T.root.querySelector('.cStage'), ink = T.root.querySelector('.cInk');
    if (!main || !stage) return;
    var aspect = (T.view && T.view.aspect) || 1.4142;
    var r = main.getBoundingClientRect ? main.getBoundingClientRect() : { width: 0, height: 0 };
    var box = fitStage(r.width - 24, r.height - 24, aspect);
    if (box.w && box.h) { stage.style.width = box.w + 'px'; stage.style.height = box.h + 'px'; }
    if (ink) ink.setAttribute('viewBox', '0 0 1000 ' + Math.round(1000 * aspect));
  }

  function attachRemote() {
    if (!T.root) return;
    var v = T.root.querySelector('video.cRemote');
    if (!v) return;
    if (v.srcObject !== T.remote) v.srcObject = T.remote;
    playTeacherRemote(false);
    renderStageSource();
  }

  function playTeacherRemote(fromTap) {
    var v = T.root && T.root.querySelector('video.cRemote');
    var b = T.root && T.root.querySelector('.cSound');
    if (!v) return;
    var p = null;
    try { p = v.play(); } catch (e) { p = null; }
    if (p && p.then) p.then(function () { if (b) b.hidden = true; }, function () {
      // Sound refused without a tap: play muted so the page still moves,
      // and offer the tap.
      if (!fromTap) { v.muted = true; try { v.play().catch(function () {}); } catch (e) {} }
      if (b) b.hidden = false;
    });
    if (fromTap) { v.muted = false; if (b) b.hidden = true; }
  }

  function renderSelf() {
    if (!T.root) return;
    var self = T.root.querySelector('video.cSelf');
    if (!self) return;
    var hasCam = !!(T.local && T.local.getVideoTracks().length);
    self.hidden = !hasCam || !T.camOn;
    if (hasCam && self.srcObject !== T.local) { self.srcObject = T.local; try { self.play().catch(function () {}); } catch (e) {} }
  }

  function renderStageSource() {
    if (!T.root) return;
    var v = T.root.querySelector('video.cRemote'), img = T.root.querySelector('img.cSnap'), note = T.root.querySelector('.cStageNote');
    var connected = !!(T.pc && T.pc.connectionState === 'connected');
    var hasVideo = !!(T.remote && T.remote.getVideoTracks && T.remote.getVideoTracks().length);
    var useSnap = !(connected && hasVideo) && !!T.snap;
    if (img) {
      img.hidden = !useSnap;
      if (useSnap && img.getAttribute('src') !== T.snap.img) img.setAttribute('src', T.snap.img);
    }
    if (v) v.style.visibility = useSnap ? 'hidden' : 'visible';
    if (note) {
      var text = '';
      if (!(connected && hasVideo) && !T.snap) text = 'Waiting for ' + (cleanText(T.data && T.data.studentName, NAME_MAX) || 'the student') + '’s page…';
      if (T.view && T.view.page < 1 && (connected || T.snap)) text = '';
      note.textContent = text;
      note.hidden = !text;
    }
  }

  /* ---------------- Drawing on the stage ----------------
     Three things a finger can do here, and the stage tells them apart:
       • ONE finger in ✏️ pen mode writes, in 👉 point mode points, and in
         ✋ move mode DRAGS the student's page (a tap brings that spot to
         the middle of their screen);
       • TWO fingers, in ANY mode, pinch-zoom the student's page — the
         gesture every tablet user already knows, and the one that makes the
         ✋ button optional on an iPad. A second finger landing mid-stroke
         takes the stroke back: half a word written by the first finger of a
         pinch is ink nobody meant;
       • a mouse wheel with Ctrl (a laptop trackpad's pinch arrives as one)
         zooms, and in ✋ move mode a plain wheel scrolls. */
  var MOVE_TAP_PX = 8;
  var PINCH_MIN_RATIO = 0.06;
  var MOVE_SEND_MS = 70;
  var WHEEL_SEND_MS = 120;

  function bindStage(ink) {
    T.pointers = {};
    ink.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      var pt = stagePoint(e, ink);
      if (!pt) return;
      if (!T.view || T.view.page < 1) { toast('The student is not on a worksheet just now.', 3500); return; }
      e.preventDefault();
      try { ink.setPointerCapture(e.pointerId); } catch (err) {}
      T.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(T.pointers);
      if (ids.length >= 2) { startPinch(ink); return; }
      if (T.mode === 'move') {
        T.moving = { pointer: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, pt: pt, last: 0, dx: 0, dy: 0 };
        return;
      }
      if (T.mode === 'laser') { sendLaser(pt, true); T.lasering = e.pointerId; return; }
      T.drawing = { id: rid(20), ws: T.view.ws, page: T.view.page, c: T.color, w: T.width, pts: [pt], at: now(), pending: true, pointer: e.pointerId };
      T.strokes[T.drawing.id] = T.drawing;
      renderTeacherInk();
      sendLive(true);
    });
    ink.addEventListener('pointermove', function (e) {
      if (T.pointers && T.pointers[e.pointerId]) T.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (T.pinch) { pinchMove(ink); return; }
      if (T.mode === 'move') { moveDrag(e, ink); return; }
      var pt = stagePoint(e, ink);
      if (T.mode === 'laser') {
        if (pt && (T.lasering === e.pointerId || e.pointerType === 'mouse')) sendLaser(pt, false);
        return;
      }
      var d = T.drawing;
      if (!d || d.pointer !== e.pointerId) return;
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      if (!evs || !evs.length) evs = [e];
      evs.forEach(function (ce) {
        var q = stagePoint(ce, ink);
        if (q) d.pts.push(q);
      });
      if (d.pts.length > STROKE_MAX_POINTS * 3) d.pts = decimate(d.pts, STROKE_MAX_POINTS * 2);
      renderTeacherInk();
      sendLive(false);
    });
    function finish(e) {
      if (T.pointers) delete T.pointers[e.pointerId];
      if (T.askingLate) setTimeout(renderAsking, 0);     // held back while the hand was on the page
      if (T.pinch) {
        // The pinch ends when the fingers lift; whatever is left down is
        // not the start of a stroke or a drag — it is a finger on its way up.
        if (Object.keys(T.pointers || {}).length < 2) { flushPinch(); T.pinch = null; }
        return;
      }
      if (T.moving && T.moving.pointer === e.pointerId) { endMove(e.type === 'pointercancel'); return; }
      if (T.lasering === e.pointerId) { T.lasering = null; return; }
      var d = T.drawing;
      if (!d || d.pointer !== e.pointerId) return;
      T.drawing = null;
      if (e.type === 'pointercancel' && d.pts.length < 3) { abandonStroke(d); return; }
      commitStroke(d);
    }
    ink.addEventListener('pointerup', finish);
    ink.addEventListener('pointercancel', finish);
    ink.addEventListener('lostpointercapture', function (e) { if (T.pointers && T.pointers[e.pointerId]) finish(e); });
    ink.addEventListener('wheel', function (e) { stageWheel(e, ink); }, { passive: false });
  }

  /* A stroke the teacher never finished — the first finger of a pinch, a
     cancelled touch — is taken back off both screens, never saved. */
  function abandonStroke(d) {
    if (!d) return;
    delete T.strokes[d.id];
    renderTeacherInk();
    if (T.channel && T.channel.readyState === 'open') { try { T.channel.send(JSON.stringify({ t: 'drop', id: d.id })); } catch (e) {} }
  }

  function startPinch(ink) {
    if (T.drawing) { var d = T.drawing; T.drawing = null; abandonStroke(d); }
    T.moving = null; T.lasering = null;
    var ids = Object.keys(T.pointers);
    var sp = pinchSpan(T.pointers[ids[0]], T.pointers[ids[1]]);
    if (!sp || !(sp.d > 0)) { T.pinch = null; return; }
    T.pinch = { ids: ids.slice(0, 2), d0: sp.d, x: sp.x, y: sp.y, last: 0, f: 1, cx: sp.x, cy: sp.y };
  }

  function pinchMove(ink) {
    var P = T.pinch;
    if (!P) return;
    var sp = pinchSpan(T.pointers[P.ids[0]], T.pointers[P.ids[1]]);
    if (!sp || !(sp.d > 0)) return;
    var ratio = sp.d / P.d0;
    // Two fingers sliding together without spreading is a PAN.
    var r = ink.getBoundingClientRect ? ink.getBoundingClientRect() : null;
    if (r && r.width > 0 && Math.abs(ratio - 1) < PINCH_MIN_RATIO) {
      var pdx = (P.x - sp.x) / r.width, pdy = (P.y - sp.y) / r.height;
      if (Math.abs(pdx) > 0.01 || Math.abs(pdy) > 0.01) {
        if (now() - P.last >= MOVE_SEND_MS) {
          P.last = now(); P.x = sp.x; P.y = sp.y;
          sendNav('pan', { dx: pdx, dy: pdy }, true);
        }
      }
      return;
    }
    if (Math.abs(ratio - 1) < PINCH_MIN_RATIO) return;
    if (now() - P.last < MOVE_SEND_MS * 2) return;
    P.last = now();
    var pt = normFromRect(sp.x, sp.y, r, 0.5);
    var extra = { f: ratio };
    if (pt && T.view) { extra.page = T.view.page; extra.x = pt[0]; extra.y = pt[1]; }
    sendNav('zoom', extra, true);
    P.d0 = sp.d; P.x = sp.x; P.y = sp.y;
  }

  function flushPinch() { flushNavDoc(); }

  function moveDrag(e, ink) {
    var M = T.moving;
    if (!M || M.pointer !== e.pointerId) return;
    var r = ink.getBoundingClientRect ? ink.getBoundingClientRect() : null;
    if (!r || !(r.width > 0) || !(r.height > 0)) return;
    if (!M.moved && Math.abs(e.clientX - M.x0) < MOVE_TAP_PX && Math.abs(e.clientY - M.y0) < MOVE_TAP_PX) return;
    M.moved = true;
    // The teacher drags the student's VIEW the way the outline on the stage
    // should go — the same sign the outline moves in.
    M.dx += (e.clientX - M.x) / r.width;
    M.dy += (e.clientY - M.y) / r.height;
    M.x = e.clientX; M.y = e.clientY;
    if (now() - M.last < MOVE_SEND_MS) return;
    sendMoveBit();
  }

  function sendMoveBit() {
    var M = T.moving;
    if (!M || (Math.abs(M.dx) < 0.0005 && Math.abs(M.dy) < 0.0005)) return;
    M.last = now();
    var dx = M.dx, dy = M.dy;
    M.dx = 0; M.dy = 0;
    sendNav('pan', { dx: dx, dy: dy }, true);
  }

  function endMove(cancelled) {
    var M = T.moving;
    T.moving = null;
    if (!M) return;
    if (M.moved) {
      T.moving = M; sendMoveBit(); T.moving = null;
      flushNavDoc();
      return;
    }
    if (!cancelled && M.pt && T.view) sendNav('center', { page: T.view.page, x: M.pt[0], y: M.pt[1] });
  }

  function stageWheel(e, ink) {
    if (!T.view || T.view.page < 1) return;
    var zooming = !!e.ctrlKey;
    if (!zooming && T.mode !== 'move') return;
    e.preventDefault();
    var r = ink.getBoundingClientRect ? ink.getBoundingClientRect() : null;
    if (!r || !(r.width > 0)) return;
    var unit = e.deltaMode === 1 ? 16 : (e.deltaMode === 2 ? r.height : 1);
    T.wheel = T.wheel || { f: 1, dx: 0, dy: 0, last: 0, pt: null };
    var Wh = T.wheel;
    if (zooming) {
      Wh.f *= Math.exp(-e.deltaY * unit * 0.0025);
      Wh.pt = normFromRect(e.clientX, e.clientY, r, 0.5);
    } else {
      Wh.dx += (e.deltaX * unit) / r.width;
      Wh.dy += (e.deltaY * unit) / r.height;
    }
    if (now() - Wh.last < WHEEL_SEND_MS) return;
    Wh.last = now();
    if (Math.abs(Wh.f - 1) >= 0.02) {
      var extra = { f: Wh.f };
      if (Wh.pt) { extra.page = T.view.page; extra.x = Wh.pt[0]; extra.y = Wh.pt[1]; }
      sendNav('zoom', extra, true);
      Wh.f = 1;
    }
    if (Math.abs(Wh.dx) > 0.002 || Math.abs(Wh.dy) > 0.002) {
      sendNav('pan', { dx: Wh.dx, dy: Wh.dy }, true);
      Wh.dx = 0; Wh.dy = 0;
    }
    if (T.wheelFlush) clearTimeout(T.wheelFlush);
    T.wheelFlush = setTimeout(function () { T.wheelFlush = null; flushNavDoc(); }, NAV_DOC_MS);
  }

  function navZoomStep(f) {
    sendNav('zoom', { f: f });
  }

  /* THE ONE DOOR a nav leaves the teacher's tab by. Over the channel it goes
     at once; a DISCRETE one (a button, a tap) is ALSO written to the
     document, so a student whose channel has not opened — a school network
     that blocks the call — is still steered, and the id stops it being
     obeyed twice. A CONTINUOUS one (a drag, a pinch) goes to the document
     only when there is no channel, and then folded (navMerge) and written
     once every NAV_DOC_MS rather than a dozen times a second. */
  function sendNav(op, extra, continuous) {
    if (!T.ref || !T.view || T.view.page < 1) { toast('The student is not on a worksheet just now.', 3500); return false; }
    var raw = { t: 'nav', id: rid(16), op: op, ws: T.view.ws, at: now() };
    Object.keys(extra || {}).forEach(function (k) { raw[k] = extra[k]; });
    var m = cleanNav(raw);
    if (!m) return false;
    var open = !!(T.channel && T.channel.readyState === 'open');
    if (open) { try { T.channel.send(JSON.stringify(m)); } catch (e) { open = false; } }
    if (!continuous) { writeNavDoc(m); return true; }
    if (open) return true;
    if (T.navAcc) {
      var merged = navMerge(T.navAcc, m);
      if (merged) T.navAcc = merged;
      else { flushNavDoc(); T.navAcc = m; }
    } else T.navAcc = m;
    if (!T.navTimer) T.navTimer = setTimeout(function () { T.navTimer = null; flushNavDoc(); }, NAV_DOC_MS);
    return true;
  }

  function flushNavDoc() {
    if (T.navTimer) { clearTimeout(T.navTimer); T.navTimer = null; }
    var acc = T.navAcc;
    T.navAcc = null;
    if (!acc) return;
    // A fresh id and clock: the folded nav is one instruction, and the
    // student must not take it for any of the steps it was folded from.
    var raw = {};
    Object.keys(acc).forEach(function (k) { raw[k] = acc[k]; });
    raw.id = rid(16); raw.at = now();
    var m = cleanNav(raw);
    if (m) writeNavDoc(m);
  }

  function writeNavDoc(m) {
    if (!T.ref || !m) return;
    T.ref.update({ nav: m }).catch(function (e) { console.warn('consult: nav not written', e); });
  }

  function stagePoint(e, ink) {
    var r = ink.getBoundingClientRect ? ink.getBoundingClientRect() : null;
    return normFromRect(e.clientX, e.clientY, r, T.drawing ? 0.08 : 0.02);
  }

  function strokeWire(s, done) {
    return { t: 'ink', id: s.id, ws: s.ws, page: s.page, c: s.c, w: s.w, p: packPoints(s.pts), at: s.at, done: !!done };
  }

  function sendLive(force) {
    var d = T.drawing;
    if (!d || !T.channel || T.channel.readyState !== 'open') return;
    var t = now();
    if (!force && t - T.lastSend < LIVE_SEND_MS) return;
    T.lastSend = t;
    try { T.channel.send(JSON.stringify(strokeWire(d, false))); } catch (e) {}
  }

  function sendLaser(pt, force) {
    if (!T.view || T.view.page < 1) return;
    var t = now();
    if (!force && t - T.lastLaser < LASER_SEND_MS) return;
    T.lastLaser = t;
    if (T.channel && T.channel.readyState === 'open') {
      try { T.channel.send(JSON.stringify({ t: 'laser', ws: T.view.ws, page: T.view.page, x: pt[0], y: pt[1] })); } catch (e) {}
    }
  }

  function commitStroke(d) {
    var wire = strokeWire(d, true);
    if (T.channel && T.channel.readyState === 'open') { try { T.channel.send(JSON.stringify(wire)); } catch (e) {} }
    if (!T.ref) return;
    if (T.order.length >= INK_DOCS_MAX) { toast('That is a lot of writing — clear some before adding more.', 5000); return; }
    T.order.push(d.id);
    T.ref.collection('ink').doc(d.id).set({ ws: wire.ws, page: wire.page, c: wire.c, w: wire.w, p: wire.p, at: wire.at, by: 'teacher' })
      .then(function () { if (T.strokes[d.id]) delete T.strokes[d.id].pending; })
      .catch(function (e) { console.warn('consult: stroke not saved', e); toast('A stroke could not be saved: ' + ((e && e.message) || e), 5000); });
  }

  function teacherUndo() {
    if (!T.ref) return;
    var mine = T.order.filter(function (id) { return !!T.strokes[id]; });
    var id = mine[mine.length - 1];
    if (!id) return;
    T.order = T.order.filter(function (x) { return x !== id; });
    delete T.strokes[id];
    renderTeacherInk();
    if (T.channel && T.channel.readyState === 'open') { try { T.channel.send(JSON.stringify({ t: 'drop', id: id })); } catch (e) {} }
    T.ref.collection('ink').doc(id).delete().catch(function () {});
  }

  async function teacherClear() {
    if (!T.ref) return;
    var ids = Object.keys(T.strokes);
    T.strokes = {}; T.order = [];
    renderTeacherInk();
    if (T.channel && T.channel.readyState === 'open') { try { T.channel.send(JSON.stringify({ t: 'clear' })); } catch (e) {} }
    try {
      var qs = await T.ref.collection('ink').get();
      (qs.docs || []).forEach(function (d) { if (ids.indexOf(d.id) === -1) ids.push(d.id); });
    } catch (e) {}
    ids.forEach(function (id) { T.ref.collection('ink').doc(id).delete().catch(function () {}); });
  }

  function renderTeacherInk() {
    if (!T.root) return;
    var ink = T.root.querySelector('.cInk');
    if (!ink) return;
    var aspect = (T.view && T.view.aspect) || 1.4142;
    var W = 1000, H = 1000 * aspect;
    while (ink.firstChild) ink.removeChild(ink.firstChild);
    Object.keys(T.strokes).map(function (k) { return T.strokes[k]; })
      .filter(function (s) { return strokeOnView(s, T.view); })
      .sort(function (a, b) { return (a.at || 0) - (b.at || 0); })
      .forEach(function (s) {
        ink.appendChild(svgEl('path', {
          d: strokePathD(s.pts, W, H), fill: 'none', stroke: s.c, 'stroke-width': String(Math.max(0.8, s.w * W)),
          'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-stroke': s.id
        }));
      });
  }

  function toggleTeacherMic() {
    if (!T.local) return;
    T.micOn = !T.micOn;
    T.local.getAudioTracks().forEach(function (t) { t.enabled = T.micOn; });
    renderTools();
  }
  function toggleTeacherCam() {
    if (!T.local) return;
    T.camOn = !T.camOn;
    T.local.getVideoTracks().forEach(function (t) { t.enabled = T.camOn; });
    renderTools(); renderSelf();
  }

  function roomEnded(text) {
    T.ending = true;
    toast(text, 6000);
    teardownRoom();
  }

  /* `end` true: the teacher pressed End — it ends for both. False: the room
     is being left without ending it (another consult opened, a sign-out).
     THE ROOM GOES FIRST: with no internet the write is waited for a long time,
     and the camera and the microphone stayed on behind an End that did nothing. */
  var END_TRIES = 30, END_AGAIN_MS = 5000;
  async function leaveRoom(end) {
    T.ending = true;
    var ref = T.ref, id = T.id, landed = T.docReady, rev = Math.max(T.rev, Number(T.data && T.data.rev) || 0);
    teardownRoom();
    if (!ref) return;
    // Both writes are guarded: End never closes a question the student left
    // a moment ago (it stays to be answered), and leaving puts the consult
    // back to `waiting` only when it is still this room's live call.
    if (!end) {
      // An offer still on its way puts itself back (`negotiateOnce`).
      if (landed) await guardedUpdate(ref, ['live'], { status: 'waiting', teacherLeft: 'away', offer: null, answer: null, tc: [], sc: [] }, rev);
      return;
    }
    for (var i = 0; i < END_TRIES; i++) {
      var outcome = await guardedUpdate(ref, ['waiting', 'live', 'later'], { status: 'ended', endedBy: 'teacher', endedAt: now(), offer: null, answer: null, tc: [], sc: [] }, rev);
      if (outcome !== 'failed') break;
      if (!i) toast('No connection just now. The call is closed here, and the student is told as soon as you are back online.', 6000);
      await new Promise(function (res) { setTimeout(res, END_AGAIN_MS); });
      if (T.id === id || !admin()) return;      // joined again, or signed out
    }
    ref.collection('frames').doc('latest').delete().catch(function () {});
  }

  /* THE TAB THAT WAS IN THE ROOM AND RELOADED. Its goodbye very often never
     lands, so the consult stayed `live` with nobody in it: no pop-up for the
     teacher and "Mr Chung is with you" for the pupil, for over a minute. The
     tab remembers the call it had up; if the document still says that same
     offer is live, nobody else took it over and it goes back to waiting. */
  var ROOM_KEY = 'tutorConsultRoom';
  function roomRemember(x) {
    try { if (x) global.sessionStorage.setItem(ROOM_KEY, JSON.stringify(x)); else global.sessionStorage.removeItem(ROOM_KEY); } catch (e) {}
  }
  async function roomRecover() {
    var was = null;
    try { was = JSON.parse(global.sessionStorage.getItem(ROOM_KEY) || 'null'); } catch (e) {}
    roomRemember(null);
    var ref = was && consultIdOk(was.id) && consultRef(was.id);
    if (!ref) return;
    try {
      var snap = await ref.get(), data = (snap.exists && snap.data()) || {};
      if (data.status !== 'live' || Number(data.rev) !== Number(was.rev) || T.id === was.id) return;
      await guardedUpdate(ref, ['live'], { status: 'waiting', teacherLeft: true, offer: null, answer: null, tc: [], sc: [] }, Number(was.rev));
    } catch (e) { console.warn('consult: the last room could not be looked at', e); }
  }

  function teardownRoom() {
    roomRemember(null);
    T.gen++;
    if (T.unsub) { try { T.unsub(); } catch (e) {} }
    if (T.inkUnsub) { try { T.inkUnsub(); } catch (e) {} }
    if (T.frameUnsub) { try { T.frameUnsub(); } catch (e) {} }
    T.unsub = T.inkUnsub = T.frameUnsub = null;
    if (T.heartbeat) clearInterval(T.heartbeat);
    T.heartbeat = null;
    // A drag folded for the document is written before the room goes, so
    // the last bit of a scroll is not lost; then every timer comes down.
    flushNavDoc();
    if (T.wheelFlush) { clearTimeout(T.wheelFlush); T.wheelFlush = null; }
    if (T.resizeLate) { clearTimeout(T.resizeLate); T.resizeLate = null; }
    T.wheel = null; T.pinch = null; T.moving = null; T.pointers = {};
    if (T.onResize) {
      global.removeEventListener('resize', T.onResize);
      global.removeEventListener('orientationchange', T.onResize);
      if (global.visualViewport && global.visualViewport.removeEventListener) global.visualViewport.removeEventListener('resize', T.onResize);
      T.onResize = null;
    }
    closeTeacherPc();
    stopLocal();
    if (T.root && T.root.parentNode) T.root.parentNode.removeChild(T.root);
    T.root = null;
    T.id = ''; T.ref = null; T.data = null; T.view = null; T.strokes = {}; T.order = []; T.drawing = null; T.snap = null;
    T.rev = 0; T.docReady = false; T.opening = false; T.askingLate = false; T.gone = false;
    renderAlerts();
  }

  /* The teacher's tab is going away mid-consult: it goes back to WAITING,
     not ended, so the pop-up comes back and a reload rejoins it. */
  function teacherPageHide() {
    // No transaction here — a page going away does not wait for one — so it
    // goes by the last snapshot: only a call this room has LIVE is put back.
    // A `later`, a `question` and an `answered` are never written over.
    if (T.ref && !T.ending && T.data && T.data.status === 'live') {
      try {
        var pr = T.ref.update({ status: 'waiting', teacherLeft: true, offer: null, answer: null, tc: [], sc: [] });
        if (pr && pr.catch) pr.catch(function () {});
      } catch (e) {}
    }
  }

  /* ===================================================================
     TEACHER — the pop-up on any Study Buddy screen
     =================================================================== */
  /* Two listeners, one list. A call still RINGING (`waiting`) and a
     question a student LEFT (`question`) are both things the teacher should
     see the moment they open Study Buddy, on any screen; they are two
     equality queries rather than one `in`, so neither needs an index the
     project does not have. Each card is keyed `id:kind`: the same consult
     goes from a call to a question, and the question is a new thing to be
     told about (a chime, a card), not the call's card relabelled.

     - A call card: Join · ✋ Not now (the student is asked to leave a
       question instead, `ConsultAnswer.askLater`) · Hide.
     - A question card: 📝 Answer (the recorder, `ConsultAnswer.open`) · Hide.
     - At most ALERT_SHOW_MAX cards, calls first; the rest are counted.
     - Hide is this tab's alone and writes nothing: the question stays in
       the list for the next screen and the next visit. */
  var ALERT_SHOW_MAX = 4;
  var W = { unsub: null, unsubQ: null, items: {}, dismissed: {}, root: null, tick: null, seenIds: {}, baseTitle: '' };

  function answerApi() {
    var CA = global.ConsultAnswer;
    if (!CA || typeof CA.open !== 'function' || !admin() || practice()) return null;
    return CA;
  }
  function questionFreshHere(data, t) {
    var CA = global.ConsultAnswer && global.ConsultAnswer.pure;
    if (CA && typeof CA.questionFresh === 'function') return CA.questionFresh(data, t);
    return !!data && data.status === 'question';
  }
  function itemFresh(item, t) {
    return item.kind === 'question' ? questionFreshHere(item.data, t) : consultFresh(item.data, t, heardAt(item.id));
  }
  function itemAt(item) {
    if (item.kind === 'question') return stampMs(item.data.question && item.data.question.at) || stampMs(item.data.at);
    return stampMs(item.data.at);
  }

  function startWatcher() {
    stopWatcher();
    var d = db();
    if (!d || !admin()) return;
    var listen = function (status, kind) {
      var watching = false;       // the list as it stood has been read: what comes now has just happened
      return d.collection(COLLECTION).where('status', '==', status).onSnapshot(function (qs) {
        var t = now();
        var next = {};
        Object.keys(W.items).forEach(function (k) { if (W.items[k].kind !== kind) next[k] = W.items[k]; });
        var fresh = [];
        (qs.docs || []).forEach(function (doc) {
          if (!consultIdOk(doc.id)) return;
          var key = doc.id + ':' + kind;
          var item = { key: key, id: doc.id, kind: kind, data: doc.data() || {} };
          next[key] = item;
          if (kind === 'call') hear(doc.id, item.data, watching);
          if (!W.seenIds[key] && itemFresh(item, t)) fresh.push(key);
        });
        if (!(qs.metadata && qs.metadata.fromCache)) watching = true;
        W.items = next;
        fresh.forEach(function (k) { W.seenIds[k] = true; });
        if (fresh.length) chime();
        renderAlerts();
      }, function (err) { console.warn('consult: the ' + kind + ' list could not be read', err); });
    };
    W.unsub = listen('waiting', 'call');
    W.unsubQ = listen('question', 'question');
    W.tick = setInterval(renderAlerts, 30000);
  }
  function stopWatcher() {
    if (W.unsub) { try { W.unsub(); } catch (e) {} }
    if (W.unsubQ) { try { W.unsubQ(); } catch (e) {} }
    if (W.tick) clearInterval(W.tick);
    W.unsub = null; W.unsubQ = null; W.tick = null; W.items = {};
    renderAlerts();
  }

  // Every card there is to show, calls first (someone is waiting on the
  // other end), then questions, each oldest first.
  function alertList() {
    var t = now();
    return Object.keys(W.items)
      .map(function (k) { return W.items[k]; })
      .filter(function (it) {
        if (W.dismissed[it.key]) return false;
        if (it.kind === 'call' && it.id === T.id) return false;
        return itemFresh(it, t);
      })
      .sort(function (a, b) {
        if (a.kind !== b.kind) return a.kind === 'call' ? -1 : 1;
        return itemAt(a) - itemAt(b);
      });
  }
  function waitingCount() {
    if (!W || !W.items) return 0;
    var t = now();
    return Object.keys(W.items || {}).filter(function (k) {
      var it = W.items[k];
      return it && !(it.kind === 'call' && it.id === T.id) && itemFresh(it, t);
    }).length;
  }
  // The calls alone — what the harness and the console have always read.
  function waitingList() {
    return alertList().filter(function (it) { return it.kind === 'call'; });
  }

  /* 🙋 WHO ELSE IS ASKING, while something of the teacher's own covers the whole
     screen: the consult room, or the answer recorder. The cards ring behind it,
     and a second pupil waited there without the teacher ever knowing. Every
     `.consultAsking` on the page is a row for it, between the window's bar and
     its work, so it stands over no button. */
  function renderAsking() {
    if (!global.document || !global.document.querySelectorAll) return;
    var hosts = global.document.querySelectorAll('.consultAsking');
    if (!hosts.length) return;
    // A row that comes or goes moves the page under a stroke being written.
    if (T.drawing || T.pinch || T.moving) { T.askingLate = true; return; }
    T.askingLate = false;
    var calls = admin() ? waitingList() : [], back = null;
    calls.forEach(function (it) { if (!back && T.id && samePupil(it.data, T.data)) back = it; });
    var it = back || calls[0];
    // Drawn again only when it says something new: a waiting pupil who scrolls
    // writes to the list many times a minute, and a button swapped under a
    // finger is a press that is lost.
    var gone = T.gone && !back ? cleanText(T.data && T.data.studentName, NAME_MAX) || 'The student' : '';
    var says = it || gone ? [it && it.id, !!back, calls.length, T.id, it && it.data.studentName, gone].join('|') : '';
    Array.prototype.forEach.call(hosts, function (host) {
      if (host._says === says) return;
      host._says = says;
      var was = host.hidden;
      while (host.firstChild) host.removeChild(host.firstChild);
      host.hidden = !it && !gone;
      if (gone) {
        // The pupil has gone: this call is offered an end, and the next pupil their turn.
        host.appendChild(el('span', 'consultAskingWords', gone + ' is not there any more.' + (it ? ' ' + (cleanText(it.data.studentName, NAME_MAX) || 'A student') + ' is asking for help.' : '')));
        if (calls.length > 1) host.appendChild(el('span', 'consultAskingMore', '+ ' + (calls.length - 1) + ' more'));
        host.appendChild(btn(it ? 'End and join' : 'End the call', 'btnPrimary', function () { if (it) openRoom(it.id, true); else leaveRoom(true); },
          it ? 'End this call and join the one who is waiting' : 'End this call'));
      } else if (it) {
        var who = cleanText(it.data.studentName, NAME_MAX) || 'A student';
        var words = el('span', 'consultAskingWords', '🙋 ' + who + (back ? ' has asked again from a new page' : T.id ? ' is also asking' : ' is asking for help'));
        words.setAttribute('role', 'status');
        host.appendChild(words);
        if (calls.length > 1) host.appendChild(el('span', 'consultAskingMore', '+ ' + (calls.length - 1) + ' more'));
        host.appendChild(btn(back ? 'Reconnect' : 'Join', 'btnPrimary', function () { openRoom(it.id); },
          back ? 'Join ' + who + ' on the new page' : T.id ? 'Join ' + who + '. The student you are with is asked to wait' : 'Join this consult now'));
      }
      if (T.root && was !== host.hidden && T.root.contains(host)) { sizeStage(); renderViewBox(); }
    });
  }

  /* Under the header, and under a worksheet's toolbar: over them a card took the
     teacher's way to everything else, and a press on it there did nothing. */
  function placeAlerts() {
    if (!W.root) return;
    var under = 0, high = global.innerHeight || 0;
    ['#app > header', '#wsTop'].forEach(function (sel) {
      var n = global.document.querySelector(sel), r = n && n.getBoundingClientRect();
      if (r && r.height > 0) under = Math.max(under, r.bottom);
    });
    W.root.style.setProperty('--under', Math.round(Math.max(0, Math.min(under, high * 0.4))) + 'px');
    if (W.placing) return;
    W.placing = true;
    global.addEventListener('resize', placeAlerts);
    global.document.addEventListener('scroll', placeAlerts, { capture: true, passive: true });
  }
  function narrow() { return !!(global.matchMedia && global.matchMedia('(max-width: 640px)').matches); }
  function renderAlerts() {
    if (!global.document || !global.document.body) return;
    renderAsking();
    var list = admin() ? alertList() : [];
    updateTitle(list.length);
    syncLogButton();
    if (list.length < 2) W.all = false;
    if (!list.length) {
      if (W.root && W.root.parentNode) W.root.parentNode.removeChild(W.root);
      W.root = null;
      return;
    }
    if (!W.root || !W.root.isConnected) {
      W.root = el('div', 'consultAlerts');
      W.root.id = 'consultAlerts';
      W.root.setAttribute('role', 'alert');
      global.document.body.appendChild(W.root);
    }
    placeAlerts();
    while (W.root.firstChild) W.root.removeChild(W.root.firstChild);
    // On a phone one card is as wide as the screen, and four were all of it, header and all.
    var most = narrow() ? (W.all ? list.length : 1) : ALERT_SHOW_MAX;
    list.slice(0, most).forEach(function (item) {
      W.root.appendChild(item.kind === 'question' ? questionCard(item) : callCard(item));
    });
    if (list.length > most && narrow()) {
      W.root.appendChild(btn('+' + (list.length - most) + ' more', 'btnGhost consultAlertAll consultAlertMoreBtn', function () { W.all = true; renderAlerts(); }, 'Show everybody who is waiting'));
    } else if (list.length > most) {
      var more = list.length - most;
      W.root.appendChild(el('div', 'consultAlertMore', '+ ' + more + ' more waiting — hide one to see the next'));
    }
    // A hidden card is never lost: every call and question is in the list.
    if (global.ConsultAnswer && typeof global.ConsultAnswer.openLog === 'function') {
      var all = btn('📚 All consults', 'btnGhost consultAlertAll', onLogButton, 'Every call and question, including the ones you hid');
      W.root.appendChild(all);
    }
  }

  function hideCard(item) { W.dismissed[item.key] = true; renderAlerts(); }

  function callCard(item) {
    var card = el('div', 'consultAlert');
    var top = el('div', 'consultAlertTop');
    top.appendChild(el('span', 'consultIcon', '🙋'));
    var words = el('div', 'consultAlertWords');
    words.appendChild(el('b', '', (cleanText(item.data.studentName, NAME_MAX) || 'A student') + (item.data.teacherLeft ? ' is waiting for you to come back' : ' is asking for help')));
    words.appendChild(el('span', 'consultAlertWhere', [consultSummary(item.data), consultAgo(now() - stampMs(item.data.at))].filter(Boolean).join(' · ')));
    top.appendChild(words);
    card.appendChild(top);
    var row = el('div', 'consultRow');
    row.appendChild(btn('Join', 'btnPrimary', function () { openRoom(item.id); renderAlerts(); }, 'Join this consult now'));
    var api = answerApi();
    if (api && typeof api.askLater === 'function') {
      var later = btn('✋ Not now', 'btnGhost consultNotNow', async function () {
        later.disabled = true;
        var ok = false;
        try { ok = await api.askLater(item.id); } catch (e) { ok = false; }
        if (ok) { W.dismissed[item.key] = true; renderAlerts(); }
        else later.disabled = false;
      }, 'Ask them to show you the question instead — you answer it later with a recording');
      row.appendChild(later);
    }
    row.appendChild(btn('Hide', 'btnGhost', function () { hideCard(item); }, 'Hide this pop-up — the email still has the link'));
    card.appendChild(row);
    return card;
  }

  function questionCard(item) {
    var CA = global.ConsultAnswer && global.ConsultAnswer.pure;
    var w = CA && typeof CA.questionWords === 'function'
      ? CA.questionWords(item.data)
      : { title: (cleanText(item.data.studentName, NAME_MAX) || 'A student') + ' left a question', where: consultSummary(item.data), text: '' };
    var ago = CA && typeof CA.questionAgo === 'function' ? CA.questionAgo(now() - itemAt(item)) : consultAgo(now() - itemAt(item));
    var card = el('div', 'consultAlert consultAlertQ');
    var top = el('div', 'consultAlertTop');
    top.appendChild(el('span', 'consultIcon', '📝'));
    var words = el('div', 'consultAlertWords');
    words.appendChild(el('b', '', w.title));
    words.appendChild(el('span', 'consultAlertWhere', [w.where, ago].filter(Boolean).join(' · ')));
    // What the student wrote, painted as text and cut short on the card;
    // the recorder shows all of it.
    if (w.text) {
      var short = w.text.length > 140 ? w.text.slice(0, 139).trim() + '…' : w.text;
      words.appendChild(el('span', 'consultAlertQText', '“' + short + '”'));
    }
    top.appendChild(words);
    card.appendChild(top);
    var row = el('div', 'consultRow');
    var api = answerApi();
    if (api) {
      row.appendChild(btn('📝 Answer', 'btnPrimary', function () { takeSound('call'); api.open(item.id); }, 'Write on their page and record your answer'));
    }
    row.appendChild(btn('Hide', 'btnGhost', function () { hideCard(item); }, 'Hide this for now — it stays in your list'));
    card.appendChild(row);
    return card;
  }

  function updateTitle(n) {
    if (!global.document) return;
    var t = global.document.title || '';
    var base = t.replace(/^🙋 \(\d+\) /, '');
    global.document.title = n > 0 ? '🙋 (' + n + ') ' + base : base;
  }

  /* Two soft notes, so a teacher in another window hears it. A browser that
     refuses sound without a tap simply stays quiet; the pop-up is the alert. */
  function chime() {
    try {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return;
      var ac = W.ac || (W.ac = new AC());
      if (ac.state === 'suspended' && ac.resume) ac.resume().catch(function () {});
      [[880, 0], [1320, 0.16]].forEach(function (n) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, ac.currentTime + n[1]);
        g.gain.exponentialRampToValueAtTime(0.18, ac.currentTime + n[1] + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + n[1] + 0.32);
        o.connect(g); g.connect(ac.destination);
        o.start(ac.currentTime + n[1]); o.stop(ac.currentTime + n[1] + 0.35);
      });
    } catch (e) {}
  }

  /* ===================================================================
     The link, the account and the wiring
     =================================================================== */
  var pendingJoin = '';
  function takeParam() {
    try {
      var id = readConsultParam(global.location && global.location.search);
      if (!id) return;
      pendingJoin = id;
      // Read ONCE and taken off the address bar, the rule `?ws=` follows: a
      // reload must not rejoin a consult that has ended.
      var url = new URL(global.location.href);
      url.searchParams.delete('consult');
      global.history.replaceState(null, '', url.pathname + (url.search || '') + url.hash);
    } catch (e) {}
  }

  var lastUid = null;
  function authChanged(u) {
    var uid = u ? u.uid : '';
    if (uid !== lastUid) {
      // One account's consult is never the next person's.
      if (S.id || S.asking || calling() || S.mic) { sayBye(); resetStudent(true); }
      if (T.id) teardownRoom();
      stopWatcher();
      W.dismissed = {}; W.seenIds = {}; HEARD = {};
      // Answers waiting for the last account, and a recorder open for it,
      // are never the next person's either.
      replyWatchStop();
      try { if (global.ConsultAnswer && typeof global.ConsultAnswer.stop === 'function') global.ConsultAnswer.stop(); } catch (e) {}
    }
    lastUid = uid;
    syncButton();
    if (!u) {
      if (pendingJoin) toast('Sign in as the teacher to join the consult.', 7000);
      return;
    }
    if (admin() && !practice()) {
      startWatcher();
      if (pendingJoin) { var id = pendingJoin; pendingJoin = ''; openRoom(id); }
      else roomRecover();
    } else {
      // A student (or the teacher practising as one): the answers to the
      // questions they left come back here, whichever device they asked on.
      if (!admin() && R.uid !== u.uid) { replyWatchStart(u); mineRecover(u); }
      if (pendingJoin) {
        pendingJoin = '';
        toast('That consult link is for the teacher.', 6000);
      }
    }
  }

  function wire() {
    var b = $('consultBtn');
    if (b && !b._consultWired) { b._consultWired = true; b.addEventListener('click', onButton); }
    var lb = $('consultLogBtn');
    if (lb && !lb._consultWired) { lb._consultWired = true; lb.addEventListener('click', onLogButton); }
    if (!wire.done) {
      wire.done = true;
      global.addEventListener('pagehide', function () { studentPageHide(); teacherPageHide(); });
      // The answer recorder has just been put on the screen (consult-answer.js).
      if (global.document) global.document.addEventListener('consult-answer-open', renderAsking);
      if (global.document) global.document.addEventListener('pointerdown', function (e) {
        // Not under a press on his answer: that card stands on this one, on a phone, and moved from under the finger.
        if (S.status === 'waiting' && S.panel && !S.panel.contains(e.target) && !(R.root && R.root.contains(e.target))) foldWait();
      }, true);
      global.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        if (S.asking || calling()) closeAsk();
      });
    }
    syncButton();
  }

  var pure = {
    ENDPOINT: ENDPOINT, JOIN_BASE: JOIN_BASE, COLLECTION: COLLECTION,
    WAIT_FRESH_MS: WAIT_FRESH_MS, SEEN_FRESH_MS: SEEN_FRESH_MS, STROKE_MAX_POINTS: STROKE_MAX_POINTS,
    INK_COLORS: INK_COLORS, INK_WIDTHS: INK_WIDTHS, INK_W_MIN: INK_W_MIN, INK_W_MAX: INK_W_MAX,
    MIRROR_LONG: MIRROR_LONG, SNAP_MAX_CHARS: SNAP_MAX_CHARS,
    consultIdOk: consultIdOk, consultLink: consultLink, readConsultParam: readConsultParam,
    cleanText: cleanText, clamp01: clamp01, decimate: decimate, packPoints: packPoints, unpackPoints: unpackPoints,
    inkColorOk: inkColorOk, inkWidth: inkWidth, strokeIdOk: strokeIdOk, cleanStroke: cleanStroke, strokePathD: strokePathD,
    packCandidate: packCandidate, unpackCandidates: unpackCandidates, needsAnswer: needsAnswer, stampMs: stampMs,
    consultFresh: consultFresh, heardNote: heardNote, consultWaited: consultWaited, samePupil: samePupil, consultAgo: consultAgo, consultSummary: consultSummary, subjectWord: subjectWord,
    mirrorSize: mirrorSize, fitStage: fitStage, normFromRect: normFromRect, visibleBox: visibleBox,
    parseMessage: parseMessage, cleanView: cleanView, paperOf: paperOf, sameView: sameView, strokeOnView: strokeOnView,
    statusWords: statusWords, notifyWords: notifyWords, rid: rid,
    NAV_ZOOM_MIN: NAV_ZOOM_MIN, NAV_ZOOM_MAX: NAV_ZOOM_MAX, NAV_PAN_MAX: NAV_PAN_MAX, NAV_FRESH_MS: NAV_FRESH_MS,
    NAV_STEP: NAV_STEP, NAV_DOC_MS: NAV_DOC_MS,
    cleanNav: cleanNav, navFresh: navFresh, zoomPercent: zoomPercent, stepPage: stepPage,
    navMerge: navMerge, pinchSpan: pinchSpan, clampPanelPos: clampPanelPos,
    QUESTION_MAX: QUESTION_MAX, LATER_NUDGE_MS: LATER_NUDGE_MS, ALERT_SHOW_MAX: ALERT_SHOW_MAX,
    qBoxFrom: qBoxFrom, qClean: qClean, roomGoneText: roomGoneText
  };

  global.TutorConsult = {
    pure: pure,
    wire: wire,
    authChanged: authChanged,
    syncButton: syncButton,
    openRoom: openRoom,
    leaveRoom: leaveRoom,
    startConsult: startConsult,
    endStudent: endStudent,
    hush: hush,
    place: screenMoved,
    kidChanged: kidChanged,
    // Read-only views of the two sides, for the harness and the console.
    state: function () {
      return {
        student: { id: S.id, status: S.status, rev: S.rev, strokes: Object.keys(S.strokes).length, live: Object.keys(S.live).length,
          connection: S.pc ? S.pc.connectionState : '', mic: !!micTrack(), micOn: !!S.micOn, asking: S.asking, calling: calling() },
        teacher: { id: T.id, rev: T.rev, strokes: Object.keys(T.strokes).length, connection: T.pc ? T.pc.connectionState : '',
          channel: T.channel ? T.channel.readyState : '', view: T.view, mode: T.mode },
        waiting: waitingList().map(function (w) { return w.id; }),
        questions: alertList().filter(function (w) { return w.kind === 'question'; }).map(function (w) { return w.id; }),
        picking: S.pick ? { page: S.pick.page, box: S.pick.box, form: S.pick.form, sending: S.pick.sending } : null,
        replies: R.items.map(function (x) { return x.id; })
      };
    },
    _internals: { S: S, T: T, W: W, renderStudentInk: renderStudentInk, renderAlerts: renderAlerts, drawMirror: drawMirror,
      onOwn: onOwn, onRoomDoc: onRoomDoc, notifyTeacher: notifyTeacher, currentView: currentView, takeParam: takeParam,
      pendingJoin: function () { return pendingJoin; },
      R: R, guardedUpdate: guardedUpdate, startPick: startPick, stopPick: stopPick, sendQuestion: sendQuestion,
      renderReplies: renderReplies, replyWatchStart: replyWatchStart, alertList: alertList, answerApi: answerApi }
  };

  takeParam();
  if (global.document) {
    if (global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', wire);
    else wire();
  }
})(typeof window !== 'undefined' ? window : globalThis);
