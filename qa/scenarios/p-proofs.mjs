/* Round 8, pupils: each of these fails on v1.114.0 and should pass after the fix. Made-up people. */
import { P, brain, person, db, papers, ipad, seen, game, saved, end, asleep, awake } from '../r7-kit.mjs';
import { H, Z, THREE, be } from '../r8-kit.mjs';
import * as K from '../learn-kit.mjs';
/* pupils-1. She gives the paper to Zaid on her phone. He goes on writing on the iPad and presses Mark: his mistakes are Zaid's. */
export async function givenWhileHeWrites(lab) {
  brain(lab, P.own4); lab.books = [P.own4]; game(lab); lab.ai.paper = { ...lab.ai.paper, level: '' };
  const kid = await lab.student({ name: H, level: 'P6', subject: 'both', students: THREE }), page = await ipad(lab, kid), me = person(lab, page, 'G', 'pen'); await lab.wait(1000);
  await me.upload(P.own4, 'Angles homework'); lab.ai.paper = { ...lab.ai.paper, level: '' }; const no = page.locator('#whoseAsk button:visible', { hasText: 'No' }); if (await no.count()) await me.hit(no); await me.write(P.own4, 1); await saved(lab, page);
  const phone = await ipad(lab, kid, { size: [390, 664] }), mum = person(lab, phone, 'M', 'touch'); await lab.wait(1200); await be(lab, mum, H); await mum.hit(mum.card('Angles').locator('button', { hasText: 'Whose paper' })); await lab.wait(500); await mum.press(/Zaid/, '#whoseModal'); await lab.wait(3000); lab.ok('(the paper is Zaid’s)', /Zaid Yusof\/Angles/.test((await papers(lab, kid.uid)).join()));
  await me.write(P.own4, 2); await me.mark(); await lab.wait(3000); const b = await db(lab, kid.uid); lab.ok('the question he got wrong is in Zaid’s book', b.startsWith('Zaid:'), b); lab.ok('and not in Hana’s', !/Hana:/.test(b), b);
  await me.home(); await be(lab, me, Z); await me.book(); lab.ok('Zaid sees it on the iPad', await page.evaluate(() => myMistakes().length) === 1); await lab.shot(page, 'zaids-book'); end(lab, page, 'iPad'); end(lab, phone, 'Mum');
}
givenWhileHeWrites.limit = 120000;
/* pupils-1, the other way: she chooses his name while the iPad is still marking it. */
export async function givenWhileItIsMarked(lab) {
  brain(lab, P.own4); lab.books = [P.own4]; game(lab); lab.ai.paper = { ...lab.ai.paper, level: '' };
  const kid = await lab.student({ name: H, level: 'P6', subject: 'both', students: THREE }), page = await ipad(lab, kid), me = person(lab, page, 'G', 'pen'); await lab.wait(1000); await me.upload(P.own4, 'Angles homework'); const no = page.locator('#whoseAsk button:visible', { hasText: 'No' }); if (await no.count()) await me.hit(no); await me.write(P.own4, 1); await me.write(P.own4, 2); await saved(lab, page);
  const phone = await ipad(lab, kid, { size: [390, 664] }), mum = person(lab, phone, 'M', 'touch'); await lab.wait(1200); await be(lab, mum, H); await mum.hit(mum.card('Angles').locator('button', { hasText: 'Whose paper' })); await lab.wait(500);
  const m = me.mark(); await lab.wait(2500); await mum.press(/Zaid/, '#whoseModal'); await m; await lab.wait(3500); const b = await db(lab, kid.uid); lab.note(b, await papers(lab, kid.uid)); lab.ok('his mistake is his', b.startsWith('Zaid:'), b); end(lab, page, 'iPad');
}
givenWhileItIsMarked.limit = 120000;
/* pupils-1, twins: nothing but the name differs. */
export async function givenToHerTwin(lab) {
  const A = 'Mira Lee', B = 'Noah Lee'; brain(lab, P.own4); lab.books = [P.own4]; game(lab); lab.ai.paper = { ...lab.ai.paper, level: '' }; const kid = await lab.student({ name: A, level: 'P4', subject: 'math', students: [{ name: A, level: 'P4', subject: 'math' }, { name: B, level: 'P4', subject: 'math' }] }), page = await ipad(lab, kid), me = person(lab, page, 'T', 'pen'); await lab.wait(1000); await me.upload(P.own4, 'Angles homework'); await me.write(P.own4, 1); await saved(lab, page);
  const phone = await ipad(lab, kid, { size: [390, 664] }), mum = person(lab, phone, 'M', 'touch'); await lab.wait(1200); await be(lab, mum, A); await mum.hit(mum.card('Angles').locator('button', { hasText: 'Whose paper' })); await lab.wait(500); await mum.press(/Noah/, '#whoseModal'); await lab.wait(3000); await me.write(P.own4, 2); await me.mark(); await lab.wait(3000); const b = await db(lab, kid.uid); lab.ok('the question he got wrong is Noah’s', b.startsWith('Noah:'), [b, await papers(lab, kid.uid)]); end(lab, page, 'iPad');
}
givenToHerTwin.limit = 120000;
/* pupils-2. She folds the panel of a lesson away and presses ← at once. The lesson ends; the message goes on saying that the tutor hears her. */
async function stillOn(lab, size) {
  const M = K.make('math'); K.brains(lab, M); const kid = await lab.student({ level: 'P5' }); await K.sheet(lab, kid, M); const page = await lab.page({ user: kid, size });
  try {
    await K.openCard(lab, page, M.name); await K.live(lab, page); await K.speak(lab, page, 'How do I start question three'); await K.heardOut(lab, page); await page.click('#buddyClose'); await lab.wait(1200); await page.click('#backBtn'); await lab.until(page, () => view === 'home'); await lab.wait(1000); await lab.shot(page, size + '-still-on');
    const s = await page.evaluate(() => [liveTutor.phase, (t => t.classList.contains('show') ? t.textContent : '')(document.getElementById('toast'))]); lab.ok(size + ': (the lesson is over)', s[0] === 'idle', s); lab.ok(size + ': nothing says that the tutor can still hear her', !/still on|can hear you/.test(s[1]), s);
  } finally { lab.hush(); }
}
export const stillOnPhone = lab => stillOn(lab, 'phone');
export const stillOnIpad = lab => stillOn(lab, 'ipad');
/* pupils-3. Marked, the app closed, and opened again within a minute. */
export async function theRewardsAreBeingChecked(lab) {
  brain(lab, P.frac4); game(lab); lab.ai.times.respFirst = 3500; const kid = await lab.student({ name: 'Ethan Goh', level: 'P4', subject: 'math' }), page = await ipad(lab, kid), me = person(lab, page, 'A', 'pen'); await lab.wait(800);
  await me.upload(P.frac4, 'Fractions'); for (const n of [1, 2, 3, 4]) await me.write(P.frac4, n, 40); await saved(lab, page); await me.mark(); await me.home(); lab.note('home', await seen(page, '#adventureRewardStatus')); await page.reload(); await lab.signIn(page);
  const said = []; for (let i = 0; i < 24; i++) { const s = await page.evaluate(() => { const h = document.getElementById('adventureHome'); return h ? [...h.querySelectorAll('*')].filter(n => !n.children.length && /already being checked/.test(n.textContent) && n.checkVisibility()).map(n => n.textContent.trim()).join() : ''; }); if (s && !said.length) await lab.shot(page, 'yellow-line'); said.push(s ? 1 : 0); await lab.wait(1000); }
  lab.note('each second', said.join('')); lab.ok('no yellow “Try again” line for an answer that is on its way', !said.includes(1), said.join('')); end(lab, page, 'A');
}
theRewardsAreBeingChecked.limit = 120000;
