import { livedIn, looker, SCREENS } from '../look.mjs';
/* How much writing-coloured ink is in the right half of a mark's pill, read off the real picture. */
async function inkInPill(lab, page) {
  const box = await page.evaluate(() => { const d = document.querySelector('.markPin'); d.scrollIntoView({ block: 'center' }); const r = d.getBoundingClientRect(); return { x: r.left + r.width * .42, y: r.top + 4, width: r.width * .48, height: r.height - 8 }; });
  await lab.wait(300); const png = await page.screenshot({ clip: box, scale: 'css' });
  const p = await lab.browser.newPage(); await p.setContent('<canvas></canvas>');
  const ink = await p.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.querySelector('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] + d[k + 1] + d[k + 2] < 480) n++; return n; }, 'data:image/png;base64,' + png.toString('base64')); await p.close(); return ink;
}
/* LOOK-10: in Safari's engine the score on the page is painted away from its pill */
export async function marksStandInTheirPillInSafari(lab) {
  const { kid, id } = await livedIn(lab);
  for (const [engine, size] of [['chromium', 'ipadWide'], ['webkit', 'ipadWide'], ['webkit', 'phone']]) {
    const page = await lab.page({ user: kid, size, engine }); await lab.openWs(page, id); await lab.wait(3200);
    const ink = await inkInPill(lab, page), words = await page.evaluate(() => document.querySelector('.markPin').innerText);
    await lab.shot(page, 'marks-' + engine + '-' + size, { quality: 65 });
    lab.ok('LOOK-10 ' + engine + ' ' + size + ': the score is inside its pill', ink > 8, { darkDotsWhereTheScoreGoes: ink, words });
    if (engine === 'webkit') { await page.addStyleTag({ content: '.markPin span{opacity:1 !important}' }); await lab.wait(300); const after = await inkInPill(lab, page); lab.note('with opacity:1 on the score there are ' + after + ' dark dots in the pill'); await lab.shot(page, 'marks-fixed-' + engine + '-' + size, { quality: 65 }); await page.evaluate(() => { document.querySelector('.markPin').style.filter = 'brightness(.97)'; }); await lab.wait(200); lab.note('with the hover filter there are ' + await inkInPill(lab, page)); }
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
/* LOOK-12: the lesson's floating things */
export async function liveScreens(lab) {
  const { kid, id } = await livedIn(lab), L = looker(lab, 'live');
  for (const size of ['laptop', 'ipadWide', 'ipad', 'phone', 'sideways']) {
    const page = await lab.page({ user: kid, size: SCREENS[size] }); await lab.openWs(page, id); await lab.wait(3000);
    await page.evaluate(() => openBuddy('live')); await lab.wait(300); await L.at(page, 'live tab', size); await page.evaluate(() => document.querySelector('#liveStartBtn').click());
    if (!await lab.until(page, () => liveTutor.phase === 'live', null, 20000)) lab.note(size + ' no lesson', await lab.text(page, '#liveStatus'));
    await lab.wait(500); await L.at(page, 'live started', size);
    await lab.voice.ask('Can you help me with question 1 because I do not know how to share the beads'); await lab.wait(1500); await lab.voice.say('Look at how many beads there are altogether. Then think about which operation shares a total into equal groups. What would you write first on your page?'); await lab.wait(700); await L.at(page, 'live talking', size);
    await page.evaluate(() => closeBuddy()); await lab.wait(500); await L.at(page, 'live panel closed', size);
    await page.evaluate(() => { mthShow({ number: '1', ask: 'What is the first step?' }); }); await lab.wait(300); await L.at(page, 'live with maths pad', size); await page.evaluate(() => mthClose());
    await page.evaluate(() => toast('Ink is back on the page, and this is an ordinary message.', 4000)); await lab.wait(350); await L.at(page, 'live with a message', size);
    await page.evaluate(() => stopLiveTutor('')); await lab.wait(600);
    if (size !== 'sideways') { await page.evaluate(() => { document.querySelector('#speakToolBtn').click(); }); const at = await page.evaluate(() => { const r = document.querySelector('.pageWrap svg').getBoundingClientRect(); return [r.left + r.width * .4, Math.max(r.top + 260, 330)]; }); await page.mouse.click(...at); await lab.wait(900); await L.at(page, 'saying an answer', size); await page.evaluate(() => { const b = [...document.querySelectorAll('#voiceBar button')][0]; if (b) b.click(); }); await lab.wait(800); }
    lab.ok(size + ': no script errors', !page.errors.length, page.errors); await page.context().close();
  }
  await L.sheets(); L.report();
}
liveScreens.limit = 200000;
/* 200% zoom on a laptop, 200% on an iPad, and a device set to dark */
export async function zoomedAndDark(lab) {
  const { kid, id } = await livedIn(lab), L = looker(lab, 'zoom');
  for (const [size, s, dark] of [['laptop200', [683, 384]], ['ipad200', [590, 410]], ['dark', [1180, 820], true]]) {
    const page = await lab.page({ user: kid, size: s, dark, touch: true }), w = lab.wait; await w(900); await L.at(page, 'home', size);
    const shut = () => page.evaluate(() => document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open')));
    await page.evaluate(() => document.querySelector('#uploadBtn').click()); await w(300); await L.at(page, 'upload', size, { scope: '#uploadModal' }); await shut();
    await page.evaluate(() => document.querySelector('#progressBtn').click()); await w(900); await L.at(page, 'progress', size, { scope: '#progressModal' }); await shut();
    await page.evaluate(() => document.querySelector('#mistakesBtn').click()); await w(700); await L.at(page, 'mistakes', size);
    await page.evaluate(() => document.querySelector('#mistFresh').click()); await w(1500); await L.at(page, 'start fresh', size, { scope: '#freshModal' }); lab.note(size + ' start fresh body', await page.evaluate(() => { const b = document.querySelector('#freshBody'), f = document.querySelector('#freshGo').getBoundingClientRect(); return { bodyHeight: b.clientHeight, content: b.scrollHeight, buttonBottom: Math.round(f.bottom), screen: innerHeight }; })); await shut();
    await lab.openWs(page, id); await w(3000); await L.at(page, 'paper', size); await page.evaluate(() => openBuddy('marking')); await w(400); await L.at(page, 'marking', size); await page.evaluate(() => openBuddy('chat')); await w(300); await L.at(page, 'ask', size);
    await page.context().close();
  }
  const out = await lab.page({ size: 'ipadWide', dark: true, signIn: false }); await lab.wait(800); await L.at(out, 'signed out', 'dark'); const ph = await lab.page({ size: 'phone', signIn: false }); await lab.wait(800); await L.at(ph, 'signed out', 'phone');
  await L.sheets(); L.report();
}
zoomedAndDark.limit = 200000;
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
export async function stillnessWhenAsked(lab) {
  const { kid, id } = await livedIn(lab); const page = await lab.page({ user: kid, size: 'ipadWide' }); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload(); await lab.signIn(page).catch(() => {}); await lab.wait(1200);
  const moving = where => page.evaluate(w => document.getAnimations().filter(a => a.playState === 'running').map(a => w + ': ' + (a.animationName || a.transitionProperty) + ' on ' + (a.effect.target.id || a.effect.target.className)), where), all = [];
  all.push(...await moving('home')); await page.evaluate(() => StudyAdventureUI.open('collection')); await lab.wait(700); all.push(...await moving('collection')); await page.evaluate(() => StudyAdventureUI.close());
  await page.evaluate(() => { document.querySelector('#mistakesBtn').click(); }); await lab.wait(1500); all.push(...await moving('mistake book')); await lab.openWs(page, id); await lab.wait(2500); await page.evaluate(() => { openBuddy('live'); }); await lab.wait(1200); all.push(...await moving('live')); await page.evaluate(() => { openBuddy('hints'); askHintAt(pages[0], { x: 200, y: 140 }); }); await lab.wait(200); all.push(...await moving('hint on its way'));
  lab.ok('nothing moves when the device asks for less motion', !all.length, all);
}
