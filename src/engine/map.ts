import { hexDisc, hexKey, hexNeighbors, type Hex } from './hex';
import { createRng, hashSeed } from './rng';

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

/** Tiles with land on them: troops can go ashore there and claim them. */
export const ISLANDS: ReadonlySet<Terrain> = new Set<Terrain>(['beach', 'haunted', 'jungle', 'temple', 'ruins']);

/**
 * What an island can be spent for, once a year: coins toward ships and troops, or mana toward cards. Each terrain leans
 * its own way: beaches and jungles trade and build, haunted coves and temples hold power, and ruins a little of both.
 */
export interface Worth {
  readonly coin: number;
  readonly mana: number;
}
const WORTHS: Partial<Record<Terrain, readonly (readonly [number, number])[]>> = {
  beach: [[2, 0], [2, 1], [3, 0]],
  jungle: [[3, 0], [2, 1], [3, 1]],
  haunted: [[0, 2], [1, 2], [0, 3]],
  temple: [[0, 3], [1, 2], [1, 3]],
  ruins: [[1, 1], [2, 2], [1, 2], [2, 1]],
};

export interface Tile {
  readonly hex: Hex;
  readonly terrain: Terrain;
  /** Islands only: coins it pays toward building when spent. */
  readonly coin?: number;
  /** Islands only: mana it pays toward cards when spent. */
  readonly mana?: number;
}

/** What an island is worth; a tile without values counts one of each. */
export const worthOf = (tile: Tile): Worth => ({ coin: tile.coin ?? 1, mana: tile.mana ?? 1 });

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
  // Worth is dealt from its own stream, so the same seed still lays out the same sea.
  const deal = createRng(hashSeed(seed, 0x1517));
  const tiles = best.map((t): Tile => {
    const options = WORTHS[t.terrain];
    if (!options) return t;
    const [coin, mana] = options[deal.int(0, options.length - 1)]!;
    return { ...t, coin, mana };
  });
  return { seed, radius, tiles };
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
