import type { Rng } from '../../engine/rng';
import { at, flat, fromTop, shape } from '../glass/shapes';
import { DEEP, type Medallion, WET_SAND, bubbles, fish, frond, full } from './medallion';

export function kelp(rng: Rng): Medallion {
  const shapes = [full(DEEP, 17)];
  for (const x of [-26, 4, 30]) {
    shapes.push(shape([at(x - 3, -80), at(x + 3, -80), at(x + 14, 80), at(x - 4, 80)], ['#7fd6c0', '#62c2b0'], 0, flat(0.4)));
  }
  shapes.push(shape([at(-80, 44), ...Array.from({ length: 9 }, (_, i) => at(-60 + i * 15, 40 + 5 * Math.sin(i * 1.3))), at(80, 44), at(80, 80), at(-80, 80)], WET_SAND, 13, { shade: fromTop(36, 70) }));
  for (const [x, top] of [[-38, -30], [-12, -52], [14, -40], [40, -20]] as const) shapes.push(...frond(rng, x, 62, top + rng.range(-6, 6), 6));
  shapes.push(...fish(-6, -22, 0.9, -1, ['#ffd08a', '#f2a65a']), ...fish(10, -30, 0.7, -1, ['#ffd08a', '#f2a65a']), ...bubbles(rng, 4, 26, 6));
  return { shapes, beads: ['#f0cf6a', '#36a5a8'] };
}
