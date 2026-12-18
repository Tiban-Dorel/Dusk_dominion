import type { Garrison, Port, Ship } from './game';
import { CENTER, hexDistance, hexKey, hexNeighbors, type Hex } from './hex';
import { ISLANDS, type GameMap, type Terrain } from './map';

/**
 * The Deep: everything that is not the player. It is not a player itself. It has no hand, no market and no coins, and
 * every creature in it follows one plain rule, so the player can see what is coming.
 *
 * At the first dusk the sun did not set. It fell into the sea, and something at the bottom of the Maw swallowed it.
 * That is Ommoth, the Drowned Sun, and the world has been stuck at dusk ever since. Its dreams leak up as monsters, and
 * the Gloaming Choir sing at the old temples to wake it. When it wakes, the last light goes out.
 *
 * The Deep's pieces reuse the board's: its ships are ships, the Drowned are garrisons, and the Choir's shrines are
 * ports, all owned by `DEEP`. Battles, blockades and burning ports then work for it as for anyone.
 */

/** The owner of everything the Deep puts on the board. Never an index into `Game.players`. */
export const DEEP = -1;

export type HorrorKind = 'cultist' | 'kraken' | 'sleeper';

export interface HorrorInfo {
  readonly kind: HorrorKind;
  readonly name: string;
  readonly plural: string;
  /** What it does, for the bestiary. */
  readonly text: string;
  /** Hits it takes to sink. Wounds last from one battle to the next. */
  readonly hp: number;
  /** Dice it rolls in every throw. */
  readonly dice: number;
  /** How much lower than usual its dice need to roll to hit. */
  readonly sharpen: number;
  /** Coins the player earns for sinking it. */
  readonly bounty: number;
}

export const HORRORS: Record<HorrorKind, HorrorInfo> = {
  cultist: {
    kind: 'cultist',
    name: 'Choir ship',
    plural: 'Choir ships',
    text: 'Black hulls and green lanterns. A Choir ship sails to burn any port of yours left unguarded within two tiles. Otherwise it makes for the nearest temple or ruin to sing. A Choir ship singing there when the year ends finishes its rite: doom rises by one, and its crew walk into the sea.',
    hp: 1,
    dice: 1,
    sharpen: 0,
    bounty: 1,
  },
  kraken: {
    kind: 'kraken',
    name: 'Kraken',
    plural: 'Krakens',
    text: 'One of the Sleeper’s dreams, with arms as long as masts. It hunts the nearest of your ships within three tiles, but it cannot follow one onto an island. It rolls two dice and takes two hits to kill, and its wounds do not heal.',
    hp: 2,
    dice: 2,
    sharpen: 0,
    bounty: 2,
  },
  sleeper: {
    kind: 'sleeper',
    name: 'Ommoth, the Drowned Sun',
    plural: 'Ommoth',
    text: 'The god under the Maw has woken. It rolls two dice that hit on 7 or more, and every ward you sealed has left a wound on it. Its wounds do not heal. Sink it before the year is out, or the last light goes out.',
    hp: 6,
    dice: 2,
    sharpen: 1,
    bounty: 0,
  },
};

export const DROWNED = {
  name: 'The Drowned',
  text: 'Sailors the sea took, who walk back out of it. The Drowned hold islands for the Deep, so the islands pay you nothing. Sail troops there to take them back; they fight one lower on their own beach.',
} as const;

export const SHRINE = {
  name: 'Choir shrine',
  text: 'A standing stone that hums under the water. Every year each shrine launches a Choir ship. Sail onto it with no Choir ship there to burn it, and doom falls by one. If the Drowned guard it, take their island first.',
} as const;

export const SLEEPER_STORY = {
  name: 'Ommoth, the Drowned Sun',
  title: 'The Sleeper beneath the dusk',
  text: 'At the first dusk the sun did not set. It fell into the sea, and something at the bottom of the Maw swallowed it. It has slept on the sun ever since, and the world has been stuck at dusk. The Gloaming Choir sing to wake it. Five wards can bind it for another age.',
} as const;

/** At this much doom the Sleeper wakes. */
export const DOOM_MAX = 20;
/** Doom a broken ward adds. */
export const BROKEN_WARD_DOOM = 2;
/** Years a ward stays open: it must be sealed by the end of the last of them. */
export const WARD_YEARS = 3;
/** Horrors of each kind the Deep can have at once, before despair. */
export const HORROR_CAP: Record<Exclude<HorrorKind, 'sleeper'>, number> = { cultist: 3, kraken: 3 };
/** Horrors of a kind the Deep can have at once, with `dread` marks of the doom track reached: the Choir grows at half. */
export const horrorCap = (kind: Exclude<HorrorKind, 'sleeper'>, dread: number): number =>
  HORROR_CAP[kind] + (kind === 'cultist' && dread >= 1 ? 1 : 0);
/** The most Drowned on one island. */
export const DROWNED_CAP = 5;
/** Horrors near your ships that a bounty card counts. */
export const BOUNTY_CAP = 2;
/** How far a Choir ship looks for a port to burn. */
const CULTIST_RAID_RANGE = 2;
/** How far a kraken smells a ship. */
const KRAKEN_HUNT_RANGE = 3;

/** How many times the Deep stirs in a year: more the closer the Sleeper is to waking. */
export const stirringsFor = (doom: number): number => 2 + Math.floor(doom / 5);

/**
 * Marks on the doom track. The first year's end that finds doom at a mark brings despair: something terrible happens
 * at once, and the sea stays worse for the rest of the game, even if doom falls back below the mark.
 */
export type DreadId = 'half' | 'late';

export interface Dread {
  readonly id: DreadId;
  /** Doom at which it comes. */
  readonly at: number;
  readonly title: string;
  readonly text: string;
  /** What it does once, as it comes. */
  readonly now: string;
  /** What it does every year after, for the rest of the game. */
  readonly ever: string;
  /** The passage into it, told a line at a time. */
  readonly narration: readonly string[];
}

export const DREADS: readonly Dread[] = [
  {
    id: 'half',
    at: DOOM_MAX / 2,
    title: 'The Tide Turns Black',
    text: 'The sea goes dark from the Maw to the rim, and does not clear. Fishermen stop going out. Some of them walk into the water instead.',
    now: 'The sea widens: a new ring of water and islands rises around the edge, with two new wards. A kraken rises by the Maw, and every shrine launches a Choir ship.',
    ever: 'From now on the Drowned grow by one on every island they hold, every year, and the Choir can field one more ship.',
    narration: [
      'Halfway to waking, the Sleeper turns over in the deep, and the whole sea tilts with it.',
      'The water goes black from the Maw outward. Not dark: black, like ink, and warm to the touch.',
      'At the edge of the world, where the charts said there was nothing, the sea draws back. A new ring of shore comes up, dripping, with reefs and islands no captain has ever named.',
      'Old stones stand on those beaches, carved with the same signs as the wards. Two more wards, waiting since before the first dusk.',
      'On every island the Drowned hold, the tide brings more of them in. It will bring more every year now.',
      'And from the Maw, something with too many arms comes up to see what the noise is.',
    ],
  },
  {
    id: 'late',
    at: (DOOM_MAX * 3) / 4,
    title: 'The Last Light Fails',
    text: 'The dusk thickens toward night. Lanterns gutter at noon, crews will not climb the rigging, and the Sleeper’s breath can be felt through the hull.',
    now: 'The Drowned come ashore on the free island nearest your fleet, and every horror is made whole.',
    ever: 'From now on you draw one card fewer each year, and the Deep stirs once more each year.',
    narration: [
      'Three quarters of the way. The dusk is no longer a dusk.',
      'Lanterns gutter at noon. The stars that come out are the wrong ones, and they are closer than they were.',
      'Your crews have stopped singing. Some of them have started humming instead, a tune none of them learned.',
      'The Drowned walk up the nearest beach without waiting for the tide, and every wound you gave the Deep closes over.',
      'There is not much time left. Whatever you mean to do, do it now.',
    ],
  },
];

/** The marks doom has reached, by how many of `DREADS` have come. */
export const dreadsCome = (count: number): readonly Dread[] => DREADS.slice(0, count);

/** The Sleeper's strength on waking: every sealed ward has wounded it. */
export const sleeperHp = (sealed: number): number => Math.max(2, HORRORS.sleeper.hp - sealed);

/** Temples and ruins, where the Choir sings. */
export const SINGING_GROUNDS: ReadonlySet<Terrain> = new Set<Terrain>(['temple', 'ruins']);

/** Where the Choir likes to raise a shrine, best first: never on a temple, so its ships must sail to sing. */
export const SHRINE_GROUNDS: readonly Terrain[] = ['haunted', 'jungle', 'beach'];

export type OmenId = 'choir' | 'kraken' | 'drowned' | 'shrine' | 'dreams' | 'moon' | 'whispers' | 'bones' | 'calm';

export interface Omen {
  readonly id: OmenId;
  readonly title: string;
  readonly text: string;
}

/** The Sleeper's deck: one is drawn at the end of each year, and the deck is shuffled again once it runs out. */
export const OMENS: Record<OmenId, Omen> = {
  choir: { id: 'choir', title: 'The Choir Gathers', text: 'Bells ring under the water, and the faithful row out to answer them.' },
  kraken: { id: 'kraken', title: 'Black Water', text: 'The Maw goes dark as ink, and something with too many arms rises from it.' },
  drowned: { id: 'drowned', title: 'The Drowned Walk', text: 'At low tide the drowned walk up the beach, dripping, and do not go back.' },
  shrine: { id: 'shrine', title: 'A Shrine Is Raised', text: 'Overnight a black stone stands where none stood, and it hums.' },
  dreams: { id: 'dreams', title: 'The Sleeper Dreams', text: 'Every sailor on the sea dreams the same dream, of a sun at the bottom of the world.' },
  moon: { id: 'moon', title: 'Red Moon', text: 'The moon rises the colour of a wound, and nobody wants to put to sea.' },
  whispers: { id: 'whispers', title: 'Whispers in the Rigging', text: 'The wind says your name, and something cold turns up in the strongbox.' },
  bones: { id: 'bones', title: 'Tide of Bones', text: 'The tide comes in full of bones, and the bones stand up.' },
  calm: { id: 'calm', title: 'A Held Breath', text: 'For one night the sea is perfectly still, as if listening.' },
};

export const OMEN_IDS = Object.keys(OMENS) as OmenId[];

/** What the Deep's rules need to see. */
export interface DeepBoard {
  readonly map: GameMap;
  readonly ships: readonly Ship[];
  readonly ports: readonly Port[];
  readonly garrisons: readonly Garrison[];
}

const same = (a: Hex, b: Hex) => hexKey(a) === hexKey(b);
export const terrainAt = (map: GameMap, hex: Hex): Terrain | undefined => map.tiles.find((t) => same(t.hex, hex))?.terrain;
const onMap = (map: GameMap, hex: Hex) => hexDistance(hex, CENTER) <= map.radius;
/** Water a kraken can swim in: anything but an island. */
export const isWater = (map: GameMap, hex: Hex): boolean => onMap(map, hex) && !ISLANDS.has(terrainAt(map, hex) ?? 'sea');

export const isHorror = (ship: Ship): boolean => ship.owner === DEEP;
export const horrorsOf = (board: Pick<DeepBoard, 'ships'>, kind?: HorrorKind): Ship[] =>
  board.ships.filter((s) => s.owner === DEEP && (kind === undefined || s.horror === kind));

/** Choir ships singing: one on each temple or ruin they hold, counted once a tile. */
export function singers(board: DeepBoard): Hex[] {
  const tiles = horrorsOf(board, 'cultist').map((s) => s.hex).filter((hex) => SINGING_GROUNDS.has(terrainAt(board.map, hex) ?? 'sea'));
  return [...new Map(tiles.map((h) => [hexKey(h), h])).values()];
}

/**
 * One step from `from` toward `to`: the neighbour that brings it closest, among those `canEnter` allows, the first in a
 * fixed order on ties. Null if no step brings it any closer.
 */
export function stepToward(map: GameMap, from: Hex, to: Hex, canEnter: (hex: Hex) => boolean = (h) => onMap(map, h)): Hex | null {
  const here = hexDistance(from, to);
  let best: Hex | null = null;
  for (const next of hexNeighbors(from)) {
    if (!onMap(map, next) || !canEnter(next)) continue;
    const d = hexDistance(next, to);
    if (d < here && (best === null || d < hexDistance(best, to))) best = next;
  }
  return best;
}

/** The nearest of `hexes` to `from`, the first in order on ties. */
const nearest = (from: Hex, hexes: readonly Hex[]): Hex | undefined =>
  hexes.reduce<Hex | undefined>((best, h) => (best === undefined || hexDistance(from, h) < hexDistance(from, best) ? h : best), undefined);

/** Where a horror means to go this stirring: the next tile, or null to stay put. */
export function intentOf(board: DeepBoard, horror: Ship): Hex | null {
  switch (horror.horror) {
    case 'cultist':
      return cultistIntent(board, horror);
    case 'kraken':
      return krakenIntent(board, horror);
    default:
      return null;
  }
}

/** A port of the player's with none of their ships in it. */
const unguarded = (board: DeepBoard) =>
  board.ports.filter((p) => p.owner !== DEEP && !board.ships.some((s) => s.owner === p.owner && same(s.hex, p.hex)));

function cultistIntent(board: DeepBoard, ship: Ship): Hex | null {
  const { map } = board;
  // Burning a port comes first.
  const prey = nearest(ship.hex, unguarded(board).map((p) => p.hex).filter((h) => hexDistance(h, ship.hex) <= CULTIST_RAID_RANGE));
  if (prey) return stepToward(map, ship.hex, prey);
  const ground = (hex: Hex) => SINGING_GROUNDS.has(terrainAt(map, hex) ?? 'sea');
  const choir = horrorsOf(board, 'cultist');
  // The first Choir ship on a temple sings there; any others move on.
  if (ground(ship.hex) && !choir.some((s) => s.id < ship.id && same(s.hex, ship.hex))) return null;
  // The nearest temple or ruin no other Choir ship has taken, counting those headed for one as there already.
  const taken = new Set(choir.filter((s) => s.id < ship.id).map((s) => hexKey(s.hex)));
  const open = map.tiles.filter((t) => SINGING_GROUNDS.has(t.terrain) && !taken.has(hexKey(t.hex))).map((t) => t.hex);
  const goal = nearest(ship.hex, open);
  if (goal) return same(goal, ship.hex) ? null : stepToward(map, ship.hex, goal);
  // Every temple has its singer: the rest go raiding, toward the nearest of the player's ports.
  const port = nearest(ship.hex, board.ports.filter((p) => p.owner !== DEEP).map((p) => p.hex));
  return port ? stepToward(map, ship.hex, port) : null;
}

function krakenIntent(board: DeepBoard, ship: Ship): Hex | null {
  const { map } = board;
  const swim = (hex: Hex) => isWater(map, hex);
  // Ships on islands are out of reach.
  const prey = board.ships.filter((s) => s.owner !== DEEP && swim(s.hex) && hexDistance(s.hex, ship.hex) <= KRAKEN_HUNT_RANGE);
  const target = nearest(ship.hex, prey.map((s) => s.hex));
  if (target) return same(target, ship.hex) ? null : stepToward(map, ship.hex, target, swim);
  // Nothing to hunt: back toward the Maw, where it rose.
  if (hexDistance(ship.hex, CENTER) <= 1) return null;
  return stepToward(map, ship.hex, CENTER, swim);
}

/** The water tile nearest the Maw that has none of the player's ships on it: where krakens rise. */
export function riseHex(board: DeepBoard): Hex | null {
  const free = board.map.tiles
    .filter((t) => !ISLANDS.has(t.terrain) && !board.ships.some((s) => s.owner !== DEEP && same(s.hex, t.hex)))
    .map((t) => t.hex);
  return nearest(CENTER, free) ?? null;
}
