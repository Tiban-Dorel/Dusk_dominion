import type { Rng } from '../../engine/rng';
import type { Point } from '../layout';
import { at, flat, leafWidth, oval, ribbon, rot, shape } from '../glass/shapes';
import { type Medallion, R, fish } from './medallion';

// The subjects.
export function shallows(rng: Rng): Medallion {
  const shapes = [shape(oval(0, 0, R + 14, R + 14), ['#d8f6e4', '#8fdcc6', '#3aa4a4'], 16, { shade: (p) => Math.hypot(p.x, p.y) / 70 })];
  for (let i = 0; i < 5; i++) {
    const line = Array.from({ length: 16 }, (_, k) => at(-75 + k * 10, -48 + i * 24 + 5 * Math.sin(k * 0.8 + i * 1.7)));
    shapes.push(shape(ribbon(line, () => 5), ['#fff2c8', '#efdca4'], 22, flat(0.3)));
  }
  const a = rng.range(-0.7, 0.7);
  const turtle = (pts: Point[]) => rot(pts, a, 0, 0, 0, 2);
  const skin = ['#e3eab0', '#a8b870', '#62784e'];
  for (const s of [-1, 1]) {
    shapes.push(shape(turtle(ribbon([at(s * 13, -12), at(s * 27, -22), at(s * 37, -16)], leafWidth(10))), skin, 0, flat(0.5)));
    shapes.push(shape(turtle(ribbon([at(s * 11, 16), at(s * 19, 25), at(s * 22, 32)], leafWidth(7))), skin, 0, flat(0.6)));
  }
  shapes.push(shape(turtle(oval(0, -31, 6.5, 8.5, undefined, 0, 12)), skin, 0, flat(0.3)));
  const shell = turtle(oval(0, 0, 19, 25, undefined, 0, 24));
  shapes.push(shape(shell, ['#f4dc8e', '#c39a4e', '#80603a', '#4a3a2e'], 8.5, { shade: (p) => Math.hypot(p.x - 0, p.y - 2) / 24 }));
  shapes.push(...fish(-30, -34, 0.8, 1, ['#ffb08a', '#f2785a']), ...fish(36, 30, 0.7, -1, ['#ffb08a', '#f2785a']));
  return { shapes, beads: ['#fff2c8', '#8fdcc6'] };
}
