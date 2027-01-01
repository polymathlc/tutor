import { spawn, execSync } from 'node:child_process';
import { createServer } from 'node:http';
import fs from 'node:fs'; import path from 'node:path';
const wait = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync('out', { recursive: true });
const alog = fs.openSync('appium.log', 'w'); const drv = spawn(process.env.MODS + '/.bin/appium', ['-p', '4555', '--log-level', 'info'], { stdio: ['ignore', alog, alog] }); for (let i = 0; i < 40; i++) { try { await fetch('http://127.0.0.1:4555/status'); break; } catch { await wait(1000); } }
const W = 'http://127.0.0.1:4555';
const rq = async (m, p, b) => { const r = await fetch(W + p, { method: m, headers: { 'Content-Type': 'application/json' }, ...(b ? { body: JSON.stringify(b) } : {}) }); const j = await r.json(); if (j.value && j.value.error) throw new Error(p + ' ' + j.value.error + ': ' + j.value.message); return j.value; };
let s;
async function open() { const v = await rq('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'Safari', platformName: 'iOS', 'appium:automationName': 'XCUITest', 'appium:udid': process.env.UDID, 'appium:nativeWebTap': true, 'appium:derivedDataPath': process.env.WDA, 'appium:wdaLaunchTimeout': 400000, 'appium:wdaConnectionTimeout': 400000, 'appium:newCommandTimeout': 300, 'appium:webviewConnectTimeout': 30000 } } }); s = '/session/' + v.sessionId; console.log('session', v.capabilities.platformVersion, v.capabilities.deviceName); }
const go = u => rq('POST', s + '/url', { url: u });
const js = (f, ...a) => rq('POST', s + '/execute/sync', { script: 'return (' + f + ').apply(null, arguments)', args: a });
const el = async q => Object.values(await rq('POST', s + '/element', { using: 'css selector', value: q }))[0];
const tap = async q => rq('POST', s + '/element/' + await el(q) + '/click', {});
const wins = () => rq('GET', s + '/window/handles');
const url = () => rq('GET', s + '/url');
const pic = n => { try { execSync(`xcrun simctl io ${process.env.UDID} screenshot out/${n}.png`, { stdio: 'ignore' }); execSync(`sips -Z 560 -s format jpeg -s formatOptions 35 out/${n}.png --out out/${n}.jpg`, { stdio: 'ignore' }); console.log('PIC ' + n + ' ' + fs.readFileSync(`out/${n}.jpg`).toString('base64')); } catch (e) { console.log('no picture', e.message.slice(0, 200)); } };
const said = async (n, f) => { try { console.log(n, JSON.stringify(await f())); } catch (e) { console.log(n, 'ERR', e.message); } };

const MODS = process.env.MODS;
const page = `<!doctype html><meta name=viewport content="width=device-width"><h1>lab</h1><button id=go style="font-size:40px">Sign in</button><button id=slow style="font-size:40px">Slow</button><button id=mine style="font-size:40px">In tap</button><button id=re style="font-size:40px">Redirect</button><pre id=out></pre>
<script src="/app.js"></script><script src="/auth.js"></script><script>
const say=x=>{window.log=(window.log||[]);log.push(x);out.textContent+=x+"\\n"};
firebase.initializeApp({apiKey:'x',authDomain:'mathgen--app.firebaseapp.com',projectId:'mathgen--app'});
const auth=firebase.auth();auth.useEmulator('http://127.0.0.1:9099',{disableWarnings:true});
auth.onAuthStateChanged(u=>say('state '+(u?u.email:'none')));
auth.getRedirectResult().then(r=>say('redirect result '+(r.user?r.user.email:'nobody')),e=>say('redirect error '+e.code));
const P=()=>new firebase.auth.GoogleAuthProvider();
const pop=()=>auth.signInWithPopup(P()).then(r=>say('popup ok '+r.user.email),e=>say('popup error '+e.code));
go.onclick=()=>{say('tap '+(navigator.userActivation&&navigator.userActivation.isActive));pop()};
slow.onclick=()=>{say('tap slow');setTimeout(pop,+(new URLSearchParams(location.search).get('ms')||3000))};
mine.onclick=()=>{const w=window.open('','polymathGoogle');say('window in tap '+!!w);if(!w)return;const real=window.open;window.open=(u,n,o)=>{window.open=real;w.location.replace(u);return w};setTimeout(pop,+(new URLSearchParams(location.search).get('ms')||3000))};
re.onclick=()=>auth.signInWithRedirect(P());
say(navigator.userAgent);
</script>`;
createServer((q, r) => { const p = q.url.split('?')[0]; r.setHeader('Content-Type', p.endsWith('.js') ? 'text/javascript' : 'text/html'); r.end(p === '/app.js' ? fs.readFileSync(MODS + '/firebase/firebase-app-compat.js') : p === '/auth.js' ? fs.readFileSync(MODS + '/firebase/firebase-auth-compat.js') : page); }).listen(8123, '0.0.0.0');

for (let i = 0; ; i++) { try { await open(); break; } catch (e) { console.log(e.message); pic('start-' + i); if (i > 1) { console.log(execSync('tail -60 appium.log').toString()); process.exit(1); } } }
try {
  // 1. The live page as it is: what does one tap on Sign in do?
  await go('https://polymathlc.github.io/tutor/papers.html'); await wait(9000); pic('live-1');
  await said('ua', () => js('function(){return navigator.userAgent}'));
  const first = await wins();
  await said('tap live', () => tap('#signInBtn2')); await wait(6000); pic('live-2');
  await said('windows', wins); await said('url', url);
  for (const h of await wins()) { await rq('POST', s + '/window', { handle: h }); await said(' window', url); }
  for (const h of await wins()) if (!first.includes(h)) { await rq('POST', s + '/window', { handle: h }); await rq('DELETE', s + '/window'); }
  await rq('POST', s + '/window', { handle: (await wins())[0] });

  // 2. The same library with the made-up Google page: popup, late popup, redirect.
  const log = () => js('function(){return window.log}');
  async function google() { await wait(2500); await said('  google page', url); pic('google-' + Date.now()); 
    await said('  add', () => js(`function(){const b=[...document.querySelectorAll('button')].find(x=>/add new account/i.test(x.textContent));b&&b.click();return !!b}`)); await wait(800);
    await said('  auto', () => js(`function(){const b=[...document.querySelectorAll('button')].find(x=>/auto-generate/i.test(x.textContent));b&&b.click();return !!b}`)); await wait(800);
    await said('  sign', () => js(`function(){const b=document.querySelector('#sign-in')||[...document.querySelectorAll('button')].find(x=>/^\\s*sign in/i.test(x.textContent));b&&b.click();return !!b}`)); await wait(4000); }
  for (const [name, q, btn] of [['popup', '', '#go'], ['late popup 1.5s', '?ms=1500', '#slow'], ['late popup 6s', '?ms=6000', '#slow'], ['window in tap 6s', '?ms=6000', '#mine'], ['redirect', '', '#re']]) {
    console.log('== ' + name); await go('http://localhost:8123/' + q); await wait(4000);
    await js('function(){firebase.auth().signOut()}'); const before = await wins(); await tap(btn); await wait(name.includes('6s') ? 9000 : 4000); pic(name.replace(/\W/g, '_'));
    const now = await wins(), fresh = now.filter(h => !before.includes(h)); console.log('  new windows', fresh.length); 
    if (fresh.length) await rq('POST', s + '/window', { handle: fresh[0] });
    if (fresh.length || btn === '#re') await google();
    await rq('POST', s + '/window', { handle: before[0] }); await wait(1500); await said('  url', url); await said('  log', log); pic(name.replace(/\W/g, '_') + '-end');
  }
} catch (e) { console.log('STOPPED', e.stack); pic('stopped'); process.exitCode = 1; }
await rq('DELETE', s).catch(() => {}); drv.kill(); process.exit();
