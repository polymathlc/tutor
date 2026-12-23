/* Proofs of what the ten days showed. Two devices on one sign-in, and one iPad for two children. Made-up people only. */
import { P, brain, classPaper, person, day, db, papers, ipad, laptop, seen, btn, wait, game, saved, end, asleep, awake } from '../r7-kit.mjs';
const N = 'Nadia Rahman', I = 'Irfan Rahman', TWO = [{ name: N, level: 'P6', subject: 'math' }, { name: I, level: 'P4', subject: 'math' }];
const usage = async (lab, uid) => { const u = (await lab.db.collection('studentProfiles').doc(uid).get()).data()?.tutorUsage || {}; return { questions: u.questions, correct: u.correct, wrong: u.wrong, awarded: u.awarded, total: u.total }; };
const pageAsks = lab => lab.asked.filter(x => /^mark page/.test(x)).length;

/* His mother has marked the paper on her phone. He has it open on the iPad, which was never put away, and presses ✅ Mark my work. */
export async function markedOnThePhoneThenPressedOnTheIpad(lab) {
  brain(lab, P.frac4); game(lab); await classPaper(lab, P.frac4); const kid = await lab.student({ name: 'Ethan Goh', level: 'P4', subject: 'math' }), page = await ipad(lab, kid), me = person(lab, page, 'A', 'pen'), phone = await ipad(lab, kid, { size: [390, 664] }), mum = person(lab, phone, 'M', 'touch'); await lab.wait(800);
  await me.step('writes', async () => { await me.open(P.frac4); for (const n of [1, 2, 3, 4, 5]) await me.write(P.frac4, n, 46); await saved(lab, page); return me.ink(); });
  await mum.step('mum marks it', async () => { await asleep(phone); await awake(phone); await lab.until(phone, () => worksheets.some(w => /Fractions/.test(w.name)), null, 70000); await mum.open(P.frac4); return mum.mark(); }); await saved(lab, phone); await lab.wait(5000);
  const once = await usage(lab, kid.uid), asks = pageAsks(lab); lab.note('after hers', once, asks, 'the iPad has', await page.evaluate(() => marking.items.length)); lab.ok('(six questions counted once)', once.questions === 6, once);
  await me.pane('marking'); await lab.wait(300); lab.note('his panel', await seen(page, '#pane-marking,#buddyFoot')); await me.hit('#buddyFoot .footRow .btnPrimary'); await lab.wait(4000); await lab.shot(page, 'pressed-on-the-ipad'); lab.note('4 s later', await seen(page, '#pane-marking,#buddyFoot,#markProgText,#toast.show').then(s => s.slice(0, 400)));
  await lab.until(page, () => !marking.running && marking.items.length && !_markFiling, null, 30000); await lab.wait(5000); const twice = await usage(lab, kid.uid);
  lab.ok('the paper is not read and marked a second time', pageAsks(lab) === asks, { before: asks, after: pageAsks(lab) }); lab.ok('the teacher’s totals have its questions once', twice.questions === 6, { once, twice }); end(lab, page, 'A'); end(lab, phone, 'M');
}

/* She presses Mark, goes home and opens the next paper, or hands the iPad over. */
export async function theNextPaperStopsTheMarking(lab) {
  brain(lab, P.ratio6); lab.books = [P.ratio6, P.energy6]; game(lab); await classPaper(lab, P.ratio6); await classPaper(lab, P.energy6); const kid = await lab.student({ name: N, level: 'P6', subject: 'both' }), page = await ipad(lab, kid), me = person(lab, page, 'S', 'pen'); await lab.wait(800);
  await me.step('writes', async () => { await me.open(P.ratio6); for (const n of [1, 2, 3, 4, 5]) await me.write(P.ratio6, n); await saved(lab, page); return me.ink(); });
  await me.step('marks, home', async () => { me.halfway = async () => { await lab.wait(1500); return me.home(); }; return me.mark(); }); lab.note('home says', await seen(page, '#toast.show,#upState'), (await me.shelf()).slice(0, 200)); let said = ''; const poll = setInterval(() => seen(page, '#toast.show').then(s => { if (s && !said.includes(s)) said += ' | ' + s; }).catch(() => {}), 250);
  await me.step('opens the next paper', () => me.open(P.energy6)); await me.write(P.energy6, 1); await lab.wait(9000); clearInterval(poll); await me.step('home', () => me.home()); await lab.wait(800);
  const card = await seen(page, '#wsList .wsCard').then(s => s.split(' ¦ ').find(x => /Ratio/.test(x))); await lab.shot(page, 'half-marked-card'); lab.note('said', said, 'card', card); lab.note('PAPERS', await papers(lab, kid.uid), 'BOOK', await db(lab, kid.uid));
  lab.ok('she is told that the marking was stopped, or its card says so', /mark(ing|ed).*(stop|not|carry|finish|wait)|not.*mark|half/i.test(said + ' ' + card), { said, card }); end(lab, page, 'S');
}

/* The homework was sent twice; she tidies one away, and it is the one he has just written on. */
export async function theOneHeIsWritingOnIsDeleted(lab) {
  brain(lab, P.own4); game(lab); await classPaper(lab, P.frac4); const kid = await lab.student({ name: 'Ethan Goh', level: 'P4', subject: 'math' }), phone = await ipad(lab, kid, { size: [390, 664] }), mum = person(lab, phone, 'M', 'touch'); await lab.wait(800);
  await mum.upload(P.own4, 'Angles homework'); await mum.home(); await mum.upload(P.own4, 'Angles homework'); await mum.home();
  const page = await ipad(lab, kid), me = person(lab, page, 'A', 'pen'); await lab.wait(1200); await me.step('writes', async () => { await me.open(P.own4); await me.write(P.own4, 1); await me.write(P.own4, 2); await saved(lab, page); return me.ink(); }); const id = await page.evaluate(() => currentDocId);
  await mum.step('🗑 on her phone', async () => { const nth = await phone.evaluate(i => worksheets.filter(w => /Angles/.test(w.name)).findIndex(w => w.id === i), id); await mum.hit(phone.locator('#wsList .wsCard', { hasText: 'Angles' }).nth(nth).locator('button', { hasText: 'Delete' })); await lab.wait(2500); return seen(phone, '#delModal'); }); const box = await seen(phone, '#delModal');
  lab.ok('the box says that it has just been written on', /just now|minute|written on|working on it|open on/i.test(box.replace('Everything written, typed and drawn on it', '')), box.slice(0, 200));
  await lab.until(phone, () => !document.getElementById('delYes').disabled); await mum.hit('#delYes'); await lab.wait(2500); await me.step('he goes on', async () => { await me.write(P.own4, 2, 90); await lab.wait(5000); return seen(page, '#toast.show,.modalBack.open,#saveBtn'); });
  await me.step('and then his other paper', async () => { await me.home(); await me.open(P.frac4); await me.write(P.frac4, 1); await saved(lab, page); return seen(page, '#saveBtn'); }); await page.reload(); await lab.signIn(page); await lab.wait(1500); lab.note(await papers(lab, kid.uid)); end(lab, page, 'A'); end(lab, phone, 'M');
}

/* His mother lowers the help on her phone while he has the paper open. */
export async function theHelpLevelFromThePhone(lab) {
  brain(lab, P.own4); game(lab); const kid = await lab.student({ name: 'Ethan Goh', level: 'P4', subject: 'math' }), page = await ipad(lab, kid), me = person(lab, page, 'A', 'pen'); await lab.wait(800); await me.upload(P.own4, 'Angles homework'); await me.write(P.own4, 1); await saved(lab, page);
  const phone = await ipad(lab, kid, { size: [390, 664] }), mum = person(lab, phone, 'M', 'touch'); await lab.wait(1000);
  await mum.step('Help level', async () => { await mum.hit(mum.card('Angles').locator('button', { hasText: 'Help level' })); await lab.wait(700); return seen(phone, '.modalBack.open'); }); const opts = phone.locator('.modalBack.open .gradeOption, .modalBack.open label, .modalBack.open .gradeCard'); lab.note('choices', await opts.count());
  await mum.step('Nudges only', async () => { await mum.hit(phone.locator('.modalBack.open').getByText(/nudge/i).first()); await lab.wait(400); const b = phone.locator('.modalBack.open .btnPrimary:visible'); if (await b.count()) await mum.hit(b.first()); await lab.wait(2000); return [await seen(phone, '#toast.show'), await mum.shelf()]; });
  const lvl = async () => [(await lab.db.collection('tutorWorksheets').where('ownerUid', '==', kid.uid).get()).docs.map(d => d.data().guidance), await page.evaluate(() => wsMeta.guidance)]; lab.note('straight after', await lvl());
  await me.step('he writes on', async () => { await me.write(P.own4, 2); await saved(lab, page); await lab.wait(1500); return lvl(); }); await me.step('hint', () => me.hint(P.own4, 2)); lab.note('his buttons', await seen(page, '.hintCard button')); lab.note('then', await lvl());
  await me.step('the iPad put away and taken up again', async () => { await saved(lab, page); await asleep(page); await lab.wait(3000); await awake(page); await lab.wait(5000); return lvl(); });
  await me.step('still stuck, twice', async () => [await me.stuck(), await me.stuck()]); const [d, p] = await lvl(); lab.note('a rung after the nudge was given', await page.evaluate(() => hints[0].rungs.length), 'open again:'); await me.home(); await me.open(P.own4); lab.note(await lvl());
  await me.home(); await mum.step('she chooses it again; he opens it first', async () => seen(phone, '#wsList .wsCard'));
  lab.ok('what she chose is kept', d[0] !== 'method', d); lab.ok('and it is what he gets', p === d[0], [d, p]); end(lab, page, 'A'); end(lab, phone, 'M');
}

/* The homework done under his sister's name: a way to give it back to him. */
export async function doneUnderTheWrongName(lab) {
  brain(lab, P.own4); game(lab); const kid = await lab.student({ name: N, level: 'P6', subject: 'math', students: TWO }), page = await ipad(lab, kid, { size: [1180, 820] }), me = person(lab, page, 'W', 'pen'); await lab.wait(800);
  await me.step('uploads', () => me.upload(P.own4, 'Angles homework')); await me.step('writes, marks', async () => { await me.write(P.own4, 1); await me.write(P.own4, 2); await saved(lab, page); return me.mark(); });
  lab.note('level, printed level, child', await page.evaluate(() => [wsMeta.level, wsMeta.paperLevel, wsMeta.child])); await me.home();
  await me.step('the paper’s buttons, and its toolbar', async () => { const a = await seen(page, '#wsList .wsCard button'); await me.open(P.own4); await me.tool('#wsMoreBtn').catch(() => {}); return [a, await page.evaluate(() => [...document.querySelectorAll('#wsTop button, #wsMoreMenu button')].map(b => b.title || b.innerText).join(' ; ').slice(0, 1500))]; });
  const all = await page.evaluate(n => [...document.querySelectorAll('button,select,option')].filter(b => (b.textContent + b.title).includes(n)).map(b => b.id || b.textContent), I); lab.ok('there is a way to give the paper to Irfan', all.length > 0, all); lab.note('BOOK', await db(lab, kid.uid)); end(lab, page, 'W');
}

/* A page left open for days: the line about yesterday's prize. */
export async function yesterdaysPrizeLine(lab) {
  brain(lab, P.own4); game(lab); const kid = await lab.student({ name: 'Ethan Goh', level: 'P4', subject: 'math' }), page = await ipad(lab, kid), me = person(lab, page, 'A', 'pen'); await lab.wait(800); await me.upload(P.own4, 'Angles homework'); await me.write(P.own4, 1); await saved(lab, page); await me.mark(); await me.home(); await lab.wait(3000); const a = await seen(page, '#adventureRewardStatus');
  await day(lab, me, 1, 'the next day', false); const b = await seen(page, '#adventureRewardStatus'); lab.ok('(there was a prize)', /XP/.test(a), a); lab.ok('and the next day it is not said again', !b, b); end(lab, page, 'A');
}
for (const f of [markedOnThePhoneThenPressedOnTheIpad, theNextPaperStopsTheMarking, theOneHeIsWritingOnIsDeleted, theHelpLevelFromThePhone]) f.limit = 200000;
