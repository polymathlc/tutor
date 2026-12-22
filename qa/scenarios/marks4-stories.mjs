/* Ten papers, their whole life, against a ledger (qa/r4-life.mjs, qa/r4-papers.mjs). `lab.known` leaves out what marks4-faults.mjs already proves. */
import { tell, run } from '../r4-papers.mjs';
export const p4andSec1 = tell(['Ben Ong', 'P4', 'both', ['p4math']], ['Gita Menon', 'S1', 'science', ['s1sci']]);
export const p3andP5 = tell(['Aisha Lim', 'P3', 'science', ['p3sci']], ['Cheryl Goh', 'P5', 'math', ['p5math']]);
export const englishInSafariAndChinese = tell(['Emma Koh', 'P5', 'english', ['p5eng'], { engine: 'webkit' }], ['Fang Wei', 'P6', 'chinese', ['p6chi']]);
export const p6andSec1 = tell(['Danish Rahman', 'P6', 'both', ['p6math']], ['Gopal Nair', 'S1', 'both', ['s1math']]);
export const sciences = tell(['Farid Aziz', 'P6', 'science', ['p6sci']], ['Bella Chua', 'P4', 'science', ['p4sci']]);
export const pictures = run(['Danish Rahman', 'P6', 'both', ['p6math']], ['Emma Koh', 'P5', 'english', ['p5eng'], { engine: 'webkit' }], ['Ben Ong', 'P4', 'both', ['p4math']]);
