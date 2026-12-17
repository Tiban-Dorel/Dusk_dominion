import { CARDS, type Card, type CardKind } from '../engine/cards';
import { FACTION_COLOR } from './factions';

/**
 * Cards drawn as tarot cards: a parchment card with a gold double border, what
 * the card does, an arched picture and a title ribbon.
 * Markup for a viewBox of 0 0 100 170.
 */

const INK = '#4a2340';
const GOLD = '#e6b155';
const PALE = '#ffe7b0';
const SUN = '#ffc48a';
/** Line-art attributes: one stroke colour and width per call, never repeated. */
const line = (width = 1.6, color = PALE) => `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
const S = line();

/** One picture per card kind, drawn in the arch. */
const ARCANA: Record<CardKind, string> = {
  // A rolled charter, its ribbon and seal, and a coin.
  charter:
    `<path d="M32 60h34a6 6 0 0 1 0 12H38v30a6 6 0 0 1-12 0V66a6 6 0 0 1 6-6Z" fill="#f3e3c4" stroke="${PALE}" stroke-width="1.4"/>` +
    `<path d="M38 72h28v30H32" fill="#e8d2a8" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M42 79h18M42 85h18M42 91h12" ${line(1.2, INK)}/>` +
    `<circle cx="64" cy="98" r="10" fill="${SUN}" stroke="#8a4f45" stroke-width="1.6"/><circle cx="64" cy="98" r="6.5" ${line(1, '#8a4f45')}/>` +
    `<path d="M64 93.5v9M61.5 96h5" ${line(1.4, '#8a4f45')}/>`,
  // A sealed letter pinned by a dagger.
  blackmail:
    `<path d="M28 66h44v34H28Z" fill="#f3e3c4" stroke="${PALE}" stroke-width="1.4"/>` +
    `<path d="M28 66l22 18 22-18" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<circle cx="50" cy="84" r="5.5" fill="#97284e" stroke="${INK}" stroke-width="1"/>` +
    `<path d="M66 46 44 96" ${line(3.2, PALE)}/><path d="M60 54l11 5" ${line(3, GOLD)}/><path d="M68 42l2-4" ${line(4, GOLD)}/>`,
  // A shield with a lantern on it.
  conduct:
    `<path d="M50 50c9 5 17 6 24 5 0 26-8 42-24 52-16-10-24-26-24-52 7 1 15 0 24-5Z" fill="#2b2446" stroke="${PALE}" stroke-width="1.8" stroke-linejoin="round"/>` +
    `<path d="M50 58c6 3 11 4 16 4-1 18-6 29-16 37-10-8-15-19-16-37 5 0 10-1 16-4Z" fill="none" stroke="${GOLD}" stroke-width=".9"/>` +
    `<path d="M44 72h12l-1.5 16h-9Z" fill="${SUN}" stroke="${PALE}" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M47 72a3 3 0 0 1 6 0M43 88h14" ${line(1.4)}/><path d="M50 76c2 3 2.6 5 2.6 6.4a2.6 2.6 0 0 1-5.2 0c0-1.4.6-3.4 2.6-6.4Z" fill="#fff6e0"/>`,
  // Crossed sabres over a wax seal.
  marque:
    `<path d="M30 52c10 14 22 30 38 44M70 52C60 66 48 82 32 96" ${line(3.4, PALE)}/>` +
    `<path d="M62 94l10-4-4 10M38 94l-10-4 4 10" ${line(2.6, GOLD)}/>` +
    `<circle cx="50" cy="96" r="9" fill="#97284e" stroke="${INK}" stroke-width="1.2"/>` +
    `<path d="M46 96l3 3 5-6" ${line(1.6, '#f3c2a0')}/>` +
    `<path d="M24 64q4-8 10-6M76 64q-4-8-10-6" ${line(1.2, GOLD)}/>`,
  // The wisp in its lantern.
  wisp:
    `<path d="M50 52v-6M44 52a6 6 0 0 1 12 0" ${S}/>` +
    `<path d="M40 56h20l-2 4H42zM42 60h16l2 32H40z" fill="#2b2446" stroke="${PALE}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M50 64c6 8 7 13 7 17a7 7 0 0 1-14 0c0-4 2-9 7-17Z" fill="#8fb8ff"/><path d="M50 74c2.6 3.4 3 5 3 7a3 3 0 0 1-6 0c0-2 1-3.6 3-7Z" fill="#fff6e0"/>` +
    `<path d="M40 92h20l2 4H38z" fill="${GOLD}" stroke="${PALE}" stroke-width="1.2"/>`,
  // An open ledger with a red ribbon and a coin.
  ledger:
    `<path d="M50 64c-8-5-17-6-26-3v40c9-3 18-2 26 3Z" fill="#f3e3c4" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M50 64c8-5 17-6 26-3v40c-9-3-18-2-26 3Z" fill="#e8d2a8" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M29 70h15M29 76h15M29 82h11M56 70h15M56 76h15M56 82h9" ${line(1.1, INK)}/>` +
    `<path d="M50 64v44l-3-4" ${line(2.2, '#97284e')}/>` +
    `<circle cx="66" cy="94" r="8" fill="${SUN}" stroke="#8a4f45" stroke-width="1.4"/><path d="M66 90v8" ${line(1.4, '#8a4f45')}/>`,
  // The moon over the tide.
  parley:
    `<path d="M56 46a17 17 0 1 0 12 26 14 14 0 0 1-12-26Z" fill="${PALE}"/>` +
    `<path d="M28 88q5-6 10 0t10 0 10 0 10 0 10 0M30 96q5-6 10 0t10 0 10 0 10 0M34 104q4-5 8 0t8 0 8 0 8 0" ${S}/>`,
  // A guild's wax seal on a ribbon.
  seal:
    `<path d="M42 84l-8 26 9-5 4 8 6-24M58 84l8 26-9-5-4 8-6-24" fill="#2f6f86" stroke="${PALE}" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<circle cx="50" cy="74" r="19" fill="#97284e" stroke="${PALE}" stroke-width="1.6"/>` +
    `<circle cx="50" cy="74" r="13" ${line(1.2, '#f3c2a0')}/>` +
    `<path d="M43 78h14l-2 4H45ZM50 77V64l7 10h-7" fill="#f3c2a0"/>`,
  // The compass rose of a smuggler's chart.
  chart:
    `<circle cx="50" cy="78" r="24" ${S}/><circle cx="50" cy="78" r="19" ${line(.8)}/>` +
    `<path d="M50 50l5 23 23 5-23 5-5 23-5-23-23-5 23-5Z" fill="${SUN}" stroke="${PALE}" stroke-width="1"/>` +
    `<path d="M50 62l3 13 13 3-13 3-3 13-3-13-13-3 13-3Z" fill="#2b2446" stroke="${PALE}" stroke-width=".8" transform="rotate(45 50 78)"/>` +
    `<circle cx="50" cy="78" r="2.4" fill="${PALE}"/>`,
  // A palm island paying out coins.
  levy:
    `<path d="M24 102c6-10 16-14 26-14s20 4 26 14Z" fill="#e8c27a" stroke="${PALE}" stroke-width="1.2"/>` +
    `<path d="M50 90c-1-12 1-22 6-30" ${line(3, '#b3716c')}/>` +
    `<path d="M56 60c-8-6-18-4-22 2 8-3 15-1 22-2ZM56 60c8-6 18-4 22 2-8-3-15-1-22-2ZM56 60c-2-8-10-12-16-10 6 2 11 5 16 10ZM56 60c4-8 12-10 18-7-6 1-12 3-18 7Z" fill="#8fa05c" stroke="${PALE}" stroke-width=".8"/>` +
    `<g fill="${SUN}" stroke="#8a4f45" stroke-width="1.2"><circle cx="34" cy="108" r="5"/><circle cx="46" cy="110" r="5"/><circle cx="66" cy="108" r="5"/></g>`,
  // The helm wheel of command.
  orders:
    `<circle cx="50" cy="78" r="17" ${line(3.4)}/><circle cx="50" cy="78" r="5" fill="${SUN}" stroke="${PALE}" stroke-width="1.4"/>` +
    Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      const p = (r: number) => `${(50 + Math.cos(a) * r).toFixed(1)} ${(78 + Math.sin(a) * r).toFixed(1)}`;
      return `<path d="M${p(5)}L${p(26)}" ${line(2.4)}/><circle cx="${p(28).split(' ')[0]}" cy="${p(28).split(' ')[1]}" r="2.6" fill="${SUN}"/>`;
    }).join(''),
  // A hull on the slipway and the shipwright's mallet.
  shipwright:
    `<path d="M26 84h48l-7 16H33Z" fill="#b3716c" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M30 90h40M32 95h36" ${line(.9, '#5a2f48')}/>` +
    `<path d="M50 84V54M50 56l16 22H50" ${line(2)}/><path d="M50 58 36 78h14" fill="${PALE}" opacity=".85"/>` +
    `<path d="M24 106h52" ${line(2.4, GOLD)}/>` +
    `<path d="M62 46l8 8M60 58l12-12" ${line(3.4, GOLD)}/>`,
  // An anchor: the right to moor.
  deed:
    `<circle cx="50" cy="54" r="5" ${line(2.4)}/><path d="M50 59v44M40 68h20" ${line(3)}/>` +
    `<path d="M30 86c0 12 9 18 20 18s20-6 20-18" ${line(3)}/><path d="M26 90l4-6 5 5M74 90l-4-6-5 5" ${line(2.4)}/>`,
  // The evening star, cut as a gem.
  sapphire:
    `<path d="M50 52l5 18 18 5-18 5-5 18-5-18-18-5 18-5Z" fill="#8fb8ff"/>` +
    `<path d="M50 60l3 12 12 3-12 3-3 12-3-12-12-3 12-3Z" fill="#fff6e0" transform="rotate(45 50 75)"/>` +
    `<g fill="${PALE}"><circle cx="30" cy="56" r="1.8"/><circle cx="72" cy="60" r="1.4"/><circle cx="68" cy="98" r="1.8"/><circle cx="32" cy="96" r="1.3"/></g>` +
    `<path d="M30 106q10-5 20 0t20 0" ${S}/>`,
  // A witch's shield with an eye of the sea.
  ward:
    `<path d="M50 50c9 5 17 6 24 5 0 26-8 42-24 52-16-10-24-26-24-52 7 1 15 0 24-5Z" fill="#1f4468" stroke="${PALE}" stroke-width="1.8" stroke-linejoin="round"/>` +
    `<path d="M50 58c6 3 11 4 16 4-1 18-6 29-16 37-10-8-15-19-16-37 5 0 10-1 16-4Z" fill="none" stroke="#6fb3b4" stroke-width="1.1"/>` +
    `<path d="M36 78q14-12 28 0-14 12-28 0Z" fill="#f3e3c4" stroke="${PALE}" stroke-width="1"/><circle cx="50" cy="78" r="5" fill="#2f9299"/><circle cx="50" cy="78" r="2" fill="#0d1226"/>`,
  // A cannon on its carriage, and shot.
  gunners:
    `<path d="M30 84 66 62l5 8-34 24Z" fill="#453457" stroke="${PALE}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M66 62l6-4 5 8-6 4" fill="${GOLD}" stroke="${PALE}" stroke-width="1.2"/>` +
    `<circle cx="40" cy="94" r="9" fill="#79506a" stroke="${PALE}" stroke-width="1.6"/><circle cx="40" cy="94" r="2.4" fill="${PALE}"/>` +
    `<path d="M26 104h46" ${line(2.4, GOLD)}/>` +
    `<g fill="#2b2446" stroke="${PALE}" stroke-width="1"><circle cx="62" cy="98" r="4"/><circle cx="70" cy="98" r="4"/><circle cx="66" cy="92" r="4"/></g>`,
  // The kraken's arms.
  pact:
    `<path d="M30 108c-4-16 2-30 14-34 8-3 12-12 6-18-4-4-10 0-8 5" ${line(5, SUN)}/>` +
    `<path d="M70 108c4-14-2-26-12-30-7-3-9-11-4-15 4-3 9 1 7 5" ${line(4.4, SUN)}/>` +
    `<path d="M50 110c0-12 4-18 10-22" ${line(3.6, SUN)}/>` +
    `<g fill="${PALE}"><circle cx="33" cy="96" r="1.4"/><circle cx="35" cy="86" r="1.4"/><circle cx="40" cy="78" r="1.3"/><circle cx="66" cy="96" r="1.3"/><circle cx="64" cy="86" r="1.2"/></g>`,
  // A charred logbook, a flame licking its corner.
  logbook:
    `<path d="M30 60h34a4 4 0 0 1 4 4v38a4 4 0 0 1-4 4H30Z" fill="#7a4a3a" stroke="${PALE}" stroke-width="1.4"/>` +
    `<path d="M34 64h28v38H34Z" fill="#f3e3c4"/><path d="M38 72h18M38 78h18M38 84h12" ${line(1.1, INK)}/>` +
    `<path d="M58 106c-8-4-8-12-2-18 0 5 3 6 5 4-1-5 2-9 6-11-2 6 4 9 4 15 0 6-6 10-13 10Z" fill="${SUN}" stroke="#e0609a" stroke-width="1"/>` +
    `<path d="M62 104c-3-2-3-5 0-8 1 3 3 3 4 1 1 3 0 6-4 7Z" fill="#fff6e0"/>`,
  // A docker's mallet over a row of rivets.
  rivets:
    `<path d="M26 96h48v10H26Z" fill="#c88a2c" stroke="${PALE}" stroke-width="1.4"/>` +
    `<g fill="#ffe2a0" stroke="#5a3a18" stroke-width=".8"><circle cx="32" cy="101" r="2.4"/><circle cx="42" cy="101" r="2.4"/><circle cx="52" cy="101" r="2.4"/><circle cx="62" cy="101" r="2.4"/><circle cx="70" cy="101" r="2.4"/></g>` +
    `<path d="M40 86 62 56" ${line(3.4, '#b3716c')}/><path d="M54 50l14 10-5 7-14-10Z" fill="#79506a" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M30 70l4 4M28 80l6 0M34 62l3 5" ${line(1.4, GOLD)}/>`,
  // A stack of coins growing into a tower.
  interest:
    `<g fill="${SUN}" stroke="#8a4f45" stroke-width="1.3">` +
    [0, 1, 2, 3, 4, 5].map((i) => `<ellipse cx="${36 + (i % 2) * 2}" cy="${104 - i * 7}" rx="11" ry="4"/>`).join('') +
    [0, 1, 2].map((i) => `<ellipse cx="62" cy="${104 - i * 7}" rx="11" ry="4"/>`).join('') + `</g>` +
    `<path d="M54 62q8-8 16-2M66 56l4 4-6 1" ${line(1.8, GOLD)}/>`,
  // A grapnel hooked over a rail.
  grapnel:
    `<path d="M22 70h56" ${line(4, '#b3716c')}/><path d="M26 70v34M74 70v34" ${line(2.4, '#b3716c')}/>` +
    `<path d="M50 44v30" ${line(3, PALE)}/><path d="M40 66c0 8 4 12 10 12s10-4 10-12" ${line(2.6, PALE)}/>` +
    `<path d="M37 69l3-4 3 4M57 69l3-4 3 4" ${line(2, PALE)}/>` +
    `<path d="M50 44c-6-6-14-4-20 4" ${line(1.4, GOLD)}/>`,
  // A ledger stamped with a red seal, and a cutlass.
  collectors:
    `<path d="M28 62h40v44H28Z" fill="#f3e3c4" stroke="${PALE}" stroke-width="1.4"/>` +
    `<path d="M33 70h30M33 76h30M33 82h20" ${line(1.1, INK)}/>` +
    `<circle cx="58" cy="96" r="8" fill="#97284e" stroke="${INK}" stroke-width="1"/><path d="M54 96h8M58 92v8" ${line(1.4, '#f3c2a0')}/>` +
    `<path d="M74 50c-6 18-16 34-30 52" ${line(3, PALE)}/><path d="M68 54l10 4" ${line(2.6, GOLD)}/>`,
  // A doorway of light in the fog, a wisp at its heart.
  gate:
    `<path d="M32 108V72a18 18 0 0 1 36 0v36" fill="#8fb8ff" opacity=".35" stroke="${PALE}" stroke-width="2"/>` +
    `<path d="M38 108V74a12 12 0 0 1 24 0v34" fill="#fff6e0" opacity=".45"/>` +
    `<path d="M50 74c5 7 6 11 6 14a6 6 0 0 1-12 0c0-3 1-7 6-14Z" fill="${SUN}"/>` +
    `<path d="M22 110q7-5 14 0t14 0 14 0 14 0" ${S}/>`,
  // A dark sail under a sliver of moon.
  passage:
    `<path d="M66 48a10 10 0 1 0 6 16 8 8 0 0 1-6-16Z" fill="${PALE}"/>` +
    `<path d="M48 56v44M48 58l18 32H48ZM46 64 32 90h14Z" fill="#2b2446" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M30 100h38l-6 7H36Z" fill="#453457" stroke="${PALE}" stroke-width="1.2"/>` +
    `<path d="M24 110q6-4 12 0t12 0 12 0 12 0 12 0" ${S}/>`,
  // Three lit lanterns on a pole.
  lamplighters:
    `<path d="M50 48v62M30 58h40" ${line(2.4, '#b3716c')}/>` +
    [30, 50, 70].map((x) => `<path d="M${x - 6} 62h12l-1 16h-10Z" fill="#2b2446" stroke="${PALE}" stroke-width="1.2"/><path d="M${x} 65c3 4 3.4 6 3.4 8a3.4 3.4 0 0 1-6.8 0c0-2 .4-4 3.4-8Z" fill="${SUN}"/>`).join('') +
    `<circle cx="50" cy="70" r="16" fill="${SUN}" opacity=".15"/>`,
  // A wave curling back on itself, carrying cards.
  tide:
    `<path d="M22 104c6-24 22-40 42-38 12 1 16 12 8 18-6 4-14 0-12-6" ${line(4, '#6fb3b4')}/>` +
    `<path d="M22 108q7-5 14 0t14 0 14 0 14 0" ${line(2.4, PALE)}/>` +
    `<path d="M36 74l12-4 4 14-12 4Z" fill="#f3e3c4" stroke="${INK}" stroke-width=".8"/><path d="M50 62l12 2-2 14-12-2Z" fill="#f3e3c4" stroke="${INK}" stroke-width=".8"/>`,
  // A card catalogue drawer pulled open, a card rising from it.
  index:
    `<path d="M26 84h48v24H26Z" fill="#79506a" stroke="${PALE}" stroke-width="1.4"/>` +
    `<path d="M30 84l4-8h32l4 8" fill="#453457" stroke="${PALE}" stroke-width="1.2"/>` +
    `<path d="M44 92h12" ${line(2.6, GOLD)}/>` +
    `<path d="M40 50h20v28H40Z" fill="#f3e3c4" stroke="${PALE}" stroke-width="1.2" transform="rotate(-8 50 64)"/>` +
    `<path d="M44 58h12M44 63h12M44 68h8" ${line(1, INK)} transform="rotate(-8 50 64)"/>`,
  // Pages curling in a fire.
  burn:
    `<path d="M50 110c-16 0-22-12-16-24 2 6 6 7 8 4-2-9 4-18 12-22-3 10 8 14 8 24 2-3 2-7 1-10 6 6 9 13 6 20-3 6-10 8-19 8Z" fill="#e0609a" stroke="${SUN}" stroke-width="1.2"/>` +
    `<path d="M50 106c-7 0-10-6-6-12 1 3 3 3 4 1 0-5 3-8 6-10-1 6 4 8 4 13 0 5-3 8-8 8Z" fill="${SUN}"/>` +
    `<path d="M28 60l10-4 3 9-10 4Z" fill="#f3e3c4" stroke="${INK}" stroke-width=".8"/><path d="M64 56l10 3-3 9-10-3Z" fill="#f3e3c4" stroke="${INK}" stroke-width=".8"/>`,
  // A hull clad in copper plates.
  sheathing:
    `<path d="M24 76h52l-8 26H32Z" fill="#c88a2c" stroke="${PALE}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M30 84h40M33 92h34M40 76v26M52 76v26M64 76v22" ${line(.9, '#5a3a18')}/>` +
    `<path d="M50 76V50M50 52l14 18H50" ${line(2)}/>` +
    `<g fill="#ffe2a0"><circle cx="34" cy="80" r="1.2"/><circle cx="46" cy="80" r="1.2"/><circle cx="58" cy="80" r="1.2"/><circle cx="70" cy="80" r="1.2"/></g>`,
  // A row of cannon mouths flashing.
  broadside:
    `<path d="M20 70h60v30H20Z" fill="#453457" stroke="${PALE}" stroke-width="1.6"/>` +
    [30, 50, 70].map((x) => `<circle cx="${x}" cy="85" r="6" fill="#1d1a2e" stroke="${GOLD}" stroke-width="1.4"/><path d="M${x} 79l3-12 3 8 5-6-2 9" fill="${SUN}" stroke="#e0609a" stroke-width=".8"/>`).join('') +
    `<path d="M18 104h64" ${line(2.4, GOLD)}/>`,
  // Marines climbing a boarding net.
  boarding:
    `<path d="M26 54l48 0M26 54v52M74 54v52" ${line(2, '#b3716c')}/>` +
    `<path d="M26 66h48M26 78h48M26 90h48M38 54v52M50 54v52M62 54v52" ${line(.9, PALE)}/>` +
    [[38, 72], [58, 88]].map(([x, y]) => `<circle cx="${x}" cy="${y! - 8}" r="3.6" fill="#f3c2a0"/><path d="M${x} ${y! - 4}v10M${x! - 5} ${y}l5-3 5 3" ${line(2.2, '#97284e')}/>`).join(''),
  // A brass astrolabe.
  astrolabe:
    `<circle cx="50" cy="80" r="22" fill="none" stroke="${GOLD}" stroke-width="3"/><circle cx="50" cy="80" r="15" ${line(1.2, GOLD)}/>` +
    `<path d="M28 80h44M50 58v44" ${line(1, GOLD)}/><path d="M36 94 64 66" ${line(2.6, PALE)}/>` +
    `<circle cx="50" cy="56" r="3" fill="none" stroke="${GOLD}" stroke-width="2"/><circle cx="50" cy="80" r="2.6" fill="${SUN}"/>`,
  // An atlas of stars, open.
  atlas:
    `<path d="M50 66c-8-4-16-5-24-3v38c8-2 16-1 24 3Z" fill="#1d1a45" stroke="${PALE}" stroke-width="1.4"/>` +
    `<path d="M50 66c8-4 16-5 24-3v38c-8-2-16-1-24 3Z" fill="#2b2446" stroke="${PALE}" stroke-width="1.4"/>` +
    `<path d="M32 74l6 6 6-4M58 76l8-4 4 10" ${line(.9, GOLD)}/>` +
    `<g fill="${SUN}"><circle cx="32" cy="74" r="1.6"/><circle cx="38" cy="80" r="1.6"/><circle cx="44" cy="76" r="1.6"/><circle cx="58" cy="76" r="1.6"/><circle cx="66" cy="72" r="1.6"/><circle cx="70" cy="82" r="1.6"/></g>` +
    `<path d="M50 50l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="${PALE}"/>`,
  // A great ledger bound in red, with an hourglass.
  annals:
    `<path d="M28 58h34v48H28Z" fill="#97284e" stroke="${PALE}" stroke-width="1.4"/><path d="M32 58v48" ${line(1.2, GOLD)}/>` +
    `<path d="M38 70h18M38 76h18" ${line(1.4, GOLD)}/>` +
    `<path d="M62 76h14M62 108h14M64 76c0 8 10 8 10 16s-10 8-10 16M74 76c0 8-10 8-10 16s10 8 10 16" ${line(1.4, PALE)}/>` +
    `<path d="M66 82h6l-3 6ZM65 106l4-6 4 6Z" fill="${SUN}"/>`,
  // A codex wrapped in kelp, dripping.
  codex:
    `<path d="M30 58h40v50H30Z" fill="#1f4468" stroke="${PALE}" stroke-width="1.6"/>` +
    `<path d="M30 70c10 4 20-4 40 2M30 90c14-6 24 4 40-2" ${line(2.6, '#8fa05c')}/>` +
    `<circle cx="50" cy="80" r="7" fill="none" stroke="${GOLD}" stroke-width="1.6"/><path d="M50 74v12M44 80h12" ${line(1.2, GOLD)}/>` +
    `<path d="M36 108v5M50 108v8M62 108v4" ${line(1.6, '#6fb3b4')}/>`,
  // Blueprints of a leviathan hull.
  schematics:
    `<path d="M22 58h56v48H22Z" fill="#1f4468" stroke="${PALE}" stroke-width="1.4"/>` +
    `<path d="M28 88c8-12 30-16 44-8-4 8-16 12-28 12-6 0-12-2-16-4Z" ${line(1.4, PALE)}/>` +
    `<path d="M36 90v-8M44 92v-12M52 92v-14M60 90v-12" ${line(.8, PALE)}/>` +
    `<path d="M28 66h20M28 72h12" ${line(.8, '#6fb3b4')}/><circle cx="66" cy="70" r="5" ${line(1, PALE)}/>`,
  // A pearl in an open shell, glowing.
  pearl:
    `<path d="M24 90c0-14 12-24 26-24s26 10 26 24Z" fill="#e0609a" stroke="${PALE}" stroke-width="1.4"/>` +
    `<path d="M24 90c4 12 14 18 26 18s22-6 26-18Z" fill="#a83f58" stroke="${PALE}" stroke-width="1.4"/>` +
    `<path d="M34 74l4 14M44 68l2 20M56 68l-2 20M66 74l-4 14" ${line(.9, PALE)}/>` +
    `<circle cx="50" cy="86" r="16" fill="#fff6e0" opacity=".2"/><circle cx="50" cy="88" r="8" fill="#fff6e0" stroke="${PALE}" stroke-width="1"/><circle cx="47" cy="85" r="2.4" fill="#fff"/>`,
  // A doubloon stamped with a skull, gone green.
  cursed:
    `<circle cx="50" cy="78" r="22" fill="#6f7f5c" stroke="#c9d6a8" stroke-width="1.8"/><circle cx="50" cy="78" r="17" ${line(1, '#c9d6a8')}/>` +
    `<path d="M40 76a10 10 0 1 1 20 0c0 4-2 6-4 7v5H44v-5c-2-1-4-3-4-7Z" fill="#e6ecd0"/>` +
    `<circle cx="45.5" cy="76" r="3" fill="#2b2446"/><circle cx="54.5" cy="76" r="3" fill="#2b2446"/><path d="M47 88v-3M50 88v-3M53 88v-3" ${line(1, '#2b2446')}/>`,
};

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
  `<g fill="${GOLD}"><circle cx="11" cy="11" r="1.6"/><circle cx="89" cy="11" r="1.6"/><circle cx="11" cy="159" r="1.6"/><circle cx="89" cy="159" r="1.6"/></g>`;

const text = (x: number, y: number, size: number, fill: string, s: string) =>
  `<text x="${x}" y="${y}" font-family="'IM Fell English', Georgia, serif" font-size="${size}" text-anchor="middle" fill="${fill}">${s}</text>`;

/** The corner studs take the colour of the faction the card suits; rare cards get a star at the top. */
function marks(kind: CardKind): string {
  const { affinity, rare } = CARDS[kind];
  let out = '';
  if (affinity) {
    const c = FACTION_COLOR[affinity];
    out += `<g fill="${c}" stroke="${INK}" stroke-width=".5"><circle cx="11" cy="11" r="2.6"/><circle cx="89" cy="11" r="2.6"/><circle cx="11" cy="159" r="2.6"/><circle cx="89" cy="159" r="2.6"/></g>`;
  }
  if (rare) out += `<path d="M50 25.5l1.6 3.4 3.6.4-2.7 2.4.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.7-2.4 3.6-.4Z" fill="${GOLD}" stroke="${INK}" stroke-width=".5"/>`;
  return out;
}

export function drawCard(card: Card): string {
  const { name, tag, when } = CARDS[card.kind];
  // Long names shrink to fit the ribbon.
  const size = Math.min(9.5, 118 / name.length);
  const tagColor = when === 'battle' ? '#97284e' : INK;
  return FRAME + ARCANA[card.kind] + marks(card.kind) + text(50, 21, 8.6, tagColor, tag) + text(50, 149.5 + (9.5 - size) / 3, size, '#f7e6d3', name);
}
