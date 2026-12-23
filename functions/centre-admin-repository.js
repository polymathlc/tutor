'use strict';

const { createHash, randomUUID } = require('node:crypto');
const { CentreError, protectedIdentity, centreStudentKey } = require('./centre-auth');
const { cleanStudent } = require('./centre-admin-service');
// Audit records and creation receipts must be denied to every browser client.
const AUDIT_COLLECTION = 'tutorCentreAdmin';
const NAME_CHUNK = 400, NAME_WAIT_MS = 8000;      // the page gives the whole change 20 seconds
const hash = value => createHash('sha256').update(value).digest('hex');
const conflict = () => new CentreError(409, 'student_changed', 'This student changed in another session. Refresh the roster and try again.');
function studentEntries(profile) {
  const entries = (Array.isArray(profile?.tutorOnboard?.students) ? profile.tutorOnboard.students : [])
    .map((value, rawIndex) => ({ rawIndex, value, student: typeof value === 'string'
      ? { name: value.trim(), level: '', subject: '' }
      : { name: String(value?.name || '').trim(), level: String(value?.level || ''), subject: String(value?.subject || '') } }))
    .filter(entry => entry.student.name);
  if (entries.length || !String(profile?.name || '').trim()) return entries;
  // Ans Key's hand-added rows predate this app's multi-child onboarding.
  return [{ rawIndex: -1, value: null, student: { name: String(profile.name).trim(),
    level: String(profile.level || ''), subject: String(profile.subject || '') } }];
}
function seedOnboarding(profile, students, time) {
  const existing = profile.tutorOnboard || {};
  const onboard = { ...existing, v: Math.max(2, Number(existing.v) || 0), students };
  // A recorded fee commitment survives an admin access edit. Only a legacy
  // centre record with no billing commitment receives the centre defaults.
  if (profile.managed === true && existing.payingFee !== true && existing.enrolled !== false && !String(existing.fee || '').trim()) {
    Object.assign(onboard, { parent: existing.parent || 'Centre student', enrolled: true, payingFee: false,
      fee: '', at: existing.at || new Date(time).toISOString() });
  }
  return onboard;
}
function selectStudent(profile, index, expected) {
  const entry = studentEntries(profile)[index];
  if (!entry || centreStudentKey(entry.student) !== centreStudentKey(expected)) throw conflict();
  return entry;
}
// Whose paper and whose mistake each one is, going by the children's levels as they stand: `child` is the name
// on the sign-in (see WHOSE PAPER IS IT in index.html). Where nobody can say, `children` holds everybody it may
// be: they all see it and nobody's Start fresh deletes it. Left with a level alone it would be read, after the
// move, as the sibling's who comes into that level. Answers the records that need a word, with it.
//   two in its level        those two, or those of them who take its subject, as the shelf has it today;
//   a level nobody is in    somebody was moved up before this was kept, so levels prove nothing: all of them.
// With one child everything is theirs, and says so before a brother can be added.
function recordsToName(profile, papers, mistakes = []) {
  const kids = studentEntries(profile).map(entry => entry.student);
  if (!kids.length) return { papers: [], mistakes: [] };
  const names = list => [...new Set(list.map(kid => kid.name))], everybody = { children: names(kids) };
  const bare = record => !record.child && !record.children?.length;
  const shelf = new Map(papers.map(paper => [paper.id, paper]));
  const strange = record => bare(record) && record.level && !kids.some(kid => kid.level === record.level);
  const moved = papers.some(strange) || mistakes.some(mistake => !shelf.has(mistake.docId) && strange(mistake));
  function who(record) {
    if (kids.length === 1) return { child: kids[0].name };
    if (moved) return everybody;
    const could = kids.filter(kid => kid.level === record.level);
    // Two children of one name: no name says which.
    if (could.length === 1) return kids.filter(kid => kid.name === could[0].name).length === 1 ? { child: could[0].name } : everybody;
    const take = could.filter(kid => !record.subject || kid.subject === record.subject || (kid.subject === 'both' && /^(math|science)$/.test(record.subject)));
    return { children: names(take.length ? take : could) };
  }
  const named = papers.filter(paper => bare(paper) && (paper.level || kids.length === 1)).map(paper => ({ ...paper, ...who(paper) }));
  named.forEach(paper => shelf.set(paper.id, paper));
  return { papers: named, mistakes: mistakes.filter(bare).flatMap(mistake => {
    const paper = shelf.get(mistake.docId);        // the paper's own word, while there is one
    if (paper) return [{ ...mistake, ...(paper.child ? { child: paper.child } : paper.children?.length ? { children: paper.children } : everybody) }];
    return mistake.level || kids.length === 1 ? [{ ...mistake, ...who(mistake) }] : [];
  }) };
}
function rejectProtectedProfile(profile) {
  if (!profile) throw new CentreError(404, 'student_not_found', 'This account is no longer on the roster.');
  if (protectedIdentity(profile)) throw new CentreError(403, 'protected_account', 'Teacher and staff accounts cannot be used for student practice.');
}
function result(targetUid, profile, index) {
  const students = studentEntries(profile).map(entry => entry.student);
  return { targetUid, studentIndex: index, student: students[index], students, profile };
}
function createCentreRepository(db, auth) {
  const profiles = db.collection('studentProfiles'), audit = db.collection(AUDIT_COLLECTION);
  async function safeAuth(targetUid, actorUid, profile, allowCreate = false) {
    if (targetUid === actorUid) throw new CentreError(403, 'protected_account', 'Choose a student account, rather than the teacher account.');
    let account;
    try { account = await auth.getUser(targetUid); }
    catch (error) {
      if (error.code !== 'auth/user-not-found') throw error;
      if (!allowCreate || profile.managed !== true) throw new CentreError(409, 'account_missing', 'This account has no sign-in record. Add a centre student or ask them to sign in once.');
      // A legacy hand-added roster row may never have had a login. Its UID
      // stays the same so its existing work stays attached to this student.
      try { account = await auth.createUser({ uid: targetUid, displayName: studentEntries(profile)[0]?.student.name || 'Centre student' }); }
      catch (createError) {
        if (createError.code !== 'auth/uid-already-exists') throw createError;
        account = await auth.getUser(targetUid);
      }
    }
    if (protectedIdentity(account)) throw new CentreError(403, 'protected_account', 'Teacher, staff and disabled accounts cannot be used for student practice.');
    return account;
  }
  async function createStudent(actorUid, requestId, student, time) {
    const receipt = audit.doc('create_' + hash(actorUid + '|' + requestId));
    const targetUid = 'centre_' + hash(actorUid + '|' + requestId).slice(0, 48), ref = profiles.doc(targetUid);
    const fingerprint = centreStudentKey(student);
    await db.runTransaction(async tx => {
      const saved = (await tx.get(receipt)).data();
      if (saved && (saved.actorUid !== actorUid || saved.fingerprint !== fingerprint || saved.targetUid !== targetUid)) throw conflict();
      if (!saved) {
        if ((await tx.get(ref)).exists) throw conflict();
        tx.set(receipt, { action: 'createStudent', actorUid, targetUid, fingerprint, requestedAt: time, state: 'pending' });
      }
    });
    const initial = { name: student.name, level: student.level, subject: student.subject, managed: true,
      tutorCentre: { createdBy: actorUid, createdAt: time },
      tutorOnboard: { v: 2, parent: 'Centre student', enrolled: true, payingFee: false, fee: '', at: new Date(time).toISOString(), students: [student] } };
    await safeAuth(targetUid, actorUid, initial, true);
    return db.runTransaction(async tx => {
      const [saved, snapshot] = await Promise.all([tx.get(receipt), tx.get(ref)]);
      const data = saved.data();
      if (!data || data.fingerprint !== fingerprint) throw conflict();
      if (data.state === 'complete') {
        if (!snapshot.exists) throw new CentreError(409, 'student_removed', 'This student was already added and has since been removed. Refresh the roster.');
        return result(targetUid, snapshot.data(), 0);
      }
      if (snapshot.exists) throw conflict();
      tx.set(ref, initial);
      tx.set(receipt, { ...data, state: 'complete', completedAt: time });
      return result(targetUid, initial, 0);
    });
  }
  /* THE LAST MOMENT THE OLD LEVELS ARE KNOWN. Two children on one sign-in share its worksheets and its mistake
     book, and what is from before `child` goes by level: moved up in January, the elder's would read as the younger
     one's, whose Start fresh would then delete it. Never a reason to refuse the teacher's change, nor to hold it
     for long: a book can be a thousand questions, so it is written in batches, and the change goes on after a while. */
  async function nameFamilyRecords(targetUid, profile) {
    const rows = snap => snap.docs.map(doc => ({ ...doc.data(), id: doc.id, ref: doc.ref }));
    const word = record => record.child ? { child: record.child } : { children: record.children };
    async function write(records) {
      for (let i = 0; i < records.length; i += NAME_CHUNK) {
        const part = records.slice(i, i + NAME_CHUNK), batch = db.batch();
        part.forEach(record => batch.update(record.ref, word(record)));
        // One that was deleted meanwhile refuses the whole batch: then each by itself.
        try { await batch.commit(); }
        catch { await Promise.allSettled(part.map(record => record.ref.update(word(record)))); }
      }
    }
    let timer;
    const work = (async () => {
      const [papers, mistakes] = await Promise.all([
        db.collection('tutorWorksheets').where('ownerUid', '==', targetUid).select('level', 'subject', 'child', 'children').get(),
        db.collection('users').doc(targetUid).collection('mistakes').select('level', 'subject', 'child', 'children', 'docId').get()
          .catch(() => { console.warn('centre_mistakes_not_read'); return { docs: [] }; })
      ]);
      const named = recordsToName(profile, rows(papers), rows(mistakes));
      await write(named.papers);
      await write(named.mistakes);
    })().catch(() => { console.warn('centre_papers_not_named'); });
    await Promise.race([work, new Promise(resolve => { timer = setTimeout(resolve, NAME_WAIT_MS); })]);
    clearTimeout(timer);
  }
  async function updateStudent(actorUid, targetUid, index, student, expected, time) {
    const ref = profiles.doc(targetUid), auditRef = audit.doc('update_' + randomUUID());
    const initial = (await ref.get()).data(); rejectProtectedProfile(initial);
    // Missing Auth on legacy hand-added profiles is repaired when practice
    // starts; editing their roster must still work before that first visit.
    try { await safeAuth(targetUid, actorUid, initial); }
    catch (error) { if (error.code !== 'account_missing' || initial.managed !== true) throw error; }
    if (selectStudent(initial, index, expected).student.level !== student.level) await nameFamilyRecords(targetUid, initial);
    return db.runTransaction(async tx => {
      const snapshot = await tx.get(ref), profile = snapshot.data(); rejectProtectedProfile(profile);
      const entry = selectStudent(profile, index, expected);
      // Adventure progress is keyed by the learner's name. An access edit
      // must never silently create a different adventure identity.
      if (student.name !== entry.student.name) throw new CentreError(400, 'student_name_locked', 'Keep this student’s name unchanged when editing level and subject access.');
      const legacy = entry.rawIndex === -1, students = legacy ? [] : profile.tutorOnboard.students.slice();
      students[legacy ? 0 : entry.rawIndex] = { ...(entry.value && typeof entry.value === 'object' ? entry.value : {}), ...student };
      const patch = { tutorOnboard: legacy ? seedOnboarding(profile, students, time) : { ...profile.tutorOnboard, students } };
      if (index === 0) { patch.level = student.level; patch.subject = student.subject; }
      if (!String(profile.name || '').trim() || (index === 0 && profile.name === entry.student.name)) patch.name = student.name;
      tx.update(ref, patch);
      tx.set(auditRef, { action: 'updateStudent', actorUid, targetUid, studentIndex: index, before: entry.student, after: student, at: time });
      return result(targetUid, { ...profile, ...patch }, index);
    });
  }
  async function startPractice(actorUid, targetUid, index, expected, time) {
    const ref = profiles.doc(targetUid), snapshot = await ref.get(), profile = snapshot.data();
    rejectProtectedProfile(profile);
    const entry = selectStudent(profile, index, expected);
    cleanStudent(entry.student);
    await safeAuth(targetUid, actorUid, profile, true);
    const auditRef = audit.doc('practice_' + randomUUID());
    return db.runTransaction(async tx => {
      let current = (await tx.get(ref)).data(); rejectProtectedProfile(current);
      const selected = selectStudent(current, index, expected);
      cleanStudent(selected.student);
      if (selected.rawIndex === -1) {
        const tutorOnboard = seedOnboarding(current, [selected.student], time);
        tx.update(ref, { tutorOnboard });
        current = { ...current, tutorOnboard };
      }
      tx.set(auditRef, { action: 'startPractice', actorUid, targetUid, studentIndex: index, studentKey: centreStudentKey(selected.student), at: time });
      return result(targetUid, current, index);
    });
  }
  return { createStudent, updateStudent, startPractice };
}
module.exports = { AUDIT_COLLECTION, studentEntries, selectStudent, recordsToName, createCentreRepository };
