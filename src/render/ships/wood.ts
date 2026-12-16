import type { Rng } from '../../engine/rng';
import type { Point } from '../layout';
import { num, polygon, pt } from '../shapes';

/** Wood and linen for the carved ship models. */
/** Wooden ship pieces, in four designs from plain toy to carved model. */
export const WOODS = {
  maple: ['#f8e3b4', '#e2bb7c', '#b88a50'],
  pine: ['#f4d79c', '#d8ac6a', '#9c6e3e'],
  walnut: ['#ad7d52', '#704830', '#38200f'],
} as const;

type Wood = keyof typeof WOODS;

export const EDGE = '#2a170c';

export const ROPE = '#3a2a22';

const grad = (id: string, colors: readonly string[], x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${colors.map((c, i) => `<stop offset="${(i / (colors.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('')}</linearGradient>`;

export const WOOD_DEFS =
  (Object.keys(WOODS) as Wood[]).map((w) => grad(`w-${w}`, WOODS[w]) + grad(`wd-${w}`, [WOODS[w][2], WOODS[w][0], WOODS[w][1], WOODS[w][2]], 1, 0)).join('') +
  grad('linen', ['#fffaf0', '#f1e4c6', '#c8b08a'], 1, 0.2);

/** Clip ids are numbered in build order; the ship art is built once, so they stay stable. */
let ids = 0;
export const clip = (d: string) => {
  const id = `ship-clip-${++ids}`;
  return [`<clipPath id="${id}"><path d="${d}"/></clipPath>`, `clip-path="url(#${id})"`] as const;
};

const box = (pts: readonly Point[]) => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};

export /** Fine wavy grain lines, clipped to the part. */
function grain(d: string, pts: readonly Point[], wood: Wood, dir: 'h' | 'v', rng: Rng, step = 3.6, opacity = 0.4): string {
  const b = box(pts);
  let lines = '';
  const [from, to, a0, a1] = dir === 'h' ? [b.y0, b.y1, b.x0, b.x1] : [b.x0, b.x1, b.y0, b.y1];
  for (let u = from + rng.range(0, step); u < to; u += step * rng.range(0.6, 1.4)) {
    const phase = rng.range(0, 6);
    const amp = rng.range(0.4, 1.4);
    const pts2: string[] = [];
    for (let v = a0 - 4; v <= a1 + 4; v += 6) {
      const w = u + amp * Math.sin(v / 11 + phase);
      pts2.push(dir === 'h' ? `${num(v)} ${num(w)}` : `${num(w)} ${num(v)}`);
    }
    lines += `M${pts2.join('L')}`;
  }
  const [def, use] = clip(d);
  return `${def}<path d="${lines}" ${use} fill="none" stroke="${WOODS[wood][2]}" stroke-width=".6" opacity="${opacity}"/>`;
}

export function part(pts: readonly Point[], wood: Wood, dir: 'h' | 'v', rng: Rng, fill?: string): string {
  const d = polygon(pts);
  return (
    `<path d="${d}" fill="${fill ?? `url(#w-${wood})`}" stroke="${EDGE}" stroke-width="1.3" stroke-linejoin="round"/>` +
    grain(d, pts, wood, dir, rng) +
    `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width=".8" transform="translate(.8 .8)"/>`
  );
}

export const rect = (x: number, y: number, w: number, h: number) => [at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h)];

export const line = (p: Point[], w = 1, color = ROPE) => `<path d="M${p.map(pt).join('L')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
export const at = (x: number, y: number): Point => ({ x, y });
