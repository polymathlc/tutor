'use strict';

/* 💳 POLYMATH PAPERS IS PAID FOR, AND THIS SIDE KNOWS IT (v1.123.0)
   ------------------------------------------------------------------
   Papers is 7 days free and then a monthly plan, and free for the centre's approved
   students. The page shows that; a page can be changed by whoever holds it. So the services
   that do Papers' work (bringing a paper in, marking, hints, the tutor, clean-ups) ask here
   before they answer.

   WHO IS HELD TO IT: an account with a record at trialSettings/papersPlan/members/{uid}
   and no approval. The centre's server (polymathlc/cer shop-function/functions/papers-plan.js)
   writes that record when an account that is not approved opens Papers, and keeps it as
   Stripe says. trialSettings is closed to every browser, so it can be believed.
     approved student, staff, class PIN, the teacher's practice   as before
     a plan that is on its free days or paid                      as before, and as `papersMember`
     such a record, and nothing paid                              402, papers_plan_needed
     no record (everybody who only uses Study Buddy)              as before
   IF THE DATABASE CANNOT BE ASKED, the answer is yes: a fault here never stops a lesson.

   `papersMember` is put on the caller by `auth` below, and on nothing a browser can send. It
   lets a family with an email-and-password account, who has paid, bring in a paper and use the
   tutor, which until now wanted a Google account or a class PIN (centre-auth.js). */
const { AsyncLocalStorage } = require('node:async_hooks');
const { allowedOrigin, openTo, isWarm } = require('./cors');
const { isCentrePractice, isOfficePass, protectedIdentity } = require('./centre-auth');

const OPEN = Object.freeze(['trialing', 'active']);
const KEEP_FREE_MS = 5 * 60000, KEEP_PAID_MS = 60000, KEEP_MAX = 2000;
const GUEST_PASS = /^guest-\d{8}-[a-f0-9]{12}$/;
// STAFF in polymathlc/cer student/access-gate.js, whom the sign-in gate never asks.
const STAFF = Object.freeze(['chungzhikai@gmail.com', 'admin@polymathlc.com.sg', 'support@polymathlc.com.sg', 'vanessachan@polymathlc.com.sg',
  'elsielcr@gmail.com', 'abigail.yew@stanfordmanpower.com', 'pkeertana21@gmail.com']);

/* The same reading of the record as the sign-in gate: approved, and a trial link's days still running. */
function approvedNow(record, now) {
  if (!record || String(record.status || '').trim().toLowerCase() !== 'approved') return false;
  if (record.trial !== true) return true;
  const ends = record.trialEndsAt, at = typeof ends?.toMillis === 'function' ? ends.toMillis() : typeof ends === 'number' ? ends : Date.parse(ends);
  return record.trialEnded !== true && Number.isFinite(at) && at > now;
}
const paidNow = (member, now) => !!member && OPEN.includes(member.status) && Number(member.openUntil) > now;
const memberRef = (db, uid) => db.collection('trialSettings/papersPlan/members').doc(uid);

function createPlanRepository(db) {
  const read = async ref => { const snap = await ref.get(); return snap.exists ? snap.data() || {} : null; };
  return { access: uid => read(db.collection('studentAccess').doc(uid)), member: uid => read(memberRef(db, uid)) };
}

function createPlanGuard({ auth, repository, now = Date.now, report = () => {} }) {
  const caller = new AsyncLocalStorage(), known = new Map();

  function exempt(user) {
    return (user.email_verified === true && STAFF.includes(String(user.email || '').toLowerCase())) || protectedIdentity(user) ||
      isOfficePass(user) || isCentrePractice(user, now()) || (user.firebase?.sign_in_provider === 'custom' && GUEST_PASS.test(user.uid));
  }
  /** 'as-before' | 'member' | 'needs-plan' */
  async function standing(user) {
    if (exempt(user)) return 'as-before';
    const had = known.get(user.uid), at = now();
    if (had && had.until > at) return had.is;
    const [access, member] = await Promise.all([repository.access(user.uid), repository.member(user.uid)]);
    const is = !member || approvedNow(access, at) ? 'as-before' : paidNow(member, at) ? 'member' : 'needs-plan';
    // "Needs a plan" is never remembered: the next press may be the one after paying.
    if (known.size >= KEEP_MAX) known.clear();
    if (is === 'as-before') known.set(user.uid, { is, until: at + (member ? KEEP_PAID_MS : KEEP_FREE_MS) });
    else if (is === 'member') known.set(user.uid, { is, until: Math.min(at + KEEP_PAID_MS, Number(member.openUntil)) });
    return is;
  }

  const refusal = { needsPlan: [402, 'papers_plan_needed', 'Polymath Papers needs a plan for this account. Open Papers to see yours.'],
    studentsOnly: [403, 'students_only', 'This is for students of Polymath Learning Centre.'] };
  function refuse(res, origin, [status, code, message]) {
    res.set('Cache-Control', 'no-store'); res.set('Vary', 'Origin');
    openTo(res, origin);
    return res.status(status).json({ error: { code, message } });
  }

  /* Wraps a service's handler. `studentsOnly`: a plan does not include it (a live consult with the teacher). */
  function guard(handler, { studentsOnly = false } = {}) {
    return async (req, res) => {
      const origin = req.get('origin'), token = /^Bearer (.+)$/i.exec(req.get('authorization') || '');
      // Anything the service refuses or answers by itself is left to the service.
      // Ending a live lesson is never refused: the call goes on costing until it is closed.
      if (req.method !== 'POST' || !token || !allowedOrigin(origin) || isWarm(req.body) || req.body?.action === 'stop') return handler(req, res);
      let is = 'as-before';
      try {
        let user = null;
        try { user = await auth.verifyIdToken(token[1]); } catch { /* the service says so, in its own words */ }
        if (user?.uid) is = await standing(user);
      } catch { report('papers_plan_not_read'); }
      if (is === 'needs-plan') return refuse(res, origin, refusal.needsPlan);
      if (is === 'member' && studentsOnly) return refuse(res, origin, refusal.studentsOnly);
      return caller.run({ member: is === 'member' }, () => handler(req, res));
    };
  }

  /* What the services are given in place of Firebase's own: the same answers, with
     `papersMember` said by the server and by nobody else. */
  const guardedAuth = {
    async verifyIdToken(...given) {
      const user = await auth.verifyIdToken(...given);
      return { ...user, papersMember: caller.getStore()?.member === true };
    }
  };
  return { guard, auth: guardedAuth, standing };
}

module.exports = { createPlanGuard, createPlanRepository, approvedNow, paidNow, memberRef, STAFF };
