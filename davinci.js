/* =====================================================================
   📷 DA VINCI: A PAPER WORKSHEET UNDER A CAMERA               (v1.124.0)
   ---------------------------------------------------------------------
   The student writes on real paper. Da Vinci looks at it through a webcam
   (a laptop's own, one on a stand, a pocket gimbal camera plugged in as a
   webcam), turns what it sees into a flat, upright page on the worksheet
   screen, and Study Buddy does there what it does with any worksheet:
   marks it, shows the model answers on it, gives hints, talks about it and
   files the mistakes. Both apps have it, because papers.html is index.html.

   WHO DOES WHAT
     davinci-page.js    where the page is in a picture, and how sure that is
     pagewise-scan.js   makes, sizes and turns canvases (Pagewise's own file)
     davinci-core.js    the rest of the working out: true shape, which way
                        up, what is new, whether a hand is in the way
     davinci.js         THIS FILE: the camera, the four-second look, the
                        panel on the screen, what is sent and when, and the
                        clean-up
     index.html         the worksheet itself: the scan is opened as a
                        worksheet with no document behind it (search
                        `📷 DA VINCI, THE WORKSHEET SIDE`)

   THE PROMISES, AND WHERE EACH ONE IS KEPT
     1. NEVER VIDEO. The camera's picture is only ever drawn to a canvas, one
        still at a time (`grab`). There is no recorder and no peer connection
        in this file, and tools/davinci-suite.mjs fails if one appears.
     2. A STILL IS GONE AS SOON AS IT HAS BEEN LOOKED AT. `tick` makes it, and
        its `finally` empties it, whatever happened in between. Every canvas
        is written in the ledger (`Core.Ledger`), so "is anything left?" has
        an answer that can be tested.
     3. ONLY THE SHEET IS SENT, AND ONLY WHEN IT HAS CHANGED: the cut-out page,
        never the desk, the room or a face behind it. Every picture that goes
        to the AI passes `sending`, which puts it on the screen as it goes and
        in the list under "What has been sent".
     4. THE CAMERA IS OFF WHEN IT IS NOT IN USE: Stop, Close, leaving the
        worksheet, hiding the tab, another child or account, ten idle minutes,
        and the page going away all come to `cameraOff`, the one place a track
        is stopped.
     5. NO PAGE IS SAVED. The scan has no worksheet document, so no save can
        reach it. What is kept is each MISTAKE, with the part of the page its
        own question is on (index.html `scanCutAll`, v1.122.0). What this
        device remembers is which camera was picked and where its window was
        put, and nothing else.
     6. IT NEVER TOUCHES WHAT IS ALREADY SAVED. This file deletes canvases and
        nothing besides: no document, no file, no worksheet.
   ===================================================================== */
(function (root, factory) {
  var api = factory(typeof module === 'object' && module.exports ? require('./davinci-core.js') : root.DaVinciCore);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.DaVinci = api.create({});
    root.DaVinciKit = api;
  }
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';

  var VERSION = '1.126.0';
  var WINDOW_KEY = 'polymath.tutor.davinciWindow';     // where its window was put, on this device
  var CAMERA_KEY = 'polymath.tutor.davinciCamera';     // which camera was picked on this device
  var JPEG = 0.82;

  /* ================= THE WORDS =================
     Everything a student reads, in one place, so it can be checked in one
     place: plain, short, and never blaming them for what the light did. */
  var SAYS = {
    name: 'Da Vinci',
    beta: 'Beta',
    edges: 'Looking for your page. Point the camera at it. It can be upside down, at an angle or an open book.',
    unsure: 'I can’t see the whole page yet. Move the camera so all four corners show.',
    lost: 'I still can’t find the edges of the page. Move the camera so all four corners show, or set the edges yourself.',
    checking: 'New page. Checking the page…',
    refused: 'That picture did not show a whole, flat page, so I left it out. I am still looking.',
    refusedOften: 'I keep getting the edges of the page wrong. Move the camera so all four corners show, or set the edges yourself.',
    noAnswer: 'I could not check that page just now, and I am not sure of its edges. I will look again.',
    byHand: 'Using the edges you set. Keep the camera and the paper where they are.',
    byHandGone: 'The camera has moved, so I am finding the edges by myself again.',
    gone: 'You removed this page, so I am leaving it out. Press “Mark now” to bring it back.',
    removed: function (n) { return 'Page ' + n + ' is removed. Its marks are gone and nothing from it is kept.'; },
    whole: 'I can’t make out the edges, so I am using the whole picture.',
    small: 'I can see your worksheet, but it is small. Move the camera closer, or turn the paper sideways so it fills more of the picture.',
    blank: 'That sheet looks blank. Show me the side with the questions.',
    moving: 'Getting a clear picture…',
    covered: 'Carry on writing. I am reading around your hand.',
    same: 'Watching. Write an answer, or turn to another page.',
    more: 'Still watching.',
    seen: 'New writing seen. I will mark it in a moment.',
    full: 'That is the most pages I can hold in one go. Finish this scan first, then start another.',
    wayUp: 'I could not check which way up this page is. If it is the wrong way round, use the turn buttons.',
    reading: function (n) { return 'Chung GPT is marking page ' + n + '…'; },
    marked: function (n, got) {
      if (!got || !got.marked) return 'Page ' + n + ' is read. Nothing is answered on it yet.';
      return 'Page ' + n + ' is marked: ' + got.right + ' right' + (got.marked > got.right ? ', ' + (got.marked - got.right) + ' to look at again.' : '.');
    },
    markFail: function (n) { return 'Page ' + n + ' could not be marked just now. I will try again.'; },
    reads: function (n, of) { return 'Getting page ' + n + ' of ' + of + ' ready…'; },
    markStop: 'Marking is not getting through. I will try again in a minute, or tap “Mark now”.',
    budget: function (n) { return 'I have sent ' + n + ' pictures by myself this time. Tap “Keep going” if you want me to carry on.'; },
    off: {
      stop: 'The camera is off.',
      hidden: 'The camera is off while you are away from this tab. It comes back on when you do.',
      idle: 'The camera went off because nothing had changed for a while.',
      ended: 'The camera was unplugged or taken by another app.',
      who: 'The camera went off because somebody else is using the app now.',
      left: 'The camera is off.',
      finish: 'All pages are in, so the camera is off.'
    },
    fail: {
      insecure: 'This browser only lets a page use the camera on a secure address (https). Open the app from its usual link.',
      missing: 'This browser cannot use a camera here. Try Chrome, Edge or Safari, or open the app outside of the other app you are in.',
      denied: 'The camera is blocked for this page. Tap the camera or lock icon beside the web address, choose Allow, then press “Start camera” again.',
      none: 'No camera was found. Plug one in, or switch your pocket camera to webcam mode, then press “Start camera” again.',
      busy: 'Another app is using the camera. Close it (a video call, or the camera’s own app), then press “Start camera” again.',
      gone: 'That camera is not there any more. Pick another one.',
      other: 'The camera did not start. Unplug it, plug it in again, then press “Start camera”.'
    }
  };
  /* What the browser's refusal means to somebody holding a cable. */
  function whyCamera(e) {
    var n = String((e && e.name) || '');
    if (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError') return 'denied';
    if (n === 'NotFoundError' || n === 'DevicesNotFoundError') return 'none';
    if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError') return 'busy';
    if (n === 'OverconstrainedError' || n === 'ConstraintNotSatisfiedError') return 'gone';
    return 'other';
  }

  /* ================= A WORKSHEET MADE OF PHOTOGRAPHS =================
     The worksheet screen, the marking, the hints and the printing all ask a
     PDF page for five things. A scanned sheet answers the same five, off a
     canvas held in memory, so none of them had to be taught what a scan is.
     Emptied (`wipe`), a sheet draws white paper: a drawing that was on its way
     when the scan was closed finds nothing. */
  function ScanDoc(ledger, id) {
    this.id = id; this.ledger = ledger; this.sheets = []; this.scan = true;
  }
  Object.defineProperty(ScanDoc.prototype, 'numPages', { get: function () { return this.sheets.length; } });
  ScanDoc.prototype.add = function (canvas, points) {
    var sheet = new ScanSheet(this, this.sheets.length + 1, canvas, points);
    this.sheets.push(sheet);
    return sheet;
  };
  ScanDoc.prototype.getPage = function (n) {
    var s = this.sheets[n - 1];
    return s ? Promise.resolve(s) : Promise.reject(new Error('There is no page ' + n + ' in this scan.'));
  };
  ScanDoc.prototype.stamp = function (n) { var s = this.sheets[n - 1]; return s ? 'scan' + s.rev : ''; };
  ScanDoc.prototype.destroy = function () { this.dead = true;       // `scanOpen` asks: a scan closed while it was opening does not open
    this.sheets.forEach(function (s) { s.wipe(); }); return Promise.resolve(); };
  function ScanSheet(doc, num, canvas, points) {
    this.doc = doc; this.num = num; this.canvas = canvas; this.points = points; this.scan = true;
    this.rev = doc.revs = (doc.revs || 0) + 1;               // never the same twice in one scan: a number that is used again is not the page it was
  }
  ScanSheet.prototype.getViewport = function (o) { var k = (o && o.scale) || 1; return { width: this.points.w * k, height: this.points.h * k, scale: k }; };
  ScanSheet.prototype.render = function (o) {
    var ctx = o.canvasContext, v = o.viewport;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, v.width, v.height);
    if (this.canvas && this.canvas.width) { ctx.imageSmoothingQuality = 'high'; ctx.drawImage(this.canvas, 0, 0, Math.floor(v.width), Math.floor(v.height)); }
    return { promise: Promise.resolve(), cancel: function () {} };
  };
  ScanSheet.prototype.cleanup = function () {};
  ScanSheet.prototype.getTextContent = function () { return Promise.resolve({ items: [], styles: {} }); };
  ScanSheet.prototype.swap = function (canvas, points) {
    var was = this.canvas;
    this.canvas = canvas; this.rev = ++this.doc.revs;
    if (points) this.points = points;
    if (was && was !== canvas) this.doc.ledger.drop(was);
  };
  /* A page thrown away. The last one goes altogether and its number is free again; one with pages after it leaves its
     place empty, because every mark, hint and mistake of those pages is kept under their numbers. */
  ScanDoc.prototype.remove = function (num) {
    var s = this.sheets[num - 1];
    if (!s) return;
    s.wipe(); s.gone = true;
    while (this.sheets.length && this.sheets[this.sheets.length - 1].gone) this.sheets.pop();
  };
  ScanSheet.prototype.wipe = function () { if (this.canvas) this.doc.ledger.drop(this.canvas); this.canvas = null; this.rev++; };

  function newId(random) {
    var bytes = new Uint8Array(12), out = '';
    try { (random || crypto).getRandomValues(bytes); } catch (e) { for (var i = 0; i < 12; i++) bytes[i] = Math.random() * 256; }
    for (var j = 0; j < 12; j++) out += (bytes[j] % 36).toString(36);
    return 'davinci-' + out;
  }

  /* =====================================================================
     THE CONTROLLER. `env` is what the browser gives (so a test can give
     something else), `host` is what index.html gives (`init`), `view` is the
     panel on the screen.
     ===================================================================== */
  function create(env) {
    var host = null, view = null;
    var timers = env.timers || { set: function (f, ms) { return setTimeout(f, ms); }, clear: function (t) { clearTimeout(t); } };
    var now = env.now || function () { return Date.now(); };
    var limits = env.limits ? Object.assign({}, Core.LIMITS, env.limits) : Core.LIMITS;
    function media() { return env.media || (typeof navigator !== 'undefined' && navigator.mediaDevices) || null; }
    function secure() { return env.secure !== undefined ? env.secure : (typeof window === 'undefined' || window.isSecureContext !== false); }
    function hidden() { return env.hidden ? env.hidden() : (typeof document !== 'undefined' && document.hidden); }
    function store() { try { return env.store !== undefined ? env.store : localStorage; } catch (e) { return null; } }

    var ledger = new Core.Ledger();
    var watch = new Core.Watch(limits);
    watch.now = now;
    var S = fresh();
    function fresh() {
      return {
        phase: 'off',               // off | card | asking | on | paused (scan open, camera off) | closing
        gen: 0, who: '', doc: null, opened: false,
        stream: null, video: null, camera: '', cameras: [], timer: null,
        busy: false,                // a still is being looked at
        adding: false,              // a new sheet is being put the right way up
        auto: true, notes: true, manual: null, quad: null, lastAtSheet: null, misses: 0, how: '', took: 0, failAt: 0, score: '', lastTurn: 0, lastNum: 0,
        sureAt: 0, refusedRun: 0, noAnswers: 0, askAfter: 0, pageWaits: false, poor: 0, around: null, aroundOff: 0, laid: {},      // since when no page was found for sure; answers of “no page” running; edges set by hand: what lay round them
        waiting: {},                // page number → { since, quiet }: changed, and not read since
        reading: 0, sentAuto: 0, allowed: limits.autoPictures, lastAt: 0, fails: 0, askedMore: false,
        log: [], flying: 0, bytes: 0, looked: 0, activeAt: 0, status: '', kind: '', abort: null, filed: false, since: {}
      };
    }

    function init(h, v) {
      host = h;
      view = v || (typeof document !== 'undefined' && document.body ? createView(api, document) : null);
      return api;
    }
    function say(text, kind) { S.status = text; S.kind = kind || ''; draw(); }
    function draw() { if (view) { try { view.draw(state()); } catch (e) { console.warn('Da Vinci’s panel could not be drawn', e); } } }
    function pagesOf() { return S.doc ? S.doc.sheets.filter(function (s) { return !s.gone; }).length : 0; }
    function state() {
      return {
        phase: S.phase, on: S.phase === 'on', scan: !!S.doc && S.opened, pages: pagesOf(), status: S.status, kind: S.kind,
        auto: S.auto, notes: S.notes, manual: !!S.manual, quad: S.quad, cameras: S.cameras, camera: S.camera,
        waiting: Object.keys(S.waiting).length, reading: S.reading, flying: S.flying, log: S.log.slice(), bytes: S.bytes,
        sentAuto: S.sentAuto, allowed: S.allowed, needMore: S.sentAuto >= S.allowed && (S.pageWaits || S.auto && Object.keys(S.waiting).length > 0),
        files: !!S.files && !S.video, feeding: !!S.feeding, looked: S.looked, video: S.video, lastNum: S.lastNum, lastTurn: S.lastTurn, child: host && S.phase !== 'off' ? host.child() : '',
        busyMarking: !!(host && host.marking && host.marking()), adding: S.adding,
        stuck: S.phase === 'on' && !S.manual && !S.adding && (S.refusedRun >= 3 || now() - S.sureAt >= limits.lostMs)
      };
    }

    /* Whoever opened this has gone: another account, another child, or another worksheet on the screen. */
    function mine(gen) { return gen === S.gen && !!host && S.phase !== 'off' && host.who() === S.who; }

    /* ---- 1. THE CARD that says what will happen, before any camera is asked for ---- */
    function open() {
      if (!host) return false;
      if (S.phase === 'on' || S.phase === 'asking' || S.feeding) { draw(); return true; }
      if (S.phase === 'paused') { start(); return true; }
      var may = host.allowed();
      if (!may.ok) { host.toast(may.why, 6500); return false; }
      var gen = S.gen + 1;
      S = fresh(); watch.clear();                             // nothing of the scan before, or of whoever had it
      S.gen = gen; S.phase = 'card'; S.who = host.who(); S.camera = savedCamera();
      if (view) view.card(host.start());
      draw();
      return true;
    }
    function cancel() {
      if (S.phase !== 'card') return;
      S.gen++; S.phase = 'off';
      if (view) { view.cardShut(); view.undock(); }
      draw();
    }
    function savedCamera() { try { return (store() && store().getItem(CAMERA_KEY)) || ''; } catch (e) { return ''; } }
    function windowPlace(v) {
      try {
        if (v === undefined) { var p = JSON.parse((store() && store().getItem(WINDOW_KEY)) || 'null'); return p && isFinite(p.x) && isFinite(p.y) && isFinite(p.w) ? p : null; }
        if (store()) { if (v) store().setItem(WINDOW_KEY, JSON.stringify(v)); else store().removeItem(WINDOW_KEY); }
      } catch (e) { /* private window: it opens in its usual place */ }
      return null;
    }
    function keepCamera(id) { try { if (store()) store().setItem(CAMERA_KEY, id); } catch (e) { /* private window: picked again next time */ } }

    /* ---- 2. THE CAMERA ---- */
    async function start(choice) {
      if (!host || S.phase === 'on' || S.phase === 'asking' || S.phase === 'closing' || S.feeding) return false;
      var may = host.allowed();
      if (!may.ok) { host.toast(may.why, 6500); return false; }
      if (S.phase === 'off') { open(); return false; }
      if (host.who() !== S.who) { await close('who'); return false; }
      if (choice) S.choice = choice;
      var was = S.phase, gen = ++S.gen;
      S.phase = 'asking'; S.quad = null;
      say('Waiting for you to allow the camera…', 'wait');
      function no(why) {
        cameraOff();
        S.phase = was;
        say(SAYS.fail[why], 'bad');
        if (view && view.cameraFailed) view.cameraFailed(SAYS.fail[why]);
        return false;
      }
      if (!secure()) return no('insecure');
      if (!media() || !media().getUserMedia) return no('missing');
      var stream = null, wanted = S.camera;
      try {
        stream = await media().getUserMedia(asks(wanted));
      } catch (e) {
        // The camera picked last time is not plugged in today: any camera will do.
        if (gen === S.gen && wanted && whyCamera(e) !== 'denied' && whyCamera(e) !== 'busy') {
          S.camera = '';
          try { stream = await media().getUserMedia(asks('')); } catch (e2) { return gen === S.gen ? no(whyCamera(e2)) : false; }
        } else return gen === S.gen ? no(whyCamera(e)) : false;
      }
      // Stopped, or somebody else, while the browser was still asking: the camera goes straight off again.
      if (!mine(gen)) { stopTracks(stream); return false; }
      S.stream = stream;
      var track = stream.getVideoTracks()[0];
      if (!track) return no('none');
      stream.getVideoTracks().forEach(function (t) {
        t.onended = function () { if (gen === S.gen && S.stream === stream) stop('ended'); };
        t.onmute = function () { if (gen === S.gen && S.stream === stream) say('The camera has paused itself. Check it is still on and in webcam mode.', 'bad'); };
        t.onunmute = function () { if (gen === S.gen && S.stream === stream) say(SAYS.edges, 'look'); };
      });
      var set = track.getSettings ? track.getSettings() : {};
      if (set.deviceId) S.camera = set.deviceId;
      var video = S.video = env.video ? env.video() : document.createElement('video');
      video.muted = true; video.playsInline = true; video.autoplay = true;
      if (video.setAttribute) { video.setAttribute('playsinline', ''); video.setAttribute('aria-label', 'What the camera sees'); }
      try {
        video.srcObject = stream;
        await video.play();
      } catch (e) { return gen === S.gen ? no('other') : false; }
      if (!mine(gen)) { stopTracks(stream); return false; }
      S.phase = 'on'; S.activeAt = S.sureAt = now(); S.last = null;
      if (S.files) { S.files = false; S.auto = true; }        // 📄 a scan made from photos goes on under the camera, like any other
      watch.last = null;
      if (view) { view.cardShut(); view.dock(video); }
      say(SAYS.edges, 'look');
      cameras(gen);
      again(700);
      return true;
    }
    /* A picture as big as the camera has: a page is read off it. No sound is ever asked for. */
    function asks(id) {
      var v = { width: { ideal: 2560 }, height: { ideal: 1440 } };
      if (id) v.deviceId = { exact: id }; else v.facingMode = { ideal: 'environment' };
      return { audio: false, video: v };
    }
    async function cameras(gen) {
      try {
        var all = await media().enumerateDevices();
        if (gen !== S.gen) return;
        S.cameras = all.filter(function (d) { return d.kind === 'videoinput'; })
          .map(function (d, i) { return { id: d.deviceId, name: d.label || 'Camera ' + (i + 1) }; });
        draw();
      } catch (e) { /* no list: the one in use goes on working */ }
    }
    async function pickCamera(id) {
      if (!id || id === S.camera) return;
      S.camera = id; keepCamera(id);
      S.manual = null;                      // the edges set by hand belong to the other camera's picture
      if (S.phase === 'on') { cameraOff(); S.phase = S.doc || S.adding ? 'paused' : 'card'; await start(); }
      else draw();
    }
    function stopTracks(stream) { try { stream.getTracks().forEach(function (t) { t.onended = t.onmute = t.onunmute = null; t.stop(); }); } catch (e) { /* already gone */ } }
    /* THE ONE PLACE THE CAMERA GOES OFF. */
    function cameraOff() {
      timers.clear(S.timer); S.timer = null;
      if (S.stream) stopTracks(S.stream);
      S.stream = null;
      if (S.video) { try { S.video.pause(); } catch (e) {} try { S.video.srcObject = null; } catch (e) {} if (S.video.remove) S.video.remove(); }
      S.video = null; S.quad = null;
      watch.last = null;
      ledger.open.slice().forEach(function (o) { if (o.what === 'still') ledger.drop(o.canvas); });
    }
    function stop(why) {
      if (S.phase !== 'on' && S.phase !== 'asking') return;
      S.gen++;
      cameraOff();
      S.phase = S.doc || S.adding || why === 'hidden' ? 'paused' : 'card';      // (a first page on its way is a scan already)
      S.away = why === 'hidden' ? now() : 0;
      var text = SAYS.off[why] || SAYS.off.stop;
      say(text, why === 'stop' || why === 'finish' || !why ? '' : 'bad');
      if (S.phase === 'card') { S.phase = 'off'; watch.clear(); if (view) { view.cardShut(); view.undock(); } draw(); if (why && why !== 'stop') host.toast(text, 6000); }
    }

    /* ---- 3. THE LOOK, every second; less often on a device that takes long over one, so that the page stays quick ---- */
    function again(ms) {
      timers.clear(S.timer);
      if (S.phase !== 'on') return;
      var gen = S.gen;
      S.timer = timers.set(function () { if (gen === S.gen) tick().catch(function (e) { console.warn('Da Vinci: a look failed', e); }).then(function () { if (gen === S.gen) again(Math.max(limits.sampleMs, S.took * 4)); }); }, ms === undefined ? limits.sampleMs : ms);
    }
    /* What a look has to say, unless something matters more: a page on its way to be marked, marking that does not get
       through, or a question they have not answered. */
    function calm(text, kind) { if (!S.reading) { if (S.fails >= 3) say(SAYS.markStop, 'bad'); else if (S.askedMore) say(SAYS.budget(S.sentAuto), 'bad'); else say(text, kind); } }
    /* One still, off the camera's picture. It is counted from this moment and emptied by whoever asked for it. */
    function grab() {
      var v = S.video, w = v && v.videoWidth, h = v && v.videoHeight;
      if (!w || !h) return null;
      var c = ledger.take(host.scanner().resize(v, 2560), 'still');
      return { canvas: c, W: c.width, H: c.height, data: c.getContext('2d').getImageData(0, 0, c.width, c.height).data };
    }
    /* The sheet in this still, and how sure that is (Core.findSheet, davinci-page.js). */
    function sheetIn(still) {
      var e = Core.findSheet(still.data, still.W, still.H, { manual: S.manual, pages: watch.pages, last: S.lastAtSheet, before: watch.last, misses: S.misses });
      if (S.manual) return Core.fitTo(still.data, still.W, still.H, e, watch.pages, S.laid);
      // Whoever found it: corners no sheet could have are not corners. Then it is laid on the pages there are (Core.fitTo).
      if (!e || !Core.soundQuad(e.quad, still.W, still.H)) return null;
      return Core.fitTo(still.data, still.W, still.H, e, watch.pages, S.laid);
    }
    /* Edges set by hand are used for as long as the camera stays where it was, whatever page is laid there. */
    function handEdges(still) {
      if (!S.manual) return;
      var round = Core.surround(still.data, still.W, still.H, S.manual);
      if (!S.around) { S.around = round; S.aroundOff = 0; return; }
      S.aroundOff = Core.surroundMoved(S.around, round) ? S.aroundOff + 1 : 0;
      if (S.aroundOff >= 4) { S.manual = null; S.around = null; S.aroundOff = 0; S.sureAt = now(); watch.last = null; host.toast(SAYS.byHandGone, 5000); }
    }
    function sureOf(e) { return !e ? 0 : e.sure === undefined ? 1 : e.sure; }
    function idle() { return now() - S.activeAt > limits.idleMs; }
    async function tick(force) {
      if (S.phase !== 'on' || S.busy) return 'busy';
      if (hidden()) { stop('hidden'); return 'hidden'; }
      if (!mine(S.gen)) { await close('who'); return 'who'; }
      if (S.adding) return 'adding';
      var gen = S.gen, still = null, did = 'none', s = S, from = now();
      s.busy = true;
      try {
        still = grab();
        if (!still) { if (idle()) { stop('idle'); return 'idle'; } say('Waiting for the camera’s picture…', 'wait'); return 'wait'; }
        S.looked++;
        from = now();
        handEdges(still);
        var e = sheetIn(still);
        S.took = now() - from;                                // (what is done with it is added below)
        S.quad = sureOf(e) >= limits.keepSure ? e.quad : null;          // an outline it is not sure of is not drawn, either
        S.misses = S.quad ? 0 : S.misses + 1;
        S.how = e ? e.how : '';
        var out = watch.look(e || { why: 'edges' }, force), page = null;
        if (S.quad && out.act !== 'none' && out.why !== 'unsure' && out.why !== 'refused') S.sureAt = now();
        var lost = now() - S.sureAt >= limits.lostMs;
        /* A new outline costs a question, and those are counted like every other picture. After an answer of “no” the next
           question waits, whatever its outline is: a camera on something that is no page must not go on asking. */
        if (out.act === 'new' && !force && !e.byHand) {
          if (pagesOf() < limits.maxPages && S.sentAuto >= S.allowed) { out.act = 'hold'; out.why = 'budget'; S.pageWaits = S.askedMore = true; }
          else if (now() < S.askAfter) { out.act = 'hold'; out.why = 'refused'; }
        }
        // Read off the still, but not sharp: the page there is stays, and a new one waits for a better picture. Not for ever.
        if ((out.act === 'update' || out.act === 'better' || out.act === 'new' && pagesOf() < limits.maxPages) && !force) {
          var held = out.num && S.doc && S.doc.sheets[out.num - 1], at = out.act === 'new' && e.raw ? e.raw : e;
          page = cut(still, out.quad || at.quad, out.act === 'new' ? 0 : out.turn);
          var least = held ? held.crisp * 0.55 : Math.max(S.crispest || 0, limits.leastCrisp) * 0.6;
          S.crispest = Math.max((S.crispest || 0) * 0.9, page.crisp);
          if (page.crisp < least && ++S.poor <= limits.poorLooks) {
            ledger.drop(page.canvas); page = null;
            watch.told = null;
            out.act = 'hold'; out.why = 'moving';
          } else S.poor = 0;
        }
        if (out.num && S.quad) { S.lastNum = out.num; S.lastTurn = out.turn; S.lastAtSheet = { quad: e.quad, num: out.num, turn: out.turn }; }
        did = out.act === 'hold' ? out.why : out.act;
        if (out.act === 'none') { calm(lost && out.why === 'edges' ? SAYS.lost : SAYS[out.why], 'look'); }
        else if (out.why === 'budget') say(SAYS.budget(S.sentAuto), 'bad');
        else if (out.why === 'removed') { S.sureAt = now(); calm(SAYS.gone, 'look'); }
        else if (out.why === 'unsure' || out.why === 'refused') { S.coverAt = 0; calm(S.refusedRun >= 3 ? SAYS.refusedOften : out.why === 'refused' ? SAYS.refused : lost ? SAYS.lost : SAYS.unsure, 'look'); }
        else if (out.act === 'hold') { calm(SAYS[out.why], out.why === 'covered' ? 'hand' : 'look'); if (out.why !== 'covered') S.coverAt = 0; else { S.coverAt = S.coverAt || now(); if (now() - S.coverAt < 3 * 60000) S.activeAt = now(); } }      // somebody writing; not a book left lying on it
        else if (out.act === 'same') {
          S.coverAt = 0;
          if (S.waiting[out.num]) S.waiting[out.num].quiet = true;
          calm(S.waiting[out.num] ? SAYS.seen : S.score ? S.score + ' ' + SAYS.more : SAYS.same, 'good');
        }
        else if (out.act === 'update') {
          S.activeAt = now();
          paint(out.num, page || cut(still, e.quad, out.turn), out.light, out.under);
          calm(SAYS.seen, 'good');
          changed(out.num, out.quiet);
        }
        else if (out.act === 'better') {                      // the rest of the page came into the picture: the page is all of it now
          S.activeAt = now();
          if (!page) page = cut(still, out.quad, out.turn);
          if (host.inked && host.inked(out.num) || S.reading === out.num || host.marking && host.marking()) { ledger.drop(page.canvas); calm(SAYS.same, 'good'); did = 'same'; }
          else {
            S.doc.sheets[out.num - 1].crisp = page.crisp;
            S.doc.sheets[out.num - 1].swap(page.canvas, page.points);
            watch.hold(out.num, out.light); watch.last = null;
            S.lastAtSheet = { quad: out.quad, num: out.num, turn: out.turn };
            host.repaint(out.num, true);
            calm(SAYS.seen, 'good');
            changed(out.num, true);
          }
        }
        else if (out.act === 'new') {
          S.took = now() - from;
          if (pagesOf() >= limits.maxPages) { if (page) ledger.drop(page.canvas); say(SAYS.full, 'bad'); did = 'full'; }
          else {
            // On its side? That much can be told here. (Lines running down: a quarter turn back.)
            var find = e.raw || e, light = e.raw ? e.raw.light : out.light, lean = Core.linesRun(light) < 0 ? 3 : 0;
            if (!page) page = cut(still, find.quad, 0);
            if (lean) page = turned(page, lean);
            page.quad = find.quad; page.lean = lean; page.sure = sureOf(find); page.straight = find.straight; page.byHand = !!find.byHand;
            ledger.drop(still.canvas); still = null;          // the desk and the room are gone before anything is asked
            await addPage(gen, page, Core.turnLight(light, lean));
            did = 'new';
          }
        }
        if (S.phase === 'on' && gen === S.gen && idle()) { stop('idle'); return 'idle'; }
      } finally {
        if (still) ledger.drop(still.canvas);                 // whatever happened, the still is gone
        s.busy = false;                                       // (its own scan's: another may be open by now)
      }
      if (gen === S.gen && did !== 'new') S.took = Math.max(S.took, now() - from);
      if (gen === S.gen) { draw(); if (view && view.outline && S.phase === 'on') view.outline(state(), marksOnPreview()); }
      // Not waited for: the next look goes on while a page is being marked, so what is on the screen never stands still.
      if (gen === S.gen && !force) sendNext(gen).catch(function (e) { console.warn('Da Vinci: a page was not sent', e); });
      return did;
    }
    /* The page cut out of the still, flat, upright and in its true shape. (`asItIs`: all of a photo, or a PDF's page, which
       has the shape it has: a phone's 4 by 3 is not an A4 sheet seen at an angle.) */
    function cut(still, quad, turn, asItIs) {
      var size = asItIs ? sizeAsItIs(still.W, still.H) : Core.pageSize(Core.turnQuad(quad, turn), still.W, still.H, limits.pagePx);
      var c = ledger.take(host.scanner().canvas(size.w, size.h), 'page'), ctx = c.getContext('2d'), img = ctx.createImageData(size.w, size.h);
      img.data.set(Core.warp(still.data, still.W, still.H, quad, size.w, size.h, turn));
      ctx.putImageData(img, 0, 0);
      return { canvas: c, points: Core.pagePoints(size.ratio, size.a4), seen: size.seen, crisp: Core.crispness(img.data, size.w, size.h) };
    }
    function sizeAsItIs(W, H) {
      var k = Math.min(1, limits.pagePx / Math.max(W, H)), r = W / H;
      return { w: Math.max(32, Math.round(W * k)), h: Math.max(32, Math.round(H * k)), ratio: r, a4: Math.abs(Math.log(r < 1 ? r / Core.A4 : r * Core.A4)) < 0.012, seen: Math.max(W, H) };
    }
    function jpegOf(canvas, most, q) {
      var c = canvas, small = null;
      if (Math.max(c.width, c.height) > most) { small = c = ledger.take(host.scanner().resize(canvas, most), 'still'); }
      try { return c.toDataURL('image/jpeg', q || JPEG).split(',')[1] || ''; } finally { if (small) ledger.drop(small); }
    }
    /* A NEW SHEET. BEFORE it is put on the screen one question is asked about it, with a small picture of the cut-out and
       of nothing else: is this a whole, flat page, and which way up is it? (Pagewise asks the second half of that about a
       photograph.) A page that is turned down never reaches the worksheet: it has no number, it is not marked, and its
       outline is left alone for a while. No answer at all: a page the finder is sure of goes in as it was seen, the marking
       looks at it again and there are the turn buttons; any other is waited for. Edges set by hand are the student's
       word, and nobody's answer is put above that. */
    async function addPage(gen, page, light) {
      var s = S, answer = null, asked = true;
      s.adding = true;
      s.asking = typeof AbortController === 'function' ? new AbortController() : null;
      if (!page.given) say(SAYS.checking, 'wait');
      function gone() { return S !== s || s.phase === 'off' || s.phase === 'closing' || host.who() !== s.who; }
      function askAgain() { return addPage(gen, page, light); }
      try {
        s.sentAuto++;
        try { answer = await host.upright(jpegOf(page.canvas, limits.uprightPx, 0.75), s.asking && s.asking.signal); }
        catch (e) { asked = false; console.warn('Da Vinci: a new page was not checked', e); }
        // (Stopped meanwhile, the scan goes on without its camera. Closed, or somebody else's: there is no page.)
        if (gone()) { ledger.drop(page.canvas); return; }
        // (A plain number, or nothing, is an answer about which way up and no more.)
        var turn = answer && typeof answer === 'object' ? answer.turn : answer, no = !!answer && typeof answer === 'object' && (answer.page === false || answer.flat === false);
        if (typeof turn !== 'number') turn = null;
        /* 📄 A photo or a file they chose themselves is not turned away for how it was cut out: then all of the photo is the
           page. Only one that shows no school work at all, looked at whole, is left out. */
        if (no && page.given) {
          if (page.whole) { var all = page.whole(); ledger.drop(page.canvas); page = all; light = page.light; return await askAgain(); }
          if (answer.page !== false || page.file) no = false;
        }
        var doubtful = !page.given && !asked && (page.sure < 0.8 || (typeof page.straight === 'number' && page.straight < 0.6));
        if ((no || doubtful) && !page.byHand) {
          ledger.drop(page.canvas);
          if (page.given) return;
          s.refusedRun += no ? 1 : 0; s.noAnswers = no ? 0 : (s.noAnswers || 0) + 1;
          s.askAfter = now() + Math.min(20000, limits.checkGapMs * Math.pow(2, (no ? s.refusedRun : s.noAnswers) - 1));
          watch.refuse(light, page.quad, false, no ? s.refusedRun >= 3 ? limits.refusedLongMs : limits.refusedMs : limits.checkGapMs);
          watch.last = null; s.quad = null;
          if (s.phase === 'paused' && !s.doc && !s.away) { s.phase = 'off'; watch.clear(); if (view) { view.cardShut(); view.undock(); } }      // stopped while it was asked, and there is no scan to go back to
          say(!no ? SAYS.noAnswer : s.refusedRun >= 3 ? SAYS.refusedOften : SAYS.refused, 'look');
          return;
        }
        s.refusedRun = s.noAnswers = 0; s.askAfter = 0; s.activeAt = now();
        if (turn) { page = Object.assign(page, turned(page, turn)); light = Core.turnLight(light, turn); }
        if (!s.doc) s.doc = new ScanDoc(ledger, newId());
        var doc = s.doc, sheet = doc.add(page.canvas, page.points), num = sheet.num;
        sheet.seen = page.seen; sheet.crisp = page.crisp; sheet.unsure = turn === null;
        watch.hold(num, light); watch.last = null;
        s.lastNum = num; s.lastTurn = Core.turnOf(page.lean + (turn || 0));
        s.lastAtSheet = { quad: page.quad, num: num, turn: s.lastTurn };
        if (!s.opened) {
          var ok = await host.openScan(doc, s.choice || {});
          if (S !== s || s.phase === 'closing') { if (ok) host.wipe(doc); return; }      // closed in the meantime: nothing of it stays
          if (!ok) { await close('left'); return; }
          s.opened = true;
        } else host.addPage(num);
        if (host.shown) host.shown(num);
        changed(num, true);
        if (page.given) return;                               // (`feed` says how far it is, and marks them all together)
        if (sheet.unsure) { host.toast(SAYS.wayUp, 7000); say(SAYS.wayUp, 'bad'); }
        else if (sheet.seen < limits.leastPagePx) say(SAYS.small, 'bad');
        else say(s.how === 'whole' ? SAYS.whole : 'Page ' + num + ' is in. Marking it next.', 'good');
      } finally { s.adding = false; s.asking = null; if (S === s) s.sureAt = now(); }
    }
    /* 📄 PHOTOS AND FILES INSTEAD OF A CAMERA (v1.125.0, Papers' “Scan worksheet”). The same page finder, the same question
       about which way up, the same worksheet and the same clean-up; what it does not have is a camera. `source` is
       { count, get(i) }, and get(i) gives { canvas, file: true for a page of a PDF, which is a page already } or null when it
       cannot be opened. One is held at a time. When all are in, they are marked and the mistakes filed, without a press.
       Gives { ok, pages, bad: [i], left: [i], over, marked }. */
    async function feed(source, choice, told) {
      var out = { ok: false, pages: 0, bad: [], left: [], over: 0, marked: false };
      if (!host || S.phase === 'on' || S.phase === 'asking' || S.phase === 'closing' || S.adding) return out;
      var may = host.allowed();
      if (!may.ok) { host.toast(may.why, 6500); return out; }
      if (S.phase !== 'off') await close('left');
      var gen = S.gen + 1, s;
      S = fresh(); watch.clear();
      s = S; S.gen = gen; S.phase = 'paused'; S.who = host.who(); S.choice = choice || {}; S.files = S.feeding = true; S.auto = false; S.camera = savedCamera();
      function gone() { return S !== s || s.phase === 'off' || s.phase === 'closing' || host.who() !== s.who; }
      var most = Math.min(source.count, limits.maxPages);
      out.over = Math.max(0, source.count - most);
      for (var i = 0; i < most; i++) {
        var had = null, page = null, before = pagesOf();
        if (told) told(i + 1, most);
        say(SAYS.reads(i + 1, most), 'wait');
        await new Promise(function (r) { timers.set(r, 0); });       // the screen gets to say so before the working out begins
        try { had = await source.get(i); } catch (e) { console.warn('Da Vinci: a photo or a page could not be opened', e); }
        if (gone()) { empty(had); return out; }
        if (!had || !had.canvas) { out.bad.push(i); continue; }
        try { page = givenPage(had); }
        catch (e) { console.warn('Da Vinci: a photo could not be read', e); }
        finally { empty(had); }
        if (!page) { out.bad.push(i); continue; }
        await addPage(gen, page, page.light);
        if (gone()) return out;
        if (pagesOf() === before) out.left.push(i);
        if (s.opened && view) { view.dock(null); draw(); }     // the panel is there from the first page on: how far it is, and the way out
      }
      out.pages = pagesOf();
      if (!out.pages) { await close('empty'); return out; }
      out.ok = true;
      // A page whose way up could not be told is read by itself first: the marking says so when it lies the wrong way, and it is turned.
      var unsure = s.doc.sheets.filter(function (x) { return x.unsure && !x.gone; }).map(function (x) { return x.num; });
      for (var k = 0; k < unsure.length && !s.fails; k++) { await mark(unsure[k], gen); if (gone()) return out; }      // (no answer: `finish` asks for all of them, and says so)
      s.fails = 0; s.feeding = false;
      out.marked = await finish();
      return out;
    }
    /* One photo, or one page of a PDF, as a page: cut out along its edges when they are clear, or all of it. */
    function givenPage(had) {
      var c = ledger.take(host.scanner().resize(had.canvas, 2560), 'still'), still, ALL = [[0, 0], [1, 0], [1, 1], [0, 1]];
      empty(had);                                             // one of each at a time: an iPad has little room for pictures this size
      try { still = { W: c.width, H: c.height, data: c.getContext('2d').getImageData(0, 0, c.width, c.height).data }; }
      finally { ledger.drop(c); }                             // (from here on it is only numbers, and they go with the page)
      var whole = function () {
        var e = Core.findSheet(still.data, still.W, still.H, { manual: ALL }), p = cut(still, ALL, 0, true);
        var lean = had.file ? 0 : Core.linesRun(e.light) < 0 ? 3 : 0;
        if (lean) p = turned(p, lean);
        return Object.assign(p, { quad: ALL, lean: lean, sure: 1, given: true, file: !!had.file, light: Core.turnLight(e.light, lean) });
      };
      if (had.file) return whole();
      var e = Core.findSheet(still.data, still.W, still.H, {});
      if (!e || sureOf(e) < limits.keepSure || !Core.soundQuad(e.quad, still.W, still.H) || (typeof e.straight === 'number' && e.straight < limits.levelLeast)) return whole();
      var page = cut(still, e.quad, 0), lean = Core.linesRun(e.light) < 0 ? 3 : 0;
      if (lean) page = turned(page, lean);
      return Object.assign(page, { quad: e.quad, lean: lean, sure: sureOf(e), given: true, whole: whole, light: Core.turnLight(e.light, lean) });
    }
    function empty(had) { if (had && had.canvas) had.canvas.width = had.canvas.height = 0; }
    /* 🗑 A page that should not be there, thrown away by the student: its picture, its marks and what waited to be marked on
       it. What was filed from it is filed: that is in the mistake book, and is deleted there. */
    function removePage(num) {
      var sheet = S.doc && S.doc.sheets[num - 1];
      if (!S.opened || !sheet || sheet.gone || S.adding || S.feeding) return false;
      if (host.marking && host.marking()) { host.toast('One moment, the scan is being marked. Remove the page after that.', 4000); return false; }
      if (host.kept && host.kept(num)) { host.toast('This page is finished and its mistakes are saved. Delete them in the mistake book instead.', 6000); return false; }
      if (S.reading === num && S.abort) { try { S.abort.abort(); } catch (e) { /* it has just answered */ } }
      var held = watch.pages.find(function (p) { return p.num === num; });
      if (held) watch.refuse(held.light, null, true);         // not brought back a second later: “Mark now” does that
      watch.drop(num); watch.last = null; watch.fresh = null;
      delete S.waiting[num]; delete S.since[num];
      if (S.lastAtSheet && S.lastAtSheet.num === num) S.lastAtSheet = null;
      if (S.lastNum === num) { S.lastNum = 0; S.quad = null; }
      S.score = ''; S.laid = {};
      S.doc.remove(num);
      host.removePage(num);
      host.toast(SAYS.removed(num), 5000);
      say(SAYS.removed(num), 'good');
      return true;
    }
    /* A page turned on this device, with everything that knows which way it lies. */
    function rotateSheet(sheet, by) {
      var page = turned({ canvas: sheet.canvas, points: sheet.points }, by), held = watch.pages.find(function (p) { return p.num === sheet.num; });
      sheet.canvas = null;                                    // (already dropped by `turned`)
      sheet.swap(page.canvas, page.points);
      if (held) watch.hold(sheet.num, Core.turnLight(held.light, by));
      watch.last = null;
      if (S.lastAtSheet && S.lastAtSheet.num === sheet.num) S.lastAtSheet.turn = Core.turnOf(S.lastAtSheet.turn + by);
      host.repaint(sheet.num, true);
    }
    function turned(page, turn) {
      var c = ledger.take(host.scanner().rotate(page.canvas, turn), 'page');
      ledger.drop(page.canvas);
      return { canvas: c, points: turn % 2 ? { w: page.points.h, h: page.points.w } : page.points, seen: page.seen, crisp: page.crisp };
    }
    /* New writing: the same sheet, a newer picture, in the very same box, so every mark stays on its question. */
    function paint(num, page, light, under) {
      var sheet = S.doc && S.doc.sheets[num - 1];
      if (!sheet) { ledger.drop(page.canvas); return; }
      if (under && sheet.canvas) {                            // where a hand lies, the page keeps what was seen there before
        var ctx = page.canvas.getContext('2d'), n = Core.M, W = page.canvas.width, H = page.canvas.height, w = sheet.canvas.width, h = sheet.canvas.height;
        for (var y = 0; y < n; y++) for (var x = 0, from = -1; x <= n; x++) {
          var on = x < n && under[y * n + x];
          if (on && from < 0) from = x;
          if (!on && from >= 0) { ctx.drawImage(sheet.canvas, from * w / n, y * h / n, (x - from) * w / n, h / n, from * W / n, y * H / n, (x - from) * W / n, H / n); from = -1; }
        }
      }
      sheet.crisp = page.crisp;
      sheet.swap(page.canvas);
      watch.hold(num, light);
      host.repaint(num, false);
    }
    function changed(num, quiet) {
      var w = S.waiting[num];
      S.waiting[num] = { since: w ? w.since : now(), quiet: !!quiet };
      S.since[num] = true;                                    // to be marked again when a finished scan is finished again
      S.filed = false;
    }
    /* ⟲ ⟳ The student knows better. What was marked on it is read again: every place on it has moved. */
    function turnPage(num, by, byMarker) {
      var sheet = S.doc && S.doc.sheets[num - 1];
      by = Core.turnOf(by);
      if (!sheet || sheet.gone || !by || S.reading === num || (S.adding && !byMarker)) return false;
      if (host.marking && host.marking()) { host.toast('One moment, the scan is being marked. Turn the page after that.', 4000); return false; }
      rotateSheet(sheet, by);
      sheet.unsure = false;
      changed(num, true);
      draw();
      return true;
    }

    /* ---- 4. WHAT IS SENT ---- */
    async function sendNext(gen) {
      if (!S.opened || S.reading || S.adding || (host.marking && host.marking())) return;
      var pick = Core.nextToSend({
        auto: S.auto && (S.fails < 3 || now() - S.failAt >= limits.retryMs), busy: !!S.reading, sent: S.sentAuto, allowed: S.allowed, lastAt: S.lastAt, now: now(),
        waiting: Object.keys(S.waiting).map(function (n) { return Object.assign({ num: Number(n) }, S.waiting[n]); })
      }, limits);
      if (pick.why === 'budget' && !S.askedMore) { S.askedMore = true; say(SAYS.budget(S.sentAuto), 'bad'); }
      if (pick.send) { S.sentAuto++; await mark(pick.send, gen); }
    }
    async function mark(num, gen) {
      if (S.reading || !S.doc) return false;
      var was = S.waiting[num], doc = S.doc, sheet = doc.sheets[num - 1], s = S;
      delete S.waiting[num];
      S.reading = num; S.lastAt = now();
      S.abort = typeof AbortController === 'function' ? new AbortController() : null;
      say(SAYS.reading(num), 'send');
      var got = null;
      try { got = await host.look(num, S.abort && S.abort.signal); }
      catch (e) { console.warn('Da Vinci: page ' + num + ' was not marked', e); }
      finally { s.reading = 0; s.abort = null; }
      if (S !== s || S.doc !== doc || S.phase === 'off' || S.phase === 'closing' || host.who() !== S.who) return false;
      if (sheet.gone || doc.sheets[num - 1] !== sheet) { draw(); return false; }      // thrown away while it was being read
      if (got && got.sideways) {                              // turned once and still not upright: the student's eyes are better
        doc.sheets[num - 1].unsure = true;
        host.toast(SAYS.wayUp, 7000); say(SAYS.wayUp, 'bad');
        return false;
      }
      if (got && got.clockwise) {                             // the marker says it is lying the wrong way: turned, and read again
        if (turnPage(num, got.clockwise, true)) return mark(num, gen);
        S.waiting[num] = was || { since: now(), quiet: true };      // it could not be turned this second: it is read again
        return false;
      }
      if (got && got.ok) { S.fails = 0; S.activeAt = now(); S.score = SAYS.marked(num, got); say(S.score, 'good'); if (host.shown) host.shown(num); return true; }
      S.fails++; S.failAt = now();
      if (!S.waiting[num]) S.waiting[num] = was || { since: now(), quiet: true };
      say(S.fails >= 3 ? SAYS.markStop : SAYS.markFail(num), 'bad');
      return false;
    }
    /* “Mark now”: every page with something new on it, whether or not it marks by itself. */
    async function markNow() {
      if (!S.opened || S.reading || S.adding) return false;
      S.fails = 0;
      if (S.phase === 'on' && !S.busy) await tick(true);       // what is under the camera this second
      var list = Object.keys(S.waiting).map(Number).sort(function (a, b) { return a - b; });
      if (!list.length) { host.toast('Every page is already marked. Write a little more, then try again.', 4500); return false; }
      for (var i = 0; i < list.length; i++) if (S.waiting[list[i]] && !(await mark(list[i], S.gen))) return false;
      return true;
    }
    /* Every picture that leaves for the AI while a scan is open comes past here (index.html `askGemini`): it is
       said while it is on its way, and listed. The answer is a function to call when it has landed. */
    function sending(images, what) {
      if (S.phase === 'off' || !images || !images.length) return function () {};
      var bytes = 0, s = S;
      images.forEach(function (i) { bytes += Math.round(((i && i.data && i.data.length) || 0) * 3 / 4); });
      var row = { at: now(), what: what || 'Page picture', count: images.length, bytes: bytes, state: 'sending' };
      s.log.unshift(row);
      if (s.log.length > 60) s.log.length = 60;
      s.flying++; s.bytes += bytes;
      draw();
      return function (ok) { row.state = ok === false ? 'failed' : 'sent'; s.flying = Math.max(0, s.flying - 1); if (s === S) draw(); };
    }

    /* ---- 5. THE END OF IT ---- */
    async function finish() {
      if (!S.opened || !pagesOf()) return false;
      if (S.reading || S.adding || S.feeding) { host.toast('One moment, a page is still being marked.', 3500); return false; }
      if (S.phase === 'on') stop('finish');
      var mineNow = S, pagesNew = Object.keys(S.since).map(Number), waiting = S.waiting;
      S.waiting = {}; S.since = {};
      draw();
      var done = await host.finish(pagesNew);
      if (S !== mineNow || S.phase === 'off') return false;
      S.filed = !!done && !Object.keys(S.since).length;       // (something may have been written meanwhile)
      // A page that could not be read is still waiting, and the next Finish asks for it again.
      (host.unread ? host.unread() : []).forEach(function (n) { S.since[n] = true; S.waiting[n] = S.waiting[n] || { since: now(), quiet: true }; });
      if (done && Object.keys(S.since).length) say('Marked, but not every page could be read. Press Finish again to try the rest.', 'bad');
      else if (done) say('Finished. The mistakes are in the mistake book. Close the scan when you are done looking.', 'good');
      else { pagesNew.forEach(function (n) { S.since[n] = true; }); S.waiting = Object.assign(waiting, S.waiting); say('The marking did not finish. Check the connection, then press Finish again.', 'bad'); }
      return !!done;
    }
    /* Everything of this scan goes: the camera, the stills, the pages, the marks on the screen. What had been
       marked and not filed is handed over as words first. Called from every way out, and safe to call twice. */
    function close(why) {
      if (S.phase === 'off' || S.phase === 'closing') return Promise.resolve(false);      // (the clearing below leaves the worksheet, which comes back here)
      var had = S, open = S.opened, count = pagesOf();
      S.gen++;
      S.phase = 'closing';
      [S.abort, S.asking].forEach(function (a) { if (a) { try { a.abort(); } catch (e) {} } });
      cameraOff();
      var filed = null;
      try { if (open && !S.filed) filed = host.fileLoose(); } catch (e) { console.warn('Da Vinci: the last mistakes were not handed over', e); }
      try { if (open) host.wipe(S.doc); } catch (e) { console.warn('Da Vinci: the worksheet screen was not cleared', e); }
      if (S.doc) S.doc.destroy();
      ledger.dropAll();
      watch.clear();
      var gen = S.gen + 1, left = ledger.left();
      S = fresh(); S.gen = gen;
      if (view) { view.cardShut(); view.undock(); }
      draw();
      had.doc = null; had.video = null; had.log = [];
      if (open && host.closed) host.closed({ why: why || '', filed: filed, left: left, pages: count });
      return Promise.resolve(true);
    }

    /* The marks already on a page, over the moving picture: the student sees the tick on the paper itself. */
    function marksOnPreview() {
      if (!S.quad || !S.lastNum || !host.marksOn) return [];
      return host.marksOn(S.lastNum).map(function (m) {
        var p = Core.pageToFrame(S.quad, S.lastTurn, m.x, m.y);
        return p ? { x: p[0], y: p[1], sym: m.sym, cls: m.cls } : null;
      }).filter(Boolean);
    }

    var api = {
      VERSION: VERSION, init: init, open: open, cancel: cancel, start: start, stop: function () { stop('stop'); }, stopFor: stop,
      close: close, finish: finish, markNow: markNow, turn: turnPage, remove: removePage, pickCamera: pickCamera, sending: sending, state: state,
      tick: tick, feed: feed, active: function () { return S.phase !== 'off'; }, cameraOn: function () { return S.phase === 'on' || S.phase === 'asking'; },
      scanId: function () { return S.doc && S.opened ? S.doc.id : ''; },
      left: function (what) { return ledger.left(what); }, ledger: ledger, watch: watch,
      windowPlace: windowPlace,
      setAuto: function (v) { S.auto = !!v; S.fails = 0; draw(); },
      keepGoing: function () { S.allowed += limits.autoPictures; S.askedMore = S.pageWaits = false; say(SAYS.same, 'good'); },
      setNotes: function (v) { S.notes = !!v; if (host.notes) host.notes(); draw(); },
      notesOn: function () { return S.notes; },
      pageShown: function () { return host && host.pageShown ? host.pageShown() : 1; },
      setEdges: function (quad) { S.manual = quad || null; watch.handSet = !!quad; S.askAfter = 0; S.around = null; S.aroundOff = 0; S.refusedRun = 0; S.sureAt = now(); S.lastAtSheet = null; watch.last = null; watch.refused = watch.refused.filter(function (r) { return r.forGood; }); if (quad) say(SAYS.byHand, 'good'); else draw(); },
      unsure: function (num) { var s = S.doc && S.doc.sheets[num - 1]; return !!(s && s.unsure); },
      refresh: draw,
      hiddenNow: function () { if (S.phase === 'on' || S.phase === 'asking') stop('hidden'); },
      // Back on this tab: the camera they started, and did not stop, goes on where it was. Nothing to press.
      shownNow: function () { if (S.phase === 'paused' && S.away && now() - S.away < limits.idleMs) { S.away = 0; start(); } }
    };
    return api;
  }

  /* =====================================================================
     THE PANEL. Two things on the screen, both built here and nowhere else:

     the CARD   before the camera: what it does, what is sent, what is kept,
                the subject and the help level, and “Start camera”;
     the DOCK   while a scan is open: a red “Camera on” that cannot be missed,
                what the camera sees with the sheet outlined, what is being
                sent, and the buttons.

     Words from the AI or from a camera's name only ever go in as text.
     ===================================================================== */
  function createView(da, doc) {
    var card = null, dock = null, el = {}, picked = {}, setting = null, handles = null, place = null, win = doc.defaultView || (typeof window !== 'undefined' ? window : {});
    function make(tag, cls, text) { var n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
    function button(cls, text, run, title) {
      var b = make('button', cls, text);
      b.type = 'button';
      if (title) b.title = title;
      b.addEventListener('click', run);
      return b;
    }
    function field(label, options, value, on) {
      var l = make('label', 'dvField'), s = make('select', 'dvSelect');
      l.appendChild(make('span', 'dvFieldName', label));
      options.forEach(function (o) { var x = make('option', '', o.label); x.value = o.value; if (o.value === value) x.selected = true; s.appendChild(x); });
      s.value = value;
      s.addEventListener('change', function () { on(s.value); });
      l.appendChild(s);
      return { node: l, select: s };
    }

    function showCard(o) {
      cardShut();
      picked = { subject: o.subject, guidance: o.guidance, level: o.level };
      card = make('div', 'modalBack open dvCardBack');
      card.id = 'dvCard';
      var box = make('div', 'modalCard dvCard');
      box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'dvCardTitle');
      var h = make('h2', 'dvTitle', SAYS.name);
      h.id = 'dvCardTitle';
      h.appendChild(document.createTextNode(' ')); h.appendChild(make('span', 'dvBeta', SAYS.beta));
      box.appendChild(h);
      box.appendChild(make('p', 'dvLead', 'Press Start camera once. I take the pictures by myself, put each page on the screen, mark it, and mark it again as you write. Turn to another page and it is added.'));
      if (o.child) box.appendChild(make('p', 'dvFor', 'For ' + o.child + (o.paper ? ', on “' + o.paper + '”' : '')));
      else if (o.paper) box.appendChild(make('p', 'dvFor', 'On “' + o.paper + '”'));
      var row = make('div', 'dvRow');
      if (o.subjects.length) row.appendChild(field('Subject', o.subjects, o.subject, function (v) { picked.subject = v; }).node);
      if (o.locked) row.appendChild(make('p', 'dvNote', 'Help level: ' + o.lockedLabel + ' (set by ' + o.setBy + ')'));
      else row.appendChild(field('Help level', o.levels, o.guidance, function (v) { picked.guidance = v; }).node);
      box.appendChild(row);
      var list = make('ul', 'dvFacts');
      [
        'While the camera is on, I look at one still picture every ' + (Core.LIMITS.sampleMs < 1500 ? 'second' : Math.round(Core.LIMITS.sampleMs / 1000) + ' seconds') + '. That happens on this device, and no video is recorded or sent.',
        'When there is a new page or new writing, a picture of the page (or of all the camera sees, if I cannot make out its edges) goes over the internet to be marked by ' + o.engines + '. You will see every time that happens.',
        'Each still is deleted as soon as it has been looked at. The page pictures stay in this tab and are deleted when you close the scan.',
        'A question that goes wrong is kept in ' + (o.child ? o.child + '’s' : 'your') + ' mistake book, with the marks and its own part of the page, and ' + o.teacher + ' can see it. The rest of the page is not kept.',
        'That part goes to ChatGPT or Google Gemini once more, to set the question out and redraw its diagram in black and white. It is deleted when the mistake is.',
        'The AI companies may hold what they are sent for a while for safety checks: up to 30 days at OpenAI and 55 days at Google. Cover any name you do not want in the picture.'
      ].forEach(function (t) { list.appendChild(make('li', '', t)); });
      box.appendChild(list);
      el.cardSay = make('p', 'dvSay');
      el.cardSay.setAttribute('role', 'status'); el.cardSay.setAttribute('aria-live', 'polite');
      box.appendChild(el.cardSay);
      var foot = make('div', 'dvFoot');
      foot.appendChild(button('btn', 'Not now', function () { da.cancel(); }));
      el.go = button('btn btnPrimary', 'Start camera', function () { da.start(Object.assign({}, picked)); });
      el.go.id = 'dvStart';
      foot.appendChild(el.go);
      box.appendChild(foot);
      box.appendChild(make('p', 'dvTip', 'Tip: any camera your computer lists as a webcam will do, and it can look down at an angle. An open book, an upside-down page or a hand on the paper is fine.'));
      card.appendChild(box);
      card.addEventListener('click', function (e) { if (e.target === card) da.cancel(); });
      card.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); da.cancel(); } });
      doc.body.appendChild(card);
      if (el.go.focus) el.go.focus();
    }
    function cardShut() { if (card) card.remove(); card = null; el.cardSay = el.go = null; }

    function build() {
      if (dock) return;
      dock = make('section', 'dvDock');
      dock.id = 'dvDock';
      dock.setAttribute('aria-label', SAYS.name);
      var top = make('div', 'dvTop'), body = make('div', 'dvBody');
      top.title = 'Drag to move. Double-click to put it back.';
      el.grip = button('dvGrip', '⠿', function () {});
      el.grip.setAttribute('aria-label', 'Move this window. Drag its bar, or use the arrow keys. Home puts it back.');
      top.appendChild(el.grip);
      el.lamp = make('span', 'dvLamp');
      el.lamp.setAttribute('role', 'status'); el.lamp.setAttribute('aria-live', 'polite');
      top.appendChild(el.lamp);
      var called = make('b', 'dvName', SAYS.name + ' ');
      called.appendChild(make('span', 'dvBeta', SAYS.beta));
      top.appendChild(called);
      el.fold = button('dvFold', '–', function () { dock.classList.toggle('dvSmall'); el.fold.textContent = dock.classList.contains('dvSmall') ? '+' : '–'; settle(); }, 'Make this smaller or bigger');
      el.fold.setAttribute('aria-label', 'Make Da Vinci smaller or bigger');
      top.appendChild(el.fold);
      dock.appendChild(top);
      dock.appendChild(body);
      el.see = make('div', 'dvSee');
      el.lines = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      el.lines.setAttribute('class', 'dvLines'); el.lines.setAttribute('viewBox', '0 0 1000 1000'); el.lines.setAttribute('preserveAspectRatio', 'none'); el.lines.setAttribute('aria-hidden', 'true');
      el.see.appendChild(el.lines);
      el.pins = make('div', 'dvPins'); el.see.appendChild(el.pins);
      body.appendChild(el.see);
      el.say = make('p', 'dvSay'); el.say.setAttribute('role', 'status'); el.say.setAttribute('aria-live', 'polite');
      body.appendChild(el.say);
      el.send = make('p', 'dvSend'); body.appendChild(el.send);
      el.quick = button('btn btnSm btnPrimary dvQuick', '', edgesPress); el.quick.id = 'dvEdges'; el.quick.hidden = true; body.appendChild(el.quick);
      var row = make('div', 'dvBtns');
      el.cam = button('btn btnSm', '', function () { if (da.cameraOn()) da.stop(); else da.start(); }); el.cam.id = 'dvCam';
      el.mark = button('btn btnSm', 'Mark now', function () { da.markNow(); }); el.mark.id = 'dvMark';
      el.more = button('btn btnSm', 'Keep going', function () { da.keepGoing(); });
      row.appendChild(el.cam); row.appendChild(el.mark); row.appendChild(el.more);
      body.appendChild(row);
      el.auto = tick('Mark as I work', function (v) { da.setAuto(v); }); body.appendChild(el.auto.node);
      el.camera = field('Camera', [], '', function (v) { da.pickCamera(v); }); body.appendChild(el.camera.node);
      el.rest = make('details', 'dvRest'); el.rest.appendChild(make('summary', '', 'More options'));
      el.notes = tick('Model answers on the page', function (v) { da.setNotes(v); }); el.rest.appendChild(el.notes.node);
      var turns = make('div', 'dvBtns');
      turns.appendChild(button('btn btnSm', '⟲ Turn page', function () { da.turn(da.pageShown(), 3); }, 'Turn this page a quarter to the left'));
      turns.appendChild(button('btn btnSm', '⟳ Turn page', function () { da.turn(da.pageShown(), 1); }, 'Turn this page a quarter to the right'));
      el.rest.appendChild(turns);
      el.away = button('btn btnSm btnGhost', 'Remove this page', function () { da.remove(da.pageShown()); }, 'Take the page on the screen out of this scan, with its marks'); el.away.id = 'dvRemove'; el.rest.appendChild(el.away);
      el.edges = button('btn btnSm btnGhost', '', edgesPress); el.rest.appendChild(el.edges);
      el.log = make('details', 'dvLog'); el.logSum = make('summary', ''); el.logList = make('ol', ''); el.log.appendChild(el.logSum); el.log.appendChild(el.logList); el.rest.appendChild(el.log);
      body.appendChild(el.rest);
      var foot = make('div', 'dvBtns dvEnd');
      el.finish = button('btn btnSm btnPrimary', 'Finish and save mistakes', function () { da.finish(); }); el.finish.id = 'dvFinish';
      el.shut = button('btn btnSm', 'Close and delete pictures', function () { da.close('close'); }); el.shut.id = 'dvClose';
      foot.appendChild(el.finish); foot.appendChild(el.shut);
      body.appendChild(foot);
      movable(top);
      doc.body.appendChild(dock);
      place = da.windowPlace(); if (place) { dock.style.width = place.w + 'px'; settle(place); }
      if (win.addEventListener) win.addEventListener('resize', onResize);
      if (doc.body.classList) doc.body.classList.add('dvOn');
    }
    /* ---- THE WINDOW: dragged by its bar, resized by any corner, remembered on this device ----
       A finger, a pen, a mouse or the arrow keys. `place` is null until it has been moved: then the style sheet says where it is. */
    function screenOf() { var d = doc.documentElement || {}; return [d.clientWidth || win.innerWidth || 1024, d.clientHeight || win.innerHeight || 768]; }
    function settle(want) {
      if (!dock || !(want || place)) return;
      var v = screenOf(), box = dock.getBoundingClientRect(), r = want || { x: box.left, y: box.top, w: box.width };
      var fit = Core.windowFit({ x: r.x, y: r.y, w: r.w, h: box.height }, v[0], v[1]), s = dock.style;
      s.left = fit.x + 'px'; s.right = 'auto'; s.width = fit.w + 'px'; s.maxHeight = fit.most + 'px';
      s.top = fit.low ? 'auto' : fit.off + 'px'; s.bottom = fit.low ? fit.off + 'px' : 'auto';
      place = { x: fit.x, y: fit.y, w: fit.w };
    }
    function putBack() { place = null; ['left', 'right', 'width', 'maxHeight', 'top', 'bottom'].forEach(function (k) { dock.style[k] = ''; }); da.windowPlace(null); }
    function onResize() { settle(); }
    function pull(corner, from, dx, dy) {
      var v = screenOf(), w = Core.windowFit({ x: 0, y: 0, w: Core.windowPull(corner, dx, dy, from.width), h: 0 }, v[0], v[1]).w;
      if (corner.indexOf('w') >= 0) w = Math.min(w, from.right - 8); else w = Math.min(w, v[0] - from.left - 8);
      dock.style.width = w + 'px'; dock.style.maxHeight = v[1] - 16 + 'px';      // as wide as it will be, to see how tall that makes it
      var h = dock.getBoundingClientRect().height;
      settle({ x: corner.indexOf('w') >= 0 ? from.right - w : from.left, y: corner.indexOf('n') >= 0 ? from.bottom - h : from.top, w: w });
    }
    function dragged(node, start, move) {
      var on = null;
      node.addEventListener('pointerdown', function (e) {
        if (e.button || (e.target && e.target.closest && e.target.closest('.dvFold'))) return;
        on = { id: e.pointerId, x: e.clientX, y: e.clientY, from: dock.getBoundingClientRect() };
        e.preventDefault();
        if (node.setPointerCapture) node.setPointerCapture(e.pointerId);
        dock.classList.add('dvMoving');
      });
      node.addEventListener('pointermove', function (e) { if (on && e.pointerId === on.id) move(on.from, e.clientX - on.x, e.clientY - on.y); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
        node.addEventListener(n, function (e) { if (!on || e.pointerId !== on.id) return; on = null; if (dock) dock.classList.remove('dvMoving'); if (place) da.windowPlace(place); });
      });
    }
    function movable(bar) {
      dragged(bar, null, function (from, dx, dy) { if (place || Math.abs(dx) + Math.abs(dy) > 3) settle({ x: from.left + dx, y: from.top + dy, w: from.width }); });
      bar.addEventListener('dblclick', function (e) { if (!(e.target && e.target.closest && e.target.closest('.dvFold'))) putBack(); });
      function keys(node, act) {
        node.addEventListener('keydown', function (e) {
          var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
          if (e.key === 'Home') { e.preventDefault(); putBack(); return; }
          if (!d) return;
          e.preventDefault(); e.stopPropagation();
          act(dock.getBoundingClientRect(), d[0] * 24, d[1] * 24);
          da.windowPlace(place);
        });
      }
      keys(el.grip, function (from, dx, dy) { settle({ x: from.left + dx, y: from.top + dy, w: from.width }); });
      ['nw', 'ne', 'sw', 'se'].forEach(function (c) {
        var h = make(c === 'se' ? 'button' : 'span', 'dvCorner dv-' + c);
        if (c === 'se') { h.type = 'button'; h.setAttribute('aria-label', 'Resize this window. Drag a corner, or use the arrow keys.'); h.title = 'Drag to resize'; keys(h, function (from, dx, dy) { pull('se', from, dx, dy); }); }
        else h.setAttribute('aria-hidden', 'true');
        dragged(h, null, function (from, dx, dy) { pull(c, from, dx, dy); });
        dock.appendChild(h);
      });
    }
    function tick(label, on) {
      var l = make('label', 'dvTick'), i = make('input');
      i.type = 'checkbox';
      i.addEventListener('change', function () { on(i.checked); });
      l.appendChild(i); l.appendChild(make('span', '', label));
      return { node: l, input: i };
    }
    function undock() {
      edgesOff();
      if (dock) { dock.remove(); if (win.removeEventListener) win.removeEventListener('resize', onResize); }
      dock = null;
      if (doc.body.classList) doc.body.classList.remove('dvOn');
    }
    function showDock(video) { build(); if (!video) return; el.see.insertBefore(video, el.see.firstChild); video.className = 'dvVideo'; }

    function draw(s) {
      if (el.cardSay) {
        el.cardSay.textContent = s.phase === 'asking' || s.kind === 'bad' ? s.status : '';
        el.cardSay.classList.toggle('bad', s.kind === 'bad');
        el.go.disabled = s.phase === 'asking';
      }
      if (!dock) return;
      dock.classList.toggle('dvLive', s.on);
      dock.classList.toggle('dvSending', s.flying > 0);
      dock.classList.toggle('dvFiles', s.files);               // 📄 made from photos: no camera's picture to show
      el.lamp.textContent = s.files ? (s.feeding ? 'Reading your pages…' : s.busyMarking ? 'Marking…' : 'Your scan') : s.on ? '● Camera on' : s.phase === 'asking' ? 'Starting…' : '○ Camera off';
      el.lamp.className = 'dvLamp' + (s.on ? ' on' : '');
      el.see.classList.toggle('dvDark', !s.on);
      el.say.textContent = s.status;
      el.say.className = 'dvSay' + (s.kind ? ' ' + s.kind : '');
      el.send.textContent = s.flying ? '⬆ Sending a picture to be read…' : s.log.length ? pictures(s) + ' sent so far. Nothing is being sent now.' : 'Nothing has been sent.';
      el.cam.textContent = s.on || s.phase === 'asking' ? '■ Stop camera' : '● Start camera';
      el.cam.disabled = s.phase === 'closing';
      el.mark.disabled = !s.scan || !!s.reading || s.busyMarking;
      el.mark.textContent = s.reading ? 'Marking page ' + s.reading + '…' : 'Mark now';
      el.more.hidden = !s.needMore;
      el.auto.input.checked = s.auto; el.notes.input.checked = s.notes;
      el.finish.disabled = !s.scan || !!s.reading || s.busyMarking || s.feeding;
      el.edges.textContent = setting ? 'Use these edges' : s.manual ? 'Find the edges for me' : 'Set the page edges myself';
      el.edges.disabled = !s.on; el.edges.hidden = s.files;
      el.quick.hidden = !(s.on && (setting || s.stuck)); el.quick.textContent = el.edges.textContent;
      el.away.disabled = s.feeding; el.away.hidden = !s.scan || !s.pages; el.away.textContent = s.pages > 1 ? 'Remove page ' + da.pageShown() : 'Remove this page';
      var ids = s.cameras.map(function (c) { return c.id; }).join('|');
      el.camera.node.hidden = s.cameras.length < 2;
      if (el.camera.ids !== ids) {
        el.camera.ids = ids; el.camera.select.textContent = '';
        s.cameras.forEach(function (c) { var o = make('option', '', c.name); o.value = c.id; el.camera.select.appendChild(o); });
      }
      el.camera.select.value = s.camera;
      el.logSum.textContent = 'What has been sent (' + pictures(s) + ', ' + Core.sizeWords(s.bytes) + ')';
      el.logList.textContent = '';
      s.log.forEach(function (r) {
        el.logList.appendChild(make('li', '', new Date(r.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }) + ' · ' + r.what +
          (r.count > 1 ? ' (' + r.count + ' pictures)' : '') + ' · ' + Core.sizeWords(r.bytes) + ' · ' + (r.state === 'sending' ? 'on its way' : r.state === 'failed' ? 'no answer' : 'answered')));
      });
      if (!s.on) { el.pins.textContent = ''; el.lines.textContent = ''; edgesOff(); }
    }
    function pictures(s) { var n = s.log.reduce(function (a, r) { return a + r.count; }, 0); return n + (n === 1 ? ' picture' : ' pictures'); }

    /* The sheet's outline, and the marks, over what the camera sees. */
    function outline(s, marks) {
      if (!dock || setting) return;
      el.lines.textContent = ''; el.pins.textContent = '';
      if (!s.quad) return;
      var p = doc.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      p.setAttribute('points', s.quad.map(function (q) { return Math.round(q[0] * 1000) + ',' + Math.round(q[1] * 1000); }).join(' '));
      p.setAttribute('class', s.kind === 'good' || s.kind === 'send' ? 'good' : 'wait');
      el.lines.appendChild(p);
      (marks || []).forEach(function (m) {
        var b = make('b', 'dvPin ' + m.cls, m.sym);
        b.style.left = m.x * 100 + '%'; b.style.top = m.y * 100 + '%';
        el.pins.appendChild(b);
      });
    }

    /* ---- “Set the page edges myself”: a white desk, or paper that shows no edge ----
       Four handles on the camera's picture, for a finger, a pen or a mouse. They hold for as long as the camera stays where it is. */
    function edgesPress() { setting ? edgesDone() : da.state().manual ? da.setEdges(null) : edgesStart(); }
    function edgesStart() {
      var s = da.state(), q = s.quad || [[0.2, 0.08], [0.8, 0.08], [0.9, 0.92], [0.1, 0.92]];
      setting = q.map(function (p) { return [Math.min(1, Math.max(0, p[0])), Math.min(1, Math.max(0, p[1]))]; });      // a corner out of the picture could not be reached
      el.pins.textContent = '';
      handles = setting.map(function (p, i) {
        var h = make('button', 'dvHandle'); h.type = 'button';
        h.setAttribute('aria-label', ['Top left', 'Top right', 'Bottom right', 'Bottom left'][i] + ' corner. Drag it, or use the arrow keys.');
        function put() { h.style.left = p[0] * 100 + '%'; h.style.top = p[1] * 100 + '%'; shape(); }
        h.addEventListener('pointerdown', function (e) { e.preventDefault(); if (h.setPointerCapture) h.setPointerCapture(e.pointerId); h._down = true; });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { h.addEventListener(n, function () { h._down = false; }); });
        h.addEventListener('pointermove', function (e) {
          if (!h._down) return;
          var r = el.see.getBoundingClientRect();
          p[0] = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); p[1] = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)); put();
        });
        h.addEventListener('keydown', function (e) {
          var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
          if (!d) return;
          e.preventDefault(); e.stopPropagation();
          p[0] = Math.min(1, Math.max(0, p[0] + d[0] * 0.01)); p[1] = Math.min(1, Math.max(0, p[1] + d[1] * 0.01)); put();
        });
        el.see.appendChild(h);
        put();
        return h;
      });
      draw(da.state());
      if (handles[0].focus) handles[0].focus();
    }
    function shape() {
      el.lines.textContent = '';
      var g = doc.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      g.setAttribute('points', setting.map(function (q) { return Math.round(q[0] * 1000) + ',' + Math.round(q[1] * 1000); }).join(' '));
      g.setAttribute('class', 'good');
      el.lines.appendChild(g);
    }
    function edgesDone() { var q = setting; edgesOff(); if (Core.squareToQuad(q)) da.setEdges(q); draw(da.state()); }
    function edgesOff() { (handles || []).forEach(function (h) { h.remove(); }); handles = null; setting = null; }

    return { card: showCard, cardShut: cardShut, dock: showDock, undock: undock, draw: draw, outline: outline,
             cameraFailed: function () { if (el.go) el.go.disabled = false; } };
  }

  /* =====================================================================
     THE MODEL ANSWERS, WRITTEN ON THE PAGE. A layer of its own on the page's
     drawing: not the student's ink, so the marking never reads it back, the
     eraser never meets it and nothing saves it. Each stands beside the
     student's own answer on the emptiest paper near it.
     `items` [{ x, y (fractions), title, text, cls, open }]
     ===================================================================== */
  function drawNotes(svg, W, H, items, ink, doc) {
    var NS = 'http://www.w3.org/2000/svg';
    Array.prototype.slice.call(svg.querySelectorAll('g[data-dv]')).forEach(function (n) { n.remove(); });
    if (!items.length) return [];
    var size = Math.max(7.5, W / 66), wide = Math.min(W * 0.4, 230), per = Math.max(12, Math.floor((wide - 10) / (size * 0.52)));
    var want = items.map(function (it) {
      var text = String(it.text || '').trim();
      if (text.length > per * 6) text = text.slice(0, per * 6 - 1).replace(/\s+\S*$/, '') + '…';
      var lines = text.split('\n').reduce(function (n, l) { return n + Math.max(1, Math.ceil(l.length / per)); }, 0);
      var narrow = lines === 1 ? Math.max(size * 9, text.length * size * 0.56 + 12) : wide;
      return { x: it.x * W, y: it.y * H, w: Math.min(wide, narrow), h: lines * size * 1.3 + size * 1.5 + 6, text: text };
    });
    var keep = items.map(function (it) { return { x: it.x * W - 4, y: it.y * H - 12, w: 64, h: 24 }; });
    var put = Core.placeNotes(want, W, H, ink, keep);
    var g = doc.createElementNS(NS, 'g');
    g.setAttribute('data-dv', '1');
    put.forEach(function (b, i) {
      var it = items[i], line = doc.createElementNS(NS, 'line');
      line.setAttribute('x1', it.x * W + 6); line.setAttribute('y1', it.y * H);
      line.setAttribute('x2', Math.min(b.x + b.w, Math.max(b.x, it.x * W + 6))); line.setAttribute('y2', b.y > it.y * H ? b.y : b.y + b.h);
      line.setAttribute('class', 'dvTie ' + it.cls);
      g.appendChild(line);
      var fo = doc.createElementNS(NS, 'foreignObject');
      fo.setAttribute('x', b.x); fo.setAttribute('y', b.y); fo.setAttribute('width', b.w); fo.setAttribute('height', b.h);
      var d = doc.createElement('button');
      d.type = 'button'; d.className = 'dvAnswer ' + it.cls; d.style.fontSize = size + 'px'; d.title = 'Show how to do this one';
      var t = doc.createElement('b'); t.textContent = it.title;
      var w = doc.createElement('span'); w.textContent = want[i].text;      // the AI's words: text, never markup
      d.appendChild(t); d.appendChild(w);
      d.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      d.addEventListener('click', function (e) { e.stopPropagation(); it.open(); });
      fo.appendChild(d); g.appendChild(fo);
    });
    svg.appendChild(g);
    return put;
  }

  return { VERSION: VERSION, SAYS: SAYS, create: create, createView: createView, ScanDoc: ScanDoc, newId: newId, whyCamera: whyCamera, drawNotes: drawNotes };
});
