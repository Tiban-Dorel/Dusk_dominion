/** Colour and noise helpers for the glass. Pure functions of their inputs, so tiles repeat exactly. */

export const channels = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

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
