'use strict';

const { randomUUID, createHash } = require('node:crypto');
const { LiveError, capOn, liveDuration } = require('./live-service');
const { matchesCentreStudent } = require('./centre-auth');
const { normalizeLevel } = require('./learner-guidance');

// These collections are server-only; do not add client read/write rules for
// them. Admin SDK bypasses the shared project's default-deny Firestore rules.
const SESSION_COLLECTION = 'studyBuddyLiveSessions';
const LIMIT_COLLECTION = 'studyBuddyLiveLimits';
const GIVE_UP_MS = 2 * 60 * 60 * 1000;   // past a lesson's end by this much, its call is long over
function userKey(uid) { return createHash('sha256').update(uid).digest('hex'); }
function dayKey(now) { return new Date(now + 8 * 3600000).toISOString().slice(0, 10); }

const SCAN_ID = /^davinci-[a-z0-9]{12}$/;
/* The same reading of the record as the sign-in gate (cer student/access-gate.js): approved, and a trial still running. */
function approvedNow(snapshot, now) {
  const record = snapshot.exists ? snapshot.data() || {} : {};
  if (String(record.status || '').trim().toLowerCase() !== 'approved') return false;
  if (record.trial !== true) return true;
  const ends = record.trialEndsAt, at = typeof ends?.toMillis === 'function' ? ends.toMillis() : typeof ends === 'number' ? ends : Date.parse(ends);
  return record.trialEnded !== true && Number.isFinite(at) && at > now;
}

function createRepository(db) {
  const sessions = db.collection(SESSION_COLLECTION);
  const limits = db.collection(LIMIT_COLLECTION);
  const globalRef = limits.doc('_global');

  async function checkCentreStudent(user, now) {
    const snap = await db.collection('studentProfiles').doc(user.uid).get();
    const students = (snap.data()?.tutorOnboard?.students || []).filter(s => s && String(typeof s === 'string' ? s : s.name || '').trim());
    const student = students[user.centreStudentIndex];
    if (!student || !matchesCentreStudent(user, user.centreStudentIndex, student, now)) {
      throw new LiveError(403, 'student_changed', 'This student profile changed. Ask your teacher to start centre practice again.');
    }
  }

  async function reserve(uid, worksheetId, now, policy, studentIndex = 0) {
    const id = randomUUID();
    const ownerKey = userKey(uid);
    const ownerRef = limits.doc(ownerKey);
    const day = dayKey(now);
    const seconds = liveDuration(policy);
    /* The document every start in the centre would write to. It is only read
       when a centre-wide cap is on: with the caps off it did nothing but make a
       class that starts together queue for it. The centre's own count is still
       there, one per account (`day` and `starts` on each owner's record). */
    const shared = capOn(policy.concurrent) || capOn(policy.globalStartsPerDay);
    let replaced = null;
    const lease = {
      id, uid, ownerKey, worksheetId, sessionId: null, student: studentIndex,
      createdAt: now, expiresAt: now + seconds * 1000,
      cleanupAt: now + 60000, slot: shared
    };
    await db.runTransaction(async tx => {
      const [worksheet, owner, global, profile] = await Promise.all([
        tx.get(db.collection('tutorWorksheets').doc(worksheetId)), tx.get(ownerRef), shared ? tx.get(globalRef) : null, tx.get(db.collection('studentProfiles').doc(uid))
      ]);
      /* 📷 A PAPER SCAN (Da Vinci, v1.119.0) is open and never saved, so there is no worksheet to own. Its lesson is
         let in on something stricter: the centre's own record, read here and not taken from the page, has to say this
         account is approved and its trial, if it is one, is not over. A scan's id that IS a document, or anybody
         without that record, gets the answer they always did. Nothing else is taken on the page's word: the level is
         the saved profile's. */
      const scan = !worksheet.exists && SCAN_ID.test(worksheetId) && approvedNow(await tx.get(db.collection('studentAccess').doc(uid)), now);
      if (!scan && (!worksheet.exists || worksheet.data().ownerUid !== uid)) {
        throw new LiveError(403, 'worksheet_not_owned', 'Open one of your saved worksheets before starting a live lesson.');
      }
      const savedWorksheet = scan ? {} : worksheet.data();
      let assignment;
      if (savedWorksheet.assignmentId) {
        if (typeof savedWorksheet.assignmentId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(savedWorksheet.assignmentId)) throw new LiveError(409, 'worksheet_changed', 'Reopen this worksheet to refresh its teaching settings.');
        const snapshot = await tx.get(db.collection('tutorAssignments').doc(savedWorksheet.assignmentId));
        if (snapshot.exists && snapshot.data().active) assignment = snapshot.data();
      }
      const students = (profile.data()?.tutorOnboard?.students || []).filter(s => s && String(typeof s === 'string' ? s : s.name || '').trim());
      // Only allowlisted levels from the owned saved worksheet/assignment and
      // selected saved profile influence the provider's system instructions.
      lease.teachingContext = { worksheetLevel: normalizeLevel(assignment?.level) || normalizeLevel(savedWorksheet.level), studentLevel: normalizeLevel(students[studentIndex]?.level) };
      const ownerData = owner.data() || {};
      const globalData = global?.data() || {};
      /* THE STALE RULE FOR THE SHARED SLOTS. A reservation older than a whole
         lesson plus a minute cannot be a lesson still running — it is a
         release that never landed. */
      const staleBefore = now - (seconds * 1000 + 60000);
      /* 🔁 THE ACCOUNT'S OWN LOCK GOES TO THE NEWEST START. It used to refuse a
         second lesson for as long as the first could still be running, an hour.
         But the lock is only given back by a stop that arrives, and one that does
         not (no Wi-Fi, a killed tab, a sign-in that ran out) left the pupil told
         to end a lesson they could not see. So the new lesson takes the lock and
         the old one is handed back as `replaced`, for the caller to close.

         `superseded` is for a start still on its way when it is overtaken: its
         `activate` is refused, and it then closes the call it has just made. */
      replaced = null;
      if (ownerData.currentLease) {
        const old = await tx.get(sessions.doc(ownerData.currentLease));
        if (old.exists) replaced = old.data();
        // Whose place it took: the other page then says that somebody else at home has begun.
        if (replaced) Object.assign(lease, { tookFrom: replaced.sessionId || null, sibling: Number.isInteger(replaced.student) && replaced.student !== studentIndex });
      }
      const starts = ownerData.day === day ? Number(ownerData.starts || 0) : 0;
      /* The count is KEPT whether or not it is capped — it is what the
         teacher can look at, and it is what `release` refunds. */
      if (capOn(policy.startsPerDay) && starts >= policy.startsPerDay) {
        throw new LiveError(429, 'daily_limit', `You have used today's ${policy.startsPerDay} live lessons. They come back at midnight; the text buddy is still there in the meantime.`);
      }
      /* A SLOT LETS GO OF ITSELF. Every entry carries the moment it was
         taken, and one older than a whole lesson plus a minute cannot be a
         lesson still running — it is a reservation whose release never
         landed, because the tab was closed, the network dropped or the
         close itself failed. The scheduled sweep clears those too, but it
         is a SEPARATE function: deploy the endpoint without it and a
         handful of dropped tabs takes live mode away from the whole school
         PERMANENTLY, with every screen saying "try again in a little
         while" about something that is never going to come back. An entry
         written before this shipped is `true` rather than a number, and is
         let go for exactly the same reason. */
      const active = {};
      Object.keys(globalData.active || {}).forEach(key => {
        if (Number(globalData.active[key]) > staleBefore) active[key] = globalData.active[key];
      });
      if (replaced) delete active[replaced.id];   // the lesson this one takes over is not a second one
      const globalStarts = globalData.day === day ? Number(globalData.starts || 0) : 0;
      /* TWO REFUSALS, NEVER ONE SENTENCE FOR BOTH. "Twenty lessons are
         running right now" comes back in minutes and "the centre has used
         today's allowance" comes back at midnight — the old wording said
         "busy or has reached today's allowance" and left the student to
         guess which, which is the very fault v1.32.0 fixed at the other
         end of the same wire. Both are off by default; each is worded for
         the day somebody turns it back on. */
      if (capOn(policy.concurrent) && Object.keys(active).length >= policy.concurrent) {
        throw new LiveError(429, 'live_busy', `Live tutoring is full at the moment — ${policy.concurrent} lessons are already running. Please use the text buddy and try again in a few minutes.`);
      }
      if (capOn(policy.globalStartsPerDay) && globalStarts >= policy.globalStartsPerDay) {
        throw new LiveError(429, 'daily_limit', 'Live tutoring has reached the centre\'s allowance for today. It comes back at midnight; the text buddy is still there in the meantime.');
      }
      active[id] = now;
      tx.set(ownerRef, { day, starts: starts + 1, currentLease: id, leaseAt: now });
      if (shared) tx.set(globalRef, { day, starts: globalStarts + 1, active });
      if (replaced) tx.update(sessions.doc(replaced.id), { cleanupAt: now, superseded: true });
      tx.set(sessions.doc(id), lease);
    });
    return { ...lease, replaced };
  }

  async function activate(lease, sessionId) {
    await db.runTransaction(async tx => {
      const ref = sessions.doc(lease.id);
      const snap = await tx.get(ref);
      if (!snap.exists || snap.data().superseded) throw new LiveError(409, 'lesson_moved', 'Your live lesson was started again somewhere else.');
      tx.update(ref, { sessionId, cleanupAt: lease.expiresAt });
    });
  }

  async function recover(lease) {
    // Keep the provider ID discoverable if activation failed after the paid
    // call was created. Do not postpone the expiry of the original lease.
    const { replaced, ...record } = lease;
    await sessions.doc(lease.id).set({ ...record, cleanupAt: Date.now() });
  }

  /* The voice service did not confirm that this session closed. The lock goes
     back at once; the record stays, due now and then a little later after each
     further failure (up to an hour), so that one call that will not close cannot
     keep the clean-up from the ones behind it. It is never given up. */
  async function retire(lease, now) {
    await db.runTransaction(async tx => {
      const ownerRef = limits.doc(lease.ownerKey), sessionRef = sessions.doc(lease.id);
      const [owner, current, global] = await Promise.all([tx.get(ownerRef), tx.get(sessionRef), lease.slot === false ? null : tx.get(globalRef)]);
      const ownerData = owner.data() || {};
      if (ownerData.currentLease === lease.id) tx.set(ownerRef, { ...ownerData, currentLease: null, leaseAt: null });
      if (global?.data()?.active?.[lease.id]) {
        const active = { ...global.data().active };
        delete active[lease.id];
        tx.set(globalRef, { ...global.data(), active });
      }
      if (!current.exists) return;
      // No call lasts this long: there is nothing left to close.
      if (now > (Number(current.data().expiresAt) || Infinity) + GIVE_UP_MS) { tx.delete(sessionRef); return; }
      const failed = Number(current.data().closeFailed) || 0;
      tx.update(sessionRef, { sessionId: lease.sessionId, closeFailed: failed + 1, cleanupAt: now + Math.min(failed, 60) * 60000 });
    });
  }

  async function release(lease) {
    await db.runTransaction(async tx => {
      const ownerRef = limits.doc(lease.ownerKey);
      const sessionRef = sessions.doc(lease.id);
      const [owner, global, current] = await Promise.all([tx.get(ownerRef), lease.slot === false ? null : tx.get(globalRef), tx.get(sessionRef)]);
      // A sweeper may have read a pending reservation just before creation
      // finished. Never delete its newly activated, still-paid session.
      if (!lease.sessionId && current.data()?.sessionId) return;
      const ownerData = owner.data() || {};
      const globalData = global?.data() || {};
      const active = { ...(globalData.active || {}) };
      delete active[lease.id];
      /* A START THAT NEVER BECAME A CALL IS NOT A LESSON USED. The day's
         allowance is spent in `reserve`, BEFORE the provider is ever
         asked — so a microphone the student refused, an SDP the provider
         rejected and a rate limit at the other end each cost one of the
         six and left the app saying "busy, try again in a little while",
         which after the sixth was never going to come true. That is the
         reported fault.

         It is given back ONLY when no session id was ever attached: a
         lesson that really ran and was then stopped still counts, which is
         what `startsPerDay` is for, and the harness pins both halves. The
         session document must still exist, or a second release would
         refund the same start twice; and the day must still be the
         lease's own, or a refund at midnight takes one off tomorrow. */
      const refund = !lease.sessionId && current.exists && ownerData.day === dayKey(Number(lease.createdAt) || Date.now());
      // A delayed stop for an old call must never unlock a newer lesson.
      if (ownerData.currentLease === lease.id) {
        tx.set(ownerRef, {
          ...ownerData,
          currentLease: null,
          leaseAt: null,
          starts: Math.max(0, Number(ownerData.starts || 0) - (refund ? 1 : 0))
        });
      }
      if (global?.exists) tx.set(globalRef, { ...globalData, active });
      tx.delete(sessionRef);
    });
  }

  async function find(uid, sessionId) {
    const owner = await limits.doc(userKey(uid)).get();
    const id = owner.data()?.currentLease;
    if (id) {
      const lease = (await sessions.doc(id).get()).data();
      if (lease?.uid === uid && lease.sessionId === sessionId) return lease;
    }
    // A lesson that a newer one took over, or whose first close was not
    // confirmed, no longer holds the lock but is still this pupil's to end.
    const rest = await sessions.where('sessionId', '==', sessionId).limit(5).get();
    return rest.docs.map(doc => doc.data()).find(lease => lease.uid === uid) || null;
  }

  // Whether this account's lock belongs to a different, newer lesson: false, true, or 'sibling' for another child's.
  async function movedOn(uid, sessionId) {
    const id = (await limits.doc(userKey(uid)).get()).data()?.currentLease;
    if (!id) return false;
    const lease = (await sessions.doc(id).get()).data();
    if (!lease || lease.sessionId === sessionId) return false;
    return lease.sibling && lease.tookFrom === sessionId ? 'sibling' : true;
  }

  async function expired(now, limit = 40) {
    const snap = await sessions.where('cleanupAt', '<=', now).limit(limit).get();
    return snap.docs.map(doc => doc.data());
  }

  return { reserve, activate, recover, retire, release, find, movedOn, expired, checkCentreStudent };
}

module.exports = { createRepository, dayKey, userKey, SESSION_COLLECTION, LIMIT_COLLECTION };
