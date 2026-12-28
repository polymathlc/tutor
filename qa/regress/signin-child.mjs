/* 👧 A sign-in named after a child opens on that child (v1.118.0), against the real emulators. A parent: her son logged in and the
   sister stood at the top "at her Level P6". `answer: false`: the window is answered by hand here. */
const KIDS = [{ name: 'Amy Lim', level: 'P6', subject: 'math' }, { name: 'Dan Lim', level: 'P4', subject: 'both' }];
const home = (lab, page) => lab.until(page, () => typeof currentUser !== 'undefined' && currentUser && worksheetsLoaded && myStudents.length && view === 'home', null, 20000).then(() => lab.wait(500));
const head = page => page.evaluate(() => document.getElementById('whoAmI').textContent);
const open = page => page.evaluate(() => !!document.querySelector('#studentsModal.open'));
const login = async (lab, name, students) => { const u = await lab.student({ students }); u.name = name; await lab.auth.updateUser(u.uid, { displayName: name }); return u; };
const papers = async (lab, u) => { await lab.worksheet(u, { name: 'Amy’s paper', level: 'P6', pageCount: 1, extra: { child: 'Amy Lim' } }); await lab.worksheet(u, { name: 'Dan’s paper', level: 'P4', pageCount: 1, extra: { child: 'Dan Lim' } }); };
const shelf = page => page.evaluate(() => worksheets.map(w => w.name).join());
/* What access-gate.js gives a page, without the gate: the approved record of this family. */
const gate = children => `window.PolymathAccess = { get state() { return { uid: (window.currentUser || {}).uid || '', phase: 'approved', record: { status: 'approved', children: ${JSON.stringify(children)} } }; }, onChange(fn) { this.fn = fn; setTimeout(() => fn(this.state), 0); return () => {}; } };`;

export async function theSonsOwnSignInIsTheSons(lab) {
  const u = await login(lab, 'Dan', KIDS); await papers(lab, u);
  const page = await lab.page({ user: u, size: 'ipad', answer: false,
    // The device from the parent's picture: it had kept the first child, whom nobody ever chose.
    init: `try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('tutorActiveName:${u.uid}', 'Amy Lim'); localStorage.setItem('tutorActiveStudent:${u.uid}', '0'); } } catch (e) {}` });
  await home(lab, page);
  lab.ok('the header says Dan, P4', /^Dan Lim · P4/.test(await head(page)), await head(page));
  lab.ok('and the shelf is Dan’s', await shelf(page) === 'Dan’s paper', await shelf(page));
  await lab.shot(page, 'dan-opens-on-dan');
  await page.click('#uploadBtn'); await lab.until(page, () => !!document.querySelector('#studentsModal.open'), null, 5000);
  lab.ok('“Who is this for?” has Dan first in hand', /Dan Lim/.test(await page.locator('#studentsModal .stuRow.on').textContent()));
  await page.locator('#studentsModal button.stuRow', { hasText: 'Dan Lim' }).click(); await page.fill('#upName', 'New one');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 10000 }), page.click('#upGo')]);
  await chooser.setFiles([{ name: 'n.pdf', mimeType: 'application/pdf', buffer: await lab.pdf(1) }]);
  await lab.until(page, () => currentDocId && docName === 'New one', null, 20000); const id = await page.evaluate(() => currentDocId);
  lab.ok('what he uploads is filed under Dan', ((await lab.db.collection('tutorWorksheets').doc(id).get()).data() || {}).child === 'Dan Lim');
  await page.click('#backBtn'); await home(lab, page);
  // Amy takes the iPad for a while: a choice holds, through a reload too.
  await page.evaluate(() => pickStudent(0)); await lab.wait(600); lab.ok('Amy can be chosen', /^Amy Lim · P6/.test(await head(page)), await head(page));
  await page.reload({ waitUntil: 'load' }); await home(lab, page); lab.ok('and stays chosen through a reload', /^Amy Lim/.test(await head(page)), await head(page));
  const next = await lab.page({ user: u, size: 'ipad', answer: false, context: page.context() }); await home(lab, next);
  lab.ok('the next visit is Dan’s again', /^Dan Lim/.test(await head(next)), await head(next));
  lab.ok('no script errors', !page.errors.length && !next.errors.length, [...page.errors, ...next.errors]);
}
theSonsOwnSignInIsTheSons.limit = 140000;

export async function aParentsSignInIsAsBeforeAndTheLinkSaysWho(lab) {
  const u = await login(lab, 'Mary Lim', KIDS); await papers(lab, u);
  const page = await lab.page({ user: u, size: 'phone', answer: false }); await home(lab, page);
  lab.ok('the mother’s own sign-in opens on the first child', /^Amy Lim/.test(await head(page)), await head(page));
  await page.evaluate(() => pickStudent(1)); await lab.wait(500);
  const again = await lab.page({ user: u, size: 'phone', answer: false, context: page.context() }); await home(lab, again);
  lab.ok('and on the last one used here, next time', /^Dan Lim/.test(await head(again)), await head(again));
  const link = await lab.page({ user: u, size: 'phone', answer: false, context: page.context(), path: '/index.html?child=amy-lim' }); await home(lab, link);
  lab.ok('My Polymath’s tile says Amy: it is Amy', /^Amy Lim/.test(await head(link)) && await shelf(link) === 'Amy’s paper', [await head(link), await shelf(link)]);
  lab.ok('the address is clean', !/child=/.test(link.url()), link.url());
  await link.evaluate(() => pickStudent(1)); await link.reload({ waitUntil: 'load' }); await home(lab, link);
  lab.ok('and a reload keeps the child chosen since', /^Dan Lim/.test(await head(link)), await head(link));
  lab.ok('no script errors', ![page, again, link].some(p => p.errors.length), [page, again, link].flatMap(p => p.errors));
}
aParentsSignInIsAsBeforeAndTheLinkSaysWho.limit = 140000;

export async function aChildWhoWasNeverTypedInIsAddedWithOneTap(lab) {
  const u = await login(lab, 'Dan', [KIDS[0]]); await lab.worksheet(u, { name: 'Old one', level: 'P6', pageCount: 1 });
  const page = await lab.page({ user: u, size: 'phone', answer: false, init: gate([{ name: 'Amy Lim', level: 'P6', subjects: 'math' }, { name: 'Dan Lim', level: 'P4', subjects: 'both' }]) }); await home(lab, page);
  lab.ok('the window comes up by itself', await lab.until(page, () => !!document.querySelector('#studentsModal.open .stuNew'), null, 8000));
  const words = await page.locator('#studentsModal').innerText(); lab.ok('it says whose sign-in it is, and offers Dan', /This sign-in is Dan Lim’s/.test(words) && /P4/.test(words) && /Signed in as Dan/.test(words), words);
  lab.ok('Dan is first and in hand, and his sister is not “working now”', await page.evaluate(() => { const r = [...document.querySelectorAll('#studentsModal .stuRow')]; return r[0].matches('.stuNew.on') && r.filter(x => x.classList.contains('on')).length === 1 && document.activeElement === r[0]; }) && !/working now/.test(words), words);
  await lab.shot(page, 'dan-is-new');
  await page.locator('#studentsModal .stuNew').click();
  lab.ok('one tap and it is Dan', await lab.until(page, () => myStudents.length === 2 && activeStudent().name === 'Dan Lim' && !document.querySelector('#studentsModal.open'), null, 15000), await head(page));
  const row = (await lab.db.collection('studentProfiles').doc(u.uid).get()).data().tutorOnboard.students;
  lab.ok('the roster has both, Amy untouched', JSON.stringify(row) === JSON.stringify(KIDS), row);
  lab.ok('the header says Dan', /^Dan Lim · P4/.test(await head(page)), await head(page));
  await page.reload({ waitUntil: 'load' }); await home(lab, page); await lab.wait(1500);
  lab.ok('it is not asked again', !await open(page)); lab.ok('no script errors', !page.errors.length, page.errors);
}
aChildWhoWasNeverTypedInIsAddedWithOneTap.limit = 90000;

export async function theSisterOnHisSignInIsAskedOnce(lab) {
  const u = await login(lab, 'Dan', [KIDS[0]]);
  const page = await lab.page({ user: u, size: 'ipad', answer: false, init: gate([{ name: 'Amy Lim', level: 'P6', subjects: 'math' }, { name: 'Dan Lim', level: 'P4', subjects: 'both' }]) }); await home(lab, page);
  await lab.until(page, () => !!document.querySelector('#studentsModal.open .stuNew'), null, 8000);
  await page.locator('#studentsModal button.stuRow', { hasText: 'Amy Lim' }).click(); await lab.wait(400);
  await page.reload({ waitUntil: 'load' }); await home(lab, page); await lab.wait(2500);
  lab.ok('Amy said it is her: a reload does not ask again', !await open(page) && /^Amy Lim/.test(await head(page)), await head(page));
  await page.click('#studentsBtn'); await lab.wait(300); lab.ok('and Dan can still be added from My students', await page.locator('#studentsModal .stuNew').count() === 1);
  lab.ok('nobody was added by themselves', (await lab.db.collection('studentProfiles').doc(u.uid).get()).data().tutorOnboard.students.length === 1); lab.ok('no script errors', !page.errors.length, page.errors);
}
theSisterOnHisSignInIsAskedOnce.limit = 90000;
