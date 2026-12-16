import type { Rng } from '../../engine/rng';
import type { Point } from '../layout';

/**
 * A tile described once, as flat shapes, so every style can render it its own
 * way. Coordinates are tile-local, with the hex centre at (0, 0).
 */
/**
 * One piece of the design, as a flat polygon. The glass cutter splits it into
 * shards (or keeps it whole when grain is 0) and leads every edge.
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

export const rot = (pts: Point[], a: number, cx = 0, cy = 0, dx = 0, dy = 0) =>
  pts.map((p) => at(cx + dx + (p.x - cx) * Math.cos(a) - (p.y - cy) * Math.sin(a), cy + dy + (p.x - cx) * Math.sin(a) + (p.y - cy) * Math.cos(a)));

export const flat = (shade: number) => ({ shade: () => shade });

export const leafWidth = (w: number) => (t: number) => w * Math.sin(Math.PI * Math.min(0.97, t * 0.94 + 0.03)) ** 0.8;

export const curve = (a: Point, b: Point, bend: number, n = 6) =>
  Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    return at(a.x + dx * t - dy * bend * Math.sin(Math.PI * t), a.y + dy * t + dx * bend * Math.sin(Math.PI * t));
  });
