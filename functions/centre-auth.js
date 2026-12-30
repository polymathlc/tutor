'use strict';

const { createHash } = require('node:crypto');
const ADMIN_EMAIL = 'chungzhikai@gmail.com';
// The shared Maths backend can grant these emails an admin claim. Neither
// account may be handed to a student, even before that claim is granted.
const PROTECTED_EMAILS = Object.freeze([ADMIN_EMAIL, 'abigail.yew@stanfordmanpower.com']);
const PRACTICE_SECONDS = 4 * 60 * 60;
const UID = /^[A-Za-z0-9_-]{1,128}$/;
class CentreError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
function hasAdminRole(claims = {}) {
  if (['admin', 'isAdmin', 'administrator', 'teacher', 'isTeacher', 'staff', 'superAdmin', 'superadmin'].some(key => !!claims[key])) return true;
  const privileged = value => typeof value === 'string' && /^(admin|administrator|teacher|staff|owner|superadmin|superuser)$/i.test(value);
  const roles = claims.roles;
  return privileged(claims.role) || privileged(roles) || (Array.isArray(roles) && roles.some(privileged)) ||
    (!!roles && typeof roles === 'object' && Object.entries(roles).some(([key, enabled]) => enabled && privileged(key)));
}
function protectedIdentity(user) {
  return !user || user.disabled === true || PROTECTED_EMAILS.includes(String(user.email || '').toLowerCase()) ||
    (user.providerData || []).some(provider => PROTECTED_EMAILS.includes(String(provider.email || '').toLowerCase())) ||
    hasAdminRole(user.customClaims || user);
}
function centreStudentKey(student) {
  return createHash('sha256').update(JSON.stringify([String(student?.name || '').trim(), String(student?.level || ''), String(student?.subject || '')])).digest('hex');
}
function isCentrePractice(user, nowMs = Date.now()) {
  return !!user && UID.test(user.uid || '') && user.firebase?.sign_in_provider === 'custom' &&
    !protectedIdentity(user) && user.centrePractice === true && UID.test(user.centreActorUid || '') &&
    user.centreActorUid !== user.uid && Number.isInteger(user.centreStudentIndex) && user.centreStudentIndex >= 0 && user.centreStudentIndex <= 7 &&
    typeof user.centreStudentKey === 'string' && /^[a-f0-9]{64}$/.test(user.centreStudentKey) &&
    Number.isInteger(user.centrePracticeExpiresAt) && user.centrePracticeExpiresAt > Math.floor(nowMs / 1000);
}
// 🔗 A child signed in by their personal class link or PIN (Ans Key's
// ansKeyLiveClass `study` action mints the token). The uid is the roster's own
// ("office-<family>-<child>"), the claim names the roster child, and the
// account holds exactly one student, at index 0.
const OFFICE_UID = /^office-[A-Za-z0-9-]{1,120}$/;
const OFFICE_ID = /^[A-Za-z0-9-]{1,60}_[A-Za-z0-9-]{1,60}$/;
function isOfficePass(user) {
  if (!user || user.firebase?.sign_in_provider !== 'custom' || user.officePass !== true) return false;
  if (!OFFICE_UID.test(user.uid || '') || !OFFICE_ID.test(user.officeId || '') || protectedIdentity(user)) return false;
  const [family, child] = String(user.officeId).split('_');
  return user.uid === 'office-' + family + '-' + child;
}
/* A guest account is what the page makes for a moment, to ask who a class PIN
   belongs to. Anybody can make any number of them, each with an allowance of its
   own, so no service that spends AI credit answers one. */
function isGuest(user) { return user?.firebase?.sign_in_provider === 'anonymous'; }
/* `papersMember` is said by papers-plan-guard.js alone, of an account whose Polymath Papers
   plan Stripe says is running: it may have signed in with an email and a password. */
function isSupportedStudent(user, nowMs = Date.now()) {
  return !!user?.uid && (user.firebase?.sign_in_provider === 'google.com' || (user.papersMember === true && !isGuest(user)) || isCentrePractice(user, nowMs) || isOfficePass(user));
}
function matchesCentreStudent(user, index, student, nowMs = Date.now()) {
  if (user?.firebase?.sign_in_provider === 'google.com' || user?.papersMember === true) return true;
  if (isOfficePass(user)) return index === 0;
  return isCentrePractice(user, nowMs) && user.centreStudentIndex === index &&
    (student === undefined || user.centreStudentKey === centreStudentKey(student));
}
module.exports = { ADMIN_EMAIL, PROTECTED_EMAILS, PRACTICE_SECONDS, UID, CentreError, hasAdminRole, protectedIdentity,
  centreStudentKey, isCentrePractice, isOfficePass, isGuest, isSupportedStudent, matchesCentreStudent };
