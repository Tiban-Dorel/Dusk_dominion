import type { Rng } from '../../engine/rng';
import { at, flat, leafWidth, oval, rect, ribbon, shape, type Shape } from '../glass/shapes';
import { GHOST, type Medallion, VOID, band, full } from './medallion';

export function haunted(rng: Rng): Medallion {
  const shapes = [full(['#0b0a1f', '#1d1a45', '#3a2f68'], 18)];
  shapes.push(shape(oval(-14, -30, 18, 18), ['#f4ffe8', '#d4ecc4', '#93bca4'], 11));
  shapes.push(band(30, 80, ['#1f3a5a', '#0b1636'], 14));
  for (const [y, w] of [[34, 22], [40, 14], [46, 8]] as const) shapes.push(shape(rect(-14 - w / 2, y, w, 2.6), GHOST, 0, flat(0.4)));
  const cliff = (s: number) => [at(s * 80, -80), at(s * 44, -66), at(s * 38, -34), at(s * 48, -10), at(s * 33, 12), at(s * 42, 36), at(s * 80, 44)];
  shapes.push(shape(cliff(-1), ['#5c4a78', '#3a2f55', '#1a1530'], 12), shape(cliff(1), ['#5c4a78', '#3a2f55', '#1a1530'], 12));
  const nudge = (...list: Shape[]) => list.map((sh) => ({ ...sh, pts: sh.pts.map((p) => at(p.x + 8, p.y + 4)) }));
  const sway = rng.range(-4, 4);
  const sheet = [
    ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i / 8) * Math.PI; return at(-2 + Math.cos(a) * 17, -6 + Math.sin(a) * 18); }),
    at(17, 8), at(20, 22), at(14 + sway, 34), at(8, 24), at(2 + sway, 38), at(-5, 25), at(-11 + sway, 36), at(-17, 24), at(-20, 8),
  ];
  shapes.push(...nudge(shape(ribbon([at(-18, 4), at(-30, 0), at(-36, -10)], leafWidth(7)), GHOST, 0, flat(0.5))));
  shapes.push(...nudge(shape(ribbon([at(14, 6), at(26, 12), at(34, 6)], leafWidth(7)), GHOST, 0, flat(0.5))));
  shapes.push(...nudge(shape(sheet, GHOST, 9, { shade: (p) => (p.x + 20) / 50 + (p.y + 24) / 120 })));
  shapes.push(...nudge(shape(oval(-8, -8, 3.6, 5.4, undefined, 0, 10), VOID, 0), shape(oval(4, -8, 3.6, 5.4, undefined, 0, 10), VOID, 0), shape(oval(-2, 5, 4, 5.5, undefined, 0, 10), VOID, 0)));
  for (const [x, y] of [[26, -36], [-26, 4], [30, 24]] as const) shapes.push(shape(oval(x, y, 3.4, 4.4, undefined, 0, 10), ['#f4ffb0', '#b4f46a'], 0, flat(0.2)));
  return { shapes, beads: ['#b4f4d0', '#5c4a78'] };
}
