'use strict';

/* One answer to the browser's permission check, for every teaching endpoint.
   ------------------------------------------------------------------------
   Each request carries a sign-in token and an App Check token, so a browser
   asks permission (an OPTIONS request) before it sends the real one. With no
   Max-Age it asks EVERY time, and from Singapore to us-central1 that is a
   whole round trip in front of every question a child asks. Remembering the
   answer costs nothing: it says only which headers the page may send, and
   every request is still checked in full when it arrives. */
const PREFLIGHT_SECONDS = '7200';

function openTo(res, origin, { stream = false } = {}) {
  res.set('Access-Control-Allow-Origin', origin);
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Firebase-AppCheck');
  res.set('Access-Control-Max-Age', PREFLIGHT_SECONDS);
  // Without this a proxy may hold a streamed reply back until it is whole.
  if (stream) res.set('X-Accel-Buffering', 'no');
}

/* ☕ A page the student has just opened may say hello before it has a
   question. It wakes the function, and leaves the connection, the preflight
   answer and the signing certificates warm for the question that follows. It
   carries nothing, reads nobody's work and starts nothing that costs money. */
function isWarm(body) {
  return !!body && typeof body === 'object' && !Array.isArray(body) && body.action === 'warm';
}

module.exports = { PREFLIGHT_SECONDS, openTo, isWarm };
