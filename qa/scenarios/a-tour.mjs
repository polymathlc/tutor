import { looker, livedIn, SCREENS } from '../look.mjs';
import { pupilTour } from '../tour.mjs';
export async function classicTour(lab) {
  const { kid, id } = await livedIn(lab), L = looker(lab, 'tour');
  const all = Object.entries(SCREENS);
  for (let i = 0; i < all.length; i += 3) await Promise.all(all.slice(i, i + 3).map(([size, screen]) => pupilTour(lab, L, { size, screen, kid, id })));
  await L.sheets(); L.report();
}
classicTour.limit = 420000;
