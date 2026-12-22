import type { Garrison, Port, Ship } from './game';
import { CENTER, hexDistance, hexKey, hexNeighbors, sameHex, uniqueHexes, type Hex } from './hex';
import { hullOf } from './hulls';
import { ISLANDS, terrainAt, type GameMap, type Terrain } from './map';

/**
 * The Deep: everything that is not the player. It is not a player itself. It has no hand, no market and no coins, and
 * every creature in it follows one plain rule, so the player can see what is coming.
 *
 * Behind the Deep stands one of the Great Old Ones, chosen when the game starts:
 * - Ommoth, the Drowned Sun, asleep under the Maw, whom the Gloaming Choir sing awake at the temples;
 * - the Hollow Armada, the dead fleet of the galleon Widow's Wake, which sails from the first day and grows with
 *   every crew the sea takes;
 * - Atlantis' Fate, the tide that drowned Atlantis, which the Tidecallers sing up over one island after another.
 *
 * The Deep's pieces reuse the board's: its ships are ships, the Drowned are garrisons, and its shrines are ports, all
 * owned by `DEEP`. Battles, blockades and burning ports then work for it as for anyone.
 */

/** The owner of everything the Deep puts on the board. Never an index into `Game.players`. */
export const DEEP = -1;

export type HorrorKind = 'cultist' | 'kraken' | 'sleeper' | 'ghost' | 'galleon' | 'tidecaller';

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
    text: 'One of the Sleeper’s dreams, with arms as long as masts. It hunts the nearest of your ships within three tiles, but it cannot follow one onto an island, and a sloop alone is beneath its notice. It rolls two dice and takes two hits to kill, and its wounds do not heal.',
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
  ghost: {
    kind: 'ghost',
    name: 'Ghost ship',
    plural: 'Ghost ships',
    text: 'A hull you can see the moon through, crewed by sailors who signed the Widow’s articles. It falls on any ship of yours alongside it, though a sloop alone slips past, and burns any port of yours left unguarded within two tiles. Otherwise it makes for the nearest wreck. A ghost ship at a wreck when the year ends musters its drowned crew for the Armada: doom rises by one, and the ghost sails down to her.',
    hp: 1,
    dice: 1,
    sharpen: 0,
    bounty: 1,
  },
  galleon: {
    kind: 'galleon',
    name: 'The Widow’s Wake',
    plural: 'The Widow’s Wake',
    text: 'The Armada’s flagship, and its god. She sails once a year toward your nearest port, and burns it if nobody guards it; if your ships are in it, she waits offshore. She grows as doom rises: more hull, and more guns. Sink her, and she sinks into the deep, comes back next year two hulls weaker, and doom falls by two. Leave her alone, and when the muster roll is full she cannot be stopped.',
    hp: 3,
    dice: 2,
    sharpen: 0,
    bounty: 3,
  },
  tidecaller: {
    kind: 'tidecaller',
    name: 'Tidecaller',
    plural: 'Tidecallers',
    text: 'A white hull with a shell for a prow, rowed by the Sunken Court’s priests. Coral spires launch them, and with no spire standing one rows up out of the Maw each year. It makes for the nearest island with no garrison of yours on it, yours before any other. A Tidecaller on such an island when the year ends calls the tide: doom rises by one, and the island founders, or drowns if it was foundering already, which adds one more. Troops on the beach keep it from singing.',
    hp: 1,
    dice: 1,
    sharpen: 0,
    bounty: 1,
  },
};

export const DROWNED = {
  name: 'The Drowned',
  text: 'Sailors the sea took, who walk back out of it. The Drowned hold islands for the Deep, so the islands pay you nothing. Sail troops there to take them back; they fight one lower on their own beach.',
} as const;

/** At this much doom the Great Old One wakes. */
export const DOOM_MAX = 20;
/** Doom a broken ward adds. */
export const BROKEN_WARD_DOOM = 2;
/** Years a ward stays open: it must be sealed by the end of the last of them. */
export const WARD_YEARS = 3;

/** The horrors that come and go in numbers: everything but the Great Old Ones themselves. */
export type LesserKind = Exclude<HorrorKind, 'sleeper' | 'galleon'>;
/** Horrors of each kind the Deep can have at once, before despair. */
export const HORROR_CAP: Record<LesserKind, number> = { cultist: 3, kraken: 3, ghost: 3, tidecaller: 3 };
/** The kinds a shrine launches: each Old One's servants. */
const SERVANT_KINDS: ReadonlySet<HorrorKind> = new Set<HorrorKind>(['cultist', 'ghost', 'tidecaller']);
/** Horrors of a kind the Deep can have at once, with `dread` marks of the doom track reached: servants grow at half. */
export const horrorCap = (kind: LesserKind, dread: number): number =>
  HORROR_CAP[kind] + (SERVANT_KINDS.has(kind) && dread >= 1 ? 1 : 0);
/** The most Drowned on one island. */
export const DROWNED_CAP = 5;
/** Horrors near your ships that a bounty card counts. */
export const BOUNTY_CAP = 2;
/** How far a Choir ship looks for a port to burn, and a ghost ship for prey. */
const CULTIST_RAID_RANGE = 2;
/** How far a kraken smells a ship. */
const KRAKEN_HUNT_RANGE = 3;

/** How many times the Deep stirs in a year: more the closer the Old One is to waking. */
export const stirringsFor = (doom: number): number => 2 + Math.floor(doom / 5);

/**
 * The galleon's hull points at full strength: it takes on crew as doom rises, and loses two hulls for good each time
 * it is sunk.
 */
export const galleonMax = (doom: number, sunk: number): number => Math.max(1, 3 + Math.floor(doom / 5) - 2 * sunk);
/** The galleon's guns: two, and one more for every ten doom. */
export const galleonDice = (doom: number): number => 2 + Math.floor(doom / 10);
/** The galleon's hull points at the Last Muster, when the Armada wakes: weaker for every sinking and every ward. */
export const musterHp = (sunk: number, sealed: number): number => Math.max(2, galleonMax(DOOM_MAX, sunk) - sealed);
/** The Sunken Court that holds Atlantis when it rises: fewer for every ward sealed. */
export const courtSize = (sealed: number): number => Math.max(3, 9 - 2 * sealed);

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

/** The despair at the last mark is the same weight for every Old One: fewer cards, and the Deep stirs more. */
const LATE_EVER = 'From now on you draw one card fewer each year, and the Deep stirs once more each year.';

export type OldOneId = 'ommoth' | 'armada' | 'atlantis';

export const OLD_ONE_IDS: readonly OldOneId[] = ['ommoth', 'armada', 'atlantis'];

export type OmenId =
  | 'choir' | 'kraken' | 'drowned' | 'shrine' | 'dreams' | 'moon' | 'whispers' | 'bones' | 'calm'
  | 'press' | 'sails' | 'graves' | 'mutiny'
  | 'high' | 'bells' | 'spire' | 'low';

export interface OldOne {
  readonly id: OldOneId;
  readonly name: string;
  /** The game's title against it. */
  readonly title: string;
  readonly story: string;
  /** How it threatens you, in a few words, for the start menu. */
  readonly threat: string;
  /** How to beat it, for the start menu and the wards panel. */
  readonly howTo: string;
  /** The horror its shrines launch every year. */
  readonly servant: 'cultist' | 'ghost' | 'tidecaller';
  /** Its shrines: ports owned by the Deep. */
  readonly shrine: { readonly name: string; readonly plural: string; readonly text: string };
  /** Where it raises a shrine, best first. */
  readonly grounds: readonly Terrain[];
  /** The doom it adds every year, whatever happens. */
  readonly stirs: string;
  /** Its omen deck, in the order it is shuffled from. */
  readonly omens: readonly OmenId[];
  readonly dreads: readonly [Dread, Dread];
  /** The page that tells of its waking. */
  readonly waking: { readonly title: string; readonly text: string };
  /** The ending when the player beats it in the Last Dusk, and when it beats them. */
  readonly endings: {
    readonly banished: { readonly title: string; readonly text: string };
    readonly awakened: { readonly title: string; readonly text: string };
  };
}

export const OLD_ONES: Record<OldOneId, OldOne> = {
  ommoth: {
    id: 'ommoth',
    name: 'Ommoth, the Drowned Sun',
    title: 'The Sleeper beneath the dusk',
    story:
      'At the first dusk the sun fell into the sea, and the thing under the Maw swallowed it. It has slept ever since with the sun in its belly, and the Gloaming Choir row out to the temples to sing it awake. Five wards can hold it down another age.',
    threat: 'Sings at the temples',
    howTo:
      'Hunt the Choir’s ships, burn their shrines, and keep them from singing at the temples. If Ommoth wakes, you have one year to sink it.',
    servant: 'cultist',
    shrine: {
      name: 'Choir shrine',
      plural: 'Choir shrines',
      text: 'A standing stone that hums under the water. Every year each shrine launches a Choir ship. Sail onto it with no Choir ship there to burn it, and doom falls by one. If the Drowned guard it, take their island first.',
    },
    grounds: ['haunted', 'jungle', 'beach'],
    stirs: 'The Sleeper turns in its sleep',
    omens: ['choir', 'kraken', 'drowned', 'shrine', 'dreams', 'moon', 'whispers', 'bones', 'calm'],
    dreads: [
      {
        id: 'half',
        at: DOOM_MAX / 2,
        title: 'The Tide Turns Black',
        text: 'The sea is black from the Maw to the rim, and it will not clear. The fishing boats stay on the shingle.',
        now: 'The sea widens: a new ring of water and islands rises around the edge, with two new wards. A kraken rises by the Maw, and every shrine launches a Choir ship.',
        ever: 'From now on the Drowned grow by one on every island they hold, every year, and the Choir can field one more ship.',
        narration: [
          'Halfway. The ship lies over to larboard with no wind, and every sail in sight with her.',
          'By noon the sea is black as ink all round.',
          'At the rim, where the chart was blank, a new coast comes up, and on it two stones cut with the marks of the wards.',
          'The Drowned grow thicker on every beach they hold, and Choir ships put out from every shrine.',
          'At six bells a kraken comes up by the Maw.',
        ],
      },
      {
        id: 'late',
        at: (DOOM_MAX * 3) / 4,
        title: 'The Last Light Fails',
        text: 'Dusk thickens to night. The lanterns gutter at noon, and you can feel the Sleeper breathe through the deck.',
        now: 'The Drowned come ashore on the free island nearest your fleet, and every horror is made whole.',
        ever: LATE_EVER,
        narration: [
          'Three parts gone. The binnacle lamp is lit at noon, and barely shows the compass.',
          'The men have stopped their shanties. Some hum a tune none of them learnt.',
          'The Drowned come up the nearest beach without waiting for the tide.',
          'Every hurt you have done the Deep heals over.',
          'Seal the wards while there is still light to steer by.',
        ],
      },
    ],
    waking: {
      title: 'Ommoth wakes',
      text: 'The Maw opens, and the Drowned Sun comes up on a crown of arms. You have one year to sink it.',
    },
    endings: {
      banished: {
        title: 'Dawn',
        text: 'The Drowned Sun breaks up like a rotten hull, and the old sun climbs out of the wreck of it, red and dripping.',
      },
      awakened: {
        title: 'The last dusk',
        text: 'Ommoth opens its eye, and the dusk goes out like a snuffed candle.',
      },
    },
  },
  armada: {
    id: 'armada',
    name: 'The Hollow Armada',
    title: 'The dead fleet',
    story:
      'The galleon Widow’s Wake went down with all hands on the first dusk, and has been under sail ever since. Every sailor the sea takes signs her articles. When her muster roll is full, the dead fleet comes for the living. Five wards can scatter it.',
    threat: 'Hunts your ports and grows',
    howTo:
      'The Widow’s Wake sails from the first day, and grows as doom rises. Sink her: each time, doom falls by two and she comes back weaker. Keep the ghost ships off the wrecks, and do not lose ships: every crew the sea takes joins her.',
    servant: 'ghost',
    shrine: {
      name: 'Graveyard',
      plural: 'Graveyards',
      text: 'A ring of masts sticking out of the water, lit green from below. Every year each graveyard launches a ghost ship. Sail onto it with no ghost ship there to burn it, and doom falls by one.',
    },
    grounds: ['wreck', 'shallows', 'kelp'],
    stirs: 'The Armada sails on',
    omens: ['press', 'sails', 'drowned', 'graves', 'mutiny', 'moon', 'whispers', 'bones', 'calm'],
    dreads: [
      {
        id: 'half',
        at: DOOM_MAX / 2,
        title: 'Black Sails',
        text: 'Every ship that ever foundered in these waters has bent on a black sail.',
        now: 'The sea widens: a new ring of water and islands rises around the edge, with two new wards. Every graveyard launches a ghost ship, and the Widow’s Wake is made whole.',
        ever: 'From now on the Widow’s Wake sails twice a year, and the Armada can field one more ghost ship.',
        narration: [
          'Halfway. In the middle watch a ship’s bell strikes under the keel.',
          'At first light the wrecks come up, weed hanging from their yards, and fill their sails with a wind nobody feels.',
          'At the rim the sea draws back from an uncharted coast, with wards on it older than any wreck.',
          'The Widow’s bosun calls the muster, and half the names answer.',
          'She will sail twice a year now. Look to your ports.',
        ],
      },
      {
        id: 'late',
        at: (DOOM_MAX * 3) / 4,
        title: 'The Muster Roll Is Full',
        text: 'Nearly every name on the Widow’s articles has answered.',
        now: 'The Drowned come ashore on the free island nearest your fleet, and every horror is made whole, the Widow’s Wake too.',
        ever: LATE_EVER,
        narration: [
          'Three parts. Tom Pellow, buried at sea last Michaelmas, is at the wheel when you come on deck.',
          'At the change of the watch he is gone, and the jolly boat with him.',
          'The Drowned come up the nearest beach in the coats of navies long paid off.',
          'Every shot-hole in the Armada closes over with barnacle and bone.',
          'A few more names and the roll is full. Sink her now.',
        ],
      },
    ],
    waking: {
      title: 'The Last Muster',
      text: 'The roll is full. The Widow’s Wake comes up at the head of the dead fleet, and now she moves every time the Deep stirs. Sink her before the year is out.',
    },
    endings: {
      banished: {
        title: 'The Widow sinks',
        text: 'The Widow’s Wake goes down by the head for good, and her ghost ships follow her. Their crews are off the articles at last.',
      },
      awakened: {
        title: 'The dead fleet sails',
        text: 'The dead fleet comes out of the dusk into every harbour at once, and the living sign the articles too.',
      },
    },
  },
  atlantis: {
    id: 'atlantis',
    name: 'Atlantis’ Fate',
    title: 'The drowning of the world',
    story:
      'No wave took Atlantis. Its court chose the sea, and went down without dying. Their Tidecallers sing the water up over one island after another, and when enough are under, Atlantis will rise at the Maw, the only land left. Five wards can hold back the tide.',
    threat: 'Drowns your islands',
    howTo:
      'Tidecallers sing islands under: first they founder, then they drown, for good. Troops on an island keep them away. If Atlantis rises, land troops on it and take it before the year is out.',
    servant: 'tidecaller',
    shrine: {
      name: 'Coral spire',
      plural: 'Coral spires',
      text: 'A white spire of living coral, grown in a night. Every year each spire launches a Tidecaller. Sail onto it with no Tidecaller there to burn it, and doom falls by one. If the Drowned guard it, take their island first.',
    },
    grounds: ['haunted', 'jungle', 'beach'],
    stirs: 'The tide rises',
    omens: ['high', 'kraken', 'drowned', 'spire', 'bells', 'moon', 'whispers', 'low', 'calm'],
    dreads: [
      {
        id: 'half',
        at: DOOM_MAX / 2,
        title: 'The Sea Remembers',
        text: 'The sea is taking back the shape it had before there was land, a fathom at a time.',
        now: 'The sea widens: a new ring of water and islands rises around the edge, with two new wards. The two sound islands nearest the Maw founder, and every coral spire launches a Tidecaller.',
        ever: 'From now on, every year, the sound island nearest the Maw founders, and the Court can field one more Tidecaller.',
        narration: [
          'Halfway. The flood comes in on the morning tide, and the ebb never follows.',
          'By the dog watches there is a fathom of water over the harbour steps.',
          'Yet at the rim the sea gives back a ring of new islands, with wards on them.',
          'The Court does not mind. A new island is one more to drown.',
          'From now on the sea takes a shore every year, Tidecallers or no.',
        ],
      },
      {
        id: 'late',
        at: (DOOM_MAX * 3) / 4,
        title: 'The Shore Gives Up',
        text: 'The islanders have given up fighting the sea, and wait on the hilltops.',
        now: 'Every foundering island with no garrison of yours on it drowns, and every horror is made whole.',
        ever: LATE_EVER,
        narration: [
          'Three parts. The bells of Atlantis can be heard from every deck.',
          'On the foundering islands, nobody works the pumps any more.',
          'One after another, the islands nobody holds go down.',
          'Over the Maw the sea humps up like a whale about to breach.',
          'Hold what shores you can and muster your troops. When the city comes up, it must be taken by storm.',
        ],
      },
    ],
    waking: {
      title: 'Atlantis rises',
      text: 'The Maw heaves, and the drowned city comes up with the sea pouring off its walls. Land troops on it and take it before the year is out.',
    },
    endings: {
      banished: {
        title: 'The crown is taken',
        text: 'Your troops tear the coral crown off the Sunken Court, and Atlantis goes down for good. The tide goes out.',
      },
      awakened: {
        title: 'The sea closes over',
        text: 'Atlantis stands alone above the water, and there is no harbour left for a ship to make.',
      },
    },
  },
};

/** The despair of an Old One, by mark. */
export const dreadsOf = (foe: OldOneId): readonly Dread[] => OLD_ONES[foe].dreads;

/** The Sleeper's strength on waking: every sealed ward has wounded it. */
export const sleeperHp = (sealed: number): number => Math.max(2, HORRORS.sleeper.hp - sealed);

/** Temples and ruins, where the Choir sings. */
export const SINGING_GROUNDS: ReadonlySet<Terrain> = new Set<Terrain>(['temple', 'ruins']);

export interface Omen {
  readonly id: OmenId;
  readonly title: string;
  readonly text: string;
}

/** Every Old One's omens: one is drawn at the end of each year, and its deck is shuffled again once it runs out. */
export const OMENS: Record<OmenId, Omen> = {
  choir: { id: 'choir', title: 'The Choir Gathers', text: 'Bells under the water all night, and by morning the Choir’s boats are out.' },
  kraken: { id: 'kraken', title: 'Black Water', text: 'The Maw goes black as tar, and the krakens come up to feed.' },
  drowned: { id: 'drowned', title: 'The Drowned Walk', text: 'The drowned come up the beach in their sea-boots, and stay.' },
  shrine: { id: 'shrine', title: 'A Shrine Is Raised', text: 'A black stone stands where there was none last night, humming.' },
  dreams: { id: 'dreams', title: 'The Sleeper Dreams', text: 'The whole fleet wakes from the same dream: a sun at the bottom of the sea.' },
  moon: { id: 'moon', title: 'Red Moon', text: 'A moon as red as raw beef. The crew will not weigh anchor under it.' },
  whispers: { id: 'whispers', title: 'Whispers in the Rigging', text: 'The wind has learnt your name, and the purser finds a coin nobody put in the strongbox.' },
  bones: { id: 'bones', title: 'Tide of Bones', text: 'The flood brings in a beach of bones, and at dusk they stand up.' },
  calm: { id: 'calm', title: 'A Held Breath', text: 'A night as flat as a millpond. Nobody aboard sleeps.' },
  press: { id: 'press', title: 'The Press Gang', text: 'Boats pull out from the wrecks at midnight, looking for hands.' },
  sails: { id: 'sails', title: 'Full Sail', text: 'A wind that fills black canvas and nothing else.' },
  graves: { id: 'graves', title: 'A Graveyard Is Found', text: 'At low water a ring of masts breaks the surface, lit green from below.' },
  mutiny: { id: 'mutiny', title: 'Mutiny Below', text: 'Some of the Widow’s crew remember their wives, and go over the side.' },
  high: { id: 'high', title: 'High Water', text: 'The spring tide comes in higher than anyone has seen it, and stays.' },
  bells: { id: 'bells', title: 'The Bells of Atlantis', text: 'Bells under the sea all night, and by morning there is less shore.' },
  spire: { id: 'spire', title: 'A Spire Grows', text: 'Overnight a white spire of coral stands where there was beach.' },
  low: { id: 'low', title: 'Low Tide', text: 'For one day the sea draws back, and the islanders shore up their walls.' },
};

/** What the Deep's rules need to see. */
export interface DeepBoard {
  readonly map: GameMap;
  readonly ships: readonly Ship[];
  readonly ports: readonly Port[];
  readonly garrisons: readonly Garrison[];
  /** Islands claimed by the player: Tidecallers go for those first. */
  readonly claims?: readonly { readonly owner: number; readonly hex: Hex }[];
  /** Islands behind a breakwater, which Tidecallers leave alone; and whether the Old One has woken. */
  readonly deep?: { readonly walls?: readonly Hex[]; readonly awake?: boolean };
}

const onMap = (map: GameMap, hex: Hex) => hexDistance(hex, CENTER) <= map.radius;
/** Water a kraken can swim in: anything but an island. */
export const isWater = (map: GameMap, hex: Hex): boolean => onMap(map, hex) && !ISLANDS.has(terrainAt(map, hex) ?? 'sea');

export const horrorsOf = (board: Pick<DeepBoard, 'ships'>, kind?: HorrorKind): Ship[] =>
  board.ships.filter((s) => s.owner === DEEP && (kind === undefined || s.horror === kind));

/** A sloop with no other ship of its owner beside it: too small for hunters to bother with. */
export const isLoneSloop = (board: Pick<DeepBoard, 'ships'>, ship: Ship): boolean =>
  hullOf(ship) === 'sloop' && !board.ships.some((s) => s.owner === ship.owner && s.id !== ship.id && sameHex(s.hex, ship.hex));

/** Choir ships singing: one on each temple or ruin they hold, counted once a tile. */
export function singers(board: DeepBoard): Hex[] {
  return uniqueHexes(horrorsOf(board, 'cultist').map((s) => s.hex).filter((hex) => SINGING_GROUNDS.has(terrainAt(board.map, hex) ?? 'sea')));
}

/** Ghost ships mustering crews: one on each wreck they hold, counted once a tile. */
export function musterers(board: DeepBoard): Hex[] {
  return uniqueHexes(horrorsOf(board, 'ghost').map((s) => s.hex).filter((hex) => terrainAt(board.map, hex) === 'wreck'));
}

/** Whether a Tidecaller could call the tide on an island: no garrison of the player's there, and no breakwater. */
export const callable = (board: DeepBoard, hex: Hex): boolean => {
  const terrain = terrainAt(board.map, hex);
  if (!terrain || !ISLANDS.has(terrain) || terrain === 'atlantis') return false;
  if (board.garrisons.some((g) => g.owner !== DEEP && sameHex(g.hex, hex))) return false;
  return !(board.deep?.walls ?? []).some((w) => sameHex(w, hex));
};

/** Tidecallers calling the tide: one on each island they can call it on, counted once a tile. */
export function callers(board: DeepBoard): Hex[] {
  return uniqueHexes(horrorsOf(board, 'tidecaller').map((s) => s.hex).filter((hex) => callable(board, hex)));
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
    case 'ghost':
      return ghostIntent(board, horror);
    case 'galleon':
      return galleonIntent(board, horror);
    case 'tidecaller':
      return tidecallerIntent(board, horror);
    default:
      return null;
  }
}

/** A port of the player's with none of their ships in it. */
const unguarded = (board: DeepBoard) =>
  board.ports.filter((p) => p.owner !== DEEP && !board.ships.some((s) => s.owner === p.owner && sameHex(s.hex, p.hex)));

const playerPorts = (board: DeepBoard) => board.ports.filter((p) => p.owner !== DEEP).map((p) => p.hex);

/**
 * The first of a kind on one of its grounds stays there; the others head for the nearest ground none of the earlier
 * ones has taken, counting those headed for one as there already. Undefined when every ground is taken.
 */
function claimGround(board: DeepBoard, ship: Ship, isGround: (hex: Hex) => boolean, preferred?: (hex: Hex) => boolean): Hex | null | undefined {
  const kin = horrorsOf(board, ship.horror);
  if (isGround(ship.hex) && !kin.some((s) => s.id < ship.id && sameHex(s.hex, ship.hex))) return null;
  const taken = new Set(kin.filter((s) => s.id < ship.id).map((s) => hexKey(s.hex)));
  const open = board.map.tiles.map((t) => t.hex).filter((h) => isGround(h) && !taken.has(hexKey(h)));
  const first = preferred ? open.filter(preferred) : [];
  const goal = nearest(ship.hex, first.length > 0 ? first : open);
  if (!goal) return undefined;
  return sameHex(goal, ship.hex) ? null : stepToward(board.map, ship.hex, goal);
}

function cultistIntent(board: DeepBoard, ship: Ship): Hex | null {
  const { map } = board;
  // Burning a port comes first.
  const prey = nearest(ship.hex, unguarded(board).map((p) => p.hex).filter((h) => hexDistance(h, ship.hex) <= CULTIST_RAID_RANGE));
  if (prey) return stepToward(map, ship.hex, prey);
  const step = claimGround(board, ship, (hex) => SINGING_GROUNDS.has(terrainAt(map, hex) ?? 'sea'));
  if (step !== undefined) return step;
  // Every temple has its singer: the rest go raiding, toward the nearest of the player's ports.
  const port = nearest(ship.hex, playerPorts(board));
  return port ? stepToward(map, ship.hex, port) : null;
}

function krakenIntent(board: DeepBoard, ship: Ship): Hex | null {
  const { map } = board;
  const swim = (hex: Hex) => isWater(map, hex);
  // Ships on islands are out of reach, and lone sloops not worth the trouble.
  const prey = board.ships.filter(
    (s) => s.owner !== DEEP && swim(s.hex) && hexDistance(s.hex, ship.hex) <= KRAKEN_HUNT_RANGE && !isLoneSloop(board, s),
  );
  const target = nearest(ship.hex, prey.map((s) => s.hex));
  if (target) return sameHex(target, ship.hex) ? null : stepToward(map, ship.hex, target, swim);
  // Nothing to hunt: back toward the Maw, where it rose.
  if (hexDistance(ship.hex, CENTER) <= 1) return null;
  return stepToward(map, ship.hex, CENTER, swim);
}

/** Ghost ships hunt ships and ports close by, then make for the wrecks, then rejoin the galleon. */
function ghostIntent(board: DeepBoard, ship: Ship): Hex | null {
  const { map } = board;
  // Ships right alongside, or a port left unguarded within two tiles.
  const ships = board.ships.filter((s) => s.owner !== DEEP && !isLoneSloop(board, s) && hexDistance(s.hex, ship.hex) <= 1).map((s) => s.hex);
  const ports = unguarded(board).map((p) => p.hex).filter((h) => hexDistance(h, ship.hex) <= CULTIST_RAID_RANGE);
  const prey = nearest(ship.hex, [...ships, ...ports]);
  if (prey) return sameHex(prey, ship.hex) ? null : stepToward(map, ship.hex, prey);
  const step = claimGround(board, ship, (hex) => terrainAt(map, hex) === 'wreck');
  if (step !== undefined) return step;
  const flagship = horrorsOf(board, 'galleon')[0];
  if (!flagship || hexDistance(flagship.hex, ship.hex) <= 1) return null;
  return stepToward(map, ship.hex, flagship.hex);
}

/**
 * The galleon sails for the nearest of the player's ports, or failing that their nearest ship. Until the Last Muster
 * she will not sail into a port that ships guard: she waits offshore for them to leave.
 */
function galleonIntent(board: DeepBoard, ship: Ship): Hex | null {
  const goal = nearest(ship.hex, playerPorts(board)) ?? nearest(ship.hex, board.ships.filter((s) => s.owner !== DEEP).map((s) => s.hex));
  if (!goal || sameHex(goal, ship.hex)) return null;
  const next = stepToward(board.map, ship.hex, goal);
  const guarded = (hex: Hex) => board.ports.some((p) => p.owner !== DEEP && sameHex(p.hex, hex)) && board.ships.some((s) => s.owner !== DEEP && sameHex(s.hex, hex));
  if (next && !board.deep?.awake && guarded(next)) return null;
  return next;
}

/** Tidecallers make for islands they can drown, the player's first; with none left, they drift back to the Maw. */
function tidecallerIntent(board: DeepBoard, ship: Ship): Hex | null {
  const mine = (hex: Hex) => (board.claims ?? []).some((c) => c.owner !== DEEP && sameHex(c.hex, hex));
  const step = claimGround(board, ship, (hex) => callable(board, hex), mine);
  if (step !== undefined) return step;
  if (hexDistance(ship.hex, CENTER) <= 1) return null;
  return stepToward(board.map, ship.hex, CENTER);
}

/** The water tile nearest the Maw that has none of the player's ships on it: where krakens rise. */
export function riseHex(board: DeepBoard): Hex | null {
  const free = board.map.tiles
    .filter((t) => !ISLANDS.has(t.terrain) && !board.ships.some((s) => s.owner !== DEEP && sameHex(s.hex, t.hex)))
    .map((t) => t.hex);
  return nearest(CENTER, free) ?? null;
}
