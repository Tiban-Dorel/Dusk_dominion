import type { Rng } from '../../engine/rng';
import { at, curve, flat, oval, ribbon, rot, shape } from '../glass/shapes';
import { type Medallion, R, VOID, WOOD, leaf } from './medallion';

export function jungle(rng: Rng): Medallion {
  const shapes = [shape(oval(0, 0, R + 14, R + 14), ['#6f9a58', '#2c4a3a', '#14261f'], 16, { shade: (p) => Math.hypot(p.x, p.y) / 66 })];
  const greens = [['#d7e889', '#94bf5c'], ['#9fcf6a', '#5f9a4f'], ['#7fb35a', '#3f6e48']] as const;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng.range(-0.15, 0.15) + 0.3;
    const base = at(Math.cos(a) * 80, Math.sin(a) * 80);
    const tip = at(Math.cos(a + 0.25) * 30, Math.sin(a + 0.25) * 30);
    const g = greens[i % 3]!;
    shapes.push(...leaf(curve(base, tip, 0.18, 7), rng.range(20, 26), [g[0], mix2(g[0], g[1]), g[1]]));
  }
  shapes.push(shape(ribbon([at(-80, 30), at(-30, 24), at(20, 30), at(80, 22)], () => 6), WOOD, 14));
  const red = ['#ff7a62', '#d8303f', '#86203c'];
  shapes.push(shape(ribbon([at(-1, 14), at(-6, 40), at(-12, 66)], (t) => 8 - t * 5), ['#5f9ae8', '#2c5aa8'], 0, flat(0.4)));
  shapes.push(shape(ribbon([at(2, 14), at(0, 42), at(-3, 68)], (t) => 7 - t * 4.5), red, 0, flat(0.4)));
  shapes.push(shape(rot(oval(3, 4, 11, 18, undefined, 0, 18), -0.2, 3, 4), red, 0, { shade: () => 0.3 }));
  const wing = [at(-6, -6), at(6, -8), at(8, 8), at(2, 22), at(-10, 30), at(-12, 12)];
  shapes.push(shape(wing, ['#ffd84a', '#e0a43a'], 0, flat(0.2)));
  for (let i = 0; i < 4; i++) shapes.push(shape(ribbon([at(-6 + i * 3.4, 8), at(-10 + i * 3, 24), at(-14 + i * 2.6, 34)], (t) => 4.6 - t * 2), i % 2 ? ['#3f7fd0'] : ['#62a4f0'], 0, flat(0)));
  shapes.push(shape(oval(10, -16, 9, 9, undefined, 0, 14), red, 0, flat(0.2)), shape(oval(14, -16, 5, 5.5, undefined, 0, 12), ['#fff3da'], 0, flat(0)));
  shapes.push(shape([at(17, -21), at(26, -17), at(23, -7), at(18, -10)], ['#fff3da', '#c8b8a0'], 0, flat(0.2)), shape([at(18, -10), at(23, -7), at(18, -5)], VOID, 0));
  shapes.push(shape(oval(14, -17, 1.6, 1.6, undefined, 0, 8), VOID, 0));
  for (const [x, y] of [[-36, -26], [36, 34]] as const) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      shapes.push(shape(rot(oval(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 6, 4, undefined, 0, 10), a, x + Math.cos(a) * 6, y + Math.sin(a) * 6), ['#ffa6bc', '#e0609a'], 0, flat(k % 2 ? 0.6 : 0.1)));
    }
    shapes.push(shape(oval(x, y, 2.6, 2.6, undefined, 0, 8), ['#ffe27a'], 0));
  }
  return { shapes, beads: ['#ffd84a', '#d8303f'] };
}

const mix2 = (a: string, b: string) => '#' + [1, 3, 5].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('');
