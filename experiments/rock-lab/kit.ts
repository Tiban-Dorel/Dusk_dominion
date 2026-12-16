import type { Rng } from '../../src/engine/rng';
import { HEX_SIZE, type Point } from '../../src/render/layout';
import { PALETTE } from '../../src/render/palette';
import { hexPath, pt } from '../../src/render/shapes';

/** One way of drawing a tile. `rock: false` gives the open sea that goes with it. */
export interface Style {
  readonly id: string;
  readonly name: string;
  readonly how: string;
  readonly defs?: string;
  draw(center: Point, rng: Rng, rock: boolean): string;
}

export const ROCK_RAMP = [PALETTE.rockLit, PALETTE.rockWarm, PALETTE.rockMid, PALETTE.rockDark, PALETTE.rockDeep];

const channels = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const rgb = channels;
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [channels(a), channels(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('');
}
/** Colour at t in [0, 1] along a list of colours. */
export function ramp(colors: readonly string[], t: number): string {
  if (colors.length === 1) return colors[0]!;
  const f = Math.min(0.9999, Math.max(0, t)) * (colors.length - 1);
  const i = Math.floor(f);
  return mix(colors[i]!, colors[i + 1]!, f - i);
}

/** Fast value in [0, 1) for a lattice point. */
export function lattice(x: number, y: number, salt = 0): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(salt + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth noise in [0, 1). Feed it world positions and neighbouring tiles agree. */
export function noise(x: number, y: number, salt = 0): number {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const s = (t: number) => t * t * (3 - 2 * t);
  const [u, v] = [s(x - ix), s(y - iy)];
  const a = lattice(ix, iy, salt) * (1 - u) + lattice(ix + 1, iy, salt) * u;
  const b = lattice(ix, iy + 1, salt) * (1 - u) + lattice(ix + 1, iy + 1, salt) * u;
  return a * (1 - v) + b * v;
}

/** Smooth open curve through every point. */
export function smoothOpen(p: readonly Point[]): string {
  let d = `M${pt(p[0]!)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, e] = [p[Math.max(0, i - 1)]!, p[i]!, p[i + 1]!, p[Math.min(p.length - 1, i + 2)]!];
    d += `C${pt({ x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 })} ${pt({ x: c.x - (e.x - b.x) / 6, y: c.y - (e.y - b.y) / 6 })} ${pt(c)}`;
  }
  return d;
}

/** Points evenly sampled on the same curve smoothOpen draws. */
export function sample(p: readonly Point[], per: number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, e] = [p[Math.max(0, i - 1)]!, p[i]!, p[i + 1]!, p[Math.min(p.length - 1, i + 2)]!];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const f = (m: number, n: number, o: number, q: number) =>
        0.5 * (2 * n + (o - m) * t + (2 * m - 5 * n + 4 * o - q) * t * t + (3 * n - m - 3 * o + q) * t ** 3);
      out.push({ x: f(a.x, b.x, c.x, e.x), y: f(a.y, b.y, c.y, e.y) });
    }
  }
  out.push(p.at(-1)!);
  return out;
}

/** A line whose thickness varies along its length, as an engraver's burin cuts it. */
export function burin(p: readonly Point[], width: (i: number) => number): string {
  const up: Point[] = [];
  const down: Point[] = [];
  p.forEach((c, i) => {
    const a = p[Math.max(0, i - 1)]!;
    const b = p[Math.min(p.length - 1, i + 1)]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const w = width(i) / 2;
    const [nx, ny] = [(-(b.y - a.y) / len) * w, ((b.x - a.x) / len) * w];
    up.push({ x: c.x + nx, y: c.y + ny });
    down.push({ x: c.x - nx, y: c.y - ny });
  });
  return `M${[...up, ...down.reverse()].map(pt).join('L')}Z`;
}

/**
 * The visible side of one sea stack as a grid of points: rows climb from the
 * waterline to the peak, columns run from the left outline to the right one.
 */
export function spire(rng: Rng, cols = 5, width = 66, height = 112, base = 44): Point[][] {
  const lean = rng.range(5, 13) * (rng.next() < 0.5 ? -1 : 1);
  const shoulder = rng.range(-0.1, 0.1);
  const levels = [
    [-0.03, 1], [0.16, 0.8], [0.36, 0.68 + shoulder], [0.56, 0.46 + shoulder / 2], [0.76, 0.31], [0.92, 0.14], [1, 0],
  ] as const;
  return levels.map(([v, w], row) =>
    Array.from({ length: cols }, (_, c) => {
      const u = (c / (cols - 1)) * 2 - 1;
      const inner = c > 0 && c < cols - 1 && w > 0;
      return {
        x: lean * v * v * 1.6 + (u * width * w) / 2 + (w > 0 ? rng.range(-3, 3) : 0) + (inner ? rng.range(-2, 2) : 0),
        y: base - v * height + (1 - u * u) * 9 * w + (row > 0 && w > 0 ? rng.range(-4, 4) : 0),
      };
    }),
  );
}
export const outline = (s: readonly (readonly Point[])[]): Point[] => [
  ...s[0]!,
  ...s.slice(1).map((r) => r.at(-1)!),
  ...s.slice(1, -1).map((r) => r[0]!).reverse(),
];

export const FACE = hexPath(HEX_SIZE - 1.5, 7);
export const inHex = (body: string) => `<g clip-path="url(#hex-face)">${body}</g>`;
export const rim = (stroke = 'url(#bevel)', width = 2) =>
  `<path d="${hexPath(HEX_SIZE - 1.5 - width / 2, 7)}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
