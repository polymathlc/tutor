import { story } from '../story-help.mjs';
/* What lies on what: every size, step by step, a picture each time. */
import { evening, answered, air, playSolution, watch, startLive, crossing } from '../mixed-help.mjs';
import { clean, ask, join, linked, pb } from '../class-help.mjs';
import { askHint, hintDone, gate, HINT, tab } from '../help-lab.mjs';
import { reply, ask as say } from '../live-help.mjs';
import { free } from '../look-kit.mjs';
const NOTE = '[[work p1 400,500 | 3 groups = 72 | 1 group = 72 ÷ 3 | 1 group = ?]] Look at the beads. How would you share them equally?';
export const onAnIpad = lab => story(lab, 'ipad'); export const onAnIpadSideways = lab => story(lab, 'ipadWide');
/* A hint still being read when she starts a video solution. */
export async function aHintLandsOnTheVideo(lab) {
  const { P } = await evening(lab, { seconds: 40 }), g = gate(lab, HINT); await askHint(lab, P); await g.held(); lab.ok('(the solution plays)', await playSolution(lab, P)); const before = await P.evaluate(() => document.getElementById('viewerArea').scrollTop); g.free(); await hintDone(lab, P); await lab.wait(900); const s = await P.evaluate(() => ({ pad: mthPad.open, chip: !document.getElementById('workStep').hidden, playing: !!lessonPlayback && !lessonMedia().paused, top: document.getElementById('viewerArea').scrollTop })); await lab.shot(P, 'hint-over-video'); lab.note('crossing', (await crossing(P)).out); lab.ok('the boxes wait until the video is over', !(s.pad && s.playing) && !(s.chip && s.playing), { ...s, before }); clean(lab, P);
}
onAnIpad.limit = onAnIpadSideways.limit = 170000; 
