import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)];
if (!scripts.length) throw new Error('No inline application scripts found');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'anskey-syntax-'));
try {
  for (const [i, script] of scripts.entries()) {
    const file = path.join(temporary, `script-${i}.${script[1].includes('module') ? 'mjs' : 'js'}`);
    fs.writeFileSync(file, script[2]);
    execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  }
  // Two functions of one name at the top level: the later one silently takes over from the first.
  for (const script of scripts) {
    const names = [...script[2].matchAll(/^(?:async )?function\*? ([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
    const twice = names.filter((n, i) => names.indexOf(n) !== i);
    if (twice.length) throw new Error('Defined twice: ' + twice.join(', '));
  }
  console.log(`${scripts.length} inline scripts passed syntax checks.`);
  for (const file of ['davinci-page.js', 'functions/papers-plan-guard.js', 'papers-plan.js', 'davinci-core.js', 'davinci.js', 'adventure.js', 'adventure-ui.js', 'functions/fast-tutor-intents.js', 'functions/learner-guidance.js', 'fast-tutor.js', 'tutor-focus.js', 'centre-admin.js', 'sample.js', 'functions/sample-materials-service.js', 'functions/sample-questions.js', 'consult.js', 'functions/consult-service.js', 'office-pass.js', 'lo-tracker.js', 'question-band.js', 'practice-draw.js', 'practice-size.js', 'mistake-clean.js', 'mistake-pdf.js', 'teacher-voice.js', 'whiteboard.js', 'students.js', 'papers-home.js', 'premium.js']) {
    execFileSync(process.execPath, ['--check', fileURLToPath(new URL('../' + file, import.meta.url))], { stdio: 'inherit' });
  }
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
