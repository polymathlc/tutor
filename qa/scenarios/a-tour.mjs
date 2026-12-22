import { looker, livedIn, SCREENS } from '../look.mjs';
import { pupilTour } from '../tour.mjs';
async function run(lab, title, sizes, opts = {}) {
  const { kid, id } = await livedIn(lab), L = looker(lab, title);
  for (let i = 0; i < sizes.length; i += 3) await Promise.all(sizes.slice(i, i + 3).map(size => pupilTour(lab, L, { size, screen: SCREENS[size], kid, id, ...opts })));
  await L.sheets(); L.report();
}
/* What every pupil sees, in Safari's engine */
export async function webkitTour(lab) { await run(lab, 'webkit', ['ipadWide', 'ipad', 'phone'], { engine: 'webkit' }); }
/* The new interface */
export async function publishedTour(lab) { lab.release = 'published'; await run(lab, 'published', ['laptop', 'ipadWide', 'ipad', 'phone', 'small', 'sideways']); }
webkitTour.limit = publishedTour.limit = 300000;
