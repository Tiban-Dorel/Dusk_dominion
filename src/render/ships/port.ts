import { createRng } from '../../engine/rng';
import { num } from '../shapes';
import { pennant, stand } from './carved';
import { at, clip, EDGE, line, part, rect } from './wood';

const STONE = ['#d9cbb4', '#a8957e', '#6e5d52'];
const LAMP = '#ffd870';

/** Dressed-stone quay: a block with staggered joints. */
function quay(x: number, y: number, w: number, h: number): string {
  const d = `M${x} ${y}h${w}v${h}h${-w}Z`;
  const [def, use] = clip(d);
  let joints = '';
  for (let row = 0; row * 7 < h; row++) {
    const yy = y + row * 7;
    joints += `M${x} ${yy}h${w}`;
    for (let xx = x + (row % 2 ? 6 : 12); xx < x + w; xx += 13) joints += `M${xx} ${yy}v7`;
  }
  return (
    `<path d="${d}" fill="url(#port-stone)" stroke="${EDGE}" stroke-width="1.3"/>${def}` +
    `<path d="${joints}" ${use} fill="none" stroke="${STONE[2]}" stroke-width=".8"/>` +
    `<path d="M${x} ${y + 0.8}h${w}" stroke="#fff" stroke-opacity=".4" stroke-width="1"/>`
  );
}

/** A warehouse with a shingled gable roof, a lit window and a hanging sign. */
function warehouse(x: number, base: number, w: number, h: number, rng: ReturnType<typeof createRng>, accent: string): string {
  const top = base - h;
  const roof = [at(x - 5, top + 1), at(x + w / 2, top - h * 0.62), at(x + w + 5, top + 1)];
  const [def, use] = clip(`M${roof.map((p) => `${num(p.x)} ${num(p.y)}`).join('L')}Z`);
  let shingles = '';
  for (let k = 1; k < 5; k++) {
    const y = top + 1 - (h * 0.62 * k) / 5;
    shingles += `M${x - 6} ${num(y)}h${w + 12}`;
    for (let xx = x - 4 + (k % 2) * 3; xx < x + w + 4; xx += 6) shingles += `M${xx} ${num(y)}v${num((h * 0.62) / 5)}`;
  }
  return (
    part(rect(x, top, w, h), 'pine', 'v', rng) +
    `<path d="M${x + w * 0.38} ${base}v-14q${w * 0.12}-7 ${w * 0.24} 0v14z" fill="#24140a" stroke="${EDGE}" stroke-width=".8"/>` +
    `<rect x="${x + 4}" y="${top + 6}" width="8" height="8" fill="${LAMP}" stroke="${EDGE}" stroke-width=".9"/><path d="M${x + 8} ${top + 6}v8M${x + 4} ${top + 10}h8" stroke="${EDGE}" stroke-width=".7"/>` +
    part(roof, 'walnut', 'h', rng) + `${def}<path d="${shingles}" ${use} fill="none" stroke="#2a170c" stroke-width=".6" opacity=".7"/>` +
    `<path d="M${x + w - 4} ${top + 4}h10" stroke="${EDGE}" stroke-width="1.2"/>` + line([at(x + w + 2, top + 4), at(x + w + 2, top + 7)], 0.6) + line([at(x + w + 6, top + 4), at(x + w + 6, top + 7)], 0.6) +
    `<rect x="${x + w}" y="${top + 7}" width="9" height="6" rx="1" fill="url(#w-maple)" stroke="${EDGE}" stroke-width=".7"/>` +
    `<path d="M${x + w / 2} ${num(top - h * 0.62)}v-14" stroke="${EDGE}" stroke-width="1.4"/>` + pennant(x + w / 2, top - h * 0.62 - 14, 18, accent)
  );
}

/** The lighthouse at the pier head, banded in the faction's colour. */
function lighthouse(x: number, base: number, accent: string): string {
  const h = 66;
  const at2 = (t: number, s: number) => at(x + s * (9 - 3.5 * t), base - h * t);
  const body = [at2(0, -1), at2(0, 1), at2(1, 1), at2(1, -1)];
  const bands = [0.2, 0.55].map((t) => [at2(t, -1), at2(t, 1), at2(t + 0.16, 1), at2(t + 0.16, -1)]);
  const top = base - h;
  return (
    `<path d="M${body.map((p) => `${num(p.x)} ${num(p.y)}`).join('L')}Z" fill="url(#linen)" stroke="${EDGE}" stroke-width="1.3"/>` +
    bands.map((b) => `<path d="M${b.map((p) => `${num(p.x)} ${num(p.y)}`).join('L')}Z" fill="${accent}" stroke="${EDGE}" stroke-width=".8"/>`).join('') +
    `<circle cx="${x}" cy="${top - 7}" r="15" fill="${LAMP}" opacity=".22"/>` +
    `<rect x="${x - 8}" y="${top - 1}" width="16" height="3" fill="url(#w-walnut)" stroke="${EDGE}" stroke-width=".8"/>` +
    `<path d="M${x - 7} ${top - 1}v-4h14v4" fill="none" stroke="${EDGE}" stroke-width=".8"/>` +
    `<rect x="${x - 4.5}" y="${top - 12}" width="9" height="11" fill="${LAMP}" stroke="${EDGE}" stroke-width="1"/><path d="M${x} ${top - 12}v11" stroke="${EDGE}" stroke-width=".6"/>` +
    `<path d="M${x - 6.5} ${top - 12}L${x} ${top - 20}L${x + 6.5} ${top - 12}Z" fill="${accent}" stroke="${EDGE}" stroke-width="1"/>`
  );
}

const barrel = (x: number, y: number) =>
  `<rect x="${x - 4}" y="${y - 10}" width="8" height="10" rx="2.6" fill="url(#wd-walnut)" stroke="${EDGE}" stroke-width=".8"/><path d="M${x - 4} ${y - 7.5}h8M${x - 4} ${y - 2.5}h8" stroke="#2a170c" stroke-width=".7"/>`;
const crate = (x: number, y: number, s: number) =>
  `<rect x="${x}" y="${y - s}" width="${s}" height="${s}" fill="url(#w-pine)" stroke="${EDGE}" stroke-width=".8"/><path d="M${x} ${y - s}l${s} ${s}M${x + s} ${y - s}l${-s} ${s}" stroke="#9c6e3e" stroke-width=".7"/>`;

/**
 * A carved harbour model on the same stand as the ships: a stone quay with a
 * warehouse and a cargo crane, and a wooden pier out to a lighthouse.
 * `accent` colours the flag and the lighthouse bands. Its stand's foot is at y = 38.
 */
export function carvedPort(accent: string): string {
  const rng = createRng(31);
  const deck = -6;
  let out = stand(rng);
  // Pier piles and bracing, behind the deck.
  for (const x of [18, 34, 50, 66]) out += part(rect(x - 2, deck, 4, 28), 'walnut', 'v', rng);
  out += line([at(18, deck + 4), at(34, deck + 22), at(50, deck + 4), at(66, deck + 22)], 1.2, '#4f2f1a');
  out += quay(-78, deck, 94, 30);
  out += part(rect(14, deck - 4, 70, 5), 'pine', 'h', rng);
  let planks = '';
  for (let x = 20; x < 84; x += 6) planks += `M${x} ${deck - 4}v5`;
  out += `<path d="${planks}" stroke="#9c6e3e" stroke-width=".6"/>`;
  out += warehouse(-70, deck, 46, 34, rng, accent);
  // Cargo crane swinging a net of barrels over the quay.
  out += part(rect(-14, deck - 50, 4, 50), 'walnut', 'v', rng);
  out += part([at(-14, deck - 50), at(16, deck - 58), at(16, deck - 54), at(-10, deck - 45)], 'walnut', 'h', rng);
  out += line([at(-12, deck - 30), at(4, deck - 54)], 1.4, '#4f2f1a') + line([at(14, deck - 55), at(14, deck - 30)], 0.8);
  out += `<path d="M8 ${deck - 30}h12l-2 10h-8z" fill="url(#w-pine)" stroke="${EDGE}" stroke-width=".8"/>`;
  out += barrel(-2, deck) + barrel(6, deck) + crate(-20, deck, 8) + crate(26, deck - 4, 9) + barrel(40, deck - 4);
  // A mooring post with a coil of rope, and a lamp post halfway out.
  out += `<rect x="52" y="${deck - 12}" width="4" height="8" rx="1.5" fill="url(#wd-walnut)" stroke="${EDGE}" stroke-width=".7"/><ellipse cx="54" cy="${deck - 5}" rx="5" ry="1.6" fill="none" stroke="#c8a878" stroke-width="1.2"/>`;
  out += `<path d="M60 ${deck - 4}v-20" stroke="${EDGE}" stroke-width="1.3"/><circle cx="60" cy="${deck - 26}" r="6" fill="${LAMP}" opacity=".25"/><rect x="57.5" y="${deck - 29}" width="5" height="6" rx="1" fill="${LAMP}" stroke="${EDGE}" stroke-width=".8"/>`;
  out += lighthouse(76, deck - 4, accent);
  return out;
}

export const PORT_DEFS = `<linearGradient id="port-stone" x1="0" y1="0" x2=".3" y2="1">${STONE.map((c, i) => `<stop offset="${i / 2}" stop-color="${c}"/>`).join('')}</linearGradient>`;
