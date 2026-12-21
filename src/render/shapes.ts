import type { Rng } from '../engine/rng';
import type { Point } from './layout';

/** Short numbers keep the generated SVG small. */
export const num = (n: number): string => String(Math.round(n * 10) / 10 + 0);
export const pt = (p: Point): string => `${num(p.x)} ${num(p.y)}`;

/** An open path through the points. */
export const polyline = (points: readonly Point[]): string => `M${points.map(pt).join('L')}`;
export const polygon = (points: readonly Point[]): string => `${polyline(points)}Z`;

/** Smooth closed curve through every point (Catmull-Rom as cubic Béziers). */
export function smoothClosed(points: readonly Point[]): string {
  const n = points.length;
  const at = (i: number) => points[(i + n) % n]!;
  let d = `M${pt(at(0))}`;
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = { x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 };
    const c2 = { x: c.x - (e.x - b.x) / 6, y: c.y - (e.y - b.y) / 6 };
    d += `C${pt(c1)} ${pt(c2)} ${pt(c)}`;
  }
  return `${d}Z`;
}

/** An organic outline around the origin; scale it to get nested depth contours. */
export function blob(rng: Rng, radius: number, wobble: number, lobes = 10): Point[] {
  const turn = rng.range(0, Math.PI * 2);
  return Array.from({ length: lobes }, (_, i) => {
    const angle = turn + (i / lobes) * Math.PI * 2;
    const r = radius * (1 + rng.range(-wobble, wobble));
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
  });
}

export const transform = (points: readonly Point[], sx: number, sy = sx, dx = 0, dy = 0): Point[] =>
  points.map((p) => ({ x: p.x * sx + dx, y: p.y * sy + dy }));

/** Hexagon with softened corners, centred on the origin. */
export function hexPath(size: number, corner = 0): string {
  const v = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3;
    return { x: Math.cos(a) * size, y: Math.sin(a) * size };
  });
  if (corner === 0) return polygon(v);
  const toward = (a: Point, b: Point) => ({
    x: a.x + ((b.x - a.x) * corner) / size,
    y: a.y + ((b.y - a.y) * corner) / size,
  });
  const parts = v.map((p, i) => {
    const before = toward(p, v[(i + 5) % 6]!);
    const after = toward(p, v[(i + 1) % 6]!);
    return `${i === 0 ? 'M' : 'L'}${pt(before)}Q${pt(p)} ${pt(after)}`;
  });
  return `${parts.join('')}Z`;
}
