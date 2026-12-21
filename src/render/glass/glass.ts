import type { Rng } from '../../engine/rng';
import { HEX_SIZE, type Point } from '../layout';
import { hexPath, polygon } from '../shapes';
import { lattice, mix, noise, ramp } from './color';
import type { Shape } from './shapes';

export const LEAD = '#0a0d1d';

const SEA = ['#12285e', '#17497f', '#1f7596', '#36a5a8', '#8fdcc6'];

/** Gradients and clips the glass needs. Place once inside the map's <svg>. */
export const GLASS_DEFS =
  `<clipPath id="hex-face"><path d="${hexPath(HEX_SIZE - 1.5, 7)}"/></clipPath>` +
  `<linearGradient id="pane" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#050818" stop-opacity=".4"/></linearGradient>`;

/** Voronoi cell of `site`, by cutting a square with each bisector. */
function cell(site: Point, others: readonly Point[], start?: Point[], reach = 8000): Point[] {
  let poly: Point[] = start ?? [[-50, -50], [50, -50], [50, 50], [-50, 50]].map(([x, y]) => ({ x: site.x + x!, y: site.y + y! }));
  for (const o of others) {
    const [dx, dy] = [o.x - site.x, o.y - site.y];
    if (o === site || dx * dx + dy * dy > reach) continue;
    const limit = (o.x * o.x + o.y * o.y - site.x * site.x - site.y * site.y) / 2;
    const side = (p: Point) => p.x * dx + p.y * dy - limit;
    const next: Point[] = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length]!;
      const [sa, sb] = [side(a), side(b)];
      if (sa <= 0) next.push(a);
      if (sa * sb < 0) next.push({ x: a.x + ((b.x - a.x) * sa) / (sa - sb), y: a.y + ((b.y - a.y) * sa) / (sa - sb) });
    });
    poly = next;
  }
  return poly;
}

/** A pane of glass: its colour, then the sheen of `gradient` over it and the lead around it. */
export const pane = (d: string, fill: string, lead = 2.2, gradient = 'pane') =>
  `<path d="${d}" fill="${fill}"/><path d="${d}" fill="url(#${gradient})" stroke="${LEAD}" stroke-width="${lead}" stroke-linejoin="round"/>`;

export const litFromLeft = (pts: readonly Point[]) => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [x0, w, y0, h] = [Math.min(...xs), Math.max(...xs) - Math.min(...xs) || 1, Math.min(...ys), Math.max(...ys) - Math.min(...ys) || 1];
  return (p: Point) => ((p.x - x0) / w) * 0.75 + ((p.y - y0) / h) * 0.3;
};

/** A shape cut into shards along a Voronoi pattern of its own, each pane lit by the `gradient` sheen. */
export function shards(s: Shape, rng: Rng, gradient = 'pane'): string {
  const shade = s.shade ?? litFromLeft(s.pts);
  const whole = polygon(s.pts);
  let out = '';
  if (s.grain === 0) {
    const c = s.pts.reduce((a, p) => ({ x: a.x + p.x / s.pts.length, y: a.y + p.y / s.pts.length }), { x: 0, y: 0 });
    return pane(whole, ramp(s.colors, shade(c)), 1.8, gradient);
  }
  const xs = s.pts.map((p) => p.x);
  const ys = s.pts.map((p) => p.y);
  const g = s.grain;
  const sites: Point[] = [];
  for (let y = Math.min(...ys) - g; y < Math.max(...ys) + g; y += g * 0.8) {
    for (let x = Math.min(...xs) - g; x < Math.max(...xs) + g; x += g) {
      sites.push({ x: x + rng.range(-0.35, 0.35) * g + (Math.round(y / g) % 2) * g * 0.5, y: y + rng.range(-0.3, 0.3) * g });
    }
  }
  for (const site of sites) {
    const shard = cell(site, sites, s.pts, 9 * g * g);
    if (shard.length < 3) continue;
    const c = shard.reduce((a, p) => ({ x: a.x + p.x / shard.length, y: a.y + p.y / shard.length }), { x: 0, y: 0 });
    out += pane(polygon(shard), ramp(s.colors, shade(c) + rng.range(-0.12, 0.12)), 1.7, gradient);
  }
  return out + `<path d="${whole}" fill="none" stroke="${LEAD}" stroke-width="3" stroke-linejoin="round"/>`;
}

/**
 * The open sea that every tile shares. Its cells come from world positions, so
 * they line up across tile edges.
 */
export function seaPanes(center: Point): string {
  const sites: Point[] = [];
  const [w, h] = [34, 19];
  for (let r = Math.floor((center.y - 130) / h); r * h < center.y + 130; r++) {
    for (let c = Math.floor((center.x - 150) / w); c * w < center.x + 150; c++) {
      sites.push({
        x: (c + (r & 1) / 2 + 0.55 * (lattice(c, r, 1) - 0.5)) * w - center.x,
        y: (r + 0.6 * (lattice(c, r, 2) - 0.5)) * h - center.y,
      });
    }
  }
  let out = '';
  for (const s of sites) {
    if (Math.abs(s.x) > 125 || Math.abs(s.y) > 112) continue;
    const [wx, wy] = [s.x + center.x, s.y + center.y];
    let fill = ramp(SEA, noise(wx / 55, wy / 30, 3) * 0.62 + lattice(Math.round(wx), Math.round(wy), 4) * 0.12);
    // A few panes catch the sunset.
    if (lattice(Math.round(wx), Math.round(wy), 6) > 0.985) fill = mix('#ffb066', '#e0609a', lattice(Math.round(wy), 2));
    out += pane(polygon(cell(s, sites)), fill);
  }
  return out;
}

export const inHex = (body: string) => `<g clip-path="url(#hex-face)">${body}</g>`;
/** The lead rim around every tile. */
export const RIM = `<path d="${hexPath(HEX_SIZE - 3.75, 7)}" fill="none" stroke="${LEAD}" stroke-width="4.5"/>`;
