import type { HorrorKind, OldOneId } from '../engine/deep';
import { createRng } from '../engine/rng';
import { PALETTE } from './palette';
import { carvedGalleon, carvedSloop, stand } from './ships/carved';

/**
 * The Deep's pieces, carved and mounted on the same display stands as the players' ships so they belong on the same
 * board, but in tar, bone and a sickly green glow that no player uses.
 */

/** The Deep's colour: the green of its lanterns and of everything it marks. */
export const DEEP_COLOR = '#7be0a0';
export const DEEP_DARK = '#12261d';
const GLOW = '#b6ffcf';
const TAR = '#1a1a22';
const BONE = '#d9ccb0';
const FLESH = ['#5b3f6e', '#3f2b52', '#2a1d3a'] as const;

/** Gradients the models need, for the map's <defs>. */
export const DEEP_DEFS =
  `<linearGradient id="shroud" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#3a3f3c"/><stop offset="1" stop-color="#15181a"/></linearGradient>` +
  `<radialGradient id="deep-glow"><stop offset="0" stop-color="${GLOW}" stop-opacity=".9"/><stop offset="1" stop-color="${DEEP_COLOR}" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="dead-sun" cx=".45" cy=".4"><stop offset="0" stop-color="#ffe3a0"/><stop offset=".45" stop-color="#d07a3a"/><stop offset=".8" stop-color="#5a1f2c"/><stop offset="1" stop-color="#1a0c18"/></radialGradient>` +
  `<filter id="tar" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".22 .2 .08 0 0  .2 .26 .1 0 0  .18 .22 .14 0 0  0 0 0 1 0"/></filter>` +
  `<linearGradient id="tentacle" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${FLESH[0]}"/><stop offset="1" stop-color="${FLESH[2]}"/></linearGradient>`;

/** A lantern's green halo. */
const lantern = (x: number, y: number, r = 9) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#deep-glow)"/><rect x="${x - 2.6}" y="${y - 3.4}" width="5.2" height="6.8" rx="1" fill="${GLOW}" stroke="${TAR}" stroke-width=".8"/>`;

/** The sloop, re-rigged by the Choir: tarred hull, black sails, green lanterns, and their eye on the flag. */
function choirShip(): string {
  const hull = carvedSloop(DEEP_COLOR).replaceAll('url(#linen)', 'url(#shroud)');
  // Tarred black, all but its flag and lanterns, which are added after the tar.
  return `<g filter="url(#tar)">${hull}</g>` + `<path d="M8-108h22v13h-22z" fill="${DEEP_COLOR}" stroke="${TAR}" stroke-width=".7"/><circle cx="19" cy="-101.5" r="3.4" fill="${DEEP_DARK}"/>` + lantern(-56, -16, 13) + lantern(64, -22, 11) + lantern(30, -8, 9);
}

/** A tentacle from (x, y), curling over `side` (-1 left, 1 right), `h` tall. */
function tentacle(x: number, y: number, h: number, side: number, w = 9): string {
  const tip = { x: x + side * h * 0.45, y: y - h };
  const curl = `${tip.x + side * 10} ${tip.y + 6} ${tip.x + side * 6} ${tip.y + 16} ${tip.x - side * 2} ${tip.y + 10}`;
  const outer = `M${x - w} ${y}C${x - w + side * 4} ${y - h * 0.5} ${tip.x - side * 14} ${tip.y + h * 0.3} ${tip.x} ${tip.y}C${curl}`;
  const inner = `C${tip.x + side * 2} ${tip.y + h * 0.35} ${x + w + side * 6} ${y - h * 0.45} ${x + w} ${y}Z`;
  let suckers = '';
  for (let t = 0.25; t < 0.85; t += 0.15) {
    const sx = x + side * h * 0.45 * t * 0.9 + side * 4;
    const sy = y - h * t;
    suckers += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${(2.6 - t * 1.6).toFixed(1)}" fill="${BONE}" opacity=".75"/>`;
  }
  return `<path d="${outer}${inner}" fill="url(#tentacle)" stroke="${TAR}" stroke-width="1.4" stroke-linejoin="round"/>${suckers}`;
}

/** Carved waves for the foot of a creature, where a ship would have its hull. */
const swell = (w: number, y: number) =>
  `<path d="M${-w} ${y}q${w / 6} -12 ${w / 3} 0t${w / 3} 0t${w / 3} 0t${w / 3} 0t${w / 3} 0t${w / 3} 0v14h${-2 * w}Z" fill="#1f4468" stroke="${TAR}" stroke-width="1.2"/>` +
  `<path d="M${-w + 6} ${y + 4}q${w / 6} -8 ${w / 3} 0t${w / 3} 0t${w / 3} 0t${w / 3} 0t${w / 3} 0" fill="none" stroke="${PALETTE.crest}" stroke-width="1.6" stroke-linecap="round"/>`;

/** A kraken rearing out of a carved swell, arms up. */
function kraken(): string {
  const rng = createRng(41);
  let out = stand(rng);
  out += tentacle(-44, 12, 70, -1, 8) + tentacle(46, 12, 76, 1, 8) + tentacle(-20, 10, 96, -1, 9) + tentacle(24, 10, 100, 1, 9);
  // The mantle, and its eyes.
  out += `<path d="M-30 6C-34-30-22-62 2-66C26-62 36-30 30 6Z" fill="url(#tentacle)" stroke="${TAR}" stroke-width="1.6"/>`;
  out += `<path d="M-14-48c6-6 22-6 28 0" fill="none" stroke="${FLESH[0]}" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>`;
  out += `<ellipse cx="-12" cy="-18" rx="8" ry="6.4" fill="${GLOW}" stroke="${TAR}" stroke-width="1.4"/><rect x="-13.4" y="-23" width="2.8" height="10" rx="1.4" fill="${TAR}"/>`;
  out += `<ellipse cx="14" cy="-18" rx="8" ry="6.4" fill="${GLOW}" stroke="${TAR}" stroke-width="1.4"/><rect x="12.6" y="-23" width="2.8" height="10" rx="1.4" fill="${TAR}"/>`;
  out += swell(66, 12);
  return out;
}

/** A shrine of the Choir: a black standing stone on a rock, its runes lit green. */
function shrine(): string {
  const rng = createRng(51);
  let out = stand(rng);
  out += `<path d="M-60 30-48 6-30 0-8 4 14-2 40 4 56 12 62 30Z" fill="${PALETTE.rockMid}" stroke="${TAR}" stroke-width="1.4" stroke-linejoin="round"/>`;
  out += `<path d="M-48 6-30 0-8 4 14-2 40 4 56 12 40 14-8 12-40 14Z" fill="${PALETTE.rockLit}" opacity=".35"/>`;
  out += `<circle cx="0" cy="-48" r="44" fill="url(#deep-glow)" opacity=".55"/>`;
  out += `<path d="M-20 4-24-74Q-6-98 14-84L22 4Z" fill="${TAR}" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/>`;
  out += `<path d="M-18-70Q-6-88 10-80" fill="none" stroke="#3a3f4a" stroke-width="3" stroke-linecap="round"/>`;
  // An eye and a wave, cut into the stone.
  out += `<path d="M-12-50q12-12 24 0q-12 12-24 0Z" fill="none" stroke="${GLOW}" stroke-width="2.4"/><circle cx="0" cy="-50" r="3.4" fill="${GLOW}"/>`;
  out += `<path d="M-12-28q4-5 8 0t8 0 8 0M-10-14q4-5 8 0t8 0 6 0" fill="none" stroke="${DEEP_COLOR}" stroke-width="2" stroke-linecap="round"/>`;
  // Offerings at its foot.
  out += `<circle cx="-34" cy="2" r="4" fill="${BONE}" stroke="${TAR}"/><path d="M28 4q5-8 10 0" fill="${BONE}" stroke="${TAR}"/>`;
  return out;
}

/** Ommoth, the Drowned Sun: a dead sun with an eye in it, rising on a crown of arms. */
function sleeper(): string {
  let out = '';
  out += `<circle cx="0" cy="-58" r="96" fill="url(#deep-glow)" opacity=".5"/>`;
  for (let i = 0; i < 6; i++) {
    const x = -70 + i * 28;
    out += tentacle(x, 22, 70 + (i % 2) * 34 + (i === 2 || i === 3 ? 30 : 0), i < 3 ? -1 : 1, 10);
  }
  // Its corona: the black rays of a sun gone out.
  let rays = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const [r0, r1] = [56, i % 2 ? 74 : 86];
    rays += `M${(Math.cos(a - 0.08) * r0).toFixed(1)} ${(-58 + Math.sin(a - 0.08) * r0).toFixed(1)}L${(Math.cos(a) * r1).toFixed(1)} ${(-58 + Math.sin(a) * r1).toFixed(1)}L${(Math.cos(a + 0.08) * r0).toFixed(1)} ${(-58 + Math.sin(a + 0.08) * r0).toFixed(1)}Z`;
  }
  out += `<path d="${rays}" fill="#1a0c18" stroke="#5a1f2c" stroke-width="1.2" stroke-linejoin="round"/>`;
  out += `<circle cx="0" cy="-58" r="58" fill="url(#dead-sun)" stroke="${TAR}" stroke-width="2.4"/>`;
  // The eye.
  out += `<path d="M-40-58Q0-92 40-58Q0-24-40-58Z" fill="${BONE}" stroke="${TAR}" stroke-width="2.4"/>`;
  out += `<circle cx="0" cy="-58" r="17" fill="${DEEP_COLOR}" stroke="${TAR}" stroke-width="2"/><ellipse cx="0" cy="-58" rx="4.6" ry="15" fill="${TAR}"/>`;
  out += `<circle cx="-6" cy="-66" r="3.4" fill="#fff" opacity=".8"/>`;
  out += swell(96, 22);
  return out;
}

/** A ghost ship: a sloop of moonlit glass, you can see the stand through it, and a crew of green outlines. */
function ghostShip(): string {
  const hull = carvedSloop(GLOW).replaceAll('url(#linen)', '#d8fff0').replaceAll('url(#w-walnut)', '#b4f4d0').replaceAll('url(#wd-walnut)', '#8fdcc6');
  let crew = '';
  for (const x of [-30, -10, 12]) crew += `<path d="M${x} -14v-12a4 4 0 0 1 8 0v12" fill="none" stroke="${GLOW}" stroke-width="1.6"/><circle cx="${x + 4}" cy="-32" r="4" fill="none" stroke="${GLOW}" stroke-width="1.6"/>`;
  return `<g opacity=".72">${hull}</g>` + crew + lantern(-56, -16, 12);
}

/** The Widow's Wake: a galleon tarred black, sails in rags, every gunport lit green, and a widow's veil on the flag. */
function widowsWake(): string {
  const hull = carvedGalleon(DEEP_COLOR).replaceAll('url(#linen)', 'url(#shroud)');
  let ports = '';
  for (const x of [-34, -20, -6, 8, 22, 36]) ports += `<rect x="${x}" y="${(-12 + (x * x) / 2400 + 5.6).toFixed(1)}" width="5" height="4.4" fill="${GLOW}"/>`;
  return `<g filter="url(#tar)">${hull}</g>` + ports + lantern(-62, -36, 14) + lantern(74, -14, 11) + `<path d="M-90-40h16v10h-16z" fill="${DEEP_DARK}" stroke="${TAR}" stroke-width=".7"/><path d="M-86-38q4 6 8 0" fill="none" stroke="${BONE}" stroke-width="1.2"/>`;
}

/** A Tidecaller: a white sloop with a shell for a prow, and its priests' song in pale rings around it. */
function tidecaller(): string {
  const hull = carvedSloop('#9fe8ff').replaceAll('url(#w-walnut)', '#efe6d4').replaceAll('url(#wd-walnut)', '#d9ccb0');
  const shell = `<path d="M66-22q14-6 18 6q-8 14-22 10z" fill="#f6dccb" stroke="${TAR}" stroke-width="1"/><path d="M70-18l10 2M68-13l12 0M68-8l10-2" stroke="#c9a08a" stroke-width=".9"/>`;
  const song = `<circle cx="0" cy="-60" r="40" fill="none" stroke="#9fe8ff" stroke-width="1.4" stroke-dasharray="6 5" opacity=".7"/><circle cx="0" cy="-60" r="54" fill="none" stroke="#9fe8ff" stroke-width="1" stroke-dasharray="4 7" opacity=".45"/>`;
  return song + hull + shell;
}

/** A graveyard of the Armada: a ring of broken masts out of the water, green light between them. */
function graveyard(): string {
  const rng = createRng(53);
  let out = stand(rng) + swell(62, 12);
  out += `<ellipse cx="0" cy="8" rx="40" ry="10" fill="url(#deep-glow)"/>`;
  for (const [x, h, lean] of [[-40, 70, -8], [-18, 96, 4], [8, 84, -3], [30, 76, 9], [46, 52, -6]] as const) {
    out += `<path d="M${x} 10l${lean} -${h}" stroke="${TAR}" stroke-width="5" stroke-linecap="round"/><path d="M${x + lean * 0.7 - 12} ${10 - h * 0.7}h24" stroke="${TAR}" stroke-width="3" stroke-linecap="round"/>`;
    out += `<path d="M${x + lean * 0.7 - 10} ${12 - h * 0.7}l4 14l6-8l5 12" fill="none" stroke="#3a3f3c" stroke-width="2"/>`;
  }
  out += lantern(-18 + 4, -78, 10) + lantern(30 + 7, -50, 8);
  return out;
}

/** A coral spire of the Sunken Court: a white branching tower, pale blue light at its tips. */
function spire(): string {
  const rng = createRng(57);
  let out = stand(rng);
  out += `<path d="M-60 30-48 6-30 0-8 4 14-2 40 4 56 12 62 30Z" fill="${PALETTE.rockMid}" stroke="${TAR}" stroke-width="1.4" stroke-linejoin="round"/>`;
  out += `<path d="M-14 4C-18-30-10-60-4-96C0-70 6-60 4-40C12-56 20-64 26-74C24-50 16-30 14 4Z" fill="#f6ece0" stroke="${TAR}" stroke-width="1.4" stroke-linejoin="round"/>`;
  out += `<path d="M-10-20c-12-6-18-18-20-30c8 6 14 10 18 10M10-30c10-4 16-14 18-24" fill="none" stroke="#f6ece0" stroke-width="5" stroke-linecap="round"/>`;
  for (const [x, y] of [[-4, -96], [26, -74], [-30, -50], [28, -54]] as const) out += `<circle cx="${x}" cy="${y}" r="5" fill="#9fe8ff" opacity=".9"/><circle cx="${x}" cy="${y}" r="11" fill="#9fe8ff" opacity=".25"/>`;
  return out;
}

/** The pieces a shrine of each Old One is drawn as. */
export type ShrineModel = 'shrine' | 'graveyard' | 'spire';
const SHRINE_OF: Record<OldOneId, ShrineModel> = { ommoth: 'shrine', armada: 'graveyard', atlantis: 'spire' };

/** How big each piece stands next to a ship drawn at the same scale. */
const SIZE: Record<HorrorKind | ShrineModel, number> = {
  cultist: 0.46, kraken: 0.5, sleeper: 0.62, shrine: 0.46, ghost: 0.46, galleon: 0.56, tidecaller: 0.46, graveyard: 0.46, spire: 0.46,
};
/** Moves the model's middle, rather than its foot, onto the anchor point. */
const LIFT = 36;

const MODELS: Record<HorrorKind | ShrineModel, () => string> = {
  cultist: choirShip, kraken, sleeper, shrine, ghost: ghostShip, galleon: widowsWake, tidecaller, graveyard, spire,
};

/** Every piece of the Deep, built once for the map's <defs>, with the gradients they share. */
export const HORROR_DEFS =
  DEEP_DEFS +
  (Object.keys(MODELS) as (HorrorKind | ShrineModel)[])
    .map((id) => `<g id="deep-${id}" transform="scale(${SIZE[id]}) translate(0 ${LIFT})">${MODELS[id]()}</g>`)
    .join('');

/** A piece of the Deep centred on (0, 0), the size of a ship. Needs HORROR_DEFS in the document. */
export const drawHorror = (kind: HorrorKind): string => `<use href="#deep-${kind}"/>`;

/** A shrine of the Old One, anchored like a port. Needs HORROR_DEFS in the document. */
export const drawShrine = (foe: OldOneId = 'ommoth'): string => `<use href="#deep-${SHRINE_OF[foe]}"/>`;

/** The Deep's emblem, for a 64 x 64 box: an eye opening in the dark water. */
export const DEEP_EMBLEM =
  `<circle cx="32" cy="32" r="30" fill="${DEEP_DARK}" stroke="${DEEP_COLOR}" stroke-width="2"/>` +
  `<path d="M8 44q6-5 12 0t12 0 12 0 12 0" fill="none" stroke="#2f6f86" stroke-width="2.4" stroke-linecap="round"/>` +
  `<path d="M10 30Q32 8 54 30Q32 52 10 30Z" fill="${BONE}" stroke="#000" stroke-width="1.6"/>` +
  `<circle cx="32" cy="30" r="10" fill="${DEEP_COLOR}" stroke="#000" stroke-width="1.4"/><ellipse cx="32" cy="30" rx="2.8" ry="9" fill="#000"/>`;

/**
 * The doom eye for the HUD, for a 48 x 48 box. Its lid opens as doom rises: `open` runs from 0, shut, to 1, wide
 * awake.
 */
export function doomEye(open: number): string {
  const lid = Math.max(0.08, Math.min(1, open));
  const h = 15 * lid;
  return (
    `<circle cx="24" cy="24" r="22" fill="${DEEP_DARK}" stroke="${DEEP_COLOR}" stroke-width="2"/>` +
    `<path d="M6 24Q24 ${24 - h * 1.6} 42 24Q24 ${24 + h * 1.6} 6 24Z" fill="${BONE}" stroke="#000" stroke-width="1.6"/>` +
    (lid > 0.2 ? `<circle cx="24" cy="24" r="${(7 * Math.min(1, lid + 0.2)).toFixed(1)}" fill="${DEEP_COLOR}"/><ellipse cx="24" cy="24" rx="2" ry="${(6 * lid).toFixed(1)}" fill="#000"/>` : '') +
    `<path d="M6 24Q24 ${24 - h * 1.6} 42 24" fill="none" stroke="#000" stroke-width="2.4" stroke-linecap="round"/>`
  );
}

/** A ward: a seal of the old sailors, a star in a ring over a wave. For a 48 x 48 box. */
export const WARD_ICON =
  `<circle cx="24" cy="24" r="21" fill="#26305c" stroke="${PALETTE.sun}" stroke-width="2.4"/>` +
  `<path d="M24 7 28 19 41 19 31 27 35 40 24 32 13 40 17 27 7 19 20 19Z" fill="${PALETTE.sun}" stroke="#5a2f48" stroke-width="1.4" stroke-linejoin="round"/>` +
  `<path d="M12 37q4-4 8 0t8 0 8 0" fill="none" stroke="${PALETTE.foam}" stroke-width="2" stroke-linecap="round"/>`;

/** A broken ward, cracked through, for the wards list. */
export const BROKEN_WARD_ICON =
  `<circle cx="24" cy="24" r="21" fill="#2a1d2a" stroke="#ff6b5e" stroke-width="2.4"/>` +
  `<path d="M24 7 28 19 41 19 31 27 35 40 24 32 13 40 17 27 7 19 20 19Z" fill="#6b3a4a" stroke="#1a0c18" stroke-width="1.4" stroke-linejoin="round"/>` +
  `<path d="m20 6 6 12-5 7 6 10-3 9" fill="none" stroke="#ff6b5e" stroke-width="2.6" stroke-linejoin="round"/>`;

/** The Maw, marked on the centre of the map: a whirlpool around a sleeping eye. Drawn around (0, 0), about 40 across. */
export function drawMaw(awake: boolean): string {
  let swirl = '';
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3;
    const p = (r: number, t: number) => `${(Math.cos(a + t) * r).toFixed(1)} ${(Math.sin(a + t) * r * 0.62).toFixed(1)}`;
    swirl += `M${p(20, 0)}Q${p(18, 1.2)} ${p(10, 2)}T${p(4, 3.2)}`;
  }
  return (
    `<ellipse rx="22" ry="14" fill="${DEEP_DARK}" fill-opacity=".85" stroke="${DEEP_COLOR}" stroke-width="2"/>` +
    `<path d="${swirl}" fill="none" stroke="${DEEP_COLOR}" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>` +
    (awake
      ? `<path d="M-10 0Q0-9 10 0Q0 9-10 0Z" fill="${BONE}" stroke="#000"/><ellipse rx="1.6" ry="4.6" fill="#000"/>`
      : `<path d="M-9 0Q0 5 9 0" fill="none" stroke="${GLOW}" stroke-width="2" stroke-linecap="round"/>`)
  );
}
