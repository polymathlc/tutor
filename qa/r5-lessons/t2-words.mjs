/* Science on a laptop, English on an iPad sideways, Chinese on an iPad: side by side would mix the voices, so one after another. */
import { sheet, teacherAi, lesson, show } from '../r5-talk-kit.mjs';
async function begin(lab, subject, release, size, o = {}) {
  lab.release = release; const kid = await lab.student({ name: 'Bryan Koh', level: subject === 'science' ? 'P6' : 'P5' }), id = await sheet(lab, kid, subject), page = await lab.page({ user: kid, size, ...o }), L = await lesson(lab, page, subject + '-' + release[0] + '-' + size); L.subject = subject; L.shot = n => lab.shot(page, L.tag + '-' + n);
  await lab.openWs(page, id); await show(lab, page, 1); if (await page.evaluate(() => document.getElementById('buddy').classList.contains('closed'))) await page.click('#buddyFab'); await page.click('.bTab[data-bpane="live"]'); lab.ok(L.tag + ' starts', await L.start()); await L.hello(); return L;
}
const end = async (lab, L) => { await L.dump(); L.on = false; lab.ok(L.tag + ' no script errors', !L.page.errors.length, L.page.errors); await L.page.context().close(); };
export async function scienceLesson(lab) {
  teacherAi(lab); for (const [release, size] of [['classic', 'laptop'], ['published', 'ipadWide']]) {
    const L = await begin(lab, 'science', release, size), { page } = L; await L.shot('1');
    lab.T.quiz = { concept: 'Water changes state.', sentence: 'The puddle gets smaller because water gains heat and [1] into water vapour.', blanks: [{ n: 1, answer: 'evaporates', alt: ['evaporate'], clue: 'It turns into a gas.' }], praise: 'Well done!' };
    await L.turn('why does the puddle get smaller', '[[focus p1 | 1 | became smaller in the afternoon]] The sun was shining on the puddle in the afternoon. What does water gain from the sun, and what does it turn into?'); await lab.until(page, () => kwQuiz.open, null, 7000); await lab.wait(300); await L.shot('2quiz');
    if (await page.locator('#kwQuiz .kwqBlank').isVisible()) { await page.fill('#kwQuiz .kwqBlank', 'melts'); await page.keyboard.press('Enter'); await lab.wait(400); await L.shot('3wrong'); }
    await L.turn('I typed melts why is it wrong', 'Melting is ice turning into water. Here the water is turning into a gas. Which word means that?');
    await L.turn('is it evaporates', 'Yes, that is the word. Now use it to finish your sentence.');  await page.fill('#kwQuiz .kwqBlank', 'evaporates').catch(() => {}); await page.keyboard.press('Enter'); await lab.wait(500); await L.shot('4right');
    await show(lab, page, 2); await lab.wait(1200); await L.shot('5page2');
    lab.T.quiz = { concept: 'Food chains.', sentence: 'With no frogs the grasshoppers have no [1].', blanks: [{ n: 1, answer: 'predators', alt: ['predator'], clue: 'Animals that eat them.' }], praise: 'Good.' };
    await L.turn('the frogs one I dont get it', '[[focus p2 | 4 | if all the frogs died]] Look at the arrow from grasshopper to frog. What do frogs do to grasshoppers? So what changes when there are no frogs?'); await lab.wait(3500); await L.shot('6frogs');
    await L.turn('thank you can I go on to question six', '[[focus p2 | 6 | adding oil to the hinge]] Two parts of the hinge rub against each other. What does oil do to that rubbing?'); await L.shot('7hinge'); await end(lab, L);
  }
}
export async function englishLesson(lab) {
  teacherAi(lab); const L = await begin(lab, 'english', 'classic', 'ipadWide'), { page } = L;
  await L.turn('question 1 is it was or were', '[[focus p1 | 1 | Neither the teacher nor the pupils]] With neither and nor, look at the noun that is nearest to the verb. Is it one person or many?'); await lab.wait(1500); await L.shot('1');
  await show(lab, page, 2); await lab.wait(1200); await L.turn('can you read me the passage', '[[focus p2 | The wind rose over the harbour]] I will help you read it a line at a time. Start with the first sentence. Which word tells you how Mei Ling walked?'); await L.shot('2'); await L.turn('question 5', '[[focus p2 | 5 | looked over her shoulder twice]] People look over a shoulder when they are worried about something behind them. What could Mei Ling be worried about?'); await L.shot('3'); await end(lab, L);
}
export async function chineseLesson(lab) {
  teacherAi(lab); for (const [release, size] of [['classic', 'ipad'], ['published', 'phone']]) {
    const L = await begin(lab, 'chinese', release, size, { touch: true }), { page } = L; lab.T.quiz = { concept: '', sentence: '小明每天早上都[1]去跑步。', blanks: [{ n: 1, answer: '坚持', alt: [], clue: '不停地做下去' }], praise: '很好！' };
    await L.turn('第一题我不会', '[[focus p1 | 第1题 | 小明每天早上都]] [[work p1 300,120 | 坚持 = 一直做下去 | 坚强 = ?]] 先看看句子里的“每天”。小明每天都去跑步，一天也没有停。哪一个词表示一直做下去，不放弃？', { breaks: ['第一题', '我不会'] }); await lab.until(page, () => kwQuiz.open, null, 7000); await lab.wait(500); await L.shot('1');
    await L.turn('第三题怎么做', '[[focus p1 | 第3题 | 昨天晚上下了大雨，小红没有带雨伞，全身都湿透了]] 先读短文的第二句。小红今天早上怎么了？', { breaks: ['第三题', '怎么做'] }); lab.note(L.tag + ' note still up after another question: ' + await page.evaluate(() => !!tutorWork)); await L.shot('2');
    await L.turn('谢谢老师那高兴的反义词呢', '高兴是开心的意思。反义词是意思相反的词。你不开心的时候，会用什么词？', { breaks: ['谢谢老师', '那高兴的', '反义词呢'] }); await L.shot('3'); await end(lab, L);
  }
}
scienceLesson.limit = 260000; englishLesson.limit = 120000; chineseLesson.limit = 200000;
