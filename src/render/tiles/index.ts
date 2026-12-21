import type { Terrain, Tile } from '../../engine/map';
import { createRng, hashSeed, type Rng } from '../../engine/rng';
import { GLASS_DEFS } from '../glass/glass';
import { hexToPoint } from '../layout';
import { SHIP_DEFS } from '../ship';
import { beach } from './beach';
import { risenCity, sunkenIsland } from './drowned';
import { haunted } from './haunted';
import { jungle } from './jungle';
import { kelp } from './kelp';
import { drawMedallion, MEDAL_DEFS, type Medallion } from './medallion';
import { shallows } from './shallows';
import { marineTemple, ruinedTemple } from './temples';
import { shipwreck } from './wreck';

/**
 * The window each terrain sets into the shared glass sea. A new terrain needs
 * an entry here, and TypeScript complains until it has one.
 */
const WINDOWS: Record<Terrain, ((rng: Rng) => Medallion) | null> = {
  sea: null,
  shallows,
  kelp,
  beach,
  haunted,
  jungle,
  temple: marineTemple,
  ruins: ruinedTemple,
  wreck: shipwreck,
  sunken: sunkenIsland,
  atlantis: risenCity,
};

/** The gradients and clips the tile art itself needs: all a rasterised tile image has to carry. */
export const TILE_ART_DEFS = GLASS_DEFS + MEDAL_DEFS;

/** Tile art defs plus the ship and port models. Place once inside the map's <svg>. */
export const TILE_DEFS = TILE_ART_DEFS + SHIP_DEFS;

/** The same map seed and tile always give the same picture. */
export function drawTile({ hex, terrain }: Tile, mapSeed: number): string {
  const rng = createRng(hashSeed(mapSeed, hex.q, hex.r));
  return drawMedallion(hexToPoint(hex), rng, WINDOWS[terrain]?.(createRng(hashSeed(mapSeed, 7, hex.q, hex.r))) ?? null);
}
