/* Round 6: three ordinary pupils, two ordinary weeks. Not a scenario file. Made-up people only. */
import { clock, tape, diary, ipad, seen, btn, wait, ready, hand, type, lock, morning, game, saved, end, drag, tapPage } from './days-kit.mjs';
import { picture } from './practice-help.mjs';
export { clock, tape, diary, ipad, seen, btn, wait, ready, hand, type, lock, morning, game, saved, end, drag, tapPage };
/* A question: n number, p page, q words, w what the pupil wrote, a right answer, v verdict, m marks, t topic, o options, k right option, h [nudge, concepts, method, answer], kw keywords. */
const Q = (n, p, q, w, a, v, m, t, x = {}) => ({ n: String(n), p, q, w, a, v, m, t, ...x });
export const P = {
  /* P3 */
  living: { name: 'P3 Science Living Things', subject: 'science', level: 'P3', qs: [
    Q(1, 1, 'Which of these is a living thing?', '(3)', '(1) mushroom', 'wrong', '0/2', 'Living and non-living things', { o: ['mushroom', 'robot', 'cloud', 'toy car'], k: '1', h: ['Which of these can grow by itself?', 'Living things grow, need food and can reproduce.', 'Check each one: does it grow? Does it need food?', '(1) mushroom'], kw: ['grow', 'reproduce'] }),
    Q(2, 1, 'Which animal has scales and lays eggs?', '(2)', '(2) fish', 'correct', '2/2', 'Animals', { o: ['cat', 'fish', 'duck', 'frog'], k: '2' }),
    Q(3, 1, 'A bird has feathers. Give one reason why a bat is not a bird.', 'It can fly', 'It has hair and not feathers.', 'wrong', '0/2', 'Animals', { h: ['Look at what covers the body of a bat.', 'Birds are the only animals with feathers.', 'Say what the bat has and what it does not have.', 'It has hair and not feathers.'], kw: ['feathers', 'hair'] }),
    Q(4, 2, 'Name one part of a plant that takes in water.', 'roots', 'Roots', 'correct', '1/1', 'Plants'),
    Q(5, 2, 'Write down two things that plants need to live.', 'water', 'Water and sunlight', 'partial', '1/2', 'Plants')] },
  magnet: { name: 'P3 Science Magnets', subject: 'science', level: 'P3', qs: [
    Q(1, 1, 'Which object will a magnet attract?', '(1)', '(1) iron nail', 'correct', '2/2', 'Magnets', { o: ['iron nail', 'rubber band', 'copper coin', 'glass bead'], k: '1' }),
    Q(2, 1, 'Where is a bar magnet the strongest?', '(3)', '(2) at its poles', 'wrong', '0/2', 'Magnets', { o: ['in the middle', 'at its poles', 'everywhere', 'nowhere'], k: '2' }),
    Q(3, 1, 'What happens when two north poles are brought near each other?', 'they push away', 'They repel each other.', 'correct', '2/2', 'Magnets', { h: ['Are the two poles the same or different?', 'Like poles repel and unlike poles attract.', 'Say which poles they are, then what happens.', 'They repel each other.'], kw: ['repel', 'like poles'] }),
    Q(4, 2, 'Name two materials that a magnet attracts.', 'iron and copper', 'Iron and steel', 'partial', '1/2', 'Magnets'),
    Q(5, 2, 'Explain how you can find out which end of a magnet is the north pole.', '', 'Hang it up freely. The end that points north is the north pole.', '', '0/2', 'Magnets')] },
  own3: { name: 'Materials homework', subject: 'science', level: 'P3', qs: [
    Q(1, 1, 'Why is a raincoat made of plastic?', 'because it is nice', 'Plastic is waterproof.', 'wrong', '0/2', 'Materials', { h: ['What must a raincoat do for you?', 'A waterproof material does not let water pass through.', 'Name the property, then say why it helps.', 'Plastic is waterproof.'], kw: ['waterproof'] }),
    Q(2, 1, 'Name a material that bends without breaking.', 'rubber', 'Rubber', 'correct', '1/1', 'Materials')] },
  /* P4, the brother */
  area4: { name: 'P4 Maths Area and Perimeter', subject: 'math', level: 'P4', qs: [
    Q(1, 1, 'What is the area of a square of side 6 cm?', '24', '36 cm²', 'wrong', '0/2', 'Area', { h: ['What does area measure?', 'The area of a square is its side times its side.', 'Multiply the side by itself.', '6 × 6 = 36 cm²'] }),
    Q(2, 1, 'A rectangle is 9 cm long and 4 cm wide. Find its perimeter.', '26 cm', '26 cm', 'correct', '2/2', 'Perimeter'),
    Q(3, 2, 'Which fraction is the same as 1/2?', '(2)', '(2) 4/8', 'correct', '1/1', 'Fractions', { o: ['3/8', '4/8', '5/8', '6/8'], k: '2' }),
    Q(4, 2, 'Round 3478 to the nearest hundred.', '3400', '3500', 'wrong', '0/1', 'Whole Numbers')] },
  sci4: { name: 'P4 Science Heat', subject: 'science', level: 'P4', qs: [
    Q(1, 1, 'Why does a metal spoon in hot soup feel hot?', 'soup is hot', 'Heat travels from the soup to the spoon.', 'partial', '1/2', 'Heat'),
    Q(2, 1, 'What instrument measures temperature?', 'thermometer', 'Thermometer', 'correct', '1/1', 'Heat')] },
  /* P6 */
  ratio6: { name: 'P6 Maths Ratio Revision', subject: 'math', level: 'P6', qs: [
    Q(1, 1, 'The ratio of boys to girls is 3 : 5. There are 24 boys. How many girls are there?', '40', '40 girls', 'correct', '2/2', 'Ratio'),
    Q(2, 1, 'Ali and Ben share $84 in the ratio 5 : 2. How much more does Ali get than Ben?', '$60', '$36', 'wrong', '0/3', 'Ratio', { h: ['Whose share is bigger, and by how many units?', 'The shares are 5 units and 2 units, so the difference is 3 units.', 'Find one unit from the total, then three units.', '84 ÷ 7 = 12, and 12 × 3 = $36'], kw: ['units', 'difference'] }),
    Q(3, 1, 'Express 45 : 60 in its simplest form.', '9 : 12', '3 : 4', 'partial', '1/2', 'Ratio'),
    Q(4, 2, 'A tank is 40% full. It has 18 litres of water. How much can it hold?', '45 litres', '45 litres', 'correct', '3/3', 'Percentage'),
    Q(5, 2, 'A shirt cost $50. It was sold at a 20% discount. What was the selling price?', '$30', '$40', 'wrong', '0/2', 'Percentage'),
    Q(6, 2, 'Mei had twice as many cards as Tim. After she gave him 15 they had the same. How many had Mei at first?', '', '60 cards', '', '0/4', 'Ratio')] },
  energy6: { name: 'P6 Science Energy', subject: 'science', level: 'P6', qs: [
    Q(1, 1, 'What energy does a stretched rubber band have?', 'kinetic energy', 'Elastic potential energy', 'wrong', '0/1', 'Energy', { h: ['Is the band moving or being held?', 'A thing that is stretched stores energy.', 'Name the stored energy of something stretched.', 'Elastic potential energy'], kw: ['elastic', 'potential'] }),
    Q(2, 1, 'State the main energy change in a torch.', 'electrical to light', 'Electrical energy to light and heat energy', 'partial', '1/2', 'Energy'),
    Q(3, 2, 'Why does a ball roll further on ice than on carpet?', 'Less friction on ice', 'There is less friction between the ball and the ice.', 'correct', '2/2', 'Forces')] },
  own6: { name: 'Percentage practice', subject: 'math', level: 'P6', qs: [
    Q(1, 1, 'Find 15% of 240.', '36', '36', 'correct', '1/1', 'Percentage'),
    Q(2, 1, 'A bag of rice cost $25 last year and $30 this year. Find the percentage increase.', '5%', '20%', 'wrong', '0/2', 'Percentage'),
    Q(3, 1, 'Sam saved $72. This was 60% of his money. How much had he?', '$120', '$120', 'correct', '2/2', 'Percentage')] },
  /* Sec 1 */
  alg1: { name: 'Sec 1 Maths Algebra 1', subject: 'math', level: 'S1', qs: [
    Q(1, 1, 'Simplify 3a + 5b − a + 2b.', '2a + 7b', '2a + 7b', 'correct', '2/2', 'Algebraic expressions'),
    Q(2, 1, 'Expand 4(2x − 3).', '8x - 3', '8x − 12', 'wrong', '0/2', 'Algebraic expressions', { h: ['What does the 4 in front of the bracket do?', 'Every term in the bracket is multiplied by 4.', 'Multiply 2x by 4, then −3 by 4.', '8x − 12'], kw: ['term', 'bracket'] }),
    Q(3, 1, 'Solve 5x − 7 = 18.', 'x = 5', 'x = 5', 'correct', '2/2', 'Linear equations'),
    Q(4, 2, 'Find the value of 2p² when p = −3.', '-18', '18', 'wrong', '0/2', 'Algebraic expressions'),
    Q(5, 2, 'Factorise 6xy + 9x.', '3(2xy + 3x)', '3x(2y + 3)', 'partial', '1/2', 'Algebraic expressions'),
    Q(6, 2, 'Solve x/4 = 9.', 'x = 36', 'x = 36', 'correct', '2/2', 'Linear equations')] },
  sci1: { name: 'Sec 1 Science Density', subject: 'science', level: 'S1', qs: [
    Q(1, 1, 'A block has a mass of 60 g and a volume of 20 cm³. Find its density.', '3', '3 g/cm³', 'partial', '1/2', 'Density'),
    Q(2, 1, 'Will the block float in water? Explain.', 'No, it is heavier', 'No. Its density is greater than the density of water.', 'wrong', '0/2', 'Density', { h: ['What do you compare to know if it floats?', 'An object sinks when its density is greater than that of the liquid.', 'Compare the two densities, then say what happens.', 'No. Its density is greater than the density of water.'], kw: ['density', 'greater'] })] },
  own1: { name: 'Integers corrections', subject: 'math', level: 'S1', qs: [
    Q(1, 1, 'Evaluate −8 + 3 × (−2).', '10', '−14', 'wrong', '0/2', 'Integers'),
    Q(2, 1, 'Arrange −3, 2, −5 and 0 from the smallest.', '−5, −3, 0, 2', '−5, −3, 0, 2', 'correct', '1/1', 'Integers')] } };
/* P4 for the child alone; P5 for the twins. */
P.frac4 = { name: 'P4 Maths Fractions', subject: 'math', level: 'P4', qs: [
  Q(1, 1, 'What is 1/4 of 36?', '9', '9', 'correct', '2/2', 'Fractions'),
  Q(2, 1, 'Mei ate 3/8 of a pizza. What fraction of the pizza was left?', '3/8', '5/8', 'wrong', '0/2', 'Fractions', { h: ['What is one whole pizza, in eighths?', 'One whole is 8 eighths.', 'Take away the part she ate from the whole.', '8/8 - 3/8 = 5/8'], kw: ['one whole', 'eighths'] }),
  Q(3, 1, 'Which fraction is the largest?', '(4)', '(1) 2/3', 'wrong', '0/1', 'Fractions', { o: ['2/3', '1/3', '1/2', '1/6'], k: '1' }),
  Q(4, 2, 'Write 2 3/5 as an improper fraction.', '13/5', '13/5', 'correct', '2/2', 'Fractions'),
  Q(5, 2, 'A ribbon is 24 cm long. Siti used 5/6 of it. How many centimetres were left?', '20', '4 cm', 'partial', '1/3', 'Fractions'),
  Q(6, 2, 'Add 1/2 and 3/10.', '', '4/5', '', '0/2', 'Fractions')] };
P.own4 = { name: 'Angles homework', subject: 'math', level: 'P4', qs: [
  Q(1, 1, 'How many degrees are there in a right angle?', '90', '90 degrees', 'correct', '1/1', 'Angles'),
  Q(2, 1, 'Two angles make a straight line. One is 65 degrees. Find the other.', '25', '115 degrees', 'wrong', '0/2', 'Angles', { h: ['How big is a straight line, in degrees?', 'Angles on a straight line add up to 180 degrees.', 'Take the angle you know away from 180.', '180 - 65 = 115 degrees'], kw: ['straight line', '180'] })] };
P.plants4 = { name: 'P4 Science Plants', subject: 'science', level: 'P4', qs: [
  Q(1, 1, 'Which part of the plant makes food?', '(2)', '(2) leaf', 'correct', '2/2', 'Plants', { o: ['root', 'leaf', 'stem', 'flower'], k: '2' }),
  Q(2, 1, 'What does the stem do for the plant?', 'it is green', 'It holds the plant up and carries water.', 'wrong', '0/2', 'Plants', { h: ['What moves up inside the stem?', 'The stem carries water and food and holds the plant up.', 'Say two jobs of the stem.', 'It holds the plant up and carries water.'], kw: ['carries', 'water'] }),
  Q(3, 2, 'Why do plants need sunlight?', 'to make food', 'To make food', 'correct', '1/1', 'Plants')] };
P.whole5 = { name: 'P5 Maths Whole Numbers', subject: 'math', level: 'P5', qs: [
  Q(1, 1, '3 equal groups contain 72 beads. How many beads are in each group?', '24', '24 beads', 'correct', '2/2', 'Whole Numbers'),
  Q(2, 1, 'Mei has 4 times as many stickers as Ali. They have 95 altogether. How many has Mei?', '23.75', '76 stickers', 'wrong', '0/3', 'Whole Numbers'),
  Q(3, 2, 'Find the value of 48 - 6 x 5 + 2.', '212', '20', 'wrong', '0/2', 'Whole Numbers')] };
for (const p of Object.values(P)) p.label = (p.level === 'S1' ? 'Sec 1' : p.level) + ' ' + (p.subject === 'math' ? 'Mathematics' : 'Science');
const ALL = Object.values(P).flatMap(p => p.qs), find = t => ALL.find(q => t.includes(q.q));
export const pagesOf = p => Math.max(...p.qs.map(q => q.p));
export const pdfOf = (lab, p, key) => lab.pdf([...Array.from({ length: pagesOf(p) }, (_, i) => `<h2>${p.name}${i ? ' &nbsp; page ' + (i + 1) : ''}</h2>${i ? '' : '<p>Name: ______________ &nbsp; Class: ________</p>'}` + p.qs.filter(q => q.p === i + 1).map(q => `<p style="margin:16px 0 0"><b>${q.n})</b> ${q.q} <span style="float:right">(${q.m.split('/')[1]})</span></p>${q.o ? '<p style="margin:8px 0 0 24px">' + q.o.map((o, k) => `(${k + 1}) ${o}`).join(' &nbsp; &nbsp; ') + ' &nbsp; ( &nbsp; &nbsp; )</p>' : ''}<div style="height:${q.o ? 90 : 170}px"></div>`).join('')), ...(key ? ['<h2>Answer Key</h2>' + p.qs.map(q => `<p>${q.n}) ${q.a}</p>`).join('')] : [])]);
const words = b => { const u = b.messages.find(m => m.role === 'user')?.content; return typeof u === 'string' ? u : (u || []).map(x => x.text || '').join('\n'); };
/* An AI at its ordinary speed: a hint 3 s, a page marked in 6 s. lab.cur the paper in hand, lab.fixed 'paper|number' put right, lab.blank(q) not done yet, lab.hintQ the question tapped. */
export function brain(lab, paper) {
  Object.assign(lab.ai.times, { chatFirst: 400, chatToken: 12, respFirst: 2000, respToken: 15, gemini: 2500, decide: 300 }); lab.fnDelay = 120; lab.fixed = new Set(); lab.asked = []; lab.cur = paper; lab.blank = null; lab.askReply = 'Look at what the question gives you first. What could you write down from it?';
  const real = lab.ai.chat;
  lab.ai.chat = async (b, e) => { const s = String(b.messages[0].content), t = words(b), p = Number(/picture is page (\d+)/.exec(t)?.[1] || 0), all = JSON.stringify(b.messages); lab.asked.push(p ? 'mark page ' + p : s.slice(0, 70).replace(/\s+/g, ' ')); lab.lastAsk = all;
    if (p) { await lab.wait(5200); const c = lab.books?.find(x => t.includes('It is a ' + x.label + ' worksheet')) || lab.cur, mine = c.qs.filter(q => q.p === p); return JSON.stringify({ questions: mine.map((q, i) => { const ok = lab.fixed.has(c.name + '|' + q.n), v = ok ? 'correct' : lab.blank?.(q) ? '' : q.v, of = q.m.split('/')[1]; return { continuation: false, number: q.n, page: 1, type: q.o ? 'mcq' : 'open', question: q.q, options: (q.o || []).map((text, k) => ({ label: String(k + 1), text })), option: q.k || '', answer: q.a, explanation: 'Work it out one step at a time. The answer is ' + q.a.replace(/\.$/, '') + '.', studentAnswer: ok ? q.a : v ? q.w : '', verdict: v, marks: ok ? of + '/' + of : v ? q.m : '0/' + of, at: [Math.min(900, 180 + i * 260), 420], feedback: v === 'correct' ? 'Well done, every step is clear.' : v === 'wrong' ? 'Read the question once more. What is it asking you to find?' : v === 'partial' ? 'You are close. Say a little more.' : '', tag: '', tagWhy: '', keyed: false, topic: q.t, lo: '', objective: 'Solve it' }; }) }); }
    if (s.includes('who is stuck on ONE')) { await lab.wait(2500); const q = lab.hintQ || lab.cur.qs[0], h = q.h || ['What do you know already?', 'Think about the main idea.', 'Take it one step at a time.', q.a]; return JSON.stringify({ question: q.q, number: q.n, rungs: ['nudge', 'concepts', 'method', 'answer'].map((key, i) => ({ key, text: h[i], keywords: key === 'concepts' ? q.kw || [] : [] })), point: [], work: null }); }
    if (s.includes('You write practice questions') || /"correctOption"/.test(t)) { await lab.wait(2500); return JSON.stringify({ question: 'A new question on the same idea: what is 7 × 8?', options: [], correctOption: -1, answer: '56', working: ['7 × 8 = 56'], method: 'Multiplication' }); }
    if (s.includes('Draw the BAR MODEL')) { await lab.wait(2500); return JSON.stringify({ why: 'Five equal units for Ali and two for Ben.', bars: [{ label: 'Ali', segments: [{ text: '', units: 5 }] }, { label: 'Ben', segments: [{ text: '', units: 2 }] }], total: '84', note: 'Find one unit first.' }); }
    if (s.includes('typed ONE line of their own working')) { await lab.wait(1800); return JSON.stringify({ verdict: 'right', note: 'Yes, that is one unit.', next: 'What do you need to find now?', done: false }); }
    if (s.includes('marking one question a student has come back to')) { await lab.wait(2500); const q = find(t), now = /What they have written NOW: ([\s\S]*)$/.exec(t)?.[1] || ''; const ok = !!q && now.toLowerCase().includes(q.a.split(' ')[0].toLowerCase()); return JSON.stringify({ verdict: ok ? 'correct' : 'wrong', feedback: ok ? 'Yes. That is right.' : 'Not yet. Look at the first step again.' }); }
    if (!b.response_format && s.startsWith('You are Chung GPT')) { await lab.wait(2200); return lab.askReply; }
    await lab.wait(1500); return real(b, e); };
  lab.ai.responses = (r => async b => { if (b.text?.format?.name === 'practice_verification') { const c = JSON.parse(b.input[0].content[0].text), q = find(c.question); return JSON.stringify({ relevant: true, correct: !!q && c.studentAnswer.toLowerCase().includes(q.a.split(' ')[0].toLowerCase()), confident: true }); } return r(b); })(lab.ai.responses);
  lab.ai.paper = { subject: paper.subject, level: paper.level, title: paper.name, school: '', exam: false, topic: paper.qs[0].t, keyPages: [] };
}
/* The teacher puts a paper on the class's shelf, with its answers. */
let nth = 0;
export async function classPaper(lab, p, more = {}) {
  const id = 'set' + (++nth), path = 'tutor-worksheets/' + id + '.pdf', n = pagesOf(p) + 1;
  await lab.bucket.file(path).save(await pdfOf(lab, p, true), { contentType: 'application/pdf', metadata: { metadata: { firebaseStorageDownloadTokens: 'tok' } } });
  await lab.db.collection('tutorAssignments').doc(id).set({ name: p.name, level: p.level, subject: p.subject, active: true, setBy: 'Mr Chung', storagePath: path, keyPages: [n], keyRows: p.qs.map(q => ({ number: q.n, answer: q.a, working: '', marks: q.m.split('/')[1] })), keyPath: '', keyScanVersion: 2, guidance: 'method', pageCount: n, createdAt: lab.Timestamp.fromMillis(Date.now() + (lab.shift || 0)), ...more }); return id;
}
/* A pupil and how they touch things. kind: touch, pen or mouse. */
export function person(lab, page, tag, kind) {
  const d = diary(lab, page, tag), touch = kind !== 'mouse', ink = kind === 'mouse' ? 'mouse' : kind;
  const me = { page, d, kind, step: d.step };
  me.hit = async sel => { const l = typeof sel === 'string' ? page.locator(sel).first() : sel; await l.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {}); return touch ? l.tap({ timeout: 6000 }) : l.click({ timeout: 6000 }); };
  me.press = (w, root = '') => me.hit(btn(page, w, root));
  me.header = async sel => { if (!await page.locator(sel).isVisible()) { await me.hit('#moreBtn'); await lab.wait(300); } await me.hit(sel); };
  me.tool = async sel => { if (!await page.locator(sel).isVisible()) { await me.hit('#wsMoreBtn'); await lab.wait(250); } await me.hit(sel); };
  me.pane = async p => { if (await page.evaluate(() => document.getElementById('buddy').classList.contains('closed'))) await me.hit('#buddyFab'); await me.hit('.bTab[data-bpane="' + p + '"]'); await lab.wait(250); };
  me.fold = async () => { if (!await page.evaluate(() => document.getElementById('buddy').classList.contains('closed'))) await me.hit('#buddyClose'); };
  me.card = n => page.locator('#wsList .wsCard', { has: page.locator('h3', { hasText: n }) }).first();
  me.open = async p => { lab.cur = p; const c = me.card(p.name); await c.scrollIntoViewIfNeeded(); const b = c.locator('.wsCardFoot button').first(), w = await b.innerText(); await me.hit(b); const t = await ready(lab, page); await lab.wait(1200); return { w, t, page: await page.evaluate(() => typeof lessonView === 'function' ? lessonView().page : 0), title: await seen(page, '#wsTitle') }; };
  /* Where question n is printed, in points of its page. */
  me.at = (p, n) => { const q = p.qs.find(x => x.n === String(n)); return page.evaluate(async ([i, k]) => { const tc = await pages[i - 1].page.getTextContent(), it = tc.items.find(x => x.str.trim().startsWith(k + ')')); return { n: i, x: it.transform[4], y: pages[i - 1].baseH - it.transform[5] }; }, [q.p, q.n]); };
  me.write = async (p, n, dy = 50) => { const a = await me.at(p, n); return ink === 'mouse' ? lab.write(page, a.n, [[80, a.y + dy], [110, a.y + dy - 12], [140, a.y + dy + 2], [190, a.y + dy]]) : hand(page, a.n, 80, a.y + dy, ink); };
  me.typeIn = async (p, n, text, dy = 40) => { const a = await me.at(p, n); await me.tool('.toolBtn[data-tool="text"]'); if (touch) await tapPage(page, a.n, 90, a.y + dy); else await me.click(a.n, 90, a.y + dy); await lab.wait(250); await page.keyboard.type(text, { delay: 40 }); await lab.wait(250); return page.evaluate(() => [editingId, annotations.filter(a => a.type === 'text').map(a => a.text)]); };
  me.click = async (n, x, y) => { await page.evaluate(([i, yy]) => { const a = document.getElementById('viewerArea'), v = a.getBoundingClientRect(), r = pages[i - 1].svg.getBoundingClientRect(); a.scrollTop += r.top + yy * r.height / pages[i - 1].baseH - v.top - v.height / 3; }, [n, y]); await lab.wait(120); const c = await page.evaluate(([i, a, b]) => { const r = pages[i - 1].svg.getBoundingClientRect(), k = r.width / pages[i - 1].baseW; return [r.left + a * k, r.top + b * k]; }, [n, x, y]); await page.mouse.click(...c); };
  me.ink = () => page.evaluate(() => annotations.length);
  me.hint = async (p, n) => { lab.hintQ = p.qs.find(q => q.n === String(n)); const a = await me.at(p, n), had = await page.evaluate(() => hints.length); await me.pane('hints'); await me.hit('#buddyFoot .btnPrimary'); await lab.wait(300); if (touch) await tapPage(page, a.n, a.x + 60, a.y - 4); else await me.click(a.n, a.x + 60, a.y - 4); const t = await wait(lab, page, k => hints.length > k && !hints.some(h => h.working), had); await lab.wait(1200); return { t, cards: await seen(page, '.hintCard') }; };
  me.stuck = async () => { await page.locator('.rungNext:visible').last().scrollIntoViewIfNeeded(); await me.hit(page.locator('.rungNext:visible').last()); await lab.wait(1500); return { c: (await seen(page, '.hintCard')).slice(-500), quiz: await seen(page, '#kwQuiz,#mthPad') }; };
  me.ask = async q => { await me.pane('chat'); await page.fill('#chatInput', q); await me.hit('#buddyFoot button[title="Send"]'); const t = Date.now(); await lab.wait(300); await lab.until(page, () => !aiBusy, null, 20000); await lab.wait(500); return { t: Date.now() - t, chat: (await seen(page, '#chatThread')).slice(-500) }; };
  me.mark = async (choice, p) => { if (p) lab.cur = p; await me.pane('marking'); await me.hit('#buddyFoot .footRow .btnPrimary'); await lab.wait(400); let asked = ''; if (await page.locator('.markChoiceBtn').first().isVisible()) { asked = await seen(page, '#buddyFoot'); await me.hit(page.locator('.markChoiceBtn', { hasText: choice || /./ }).first()); } await lab.until(page, () => marking.running, null, 6000); if (me.halfway) { const f = me.halfway; me.halfway = null; return f(); } const t = await wait(lab, page, () => !marking.running && marking.items.length && !(typeof _markFiling === 'number' ? _markFiling === wsEpoch : _markFiling), null, 60000); await lab.wait(1500); return { asked, t, sum: await seen(page, '#markSummary') }; };
  me.home = async () => { const v = await page.evaluate(() => view); await me.hit(v === 'ws' ? '#backBtn' : v === 'mistake' ? '#mistBackBtn' : v === 'board' ? '#wbBackBtn' : '#brandHome'); const t = await wait(lab, page, () => view === 'home'); await lab.wait(1000); return t; };
  me.shelf = () => seen(page, '#wsList .wsCard');
  /* An own paper, from the iPad's files. */
  me.upload = async (p, name) => { lab.cur = p; lab.ai.paper = { subject: p.subject, level: p.level, title: p.name, school: '', exam: false, topic: p.qs[0].t, keyPages: [] }; await me.press('Upload a worksheet', '#homeView'); await lab.wait(500); if (name) await page.fill('#upName', name); const [c] = await Promise.all([page.waitForEvent('filechooser', { timeout: 6000 }), me.hit('#upGo')]); await c.setFiles([{ name: 'scan0001.pdf', mimeType: 'application/pdf', buffer: await pdfOf(lab, p, false) }]); const t = await ready(lab, page); await lab.wait(2500); return { t, title: await seen(page, '#wsTitle') }; };
  /* Practise until the end: right answers, except those `slips(q, i)` picks. */
  me.practise = async (slips = () => false, most = 12, stop = 99) => { const log = []; for (let i = 0; i < most; i++) { const q = await page.evaluate(() => typeof prac !== 'undefined' && prac && prac.ids[prac.i] && (m => m && { q: m.question, mcq: pracIsMcq(m) })(pracCurrent())).catch(() => null); if (!q) break; if (i === stop) { await me.hit('#pracX'); await lab.wait(600); log.push('stopped: ' + (await seen(page, '#pracBody')).slice(0, 200)); if (await btn(page, 'Done', '#pracFoot').isVisible()) await me.press('Done', '#pracFoot'); break; } const x = find(q.q), bad = slips(x, i);
      if (q.mcq) { await me.hit(page.locator('#pracBody .cmq-opt').nth(bad ? (Number(x.k) % 4) : Number(x.k) - 1)); await lab.wait(150); await me.hit(page.locator('#pracBody .cmq-btn-check')); } else { const ta = page.locator('#pracAnswer'); await ta.scrollIntoViewIfNeeded(); await ta.fill(bad ? 'I am not sure' : x.a); await me.press('Check my answer', '#pracFoot'); }
      const t = await wait(lab, page, () => prac && prac.revealed, null, 20000); await lab.wait(500); if (i === 0) await lab.shot(page, d.tag + 'prac'); log.push((x ? x.t.slice(0, 9) + ' Q' + x.n : '?') + (bad ? ' (slip)' : '') + ' → ' + await page.evaluate(() => (prac.result || {}).verdict) + ' ' + t); const nx = page.locator('#pracFoot .btnPrimary:visible').first(), w = await nx.innerText(); await me.hit(nx); await lab.wait(500); if (/Finish/.test(w)) { log.push(await seen(page, '#pracBody')); await lab.shot(page, d.tag + 'prac-end'); await me.press('Done', '#pracFoot'); break; } } await lab.wait(600); return log; };
  me.book = async () => { await me.header('#mistakesBtn'); await lab.until(page, () => view === 'mistake' && mistakesKnown()); await lab.wait(1500); return seen(page, '#lotHost,#mistFilters,#mistTools'); };
  d.tag = tag; return me;
}
export const db = async (lab, uid) => (await lab.db.collection('users').doc(uid).collection('mistakes').get()).docs.map(x => x.data()).map(x => (x.child ? x.child.split(' ')[0] + ':' : '') + x.docName.replace(/^P\d |^Sec 1 /, '').slice(0, 14) + ' Q' + x.number + (x.removed ? ' removed' : x.cleared ? ' sorted' : ' open')).sort().join(', ');
export const papers = async (lab, uid) => (await lab.db.collection('tutorWorksheets').where('ownerUid', '==', uid).get()).docs.map(x => x.data()).map(x => (x.child || '') + '/' + x.name + '/' + x.level + '/' + JSON.stringify(x.score || null));
/* A finger-drawn stroke on whatever is at a place of the screen (a whiteboard, a practice picture). */
export const stroke = (page, sel, pts, kind = 'pen') => page.evaluate(async ([s, ps, k]) => { const el = document.querySelector(s); if (!el) return 'nothing there'; const b = el.getBoundingClientRect(), xy = ([x, y]) => [b.left + x * b.width, b.top + y * b.height], t = document.elementFromPoint(...xy(ps[0])) || el; const f = (n, [x, y]) => t.dispatchEvent(new PointerEvent(n, { pointerId: 77, pointerType: k, isPrimary: true, bubbles: true, cancelable: true, composed: true, button: n === 'pointermove' ? -1 : 0, buttons: n === 'pointerup' ? 0 : 1, pressure: .5, width: k === 'touch' ? 22 : 1, height: k === 'touch' ? 22 : 1, clientX: x, clientY: y })); f('pointerdown', xy(ps[0])); for (let i = 1; i < ps.length; i++) for (let j = 1; j <= 6; j++) { const a = xy(ps[i - 1]), c = xy(ps[i]); f('pointermove', [a[0] + (c[0] - a[0]) * j / 6, a[1] + (c[1] - a[1]) * j / 6]); await new Promise(r => setTimeout(r, 8)); } f('pointerup', xy(ps.at(-1))); return t.className.baseVal ?? t.className; }, [sel, pts, kind]);
/* What a printer would be given: the page's own print is caught, and a picture taken of what it had ready. */
export const printed = async (lab, page, go, name) => { await page.evaluate(() => { window.__prints = 0; window.print = () => { window.__prints++; }; }); await go(); const t = await wait(lab, page, () => window.__prints > 0, null, 15000); await page.emulateMedia({ media: 'print' }); await lab.shot(page, name, { full: true, quality: 40 }); const w = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 900)); await page.emulateMedia({ media: null }); await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await lab.wait(400); return { t, w }; };
export const day = async (lab, me, n, name, reload) => { const p = me.page; await lab.until(p, () => typeof dirty === 'undefined' || !dirty, null, 8000); await me.step('=== ' + name, async () => { const t = Date.now(); await morning(lab, p, n, reload); const ms = Date.now() - t; await lab.wait(2500); return { ms, v: await p.evaluate(() => view), s: (await seen(p, '#adventureHome')).slice(0, 420) }; }, !!reload); };
export const league = async (lab, me) => { await me.header('#adventureNav'); await lab.wait(1200); const s = (await seen(me.page, '.adv-dialog,[class*=adv-][role=dialog],dialog[open]')).slice(0, 700); return s; };
export const shut = async me => { await me.hit(me.page.locator('.adv-close:visible')); };

/* A laptop, or any other Chromium device, with the same clock, tape and wifi as the iPad. */
export async function laptop(lab, user, { size = [1366, 650], touch = false } = {}) {
  const page = await lab.page({ user, size, touch, init: clock + tape }); page.setDefaultTimeout(7000); page.asked = []; page.on('dialog', d => { page.asked.push(d.type() + ': ' + d.message()); d.accept().catch(() => {}); });
  page.wifi = true; await page.route(/127\.0\.0\.1:(8080|9199)\//, async r => { if (!page.wifi) return r.abort('connectionfailed').catch(() => {}); await lab.wait(90); return r.fallback().catch(() => {}); }); return page;
}
/* The whole house loses its internet, functions too, for a while. */
export const outage = async (lab, pages, ms) => { pages.forEach(p => { p.wifi = false; }); lab.offlineFns.add('*'); await lab.wait(ms); pages.forEach(p => { p.wifi = true; }); lab.offlineFns.delete('*'); for (const p of pages) await p.evaluate(() => window.dispatchEvent(new Event('online'))); };
export const asleep = async page => { await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); page.wifi = false; };
export const awake = async page => { page.wifi = true; await page.evaluate(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); }); };
