/* 🔗 SIGNED IN BY THE CLASS LINK OR PIN (v1.96.0)
   ------------------------------------------------------------------------
   Every child on the centre's /office roster has a personal live-class link
   and a four-number PIN (Ans Key v1.210.0). The SAME link, opened here as
   `…/tutor/?pass=<code>`, or the same PIN typed on the sign-in card, signs the
   child in as THEMSELVES — no Google account, no first-sign-in questions — and
   Study Buddy shows their own level and subjects, read from /office.

   How, and why each step is there:
   1. The page signs in ANONYMOUSLY first, only so it has an ID token to send:
      Ans Key's `ansKeyLiveClass` service checks the ID token and App Check on
      every request. The auth hook in index.html ignores an anonymous user
      (`OfficePass.busy()` says it is ours; one left over is signed out).
   2. `{action:'study', code|pin}` goes to the SERVER, which checks the code's
      MAC and generation (a ↻ New link kills the old one) or the PIN (counted:
      five wrong an hour per device, thirty in all), writes the child's roster
      row from /office (`studentProfiles/office-<family>-<child>`, merge) and
      mints a custom token for that uid with `officePass: true`.
   3. The throwaway anonymous account is deleted and the custom token signs in.
      From then on it is an ordinary Firebase session, remembered by the
      browser like any sign-in, and Sign out ends it.

   Somebody already signed in is asked first, and stays signed in until the
   server has said yes to the link (`whoIsHere`).

   Nothing here decides who the child is: the code and the PIN are only ever
   checked by the server. A link is taken off the address bar the moment it is
   read, so a reload or a shared screenshot of the address carries nothing.
   Everything on screen is written with textContent.                       */
(function (global) {
  'use strict';

  var ENDPOINT = 'https://us-central1-mathgen--app.cloudfunctions.net/ansKeyLiveClass';
  var WAIT_LIBS_MS = 12000;
  var CALL_MS = 20000;
  var WAIT_AUTH_MS = 10000;
  var CODE_RE = /^[A-Za-z0-9-]{1,60}_[A-Za-z0-9-]{1,60}\.\d{1,6}\.[A-Za-z0-9_-]{8,64}$/;

  /* ---------------- pure ---------------- */
  function str(v) { return v == null ? '' : String(v); }
  function cleanCode(v) {
    var c = str(v).trim();
    return CODE_RE.test(c) ? c : '';
  }
  function cleanPin(v) { return str(v).replace(/\D+/g, '').slice(0, 4); }
  function pinReady(v) { return /^\d{4}$/.test(str(v)); }
  // `?pass=<code>` (also `&pass=`); the first readable one wins.
  function passFromSearch(search) {
    var q = str(search).replace(/^\?/, '');
    if (!q) return '';
    var out = '';
    q.split('&').forEach(function (part) {
      if (out) return;
      var i = part.indexOf('=');
      if (i < 0 || part.slice(0, i) !== 'pass') return;
      var v = part.slice(i + 1);
      try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { v = ''; }
      out = cleanCode(v);
    });
    return out;
  }
  // The address with `pass` taken off and everything else kept.
  function stripPass(href) {
    var h = str(href);
    var hashAt = h.indexOf('#');
    var hash = hashAt >= 0 ? h.slice(hashAt) : '';
    var base = hashAt >= 0 ? h.slice(0, hashAt) : h;
    var qAt = base.indexOf('?');
    if (qAt < 0) return h;
    var keep = base.slice(qAt + 1).split('&').filter(function (part) {
      return part && part.split('=')[0] !== 'pass';
    });
    return base.slice(0, qAt) + (keep.length ? '?' + keep.join('&') : '') + hash;
  }
  // A refusal from the server, in the words a child can act on.
  function errorWords(code, message) {
    var m = str(message).trim();
    if (m) return m;
    switch (code) {
      case 'pass_unknown': return 'That link is not working any more. Ask your teacher for a new one.';
      case 'pin_unknown': return 'That PIN is not right. Check the four numbers your teacher gave you.';
      case 'pin_wait': return 'Too many wrong PINs. Wait an hour, or open your personal link instead.';
      case 'not_on_roster': return 'Your name is not on the class list this month. Ask your teacher.';
      case 'app_check_required': return 'Refresh the page and try again.';
      case 'offline': return 'No connection. Check the wifi and try again.';
      case 'slow': return 'That took too long. Check the wifi and try again.';
      default: return 'Could not sign you in just now. Try again in a moment.';
    }
  }
  // Whose link it is, as the account id the server makes from it.
  function codeUid(code) {
    var who = str(code).split('.')[0].split('_');
    return who.length === 2 ? 'office-' + who[0] + '-' + who[1] : '';
  }
  /* A refusal of the server's that says the link or the PIN itself is no good
     (or that it could not be asked) — as opposed to one about who is asking. */
  function finalRefusal(code) {
    return ['pass_unknown', 'pin_unknown', 'pin_wait', 'not_on_roster', 'offline', 'slow'].indexOf(str(code)) >= 0;
  }
  var pure = { codeUid: codeUid, finalRefusal: finalRefusal, cleanCode: cleanCode, cleanPin: cleanPin, pinReady: pinReady, passFromSearch: passFromSearch,
    stripPass: stripPass, errorWords: errorWords, ENDPOINT: ENDPOINT };

  /* ---------------- the sign-in ---------------- */
  var S = { busy: false, status: '', bad: false, seq: 0, pin: '', opening: false, look: false };

  /* WHILE A LINK IS BEING OPENED the page says so in place of the sign-in card. On a phone the
     card's Google button filled the screen and these words were under it, so a parent pressed
     Google and landed in a second, empty account. A link that opened stays "opening" until its
     child is on the page, or for a while at most: the card always comes back. */
  var openingTimer = null;
  function openingFor(ms) {
    S.opening = ms > 0;
    clearTimeout(openingTimer);
    if (ms > 0) openingTimer = setTimeout(function () { openingFor(0); }, ms);
    if (!global.currentUser && typeof global.renderAuth === 'function') global.renderAuth();
  }
  function opening() {
    if (S.opening && global.currentUser) { S.opening = false; clearTimeout(openingTimer); }
    return S.opening;
  }

  function authOf() { return global.auth || null; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function libsReady() {
    var until = Date.now() + WAIT_LIBS_MS;
    while (Date.now() < until) {
      if (authOf() && typeof global.liveAppCheckToken === 'function') return true;
      await sleep(150);
    }
    return !!authOf() && typeof global.liveAppCheckToken === 'function';
  }
  /* Whoever was signed in last time is only known once Firebase has read it
     back: until its first answer `currentUser` is null for everybody. */
  var firstAnswer = null;
  function whoIsHere() {
    var auth = authOf();
    if (!firstAnswer && auth && typeof auth.onAuthStateChanged === 'function') {
      firstAnswer = new Promise(function (res) {
        var off = auth.onAuthStateChanged(function () { res(); setTimeout(function () { if (typeof off === 'function') off(); }, 0); }, function () { res(); });
      });
    }
    return Promise.race([firstAnswer || Promise.resolve(), sleep(WAIT_AUTH_MS)]).then(function () { return auth && auth.currentUser; });
  }
  // Only words of ours reach a child: a browser's or Firebase's own message is for the console.
  function refusal(code, message) {
    var e = new Error(errorWords(code, message));
    e.code = code; e.ours = true;
    return e;
  }
  function wordsOf(e) {
    if (e && e.ours) return e.message;
    console.warn('class sign-in', e);
    return errorWords(/network|offline/i.test(str(e && e.code)) || global.navigator && global.navigator.onLine === false ? 'offline' : '');
  }
  function say(text, bad) {
    S.status = str(text); S.bad = !!bad;
    paint();
  }
  async function postStudy(user, payload) {
    var tokens = await Promise.all([user.getIdToken(), global.liveAppCheckToken().catch(function (e) {
      console.warn('class sign-in: app check', e); throw refusal('app_check_required');
    })]);
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, CALL_MS) : null;
    try {
      var res;
      try { res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tokens[0], 'X-Firebase-AppCheck': tokens[1] },
        body: JSON.stringify(payload),
        signal: ctl ? ctl.signal : undefined
      }); } catch (e) { throw refusal(e && e.name === 'AbortError' ? 'slow' : 'offline'); }
      var data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      if (!res.ok || !data || !data.token) {
        var err = data && data.error || {};
        throw refusal(err.code || 'failed', err.message);
      }
      return data;
    } finally { if (timer) clearTimeout(timer); }
  }

  // `what` is { code } or { pin }.
  async function signInWith(what) {
    if (S.busy) return false;
    var code = what && what.code ? cleanCode(what.code) : '';
    var pin = what && what.pin != null ? cleanPin(what.pin) : '';
    if (!code && !pinReady(pin)) { say(what && what.code ? errorWords('pass_unknown') : 'Type the four numbers of your PIN.', true); return false; }
    var payload = code ? { action: 'study', code: code } : { action: 'study', pin: pin };
    S.busy = true;
    var seq = ++S.seq, done = false;
    if (code) openingFor(60000);
    say(code ? 'Opening your Study Buddy…' : 'Checking your PIN…', false);
    var anon = null;
    function tell(words) {
      S.look = true;
      say(words, true);
      // The card with the message on it is not on screen while somebody is signed in, and a link's
      // refusal must be seen by whoever opened it, wherever the card stands.
      if ((current || code) && typeof global.toast === 'function') global.toast(words, code ? 8000 : 6000);
    }
    var current = null;
    try {
      if (!(await libsReady())) throw refusal('failed', 'Study Buddy is still loading. Refresh the page and try again.');
      var auth = authOf(), data = null;
      current = await whoIsHere();
      if (current && current.isAnonymous) current = null;
      if (current) {
        if (code && current.uid === codeUid(code)) { done = true; say('', false); return true; }   // their own link again
        var who = current.displayName || current.email || 'the student signed in now';
        if (!global.confirm('Sign out ' + who + ' and sign in with this ' + (code ? 'link' : 'PIN') + '?')) { say('', false); return false; }
        // Checked before anybody is signed out: a dead link must not cost them their place.
        try { data = await postStudy(current, payload); }
        catch (e) { if (finalRefusal(e.code)) throw e; data = null; }
        if (seq !== S.seq || !auth.currentUser || auth.currentUser.uid !== current.uid) return false;
        if (!data) await auth.signOut();
      }
      if (!data) {
        var cred = auth.currentUser && auth.currentUser.isAnonymous ? { user: auth.currentUser } : await auth.signInAnonymously();
        anon = cred && cred.user;
        if (!anon) throw refusal('failed');
        data = await postStudy(anon, payload);
        if (seq !== S.seq) return false;
        // Somebody signed in with Google while this was being checked: the device is
        // theirs now. (Deleting the anonymous account would sign THEM out, so it is left.)
        if (auth.currentUser && auth.currentUser.uid !== anon.uid) { say('', false); return false; }
        // The anonymous account was only ever a way to ask; it is not kept.
        try { await anon.delete(); } catch (e) { /* signing in below replaces it anyway */ }
        anon = null;
      }
      await auth.signInWithCustomToken(data.token);
      done = true;
      S.pin = '';
      var me = data.me || {};
      say('', false);
      if (typeof global.toast === 'function') global.toast('Welcome, ' + (me.name || 'there') + '! You are signed in.', 4000);
      return true;
    } catch (e) {
      if (seq === S.seq) tell(wordsOf(e));
      return false;
    } finally {
      var left = anon && authOf().currentUser;
      if (left && left.uid === anon.uid) { try { await anon.delete(); } catch (x) { try { await authOf().signOut(); } catch (y) {} } }
      if (seq === S.seq) S.busy = false;
      if (code) openingFor(done ? 15000 : 0);
      paint();
    }
  }

  /* ---------------- the card ---------------- */
  var mountEl = null;
  function node(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function paint() {
    if (!mountEl) return;
    while (mountEl.firstChild) mountEl.removeChild(mountEl.firstChild);
    var box = node('div', 'opBox');
    box.appendChild(node('div', 'opHead', '🔢 Have a PIN from your teacher?'));
    box.appendChild(node('p', 'opSub', 'Type the four numbers on your class card, or scan its 📖 Study Buddy code. No Google account needed.'));
    var row = node('div', 'opRow');
    var input = node('input', 'opPin');
    input.type = 'text'; input.inputMode = 'numeric'; input.autocomplete = 'one-time-code';
    input.maxLength = 4; input.placeholder = '0000'; input.value = S.pin;
    input.setAttribute('aria-label', 'Your four-number PIN');
    input.disabled = S.busy;
    var go = node('button', 'btn btnPrimary opGo', S.busy ? 'Signing in…' : 'Go');
    go.type = 'button';
    go.disabled = S.busy || !pinReady(S.pin);
    input.addEventListener('input', function () {
      var v = cleanPin(input.value);
      if (v !== input.value) input.value = v;
      S.pin = v;
      go.disabled = S.busy || !pinReady(v);
    });
    input.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter' && pinReady(S.pin)) signInWith({ pin: S.pin });
    });
    go.addEventListener('click', function () { signInWith({ pin: S.pin }); });
    row.appendChild(input); row.appendChild(go);
    // Above the box they type in: under it, a phone's keyboard hides it.
    if (S.status) {
      var st = node('p', 'opStatus' + (S.bad ? ' bad' : ''), S.status);
      st.setAttribute('role', S.bad ? 'alert' : 'status');
      box.appendChild(st);
    }
    box.appendChild(row);
    mountEl.appendChild(box);
    shown();
  }
  // What went wrong is brought into view once, as soon as the card is on the screen.
  function shown() {
    var st = S.look && mountEl && mountEl.querySelector('.opStatus.bad');
    if (!st || !st.getClientRects().length) return;
    S.look = false;
    st.scrollIntoView({ block: 'center' });
  }
  function mount(el) { mountEl = el || null; paint(); }

  /* ---------------- ?pass= on arrival ---------------- */
  function boot() {
    var loc = global.location;
    if (!loc) return;
    var code = passFromSearch(loc.search);
    if (!code && /[?&]pass=/.test(str(loc.search))) {
      try { global.history.replaceState(null, '', stripPass(loc.href)); } catch (e) {}
      S.look = true;
      say(errorWords('pass_unknown'), true);
      // The card with those words on it is not on the page of somebody signed in.
      if (typeof global.toast === 'function') global.toast(errorWords('pass_unknown'), 8000);
      return;
    }
    if (!code) return;
    // Off the address bar first: a reload must not sign in again, and the
    // address shown (or shared) no longer carries the child's link.
    try { global.history.replaceState(null, '', stripPass(loc.href)); } catch (e) {}
    signInWith({ code: code });
  }

  global.OfficePass = {
    pure: pure, mount: mount, boot: boot, signInWith: signInWith,
    busy: function () { return S.busy; }, opening: opening, shown: shown
  };
  if (typeof document !== 'undefined') {
    // Known from the address before anything is drawn: Firebase can answer "nobody" before `boot`.
    if (global.location && passFromSearch(global.location.search)) S.opening = true;
    var slot = function () { var el = document.getElementById('officePassSlot'); if (el) mount(el); boot(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', slot);
    else slot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
