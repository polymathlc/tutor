/* Shared by the MARKS scenarios. */
import { marks } from './help-marking.mjs';
export const quiet = (lab, page) => lab.ok('no script errors', !page.errors.length, page.errors);
export const Q = (number, verdict, mk, x = {}) => ({ continuation: false, number, page: 1, type: 'open', question: 'Question ' + number + ' asks something of its own about shape ' + number + '.', options: [], option: '', answer: '24 beads', explanation: 'Because 72 divided by 3 is 24.', studentAnswer: verdict ? 'my answer to ' + number : '', verdict, marks: mk, at: [200 + 100 * (x.y || 0), 600], feedback: verdict ? 'A word about ' + number + '.' : '', tag: '', tagWhy: '', keyed: false, topic: 'Division', lo: '', objective: 'Divide', ...x });
export const R = rows => JSON.stringify({ questions: rows });
export const table = (lab, t) => marks(lab, p => typeof t[p] === 'function' ? t[p]() : typeof t[p] === 'string' ? t[p] : R(t[p] || []));
export const shown = page => page.evaluate(() => marking.items.map(i => [i.number, i.page, i.endPage, i.marked ? i.verdict : 'blank', i.marks]));
export const line = page => page.evaluate(() => ({ score: document.querySelector('.scoreLine')?.innerText, tally: [...document.querySelectorAll('.tallyBox')].map(b => b.innerText.replace(/\s+/g, ' ')).join(' | '), nudge: document.querySelector('#markSummary .buddyNudge')?.innerText }));
export const usage = async (lab, uid) => (await lab.db.collection('studentProfiles').doc(uid).get()).data()?.tutorUsage || {};
