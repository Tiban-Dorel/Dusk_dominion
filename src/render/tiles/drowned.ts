import type { Rng } from '../../engine/rng';
import { at, flat, fromTop, oval, rect, shape } from '../glass/shapes';
import { DARK_DEEP, DEEP, GOLD, MARBLE, MOSSY, type Medallion, WET_SAND, bubbles, fish, frond, full } from './medallion';

/** A cottage roof and chimney under clear water: what is left of an island Atlantis' Fate drowned. */
export function sunkenIsland(rng: Rng): Medallion {
  const shapes = [full(DEEP, 17)];
  // The drowned shore, far below.
  shapes.push(shape([at(-80, 30), at(-40, 22), at(0, 26), at(40, 20), at(80, 28), at(80, 80), at(-80, 80)], WET_SAND, 13, { shade: fromTop(20, 70) }));
  const WALL = ['#d8d0c0', '#9a9488', '#5a5a66'];
  const ROOF = ['#c06a5a', '#8a4a4a', '#4f2f3a'];
  // A cottage, and its church tower beside it, both silted to the sills.
  shapes.push(shape(rect(-34, -4, 30, 30), WALL, 9, { shade: fromTop(-4, 26) }));
  shapes.push(shape([at(-38, -4), at(-19, -22), at(0, -4)], ROOF, 0, flat(0.3)));
  shapes.push(shape(rect(-26, 6, 7, 8), ['#1a2a4a', '#0b1636'], 0, flat(0.5)));
  shapes.push(shape(rect(10, -34, 16, 60), MOSSY, 9, { shade: fromTop(-34, 26) }));
  shapes.push(shape([at(8, -34), at(18, -54), at(28, -34)], ROOF, 0, flat(0.2)));
  shapes.push(shape(oval(18, -20, 4.4, 5.4, undefined, 0, 12), GOLD, 0, flat(0.2)));
  shapes.push(...frond(rng, -46, 60, -4, 5), ...frond(rng, 40, 60, 4, 5));
  shapes.push(...fish(-6, -40, 0.8, 1, ['#ffd08a', '#f2a65a']), ...fish(40, -10, 0.6, -1, ['#c0e0d0', '#7fb0a8']), ...bubbles(rng, 4, -18, -30));
  // Light falling through the water.
  for (const x of [-40, -8, 28]) shapes.push(shape([at(x - 3, -80), at(x + 3, -80), at(x + 14, 80), at(x - 8, 80)], ['#bff0dc', '#8fdcc6'], 0, flat(0.45)));
  return { shapes, beads: ['#8fdcc6', '#c06a5a'] };
}

/** Atlantis risen at the Maw: white towers and gold domes streaming water, under a dark sky. */
export function risenCity(rng: Rng): Medallion {
  const shapes = [full(DARK_DEEP, 17)];
  shapes.push(shape([at(-80, 44), at(80, 40), at(80, 80), at(-80, 80)], DEEP, 12, { shade: fromTop(40, 80) }));
  // Tiered walls.
  for (const [y, w] of [[36, 100], [22, 80], [8, 60]] as const) shapes.push(shape(rect(-w / 2, y, w, 14), MARBLE, 8, { shade: fromTop(y, y + 14) }));
  // Towers and domes.
  for (const [x, h] of [[-34, 40], [-14, 58], [8, 66], [30, 44]] as const) {
    shapes.push(shape(rect(x - 5, 8 - h, 10, h), MARBLE, 6, { shade: fromTop(8 - h, 8) }));
    const dome = Array.from({ length: 9 }, (_, i) => {
      const a = Math.PI + (i / 8) * Math.PI;
      return at(x + Math.cos(a) * 7, 8 - h + Math.sin(a) * 7);
    });
    shapes.push(shape(dome, GOLD, 0, flat(0.2)));
  }
  // Water pouring off the walls.
  for (const x of [-44, -20, 18, 42]) shapes.push(shape(rect(x - 1.5, 10, 3, 34), ['#e9f4ea', '#8fdcc6'], 0, flat(0.3)));
  shapes.push(...bubbles(rng, 5, 0, 30));
  return { shapes, beads: ['#ffd04a', '#fffaf0'] };
}
