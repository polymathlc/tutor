import { livedIn, looker, SCREENS } from '../look.mjs';
/* How much writing-coloured ink is in the right half of a mark's pill, read off the real picture. */
async function inkInPill(lab, page) {
  const box = await page.evaluate(() => { const d = document.querySelector('.markPin'); d.scrollIntoView({ block: 'center' }); const r = d.getBoundingClientRect(); return { x: r.left + r.width * .42, y: r.top + 4, width: r.width * .48, height: r.height - 8 }; });
  await lab.wait(300); const png = await page.screenshot({ clip: box, scale: 'css' });
  const p = await lab.browser.newPage(); await p.setContent('<canvas></canvas>');
  const ink = await p.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.querySelector('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] + d[k + 1] + d[k + 2] < 480) n++; return n; }, 'data:image/png;base64,' + png.toString('base64')); await p.close(); return ink;
}
/* LOOK-10: in Safari's engine the score on the page is painted away from its pill. The page is put up by hand (Firestore
   in the lab's WebKit is slow and sometimes never answers); the marks are drawn by the app's own renderMarksOn. */
export async function marksStandInTheirPillInSafari(lab) {
  for (const [engine, size] of [['chromium', 'ipadWide'], ['webkit', 'ipadWide'], ['webkit', 'phone']]) {
    const page = await lab.page({ size, engine }); await lab.wait(500);
    await page.evaluate(() => {
      const holder = document.getElementById('pagesContainer'); holder.innerHTML = ''; pages = []; const k = innerWidth < 500 ? .6 : 1.23;
      const wrap = document.createElement('div'); wrap.className = 'pageWrap'; wrap.style.width = 595 * k + 'px'; wrap.style.height = 842 * k + 'px'; const canvas = document.createElement('canvas'), svg = el('svg', { viewBox: '0 0 595 842' }); svg.classList.add('overlay'); wrap.append(canvas, svg); holder.appendChild(wrap); scheduleRaster = function () {};
      pages.push({ num: 1, baseW: 595, baseH: 842, wrap, canvas, svg, renderTask: null, page: { getViewport: ({ scale }) => ({ width: 595 * scale, height: 842 * scale, scale }), render: () => ({ promise: Promise.resolve() }) } });
      scale = k; showView('ws'); closeBuddy();
      marking = { items: ['correct', 'wrong', 'partial'].map((v, i) => ({ page: 1, number: String(i + 1), marked: true, verdict: v, marks: ['2/2', '0/2', '1/2'][i], at: { x: 250, y: 150 + i * 130 } })), runAt: 1, running: false }; renderMarksOn(pages[0]);
    });
    await lab.wait(300); const ink = await inkInPill(lab, page), words = await page.evaluate(() => document.querySelector('.markPin').innerText.replace(/\s+/g, ' '));
    await lab.shot(page, 'marks-' + engine + '-' + size, { quality: 65 });
    await page.addStyleTag({ content: '.markPin span{opacity:1 !important}' }); await lab.wait(300); const right = await inkInPill(lab, page);
    lab.ok('LOOK-10 ' + engine + ' ' + size + ': the score is inside its pill', ink > right * .7, { darkDotsWhereTheScoreGoes: ink, withoutTheOpacity: right, words }); await lab.shot(page, 'marks-fixed-' + engine + '-' + size, { quality: 65 });
    await page.addStyleTag({ content: '.markPin{filter:brightness(.97)}' }); await lab.wait(300); lab.note('with the hover filter on as well there are ' + await inkInPill(lab, page)); await lab.shot(page, 'marks-hover-' + engine + '-' + size, { quality: 65 });
    await page.context().close();
  }
}
/* LOOK-11: papers still on their way are shown as "No worksheets yet" */
export async function papersOnTheirWay(lab) {
  const kid = await lab.student(); await lab.worksheet(kid, { name: 'Heat revision', pageCount: 1 });
  const page = await lab.page({ user: kid, size: 'ipadWide', signIn: false });
  await page.route('**/*', async r => { if (/127\.0\.0\.1:8080/.test(r.request().url())) await lab.wait(1800); return r.fallback(); });
  await page.click('#signInBtn2'); const seen = await lab.until(page, () => /No worksheets yet/.test(document.querySelector('#wsList').innerText) && document.querySelector('#wsList').checkVisibility(), null, 8000); const t0 = Date.now();
  if (seen) await lab.shot(page, 'no-worksheets-yet');
  await lab.until(page, () => /Heat revision/.test(document.querySelector('#wsList').innerText), null, 30000);
  lab.ok('LOOK-11 a pupil with papers is not told they have none while the list loads', !seen || Date.now() - t0 < 300, 'said for ' + (Date.now() - t0) + ' ms on a slow line');
}
/* LOOK-13..: small things, each measured */
export async function smallThings(lab) {
  await lab.teacher(); const { kid, id } = await livedIn(lab);
  const page = await lab.page({ user: kid, size: 'ipadWide' }); await lab.wait(900);
  lab.ok('LOOK-13 every header control wears a drawn icon', await page.evaluate(() => !/\p{Extended_Pictographic}/u.test(document.querySelector('#consultLogBtn').textContent)), await lab.text(page, '#consultLogBtn'));
  await lab.openWs(page, id); await lab.wait(300); await page.evaluate(() => openBuddy('chat')); await lab.wait(400);
  const ask = await page.evaluate(() => { const t = document.querySelector('#chatInput'); return { shows: t.clientHeight, needs: t.scrollHeight, width: t.clientWidth }; });
  lab.ok('LOOK-14 the Ask box shows the whole of its own prompt on an iPad', ask.needs <= ask.shows + 2, ask);
  await page.evaluate(() => { filesOpen ? filesOpen() : 0; }).catch(() => page.evaluate(() => document.querySelector('#filesBtn').click())); await lab.wait(500);
  const arrows = await page.evaluate(() => [...document.querySelectorAll('select')].filter(s => s.checkVisibility()).map(s => [s.id || s.className || s.parentElement.className, getComputedStyle(s).appearance, getComputedStyle(s).backgroundImage !== 'none']));
  await page.evaluate(() => { filesClose(); showView('home'); document.querySelector('#progressBtn').click(); }); await lab.wait(900);
  arrows.push(...await page.evaluate(() => [...document.querySelectorAll('#progressBody select')].map(s => ['progress: ' + (s.getAttribute('aria-label') || s.className), getComputedStyle(s).appearance, getComputedStyle(s).backgroundImage !== 'none']))); lab.note(arrows);
  lab.ok('LOOK-15 every list to choose from has its arrow', !arrows.some(a => a[1] === 'none' && !a[2]), arrows.filter(a => a[1] === 'none' && !a[2])); await page.context().close();
  const t = await lab.page({ user: lab.TEACHER, size: 'laptop' }); await lab.wait(900); await t.click('#consultLogBtn'); await lab.wait(700);
  const chip = await t.evaluate(() => { const c = document.querySelector('.caChip.on'), s = getComputedStyle(c); return { words: c.textContent, colour: s.color, on: s.backgroundColor }; }); await lab.shot(t, 'consult-filter');
  lab.ok('LOOK-16 the chosen filter in Consults can be read', !(chip.colour === 'rgb(255, 255, 255)' && /240, 237, 250/.test(chip.on)), chip);
  await t.keyboard.press('Escape'); const sizes = {}; for (const w of [1366, 1280, 1194, 1180, 1112, 1024, 834, 820, 768]) { await t.setViewportSize({ width: w, height: 820 }); await lab.wait(120); const off = await t.evaluate(() => [...document.querySelectorAll('#app > header .btn')].filter(b => b.checkVisibility() && b.getBoundingClientRect().right > innerWidth + 1).map(b => b.id)); if (off.length) sizes[w] = off; }
  lab.ok('LOOK-2 the teacher can always reach Apps and Sign out', !Object.keys(sizes).length, sizes);
}

/* LOOK-17: on an iPad held upright, Start is cut off and, once a lesson runs, so are Mute and End session */
export async function liveButtonsInView(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Division', pageCount: 2 }), bad = {};
  for (const [w, h] of [[820, 1180], [810, 1080], [768, 1024], [744, 1133], [1180, 820], [1080, 810], [1024, 768], [1366, 768], [390, 844], [390, 664], [360, 640]]) {
    const page = await lab.page({ user: kid, size: [w, h] }); await page.evaluate(() => loadWorksheets()); await lab.wait(400); await lab.openWs(page, id); await lab.wait(500); await page.evaluate(() => openBuddy('live')); await lab.wait(500);
    const look = ids => page.evaluate(list => { const f = document.querySelector('#buddyBody').getBoundingClientRect(), o = {}; document.querySelector('#buddyBody').scrollTop = 0; list.forEach(i => { const r = document.querySelector(i).getBoundingClientRect(); if (r.height) o[i] = Math.round(Math.min(f.bottom, innerHeight) - r.bottom); }); return o; }, ids);
    const start = await look(['#liveStartBtn']); if ([820, 744, 1024].includes(w)) await lab.shot(page, 'live-start-' + w);
    await page.evaluate(() => document.querySelector('#liveStartBtn').click()); await lab.until(page, () => liveTutor.phase === 'live', null, 15000); await lab.wait(400);
    const run = await look(['#liveMuteBtn', '#liveEndBtn']); if ([820, 390].includes(w)) await lab.shot(page, 'live-running-' + w + 'x' + h);
    const all = { ...start, ...run }; if (Object.values(all).some(v => v < 0)) bad[w + 'x' + h] = all; else lab.note(w + 'x' + h + ' fine', all);
    await page.evaluate(() => stopLiveTutor('')); await lab.wait(300); await page.context().close();
  }
  lab.ok('LOOK-17 Start, Mute and End session are in view without scrolling (px below the fold are negative)', !Object.keys(bad).length, Object.entries(bad).map(([k, v]) => '\n           ' + k + ' ' + JSON.stringify(v)).join(''));
}
/* LOOK-5b: the tutor's subtitles and the microphone bar on a phone */
export async function barsOnAPhone(lab) {
  const kid = await lab.student(), id = await lab.worksheet(kid, { name: 'Division', pageCount: 2 });
  const page = await lab.page({ user: kid, size: 'phone' }); await page.evaluate(() => loadWorksheets()); await lab.wait(400); await lab.openWs(page, id); await lab.wait(3200);
  await page.evaluate(() => { document.querySelector('#speakToolBtn').click(); }); const at = await page.evaluate(() => { const r = document.querySelector('.pageWrap svg').getBoundingClientRect(); return [r.left + 100, r.top + 120]; }); await page.mouse.click(...at); await lab.wait(1200);
  const bar = await page.evaluate(() => { const b = document.querySelector('#voiceBar'), r = b.getBoundingClientRect(); return { width: Math.round(r.width), height: Math.round(r.height), words: b.innerText.replace(/\s+/g, ' ') }; }); await lab.shot(page, 'phone-mic-bar'); await page.evaluate(() => { const b = [...document.querySelectorAll('#voiceBar button')].at(-1); if (b) b.click(); }); await lab.wait(500);
  await page.evaluate(() => openBuddy('live')); await page.evaluate(() => document.querySelector('#liveStartBtn').click()); await lab.until(page, () => liveTutor.phase === 'live', null, 15000);
  await lab.voice.say('Look at how many beads there are altogether. Then think about which operation shares a total into equal groups. What would you write first?'); await lab.wait(700);
  const subs = await page.evaluate(() => { const r = document.querySelector('#liveSubs').getBoundingClientRect(); return { width: Math.round(r.width), height: Math.round(r.height) }; }); await lab.shot(page, 'phone-subtitles');
  lab.ok('LOOK-5 the subtitles and the microphone bar use the phone’s width', subs.width > 270 && bar.width > 270, { subs, bar }); await page.evaluate(() => stopLiveTutor('')); await lab.wait(300);
}
/* LOOK-18: a returning pupil whose record cannot be read for a moment is asked who they are all over again */
export async function askedAgainOnABadLine(lab) {
  const kid = await lab.student({ name: 'Caius Tan' }); const page = await lab.page({ user: kid, size: 'ipadWide', signIn: false }); let down = true;
  await page.route('**/*', r => (down && /127\.0\.0\.1:8080/.test(r.request().url())) ? r.abort() : r.fallback());
  await page.click('#signInBtn2'); const asked = await lab.until(page, () => document.querySelector('#onboardModal.open'), null, 25000); if (asked) await lab.shot(page, 'asked-again');
  down = false; await lab.wait(8000); lab.ok('LOOK-18 a pupil who has already answered is not asked again', !await page.evaluate(() => !!document.querySelector('#onboardModal.open')), await page.evaluate(() => document.querySelector('#onboardModal').innerText.slice(0, 200)));
}
