/* Real taps and nothing but what the iPad itself shows: Safari first, then the same page added to the Home Screen. */
import { spawn, execSync } from 'node:child_process';
import { createServer } from 'node:http';
import fs from 'node:fs';
const wait = ms => new Promise(r => setTimeout(r, ms)), U = process.env.UDID, MODS = process.env.MODS, T0 = Date.now();
const log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
fs.mkdirSync('out', { recursive: true });
const alog = fs.openSync('appium.log', 'w'); const drv = spawn(MODS + '/.bin/appium', ['-p', '4555', '--log-level', 'info'], { stdio: ['ignore', alog, alog] });
for (let i = 0; i < 60; i++) { try { await fetch('http://127.0.0.1:4555/status'); break; } catch { await wait(1000); } }
const rq = async (m, p, b) => { const r = await fetch('http://127.0.0.1:4555' + p, { method: m, headers: { 'Content-Type': 'application/json' }, ...(b ? { body: JSON.stringify(b) } : {}), signal: AbortSignal.timeout(600000) }); const j = await r.json(); if (j.value && j.value.error) throw new Error(j.value.error + ': ' + String(j.value.message).slice(0, 300)); return j.value; };
let s;
const pic = n => { try { execSync(`xcrun simctl io ${U} screenshot out/${n}.png && sips -Z 620 -s format jpeg -s formatOptions 40 out/${n}.png --out out/${n}.jpg`, { stdio: 'ignore', timeout: 20000 }); console.log('PIC ' + n + ' ' + fs.readFileSync(`out/${n}.jpg`).toString('base64')); } catch (e) { log('no picture', e.message.slice(0, 120)); } };
const many = p => rq('POST', s + '/elements', { using: '-ios predicate string', value: p });
const id = e => Object.values(e)[0];
const onScreen = r => r.width > 2 && r.height > 2 && r.x >= 0 && r.y >= 0 && r.x + r.width <= 1400 && r.y + r.height <= 1400;
async function tap(label, { exact = false, tries = 8, type = '', last = false, quiet = false } = {}) {
  const p = (type ? `type == "${type}" AND ` : '') + `label ${exact ? '==' : 'CONTAINS[c]'} "${label}"`;
  for (let i = 0; i < tries; i++) {       // tapped as a finger does, at its middle: "visible" is wrong here once a second tab has been open
    const all = (await many(p).catch(() => [])), e = [];
    for (const x of all.slice(0, 12)) { const r = await rq('GET', s + '/element/' + id(x) + '/rect').catch(() => null), t = await rq('GET', s + '/element/' + id(x) + '/name').catch(() => ''); if (r && onScreen(r) && !/Tab$|Window|Application|WebView/.test(t)) e.push(r); }
    if (e.length) { const r = last ? e.at(-1) : e[0]; await rq('POST', s + '/execute/sync', { script: 'mobile: tap', args: [{ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }] }); log('tapped ' + label); return true; }
    await wait(900);
  }
  if (!quiet) log('NOT FOUND ' + label); return false;
}
const labels = async () => { const x = await rq('GET', s + '/source'); return [...new Set([...x.matchAll(/type="XCUIElementType(\w+)"[^>]*?(?:value="([^"]*)")?[^>]*?label="([^"]+)"/g)].map(m => m[3]))].filter(t => t.length < 400); };
const seen = async (n, re) => { const l = await labels().catch(e => ['ERR ' + e.message]); log(n, JSON.stringify(re ? l.filter(t => re.test(t)) : l).slice(0, 1500)); return l; };
/* What a person sees: the words on the screen, read off a screenshot. Share sheets and Home Screen apps keep their own from the tapper. */
let size = null;
async function look() { execSync(`xcrun simctl io ${U} screenshot out/_.png`, { stdio: 'ignore', timeout: 20000 }); if (!size) size = await rq('GET', s + '/window/rect'); return execSync('./ocr out/_.png').toString().trim().split('\n').filter(Boolean).map(l => { const [x, y, w, h, ...t] = l.split('\t'); return { x: (+x + w / 2) * size.width, y: (+y + h / 2) * size.height, t: t.join(' ') }; }); }
async function press(re, { tries = 8, last = false, dy = 0, pick, quiet = false } = {}) {
  for (let i = 0; i < tries; i++) { const all = await look().catch(e => (log('look', e.message.slice(0, 200)), [])), e = all.filter(w => re.test(w.t) && (!pick || pick(w))); if (e.length) { const r = last ? e.at(-1) : e[0]; await rq('POST', s + '/execute/sync', { script: 'mobile: tap', args: [{ x: Math.round(r.x), y: Math.round(r.y + dy) }] }); log('pressed ' + r.t + ' at ' + Math.round(r.x) + ',' + Math.round(r.y)); return true; } await wait(900); }
  if (!quiet) log('NOT SEEN ' + re); return false;
}
const words = async n => log(n, JSON.stringify((await look().catch(e => [{ t: e.message }])).map(w => w.t)).slice(0, 1800));
const openUrl = async u => { execSync(`xcrun simctl openurl ${U} '${u}'`); await wait(5000); };

const page = `<!doctype html><html lang=en><meta name=viewport content="width=device-width"><meta name="apple-mobile-web-app-capable" content="yes"><link rel=manifest href="/m.webmanifest"><title>Labpage</title><h1>lab</h1>
<style>button{display:block;font:34px sans-serif;margin:14px 40px;width:300px}</style><button id=go>Ordinary</button><button id=slow>Late</button><button id=mine>Intap</button><button id=both>Hidden</button><button id=re>Redirect</button><button id=bye>Leave</button><p id=out style="font:20px monospace"></p>
<script src="/app.js"></script><script src="/auth.js"></script><script>
const say=x=>{const p=document.createElement('div');p.textContent='LOG '+x;out.append(p)};
say('standalone '+navigator.standalone+' ua '+navigator.userAgent);
firebase.initializeApp({apiKey:'x',authDomain:'mathgen--app.firebaseapp.com',projectId:'mathgen--app'});
const auth=firebase.auth();auth.useEmulator('http://127.0.0.1:9099',{disableWarnings:true});const t0=Date.now();
auth.onAuthStateChanged(u=>say('state '+(u?'IN '+u.uid:'none')+' after '+(Date.now()-t0)));
auth.getRedirectResult().then(r=>say('redirect result '+(r.user?'USER':'nobody')),e=>say('redirect error '+e.code));
const P=()=>new firebase.auth.GoogleAuthProvider();
const pop=()=>auth.signInWithPopup(P()).then(r=>say('popup OK'),e=>say('popup error '+e.code));
go.onclick=()=>{say('tap');pop()};
slow.onclick=()=>{say('tap');setTimeout(pop,6000)};
mine.onclick=()=>{const w=window.open('','poly'+Date.now(),'width=500,height=600');say('tap, window '+!!w);if(!w)return;const real=window.open;window.open=(u,n,o)=>{window.open=real;say('handed over');w.location.replace(u);return w};setTimeout(pop,6000)};
both.onclick=()=>{const w=window.open('','poly'+Date.now(),'width=500,height=600');say('tap, window '+!!w);if(!w)return;let hid=0;try{Object.defineProperty(navigator,'standalone',{configurable:true,get:()=>{hid++;return false}})}catch(e){say('no hide '+e.message)}const real=window.open;window.open=(u,n,o)=>{window.open=real;delete navigator.standalone;say('handed over, asked '+hid);w.location.replace(u);return w};setTimeout(pop,6000)};
re.onclick=()=>auth.signInWithRedirect(P());bye.onclick=()=>auth.signOut();
</script></html>`;
const man = JSON.stringify({ name: 'Labpage', short_name: 'Labpage', display: 'standalone', start_url: '/', scope: '/' });
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webp: 'image/webp', webmanifest: 'application/manifest+json' };
createServer((q, r) => { const p = q.url.split('?')[0]; if (p.startsWith('/app/')) { const f = '../../' + p.slice(5); if (p.includes('..') || !fs.existsSync(f) || p.endsWith('/sw.js')) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', T[p.split('.').pop()] || 'application/octet-stream'); return r.end(fs.readFileSync(f)); } r.setHeader('Content-Type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('manifest') ? 'application/manifest+json' : 'text/html'); r.end(p === '/app.js' ? fs.readFileSync(MODS + '/firebase/firebase-app-compat.js') : p === '/auth.js' ? fs.readFileSync(MODS + '/firebase/firebase-auth-compat.js') : p.endsWith('manifest') ? man : page); }).listen(8123, '0.0.0.0');

async function google() {     // the emulator's own "Google" page
  await wait(2500); await press(/add new account/i, { tries: 6 }); await wait(1500); await press(/auto-?generate/i, { tries: 5 }); await wait(1200); await press(/^sign in with/i, { tries: 5, last: true }); await wait(5000);
}
const BUTTON = { Ordinary: /^ordinary/i, Late: /^late$/i, Intap: /^intap/i, Redirect: /^redirect$/i, Hidden: /^hidden$/i };
const WAYS = (process.env.WAYS || 'Ordinary,Late,Intap,Redirect').split(',');
async function round(where) {
  for (const [b, secs] of WAYS.map(b => [b, { Ordinary: 3, Redirect: 4 }[b] || 9])) {
    log('== ' + where + ': ' + b);
    try {
      if (!await press(BUTTON[b], { tries: 5 })) { // one line of words can hold several buttons
        const row = (await look()).find(w => /ordinary.*late|late.*intap/i.test(w.t)); log('row', JSON.stringify(row || null)); }
      await wait(secs * 1000); pic(where + '-' + b + '-1'); await words('after tap');
      if ((await look()).some(w => /add new account/i.test(w.t))) { await google(); pic(where + '-' + b + '-2'); await words('after Google'); }
      await wait(9500); await words('END ' + where + ' ' + b); pic(where + '-' + b + '-3');
      if (where === 'safari') await openUrl('http://localhost:8123/?' + b); else { await home(); await wait(1500); for (let i = 0; i < 3 && !await press(/^labpage$/i, { tries: 2, last: true, dy: -45, quiet: true }); i++) await swipe('left'); await wait(4000); }
      await press(/^leave$/i, { tries: 3 }); await wait(800);
    } catch (e) { log('ERR', e.message); pic(where + '-' + b + '-err'); }
  }
}
const home = () => rq('POST', s + '/execute/sync', { script: 'mobile: pressButton', args: [{ name: 'home' }] });
const swipe = d => rq('POST', s + '/execute/sync', { script: 'mobile: swipe', args: [{ direction: d }] }).then(() => wait(1500)).catch(e => log(e.message));
try {
  let v; for (let i = 0; !v; i++) try { v = await rq('POST', '/session', { capabilities: { alwaysMatch: { platformName: 'iOS', 'appium:automationName': 'XCUITest', 'appium:udid': U, 'appium:derivedDataPath': process.env.WDA, 'appium:usePrebuiltWDA': true, 'appium:showXcodeLog': true, 'appium:wdaLaunchTimeout': 240000, 'appium:wdaConnectionTimeout': 240000, 'appium:wdaStartupRetries': 1, 'appium:newCommandTimeout': 600 } } }); } catch (e) { log('session', e.message); if (i > 1) throw e; }
  s = '/session/' + v.sessionId; log('session ready');
  if (process.env.PART !== 'home') {
    await openUrl('https://polymathlc.github.io/tutor/papers.html'); await wait(9000); pic('live-1');
    await tap('Sign in with Google to start', { tries: 15 }); await wait(6000); pic('live-2'); await seen('live, after one tap');
    await openUrl('http://localhost:8123/app/papers.html'); await wait(8000); await tap('Sign in with Google to start', { tries: 10 }); await wait(6000); pic('fixed-1'); await seen('fixed page, after one tap', /Google|mathgen|block|Sign/i);
    await openUrl('http://localhost:8123/'); await round('safari');
  } else {
    await openUrl('http://localhost:8123/'); pic('home-0'); await seen('buttons');
    await tap('Share', { exact: true, type: 'XCUIElementTypeButton', tries: 4 }); await wait(7000); pic('home-1'); await words('share');
    let got = await press(/add to home/i, { tries: 2, quiet: true });
    for (let i = 0; i < 3 && !got; i++) { await rq('POST', s + '/execute/sync', { script: 'mobile: dragFromToForDuration', args: [{ duration: 0.2, fromX: Math.round(size.width / 2), fromY: Math.round(size.height * .8), toX: Math.round(size.width / 2), toY: Math.round(size.height * .2) }] }).catch(e => log(e.message)); await wait(2500); pic('home-1u' + i); await words('up ' + i); got = await press(/add to home/i, { tries: 2, quiet: true }); }
    if (!got) {
      const at = (await look()).filter(w => /^(more|view more)$/i.test(w.t)).sort((a, b) => b.y - a.y)[0]; if (at) { await rq('POST', s + '/execute/sync', { script: 'mobile: tap', args: [{ x: Math.round(at.x), y: Math.round(at.y - 40) }] }); await wait(3000); } pic('home-1b'); await words('more');
      if (!await press(/add to home/i, { tries: 3, quiet: true })) { await rq('POST', s + '/execute/sync', { script: 'mobile: dragFromToForDuration', args: [{ duration: 0.3, fromX: Math.round(size.width / 2), fromY: Math.round(size.height * .82), toX: Math.round(size.width / 2), toY: Math.round(size.height * .3) }] }).catch(e => log(e.message)); await wait(1500); pic('home-1c'); await words('scrolled'); await press(/add to home/i, { tries: 4 }); }
    }
    await wait(3500); pic('home-2'); await words('add'); await press(/^add$/i, { tries: 6 }); await wait(4000); pic('home-3');
    await home(); await wait(2500);
    for (let i = 0; i < 4 && !await press(/^labpage$/i, { tries: 2, last: true, dy: -45, quiet: true }); i++) await swipe('left');
    await wait(5000); pic('home-4'); await words('opened'); await round('home');
  }
} catch (e) { log('STOPPED', e.stack); pic('stopped'); console.log(execSync('grep -v "ECONNREFUSED" appium.log | tail -70').toString().slice(-9000)); process.exitCode = 1; }
drv.kill(); setTimeout(() => process.exit(), 500);
