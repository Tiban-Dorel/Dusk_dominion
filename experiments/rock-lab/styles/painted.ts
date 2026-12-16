import type { Rng } from '../../../src/engine/rng';
import type { Point } from '../../../src/render/layout';
import { PALETTE as P } from '../../../src/render/palette';
import { polygon } from '../../../src/render/shapes';
import { SEAS, type Scene, type Shape } from '../scenes';
import { litFromLeft } from './glass';
import { inHex, noise, outline, ramp, rim, ROCK_RAMP, smoothOpen, spire, type Style } from '../kit';

const SEA = ['#101c45', P.seaDeep, '#1c4a78', P.seaLight, '#4b9aa5', '#9fd0c0'];

export const painted: Style = {
  id: 'painted',
  name: 'Painted swirl',
  how: 'Hundreds of brush strokes follow a current that bends and curls around the rock.',
  draw(center, rng, rock) {
    const eye = { x: 0, y: 40 };
    const spin = rng.next() < 0.5 ? 1 : -1;
    /** Direction of the current. World-based far out, circling close to the rock. */
    const flow = (p: Point): number => {
      const [x, y] = [p.x + center.x, p.y + center.y];
      const open = (noise(x / 75, y / 60, 21) - 0.5) * 4.2;
      if (!rock) return open;
      const [dx, dy] = [p.x - eye.x, (p.y - eye.y) * 1.6];
      const pull = Math.max(0, Math.min(1, (88 - Math.hypot(dx, dy)) / 34));
      const round = Math.atan2(dx * spin * 0.62, -dy * spin);
      return Math.atan2(Math.sin(open) * (1 - pull) + Math.sin(round) * pull, Math.cos(open) * (1 - pull) + Math.cos(round) * pull);
    };
    let out = `<path d="M-110-100H110V100H-110Z" fill="${P.seaDeep}"/>`;
    const stroke = (p: Point[], color: string, w: number) =>
      `<path d="${smoothOpen(p)}" stroke="${color}" stroke-width="${w.toFixed(1)}"/>`;
    out += '<g fill="none" stroke-linecap="round">';
    for (let i = 0; i < 560; i++) {
      let p = { x: rng.range(-100, 100), y: rng.range(-90, 90) };
      const line = [p];
      const len = rng.range(4, 7.5) * (i < 200 ? 1.5 : 1);
      for (let k = 0; k < 3; k++) {
        const a = flow(p);
        p = { x: p.x + Math.cos(a) * len, y: p.y + Math.sin(a) * len };
        line.push(p);
      }
      const m = line[1]!;
      const d = rock ? Math.hypot(m.x - eye.x, (m.y - eye.y) * 1.6) : 999;
      let t = noise((m.x + center.x) / 34, (m.y + center.y) / 20, 8) * 0.8 + rng.range(-0.14, 0.14);
      t = Math.max(t, 1.25 - d / 60 + rng.range(-0.2, 0.1));
      let color = ramp(SEA, t);
      if (i > 200 && rng.next() < (d < 48 ? 0.5 : 0.035)) color = d < 48 ? P.foam : P.sun;
      out += stroke(line, color, i < 200 ? rng.range(5, 8) : rng.range(1.6, 4));
    }
    if (rock) {
      const s = spire(rng, 5, 66, 114, 46);
      out += `<path d="${polygon(outline(s))}" fill="${P.rockDark}" stroke="${P.rockDeep}" stroke-width="5" stroke-linejoin="round"/>`;
      for (let i = 0; i < 230; i++) {
        const fr = rng.range(0, 1) ** 1.25 * 5.6;
        const u = rng.range(0.05, 0.95);
        const at = (f: number, uu: number): Point => {
          const r = Math.min(5, Math.max(0, Math.floor(f)));
          const pick = (row: Point[]) => {
            const c = Math.min(3, Math.floor(uu * 4));
            const k = uu * 4 - c;
            return { x: row[c]!.x + (row[c + 1]!.x - row[c]!.x) * k, y: row[c]!.y + (row[c + 1]!.y - row[c]!.y) * k };
          };
          const [a, b] = [pick(s[r]!), pick(s[r + 1]!)];
          return { x: a.x + (b.x - a.x) * (f - r), y: a.y + (b.y - a.y) * (f - r) };
        };
        const drift = rng.range(-0.06, 0.1);
        const line = [at(fr + 0.35, u), at(fr, Math.min(0.97, Math.max(0.03, u + drift / 2))), at(Math.max(0, fr - 0.35), Math.min(0.97, Math.max(0.03, u + drift)))];
        const shade = u * 1.15 - 0.12 + rng.range(-0.17, 0.17) + (fr < 0.8 ? 0.12 : 0);
        const accent = rng.next();
        const color = accent < 0.05 ? '#5c8fa0' : accent < 0.12 && u < 0.4 ? P.sun : ramp(ROCK_RAMP, shade);
        out += stroke(line, color, rng.range(1.8, 4.2));
      }
      for (let i = 0; i < 46; i++) {
        const a = rng.range(0.02, 0.98) * Math.PI;
        const p = { x: eye.x + Math.cos(a) * rng.range(33, 40), y: 45 + Math.sin(a) * rng.range(8, 15) };
        const q = { x: p.x - Math.sin(a) * 8 * spin, y: p.y + Math.cos(a) * 3.4 * spin };
        out += stroke([p, q], rng.next() < 0.75 ? P.foam : P.crest, rng.range(1.8, 3.8));
      }
    }
    return inHex(`${out}</g>`) + rim();
  },
};

let clips = 0;
const brush = (p: Point[], color: string, w: number) => `<path d="${smoothOpen(p)}" stroke="${color}" stroke-width="${w.toFixed(1)}"/>`;
const reach = (p: Point, i: { x: number; y: number; rx: number; ry: number }) =>
  (Math.hypot((p.x - i.x) / i.rx, (p.y - i.y) / i.ry) - 1) * ((i.rx + i.ry) / 2);

function inside(p: Point, poly: readonly Point[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i]!, poly[j]!];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

/** Fills a shape with strokes, clipped to its outline, then rims it in its darkest colour. */
function daub(s: Shape, rng: Rng): string {
  const shade = s.shade ?? litFromLeft(s.pts);
  const d = polygon(s.pts);
  const xs = s.pts.map((p) => p.x);
  const ys = s.pts.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  const g = s.grain || Math.max(4, Math.min(x1 - x0, y1 - y0) / 1.6);
  const id = `pc${++clips}`;
  let out = `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><path d="${d}" fill="${ramp(s.colors, shade(c) + 0.1)}"/>`;
  const count = Math.max(4, Math.round((((x1 - x0) * (y1 - y0)) / (g * g)) * 5));
  for (let i = 0; i < count; i++) {
    const p = { x: rng.range(x0, x1), y: rng.range(y0, y1) };
    if (!inside(p, s.pts) && rng.next() < 0.8) continue;
    const a = (s.dir ?? 0) + rng.range(-0.35, 0.35);
    const len = g * rng.range(0.35, 0.6);
    const line = [-1, 0, 1].map((k) => ({ x: p.x + Math.cos(a + k * 0.15) * len * k, y: p.y + Math.sin(a + k * 0.15) * len * k }));
    const accent = rng.next() < 0.04 ? P.sun : ramp(s.colors, shade(p) + rng.range(-0.16, 0.16));
    out += brush(line, accent, Math.max(1.4, g * rng.range(0.22, 0.36)));
  }
  return `${out}</g><path d="${d}" fill="none" stroke="${s.colors.at(-1)}" stroke-width="1.6" stroke-linejoin="round" opacity=".85"/>`;
}

export function paintScene(center: Point, rng: Rng, scene: Scene): string {
  const sea = SEAS[scene.sea];
  const wind = scene.sea === 'storm' ? 4 : 0;
  const swirls = scene.isles.filter((i) => i.swirl !== false);
  const near = (p: Point) => Math.min(99, ...scene.isles.map((i) => reach(p, i)));
  const flow = (p: Point): number => {
    const [x, y] = [p.x + center.x, p.y + center.y];
    const open = (noise(x / 75, y / 60, 21) - 0.5) * (wind ? 2.4 : 4.2) + (wind ? 0.5 + Math.sin(x / 40 + y / 25) * 0.9 : 0);
    let best = open;
    let pull = 0;
    for (const i of swirls) {
      const k = Math.max(0, Math.min(1, (38 - reach(p, i)) / 30));
      if (k <= pull) continue;
      pull = k;
      const [dx, dy] = [(p.x - i.x) / i.rx, (p.y - i.y) / i.ry];
      const round = Math.atan2(dx * i.rx * 0.6, -dy * i.ry);
      best = Math.atan2(Math.sin(open) * (1 - k) + Math.sin(round) * k, Math.cos(open) * (1 - k) + Math.cos(round) * k);
    }
    return best;
  };
  let out = `<path d="M-110-100H110V100H-110Z" fill="${sea[1]}"/><g fill="none" stroke-linecap="round">`;
  for (let i = 0; i < 560; i++) {
    let p = { x: rng.range(-100, 100), y: rng.range(-90, 90) };
    const line = [p];
    const len = rng.range(4, 7.5) * (i < 200 ? 1.5 : 1) * (wind ? 1.3 : 1);
    for (let k = 0; k < 3; k++) {
      const a = flow(p);
      p = { x: p.x + Math.cos(a) * len, y: p.y + Math.sin(a) * len };
      line.push(p);
    }
    const m = line[1]!;
    const d = near(m);
    let t = noise((m.x + center.x) / 34, (m.y + center.y) / 20, 8) * 0.8 + rng.range(-0.14, 0.14);
    t = Math.max(t, 1.15 - d / 45 + rng.range(-0.2, 0.1));
    let color = ramp(sea, t);
    if (i > 200) {
      if (d < 9 && rng.next() < 0.6) color = P.foam;
      else if (wind && rng.next() < 0.1) color = '#e9ecf7';
      else if (!wind && rng.next() < 0.03) color = P.sun;
    }
    out += brush(line, color, i < 200 ? rng.range(5, 8) : rng.range(1.6, 4));
  }
  for (const s of scene.shapes) out += daub(s, rng);
  for (const l of scene.lines ?? []) out += brush(l, '#2b2446', 1.4);
  if (scene.rain) {
    for (let i = 0; i < 60; i++) {
      const [x, y] = [rng.range(-110, 100), rng.range(-50, 90)];
      out += brush([{ x, y }, { x: x - 5, y: y + 14 }], rng.next() < 0.5 ? '#c9d3f0' : '#7f8ab8', rng.range(1, 2));
    }
  }
  return inHex(`${out}</g>`) + rim();
}
