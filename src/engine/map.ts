import { CENTER, hexDisc, hexDistance, hexKey, hexNeighbors, sameHex, type Hex } from './hex';
import { FACTION_IDS, type FactionId } from './factions';
import { createRng, hashSeed } from './rng';

export type Terrain =
  | 'sea' | 'shallows' | 'kelp' | 'beach' | 'haunted' | 'jungle' | 'temple' | 'ruins' | 'wreck'
  // Never dealt: an island Atlantis' Fate drowned, and Atlantis itself, risen at the Maw.
  | 'sunken' | 'atlantis';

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
  sunken: 'Drowned island',
  atlantis: 'Atlantis, risen',
};

/** Every terrain but open sea, dealt in turn so each appears about equally often. */
export const FEATURES: readonly Terrain[] = ['shallows', 'kelp', 'beach', 'haunted', 'jungle', 'temple', 'ruins', 'wreck'];

/** Tiles with land on them: troops can go ashore there and claim them. */
export const ISLANDS: ReadonlySet<Terrain> = new Set<Terrain>(['beach', 'haunted', 'jungle', 'temple', 'ruins', 'atlantis']);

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
  /**
   * Some islands only: a relic of a faction lies there. Holding the island gives a footing in that faction's
   * technologies, as if one of them were known.
   */
  readonly relic?: FactionId;
}

/** The tile at `hex`, if it is on the map. */
export const tileAt = (map: GameMap, hex: Hex): Tile | undefined => map.tiles.find((t) => sameHex(t.hex, hex));

export const terrainAt = (map: GameMap, hex: Hex): Terrain | undefined => tileAt(map, hex)?.terrain;

/** Whether there is land at `hex`. Off the map counts as sea. */
export const isIslandAt = (map: GameMap, hex: Hex): boolean => ISLANDS.has(terrainAt(map, hex) ?? 'sea');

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

/** How far the sea reaches when a game starts. */
export const BASE_RADIUS = 3;

/** Whether a tile is in a ring that rose from the black tide, beyond the sea the game started with. */
export const isRisen = (hex: Hex): boolean => hexDistance(hex, CENTER) > BASE_RADIUS;

export function generateMap(seed: number, radius = BASE_RADIUS): GameMap {
  const hexes = hexDisc(radius);
  const tiles = layOut(hexes, [], createRng(seed));
  // Worth and relics are dealt from their own streams, so the same seed still lays out the same sea.
  const worth = dealWorth(tiles, createRng(hashSeed(seed, 0x1517)));
  return { seed, radius, tiles: dealRelics(worth, FACTION_IDS.length, createRng(hashSeed(seed, 0x2e11c))) };
}

/**
 * The sea widens by one ring: new tiles around the edge, laid out from the seed like the rest, with as many islands
 * among them as anywhere else. The old tiles stay as they are.
 */
export function growMap(map: GameMap): GameMap {
  const radius = map.radius + 1;
  const ring = hexDisc(radius).filter((h) => hexDistance(h, CENTER) === radius);
  const added = dealWorth(layOut(ring, map.tiles, createRng(hashSeed(map.seed, radius, 0x9e0))), createRng(hashSeed(map.seed, radius, 0x1517)));
  const islands = added.filter((t) => ISLANDS.has(t.terrain)).length;
  const relics = dealRelics(added, Math.round(islands / RELIC_EVERY), createRng(hashSeed(map.seed, radius, 0x2e11c)));
  return { ...map, radius, tiles: [...map.tiles, ...relics] };
}

/** Terrain for `hexes`, a share of them features and the rest open sea, shuffled to clump as little as can be. */
function layOut(hexes: readonly Hex[], around: readonly Tile[], rng: ReturnType<typeof createRng>): Tile[] {
  const features = Math.round(hexes.length * FEATURE_SHARE);
  const bag = hexes.map((_, i): Terrain => (i < features ? FEATURES[i % FEATURES.length]! : 'sea'));
  let best: Tile[] = [];
  let bestClumping = Infinity;
  for (let i = 0; i < ATTEMPTS; i++) {
    const terrains = rng.shuffle(bag);
    const tiles = hexes.map((hex, j): Tile => ({ hex, terrain: terrains[j]! }));
    const clumping = countClumps([...around, ...tiles]);
    if (clumping < bestClumping) {
      best = tiles;
      bestClumping = clumping;
    }
  }
  return best;
}

/** What each island is worth, dealt from `deal`. */
const dealWorth = (tiles: readonly Tile[], deal: ReturnType<typeof createRng>): Tile[] =>
  tiles.map((t): Tile => {
    const options = WORTHS[t.terrain];
    if (!options) return t;
    const [coin, mana] = options[deal.int(0, options.length - 1)]!;
    return { ...t, coin, mana };
  });

/** In the rings that rise later, about one island in this many carries a relic. */
const RELIC_EVERY = 4;

/** Relics on `count` of the islands among `tiles`, at random, the factions taking turns from a random first. */
function dealRelics(tiles: readonly Tile[], count: number, deal: ReturnType<typeof createRng>): Tile[] {
  const islands = deal.shuffle(tiles.filter((t) => ISLANDS.has(t.terrain)).map((t) => hexKey(t.hex))).slice(0, count);
  const factions = deal.shuffle(FACTION_IDS);
  return tiles.map((t): Tile => {
    const i = islands.indexOf(hexKey(t.hex));
    return i < 0 ? t : { ...t, relic: factions[i % factions.length]! };
  });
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
