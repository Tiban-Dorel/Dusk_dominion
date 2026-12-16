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

/** A crescent moon holding a star. */
export const STRATEGY_ICON =
  `<path d="M28 5a19 19 0 1 0 15 27A16 16 0 0 1 28 5Z" fill="#c79be0"/>` +
  `<path d="m35 11 2.2 5.8L43 19l-5.8 2.2L35 27l-2.2-5.8L27 19l5.8-2.2Z" fill="${PALETTE.foam}"/>`;

/** A crown: victory points, and the place on the map that gives one. */
export const CROWN =
  `<path d="M8 36 4 14l11 9 9-15 9 15 11-9-4 22Z" fill="${PALETTE.sun}" stroke="#5a2f48" stroke-width="2" stroke-linejoin="round"/>` +
  `<path d="M8 37h32v5H8Z" fill="#f2a65a" stroke="#5a2f48" stroke-width="2" stroke-linejoin="round"/>` +
  `<circle cx="24" cy="28" r="3.5" fill="#97284e"/>`;
