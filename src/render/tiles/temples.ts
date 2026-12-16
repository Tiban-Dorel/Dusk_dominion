import type { Rng } from '../../engine/rng';
import { at, flat, fromTop, rect, rot, shape } from '../glass/shapes';
import { DARK_DEEP, DEEP, GOLD, MARBLE, MOSSY, type Medallion, WET_SAND, bubbles, fish, frond, full } from './medallion';

function temple(rng: Rng, ruined: boolean): Medallion {
  const stone = ruined ? MOSSY : MARBLE;
  const shapes = [full(ruined ? DARK_DEEP : DEEP, 17)];
  if (!ruined) for (const x of [-30, 2, 28]) shapes.push(shape([at(x - 4, -80), at(x + 4, -80), at(x + 16, 80), at(x - 10, 80)], ruined ? ['#3a8a99', '#2f6f86'] : ['#bff0dc', '#8fdcc6'], 0, flat(0.4)));
  shapes.push(shape([at(-80, 46), at(80, 42), at(80, 80), at(-80, 80)], WET_SAND, 14, { shade: fromTop(40, 70) }));
  shapes.push(shape(rect(-18, -8, 36, 38), ruined ? ['#62c2b0', '#2f6f86', '#17497f'] : ['#ffffff', '#d8fff4', '#7fe0d0'], 10, { shade: (p) => Math.hypot(p.x, p.y - 12) / 26 }));
  for (const [y, w] of [[28, 70], [34, 80], [40, 90]] as const) shapes.push(shape(rect(-w / 2, y, w, 6), stone, 0, flat(0.2 + (y - 28) / 30)));
  const heights = ruined ? [1, 1, 0.35 * rng.range(0.8, 1.2), 0.65 * rng.range(0.85, 1.1)] : [1, 1, 1, 1];
  [-27, -9, 9, 27].forEach((x, i) => {
    const top = 28 - 36 * heights[i]!;
    for (let y = 28; y > top + 0.5; y -= 12) {
      const y0 = Math.max(top, y - 12);
      const jag = ruined && y0 === top && heights[i]! < 1 ? [rng.range(-3, 3), rng.range(-4, 2)] : [0, 0];
      shapes.push(shape([at(x - 4.5, y0 + jag[0]!), at(x, y0 + jag[1]!), at(x, y), at(x - 4.5, y)], stone, 0, flat(0.05)));
      shapes.push(shape([at(x, y0 + jag[1]!), at(x + 4.5, y0 - jag[0]!), at(x + 4.5, y), at(x, y)], stone, 0, flat(0.6)));
    }
    if (heights[i] === 1) shapes.push(shape(rect(x - 6.5, -12, 13, 4), stone, 0, flat(0.3)));
  });
  if (!ruined) {
    shapes.push(shape(rect(-40, -20, 80, 8), stone, 0, flat(0.35)));
    shapes.push(shape([at(-44, -20), at(0, -46), at(44, -20)], stone, 0, flat(0.1)));
    shapes.push(shape([at(-32, -23), at(0, -40), at(32, -23)], ['#36a5a8', '#1f7596'], 0, flat(0.3)));
    shapes.push(shape(rect(-1.2, -38, 2.4, 13), GOLD, 0, flat(0.2)));
    for (const x of [-6, 0, 6]) shapes.push(shape([at(x - 1.8, -32), at(x, -38 - (x ? 0 : 2)), at(x + 1.8, -32)], GOLD, 0, flat(0.1)));
    shapes.push(shape(rect(-7, -32, 14, 2.2), GOLD, 0, flat(0.3)));
    shapes.push(...bubbles(rng, 4, 0, -50), ...fish(-34, -40, 0.8, 1, ['#ffd08a', '#f2a65a']));
  } else {
    shapes.push(shape(rot(rect(-36, -20, 36, 8), 0.04, -36, -12), stone, 0, flat(0.35)));
    shapes.push(shape(rot([at(-24, 0), at(4, -17), at(32, 0)], 0.32, 4, -6, 22, 38), stone, 0, flat(0.15)));
    shapes.push(shape(rot([at(-15, -2), at(4, -12), at(23, -2)], 0.32, 4, -6, 22, 38), ['#4f8f99', '#2f6f86'], 0, flat(0.3)));
    const lying = rot(rect(-50, 38, 44, 9), 0.08, -28, 42);
    shapes.push(shape(lying, stone, 11, { shade: fromTop(36, 46) }));
    shapes.push(...frond(rng, -44, 60, -10, 5), ...frond(rng, 44, 60, 0, 5));
    shapes.push(shape([at(-4, 28), ...Array.from({ length: 7 }, (_, i) => { const a = Math.PI + (i / 6) * Math.PI; return at(2 + Math.cos(a) * 7, 28 + Math.sin(a) * 6); })], ['#ff9a8a', '#e0609a'], 0, flat(0.3)));
    shapes.push(...fish(30, -36, 0.8, -1, ['#c0e0d0', '#7fb0a8']));
  }
  return { shapes, beads: ruined ? ['#b3c0a0', '#2f6f86'] : ['#fff3a8', '#36a5a8'] };
}

export const marineTemple = (rng: Rng) => temple(rng, false);

export const ruinedTemple = (rng: Rng) => temple(rng, true);
