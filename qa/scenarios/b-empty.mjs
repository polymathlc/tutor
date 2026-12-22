import { Walk, KEY } from '../r3-look.mjs';
/* Nobody signed in, the first questions, and a new account with nothing in it. */
const shut = p => p.evaluate(() => document.querySelectorAll('.modalBack.open').forEach(m => m.classList.remove('open')));
export async function aNewAccount(lab) {
  const w = new Walk(lab, (s, n) => !/^(out|q\d)/.test(n));
  await Promise.all([['phone', [390, 844], 'webkit'], ['ipad', [820, 1180], 'webkit'], ['laptop', [1366, 768], 'chromium']].map(async ([n, size, engine]) => {
    const kid = await lab.student({ onboarded: false }), p = await lab.page({ user: kid, size, engine, signIn: false }); await lab.until(p, () => document.getElementById('signedOutCard').checkVisibility());
    await w.go(p, n, [['out', async () => {}], ['out-end', async q => q.evaluate(() => { const h = document.getElementById('homeView'); h.scrollTop = h.scrollHeight; })], ['q0', async q => { await lab.signIn(q); await lab.until(q, () => document.querySelector('#onboardModal.open')); }]]);
    for (let i = 1; i < 9 && await p.evaluate(() => !!document.querySelector('#onboardModal.open')); i++) await w.go(p, n, [['q' + i, async q => { for (const t of await q.locator('#onboardBody input:visible:not([type=checkbox]):not([type=radio])').all()) if (!await t.inputValue()) await t.fill('Nur Aisyah Binte Mohammad 陈'); for (const s of await q.locator('#onboardBody select:visible').all()) await s.selectOption({ index: 1 }).catch(() => {}); if (!await q.locator('#onboardBody .on, #onboardBody [aria-pressed=true]').count()) await q.locator('#onboardBody .obChoice:visible, #onboardBody button:visible').first().click({ timeout: 1500 }).catch(() => {}); await lab.wait(150); const f = q.locator('#onboardFoot .btnPrimary'); if (await f.count() && await f.isEnabled()) await f.click(); }]]);
    if (await p.evaluate(() => !!document.querySelector('#onboardModal.open'))) { lab.note(n + ' still asking: ' + await lab.text(p, '#onboardModal')); await shut(p); }
    const go = f => q => q.evaluate(f);
    const id = await lab.worksheet(kid, { level: 'P3', subject: 'science', pageCount: 2, body: { annotations: [], hints: [], chat: [], marking: { items: [] }, key: KEY } });
    await w.go(p, n, [['home', go(() => { showView('home'); document.getElementById('homeView').scrollTop = 0; }), { wait: 900 }], ['home-end', go(() => { const h = document.getElementById('homeView'); h.scrollTop = h.scrollHeight; })], ['progress', go(() => openProgress())], ['book', async q => { await shut(q); await q.evaluate(() => document.getElementById('mistakesBtn').click()); }, { wait: 900 }], ['quick', go(() => qpOpen(false))], ['boards', async q => { await shut(q); await q.evaluate(() => wbShowList()); await lab.until(q, () => wb.list !== null); }],
      ['ws', async q => { await q.reload(); await lab.until(q, () => currentUser && document.getElementById('homeSignedIn').checkVisibility()); await lab.openWs(q, id); await q.evaluate(() => openBuddy('hints')); }, { wait: 800 }], ['marking', go(() => openBuddy('marking'))], ['chat', go(() => openBuddy('chat'))], ['live', go(() => openBuddy('live'))], ['report', go(() => openReport())]]);
  }));
  w.say();
}
aNewAccount.limit = 300000;

/* The line is gone, the paper's file is gone, the AI is gone. */
export async function whenThingsFail(lab) {
  const w = new Walk(lab, () => true), kid = await lab.student({ name: 'Ana Lim' }); const id = await lab.worksheet(kid, { pageCount: 1, body: { annotations: [], hints: [], chat: [], marking: { items: [] }, key: KEY } }), lost = await lab.worksheet(kid, { name: 'A paper whose file is gone', pageCount: 1 }); await lab.bucket.file('tutor-worksheets/' + lost + '.pdf').delete();
  lab.ai.chat = () => { throw lab.ai.fail(429, { error: { code: 'insufficient_quota' } }); }; lab.ai.gemini = () => { throw lab.ai.fail(429, {}); }; lab.ai.responses = () => { throw lab.ai.fail(500, {}); };
  await Promise.all([['phone', [390, 844], 'webkit'], ['ipadWide', [1180, 820], 'chromium']].map(async ([n, size, engine]) => { const p = await lab.page({ user: kid, size, engine });
    await w.go(p, n, [['gone', async q => { await q.evaluate(i => { openWorksheet(i); }, lost); }, { wait: 3500 }], ['ai-ask', async q => { await lab.openWs(q, id); await q.evaluate(() => openBuddy('chat')); await q.fill('#chatInput', 'What is question 1 asking me to do?'); await q.keyboard.press('Enter'); await lab.until(q, () => chat.length > 1 && !chat.at(-1).pending, null, 18000); }], ['ai-mark', async q => { await lab.write(q, 1); await q.evaluate(() => openBuddy('marking')); await q.click('#buddyFoot .btnPrimary'); await lab.until(q, () => !marking.running && !document.querySelector('.busy'), null, 16000); }, { wait: 2500 }], ['ai-live', async q => { lab.voice.refuse = 429; await q.evaluate(() => openBuddy('live')); await q.click('#liveStartBtn'); }, { wait: 4000 }],
      ['offline-write', async q => { await q.context().setOffline(true); await q.evaluate(() => closeBuddy()); await lab.write(q, 1, [[60, 500], [200, 505]]); }, { wait: 9000 }], ['offline-home', async q => { await q.evaluate(() => leaveWorksheet ? document.getElementById('backBtn').click() : 0); }, { wait: 5000 }], ['offline-book', async q => { await q.evaluate(() => document.getElementById('mistakesBtn').click()); }, { wait: 2500 }], ['offline-people', async q => { await q.evaluate(() => { showView('home'); document.getElementById('consultLogBtn').click(); }); }, { wait: 2500 }]]); await p.context().setOffline(false); }));
  w.say();
}
whenThingsFail.limit = 200000;
