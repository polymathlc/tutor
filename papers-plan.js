/* =====================================================================
   💳 POLYMATH PAPERS: THE PLAN  (v1.123.0)
   ---------------------------------------------------------------------
   Zhi Kai, 31 December 2026:

     “I want to monetize it … Add a pricing column and a 7-day free trial.
      Let them key in their credit card information and let them agree to
      terms that after 7 days, if you do not end the subscription, you'll be
      charged … per month. Also, students that are in our
      polymathlc.com.sg/student, if they're under the approved list, they
      don't have to pay for the papers. All right, make that clear in the
      page.”  And last, on the price: “sorry change to $49.90 / mth”.

   LOADED BY papers.html ONLY (tools/papers-app.mjs), before the sign-in
   gate. Study Buddy never sees it.

   WHAT IT DRAWS
   • the two prices under the sign-in button: students free, everyone else
     7 days free and then the monthly price;
   • for a signed-in account that is not an approved student: the same two,
     then the terms with their tick box, then Stripe's own page for the card.
     It is drawn in the sign-in gate's pop-up (cer student/access-gate.js,
     POLYMATH_ACCESS_PLAN), where such an account always stopped;
   • “Plan and billing” in Papers' Menu: when the next payment is, cancel,
     keep, change the card. For a student: that Papers is free for them.

   WHAT IT DOES NOT DECIDE. Who is free, who has paid, the price, the dates
   and the words of the terms are all the server's (papersPlan, in polymathlc/cer
   shop-function/functions/papers-plan.js), and Papers' services ask again for
   themselves (functions/papers-plan-guard.js). Changing this file on a device
   opens nothing.

   THE CARD IS NEVER TYPED HERE. There is no field for one, and never may be.

   The pure half is exported for node: tools/papers-plan-tests.mjs.
   ===================================================================== */
(function (root) {
  'use strict';

  var VERSION = '1.128.1';
  var ENDPOINT = 'https://us-central1-mathgen--app.cloudfunctions.net/papersPlan';
  var SERVICES = 'https://us-central1-mathgen--app.cloudfunctions.net/';
  var STUDENT_PAGE = 'polymathlc.com.sg/student';
  var ANSWER_MS = 10000;
  var AWAY = 'papersPlanAway';            // this tab has gone to Stripe's page and may come back
  var HAD = 'papersPlanHad:';             // this account has had a plan: a dropped line is not an enrolment form

  /* ==================================================================
     PURE: which screen an answer of the server means
     ================================================================== */
  /* 'open' | 'choose' | '' for the gate. '' = the gate goes on as it always did. */
  function gateAnswer(said, had) {
    if (!said) return had ? 'choose' : '';
    if (said.access === 'member') return 'open';
    if (said.access !== 'none') return '';
    if (said.trouble) return 'choose';
    return said.ready || (said.plan && said.plan.state === 'owing') ? 'choose' : '';
  }
  /* What the pop-up shows: 'trouble' | 'owing' | 'offer'. */
  function screenOf(said) {
    if (!said || said.trouble || !(said.offer || said.plan)) return 'trouble';
    if (said.plan && said.plan.state === 'owing') return 'owing';
    return said.offer ? 'offer' : 'trouble';
  }
  /* The lines beside the tick box: what is paid, when, and how it stops. */
  function moneyLines(offer) {
    var trial = offer.kind === 'trial';
    return [
      ['Today', trial ? 'S$0.00' : offer.price],
      trial ? ['First payment', offer.price + ' on ' + offer.firstCharge] : ['Next payment', offer.price + ' in one month'],
      ['After that', offer.price + ' every month, until you cancel'],
      ['To cancel', 'Menu, then Plan and billing, then Cancel subscription' + (trial ? '. Cancel in the free trial and you pay nothing' : '')]
    ];
  }
  /* The plan in words, for “Plan and billing” and the line on the home screen. */
  function planWords(plan) {
    if (!plan) return { title: '', text: '' };
    if (plan.state === 'trial' && plan.ending) return { title: 'Free trial, cancelled', text: 'Papers stays open until ' + plan.untilWords + '. You will not be charged.' };
    if (plan.state === 'trial') return { title: 'Free trial', text: 'Free until ' + plan.untilWords + '. Your card is then charged ' + plan.price + ' every month until you cancel.' };
    if (plan.state === 'active' && plan.ending) return { title: 'Cancelled', text: 'Papers stays open until ' + plan.untilWords + '. No more payments will be taken.' };
    if (plan.state === 'active') return { title: plan.price + ' a month', text: 'Your next payment of ' + plan.price + ' is on ' + plan.untilWords + '.' };
    if (plan.state === 'owing') return { title: 'Payment needed', text: 'Your last payment of ' + plan.price + ' did not go through.' };
    return { title: 'Your plan has ended', text: 'Your saved papers and mistakes are still here, and open again when you subscribe.' };
  }
  function wrongWords(code) {
    return ({
      'sign-in-required': 'Your sign-in ran out. Sign out, sign in again, and try once more.',
      'offer-changed': 'The price or the terms on this page were out of date. Here they are as they stand now. Please read them again.',
      'already-opening': 'The card page is already opening. Wait a few seconds, then try again.',
      'already-subscribed': 'This account already has a plan.',
      'free-for-you': 'Papers is free for this account. There is nothing to pay.',
      'payment-owed': 'A payment on this account did not go through. Add another card to open Papers again.',
      'email-needed': 'This account has no email address, so a receipt could not reach you. Sign in with Google or an email address to subscribe.',
      'no-subscription': 'There is no plan running on this account.',
      'card-payments-off': 'Card payments are switched off just now. Please try again later, or WhatsApp us.'
    })[code] || 'That did not go through just now, and nothing was charged. Please try again in a moment.';
  }

  var pure = { VERSION: VERSION, gateAnswer: gateAnswer, screenOf: screenOf, moneyLines: moneyLines, planWords: planWords, wrongWords: wrongWords };
  if (typeof module !== 'undefined' && module.exports) module.exports = pure;
  if (typeof document === 'undefined' || root.POLYMATH_PAPERS_APP !== true) return;

  /* ==================================================================
     THE PAGE HALF
     ================================================================== */
  var realFetch = root.fetch.bind(root);
  var last = null, lastOf = '', person = null, note = '', gateTools = null, home = null;

  function make(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function button(cls, text, press) { var b = make('button', cls, text); b.type = 'button'; b.addEventListener('click', press); return b; }
  function read(store, key) { try { return root[store].getItem(key); } catch (e) { return null; } }
  function keep(store, key, value) { try { if (value === null) root[store].removeItem(key); else root[store].setItem(key, value); } catch (e) { /* private window */ } }
  function here() { return root.location.origin + root.location.pathname; }

  /** Asks the server. Resolves its answer, { error } when it refused, or null when it could not be asked. */
  function ask(user, body) {
    var stop = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = root.setTimeout(function () { if (stop) stop.abort(); }, body.action === 'status' ? ANSWER_MS : 3 * ANSWER_MS);
    return Promise.resolve(user ? user.getIdToken() : '').then(function (token) {
      var headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = 'Bearer ' + token;
      return realFetch(ENDPOINT, { method: 'POST', headers: headers, credentials: 'omit', cache: 'no-store', signal: stop ? stop.signal : undefined, body: JSON.stringify(body) });
    }).then(function (res) {
      return res.json().then(function (said) { return said && said.ok ? said : { error: (said && said.error) || 'unavailable' }; });
    }).catch(function () { return null; }).then(function (said) { root.clearTimeout(timer); return said; });
  }
  function take(user, said) {
    if (!said || said.error) return said;
    last = said; lastOf = user.uid;
    if (said.plan) keep('localStorage', HAD + user.uid, '1');
    document.documentElement.classList.toggle('papersMember', said.access === 'member');
    homeLine();
    return said;
  }
  function had(user) { return !!read('localStorage', HAD + user.uid); }

  /* ---------------- what the sign-in gate asks (POLYMATH_ACCESS_PLAN) ---------------- */
  var wasMember = false;
  root.POLYMATH_ACCESS_PLAN = {
    check: function (user) {
      person = user;
      var back = cameBack();
      return ask(user, { action: 'status', fresh: !!back }).then(function (said) {
        if (!said || said.error) { last = null; lastOf = ''; return gateAnswer(null, had(user)); }
        take(user, said);
        if (back === 'back') note = 'You are back from the card page. Nothing was charged.';
        else if (back === 'card' && said.plan && said.plan.state === 'owing') note = 'That card did not go through either. Please try another one.';
        else if (said.access !== 'none') note = '';
        return gateAnswer(said, false);
      });
    },
    draw: function (box, tools) { gateTools = tools; drawGate(box, tools); }
  };
  /* `?plan=done|card|back` is how Stripe's page sends them home. It is taken off the address at once. */
  var cameWith = '';
  (function () {
    var m = /[?&]plan=(done|card|back)\b/.exec(root.location.search);
    if (!m) return;
    cameWith = m[1];
    try { root.history.replaceState(root.history.state, '', root.location.href.replace(/([?&])plan=(done|card|back)&?/, '$1').replace(/[?&](#|$)/, '$1')); } catch (e) { /* the address keeps it: harmless */ }
  })();
  function cameBack() {
    var how = cameWith || (read('sessionStorage', AWAY) ? 'away' : '');
    cameWith = '';
    keep('sessionStorage', AWAY, null);
    return how;
  }
  /* An iPad's installed app opens Stripe beside itself, and the browser's Back may bring the old
     page back exactly as it was left: either way the account is looked at again. */
  function maybeBack() {
    if (document.visibilityState === 'hidden' || !read('sessionStorage', AWAY)) return;
    if (gateTools && phase() === 'plan') gateTools.recheck();
    else if (win && win.classList.contains('open')) openPlan();
  }
  document.addEventListener('visibilitychange', maybeBack);
  root.addEventListener('pageshow', function (e) { if (e.persisted) maybeBack(); });
  function phase() { try { return root.PolymathAccess.state.phase; } catch (e) { return ''; } }

  /* A service said this account needs a plan (the free days ran out with the page open). */
  root.fetch = function (url) {
    var said = realFetch.apply(root, arguments);
    var to = typeof url === 'string' ? url : (url && url.url) || '';
    if (to.indexOf(SERVICES) !== 0 || to.indexOf(ENDPOINT) === 0) return said;
    return said.then(function (res) {
      if (res.status === 402 && phase() === 'member' && root.PolymathAccess) root.setTimeout(root.PolymathAccess.recheck, 0);
      return res;
    });
  };

  /* ---------------- the two prices ---------------- */
  function points(list) { var u = make('ul', 'ppPoints'); list.forEach(function (t) { u.appendChild(make('li', '', t)); }); return u; }
  function priceCards(offer, studentButton, payButton) {
    var two = make('div', 'ppTwo'), free = make('section', 'ppCard ppFree'), pay = make('section', 'ppCard ppPay'), trial = offer.kind === 'trial';
    free.appendChild(make('h3', '', 'Polymath students'));
    free.appendChild(make('p', 'ppPrice', 'Free'));
    free.appendChild(make('p', 'ppUnder', 'No card needed'));
    free.appendChild(points(['For students approved at ' + STUDENT_PAGE, 'Sign in with the account the centre approved', 'Class PIN sign-in is free too']));
    if (studentButton) free.appendChild(studentButton);
    pay.appendChild(make('h3', '', 'Everyone else'));
    pay.appendChild(make('p', 'ppPrice', trial ? offer.trialDays + ' days free' : offer.price));
    pay.appendChild(make('p', 'ppUnder', trial ? 'then ' + offer.price + ' a month' : 'a month, starting today'));
    pay.appendChild(points(['Papers marked on screen by Chung GPT', 'Practice from your own mistakes', 'Up to ' + offer.students + ' students on one account', 'Cancel any time in Menu']));
    if (payButton) pay.appendChild(payButton);
    two.appendChild(free);
    two.appendChild(pay);
    return two;
  }

  /* Signed out: under the sign-in button. Shown only when the server says cards can be taken. */
  function drawSignedOut(said) {
    var card = document.getElementById('signedOutCard');
    if (!card || !said || !said.ready || !said.offer || document.getElementById('ppPrices')) return;
    var box = make('div', 'ppBox');
    box.id = 'ppPrices';
    box.appendChild(make('h2', 'ppTitle', 'What it costs'));
    box.appendChild(priceCards(said.offer));
    box.appendChild(make('p', 'ppSmall', 'Sign in first. If your account is not an approved student’s, you see the terms before you enter a card.'));
    card.appendChild(box);
  }

  /* ---------------- the gate's pop-up ---------------- */
  var agreed = false, busy = false, step = 'prices';
  function sheet(box) {
    // The pop-up is its own shadow root, so the page's stylesheet is asked for inside it too.
    var link = make('link'), mine = document.querySelector('link[href^="papers-plan.css"]');
    link.rel = 'stylesheet';
    link.href = mine ? mine.href : 'papers-plan.css';
    box.appendChild(link);
  }
  function say(box, text, bad) { if (!text) return; var p = make('p', bad ? 'ppSay ppBad' : 'ppSay', text); p.setAttribute('role', bad ? 'alert' : 'status'); box.appendChild(p); }
  function drawGate(box, tools) {
    var said = last && lastOf === (tools.user || {}).uid ? last : null, screen = screenOf(said), inner = make('div', 'ppGate');
    box.textContent = '';
    sheet(box);
    box.appendChild(inner);
    var again = function () { drawGate(box, tools); };
    if (screen === 'trouble') {
      inner.appendChild(make('h1', '', 'We could not check your plan'));
      say(inner, 'Nothing is lost and nothing was charged. Check your internet, then try again.');
      inner.appendChild(button('ppGo', 'Try again', tools.recheck));
      return;
    }
    if (screen === 'owing') {
      inner.appendChild(make('h1', '', 'Your last payment did not go through'));
      say(inner, note);
      inner.appendChild(make('p', 'ppText', 'Papers opens again as soon as it is paid. Your saved papers and mistakes are still here.'));
      inner.appendChild(make('p', 'ppText', 'When you add another card, the ' + said.plan.price + ' that is owed is charged to it straight away.'));
      say(inner, wrong, true);
      inner.appendChild(goButton('Add another card', 'Opening the card page…', function () { go(tools.user, { action: 'card' }, again); }));
      inner.appendChild(button('ppQuiet', 'Cancel subscription', function () { change(tools.user, 'cancel', function () { wrong ? again() : tools.recheck(); }, again); }));
      return;
    }
    var offer = said.offer;
    if (step === 'prices') {
      inner.appendChild(make('h1', '', said.plan ? 'Your plan has ended' : 'Two ways to use Polymath Papers'));
      say(inner, note);
      if (said.plan) inner.appendChild(make('p', 'ppText', planWords(said.plan).text));
      inner.appendChild(priceCards(offer,
        button('ppQuiet', tools.status === 'revoked' || tools.status === 'trialEnded' ? 'I am a student: ask for free access' : 'I am a student', function () { note = ''; tools.askFree(); }),
        button('ppGo', offer.kind === 'trial' ? 'Start ' + offer.trialDays + ' days free' : 'Subscribe', function () { step = 'terms'; wrong = ''; note = ''; again(); top(box); })));
      return;
    }
    inner.appendChild(make('h1', '', offer.kind === 'trial' ? 'Before you start your free trial' : 'Before you subscribe'));
    say(inner, wrong, true);
    var money = make('dl', 'ppMoney');
    moneyLines(offer).forEach(function (l) { money.appendChild(make('dt', '', l[0])); money.appendChild(make('dd', '', l[1])); });
    inner.appendChild(money);
    inner.appendChild(make('h2', 'ppTermsTitle', 'Terms'));
    var terms = make('ol', 'ppTerms');
    offer.terms.lines.forEach(function (t) { terms.appendChild(make('li', '', t)); });
    inner.appendChild(terms);
    var label = make('label', 'ppAgree'), tick = make('input');
    tick.type = 'checkbox'; tick.name = 'ppAgree'; tick.checked = agreed;
    label.appendChild(tick);
    label.appendChild(make('span', '', offer.terms.agree));
    inner.appendChild(label);
    var next = goButton('Continue to card details', 'Opening the card page…', function () {
      if (!tick.checked) return;
      go(tools.user, { action: 'start', agreed: true, kind: offer.kind, termsVersion: offer.terms.version }, again);
    });
    next.disabled = busy || !agreed;
    tick.addEventListener('change', function () { agreed = tick.checked; next.disabled = busy || !agreed; });
    inner.appendChild(next);
    inner.appendChild(make('p', 'ppSmall', 'You type your card on Stripe’s secure page, not here. Prices are in Singapore dollars.'));
    inner.appendChild(button('ppQuiet', 'Back', function () { step = 'prices'; agreed = false; wrong = ''; again(); top(box); }));
  }
  function top(box) { var veil = box.closest && box.closest('.veil'); if (veil) veil.scrollTop = 0; var h = box.querySelector('h1'); if (h) { h.tabIndex = -1; try { h.focus({ preventScroll: true }); } catch (e) { /* old Safari */ } } }
  function goButton(text, while_, press) { var b = button('ppGo', busy ? while_ : text, press); b.disabled = busy; return b; }

  var wrong = '';
  /* To Stripe's page. The address is Stripe's own or it is not followed. */
  function go(user, body, again) {
    if (busy) return;
    busy = true; wrong = ''; again();
    body.returnUrl = here();
    ask(user, body).then(function (said) {
      busy = false;
      if (said && said.url && /^https:\/\/checkout\.stripe\.com\//.test(said.url)) {
        keep('sessionStorage', AWAY, '1');
        agreed = false; step = 'prices';
        root.location.assign(said.url);
        return;
      }
      wrong = wrongWords(said && said.error);
      if (said && /^(offer-changed|already-subscribed|free-for-you|payment-owed)$/.test(said.error || '')) {
        agreed = false;
        return ask(user, { action: 'status', fresh: true }).then(function (now) { take(user, now); if (now && now.access !== 'none' && gateTools && phase() === 'plan') gateTools.recheck(); else again(); });
      }
      again();
    });
  }
  function change(user, action, done, again) {
    if (busy) return;
    busy = true; wrong = ''; again();
    ask(user, { action: action }).then(function (said) {
      busy = false;
      if (!said || said.error) wrong = wrongWords(said && said.error).replace(', and nothing was charged', '');
      else take(user, said);
      done();
    });
  }

  /* ---------------- “Plan and billing” ---------------- */
  var win = null, sure = false;
  function shut() { if (win) win.classList.remove('open'); sure = false; wrong = ''; }
  function openPlan() {
    if (!win) {
      win = make('div', 'modalBack ppWin');
      win.id = 'ppWin';
      win.addEventListener('click', function (e) { if (e.target === win) shut(); });
      win.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); shut(); } });
      document.body.appendChild(win);
    }
    sure = false; wrong = '';
    win.classList.add('open');
    var user = account(), fresh = !!cameBack() || cardBack;
    cardBack = false;
    drawPlan(null);
    if (!user) return;
    ask(user, { action: 'status', fresh: fresh }).then(function (said) { if (said && !said.error) take(user, said); 
      // The plan ran out with this page open: the sign-in gate shows what to do.
      if (said && said.access === 'none' && !said.trouble) { shut(); if (root.PolymathAccess) root.PolymathAccess.recheck(); return; }
      drawPlan(said && !said.error ? said : { trouble: true });
    });
  }
  function account() { return root.currentUser || (root.firebase && root.firebase.auth && root.firebase.auth().currentUser) || null; }
  function drawPlan(said) {
    var card = make('div', 'modalCard ppWinCard'), user = account(), again = function () { drawPlan(last); };
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'ppWinTitle');
    var head = make('div', 'ppWinTop'), t = make('h2', '', 'Plan and billing'), x = button('ppQuiet', 'Close', shut);
    t.id = 'ppWinTitle'; x.id = 'ppWinClose';
    head.appendChild(t); head.appendChild(x);
    card.appendChild(head);
    if (!said) card.appendChild(make('p', 'ppText', 'Checking…'));
    else if (said.trouble && !said.plan) { say(card, 'Your plan could not be checked just now. Please try again.', true); card.appendChild(button('ppGo', 'Try again', openPlan)); }
    else if (said.access !== 'member') {
      card.appendChild(make('p', 'ppPrice', 'Free'));
      card.appendChild(make('p', 'ppText', said.access === 'staff' ? 'This is a Polymath staff account.' : 'Papers is free for Polymath students. There is nothing to pay and no card to add.'));
      if (said.plan && said.plan.stoppedForStudent && said.plan.state !== 'ended') say(card, 'The centre approved this account, so your subscription has been cancelled. No more payments will be taken.');
    } else {
      var words = planWords(said.plan);
      card.appendChild(make('p', 'ppPrice', words.title));
      card.appendChild(make('p', 'ppText', words.text));
      say(card, wrong, true);
      var row = make('div', 'ppRow');
      if (sure) {
        card.appendChild(make('p', 'ppText ppStrong', said.plan.state === 'trial' ? 'Cancel your subscription? You will not be charged, and Papers stays open until ' + said.plan.untilWords + '.' : 'Cancel your subscription? No more payments will be taken, and Papers stays open until ' + said.plan.untilWords + '.'));
        row.appendChild(goButton('Yes, cancel it', 'Cancelling…', function () { change(user, 'cancel', function () { sure = !!wrong; again(); }, again); }));
        row.appendChild(button('ppQuiet', 'Keep my subscription', function () { sure = false; again(); }));
      } else if (said.plan.ending) row.appendChild(goButton('Keep my subscription', 'One moment…', function () { change(user, 'resume', again, again); }));
      else {
        row.appendChild(button('ppGo ppCancel', 'Cancel subscription', function () { sure = true; wrong = ''; again(); }));
        var c = button('ppQuiet', busy ? 'Opening the card page…' : 'Change my card', function () { go(user, { action: 'card' }, again); });
        c.disabled = busy;
        row.appendChild(c);
      }
      card.appendChild(row);
      if (said.plan.ending && !sure) card.appendChild(make('p', 'ppSmall', said.plan.state === 'trial' ? 'If you keep it, your card is charged ' + said.plan.price + ' on ' + said.plan.untilWords + ' and every month after that.' : 'If you keep it, your next payment of ' + said.plan.price + ' is on ' + said.plan.untilWords + '.'));
    }
    var had = win.contains(document.activeElement) || !win.firstChild;
    win.textContent = '';
    win.appendChild(card);
    if (had) { try { (card.querySelector('.ppGo:not(:disabled)') || x).focus({ preventScroll: true }); } catch (e) { /* old Safari */ } }
  }

  /* One line under the three buttons, for somebody who pays: how long is left, and the way to stop it. */
  function homeLine() {
    var place = document.getElementById('paScreenHome');
    var words = last && last.access === 'member' && account() && account().uid === lastOf ? last.plan : null;
    if (home) home.remove();
    home = null;
    if (!place || !words) return;
    home = make('p', 'ppHome');
    home.appendChild(make('span', '', (words.state === 'trial' ? (words.ending ? 'Cancelled. Free until ' : 'Free trial until ') : words.ending ? 'Cancelled. Open until ' : 'Next payment on ') + words.untilWords + '.'));
    home.appendChild(button('ppLink', 'Plan and billing', openPlan));
    place.appendChild(home);
  }

  /* ---------------- start ---------------- */
  var cardBack = cameWith === 'card' || cameWith === 'back', justStarted = cameWith === 'done';
  function outsider() { return !!last && last.access === 'member' && !!account() && account().uid === lastOf; }
  function phaseSeen(s) {
    var member = s.phase === 'member';
    if (!member) document.documentElement.classList.remove('papersMember');
    if (s.phase !== 'plan') { gateTools = null; }
    if (s.phase === 'idle') { last = null; lastOf = ''; step = 'prices'; agreed = false; wrong = ''; note = ''; shut(); homeLine(); }
    if (member && !wasMember) {
      homeLine();
      // The class's own worksheets are for the class: the list is read again now that this account is known.
      if (typeof root.loadAssignments === 'function') Promise.resolve(root.loadAssignments()).then(function () { if (typeof root.renderWorksheets === 'function') root.renderWorksheets(); }, function () {});
      if (cardBack) openPlan();
      else if (justStarted && typeof root.toast === 'function') root.toast(last && last.plan && last.plan.state === 'trial' ? 'Your free trial has started. ' + planWords(last.plan).text : 'Thank you. Papers is open.', 9000);
      justStarted = false;
    }
    wasMember = member;
  }
  function start() {
    var tries = 0;
    (function wait() {
      if (root.PolymathAccess && root.PolymathAccess.onChange) root.PolymathAccess.onChange(phaseSeen);
      else if (++tries < 240) root.setTimeout(wait, 250);
    })();
    ask(null, { action: 'offer' }).then(drawSignedOut);
  }
  root.PapersPlan = { version: VERSION, open: openPlan, outsider: outsider, pure: pure };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : globalThis);
