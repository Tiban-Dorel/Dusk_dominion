import type { FactionId } from '../engine/factions';
import type { Terrain } from '../engine/map';
import { FACTION_ART, FACTION_COLOR } from './factions';
import type { Point } from './layout';
import { carvedGalleon, carvedSloop } from './ships/carved';
import { figureDefs } from './ships/figures';
import { carvedPort, PORT_DEFS } from './ships/port';
import { WOOD_DEFS } from './ships/wood';

/** Where a ship floats on each terrain: open sea in the middle, otherwise below the tile's window. */
export const ANCHORAGE: Record<Terrain, Point> = {
  sea: { x: 0, y: 0 },
  shallows: { x: 0, y: 52 },
  kelp: { x: 0, y: 52 },
  beach: { x: 0, y: 52 },
  haunted: { x: 0, y: 52 },
  jungle: { x: 0, y: 52 },
  temple: { x: 0, y: 52 },
  ruins: { x: 0, y: 52 },
  wreck: { x: 0, y: 52 },
  sunken: { x: 0, y: 52 },
  atlantis: { x: 0, y: 52 },
};

/** The models are drawn about 190 wide; two side by side on one tile overlap a little. */
const SCALE = 0.46;
/** Moves the model's middle, rather than its stand, onto the anchor point. */
const LIFT = 36;

/**
 * Each faction's ship, built once and placed in the map's <defs>. Ships on the
 * map, the drag ghost and the faction sheet all reuse it.
 */
export const SHIP_DEFS =
  WOOD_DEFS +
  (Object.keys(FACTION_ART) as FactionId[])
    .map((id) => {
      const art = FACTION_ART[id];
      const model = art.ship === 'galleon' ? carvedGalleon(art.shipColor) : carvedSloop(art.shipColor);
      return `<g id="ship-${id}" transform="scale(${SCALE}) translate(0 ${LIFT})">${model}</g>`;
    })
    .join('') +
  PORT_DEFS +
  (Object.keys(FACTION_ART) as FactionId[])
    .map((id) => `<g id="port-${id}" transform="scale(${SCALE}) translate(0 ${LIFT})">${carvedPort(FACTION_ART[id].shipColor)}</g>`)
    .join('') +
  // Built last, so the ships' clip ids stay what they were.
  figureDefs(FACTION_COLOR);

/** A faction's ship centred on (0, 0), about 88 wide and 74 tall. Needs SHIP_DEFS in the document. */
export const drawShip = (faction: FactionId): string => `<use href="#ship-${faction}"/>`;

/** A faction's harbour miniature, the same size and anchoring as its ship. Needs SHIP_DEFS in the document. */
export const drawPort = (faction: FactionId): string => `<use href="#port-${faction}"/>`;

/**
 * A port's battery: a black cannon on its carriage, about 40 wide, its wheels on (0, 0), with a gold pip above it for
 * each hit it can still take, out of `most`.
 */
export function drawBattery(left: number, most: number): string {
  const pips = Array.from({ length: most }, (_, i) => {
    const x = (i - (most - 1) / 2) * 11;
    return `<circle cx="${x}" cy="-30" r="4" fill="${i < left ? '#f2c14e' : '#4a4a58'}" stroke="#1a1a22" stroke-width="1.6"/>`;
  }).join('');
  return (
    `<path d="M-18-8 16-19l3 8-34 11Z" fill="#26262e" stroke="#e0b86a" stroke-width="2" stroke-linejoin="round"/>` +
    `<circle cx="17" cy="-15" r="3.4" fill="#0d0d12"/>` +
    `<path d="M-16 0h22l-4-9h-14Z" fill="#6b4426" stroke="#2a180c" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<circle cx="-10" cy="0" r="5" fill="#4a2e18" stroke="#2a180c" stroke-width="1.6"/>` +
    `<circle cx="3" cy="0" r="5" fill="#4a2e18" stroke="#2a180c" stroke-width="1.6"/>` +
    pips
  );
}

/**
 * A faction's carved troop, or one of the Drowned for the Deep: the foot of its base on (0, 0), about 44 wide and 104
 * tall. Needs SHIP_DEFS in the document.
 */
export const drawTroop = (faction: FactionId | 'deep'): string => `<use href="#troop-${faction}"/>`;

/** A faction's carved captain, cutlass raised: the foot of its base on (0, 0), about 60 wide and 116 tall. Needs SHIP_DEFS. */
export const drawCaptain = (faction: FactionId): string => `<use href="#captain-${faction}"/>`;
