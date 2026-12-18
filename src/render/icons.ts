import { PALETTE } from './palette';

/** HUD icons as SVG markup for a 48 x 48 box. Each has its own outline, not just its own colour. */

const spokes = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4;
  const at = (r: number) => `${(24 + Math.cos(a) * r).toFixed(1)} ${(24 + Math.sin(a) * r).toFixed(1)}`;
  return `M${at(3)}L${at(15)}`;
}).join('');

/** A gold coin stamped with a ship's wheel. */
export const ACTION_TOKEN =
  `<circle cx="24" cy="25.5" r="22" fill="#8a4f45"/>` +
  `<circle cx="24" cy="23.5" r="22" fill="${PALETTE.sun}"/>` +
  `<circle cx="24" cy="23.5" r="19" fill="#f2a65a"/>` +
  `<g transform="translate(0 -.5)" fill="none" stroke="#5a2f48" stroke-linecap="round">` +
  `<path d="${spokes}" stroke-width="2.6"/><circle cx="24" cy="24" r="9.5" stroke-width="3"/>` +
  `<circle cx="24" cy="24" r="2.5" fill="#5a2f48"/></g>`;

/** A coin of night-blue glass: a wisp with two chevrons, for a move of two tiles. */
export const FACTION_TOKEN =
  `<circle cx="24" cy="25.5" r="22" fill="#12142b"/>` +
  `<circle cx="24" cy="23.5" r="22" fill="${PALETTE.foam}"/>` +
  `<circle cx="24" cy="23.5" r="19.5" fill="#3d4da8"/>` +
  `<path d="M24 4a19.5 19.5 0 0 0-19.5 19.5L24 23.5Z" fill="#5a6fd0"/><path d="M24 43a19.5 19.5 0 0 0 19.5-19.5H24Z" fill="#2b3784"/>` +
  `<path d="M17 11c6 7 8 10 8 15a8 8 0 0 1-16 0c0-5 4-8 8-15Z" fill="${PALETTE.sun}" stroke="#12142b" stroke-width="1.6"/>` +
  `<path d="M17 21c3 3 4 4.5 4 7a4 4 0 0 1-8 0c0-2.5 2-4 4-7Z" fill="#fff6e6"/>` +
  `<path d="m28 16 6 8-6 8M35 16l6 8-6 8" fill="none" stroke="${PALETTE.foam}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;

/** Two full sails. */
export const FLEET_ICON =
  `<path d="M22 6C18 18 12 27 5 33q9 2 17 0Z" fill="${PALETTE.shoalInner}"/>` +
  `<path d="M26 9c9 7 14 15 17 24q-9 2-17 0c3-8 3-16 0-24Z" fill="${PALETTE.shoalMid}"/>` +
  `<path d="M5 37h38c-3 5-6 7-9 7H14c-4 0-7-3-9-7Z" fill="${PALETTE.foam}"/>`;


/** A crown: victory points, and the place on the map that gives one. */
export const CROWN =
  `<path d="M8 36 4 14l11 9 9-15 9 15 11-9-4 22Z" fill="${PALETTE.sun}" stroke="#5a2f48" stroke-width="2" stroke-linejoin="round"/>` +
  `<path d="M8 37h32v5H8Z" fill="#f2a65a" stroke="#5a2f48" stroke-width="2" stroke-linejoin="round"/>` +
  `<circle cx="24" cy="28" r="3.5" fill="#97284e"/>`;

/** A stack of doubloons, stamped with a crescent so they never pass for action tokens. */
export const COIN_ICON =
  `<ellipse cx="24" cy="36" rx="17" ry="6" fill="#8a4f45"/>` +
  `<path d="M7 32v4c0 3.3 7.6 6 17 6s17-2.7 17-6v-4Z" fill="#c9803f"/>` +
  `<ellipse cx="24" cy="32" rx="17" ry="6" fill="#f2c15a"/>` +
  `<path d="M10 24v4c0 3.3 6.3 6 14 6s14-2.7 14-6v-4Z" fill="#c9803f"/>` +
  `<ellipse cx="24" cy="24" rx="14" ry="5" fill="#f2c15a"/>` +
  `<circle cx="24" cy="15" r="11" fill="#ffd77a" stroke="#8a4f45" stroke-width="2"/>` +
  `<path d="M26.5 9.5a6 6 0 1 0 0 11 7.4 7.4 0 0 1 0-11Z" fill="#c9803f"/>`;

/** An open book with a star over it: lore, spent on technologies. */
export const LORE_ICON =
  `<path d="M24 16c-6-4-13-5-20-3v26c7-2 14-1 20 3Z" fill="${PALETTE.foam}" stroke="#5a2f48" stroke-width="2" stroke-linejoin="round"/>` +
  `<path d="M24 16c6-4 13-5 20-3v26c-7-2-14-1-20 3Z" fill="#e2d3b6" stroke="#5a2f48" stroke-width="2" stroke-linejoin="round"/>` +
  `<path d="M9 22h10M9 27h10M29 22h10M29 27h8" stroke="#c79be0" stroke-width="2" stroke-linecap="round"/>` +
  `<path d="m24 1 2.2 5.3L32 8l-5.8 1.7L24 15l-2.2-5.3L16 8l5.8-1.7Z" fill="#c79be0"/>`;

/** A pale sea-fire rising from a shell: mana, spent on cards. Cold where coins are warm, so the two never mix. */
export const MANA_ICON =
  `<path d="M7 35c5 8 29 8 34 0-7 3-27 3-34 0Z" fill="#3c6f8f" stroke="#1d2b4a" stroke-width="2" stroke-linejoin="round"/>` +
  `<path d="M24 3c3 8 12 12 12 21a12 12 0 0 1-24 0c0-6 4-8 6-13 1 4 3 5 4 6 1-5 1-9 2-14Z" fill="#6fd6e0" stroke="#1d4a6a" stroke-width="2" stroke-linejoin="round"/>` +
  `<path d="M24 17c2 5 6 7 6 11a6 6 0 0 1-12 0c0-3 3-5 6-11Z" fill="#e6fbff"/>`;
