import type { Rng } from '../../engine/rng';
import type { Point } from '../layout';
import { at, flat, fromTop, rect, ribbon, shape } from '../glass/shapes';
import { FOAM, GOLD, type Medallion, SAND, band, palm } from './medallion';

function discSlice(cx: number, cy: number, r: number, y0: number, y1: number): Point[] {
  const ys = Array.from({ length: 6 }, (_, i) => y0 + ((y1 - y0) * i) / 5);
  const half = (y: number) => Math.sqrt(Math.max(0, r * r - (y - cy) ** 2));
  return [...ys.map((y) => at(cx - half(y), y)), ...ys.reverse().map((y) => at(cx + half(y), y))];
}

export function beach(rng: Rng): Medallion {
  const shapes = [band(-80, -30, ['#3a2f5e', '#6b3f72'], 18), band(-30, -6, ['#8a4a78', '#d0607a'], 16), band(-6, 8, ['#e0707a', '#f6a37a'], 14)];
  const sun = { x: 10, y: 8 };
  for (const [y0, y1] of [[-26, -15], [-12, -5], [-2, 3], [5, 8]] as const) {
    shapes.push(shape(discSlice(sun.x, sun.y, 32, y0, y1), ['#fff4b8', '#ffc46a', '#f28a5a'], 0, flat((y0 + 26) / 40)));
  }
  shapes.push(band(8, 30, ['#2f9299', '#17497f'], 14));
  for (const [y, w] of [[12, 30], [17, 20], [22, 12], [26, 6]] as const) shapes.push(shape(rect(sun.x - w / 2, y, w, 2.6), GOLD, 0, flat(0.2)));
  const shore = Array.from({ length: 18 }, (_, i) => at(-80 + i * 10, 30 + 6 * Math.sin(i * 0.55 + 1)));
  shapes.push(shape([...shore, at(80, 80), at(-80, 80)], SAND, 13, { shade: fromTop(26, 70) }));
  shapes.push(shape(ribbon(shore.map((p) => at(p.x, p.y - 1)), () => 5), FOAM, 26, flat(0)));
  shapes.push(...palm(rng, -30, 50, 58, 20));
  const pivot = at(28, 52);
  for (let i = 0; i < 5; i++) {
    const [a0, a1] = [Math.PI * (1.12 + i * 0.152), Math.PI * (1.12 + (i + 1) * 0.152)];
    const arc = [0, 0.5, 1].map((k) => { const a = a0 + (a1 - a0) * k; return at(pivot.x + Math.cos(a) * 15, pivot.y + Math.sin(a) * 15); });
    shapes.push(shape([pivot, ...arc], ['#ffe2cc', '#f2a07a'], 0, flat(i % 2 ? 0.75 : 0.1)));
  }
  return { shapes, beads: ['#ffc46a', '#e0707a'] };
}
