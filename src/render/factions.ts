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

/** A drowned book, open, with the tide running through its pages. */
const ARCHIVE_EMBLEM =
  `<circle cx="32" cy="32" r="30" fill="#0f3b45" stroke="${PALETTE.crest}" stroke-width="2"/>` +
  `<path d="M32 22c-6-4-13-5-20-3v26c7-2 14-1 20 3Z" fill="${PALETTE.foam}" stroke="${PALETTE.crest}" stroke-width="1.6" stroke-linejoin="round"/>` +
  `<path d="M32 22c6-4 13-5 20-3v26c-7-2-14-1-20 3Z" fill="#e2d3b6" stroke="${PALETTE.crest}" stroke-width="1.6" stroke-linejoin="round"/>` +
  `<path d="M16 27h11M16 32h11M37 27h11M37 32h9" stroke="#2f6f86" stroke-width="1.4" stroke-linecap="round"/>` +
  `<path d="M10 42q5-4 10 0t11 0 11 0 11 0" fill="none" stroke="${PALETTE.crest}" stroke-width="2.4" stroke-linecap="round"/>` +
  `<path d="M14 50q4-3 8 0t9 0 9 0 9 0" fill="none" stroke="${PALETTE.shoalInner}" stroke-width="2" stroke-linecap="round"/>` +
  `<path d="M32 12v8" stroke="${PALETTE.sun}" stroke-width="2.4" stroke-linecap="round"/>`;

/** A leviathan's skull in brass, riveted. */
const LEVIATHAN_EMBLEM =
  `<circle cx="32" cy="32" r="30" fill="#3a2a18" stroke="#e6b155" stroke-width="2"/>` +
  `<path d="M10 30c4-10 14-15 24-14 11 1 19 8 20 16-6 2-10 6-12 12H22c-4-4-9-8-12-14Z" fill="#c88a2c" stroke="#ffe2a0" stroke-width="1.8" stroke-linejoin="round"/>` +
  `<circle cx="38" cy="27" r="4.5" fill="#1d140b" stroke="#ffe2a0" stroke-width="1.2"/><circle cx="38" cy="27" r="1.6" fill="${PALETTE.sun}"/>` +
  `<path d="M22 44l3 6 3-6 3 6 3-6 3 6 3-6" fill="none" stroke="#ffe2a0" stroke-width="1.8" stroke-linejoin="round"/>` +
  `<g fill="#ffe2a0"><circle cx="18" cy="31" r="1.4"/><circle cx="24" cy="24" r="1.4"/><circle cx="31" cy="21" r="1.4"/><circle cx="48" cy="33" r="1.4"/></g>`;

export const FACTION_ART: Record<FactionId, FactionArt> = {
  lantern: { emblem: LANTERN_EMBLEM, shipColor: '#000', ship: 'sloop' },
  tithe: { emblem: TITHE_EMBLEM, shipColor: '#d3222f', ship: 'galleon' },
  archive: { emblem: ARCHIVE_EMBLEM, shipColor: '#2a9aa0', ship: 'sloop' },
  leviathan: { emblem: LEVIATHAN_EMBLEM, shipColor: '#d0952e', ship: 'galleon' },
};

/** Each faction's colour, for card corners, map markers and the like. */
export const FACTION_COLOR: Record<FactionId, string> = {
  lantern: '#5a6fd0',
  tithe: '#cf3340',
  archive: '#2a9aa0',
  leviathan: '#d0952e',
};
