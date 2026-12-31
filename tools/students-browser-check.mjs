/* =====================================================================
   👥 MY STUDENTS, “WHO IS THIS FOR?” AND 📚 POLYMATH PAPERS — in a real
   browser  (v1.116.0)
   ---------------------------------------------------------------------
   Opens index.html (Study Buddy) and papers.html (Polymath Papers) in
   Chromium, signs a fake family in, and drives it with real taps:

   Study Buddy
   • a sign-in with one child: every activity (📕 Mistakes, 🔎/📚 papers,
     📈 progress, a paper's Open…) asks “Who is this for?” first, and the
     same tap goes on once a child is chosen; “Not now” does nothing;
   • ➕ Add a student from that window: name, level, subject, saved to the
     roster row with the server's own list kept, the account's untagged
     papers and mistakes given to the FIRST child before the second
     arrives, and the new child working at once;
   • from then on each child's book is their own: myMistakes() and the
     counts in 👥 My students split them, and a paper brought in is filed
     under the child it was asked for;
   • the teacher is never asked.

   Uploads
   • ⬆ Upload a worksheet asks who it is for, opens Study Buddy's upload
     window, and a picked PDF goes up filed under that child;
   • the record written is the uploader's own paper (tutorWorksheets,
     ownerUid = this sign-in, child = the student), not set for any class,
     and nothing is added to the paper library;
   • a dropped PDF opens the same upload window;

   Polymath Papers (v1.117.0, papers-home.js), on a laptop and a phone
   • its home screen is five buttons, with the student at the top left;
   • ➕ Add a student from there; one student is never asked about, two are
     asked about once a visit; a library paper is filed under the child.

   Firebase, the paper endpoint and the list are faked in the page, so
   nothing leaves the machine.

     node tools/students-browser-check.mjs
     STUDENTS_SHOTS=dir   also saves pictures
     CHROMIUM=/path       a Chromium/Chrome to use instead of Playwright's
   ===================================================================== */
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const PW = process.env.PW || '/opt/node22/lib/node_modules/playwright/index.mjs';
let chromium;
try {
  ({ chromium } = await import(PW.startsWith('file:') ? PW : pathToFileURL(path.resolve(PW)).href));
} catch (e) {
  try { ({ chromium } = await import('playwright')); }
  catch (e2) { console.log('students-browser-check: no Playwright — skipped.'); process.exit(0); }
}
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SHOTS = process.env.STUDENTS_SHOTS || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0;
const ok = (name, cond, note) => {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (note ? '\n      ' + note : '')); }
};
const ENDPOINT = 'https://us-central1-mathgen--app.cloudfunctions.net/studyBuddyPaper';
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const LIST = { source: 'https://sgexam.com/', papers: [] };
for (const [y, sc] of [[2026, 'Nan Hua'], [2025, 'Ai Tong'], [2025, 'Rosyth']]) {
  LIST.papers.push({ t: `${y}-P5-Maths-SA2-${sc}`, u: `https://sgexam.com/subject/maths/${y}-p5-maths-sa2-${sc.toLowerCase().replace(/\W+/g, '-')}/`, y, l: 'P5', s: 'math', sl: 'Maths', e: 'SA2', sc });
}
for (const [y, sc] of [[2026, 'Henry Park'], [2024, 'Tao Nan']]) {
  LIST.papers.push({ t: `${y}-P4-Science-SA2-${sc}`, u: `https://sgexam.com/subject/science/${y}-p4-science-sa2-${sc.toLowerCase().replace(/\W+/g, '-')}/`, y, l: 'P4', s: 'science', sl: 'Science', e: 'SA2', sc });
}

const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
  ...(process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {})
});

/* The family and the pretend server, inside the page. */
async function signInFamily(page, { teacher = false } = {}) {
  await page.evaluate(async teacher => {
    window.__server = {
      row: { name: 'Mei', level: 'P5', subject: 'math', ansKeyOwn: 'kept',
             tutorOnboard: { v: 2, parent: 'Mrs Tan', enrolled: true, students: [{ name: 'Mei', level: 'P5', subject: 'math', classId: 'mon-7pm' }] } },
      papers: {
        p1: { id: 'p1', ownerUid: 'u1', name: 'Mei’s old paper', level: 'P5', subject: 'math' },
        p2: { id: 'p2', ownerUid: 'u1', name: 'Mei’s fractions', level: 'P5', subject: 'math', child: 'Mei' }
      },
      mistakes: {
        m1: { id: 'm1', docId: 'p1', level: 'P5', subject: 'math', q: '1' },
        m2: { id: 'm2', docId: 'p1', level: 'P5', subject: 'math', q: '2' },
        m3: { id: 'm3', docId: 'p2', level: 'P5', subject: 'math', q: '3', child: 'Mei' },
        // From a paper long deleted, with no name: only its level says whose it was.
        m0: { id: 'm0', docId: 'gone', level: 'P5', subject: 'math', q: '9' }
      },
      writes: []
    };
    const S = window.__server;
    window.firebase = window.firebase || {};
    firebase.firestore = firebase.firestore || {};
    firebase.firestore.FieldValue = firebase.firestore.FieldValue || { serverTimestamp: () => 'now' };
    currentUser = teacher
      ? { uid: 'teacher', email: ADMIN_EMAIL, displayName: 'Mr Chung', getIdToken: async () => 'id-token' }
      : { uid: 'u1', email: 'tan.family@example.com', displayName: 'Mrs Tan', getIdToken: async () => 'id-token' };
    window.liveAppCheckToken = async () => 'app-check';
    /* THE PRETEND FIRESTORE. Closer to the real one than a stub: the roster
       row is read and written in a transaction (`tx.set` with merge replaces
       `tutorOnboard.students` and keeps every other field, as Firestore's
       merge does with an array), the shelf is a query by ownerUid, papers
       and mistakes are written by batches, and a scenario can switch on
       `S.fail.read` (the shelf cannot be read), `S.fail.name` (the naming
       is refused) or `S.between` (another device writes the row between
       the first read and the transaction). */
    S.fail = {};
    S.between = null;
    S.sets = [];
    S.rowWrites = 0;
    const clone = x => JSON.parse(JSON.stringify(x));
    const merge = (into, patch) => {
      for (const [k, v] of Object.entries(patch)) {
        if (v && typeof v === 'object' && !Array.isArray(v) && into[k] && typeof into[k] === 'object' && !Array.isArray(into[k])) merge(into[k], v);
        else into[k] = clone(v);
      }
      return into;
    };
    rosterAsk = async () => ({ profile: clone(S.row) });
    peopleRef = () => ({ kind: 'people' });
    const PEOPLE = { kind: 'people' };
    const refFor = (col, id) => ({ col, id, kind: col,
      set: async d => { S.sets.push({ col, id, data: clone(d) }); },
      update: async w => {
        if (S.fail.name) throw Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
        const store = col === 'mistakes' ? S.mistakes : S.papers;
        if (!store[id]) throw Object.assign(new Error('gone'), { code: 'not-found' });
        Object.assign(store[id], w);
      } });
    let made = 0;
    db = {
      collection: name => ({
        doc: id => refFor(name, id || 'new' + (++made)),
        where: (field, op, value) => ({ get: async () => {
          if (S.fail.read) throw Object.assign(new Error('offline'), { code: 'unavailable' });
          const rows = Object.values(S.papers).filter(w => w[field] === value);
          return { forEach: cb => rows.forEach(w => cb({ id: w.id, data: () => clone(w) })) };
        } })
      }),
      runTransaction: async fn => {
        if (S.between) { const between = S.between; S.between = null; between(S.row); }
        return fn({
          get: async ref => ref.kind === 'people'
            ? { exists: true, data: () => clone(S.row) }
            : { exists: !!S.papers[ref.id], data: () => S.papers[ref.id] },
          set: (ref, patch, opt) => {
            if (ref.kind !== 'people') throw new Error('unexpected set');
            S.rowWrites++;
            S.writes.push(clone({ patch, merge: !!(opt && opt.merge) }));
            if (opt && opt.merge) merge(S.row, patch); else S.row = clone(patch);
          },
          update: (ref, w) => Object.assign(S.papers[ref.id], w)
        });
      },
      batch: () => {
        const ups = [];
        return {
          update: (ref, w) => ups.push([ref, w]),
          commit: async () => {
            if (S.fail.name) throw Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
            for (const [ref] of ups) {
              const store = ref.col === 'mistakes' ? S.mistakes : S.papers;
              if (!store[ref.id]) throw Object.assign(new Error('gone'), { code: 'not-found' });
            }
            ups.forEach(([ref, w]) => Object.assign((ref.col === 'mistakes' ? S.mistakes : S.papers)[ref.id], w));
          }
        };
      }
    };
    mistakesCollRef = () => ({
      get: async () => {
        if (S.fail.read) throw Object.assign(new Error('offline'), { code: 'unavailable' });
        return { forEach: cb => Object.values(S.mistakes).forEach(m => cb({ id: m.id, data: () => clone(m) })) };
      },
      doc: id => refFor('mistakes', id)
    });
    // What the shelf and the book would read from the server, kept in step with the pretend one.
    loadWorksheets = async function () {
      ownSheets = Object.values(S.papers).map(w => ({ id: w.id, assignmentId: '', level: w.level, subject: w.subject, child: w.child || '', children: null }));
      worksheets = Object.values(S.papers).map(w => Object.assign({}, w)).filter(canSeeWorksheet);
      renderWorksheets();
    };
    mistakes = Object.values(S.mistakes).map(m => Object.assign({}, m));
    window.__uploads = [];
    uploadPile = async function (pdfs, s) { window.__uploads.push({ name: pdfs[0].name, child: s.child, level: s.level, push: s.push }); };
    uploadPut = async function () {};   // Storage: the bytes would go to the uploader's own folder
    libsReady = () => true;          // the Firebase scripts are not loaded here: everything they do is faked above
    showView('home');
    if (!teacher) adoptStudents(S.row);
    renderAuth();
    await loadWorksheets();
  }, teacher);
}

async function openApp(file, label, opts = {}) {
  console.log('\n' + label);
  const ctx = await browser.newContext(opts.context || { viewport: { width: 1180, height: 820 } });
  await ctx.addInitScript(list => {
    const real = window.fetch.bind(window);
    window.fetch = (url, init) => /papers\/sgexam\.json/.test(String(url))
      ? Promise.resolve(new Response(JSON.stringify(list), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      : real(url, init);
  }, LIST);
  const fetched = [];
  await ctx.route('**/*', route => {
    const url = route.request().url();
    if (url.startsWith('file:')) return route.continue();
    if (url === ENDPOINT) {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST' } });
      fetched.push(JSON.parse(req.postData() || '{}').url);
      return route.fulfill({ status: 200, contentType: 'application/pdf', body: PDF,
        headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'X-Paper-Name', 'X-Paper-Name': encodeURIComponent('2026 P5 Maths SA2 Nan Hua') } });
    }
    return route.abort();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);      // a missing button fails the check, it does not hang it
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(pathToFileURL(path.join(ROOT, file)).href);
  await page.waitForTimeout(900);
  return { ctx, page, errors, fetched };
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };
const windowFits = async page => {
  const fit = await page.evaluate(() => {
    const card = document.querySelector('#studentsModal .modalCard'), row = document.querySelector('#studentsModal .stuRow');
    return { overflow: card.scrollWidth - card.clientWidth, row: row.getBoundingClientRect().height, right: card.getBoundingClientRect().right, vw: innerWidth };
  });
  ok('the window fits: no sideways scroll, rows finger-sized', fit.overflow <= 1 && fit.row >= 44 && fit.right <= fit.vw + 0.5, JSON.stringify(fit));
};
const picker = page => page.locator('#studentsModal.open');
const rowsIn = page => page.locator('#studentsModal .stuRow');

/* ---------------- a family in Study Buddy ---------------- */
{
  const { ctx, page, errors } = await openApp('index.html', 'Study Buddy (index.html)');
  const tag = 'tutor';
  await signInFamily(page);
  await page.evaluate(() => paperListLoad());

  ok('Study Buddy keeps its own name and its ⬆ Upload', (await page.locator('.brandTitle').textContent()) === 'Study Buddy' &&
    await page.locator('#uploadBtn').isVisible());
  ok('👥 My students is on the home screen', await page.locator('#studentsBtn').isVisible());

  // 📕 with ONE child: asked, one tap, and the tap goes on.
  await page.locator('#mistakesBtn').click();
  ok('📕 Mistakes asks “Who is this for?” first', await picker(page).count() === 1 &&
    (await page.locator('#stuTitle').textContent()) === 'Who is this for?' &&
    /Open the mistake book/.test(await page.locator('#stuFor').textContent()));
  ok('…with the one child and ➕ Add a student', (await rowsIn(page).count()) === 1 && await page.locator('#stuAddOpen').isVisible());
  ok('…and the book did not open behind it', await page.evaluate(() => view) === 'home');
  await shot(page, tag + '-1-who-is-this-for');
  await page.locator('#stuClose').click();
  ok('“Not now” closes it and nothing happens', await picker(page).count() === 0 && await page.evaluate(() => view) === 'home');

  await page.locator('#mistakesBtn').click();
  await page.waitForTimeout(100);
  ok('(while the window is up the page under it is shut)', await page.evaluate(() => document.getElementById('app').inert === true));
  // What the let-through tap finds: a window opened by it (✦ Adventure) remembers the page as it is at that moment.
  await page.evaluate(() => { window.__appShutAtTap = null; document.getElementById('mistakesBtn').addEventListener('click', () => { window.__appShutAtTap = document.getElementById('app').inert; }, { once: true }); });
  await rowsIn(page).first().click();
  await page.waitForFunction(() => view === 'mistake', null, { timeout: 3000 }).catch(() => {});
  ok('choosing Mei lets the same tap through: the mistake book opens', await page.evaluate(() => view) === 'mistake');
  ok('…and the page is open again by the time that tap arrives', await page.evaluate(() => window.__appShutAtTap) === false, await page.evaluate(() => window.__appShutAtTap));
  ok('…Mei has all four of her mistakes', await page.evaluate(() => myMistakes().length) === 4);
  await page.evaluate(() => goHome());
  await page.waitForTimeout(200);

  // ⌨ The same with the keyboard: Enter on 📈 Progress, Enter on the child, and the window has the keyboard; Escape gives it back.
  for (const [btn, win] of [['#progressBtn', '#progressModal'], ['#uploadBtn', '#uploadModal']]) {
    if (!await page.locator(btn).isVisible()) continue;
    await page.evaluate(s => document.querySelector(s).focus(), btn); await page.keyboard.press('Enter'); await page.waitForTimeout(120);
    ok('⌨ ' + btn + ': Enter asks, with the child working now under the keyboard', await picker(page).count() === 1 && await page.evaluate(() => !!document.activeElement.closest('#studentsModal .stuRow.on')));
    await page.keyboard.press('Enter');
    const inIt = await page.waitForFunction(s => { const m = document.querySelector(s); return m && m.classList.contains('open') && m.contains(document.activeElement); }, win, { timeout: 3000 }).then(() => true, () => false);
    ok('⌨ ' + btn + ': Enter on the child opens ' + win + ' with the keyboard in it', inIt, await page.evaluate(s => [document.querySelector(s).className, document.activeElement.id || document.activeElement.className, document.getElementById('app').inert], win));
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    ok('⌨ ' + btn + ': Escape gives the keyboard back to the button, and the page is alive', await page.evaluate(s => document.activeElement === document.querySelector(s) && !document.getElementById('app').inert, btn), await page.evaluate(() => document.activeElement.id || document.activeElement.className));
    await page.evaluate(s => document.querySelector(s).classList.remove('open'), win); await page.waitForTimeout(100);
  }

  // ➕ Add a student from the window, and carry on as them.
  await page.locator('#findPaperBtn').click();
  ok('🔎 Find exam paper asks too', await picker(page).count() === 1 &&
    /Find a paper/.test(await page.locator('#stuFor').textContent()));
  await page.locator('#stuAddOpen').click();
  ok('➕ opens the form with Add disabled until it is filled', await page.locator('#stuName').isVisible() &&
    await page.locator('#stuAddSave').isDisabled());
  await page.fill('#stuName', 'mei');
  await page.locator('#stuAdd .pickChip', { hasText: /^P4$/ }).click();
  ok('a second “Mei” is refused in words', /already/.test(await page.locator('#stuAddMsg').textContent()) && await page.locator('#stuAddSave').isDisabled());
  await page.fill('#stuName', 'Jun');
  await page.locator('#stuAdd .pickChip', { hasText: /^Science$/ }).click();
  await shot(page, tag + '-2-add-a-student');
  await page.locator('#stuAddSave').click();
  await page.waitForFunction(() => myStudents.length === 2, null, { timeout: 4000 }).catch(() => {});
  const after = await page.evaluate(() => ({
    roster: myStudents.map(s => s.name + ' ' + s.level + ' ' + s.subject),
    active: activeStudent() && activeStudent().name,
    writes: __server.writes,
    paperP1: __server.papers.p1.child, m1: __server.mistakes.m1.child, m2: __server.mistakes.m2.child, m0: __server.mistakes.m0.child,
    row: __server.row,
    modal: document.querySelector('#uploadModal.open') ? 'open' : 'shut',
    level: document.getElementById('upPickLevel').value, subject: document.getElementById('upPickSubject').value
  }));
  ok('Jun is saved on the roster after Mei', JSON.stringify(after.roster) === JSON.stringify(['Mei P5 math', 'Jun P4 science']), JSON.stringify(after.roster));
  ok('…written once, in a transaction, with merge, and only the students', after.writes.length === 1 && after.writes[0].merge &&
    JSON.stringify(Object.keys(after.writes[0].patch)) === '["tutorOnboard"]' &&
    JSON.stringify(Object.keys(after.writes[0].patch.tutorOnboard)) === '["students"]', JSON.stringify(after.writes));
  ok('…every other field kept: the parent’s answers, the row’s own fields, and Mei’s own entry',
    after.row.tutorOnboard.parent === 'Mrs Tan' && after.row.ansKeyOwn === 'kept' && after.row.level === 'P5' &&
    after.row.tutorOnboard.students[0].classId === 'mon-7pm', JSON.stringify(after.row));
  ok('…Mei’s unnamed paper and mistakes (one from a deleted paper too) were given HER name first',
    after.paperP1 === 'Mei' && after.m1 === 'Mei' && after.m2 === 'Mei' && after.m0 === 'Mei',
    JSON.stringify(after));
  ok('…Jun is the one working now', after.active === 'Jun');
  ok('…and the held tap went on: the paper library opened on Jun’s P4 Science', after.modal === 'open' && after.level === 'P4' && after.subject === 'Science',
    JSON.stringify(after));
  await shot(page, tag + '-3-library-for-jun');

  // Bring a paper in for Jun from the library.
  await page.selectOption('#upPickLevel', 'P4');
  await page.locator('#upPickList .upPickRow').first().click();
  await page.waitForFunction(() => window.__uploads.length > 0, null, { timeout: 5000 }).catch(() => {});
  const up = await page.evaluate(() => window.__uploads.slice());
  ok('a library paper comes in, filed under Jun', up.length === 1 && up[0].child === 'Jun' && up[0].level === 'P4', JSON.stringify(up));
  await page.evaluate(() => document.getElementById('uploadModal').classList.remove('open'));

  // Each child's book is their own.
  const books = await page.evaluate(async () => {
    mistakes = Object.values(__server.mistakes).map(m => Object.assign({}, m));
    mistakes.push({ id: 'm4', docId: 'pj', level: 'P4', subject: 'science', q: '1', child: 'Jun' });
    _mineOf.all = null;
    const out = { counts: mistakesByStudent(), papers: papersByStudent() };
    pickStudent(1);
    out.jun = myMistakes().map(m => m.id);
    pickStudent(0);
    out.mei = myMistakes().map(m => m.id);
    out.child = childToKeep();
    return out;
  });
  ok('mistakes are kept apart: Mei 4, Jun 1', JSON.stringify(books.counts) === '[4,1]', JSON.stringify(books));
  ok('…Jun’s book holds only his', JSON.stringify(books.jun) === '["m4"]', JSON.stringify(books.jun));
  ok('…Mei’s only hers', JSON.stringify(books.mei.sort()) === '["m0","m1","m2","m3"]', JSON.stringify(books.mei));
  ok('…and what is filed next goes under whoever is working', books.child === 'Mei');

  // Now two children: Open on Mei's paper, then choose Jun.
  await page.locator('#wsList .wsCardFoot .btnPrimary').first().click();
  ok('a paper’s Open asks too, listing both children', await picker(page).count() === 1 && (await rowsIn(page).count()) === 2 &&
    /Open this paper/.test(await page.locator('#stuFor').textContent()));
  ok('…each with their own counts', /4 mistakes/.test(await rowsIn(page).nth(0).textContent()) && /1 mistake(?!s)/.test(await rowsIn(page).nth(1).textContent()),
    await page.locator('#stuList').textContent());
  await shot(page, tag + '-4-two-children');
  await rowsIn(page).nth(1).click();
  await page.waitForTimeout(300);
  ok('choosing Jun for Mei’s paper shows Jun’s shelf instead of opening it under his name',
    await page.evaluate(() => activeStudent().name) === 'Jun' && await page.evaluate(() => view) === 'home');

  // 👥 My students: change a level.
  await page.locator('#studentsBtn').click();
  ok('👥 My students lists both, with papers and mistakes', (await page.locator('#stuTitle').textContent()) === '👥 My students' &&
    (await rowsIn(page).count()) === 2);
  await page.locator('#stuList .stuRow').nth(1).locator('button', { hasText: 'Level & subject' }).click();
  await page.locator('.stuEdit .pickChip', { hasText: /^P5$/ }).click();
  await page.locator('.stuEdit .pickChip', { hasText: /^Mathematics$/ }).click();
  await shot(page, tag + '-5-my-students');
  await page.locator('.stuEdit .btnPrimary').click();
  await page.waitForFunction(() => myStudents[1] && myStudents[1].level === 'P5', null, { timeout: 4000 }).catch(() => {});
  const edited = await page.evaluate(() => ({ roster: myStudents.map(s => s.name + ' ' + s.level + ' ' + s.subject), stored: __server.row.tutorOnboard.students.length }));
  ok('Jun moves to P5 Maths, the name and Mei unchanged', JSON.stringify(edited.roster) === JSON.stringify(['Mei P5 math', 'Jun P5 math']) && edited.stored === 2,
    JSON.stringify(edited));
  await page.locator('#stuClose').click();

  // ⬆ UPLOAD — Study Buddy's own flow, in both apps, filed under the child it was asked for.
  for (const [i, who] of [[0, 'Mei'], [1, 'Jun']]) {
    await page.locator('#uploadBtn').click();
    ok('⬆ Upload asks who it is for (' + who + ')', await picker(page).count() === 1 && /Upload a worksheet/.test(await page.locator('#stuFor').textContent()));
    await rowsIn(page).nth(i).click();
    await page.waitForSelector('#uploadModal.open', { timeout: 3000 }).catch(() => {});
    ok('…then Study Buddy’s upload window opens for ' + who, (await page.locator('#upTitle').textContent()) === 'Upload a worksheet' &&
      await page.locator('#upGo').isVisible() && await page.evaluate(() => activeStudent().name) === who &&
      new RegExp('Saved as ' + who + '’s').test(await page.locator('#upWhoLine').textContent()));
    if (i === 0) await shot(page, tag + '-6-upload-for-mei');
    const n = await page.evaluate(() => window.__uploads.length);
    await page.setInputFiles('#fileInput', { name: who.toLowerCase() + '-homework.pdf', mimeType: 'application/pdf', buffer: PDF });
    await page.waitForFunction(k => window.__uploads.length > k, n, { timeout: 4000 }).catch(() => {});
    const last = await page.evaluate(() => window.__uploads[window.__uploads.length - 1]);
    ok('…the picked PDF goes up filed under ' + who + ', not set for any class', last && last.name === who.toLowerCase() + '-homework.pdf' &&
      last.child === who && !last.push, JSON.stringify(last));
  }
  // The record itself: the uploader's own paper, nowhere shared.
  const rec = await page.evaluate(async () => {
    const listBefore = paperList ? paperList.length : 0;
    pickStudent(0);
    openUploadModal();
    const s = uploadSettings();
    document.getElementById('uploadModal').classList.remove('open');
    const id = await uploadRecordNow(new Uint8Array([37, 80, 68, 70, 45]), 2, 'Mei’s own worksheet', s, 'u1');
    const listAfter = paperList ? paperList.length : 0;
    return { id, sets: __server.sets.map(x => ({ col: x.col, owner: x.data.ownerUid, child: x.data.child, owed: !!x.data.setOwed, shelf: x.data.shelf })), listBefore, listAfter };
  });
  ok('the upload is written as the uploader’s own paper: tutorWorksheets, this sign-in, Mei',
    rec.id && rec.sets.length === 1 && rec.sets[0].col === 'tutorWorksheets' && rec.sets[0].owner === 'u1' && rec.sets[0].child === 'Mei', JSON.stringify(rec));
  ok('…not set for the class, and nothing added to the paper library', !rec.sets[0].owed && rec.sets[0].shelf === '' && rec.listBefore === rec.listAfter,
    JSON.stringify(rec));
  ok('…and no other collection was written', rec.sets.every(x => x.col === 'tutorWorksheets'));
  await page.evaluate(() => uploadDropped([new File([new Uint8Array([37, 80, 68, 70, 45])], 'dropped.pdf', { type: 'application/pdf' })]));
  ok('a dropped PDF asks who it is for', await picker(page).count() === 1);
  await rowsIn(page).nth(1).click();
  await page.waitForSelector('#uploadModal.open', { timeout: 3000 }).catch(() => {});
  const drop = await page.evaluate(() => ({ open: !!document.querySelector('#uploadModal.open'), go: document.getElementById('upGo').textContent, who: document.getElementById('upWhoLine').textContent }));
  ok('…then the same upload window opens, for Jun', drop.open && /dropped/.test(drop.go) && /Jun’s/.test(drop.who), JSON.stringify(drop));
  await page.evaluate(() => document.getElementById('uploadModal').classList.remove('open'));
  ok('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------------- what can go wrong with the roster and the book ---------------- */
{
  const { ctx, page, errors } = await openApp('index.html', 'When things go wrong (Study Buddy)');
  const add = async name => {
    await page.locator('#studentsBtn').click();
    await page.locator('#stuAddOpen').click();
    await page.fill('#stuName', name);
    await page.locator('#stuAdd .pickChip', { hasText: /^P4$/ }).click();
    await page.locator('#stuAdd .pickChip', { hasText: /^Science$/ }).click();
    await page.locator('#stuAddSave').click();
    await page.waitForFunction(() => !document.getElementById('stuAddSave') || !/Saving/.test(document.getElementById('stuAddSave').textContent), null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(150);
  };

  // ① The shelf cannot be read: no second child over a book that was not split.
  await signInFamily(page);
  await page.evaluate(() => { __server.fail.read = true; });
  await add('Jun');
  let st = await page.evaluate(() => ({ kids: myStudents.length, stored: __server.row.tutorOnboard.students.length, writes: __server.rowWrites,
    msg: document.getElementById('stuAddMsg') && document.getElementById('stuAddMsg').textContent, m1: __server.mistakes.m1.child || '' }));
  ok('shelf or book unreadable: Jun is NOT added, nothing written, and the family is told why',
    st.kids === 1 && st.stored === 1 && st.writes === 0 && /could not be read/.test(st.msg) && st.m1 === '', JSON.stringify(st));

  // ② The naming is refused: still no second child.
  await page.evaluate(() => { __server.fail.read = false; __server.fail.name = true; });
  await page.locator('#stuAddSave').click();
  await page.waitForTimeout(300);
  st = await page.evaluate(() => ({ kids: myStudents.length, writes: __server.rowWrites, msg: document.getElementById('stuAddMsg').textContent }));
  ok('naming refused: Jun is NOT added and nothing written', st.kids === 1 && st.writes === 0 && /could not be given/.test(st.msg), JSON.stringify(st));
  await page.locator('#stuClose').click();

  // ③ Another device adds Ava between the first read and the write.
  await page.evaluate(() => {
    __server.fail.name = false;
    __server.between = row => row.tutorOnboard.students.push({ name: 'Ava', level: 'P6', subject: 'english' });
  });
  await add('Jun');
  st = await page.evaluate(() => ({ stored: __server.row.tutorOnboard.students.map(x => x.name), msg: (document.getElementById('stuAddMsg') || {}).textContent || '' }));
  ok('a child added on another device meanwhile is never lost, and this add is refused in words',
    JSON.stringify(st.stored) === '["Mei","Ava"]' && /Another device/.test(st.msg), JSON.stringify(st));
  await page.locator('#stuClose').click();
  await ctx.close();
}
{
  const { ctx, page, errors } = await openApp('index.html', 'A level change, a link and a dropped PDF (Study Buddy)');
  await signInFamily(page);
  // Two children already, and a mistake with no name at P4 Science: Jun's by level.
  await page.evaluate(async () => {
    __server.row.tutorOnboard.students.push({ name: 'Jun', level: 'P4', subject: 'science' });
    __server.mistakes.m5 = { id: 'm5', docId: 'old', level: 'P4', subject: 'science', q: '5' };
    __server.mistakes.m6 = { id: 'm6', docId: 'old2', level: 'P6', subject: 'science', q: '6' };
    adoptStudents(__server.row);
    mistakes = Object.values(__server.mistakes).map(m => Object.assign({}, m));
    _mineOf.all = null;
    await studentsSave(list => TutorStudents.pure.withEdited(list, 'Jun', { level: 'P5', subject: 'math' }, { levels: STUDENT_LEVELS, subjectsFor: levelSubjects }));
  });
  const lv = await page.evaluate(() => ({
    m5: __server.mistakes.m5.child, m6: __server.mistakes.m6.children, m0: __server.mistakes.m0.child || __server.mistakes.m0.children,
    roster: __server.row.tutorOnboard.students.map(x => x.name + ' ' + x.level + ' ' + x.subject), rowLevel: __server.row.level, last: __server.writes[__server.writes.length - 1]
  }));
  ok('before Jun moves P4 → P5, his unnamed P4 mistake is written down as his', lv.m5 === 'Jun', JSON.stringify(lv));
  ok('…a mistake nobody can be sure of is shown to both, never silently given to one', JSON.stringify(lv.m6) === '["Mei","Jun"]', JSON.stringify(lv));
  ok('…Mei’s P5 one stays hers', lv.m0 === 'Mei', JSON.stringify(lv));
  ok('…Jun is P5 Maths now, and the row’s own level (Mei’s) is not rewritten', JSON.stringify(lv.roster) === '["Mei P5 math","Jun P5 math"]' &&
    lv.rowLevel === 'P5' && !('level' in lv.last.patch), JSON.stringify(lv));

  // A worksheet named on the link asks first.
  await page.evaluate(() => {
    window.__opened = [];
    openWorksheet = async id => { window.__opened.push(id + ':' + activeStudent().name); };
    worksheetsLoaded = true; listOffline = false; assignmentsLoaded = true;
    pickStudent(1);
    OPEN_LINK_ID = 'p2';
    window.__link = openFromLink();
  });
  await page.waitForSelector('#studentsModal.open', { timeout: 3000 }).catch(() => {});
  ok('a worksheet opened from a link asks who it is for first', await picker(page).count() === 1 &&
    /worksheet from your link/.test(await page.locator('#stuFor').textContent()) && (await page.evaluate(() => window.__opened.length)) === 0);
  await rowsIn(page).nth(0).click();
  await page.evaluate(() => window.__link);
  ok('…and opens it as Mei once Mei is chosen', JSON.stringify(await page.evaluate(() => window.__opened)) === '["p2:Mei"]',
    JSON.stringify(await page.evaluate(() => window.__opened)));
  await page.evaluate(() => { OPEN_LINK_ID = 'p2'; window.__link = openFromLink(); });
  await page.waitForSelector('#studentsModal.open', { timeout: 3000 }).catch(() => {});
  await page.locator('#stuClose').click();
  await page.evaluate(() => window.__link);
  ok('…“Not now” opens nothing', (await page.evaluate(() => window.__opened.length)) === 1);

  // A dropped PDF asks first, then opens the upload for the chosen child.
  await page.evaluate(() => uploadDropped([new File([new Uint8Array([37, 80, 68, 70, 45])], 'dropped.pdf', { type: 'application/pdf' })]));
  ok('a dropped PDF asks who it is for before anything opens', await picker(page).count() === 1 &&
    /dropped PDF/.test(await page.locator('#stuFor').textContent()) && await page.locator('#uploadModal.open').count() === 0);
  await rowsIn(page).nth(1).click();
  await page.waitForSelector('#uploadModal.open', { timeout: 3000 }).catch(() => {});
  ok('…then the upload window opens for Jun, with the dropped file ready', /Jun’s/.test(await page.locator('#upWhoLine').textContent()) &&
    /dropped/.test(await page.locator('#upGo').textContent()));
  ok('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------------- the teacher is never asked ---------------- */
{
  const { ctx, page, errors } = await openApp('index.html', 'The teacher');
  await signInFamily(page, { teacher: true });
  await page.locator('#progressBtn').click();
  await page.waitForTimeout(300);
  ok('📈 opens with no question for the teacher', await picker(page).count() === 0);
  ok('…and 👥 My students is not offered', !(await page.locator('#studentsBtn').isVisible()));
  ok('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------------- a phone ---------------- */
{
  const { ctx, page, errors } = await openApp('index.html', 'Study Buddy on a phone', { context: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } });
  await signInFamily(page);
  await page.locator('#mistakesBtn').tap();
  await windowFits(page);
  await shot(page, 'tutor-7-phone');
  ok('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------------- 📚 Polymath Papers: five buttons (papers-home.js) ----------------
   The whole of it, against real emulators, is qa/regress/papers.mjs. */
for (const [label, context] of [['Polymath Papers (papers.html)', undefined], ['Polymath Papers on a phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) {
  const { ctx, page, errors } = await openApp('papers.html', label, context ? { context } : {});
  const phone = !!context, tag = phone ? 'papers-phone' : 'papers';
  await signInFamily(page);
  // The pretend book and shelf are already in the page: they have been read.
  await page.evaluate(() => { loadMistakes = async () => {}; worksheetsLoaded = assignmentsLoaded = true; renderWorksheets(); });
  await page.waitForTimeout(200);
  ok('it is called Polymath Papers', (await page.title()).startsWith('Polymath Papers') && (await page.locator('#paBrand').textContent()) === 'Polymath Papers');
  const seen = await page.evaluate(() => [...document.querySelectorAll('#homeView button, #homeView a, #homeView input, #homeView select')].filter(n => n.checkVisibility()).map(n => n.id));
  ok('five buttons on its home screen, and nothing else', JSON.stringify(seen) === '["paNew","paMistakes","paContinue","paScan","paAnalysis"]', JSON.stringify(seen));
  ok('the student working is at the top left', /Mei/.test(await page.locator('#paWho').textContent()) && (await page.locator('#paWho').boundingBox()).x < 40);
  await shot(page, tag + '-1-home');

  // One student: nobody asks. ➕ Add one from the top left.
  await page.locator('#paContinue').click();
  ok('with one student nothing asks who it is for', await picker(page).count() === 0 && await page.locator('#paGoing .paSheet').count() === 2, await page.locator('#paScreen-continue').textContent());
  await page.locator('#paBack').click();
  await page.locator('#paWho').click();
  await page.locator('#paAddStudent').click();
  ok('➕ Add a student opens the form at once', await page.locator('#stuName').isVisible());
  await page.fill('#stuName', 'Jun');
  await page.locator('#stuAdd .pickChip', { hasText: /^P4$/ }).click();
  await page.locator('#stuAdd .pickChip', { hasText: /^Science$/ }).click();
  await page.locator('#stuAddSave').click();
  await page.waitForFunction(() => myStudents.length === 2, null, { timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(200);
  const st = await page.evaluate(() => ({ who: activeStudent().name, p1: __server.papers.p1.child, m0: __server.mistakes.m0.child, stored: __server.row.tutorOnboard.students.length, chip: document.getElementById('paWho').textContent }));
  ok('Jun is saved and working, and everything from before is Mei’s', st.who === 'Jun' && /Jun/.test(st.chip) && st.p1 === 'Mei' && st.m0 === 'Mei' && st.stored === 2, JSON.stringify(st));

  // A new visit with two students asks once.
  await page.evaluate(() => { sessionStorage.clear(); pickStudent(0); });
  await page.waitForTimeout(150);
  await page.locator('#paNew').click();
  ok('two students: 📄 New paper asks “Who is this for?”', await picker(page).count() === 1 && (await rowsIn(page).count()) === 2);
  await windowFits(page);
  await rowsIn(page).nth(1).click();
  await page.waitForFunction(() => document.querySelectorAll('#paPapers .paRow').length > 0, null, { timeout: 4000 }).catch(() => {});
  ok('…and the papers come up on Jun’s P4 Science', JSON.stringify(await page.locator('#paPapers .paRow').evaluateAll(n => n.map(x => /P4 Science/.test(x.textContent)))) === '[true,true]', await page.locator('#paPapers').textContent());
  await shot(page, tag + '-2-new-paper');
  await page.locator('#paPapers .paRow', { hasText: 'Henry Park' }).click();
  await page.waitForFunction(() => window.__uploads.length > 0, null, { timeout: 5000 }).catch(() => {});
  const up = await page.evaluate(() => window.__uploads.slice());
  ok('a tapped paper comes in, filed under Jun and set for no class', up.length === 1 && up[0].child === 'Jun' && up[0].level === 'P4' && !up[0].push, JSON.stringify(up));
  const fit = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok('nothing runs off the side', fit <= 1, String(fit));
  ok('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
