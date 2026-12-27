/* =====================================================================
   👥 MY STUDENTS, “WHO IS THIS FOR?” AND 📚 POLYMATH PAPERS — in a real
   browser  (v1.116.0)
   ---------------------------------------------------------------------
   Opens index.html (Study Buddy) and papers.html (Polymath Papers) in
   Chromium, signs a fake family in, and drives it with real taps:

   Both apps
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

   Uploads, in both apps (Study Buddy's own flow, unchanged in Papers)
   • ⬆ Upload a worksheet asks who it is for, opens Study Buddy's upload
     window, and a picked PDF goes up filed under that child;
   • the record written is the uploader's own paper (tutorWorksheets,
     ownerUid = this sign-in, child = the student), not set for any class,
     and nothing is added to the paper library;
   • a dropped PDF opens the same upload window;

   Polymath Papers only
   • its name and 📚 Browse papers as the main button, beside ⬆ Upload.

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
      row: { tutorOnboard: { v: 2, parent: 'Mrs Tan', enrolled: true, students: [{ name: 'Mei', level: 'P5', subject: 'math' }] } },
      papers: {
        p1: { id: 'p1', ownerUid: 'u1', name: 'Mei’s old paper', level: 'P5', subject: 'math' },
        p2: { id: 'p2', ownerUid: 'u1', name: 'Mei’s fractions', level: 'P5', subject: 'math', child: 'Mei' }
      },
      mistakes: {
        m1: { id: 'm1', docId: 'p1', level: 'P5', subject: 'math', q: '1' },
        m2: { id: 'm2', docId: 'p1', level: 'P5', subject: 'math', q: '2' },
        m3: { id: 'm3', docId: 'p2', level: 'P5', subject: 'math', q: '3', child: 'Mei' }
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
    rosterAsk = async () => ({ profile: JSON.parse(JSON.stringify(S.row)) });
    peopleRef = () => ({ set: async (patch, opt) => {
      S.writes.push(JSON.parse(JSON.stringify({ patch: { tutorOnboard: patch.tutorOnboard, level: patch.level, subject: patch.subject }, merge: !!(opt && opt.merge) })));
      S.row.tutorOnboard = Object.assign({}, S.row.tutorOnboard, patch.tutorOnboard);
    } });
    S.sets = [];
    let made = 0;
    db = {
      collection: name => ({ doc: id => { const at = id || 'new' + (++made); return { id: at, set: async d => { S.sets.push({ col: name, id: at, data: JSON.parse(JSON.stringify(d)) }); } }; } }),
      runTransaction: async fn => fn({
        get: async ref => ({ exists: !!S.papers[ref.id], data: () => S.papers[ref.id] }),
        update: (ref, w) => Object.assign(S.papers[ref.id], w)
      }),
      batch: () => { const ups = []; return { update: (ref, w) => ups.push([ref.id, w]), commit: async () => ups.forEach(([id, w]) => Object.assign(S.mistakes[id], w)) }; }
    };
    mistakesCollRef = () => ({
      get: async () => ({ forEach: cb => Object.values(S.mistakes).forEach(m => cb({ id: m.id, data: () => Object.assign({}, m) })) }),
      doc: id => ({ id })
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
const picker = page => page.locator('#studentsModal.open');
const rowsIn = page => page.locator('#studentsModal .stuRow');

/* ---------------- the same family, in both apps ---------------- */
for (const [file, label, papers] of [['index.html', 'Study Buddy (index.html)', false], ['papers.html', 'Polymath Papers (papers.html)', true]]) {
  const { ctx, page, errors, fetched } = await openApp(file, label);
  const tag = papers ? 'papers' : 'tutor';
  await signInFamily(page);
  await page.evaluate(() => paperListLoad());

  if (papers) {
    ok('it is called Polymath Papers', (await page.title()).startsWith('Polymath Papers') &&
      (await page.locator('.brandTitle').textContent()) === 'Polymath Papers');
    ok('📚 Browse papers is the main button', /Browse papers/.test(await page.locator('#findPaperBtn').textContent()) &&
      await page.locator('#findPaperBtn.btnPrimary').isVisible());
    ok('⬆ Upload a worksheet is there too, as in Study Buddy', await page.locator('#uploadBtn').isVisible());
    ok('the shelf is “My papers”', (await page.locator('#homeSignedIn .sectionHead h2').textContent()) === 'My papers');
  } else {
    ok('Study Buddy keeps its own name and its ⬆ Upload', (await page.locator('.brandTitle').textContent()) === 'Study Buddy' &&
      await page.locator('#uploadBtn').isVisible());
  }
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
  await rowsIn(page).first().click();
  await page.waitForFunction(() => view === 'mistake', null, { timeout: 3000 }).catch(() => {});
  ok('choosing Mei lets the same tap through: the mistake book opens', await page.evaluate(() => view) === 'mistake');
  ok('…Mei has all three mistakes', await page.evaluate(() => myMistakes().length) === 3);
  await page.evaluate(() => goHome());
  await page.waitForTimeout(200);

  // ➕ Add a student from the window, and carry on as them.
  await page.locator('#findPaperBtn').click();
  ok((papers ? '📚 Browse papers' : '🔎 Find exam paper') + ' asks too', await picker(page).count() === 1 &&
    (papers ? /paper library/ : /Find a paper/).test(await page.locator('#stuFor').textContent()));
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
    paperP1: __server.papers.p1.child, m1: __server.mistakes.m1.child, m2: __server.mistakes.m2.child,
    modal: document.querySelector('#uploadModal.open') ? 'open' : 'shut',
    level: document.getElementById('upPickLevel').value, subject: document.getElementById('upPickSubject').value
  }));
  ok('Jun is saved on the roster after Mei', JSON.stringify(after.roster) === JSON.stringify(['Mei P5 math', 'Jun P4 science']), JSON.stringify(after.roster));
  ok('…written with merge, only the students (and the row’s lead level)', after.writes.length === 1 && after.writes[0].merge &&
    after.writes[0].patch.tutorOnboard.students.length === 2 && !('parent' in after.writes[0].patch.tutorOnboard), JSON.stringify(after.writes));
  ok('…Mei’s untagged paper and mistakes were given HER name first', after.paperP1 === 'Mei' && after.m1 === 'Mei' && after.m2 === 'Mei',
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
  ok('mistakes are kept apart: Mei 3, Jun 1', JSON.stringify(books.counts) === '[3,1]', JSON.stringify(books));
  ok('…Jun’s book holds only his', JSON.stringify(books.jun) === '["m4"]', JSON.stringify(books.jun));
  ok('…Mei’s only hers', JSON.stringify(books.mei.sort()) === '["m1","m2","m3"]', JSON.stringify(books.mei));
  ok('…and what is filed next goes under whoever is working', books.child === 'Mei');

  // Now two children: Open on Mei's paper, then choose Jun.
  await page.locator('#wsList .wsCardFoot .btnPrimary').first().click();
  ok('a paper’s Open asks too, listing both children', await picker(page).count() === 1 && (await rowsIn(page).count()) === 2 &&
    /Open this paper/.test(await page.locator('#stuFor').textContent()));
  ok('…each with their own counts', /3 mistakes/.test(await rowsIn(page).nth(0).textContent()) && /1 mistake(?!s)/.test(await rowsIn(page).nth(1).textContent()),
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
  const drop = await page.evaluate(() => {
    pickStudent(1);
    uploadDropped([new File([new Uint8Array([37, 80, 68, 70, 45])], 'dropped.pdf', { type: 'application/pdf' })]);
    return { open: !!document.querySelector('#uploadModal.open'), go: document.getElementById('upGo').textContent, who: document.getElementById('upWhoLine').textContent };
  });
  ok('a dropped PDF opens the same upload window, for the student working now', drop.open && /dropped/.test(drop.go) && /Jun’s/.test(drop.who), JSON.stringify(drop));
  await page.evaluate(() => document.getElementById('uploadModal').classList.remove('open'));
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
  const { ctx, page, errors } = await openApp('papers.html', 'Polymath Papers on a phone', { context: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } });
  await signInFamily(page);
  await page.locator('#mistakesBtn').tap();
  const fit = await page.evaluate(() => {
    const card = document.querySelector('#studentsModal .modalCard'), row = document.querySelector('#studentsModal .stuRow');
    return { overflow: card.scrollWidth - card.clientWidth, row: row.getBoundingClientRect().height, right: card.getBoundingClientRect().right, vw: innerWidth };
  });
  ok('the window fits a phone: no sideways scroll, rows finger-sized', fit.overflow <= 1 && fit.row >= 44 && fit.right <= fit.vw + 0.5, JSON.stringify(fit));
  await shot(page, 'papers-7-phone');
  ok('no page errors', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
