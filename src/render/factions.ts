import type { FactionId } from '../engine/factions';
import { PALETTE } from './palette';

export interface FactionArt {
  /** SVG markup for a 64 x 64 box. */
  readonly emblem: string;
  /** Accent on the ship's flags, and on the galleon's hull. */
  readonly shipColor: string;
  readonly ship: 'sloop' | 'galleon';
}

const LANTERN_EMBLEM =
  `<circle cx="32" cy="32" r="30" fill="#12142b" stroke="${PALETTE.sun}" stroke-width="2"/>` +
  `<circle cx="32" cy="36" r="20" fill="${PALETTE.sun}" opacity=".18"/>` +
  `<circle cx="32" cy="36" r="14" fill="${PALETTE.sun}" opacity=".25"/>` +
  `<path d="M27 16a5 5 0 0 1 10 0" fill="none" stroke="${PALETTE.foam}" stroke-width="2.4"/>` +
  `<path d="M24 22 32 15l8 7Z" fill="${PALETTE.foam}"/>` +
  `<path d="M24 24h16l3 11-3 12H24l-3-12Z" fill="#33284f" stroke="${PALETTE.foam}" stroke-width="2" stroke-linejoin="round"/>` +
  `<path d="M32 26c5 6 6 9 6 12a6 6 0 0 1-12 0c0-3 3-5 6-12Z" fill="${PALETTE.sun}"/>` +
  `<path d="M32 34c2 3 3 4 3 6a3 3 0 0 1-6 0c0-2 2-3 3-6Z" fill="#fff6e6"/>` +
  `<path d="M22 49h20v3H22Z" fill="${PALETTE.foam}"/>`;

/** A four-pronged grapnel on a red field. */
const TITHE_EMBLEM =
  `<circle cx="32" cy="32" r="30" fill="#b3202f" stroke="${PALETTE.foam}" stroke-width="2"/>` +
  `<g fill="none" stroke="${PALETTE.foam}" stroke-linecap="round" stroke-linejoin="round">` +
  `<circle cx="32" cy="14.5" r="4.5" stroke-width="3"/>` +
  `<path d="M32 19v31" stroke-width="4.5"/>` +
  `<path d="M14 33c0 11 7 17 18 17s18-6 18-17" stroke-width="4"/>` +
  `<path d="M23 34c0 8 3 14 9 16 6-2 9-8 9-16" stroke-width="3"/>` +
  `<path d="m9.5 38 4.5-6 5.5 5M44.5 37l5.5-5 4.5 6" stroke-width="3"/></g>`;

export const FACTION_ART: Record<FactionId, FactionArt> = {
  lantern: { emblem: LANTERN_EMBLEM, shipColor: '#000', ship: 'sloop' },
  tithe: { emblem: TITHE_EMBLEM, shipColor: '#d3222f', ship: 'galleon' },
};
