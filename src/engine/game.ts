import { fight, HIT_ABOVE, NO_EDGE, type Battle, type Edge, type Roll, type Unit } from './battle';
import { allied, CARDS, effectOf, marketDeck, starterKinds, type Card, type CardKind } from './cards';
import {
  BOUNTY_CAP, BROKEN_WARD_DOOM, callers, courtSize, DEEP, DOOM_MAX, DROWNED_CAP, galleonDice, galleonMax, horrorCap,
  HORRORS, intentOf, musterers, musterHp, OLD_ONES, OMENS, riseHex, singers, sleeperHp, stirringsFor, WARD_YEARS,
  type DreadId, type HorrorKind, type OldOneId, type OmenId,
} from './deep';
import { CAPTAIN_COST, fleetHulls, fleetSize, HULL_IDS, HULLS, hullOf, type Fleet, type HullId } from './hulls';
import { TALES, type EventRecord } from './events';
import { FACTIONS, type FactionId, type Tokens } from './factions';
import { CENTER, hexDistance, hexKey, hexNeighbors, includesHex, sameHex, uniqueHexes, type Hex } from './hex';
import { generateMap, growMap, isIslandAt, ISLANDS, terrainAt, tileAt, worthOf, type GameMap, type Terrain, type Worth } from './map';
import { OBJECTIVE_IDS, OBJECTIVES, RISEN_WARDS, type Board, type ObjectiveId } from './objectives';
import { createRng, hashSeed, type Rng } from './rng';
import { cardCost, holdOf, knowsHull, reachOf, shipCost, statsOf, type Stats } from './stats';
import { FOOTING_NEEDED, STARTING_TECH, TECH_IDS, TECHS, type TechId } from './tech';

export type { Card } from './cards';
export { DEEP } from './deep';
export type { Fleet, HullId } from './hulls';

/**
 * A player's place in `Game.players`. Seat 0 is the human, and the only player. Pieces of the Deep are owned by `DEEP`,
 * which is never a seat.
 */
export type PlayerId = number;

export interface Ship {
  readonly id: number;
  readonly owner: PlayerId;
  readonly hex: Hex;
  /** Troops aboard, captains included. They go down with the ship. */
  readonly troops: number;
  /** How many of the troops aboard are captains. */
  readonly captains?: number;
  /** Brass plating: the first hit against the ship in each battle is shrugged off. */
  readonly plated: boolean;
  /** What kind of ship it is: a brigantine if not said. */
  readonly hull?: HullId;
  /** Set for a creature or ship of the Deep. */
  readonly horror?: HorrorKind;
  /** The hits it can still take, if it has been hurt or is tougher than one hit. */
  readonly hp?: number;
  /** A horror stunned by a card: it does not move until the year ends, and sits out the first throw of its next battle. */
  readonly stunned?: boolean;
}

/**
 * Where a player's new ships appear: everyone starts with one, Harbour Deeds found more, and the Deep can burn them.
 * A port owned by `DEEP` is a shrine of the Choir.
 */
export interface Port {
  readonly owner: PlayerId;
  readonly hex: Hex;
  /** Guns in the port, with Harbour Batteries: the hits they can still take. Absent when there are none. */
  readonly guns?: number;
}

/** A port's battery as it fights: a ship that cannot sail. Silenced, it is gone until built again. */
export const BATTERY = { cost: 3, dice: 2, hp: 3, sharpen: 1 } as const;
/** The battery's id in a battle: no ship has a negative id, and troops never fight at sea. */
export const BATTERY_ID = -1000;

/** A player's port armed with guns on a tile, if there is one. */
export const batteryAt = (game: Pick<Game, 'ports'>, hex: Hex): Port | undefined =>
  game.ports.find((p) => p.owner !== DEEP && sameHex(p.hex, hex) && (p.guns ?? 0) > 0);

/**
 * Troops ashore. They hold their island for their owner, ship or no ship. At most one garrison per island. A garrison
 * owned by `DEEP` is the Drowned.
 */
export interface Garrison {
  readonly owner: PlayerId;
  readonly hex: Hex;
  /** Troops ashore, captains included. */
  readonly count: number;
  /** How many of them are captains. */
  readonly captains?: number;
}

/**
 * An island a player has claimed by landing troops on it. It stays theirs, troops or no troops, until a foe beats their
 * garrison there or comes ashore where they have none. Once a year it can be spent, for its coins toward ships and
 * troops or for its mana toward cards; spent islands are ready again when the next year starts.
 */
export interface Claim {
  readonly owner: PlayerId;
  readonly hex: Hex;
  readonly spent: boolean;
}

/** A technology for sale, dealt from the market's pile like a card. */
export interface TechCard {
  readonly id: number;
  readonly tech: TechId;
}

/** Anything for sale in the market: a card, or a technology. */
export type Ware = Card | TechCard;

export const isTech = (ware: Ware): ware is TechCard => 'tech' in ware;

/** Troops a sailing ship takes along, captains among them. */
export interface Load {
  readonly shipId: number;
  /** Troops aboard once it sails, captains included. */
  readonly troops: number;
  readonly captains?: number;
}

/** What an island is spent for. */
export type Currency = 'coin' | 'mana';

/**
 * A way to pay: islands to spend, and the purse of the same currency for the rest. Coins pay only for ships and troops,
 * and mana only for cards and technologies.
 */
export interface Payment {
  readonly exhaust: readonly Hex[];
  /** Taken from the purse of the currency being paid in. */
  readonly purse: number;
}

/** Changes to next year's action tokens and hand, left by events. */
export interface Omens {
  readonly tokens: number;
  readonly draw: number;
}

export interface Player {
  readonly id: PlayerId;
  readonly controller: 'human' | 'ai';
  readonly faction: FactionId;
  readonly tokens: Tokens;
  readonly coins: number;
  /** Mana kept from cards, spent in the market with the mana of islands. */
  readonly mana: number;
  /** Technologies known: bought in the market, and the faction's own from the start. */
  readonly techs: readonly TechId[];
  /** Out until the next year. */
  readonly passed: boolean;
  /** Out of the game: no port and no ship left. */
  readonly out: boolean;
  readonly hand: readonly Card[];
  /** The draw pile, top first. */
  readonly deck: readonly Card[];
  /** Pledged, bought and unplayed cards, until the draw pile runs out and they are shuffled back in. */
  readonly discard: readonly Card[];
  /** Cards played this year. They go to the discard pile when the year ends, so a card is never drawn twice a year. */
  readonly played: readonly Card[];
  readonly omens: Omens;
  /** Objectives this player has accomplished. Each is worth one victory point. */
  readonly scored: readonly ObjectiveId[];
}

/** Rivals have met and each side is choosing a battle card. The dice wait until all have chosen. */
export interface Standoff {
  readonly hex: Hex;
  /** Everyone in the fight, the one whose turn it is first. */
  readonly sides: readonly PlayerId[];
  /** The card each side has pledged, by player id: null for none. A missing entry means still choosing. */
  readonly pledges: Readonly<Record<PlayerId, number | null>>;
  /**
   * What comes after the fight: the end of the player's turn, more of it when a card brought the ship, or the rest of
   * the Deep's stirring when a horror started it.
   */
  readonly then: 'end' | 'on' | 'deep';
  /** Set for a landing on an island held by a rival garrison: who lands, and how many troops, captains among them. */
  readonly landing: { readonly owner: PlayerId; readonly count: number; readonly captains?: number } | null;
}

/** One reason doom rose or fell at the end of a year. */
export interface DoomCause {
  readonly label: string;
  readonly amount: number;
}

/** The Sleeper's turn at the end of a year. */
export interface Mythos {
  readonly doomBefore: number;
  readonly doom: number;
  readonly causes: readonly DoomCause[];
  readonly omen: OmenId;
  /** What the omen did, in a sentence. */
  readonly outcome: string;
  /** Choir ships the shrines launched. */
  readonly launched: number;
  /** Where the servants the shrines launched came out. */
  readonly launchedAt: readonly Hex[];
  /** The servants that finished a rite and raised doom, as they stood before they were used up. */
  readonly rites: readonly Ship[];
  /** The tiles the omen changed, for the screen to show. */
  readonly omenAt: readonly Hex[];
  /** True in the year the Sleeper wakes. */
  readonly awoke: boolean;
  /** Despair that doom brought this year, as it reached marks on the track, and what each did. */
  readonly dreads: readonly { readonly id: DreadId; readonly outcome: string }[];
  /** Islands that foundered or drowned this year, and other doings of the Old One, in sentences. */
  readonly floods?: readonly string[];
  /** What earlier despair did this year, in sentences. */
  readonly tolls: readonly string[];
}

/** What happened when a year ended, for the screen to tell. */
export interface YearEnd {
  readonly year: number;
  /** Wards sealed this year. */
  readonly sealed: readonly ObjectiveId[];
  /** Wards that ran out of time this year. */
  readonly broken: readonly ObjectiveId[];
  /** The ward turned over for the new year, if any were left. */
  readonly revealed: ObjectiveId | null;
  /** What the sea had in store for the player, if the game goes on. */
  readonly event: EventRecord | null;
  /** Coins left over at the year's end, traded for mana: two coins for one. */
  readonly exchange: { readonly coins: number; readonly mana: number } | null;
  /** The Sleeper's turn, if the game goes on. */
  readonly mythos: Mythos | null;
}

export interface Result {
  /** The player, or null when the Deep won. */
  readonly winner: PlayerId | null;
  /**
   * How it ended: five wards sealed, the woken Sleeper sunk, the Last Dusk run out with it still on the Maw, or the
   * player's last port and ship gone.
   */
  readonly by: 'wards' | 'banished' | 'awakened' | 'sinking';
}

/** A horror's move in a stirring, for the screen to tell. */
export interface Deed {
  readonly id: number;
  readonly kind: HorrorKind;
  readonly from: Hex;
  readonly to: Hex;
}

/** The Deep's side of the game. */
export interface DeepState {
  /** The Great Old One behind it all. */
  readonly foe: OldOneId;
  /** How near the Sleeper is to waking: it wakes at DOOM_MAX. */
  readonly doom: number;
  /** Times the Deep still stirs this year. */
  readonly stirrings: number;
  /** Horrors yet to act in this stirring, in order. While any are left, the Deep is the one to act. */
  readonly queue: readonly number[];
  /** The omen deck, next first. */
  readonly omens: readonly OmenId[];
  /** True once the Sleeper has woken: the year that follows is the last. */
  readonly awake: boolean;
  /** How many marks of the doom track have brought their despair: see `DREADS`. They never go away. */
  readonly dread: number;
  /** The moves of the Deep's last action. */
  readonly deeds: readonly Deed[];
  /** Times the Widow's Wake has been sunk: each left her two hulls weaker for good. */
  readonly sunk: number;
  /** Moves the Widow's Wake has left this year. */
  readonly moves: number;
  /** Islands foundering: the next calling of the tide drowns them. */
  readonly foundering: readonly Hex[];
  /** Islands behind a breakwater, which never founder. */
  readonly walls: readonly Hex[];
}

/**
 * The whole game as plain data. Only applyAction makes a new one.
 * A year is played in two phases: 'sail', when players take turns at sea, then 'market', when they take turns buying
 * cards and technologies.
 */
export interface Game {
  readonly map: GameMap;
  /** The year being played, or about to be played once the market closes. */
  readonly year: number;
  readonly phase: 'sail' | 'market';
  /** Turns taken since the start, by anyone. */
  readonly turn: number;
  /** Whose turn it is, at sea or in the market. */
  readonly active: PlayerId;
  readonly players: readonly Player[];
  readonly ports: readonly Port[];
  readonly ships: readonly Ship[];
  readonly garrisons: readonly Garrison[];
  /** Islands claimed by players. The Deep claims none: the Drowned simply stand on theirs. */
  readonly claims: readonly Claim[];
  readonly nextShipId: number;
  readonly nextCardId: number;
  /** The cards and technologies for sale, face up. */
  readonly market: readonly Ware[];
  /**
   * The market's face-down pile, next first. A technology the player could not buy is passed over when cards are
   * turned, and stays where it is until they could.
   */
  readonly supply: readonly Ware[];
  /** Players still buying this market. */
  readonly shopping: readonly PlayerId[];
  /** Wards face up, in the order they were turned. Sealed and broken ones stay, to be shown as such. */
  readonly revealed: readonly ObjectiveId[];
  /** Wards still face down, next first. */
  readonly hidden: readonly ObjectiveId[];
  /** The last year in which each face-up ward can be sealed. */
  readonly deadlines: Readonly<Partial<Record<ObjectiveId, number>>>;
  /** Face-up wards that ran out of time. */
  readonly broken: readonly ObjectiveId[];
  readonly deep: DeepState;
  /** Set while sides choose battle cards; the turn is not over until the dice are thrown. */
  readonly standoff: Standoff | null;
  /** The fight the last action caused, if any. */
  readonly battle: Battle | null;
  /** Set by the action that ended a year. */
  readonly yearEnd: YearEnd | null;
  readonly result: Result | null;
}

/*
 * Troops go ashore by themselves when their ships come to an island, and fight the Drowned if they hold it. Ships that
 * sail from an island can take the player's troops there along (`carry`), as many as there is room for aboard. Or the
 * troops can be shared out exactly (`load`): the garrison where the ships start and the troops already aboard them
 * go aboard whichever sailing ship the player says, and those put on none stay ashore.
 */
export type Action =
  /** Any number of ships sail to one tile in reach, for one action token. */
  | { readonly type: 'move'; readonly shipIds: readonly number[]; readonly to: Hex; readonly carry?: boolean; readonly load?: readonly Load[] }
  /**
   * New ships and troops in one of the player's ports, for one action token. Troops go aboard the ships there, new ones
   * included. Paid for by spending islands for their coins (`exhaust`), and coins from the purse for the rest.
   */
  | {
      readonly type: 'build';
      readonly at: Hex;
      /** New ships, by hull. */
      readonly ships: Fleet;
      readonly troops: number;
      /** Captains recruited, who go aboard like troops. */
      readonly captains?: number;
      readonly exhaust: readonly Hex[];
      /** A battery of guns for the port, with Harbour Batteries. */
      readonly guns?: boolean;
    }
  /** With Bomb Ketches, for one action token: the player's ships on and next to an island of the Drowned fire on them. */
  | { readonly type: 'bombard'; readonly at: Hex }
  /**
   * Plays a 'turn' card, on a tile if it needs one, moving a ship if it sails one, and picking a card if it takes or
   * burns one. Free: the turn goes on.
   */
  | {
      readonly type: 'card';
      readonly cardId: number;
      readonly at?: Hex;
      readonly shipId?: number;
      readonly pickId?: number;
      readonly carry?: boolean;
      readonly load?: readonly Load[];
    }
  /** A battle card, or none, for the battle about to be fought. */
  | { readonly type: 'pledge'; readonly cardId: number | null }
  /** Sits out the rest of the year. */
  | { readonly type: 'pass' }
  /** Buys a card from the market into the discard pile, spending islands for their mana and the mana purse for the rest. */
  | { readonly type: 'buy'; readonly cardId: number; readonly exhaust: readonly Hex[] }
  /**
   * Buys a technology face up in the market, paid like a card. It is known from then on, and never goes into the deck.
   */
  | { readonly type: 'learn'; readonly techId: TechId; readonly exhaust: readonly Hex[] }
  /** Stops buying for this year. */
  | { readonly type: 'done' }
  /** The Deep stirs: every horror still to act this stirring moves, until one runs into a fight. */
  | { readonly type: 'deep' };

/** A ship and a tile it could sail to. */
export interface Route {
  readonly shipId: number;
  readonly to: Hex;
}

/** Wards to seal to win. */
export const WIN_POINTS = 5;
export const START_COINS = 1;
export const START_TROOPS = 2;
export const MARKET_SIZE = 5;
/** Wards face up when the game starts: then one more each year. */
export const OPENING_WARDS = 2;
/**
 * Doom when the game starts: the Old One's servants have been at work before the first captain sails. The Armada, which
 * starts with its galleon and hunts ports, needs no head start.
 */
export const OPENING_DOOM: Record<OldOneId, number> = { ommoth: 2, armada: 0, atlantis: 2 };
/** The Drowned standing on the island nearest the Maw when the game starts. */
const OPENING_DROWNED = 3;
/** Coins traded for each mana, for those left over at the end of a year. */
export const COINS_PER_MANA = 2;
/** How often an event at year's end is a blessing rather than a curse. */
const BLESSING_ODDS = 0.5;

/** A new game: the human, sailing for `faction`, against the Deep and the Great Old One `foe`. */
export function newGame(seed: number, faction: FactionId = 'lantern', foe: OldOneId = 'ommoth'): Game {
  const map = generateMap(seed);
  const home = homeHex(map);
  const rng = createRng(hashSeed(seed, 0xdec));
  let nextCardId = 1;
  const cards = rng.shuffle(starterKinds(faction)).map((kind) => ({ id: nextCardId++, kind }));
  const techs = [STARTING_TECH[faction]];
  const base = statsOf({ faction, techs });
  const human: Player = {
    id: 0,
    controller: 'human',
    faction,
    tokens: { action: base.action, fleet: base.fleet },
    coins: START_COINS,
    mana: 0,
    techs,
    passed: false,
    out: false,
    hand: cards.slice(0, base.hand),
    deck: cards.slice(base.hand),
    discard: [],
    played: [],
    omens: { tokens: 0, draw: 0 },
    scored: [],
  };
  const players = [human];
  // The first ship sails with a landing party, so the first island can be claimed in the first year.
  const ships: Ship[] = [{ id: 1, owner: 0, hex: home, troops: START_TROOPS, plated: false, hull: 'brigantine' }];
  const ports: Port[] = [{ owner: 0, hex: home }];
  const setup = deepSetup(map, home, foe, ships, ports);

  // Every technology the player does not start with is shuffled into the market's pile with the cards.
  const deck = marketDeck(rng, nextCardId, foe);
  const lessons = TECH_IDS.filter((id) => !techs.includes(id)).map((tech, i) => ({ id: nextCardId + deck.length + i, tech }));
  const supply: Ware[] = rng.shuffle<Ware>([...deck, ...lessons]);
  // The first wards should take some doing: the player does not start out meeting the first.
  const order = rng.shuffle(wardsAgainst(foe));
  const board: Board = { map, ships: setup.ships, ports: setup.ports, garrisons: setup.garrisons, players, claims: [] };
  const first = Math.max(0, order.findIndex((id) => !OBJECTIVES[id].isMet(board, 0)));
  const objectives = [order[first]!, ...order.filter((_, i) => i !== first)];
  return fillMarket({
    map,
    year: 1,
    phase: 'sail',
    turn: 0,
    active: 0,
    players,
    ports: setup.ports,
    ships: setup.ships,
    garrisons: setup.garrisons,
    claims: [],
    nextShipId: Math.max(...setup.ships.map((s) => s.id)) + 1,
    nextCardId: nextCardId + supply.length,
    market: [],
    supply,
    shopping: [],
    revealed: objectives.slice(0, OPENING_WARDS),
    hidden: objectives.slice(OPENING_WARDS),
    deadlines: Object.fromEntries(objectives.slice(0, OPENING_WARDS).map((id) => [id, WARD_YEARS])),
    broken: [],
    deep: {
      foe,
      doom: OPENING_DOOM[foe],
      stirrings: stirringsFor(OPENING_DOOM[foe]),
      queue: [],
      omens: createRng(hashSeed(seed, 0x0e1)).shuffle(OLD_ONES[foe].omens),
      awake: false,
      dread: 0,
      deeds: [],
      sunk: 0,
      moves: 1,
      foundering: setup.foundering,
      walls: [],
    },
    standoff: null,
    battle: null,
    yearEnd: null,
    result: null,
  });
}

/** The wards that can bind an Old One. Silencing the Choir only means something against Ommoth. */
export const wardsAgainst = (foe: OldOneId): ObjectiveId[] => OBJECTIVE_IDS.filter((id) => foe === 'ommoth' || id !== 'silence');

/**
 * What the Deep opens with. Every Old One has a shrine and one servant on the far side of the sea, and the Drowned on an
 * island by the Maw. The Armada's galleon waits on the Maw; against Atlantis, one island by the Maw is foundering.
 */
function deepSetup(map: GameMap, home: Hex, foe: OldOneId, ships: Ship[], ports: Port[]) {
  const info = OLD_ONES[foe];
  const far = (hex: Hex) => hexDistance(hex, home) * 10 - hexDistance(hex, CENTER);
  const islands = map.tiles.filter((t) => ISLANDS.has(t.terrain));
  // Graveyards want a wreck before shallows or kelp; the other shrines take any of their grounds alike.
  const ground =
    foe === 'armada'
      ? info.grounds.map((g) => map.tiles.filter((t) => t.terrain === g)).find((pool) => pool.length > 0)
      : islands.filter((t) => info.grounds.includes(t.terrain));
  const pool = ground?.length ? ground : (foe === 'armada' ? map.tiles.filter((t) => !ISLANDS.has(t.terrain) && !sameHex(t.hex, home)) : islands);
  const shrine = [...pool].sort((a, b) => far(b.hex) - far(a.hex))[0]!.hex;
  const byMaw = islands
    .filter((t) => !sameHex(t.hex, shrine) && hexDistance(t.hex, home) >= 2)
    .sort((a, b) => hexDistance(a.hex, CENTER) - hexDistance(b.hex, CENTER) || hexDistance(b.hex, home) - hexDistance(a.hex, home));
  const nearMaw = byMaw[0];
  // Two servants guard the shrine from the start; the Armada, which has its galleon besides, sends only one.
  const all = [...ships, horror(2, info.servant, shrine), ...(foe === 'armada' ? [] : [horror(3, info.servant, shrine)])];
  if (foe === 'armada') {
    const water = map.tiles.filter((t) => !ISLANDS.has(t.terrain) && !sameHex(t.hex, home) && !sameHex(t.hex, shrine));
    const berth = [...water].sort((a, b) => hexDistance(a.hex, CENTER) - hexDistance(b.hex, CENTER))[0]!.hex;
    all.push(horror(4, 'galleon', berth, galleonMax(OPENING_DOOM.armada, 0)));
  }
  return {
    ships: all,
    ports: [...ports, { owner: DEEP, hex: shrine }],
    garrisons: nearMaw ? [{ owner: DEEP, hex: nearMaw.hex, count: OPENING_DROWNED }] : [],
    foundering: foe === 'atlantis' && byMaw[1] ? [byMaw[1].hex] : [],
  };
}

/** A new horror at full strength. */
function horror(id: number, kind: HorrorKind, hex: Hex, hp = HORRORS[kind].hp): Ship {
  return { id, owner: DEEP, hex, troops: 0, plated: false, horror: kind, hp };
}

/** Puts a new horror on the board, with the next ship id. */
const spawn = (game: Game, kind: HorrorKind, hex: Hex, hp?: number): Game => ({
  ...game,
  ships: [...game.ships, horror(game.nextShipId, kind, hex, hp)],
  nextShipId: game.nextShipId + 1,
});

/** The galleon's dice: more guns as doom rises. */
const flagshipDice = (game: Pick<Game, 'deep'>): number => galleonDice(game.deep.awake ? DOOM_MAX : game.deep.doom);

/** Where the player starts: the southernmost open sea on the rim, or anywhere at sea if the rim has none. */
function homeHex(map: GameMap): Hex {
  const south = ({ q, r }: Hex) => r + q / 2;
  let sea = map.tiles.filter((t) => t.terrain === 'sea' && hexDistance(t.hex, CENTER) === map.radius).map((t) => t.hex);
  if (sea.length === 0) sea = map.tiles.filter((t) => t.terrain === 'sea').map((t) => t.hex);
  return sea.sort((a, b) => south(b) - south(a))[0]!;
}

export const victoryPoints = (player: Player): number => player.scored.length;

/** What a player's faction and technologies add up to. */
export const stats = (player: Player): Stats => statsOf(player);

export const portsOf = (game: Game, player: PlayerId): Hex[] =>
  game.ports.filter((p) => p.owner === player).map((p) => p.hex);

export const garrisonAt = (board: Pick<Board, 'garrisons'>, hex: Hex): Garrison | undefined =>
  board.garrisons.find((g) => sameHex(g.hex, hex));

export const claimAt = (board: Pick<Board, 'claims'>, hex: Hex): Claim | undefined =>
  board.claims.find((c) => sameHex(c.hex, hex));

/** Who holds an island: the player who claimed it, or the Deep where the Drowned stand. Null if nobody does. */
export function holderOf(board: Pick<Board, 'claims' | 'garrisons'>, hex: Hex): PlayerId | null {
  return claimAt(board, hex)?.owner ?? garrisonAt(board, hex)?.owner ?? null;
}

/** Islands `player` has claimed. */
export const islandsHeld = (board: Pick<Board, 'claims'>, player: PlayerId): Hex[] =>
  board.claims.filter((c) => c.owner === player).map((c) => c.hex);

/** Islands `player` has claimed and not yet spent this year. */
export const readyIslands = (board: Pick<Board, 'claims'>, player: PlayerId): Hex[] =>
  board.claims.filter((c) => c.owner === player && !c.spent).map((c) => c.hex);

/** What an island is worth to `player`, with their technologies. */
export function islandWorth(game: Pick<Game, 'map' | 'players'>, player: PlayerId, hex: Hex): Worth {
  const tile = tileAt(game.map, hex);
  const base = tile ? worthOf(tile) : { coin: 0, mana: 0 };
  const s = stats(game.players[player]!);
  return { coin: base.coin + s.coinBonus, mana: base.mana + s.manaBonus };
}

/** The purse that pays in `currency`: coins for coins, and mana kept from cards for mana. */
const purseOf = (player: Player, currency: Currency): number => (currency === 'coin' ? player.coins : player.mana);

/** Coins or mana `player` could still spend this year: the purse of that currency and their ready islands. */
export function funds(game: Game, player: PlayerId, currency: Currency): number {
  const islands = readyIslands(game, player).reduce((n, hex) => n + islandWorth(game, player, hex)[currency], 0);
  return purseOf(game.players[player]!, currency) + islands;
}

/**
 * Why spending `exhaust` and the purse cannot pay `cost`, or null if it can. Every island spent must be ready, the
 * player's, worth something, and needed: no island may be spent where the others already cover the cost.
 */
export function paymentProblem(game: Game, player: PlayerId, exhaust: readonly Hex[], cost: number, currency: Currency): string | null {
  const ready = readyIslands(game, player);
  if (new Set(exhaust.map(hexKey)).size !== exhaust.length) return 'An island can only be spent once.';
  if (!exhaust.every((h) => includesHex(ready, h))) return 'Only your own islands, not yet spent this year, can pay.';
  const values = exhaust.map((h) => islandWorth(game, player, h)[currency]);
  if (values.some((v) => v <= 0)) return `That island is worth no ${currency}.`;
  const sum = values.reduce((n, v) => n + v, 0);
  if (values.length > 0 && sum - Math.min(...values) >= cost) return 'One of those islands is not needed.';
  const owed = Math.max(0, cost - sum);
  const purse = purseOf(game.players[player]!, currency);
  if (owed > purse) {
    return currency === 'coin'
      ? `That leaves ${owed} ${owed === 1 ? 'coin' : 'coins'} to pay, and you have ${purse}.`
      : `That leaves ${owed} mana to pay, and you have ${purse} mana kept.`;
  }
  return null;
}

/**
 * The best way for `player` to pay `cost`, or null if they cannot: islands before the purse, since islands come back
 * each year and coins do not; then as little wasted as can be, and the fewest islands of the other kind given up.
 */
export function payment(game: Game, player: PlayerId, cost: number, currency: Currency): Payment | null {
  const other: Currency = currency === 'coin' ? 'mana' : 'coin';
  const islands = readyIslands(game, player)
    .map((hex) => ({ hex, worth: islandWorth(game, player, hex) }))
    .filter((i) => i.worth[currency] > 0)
    .sort((a, b) => b.worth[currency] - a.worth[currency] || a.worth[other] - b.worth[other])
    .slice(0, 12);
  const purse = purseOf(game.players[player]!, currency);
  let best: { exhaust: Hex[]; purse: number; score: number[] } | null = null;
  for (let mask = 0; mask < 1 << islands.length; mask++) {
    const picked = islands.filter((_, i) => mask & (1 << i));
    const values = picked.map((i) => i.worth[currency]);
    const sum = values.reduce((n, v) => n + v, 0);
    if (picked.length > 0 && sum - Math.min(...values) >= cost) continue;
    const owed = Math.max(0, cost - sum);
    if (owed > purse) continue;
    const score = [owed, Math.max(0, sum - cost), picked.reduce((n, i) => n + i.worth[other], 0), picked.length];
    if (!best || lessThan(score, best.score)) best = { exhaust: picked.map((i) => i.hex), purse: owed, score };
  }
  return best && { exhaust: best.exhaust, purse: best.purse };
}

/** Compares two lists of numbers, the first difference deciding. */
function lessThan(a: readonly number[], b: readonly number[]): boolean {
  const i = a.findIndex((v, j) => v !== b[j]);
  return i >= 0 && a[i]! < b[i]!;
}

/**
 * What new ships, troops, captains and a battery cost a player. Letters of Credit take a coin off the whole build, never
 * below nothing.
 */
export function buildCost(player: Player, ships: Fleet, troops: number, captains = 0, guns = false): number {
  const s = stats(player);
  const hulls = HULL_IDS.reduce((n, id) => n + (ships[id] ?? 0) * shipCost(s, id), 0);
  const cost = hulls + Math.ceil(troops / s.recruit) + captains * CAPTAIN_COST + (guns ? BATTERY.cost : 0);
  return Math.max(0, cost - s.credit);
}

/** How many troops a ship of a player's can carry. */
export const holdOfShip = (game: Pick<Game, 'players'>, ship: Ship): number =>
  ship.owner === DEEP ? 0 : holdOf(stats(game.players[ship.owner]!), hullOf(ship));

/** How many troops could go aboard at a port, with `ships` new ships built there. */
export function troopRoom(game: Game, at: Hex, ships: Fleet, player: PlayerId = game.active): number {
  const s = stats(game.players[player]!);
  const aboard = shipsAt(game, at, player).reduce((n, ship) => n + holdOfShip(game, ship) - ship.troops, 0);
  return aboard + fleetHulls(ships).reduce((n, id) => n + holdOf(s, id), 0);
}

/** Captains a player has alive: aboard their ships and ashore. */
export function captainsOf(game: Pick<Game, 'ships' | 'garrisons'>, player: PlayerId): number {
  const afloat = game.ships.filter((s) => s.owner === player).reduce((n, s) => n + (s.captains ?? 0), 0);
  return afloat + game.garrisons.filter((g) => g.owner === player).reduce((n, g) => n + (g.captains ?? 0), 0);
}

/** How many more captains a player may recruit now. */
export const captainsLeft = (game: Game, player: PlayerId): number =>
  Math.max(0, stats(game.players[player]!).captains - captainsOf(game, player));

/**
 * Why the active player cannot build these ships, troops and captains at `at` now, leaving payment aside; or null.
 */
export function buildProblem(game: Game, at: Hex, ships: Fleet, troops: number, captains = 0, guns = false): string | null {
  const player = canSpend(game);
  if (!player) return 'You cannot build now.';
  if (!includesHex(portsOf(game, player.id), at)) return 'You can only build in a port of your own.';
  const counts = [...HULL_IDS.map((id) => ships[id] ?? 0), troops, captains];
  if (!counts.every((n) => Number.isInteger(n) && n >= 0)) return 'Build at least one ship or troop.';
  if (guns && !stats(player).batteries) return `Guns need ${TECHS.batteries.name}, from the market, first.`;
  if (guns && batteryAt(game, at)) return 'This port already has its guns.';
  if (!guns && counts.every((n) => n === 0)) return 'Build at least one ship or troop.';
  if (Object.keys(ships).some((id) => !HULL_IDS.includes(id as HullId))) return 'There is no such ship.';
  const locked = HULL_IDS.find((id) => (ships[id] ?? 0) > 0 && !knowsHull(player, id));
  if (locked) return `${HULLS[locked].plural} need ${TECHS[HULLS[locked].needs!].name}, from the market, first.`;
  if (fleetSize(ships) > roomAt(game, at)) return `Only ${player.tokens.fleet} ships fit on one tile.`;
  if (captains > captainsLeft(game, player.id)) {
    const most = stats(player).captains;
    return most === 1 ? 'You already have a captain.' : `You can have only ${most} captains at once.`;
  }
  if (troops + captains > troopRoom(game, at, ships)) return 'There is no room aboard for that many troops.';
  return null;
}

/** Horrors on or next to a tile where `player` has a ship: a bounty pays for each, up to BOUNTY_CAP. */
export function horrorsNear(game: Game, player: PlayerId, kind?: HorrorKind): Ship[] {
  const mine = game.ships.filter((s) => s.owner === player).map((s) => s.hex);
  return game.ships.filter(
    (s) => s.owner === DEEP && (kind === undefined || s.horror === kind) && mine.some((h) => hexDistance(h, s.hex) <= 1),
  );
}

/**
 * Who the game is waiting for: a side still choosing a battle card, the Deep while it stirs, or else the player whose
 * turn it is.
 */
export function toAct(game: Game): PlayerId {
  const { standoff } = game;
  if (standoff) return standoff.sides.find((id) => !(id in standoff.pledges)) ?? game.active;
  if (game.deep.queue.length > 0) return DEEP;
  return game.active;
}

/** How many more ships a player (by default the active one) may bring to a tile. */
export function roomAt(game: Game, hex: Hex, player: PlayerId = game.active): number {
  const here = game.ships.filter((s) => s.owner === player && sameHex(s.hex, hex)).length;
  return game.players[player]!.tokens.fleet - here;
}

const atSea = (game: Game): boolean => !game.result && !game.standoff && game.phase === 'sail' && game.deep.queue.length === 0;
const hasToken = (player: Player): boolean => !player.passed && !player.out && player.tokens.action > 0;
/** Whether the active player could spend a token now. */
const canSpend = (game: Game): Player | null => {
  const player = game.players[game.active]!;
  return atSea(game) && hasToken(player) ? player : null;
};
const shipsAt = (game: Game, hex: Hex, owner?: PlayerId) =>
  game.ships.filter((s) => sameHex(s.hex, hex) && (owner === undefined || s.owner === owner));

/** Where each of the active player's ships can sail. */
export function routes(game: Game): Route[] {
  const player = canSpend(game);
  if (!player) return [];
  const s = stats(player);
  const open = game.map.tiles.map((t) => t.hex).filter((hex) => roomAt(game, hex) > 0);
  return game.ships
    .filter((ship) => ship.owner === game.active)
    .flatMap((ship) => {
      const far = reachOf(s, hullOf(ship));
      return open.filter((to) => {
        const d = hexDistance(ship.hex, to);
        return d >= 1 && d <= far;
      }).map((to) => ({ shipId: ship.id, to }));
    });
}

/** Whether the active player could build and pay for these ships, troops and captains at `at` now. */
export const canBuild = (game: Game, at: Hex, ships: Fleet, troops: number, captains = 0, guns = false): boolean =>
  buildProblem(game, at, ships, troops, captains, guns) === null &&
  payment(game, game.active, buildCost(game.players[game.active]!, ships, troops, captains, guns), 'coin') !== null;

/** Ports where the active player could build something now: a ship, or a troop aboard a ship already there. */
export function buildSites(game: Game): Hex[] {
  const player = canSpend(game);
  if (!player) return [];
  return portsOf(game, player.id).filter(
    (hex) => HULL_IDS.some((id) => canBuild(game, hex, { [id]: 1 }, 0)) || canBuild(game, hex, {}, 1) || canBuild(game, hex, {}, 0, 0, true),
  );
}

/** How many more troops a ship could take aboard. */
export const roomAboard = (game: Pick<Game, 'players'>, ship: Ship): number => holdOfShip(game, ship) - ship.troops;

/**
 * How many of their troops ashore the active player's ships could take along if they sailed now: the garrisons on the
 * islands they leave, as far as there is room aboard them.
 */
export function carriable(game: Game, shipIds: readonly number[]): number {
  const me = game.active;
  const leaving = game.ships.filter((s) => s.owner === me && shipIds.includes(s.id));
  return uniqueHexes(leaving.map((s) => s.hex)).reduce((n, hex) => {
    const garrison = garrisonAt(game, hex);
    if (garrison?.owner !== me) return n;
    const room = leaving.filter((s) => sameHex(s.hex, hex)).reduce((r, s) => r + roomAboard(game, s), 0);
    return n + Math.min(room, garrison.count);
  }, 0);
}

/** What a bounty card pays now. */
function bountyOf(game: Game, player: PlayerId, effect: { readonly bounty?: number; readonly raid?: number }): number {
  const bounty = (effect.bounty ?? 0) * Math.min(BOUNTY_CAP, horrorsNear(game, player).length);
  return bounty + (effect.raid ?? 0) * horrorsNear(game, player, OLD_ONES[game.deep.foe].servant).length;
}

/** Whether a tile is on or next to one of `player`'s ships. */
const nearFleet = (game: Game, player: PlayerId, hex: Hex): boolean =>
  game.ships.some((s) => s.owner === player && hexDistance(s.hex, hex) <= 1);

/** Tiles a strike card can hit: horrors or the Drowned, on or next to one of `player`'s ships. */
export function strikeSites(game: Game, player: PlayerId): Hex[] {
  const foes = [...game.ships.filter((s) => s.owner === DEEP).map((s) => s.hex), ...game.garrisons.filter((g) => g.owner === DEEP).map((g) => g.hex)];
  return uniqueHexes(foes.filter((hex) => nearFleet(game, player, hex)));
}

/** Islands a player's ketches can bombard now, for a token: held by the Drowned, on or next to one of their ships. */
export function bombardSites(game: Game, player: PlayerId): Hex[] {
  const p = game.players[player]!;
  if (!atSea(game) || !hasToken(p) || !stats(p).bombard) return [];
  return game.garrisons.filter((g) => g.owner === DEEP && nearFleet(game, player, g.hex)).map((g) => g.hex);
}

/**
 * Every ship of the active player's on or next to an island of the Drowned throws its dice at them, once, and they
 * cannot answer. Recorded as a battle, so it can be replayed. The last of the Sunken Court struck down takes Atlantis,
 * as with a strike; ships on an island cleared of the Drowned burn its shrine.
 */
function bombard(game: Game, at: Hex): Game {
  const me = game.active;
  const s = stats(game.players[me]!);
  const garrison = garrisonAt(game, at)!;
  const ships = game.ships.filter((ship) => ship.owner === me && hexDistance(ship.hex, at) <= 1).map((ship) => asUnit(game, ship));
  const troops = Array.from({ length: garrison.count }, (_, i) => troopUnit(-1 - i, DEEP, at, i < (garrison.captains ?? 0)));
  const plating = new Set(troops.filter((t) => t.plated && !s.pierce).map((t) => t.id));
  const rng = rngFor(game, 0xb0b);
  const sunk: number[] = [];
  const rolls = ships.flatMap((ship) =>
    Array.from({ length: ship.dice ?? 1 }, (): Roll => {
      const value = rng.int(1, 10);
      const hit = value > HIT_ABOVE - s.seaSharpen - (ship.sharpen ?? 0);
      const standing = troops.filter((t) => !sunk.includes(t.id));
      if (!hit || standing.length === 0) return { shipId: ship.id, owner: me, value, hit, blocked: false };
      const victim = standing[rng.int(0, standing.length - 1)]!;
      if (plating.delete(victim.id)) return { shipId: ship.id, owner: me, value, hit, blocked: true, target: victim.id };
      sunk.push(victim.id);
      return { shipId: ship.id, owner: me, value, hit, blocked: false, target: victim.id };
    }),
  );
  const battle: Battle = { kind: 'bombard', hex: at, combatants: [...ships, ...troops], throws: [{ rolls, sunk }], cards: {}, hurt: {} };
  const left = troops.filter((t) => !sunk.includes(t.id));
  let next: Game = setGarrison({ ...game, battle }, at, DEEP, left.length, left.filter((t) => t.captain).length);
  if (left.length === 0) {
    if (next.deep.awake && terrainAt(next.map, at) === 'atlantis') return { ...next, result: { winner: me, by: 'banished' } };
    next = raze(next, at);
  }
  return endTurn(next);
}

/**
 * Hits on the Deep at a tile, outside any battle: each falls on the weakest horror there, then on the Drowned. Sunk
 * horrors pay their bounty to `player`, and sinking the woken Sleeper wins the game.
 */
function strike(game: Game, player: PlayerId, hex: Hex, hits: number): Game {
  const life = new Map(
    game.ships.filter((s) => s.owner === DEEP && sameHex(s.hex, hex)).map((s) => [s.id, s.hp ?? HORRORS[s.horror ?? 'cultist'].hp]),
  );
  let left = hits;
  while (left > 0 && [...life.values()].some((hp) => hp > 0)) {
    const [id, hp] = [...life].filter(([, hp]) => hp > 0).sort((a, b) => a[1] - b[1])[0]!;
    life.set(id, hp - 1);
    left--;
  }
  const sunk = game.ships.filter((s) => life.get(s.id) === 0);
  let next: Game = {
    ...game,
    ships: game.ships.filter((s) => life.get(s.id) !== 0).map((s) => (life.has(s.id) ? { ...s, hp: life.get(s.id) } : s)),
  };
  const drowned = garrisonAt(next, hex);
  if (left > 0 && drowned?.owner === DEEP) {
    next = setGarrison(next, hex, DEEP, drowned.count - left);
    // The last of the Sunken Court struck down: Atlantis is taken.
    if (next.deep.awake && terrainAt(next.map, hex) === 'atlantis' && !garrisonAt(next, hex)) {
      return { ...horrorsSunk(next, sunk, player), result: { winner: player, by: 'banished' } };
    }
  }
  return horrorsSunk(next, sunk, player);
}

/**
 * Horrors sunk, in battle or by a strike: each pays its bounty to `player`. Sinking the woken Sleeper wins. The
 * Widow's Wake goes down two hulls weaker for good, and doom falls by two; once the Armada has woken, it is the end
 * of her.
 */
function horrorsSunk(game: Game, sunk: readonly Ship[], player: PlayerId | undefined): Game {
  let next = game;
  const bounty = sunk.reduce((n, s) => n + HORRORS[s.horror ?? 'cultist'].bounty, 0);
  if (player !== undefined) next = gain(next, player, bounty);
  const winner = player ?? 0;
  if (sunk.some((s) => s.horror === 'sleeper')) return { ...next, result: { winner, by: 'banished' } };
  if (sunk.some((s) => s.horror === 'galleon')) {
    if (next.deep.awake) return { ...next, result: { winner, by: 'banished' } };
    next = addDoom({ ...next, deep: { ...next.deep, sunk: next.deep.sunk + 1, moves: 0 } }, -GALLEON_DOOM);
  }
  return next;
}

/** Doom the Widow's Wake takes down with her each time she sinks. */
export const GALLEON_DOOM = 2;

/** Where a card that sails a ship could take each of `player`'s ships. */
export function cardRoutes(game: Game, player: PlayerId, card: Card): Route[] {
  const sail = CARDS[card.kind].effect?.sail;
  if (!sail) return [];
  const ports = portsOf(game, player);
  const open = game.map.tiles.map((t) => t.hex).filter((hex) => roomAt(game, hex, player) > 0);
  const fits = (from: Hex, to: Hex) =>
    sail === 'gate'
      ? ports.some((p) => hexDistance(p, to) <= 1) && !sameHex(from, to)
      : hexDistance(from, to) >= 1 && hexDistance(from, to) <= (sail === 'breeze' ? 1 : 2);
  return game.ships
    .filter((s) => s.owner === player)
    .flatMap((ship) => open.filter((to) => fits(ship.hex, to)).map((to) => ({ shipId: ship.id, to })));
}

/**
 * The tiles a card can be played on, for `player` on their turn: null if it needs no tile, and an empty list if it
 * cannot be played at all.
 */
/** A horror a card can stun: any but the Sleeper, which never flinches, and not one already reeling. */
const stunnable = (ship: Ship): boolean => ship.owner === DEEP && ship.horror !== 'sleeper' && !ship.stunned;

export function cardTargets(game: Game, player: PlayerId, card: Card): Hex[] | null {
  const info = CARDS[card.kind];
  if (info.when !== 'turn') return [];
  const effect = info.effect!;
  const own = game.ships.filter((s) => s.owner === player);
  if (effect.sail) return uniqueHexes(cardRoutes(game, player, card).map((r) => r.to));
  if (effect.port) return uniqueHexes(own.map((s) => s.hex).filter((hex) => !game.ports.some((p) => sameHex(p.hex, hex))));
  if (effect.ship) return portsOf(game, player).filter((hex) => roomAt(game, hex, player) > 0);
  if (effect.troops) return uniqueHexes(own.filter((s) => roomAboard(game, s) > 0).map((s) => s.hex));
  if (effect.plate) return uniqueHexes(own.filter((s) => !s.plated).map((s) => s.hex));
  if (effect.smite) return strikeSites(game, player);
  if (effect.scour) return game.ports.filter((p) => p.owner === DEEP && nearFleet(game, player, p.hex)).map((p) => p.hex);
  if (effect.wall) return islandsHeld(game, player).filter((h) => !includesHex(game.deep.walls, h));
  if (effect.stun) return uniqueHexes(game.ships.filter((s) => stunnable(s) && nearFleet(game, player, s.hex)).map((s) => s.hex));
  if (effect.recall && cardPicks(game, player, card)!.length === 0) return [];
  // A bounty with nothing to pay for is wasted.
  if ((effect.bounty || effect.raid) && !effect.coins && bountyOf(game, player, effect) === 0) return [];
  return null;
}

/**
 * The cards a card could take or burn when played: null if it picks none. Taking one is required; burning one is
 * optional.
 */
export function cardPicks(game: Game, player: PlayerId, card: Card): Card[] | null {
  const effect = CARDS[card.kind].effect;
  const p = game.players[player]!;
  const others = (cards: readonly Card[]) => cards.filter((c) => c.id !== card.id);
  if (effect?.recall) return others(p.discard);
  if (effect?.burn === 'hand') return others(p.hand);
  if (effect?.burn === 'any') return [...others(p.hand), ...others(p.discard)];
  return null;
}

const playable = (game: Game, player: PlayerId, card: Card): boolean => cardTargets(game, player, card)?.length !== 0;

/** Whether a player has anything left to do this year at sea: a token, or a card to play. */
function canAct(game: Game, player: Player): boolean {
  if (player.passed || player.out) return false;
  return player.tokens.action > 0 || player.hand.some((c) => playable(game, player.id, c));
}

const battleCards = (player: Player): Card[] => player.hand.filter((c) => CARDS[c.kind].when === 'battle');

/**
 * How firm a footing `player` has in a faction's technologies: how many of them they know, and how many islands they
 * hold that carry one of the faction's relics.
 */
export function footing(game: Pick<Game, 'map' | 'claims' | 'players'>, player: PlayerId, faction: FactionId): number {
  const known = game.players[player]!.techs.filter((id) => TECHS[id].faction === faction).length;
  const relics = islandsHeld(game, player).filter((hex) => tileAt(game.map, hex)?.relic === faction).length;
  return known + relics;
}

/** Why `player` could never buy a technology as things stand, whatever they can pay, or null if they could. */
export function techLock(game: Pick<Game, 'map' | 'claims' | 'players'>, player: PlayerId, techId: TechId): string | null {
  const tech = TECHS[techId];
  if (!tech) return 'There is no such technology.';
  if (game.players[player]!.techs.includes(techId)) return `You already know ${tech.name}.`;
  if (footing(game, player, tech.faction) < FOOTING_NEEDED[tech.level]) {
    return `${tech.name} needs a footing in the ways of ${FACTIONS[tech.faction].name}: one of their technologies, or an island with one of their relics.`;
  }
  return null;
}

/** What a technology costs `player`, in mana. */
export const techCost = (player: Player, techId: TechId): number => cardCost(stats(player), TECHS[techId].cost);

/** What a market card costs `player`, in mana. */
export const priceOf = (player: Player, kind: CardKind): number => cardCost(stats(player), CARDS[kind].cost);

export function isLegal(game: Game, action: Action): boolean {
  if (game.result) return false;
  if (game.standoff) {
    if (action.type !== 'pledge') return false;
    const player = game.players[toAct(game)]!;
    return action.cardId === null || battleCards(player).some((c) => c.id === action.cardId);
  }
  if (game.deep.queue.length > 0) return action.type === 'deep';
  const player = game.players[game.active]!;
  if (game.phase === 'market') {
    if (action.type === 'done') return true;
    if (action.type === 'learn') {
      return (
        Array.isArray(action.exhaust) &&
        game.market.some((w) => isTech(w) && w.tech === action.techId) &&
        techLock(game, player.id, action.techId) === null &&
        paymentProblem(game, player.id, action.exhaust, techCost(player, action.techId), 'mana') === null
      );
    }
    if (action.type !== 'buy') return false;
    const card = game.market.find((c): c is Card => c.id === action.cardId && !isTech(c));
    return !!card && Array.isArray(action.exhaust) && paymentProblem(game, player.id, action.exhaust, priceOf(player, card.kind), 'mana') === null;
  }
  if ('carry' in action && action.carry !== undefined && typeof action.carry !== 'boolean') return false;
  if ('load' in action && action.load !== undefined && !Array.isArray(action.load)) return false;
  switch (action.type) {
    case 'move': {
      const { shipIds, to } = action;
      const able = routes(game).filter((r) => sameHex(r.to, to));
      return (
        shipIds.length > 0 &&
        new Set(shipIds).size === shipIds.length &&
        shipIds.length <= roomAt(game, to) &&
        shipIds.every((id) => able.some((r) => r.shipId === id)) &&
        (!action.load || loadProblem(game, shipIds, action.load) === null)
      );
    }
    case 'build': {
      const { at, ships, troops, exhaust } = action;
      const captains = action.captains ?? 0;
      if (typeof ships !== 'object' || ships === null || !Array.isArray(exhaust)) return false;
      if (buildProblem(game, at, ships, troops, captains, action.guns ?? false) !== null) return false;
      return paymentProblem(game, player.id, exhaust, buildCost(player, ships, troops, captains, action.guns ?? false), 'coin') === null;
    }
    case 'card': {
      const card = player.hand.find((c) => c.id === action.cardId);
      if (!card || player.passed || !atSea(game)) return false;
      const targets = cardTargets(game, player.id, card);
      if (targets !== null) {
        if (!includesHex(targets, action.at)) return false;
        if (CARDS[card.kind].effect?.sail) {
          const ok = cardRoutes(game, player.id, card).some((r) => r.shipId === action.shipId && sameHex(r.to, action.at!));
          if (!ok) return false;
          if (action.load && loadProblem(game, [action.shipId!], action.load) !== null) return false;
        }
      }
      const picks = cardPicks(game, player.id, card);
      if (picks === null) return action.pickId === undefined;
      if (action.pickId === undefined) return !CARDS[card.kind].effect?.recall;
      return picks.some((c) => c.id === action.pickId);
    }
    case 'pass':
      return !player.out;
    case 'bombard':
      return includesHex(bombardSites(game, player.id), action.at);
    default:
      return false;
  }
}

/** Why a card cannot be played now, or null if it can be, perhaps on the right tile. */
export function cardProblem(game: Game, cardId: number): string | null {
  const card = game.players[game.active]!.hand.find((c) => c.id === cardId);
  if (!card) return 'That card is not in your hand.';
  const info = CARDS[card.kind];
  if (info.when === 'battle') return `Keep ${info.name} for a battle: you can play it when ships meet.`;
  if (info.when === 'dead') return `${info.name} cannot be played. It will leave your hand at the end of the year.`;
  if (!atSea(game)) return 'You cannot play a card now.';
  if (playable(game, game.active, card)) return null;
  const effect = info.effect!;
  if (effect.sail) return 'None of your ships can go anywhere it leads.';
  if (effect.port) return 'You need a ship on a tile without a port.';
  if (effect.ship) return 'Your ports are full.';
  if (effect.troops) return 'None of your ships has room for more troops.';
  if (effect.plate) return 'All your ships are plated already.';
  if (effect.recall) return 'Your discard pile is empty.';
  if (effect.raid) return `No ${named(HORRORS[OLD_ONES[game.deep.foe].servant].name)} is on or next to your ships.`;
  if (effect.smite) return 'No horror and none of the Drowned are on or next to your ships.';
  if (effect.scour) return `No ${named(OLD_ONES[game.deep.foe].shrine.name)} is on or next to your ships.`;
  if (effect.wall) return 'You hold no island without a breakwater.';
  if (effect.stun) return 'No horror that can be stunned is on or next to your ships.';
  return 'No horror is on or next to your ships.';
}

/** A name inside a sentence: lower case, except the Choir's, which is a proper name. */
const named = (name: string): string => (name.startsWith('Choir') ? name : uncapital(name));

/** Plays an action and moves the game on. Throws if the rules forbid it. */
export function applyAction(before: Game, action: Action): Game {
  if (!isLegal(before, action)) throw new Error(`Illegal action: ${JSON.stringify(action)}`);
  const game: Game = { ...before, battle: null, yearEnd: null };
  const me = game.active;
  const spend = (p: Player): Player => ({ ...p, tokens: { ...p.tokens, action: p.tokens.action - 1 } });
  switch (action.type) {
    case 'move': {
      const spent = updatePlayer(game, me, spend);
      const boarded = embark(spent, action.shipIds, action);
      return arrive(sail(boarded, action.shipIds, action.to), action.to, true);
    }
    case 'build': {
      const { at, ships, troops, exhaust } = action;
      const captains = action.captains ?? 0;
      const cost = buildCost(game.players[me]!, ships, troops, captains, action.guns ?? false);
      let built = pay(updatePlayer(game, me, spend), me, exhaust, cost, 'coin');
      if (action.guns) built = { ...built, ports: built.ports.map((p) => (sameHex(p.hex, at) ? { ...p, guns: BATTERY.hp } : p)) };
      for (const hull of fleetHulls(ships)) built = launch(built, me, at, hull);
      built = board(built, shipsAt(built, at, me), troops, captains);
      return arrive(built, at, true);
    }
    case 'card':
      return playCard(game, action);
    case 'pledge': {
      const { standoff } = game;
      const who = toAct(game);
      return settle({ ...game, standoff: { ...standoff!, pledges: { ...standoff!.pledges, [who]: action.cardId } } });
    }
    case 'pass':
      return endTurn(updatePlayer(game, me, (p) => ({ ...p, passed: true })));
    case 'bombard':
      return bombard(updatePlayer(game, me, spend), action.at);
    case 'buy':
      return buy(game, action.cardId, action.exhaust);
    case 'learn':
      return learn(game, action.techId, action.exhaust);
    case 'done':
      return leaveMarket(game);
    case 'deep':
      return deepAct(game);
  }
}

const updatePlayer = (game: Game, id: PlayerId, change: (player: Player) => Player): Game => ({
  ...game,
  players: game.players.map((p) => (p.id === id ? change(p) : p)),
});

const sail = (game: Game, shipIds: readonly number[], to: Hex): Game => ({
  ...game,
  ships: game.ships.map((s) => (shipIds.includes(s.id) ? { ...s, hex: to } : s)),
});

function launch(game: Game, owner: PlayerId, hex: Hex, hull: HullId = 'brigantine'): Game {
  const ship: Ship = { id: game.nextShipId, owner, hex, troops: 0, plated: false, hull };
  return { ...game, ships: [...game.ships, ship], nextShipId: ship.id + 1 };
}

const totalTroops = (game: Game, hex: Hex, owner: PlayerId) => shipsAt(game, hex, owner).reduce((n, s) => n + s.troops, 0);
const totalCaptains = (game: Game, hex: Hex, owner: PlayerId) => shipsAt(game, hex, owner).reduce((n, s) => n + (s.captains ?? 0), 0);

/**
 * Puts up to `captains` captains and `count` troops aboard the given ships. Captains go first, each to the ship with the
 * most room, so none is left behind; then the troops, the emptiest ships first.
 */
function board(game: Game, ships: readonly Ship[], count: number, captains = 0): Game {
  const room = new Map(ships.map((s) => [s.id, holdOfShip(game, s) - s.troops]));
  const troops = new Map<number, number>();
  const leaders = new Map<number, number>();
  for (let i = 0; i < captains; i++) {
    const ship = [...ships].filter((s) => room.get(s.id)! > 0).sort((a, b) => room.get(b.id)! - room.get(a.id)!)[0];
    if (!ship) break;
    room.set(ship.id, room.get(ship.id)! - 1);
    troops.set(ship.id, (troops.get(ship.id) ?? 0) + 1);
    leaders.set(ship.id, (leaders.get(ship.id) ?? 0) + 1);
  }
  let left = count;
  for (const ship of [...ships].sort((a, b) => a.troops - b.troops)) {
    const take = Math.min(left, room.get(ship.id)!);
    if (take <= 0) continue;
    troops.set(ship.id, (troops.get(ship.id) ?? 0) + take);
    left -= take;
  }
  return {
    ...game,
    ships: game.ships.map((s) => {
      if (!troops.has(s.id)) return s;
      const captainsAboard = (s.captains ?? 0) + (leaders.get(s.id) ?? 0);
      return { ...s, troops: s.troops + troops.get(s.id)!, ...(captainsAboard > 0 ? { captains: captainsAboard } : {}) };
    }),
  };
}

/** The garrisons on the islands these ships leave go aboard them, as many as fit, captains first. */
function takeAlong(game: Game, shipIds: readonly number[]): Game {
  const me = game.active;
  let next = game;
  for (const hex of uniqueHexes(game.ships.filter((s) => s.owner === me && shipIds.includes(s.id)).map((s) => s.hex))) {
    const garrison = garrisonAt(next, hex);
    if (garrison?.owner !== me) continue;
    const captains = garrison.captains ?? 0;
    const [before, led] = [totalTroops(next, hex, me), totalCaptains(next, hex, me)];
    next = board(next, next.ships.filter((s) => shipIds.includes(s.id) && sameHex(s.hex, hex)), garrison.count - captains, captains);
    const moved = totalTroops(next, hex, me) - before;
    next = setGarrison(next, hex, me, garrison.count - moved, captains - (totalCaptains(next, hex, me) - led));
  }
  return next;
}

/** Troops go aboard ships about to sail: as the player shared them out, or the garrison where they start if asked. */
function embark(game: Game, shipIds: readonly number[], how: { readonly carry?: boolean; readonly load?: readonly Load[] }): Game {
  if (how.load) return stow(game, shipIds, how.load);
  return how.carry ? takeAlong(game, shipIds) : game;
}

/** The troops sailing ships could share out on one tile, captains among them. */
export interface Muster {
  readonly hex: Hex;
  /** The sailing ships there. */
  readonly ships: readonly Ship[];
  readonly troops: number;
  readonly captains: number;
  /** Whether troops put on no ship can stay ashore there: on an island nobody else holds. */
  readonly ashore: boolean;
}

/**
 * The troops ships could share out where they start, by tile: the troops aboard the sailing ships there, and the
 * player's garrison, where any put on no ship could go ashore again.
 */
export function musters(game: Game, shipIds: readonly number[], player: PlayerId = game.active): Muster[] {
  const leaving = game.ships.filter((s) => s.owner === player && shipIds.includes(s.id));
  return uniqueHexes(leaving.map((s) => s.hex)).map((hex) => {
    const ships = leaving.filter((s) => sameHex(s.hex, hex));
    const garrison = garrisonAt(game, hex);
    const ashore =
      isIslandAt(game.map, hex) &&
      (!garrison || garrison.owner === player) &&
      !shipsAt(game, hex).some((s) => s.owner !== player);
    // The garrison joins in only where troops could be left ashore again.
    const held = ashore ? garrison : undefined;
    return {
      hex,
      ships,
      troops: ships.reduce((n, s) => n + s.troops, 0) + (held?.count ?? 0),
      captains: ships.reduce((n, s) => n + (s.captains ?? 0), 0) + (held?.captains ?? 0),
      ashore,
    };
  });
}

/** Why the troops cannot be shared out among these sailing ships so, or null if they can. */
export function loadProblem(game: Game, shipIds: readonly number[], load: readonly Load[], player: PlayerId = game.active): string | null {
  const ids = load.map((l) => l.shipId);
  if (new Set(ids).size !== ids.length || !ids.every((id) => shipIds.includes(id))) return 'Only the ships that sail can take troops.';
  for (const l of load) {
    const captains = l.captains ?? 0;
    if (![l.troops, captains].every((n) => Number.isInteger(n) && n >= 0) || captains > l.troops) return 'That is no way to count troops.';
    const ship = game.ships.find((s) => s.id === l.shipId)!;
    if (l.troops > holdOfShip(game, ship)) return 'There is no room aboard for that many troops.';
  }
  for (const muster of musters(game, shipIds, player)) {
    const loads = load.filter((l) => muster.ships.some((s) => s.id === l.shipId));
    const troops = loads.reduce((n, l) => n + l.troops, 0);
    const captains = loads.reduce((n, l) => n + (l.captains ?? 0), 0);
    if (captains > muster.captains || troops - captains > muster.troops - muster.captains) return 'Those troops are not there.';
    if (troops < muster.troops && !muster.ashore) return 'Every troop must go aboard a ship: there is nowhere ashore to leave them.';
  }
  return null;
}

/**
 * Shares out the troops where ships start, as `load` says: each sailing ship takes what it is given, a ship left out
 * takes none, and the rest go ashore, holding the island for the player.
 */
function stow(game: Game, shipIds: readonly number[], load: readonly Load[]): Game {
  const me = game.active;
  let next = game;
  for (const muster of musters(game, shipIds, me)) {
    const given = new Map(muster.ships.map((s) => [s.id, load.find((l) => l.shipId === s.id) ?? { shipId: s.id, troops: 0 }]));
    next = {
      ...next,
      ships: next.ships.map((s) => {
        const l = given.get(s.id);
        if (!l) return s;
        const { captains: _, ...rest } = s;
        return (l.captains ?? 0) > 0 ? { ...rest, troops: l.troops, captains: l.captains } : { ...rest, troops: l.troops };
      }),
    };
    const aboard = [...given.values()];
    const troops = muster.troops - aboard.reduce((n, l) => n + l.troops, 0);
    const captains = muster.captains - aboard.reduce((n, l) => n + (l.captains ?? 0), 0);
    if (!muster.ashore) continue;
    next = setGarrison(next, muster.hex, me, troops, captains);
    if (troops > 0) next = claim(next, muster.hex, me);
  }
  return next;
}

/** Sets the garrison on an island, with `captains` of its troops captains, removing it at zero. */
function setGarrison(game: Game, hex: Hex, owner: PlayerId, count: number, captains = 0): Game {
  const others = game.garrisons.filter((g) => !sameHex(g.hex, hex));
  const leaders = Math.min(count, Math.max(0, captains));
  const garrison: Garrison = leaders > 0 ? { owner, hex, count, captains: leaders } : { owner, hex, count };
  return { ...game, garrisons: count > 0 ? [...others, garrison] : others };
}

/** Empties the troops of `owner`'s ships at a tile, captains too. */
const disembark = (game: Game, hex: Hex, owner: PlayerId): Game => ({
  ...game,
  ships: game.ships.map((s) => {
    if (s.owner !== owner || !sameHex(s.hex, hex)) return s;
    const { captains: _, ...rest } = s;
    return { ...rest, troops: 0 };
  }),
});

/** Spends islands for `currency`, and the purse of that currency for whatever they leave owing. */
function pay(game: Game, player: PlayerId, exhaust: readonly Hex[], cost: number, currency: Currency): Game {
  const sum = exhaust.reduce((n, h) => n + islandWorth(game, player, h)[currency], 0);
  const owed = Math.max(0, cost - sum);
  const spent: Game = { ...game, claims: game.claims.map((c) => (includesHex(exhaust, c.hex) ? { ...c, spent: true } : c)) };
  return updatePlayer(spent, player, (p) => (currency === 'coin' ? { ...p, coins: p.coins - owed } : { ...p, mana: p.mana - owed }));
}

/** An island changes hands: a new holder gets it ready to spend. The Deep takes it from whoever had it. */
function claim(game: Game, hex: Hex, owner: PlayerId): Game {
  const old = claimAt(game, hex);
  if (old?.owner === owner) return game;
  const others = game.claims.filter((c) => !sameHex(c.hex, hex));
  return { ...game, claims: owner === DEEP ? others : [...others, { owner, hex, spent: false }] };
}

/** New cards, with fresh ids, into a player's discard pile. */
function discardNew(game: Game, player: PlayerId, kinds: readonly CardKind[]): Game {
  const cards = kinds.map((kind, i) => ({ id: game.nextCardId + i, kind }));
  return updatePlayer({ ...game, nextCardId: game.nextCardId + cards.length }, player, (p) => ({ ...p, discard: [...p.discard, ...cards] }));
}

/** Coins for a player. The Deep keeps none. */
const gain = (game: Game, player: PlayerId, amount: number): Game =>
  amount === 0 || player === DEEP ? game : updatePlayer(game, player, (p) => ({ ...p, coins: p.coins + amount }));

const rngFor = (game: Game, ...salt: number[]): Rng => createRng(hashSeed(game.map.seed, game.turn, game.year, ...salt));

/** Draws cards, shuffling the discard pile back in when the draw pile runs out. */
function drawCards(game: Game, id: PlayerId, count: number): Game {
  return updatePlayer(game, id, (p) => {
    let { deck, discard } = p;
    const hand = [...p.hand];
    for (let i = 0; i < count; i++) {
      if (deck.length === 0) {
        if (discard.length === 0) break;
        deck = rngFor(game, id, hand.length, 0x5f1).shuffle(discard);
        discard = [];
      }
      hand.push(deck[0]!);
      deck = deck.slice(1);
    }
    return { ...p, hand, deck, discard };
  });
}

/**
 * Every troop aboard the active player's ships on an island goes ashore: to their garrison, claiming the island, or to
 * fight the Drowned. Then the turn ends or goes on, as `then` says. Nothing happens at sea, or with nobody aboard.
 */
function land(game: Game, hex: Hex, then: 'end' | 'on'): Game {
  const me = game.active;
  const go = (g: Game) => (then === 'end' ? endTurn(g) : goOn(g));
  if (!canLand(game, hex, me)) return go(game);
  const held = garrisonAt(game, hex);
  if (!held || held.owner === me) return go(comeAshore(game, hex, me));
  const count = totalTroops(game, hex, me);
  const captains = totalCaptains(game, hex, me);
  return openStandoff(disembark(game, hex, me), hex, [me, held.owner], then, { owner: me, count, ...(captains > 0 ? { captains } : {}) });
}

/** Troops aboard the active player's ships go ashore on each of these islands where nobody stands against them. */
function landPeacefully(game: Game, hexes: readonly Hex[]): Game {
  const me = game.active;
  let next = game;
  for (const hex of uniqueHexes(hexes)) {
    const held = garrisonAt(next, hex);
    if (canLand(next, hex, me) && (!held || held.owner === me)) next = comeAshore(next, hex, me);
  }
  return next;
}

/** Whether `owner` has troops aboard at `hex` that could go ashore: an island, with no foe's ships offshore. */
const canLand = (game: Game, hex: Hex, owner: PlayerId): boolean =>
  totalTroops(game, hex, owner) > 0 && isIslandAt(game.map, hex) && !shipsAt(game, hex).some((s) => s.owner !== owner);

/** Every troop aboard `owner`'s ships at `hex` joins their garrison there, and the island is theirs. */
function comeAshore(game: Game, hex: Hex, owner: PlayerId): Game {
  const held = garrisonAt(game, hex);
  const count = totalTroops(game, hex, owner) + (held?.count ?? 0);
  const captains = totalCaptains(game, hex, owner) + (held?.captains ?? 0);
  return claim(setGarrison(disembark(game, hex, owner), hex, owner, count, captains), hex, owner);
}

/** Plays a turn card from the active player's hand. The turn goes on unless there is nothing left to do. */
function playCard(before: Game, action: Extract<Action, { type: 'card' }>): Game {
  const me = before.active;
  const { cardId, at, shipId, pickId } = action;
  const card = before.players[me]!.hand.find((c) => c.id === cardId)!;
  // The ally bonus is judged before the card itself joins the others in play.
  const effect = effectOf(before.players[me]!, card.kind);
  let game = updatePlayer(before, me, (p) => ({ ...p, hand: p.hand.filter((c) => c.id !== cardId), played: [...p.played, card] }));
  if (effect.burn && pickId !== undefined) {
    game = updatePlayer(game, me, (p) => ({ ...p, hand: p.hand.filter((c) => c.id !== pickId), discard: p.discard.filter((c) => c.id !== pickId) }));
  }
  if (effect.recall) {
    game = updatePlayer(game, me, (p) => {
      const pick = p.discard.find((c) => c.id === pickId)!;
      return { ...p, discard: p.discard.filter((c) => c !== pick), hand: [...p.hand, pick] };
    });
  }
  const islands = islandsHeld(game, me).length;
  const purse = game.players[me]!.coins;
  const earned =
    (effect.coins ?? 0) +
    (effect.coinsPerIsland ?? 0) * islands +
    (effect.interest ? Math.floor(purse / effect.interest) : 0) +
    bountyOf(game, me, effect);
  game = updatePlayer(game, me, (p) => ({
    ...p,
    coins: p.coins + earned,
    mana: p.mana + (effect.mana ?? 0),
    tokens: { ...p.tokens, action: p.tokens.action + (effect.tokens ?? 0) },
  }));
  if (effect.tide) {
    game = updatePlayer(game, me, (p) => ({ ...p, deck: rngFor(game, me, 0x71de).shuffle([...p.deck, ...p.discard]), discard: [] }));
  }
  if (effect.draw) game = drawCards(game, me, effect.draw);
  if (effect.port) game = { ...game, ports: [...game.ports, { owner: me, hex: at! }] };
  if (effect.troops) {
    const ship = [...shipsAt(game, at!, me)].sort((a, b) => a.troops - b.troops)[0]!;
    game = board(game, [ship], effect.troops);
  }
  if (effect.troopsInPort) {
    const docked = game.ships.filter((s) => s.owner === me && portsOf(game, me).some((h) => sameHex(h, s.hex)));
    game = board(game, docked, effect.troopsInPort);
  }
  if (effect.plate) {
    const ship = shipsAt(game, at!, me).find((s) => !s.plated)!;
    game = { ...game, ships: game.ships.map((s) => (s.id === ship.id ? { ...s, plated: true } : s)) };
  }
  if (effect.smite) game = strike(game, me, at!, effect.smite);
  if (effect.scour) {
    game = { ...game, ports: game.ports.filter((p) => !(p.owner === DEEP && sameHex(p.hex, at!))) };
    game = addDoom(game, -1);
  }
  if (effect.doom) game = addDoom(game, effect.doom);
  if (effect.stun) {
    game = { ...game, ships: game.ships.map((s) => (stunnable(s) && sameHex(s.hex, at!) ? { ...s, stunned: true } : s)) };
  }
  if (effect.wall) {
    game = { ...game, deep: { ...game.deep, walls: [...game.deep.walls, at!], foundering: game.deep.foundering.filter((h) => !sameHex(h, at!)) } };
  }
  if (effect.curse) {
    game = discardNew(game, me, Array<CardKind>(effect.curse).fill('cursed'));
  }
  if (game.result) return game;
  if (effect.sail) return arrive(sail(embark(game, [shipId!], action), [shipId!], at!), at!, false);
  if (effect.ship) return arrive(launch(game, me, at!), at!, false);
  // Troops raised on an island go ashore at once.
  if (effect.troops) return land(game, at!, 'on');
  if (effect.troopsInPort) game = landPeacefully(game, portsOf(game, me));
  return goOn(game);
}

/** After a free action: the same player goes on, unless there is nothing left for them to do. */
function goOn(before: Game): Game {
  const game = cull(before);
  if (game.result) return game;
  return canAct(game, game.players[game.active]!) ? game : endTurn(game);
}

/**
 * After ships come to `hex`: a standoff if enemies share it; otherwise any undefended port there is burned, and on an
 * island the troops aboard go ashore.
 */
function arrive(game: Game, hex: Hex, endsTurn: boolean): Game {
  const sides = [...new Set(shipsAt(game, hex).map((s) => s.owner))];
  if (sides.length < 2) return land(raze(game, hex), hex, endsTurn ? 'end' : 'on');
  const order = [game.active, ...sides.filter((id) => id !== game.active)];
  return openStandoff(game, hex, order, endsTurn ? 'end' : 'on', null);
}

function openStandoff(game: Game, hex: Hex, sides: PlayerId[], then: Standoff['then'], landing: Standoff['landing']): Game {
  // Sides with nothing to play have nothing to choose, and the Deep never plays a card.
  const pledges = Object.fromEntries(
    sides.filter((id) => id === DEEP || battleCards(game.players[id]!).length === 0).map((id) => [id, null]),
  );
  return settle({ ...game, standoff: { hex, sides, pledges, then, landing } });
}

/**
 * A port is burned when ships of another owner are on it and none of its owner's, unless it is guarded: a player's by
 * a garrison of theirs on or next to it, with Citadels; a shrine by the Drowned on its island. A burned shrine takes a
 * point of doom with it.
 */
function raze(game: Game, hex: Hex): Game {
  const here = shipsAt(game, hex);
  const ports = game.ports.filter((port) => {
    if (!sameHex(port.hex, hex)) return true;
    if (here.some((s) => s.owner === port.owner) || !here.some((s) => s.owner !== port.owner)) return true;
    if ((port.guns ?? 0) > 0) return true;
    if (port.owner === DEEP) return game.garrisons.some((g) => g.owner === DEEP && sameHex(g.hex, hex));
    const owner = game.players[port.owner]!;
    return stats(owner).citadels && game.garrisons.some((g) => g.owner === port.owner && hexDistance(g.hex, hex) <= 1);
  });
  if (ports.length === game.ports.length) return game;
  const shrines = (list: readonly Port[]) => list.filter((p) => p.owner === DEEP).length;
  const burned = shrines(game.ports) - shrines(ports);
  return { ...game, ports, deep: { ...game.deep, doom: Math.max(0, game.deep.doom - burned) } };
}

const edgeOf = (kind: CardKind | null): Edge => ({ ...NO_EDGE, ...(kind ? CARDS[kind].edge : {}) });

/**
 * A ship as it fights: a horror brings its own dice, toughness and aim, the galleon more guns as doom rises; a
 * player's ship those of its hull, and one lower with a captain aboard.
 */
function asUnit(game: Game, ship: Ship): Unit {
  if (ship.horror) {
    const info = HORRORS[ship.horror];
    if (ship.horror === 'galleon') return { ...ship, hp: ship.hp ?? info.hp, dice: flagshipDice(game), sharpen: game.deep.awake ? 1 : 0 };
    return { ...ship, hp: ship.hp ?? info.hp, dice: info.dice, sharpen: info.sharpen };
  }
  const hull = HULLS[hullOf(ship)];
  return { ...ship, hp: ship.hp ?? hull.hp, dice: hull.dice, sharpen: hull.sharpen + ((ship.captains ?? 0) > 0 ? 1 : 0) };
}

/** Full strength: what a ship or horror can take when unhurt. */
const fullHp = (ship: Ship): number => (ship.horror ? HORRORS[ship.horror].hp : HULLS[hullOf(ship)].hp);

/** A troop as it fights ashore: a captain hits two lower, and shrugs off the first hit on him in each battle. */
const troopUnit = (id: number, owner: PlayerId, hex: Hex, captain: boolean): Unit =>
  captain ? { id, owner, hex, plated: true, sharpen: 2, captain: true } : { id, owner, hex };

/**
 * Fights the standoff once every side has pledged. Pledged cards go to the discard pile. Horrors keep their wounds,
 * and each one sunk pays its bounty. Sinking the woken Sleeper wins the game.
 */
function settle(game: Game): Game {
  const { standoff } = game;
  if (!standoff) return game;
  const { sides, landing, hex } = standoff;
  if (sides.some((id) => !(id in standoff.pledges))) return game;

  const pledged = (p: Player) => p.hand.find((c) => c.id === standoff.pledges[p.id]);
  const cards: Record<PlayerId, CardKind | null> = Object.fromEntries(
    sides.map((id) => [id, id === DEEP ? null : (pledged(game.players[id]!)?.kind ?? null)]),
  );
  const defender = landing ? garrisonAt(game, hex)! : null;
  const edges = Object.fromEntries(
    sides.map((id) => {
      const player = id === DEEP ? null : game.players[id]!;
      const kind = cards[id]!;
      // A battle card's ally bonus joins the card's own edge.
      const ally = kind && player && allied(player, kind) ? (CARDS[kind].allyEdge ?? {}) : {};
      const base = edgeOf(kind);
      const edge: Edge = {
        ...base,
        shields: base.shields + (ally.shields ?? 0),
        extraDice: base.extraDice + (ally.extraDice ?? 0),
        sharpen: base.sharpen + (ally.sharpen ?? 0),
        plunder: base.plunder + (ally.plunder ?? 0),
        stun: base.stun + (ally.stun ?? 0),
      };
      const s = id === DEEP ? null : stats(game.players[id]!);
      // Troops dug in on their own island hit one lower, and the Sunken Court on the walls of Atlantis two lower.
      const dug = defender?.owner === id ? (id === DEEP && terrainAt(game.map, hex) === 'atlantis' ? 2 : 1) : 0;
      const bonus = landing ? (s?.landSharpen ?? 0) + dug : (s?.seaSharpen ?? 0);
      // Witchlight Gunnery: at sea, the side's hits go through shields and plating.
      return [id, { ...edge, sharpen: edge.sharpen + bonus, pierce: !landing && (s?.pierce ?? false) }];
    }),
  );
  // Storming Parties: one more troop on the beach for a side that knows them, attacking or defending.
  const stormers = (owner: PlayerId) => (owner !== DEEP && stats(game.players[owner]!).vanguard ? 1 : 0);
  const guns = landing ? undefined : batteryAt(game, hex);
  let units: Unit[];
  if (landing) {
    const attackers = landing.count + stormers(landing.owner);
    units = [
      ...Array.from({ length: attackers }, (_, i) => troopUnit(-1 - i, landing.owner, hex, i < (landing.captains ?? 0))),
      ...Array.from({ length: defender!.count + stormers(defender!.owner) }, (_, i) =>
        troopUnit(-1 - attackers - i, defender!.owner, hex, i < (defender!.captains ?? 0)),
      ),
    ];
  } else {
    units = shipsAt(game, hex).map((ship) => asUnit(game, ship));
    // A port's guns fight for it like a ship that cannot sail.
    if (guns && sides.includes(guns.owner)) {
      units.push({ id: BATTERY_ID, owner: guns.owner, hex, hp: guns.guns, dice: BATTERY.dice, sharpen: BATTERY.sharpen, battery: true });
    }
  }
  const battle = fight(hex, units, createRng(hashSeed(game.map.seed, game.turn, 0xd10)), edges, cards, landing ? 'land' : 'sea');

  const sunk = new Set(battle.throws.flatMap((t) => t.sunk));
  let after: Game = {
    ...game,
    // A stun lasts only until the stunned have sat out one throw.
    ships: landing ? game.ships : game.ships.map((s) => (s.stunned && sameHex(s.hex, hex) ? { ...s, stunned: false } : s)),
    players: game.players.map((p) => {
      const card = pledged(p);
      return card && sides.includes(p.id) ? { ...p, hand: p.hand.filter((c) => c !== card), discard: [...p.discard, card] } : p;
    }),
    battle,
    standoff: null,
  };
  const ownerOf = new Map(units.map((u) => [u.id, u.owner]));
  const hero = sides.find((id) => id !== DEEP);
  // Wreckers’ Hooks: each hit landed on a horror pays.
  for (const roll of battle.throws.flatMap((t) => t.rolls)) {
    const plunder = edges[roll.owner]?.plunder ?? 0;
    if (plunder > 0 && roll.hit && !roll.blocked && roll.target !== undefined && ownerOf.get(roll.target) === DEEP) {
      after = gain(after, roll.owner, plunder);
    }
  }
  // Drowned Requiem: a mana for each ship or troop of the player's lost. Guns are not crews.
  for (const id of sides.filter((side) => side !== DEEP && stats(game.players[side]!).requiem)) {
    const lost = units.filter((u) => u.owner === id && !u.battery && sunk.has(u.id)).length;
    if (lost > 0) after = updatePlayer(after, id, (p) => ({ ...p, mana: p.mana + lost }));
  }
  if (landing) {
    const left = (owner: PlayerId) => units.filter((u) => u.owner === owner && !sunk.has(u.id));
    const leaders = (owner: PlayerId) => left(owner).filter((u) => u.captain).length;
    const attackers = left(landing.owner).length;
    const holder = attackers > 0 ? landing.owner : defender!.owner;
    after = setGarrison(after, hex, holder, left(holder).length, leaders(holder));
    // Whoever is left standing on the beach holds the island.
    after = claim(after, hex, holder);
    // With the Drowned gone, the ships offshore burn the shrine they guarded.
    after = raze(after, hex);
    // The Sunken Court beaten on the walls of Atlantis: the crown is taken.
    if (attackers > 0 && defender!.owner === DEEP && terrainAt(game.map, hex) === 'atlantis') {
      return { ...after, result: { winner: landing.owner, by: 'banished' } };
    }
  } else {
    const ships = after.ships
      .filter((s) => !sunk.has(s.id))
      .map((s) => (battle.hurt[s.id] ? { ...s, hp: (s.hp ?? fullHp(s)) - battle.hurt[s.id]! } : s));
    const lost = game.ships.filter((s) => sunk.has(s.id) && s.owner !== DEEP).length;
    // Silenced guns are gone until built again; guns still firing keep their damage until the year’s end.
    if (guns && units.some((u) => u.battery)) {
      const left = sunk.has(BATTERY_ID) ? undefined : guns.guns! - (battle.hurt[BATTERY_ID] ?? 0);
      const ports = after.ports.map((p) => (sameHex(p.hex, hex) && p.owner === guns.owner ? (left === undefined ? { owner: p.owner, hex: p.hex } : { ...p, guns: left }) : p));
      after = { ...after, ports };
    }
    after = raze({ ...after, ships }, hex);
    // Every crew the sea takes signs the Widow's articles.
    if (lost > 0 && after.deep.foe === 'armada') after = addDoom(after, lost);
    after = horrorsSunk(after, game.ships.filter((s) => sunk.has(s.id) && s.owner === DEEP), hero);
    if (after.result) return after;
  }
  if (standoff.then === 'deep') return deepGoOn(after);
  // Ships that won their way onto an island put their troops ashore.
  if (!landing) return land(after, hex, standoff.then);
  return standoff.then === 'end' ? endTurn(after) : goOn(after);
}

/**
 * Knocks out a player left with no port and no ship: their garrisons go, and so do their cards. With only the one
 * player, that loses the game.
 */
function cull(game: Game): Game {
  const fallen = game.players.filter((p) => !p.out && !game.ships.some((s) => s.owner === p.id) && !game.ports.some((s) => s.owner === p.id));
  if (fallen.length === 0) return game;
  const gone = new Set(fallen.map((p) => p.id));
  const players = game.players.map((p) => (gone.has(p.id) ? { ...p, out: true, passed: true, hand: [], deck: [], discard: [], played: [] } : p));
  const next: Game = {
    ...game,
    players,
    garrisons: game.garrisons.filter((g) => !gone.has(g.owner)),
    claims: game.claims.filter((c) => !gone.has(c.owner)),
    shopping: game.shopping.filter((id) => !gone.has(id)),
  };
  return players.some((p) => p.controller === 'human' && p.out) ? { ...next, result: { winner: null, by: 'sinking' } } : next;
}

/** The player's turn is over: the Deep stirs, if it has a stirring left. */
function endTurn(before: Game): Game {
  const game = cull({ ...before, turn: before.turn + 1 });
  if (game.result) return game;
  return stir(game);
}

/**
 * Whether a horror acts when the Deep stirs: everything but the Sleeper, which only waits, and the Widow's Wake once
 * she has used her moves for the year.
 */
const stirs = (game: Game, ship: Ship): boolean =>
  ship.horror !== 'sleeper' &&
  !ship.stunned && (ship.horror !== 'galleon' || game.deep.awake || game.deep.moves > 0);

/** Whether any horror would move if the Deep stirred now. */
const restless = (game: Game, ids: readonly number[]): boolean =>
  ids.some((id) => intentOf(game, game.ships.find((s) => s.id === id)!) !== null);

/**
 * Starts the Deep's next stirring, skipping any in which no horror would move. With none left, the player goes on if
 * there is anything left for them to do, and otherwise the year ends.
 */
function stir(game: Game): Game {
  let next = game;
  while (next.deep.stirrings > 0) {
    const queue = next.ships.filter((s) => s.owner === DEEP && stirs(next, s)).map((s) => s.id);
    next = { ...next, deep: { ...next.deep, stirrings: next.deep.stirrings - 1, queue: restless(next, queue) ? queue : [] } };
    if (next.deep.queue.length > 0) return next;
  }
  const human = next.players[0]!;
  return canAct(next, human) ? { ...next, active: human.id } : endYear(next);
}

/** The Deep stirs: each horror in the queue makes its move, until one runs into the player's ships and a battle starts. */
function deepAct(before: Game): Game {
  let game: Game = { ...before, turn: before.turn + 1, deep: { ...before.deep, deeds: [] } };
  const deeds: Deed[] = [];
  while (game.deep.queue.length > 0) {
    const [id, ...rest] = game.deep.queue;
    game = { ...game, deep: { ...game.deep, queue: rest } };
    const ship = game.ships.find((s) => s.id === id);
    const to = ship && stirs(game, ship) ? intentOf(game, ship) : null;
    if (!ship || !to) continue;
    game = sail(game, [ship.id], to);
    if (ship.horror === 'galleon' && !game.deep.awake) game = { ...game, deep: { ...game.deep, moves: game.deep.moves - 1 } };
    deeds.push({ id: ship.id, kind: ship.horror!, from: ship.hex, to });
    game = { ...game, deep: { ...game.deep, deeds: [...deeds] } };
    const guns = batteryAt(game, to);
    const foes = [...new Set([...shipsAt(game, to).filter((s) => s.owner !== DEEP).map((s) => s.owner), ...(guns ? [guns.owner] : [])])];
    if (foes.length > 0) return openStandoff(game, to, [DEEP, ...foes], 'deep', null);
    game = raze(game, to);
  }
  return deepGoOn(game);
}

/** After a horror's move or fight: the rest of the stirring, or the player's turn, or another stirring. */
function deepGoOn(before: Game): Game {
  const game = cull(before);
  if (game.result || game.deep.queue.length > 0) return game;
  const human = game.players[0]!;
  return canAct(game, human) ? { ...game, active: human.id } : stir(game);
}

/**
 * Every face-up ward the player meets is sealed. Five wards win. The year after the Sleeper woke is
 * the last: if it still lives, the game is lost. Otherwise wards out of time break, the Sleeper takes its turn, the sea
 * tells the player a tale, unplayed cards are discarded, a new ward is turned, and the market opens.
 */
function endYear(game: Game): Game {
  const hero = game.players[0]!;
  const open = game.revealed.filter((id) => !hero.scored.includes(id) && !game.broken.includes(id));
  const sealed = hero.out ? [] : open.filter((id) => OBJECTIVES[id].isMet(game, hero.id));
  let next = updatePlayer(game, hero.id, (p) => ({ ...p, scored: [...p.scored, ...sealed] }));
  const report = { year: game.year, sealed };
  const last = { broken: [], revealed: null, event: null, exchange: null, mythos: null };
  if (victoryPoints(next.players[0]!) >= WIN_POINTS) return { ...next, result: { winner: hero.id, by: 'wards' }, yearEnd: { ...report, ...last } };
  if (game.deep.awake) return { ...next, result: { winner: null, by: 'awakened' }, yearEnd: { ...report, ...last } };

  const broken = open.filter((id) => !sealed.includes(id) && (game.deadlines[id] ?? Infinity) <= game.year);
  next = { ...next, broken: [...next.broken, ...broken] };
  let mythos: Mythos;
  [next, mythos] = sleeperTurn(next, broken.length);

  let event: EventRecord | null = null;
  if (next.ships.some((s) => s.owner === hero.id)) [next, event] = tellTale(next, hero.id);

  // Coins left over are traded for mana, two for one, ready for the market.
  const leftover = next.players[hero.id]!.coins;
  const traded = Math.floor(leftover / COINS_PER_MANA);
  if (traded > 0) {
    next = updatePlayer(next, hero.id, (p) => ({ ...p, coins: p.coins - traded * COINS_PER_MANA, mana: p.mana + traded }));
  }
  const exchange = traded > 0 ? { coins: traded * COINS_PER_MANA, mana: traded } : null;

  // Shipwrights patch every hull and gun: the player's ships and batteries are whole again. Stunned horrors come to
  // their senses.
  next = {
    ...next,
    ports: next.ports.map((p) => ((p.guns ?? 0) > 0 && p.guns !== BATTERY.hp ? { ...p, guns: BATTERY.hp } : p)),
    ships: next.ships.map((ship) => {
      const whole = ship.owner !== DEEP && ship.hp !== undefined ? mended(ship) : ship;
      return whole.stunned ? { ...whole, stunned: false } : whole;
    }),
  };

  const revealed = next.hidden[0] ?? null;
  const year = game.year + 1;
  const players = next.players.map((p): Player => {
    const s = stats(p);
    return {
      ...p,
      hand: [],
      discard: [...p.discard, ...p.played, ...p.hand],
      played: [],
      passed: p.out,
      tokens: { ...p.tokens, fleet: s.fleet },
    };
  });
  const after = fillMarket(sinkOldest({ ...next, players }));
  return {
    ...after,
    year,
    phase: 'market',
    active: hero.id,
    shopping: players.filter((p) => !p.out).map((p) => p.id),
    revealed: revealed ? [...next.revealed, revealed] : next.revealed,
    hidden: revealed ? next.hidden.slice(1) : next.hidden,
    deadlines: revealed ? { ...next.deadlines, [revealed]: year + WARD_YEARS - 1 } : next.deadlines,
    yearEnd: { ...report, broken, revealed, event, exchange, mythos },
  };
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const uncapital = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/**
 * The Old One's turn: doom rises for the year, for each rite its servants finish, and for each ward that broke. A rite
 * uses up the servant that performs it:
 * - a Choir ship singing at a temple or ruin;
 * - a ghost ship mustering the crew of a wreck;
 * - a Tidecaller calling the tide on an island with no garrison of the player's, which founders, or drowns.
 * Then every shrine launches a servant, the Widow's Wake comes back or takes on crew, an omen is drawn, despair comes
 * at the marks of the track, and at full doom the Old One wakes.
 */
function sleeperTurn(game: Game, broken: number): [Game, Mythos] {
  const foe = OLD_ONES[game.deep.foe];
  const doomBefore = game.deep.doom;
  const causes: DoomCause[] = [{ label: foe.stirs, amount: 1 }];
  const floods: string[] = [];
  const servants = game.ships.filter((s) => s.owner === DEEP && s.horror === foe.servant);
  const grounds = game.deep.foe === 'ommoth' ? singers(game) : game.deep.foe === 'armada' ? musterers(game) : callers(game);
  const rites = grounds.map((hex) => servants.find((s) => sameHex(s.hex, hex))!.id);
  if (rites.length > 0) {
    const label = {
      ommoth: `The Choir sings ${plural(rites.length, 'a rite', 'rites')} at the temples`,
      armada: `The dead muster from ${plural(rites.length, 'a wreck', 'wrecks')}`,
      atlantis: `The Tidecallers call the tide on ${plural(rites.length, 'an island', 'islands')}`,
    }[game.deep.foe];
    causes.push({ label, amount: rites.length });
  }
  if (broken > 0) causes.push({ label: `${plural(broken, 'A ward', 'wards')} broke`, amount: broken * BROKEN_WARD_DOOM });
  let next = addDoom({ ...game, ships: game.ships.filter((s) => !rites.includes(s.id)) }, causes.reduce((n, c) => n + c.amount, 0));
  if (game.deep.foe === 'atlantis') {
    const land = (g: Game) => g.map.tiles.filter((t) => t.terrain === 'sunken').length;
    const before = land(next);
    for (const hex of grounds) {
      let said: string;
      [next, said] = rise(next, hex);
      floods.push(said);
    }
    // Every island lost for good brings the city closer.
    const drowned = land(next) - before;
    if (drowned > 0) {
      const cause = { label: `${plural(drowned, 'An island drowns', 'islands drown')}`, amount: drowned };
      causes.push(cause);
      next = addDoom(next, cause.amount);
    }
  }

  const shipsBefore = next.ships;
  let launched: number;
  [next, launched] = launchAll(next);
  // The Court needs no spire to send its priests: with none standing, a Tidecaller rows up out of the Maw.
  if (next.deep.foe === 'atlantis' && !next.ports.some((p) => p.owner === DEEP)) {
    const at = riseHex(next);
    const before = next.ships.length;
    if (at) next = launchAt(next, at);
    launched += next.ships.length - before;
  }
  if (next.deep.foe === 'armada') {
    let said: string | null;
    [next, said] = refit(next, doomBefore);
    if (said) floods.push(said);
  }

  // Despair that came in earlier years goes on taking its toll.
  const tolls: string[] = [];
  if (next.deep.dread >= 1 && next.deep.foe === 'ommoth' && next.garrisons.some((g) => g.owner === DEEP)) {
    next = breed(next);
    tolls.push('The black tide feeds the Drowned: every band of them grows by one.');
  }
  if (next.deep.dread >= 1 && next.deep.foe === 'atlantis') {
    let said: string;
    [next, said] = highWater(next);
    tolls.push(`The sea remembers: ${uncapital(said)}`);
  }

  let [omen, ...deck] = next.deep.omens;
  if (!omen) [omen, ...deck] = rngFor(next, 0x0e1).shuffle(foe.omens) as [OmenId, ...OmenId[]];
  next = { ...next, deep: { ...next.deep, omens: deck } };
  let outcome: string;
  const unseen = next;
  [next, outcome] = fulfil(next, omen);
  const omenAt = changedHexes(unseen, next);
  const dreamt = next.deep.doom - (doomBefore + causes.reduce((n, c) => n + c.amount, 0));
  if (omen === 'dreams' && dreamt > 0) causes.push({ label: OMENS.dreams.title, amount: dreamt });

  // The first year doom stands at a mark of the track, despair comes.
  const dreads: { id: DreadId; outcome: string }[] = [];
  for (let mark = foe.dreads[next.deep.dread]; mark && next.deep.doom >= mark.at; mark = foe.dreads[next.deep.dread]) {
    next = { ...next, deep: { ...next.deep, dread: next.deep.dread + 1 } };
    let said: string;
    [next, said] = despair(next, mark.id);
    dreads.push({ id: mark.id, outcome: said });
  }

  // The Widow's Wake sails once a year, twice once the black sails are up, and once more under a full-sail omen.
  const moves = (next.deep.dread >= 1 ? 2 : 1) + (omen === 'sails' ? 1 : 0);
  next = { ...next, deep: { ...next.deep, moves } };

  const awoke = next.deep.doom >= DOOM_MAX && !next.deep.awake;
  if (awoke) next = awaken(next);
  const launchedAt = uniqueHexes(next.ships.filter((s) => s.owner === DEEP && !shipsBefore.some((o) => o.id === s.id)).map((s) => s.hex));
  const riteShips = servants.filter((s) => rites.includes(s.id));
  return [
    next,
    { doomBefore, doom: next.deep.doom, causes, omen, outcome, launched, launchedAt, rites: riteShips, omenAt, awoke, dreads, tolls, floods },
  ];
}

/** The tiles where the Deep's pieces, the garrisons, the ports or the land itself differ between two games. */
function changedHexes(before: Game, after: Game): Hex[] {
  const out: Hex[] = [];
  const same = (a: Ship, b: Ship) => sameHex(a.hex, b.hex) && a.hp === b.hp;
  for (const ship of after.ships.filter((s) => s.owner === DEEP)) {
    const old = before.ships.find((s) => s.id === ship.id);
    if (!old || !same(old, ship)) out.push(ship.hex);
  }
  for (const ship of before.ships) if (!after.ships.some((s) => s.id === ship.id)) out.push(ship.hex);
  const garrisonsDiffer = (a: Game, b: Game) => {
    for (const g of a.garrisons) {
      const other = garrisonAt(b, g.hex);
      if (!other || other.count !== g.count || other.owner !== g.owner) out.push(g.hex);
    }
  };
  garrisonsDiffer(after, before);
  garrisonsDiffer(before, after);
  const portsDiffer = (a: Game, b: Game) => {
    for (const p of a.ports) if (!b.ports.some((q) => sameHex(q.hex, p.hex) && q.owner === p.owner)) out.push(p.hex);
  };
  portsDiffer(after, before);
  portsDiffer(before, after);
  for (const hex of after.deep.foundering) if (!includesHex(before.deep.foundering, hex)) out.push(hex);
  for (const hex of before.deep.foundering) if (!includesHex(after.deep.foundering, hex)) out.push(hex);
  for (const tile of after.map.tiles) if (tileAt(before.map, tile.hex)?.terrain !== tile.terrain) out.push(tile.hex);
  return uniqueHexes(out);
}

/**
 * The Widow's Wake at the year's end: back up from the deep at full strength if she was sunk, or else taking on the
 * crew that the rising doom has brought her.
 */
function refit(game: Game, doomBefore: number): [Game, string | null] {
  const { doom, sunk } = game.deep;
  const flagship = game.ships.find((s) => s.horror === 'galleon');
  if (!flagship) {
    const at = riseHex(game);
    if (!at) return [game, null];
    const hp = galleonMax(doom, sunk);
    return [spawn(game, 'galleon', at, hp), `The Widow’s Wake rises again on ${nameOf(game, at)}, with ${plural(hp, 'one hull', 'hulls')} left to her.`];
  }
  const grown = galleonMax(doom, sunk) - galleonMax(doomBefore, sunk);
  if (grown <= 0) return [game, null];
  const ships = game.ships.map((s) => (s === flagship ? { ...s, hp: (s.hp ?? HORRORS.galleon.hp) + grown } : s));
  return [{ ...game, ships }, `The Widow’s Wake takes on new crew: ${plural(grown, 'one more hull', 'more hulls')}.`];
}

/** The tide is called on an island: it founders, or drowns if it was foundering already. Says what came of it. */
function rise(game: Game, hex: Hex): [Game, string] {
  if (includesHex(game.deep.foundering, hex)) return drown(game, hex);
  return [founder(game, hex), `${capital(nameOf(game, hex))} is foundering.`];
}

const founder = (game: Game, hex: Hex): Game =>
  includesHex(game.deep.foundering, hex) || includesHex(game.deep.walls, hex)
    ? game
    : { ...game, deep: { ...game.deep, foundering: [...game.deep.foundering, hex] } };

/**
 * An island goes under for good: it becomes sea, nobody holds it, and any port on it is lost. The player's troops there
 * climb aboard their ships, captains first, as many as fit; the rest drown with the Drowned.
 */
function drown(game: Game, hex: Hex): [Game, string] {
  const name = nameOf(game, hex);
  const tile = tileAt(game.map, hex)!;
  const garrison = garrisonAt(game, hex);
  let next: Game = {
    ...game,
    map: { ...game.map, tiles: game.map.tiles.map((t) => (t === tile ? { hex, terrain: 'sunken' } : t)) },
    ports: game.ports.filter((p) => !sameHex(p.hex, hex)),
    claims: game.claims.filter((c) => !sameHex(c.hex, hex)),
    garrisons: game.garrisons.filter((g) => g !== garrison),
    deep: { ...game.deep, foundering: game.deep.foundering.filter((h) => !sameHex(h, hex)), walls: game.deep.walls.filter((h) => !sameHex(h, hex)) },
  };
  let lost = '';
  if (garrison && garrison.owner !== DEEP) {
    const captains = garrison.captains ?? 0;
    next = board(next, shipsAt(next, hex, garrison.owner), garrison.count - captains, captains);
    const saved = totalTroops(next, hex, garrison.owner) - totalTroops(game, hex, garrison.owner);
    const drowned = garrison.count - saved;
    if (drowned > 0) lost = ` ${plural(drowned, 'One of your troops drowns', 'of your troops drown')} with it.`;
    else if (saved > 0) lost = ' Your troops scramble aboard your ships.';
  }
  return [cull(next), `${capital(name)} drowns, and is gone for good.${lost}`];
}

/** Every foundering island with no garrison of the player's on it drowns. Says what came of it. */
function drownUnheld(game: Game): [Game, string] {
  let next = game;
  const gone: string[] = [];
  for (const hex of game.deep.foundering) {
    if (next.garrisons.some((g) => g.owner !== DEEP && sameHex(g.hex, hex))) continue;
    let said: string;
    [next, said] = drown(next, hex);
    gone.push(said);
  }
  return [next, gone.join(' ') || 'Every foundering island is held, and holds.'];
}

/** The sound island nearest the Maw founders. */
function highWater(game: Game): [Game, string] {
  const sound = game.map.tiles
    .filter((t) => ISLANDS.has(t.terrain) && t.terrain !== 'atlantis' && !includesHex(game.deep.foundering, t.hex) && !includesHex(game.deep.walls, t.hex))
    .map((t) => t.hex)
    .sort((a, b) => hexDistance(a, CENTER) - hexDistance(b, CENTER));
  const at = sound[0];
  if (!at) return [addDoom(game, 1), 'No sound island is left to founder, so the tide rises higher: doom rises by one.'];
  return [founder(game, at), `${capital(nameOf(game, at))} is foundering.`];
}

/** What despair does as it comes, and says what came of it. */
function despair(game: Game, id: DreadId): [Game, string] {
  const foe = game.deep.foe;
  if (id === 'half') {
    // The sea widens, and two wards come up with the new shore.
    const wards = RISEN_WARDS.filter((w) => !game.revealed.includes(w));
    let next: Game = {
      ...game,
      map: growMap(game.map),
      revealed: [...game.revealed, ...wards],
      deadlines: { ...game.deadlines, ...Object.fromEntries(wards.map((w) => [w, game.year + WARD_YEARS])) },
    };
    const parts: string[] = [
      `A new ring of sea rises around the edge, and with it ${wards.map((w) => OBJECTIVES[w].name).join(' and ')}.`,
    ];
    if (foe === 'ommoth') {
      const at = riseHex(next);
      if (at && countOf(next, 'kraken') < horrorCap('kraken', next.deep.dread)) {
        next = spawn(next, 'kraken', at);
        parts.push(`A kraken rises on ${nameOf(next, at)}.`);
      }
    }
    if (foe === 'armada') {
      next = { ...next, ships: next.ships.map((s) => (s.horror === 'galleon' ? { ...s, hp: galleonMax(next.deep.doom, next.deep.sunk) } : s)) };
      if (next.ships.some((s) => s.horror === 'galleon')) parts.push('The Widow’s Wake is made whole.');
    }
    if (foe === 'atlantis') {
      for (let i = 0; i < 2; i++) {
        let said: string;
        [next, said] = highWater(next);
        parts.push(said);
      }
    }
    let added: number;
    [next, added] = launchAll(next);
    if (added > 0) parts.push(`${launchedWords(next, added)} from the ${OLD_ONES[foe].shrine.plural.toLowerCase()}.`);
    return [next, parts.join(' ')];
  }
  const healed: Game = {
    ...game,
    ships: game.ships.map((s) => {
      if (!s.horror || s.horror === 'sleeper') return s;
      return { ...s, hp: s.horror === 'galleon' ? galleonMax(game.deep.doom, game.deep.sunk) : HORRORS[s.horror].hp };
    }),
  };
  if (foe === 'atlantis') {
    const [next, said] = drownUnheld(healed);
    return [next, `${said} Every horror is made whole.`];
  }
  const [next, said] = fulfil(healed, 'drowned');
  return [next, `${said} Every horror is made whole.`];
}

/** "A Choir ship puts out", "3 ghost ships put out": servants launched, in words. */
function launchedWords(game: Game, n: number): string {
  const info = HORRORS[OLD_ONES[game.deep.foe].servant];
  return n === 1 ? `A ${uncapital(info.name)} puts out` : `${n} ${info.plural.toLowerCase()} put out`;
}

const addDoom = (game: Game, amount: number): Game => ({
  ...game,
  deep: { ...game.deep, doom: Math.min(DOOM_MAX, Math.max(0, game.deep.doom + amount)) },
});

const countOf = (game: Game, kind: HorrorKind) => game.ships.filter((s) => s.owner === DEEP && s.horror === kind).length;
const nameOf = (game: Game, hex: Hex) => TERRAIN_LABEL[terrainAt(game.map, hex)!];
const TERRAIN_LABEL: Record<Terrain, string> = {
  sea: 'the open sea', shallows: 'the shallows', kelp: 'the kelp beds', beach: 'the sandy beach', haunted: 'the haunted cove',
  jungle: 'the jungle isle', temple: 'the marine temple', ruins: 'the ruined temple', wreck: 'the shipwreck',
  sunken: 'the drowned island', atlantis: 'Atlantis',
};

/** A servant of the Old One at a shrine, unless they are at full strength or the player's ships are on it. */
function launchAt(game: Game, hex: Hex): Game {
  const kind = OLD_ONES[game.deep.foe].servant;
  if (countOf(game, kind) >= horrorCap(kind, game.deep.dread) || game.ships.some((s) => s.owner !== DEEP && sameHex(s.hex, hex))) return game;
  return spawn(game, kind, hex);
}

/** Every shrine launches a servant, as far as the cap allows. Returns how many put out. */
function launchAll(game: Game): [Game, number] {
  let next = game;
  for (const shrine of game.ports.filter((p) => p.owner === DEEP)) next = launchAt(next, shrine.hex);
  return [next, next.ships.length - game.ships.length];
}

/** Islands nobody has ships, troops or a port on. A claimed island with nobody on it is free for the taking. */
const freeIslands = (game: Game): Hex[] =>
  game.map.tiles
    .filter((t) => ISLANDS.has(t.terrain) && t.terrain !== 'atlantis')
    .map((t) => t.hex)
    .filter((h) => !game.ships.some((s) => sameHex(s.hex, h)) && !garrisonAt(game, h) && !game.ports.some((p) => sameHex(p.hex, h)));

/** How far a tile is from the player's nearest ship or port. */
const reach = (game: Game, hex: Hex): number => {
  const spots = [...game.ships.filter((s) => s.owner !== DEEP).map((s) => s.hex), ...game.ports.filter((p) => p.owner !== DEEP).map((p) => p.hex)];
  return Math.min(99, ...spots.map((h) => hexDistance(h, hex)));
};

/**
 * Raises a shrine of the Old One. A Choir shrine or a coral spire goes on an island the Drowned hold, or else on the
 * free cove, jungle or beach farthest from the player, or any free island. A graveyard goes on the free wreck farthest
 * from the player, or else on shallows or kelp. Returns the tile, or null if there was nowhere for it.
 */
function raiseShrine(game: Game): [Game, Hex | null] {
  const foe = OLD_ONES[game.deep.foe];
  const bare = (h: Hex) => !game.ports.some((p) => sameHex(p.hex, h)) && !game.ships.some((s) => s.owner !== DEEP && sameHex(s.hex, h));
  let pool: Hex[];
  if (game.deep.foe === 'armada') {
    const open = (terrain: string) => game.map.tiles.filter((t) => t.terrain === terrain && bare(t.hex)).map((t) => t.hex);
    pool = foe.grounds.map(open).find((p) => p.length > 0) ?? [];
  } else {
    const drowned = game.garrisons.filter((g) => g.owner === DEEP && bare(g.hex) && terrainAt(game.map, g.hex) !== 'atlantis').map((g) => g.hex);
    const free = freeIslands(game);
    const grounds = free.filter((h) => foe.grounds.includes(terrainAt(game.map, h)!));
    pool = drowned.length > 0 ? drowned : grounds.length > 0 ? grounds : free;
  }
  const at = [...pool].sort((a, b) => reach(game, b) - reach(game, a))[0];
  if (!at) return [game, null];
  const raised = { ...game, ports: [...game.ports, { owner: DEEP, hex: at }] };
  return [ISLANDS.has(terrainAt(game.map, at)!) ? claim(raised, at, DEEP) : raised, at];
}

/** Grows every Drowned garrison by one. */
const breed = (game: Game): Game => ({
  ...game,
  garrisons: game.garrisons.map((g) => (g.owner === DEEP ? { ...g, count: Math.min(DROWNED_CAP, g.count + 1) } : g)),
});

/** Every shrine launches a servant, after raising one if none stands. Says what came of it. */
function gather(game: Game): [Game, string] {
  const foe = OLD_ONES[game.deep.foe];
  let next = game;
  let raised = '';
  if (!next.ports.some((p) => p.owner === DEEP)) {
    let at: Hex | null;
    [next, at] = raiseShrine(next);
    if (!at) return [addDoom(next, 1), `There is nowhere left for a ${foe.shrine.name.toLowerCase()}, so the Deep grows restless instead: doom rises by one.`];
    raised = `A ${foe.shrine.name.toLowerCase()} is raised on ${nameOf(next, at)}. `;
  }
  let added: number;
  [next, added] = launchAll(next);
  const full = `The ${HORRORS[foe.servant].plural.toLowerCase()} are already at full strength.`;
  return [next, raised + (added > 0 ? `${launchedWords(next, added)} from the ${foe.shrine.plural.toLowerCase()}.` : full)];
}

/** A new shrine of the Old One, or doom if there is nowhere for it. Says what came of it. */
function newShrine(game: Game): [Game, string] {
  const foe = OLD_ONES[game.deep.foe];
  const [next, at] = raiseShrine(game);
  if (!at) return [addDoom(game, 1), `There is nowhere left to raise a ${foe.shrine.name.toLowerCase()}, so the Deep grows restless: doom rises by one.`];
  return [next, `A ${foe.shrine.name.toLowerCase()} now stands on ${nameOf(next, at)}.`];
}

/** Carries out an omen, and says what came of it. */
function fulfil(game: Game, omen: OmenId): [Game, string] {
  const hero = game.players[0]!;
  switch (omen) {
    case 'choir':
    case 'press':
      return gather(game);
    case 'kraken': {
      const at = riseHex(game);
      if (countOf(game, 'kraken') >= horrorCap('kraken', game.deep.dread) || !at) {
        const healed = game.ships.map((s) => (s.horror === 'kraken' ? { ...s, hp: HORRORS.kraken.hp } : s));
        return [{ ...game, ships: healed }, 'The krakens already circling are made whole again.'];
      }
      return [spawn(game, 'kraken', at), `A kraken rises on ${nameOf(game, at)}, by the Maw.`];
    }
    case 'drowned':
    case 'bones': {
      const has = game.garrisons.some((g) => g.owner === DEEP);
      if (omen === 'bones' && has) return [breed(game), 'Every band of the Drowned grows by one.'];
      const at = [...freeIslands(game)].sort((a, b) => reach(game, a) - reach(game, b))[0];
      if (!at) return [breed(game), 'There is no free island left, so the Drowned already ashore grow by one.'];
      const lost = claimAt(game, at)?.owner === hero.id ? ' It was yours, and nobody was there to hold it.' : '';
      return [claim(setGarrison(game, at, DEEP, 2), at, DEEP), `Two of the Drowned come ashore on ${nameOf(game, at)}.${lost}`];
    }
    case 'shrine':
    case 'graves':
    case 'spire':
      return newShrine(game);
    case 'dreams':
      return [addDoom(game, 1), 'Doom rises by one.'];
    case 'moon':
      if (hero.out) return [game, 'Nobody is left to fear it.'];
      return [updatePlayer(game, hero.id, (p) => ({ ...p, omens: { ...p.omens, tokens: p.omens.tokens - 1 } })), 'You have one action token fewer next year.'];
    case 'whispers': {
      return [discardNew(game, hero.id, ['cursed']), `${CARDS.cursed.name} goes into your discard pile.`];
    }
    case 'calm':
      return [game, 'Nothing comes of it, and the old hands like it no better for that.'];
    case 'sails':
      return [game, 'The Widow’s Wake sails once more next year.'];
    case 'mutiny': {
      const flagship = game.ships.find((s) => s.horror === 'galleon');
      if (!flagship || (flagship.hp ?? HORRORS.galleon.hp) <= 1) return [game, 'But the Widow’s officers hang the ringleaders, and nothing comes of it.'];
      const ships = game.ships.map((s) => (s === flagship ? { ...s, hp: (s.hp ?? HORRORS.galleon.hp) - 1 } : s));
      return [{ ...game, ships }, 'The Widow’s Wake loses a hull’s worth of crew.'];
    }
    case 'high':
      return highWater(game);
    case 'bells':
      return drownUnheld(game);
    case 'low': {
      const mine = game.deep.foundering.find((h) => claimAt(game, h)?.owner === hero.id) ?? game.deep.foundering[0];
      if (!mine) return [game, 'No island is foundering, so the islanders only mend their nets.'];
      const next = { ...game, deep: { ...game.deep, foundering: game.deep.foundering.filter((h) => !sameHex(h, mine)) } };
      return [next, `${capital(nameOf(game, mine))} is sound again.`];
    }
  }
}

/**
 * The Old One wakes, and the Last Dusk begins:
 * - Ommoth surfaces on the Maw, wounded by every ward sealed;
 * - the Widow's Wake rises at the head of the dead fleet, weaker for every sinking and every ward, and every graveyard
 *   launches a ghost ship;
 * - Atlantis rises at the Maw, held by the Sunken Court, fewer for every ward, and every foundering island drowns.
 * The player's ships on the Maw are flung to the tiles around it, and sink if there is no room for them.
 */
function awaken(game: Game): Game {
  const sealed = victoryPoints(game.players[0]!);
  let next: Game = { ...game, deep: { ...game.deep, awake: true } };
  if (game.deep.foe === 'armada') {
    const hp = musterHp(game.deep.sunk, sealed);
    const flagship = next.ships.find((s) => s.horror === 'galleon');
    if (flagship) next = { ...next, ships: next.ships.map((s) => (s === flagship ? { ...s, hp } : s)) };
    else {
      const at = riseHex(next) ?? CENTER;
      next = spawn(next, 'galleon', at, hp);
    }
    return cull(launchAll(next)[0]);
  }
  for (const ship of game.ships.filter((s) => s.owner !== DEEP && sameHex(s.hex, CENTER))) {
    const to = hexNeighbors(CENTER).find((h) => roomAt(next, h, ship.owner) > 0 && !next.ships.some((s) => s.owner === DEEP && sameHex(s.hex, h)));
    next = to ? sail(next, [ship.id], to) : { ...next, ships: next.ships.filter((s) => s.id !== ship.id) };
  }
  if (game.deep.foe === 'atlantis') {
    for (const hex of [...next.deep.foundering]) next = drown(next, hex)[0];
    // Whatever stood on the Maw goes under, and the city comes up in its place.
    const maw: Game = {
      ...next,
      map: { ...next.map, tiles: next.map.tiles.map((t) => (sameHex(t.hex, CENTER) ? { hex: CENTER, terrain: 'atlantis', coin: 2, mana: 2 } : t)) },
      ports: next.ports.filter((p) => !sameHex(p.hex, CENTER)),
      claims: next.claims.filter((c) => !sameHex(c.hex, CENTER)),
      garrisons: next.garrisons.filter((g) => !sameHex(g.hex, CENTER)),
    };
    return cull(setGarrison(maw, CENTER, DEEP, courtSize(sealed)));
  }
  return cull(spawn(next, 'sleeper', CENTER, sleeperHp(sealed)));
}

const mended = (ship: Ship): Ship => {
  const { hp: _, ...whole } = ship;
  return whole;
};

/** Picks one tile where the player has a ship, and lets its terrain decide their luck. */
function tellTale(game: Game, hero: PlayerId): [Game, EventRecord] {
  const rng = rngFor(game, 0x7a1e);
  const tiles = uniqueHexes(game.ships.filter((s) => s.owner === hero).map((s) => s.hex));
  const hex = tiles[rng.int(0, tiles.length - 1)]!;
  const terrain = terrainAt(game.map, hex)!;
  const blessed = rng.next() < BLESSING_ODDS;
  const tale = TALES[terrain][blessed ? 'blessing' : 'curse'];
  const effect = tale.effect;
  const coins = (n: number) => `${Math.abs(n)} ${Math.abs(n) === 1 ? 'coin' : 'coins'}`;
  const record = (g: Game, outcome: string): [Game, EventRecord] => [
    g,
    { terrain, hex, blessed, title: tale.title, text: tale.text, outcome },
  ];
  const purse = game.players[hero]!.coins;

  switch (effect.type) {
    case 'coins': {
      const change = Math.max(-purse, effect.amount);
      const after = updatePlayer(game, hero, (p) => ({ ...p, coins: p.coins + change }));
      if (change > 0) return record(after, `You gain ${coins(change)}.`);
      return record(after, change < 0 ? `You lose ${coins(change)}.` : 'Your purse is empty, so it costs you nothing.');
    }
    case 'kraken': {
      const roll = rng.int(1, 10);
      if (roll >= effect.beat) return record(game, `Your crew rolls ${roll} and drives it off with harpoons.`);
      const fleet = game.ships.filter((s) => s.owner === hero);
      if (fleet.length === 1) {
        const after = updatePlayer(game, hero, (p) => ({ ...p, coins: Math.max(0, p.coins - 1) }));
        return record(after, `Your crew rolls ${roll}. Your last ship limps away, holed, and repairs cost a coin.`);
      }
      const victim = fleet.find((s) => sameHex(s.hex, hex))!;
      return record({ ...game, ships: game.ships.filter((s) => s !== victim) }, `Your crew rolls ${roll}. The kraken drags the ship under.`);
    }
    case 'ship':
      if (roomAt(game, hex, hero) <= 0) {
        const after = updatePlayer(game, hero, (p) => ({ ...p, coins: p.coins + 1 }));
        return record(after, 'Your fleet there is full, so they sell the hulk and give you a coin.');
      }
      return record(launch(game, hero, hex), 'A new ship joins your fleet.');
    case 'tokens': {
      const after = updatePlayer(game, hero, (p) => ({ ...p, omens: { ...p.omens, tokens: p.omens.tokens + effect.amount } }));
      return record(after, effect.amount > 0 ? 'You have an extra action token next year.' : 'You have one action token fewer next year.');
    }
    case 'draw': {
      const after = updatePlayer(game, hero, (p) => ({ ...p, omens: { ...p.omens, draw: p.omens.draw + effect.amount } }));
      return record(after, effect.amount > 0 ? `You draw ${effect.amount} extra cards next year.` : 'You draw one card fewer next year.');
    }
    case 'card': {
      return record(discardNew(game, hero, [effect.kind]), `${CARDS[effect.kind].name} goes into your discard pile.`);
    }
    case 'market': {
      const dearest = game.market.filter((w): w is Card => !isTech(w)).sort((a, b) => CARDS[b.kind].cost - CARDS[a.kind].cost)[0];
      if (!dearest) return record(game, 'But the market is empty, and the gift is only a song.');
      const after = updatePlayer(restock(game, dearest.id), hero, (p) => ({ ...p, discard: [...p.discard, dearest] }));
      return record(after, `${CARDS[dearest.kind].name} goes into your discard pile, free.`);
    }
  }
}

/** Whether a ware could come face up for the player: any card, or a technology they could buy. */
const forSale = (game: Game, ware: Ware): boolean => !isTech(ware) || techLock(game, 0, ware.tech) === null;

/**
 * Turns cards face up until the market is full, the oldest first in the row. A technology the player could not buy is
 * passed over and left in the pile; one face up that they no longer could goes back under it.
 */
function fillMarket(game: Game): Game {
  const market = game.market.filter((w) => forSale(game, w));
  const supply = [...game.supply, ...game.market.filter((w) => !forSale(game, w))];
  while (market.length < MARKET_SIZE) {
    const next = supply.findIndex((w) => forSale(game, w));
    if (next < 0) break;
    market.push(...supply.splice(next, 1));
  }
  return { ...game, market, supply };
}

/** Takes a ware out of the market and turns the next one face up at the end, so the oldest come first. */
const restock = (game: Game, wareId: number): Game => fillMarket({ ...game, market: game.market.filter((c) => c.id !== wareId) });

/**
 * Each year the oldest cards nobody bought sink out of the market, and new ones are turned. A technology is not lost:
 * it goes back under the pile.
 */
const SUNK_EACH_YEAR = 1;
function sinkOldest(game: Game): Game {
  let next = game;
  for (const ware of game.market.slice(0, Math.min(SUNK_EACH_YEAR, game.supply.length))) {
    next = restock(next, ware.id);
    if (isTech(ware)) next = { ...next, supply: [...next.supply, ware] };
  }
  return next;
}

function buy(game: Game, cardId: number, exhaust: readonly Hex[]): Game {
  const card = game.market.find((c): c is Card => c.id === cardId && !isTech(c))!;
  const paid = pay(game, game.active, exhaust, priceOf(game.players[game.active]!, card.kind), 'mana');
  const bought = updatePlayer(restock(paid, cardId), game.active, (p) => ({ ...p, discard: [...p.discard, card] }));
  return nextShopper({ ...bought, turn: bought.turn + 1 });
}

/**
 * Buys a technology in the market. It is known from then on; what it changes at sea, such as Trade Winds' token or
 * Ledgers' card, starts with the year the market opens.
 */
function learn(game: Game, techId: TechId, exhaust: readonly Hex[]): Game {
  const ware = game.market.find((w) => isTech(w) && w.tech === techId)!;
  const paid = pay(game, game.active, exhaust, techCost(game.players[game.active]!, techId), 'mana');
  const learned = updatePlayer(paid, game.active, (p) => {
    const next = { ...p, techs: [...p.techs, techId] };
    return { ...next, tokens: { ...next.tokens, fleet: stats(next).fleet } };
  });
  // Knowing it may open others of its faction to the player, so the market is filled after it is learned.
  const restocked = restock(learned, ware.id);
  return nextShopper({ ...restocked, turn: restocked.turn + 1 });
}

const leaveMarket = (game: Game): Game =>
  nextShopper({ ...game, turn: game.turn + 1, shopping: game.shopping.filter((id) => id !== game.active) });

/** Passes the market to the next player still buying, or closes it and starts the year. */
function nextShopper(game: Game): Game {
  const count = game.players.length;
  for (let step = 1; step <= count; step++) {
    const id = (game.active + step) % count;
    if (game.shopping.includes(id)) return { ...game, active: id };
  }
  // The Deep wakes with the new year, stirring more the higher doom has climbed.
  let next: Game = {
    ...game,
    phase: 'sail',
    shopping: [],
    active: 0,
    deep: { ...game.deep, stirrings: stirringsFor(game.deep.doom) + (game.deep.dread >= 2 ? 1 : 0), queue: [], deeds: [] },
    // Spent islands are ready again.
    claims: game.claims.map((c) => (c.spent ? { ...c, spent: false } : c)),
  };
  for (const p of game.players) {
    if (p.out) continue;
    const s = stats(p);
    // Late despair: crews lose heart, and the captain has fewer plans each year.
    const gloom = game.deep.dread >= 2 ? 1 : 0;
    next = drawCards(next, p.id, Math.max(1, s.hand + p.omens.draw - gloom));
    next = updatePlayer(next, p.id, (q) => ({
      ...q,
      tokens: { action: Math.max(1, s.action + q.omens.tokens), fleet: s.fleet },
      omens: { tokens: 0, draw: 0 },
    }));
  }
  // With nothing to do at all, the player is skipped.
  return canAct(next, next.players[next.active]!) ? next : endTurn(next);
}
