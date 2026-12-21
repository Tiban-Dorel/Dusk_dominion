import { createRng, type Rng } from '../../engine/rng';
import type { Point } from '../layout';
import { num, polygon } from '../shapes';
import { at, rect } from '../glass/shapes';
import { clip, EDGE, grain, line, part, WOODS } from './wood';

/** Carved ship models on display stands, drawn facing right with the stand's foot at y = 38. */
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

export const pennant = (x: number, y: number, len: number, color: string) =>
  `<path d="M${x} ${y}q${len / 3} -3 ${len / 1.5} 1t${len / 3} 1l-${len / 3} 2q-${len / 3} 2 -${len / 1.5} 1z" fill="${color}" stroke="${EDGE}" stroke-width=".6"/>`;

export function stand(rng: Rng): string {
  return (
    part(rect(-30, 18, 6, 14), 'maple', 'v', rng) + part(rect(24, 16, 6, 16), 'maple', 'v', rng) +
    part([at(-62, 30), at(62, 30), at(66, 38), at(-66, 38)], 'walnut', 'h', rng) +
    `<rect x="-14" y="32" width="28" height="4" rx="1" fill="#e6b155" stroke="${EDGE}" stroke-width=".6"/>`
  );
}

function hullDetail(outline: Point[], rng: Rng, deckY: (x: number) => number, x0: number, x1: number, strake = '#d8ac6a'): string {
  const d = polygon(outline);
  const [def, use] = clip(d);
  let planks = '';
  for (let k = 1; k < 9; k++) planks += `M${x0} ${num(deckY(x0) + k * 3.6)}` + Array.from({ length: 12 }, (_, i) => { const x = x0 + ((x1 - x0) * (i + 1)) / 12; return `L${num(x)} ${num(deckY(x) + k * 3.6 + Math.sin(i + k) * 0.3)}`; }).join('');
  const band = (o: number, h: number, fill: string) =>
    `<path d="M${x0} ${num(deckY(x0) + o)}${Array.from({ length: 13 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / 12; return `L${num(x)} ${num(deckY(x) + o)}`; }).join('')}l0 ${h}${Array.from({ length: 13 }, (_, i) => { const x = x1 - ((x1 - x0) * i) / 12; return `L${num(x)} ${num(deckY(x) + o + h)}`; }).join('')}Z" fill="${fill}"/>`;
  return (
    `<path d="${d}" fill="url(#w-walnut)" stroke="${EDGE}" stroke-width="1.3"/>${def}<g ${use}>` +
    band(0, 5, strake) + band(11, 2.4, '#38200f') + band(17, 2, '#38200f') +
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

/** `accent` paints the pennants, the ensign and the top strake of the hull. */
export function carvedGalleon(accent: string): string {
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
    out += pennant(x + 2, top + 1, 22, accent);
  }
  out += hullDetail(hull, rng, deck, -72, 74, accent);
  out += gunports([-34, -20, -6, 8, 22, 36], deck);
  out += rail(-72, -44, () => -30) + rail(-40, 44, deck) + rail(48, 64, () => -18);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) out += `<rect x="${-70 + c * 7}" y="${-26 + r * 7}" width="5" height="5" fill="#ffd870" stroke="#38200f" stroke-width=".7"/>`;
  out += `<path d="M-74-30v-10" stroke="${EDGE}" stroke-width="1.6"/><path d="M-74-40h-16v10h16z" fill="${accent}" stroke="${EDGE}" stroke-width=".7"/><path d="M-90-35h16" stroke="#ffd04a" stroke-width="2.4"/>`;
  out += `<ellipse cx="-62" cy="-36" rx="2.6" ry="3.6" fill="#ffd870" stroke="${EDGE}" stroke-width=".7"/>`;
  out += `<path d="M73-12q6-4 5-10q-4 2-6 0" fill="#e6b155" stroke="${EDGE}" stroke-width=".7"/>`;
  for (const [x, top] of masts) out += shrouds(x, top + 18, deck(x) - 2, 9);
  return out;
}

/** `accent` is the colour of the flag that flies above the skull and bones. */
export function carvedSloop(accent: string): string {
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
  out += `<path d="M8-108h22v13h-22z" fill="${accent}" stroke="${EDGE}" stroke-width=".7"/><circle cx="19" cy="-103.5" r="2.8" fill="#f6ead0"/><path d="M14-98l10 2.6M14-95.4l10-2.6" stroke="#f6ead0" stroke-width="1.1"/>`;
  out += hullDetail(hull, rng, deck, -58, 68);
  out += gunports([-30, -10, 10, 30], deck);
  out += [-30, -10, 10, 30].map((x) => `<rect x="${x + 4.4}" y="${num(deck(x) + 6.8)}" width="6" height="2" fill="#2a2a30"/>`).join('');
  out += rail(-56, 58, deck);
  out += `<ellipse cx="-56" cy="-16" rx="2.4" ry="3.4" fill="#ffd870" stroke="${EDGE}" stroke-width=".7"/><path d="M-56-12v4" stroke="${EDGE}"/>`;
  out += shrouds(6, -84, deck(6) - 2, 10);
  return out;
}
