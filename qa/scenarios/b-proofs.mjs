/* 🎬 “Mr Chung answered your question” stands on the home screen. Can the last paper of the shelf still be opened? Fails today. */
import { K, first, open, reach, errs } from '../r7c-kit.mjs';
import { ready7 } from '../r7-kit.mjs';
import { answered } from '../mixed-help.mjs';
import { go, initOf } from '../r8-kit.mjs';
const look = (release, answers) => async lab => {
  await lab.teacher(); for (const [c, n] of [['END', 'Heat'], ['NONE', 'Drill']]) await ready7(lab, c, n); const T = await open(lab, lab.TEACHER, { size: 'laptop' }); for (const n of ['Heat', 'Drill']) { await reach(lab, T, n); await K.set(lab, T, n); } await T.context().close();
  await Promise.all(['laptop', 'ipad', 'ipadWide', 'phone'].map(async (size, k) => { const kid = await lab.student({ name: 'Caius Tan', level: 'P5' }); for (let i = 0; i < answers; i++) await lab.db.collection('tutorConsults').doc('ans' + size + i + 'aaaaaaaaaaaaaaaa').set({ v: 1, status: 'answered', studentUid: kid.uid, studentName: 'Caius Tan', worksheetName: 'Heat', at: Date.now() - 3600e3, answeredAt: lab.Timestamp.now(), question: { text: 'Why do we divide in question 2?', page: 1, ws: 'w', box: null, at: Date.now() }, reply: { url: 'https://firebasestorage.googleapis.com/x', path: '', mime: 'video/webm', ms: 4000, note: '', at: Date.now() } });
    const P = await lab.page({ user: kid, size, release }); await reach(lab, P, 'Drill'); lab.ok(size + ': the card is there', await lab.until(P, () => document.querySelectorAll('.consultReply').length > 0, null, 20000)); await lab.wait(700);
    // As far down as a finger or a wheel can go.
    await P.evaluate(() => { const h = document.getElementById('homeView'); h.scrollTop = h.scrollHeight; }); await lab.wait(300); await lab.shot(P, 'cover-' + release + '-' + answers + '-' + size);
    const under = await P.evaluate(() => { const bs = [...document.querySelectorAll('#wsList .wsCard button')].filter(b => /Start it|Open|Carry on/.test(b.textContent) && b.checkVisibility()); const last = bs.at(-1), r = last.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2), c = document.querySelector('.consultReplies').getBoundingClientRect(); return { free: hit === last || last.contains(hit), over: hit && (hit.className || hit.tagName), button: [r.top, r.bottom].map(Math.round), card: [c.top, c.bottom, c.left, c.right].map(Math.round), high: innerHeight }; });
    lab.ok(size + ' (' + release + ', ' + answers + '): the last paper can be opened with the card up', under.free, under); errs(lab, P); }));
};
export const theAnswerCardOverTheLastPaper = look('classic', 1), twoAnswersOverTheLastPaper = look('classic', 2), theAnswerCardInTheNewLook = look('published', 1);
