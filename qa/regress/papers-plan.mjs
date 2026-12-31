/* 💳 Polymath Papers is paid for (papers-plan.js, v1.123.0): the page, the real sign-in gate and the real server code from
   polymathlc/cer (../papers-plan-kit.mjs), a made-up family, and a stand-in Stripe with a clock. */
import { openShop, toTheCard } from '../papers-plan-kit.mjs';
const PRICE = 'S$49.90', gate = page => page.locator('.card').first(), words = async l => (await l.innerText()).replace(/\s+/g, ' ');
const noErrors = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
const fits = (lab, page) => page.evaluate(() => { const root = [...document.querySelectorAll('*')].map(n => n.shadowRoot).find(r => r && r.querySelector('.ppGate, .card')), all = [...(root || document).querySelectorAll('button, h1, h2, h3, li, dd, label, .ppCard')].filter(n => n.checkVisibility());
  return all.filter(n => { const r = n.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).map(n => n.textContent.slice(0, 40)); });
const fingers = page => page.locator('.ppGate button').evaluateAll(n => n.filter(b => b.checkVisibility()).map(b => b.getBoundingClientRect().height).filter(h => h < 44));
const ready = (lab, page) => lab.until(page, () => typeof currentUser !== 'undefined' && currentUser && worksheetsLoaded && assignmentsLoaded && view === 'home' && document.getElementById('paNew').checkVisibility(), null, 25000).then(ok => lab.wait(500).then(() => ok));
const service = (page, name, body) => page.evaluate(async ([n, b]) => { const r = await fetch('https://us-central1-mathgen--app.cloudfunctions.net/' + n, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await currentUser.getIdToken(), 'X-Firebase-AppCheck': 'app' }, body: JSON.stringify(b) });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* a file */ } return { status: r.status, code: j && j.error && j.error.code }; }, [name, body]);

/* Before anybody signs in: two prices, on every size of screen. */
export async function thePricesAreThereBeforeSigningIn(lab) {
  await openShop(lab);
  for (const [size, dark] of [['smallPhone'], ['phone', true], ['ipad'], ['laptop']]) {
    const shop = await openShop(lab), page = await shop.open({ size, dark: !!dark }); await page.locator('#ppPrices').waitFor({ timeout: 15000 });
    const free = await words(page.locator('#ppPrices .ppFree')), pay = await words(page.locator('#ppPrices .ppPay'));
    lab.ok(size + ': students are told Papers is free for them', /Polymath students/.test(free) && /Free/.test(free) && /approved at polymathlc\.com\.sg\/student/.test(free) && /No card needed/.test(free), free);
    lab.ok(size + ': everyone else, the free days and then the price', /7 days free/.test(pay) && pay.includes('then ' + PRICE + ' a month') && /Cancel any time/.test(pay), pay);
    lab.ok(size + ': nothing runs off the side', !(await lab.sideways(page)).length, await lab.sideways(page));
    lab.ok(size + ': no box for a card anywhere', !await page.locator('input[autocomplete^="cc-"], input[name*="card" i]').count());
    await page.locator('#ppPrices').scrollIntoViewIfNeeded(); await lab.shot(page, 'signed-out-' + size, { quality: 70, full: true }); noErrors(lab, page); await page.close();
  }
}

/* A family that is not enrolled, on a phone: prices, terms, Stripe's page, back, 7 days free, cancel, keep. */
async function wholeWay(lab, size, engine) {
  const shop = await openShop(lab), fam = await lab.student({ name: 'Ann Goh' }), page = await shop.open({ user: fam, size, engine, permissions: [] }), at = size + (engine === 'webkit' ? '-safari' : '');
  lab.ok('Papers is shut, with the two prices in front of it', await shop.phase(page, 'plan') && await page.locator('.ppGate .ppPay').isVisible(), await page.evaluate(() => window.PolymathAccess.state.phase));
  await lab.wait(400); lab.ok('it fits', !(await fits(lab, page)).length, await fits(lab, page)); lab.ok('everything to press is finger-sized', !(await fingers(page)).length, await fingers(page)); await lab.shot(page, at + '-1-prices', { quality: 70, full: true });
  await page.locator('.ppPay .ppGo').click(); const terms = await words(page.locator('.ppGate')); await lab.shot(page, at + '-2-terms', { quality: 70 });
  const day = new Date(shop.stripe.now() + 7 * shop.DAY).toLocaleDateString('en-GB', { timeZone: 'Asia/Singapore', day: 'numeric', month: 'long', year: 'numeric' });
  lab.ok('today is nothing, and the first payment has its price and its date', terms.includes('Today S$0.00') && terms.includes('First payment ' + PRICE + ' on ' + day), terms.slice(0, 400));
  lab.ok('the terms say it goes on every month until they cancel, and how to cancel', /every month, until you cancel/.test(terms) && /Menu, then Plan and billing, then Cancel subscription/.test(terms) && /if I do not end the subscription, my card is charged S\$49\.90 every month/.test(terms), terms);
  const next = page.locator('.ppGate > .ppGo'); lab.ok('nothing goes on until the box is ticked, and it starts empty', await next.isDisabled() && !await page.locator('.ppAgree input').isChecked());
  await page.locator('.ppAgree input').scrollIntoViewIfNeeded(); await page.locator('.ppAgree input').check(); lab.ok('ticked, it can', await next.isEnabled()); lab.ok('the terms fit', !(await fits(lab, page)).length, await fits(lab, page)); await lab.shot(page, at + '-3-agreed', { quality: 70 });
  await next.click(); lab.ok('the card is asked for on Stripe’s own page', await page.waitForURL(/^https:\/\/checkout\.stripe\.com\//, { timeout: 15000 }).then(() => true, () => false), page.url());
  const session = shop.stripe.lastSession(); lab.ok('seven free days, the right price, and back to Papers after', session.params.subscription_data.trial_period_days === '7' && [...shop.stripe.prices.values()][0].unit_amount === 4990 && session.success_url === shop.RETURN + '?plan=done', session.params);
  const agreed = (await lab.db.doc('trialSettings/papersPlan/members/' + fam.uid + '/agreements/1').get()).data(); lab.ok('what was agreed is kept: the version, the time and the words', agreed && agreed.version === shop.P.TERMS_VERSION && agreed.agreedAt > 0 && agreed.words.includes(PRICE), agreed);
  await shop.cameBack(page, 'back'); await shop.phase(page, 'plan'); lab.ok('back without paying: still shut, and told nothing was charged', /Nothing was charged/.test(await words(page.locator('.ppGate'))) && !shop.stripe.subs.size); lab.ok('the address is clean again', !/plan=/.test(page.url()), page.url());
  lab.ok('a paper cannot be fetched past the page either', (await service(page, 'studyBuddyPaper', { url: 'https://sgexam.com/x/' })).status === 402);
  const again = await toTheCard(lab, page); lab.ok('the second try is the same card page, not another one', again === session.id, [again, session.id]);
  shop.stripe.finish(session.id); await shop.cameBack(page, 'done'); lab.ok('the card is in: Papers opens', await shop.phase(page, 'member') && await ready(lab, page)); await lab.shot(page, at + '-4-open', { quality: 70 });
  const line = await words(page.locator('.ppHome')); lab.ok('the home screen says until when it is free', line.includes('Free trial until ' + day), line); lab.ok('three buttons, as for everybody', await page.locator('#paNew:visible, #paMistakes:visible, #paContinue:visible').count() === 3);
  lab.ok('nothing has been charged', !shop.stripe.charges.length); lab.ok('the services answer now', (await service(page, 'studyBuddyPaper', { url: 'https://sgexam.com/x/' })).status !== 402); const consult = await service(page, 'studyBuddyConsult', { action: 'ask' }); lab.ok('a live consult stays the students’', consult.status === 403 && consult.code === 'students_only', consult);
  await page.click('#paMenuBtn'); lab.ok('no Consults in the menu', !await page.locator('#paMenu .paMenuRow', { hasText: 'Consult' }).count()); await page.locator('#paPlan').click(); await page.locator('#ppWin .ppCancel').waitFor(); await lab.shot(page, at + '-5-billing', { quality: 70 });
  await page.locator('#ppWin .ppCancel').click(); const sure = await words(page.locator('#ppWin')); lab.ok('cancelling is asked once more, saying what happens', sure.includes('You will not be charged, and Papers stays open until ' + day), sure); await lab.shot(page, at + '-6-sure', { quality: 70 });
  await page.locator('#ppWin .ppGo').click(); await page.locator('#ppWin', { hasText: 'Free trial, cancelled' }).waitFor(); const sub = [...shop.stripe.subs.values()][0]; lab.ok('cancelled at Stripe, and Papers still open', sub.cancel_at_period_end === true && await page.evaluate(() => PolymathAccess.state.phase) === 'member'); await lab.shot(page, at + '-7-cancelled', { quality: 70 });
  await page.locator('#ppWin .ppGo', { hasText: 'Keep my subscription' }).click(); await page.locator('#ppWin .ppCancel').waitFor(); lab.ok('and kept again', sub.cancel_at_period_end === false); await page.click('#ppWinClose'); lab.ok('nothing left the lab', !page.leaks.filter(u => !/polymath-logo-sticker|apis\.google\.com\/js\/api\.js/.test(u)).length, page.leaks); noErrors(lab, page); return { shop, page, fam, sub };
}
export async function aFamilyStartsAndCancelsOnAPhone(lab) { await wholeWay(lab, 'phone'); }
aFamilyStartsAndCancelsOnAPhone.limit = 170000;
export async function theSameOnAnIpadInSafari(lab) { await wholeWay(lab, 'ipad', 'webkit'); }
theSameOnAnIpadInSafari.limit = 170000;

/* The free days end: one payment, then a card that is refused, another card, and the end of a cancelled month. */
export async function theMonthsAfter(lab) {
  const shop = await openShop(lab), fam = await lab.student({ name: 'Ann Goh' }), page = await shop.open({ user: fam, size: 'laptop' }); await shop.phase(page, 'plan'); const id = await toTheCard(lab, page); shop.stripe.finish(id); await shop.cameBack(page, 'done'); await shop.phase(page, 'member'); await ready(lab, page);
  const mine = await lab.worksheet(fam, { name: 'Ann’s paper', pageCount: 1 }), sub = [...shop.stripe.subs.values()][0]; shop.stripe.pass(8 * shop.DAY); await page.reload(); await shop.phase(page, 'member'); await ready(lab, page);
  lab.ok('after the free days, one payment of ' + PRICE, shop.stripe.charges.length === 1 && shop.stripe.charges[0].cents === 4990, shop.stripe.charges); lab.ok('the home screen says when the next one is', /Next payment on/.test(await words(page.locator('.ppHome')))); await lab.shot(page, 'paying-home', { quality: 70 });
  sub.default_payment_method = 'pm_bad'; shop.stripe.pass(31 * shop.DAY); await page.reload(); lab.ok('a payment that did not go through shuts Papers, and says so', await shop.phase(page, 'plan') && /last payment did not go through/.test(await words(page.locator('.ppGate'))), await words(page.locator('.ppGate'))); await lab.shot(page, 'owing', { quality: 70 });
  lab.ok('it says what the new card will be charged, before it is typed', /the S\$49\.90 that is owed is charged to it straight away/.test(await words(page.locator('.ppGate')))); const { createPlanGuard, createPlanRepository } = lab.require('./papers-plan-guard'), stands = await createPlanGuard({ auth: lab.auth, repository: createPlanRepository(lab.db) }).standing({ uid: fam.uid, firebase: { sign_in_provider: 'google.com' } });
  lab.ok('and so do its services, within the minute they remember a paid plan for', stands === 'needs-plan', stands);
  await page.locator('.ppGate .ppGo').click(); await page.waitForURL(/checkout\.stripe\.com/); const card = shop.stripe.lastSession(); lab.ok('the card page is for a card alone', card.mode === 'setup'); shop.stripe.finish(card.id, 'pm_good2'); await shop.cameBack(page, 'card');
  lab.ok('another card pays it, and Papers opens', await shop.phase(page, 'member') && shop.stripe.charges.length === 2, shop.stripe.charges); await ready(lab, page); if (await page.locator('#ppWin.open').count()) await page.click('#ppWinClose'); lab.ok('their paper is where it was', await page.evaluate(i => worksheets.some(w => w.id === i), mine));
  await page.evaluate(() => PapersPlan.open()); await page.locator('#ppWin .ppCancel').click(); await page.locator('#ppWin .ppGo').click(); await page.locator('#ppWin', { hasText: 'No more payments' }).waitFor(); await lab.shot(page, 'cancelled-paid', { quality: 70 }); shop.stripe.pass(40 * shop.DAY); await page.reload();
  lab.ok('cancelled, the month runs out and nothing more is taken', await shop.phase(page, 'plan') && shop.stripe.charges.length === 2, shop.stripe.charges.length); const end = await words(page.locator('.ppGate')); lab.ok('told their work is kept, and no second free trial', /Your saved papers and mistakes are still here/.test(end) && !/7 days free/.test(end) && end.includes(PRICE), end); await lab.shot(page, 'ended', { quality: 70 });
  await page.locator('.ppPay .ppGo').click(); const t = await words(page.locator('.ppGate')); lab.ok('starting again says it is charged today', t.includes('Today ' + PRICE) && /charged S\$49\.90 today/.test(t), t.slice(0, 300)); lab.ok('the paper still exists', (await lab.db.collection('tutorWorksheets').doc(mine).get()).exists); noErrors(lab, page);
}
theMonthsAfter.limit = 170000;

/* An approved student never meets any of it, and one approved while paying stops paying. */
export async function approvedStudentsPayNothing(lab) {
  const shop = await openShop(lab), kid = await lab.student({ name: 'Ben Goh' }); await shop.approve(kid.uid); const page = await shop.open({ user: kid, size: 'phone' });
  lab.ok('an approved student goes straight in', await shop.phase(page, 'approved') && await ready(lab, page)); lab.ok('no price on the way, and Stripe was never asked', !await page.locator('.ppGate').count() && !shop.stripe.calls.length, shop.stripe.calls.length); lab.ok('no plan line on the home screen', !await page.locator('.ppHome').count());
  await page.click('#paMenuBtn'); await page.locator('#paPlan').click(); await page.locator('#ppWin', { hasText: 'free for Polymath students' }).waitFor(); const w = await words(page.locator('#ppWin')); lab.ok('Plan and billing says it is free', /nothing to pay and no card to add/.test(w) && !/Cancel subscription/.test(w), w); await lab.shot(page, 'student-free', { quality: 70 }); noErrors(lab, page);
  const fam = await lab.student({ name: 'Cai Goh' }), two = await shop.open({ user: fam, size: 'ipad' }); await shop.phase(two, 'plan'); shop.stripe.finish(await toTheCard(lab, two)); await shop.cameBack(two, 'done'); await shop.phase(two, 'member'); await ready(lab, two);
  await shop.approve(fam.uid); const sub = [...shop.stripe.subs.values()][0]; lab.ok('the centre approves a family on a trial: it is set to end at once', sub.cancel_at_period_end === true); await two.reload(); lab.ok('they are in as a student', await shop.phase(two, 'approved') && await ready(lab, two));
  await two.evaluate(() => PapersPlan.open()); await two.locator('#ppWin', { hasText: 'your subscription has been cancelled' }).waitFor(); await lab.shot(two, 'approved-while-paying', { quality: 70 }); shop.stripe.pass(60 * shop.DAY); lab.ok('and nothing is ever charged', !shop.stripe.charges.length); noErrors(lab, two);
}
approvedStudentsPayNothing.limit = 170000;

/* "I am a student", a family waiting for approval, Study Buddy itself, and a server that does not answer. */
export async function nobodyIsSentTheWrongWay(lab) {
  const shop = await openShop(lab), fam = await lab.student({ name: 'Dee Goh' }), page = await shop.open({ user: fam, size: 'phone' }); await shop.phase(page, 'plan'); await page.locator('.ppFree .ppQuiet').click();
  lab.ok('“I am a student” is the enrolment form, as before', await shop.phase(page, 'form'), await page.evaluate(() => PolymathAccess.state.phase)); await lab.shot(page, 'i-am-a-student', { quality: 70 }); await page.locator('[data-action="see-plan"]').click(); lab.ok('and there is a way back to the prices', await shop.phase(page, 'plan')); noErrors(lab, page);
  const wait = await lab.student({ name: 'Eve Goh' }); await lab.db.collection('studentAccess').doc(wait.uid).set({ status: 'pending', parentName: 'P', parentEmail: 'p@example.com', childCount: 1, children: [{ name: 'Eve Goh', level: 'P5', subjects: 'Maths' }] }); const two = await shop.open({ user: wait, size: 'ipad' });
  lab.ok('a family waiting for approval keeps that screen', await shop.phase(two, 'pending') && await two.locator('[data-action="see-plan"]').isVisible()); await lab.shot(two, 'waiting', { quality: 70 });
  const buddy = await shop.open({ user: fam, size: 'laptop', path: '/index.html' }); lab.ok('Study Buddy is as it was: the enrolment form, no prices, no plan', await shop.phase(buddy, 'form') && await buddy.evaluate(() => !window.PapersPlan && !window.POLYMATH_ACCESS_PLAN) && !await buddy.locator('[data-action="see-plan"]').count());
  lab.offlineFns.add('papersPlan'); const kid = await lab.student({ name: 'Flo Goh' }); await shop.approve(kid.uid); const three = await shop.open({ user: kid, size: 'phone' }); lab.ok('the plan’s server is down: an approved student still goes straight in', await shop.phase(three, 'approved') && await ready(lab, three));
  const last = await lab.student({ name: 'Gus Goh' }), four = await shop.open({ user: last, size: 'phone' }); lab.ok('and somebody new gets the enrolment form, as before', await shop.phase(four, 'form')); noErrors(lab, four);
}
nobodyIsSentTheWrongWay.limit = 170000;
