import type { Rng } from '../../src/engine/rng';
import type { Point } from '../../src/render/layout';
import { PALETTE as P } from '../../src/render/palette';
import { ROCK_RAMP } from './kit';

/**
 * A tile described once, as flat shapes, so every style can render it its own
 * way. Coordinates are tile-local, with the hex centre at (0, 0).
 */
export interface Shape {
  pts: Point[];
  /** Lit to shaded. */
  colors: readonly string[];
  /** Size of a glass shard or brush stroke; 0 keeps the shape in one piece. */
  grain: number;
  /** Brush direction in radians; 0 is horizontal. */
  dir?: number;
  /** 0 = fully lit, 1 = darkest. Defaults to light from the upper left. */
  shade?: (p: Point) => number;
}
/** Land at the waterline: the sea foams and bends around it. */
export interface Isle { x: number; y: number; rx: number; ry: number; swirl?: boolean }
export type SeaKind = 'calm' | 'storm' | 'shallow';
export interface Scene {
  sea: SeaKind;
  isles: Isle[];
  shapes: Shape[];
  /** Thin lines on top: rigging, masts. */
  lines?: Point[][];
  rain?: boolean;
}

export const SEAS: Record<SeaKind, readonly string[]> = {
  calm: ['#12285e', '#17497f', '#1f7596', '#36a5a8', '#8fdcc6'],
  storm: ['#0b0d26', '#191c45', '#2c3262', '#4f5a86', '#a9b2cf'],
  shallow: ['#1f7596', '#2f9a9f', '#4fbcae', '#8fdcc6', '#e7e0b0'],
};

const SAND = ['#fbe6b0', '#e8bf82', '#c99262', '#8d5a4f'];
const GRASS = ['#d7d98a', '#9fb05f', '#6a8650', '#3f5546'];
const LEAF = ['#c4dc72', '#7fae55', '#447348'];
const TRUNK = ['#d39b62', '#9a6448', '#5c3a3e'];
const BONE = ['#fff3da', '#e2cfa6', '#b09779', '#76626a', '#3d3149'];
const HOLE = ['#2b2446', '#140f26'];
const ROOF = ['#ffa36e', '#e0605a', '#9b3a55'];
const WALL = ['#fff0cf', '#f0c993', '#b98a6c'];
const LAMP = ['#fff0a8', '#ffc46a'];
const WOOD = ['#c48654', '#8a5444', '#4f2f3a'];
const HULL = ['#a8665a', '#6e3d48', '#3a2440'];
const SAIL = ['#fffaf0', '#f7e6d3', '#dcc0ab', '#a58c8c'];
const GOLD = ['#ffe09a', '#e6a14f'];
const RED = ['#ff8a6b', '#d0485a', '#85356f'];
const CLOUD = ['#8c84b4', '#5c5588', '#36305e', '#1f1a3d'];
const BOLT = ['#fffbe0', '#ffe27a', '#ffc04a'];

// Shape builders.
export const at = (x: number, y: number): Point => ({ x, y });
export function oval(cx: number, cy: number, rx: number, ry: number, rng?: Rng, wobble = 0, n = 22): Point[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (rng ? rng.range(-wobble, wobble) : 0);
    return at(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k);
  });
}
export const rect = (x: number, y: number, w: number, h: number) => [at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h)];
export const shape = (pts: Point[], colors: readonly string[], grain: number, extra: Partial<Shape> = {}): Shape => ({ pts, colors, grain, ...extra });
/** A strip of even width along a centre line. */
export function ribbon(line: Point[], width: (t: number) => number): Point[] {
  const side = (s: number) =>
    line.map((c, i) => {
      const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const w = (width(i / (line.length - 1)) / 2) * s;
      return at(c.x - ((b.y - a.y) / len) * w, c.y + ((b.x - a.x) / len) * w);
    });
  return [...side(1), ...side(-1).reverse()];
}
export const fromTop = (top: number, bottom: number) => (p: Point) => (p.y - top) / (bottom - top);

export function palm(rng: Rng, x: number, y: number, height: number, lean: number): Shape[] {
  const top = at(x + lean, y - height);
  const trunk = Array.from({ length: 7 }, (_, i) => {
    const t = i / 6;
    return at(x + lean * t * t, y - height * t);
  });
  const out = [shape(ribbon(trunk, (t) => 6 - t * 2.6), TRUNK, 7, { dir: -Math.PI / 2 })];
  const turn = rng.range(0, 0.5);
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI + (i / 5) * Math.PI + turn - 0.25 + (i > 2 ? 0.3 : -0.3);
    const len = rng.range(19, 25);
    const droop = (t: number) => at(top.x + Math.cos(a) * len * t, top.y + Math.sin(a) * len * t * 0.55 + t * t * 13);
    out.push(shape(ribbon([0, 0.25, 0.5, 0.75, 1].map(droop), (t) => 8 * Math.sin(Math.PI * Math.min(0.98, t * 0.9 + 0.08))), LEAF, 0, { dir: a }));
  }
  out.push(shape(oval(top.x, top.y + 2, 4, 3.4), TRUNK, 0));
  return out;
}

export function atoll(rng: Rng): Scene {
  const [cx, cy, rx, ry] = [0, 10, 70, 44];
  const shapes = [shape(oval(cx, cy, rx, ry), ['#bff0dc', '#7fd6c0', '#3aa4a4'], 20, { shade: (p) => 1 - Math.hypot((p.x - cx) / rx, (p.y - cy) / ry) * 0.9 })];
  const start = rng.range(0, Math.PI * 2);
  for (const [from, to] of [[0, 1.75], [2.05, 3.95], [4.3, 5.95]] as const) {
    const arc = (k: number, kk: number) =>
      Array.from({ length: 12 }, (_, i) => {
        const a = start + from + ((to - from) * i) / 11;
        const swell = Math.sin((Math.PI * i) / 11) ** 0.6;
        return at(cx + Math.cos(a) * rx * (k + (kk - k) * (1 - swell)), cy + Math.sin(a) * ry * (k + (kk - k) * (1 - swell)));
      });
    shapes.push(shape([...arc(1, 0.93), ...arc(0.72, 0.93).reverse()], SAND, 15));
  }
  const spots = [Math.PI / 2 + 0.3, Math.PI + 0.25, -0.15].map((a) => at(cx + Math.cos(a) * rx * 0.86, cy + Math.sin(a) * ry * 0.86));
  spots.sort((a, b) => a.y - b.y);
  for (const s of spots) shapes.push(...palm(rng, s.x, s.y, rng.range(30, 40), rng.range(-12, 12)));
  return { sea: 'calm', isles: [{ x: cx, y: cy, rx, ry }], shapes };
}

export function storm(rng: Rng): Scene {
  const base: Point[] = [];
  for (let x = 115; x >= -115; x -= 23) {
    const y = -46 + rng.range(-10, 10) + Math.sin(x / 40) * 6;
    for (let k = 0; k <= 8; k++) base.push(at(x - (k / 8) * 23, y + Math.sin((k / 8) * Math.PI) ** 0.6 * 11));
  }
  const cloud = shape([at(-115, -100), at(115, -100), ...base], CLOUD, 22, { shade: (p) => 0.95 - (p.y + 100) / 70 });
  const bolt: Point[] = [];
  let p = at(rng.range(-24, 4), -46);
  for (let i = 0; i < 6; i++) {
    bolt.push(p);
    p = at(p.x + (i % 2 ? -1 : 1) * rng.range(9, 17) + 3, p.y + rng.range(14, 20));
  }
  bolt.push(p);
  return {
    sea: 'storm',
    isles: [],
    rain: true,
    shapes: [cloud, shape(ribbon(bolt, (t) => 15 - t * 10), BOLT, 0, { dir: Math.PI / 2 })],
  };
}

export function skull(rng: Rng): Scene {
  const shapes: Shape[] = [shape(oval(0, 40, 66, 22, rng, 0.06), SAND, 14)];
  const head: Point[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * Math.PI;
    head.push(at(Math.cos(a) * 44, -8 + Math.sin(a) * 52));
  }
  head.push(at(41, 12), at(30, 22), at(27, 42), at(-27, 42), at(-30, 22), at(-41, 12));
  shapes.push(shape(head, BONE, 15, { shade: (q) => (q.x + 44) / 110 + (q.y + 60) / 260 }));
  shapes.push(shape(rect(-24, 25, 48, 17), HOLE, 0));
  for (let i = 0; i < 5; i++) shapes.push(shape(rect(-23 + i * 9.4, 25 + (i % 2) * 1.5, 8, 14), BONE, 0, { shade: () => 0.15 + i * 0.12 }));
  for (const s of [-1, 1]) {
    const eye = oval(s * 17, -2, 12, 13).map((q) => at(q.x, q.y + (q.x * s > s * s * 17 ? 0 : -3) + ((q.x - s * 17) * s * 0.25)));
    shapes.push(shape(eye, HOLE, 0), shape(oval(s * 16, 0, 3, 3), ['#ffd07a', '#ff8a4a'], 0));
  }
  shapes.push(shape([at(0, 8), at(-7, 21), at(7, 21)], HOLE, 0));
  shapes.push(...palm(rng, 52, 40, 42, 10));
  return { sea: 'calm', isles: [{ x: 0, y: 40, rx: 66, ry: 22 }], shapes };
}

function house(x: number, y: number, w: number, h: number): Shape[] {
  return [
    shape(rect(x - w / 2, y - h, w, h), WALL, 0, { shade: () => 0.25 }),
    shape([at(x - w / 2 - 4, y - h), at(x - 2, y - h - h * 0.8), at(x + w / 2 + 4, y - h)], ROOF, 0, { shade: () => 0.3 }),
    shape(rect(x - w / 2, y - h, w * 0.32, h), WALL, 0, { shade: () => 0.8 }),
    shape(rect(x + 1, y - h * 0.62, 6, 6), LAMP, 0),
  ];
}

export function port(rng: Rng): Scene {
  const shapes: Shape[] = [
    shape(oval(-6, 8, 78, 40, rng, 0.04), SAND, 15),
    shape(oval(-8, 0, 70, 32, rng, 0.06), GRASS, 16, { shade: fromTop(-34, 40) }),
    shape(ribbon([at(10, 22), at(26, 48), at(44, 76)], () => 13), WOOD, 8, { dir: 1.0 }),
  ];
  for (const x of [17, 31, 45]) shapes.push(shape(rect(x - 1.5 + (x - 17) * 0.05, 30 + (x - 17) * 1.25, 3.4, 9), WOOD, 0, { shade: () => 0.9 }));
  shapes.push(...house(-46, 6, 22, 18), ...house(-20, -6, 24, 22), ...house(8, 8, 20, 17));
  // Lighthouse.
  const [tx, ty] = [40, 0];
  shapes.push(
    shape([at(tx - 9, ty), at(tx + 9, ty), at(tx + 5, ty - 52), at(tx - 5, ty - 52)], ['#fffaf0', '#e8d6c0', '#9b8a96'], 0, { shade: () => 0.2 }),
    shape([at(tx - 7.6, ty - 18), at(tx + 7.6, ty - 18), at(tx + 6.6, ty - 30), at(tx - 6.6, ty - 30)], RED, 0, { shade: () => 0.3 }),
    shape(rect(tx - 6, ty - 62, 12, 10), LAMP, 0),
    shape([at(tx - 8, ty - 62), at(tx, ty - 72), at(tx + 8, ty - 62)], RED, 0, { shade: () => 0.5 }),
  );
  return { sea: 'calm', isles: [{ x: -6, y: 8, rx: 78, ry: 40 }, { x: 28, y: 50, rx: 18, ry: 26, swirl: false }], shapes };
}

export function plateau(rng: Rng): Scene {
  const top = oval(0, -34, 62, 24, rng, 0.07, 18);
  const front = top.filter((p) => p.y >= -36).sort((a, b) => b.x - a.x);
  const base = front.map((p, i) => at(p.x * 1.08, 40 + Math.sin((i / (front.length - 1)) * Math.PI) * 12 + rng.range(-3, 3))).reverse();
  const wall = [...front, ...base];
  const falls = ribbon([at(-16, -14), at(-17, 12), at(-18, 50)], (t) => 9 + t * 6);
  const shapes = [
    shape(wall, ROCK_RAMP, 13, { dir: Math.PI / 2, shade: (p) => (p.x + 64) / 130 + rng.range(-0.05, 0.05) }),
    shape(top, GRASS, 16, { shade: (p) => (p.x + 60) / 160 + (p.y + 58) / 120 }),
    shape(falls, ['#f4fdff', '#bfeee8', '#62c2b0'], 10, { dir: Math.PI / 2 }),
  ];
  for (const [x, y, r] of [[18, -42, 10], [30, -34, 8], [-34, -40, 9]] as const) {
    shapes.push(shape(oval(x, y, r, r * 0.8, rng, 0.1, 10), LEAF, 0, { shade: () => 0.45 }));
  }
  return { sea: 'calm', isles: [{ x: 0, y: 42, rx: 68, ry: 20 }], shapes };
}

export function shallows(rng: Rng): Scene {
  const star: Point[] = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const r = i % 2 ? 4 : 11;
    return at(34 + Math.cos(a) * r, -34 + Math.sin(a) * r);
  });
  return {
    sea: 'shallow',
    isles: [{ x: -18, y: 18, rx: 44, ry: 14 }],
    shapes: [
      shape(oval(40, 44, 34, 13, rng, 0.1), ['#f2edc6', '#cfe6c4', '#9fd6c0'], 16),
      shape(oval(-18, 18, 44, 14, rng, 0.08), SAND, 14),
      shape(oval(-48, -40, 10, 6, rng, 0.15, 9), ROCK_RAMP, 0, { shade: () => 0.5 }),
      shape(oval(-28, 12, 7, 4.5, rng, 0.15, 9), ROCK_RAMP, 0, { shade: () => 0.6 }),
      shape(star, ['#ffb08a', '#ff7f6b', '#c0404f'], 0, { shade: () => 0.4 }),
    ],
  };
}

/** Ships face right and sit in a calm sea. */
export function sloop(): Scene {
  const hull = [at(-52, 2), at(52, -2), at(64, -10), at(54, 10), at(38, 22), at(0, 26), at(-38, 22), at(-54, 8)];
  const main = [at(2, -86), at(-38, -72), at(-48, -40), at(-50, -6), at(-20, -4), at(2, -4)];
  const jib = [at(10, -84), at(30, -44), at(68, -10), at(12, -6)];
  return {
    sea: 'calm',
    isles: [{ x: 4, y: 22, rx: 62, ry: 8, swirl: false }],
    shapes: [
      shape(main, SAIL, 22, { dir: Math.PI / 2, shade: (p) => 0.6 - (p.x + 50) / 120 }),
      shape(jib, SAIL, 22, { dir: Math.PI / 2, shade: (p) => (p.x - 10) / 90 }),
      shape(hull, HULL, 13, { shade: fromTop(-6, 26) }),
      shape(ribbon([at(-53, 5), at(52, 1), at(62, -7)], () => 4), RED, 0, { shade: () => 0.25 }),
      shape(rect(4, -100, 4, 102), WOOD, 0, { shade: () => 0.6 }),
      shape([at(8, -100), at(30, -96), at(27, -88), at(8, -90)], ['#2b2446', '#140f26'], 0),
      shape(oval(18, -94, 2.6, 2.4), BONE, 0, { shade: () => 0 }),
    ],
    lines: [[at(6, -96), at(66, -9)], [at(6, -96), at(-52, 2)], [at(-38, -72), at(6, -96)]],
  };
}

export function galleon(): Scene {
  const hull = [at(-66, -26), at(-44, -22), at(-40, -6), at(48, -6), at(70, -16), at(60, 8), at(40, 22), at(-30, 26), at(-58, 18), at(-68, 0)];
  const shapes: Shape[] = [];
  const sails: Shape[] = [];
  for (const [x, h] of [[-34, 84], [4, 102], [38, 80]] as const) {
    shapes.push(shape(rect(x - 2, -6 - h, 4, h), WOOD, 0, { shade: () => 0.6 }));
    for (const [from, to, w] of [[0.95, 0.62, 30], [0.6, 0.16, 38]] as const) {
      const [y0, y1] = [-6 - h * from, -6 - h * to];
      const bulge = (y1 - y0) * 0.18;
      sails.push(shape([at(x - w / 2, y0), at(x + w / 2, y0), at(x + w / 2 + 3, y1), at(x + w / 4, y1 + bulge), at(x - w / 4, y1 + bulge), at(x - w / 2 - 3, y1)], SAIL, 20, { dir: Math.PI / 2, shade: (p) => (p.x - x + w / 2) / w * 0.8 }));
    }
    shapes.push(shape([at(x + 2, -6 - h), at(x + 22, -2 - h), at(x + 2, 2 - h)], RED, 0, { shade: () => 0.3 }));
  }
  return {
    sea: 'calm',
    isles: [{ x: 0, y: 22, rx: 70, ry: 9, swirl: false }],
    shapes: [
      ...shapes,
      ...sails,
      shape([at(52, -84), at(84, -14), at(54, -12)], SAIL, 22, { dir: Math.PI / 2, shade: (p) => (p.x - 50) / 40 }),
      shape(hull, HULL, 13, { shade: fromTop(-26, 26) }),
      shape(ribbon([at(-66, -2), at(0, 2), at(62, -4)], () => 3.4), GOLD, 0, { shade: () => 0.2 }),
      shape(ribbon([at(-62, 10), at(0, 14), at(56, 6)], () => 3), GOLD, 0, { shade: () => 0.5 }),
      ...[-44, -24, -4, 16, 36].map((x) => shape(rect(x, 4 + Math.abs(x) * 0.02, 6, 5), HOLE, 0)),
      shape(rect(-64, -22, 18, 7), LAMP, 0),
    ],
    lines: [[at(4, -108), at(84, -14)], [at(-34, -90), at(-66, -26)], [at(4, -108), at(-34, -90)], [at(38, -86), at(70, -16)]],
  };
}

export const SUBJECTS = [
  { id: 'atoll', name: 'Atoll', make: atoll },
  { id: 'storm', name: 'Stormy sea', make: storm },
  { id: 'skull', name: 'Skull island', make: skull },
  { id: 'port', name: 'Port', make: port },
  { id: 'plateau', name: 'Rock plateau', make: plateau },
  { id: 'shallow', name: 'Shallow sea', make: shallows },
  { id: 'sloop', name: 'Pirate sloop', make: sloop },
  { id: 'galleon', name: 'Galleon', make: galleon },
] as const;

export const SEA_ONLY: Scene = { sea: 'calm', isles: [], shapes: [] };
export { P };
