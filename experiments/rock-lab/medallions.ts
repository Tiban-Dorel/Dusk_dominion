import type { Rng } from '../../src/engine/rng';
import type { Point } from '../../src/render/layout';
import { PALETTE as P } from '../../src/render/palette';
import { num, polygon } from '../../src/render/shapes';
import { ROCK_RAMP } from './kit';
import { at, fromTop, oval, palm, rect, ribbon, SEA_ONLY, shape, type Shape } from './scenes';
import { glassBody, LEAD, pane, shards } from './styles/glass';
import { inHex, rim } from './kit';

/**
 * Every tile is the same glass sea with one round window in the middle. The
 * window holds the subject, seen from whatever angle tells it best.
 */
export const R = 56;
export const MEDAL_DEFS = `<clipPath id="medal"><circle r="${R}"/></clipPath>`;

export interface Medallion {
  shapes: Shape[];
  lines?: Point[][];
  /** The two bead colours of the frame. */
  beads: readonly [string, string];
}

// Palettes, listed lit to shaded, or top to bottom where a shape is shaded fromTop.
const DEEP = ['#36a5a8', '#1f7596', '#17497f', '#12285e'];
const DARK_DEEP = ['#1f7596', '#17497f', '#12285e', '#0b1636'];
const SAND = ['#fbe6b0', '#e8bf82', '#c99262', '#8d5a4f'];
const WET_SAND = ['#e0bd84', '#a8805a', '#6e5045'];
const KELP = ['#f0cf6a', '#b39a3e', '#6f7432', '#3d4a2c'];
const MARBLE = ['#fffaf0', '#e6e2d6', '#b4c2c6', '#74879a'];
const MOSSY = ['#e3e8cc', '#b3c0a0', '#7b8d7c', '#4b5a5c'];
const WOOD = ['#c48654', '#8a5444', '#4f2f3a'];
const GOLD = ['#fff3a8', '#ffd04a', '#e09a3a'];
const GHOST = ['#f0fff4', '#b4f4d0', '#62c79e'];
const FOAM = ['#fffaf0', '#e9f4ea'];
const VOID = ['#1a1530', '#0b0a1a'];

const full = (colors: readonly string[], grain: number, top = -R - 14, bottom = R + 14) =>
  shape(oval(0, 0, R + 14, R + 14, undefined, 0, 28), colors, grain, { shade: fromTop(top, bottom) });
const band = (y0: number, y1: number, colors: readonly string[], grain: number) =>
  shape(rect(-R - 14, y0, 2 * R + 28, y1 - y0), colors, grain, { shade: fromTop(y0, y1) });
const rot = (pts: Point[], a: number, cx = 0, cy = 0, dx = 0, dy = 0) =>
  pts.map((p) => at(cx + dx + (p.x - cx) * Math.cos(a) - (p.y - cy) * Math.sin(a), cy + dy + (p.x - cx) * Math.sin(a) + (p.y - cy) * Math.cos(a)));
const flat = (shade: number) => ({ shade: () => shade });
const leafWidth = (w: number) => (t: number) => w * Math.sin(Math.PI * Math.min(0.97, t * 0.94 + 0.03)) ** 0.8;

function fish(x: number, y: number, s: number, flip: number, colors: readonly string[]): Shape[] {
  return [
    shape([at(x - flip * 5 * s, y), at(x - flip * 11 * s, y - 4.5 * s), at(x - flip * 10 * s, y), at(x - flip * 11 * s, y + 4.5 * s)], colors, 0, flat(0.6)),
    shape(oval(x, y, 7 * s, 3.6 * s, undefined, 0, 12), colors, 0, flat(0.2)),
  ];
}
const bubbles = (rng: Rng, n: number, x: number, y: number) =>
  Array.from({ length: n }, (_, i) => shape(oval(x + rng.range(-6, 6), y - i * 9, 2.2 + i * 0.4, 2.2 + i * 0.4, undefined, 0, 10), FOAM, 0, flat(0)));
/** A leaf cut down its midrib into a lit half and a shaded half. */
function leaf(line: Point[], width: number, colors: readonly string[]): Shape[] {
  const pts = ribbon(line, leafWidth(width));
  const n = line.length;
  const [one, two] = [pts.slice(0, n), pts.slice(n)];
  return [shape([...one, ...[...line].reverse()], colors, 0, flat(0.15)), shape([...[...line].reverse(), ...two.reverse()].reverse(), colors, 0, flat(0.7))];
}
const curve = (a: Point, b: Point, bend: number, n = 6) =>
  Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    return at(a.x + dx * t - dy * bend * Math.sin(Math.PI * t), a.y + dy * t + dx * bend * Math.sin(Math.PI * t));
  });
function frond(rng: Rng, x: number, bottom: number, top: number, w: number): Shape[] {
  const phase = rng.range(0, 6);
  const stem = Array.from({ length: 9 }, (_, i) => at(x + 7 * Math.sin((i / 8) * 3.2 + phase), bottom - ((bottom - top) * i) / 8));
  const out = [shape(ribbon(stem, (t) => w * (1 - t * 0.6)), KELP, 9, { dir: Math.PI / 2, shade: (p) => 0.2 + (p.x - x + 8) / 30 })];
  for (let i = 2; i < 8; i += 1 + (i % 2)) {
    const side = i % 2 ? 1 : -1;
    const base = stem[i]!;
    out.push(...leaf(curve(base, at(base.x + side * rng.range(15, 21), base.y - rng.range(4, 12)), 0.25 * side, 5), 9, KELP));
  }
  return out;
}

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

export const SUBJECTS = [
  { id: 'shallows', name: 'Shallow waters', make: shallows },
  { id: 'kelp', name: 'Kelp beds', make: kelp },
  { id: 'beach', name: 'Sandy beach', make: beach },
  { id: 'haunted', name: 'Haunted cove', make: haunted },
  { id: 'jungle', name: 'Tropical jungle', make: jungle },
  { id: 'temple', name: 'Marine temple', make: marineTemple },
  { id: 'ruins', name: 'Ruined marine temple', make: ruinedTemple },
  { id: 'wreck', name: 'Shipwreck', make: shipwreck },
] as const;

/** Glass sea with the subject's window set in the middle. */
export function medallionTile(center: Point, rng: Rng, m: Medallion | null): string {
  let out = glassBody(center, rng, SEA_ONLY);
  if (m) {
    let inner = '';
    for (const s of m.shapes) inner += shards(s, rng);
    for (const l of m.lines ?? []) inner += `<path d="M${l.map((p) => `${num(p.x)} ${num(p.y)}`).join('L')}" fill="none" stroke="${LEAD}" stroke-width="1.8" stroke-linecap="round"/>`;
    out += `<g clip-path="url(#medal)">${inner}</g>`;
    // A rose-window frame of alternating beads.
    const n = 20;
    for (let i = 0; i < n; i++) {
      const seg = [0, 0.5, 1].flatMap((k) => { const a = ((i + k) / n) * Math.PI * 2; return [at(Math.cos(a) * (R + 9), Math.sin(a) * (R + 9))]; });
      const back = [1, 0.5, 0].map((k) => { const a = ((i + k) / n) * Math.PI * 2; return at(Math.cos(a) * R, Math.sin(a) * R); });
      out += pane(polygon([...seg, ...back]), m.beads[i % 2]!, 1.6);
    }
    out += `<circle r="${R}" fill="none" stroke="${LEAD}" stroke-width="3.6"/><circle r="${R + 9}" fill="none" stroke="${LEAD}" stroke-width="3.6"/>`;
  }
  return inHex(out) + rim(LEAD, 4.5);
}
export { P, ROCK_RAMP };
