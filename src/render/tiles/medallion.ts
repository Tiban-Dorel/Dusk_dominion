import type { Rng } from '../../engine/rng';
import { num, polygon } from '../shapes';
import { inHex, LEAD, pane, rim, seaPanes, shards } from '../glass/glass';
import { at, fromTop, leafWidth, oval, rect, ribbon, curve, flat, shape, type Shape } from '../glass/shapes';
import type { Point } from '../layout';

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
export const DEEP = ['#36a5a8', '#1f7596', '#17497f', '#12285e'];

export const DARK_DEEP = ['#1f7596', '#17497f', '#12285e', '#0b1636'];

export const SAND = ['#fbe6b0', '#e8bf82', '#c99262', '#8d5a4f'];

export const WET_SAND = ['#e0bd84', '#a8805a', '#6e5045'];

export const KELP = ['#f0cf6a', '#b39a3e', '#6f7432', '#3d4a2c'];

export const MARBLE = ['#fffaf0', '#e6e2d6', '#b4c2c6', '#74879a'];

export const MOSSY = ['#e3e8cc', '#b3c0a0', '#7b8d7c', '#4b5a5c'];

export const WOOD = ['#c48654', '#8a5444', '#4f2f3a'];

export const GOLD = ['#fff3a8', '#ffd04a', '#e09a3a'];

export const GHOST = ['#f0fff4', '#b4f4d0', '#62c79e'];

export const FOAM = ['#fffaf0', '#e9f4ea'];

export const VOID = ['#1a1530', '#0b0a1a'];

export const full = (colors: readonly string[], grain: number, top = -R - 14, bottom = R + 14) =>
  shape(oval(0, 0, R + 14, R + 14, undefined, 0, 28), colors, grain, { shade: fromTop(top, bottom) });

export const band = (y0: number, y1: number, colors: readonly string[], grain: number) =>
  shape(rect(-R - 14, y0, 2 * R + 28, y1 - y0), colors, grain, { shade: fromTop(y0, y1) });

export function fish(x: number, y: number, s: number, flip: number, colors: readonly string[]): Shape[] {
  return [
    shape([at(x - flip * 5 * s, y), at(x - flip * 11 * s, y - 4.5 * s), at(x - flip * 10 * s, y), at(x - flip * 11 * s, y + 4.5 * s)], colors, 0, flat(0.6)),
    shape(oval(x, y, 7 * s, 3.6 * s, undefined, 0, 12), colors, 0, flat(0.2)),
  ];
}

export const bubbles = (rng: Rng, n: number, x: number, y: number) =>
  Array.from({ length: n }, (_, i) => shape(oval(x + rng.range(-6, 6), y - i * 9, 2.2 + i * 0.4, 2.2 + i * 0.4, undefined, 0, 10), FOAM, 0, flat(0)));

/** A leaf cut down its midrib into a lit half and a shaded half. */
export function leaf(line: Point[], width: number, colors: readonly string[]): Shape[] {
  const pts = ribbon(line, leafWidth(width));
  const n = line.length;
  const [one, two] = [pts.slice(0, n), pts.slice(n)];
  return [shape([...one, ...[...line].reverse()], colors, 0, flat(0.15)), shape([...[...line].reverse(), ...two.reverse()].reverse(), colors, 0, flat(0.7))];
}

export function frond(rng: Rng, x: number, bottom: number, top: number, w: number): Shape[] {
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

const LEAF = ['#c4dc72', '#7fae55', '#447348'];

const TRUNK = ['#d39b62', '#9a6448', '#5c3a3e'];

/** The shared glass sea, with the subject's window set in the middle. */
export function drawMedallion(center: Point, rng: Rng, m: Medallion | null): string {
  let out = seaPanes(center);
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
  return inHex(out) + rim();
}
