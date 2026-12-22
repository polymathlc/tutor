/* Does the offline page leave by itself? Told apart: the event, the reload, and what the reload brings. */
export async function theOfflinePageComesBack(lab) {
  const ctx = await lab.browser.newContext({ serviceWorkers: 'allow', viewport: { width: 820, height: 1180 } }), page = await lab.page({ context: ctx, size: 'ipad', signIn: false }); await page.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await page.reload();
  await ctx.setOffline(true); await page.goto(lab.site + '/index.html').catch(() => {}); await lab.wait(500); await page.evaluate(() => { sessionStorage.ev = navigator.onLine + ' '; window.addEventListener('online', () => { sessionStorage.ev += 'online-fired '; }); }); const nav = []; page.on('framenavigated', f => nav.push(f.url())); await ctx.setOffline(false); await lab.wait(4000);
  lab.note('event', await page.evaluate(() => sessionStorage.ev + navigator.onLine), 'navigations', nav, 'title', await page.title()); await page.locator('#retry').click().catch(() => {}); await lab.wait(3000); lab.note('after Try again:', await page.title(), nav); lab.ok('Try again brings the app', await page.title() !== "You're offline | Polymath Study Buddy");
}
