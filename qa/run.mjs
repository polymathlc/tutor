// Runs every scenario in qa/scenarios (or ONLY=a,b), each with a fresh database.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { startLab } from './lab.mjs';
// DIR: which folder. qa/only.txt: "file" or "file:scenario" per line, to run just those. SHARD "1/3": every third file.
const dir = path.resolve(process.env.DIR || 'scenarios');
const wanted = fs.existsSync('only.txt') ? fs.readFileSync('only.txt', 'utf8').split(/\s+/).filter(Boolean) : [];
const only = [...(process.env.ONLY || '').split(',').filter(Boolean), ...wanted.map(w => w.split(':')[0])];
const [shard, shards] = (process.env.SHARD || '1/1').split('/').map(Number);
const files = fs.readdirSync(dir).filter(f => f.endsWith('.mjs') && (!only.length || only.includes(f.replace('.mjs', '')))).sort().filter((_, i) => i % shards === shard - 1);
const lab = await startLab();
let bad = 0; const until = Date.now() + (Number(process.env.MINUTES) || 14) * 60000;
for (const f of files) {
  console.log('\n######## ' + f); const failedBefore = lab.score.fail + bad;
  const mod = await import(pathToFileURL(path.join(dir, f)).href);
  for (const [name, fn] of Object.entries(mod)) {
    if (typeof fn !== 'function') continue;
    if (wanted.length && !wanted.includes(f.replace('.mjs', '')) && !wanted.includes(f.replace('.mjs', '') + ':' + name)) continue;
    if (Date.now() > until) { bad++; console.log('  !! no time left for ' + f + ' :: ' + name); continue; }
    console.log('\n=== ' + f + ' :: ' + name);
    const t = Date.now();
    await lab.reset();
    let timer;
    try {
      await Promise.race([fn(lab), new Promise((_, no) => { timer = setTimeout(() => no(new Error('scenario ran past ' + (fn.limit || 150000) + ' ms')), fn.limit || 150000); })]);
    } catch (e) { bad++; console.log('  !! THREW ' + (e && e.stack || e)); await Promise.race([lab.shotAll('threw-' + name), new Promise(r => setTimeout(r, 15000))]); }
    clearTimeout(timer);
    { let t; await Promise.race([lab.closeAll(), new Promise(r => { t = setTimeout(() => { console.log('  !! closing the pages hung'); r(); }, 20000); })]); clearTimeout(t); }
    console.log('  (' + Math.round((Date.now() - t) / 1000) + ' s)');
  }
}
const { pass, fail } = lab.score;
console.log('\n######## TOTAL ' + pass + ' ok, ' + fail + ' not ok, ' + bad + ' threw');
// The pictures leave by the log, which is the only door out of the runner here.
if (!process.env.NOSHOTS) for (const [name, file] of lab.shots) {
  const b = fs.readFileSync(file).toString('base64');
  console.log('@@SHOT ' + name + ' ' + path.extname(file));
  for (let i = 0; i < b.length; i += 8000) console.log('@@DATA ' + b.slice(i, i + 8000));
  console.log('@@END');
}
await Promise.race([lab.stop(), new Promise(r => setTimeout(r, 8000))]);
process.exit(fail || bad ? 1 : 0);
