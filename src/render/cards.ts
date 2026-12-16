import type { Card } from '../engine/game';

/**
 * Cards drawn as tarot cards: a parchment card with a gold double border, a
 * numeral, an arched picture of a nautical arcana and a title ribbon.
 * Cards have no rules yet, so the arcana are decoration, cycled by card id.
 * Markup for a viewBox of 0 0 100 170.
 */

const INK = '#4a2340';
const GOLD = '#e6b155';
const PALE = '#ffe7b0';
const SUN = '#ffc48a';
/** Line-art attributes: one stroke colour and width per call, never repeated. */
const line = (width = 1.6, color = PALE) => `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
const S = line();

const ARCANA: readonly { name: string; art: string }[] = [
  {
    name: 'The Lantern',
    art:
      `<path d="M50 52v-6M44 52a6 6 0 0 1 12 0" ${S}/>` +
      `<path d="M40 56h20l-2 4H42zM42 60h16l2 32H40z" fill="#2b2446" stroke="${PALE}" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<path d="M50 64c6 8 7 13 7 17a7 7 0 0 1-14 0c0-4 2-9 7-17Z" fill="${SUN}"/><path d="M50 74c2.6 3.4 3 5 3 7a3 3 0 0 1-6 0c0-2 1-3.6 3-7Z" fill="#fff6e0"/>` +
      `<path d="M40 92h20l2 4H38z" fill="${GOLD}" stroke="${PALE}" stroke-width="1.2"/>`,
  },
  {
    name: 'The Tide',
    art:
      `<path d="M56 46a17 17 0 1 0 12 26 14 14 0 0 1-12-26Z" fill="${PALE}"/>` +
      `<path d="M28 88q5-6 10 0t10 0 10 0 10 0 10 0M30 96q5-6 10 0t10 0 10 0 10 0M34 104q4-5 8 0t8 0 8 0 8 0" ${S}/>`,
  },
  {
    name: 'The Kraken',
    art:
      `<path d="M30 108c-4-16 2-30 14-34 8-3 12-12 6-18-4-4-10 0-8 5" ${line(5, SUN)}/>` +
      `<path d="M70 108c4-14-2-26-12-30-7-3-9-11-4-15 4-3 9 1 7 5" ${line(4.4, SUN)}/>` +
      `<path d="M50 110c0-12 4-18 10-22" ${line(3.6, SUN)}/>` +
      `<g fill="${PALE}"><circle cx="33" cy="96" r="1.4"/><circle cx="35" cy="86" r="1.4"/><circle cx="40" cy="78" r="1.3"/><circle cx="66" cy="96" r="1.3"/><circle cx="64" cy="86" r="1.2"/></g>`,
  },
  {
    name: 'The Compass',
    art:
      `<circle cx="50" cy="78" r="24" ${S}/><circle cx="50" cy="78" r="19" ${line(.8)}/>` +
      `<path d="M50 50l5 23 23 5-23 5-5 23-5-23-23-5 23-5Z" fill="${SUN}" stroke="${PALE}" stroke-width="1"/>` +
      `<path d="M50 62l3 13 13 3-13 3-3 13-3-13-13-3 13-3Z" fill="#2b2446" stroke="${PALE}" stroke-width=".8" transform="rotate(45 50 78)"/>` +
      `<circle cx="50" cy="78" r="2.4" fill="${PALE}"/>`,
  },
  {
    name: 'The Anchor',
    art:
      `<circle cx="50" cy="54" r="5" ${line(2.4)}/><path d="M50 59v44M40 68h20" ${line(3)}/>` +
      `<path d="M30 86c0 12 9 18 20 18s20-6 20-18" ${line(3)}/><path d="M26 90l4-6 5 5M74 90l-4-6-5 5" ${line(2.4)}/>`,
  },
  {
    name: 'The Star',
    art:
      `<path d="M50 52l5 18 18 5-18 5-5 18-5-18-18-5 18-5Z" fill="${SUN}"/>` +
      `<path d="M50 60l3 12 12 3-12 3-3 12-3-12-12-3 12-3Z" fill="#fff6e0" transform="rotate(45 50 75)"/>` +
      `<g fill="${PALE}"><circle cx="30" cy="56" r="1.8"/><circle cx="72" cy="60" r="1.4"/><circle cx="68" cy="98" r="1.8"/><circle cx="32" cy="96" r="1.3"/></g>` +
      `<path d="M30 106q10-5 20 0t20 0" ${S}/>`,
  },
  {
    name: 'The Wheel',
    art:
      `<circle cx="50" cy="78" r="17" ${line(3.4)}/><circle cx="50" cy="78" r="5" fill="${SUN}" stroke="${PALE}" stroke-width="1.4"/>` +
      Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        const p = (r: number) => `${(50 + Math.cos(a) * r).toFixed(1)} ${(78 + Math.sin(a) * r).toFixed(1)}`;
        return `<path d="M${p(5)}L${p(26)}" ${line(2.4)}/><circle cx="${p(28).split(' ')[0]}" cy="${p(28).split(' ')[1]}" r="2.6" fill="${SUN}"/>`;
      }).join(''),
  },
];

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/** Rays behind every picture, like a halo. */
const RAYS = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2;
  const p = (r: number) => `${(50 + Math.cos(a) * r).toFixed(1)} ${(78 + Math.sin(a) * r).toFixed(1)}`;
  return `M${p(30)}L${p(i % 2 ? 44 : 52)}`;
}).join('');

const FRAME =
  `<defs><linearGradient id="tarot-sky" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0" stop-color="#1d1a45"/><stop offset=".55" stop-color="#4b3366"/><stop offset="1" stop-color="#a84f72"/></linearGradient></defs>` +
  `<rect width="100" height="170" rx="7" fill="#f3e3c4"/>` +
  `<rect x="4.5" y="4.5" width="91" height="161" rx="4" fill="none" stroke="${GOLD}" stroke-width="1.6"/>` +
  `<rect x="7.5" y="7.5" width="85" height="155" rx="2.5" fill="none" stroke="${INK}" stroke-width=".6"/>` +
  `<path d="M13 134V64a37 37 0 0 1 74 0v70Z" fill="url(#tarot-sky)" stroke="${INK}" stroke-width="1.4"/>` +
  `<path d="${RAYS}" stroke="${GOLD}" stroke-width=".8" opacity=".55" clip-path="url(#tarot-arch)"/>` +
  `<clipPath id="tarot-arch"><path d="M13 134V64a37 37 0 0 1 74 0v70Z"/></clipPath>` +
  `<path d="M13 134V64a37 37 0 0 1 74 0v70" fill="none" stroke="${GOLD}" stroke-width=".8" transform="translate(50 92) scale(.94) translate(-50 -92)"/>` +
  `<path d="M8 140h84v15H8z" fill="none"/>` +
  `<path d="M14 139h72l-4 7.5 4 7.5H14l4-7.5Z" fill="${INK}" stroke="${GOLD}" stroke-width="1"/>` +
  `<g fill="${GOLD}"><circle cx="11" cy="11" r="1.6"/><circle cx="89" cy="11" r="1.6"/><circle cx="11" cy="159" r="1.6"/><circle cx="89" cy="159" r="1.6"/></g>` +
  `<path d="M28 17.5h10M62 17.5h10" stroke="${GOLD}" stroke-width=".8"/>`;

const text = (x: number, y: number, size: number, fill: string, s: string) =>
  `<text x="${x}" y="${y}" font-family="'IM Fell English', Georgia, serif" font-size="${size}" text-anchor="middle" fill="${fill}">${s}</text>`;

export function drawCard(card: Card): string {
  const i = (((card.id - 1) % ARCANA.length) + ARCANA.length) % ARCANA.length;
  const arcana = ARCANA[i]!;
  return FRAME + arcana.art + text(50, 21, 11, INK, ROMAN[i]!) + text(50, 150.4, 9.5, '#f7e6d3', arcana.name);
}
