'use strict';

/* Work that must be tried but may not hold a child up.
   ------------------------------------------------------------------------
   The scheduled clean-ups cannot be deployed at the moment, so abandoned
   voice sessions are closed by the next request that comes along instead.
   A function is only given time while a request is open, so that work is done
   beside the request and waited for briefly, never left for after the reply. */

// Waits for a promise, but no longer than `ms`. The work itself goes on.
function within(promise, ms) {
  let timer;
  const late = new Promise(resolve => { timer = setTimeout(resolve, ms); });
  return Promise.race([Promise.resolve(promise).catch(() => {}), late]).finally(() => clearTimeout(timer));
}

// Runs `work` at most once every `everyMs` in this instance, and never throws.
function occasionally(work, everyMs, now = Date.now) {
  let last = -Infinity;
  return async (...args) => {
    if (now() - last < everyMs) return;
    last = now();
    try { await work(...args); } catch { /* the next request tries again */ }
  };
}

module.exports = { within, occasionally };
