import { OMENS, type OmenId } from '../engine/deep';
import { DEEP_COLOR, DEEP_DARK, doomEye } from './deep';

/**
 * The doom deck: the Old One's omens drawn as dark tarot cards, one turned at the end of every year. The face has a
 * night picture in an arch and the omen's name on a ribbon; the back is the doom eye on black water.
 * Markup for a viewBox of 0 0 100 170.
 */

const BONE = '#e8e0c8';
const PALE = '#b6ffcf';
const INK = '#06120d';
const BLOOD = '#c0392b';
const line = (width = 1.6, color = PALE) => `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
/** A row of small waves across the arch, at a height. */
const waves = (y: number, color = '#2f6f86', width = 1.6) => `<path d="M16 ${y}q5-4 10 0t10 0 10 0 10 0 10 0 10 0 10 0" ${line(width, color)}/>`;
/** Dark water filling the arch from a height down. */
const sea = (y: number, color = '#0c2a33') => `<path d="M13 ${y}h74v${134 - y}H13Z" fill="${color}"/>`;
const stars = `<g fill="${PALE}" opacity=".7"><circle cx="24" cy="44" r=".9"/><circle cx="72" cy="40" r="1.1"/><circle cx="62" cy="54" r=".7"/><circle cx="32" cy="58" r=".7"/><circle cx="78" cy="62" r=".8"/></g>`;

/** One picture per omen, drawn in the arch. */
const VISIONS: Record<OmenId, string> = {
  // A bell ringing under the water, its notes rising in rings.
  choir:
    sea(84) + waves(84) +
    `<path d="M40 118c0-14 4-22 10-22s10 8 10 22Z" fill="#7a6a3a" stroke="${PALE}" stroke-width="1.3"/><circle cx="50" cy="120" r="2.6" fill="${PALE}"/>` +
    `<path d="M38 72a14 8 0 0 1 24 0M32 62a20 11 0 0 1 36 0M27 51a26 14 0 0 1 46 0" ${line(1.2)}/>`,
  // Tentacles coming up out of black water.
  kraken:
    sea(96, '#040a0c') + waves(96, '#1f4a40') +
    `<path d="M28 100c-6-18 4-34 14-34-6 6-9 16-4 34" fill="#3d6b55" stroke="${PALE}" stroke-width="1.3"/>` +
    `<path d="M52 100c-4-26 12-46 24-44-10 6-16 22-14 44" fill="#3d6b55" stroke="${PALE}" stroke-width="1.3"/>` +
    `<path d="M42 100c2-14 0-22-6-28 10 4 14 14 12 28" fill="#2f5544" stroke="${PALE}" stroke-width="1.1"/>` +
    `<g fill="${PALE}"><circle cx="34" cy="84" r="1.2"/><circle cx="33" cy="92" r="1.2"/><circle cx="62" cy="74" r="1.2"/><circle cx="60" cy="84" r="1.2"/></g>`,
  // A drowned sailor walking up the beach, weed hanging off him.
  drowned:
    `<path d="M13 112c20-6 54-6 74 0v22H13Z" fill="#6a5d43"/>` + sea(120, '#0c2a33') +
    `<circle cx="50" cy="58" r="7" fill="#9fb8a6" stroke="${INK}" stroke-width="1"/><circle cx="47.5" cy="58" r="1.4" fill="${INK}"/><circle cx="52.5" cy="58" r="1.4" fill="${INK}"/>` +
    `<path d="M42 68h16l3 26h-6l-2 18h-4l-1-16-1 16h-4l-2-18h-6Z" fill="#41594c" stroke="${PALE}" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path d="M42 70l-8 18M58 70l8 18" ${line(2.4, '#9fb8a6')}/><path d="M44 72c1 6-2 10 0 16M56 72c-1 6 2 10 0 14" ${line(1, '#2f8a5a')}/>`,
  // A black standing stone that hums with green light.
  shrine:
    `<path d="M13 112h74v22H13Z" fill="#33302a"/>` +
    `<path d="M40 112l2-52 8-6 8 6 2 52Z" fill="#111" stroke="${DEEP_COLOR}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M50 66v10M46 82h8M50 88v12" ${line(1.4, DEEP_COLOR)}/>` +
    `<path d="M30 80a22 22 0 0 0 0 20M70 80a22 22 0 0 1 0 20M24 74a30 30 0 0 0 0 32M76 74a30 30 0 0 1 0 32" ${line(1, DEEP_COLOR)}/>`,
  // A sun burning at the bottom of the sea.
  dreams:
    stars + waves(70, '#2f6f86') + sea(74, '#0a1f2a') +
    `<circle cx="50" cy="108" r="13" fill="${DEEP_COLOR}" opacity=".35"/><circle cx="50" cy="108" r="8" fill="${PALE}"/>` +
    `<path d="M50 90v-6M50 126v6M32 108h-6M68 108h6M37 95l-4-4M63 95l4-4M37 121l-4 4M63 121l4 4" ${line(1.4)}/>`,
  // A red moon over the water, and its red road on the waves.
  moon:
    stars + sea(96) + waves(96, '#5a2a2a') +
    `<circle cx="50" cy="64" r="16" fill="${BLOOD}" stroke="#ff8a7a" stroke-width="1.2"/><circle cx="44" cy="60" r="3" fill="#8f2a20"/><circle cx="56" cy="70" r="2" fill="#8f2a20"/>` +
    `<path d="M44 104h12M42 112h16M40 120h20" ${line(1.6, BLOOD)}/>`,
  // A mast and its shrouds, and the wind in them curling into a whisper.
  whispers:
    sea(116) + waves(116) +
    `<path d="M50 44v72M50 56 26 112M50 56l24 56M38 82h24M34 94h32" ${line(1.2, BONE)}/><path d="M42 50h16" ${line(2, BONE)}/>` +
    `<path d="M22 66c8-6 14 2 8 6s4 10 10 4M60 60c6-4 14 0 10 6s4 8 8 4" ${line(1.2)}/>` +
    `<circle cx="66" cy="96" r="5" fill="#6f7f5c" stroke="#c9d6a8" stroke-width="1"/>`,
  // A beach of bones, and a skull rising.
  bones:
    `<path d="M13 104c22-8 52-8 74 0v30H13Z" fill="#5d5240"/>` +
    `<path d="M40 76a10 10 0 1 1 20 0c0 4-2 6-4 7v5H44v-5c-2-1-4-3-4-7Z" fill="${BONE}"/>` +
    `<circle cx="45.5" cy="76" r="2.8" fill="${INK}"/><circle cx="54.5" cy="76" r="2.8" fill="${INK}"/><path d="M47 88v-3M50 88v-3M53 88v-3" ${line(1, INK)}/>` +
    `<path d="M22 116l16 6M62 122l16-8M30 126l10-2M58 110l8 4" ${line(2.6, BONE)}/>`,
  // A flat calm under the stars, the moon's reflection perfectly still.
  calm:
    stars + sea(92, '#0a1f2a') +
    `<circle cx="50" cy="60" r="9" fill="${BONE}"/><path d="M16 92h68" ${line(1, PALE)}/>` +
    `<ellipse cx="50" cy="106" rx="7" ry="2" fill="${BONE}" opacity=".6"/><ellipse cx="50" cy="114" rx="4" ry="1.2" fill="${BONE}" opacity=".4"/>`,
  // A boat full of the dead, rowing, with a lantern in the bow.
  press:
    sea(98) + waves(98) +
    `<path d="M24 98h52l-6 10H30Z" fill="#3a2f28" stroke="${PALE}" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<g fill="#9fb8a6"><circle cx="38" cy="88" r="3.4"/><circle cx="50" cy="88" r="3.4"/><circle cx="62" cy="88" r="3.4"/></g>` +
    `<path d="M38 92v6M50 92v6M62 92v6" ${line(3, '#41594c')}/><path d="M34 94l-8 16M58 94l-6 16" ${line(1.2, BONE)}/>` +
    `<path d="M74 98V78" ${line(1.2, BONE)}/><circle cx="74" cy="76" r="3.4" fill="${DEEP_COLOR}"/>`,
  // A ship under full black canvas.
  sails:
    sea(104) + waves(104) +
    `<path d="M28 100h46l-6 8H34Z" fill="#2a2420" stroke="${PALE}" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M50 100V46" ${line(1.4, BONE)}/>` +
    `<path d="M50 50c12 4 16 14 14 24-4-2-10-2-14 0ZM50 76c14 2 18 12 16 20-4-2-12-2-16 0Z" fill="#111" stroke="${PALE}" stroke-width="1"/>` +
    `<path d="M50 52c-10 4-14 12-12 20 4-2 8-2 12 0Z" fill="#111" stroke="${PALE}" stroke-width="1"/>` +
    `<path d="M22 58c6 0 10-4 12-8M18 74c6 0 10-2 12-6" ${line(1)}/>`,
  // A ring of masts out of the water, green lights between them.
  graves:
    sea(90) + waves(90) +
    `<path d="M26 112V70M40 106V58M60 106V58M74 112V70M26 80h-6M40 68h8M60 68h-8M74 80h6" ${line(1.8, BONE)}/>` +
    `<g fill="${DEEP_COLOR}"><circle cx="33" cy="96" r="2.2"/><circle cx="50" cy="90" r="2.6"/><circle cx="67" cy="96" r="2.2"/><circle cx="50" cy="104" r="1.8"/></g>`,
  // A cut rope over the side, and a boat pulling away.
  mutiny:
    sea(100) + waves(100) +
    `<path d="M24 52h30v48" ${line(1.8, BONE)}/><path d="M54 52c0 10 4 16 10 18" ${line(1.4, '#a08458')}/><path d="M62 68l4 6M66 66l-2 8" ${line(1.4, BLOOD)}/>` +
    `<path d="M58 112h22l-3 5H61Z" fill="#3a2f28" stroke="${PALE}" stroke-width="1"/><circle cx="66" cy="108" r="2.2" fill="#9fb8a6"/><circle cx="72" cy="108" r="2.2" fill="#9fb8a6"/>`,
  // A tide mark on a post, and the water far above it.
  high:
    sea(64, '#0c2a33') + waves(64) +
    `<path d="M38 134V54" ${line(3, '#a08458')}/><path d="M34 112h8M34 100h8M34 88h8" ${line(1.2, BONE)}/>` +
    `<path d="M56 98l6-12 6 12Z" fill="#6a5d43" stroke="${PALE}" stroke-width="1"/><path d="M62 86v-8l6 3-6 3" fill="${BONE}"/>`,
  // A bell tower going down under the waves.
  bells:
    sea(70) + waves(70) +
    `<path d="M40 134V84l10-12 10 12v50Z" fill="#4a5a60" stroke="${PALE}" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M45 102c0-6 2-9 5-9s5 3 5 9Z" fill="#c9a84a"/><path d="M28 60c4-4 4-10 0-14M72 60c-4-4-4-10 0-14" ${line(1.2)}/>` +
    `<g fill="${PALE}" opacity=".6"><circle cx="34" cy="90" r="1.4"/><circle cx="66" cy="100" r="1.2"/><circle cx="30" cy="112" r="1"/></g>`,
  // A white coral spire standing out of the beach.
  spire:
    `<path d="M13 114h74v20H13Z" fill="#6a5d43"/>` +
    `<path d="M44 114l3-40 3-24 3 24 3 40Z" fill="#f0ece0" stroke="${PALE}" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M47 84l-8-8M53 92l8-10M46 100l-7-4M54 72l6-6" ${line(2, '#f0ece0')}/><path d="M50 56v50" ${line(.8, '#9fb8a6')}/>`,
  // The sea drawn far back, and a spade at a wall.
  low:
    sea(122) + waves(122) +
    `<path d="M13 100c24-4 50-4 74 0v22H13Z" fill="#8a7a58"/>` +
    `<path d="M24 100V88h28v12" fill="#7c7484" stroke="${PALE}" stroke-width="1.2"/><path d="M24 94h28M32 88v6M42 94v6" ${line(.8, INK)}/>` +
    `<path d="M66 64l-8 34" ${line(2, '#a08458')}/><path d="M54 96l8 2-2 8-8-2Z" fill="${BONE}"/>`,
};

const ARCH = 'M13 134V64a37 37 0 0 1 74 0v70';

const frame =
  `<defs><linearGradient id="omen-sky" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0" stop-color="#03080a"/><stop offset=".6" stop-color="#0d2620"/><stop offset="1" stop-color="#1a3a30"/></linearGradient>` +
  `<clipPath id="omen-arch"><path d="${ARCH}Z"/></clipPath></defs>` +
  `<rect width="100" height="170" rx="7" fill="#16231e"/>` +
  `<rect x="4.5" y="4.5" width="91" height="161" rx="4" fill="none" stroke="${DEEP_COLOR}" stroke-width="1.6"/>` +
  `<rect x="7.5" y="7.5" width="85" height="155" rx="2.5" fill="none" stroke="#000" stroke-width=".6"/>` +
  `<path d="${ARCH}Z" fill="url(#omen-sky)" stroke="#000" stroke-width="1.4"/>`;

const close =
  `<path d="${ARCH}" fill="none" stroke="${DEEP_COLOR}" stroke-width="1.2"/>` +
  `<path d="M14 139h72l-4 7.5 4 7.5H14l4-7.5Z" fill="${DEEP_DARK}" stroke="${DEEP_COLOR}" stroke-width="1"/>` +
  `<g fill="${DEEP_COLOR}"><circle cx="11" cy="11" r="1.6"/><circle cx="89" cy="11" r="1.6"/><circle cx="11" cy="159" r="1.6"/><circle cx="89" cy="159" r="1.6"/></g>`;

const text = (x: number, y: number, size: number, fill: string, s: string) =>
  `<text x="${x}" y="${y}" font-family="'IM Fell English', Georgia, serif" font-size="${size}" text-anchor="middle" fill="${fill}">${s}</text>`;

/** An omen, face up, as a card of the doom deck. */
export function drawOmen(id: OmenId): string {
  const name = OMENS[id].title;
  const size = Math.min(9, 112 / name.length);
  return (
    frame +
    `<g clip-path="url(#omen-arch)">${VISIONS[id]}</g>` +
    close +
    text(50, 21, 8, DEEP_COLOR, 'Doom') +
    text(50, 149.5 + (9 - size) / 3, size, PALE, name)
  );
}

/** The back of every card of the doom deck: the doom eye, half open, over black water. */
export const OMEN_BACK =
  `<rect width="100" height="170" rx="7" fill="#0b1712"/>` +
  `<rect x="4.5" y="4.5" width="91" height="161" rx="4" fill="none" stroke="${DEEP_COLOR}" stroke-width="1.6"/>` +
  `<rect x="10" y="10" width="80" height="150" rx="3" fill="none" stroke="${DEEP_COLOR}" stroke-width=".6" stroke-dasharray="2 3"/>` +
  `<g transform="translate(22 57) scale(1.1667)">${doomEye(0.6)}</g>` +
  `<path d="M18 126q8-6 16 0t16 0 16 0 16 0M18 136q8-6 16 0t16 0 16 0 16 0" ${line(1.4, '#2f6f86')}/>` +
  `<path d="M50 22l4 8-4 8-4-8Z" fill="${DEEP_COLOR}"/>`;
