'use strict';

/* ⚡ studyBuddyAsk — THE SAME CHATGPT CALL AS `askOpenAi`, ANSWERED AS IT IS WRITTEN
   ==================================================================================
   Study Buddy marks, hints and chats through `askOpenAi` in polymathlc/math. That
   is a callable, and a callable hands back ONE finished string: a page of ten
   questions reaches the student when the tenth is written, although the first was
   ready half a minute before. This endpoint makes the same request and passes the
   words on as they arrive.

   IT MUST STAY THE SAME CALL. The marking was written and checked against that
   request, so `chatRequest` builds exactly what `askOpenAi` builds — the model, the
   message order, `detail: 'high'`, the reasoning effort, the output budget and JSON
   mode — and adds `stream: true`, which changes how the reply travels and nothing
   about what it says. `ask-service.test.js` holds the two together.

   THE SAME ALLOWANCE. The day's count is the one `askOpenAi` keeps, in the same
   fields of the same document, so a call here spends the same allowance as a call
   there and neither is a way round the other. What is different is the spacing:
   `askOpenAi` wants 1.5 s between two calls of one pupil, which is what made page 3
   of a paper wait for page 2 to start. Here a pupil may start several at once,
   inside `STARTS_PER_MINUTE`.

   🧠 WHAT MR CHUNG TAUGHT CHUNGGPT (v1.128.0) goes in here, never in the page: the page
   says what the call is for (`taught`), `askOpenAi` and this add the same words in the
   same place, and with nothing taught the request is exactly what it was.

   IT IS NEVER THE ONLY ROAD. Any refusal here that is not ChatGPT's own answer
   sends the page back to the callable (see `askOpenAiServer` in index.html). */

const { APP_ID, allowedOrigin } = require('./live-service');
const { openTo, isWarm } = require('./cors');
const { isGuest } = require('./centre-auth');
const Taught = require('./taught.cjs');

const CHAT_URL = 'https://api.openai.com/v1/chat/completions';
const MODEL = 'gpt-6.1-sol';
const LIGHT_MODELS = Object.freeze(['gpt-6-luna']);
const EFFORTS = Object.freeze(['low', 'medium', 'high', 'xhigh', 'max']);
const MAX_TEXT = 200000;
const MAX_MEDIA = 12;
const MAX_MEDIA_B64 = 9500000;
const MAX_TOTAL_B64 = 14000000;
const MAX_OUTPUT = 32000;
const UPSTREAM_MS = 180000;
const BEAT_MS = 8000;
// Words are passed on in small bundles, not one packet a token.
const BUNDLE_MS = 40;

// Copied from polymathlc/math/functions (OPENAI_SLOT). Keep them the same.
const DAILY_CAP = 120, STAFF_CAP = 3000, ADMIN_CAP = 10000;
const STARTS_PER_MINUTE = 40;
const ADMIN_EMAILS = Object.freeze(['chungzhikai@gmail.com', 'abigail.yew@stanfordmanpower.com']);
const SINGAPORE_MS = 8 * 60 * 60 * 1000;

class AskError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
const dayKey = now => new Date(now + SINGAPORE_MS).toISOString().slice(0, 10);

/* The allowance this account's TOKEN earns. `askOpenAi` can raise it from the
   server's own records as well; an account it would raise is simply answered
   by the callable once it passes the pupils' cap here. */
function dailyCap(user) {
  const email = user?.email_verified === true ? String(user.email || '').toLowerCase() : '';
  if (user?.admin === true || ADMIN_EMAILS.includes(email)) return ADMIN_CAP;
  return user?.employee === true ? STAFF_CAP : DAILY_CAP;
}

function createAskRepository(db) {
  const ref = uid => db.doc(`users/${uid}/serverStats/progress`);
  async function reserve(uid, cap, now) {
    await db.runTransaction(async tx => {
      const stats = (await tx.get(ref(uid))).data() || {};
      const today = dayKey(now), minute = Math.floor(now / 60000);
      const used = stats.openAiDay === today ? Number(stats.openAiCount) || 0 : 0;
      const starts = stats.askMinute === minute ? Number(stats.askMinuteCount) || 0 : 0;
      if (used >= cap) throw new AskError(429, 'daily_cap', "ChatGPT: this account's daily limit has been reached.");
      if (starts >= STARTS_PER_MINUTE) throw new AskError(429, 'too_many', 'Too many requests at once.');
      tx.set(ref(uid), { openAiDay: today, openAiCount: used + 1, askMinute: minute, askMinuteCount: starts + 1,
        updatedAt: new Date(now).toISOString() }, { merge: true });
    });
  }
  /* ChatGPT gave no words at all (busy, down, out of credit), so nothing was
     received. The page asks again, and a class marking together must not use up the
     day on refusals. */
  async function refund(uid, now) {
    await db.runTransaction(async tx => {
      const stats = (await tx.get(ref(uid))).data() || {};
      if (stats.openAiDay === dayKey(now) && Number(stats.openAiCount) > 0) tx.set(ref(uid), { openAiCount: Number(stats.openAiCount) - 1 }, { merge: true });
    });
  }
  // A read of the same document: it opens the database connection.
  async function warm(uid) { await ref(uid).get(); }
  return { reserve, refund, warm };
}

const cleanText = value => String(value == null ? '' : value).slice(0, MAX_TEXT);
function validate(body) {
  const bad = message => { throw new AskError(400, 'invalid_request', message); };
  if (!body || typeof body !== 'object' || Array.isArray(body)) bad('The request is not valid.');
  const prompt = cleanText(body.prompt);
  if (!prompt) bad('Nothing to ask.');
  if (body.media != null && !Array.isArray(body.media)) bad('The attachments are not valid.');
  if ((body.media || []).length > MAX_MEDIA) bad('Too many attachments.');
  let total = 0;
  const media = (body.media || []).map(item => {
    const mimeType = String(item?.mimeType || ''), data = item?.data;
    if (!/^image\/[A-Za-z0-9.+-]+$/.test(mimeType)) bad('Attachment: only images.');
    if (typeof data !== 'string' || !data || data.length > MAX_MEDIA_B64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) bad('Attachment: missing or too large.');
    total += data.length;
    if (total > MAX_TOTAL_B64) bad('Combined attachments too large.');
    return { mimeType, data };
  });
  return { prompt, system: cleanText(body.system), media, json: body.json === true, taught: body.taught && typeof body.taught === 'object' ? body.taught : null,
    maxOutputTokens: Number(body.maxOutputTokens) || 512,
    model: LIGHT_MODELS.includes(body.model) ? body.model : MODEL,
    effort: EFFORTS.includes(body.reasoningEffort) ? body.reasoningEffort : 'low' };
}

/* What `askOpenAi` sends, with `stream` on. */
function chatRequest(ask, his = Taught.NOTHING) {
  const content = [{ type: 'text', text: ask.prompt }];
  for (const item of ask.media) {
    content.push({ type: 'image_url', image_url: { url: `data:${item.mimeType};base64,${item.data}`, detail: 'high' } });
  }
  const messages = [];
  if (ask.system) messages.push({ role: 'system', content: ask.system });
  if (his.text) messages.push({ role: 'system', content: his.text });
  messages.push({ role: 'user', content });
  const request = { model: ask.model, messages,
    max_completion_tokens: Math.max(4096, Math.min(ask.maxOutputTokens + 4096, MAX_OUTPUT)) };
  if (ask.json) {
    request.response_format = { type: 'json_object' };
    if (!/json/i.test(ask.prompt + ' ' + ask.system)) content.push({ type: 'text', text: 'Reply with JSON only.' });
  }
  request.reasoning_effort = ask.effort;
  request.stream = true;
  return request;
}

function createAskProvider({ apiKey, fetchImpl = fetch, upstreamMs = UPSTREAM_MS }) {
  // The refusals carry `askOpenAi`'s own wording: the page tells a cap, a
  // missing key and a slow answer apart by it.
  async function stream(ask, onText, signal, his) {
    let key = '';
    try { key = String(apiKey() || '').trim(); } catch { /* the secret is not there */ }
    if (!key) throw new AskError(503, 'not_configured', 'No OpenAI key is configured on the server.');
    const linked = AbortSignal.any([signal, AbortSignal.timeout(upstreamMs)]);
    let response;
    try {
      response = await fetchImpl(CHAT_URL, { method: 'POST', signal: linked,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(chatRequest(ask, his)) });
    } catch {
      if (signal.aborted) throw signal.reason;
      throw new AskError(503, 'upstream_unreachable', 'Could not reach the backup AI.');
    }
    if (!response.ok) {
      let upstream = {};
      try { upstream = (await response.json())?.error || {}; } catch { /* not a JSON error */ }
      const quota = /quota|billing|credit/i.test(String(upstream.code || '') + ' ' + String(upstream.type || '') + ' ' + String(upstream.message || ''));
      // The upstream sentence itself can name the project, so it is not passed on.
      if (response.status === 429) throw new AskError(429, quota ? 'upstream_quota' : 'upstream_busy',
        'ChatGPT API error 429: ' + (quota ? 'the account is out of credit (quota).' : 'busy, please try again.'));
      throw new AskError(502, 'upstream_failed', `ChatGPT API error ${response.status}`);
    }
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let pending = '', length = 0, finish = '';
    function event(block) {
      const data = block.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
      if (!data || data === '[DONE]') return;
      const item = JSON.parse(data);
      if (item.error) throw new AskError(502, 'upstream_failed', 'ChatGPT stopped before it finished.');
      const choice = item.choices?.[0];
      const text = choice?.delta?.content;
      if (typeof text === 'string' && text) { length += text.length; onText(text); }
      if (choice?.finish_reason) finish = choice.finish_reason;
    }
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        pending += decoder.decode(value, { stream: true });
        const blocks = pending.split(/\r?\n\r?\n/); pending = blocks.pop();
        blocks.forEach(event);
      }
      pending += decoder.decode(); if (pending.trim()) event(pending);
    } catch (error) {
      if (signal.aborted) throw signal.reason;
      if (error instanceof AskError) throw error;
      throw new AskError(502, 'upstream_failed', linked.aborted ? 'ChatGPT took too long.' : 'ChatGPT stopped before it finished.');
    } finally { try { await reader.cancel(); } catch { /* already closed */ } }
    if (finish === 'length' || !finish) throw new AskError(502, 'upstream_incomplete', 'ChatGPT response was incomplete.');
    if (!length) throw new AskError(502, 'upstream_failed', 'ChatGPT returned an unexpected response shape.');
  }
  return { stream };
}

function createAskService({ auth, appCheck, repository, provider, taught = { notes: async () => Taught.NOTHING, warm: async () => {} }, now = Date.now, report = () => {}, bundleMs = BUNDLE_MS, beatMs = BEAT_MS }) {
  async function identify(req) {
    const match = /^Bearer ([^\s]+)$/.exec(req.get('authorization') || '');
    const appToken = req.get('x-firebase-appcheck');
    if (!match) throw new AskError(401, 'sign_in_required', 'Sign in to continue.');
    if (!appToken) throw new AskError(403, 'app_check_required', 'Refresh Study Buddy to verify the app.');
    // Both are signature checks against certificates already in hand.
    const [user, app] = await Promise.all([auth.verifyIdToken(match[1]).catch(() => null), appCheck.verifyToken(appToken).catch(() => null)]);
    if (!user?.uid) throw new AskError(401, 'sign_in_required', 'Sign in to continue.');
    if (app?.appId !== APP_ID) throw new AskError(403, 'app_check_required', 'Refresh Study Buddy to verify the app.');
    if (isGuest(user)) throw new AskError(403, 'sign_in_required', 'Sign in to continue.');
    return user;
  }

  async function handler(req, res) {
    const controller = new AbortController();
    res.on?.('close', () => { if (!res.writableFinished) controller.abort(new Error('The page went away.')); });
    let open = false, held = '', timer = null, beat = null, words = false, reserved = false;
    const send = event => { if (!controller.signal.aborted && !res.destroyed) { res.write(JSON.stringify(event) + '\n'); res.flush?.(); } };
    const flush = () => { clearTimeout(timer); timer = null; if (held) { const text = held; held = ''; send({ type: 'delta', delta: text }); } };
    const stop = () => { clearTimeout(timer); clearInterval(beat); };
    res.set('Cache-Control', 'no-store'); res.set('Vary', 'Origin');
    const origin = req.get('origin');
    if (!allowedOrigin(origin)) return res.status(403).json({ error: { code: 'origin_not_allowed', message: 'Open this from Study Buddy.' } });
    openTo(res, origin, { stream: true });
    if (req.method === 'OPTIONS') return res.status(204).send('');
    if (req.method !== 'POST') return res.status(405).json({ error: { code: 'method_not_allowed', message: 'Use POST.' } });
    let user = null;
    try {
      if (!/^application\/json(?:;|$)/i.test(req.get('content-type') || '')) throw new AskError(415, 'invalid_request', 'Send a JSON request.');
      const warming = isWarm(req.body), ask = warming ? null : validate(req.body);
      user = await identify(req);
      if (warming) { await Promise.all([repository.warm(user.uid), taught.warm()]); return res.status(204).send(''); }
      // Beside the allowance, so it adds no wait of its own.
      const [, his] = await Promise.all([repository.reserve(user.uid, dailyCap(user), now()), ask.taught ? taught.notes(ask.taught, { uid: user.uid, claims: user, prompt: ask.prompt }) : Taught.NOTHING]); reserved = true;
      if (controller.signal.aborted) return;
      res.status(200); res.set('Content-Type', 'application/x-ndjson; charset=utf-8'); res.flushHeaders?.(); open = true;
      // The page knows its question has been taken long before the first word.
      send({ type: 'started', model: ask.model });
      beat = setInterval(() => send({ type: 'beat' }), beatMs); beat.unref?.();
      const safe = Taught.createScrubber(his.secret, ask.prompt + ' ' + ask.system);
      const say = text => { words = true; held += text; if (!timer) timer = setTimeout(flush, bundleMs); };
      await provider.stream(ask, text => say(safe.push(text)), controller.signal, his);
      say(safe.end()); flush(); stop();
      send({ type: 'done', model: ask.model });
      return res.end();
    } catch (error) {
      stop();
      // Not when the page itself went away: that question was paid for, and may be asked for ever.
      if (reserved && !words && !controller.signal.aborted) { try { await repository.refund(user.uid, now()); } catch { /* the count stands */ } }
      if (controller.signal.aborted || res.destroyed) return;
      const known = error instanceof AskError;
      if (!known || error.status >= 500 || error.code.startsWith('upstream')) report('ask_' + (known ? error.code : 'request_failed'));
      const payload = { code: known ? error.code : 'unavailable', message: known ? error.message : 'This could not be answered just now.' };
      if (open) { flush(); send({ type: 'error', error: payload }); return res.end(); }
      return res.status(known ? error.status : 503).json({ error: payload });
    }
  }
  return { handler };
}

module.exports = { AskError, MODEL, DAILY_CAP, STAFF_CAP, ADMIN_CAP, STARTS_PER_MINUTE, chatRequest, dailyCap, dayKey, validate,
  createAskRepository, createAskProvider, createAskService };
