'use strict';

const { APP_ID, allowedOrigin } = require('./live-service');
const { openTo, isWarm } = require('./cors');
const Taught = require('./taught.cjs');
const { isSupportedStudent, isCentrePractice, matchesCentreStudent } = require('./centre-auth');
const { POLICY, TeachError, hash, validate, revision, normalizePack, needsFresh, chosenQuestion, answeredQuestion, candidates, selectDirect } = require('./fast-tutor-core');

function createTeachService({ auth, appCheck, repository, provider, taught = { notes: async () => Taught.NOTHING, warm: async () => {} }, now = Date.now, report = () => {} }) {
  function checkPages(context, body) {
    for (const item of body.images) {
      if ((context.authority.keyPages || []).includes(item.page)) throw new TeachError(403, 'key_page', 'Choose a question page for your lesson.');
      if (context.authority.pageCount > 0 && item.page > context.authority.pageCount) throw new TeachError(400, 'invalid_page', 'Open a page from this worksheet.');
    }
  }
  async function identify(req) {
    const match = /^Bearer ([^\s]+)$/.exec(req.get('authorization') || '');
    if (!match) throw new TeachError(401, 'sign_in_required', 'Sign in again to use the tutor.');
    const signedOut = () => new TeachError(401, 'sign_in_required', 'Sign in again to use the tutor.');
    const appToken = req.get('x-firebase-appcheck');
    // Two signatures, checked here against certificates already in hand.
    const [user, app] = await Promise.all([
      auth.verifyIdToken(match[1]).catch(() => null),
      appToken ? appCheck.verifyToken(appToken).catch(() => null) : null
    ]);
    if (!user) throw signedOut();
    if (!isSupportedStudent(user, now())) throw new TeachError(403, 'sign_in_required', 'Sign in with Google or ask your teacher to start centre practice.');
    if (app?.appId !== APP_ID) throw new TeachError(403, 'app_check_required', 'Refresh Study Buddy to verify the app.');
    /* Whether the sign-in has been REVOKED is a question for the sign-in
       service, a trip across the network. The worksheet is read beside it
       rather than after it, and `answer` waits for this before a word leaves
       the server or a paid call starts. */
    const confirmed = auth.verifyIdToken(match[1], true).then(() => user, () => { throw signedOut(); });
    confirmed.catch(() => {});   // it is awaited in `answer`; a refusal elsewhere must not leave it unheard
    return { user, confirmed };
  }
  /* 🧠 The worksheet's settings, with what Mr Chung taught ChungGPT beside them (v1.128.0): read
     here and never in the page. For help, his writing lessons only. */
  async function resolve(uid, body, user) {
    const context = await repository.resolve(uid, body);
    const his = await taught.notes({ app: body.app, use: 'help', subject: context.authority?.subject || 'none', text: body.message }, { uid, claims: user || {} });
    return his.text ? { ...context, taught: his } : context;
  }
  // One teaching request, with its leases given back before it returns.
  async function run(uid, body, emit, signal, user) {
    const leases = [];
    try { return await answer(uid, body, emit, signal, user, null, leases); }
    finally { await giveBack(leases); }
  }
  async function giveBack(leases) {
    for (const lease of leases.splice(0)) await repository.release(lease);
  }
  async function answer(uid, body, emit, signal, user, confirmed, leases) {
    async function reserve(context, kind) {
      const lease = await repository.reserve(context, body, kind, now());
      leases.push(lease);
      return lease;
    }
    const [, context, cached] = await Promise.all([confirmed, resolve(uid, body, user), repository.read({ uid }, body)]);
    if (user && isCentrePractice(user, now()) && (!context.student || !matchesCentreStudent(user, body.studentIndex, context.student, now()))) {
      throw new TeachError(403, 'student_changed', 'This centre session belongs to a different student profile. Ask your teacher to start practice again.');
    }
    checkPages(context, body);
    // The base worksheet is stable while the student writes. Its fingerprint
    // invalidates preparation; current ink is only input to fresh reasoning.
    const imageHash = body.action === 'prepare' ? body.sourceHash || hash(body.image) : body.sourceHash || cached?.imageHash || '';
    const cacheKey = revision(context, body, imageHash);
    const usable = cached?.cacheKey === cacheKey && cached.expiresAt > now() && (body.action === 'prepare' || body.cacheKey === cacheKey);
    const summary = pack => ({ ready: true, cacheKey: pack.cacheKey, questions: pack.questions.map(q => ({ id: q.id, label: q.label })) });
    if (body.action === 'prepare') {
      if (usable) return summary(cached);
      await reserve(context, 'prepare');
      const pack = normalizePack(await provider.prepare(context, body, signal), context.ceiling);
      if (signal.aborted) throw signal.reason || new Error('Cancelled.');
      // A teacher can lower the ceiling while preparation is running.
      const freshContext = await resolve(uid, body, user);
      if (revision(freshContext, body, imageHash) !== cacheKey) throw new TeachError(409, 'worksheet_changed', 'The teaching settings changed. Please try again.');
      const record = { ...pack, cacheKey, imageHash, createdAt: now(), expiresAt: now() + POLICY.cacheMs };
      await repository.save(context, body, record);
      return summary(record);
    }
    let selected = null, question = usable ? chosenQuestion(cached, body) : null, route = 'fresh', leased = false;
    if (usable && !needsFresh(body) && question) {
      selected = selectDirect(question, body, context.ceiling);
      if (selected) route = 'prepared';
      else if (!body.preparedOnly || body.allowDecision) {
        await reserve(context, 'reply'); leased = true;
        try {
          const choices = candidates(question, body, context.ceiling);
          const decision = await provider.select(context, body, question, choices, signal);
          if (Number.isFinite(decision.confidence) && decision.confidence >= 0.90 && decision.confidence <= 1) selected = choices.find(x => x.id === decision.responseId) || null;
          if (selected) route = 'selector';
        } catch (error) {
          if (signal.aborted) throw error;
          // Timeout/low confidence in a tiny routing model does not block
          // the lesson. The fresh reasoning path remains available.
          report('teaching_selector_fallback');
        }
      }
    }
    if (selected) {
      // Recheck after an asynchronous selector before emitting anything.
      if (signal.aborted) throw signal.reason || new Error('Cancelled.');
      if (revision(await resolve(uid, body, user), body, imageHash) !== cacheKey) throw new TeachError(409, 'worksheet_changed', 'The teaching settings changed. Please ask again.');
      if (signal.aborted) throw signal.reason || new Error('Cancelled.');
      emit({ type: 'delta', text: selected.text });
      return { type: 'done', text: selected.text, route, questionId: question.id, responseId: selected.id, cacheKey };
    }
    if (body.preparedOnly || !body.image) throw new TeachError(409, 'fresh_image_required', 'Please send the current worksheet page for this question.');
    /* The allowance and the last look at the teaching settings do not depend on
       each other, so they are asked side by side. BOTH must come back before the
       paid call starts, and both are waited for even when one refuses: a lease
       taken a moment after a refusal would otherwise never be given back. */
    const [allowed, looked] = await Promise.allSettled([leased ? null : reserve(context, 'reply'), resolve(uid, body, user)]);
    if (allowed.status === 'rejected') throw allowed.reason;
    if (looked.status === 'rejected') throw looked.reason;
    const freshContext = looked.value;
    checkPages(freshContext, body);
    if (signal.aborted) throw signal.reason || new Error('Cancelled.');
    const text = await provider.fresh(freshContext, body, text => { if (!signal.aborted) emit({ type: 'delta', text }); }, signal);
    if (signal.aborted) throw signal.reason || new Error('Cancelled.');
    return { type: 'done', text, route: 'fresh', questionId: usable ? answeredQuestion(cached, body, text) : '', cacheKey: usable ? cacheKey : '' };
  }
  async function handler(req, res) {
    const controller = new AbortController();
    res.on?.('close', () => { if (!res.writableFinished) controller.abort(); });
    let streaming = false;
    const emit = event => {
      if (controller.signal.aborted || res.destroyed) return;
      if (!streaming) {
        res.status(200); res.set('Content-Type', 'application/x-ndjson; charset=utf-8');
        res.set('X-Accel-Buffering', 'no'); res.flushHeaders?.(); streaming = true;
      }
      res.write(JSON.stringify(event) + '\n');
      res.flush?.();
    };
    res.set('Cache-Control', 'no-store'); res.set('Vary', 'Origin');
    const origin = req.get('origin');
    if (!allowedOrigin(origin)) return res.status(403).json({ error: { code: 'origin_not_allowed', message: 'Open the tutor from Study Buddy.' } });
    openTo(res, origin);
    if (req.method === 'OPTIONS') return res.status(204).send('');
    if (req.method !== 'POST') return res.status(405).json({ error: { code: 'method_not_allowed', message: 'Use POST for teaching requests.' } });
    const leases = [];
    try {
      if (!/^application\/json(?:;|$)/i.test(req.get('content-type') || '')) throw new TeachError(415, 'invalid_request', 'Send a JSON teaching request.');
      if (req.rawBody?.length > 6000000) throw new TeachError(413, 'invalid_request', 'This teaching request is too large.');
      if (isWarm(req.body)) { await Promise.all([(await identify(req)).confirmed, taught.warm()]); return res.status(204).send(''); }
      const body = validate(req.body), { user, confirmed } = await identify(req);
      if (isCentrePractice(user, now()) && !matchesCentreStudent(user, body.studentIndex, undefined, now())) throw new TeachError(403, 'student_changed', 'Use the student selected for this centre session.');
      const result = await answer(user.uid, body, emit, controller.signal, user, confirmed, leases);
      if (controller.signal.aborted) return await giveBack(leases);
      if (body.action === 'prepare') { await giveBack(leases); return res.status(200).json(result); }
      /* The student hears the last sentence BEFORE the lease goes back: that is
         a database transaction, and it used to stand between the reply being
         finished and the page being told so. */
      emit(result);
      try { await giveBack(leases); } catch { report('teaching_release_retry_needed'); }
      res.end();
    } catch (error) {
      try { await giveBack(leases); } catch { report('teaching_release_retry_needed'); }
      if (controller.signal.aborted || res.destroyed) return;
      const known = error instanceof TeachError;
      if (!known) report('teaching_request_failed');
      const payload = { error: { code: known ? error.code : 'teaching_unavailable', message: known ? error.message : 'The tutor could not check this just now. Please try again.' } };
      if (streaming) { emit({ type: 'error', ...payload }); return res.end(); }
      return res.status(known ? error.status : 503).json(payload);
    }
  }
  return { handler, run };
}
module.exports = { createTeachService };
