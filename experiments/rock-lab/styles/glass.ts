import type { Rng } from '../../../src/engine/rng';
import type { Point } from '../../../src/render/layout';
import { PALETTE as P } from '../../../src/render/palette';
import { polygon } from '../../../src/render/shapes';
import { SEAS, type Scene, type Shape } from '../scenes';
import { inHex, lattice, mix, noise, outline, ramp, rim, spire, type Style } from '../kit';

export const LEAD = '#0a0d1d';
const SEA = ['#12285e', '#17497f', '#1f7596', '#36a5a8', '#8fdcc6'];
const ROCK = ['#ffcf8f', '#f0916a', '#c25a6c', '#7c3f7d', '#402a68'];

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

export const glass: Style = {
  id: 'glass',
  name: 'Stained glass',
  how: 'Voronoi shards in lead lines. Cells ring the rock, so the light seems to spread from it.',
  defs: `<linearGradient id="pane" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#050818" stop-opacity=".4"/></linearGradient>`,
  draw(center, rng, rock) {
    const heart = { x: 0, y: 36 };
    const sites: Point[] = [];
    const [w, h] = [34, 19];
    for (let r = Math.floor((center.y - 130) / h); r * h < center.y + 130; r++) {
      for (let c = Math.floor((center.x - 150) / w); c * w < center.x + 150; c++) {
        const p = {
          x: (c + (r & 1) / 2 + 0.55 * (lattice(c, r, 1) - 0.5)) * w - center.x,
          y: (r + 0.6 * (lattice(c, r, 2) - 0.5)) * h - center.y,
        };
        if (!rock || Math.hypot(p.x - heart.x, (p.y - heart.y) * 1.7) > 84) sites.push(p);
      }
    }
    if (rock) {
      for (const [radius, n] of [[20, 6], [46, 15], [61, 17], [77, 19]] as const) {
        for (let i = 0; i < n; i++) {
          const a = ((i + (radius === 61 ? 0.5 : 0) + rng.range(-0.12, 0.12)) / n) * Math.PI * 2;
          sites.push({ x: heart.x + Math.cos(a) * radius, y: heart.y + (Math.sin(a) * radius) / 1.7 });
        }
      }
    }
    let out = '';
    const pane = (d: string, fill: string, lead = 2.2) =>
      `<path d="${d}" fill="${fill}"/><path d="${d}" fill="url(#pane)" stroke="${LEAD}" stroke-width="${lead}" stroke-linejoin="round"/>`;
    for (const s of sites) {
      if (Math.abs(s.x) > 125 || Math.abs(s.y) > 112) continue;
      const [wx, wy] = [s.x + center.x, s.y + center.y];
      const d = Math.hypot(s.x - heart.x, (s.y - heart.y) * 1.7);
      let t = noise(wx / 55, wy / 30, 3) * 0.62 + lattice(Math.round(wx), Math.round(wy), 4) * 0.12;
      if (rock) t = Math.max(t, 1.4 - d / 72);
      let fill = ramp(SEA, t);
      // A few panes catch the sunset.
      if (d > 70 && lattice(Math.round(wx), Math.round(wy), 6) > 0.91) fill = mix('#ffb066', '#e0609a', lattice(Math.round(wy), 2));
      if (rock && d < 54) fill = P.foam;
      out += pane(polygon(cell(s, sites)), fill);
    }
    if (rock) {
      const s = spire(rng, 4, 68, 116, 46);
      const rows = [0, 2, 3, 4, 6].map((i) => s[i]!);
      for (let r = 0; r < rows.length - 1; r++) {
        for (let c = 0; c < 3; c++) {
          const [a, b, d, e] = [rows[r]![c]!, rows[r]![c + 1]!, rows[r + 1]![c + 1]!, rows[r + 1]![c]!];
          const tone = (k: number) => ramp(ROCK, [0.14, 0.45, 0.86][c]! + k + rng.range(-0.1, 0.1));
          if (r < 3 && rng.next() < 0.7) out += pane(polygon([a, b, d]), tone(0.06)) + pane(polygon([a, d, e]), tone(-0.06));
          else out += pane(polygon(r === 3 ? [a, b, d] : [a, b, d, e]), tone(0));
        }
      }
      out += `<path d="${polygon(outline(rows))}" fill="none" stroke="${LEAD}" stroke-width="3.6" stroke-linejoin="round"/>`;
    }
    return inHex(out) + rim(LEAD, 4.5);
  },
};

export const pane = (d: string, fill: string, lead = 2.2) =>
  `<path d="${d}" fill="${fill}"/><path d="${d}" fill="url(#pane)" stroke="${LEAD}" stroke-width="${lead}" stroke-linejoin="round"/>`;

/** Rough distance outside an isle's waterline; negative inside. */
const reach = (p: Point, i: { x: number; y: number; rx: number; ry: number }) =>
  (Math.hypot((p.x - i.x) / i.rx, (p.y - i.y) / i.ry) - 1) * ((i.rx + i.ry) / 2);

export const litFromLeft = (pts: readonly Point[]) => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [x0, w, y0, h] = [Math.min(...xs), Math.max(...xs) - Math.min(...xs) || 1, Math.min(...ys), Math.max(...ys) - Math.min(...ys) || 1];
  return (p: Point) => ((p.x - x0) / w) * 0.75 + ((p.y - y0) / h) * 0.3;
};

/** A shape cut into shards along a Voronoi pattern of its own. */
export function shards(s: Shape, rng: Rng): string {
  const shade = s.shade ?? litFromLeft(s.pts);
  const whole = polygon(s.pts);
  let out = '';
  if (s.grain === 0) {
    const c = s.pts.reduce((a, p) => ({ x: a.x + p.x / s.pts.length, y: a.y + p.y / s.pts.length }), { x: 0, y: 0 });
    return pane(whole, ramp(s.colors, shade(c)), 1.8);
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
    out += pane(polygon(shard), ramp(s.colors, shade(c) + rng.range(-0.12, 0.12)), 1.7);
  }
  return out + `<path d="${whole}" fill="none" stroke="${LEAD}" stroke-width="3" stroke-linejoin="round"/>`;
}

export const glassScene = (center: Point, rng: Rng, scene: Scene): string => inHex(glassBody(center, rng, scene)) + rim(LEAD, 4.5);

export function glassBody(center: Point, rng: Rng, scene: Scene): string {
  const sea = SEAS[scene.sea];
  const near = (p: Point) => Math.min(99, ...scene.isles.map((i) => reach(p, i)));
  const sites: Point[] = [];
  const [w, h] = [34, 19];
  for (let r = Math.floor((center.y - 130) / h); r * h < center.y + 130; r++) {
    for (let c = Math.floor((center.x - 150) / w); c * w < center.x + 150; c++) {
      const p = {
        x: (c + (r & 1) / 2 + 0.55 * (lattice(c, r, 1) - 0.5)) * w - center.x,
        y: (r + 0.6 * (lattice(c, r, 2) - 0.5)) * h - center.y,
      };
      if (near(p) > 40) sites.push(p);
    }
  }
  for (const isle of scene.isles) {
    for (const off of [6, 17, 29]) {
      const [rx, ry] = [isle.rx + off, isle.ry + off * 0.62];
      const n = Math.round((Math.PI * (rx + ry)) / 14);
      for (let i = 0; i < n; i++) {
        const a = ((i + (off === 17 ? 0.5 : 0) + rng.range(-0.12, 0.12)) / n) * Math.PI * 2;
        const p = { x: isle.x + Math.cos(a) * rx, y: isle.y + Math.sin(a) * ry };
        if (near(p) > off - 4) sites.push(p);
      }
    }
  }
  let out = '';
  for (const s of sites) {
    if (Math.abs(s.x) > 125 || Math.abs(s.y) > 112) continue;
    const [wx, wy] = [s.x + center.x, s.y + center.y];
    const d = near(s);
    let t = noise(wx / 55, wy / 30, 3) * 0.62 + lattice(Math.round(wx), Math.round(wy), 4) * 0.12;
    t = Math.max(t, 1.25 - d / 50);
    let fill = ramp(sea, t);
    const pick = lattice(Math.round(wx), Math.round(wy), 6);
    if (scene.sea === 'storm' && pick > 0.9) fill = mix('#c9d0ea', '#7f8ab8', lattice(Math.round(wy), 7));
    else if (scene.sea !== 'storm' && d > 40 && pick > 0.968) fill = mix('#ffb066', '#e0609a', lattice(Math.round(wy), 2));
    if (d < 9) fill = P.foam;
    out += pane(polygon(cell(s, sites)), fill);
  }
  for (const s of scene.shapes) out += shards(s, rng);
  for (const l of scene.lines ?? []) out += `<path d="M${l.map((p) => `${p.x} ${p.y}`).join('L')}" stroke="${LEAD}" stroke-width="1.8" stroke-linecap="round"/>`;
  if (scene.rain) {
    let d = '';
    for (let i = 0; i < 26; i++) {
      const [x, y] = [rng.range(-110, 100), rng.range(-40, 90)];
      d += `M${x.toFixed(1)} ${y.toFixed(1)}l-7 18`;
    }
    out += `<path d="${d}" stroke="#c9d3f0" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>`;
  }
  return out;
}
