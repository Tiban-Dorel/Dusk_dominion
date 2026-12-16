import type { Rng } from '../../engine/rng';
import type { Point } from '../layout';
import { at, flat, fromTop, oval, rect, ribbon, rot, shape } from '../glass/shapes';
import { DARK_DEEP, GOLD, type Medallion, VOID, WET_SAND, WOOD, bubbles, fish, full } from './medallion';

export function shipwreck(rng: Rng): Medallion {
  const shapes = [full(DARK_DEEP, 17)];
  shapes.push(shape([at(-80, 40), ...Array.from({ length: 9 }, (_, i) => at(-60 + i * 15, 36 + 5 * Math.sin(i * 1.1 + 2))), at(80, 40), at(80, 80), at(-80, 80)], WET_SAND, 13, { shade: fromTop(32, 70) }));
  const tilt = (pts: Point[]) => rot(pts, -0.24, -6, 24, 2, -6);
  const HULL = ['#e0a46a', '#a8684a', '#6a3e40'];
  const hull = [at(-52, -4), at(-30, -6), at(28, -8), at(22, 0), at(32, 6), at(20, 13), at(27, 22), at(16, 28), at(-30, 26), at(-46, 14)];
  shapes.push(shape(tilt(ribbon([at(-12, -4), at(-16, -32), at(-20, -58)], (t) => 5 - t * 2)), WOOD, 0, flat(0.5)));
  shapes.push(shape(tilt([at(-19, -54), at(4, -50), at(-1, -38), at(6, -32), at(-7, -26), at(-3, -16), at(-16, -20)]), ['#e4dccb', '#a8a090', '#6e6a70'], 9));
  shapes.push(shape(tilt(hull), HULL, 15, { shade: fromTop(-24, 34) }));
  const lines = [tilt([at(-48, 4), at(-10, 4), at(24, 3)]), tilt([at(-44, 13), at(-10, 14), at(22, 13)]), tilt([at(-36, 21), at(-6, 22), at(18, 21)])];
  for (const x of [8, 16]) lines.push(tilt([at(x, -7), at(x + 2, 10), at(x - 2, 26)]));
  shapes.push(shape(tilt(rect(-40, 4, 6, 5)), VOID, 0), shape(tilt(rect(-24, 4, 6, 5)), VOID, 0));
  shapes.push(shape(oval(26, 38, 17, 13, undefined, 0, 20), ['#fff6c0', '#ffd870', '#c0904a'], 0, flat(0.1)));
  shapes.push(shape([at(16, 33), at(38, 33), at(35, 21), at(14, 25)], WOOD, 0, flat(0.7)));
  for (let i = 0; i < 6; i++) shapes.push(shape(oval(18 + i * 3.4, 33 + (i % 2) * -1.6, 3.2, 2.2, undefined, 0, 10), GOLD, 0, flat(i % 3 ? 0.4 : 0)));
  shapes.push(shape(rect(16, 34, 22, 13), WOOD, 0, flat(0.3)), shape(rect(16, 39, 22, 3), GOLD, 0, flat(0.4)));
  shapes.push(...fish(-30, -36, 0.8, 1, ['#c0e0d0', '#7fb0a8']), ...fish(-14, -44, 0.6, 1, ['#c0e0d0', '#7fb0a8']), ...bubbles(rng, 3, 8, -24));
  return { shapes, lines, beads: ['#ffd04a', '#8a5444'] };
}
