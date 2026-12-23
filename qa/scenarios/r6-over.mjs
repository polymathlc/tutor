/* Going over the marked paper with the tutor: what the tutor is told, in Live and in Ask. */
import * as K from '../r6-kit.mjs';
import { ink } from '../help-marking.mjs';
const open = async (lab, { release, size, subject = 'math', annotations = [] }) => {
  lab.release = release; K.brains(lab, subject); const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }), id = await K.sheet(lab, kid, subject, { body: { annotations, hints: [], chat: [], marking: { items: [] }, key: K.KEY } }), P = await lab.page({ user: kid, size, touch: size !== 'laptop' }); await K.openCard(lab, P, subject === 'math' ? 'Review paper' : 'Water and materials'); return { P, kid, id };
};
const inks = [1, 2, 3].flatMap(p => [1, 2, 3].map(k => ink(p, K.yOf(p * 3 - 3 + k)))).filter((_, i) => i !== 7);
const type = async (lab, P, t) => { const k = lab.chatAsks.length; await K.tab(P, 'chat'); await P.fill('#chatInput', t); await P.keyboard.press('Enter'); await lab.until(P, () => chat.length > 1 && !chat.at(-1).pending && !aiTurnTaken(), null, 15000); return lab.chatAsks[k] || ''; };
export const knows = text => [...String(text).matchAll(/"question":"Q(\d)","page":\d,"result":"([^"]+)"/g)].map(m => m[1] + ' ' + m[2]);
/* She has her marks and sits on the last page: "Which questions did I get wrong?" */
export async function whichOnesDidIGetWrong(lab) {
  for (const [release, size] of [['classic', 'ipad'], ['published', 'laptop']]) {
    const { P } = await open(lab, { release, size, annotations: inks }), tag = release + ' ' + size; await K.lookAt(lab, P, 8); await K.mark(lab, P); await K.marked(lab, P); await lab.wait(500);
    lab.note(tag, 'panel', await P.evaluate(() => document.getElementById('markSummary').innerText.replace(/\s+/g, ' ').slice(0, 90)));
    await K.live(lab, P); const r = await K.speak(lab, P, 'Which questions did I get wrong'), k = knows(r.given?.work); lab.ok(tag + ': Live knows every mark on the paper (Q3, Q5 and Q9 are wrong)', ['3', '5', '9'].every(q => k.includes(q + ' wrong')), k); lab.note('the words that go with them: ' + (/This worksheet has been marked[^[]*/.exec(r.given?.work || '') || [])[0]); await K.heardOut(lab, P);
    const r3 = await K.speak(lab, P, 'Why did I get question three wrong'); lab.ok(tag + ': …and why question 3 is wrong', knows(r3.given?.work).includes('3 wrong'), [knows(r3.given?.work), r3.given?.pages]); await K.heardOut(lab, P); await lab.shot(P, 'which-' + size);
    const c = await type(lab, P, 'Which questions did I get wrong?'); lab.ok(tag + ': Ask knows every mark', ['3', '5', '9'].every(q => knows(c).includes(q + ' wrong')), [knows(c), c.slice(0, 200)]);
    lab.ok('no script errors', !P.errors.length, P.errors); lab.hush(); await P.context().close();
  }
}
/* Mark as I go says "Try again" beside question 2. She asks about it. */
export async function whyIsThatACross(lab) {
  const { P } = await open(lab, { release: 'published', size: 'ipadWide' }); await K.tab(P, 'marking'); await P.click('label[for="cmToggle"]'); await K.lookAt(lab, P, 1); for (const q of [1, 2, 3]) await K.answer(lab, P, q); await K.lookAt(lab, P, 5); await lab.until(P, () => document.querySelectorAll('.cmPin').length >= 3, null, 20000); await lab.wait(500);
  await P.click('#cmReview'); await lab.wait(700); await lab.shot(P, 'cm-note'); await K.lookAt(lab, P, 3); await P.locator('.cmPin[title^="Q3"]').click(); await lab.wait(400); await lab.shot(P, 'cm-note3'); lab.note('what it says beside question 3: ' + await P.evaluate(() => [...document.querySelectorAll('.cmNote')].find(n => !n.hidden)?.innerText.replace(/\s+/g, ' ')));
  await K.live(lab, P); let r = await K.speak(lab, P, 'Why does it say try again for question three'); lab.ok('Live knows of the check beside question 3', /my try at 3|Check your second line|Try again/.test(r.given?.work || ''), (r.given?.work || '').slice(0, 500)); await K.heardOut(lab, P);
  const c = await type(lab, P, 'Why did question 3 get a cross?'); lab.ok('Ask knows of it too', /my try at 3|Check your second line/.test(c), c.slice(0, 500)); lab.ok('no script errors', !P.errors.length, P.errors); lab.hush();
}
/* A hint, then the Ask tab: "I still do not get it". A lesson, then the Ask tab: "what did you mean?" */
export async function theAskTabFollowsOn(lab) {
  for (const [release, size] of [['classic', 'ipad'], ['published', 'laptop']]) {
    const { P } = await open(lab, { release, size }), tag = release + ' ' + size; await K.lookAt(lab, P, 5); await K.tab(P, 'hints'); await P.click('#buddyFoot .btnPrimary'); const b = await P.evaluate(y => { const r = pages[1].svg.getBoundingClientRect(); return { x: r.left + r.width * .35, y: r.top + y * r.height / pages[1].baseH }; }, K.yOf(5, 14)); await P.mouse.click(b.x, b.y); await lab.until(P, () => hints.length && !hints[0].working, null, 15000); await lab.wait(300);
    let c = await type(lab, P, 'I still do not get it'); lab.ok(tag + ': Ask knows the hint she has just read', /What are you asked to find/.test(c), c); if (await P.evaluate(() => mthPad.open)) await P.click('#mthPad .mthClose');
    await K.lookAt(lab, P, 4); await K.live(lab, P); const r = await K.speak(lab, P, 'How do I begin this question'); await K.heardOut(lab, P); c = await type(lab, P, 'what did you mean by the first step'); lab.ok(tag + ': Ask knows what the voice has just said', /first step you would write down/.test(c), c); lab.note('(the voice said: ' + r.out.slice(0, 60) + ')'); await lab.shot(P, 'follow-' + size);
    lab.ok('no script errors', !P.errors.length, P.errors); lab.hush(); await P.context().close();
  }
}
whichOnesDidIGetWrong.limit = theAskTabFollowsOn.limit = whyIsThatACross.limit = 200000;
