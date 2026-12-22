import { CARDS, type Card, type CardKind } from '../engine/cards';
import type { FactionId } from '../engine/factions';
import { LEVEL_NAMES, TECHS, type TechId } from '../engine/tech';
import { FACTION_ART, FACTION_COLOR } from './factions';
import { num } from './shapes';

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
  // A grey candle on a shell, burning with a green sea-flame.
  candle:
    `<path d="M28 102c6-8 38-8 44 0-6 6-38 6-44 0Z" fill="#e8b8b0" stroke="${PALE}" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M36 100c2-4 26-4 28 0M40 98l-2 5M50 97v6M60 98l2 5" ${line(1, '#8a4f45')}/>` +
    `<path d="M43 98V72h14v26" fill="#bdb6c8" stroke="${PALE}" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M45 72c1 4 0 7-1 9M55 72c-1 3 0 6 1 8" ${line(1, '#8a8296')}/>` +
    `<path d="M50 70v-4" ${line(1.2, INK)}/>` +
    `<path d="M50 46c5 7 7 11 7 15a7 7 0 0 1-14 0c0-4 2-8 7-15Z" fill="#6fd6a0"/><path d="M50 56c2 3 3 5 3 6.5a3 3 0 0 1-6 0c0-1.5 1-3.5 3-6.5Z" fill="#e6fff0"/>`,
  // Shells and pearls on the tideline, under a sea-fire glow.
  offering:
    `<path d="M50 48c4 7 10 10 10 17a10 10 0 0 1-20 0c0-5 3-7 5-11 1 3 2 4 3 5 1-4 1-7 2-11Z" fill="#6fd6e0" opacity=".85"/>` +
    `<path d="M24 100q6-5 12 0t13 0 13 0 14 0" ${S}/>` +
    `<path d="M30 94c2-10 14-10 16 0Z" fill="#f2c2c8" stroke="${PALE}" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M34 94l4-7 4 7M38 87v7" ${line(.9, '#97284e')}/>` +
    `<path d="M54 94c1-12 18-12 18 0Z" fill="#e8d2a8" stroke="${PALE}" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M58 94q5-8 10 0M63 86v8" ${line(.9, '#8a4f45')}/>` +
    `<g fill="#fff6e0" stroke="${PALE}" stroke-width=".6"><circle cx="49" cy="91" r="2.6"/><circle cx="45" cy="96" r="2"/><circle cx="52" cy="96" r="2.2"/></g>`,
  // A stoppered jar with pale faces swirling inside.
  souls:
    `<path d="M42 50h16v6H42Z" fill="#8a4f45" stroke="${PALE}" stroke-width="1.2"/>` +
    `<path d="M44 56h12v6c10 5 14 14 14 24a20 20 0 0 1-40 0c0-10 4-19 14-24Z" fill="#2f6f86" fill-opacity=".5" stroke="${PALE}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M38 92c4-10 20-14 24-4-6-4-14-2-18 6M60 78c-6-6-16-2-16 6" ${line(1.2, '#9fe6ee')}/>` +
    `<g fill="#e6fbff" opacity=".9"><circle cx="46" cy="82" r="1.4"/><circle cx="51" cy="82" r="1.4"/><circle cx="54" cy="94" r="1.2"/><circle cx="58" cy="94" r="1.2"/></g>` +
    `<path d="M47 87q2 2 4 0M55 98q1.5 1.5 3 0" ${line(.8, '#e6fbff')}/>`,
  // A torn page with the black spot inked on it, pinned by a dagger.
  blackmail:
    `<path d="M30 58h38l-2 6 3 6-2 8 2 8-3 8 2 10H30l2-8-3-8 2-8-2-8 3-8Z" fill="#f3e3c4" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<circle cx="49" cy="82" r="10" fill="#14121c"/><path d="M40 98h18M42 66h14" ${line(1, INK)}/>` +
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
  // A tiara of pale reef gold, too tall and too narrow for a human head.
  seal:
    `<path d="M26 98c2-20 10-34 24-46 14 12 22 26 24 46Z" fill="#e8d49a" stroke="${PALE}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M32 96c2-14 8-26 18-36 10 10 16 22 18 36" ${line(1.2, '#a8803a')}/>` +
    `<path d="M38 84q4-6 8 0t8 0 8 0M36 92q5-6 10 0t10 0 10 0" ${line(1.2, '#a8803a')}/>` +
    `<circle cx="50" cy="70" r="5" fill="#5fd8cc" stroke="#a8803a" stroke-width="1.2"/>` +
    `<path d="M24 100h52l-3 6H27Z" fill="${GOLD}" stroke="${PALE}" stroke-width="1.2"/>`,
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
  // An open chest heaped with gold, one coin glowing green with the curse.
  sapphire:
    `<path d="M24 82h52v24H24Z" fill="#6b3f24" stroke="${PALE}" stroke-width="1.6"/>` +
    `<path d="M24 82c0-14 10-22 26-22s26 8 26 22" fill="#4f2f1a" stroke="${PALE}" stroke-width="1.6" transform="rotate(-18 24 82) translate(-2 -6)"/>` +
    `<g fill="${SUN}" stroke="#8a4f45" stroke-width="1"><circle cx="34" cy="80" r="5"/><circle cx="44" cy="76" r="5"/><circle cx="56" cy="78" r="5"/><circle cx="66" cy="80" r="5"/><circle cx="50" cy="70" r="5"/></g>` +
    `<circle cx="40" cy="70" r="5" fill="#6f7f5c" stroke="#c9d6a8" stroke-width="1.2"/><circle cx="40" cy="70" r="9" fill="${'#7be0a0'}" opacity=".25"/>` +
    `<path d="M24 92h52M50 82v8" ${line(1.4, GOLD)}/><rect x="46" y="88" width="8" height="7" rx="1" fill="${GOLD}"/>`,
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
  // A heart in a locked chest, still beating, with coins spilling round it.
  interest:
    `<path d="M26 74h48v32H26Z" fill="#4f2f1a" stroke="${PALE}" stroke-width="1.6"/><path d="M26 84h48" ${line(1.4, GOLD)}/>` +
    `<path d="M50 70c-6-10-20-6-16 4 2 6 10 10 16 16 6-6 14-10 16-16 4-10-10-14-16-4Z" fill="#97284e" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M40 58l-4-6M50 54v-7M60 58l4-6" ${line(1.4, '#e0609a')}/>` +
    `<rect x="45" y="90" width="10" height="9" rx="1.5" fill="${GOLD}"/><circle cx="50" cy="94" r="1.6" fill="${INK}"/>` +
    `<g fill="${SUN}" stroke="#8a4f45" stroke-width="1"><circle cx="22" cy="108" r="4.5"/><circle cx="78" cy="108" r="4.5"/><circle cx="70" cy="112" r="4.5"/></g>`,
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
  // A full sail bellied by three gusts from behind.
  breeze:
    `<path d="M22 66q8-4 14 0M20 76q9-4 16 0M22 86q8-4 14 0" ${S}/>` +
    `<path d="M50 54v46M50 56q22 14 0 36Z" fill="#f3e3c4" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M32 100h38l-6 7H38Z" fill="#453457" stroke="${PALE}" stroke-width="1.2"/>` +
    `<path d="M24 112q6-4 12 0t12 0 12 0 12 0 12 0" ${S}/>`,
  // A pale current spiralling under a small hull.
  current:
    `<path d="M38 62h26l-4 6H42Z" fill="#453457" stroke="${PALE}" stroke-width="1.2"/>` +
    `<path d="M51 62V48l10 10H51" fill="#f3e3c4" stroke="${PALE}" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<path d="M50 104a14 14 0 1 1 14-14 9 9 0 1 1-9-9 5 5 0 1 1-5 5" fill="none" stroke="#8fe3d0" stroke-width="2" stroke-linecap="round" opacity=".85"/>` +
    `<path d="M22 76q6-4 12 0M66 76q6-4 12 0" ${S}/>`,
  // A dark sail under a sliver of moon.
  passage:
    `<path d="M66 48a10 10 0 1 0 6 16 8 8 0 0 1-6-16Z" fill="${PALE}"/>` +
    `<path d="M48 56v44M48 58l18 32H48ZM46 64 32 90h14Z" fill="#2b2446" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M30 100h38l-6 7H36Z" fill="#453457" stroke="${PALE}" stroke-width="1.2"/>` +
    `<path d="M24 110q6-4 12 0t12 0 12 0 12 0 12 0" ${S}/>`,
  // Three green corpse lights hanging from a bare yard.
  lamplighters:
    `<path d="M24 58h52M50 58v50" ${line(2.2, '#b3716c')}/>` +
    [30, 50, 70].map((x, i) => `<path d="M${x} 58v${8 + (i % 2) * 6}" ${line(1)}/><circle cx="${x}" cy="${74 + (i % 2) * 6}" r="9" fill="${'#7be0a0'}" opacity=".3"/><path d="M${x - 4} ${68 + (i % 2) * 6}h8l-1 12h-6Z" fill="#14121c" stroke="${PALE}" stroke-width="1"/><circle cx="${x}" cy="${74 + (i % 2) * 6}" r="2.6" fill="#b6ffcf"/>`).join('') +
    `<circle cx="50" cy="104" r="6" fill="#e6ecd0"/><circle cx="48" cy="103" r="1.4" fill="${INK}"/><circle cx="52.4" cy="103" r="1.4" fill="${INK}"/>`,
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
  // A mermaid's tear in a stoppered vial, catching the moon.
  tear:
    `<path d="M56 46a12 12 0 1 0 8 20 10 10 0 0 1-8-20Z" fill="${PALE}" opacity=".7"/>` +
    `<path d="M44 66h12v6c6 4 8 10 8 16a14 14 0 0 1-28 0c0-6 2-12 8-16Z" fill="#2f6f86" fill-opacity=".55" stroke="${PALE}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<rect x="43" y="60" width="14" height="7" rx="2" fill="#b3716c" stroke="${PALE}" stroke-width="1"/>` +
    `<path d="M50 80c4 6 5 9 5 11a5 5 0 0 1-10 0c0-2 1-5 5-11Z" fill="#cfe9ff"/>` +
    `<path d="M28 108q5-5 10 0t10 0 10 0 10 0 10 0" ${S}/>`,
  // A webbed hand from the water shaking a sailor's hand over the reef.
  bargain:
    `<path d="M20 96q6-6 12 0t12 0 12 0 12 0 12 0v14H20Z" fill="#1f4468" stroke="${PALE}" stroke-width="1.2"/>` +
    `<path d="M22 70c8-2 16 0 24 6l6 4" ${line(5, '#f3c2a0')}/>` +
    `<path d="M78 96c-4-12-12-18-20-18l-6 2" ${line(5, '#5fa07a')}/>` +
    `<path d="M50 74l8 2 4 6-4 4-8-2-4-6Z" fill="#5fa07a" stroke="${PALE}" stroke-width="1"/>` +
    `<path d="M56 74l6-6M60 78l7-4M60 84l7 1" ${line(1.4, '#5fa07a')}/>` +
    `<g fill="${SUN}" stroke="#8a4f45" stroke-width="1"><circle cx="34" cy="88" r="4"/><circle cx="42" cy="92" r="4"/></g>` +
    `<circle cx="72" cy="60" r="3" fill="#b6ffcf"/>`,
  // A black hymnal, open, its notes rising off the page like bubbles.
  hymnal:
    `<path d="M50 74c-8-5-17-6-26-3v34c9-3 18-2 26 3Z" fill="#2b2446" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M50 74c8-5 17-6 26-3v34c-9-3-18-2-26 3Z" fill="#1d1a2e" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M28 82h16M28 88h16M28 94h12M56 82h16M56 88h16M56 94h10" ${line(.9, '#7be0a0')}/>` +
    `<g fill="none" stroke="#b6ffcf" stroke-width="1.2"><circle cx="42" cy="62" r="3"/><circle cx="54" cy="54" r="4"/><circle cx="62" cy="64" r="2.4"/><circle cx="48" cy="46" r="2"/></g>`,
  // A barbed harpoon, its line coiled, its point silvered.
  harpoon:
    `<path d="M26 108 70 52" ${line(3.2, '#b3716c')}/>` +
    `<path d="M70 52l8-10-2 13Z" fill="#d8e0ea" stroke="${PALE}" stroke-width="1"/><path d="M66 58l-8-2M70 62l-2-8" ${line(2, '#d8e0ea')}/>` +
    `<path d="M28 106c-8 4-6 10 2 10s14-4 10-10-14-2-12 0" ${line(1.4, PALE)}/>` +
    `<path d="M30 60q8 6 4 14M76 84q-8 2-10 10" ${line(1.2, '#6fb3b4')}/>`,
  // The Elder Sign: a five-armed star with a burning eye at its heart.
  elder:
    `<circle cx="50" cy="80" r="28" fill="#ffc48a" opacity=".18"/>` +
    `<path d="${Array.from({ length: 5 }, (_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; const b = a + (2 * Math.PI) / 5 * 2; return `M${(50 + Math.cos(a) * 26).toFixed(1)} ${(80 + Math.sin(a) * 26).toFixed(1)}L${(50 + Math.cos(b) * 26).toFixed(1)} ${(80 + Math.sin(b) * 26).toFixed(1)}`; }).join('')}" ${line(2.4, GOLD)}/>` +
    `<path d="M40 80q10-10 20 0q-10 10-20 0Z" fill="#14121c" stroke="${SUN}" stroke-width="1.4"/>` +
    `<path d="M50 74c3 3 3 6 0 9-3-3-3-6 0-9Z" fill="#ff7f6b"/>`,
  // A skeleton sailor under the moon, cutlass raised.
  crew:
    `<circle cx="68" cy="54" r="9" fill="${PALE}" opacity=".85"/>` +
    `<circle cx="46" cy="62" r="8" fill="#e6ecd0" stroke="${INK}" stroke-width="1"/><circle cx="43" cy="61" r="2" fill="${INK}"/><circle cx="49" cy="61" r="2" fill="${INK}"/>` +
    `<path d="M38 56h16l-2-6H40Z" fill="#14121c"/>` +
    `<path d="M46 70v22M40 74h12M40 79h12M40 84h12M46 92l-6 16M46 92l6 16M46 72l-12 10M46 72l14-4" ${line(1.8, '#e6ecd0')}/>` +
    `<path d="M60 68 74 46" ${line(2.4, '#d8e0ea')}/><path d="M58 70l4-4" ${line(3, GOLD)}/>`,
  // A shard of the fallen sun, still burning in a setting of black stone.
  sunstone:
    `<circle cx="50" cy="80" r="26" fill="#ffc48a" opacity=".2"/><circle cx="50" cy="80" r="18" fill="#ffd27a" opacity=".3"/>` +
    `<path d="M50 54l10 20-4 22-6 6-6-6-4-22Z" fill="#ffd27a" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M50 54l2 26-2 22M40 74l12 6 8-6" ${line(1, '#e8a447')}/>` +
    `<path d="M36 100l14 8 14-8-4 8H40Z" fill="#14121c" stroke="${GOLD}" stroke-width="1"/>`,
  // A trident rising out of a wave, crowned with coral.
  trident:
    `<path d="M50 112V56" ${line(3, GOLD)}/>` +
    `<path d="M36 52v12c0 6 6 8 14 8s14-2 14-8V52" ${line(2.6, GOLD)}/>` +
    `<path d="M36 52l-3-8 6 4M64 52l3-8-6 4M50 56l0-14-4 6M50 42l4 6" fill="${GOLD}" stroke="${GOLD}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M24 104q6-8 12 0t12 0 12 0 12 0 12 0" ${line(2, '#6fb3b4')}/>` +
    `<path d="M44 72l-6-6M56 72l6-6" ${line(1.4, '#e0609a')}/>`,
  // Lanterns strung along a yard, a sailor's lamp swinging below.
  lamplit:
    `<path d="M22 58q28 10 56 0" ${line(2.4, '#b3716c')}/><path d="M50 63v28" ${line(1.4)}/>` +
    [30, 50, 70].map((x) => `<circle cx="${x}" cy="${x === 50 ? 64 : 61}" r="7" fill="${SUN}" opacity=".3"/><rect x="${x - 3}" y="${x === 50 ? 60 : 57}" width="6" height="8" rx="1.4" fill="${SUN}" stroke="${PALE}" stroke-width="1"/>`).join('') +
    `<circle cx="50" cy="96" r="11" fill="${SUN}" opacity=".25"/><path d="M44 90h12l-1 14h-10Z" fill="#2b2446" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M50 92c3 4 3.6 6 3.6 7.4a3.6 3.6 0 0 1-7.2 0c0-1.4.6-3.4 3.6-7.4Z" fill="#8fb8ff"/><path d="M42 106h16" ${line(1.8, GOLD)}/>`,
  // A top hat and a cane over a door that has been knocked on once.
  collector:
    `<path d="M32 108V62h36v46" fill="#4f2f1a" stroke="${PALE}" stroke-width="1.4"/><path d="M38 68h24v16H38ZM38 90h24v14H38Z" ${line(1, GOLD)}/>` +
    `<circle cx="60" cy="88" r="2" fill="${GOLD}"/>` +
    `<path d="M40 54h20v-14H40Z" fill="#14121c" stroke="${PALE}" stroke-width="1.3"/><path d="M34 54h32" ${line(2.4, PALE)}/><path d="M40 50h20" ${line(1.6, '#97284e')}/>` +
    `<path d="M72 50 58 110" ${line(2.4, '#14121c')}/><circle cx="72" cy="49" r="3" fill="${GOLD}" stroke="${PALE}" stroke-width=".8"/>` +
    `<g fill="${SUN}" stroke="#8a4f45" stroke-width="1.1"><circle cx="26" cy="104" r="4.6"/><circle cx="76" cy="106" r="4.6"/></g>`,
  // An open book with a hand-drawn sea monster crawling out of its margin.
  marginalia:
    `<path d="M50 70c-8-5-17-6-26-3v38c9-3 18-2 26 3Z" fill="#f3e3c4" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M50 70c8-5 17-6 26-3v38c-9-3-18-2-26 3Z" fill="#e8d2a8" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M29 76h15M29 82h15M29 88h10" ${line(1, INK)}/>` +
    `<path d="M58 96c2-8 8-12 14-10M60 96q-2-8 4-14M66 92q4-6 8-4" ${line(1.4, '#2f6f86')}/><circle cx="62" cy="80" r="2" fill="#2f6f86"/>` +
    `<path d="M70 58 56 76" ${line(2, PALE)}/><path d="M70 58l4-6-1 8Z" fill="${PALE}"/><path d="M56 76l-1.4 3" ${line(1.4, INK)}/>`,
  // A clockwork bosun: brass head, gear chest and a whistle for a mouth.
  bosun:
    `<circle cx="50" cy="60" r="12" fill="${GOLD}" stroke="${PALE}" stroke-width="1.6"/><circle cx="45" cy="58" r="2.6" fill="#14121c"/><circle cx="55" cy="58" r="2.6" fill="#ff7f6b"/>` +
    `<path d="M50 64v6M46 70h8" ${line(1.8, INK)}/><path d="M38 52l-6-6M62 52l6-6" ${line(1.4, GOLD)}/>` +
    `<path d="M34 76h32l-4 30H38Z" fill="#8a5a22" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<circle cx="50" cy="90" r="8" ${line(1.6, GOLD)}/><circle cx="50" cy="90" r="2.4" fill="${GOLD}"/>` +
    Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return `<path d="M${(50 + Math.cos(a) * 8).toFixed(1)} ${(90 + Math.sin(a) * 8).toFixed(1)}l${(Math.cos(a) * 3).toFixed(1)} ${(Math.sin(a) * 3).toFixed(1)}" ${line(2, GOLD)}/>`; }).join('') +
    `<g fill="${GOLD}" stroke="${PALE}" stroke-width=".6"><circle cx="38" cy="80" r="1.4"/><circle cx="62" cy="80" r="1.4"/><circle cx="40" cy="102" r="1.4"/><circle cx="60" cy="102" r="1.4"/></g>`,
  // Two boarding axes crossed over a riveted brass plate.
  axes:
    `<circle cx="50" cy="80" r="16" fill="#8a5a22" stroke="${PALE}" stroke-width="1.4"/><g fill="${GOLD}"><circle cx="50" cy="67" r="1.4"/><circle cx="63" cy="80" r="1.4"/><circle cx="50" cy="93" r="1.4"/><circle cx="37" cy="80" r="1.4"/></g>` +
    `<path d="M30 108 68 54M70 108 32 54" ${line(3, '#b3716c')}/>` +
    `<path d="M62 52q12-2 14 10l-8 2q-2-6-8-6Z" fill="#d8e0ea" stroke="${PALE}" stroke-width="1"/>` +
    `<path d="M38 52q-12-2-14 10l8 2q2-6 8-6Z" fill="#d8e0ea" stroke="${PALE}" stroke-width="1"/>`,
  // A drowned church bell, ringing, the sound going out in rings over the water.
  bell:
    `<path d="M50 48v6" ${line(2.4)}/><path d="M36 86c0-18 4-30 14-32 10 2 14 14 14 32l4 6H32Z" fill="#6f7f5c" stroke="${PALE}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M40 72c1-8 4-12 8-14" ${line(1.2, '#c9d6a8')}/><circle cx="50" cy="96" r="4" fill="${GOLD}" stroke="${PALE}" stroke-width="1"/>` +
    `<path d="M24 70q-4 10 0 20M18 66q-6 14 0 28M76 70q4 10 0 20M82 66q6 14 0 28" ${line(1.4, '#9fe6ee')}/>` +
    `<path d="M24 108q6-5 12 0t13 0 13 0 14 0" ${line(1.4, '#6fb3b4')}/>`,
  // Two cannonballs joined by a length of chain, whirling.
  chainshot:
    `<path d="M30 70q20 20 40 0" fill="none" stroke="${PALE}" stroke-width="2.2" stroke-dasharray="3 2"/>` +
    `<circle cx="28" cy="68" r="10" fill="#2b2446" stroke="${PALE}" stroke-width="1.6"/><circle cx="72" cy="68" r="10" fill="#2b2446" stroke="${PALE}" stroke-width="1.6"/>` +
    `<path d="M24 64a5 5 0 0 1 5-3M68 64a5 5 0 0 1 5-3" ${line(1.2, '#8296b8')}/>` +
    `<path d="M22 92q28 22 56 0M28 102q22 14 44 0" ${line(1.2, GOLD)}/>` +
    `<path d="M44 100l-6 8M56 100l6 8M50 102v10" ${line(1.4, '#ff7f6b')}/>`,
  // A burst of shot, nails and bent coins from a gun's mouth.
  grapeshot:
    `<path d="M22 92l20-10 4 8-20 10Z" fill="#453457" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/><path d="M42 82l4-2 4 8-4 2" fill="${GOLD}" stroke="${PALE}" stroke-width="1"/>` +
    `<path d="M52 84 76 64M52 86l26-6M52 88l22 14" ${line(1, SUN)}/>` +
    `<g fill="${PALE}"><circle cx="66" cy="68" r="2"/><circle cx="72" cy="78" r="2"/><circle cx="64" cy="94" r="2"/><circle cx="76" cy="90" r="1.6"/></g>` +
    `<g fill="${SUN}" stroke="#8a4f45" stroke-width=".8"><circle cx="60" cy="76" r="2.6"/><circle cx="70" cy="98" r="2.6"/></g>` +
    `<path d="M74 70l4-2M60 66l2-4" ${line(1.4, '#d8e0ea')}/>`,
  // A sea wall of piled stones, a wave breaking on it, and a cottage safe behind.
  breakwater:
    `<path d="M24 104h52" ${line(1.4)}/><path d="M58 84h14l4 20H54Z" fill="#f3e3c4" stroke="${PALE}" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M56 84l9-9 9 9" fill="#8a4f45" stroke="${PALE}" stroke-width="1.3" stroke-linejoin="round"/><rect x="62" y="91" width="5" height="6" fill="${SUN}"/>` +
    `<path d="M40 104V72h12v32" fill="#6b6478" stroke="${PALE}" stroke-width="1.4"/><path d="M40 80h12M40 88h12M40 96h12M46 72v8M44 80v8M48 88v8M45 96v8" ${line(0.9, INK)}/>` +
    `<path d="M22 100c4-18 10-30 18-34-6 8-7 14-4 18 3-6 7-8 10-8-10 6-12 14-10 24" fill="#3f8fb2" stroke="${PALE}" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<path d="M28 74c2-3 5-5 8-6M26 82c1-2 3-4 5-5" ${line(1.2)}/>`,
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

/** The arch the picture sits in, open at the foot. */
const ARCH = 'M13 134V64a37 37 0 0 1 74 0v70';
/** Plain parchment, for cards that suit no faction. */
const PAPER = '#f3e3c4';

/** Two colours mixed, `t` of the way from `a` to `b`. */
function mix(a: string, b: string, t: number): string {
  const channel = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t).toString(16).padStart(2, '0')).join('');
}

/** The paper a card is printed on: tinted with the colour of the faction it suits, so the whole card says whose it is. */
const paperOf = (faction: FactionId | undefined): string => (faction ? mix(PAPER, FACTION_COLOR[faction], 0.5) : PAPER);

/** The black of the woodcut figures down the sides of a faction's cards. */
const SOOT = '#16121c';
/** Middle of the strip between the frame and the arch, where a side border runs. */
const SIDE_X = 10.25;
/** Heights at which a side border's figures sit, `step` apart, from under its crown down to the foot of the arch. */
const sideSteps = (step: number): number[] => Array.from({ length: Math.floor(84 / step) + 1 }, (_, i) => 47 + i * step);
/** Black figures, holes cut out. */
const soot = (d: string) => `<path d="${d}" fill="${SOOT}" fill-rule="evenodd"/>`;
/** Black lines. */
const sootLine = (d: string, width: number) => `<path d="${d}" ${line(width, SOOT)}/>`;
/** A crown figure, drawn round the origin, set in the corner between the frame and the top of the arch. */
const crown = (inner: string) => `<g transform="translate(13 36)">${inner}</g>`;

/** A small flame, tip at the top, centred on `y`. */
const flame = (y: number) => `M${SIDE_X} ${num(y - 3)}c1.5 1.8 2 3 2 4.1a2 2 0 0 1-4 0c0-1.1.5-2.3 2-4.1Z`;
/** A four-pointed star centred on `y`. */
const star = (y: number, r = 2.2) =>
  `M${SIDE_X} ${num(y - r)}L${num(SIDE_X + 0.6)} ${num(y - 0.6)}L${num(SIDE_X + r)} ${num(y)}L${num(SIDE_X + 0.6)} ${num(y + 0.6)}` +
  `L${SIDE_X} ${num(y + r)}L${num(SIDE_X - 0.6)} ${num(y + 0.6)}L${num(SIDE_X - r)} ${num(y)}L${num(SIDE_X - 0.6)} ${num(y - 0.6)}Z`;

/**
 * Black woodcut figures down the sides of a faction's cards, drawn for the left side, so a card says whose it is
 * at a glance even where its colour does not: the Lantern Fleet's lantern with stolen stars and wisp-flames on a
 * thread, the Red Tithe's grapnel and chain ending in a debt-hook, the Drowned Archive's book and quill over the
 * tide, and the Brass Leviathans' cog over a riveted spine.
 */
const SIDES: Record<FactionId, string> = {
  lantern:
    crown(
      sootLine('M0 -7.6v.1', 2.6) + sootLine('M-1 -6.6a1 1 0 0 1 2 0', 0.8) +
      soot('M-3 -3.6 0 -6l3 2.4ZM-3 -3h6l1 4.5-1 4.5h-6l-1-4.5ZM0-1.2c1.3 1.6 1.8 2.6 1.8 3.6a1.8 1.8 0 0 1-3.6 0c0-1 .5-2 1.8-3.6ZM-3.6 6.5h7.2v1.5h-7.2Z'),
    ) +
    sootLine(`M${SIDE_X} 45V131`, 0.5) +
    soot(sideSteps(8.4).map((y, i) => (i % 2 ? star(y) : flame(y + 0.5))).join('') + star(133, 1.6)),
  tithe:
    crown(
      sootLine('M0 -3.6V5.6M-2.4 -2h4.8M-4.2 2.4c0 2.6 1.8 4.2 4.2 4.2s4.2-1.6 4.2-4.2', 1.3) +
      `<circle cy="-5.4" r="1.6" fill="none" stroke="${SOOT}" stroke-width="1"/>` +
      soot('M-5.6 3.6l1.4-2.6 1.4 2.4ZM5.6 3.6 4.2 1 2.8 3.4Z'),
    ) +
    sideSteps(4.6)
      .slice(0, -1)
      .map((y, i) =>
        i % 2
          ? `<rect x="${SIDE_X - 0.6}" y="${num(y - 3)}" width="1.2" height="6" rx=".6" fill="${SOOT}"/>`
          : `<ellipse cx="${SIDE_X}" cy="${num(y)}" rx="1.6" ry="2.9" fill="none" stroke="${SOOT}" stroke-width="1.1"/>`,
      )
      .join('') +
    sootLine(`M${SIDE_X} 127v4.5a2 2 0 0 1-3.6 1.2`, 1.3) +
    soot(`M${SIDE_X - 4.2} 131.6l.8 2.4 1.8-1.4Z`),
  archive:
    crown(
      soot('M-.5 0c-1.6-1.2-3.6-1.4-4.6-1v7c1-.4 3-.2 4.6 1ZM.5 0c1.6-1.2 3.6-1.4 4.6-1v7c-1-.4-3-.2-4.6 1Z') +
      soot('M4.4-8.4c-2.2.4-5 2.6-6.2 6.6l.9.3c1.8-2.8 4-4.8 5.3-6.9Z'),
    ) +
    sootLine(`M${SIDE_X} 45${sideSteps(6).map(() => 'q1.8 1.5 0 3t0 3').join('')}`, 0.7) +
    soot(sideSteps(17).map((y) => `M${SIDE_X - 2.1} ${num(y + 4)}h4.2v4.4h-4.2ZM${SIDE_X - 1.5} ${num(y + 4.4)}h.5v3.6h-.5Z`).join('')),
  leviathan:
    crown(
      soot('M3.2 0a3.2 3.2 0 1 1-6.4 0a3.2 3.2 0 1 1 6.4 0ZM1.3 0a1.3 1.3 0 1 0-2.6 0a1.3 1.3 0 1 0 2.6 0Z') +
      sootLine(
        Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return `M${num(Math.cos(a) * 3)} ${num(Math.sin(a) * 3)}L${num(Math.cos(a) * 4.6)} ${num(Math.sin(a) * 4.6)}`;
        }).join(''),
        1.7,
      ),
    ) +
    sootLine(`M${SIDE_X} 43V131`, 0.6) +
    `<path d="${sideSteps(6)
      .map((y) => `M${SIDE_X - 1.3} ${num(y - 1.7)}h2.6l.5 1.7-.5 1.7h-2.6l-.5-1.7ZM${SIDE_X - 1.8} ${num(y)}l-.9 1.9M${SIDE_X + 1.8} ${num(y)}l.9 1.9`)
      .join('')}" fill="${SOOT}" stroke="${SOOT}" stroke-width=".5" stroke-linejoin="round"/>` +
    soot(`M${SIDE_X - 2} 134l2-2.6 2 2.6Z`),
};

/** The side borders of a faction's card, left and mirrored right; none for a card that suits no faction. */
const sides = (faction: FactionId | undefined): string =>
  faction ? SIDES[faction] + `<g transform="matrix(-1 0 0 1 100 0)">${SIDES[faction]}</g>` : '';

const frame = (paper: string) =>
  `<defs><linearGradient id="tarot-sky" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0" stop-color="#1d1a45"/><stop offset=".55" stop-color="#4b3366"/><stop offset="1" stop-color="#a84f72"/></linearGradient></defs>` +
  `<rect width="100" height="170" rx="7" fill="${paper}"/>` +
  `<rect x="4.5" y="4.5" width="91" height="161" rx="4" fill="none" stroke="${GOLD}" stroke-width="1.6"/>` +
  `<rect x="7.5" y="7.5" width="85" height="155" rx="2.5" fill="none" stroke="${INK}" stroke-width=".6"/>` +
  `<path d="${ARCH}Z" fill="url(#tarot-sky)" stroke="${INK}" stroke-width="1.4"/>` +
  `<path d="${RAYS}" stroke="${GOLD}" stroke-width=".8" opacity=".55" clip-path="url(#tarot-arch)"/>` +
  `<clipPath id="tarot-arch"><path d="${ARCH}Z"/></clipPath>` +
  `<path d="${ARCH}" fill="none" stroke="${GOLD}" stroke-width=".8" transform="translate(50 92) scale(.94) translate(-50 -92)"/>` +
  `<path d="M8 140h84v15H8z" fill="none"/>` +
  `<path d="M14 139h72l-4 7.5 4 7.5H14l4-7.5Z" fill="${INK}" stroke="${GOLD}" stroke-width="1"/>` +
  `<g fill="${GOLD}"><circle cx="11" cy="11" r="1.6"/><circle cx="89" cy="11" r="1.6"/><circle cx="11" cy="159" r="1.6"/><circle cx="89" cy="159" r="1.6"/></g>`;

const text = (x: number, y: number, size: number, fill: string, s: string) =>
  `<text x="${x}" y="${y}" font-family="'IM Fell English', Georgia, serif" font-size="${size}" text-anchor="middle" fill="${fill}">${s}</text>`;


/** A name on the ribbon at the foot of the card: long names shrink to fit. */
function title(name: string): string {
  const size = Math.min(9.5, 118 / name.length);
  return text(50, 149.5 + (9.5 - size) / 3, size, '#f7e6d3', name);
}

/** Marks for what is special about a card: an ally bonus, or rare, with a star at the top. */
function marks(kind: CardKind): string {
  const { affinity, rare, ally, allyEdge } = CARDS[kind];
  let out = '';
  // At the foot of the arch: linked rings for an ally bonus.
  if (affinity && (ally || allyEdge)) {
    const c = FACTION_COLOR[affinity];
    const x = 50;
    out += `<circle cx="${x - 2.6}" cy="125" r="4" ${line(1.8, c)}/><circle cx="${x + 2.6}" cy="125" r="4" ${line(1.8, c)}/>` +
      `<circle cx="${x - 2.6}" cy="125" r="4" ${line(0.5, INK)}/><circle cx="${x + 2.6}" cy="125" r="4" ${line(0.5, INK)}/>`;
  }
  if (rare) out += `<path d="M50 25.5l1.6 3.4 3.6.4-2.7 2.4.8 3.6-3.3-1.9-3.3 1.9.8-3.6-2.7-2.4 3.6-.4Z" fill="${GOLD}" stroke="${INK}" stroke-width=".5"/>`;
  return out;
}

export function drawCard(card: Card): string {
  const { name, tag, when, affinity } = CARDS[card.kind];
  const tagColor = when === 'battle' ? '#97284e' : INK;
  return frame(paperOf(affinity)) + sides(affinity) + ARCANA[card.kind] + marks(card.kind) + text(50, 21, 8.6, tagColor, tag) + title(name);
}

/**
 * A technology, drawn as a card like those in the market: on its faction's paper, with the faction's emblem in the arch
 * and its level in pips over the arch.
 */
export function drawTech(id: TechId): string {
  const { name, faction, level } = TECHS[id];
  const color = FACTION_COLOR[faction];
  const emblem = `<g transform="translate(24 54) scale(.8125)">${FACTION_ART[faction].emblem}</g>`;
  const halo = `<circle cx="50" cy="80" r="31" fill="${color}" opacity=".28"/><circle cx="50" cy="80" r="28.5" ${line(1, GOLD)}/>`;
  const pips = Array.from({ length: level }, (_, i) => {
    const x = 50 + (i - (level - 1) / 2) * 9;
    return `<path d="M${x} 112l3.4 4-3.4 4-3.4-4Z" fill="${GOLD}" stroke="${INK}" stroke-width=".6"/>`;
  }).join('');
  return frame(paperOf(faction)) + sides(faction) + halo + emblem + pips + text(50, 21, 8.6, INK, `Technology ${LEVEL_NAMES[level]}`) + title(name);
}
