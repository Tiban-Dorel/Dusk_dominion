import { createRng } from '../../../src/engine/rng';
import type { Point } from '../../../src/render/layout';
import { PALETTE as P } from '../../../src/render/palette';
import { inHex, lattice, noise, ramp, rgb, rim, ROCK_RAMP, type Style } from '../kit';

/**
 * A small ray marcher. The rock is a real height field seen from the south at
 * an angle, lit by one low sun, then baked to an image.
 */
type Plane = readonly [nx: number, ny: number, steep: number];
interface Peak { x: number; y: number; h: number; planes: Plane[] }
const TILT = 0.82;
const SUN = { x: -0.68, y: 0.3, z: 0.62 };
const TOP = 118;

function rockHeight(seed: number): (x: number, y: number) => number {
  const rng = createRng(seed);
  const peak = (x: number, y: number, h: number, r: number): Peak => {
    const n = rng.int(5, 7);
    const turn = rng.range(0, 6.3);
    const planes = Array.from({ length: n }, (_, i): Plane => {
      const a = turn + ((i + rng.range(-0.25, 0.25)) / n) * Math.PI * 2;
      return [Math.cos(a), Math.sin(a), (h / r) * rng.range(0.85, 1.2)];
    });
    return { x, y, h, planes };
  };
  const side = rng.next() < 0.5 ? -1 : 1;
  // Buttresses lean on the main spire, so it stays one rock.
  const peaks = [
    peak(side * -3, 22, 116, 27),
    peak(side * 14, 27, 72, 21),
    peak(side * -17, 29, 46, 18),
    peak(side * 3, 35, 32, 19),
  ];
  return (x, y) => {
    if (x * x + (y - 26) ** 2 > 3200) return -20;
    let best = -20;
    for (const p of peaks) {
      let h = p.h;
      for (const [nx, ny, steep] of p.planes) h = Math.min(h, p.h * 1.04 - ((x - p.x) * nx + (y - p.y) * ny) * steep);
      best = Math.max(best, h);
    }
    if (best <= -20) return -20;
    // Ledges and weathering.
    const ledge = Math.abs(((best / 13 + noise(x / 14, y / 14, seed) * 1.2) % 1) - 0.5);
    return best + ledge * 5 + (noise(x / 7, y / 7, seed + 1) - 0.5) * 5;
  };
}

/** Samples a slow function once on a grid over the tile, then interpolates. */
function tabulate(f: (x: number, y: number) => number, step: number, outside: number): (x: number, y: number) => number {
  const n = Math.ceil(240 / step) + 2;
  const grid = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) grid[j * n + i] = f(i * step - 120, j * step - 120);
  return (x, y) => {
    const [u, v] = [(x + 120) / step, (y + 120) / step];
    if (u < 0 || v < 0 || u >= n - 1 || v >= n - 1) return outside;
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const k = j * n + i;
    const top = grid[k]! + (grid[k + 1]! - grid[k]!) * (u - i);
    const low = grid[k + n]! + (grid[k + n + 1]! - grid[k + n]!) * (u - i);
    return top + (low - top) * (v - j);
  };
}

interface Rock { height: (x: number, y: number) => number; shore: (x: number, y: number) => number }

function makeRock(seed: number): Rock {
  const height = tabulate(rockHeight(seed), 1, -20);
  // Distance to the rock at the waterline, from a few rings of samples.
  const shore = tabulate((x, y) => {
    let d = 34;
    for (let a = 0; a < 6.28; a += 0.3) {
      for (let r = 0; r < d; r += 1.5) if (height(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8) > 0) d = r;
    }
    return d;
  }, 2, 34);
  return { height, shore };
}

type Shade = { kind: 'rock' | 'sea' | 'foam'; light: number };

function trace(sx: number, sy: number, center: Point, rock: Rock | null): Shade {
  const height = rock?.height;
  const lit = (x: number, y: number, z: number): number => {
    if (!height) return 1;
    let near = 1;
    for (let t = 3; t < 120; t += 3.5) {
      const zz = z + SUN.z * t;
      if (zz > TOP) break;
      const gap = zz - height(x + SUN.x * t, y + SUN.y * t);
      if (gap < 0) return 0;
      near = Math.min(near, (gap * 6) / t);
    }
    return near;
  };
  if (height) {
    for (let z = TOP; z > 0; z -= 1.3) {
      const y = sy + z * TILT;
      if (height(sx, y) < z) continue;
      const e = 1.6;
      const gx = (height(sx + e, y) - height(sx - e, y)) / (2 * e);
      const gy = (height(sx, y + e) - height(sx, y - e)) / (2 * e);
      const len = Math.hypot(gx, gy, 1);
      const face = Math.max(0, (-gx * SUN.x - gy * SUN.y + SUN.z) / len);
      const wet = z < 7 ? 0.16 : 0;
      return { kind: 'rock', light: 0.1 + face * 0.95 * (0.25 + 0.75 * lit(sx, y, z)) + (z / TOP) * 0.12 - wet };
    }
  }
  const [wx, wy] = [sx + center.x, sy + center.y];
  const bend = noise(wx / 46, wy / 46, 31) * 5;
  const wave = Math.sin(wy / 6.2 + Math.sin(wx / 23) * 1.4 + bend);
  const chop = noise(wx / 11, wy / 5, 32);
  let light = 0.34 + wave * 0.13 + (chop - 0.5) * 0.34;
  if (height) {
    light -= (1 - lit(sx, sy, 0)) * 0.3;
    const d = rock!.shore(sx, sy);
    const ragged = d + (noise(sx / 13, sy / 9, 33) - 0.5) * 7;
    if (ragged < 6 || (Math.abs(ragged - 15) < 1.1 && noise(sx / 17, sy / 12, 34) > 0.4)) return { kind: 'foam', light: 0.65 + light * 0.6 };
    light += Math.max(0, 1 - d / 34) * 0.42;
  }
  if (chop > 0.86 && wave > 0.8) return { kind: 'foam', light: 0.9 };
  return { kind: 'sea', light };
}

const SEA = [P.night, P.seaDeep, P.seaMid, P.seaLight, P.shoalMid, P.crest];
const ROCK: string[] = [...[...ROCK_RAMP].reverse(), P.sun];
const FOAM = [P.seaLight, P.crest, P.foam, '#fff6ea'];
const RAMPS = { sea: SEA, rock: ROCK, foam: FOAM };
const FULL = { x: 100, y: 88 };

/** Runs `paint` once per pixel and returns the result as an <image>. */
function bake(scale: number, smooth: boolean, paint: (x: number, y: number, i: number, j: number) => readonly number[]): string {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(FULL.x * 2 * scale);
  canvas.height = Math.round(FULL.y * 2 * scale);
  const g = canvas.getContext('2d')!;
  const img = g.createImageData(canvas.width, canvas.height);
  for (let j = 0; j < canvas.height; j++) {
    for (let i = 0; i < canvas.width; i++) {
      const [x, y] = [(i + 0.5) / scale - FULL.x, (j + 0.5) / scale - FULL.y];
      if (Math.abs(x) * 0.866 + Math.abs(y) * 0.5 > 88) continue;
      const c = paint(x, y, i, j);
      img.data.set([c[0]!, c[1]!, c[2]!, 255], (j * canvas.width + i) * 4);
    }
  }
  g.putImageData(img, 0, 0);
  return `<image href="${canvas.toDataURL()}" x="${-FULL.x}" y="${-FULL.y}" width="${FULL.x * 2}" height="${FULL.y * 2}"${smooth ? '' : ' style="image-rendering:pixelated"'}/>`;
}

export const relief: Style = {
  id: 'relief',
  name: 'Sculpted light',
  how: 'A ray-marched 3D rock with true cast shadows, flattened into bands of gouache colour.',
  draw(center, rng, rock) {
    const stone = rock ? makeRock(rng.int(0, 1e6)) : null;
    const table = Object.fromEntries(
      Object.entries(RAMPS).map(([k, r]) => [k, Array.from({ length: 33 }, (_, i) => rgb(ramp(r, i / 32)))]),
    ) as unknown as Record<Shade['kind'], number[][]>;
    const image = bake(2.5, true, (x, y, i, j) => {
      const s = trace(x, y, center, stone);
      const steps = s.kind === 'rock' ? 9 : 8;
      const grain = (lattice(i, j, 50) - 0.5) * 0.03;
      const flat = Math.floor((s.light + grain) * steps) / steps + 0.5 / steps;
      return table[s.kind][Math.round(Math.min(1, Math.max(0, flat)) * 32)]!;
    });
    return inHex(image) + rim();
  },
};

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export const pixel: Style = {
  id: 'pixel',
  name: 'Pixel art',
  how: 'The same 3D rock at 90 pixels wide, dithered down to the game’s own palette.',
  draw(center, rng, rock) {
    const stone = rock ? makeRock(rng.int(0, 1e6)) : null;
    const table = Object.fromEntries(Object.entries(RAMPS).map(([k, r]) => [k, r.map(rgb)])) as unknown as Record<Shade['kind'], number[][]>;
    const image = bake(0.45, false, (x, y, i, j) => {
      const s = trace(x, y, center, stone);
      const colors = table[s.kind];
      const dither = (BAYER[(j % 4) * 4 + (i % 4)]! + 0.5) / 16;
      const f = Math.min(0.999, Math.max(0, s.light)) * (colors.length - 1);
      return colors[Math.min(colors.length - 1, Math.floor(f) + (f % 1 > 0.2 + dither * 0.6 ? 1 : 0))]!;
    });
    return inHex(image) + rim(P.night, 2.5);
  },
};
