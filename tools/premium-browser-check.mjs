/* =====================================================================
   THE QUIET LOOK, IN A REAL BROWSER (v1.106.0)
   ---------------------------------------------------------------------
   premium.css and premium.js dress the page after everything else has had
   its say, so what matters is what comes out at the end: nothing scrolls
   sideways at any size a student uses, every control keeps its name, menus
   stand over the cards, the start of a live lesson is on screen, and a
   worksheet still prints and still types in the faces it always did. Both
   the everyday interface and the owner's preview are opened.

     PW=/path/to/playwright/index.mjs node tools/premium-browser-check.mjs
     SHOTS=dir  also saves a picture of every screen
   ===================================================================== */
import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { withStudyUpdate, waitForStudyUpdate } from './release-fixture.mjs';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const PW = process.env.PW || '/opt/node22/lib/node_modules/playwright/index.mjs';
let chromium;
try {
  ({ chromium } = await import(PW.startsWith('file:') ? PW : pathToFileURL(path.resolve(PW)).href));
} catch (e) {
  if (process.env.PW) throw e;
  console.log('premium-browser-check: no Playwright at ' + PW + ' — skipped.');
  process.exit(0);
}
const shots = process.env.SHOTS || '';
if (shots) fs.mkdirSync(shots, { recursive: true });
let pass = 0, fail = 0;
const ok = (name, condition, note) => {
  if (condition) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (note ? '\n      ' + note : '')); }
};
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png' };
const server = createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
  if (!target.startsWith(root) || !fs.existsSync(target)) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', types[path.extname(target)] || 'application/octet-stream');
  res.end(fs.readFileSync(target));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const address = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ ...(process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {}) });

const SIZES = [['phone', 390, 844], ['small phone', 360, 700], ['phone sideways', 844, 390], ['small iPad upright', 744, 1133], ['iPad upright', 820, 1180], ['iPad sideways', 1180, 820], ['laptop', 1366, 768]];
/* The whole header a real account has. Until these were shown here, the row was measured half empty and a name printed over the logo passed. */
const WHO = [['a pupil', ['adventureNav', 'consultLogBtn', 'installAppBtn'], 'Nur Aisyah Binte Mohammad · P5 Maths & Science ▾'],
  ['a teacher', ['adventureNav', 'consultLogBtn', 'installAppBtn', 'peopleBtn', 'notesBtn', 'engineBtn'], 'Mr Chung']];
const headerOf = (page, ids, name) => page.evaluate(([ids, name]) => {
  ids.forEach(id => { const b = document.getElementById(id); b.hidden = false; b.classList.remove('hidden'); b.removeAttribute('data-pwa-hidden'); });
  document.getElementById('whoAmI').textContent = name;
  return new Promise(done => setTimeout(() => {
    const head = document.querySelector('#app > header'), bad = [];
    const row = [...head.querySelectorAll('.brandMark, .brandText, #whoAmI, .btn, summary')].filter(b => b.checkVisibility() && b.getBoundingClientRect().width > 1).map(b => ({ is: b.id || b.className, r: b.getBoundingClientRect() }));
    row.forEach((a, i) => { if (a.r.right > innerWidth + 1 || a.r.left < -1) bad.push(a.is + ' is off the screen');
      row.slice(i + 1).forEach(b => { if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 4) bad.push(a.is + ' lies over ' + b.is); }); });
    const more = head.querySelector('#moreBtn, .studyTools summary');
    ids.concat('signOutBtn', 'mistakesBtn', 'appsBtn').forEach(id => { const b = document.getElementById(id); if (!b.checkVisibility() && !(more && more.checkVisibility() && b.closest('.morePanel, .studyTools'))) bad.push(id + ' cannot be reached'); });
    done(bad.join(', '));
  }, 60));
}, [ids, name]);

async function open(width, height, preview) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 1200, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://**/*', route => route.abort());
  if (preview) await withStudyUpdate(page);
  await page.goto(address, { waitUntil: 'load' });
  if (preview) await waitForStudyUpdate(page);
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    const DAY = 864e5, now = Date.now();
    const doc = () => ({ get: async () => ({ exists: false, data: () => ({}) }), set: async () => {}, update: async () => {}, delete: async () => {} });
    db = { collection: () => ({ doc, where: () => ({ get: async () => ({ forEach() {} }) }) }) };
    currentUser = { uid: 'kid', email: 'kid@example.com', getIdToken: async () => 't' };
    myStudents = [{ name: 'Caius', level: 'P5', subject: 'both' }]; _activeIdx = 0;
    loadWorksheets = async () => renderWorksheets();
    document.getElementById('signedOutCard').classList.add('hidden');
    document.getElementById('homeSignedIn').classList.remove('hidden');
    document.getElementById('signInBtn').classList.add('hidden');
    ['signOutBtn', 'mistakesBtn', 'quickPracBtn'].forEach(id => document.getElementById(id).classList.remove('hidden'));
    worksheets = ['Heat revision', 'Fractions drill', 'Light and shadows', 'A paper with a much longer name than the others have, Rosyth 2024'].map((name, i) => ({
      id: 'w' + i, name, level: 'P5', subject: i === 1 ? 'math' : 'science', ownerUid: 'kid', pageCount: 6, storagePath: 'x/' + i,
      createdAt: now - i * DAY, updatedAt: now - i * DAY, lastOpenedAt: now - i * DAY, score: i ? null : { correct: 14, attempted: 20 } }));
    assignments = []; assignmentsLoaded = true;
    renderWorksheets();
  });
  await page.waitForTimeout(150);
  return { context, page, errors };
}
/* Anything wider than the screen that is not meant to scroll by itself. */
const sideways = page => page.evaluate(() => {
  const bad = [];
  if (document.documentElement.scrollWidth > innerWidth) bad.push('the page is ' + document.documentElement.scrollWidth + ' wide');
  ['homeView', 'mistakeView', 'buddyBody'].forEach(id => {
    const el = document.getElementById(id);
    if (el && el.offsetParent !== null && el.scrollWidth > el.clientWidth + 1) bad.push(id + ' ' + el.scrollWidth + ' in ' + el.clientWidth);
  });
  document.querySelectorAll('#app > header .btn').forEach(el => {
    const box = el.getBoundingClientRect();
    if (box.width && box.right > innerWidth + 1) bad.push(el.id + ' ends at ' + Math.round(box.right));
  });
  return bad.join(', ');
});
const toWorksheet = page => page.evaluate(() => {
  const holder = document.getElementById('pagesContainer');
  holder.innerHTML = ''; pages = [];
  const wrap = document.createElement('div'); wrap.className = 'pageWrap'; wrap.style.width = '595px'; wrap.style.height = '842px';
  const canvas = document.createElement('canvas'), svg = el('svg', { viewBox: '0 0 595 842' });
  svg.classList.add('overlay'); wrap.append(canvas, svg); holder.appendChild(wrap);
  scheduleRaster = function () {};
  pages.push({ num: 1, baseW: 595, baseH: 842, wrap, canvas, svg, renderTask: null, page: {
    getViewport: ({ scale }) => ({ width: 595 * scale, height: 842 * scale, scale }), render: () => ({ promise: Promise.resolve() }) } });
  attachOverlayHandlers(pages[0]);
  scale = 1; view = 'ws'; currentDocId = 'w0'; docName = 'Heat revision'; wsMeta.subject = 'science'; wsMeta.level = 'P5';
  window.aiReady = () => true;
  showView('ws'); setWsTitle(docName); openBuddy('hints');
});

try {
  for (const preview of [false, true]) {
    console.log(preview ? '\nThe owner’s preview' : '\nThe interface every student has');
    for (const [name, width, height] of SIZES) {
      const { context, page, errors } = await open(width, height, preview);
      const shot = async what => { if (shots) await page.screenshot({ path: path.join(shots, (preview ? 'preview-' : '') + name.replace(/ /g, '-') + '-' + what + '.png') }); };
      const wide = [];
      await shot('home');
      wide.push(['home', await sideways(page)]);
      const heads = [];
      for (const [who, ids, name] of WHO) { const wrong = await headerOf(page, ids, name); if (wrong) heads.push(who + ': ' + wrong); await shot('header-' + who.replace(/ /g, '-')); }
      const header = await page.evaluate(() => {
        const row = [...document.querySelectorAll('#app > header .btn')].filter(b => b.checkVisibility()).map(b => b.getBoundingClientRect()).filter(b => b.width);
        const middles = row.map(b => (b.top + b.bottom) / 2);
        return { rows: Math.max(...middles) - Math.min(...middles) < 12 ? 1 : 2, small: row.filter(b => b.height < 36).length };
      });
      await page.evaluate(() => { document.getElementById('homeView').scrollTop = document.getElementById('wsList').offsetTop; document.getElementById('appsBtn').click(); });
      await page.waitForTimeout(80);
      const menu = await page.evaluate(() => {
        const box = document.getElementById('appsPanel').getBoundingClientRect();
        const covered = [0.2, 0.5, 0.8].filter(part => {
          const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height * part);
          return !(hit && hit.closest('#appsPanel'));
        });
        return { covered: covered.length, inside: box.left >= 0 && box.right <= innerWidth };
      });
      await shot('apps');
      await page.evaluate(() => document.body.click());
      await toWorksheet(page);
      await page.waitForTimeout(120);
      for (const pane of ['hints', 'marking', 'chat', 'live']) {
        await page.evaluate(which => showBuddyPane(which), pane);
        await page.waitForTimeout(60);
        await shot(pane);
        wide.push([pane, await sideways(page)]);
      }
      const start = await page.evaluate(() => {
        const button = document.getElementById('liveStartBtn').getBoundingClientRect(), body = document.getElementById('buddyBody').getBoundingClientRect();
        return { below: Math.round(button.bottom - body.bottom), height: Math.round(button.height) };
      });
      const bad = wide.filter(row => row[1]);
      ok(name + ': nothing runs off the side', !bad.length, JSON.stringify(bad));
      ok(name + ': the whole header fits, long name and all, for a pupil and a teacher', !heads.length, heads.join(' | '));
      ok(name + ': the header is one row of buttons big enough to press', header.rows === 1 && !header.small, JSON.stringify(header));
      ok(name + ': 🧭 Apps opens over the papers, inside the screen', !menu.covered && menu.inside, JSON.stringify(menu));
      ok(name + ': Start live tutoring is on screen without scrolling', start.below <= 0 && start.height >= 44, JSON.stringify(start));
      ok(name + ': no script errors', !errors.length, errors.join(' | '));
      await context.close();
    }
  }

  console.log('\nNames, print and the typed answer');
  const { context, page } = await open(1180, 820, false);
  await toWorksheet(page);
  const names = await page.evaluate(() => {
    const read = id => document.querySelector(id).textContent.trim();
    return {
      words: ['#mistakesBtn', '#appsBtn', '#uploadBtn', '#boardBtn', '#progressBtn', '#findPaperBtn', '#snipBtn', '#wsBoardBtn', '#printBtn',
        '.bTab[data-bpane="hints"]', '.bTab[data-bpane="marking"]', '.bTab[data-bpane="chat"]', '.bTab[data-bpane="live"]'].map(read),
      nameless: [...document.querySelectorAll('#app button')].filter(b => b.checkVisibility() && !b.textContent.trim() && !b.getAttribute('aria-label') && !b.title).map(b => b.id || b.className)
    };
  });
  ok('every control keeps its own words', names.words.join('|') ===
    'Mistakes|Apps|Upload a worksheet|Whiteboard|My progress|Find exam paper|Ask about this|To whiteboard|Print|Hints|Marking|Ask|Live', names.words.join('|'));
  ok('…and a button that is only a drawing has a name to read out', !names.nameless.length, names.nameless.join(', '));
  await page.evaluate(() => wsInkSet(true));
  await page.waitForTimeout(40);
  const ink = await page.evaluate(() => {
    const button = document.getElementById('inkToggleBtn');
    return { words: button.textContent.trim(), drawn: !!button.querySelector('svg') };
  });
  ok('👁 Workings keeps its drawing when it repaints itself', ink.drawn && ink.words === 'Workings off', JSON.stringify(ink));
  const faces = await page.evaluate(() => {
    const words = document.createElement('div'); words.className = 'annText'; document.body.appendChild(words);
    const typed = getComputedStyle(words).fontFamily; words.remove();
    return { typed, app: getComputedStyle(document.body).fontFamily };
  });
  ok('a typed answer is still set in the paper’s own face', /^"?Century Gothic/.test(faces.typed) && !/Century/.test(faces.app), JSON.stringify(faces));
  await page.emulateMedia({ media: 'print' });
  const print = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toUpperCase());
  ok('nothing here reaches a printed page', print === '#FFE0B2', print);
  await context.close();
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
