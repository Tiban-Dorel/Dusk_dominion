import { createRng, type Rng } from '../../engine/rng';
import { num } from '../shapes';
import { EDGE, grain } from './wood';

/**
 * Carved and painted figures, in the same wood as the ship models: a troop of marines and their captain, each on a
 * turned walnut base. Drawn facing the viewer, a little turned to the right, with the foot of the base at y = 0.
 * A troop stands about 100 tall and a captain about 116, before the map scales them down.
 */

const BRASS = '#e6b155';
const BRASS_LIT = '#ffe2a0';
const IRON = '#4a4e5a';
const STEEL = '#d8e0ea';
const BOOT = '#2a1a14';
const TRICORN = '#1b1420';

/** Light from the upper left, as on the tiles: a sheen down the left of every painted part, shade down the right. */
export const FIGURE_DEFS =
  `<linearGradient id="fig-shade" x1="0" y1="0" x2="1" y2=".25">` +
  `<stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".38" stop-color="#fff" stop-opacity="0"/>` +
  `<stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>` +
  `<linearGradient id="fig-steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4f8ff"/><stop offset=".5" stop-color="${STEEL}"/><stop offset="1" stop-color="#7d8696"/></linearGradient>` +
  `<radialGradient id="fig-glow"><stop offset="0" stop-color="#b6ffcf" stop-opacity=".9"/><stop offset="1" stop-color="#7be0a0" stop-opacity="0"/></radialGradient>`;

/** A painted part: flat colour, shaded to the right, with a carved edge and a lit rim. */
function paint(d: string, fill: string, width = 1.1): string {
  return (
    `<path d="${d}" fill="${fill}" stroke="${EDGE}" stroke-width="${width}" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="url(#fig-shade)"/>` +
    `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width=".7" transform="translate(.6 .6)"/>`
  );
}

/** Bare wood, unpainted, with its grain: faces and hands, carved and oiled. */
function wood(d: string, rng: Rng, box: [number, number, number, number]): string {
  const [x0, y0, x1, y1] = box;
  const pts = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  return (
    `<path d="${d}" fill="url(#w-maple)" stroke="${EDGE}" stroke-width="1" stroke-linejoin="round"/>` +
    grain(d, pts, 'maple', 'v', rng, 2.6, 0.35) +
    `<path d="${d}" fill="url(#fig-shade)" opacity=".7"/>`
  );
}

/** A turned walnut base, `r` across, with a brass plate on its front for a captain. */
function base(r: number, rng: Rng, plate: boolean): string {
  const top = -6;
  const rim = `M${-r} ${top}v4a${r} ${num(r * 0.3)} 0 0 0 ${2 * r} 0v-4`;
  const disc = `M${-r} ${top}a${r} ${num(r * 0.3)} 0 1 0 ${2 * r} 0a${r} ${num(r * 0.3)} 0 1 0 ${-2 * r} 0Z`;
  let out =
    `<ellipse cx="2" cy="1" rx="${r + 3}" ry="${num(r * 0.3 + 2)}" fill="#000" opacity=".3"/>` +
    `<path d="${rim}Z" fill="url(#wd-walnut)" stroke="${EDGE}" stroke-width="1.1"/>` +
    `<path d="${disc}" fill="url(#w-walnut)" stroke="${EDGE}" stroke-width="1.1"/>` +
    grain(disc, [{ x: -r, y: top - r * 0.3 }, { x: r, y: top + r * 0.3 }], 'walnut', 'h', rng, 2.2, 0.45) +
    `<path d="M${num(-r * 0.8)} ${num(top - r * 0.12)}a${num(r * 0.85)} ${num(r * 0.22)} 0 0 1 ${num(r * 1.1)} ${num(-r * 0.1)}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1"/>`;
  if (plate) out += `<rect x="-8" y="${top + 3.6}" width="16" height="4.4" rx="1" fill="${BRASS}" stroke="${EDGE}" stroke-width=".6"/><path d="M-5 ${top + 5.8}h10" stroke="#8a5a22" stroke-width=".6"/>`;
  return out;
}

/** A face carved in the wood: brows, eyes, a nose and a set mouth. */
function face(x: number, y: number, eyes = EDGE, glow = false): string {
  let out = `<path d="M${x - 4.4} ${y - 2.6}q1.6-1 3 0M${x + 1.6} ${y - 2.6}q1.6-1 3 0" fill="none" stroke="${EDGE}" stroke-width=".8" stroke-linecap="round"/>`;
  out += glow
    ? `<circle cx="${x - 2.8}" cy="${y - 0.6}" r="3.4" fill="url(#fig-glow)"/><circle cx="${x + 3.2}" cy="${y - 0.6}" r="3.4" fill="url(#fig-glow)"/>`
    : '';
  out += `<circle cx="${x - 2.8}" cy="${y - 0.6}" r="1" fill="${eyes}"/><circle cx="${x + 3.2}" cy="${y - 0.6}" r="1" fill="${eyes}"/>`;
  out += `<path d="M${x + 0.4} ${y - 0.6}l-1 3.4h1.8M${x - 2} ${y + 4.6}q2.4 1 4.6 0" fill="none" stroke="${EDGE}" stroke-width=".8" stroke-linecap="round" stroke-linejoin="round"/>`;
  return out;
}

const buttons = (x: number, ys: readonly number[], r = 0.9) => ys.map((y) => `<circle cx="${num(x)}" cy="${num(y)}" r="${r}" fill="${BRASS_LIT}" stroke="${EDGE}" stroke-width=".4"/>`).join('');

interface TroopLook {
  readonly coat: string;
  /** The Drowned: tarred wood, eyes lit green, kelp hanging off them, and a rusted blade for a musket. */
  readonly drowned?: boolean;
}

/** A marine at shoulder arms: round hat, short coat in the faction's colour, crossbelts, slops and a bayoneted musket. */
function troop({ coat, drowned = false }: TroopLook, seed: number): string {
  const rng = createRng(seed);
  let out = base(20, rng, false);
  // Legs: slop trousers over boots, one foot a little forward.
  out += paint('M-9 -8l1-10 1-14h6l-1 24Z', BOOT) + paint('M3 -6l1-26h6l0 26Z', BOOT);
  out += `<path d="M-9.4 -8h7.6M2.6 -6h7.6" stroke="#fff" stroke-opacity=".25" stroke-width="1"/>`;
  out += paint('M-10 -40h21l1 22h-8l-2-12-2 12h-9Z', drowned ? '#7a7f72' : '#efe4cc');
  out += `<path d="M-6 -36v14M6 -36v16" stroke="${drowned ? '#4c5248' : '#c8b08a'}" stroke-width=".8"/>`;
  // The coat, with its short tails, lapels and brass buttons.
  out += paint('M-12 -70q12-5 24 0l2 30 3 6h-10l-4-4-4 4h-10l3-6Z', coat);
  out += `<path d="M-2 -69l2 8 2-8" fill="#efe4cc" stroke="${EDGE}" stroke-width=".7" stroke-linejoin="round"/>`;
  out += `<path d="M-6 -68l6 30 6-30" fill="none" stroke="${EDGE}" stroke-opacity=".45" stroke-width=".8"/>`;
  // Crossbelts, white, with a brass plate where they cross.
  out += `<path d="M-11 -66 9 -40M11 -66-9 -40" stroke="${drowned ? '#9a9f8c' : '#f6ecd6'}" stroke-width="3.2" stroke-linecap="round"/>`;
  out += `<path d="M-11 -66 9 -40M11 -66-9 -40" stroke="${EDGE}" stroke-opacity=".35" stroke-width=".5" transform="translate(.9 .6)"/>`;
  out += `<ellipse cx="0" cy="-53" rx="2.8" ry="2.2" fill="${BRASS}" stroke="${EDGE}" stroke-width=".6"/>`;
  out += buttons(-3.6, [-48, -43]) + buttons(3.6, [-48, -43]);
  out += `<path d="M-12 -42h24" stroke="${EDGE}" stroke-opacity=".5" stroke-width="1"/>`;
  // The left arm hangs, hand on the cartridge box at the hip.
  out += paint('M-12 -68q-6 2-7 10l-2 18 5 1 3-15Z', coat);
  out += wood('M-21 -41a3.4 3.4 0 1 0 6 1.6l-.6-3Z', rng, [-22, -44, -14, -36]);
  out += paint('M-17 -38h7v6h-7Z', BOOT, 0.8) + `<circle cx="-13.5" cy="-35" r="1.1" fill="${BRASS}"/>`;
  // The musket on the right shoulder: walnut stock, iron barrel, bayonet.
  const top = drowned ? -96 : -108;
  out += `<path d="M15 -22 19 ${top + 12}" stroke="${IRON}" stroke-width="2.6" stroke-linecap="round"/>`;
  out += `<path d="M15.6 -22 19.4 ${top + 12}" stroke="#fff" stroke-opacity=".35" stroke-width=".7"/>`;
  // The butt sits in the hand at the hip; a brass plate on its heel.
  out += paint('M13.4 -40l3.4.2.4 12 2.4 10-6.6 1.4-.4-10.6Z', '#704830', 0.9);
  out += `<path d="M12.8 -17l6.4-1.4" stroke="${BRASS}" stroke-width="1.3"/>`;
  out += drowned
    ? `<path d="M19 ${top + 12}q4-10 0-22q-3 10 -2 22Z" fill="#8a5a3a" stroke="${EDGE}" stroke-width=".7"/>`
    : `<path d="M19 ${top + 12}l.9-14 .9 14Z" fill="url(#fig-steel)" stroke="${EDGE}" stroke-width=".5"/>`;
  // The right arm comes across to steady the musket.
  out += paint('M12 -68q6 2 6 10l-1 8-6 1-2-8Z', coat);
  out += wood('M14.2 -54a3.6 3.6 0 1 0 6 2l-1.8-3.4Z', rng, [13, -58, 21, -48]);
  // Neck, head and face.
  out += wood('M-3 -74h6v5h-6Z', rng, [-3, -74, 3, -69]);
  out += `<path d="M-5 -71q5 3 10 0l-1 3q-4 2-8 0Z" fill="${drowned ? '#3c4a40' : '#97284e'}" stroke="${EDGE}" stroke-width=".6"/>`;
  out += wood('M-7 -82a7.4 8.4 0 1 0 14.4 1q0-4-2-6.4h-10.6q-1.8 2.4-1.8 5.4Z', rng, [-8, -90, 8, -72]);
  if (drowned) {
    // Drowned flesh: the wood stained green-grey by the sea.
    const rot = 'fill="#4f7a64" opacity=".62"';
    out += `<path d="M-7 -82a7.4 8.4 0 1 0 14.4 1q0-4-2-6.4h-10.6q-1.8 2.4-1.8 5.4Z" ${rot}/><path d="M-21 -41a3.4 3.4 0 1 0 6 1.6l-.6-3Z" ${rot}/><path d="M14.2 -54a3.6 3.6 0 1 0 6 2l-1.8-3.4Z" ${rot}/>`;
  }
  out += face(0.4, -81, drowned ? '#b6ffcf' : EDGE, drowned);
  // The round tarpaulin hat, its ribbon in the faction's colour.
  out += paint('M-11 -86q11-4 22 0q1 2-1 3q-10-3-20 0q-2-1-1-3Z', drowned ? '#20242a' : TRICORN, 0.9);
  out += paint('M-7 -86q1-9 7-9t7 9Z', drowned ? '#20242a' : TRICORN, 0.9);
  out += `<path d="M-7 -87.4q7-2 14 0" stroke="${coat}" stroke-width="2.2"/><path d="M6 -87l3 5" stroke="${coat}" stroke-width="1.4" stroke-linecap="round"/>`;
  if (drowned) {
    // Kelp off the shoulders and hat, and barnacles on the coat.
    out += `<path d="M-10 -84q-4 8 0 14t-2 12M8 -70q5 6 2 12t3 10M-12 -60q-5 5-3 12" fill="none" stroke="#4c6352" stroke-width="2" stroke-linecap="round"/>`;
    out += `<path d="M-10 -84q-4 8 0 14t-2 12" fill="none" stroke="#8fa05c" stroke-width=".8" stroke-linecap="round"/>`;
    out += `<g fill="#d9ccb0" stroke="${EDGE}" stroke-width=".4"><circle cx="-6" cy="-58" r="1.3"/><circle cx="7" cy="-46" r="1.1"/><circle cx="-4" cy="-30" r="1"/></g>`;
  }
  return out;
}

/** The captain: tricorn and plume, a long frock coat with gold lace and epaulettes, a sash, and a cutlass raised. */
function captain(coat: string, seed: number): string {
  const rng = createRng(seed);
  let out = base(24, rng, true);
  // Tall boots with turned-down cuffs, planted wide.
  out += paint('M-11 -8l1-24h8l-1 24Z', BOOT) + paint('M3 -8l0-24h8l1 24Z', BOOT);
  out += paint('M-11.4 -34h9.4l-.4 5h-9Z', '#4a2e22', 0.8) + paint('M2.6 -34h9.4l.2 5h-9.4Z', '#4a2e22', 0.8);
  out += `<path d="M-11 -8h9M3 -8h9" stroke="#fff" stroke-opacity=".25" stroke-width="1"/>`;
  out += paint('M-11 -48h22l1 15h-10l-2-6-2 6h-10Z', '#efe4cc');
  // The skirts of the frock coat, flaring behind the legs, lined in gold.
  out += paint('M-13 -54l-8 40q6 3 11 0l3-30Z', coat) + paint('M13 -54l8 40q-6 3-11 0l-3-30Z', coat);
  out += `<path d="M-20.4 -15q5 2.4 10.2 0M20.4 -15q-5 2.4-10.2 0" fill="none" stroke="${BRASS}" stroke-width="1.6"/>`;
  // The waistcoat, in brass-coloured silk, and the body of the coat open over it.
  out += paint('M-7 -76h14l2 30h-18Z', '#e8c27a', 0.9) + buttons(0, [-72, -66, -60, -54]);
  out += paint('M-14 -78q7-3 7 0l0 32h-9Z', coat) + paint('M14 -78q-7-3-7 0l0 32h9Z', coat);
  out += `<path d="M-7 -78v32M7 -78v32" stroke="${BRASS}" stroke-width="1.4"/>`;
  // A sash at the waist, knotted at the side, in a deep crimson every captain wears.
  out += paint('M-16 -50q16 4 32 0l0 6q-16 4-32 0Z', '#8a1f34', 0.9);
  out += paint('M10 -45l4 12-3 1-3-10ZM14 -46l6 10-2 2-6-9Z', '#8a1f34', 0.7);
  // A pistol in the sash.
  out += paint('M-12 -49l9-1 1 3-6 1-2 7h-3Z', '#704830', 0.7) + `<path d="M-4 -49.6h5" stroke="${IRON}" stroke-width="2"/>`;
  // Left arm, hand on the hip; big turned-back gold cuffs.
  out += paint('M-14 -76q-7 3-9 12l-3 14 6 2 4-14Z', coat) + paint('M-26.6 -52l6 1.8-1 4-6-1.6Z', BRASS, 0.8);
  out += wood('M-25 -46a3.6 3.6 0 1 0 7 .8l-1-3Z', rng, [-26, -50, -17, -40]);
  // Right arm raised, cutlass high.
  out += paint('M13 -76q6-2 10 4l6 14-6 3-6-11Z', coat) + paint('M22.4 -58l7-3 1.6 3.6-7 3Z', BRASS, 0.8);
  out += wood('M26 -55a3.8 3.8 0 1 0 7-2l-3-2Z', rng, [25, -60, 33, -50]);
  out += `<path d="M30 -59q-3-24 8-46q-1 22 -5 46Z" fill="url(#fig-steel)" stroke="${EDGE}" stroke-width=".8" stroke-linejoin="round"/>`;
  out += `<path d="M31.6 -62q-1-18 5.4-38" fill="none" stroke="#fff" stroke-width=".6" opacity=".8"/>`;
  out += `<path d="M25 -58q4-6 10-2q-2 4-1 6" fill="none" stroke="${BRASS}" stroke-width="1.8" stroke-linecap="round"/>`;
  // Epaulettes: brass boards with a fringe.
  for (const [x, flip] of [[-13, -1], [13, 1]] as const) {
    out += `<ellipse cx="${x}" cy="-77" rx="6" ry="2.6" fill="${BRASS}" stroke="${EDGE}" stroke-width=".7"/>`;
    let fringe = '';
    for (let k = 0; k < 5; k++) fringe += `M${num(x - 4.6 + k * 2.3)} -75.4l${num(flip * 0.6)} 4`;
    out += `<path d="${fringe}" stroke="${BRASS_LIT}" stroke-width="1" stroke-linecap="round"/>`;
  }
  // Neck stock, head and a short beard.
  out += `<path d="M-4 -80h8l-1 4h-6Z" fill="#f6ecd6" stroke="${EDGE}" stroke-width=".6"/>`;
  out += wood('M-7.4 -90a7.8 8.8 0 1 0 15.2 1q0-4-2.2-6.6h-11q-2 2.6-2 5.6Z', rng, [-8, -98, 8, -80]);
  out += face(0.4, -89);
  out += `<path d="M-6 -86q1 7 6.4 7.6q5.4-.6 6.4-7.6q-2 3-6.4 3.4q-4.4-.4-6.4-3.4Z" fill="#5a3a24" stroke="${EDGE}" stroke-width=".6"/>`;
  // The tricorn: three cocked sides edged in gold, and a plume in the faction's colour.
  out += paint('M-15 -95q15-9 30 0l-4 3q-11-4-22 0Z', TRICORN, 0.9);
  out += paint('M-10 -96q0-10 10-10t10 10q-10-3-20 0Z', TRICORN, 0.9);
  out += `<path d="M-15 -95q15-9 30 0" fill="none" stroke="${BRASS}" stroke-width="1.3"/>`;
  out += `<path d="M2 -104q10-8 16-4q-4 1-6 4q4-1 6 1q-8 2-14 3Z" fill="${coat}" stroke="${EDGE}" stroke-width=".7" stroke-linejoin="round"/>`;
  out += `<path d="M3 -103q8-4 13-4" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".6"/>`;
  out += `<circle cx="1.6" cy="-100" r="2" fill="${BRASS}" stroke="${EDGE}" stroke-width=".5"/>`;
  return out;
}

/** Each faction's troop and captain, and a Drowned one for the Deep: built once, for the map's <defs>. */
export function figureDefs(coats: Readonly<Record<string, string>>): string {
  let out = FIGURE_DEFS;
  let seed = 300;
  for (const [id, coat] of Object.entries(coats)) {
    out += `<g id="troop-${id}">${troop({ coat }, seed++)}</g>`;
    out += `<g id="captain-${id}">${captain(coat, seed++)}</g>`;
  }
  out += `<g id="troop-deep">${troop({ coat: '#2f5a48', drowned: true }, seed++)}</g>`;
  return out;
}
