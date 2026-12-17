import { hexDisc, hexKey, hexNeighbors, type Hex } from './hex';
import { createRng } from './rng';

export type Terrain = 'sea' | 'shallows' | 'kelp' | 'beach' | 'haunted' | 'jungle' | 'temple' | 'ruins' | 'wreck';

export const TERRAIN_NAMES: Record<Terrain, string> = {
  sea: 'Open sea',
  shallows: 'Shallow waters',
  kelp: 'Kelp beds',
  beach: 'Sandy beach',
  haunted: 'Haunted cove',
  jungle: 'Tropical jungle',
  temple: 'Marine temple',
  ruins: 'Ruined marine temple',
  wreck: 'Shipwreck',
};

/** Every terrain but open sea, dealt in turn so each appears about equally often. */
export const FEATURES: readonly Terrain[] = ['shallows', 'kelp', 'beach', 'haunted', 'jungle', 'temple', 'ruins', 'wreck'];

/** Tiles with land on them. A ship there at the end of a year earns its owner a coin. */
export const ISLANDS: ReadonlySet<Terrain> = new Set<Terrain>(['beach', 'haunted', 'jungle', 'temple', 'ruins']);

export interface Tile {
  readonly hex: Hex;
  readonly terrain: Terrain;
}

/** Plain data, so it can be saved as JSON and handed to the AI worker. */
export interface GameMap {
  readonly seed: number;
  readonly radius: number;
  readonly tiles: readonly Tile[];
}

/** Share of the map given to features; the rest is open sea. */
const FEATURE_SHARE = 0.46;
/** Shuffles to try; the one that spreads features best is kept. */
const ATTEMPTS = 40;

export function generateMap(seed: number, radius = 3): GameMap {
  const rng = createRng(seed);
  const hexes = hexDisc(radius);
  const features = Math.round(hexes.length * FEATURE_SHARE);
  const bag = hexes.map((_, i): Terrain => (i < features ? FEATURES[i % FEATURES.length]! : 'sea'));

  let best: Tile[] = [];
  let bestClumping = Infinity;
  for (let i = 0; i < ATTEMPTS; i++) {
    const terrains = rng.shuffle(bag);
    const tiles = hexes.map((hex, j): Tile => ({ hex, terrain: terrains[j]! }));
    const clumping = countClumps(tiles);
    if (clumping < bestClumping) {
      best = tiles;
      bestClumping = clumping;
    }
  }
  return { seed, radius, tiles: best };
}

/** Counts neighbouring pairs that share the same feature. */
function countClumps(tiles: readonly Tile[]): number {
  const byKey = new Map(tiles.map((t) => [hexKey(t.hex), t.terrain]));
  let pairs = 0;
  for (const { hex, terrain } of tiles) {
    if (terrain === 'sea') continue;
    pairs += hexNeighbors(hex).filter((n) => byKey.get(hexKey(n)) === terrain).length;
  }
  return pairs / 2;
}
