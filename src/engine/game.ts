import { fight, NO_EDGE, type Battle, type Edge, type Unit } from './battle';
import { CARDS, marketDeck, starterKinds, type Card, type CardKind } from './cards';
import { TALES, type EventRecord } from './events';
import { FACTION_IDS, FACTIONS, type FactionId, type Tokens } from './factions';
import { CENTER, hexDistance, hexKey, type Hex } from './hex';
import { generateMap, ISLANDS, type GameMap } from './map';
import { OBJECTIVE_IDS, OBJECTIVES, type Board, type ObjectiveId } from './objectives';
import { createRng, hashSeed, type Rng } from './rng';
import { BASE_BUILD_COST, BASE_HAND, statsOf, type Stats } from './stats';
import { TECHS, type TechId } from './tech';

export type { Card } from './cards';

/** A player's place in `Game.players`. Seat 0 is the human; the others are the AIs. */
export type PlayerId = number;

export interface Ship {
  readonly id: number;
  readonly owner: PlayerId;
  readonly hex: Hex;
  /** Troops aboard. They go down with the ship. */
  readonly troops: number;
  /** Brass plating: the first hit against the ship in each battle is shrugged off. */
  readonly plated: boolean;
}

/** Where a player's new ships appear. Everyone starts with one; Harbour Deeds found more, and rivals can raze them. */
export interface Port {
  readonly owner: PlayerId;
  readonly hex: Hex;
}

/** Troops ashore. They hold their island for their owner, ship or no ship. At most one garrison per island. */
export interface Garrison {
  readonly owner: PlayerId;
  readonly hex: Hex;
  readonly count: number;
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
  /** Spent on technologies. */
  readonly lore: number;
  readonly techs: readonly TechId[];
  /** Technologies studied in this market. */
  readonly studied: number;
  /** Out until the next year. */
  readonly passed: boolean;
  /** Out of the game: no port and no ship left. */
  readonly out: boolean;
  /** True once the faction action has been used this year. */
  readonly factionActionUsed: boolean;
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
  /** Whether the turn ends after the fight: not when a card brought the ship. */
  readonly endsTurn: boolean;
  /** Set for a landing on an island held by a rival garrison: who lands, and how many troops. */
  readonly landing: { readonly owner: PlayerId; readonly count: number } | null;
}

/** What happened when a year ended, for the screen to tell. */
export interface YearEnd {
  readonly year: number;
  /** Coins each player earned from islands, by player id. */
  readonly income: readonly number[];
  /** The objective each player scored, by player id. */
  readonly scored: readonly (ObjectiveId | null)[];
  /** The objective turned over for the new year, if any were left. */
  readonly revealed: ObjectiveId | null;
  /** What the sea had in store for the player, if the game goes on. */
  readonly event: EventRecord | null;
}

export interface Result {
  readonly winner: PlayerId | null;
  /** 'sinking' when the game ended because players were knocked out. */
  readonly by: 'points' | 'sinking';
}

/**
 * The whole game as plain data. Only applyAction makes a new one.
 * A year is played in two phases: 'sail', when players take turns at sea, then 'market', when they take turns buying
 * and studying.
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
  readonly nextShipId: number;
  readonly nextCardId: number;
  /** The cards for sale, face up. */
  readonly market: readonly Card[];
  /** The market's face-down cards, next first. */
  readonly supply: readonly Card[];
  /** Players still buying this market. */
  readonly shopping: readonly PlayerId[];
  /** Objectives face up, in the order they were turned. */
  readonly revealed: readonly ObjectiveId[];
  /** Objectives still face down, next first. */
  readonly hidden: readonly ObjectiveId[];
  /** Set while sides choose battle cards; the turn is not over until the dice are thrown. */
  readonly standoff: Standoff | null;
  /** The fight the last action caused, if any. */
  readonly battle: Battle | null;
  /** Set by the action that ended a year. */
  readonly yearEnd: YearEnd | null;
  readonly result: Result | null;
}

export type Action =
  /** Any number of ships sail to one tile in reach, for one action token. */
  | { readonly type: 'move'; readonly shipIds: readonly number[]; readonly to: Hex }
  /**
   * The faction's special action, for one action token: a ship's special move (`shipId`, `to`), plating for a ship
   * on `to`, or a card (`pickId`) back from the discard pile.
   */
  | { readonly type: 'faction'; readonly shipId?: number; readonly to?: Hex; readonly pickId?: number }
  /** A new ship in one of the player's ports, for one action token and some coins. */
  | { readonly type: 'build'; readonly at: Hex }
  /** Troops aboard the player's ships in one of their ports, for one action token and a coin. */
  | { readonly type: 'recruit'; readonly at: Hex }
  /** Every troop aboard the player's ships on an island goes ashore, for one action token. */
  | { readonly type: 'land'; readonly at: Hex }
  /** The player's garrison on an island boards their ships there, as many as fit, for one action token. */
  | { readonly type: 'embark'; readonly at: Hex }
  /**
   * Plays a 'turn' card, on a tile if it needs one, moving a ship if it sails one, and picking a card if it takes or
   * burns one. Free: the turn goes on.
   */
  | { readonly type: 'card'; readonly cardId: number; readonly at?: Hex; readonly shipId?: number; readonly pickId?: number }
  /** A battle card, or none, for the battle about to be fought. */
  | { readonly type: 'pledge'; readonly cardId: number | null }
  /** Sits out the rest of the year. */
  | { readonly type: 'pass' }
  /** Buys a card from the market into the discard pile. */
  | { readonly type: 'buy'; readonly cardId: number }
  /** Spends lore on a technology. Free: the player goes on shopping. */
  | { readonly type: 'study'; readonly techId: TechId }
  /** Stops buying for this year. */
  | { readonly type: 'done' };

/** A ship and a tile it could sail to. */
export interface Route {
  readonly shipId: number;
  readonly to: Hex;
}

/** What a ship costs with no technology. The real price is `stats(player).buildCost`. */
export const BUILD_COST = BASE_BUILD_COST;
export const RECRUIT_COST = 1;
/** Cards drawn each year with no technology. The real count is `stats(player).hand`. */
export const HAND_SIZE = BASE_HAND;
export const WIN_POINTS = 6;
export const START_COINS = 1;
export const MARKET_SIZE = 5;
/** How often an event at year's end is a blessing rather than a curse. */
const BLESSING_ODDS = 0.5;

/** The factions in play when none are named: the original two. */
const DEFAULT_FACTIONS: readonly FactionId[] = ['lantern', 'tithe'];

/** The human's chosen faction, and random rivals for the AIs from those left, decided by the seed. */
export function factionsFor(seed: number, chosen: FactionId, rivals = 2): FactionId[] {
  const others = createRng(hashSeed(seed, 0xfac)).shuffle(FACTION_IDS.filter((f) => f !== chosen));
  return [chosen, ...others.slice(0, rivals)];
}

/** A new game: seat 0 is the human, every other seat an AI. */
export function newGame(seed: number, factions: readonly FactionId[] = DEFAULT_FACTIONS): Game {
  const map = generateMap(seed);
  const homes = startingHexes(map, factions.length);
  const rng = createRng(hashSeed(seed, 0xdec));
  let nextCardId = 1;
  const player = (id: PlayerId, faction: FactionId): Player => {
    const cards = rng.shuffle(starterKinds(faction)).map((kind) => ({ id: nextCardId++, kind }));
    const base = statsOf({ faction, techs: [] });
    return {
      id,
      controller: id === 0 ? 'human' : 'ai',
      faction,
      tokens: FACTIONS[faction].tokens,
      coins: START_COINS,
      lore: 0,
      techs: [],
      studied: 0,
      passed: false,
      out: false,
      factionActionUsed: false,
      hand: cards.slice(0, base.hand),
      deck: cards.slice(base.hand),
      discard: [],
      played: [],
      omens: { tokens: 0, draw: 0 },
      scored: [],
    };
  };
  const players = factions.map((f, i) => player(i, f));
  const ships: Ship[] = homes.map((hex, i) => ({ id: i + 1, owner: i, hex, troops: 0, plated: false }));
  const ports: Port[] = homes.map((hex, i) => ({ owner: i, hex }));
  const supply = marketDeck(rng, nextCardId);
  // The first objective should take some doing: nobody starts out meeting it.
  const order = rng.shuffle(OBJECTIVE_IDS);
  const board: Board = { map, ships, ports, garrisons: [], players };
  const first = order.findIndex((id) => players.every((p) => !OBJECTIVES[id].isMet(board, p.id)));
  const objectives = [order[first]!, ...order.filter((_, i) => i !== first)];
  return {
    map,
    year: 1,
    phase: 'sail',
    turn: 0,
    active: 0,
    players,
    ports,
    ships,
    garrisons: [],
    nextShipId: ships.length + 1,
    nextCardId: nextCardId + supply.length,
    market: supply.slice(0, MARKET_SIZE),
    supply: supply.slice(MARKET_SIZE),
    shopping: [],
    revealed: objectives.slice(0, 1),
    hidden: objectives.slice(1),
    standoff: null,
    battle: null,
    yearEnd: null,
    result: null,
  };
}

/**
 * Open sea on the rim: the southernmost tile for the human, and for the others the tiles that leave everyone as far
 * apart as can be.
 */
function startingHexes(map: GameMap, count: number): Hex[] {
  const south = ({ q, r }: Hex) => r + q / 2;
  let rim = map.tiles
    .filter((t) => t.terrain === 'sea' && hexDistance(t.hex, CENTER) === map.radius)
    .map((t) => t.hex);
  if (rim.length < count) rim = map.tiles.filter((t) => t.terrain === 'sea').map((t) => t.hex);
  rim.sort((a, b) => south(b) - south(a));
  const home = rim[0]!;
  const chosen = [home];
  while (chosen.length < count) {
    // The last tile wins ties, so a lone rival starts as far north as it can.
    const spread = (hex: Hex) => Math.min(...chosen.map((c) => hexDistance(c, hex)));
    const total = (hex: Hex) => chosen.reduce((sum, c) => sum + hexDistance(c, hex), 0);
    const left = rim.filter((h) => !chosen.some((c) => hexKey(c) === hexKey(h)));
    const next = left.reduce((best, hex) =>
      spread(hex) > spread(best) || (spread(hex) === spread(best) && total(hex) >= total(best)) ? hex : best,
    );
    chosen.push(next);
  }
  return chosen;
}

export const victoryPoints = (player: Player): number => player.scored.length;

/** The parts of the board that say who holds which island. */
type Terrain = Pick<Board, 'map' | 'ships' | 'garrisons'>;

/** What a player's faction and technologies add up to. */
export const stats = (player: Player): Stats => statsOf(player);

const sameHex = (a: Hex, b: Hex): boolean => hexKey(a) === hexKey(b);

export const portsOf = (game: Game, player: PlayerId): Hex[] =>
  game.ports.filter((p) => p.owner === player).map((p) => p.hex);

export const isIslandAt = (map: GameMap, hex: Hex): boolean =>
  ISLANDS.has(map.tiles.find((t) => sameHex(t.hex, hex))?.terrain ?? 'sea');

export const garrisonAt = (board: Pick<Board, 'garrisons'>, hex: Hex): Garrison | undefined =>
  board.garrisons.find((g) => sameHex(g.hex, hex));

/**
 * Who holds an island: its garrison, unless a ship of someone else blockades it; or, with no garrison, whoever has
 * ships there alone. Null if nobody does.
 */
export function holderOf(board: Terrain, hex: Hex): PlayerId | null {
  if (!isIslandAt(board.map, hex)) return null;
  const owners = new Set(board.ships.filter((s) => sameHex(s.hex, hex)).map((s) => s.owner));
  const garrison = garrisonAt(board, hex);
  if (garrison) return [...owners].some((o) => o !== garrison.owner) ? null : garrison.owner;
  return owners.size === 1 ? [...owners][0]! : null;
}

/** Islands `player` holds: each pays at the end of the year. */
export function islandsHeld(board: Terrain, player: PlayerId): Hex[] {
  const candidates = [...board.ships.filter((s) => s.owner === player).map((s) => s.hex), ...board.garrisons.filter((g) => g.owner === player).map((g) => g.hex)];
  const unique = [...new Map(candidates.map((h) => [hexKey(h), h])).values()];
  return unique.filter((hex) => holderOf(board, hex) === player);
}

/** Everyone still in the game but `player`. */
export const rivalsOf = (game: Game, player: PlayerId): Player[] => game.players.filter((p) => p.id !== player && !p.out);

/** The rival with the most coins; ties go to whoever plays next after `player`. */
export function richestRival(game: Game, player: PlayerId): Player | undefined {
  const count = game.players.length;
  const order = (p: Player) => (p.id - player + count) % count;
  return [...rivalsOf(game, player)].sort((a, b) => b.coins - a.coins || order(a) - order(b))[0];
}

/** Who the game is waiting for: a side still choosing a battle card, or else whoever's turn it is. */
export function toAct(game: Game): PlayerId {
  const { standoff } = game;
  if (!standoff) return game.active;
  return standoff.sides.find((id) => !(id in standoff.pledges)) ?? game.active;
}

/** How many more ships a player (by default the active one) may bring to a tile. */
export function roomAt(game: Game, hex: Hex, player: PlayerId = game.active): number {
  const here = game.ships.filter((s) => s.owner === player && sameHex(s.hex, hex)).length;
  return game.players[player]!.tokens.fleet - here;
}

const atSea = (game: Game): boolean => !game.result && !game.standoff && game.phase === 'sail';
const hasToken = (player: Player): boolean => !player.passed && !player.out && player.tokens.action > 0;
/** Whether the active player could spend a token now. */
const canSpend = (game: Game): Player | null => {
  const player = game.players[game.active]!;
  return atSea(game) && hasToken(player) ? player : null;
};
const unique = (hexes: readonly Hex[]): Hex[] => [...new Map(hexes.map((h) => [hexKey(h), h])).values()];
const shipsAt = (game: Game, hex: Hex, owner?: PlayerId) =>
  game.ships.filter((s) => sameHex(s.hex, hex) && (owner === undefined || s.owner === owner));

/** The faction's special action, if the active player could use it now. */
function readyAbility(game: Game) {
  const player = canSpend(game);
  if (!player || player.factionActionUsed) return null;
  return FACTIONS[player.faction].action;
}

/** Where each of the active player's ships can go, by sailing or by the faction's special move. */
export function routes(game: Game, by: 'move' | 'faction'): Route[] {
  const player = canSpend(game);
  if (!player) return [];
  let min = 1;
  let max = stats(player).range;
  let islandsOnly = false;
  if (by === 'faction') {
    const special = readyAbility(game);
    if (special?.kind !== 'sail') return [];
    min = max = special.range;
    islandsOnly = special.toIslands;
  }
  const open = game.map.tiles
    .filter((t) => !islandsOnly || ISLANDS.has(t.terrain))
    .map((t) => t.hex)
    .filter((hex) => roomAt(game, hex) > 0);
  return game.ships
    .filter((ship) => ship.owner === game.active)
    .flatMap((ship) =>
      open.filter((to) => {
        const d = hexDistance(ship.hex, to);
        return d >= min && d <= max;
      }).map((to) => ({ shipId: ship.id, to })),
    );
}

/** Ports where the active player could build a ship now. */
export function buildSites(game: Game): Hex[] {
  const player = canSpend(game);
  if (!player || player.coins < stats(player).buildCost) return [];
  return portsOf(game, player.id).filter((hex) => roomAt(game, hex) > 0);
}

/** How many more troops a ship could take aboard. */
export const roomAboard = (game: Game, ship: Ship): number => stats(game.players[ship.owner]!).hold - ship.troops;

/** Ports where the active player could recruit troops now: a ship of theirs with room is there. */
export function recruitSites(game: Game): Hex[] {
  const player = canSpend(game);
  if (!player || player.coins < RECRUIT_COST) return [];
  return portsOf(game, player.id).filter((hex) => shipsAt(game, hex, player.id).some((s) => roomAboard(game, s) > 0));
}

/** Islands where the active player could land troops now: their ships there carry some, and no rival ship is there. */
export function landSites(game: Game): Hex[] {
  const player = canSpend(game);
  if (!player) return [];
  const tiles = unique(game.ships.filter((s) => s.owner === player.id && s.troops > 0).map((s) => s.hex));
  return tiles.filter((hex) => isIslandAt(game.map, hex) && shipsAt(game, hex).every((s) => s.owner === player.id));
}

/** Islands where the active player's garrison could board their ships now. */
export function embarkSites(game: Game): Hex[] {
  const player = canSpend(game);
  if (!player) return [];
  return game.garrisons
    .filter((g) => g.owner === player.id && shipsAt(game, g.hex, player.id).some((s) => roomAboard(game, s) > 0))
    .map((g) => g.hex);
}

/** Tiles where Brass Plating could plate a ship of the active player now. */
export function refitSites(game: Game): Hex[] {
  if (readyAbility(game)?.kind !== 'refit') return [];
  return unique(game.ships.filter((s) => s.owner === game.active && !s.plated).map((s) => s.hex));
}

/** Cards Recall could bring back into the active player's hand now. */
export function recallable(game: Game): Card[] {
  if (readyAbility(game)?.kind !== 'recall') return [];
  return [...game.players[game.active]!.discard];
}

/** Whether the active player could use their faction's special action now, in any way. */
export function abilityReady(game: Game): boolean {
  const special = readyAbility(game);
  if (!special) return false;
  if (special.kind === 'sail') return routes(game, 'faction').length > 0;
  if (special.kind === 'refit') return refitSites(game).length > 0;
  return recallable(game).length > 0;
}

/** Rivals with coins and a ship on or next to a tile where `player` has one: Grapnel Raid robs each of them. */
export function raidVictims(game: Game, player: PlayerId): Player[] {
  const mine = game.ships.filter((s) => s.owner === player).map((s) => s.hex);
  return rivalsOf(game, player).filter((rival) =>
    game.ships.some((s) => s.owner === rival.id && mine.some((h) => hexDistance(h, s.hex) <= 1)),
  );
}

/** Where a card that sails a ship could take each of `player`'s ships. */
export function cardRoutes(game: Game, player: PlayerId, card: Card): Route[] {
  const sail = CARDS[card.kind].effect?.sail;
  if (!sail) return [];
  const ports = portsOf(game, player);
  const open = game.map.tiles.map((t) => t.hex).filter((hex) => roomAt(game, hex, player) > 0);
  const fits = (from: Hex, to: Hex) =>
    sail === 'gate' ? ports.some((p) => hexDistance(p, to) <= 1) && !sameHex(from, to) : hexDistance(from, to) >= 1 && hexDistance(from, to) <= 2;
  return game.ships
    .filter((s) => s.owner === player)
    .flatMap((ship) => open.filter((to) => fits(ship.hex, to)).map((to) => ({ shipId: ship.id, to })));
}

/**
 * The tiles a card can be played on, for `player` on their turn: null if it needs no tile, and an empty list if it
 * cannot be played at all.
 */
export function cardTargets(game: Game, player: PlayerId, card: Card): Hex[] | null {
  const info = CARDS[card.kind];
  if (info.when !== 'turn') return [];
  const effect = info.effect!;
  const own = game.ships.filter((s) => s.owner === player);
  if (effect.sail) return unique(cardRoutes(game, player, card).map((r) => r.to));
  if (effect.port) return unique(own.map((s) => s.hex).filter((hex) => !game.ports.some((p) => sameHex(p.hex, hex))));
  if (effect.ship) return portsOf(game, player).filter((hex) => roomAt(game, hex, player) > 0);
  if (effect.troops) return unique(own.filter((s) => roomAboard(game, s) > 0).map((s) => s.hex));
  if (effect.plate) return unique(own.filter((s) => !s.plated).map((s) => s.hex));
  if (effect.recall && cardPicks(game, player, card)!.length === 0) return [];
  // A card that only steals is wasted when nobody has coins to take.
  if (effect.steal && !effect.coins && !(richestRival(game, player)?.coins)) return [];
  if (effect.raid && !raidVictims(game, player).some((p) => p.coins > 0)) return [];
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

/** Whether a player has anything left to do this year at sea. */
function canAct(game: Game, player: Player): boolean {
  return !player.passed && !player.out && (player.tokens.action > 0 || player.hand.some((c) => playable(game, player.id, c)));
}

const battleCards = (player: Player): Card[] => player.hand.filter((c) => CARDS[c.kind].when === 'battle');

const includesHex = (hexes: readonly Hex[], hex: Hex | undefined): boolean => !!hex && hexes.some((h) => sameHex(h, hex));

/** Why a technology cannot be studied now by the active player, or null if it can. */
export function studyProblem(game: Game, techId: TechId): string | null {
  const player = game.players[game.active]!;
  const tech = TECHS[techId];
  if (game.phase !== 'market' || !game.shopping.includes(player.id)) return 'Technologies are studied in the market.';
  if (player.techs.includes(techId)) return `You already know ${tech.name}.`;
  if (tech.needs && !player.techs.includes(tech.needs)) return `${tech.name} needs ${TECHS[tech.needs].name} first.`;
  if (player.studied >= player.tokens.strategy) return 'You have studied all you can this year.';
  if (player.lore < tech.cost) return `${tech.name} needs ${tech.cost} lore, and you have ${player.lore}.`;
  return null;
}

export function isLegal(game: Game, action: Action): boolean {
  if (game.result) return false;
  if (game.standoff) {
    if (action.type !== 'pledge') return false;
    const player = game.players[toAct(game)]!;
    return action.cardId === null || battleCards(player).some((c) => c.id === action.cardId);
  }
  const player = game.players[game.active]!;
  if (game.phase === 'market') {
    if (action.type === 'done') return true;
    if (action.type === 'study') return studyProblem(game, action.techId) === null;
    if (action.type !== 'buy') return false;
    const card = game.market.find((c) => c.id === action.cardId);
    return !!card && CARDS[card.kind].cost <= player.coins;
  }
  switch (action.type) {
    case 'move': {
      const { shipIds, to } = action;
      const able = routes(game, 'move').filter((r) => sameHex(r.to, to));
      return (
        shipIds.length > 0 &&
        new Set(shipIds).size === shipIds.length &&
        shipIds.length <= roomAt(game, to) &&
        shipIds.every((id) => able.some((r) => r.shipId === id))
      );
    }
    case 'faction': {
      const special = readyAbility(game);
      if (!special) return false;
      if (special.kind === 'sail') {
        return routes(game, 'faction').some((r) => r.shipId === action.shipId && !!action.to && sameHex(r.to, action.to));
      }
      if (special.kind === 'refit') {
        if (!includesHex(refitSites(game), action.to)) return false;
        if (action.shipId === undefined) return true;
        const ship = game.ships.find((s) => s.id === action.shipId);
        return !!ship && ship.owner === player.id && !ship.plated && sameHex(ship.hex, action.to!);
      }
      return recallable(game).some((c) => c.id === action.pickId);
    }
    case 'build':
      return includesHex(buildSites(game), action.at);
    case 'recruit':
      return includesHex(recruitSites(game), action.at);
    case 'land':
      return includesHex(landSites(game), action.at);
    case 'embark':
      return includesHex(embarkSites(game), action.at);
    case 'card': {
      const card = player.hand.find((c) => c.id === action.cardId);
      if (!card || player.passed || !atSea(game)) return false;
      const targets = cardTargets(game, player.id, card);
      if (targets !== null) {
        if (!includesHex(targets, action.at)) return false;
        if (CARDS[card.kind].effect?.sail) {
          const ok = cardRoutes(game, player.id, card).some((r) => r.shipId === action.shipId && sameHex(r.to, action.at!));
          if (!ok) return false;
        }
      }
      const picks = cardPicks(game, player.id, card);
      if (picks === null) return action.pickId === undefined;
      if (action.pickId === undefined) return !CARDS[card.kind].effect?.recall;
      return picks.some((c) => c.id === action.pickId);
    }
    case 'pass':
      return !player.out;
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
  if (effect.raid) return 'No rival with coins has a ship near yours.';
  return 'Your rivals have no coins to take.';
}

/** Plays an action and moves the game on. Throws if the rules forbid it. */
export function applyAction(before: Game, action: Action): Game {
  if (!isLegal(before, action)) throw new Error(`Illegal action: ${JSON.stringify(action)}`);
  const game: Game = { ...before, battle: null, yearEnd: null };
  const me = game.active;
  const spend = (p: Player): Player => ({ ...p, tokens: { ...p.tokens, action: p.tokens.action - 1 } });
  switch (action.type) {
    case 'move':
      return arrive(sail(updatePlayer(game, me, spend), action.shipIds, action.to), action.to, true);
    case 'faction': {
      const special = FACTIONS[game.players[me]!.faction].action;
      const used = updatePlayer(game, me, (p) => ({ ...spend(p), factionActionUsed: true }));
      if (special.kind === 'sail') {
        const moved = sail(used, [action.shipId!], action.to!);
        const victim = richestRival(moved, me);
        return arrive(special.levy > 0 && victim ? steal(moved, me, victim.id, special.levy) : moved, action.to!, true);
      }
      if (special.kind === 'refit') {
        const ship = game.ships.find((s) => s.id === action.shipId) ?? shipsAt(game, action.to!, me).find((s) => !s.plated)!;
        return endTurn({ ...used, ships: used.ships.map((s) => (s.id === ship.id ? { ...s, plated: true } : s)) });
      }
      return endTurn(updatePlayer(used, me, (p) => {
        const card = p.discard.find((c) => c.id === action.pickId)!;
        return { ...p, discard: p.discard.filter((c) => c !== card), hand: [...p.hand, card] };
      }));
    }
    case 'build': {
      const cost = stats(game.players[me]!).buildCost;
      const paid = updatePlayer(game, me, (p) => ({ ...spend(p), coins: p.coins - cost }));
      return arrive(launch(paid, me, action.at), action.at, true);
    }
    case 'recruit': {
      const paid = updatePlayer(game, me, (p) => ({ ...spend(p), coins: p.coins - RECRUIT_COST }));
      return endTurn(board(paid, me, shipsAt(paid, action.at, me), stats(paid.players[me]!).recruit));
    }
    case 'land':
      return land(updatePlayer(game, me, spend), action.at);
    case 'embark': {
      const spent = updatePlayer(game, me, spend);
      const garrison = garrisonAt(spent, action.at)!;
      const before = totalTroops(spent, action.at, me);
      const boarded = board(spent, me, shipsAt(spent, action.at, me), garrison.count);
      const moved = totalTroops(boarded, action.at, me) - before;
      return endTurn(setGarrison(boarded, action.at, me, garrison.count - moved));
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
    case 'buy':
      return buy(game, action.cardId);
    case 'study':
      return study(game, action.techId);
    case 'done':
      return leaveMarket(game);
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

function launch(game: Game, owner: PlayerId, hex: Hex): Game {
  const ship: Ship = { id: game.nextShipId, owner, hex, troops: 0, plated: false };
  return { ...game, ships: [...game.ships, ship], nextShipId: ship.id + 1 };
}

const totalTroops = (game: Game, hex: Hex, owner: PlayerId) => shipsAt(game, hex, owner).reduce((n, s) => n + s.troops, 0);

/** Puts up to `count` troops aboard the given ships, those with the most room first. */
function board(game: Game, owner: PlayerId, ships: readonly Ship[], count: number): Game {
  const hold = stats(game.players[owner]!).hold;
  const added = new Map<number, number>();
  let left = count;
  for (const ship of [...ships].sort((a, b) => a.troops - b.troops)) {
    const take = Math.min(left, hold - ship.troops);
    if (take <= 0) continue;
    added.set(ship.id, take);
    left -= take;
  }
  return { ...game, ships: game.ships.map((s) => (added.has(s.id) ? { ...s, troops: s.troops + added.get(s.id)! } : s)) };
}

/** Sets the garrison on an island, removing it at zero. */
function setGarrison(game: Game, hex: Hex, owner: PlayerId, count: number): Game {
  const others = game.garrisons.filter((g) => !sameHex(g.hex, hex));
  return { ...game, garrisons: count > 0 ? [...others, { owner, hex, count }] : others };
}

/** Moves up to `amount` coins from `victim` to `thief`. */
function steal(game: Game, thief: PlayerId, victim: PlayerId, amount: number): Game {
  const taken = Math.min(amount, game.players[victim]!.coins);
  const robbed = updatePlayer(game, victim, (p) => ({ ...p, coins: p.coins - taken }));
  return updatePlayer(robbed, thief, (p) => ({ ...p, coins: p.coins + taken }));
}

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

/** Every troop aboard the active player's ships on an island goes ashore: to their garrison, or to fight a rival's. */
function land(game: Game, hex: Hex): Game {
  const me = game.active;
  const count = totalTroops(game, hex, me);
  const emptied: Game = { ...game, ships: game.ships.map((s) => (s.owner === me && sameHex(s.hex, hex) ? { ...s, troops: 0 } : s)) };
  const held = garrisonAt(emptied, hex);
  if (!held || held.owner === me) return endTurn(setGarrison(emptied, hex, me, count + (held?.count ?? 0)));
  return openStandoff(emptied, hex, [me, held.owner], true, { owner: me, count });
}

/** Plays a turn card from the active player's hand. The turn goes on unless there is nothing left to do. */
function playCard(before: Game, action: Extract<Action, { type: 'card' }>): Game {
  const me = before.active;
  const { cardId, at, shipId, pickId } = action;
  const card = before.players[me]!.hand.find((c) => c.id === cardId)!;
  const effect = CARDS[card.kind].effect!;
  let game = updatePlayer(before, me, (p) => ({
    ...p,
    hand: p.hand.filter((c) => c.id !== cardId),
    played: [...p.played, card],
  }));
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
  const gain = (effect.coins ?? 0) + (effect.coinsPerIsland ?? 0) * islands + (effect.interest ? Math.floor(purse / effect.interest) : 0);
  game = updatePlayer(game, me, (p) => ({
    ...p,
    coins: p.coins + gain,
    lore: p.lore + (effect.lore ?? 0),
    tokens: { ...p.tokens, action: p.tokens.action + (effect.tokens ?? 0) },
  }));
  if (effect.steal) {
    const victim = richestRival(game, me);
    if (victim) game = steal(game, me, victim.id, effect.steal);
  }
  if (effect.raid) for (const victim of raidVictims(game, me)) game = steal(game, me, victim.id, effect.raid);
  if (effect.tide) {
    game = updatePlayer(game, me, (p) => ({ ...p, deck: rngFor(game, me, 0x71de).shuffle([...p.deck, ...p.discard]), discard: [] }));
  }
  if (effect.draw) game = drawCards(game, me, effect.draw);
  if (effect.port) game = { ...game, ports: [...game.ports, { owner: me, hex: at! }] };
  if (effect.troops) {
    const ship = [...shipsAt(game, at!, me)].sort((a, b) => a.troops - b.troops)[0]!;
    game = board(game, me, [ship], effect.troops);
  }
  if (effect.troopsInPort) {
    const docked = game.ships.filter((s) => s.owner === me && portsOf(game, me).some((h) => sameHex(h, s.hex)));
    game = board(game, me, docked, effect.troopsInPort);
  }
  if (effect.plate) {
    const ship = shipsAt(game, at!, me).find((s) => !s.plated)!;
    game = { ...game, ships: game.ships.map((s) => (s.id === ship.id ? { ...s, plated: true } : s)) };
  }
  if (effect.sail) return arrive(sail(game, [shipId!], at!), at!, false);
  if (effect.ship) return arrive(launch(game, me, at!), at!, false);
  return goOn(game);
}

/** After a free action: the same player goes on, unless there is nothing left for them to do. */
function goOn(before: Game): Game {
  const game = cull(before);
  if (game.result) return game;
  return canAct(game, game.players[game.active]!) ? game : endTurn(game);
}

/** After ships come to `hex`: a standoff if rivals share it; otherwise any undefended port there is razed. */
function arrive(game: Game, hex: Hex, endsTurn: boolean): Game {
  const sides = [...new Set(shipsAt(game, hex).map((s) => s.owner))];
  if (sides.length < 2) {
    const razed = raze(game, hex);
    return endsTurn ? endTurn(razed) : goOn(razed);
  }
  const order = [game.active, ...sides.filter((id) => id !== game.active)].filter((id) => sides.includes(id));
  return openStandoff(game, hex, order, endsTurn, null);
}

function openStandoff(game: Game, hex: Hex, sides: PlayerId[], endsTurn: boolean, landing: Standoff['landing']): Game {
  // Sides with nothing to play have nothing to choose.
  const pledges = Object.fromEntries(sides.filter((id) => battleCards(game.players[id]!).length === 0).map((id) => [id, null]));
  return settle({ ...game, standoff: { hex, sides, pledges, endsTurn, landing } });
}

/** A port is razed when a rival's ships are on it and none of its owner's, unless a garrison guards it with Citadels. */
function raze(game: Game, hex: Hex): Game {
  const here = shipsAt(game, hex);
  const ports = game.ports.filter((port) => {
    if (!sameHex(port.hex, hex)) return true;
    if (here.some((s) => s.owner === port.owner) || !here.some((s) => s.owner !== port.owner)) return true;
    const guarded = stats(game.players[port.owner]!).citadels && game.garrisons.some((g) => g.owner === port.owner && hexDistance(g.hex, hex) <= 1);
    return guarded;
  });
  return ports.length === game.ports.length ? game : { ...game, ports };
}

const edgeOf = (kind: CardKind | null): Edge => ({ ...NO_EDGE, ...(kind ? CARDS[kind].edge : {}) });

/** Fights the standoff once every side has pledged. Pledged cards go to the discard pile. */
function settle(game: Game): Game {
  const { standoff } = game;
  if (!standoff) return game;
  const { sides, landing, hex } = standoff;
  if (sides.some((id) => !(id in standoff.pledges))) return game;

  const pledged = (p: Player) => p.hand.find((c) => c.id === standoff.pledges[p.id]);
  const cards: Record<PlayerId, CardKind | null> = Object.fromEntries(sides.map((id) => [id, pledged(game.players[id]!)?.kind ?? null]));
  const defender = landing ? garrisonAt(game, hex)! : null;
  const edges = Object.fromEntries(
    sides.map((id) => {
      const edge = edgeOf(cards[id]!);
      const s = stats(game.players[id]!);
      // Troops dug in on their own island hit one lower.
      const bonus = landing ? s.landSharpen + (defender?.owner === id ? 1 : 0) : s.seaSharpen;
      return [id, { ...edge, sharpen: edge.sharpen + bonus }];
    }),
  );
  const units: Unit[] = landing
    ? [
        ...Array.from({ length: landing.count }, (_, i): Unit => ({ id: -1 - i, owner: landing.owner, hex })),
        ...Array.from({ length: defender!.count }, (_, i): Unit => ({ id: -1 - landing.count - i, owner: defender!.owner, hex })),
      ]
    : shipsAt(game, hex);
  const battle = fight(hex, units, createRng(hashSeed(game.map.seed, game.turn, 0xd10)), edges, cards, landing ? 'land' : 'sea');

  const sunk = new Set(battle.throws.flatMap((t) => t.sunk));
  let after: Game = {
    ...game,
    players: game.players.map((p) => {
      const card = pledged(p);
      return card && sides.includes(p.id) ? { ...p, hand: p.hand.filter((c) => c !== card), discard: [...p.discard, card] } : p;
    }),
    battle,
    standoff: null,
  };
  // Debt Collectors: each landed hit takes coins from the victim's owner.
  const ownerOf = new Map(units.map((u) => [u.id, u.owner]));
  for (const roll of battle.throws.flatMap((t) => t.rolls)) {
    const plunder = edges[roll.owner]?.plunder ?? 0;
    if (plunder > 0 && roll.hit && !roll.blocked && roll.target !== undefined) after = steal(after, roll.owner, ownerOf.get(roll.target)!, plunder);
  }
  if (landing) {
    const left = (owner: PlayerId) => units.filter((u) => u.owner === owner && !sunk.has(u.id)).length;
    const attackers = left(landing.owner);
    after = attackers > 0 ? setGarrison(after, hex, landing.owner, attackers) : setGarrison(after, hex, defender!.owner, left(defender!.owner));
  } else {
    after = raze({ ...after, ships: after.ships.filter((s) => !sunk.has(s.id)) }, hex);
  }
  return standoff.endsTurn ? endTurn(after) : goOn(after);
}

/**
 * Knocks out every player left with no port and no ship: their garrisons go, and so do their cards. The game is over
 * when the human is out, or only one player is left.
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
    shopping: game.shopping.filter((id) => !gone.has(id)),
  };
  const alive = players.filter((p) => !p.out);
  const human = players.find((p) => p.controller === 'human');
  if (human?.out) return { ...next, result: { winner: alive.length > 0 ? leader(next, alive) : null, by: 'sinking' } };
  if (alive.length <= 1) return { ...next, result: { winner: alive[0]?.id ?? null, by: 'sinking' } };
  return next;
}

/** Most points, then most coins, then most ships. Null if still level. */
function leader(game: Game, players: readonly Player[]): PlayerId | null {
  const standing = (p: Player) => [victoryPoints(p), p.coins, game.ships.filter((s) => s.owner === p.id).length];
  const ranked = [...players].sort((a, b) => {
    const [x, y] = [standing(a), standing(b)];
    return y[0]! - x[0]! || y[1]! - x[1]! || y[2]! - x[2]!;
  });
  if (ranked.length < 2) return ranked[0]?.id ?? null;
  const [first, second] = ranked.map(standing);
  return first!.every((v, i) => v === second![i]) ? null : ranked[0]!.id;
}

/** The first player still in the game from the seat whose turn it is to start `year`. */
function firstSeat(game: Game, year: number): PlayerId {
  const count = game.players.length;
  for (let step = 0; step < count; step++) {
    const id = (year - 1 + step) % count;
    if (!game.players[id]!.out) return id;
  }
  return (year - 1) % count;
}

/** Finds who acts next, ending the year if nobody can. */
function endTurn(before: Game): Game {
  const game = cull({ ...before, turn: before.turn + 1 });
  if (game.result) return game;
  const count = game.players.length;
  for (let step = 1; step <= count; step++) {
    const next = game.players[(game.active + step) % count]!;
    if (canAct(game, next)) return { ...game, active: next.id };
  }
  return endYear(game);
}

/**
 * Islands pay, then each player scores at most one face-up objective: the oldest they meet. Reaching the winning
 * score ends the game, ties going to the richer player. Otherwise the sea tells the player a tale, unplayed cards are
 * discarded, a new objective is turned, and the market opens.
 */
function endYear(game: Game): Game {
  const income = game.players.map((p) => (p.out ? 0 : islandsHeld(game, p.id).length * stats(p).islandPay));
  const scored = game.players.map((p) =>
    p.out ? null : (game.revealed.find((id) => !p.scored.includes(id) && OBJECTIVES[id].isMet(game, p.id)) ?? null),
  );
  let next: Game = {
    ...game,
    players: game.players.map((p, i) => ({
      ...p,
      coins: p.coins + income[i]!,
      scored: scored[i] ? [...p.scored, scored[i]!] : p.scored,
    })),
  };
  const report = { year: game.year, income, scored };
  const alive = next.players.filter((p) => !p.out);
  if (Math.max(...alive.map(victoryPoints)) >= WIN_POINTS) {
    const result: Result = { winner: leader(next, alive), by: 'points' };
    return { ...next, result, yearEnd: { ...report, revealed: null, event: null } };
  }

  const hero = alive.find((p) => p.controller === 'human');
  let event: EventRecord | null = null;
  if (hero && next.ships.some((s) => s.owner === hero.id)) [next, event] = tellTale(next, hero.id);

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
      factionActionUsed: false,
      studied: 0,
      tokens: { ...p.tokens, fleet: s.fleet, strategy: s.strategy },
    };
  });
  // The player who goes first next year buys first.
  const after = sinkOldest({ ...next, players });
  return {
    ...after,
    year,
    phase: 'market',
    active: firstSeat(after, year),
    shopping: players.filter((p) => !p.out).map((p) => p.id),
    revealed: revealed ? [...next.revealed, revealed] : next.revealed,
    hidden: revealed ? next.hidden.slice(1) : next.hidden,
    yearEnd: { ...report, revealed, event },
  };
}

/** Picks one tile where the player has a ship, and lets its terrain decide their luck. */
function tellTale(game: Game, hero: PlayerId): [Game, EventRecord] {
  const rng = rngFor(game, 0x7a1e);
  const tiles = unique(game.ships.filter((s) => s.owner === hero).map((s) => s.hex));
  const hex = tiles[rng.int(0, tiles.length - 1)]!;
  const terrain = game.map.tiles.find((t) => sameHex(t.hex, hex))!.terrain;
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
    case 'tribute': {
      const taker = richestRival(game, hero);
      const after = taker ? steal(game, taker.id, hero, effect.amount) : game;
      const lost = purse - after.players[hero]!.coins;
      return record(after, lost > 0 ? `Your richest rival gains ${coins(lost)} of yours.` : 'Your hold was empty, so they got nothing.');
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
      const card = { id: game.nextCardId, kind: effect.kind };
      const after = updatePlayer({ ...game, nextCardId: card.id + 1 }, hero, (p) => ({ ...p, discard: [...p.discard, card] }));
      return record(after, `${CARDS[effect.kind].name} goes into your discard pile.`);
    }
    case 'market': {
      const dearest = [...game.market].sort((a, b) => CARDS[b.kind].cost - CARDS[a.kind].cost)[0];
      if (!dearest) return record(game, 'But the market is empty, and the gift is only a song.');
      const after = updatePlayer(restock(game, dearest.id), hero, (p) => ({ ...p, discard: [...p.discard, dearest] }));
      return record(after, `${CARDS[dearest.kind].name} goes into your discard pile, free.`);
    }
  }
}

/** Takes a card out of the market and turns the next one face up at the end, so the oldest cards come first. */
function restock(game: Game, cardId: number): Game {
  const market = game.market.filter((c) => c.id !== cardId);
  if (game.supply.length > 0) market.push(game.supply[0]!);
  return { ...game, market, supply: game.supply.slice(1) };
}

/** Each year the oldest cards nobody bought sink out of the market, and new ones are turned. */
const SUNK_EACH_YEAR = 1;
function sinkOldest(game: Game): Game {
  let next = game;
  for (const card of game.market.slice(0, Math.min(SUNK_EACH_YEAR, game.supply.length))) next = restock(next, card.id);
  return next;
}

function buy(game: Game, cardId: number): Game {
  const card = game.market.find((c) => c.id === cardId)!;
  const bought = updatePlayer(restock(game, cardId), game.active, (p) => ({
    ...p,
    coins: p.coins - CARDS[card.kind].cost,
    discard: [...p.discard, card],
  }));
  return nextShopper({ ...bought, turn: bought.turn + 1 });
}

/** Spends lore on a technology. Its effects start at once; a new action token comes when the market closes. */
function study(game: Game, techId: TechId): Game {
  const learned = updatePlayer(game, game.active, (p) => {
    const next = { ...p, lore: p.lore - TECHS[techId].cost, techs: [...p.techs, techId], studied: p.studied + 1 };
    const s = stats(next);
    return { ...next, tokens: { ...next.tokens, fleet: s.fleet, strategy: s.strategy } };
  });
  return { ...learned, turn: learned.turn + 1 };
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
  let next: Game = { ...game, phase: 'sail', shopping: [], active: firstSeat(game, game.year) };
  for (const p of game.players) {
    if (p.out) continue;
    // Tokens come back once the market closes, so a technology studied there counts this year.
    const s = stats(p);
    next = drawCards(next, p.id, Math.max(1, s.hand + p.omens.draw));
    next = updatePlayer(next, p.id, (q) => ({
      ...q,
      tokens: { action: Math.max(1, s.action + q.omens.tokens), fleet: s.fleet, strategy: s.strategy },
      omens: { tokens: 0, draw: 0 },
    }));
  }
  // Someone with nothing to do at all is skipped.
  return canAct(next, next.players[next.active]!) ? next : endTurn(next);
}
