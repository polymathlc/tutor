/* Round 7, learning with it: every export here fails on v1.113.0 and should pass after the fix. */
import * as M from '../learn-more.mjs';
const lim = (f, ms = 90000) => { f.limit = ms; return f; };
export const boxUnderTheHand = lim(lab => M.boxUnderTheHand(lab, 'science', 'ipadWide'));                                // learn-1
export const boxUnderTheHandUpright = lim(lab => M.boxUnderTheHand(lab, 'english', 'ipad', 'published'));                // learn-1
export const liveBoxUnderTheHand = lim(lab => M.liveBoxUnderTheHand(lab, 'science', { size: 'ipadWide' }));              // learn-1
export const partB = lim(lab => M.partB(lab, { size: 'ipad' }));                                                        // learn-2
export const theBulbLeftInHerHand = lim(lab => M.theBulbLeftInHerHand(lab, { size: 'ipadWide' }));                      // learn-3
export const theBulbOnAPhone = lim(lab => M.theBulbLeftInHerHand(lab, { size: 'phone' }));                              // learn-3
export const theBoxStays = lim(lab => M.theBoxStays(lab, 'science', { size: 'ipadWide' }));                             // learn-4
export const whatAHintLeaves = lim(lab => M.whatAHintLeaves(lab, { size: 'ipad' }));                                    // learn-4
export const theCrossUnderTheNote = lim(lab => M.theCrossUnderTheNote(lab, 'math', { size: 'ipad' }));                  // learn-5
export const theCrossOnAPhone = lim(lab => M.theCrossUnderTheNote(lab, 'science', { size: 'phone' }));                  // learn-5
