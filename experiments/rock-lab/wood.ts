import { createRng, type Rng } from '../../src/engine/rng';
import type { Point } from '../../src/render/layout';
import { num, polygon, pt } from '../../src/render/shapes';
import { at, galleon, ribbon, sloop, type Scene } from './scenes';

/** Wooden ship pieces, in four designs from plain toy to carved model. */
const WOODS = {
  maple: ['#f8e3b4', '#e2bb7c', '#b88a50'],
  pine: ['#f4d79c', '#d8ac6a', '#9c6e3e'],
  cherry: ['#e69a6c', '#b4623f', '#6e3426'],
  walnut: ['#ad7d52', '#704830', '#38200f'],
  ebony: ['#544240', '#2a1e1c', '#120c0c'],
} as const;
type Wood = keyof typeof WOODS;
const EDGE = '#2a170c';
const ROPE = '#3a2a22';

const grad = (id: string, colors: readonly string[], x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${colors.map((c, i) => `<stop offset="${(i / (colors.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('')}</linearGradient>`;

export const WOOD_DEFS =
  `<filter id="wood-shadow" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="4" dy="6" stdDeviation="3" flood-color="#04050d" flood-opacity=".7"/></filter>` +
  (Object.keys(WOODS) as Wood[]).map((w) => grad(`w-${w}`, WOODS[w]) + grad(`wd-${w}`, [WOODS[w][2], WOODS[w][0], WOODS[w][1], WOODS[w][2]], 1, 0)).join('') +
  grad('linen', ['#fffaf0', '#f1e4c6', '#c8b08a'], 1, 0.2) +
  grad('sheen', ['#ffffff', '#ffffff', '#000000'], 0, 1).replace(/stop-color="#ffffff"/, 'stop-color="#ffffff" stop-opacity=".35"').replace(/(offset="0.50" stop-color="#ffffff")/, '$1 stop-opacity="0"').replace(/stop-color="#000000"/, 'stop-color="#000000" stop-opacity=".3"');

let ids = 0;
const clip = (d: string) => {
  const id = `wc${++ids}`;
  return [`<clipPath id="${id}"><path d="${d}"/></clipPath>`, `clip-path="url(#${id})"`] as const;
};
const box = (pts: readonly Point[]) => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};

/** Fine wavy grain lines, clipped to the part. */
function grain(d: string, pts: readonly Point[], wood: Wood, dir: 'h' | 'v', rng: Rng, step = 3.6, opacity = 0.4): string {
  const b = box(pts);
  let lines = '';
  const [from, to, a0, a1] = dir === 'h' ? [b.y0, b.y1, b.x0, b.x1] : [b.x0, b.x1, b.y0, b.y1];
  for (let u = from + rng.range(0, step); u < to; u += step * rng.range(0.6, 1.4)) {
    const phase = rng.range(0, 6);
    const amp = rng.range(0.4, 1.4);
    const pts2: string[] = [];
    for (let v = a0 - 4; v <= a1 + 4; v += 6) {
      const w = u + amp * Math.sin(v / 11 + phase);
      pts2.push(dir === 'h' ? `${num(v)} ${num(w)}` : `${num(w)} ${num(v)}`);
    }
    lines += `M${pts2.join('L')}`;
  }
  const [def, use] = clip(d);
  return `${def}<path d="${lines}" ${use} fill="none" stroke="${WOODS[wood][2]}" stroke-width=".6" opacity="${opacity}"/>`;
}

/** Polygon with rounded corners. */
function rounded(pts: readonly Point[], r: number): string {
  const n = pts.length;
  let d = '';
  pts.forEach((p, i) => {
    const [a, b] = [pts[(i + n - 1) % n]!, pts[(i + 1) % n]!];
    const toward = (q: Point) => {
      const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const k = Math.min(r, len / 2) / len;
      return at(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k);
    };
    d += `${i ? 'L' : 'M'}${pt(toward(a))}Q${pt(p)} ${pt(toward(b))}`;
  });
  return `${d}Z`;
}

function part(pts: readonly Point[], wood: Wood, dir: 'h' | 'v', rng: Rng, r = 0, fill?: string): string {
  const d = r ? rounded(pts, r) : polygon(pts);
  return (
    `<path d="${d}" fill="${fill ?? `url(#w-${wood})`}" stroke="${EDGE}" stroke-width="1.3" stroke-linejoin="round"/>` +
    grain(d, pts, wood, dir, rng) +
    `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width=".8" transform="translate(.8 .8)"/>`
  );
}
const rect = (x: number, y: number, w: number, h: number) => [at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h)];
const line = (p: Point[], w = 1, color = ROPE) => `<path d="M${p.map(pt).join('L')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const disc = (wood: Wood, fill?: string) =>
  `<ellipse cx="0" cy="31" rx="72" ry="10" fill="url(#w-${wood})" stroke="${EDGE}" stroke-width="1.3"/>` +
  `<ellipse cx="0" cy="28" rx="68" ry="7.5" fill="${fill ?? `url(#w-${wood})`}" stroke="#fff" stroke-opacity=".3" stroke-width=".8"/>`;

// --- Designs A and D share one chunky toy shape.
interface Toy { hull: Point[]; cabin?: Point[]; masts: [x: number, top: number][]; sails: { pts: Point[]; mast: number }[]; flags: Point[][]; ports: Point[] }
const TOYS: Record<'sloop' | 'galleon', Toy> = {
  sloop: {
    hull: [at(-52, -2), at(58, -8), at(42, 22), at(-42, 22)],
    cabin: rect(-36, -15, 24, 14),
    masts: [[6, -98]],
    sails: [{ pts: [at(2, -86), at(2, -12), at(-42, -12)], mast: 0 }, { pts: [at(13, -86), at(13, -12), at(54, -12)], mast: 0 }],
    flags: [[at(9, -106), at(32, -101), at(9, -95)]],
    ports: [at(-22, 9), at(-2, 9), at(18, 9)],
  },
  galleon: {
    hull: [at(-70, -26), at(-44, -26), at(-42, -8), at(54, -8), at(72, -16), at(56, 22), at(-54, 22), at(-70, 4)],
    masts: [[-34, -86], [4, -102], [40, -82]],
    sails: [[-34, -78, 26], [-34, -50, 32], [4, -94, 30], [4, -60, 38], [40, -74, 26], [40, -46, 32]].map(([x, y, w], i) => ({
      pts: rect(x! - w! / 2, y!, w!, i % 2 ? 30 : 24),
      mast: Math.floor(i / 2),
    })),
    flags: [[at(-31, -92), at(-14, -88), at(-31, -84)], [at(7, -108), at(26, -104), at(7, -100)], [at(43, -88), at(60, -84), at(43, -80)]],
    ports: [at(-30, 8), at(-12, 8), at(6, 8), at(24, 8), at(42, 6)],
  },
};

function toy(kind: 'sloop' | 'galleon', painted: boolean): string {
  const t = TOYS[kind];
  const rng = createRng(kind === 'sloop' ? 3 : 4);
  let out = painted ? disc('maple', '#3a8f8c') + `<path d="M-60 29q6-4 12 0t12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0" fill="none" stroke="#f6ead0" stroke-width="1.6"/>` : disc('walnut');
  for (const [x, top] of t.masts) {
    out += part(rect(x - 3, top, 6, -2 - top), 'walnut', 'v', rng, 3, painted ? '#2f5f9a' : 'url(#wd-walnut)');
    out += `<circle cx="${x}" cy="${top - 1}" r="5" fill="${painted ? '#ffc24a' : 'url(#w-walnut)'}" stroke="${EDGE}" stroke-width="1.2"/>`;
  }
  t.sails.forEach((s, i) => {
    out += part(s.pts, 'maple', 'v', rng, 4, painted ? '#f6e9cc' : undefined);
    if (painted) {
      const b = box(s.pts);
      const [cx, cy] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
      const [def, use] = clip(rounded(s.pts, 4));
      if (kind === 'sloop' && i === 0) {
        out += `<g transform="translate(${num(b.x0 + (b.x1 - b.x0) * 0.62)} ${num(b.y0 + (b.y1 - b.y0) * 0.7)}) scale(.9)" fill="#2a2030">` +
          `<path d="M-9 4L9-4M-9-4L9 4" stroke="#2a2030" stroke-width="3" stroke-linecap="round" transform="translate(0 9)"/>` +
          `<circle r="8"/><rect x="-5" y="4" width="10" height="5" rx="1.5"/><circle cx="-3" cy="-1" r="2.2" fill="#f6e9cc"/><circle cx="3" cy="-1" r="2.2" fill="#f6e9cc"/></g>`;
      } else if (kind === 'sloop') {
        out += `${def}<g ${use}><path d="M0-60L60 0M-10-40L50 20M-20-20L40 40" transform="translate(${b.x0} ${b.y0 + 12})" stroke="#c8403a" stroke-width="4.5"/></g>`;
      } else {
        out += `${def}<rect x="${b.x0}" y="${num(cy - 3.5)}" width="${b.x1 - b.x0}" height="7" fill="#c8403a" ${use}/>`;
        if (i === 3) out += `<path d="M${cx} ${num(cy - 9)}l2.4 6.4h6.6l-5.4 4 2 6.6-5.6-4-5.6 4 2-6.6-5.4-4h6.6z" fill="#ffc24a" stroke="#7a4a16" stroke-width=".6" transform="translate(0 ${-6})"/>`;
      }
    }
  });
  t.flags.forEach((f) => (out += part(f, 'cherry', 'h', rng, 1.5, painted ? (kind === 'sloop' ? '#2a2030' : '#c8403a') : undefined)));
  out += part(t.hull, 'cherry', 'h', rng, 7, painted ? '#c8403a' : undefined);
  if (painted) {
    const b = box(t.hull);
    const [def, use] = clip(rounded(t.hull, 7));
    let scallops = `M${b.x0} 2`;
    for (let x = b.x0; x < b.x1; x += 8) scallops += `q4 5 8 0`;
    out += `${def}<g ${use}><path d="${scallops}" fill="none" stroke="#f6ead0" stroke-width="2.4"/><rect x="${b.x0}" y="13" width="${b.x1 - b.x0}" height="4" fill="#2f5f9a"/>` +
      `<rect x="${b.x0}" y="${b.y0}" width="${b.x1 - b.x0}" height="${b.y1 - b.y0}" fill="url(#sheen)"/></g>`;
  }
  if (t.cabin) out += part(t.cabin, 'maple', 'h', rng, 4, painted ? '#ffc24a' : undefined);
  for (const p of t.ports) out += `<circle cx="${p.x}" cy="${p.y}" r="3.4" fill="${painted ? '#ffc24a' : '#3c2416'}" stroke="${painted ? '#2a2030' : '#e2bb7c'}" stroke-width="1.2"/>`;
  return out;
}

// --- Design B: flat marquetry cut-out, using the scene outlines.
function marquetry(scene: Scene, seed: number): string {
  const rng = createRng(seed);
  const veneer = (c: string): [Wood, 'h' | 'v'] =>
    c === '#fffaf0' ? ['maple', 'v'] : c === '#c48654' ? ['walnut', 'v'] : c === '#a8665a' ? ['walnut', 'h']
    : c === '#ff8a6b' ? ['cherry', 'h'] : c === '#2b2446' ? ['ebony', 'h'] : ['pine', 'h'];
  let thick = '';
  let face = '';
  for (const s of scene.shapes) {
    const d = polygon(s.pts);
    thick += `<path d="${d}"/>`;
    const [wood, dir] = veneer(s.colors[0]!);
    face += `<path d="${d}" fill="url(#w-${wood})" stroke="${EDGE}" stroke-width=".9" stroke-linejoin="round"/>` + grain(d, s.pts, wood, dir, rng, 2.6, 0.5);
  }
  for (const l of scene.lines ?? []) {
    const d = polygon(ribbon(l, () => 2.2));
    thick += `<path d="${d}"/>`;
    face += `<path d="${d}" fill="url(#w-walnut)" stroke="${EDGE}" stroke-width=".6"/>`;
  }
  return `<g transform="translate(2.6 3.4)" fill="#24140a">${thick}</g>${face}<path d="M-30 30h60" stroke="${EDGE}" stroke-width="0"/>`;
}

// --- Design C: a carved model on a display stand.
function sail(x: number, y0: number, y1: number, w: number, seams = 5): string {
  const [l, r] = [x - w / 2, x + w / 2];
  const d = `M${l} ${y0}L${r} ${y0}Q${r + 5} ${(y0 + y1) / 2} ${r + 1} ${y1}Q${x} ${y1 + 8} ${l - 1} ${y1}Q${l - 5} ${(y0 + y1) / 2} ${l} ${y0}Z`;
  const [def, use] = clip(d);
  let seam = '';
  for (let k = 1; k < seams; k++) seam += `M${num(l + (w * k) / seams)} ${y0}q${k < seams / 2 ? -1.5 : 1.5} ${num((y1 - y0) / 2)} 0 ${num(y1 - y0 + 8)}`;
  let reef = '';
  for (let k = 0; k <= 6; k++) reef += `<circle cx="${num(l + 3 + ((w - 6) * k) / 6)}" cy="${y0 + 4}" r=".7"/>`;
  return `<path d="${d}" fill="url(#linen)" stroke="#7a6650" stroke-width="1"/>${def}<path d="${seam}" ${use} fill="none" stroke="#b89e7a" stroke-width=".7"/><g fill="#9a8466">${reef}</g>`;
}
const yard = (x: number, y: number, w: number) => `<rect x="${num(x - w / 2 - 4)}" y="${num(y - 1.4)}" width="${num(w + 8)}" height="2.8" rx="1.4" fill="url(#wd-walnut)" stroke="${EDGE}" stroke-width=".6"/>`;
function shrouds(x: number, top: number, foot: number, spread: number): string {
  const [a, b] = [at(x - spread, foot), at(x + spread * 0.7, foot)];
  let out = line([at(x, top), a], 0.8) + line([at(x, top), b], 0.8);
  for (let t = 0.15; t < 0.95; t += 0.1) {
    const y = top + (foot - top) * t;
    out += line([at(x - spread * t, y), at(x + spread * 0.7 * t, y)], 0.5);
  }
  return out;
}
const pennant = (x: number, y: number, len: number, color: string) =>
  `<path d="M${x} ${y}q${len / 3} -3 ${len / 1.5} 1t${len / 3} 1l-${len / 3} 2q-${len / 3} 2 -${len / 1.5} 1z" fill="${color}" stroke="${EDGE}" stroke-width=".6"/>`;

function stand(rng: Rng): string {
  return (
    part(rect(-30, 18, 6, 14), 'maple', 'v', rng, 1.5) + part(rect(24, 16, 6, 16), 'maple', 'v', rng, 1.5) +
    part([at(-62, 30), at(62, 30), at(66, 38), at(-66, 38)], 'walnut', 'h', rng, 3) +
    `<rect x="-14" y="32" width="28" height="4" rx="1" fill="#e6b155" stroke="${EDGE}" stroke-width=".6"/>`
  );
}

function hullDetail(outline: Point[], rng: Rng, deckY: (x: number) => number, x0: number, x1: number): string {
  const d = polygon(outline);
  const [def, use] = clip(d);
  let planks = '';
  for (let k = 1; k < 9; k++) planks += `M${x0} ${num(deckY(x0) + k * 3.6)}` + Array.from({ length: 12 }, (_, i) => { const x = x0 + ((x1 - x0) * (i + 1)) / 12; return `L${num(x)} ${num(deckY(x) + k * 3.6 + Math.sin(i + k) * 0.3)}`; }).join('');
  const band = (o: number, h: number, fill: string) =>
    `<path d="M${x0} ${num(deckY(x0) + o)}${Array.from({ length: 13 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / 12; return `L${num(x)} ${num(deckY(x) + o)}`; }).join('')}l0 ${h}${Array.from({ length: 13 }, (_, i) => { const x = x1 - ((x1 - x0) * i) / 12; return `L${num(x)} ${num(deckY(x) + o + h)}`; }).join('')}Z" fill="${fill}"/>`;
  return (
    `<path d="${d}" fill="url(#w-walnut)" stroke="${EDGE}" stroke-width="1.3"/>${def}<g ${use}>` +
    band(0, 5, '#d8ac6a') + band(11, 2.4, '#38200f') + band(17, 2, '#38200f') +
    `<path d="${planks}" fill="none" stroke="#2a170c" stroke-width=".55" opacity=".6"/>` + `</g>` +
    `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width=".8" transform="translate(.8 .8)"/>` + grain(d, outline, 'walnut', 'h', rng, 5, 0.25)
  );
}
function gunports(xs: number[], y: (x: number) => number): string {
  return xs.map((x) => `<rect x="${x}" y="${num(y(x) + 5.6)}" width="5" height="4.4" fill="#140c08" stroke="#e2bb7c" stroke-width=".6"/><rect x="${x + 5.5}" y="${num(y(x) + 7)}" width="3.5" height="1.4" fill="#38200f"/>`).join('');
}
function rail(x0: number, x1: number, y: (x: number) => number): string {
  let posts = '';
  for (let x = x0; x <= x1; x += 3.4) posts += `M${num(x)} ${num(y(x))}v-4`;
  return `<path d="${posts}" stroke="${WOODS.walnut[1]}" stroke-width=".8"/>` + line([at(x0, y(x0) - 4), at(x1, y(x1) - 4)], 1.4, WOODS.pine[2]);
}

function carvedGalleon(): string {
  const rng = createRng(21);
  const deck = (x: number) => (x < -44 ? -30 : x > 46 ? -18 : -12 + (x * x) / 2400);
  const hull = [at(-72, -30), at(-44, -30), at(-42, -14), at(44, -12), at(48, -18), at(64, -20), at(74, -12), at(64, 4), at(48, 18), at(0, 25), at(-42, 23), at(-62, 14), at(-72, -2)];
  let out = stand(rng);
  const masts: [number, number][] = [[-36, -94], [2, -114], [40, -90]];
  out += line([at(2, -112), at(40, -88)], 0.8) + line([at(-36, -92), at(2, -112)], 0.8) + line([at(40, -88), at(94, -36)], 0.9) + line([at(2, -80), at(70, -18)], 0.8);
  out += `<path d="M62-19L96-36" stroke="url(#wd-walnut)" stroke-width="3.4" stroke-linecap="round"/>`;
  out += `<path d="M40-82L93-35L60-22Q62-50 40-82Z" fill="url(#linen)" stroke="#7a6650"/>`;
  for (const [x, top] of masts) out += `<rect x="${x - 2.2}" y="${top}" width="4.4" height="${-12 - top}" rx="1.5" fill="url(#wd-walnut)" stroke="${EDGE}" stroke-width=".7"/>`;
  out += `<path d="M-36-70L-66-60L-64-20L-38-18Q-46-44-36-70Z" fill="url(#linen)" stroke="#7a6650"/>`;
  for (const [x, top] of masts) {
    const h = -12 - top;
    const w = x === 2 ? 40 : 34;
    const [t0, t1] = [top + 8, top + 8 + h * 0.3];
    const [c0, c1] = [t1 + 4, t1 + 4 + h * 0.36];
    out += sail(x, t0, t1, w * 0.78, 4) + sail(x, c0, c1, w, 5) + yard(x, t0, w * 0.78) + yard(x, c0, w);
    out += `<rect x="${x - 6}" y="${num(c0 - 6)}" width="12" height="2.6" fill="url(#w-walnut)" stroke="${EDGE}" stroke-width=".6"/>`;
    out += pennant(x + 2, top + 1, 22, '#c8403a');
  }
  out += hullDetail(hull, rng, deck, -72, 74);
  out += gunports([-34, -20, -6, 8, 22, 36], deck);
  out += rail(-72, -44, () => -30) + rail(-40, 44, deck) + rail(48, 64, () => -18);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) out += `<rect x="${-70 + c * 7}" y="${-26 + r * 7}" width="5" height="5" fill="#ffd870" stroke="#38200f" stroke-width=".7"/>`;
  out += `<path d="M-74-30v-10" stroke="${EDGE}" stroke-width="1.6"/><path d="M-74-40h-16v10h16z" fill="#c8403a" stroke="${EDGE}" stroke-width=".7"/><path d="M-90-35h16" stroke="#ffd04a" stroke-width="2.4"/>`;
  out += `<ellipse cx="-62" cy="-36" rx="2.6" ry="3.6" fill="#ffd870" stroke="${EDGE}" stroke-width=".7"/>`;
  out += `<path d="M73-12q6-4 5-10q-4 2-6 0" fill="#e6b155" stroke="${EDGE}" stroke-width=".7"/>`;
  for (const [x, top] of masts) out += shrouds(x, top + 18, deck(x) - 2, 9);
  return out;
}

function carvedSloop(): string {
  const rng = createRng(22);
  const deck = (x: number) => -9 + (x * x) / 3600 - (x > 30 ? (x - 30) * 0.18 : 0);
  const hull = [at(-58, -8), at(-50, -9), at(60, -14), at(68, -18), at(58, 4), at(40, 18), at(0, 23), at(-40, 21), at(-56, 10)];
  let out = stand(rng);
  out += `<path d="M60-15L92-28" stroke="url(#wd-walnut)" stroke-width="3" stroke-linecap="round"/>`;
  out += line([at(6, -104), at(92, -28)], 0.9) + line([at(6, -104), at(-56, -10)], 0.8);
  out += `<path d="M9-92L88-27L18-14Q30-50 9-92Z" fill="url(#linen)" stroke="#7a6650"/>`;
  out += `<rect x="3.6" y="-106" width="4.8" height="96" rx="1.6" fill="url(#wd-walnut)" stroke="${EDGE}" stroke-width=".7"/>`;
  const main = `M4-78L-44-94Q-54-50-58-13L4-14Q-6-46 4-78Z`;
  const [def, use] = clip(main);
  let seams = '';
  for (let k = 1; k < 6; k++) seams += `M${-56 + k * 10} -100L${-58 + k * 11} -10`;
  out += `<path d="${main}" fill="url(#linen)" stroke="#7a6650"/>${def}<path d="${seams}" ${use} stroke="#b89e7a" stroke-width=".7" fill="none"/>`;
  out += `<path d="M5-80L-46-96" stroke="url(#wd-walnut)" stroke-width="2.6" stroke-linecap="round"/><path d="M5-12L-62-11" stroke="url(#wd-walnut)" stroke-width="3" stroke-linecap="round"/>`;
  out += `<path d="M6-104L6-82L-38-96Z" fill="url(#linen)" stroke="#7a6650"/>`;
  out += `<path d="M8-108h22v13h-22z" fill="#1a1416" stroke="${EDGE}" stroke-width=".7"/><circle cx="19" cy="-103.5" r="2.8" fill="#f6ead0"/><path d="M14-98l10 2.6M14-95.4l10-2.6" stroke="#f6ead0" stroke-width="1.1"/>`;
  out += hullDetail(hull, rng, deck, -58, 68);
  out += gunports([-30, -10, 10, 30], deck);
  out += [-30, -10, 10, 30].map((x) => `<rect x="${x + 4.4}" y="${num(deck(x) + 6.8)}" width="6" height="2" fill="#2a2a30"/>`).join('');
  out += rail(-56, 58, deck);
  out += `<ellipse cx="-56" cy="-16" rx="2.4" ry="3.4" fill="#ffd870" stroke="${EDGE}" stroke-width=".7"/><path d="M-56-12v4" stroke="${EDGE}"/>`;
  out += shrouds(6, -84, deck(6) - 2, 10);
  return out;
}

export const DESIGNS = [
  { id: 'toy', name: 'Wooden toy', note: 'Simplest. Chunky turned wood, round knobs, no paint: reads at any size.', draw: (k: 'sloop' | 'galleon') => toy(k, false) },
  { id: 'folk', name: 'Painted folk toy', note: 'Simple. The same toy shapes, hand-painted: red hulls, wave bands, a skull on the pirate sail.', draw: (k: 'sloop' | 'galleon') => toy(k, true) },
  { id: 'inlay', name: 'Marquetry cut-out', note: 'Medium. A flat piece cut from five veneers, echoing how the glass is pieced together.', draw: (k: 'sloop' | 'galleon') => marquetry(k === 'sloop' ? sloop() : galleon(), k === 'sloop' ? 5 : 6) },
  { id: 'model', name: 'Carved model', note: 'Most detailed. Planking, gunports, linen sails, rigging and ratlines, on a display stand.', draw: (k: 'sloop' | 'galleon') => (k === 'sloop' ? carvedSloop() : carvedGalleon()) },
] as const;

/**
 * The carved model has open rigging and gaps between its sails, where a soft
 * shadow would cloud the glass. It gets only a crisp shadow under its stand.
 */
export const woodShip = (design: (typeof DESIGNS)[number], kind: 'sloop' | 'galleon') =>
  design.id === 'model'
    ? `<path d="M-60 38L66 38L71 44L-55 44Z" fill="#04050d" opacity=".45"/>${design.draw(kind)}`
    : `<g filter="url(#wood-shadow)">${design.draw(kind)}</g>`;
export { ribbon };
