import { fight, NO_EDGE, type Battle, type Edge } from './battle';
import { CARDS, marketDeck, starterKinds, type Card, type CardKind } from './cards';
import { TALES, type EventRecord } from './events';
import { FACTIONS, type FactionId, type Tokens } from './factions';
import { CENTER, hexDistance, hexKey, type Hex } from './hex';
import { generateMap, ISLANDS, type GameMap } from './map';
import { OBJECTIVE_IDS, OBJECTIVES, type Board, type ObjectiveId } from './objectives';
import { createRng, hashSeed, type Rng } from './rng';

export type { Card } from './cards';

/** A player's place in `Game.players`. */
export type PlayerId = number;

export interface Ship {
  readonly id: number;
  readonly owner: PlayerId;
  readonly hex: Hex;
}

/** Where a player's new ships appear. Everyone starts with one; Harbour Deeds found more. */
export interface Port {
  readonly owner: PlayerId;
  readonly hex: Hex;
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
  /** Out until the next year. */
  readonly passed: boolean;
  /** True once the faction action has been used this year. */
  readonly factionActionUsed: boolean;
  readonly hand: readonly Card[];
  /** The draw pile, top first. */
  readonly deck: readonly Card[];
  /** Played, pledged, bought and unplayed cards, until the draw pile runs out and they are shuffled back in. */
  readonly discard: readonly Card[];
  readonly omens: Omens;
  /** Objectives this player has accomplished. Each is worth one victory point. */
  readonly scored: readonly ObjectiveId[];
}

/** Rival ships have met and each side is choosing a battle card. The dice wait until all have chosen. */
export interface Standoff {
  readonly hex: Hex;
  /** The card each side has pledged, by player id: null for none. A missing entry means still choosing. */
  readonly pledges: Readonly<Record<PlayerId, number | null>>;
  /** Whether the turn ends after the fight: not when a card launched the ship. */
  readonly endsTurn: boolean;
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
  readonly by: 'points' | 'sinking';
}

/**
 * The whole game as plain data. Only applyAction makes a new one.
 * A year is played in two phases: 'sail', when players take turns at sea, then 'market', when they take turns buying.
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
  /** Any number of ships sail to one neighbouring tile, for one action token. */
  | { readonly type: 'move'; readonly shipIds: readonly number[]; readonly to: Hex }
  /** One ship makes the faction's special move, for one action token. */
  | { readonly type: 'faction'; readonly shipId: number; readonly to: Hex }
  /** A new ship in one of the player's ports, for one action token and some coins. */
  | { readonly type: 'build'; readonly at: Hex }
  /** Plays a 'turn' card, on a tile if it needs one. Free: the turn goes on. */
  | { readonly type: 'card'; readonly cardId: number; readonly at?: Hex }
  /** A battle card, or none, for the battle about to be fought. */
  | { readonly type: 'pledge'; readonly cardId: number | null }
  /** Sits out the rest of the year. */
  | { readonly type: 'pass' }
  /** Buys a card from the market into the discard pile. */
  | { readonly type: 'buy'; readonly cardId: number }
  /** Stops buying for this year. */
  | { readonly type: 'done' };

/** A ship and a tile it could sail to. */
export interface Route {
  readonly shipId: number;
  readonly to: Hex;
}

export const BUILD_COST = 2;
export const WIN_POINTS = 3;
export const START_COINS = 1;
export const HAND_SIZE = 5;
export const MARKET_SIZE = 5;
/** How often an event at year's end is a blessing rather than a curse. */
const BLESSING_ODDS = 0.5;

export function newGame(seed: number): Game {
  const map = generateMap(seed);
  const [home, away] = startingHexes(map);
  const rng = createRng(hashSeed(seed, 0xdec));
  let nextCardId = 1;
  const player = (id: PlayerId, controller: Player['controller'], faction: FactionId): Player => {
    const cards = rng.shuffle(starterKinds(faction)).map((kind) => ({ id: nextCardId++, kind }));
    return {
      id,
      controller,
      faction,
      tokens: FACTIONS[faction].tokens,
      coins: START_COINS,
      passed: false,
      factionActionUsed: false,
      hand: cards.slice(0, HAND_SIZE),
      deck: cards.slice(HAND_SIZE),
      discard: [],
      omens: { tokens: 0, draw: 0 },
      scored: [],
    };
  };
  const players = [player(0, 'human', 'lantern'), player(1, 'ai', 'tithe')];
  const ships: Ship[] = [
    { id: 1, owner: 0, hex: home },
    { id: 2, owner: 1, hex: away },
  ];
  const supply = marketDeck(rng, nextCardId);
  // The first objective should take some doing: nobody starts out meeting it.
  const order = rng.shuffle(OBJECTIVE_IDS);
  const first = order.findIndex((id) => players.every((p) => !OBJECTIVES[id].isMet({ map, ships }, p.id)));
  const objectives = [order[first]!, ...order.filter((_, i) => i !== first)];
  return {
    map,
    year: 1,
    phase: 'sail',
    turn: 0,
    active: 0,
    players,
    ports: [
      { owner: 0, hex: home },
      { owner: 1, hex: away },
    ],
    ships,
    nextShipId: 3,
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

/** Open sea on the rim: the southernmost tile, and the one farthest from it. */
function startingHexes(map: GameMap): [Hex, Hex] {
  const south = ({ q, r }: Hex) => r + q / 2;
  const rim = map.tiles
    .filter((t) => t.terrain === 'sea' && hexDistance(t.hex, CENTER) === map.radius)
    .map((t) => t.hex)
    .sort((a, b) => south(b) - south(a));
  const home = rim[0]!;
  // The last tile wins ties, so the rival starts as far north as it can.
  const away = rim.reduce((best, hex) => (hexDistance(hex, home) >= hexDistance(best, home) ? hex : best));
  return [home, away];
}

export const victoryPoints = (player: Player): number => player.scored.length;

const sameHex = (a: Hex, b: Hex): boolean => hexKey(a) === hexKey(b);

export const portsOf = (game: Game, player: PlayerId): Hex[] =>
  game.ports.filter((p) => p.owner === player).map((p) => p.hex);

export const isIslandAt = (map: GameMap, hex: Hex): boolean =>
  ISLANDS.has(map.tiles.find((t) => sameHex(t.hex, hex))?.terrain ?? 'sea');

/** Islands where `player` has a ship: each pays a coin at the end of the year. */
export function islandsHeld(board: Board, player: PlayerId): Hex[] {
  const held = board.ships.filter((s) => s.owner === player && isIslandAt(board.map, s.hex)).map((s) => s.hex);
  return [...new Map(held.map((h) => [hexKey(h), h])).values()];
}

/** The other player, in a game of two. */
export const rivalOf = (game: Game, player: PlayerId): Player => game.players.find((p) => p.id !== player)!;

/** Who the game is waiting for: a side still choosing a battle card, or else whoever's turn it is. */
export function toAct(game: Game): PlayerId {
  const { standoff } = game;
  if (!standoff) return game.active;
  const sides = [game.active, ...game.players.map((p) => p.id).filter((id) => id !== game.active)];
  return sides.find((id) => !(id in standoff.pledges)) ?? game.active;
}

/** How many more ships a player (by default the active one) may bring to a tile. */
export function roomAt(game: Game, hex: Hex, player: PlayerId = game.active): number {
  const here = game.ships.filter((s) => s.owner === player && sameHex(s.hex, hex)).length;
  return game.players[player]!.tokens.fleet - here;
}

const atSea = (game: Game): boolean => !game.result && !game.standoff && game.phase === 'sail';
const hasToken = (player: Player): boolean => !player.passed && player.tokens.action > 0;

/** Where each of the active player's ships can go, by sailing or by the faction action. */
export function routes(game: Game, by: 'move' | 'faction'): Route[] {
  const player = game.players[game.active]!;
  const special = FACTIONS[player.faction].action;
  if (!atSea(game) || !hasToken(player)) return [];
  if (by === 'faction' && (!special || player.factionActionUsed)) return [];
  const range = by === 'faction' ? special!.range : 1;
  const islandsOnly = by === 'faction' && special!.toIslands;
  const open = game.map.tiles
    .filter((t) => !islandsOnly || ISLANDS.has(t.terrain))
    .map((t) => t.hex)
    .filter((hex) => roomAt(game, hex) > 0);
  return game.ships
    .filter((ship) => ship.owner === game.active)
    .flatMap((ship) =>
      open.filter((to) => hexDistance(ship.hex, to) === range).map((to) => ({ shipId: ship.id, to })),
    );
}

/** Ports where the active player could build a ship now. */
export function buildSites(game: Game): Hex[] {
  const player = game.players[game.active]!;
  if (!atSea(game) || !hasToken(player) || player.coins < BUILD_COST) return [];
  return portsOf(game, player.id).filter((hex) => roomAt(game, hex) > 0);
}

/**
 * The tiles a card can be played on, for `player` on their turn: null if it needs no tile, and an empty list if it
 * cannot be played at all.
 */
export function cardTargets(game: Game, player: PlayerId, card: Card): Hex[] | null {
  const info = CARDS[card.kind];
  if (info.when !== 'turn') return [];
  const effect = info.effect!;
  if (effect.port) {
    const own = game.ships.filter((s) => s.owner === player).map((s) => s.hex);
    const free = own.filter((hex) => !game.ports.some((p) => sameHex(p.hex, hex)));
    return [...new Map(free.map((h) => [hexKey(h), h])).values()];
  }
  if (effect.ship) return portsOf(game, player).filter((hex) => roomAt(game, hex, player) > 0);
  // A card that only steals is wasted on an empty purse.
  if (effect.steal && !effect.coins && rivalOf(game, player).coins === 0) return [];
  return null;
}

const playable = (game: Game, player: PlayerId, card: Card): boolean => cardTargets(game, player, card)?.length !== 0;

/** Whether a player has anything left to do this year at sea. */
function canAct(game: Game, player: Player): boolean {
  return !player.passed && (player.tokens.action > 0 || player.hand.some((c) => playable(game, player.id, c)));
}

const battleCards = (player: Player): Card[] => player.hand.filter((c) => CARDS[c.kind].when === 'battle');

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
    case 'faction':
      return routes(game, 'faction').some((r) => r.shipId === action.shipId && sameHex(r.to, action.to));
    case 'build':
      return buildSites(game).some((hex) => sameHex(hex, action.at));
    case 'card': {
      const card = player.hand.find((c) => c.id === action.cardId);
      if (!card || player.passed) return false;
      const targets = cardTargets(game, player.id, card);
      if (targets === null) return true;
      return action.at !== undefined && targets.some((hex) => sameHex(hex, action.at!));
    }
    case 'pass':
      return true;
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
  if (info.effect?.port) return 'You need a ship on a tile without a port.';
  if (info.effect?.ship) return 'Your ports are full.';
  return 'Your rival has no coins to take.';
}

/** Plays an action and moves the game on. Throws if the rules forbid it. */
export function applyAction(before: Game, action: Action): Game {
  if (!isLegal(before, action)) throw new Error(`Illegal action: ${JSON.stringify(action)}`);
  const game: Game = { ...before, battle: null, yearEnd: null };
  const spend = (p: Player): Player => ({ ...p, tokens: { ...p.tokens, action: p.tokens.action - 1 } });
  switch (action.type) {
    case 'move':
      return arrive(sail(updatePlayer(game, game.active, spend), action.shipIds, action.to), action.to, true);
    case 'faction': {
      const special = FACTIONS[game.players[game.active]!.faction].action!;
      const used = updatePlayer(game, game.active, (p) => ({ ...spend(p), factionActionUsed: true }));
      const moved = sail(used, [action.shipId], action.to);
      return arrive(special.levy > 0 ? steal(moved, game.active, special.levy) : moved, action.to, true);
    }
    case 'build': {
      const paid = updatePlayer(game, game.active, (p) => ({ ...spend(p), coins: p.coins - BUILD_COST }));
      return arrive(launch(paid, game.active, action.at), action.at, true);
    }
    case 'card':
      return playCard(game, action.cardId, action.at);
    case 'pledge': {
      const { standoff } = game;
      const who = toAct(game);
      return settle({ ...game, standoff: { ...standoff!, pledges: { ...standoff!.pledges, [who]: action.cardId } } });
    }
    case 'pass':
      return endTurn(updatePlayer(game, game.active, (p) => ({ ...p, passed: true })));
    case 'buy':
      return buy(game, action.cardId);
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
  const ship: Ship = { id: game.nextShipId, owner, hex };
  return { ...game, ships: [...game.ships, ship], nextShipId: ship.id + 1 };
}

/** Moves up to `amount` coins from the rival to `thief`. */
function steal(game: Game, thief: PlayerId, amount: number): Game {
  const victim = rivalOf(game, thief);
  const taken = Math.min(amount, victim.coins);
  const robbed = updatePlayer(game, victim.id, (p) => ({ ...p, coins: p.coins - taken }));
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

/** Plays a turn card from the active player's hand. The turn goes on unless there is nothing left to do. */
function playCard(before: Game, cardId: number, at: Hex | undefined): Game {
  const me = before.active;
  const card = before.players[me]!.hand.find((c) => c.id === cardId)!;
  const effect = CARDS[card.kind].effect!;
  let game = updatePlayer(before, me, (p) => ({
    ...p,
    hand: p.hand.filter((c) => c.id !== cardId),
    discard: [...p.discard, card],
  }));
  const islands = islandsHeld(game, me).length;
  const gain = (effect.coins ?? 0) + (effect.coinsPerIsland ?? 0) * islands;
  game = updatePlayer(game, me, (p) => ({
    ...p,
    coins: p.coins + gain,
    tokens: { ...p.tokens, action: p.tokens.action + (effect.tokens ?? 0) },
  }));
  if (effect.steal) game = steal(game, me, effect.steal);
  if (effect.draw) game = drawCards(game, me, effect.draw);
  if (effect.port) game = { ...game, ports: [...game.ports, { owner: me, hex: at! }] };
  if (effect.ship) return arrive(launch(game, me, at!), at!, false);
  return goOn(game);
}

/** After a free action: the same player goes on, unless there is nothing left for them to do. */
const goOn = (game: Game): Game => (canAct(game, game.players[game.active]!) ? game : endTurn(game));

/** After ships come to `hex`: a standoff if rivals share it, or else the turn ends or goes on. */
function arrive(game: Game, hex: Hex, endsTurn: boolean): Game {
  const sides = new Set(game.ships.filter((s) => sameHex(s.hex, hex)).map((s) => s.owner));
  if (sides.size < 2) return endsTurn ? endTurn(game) : goOn(game);
  // Sides with nothing to play have nothing to choose.
  const pledges = Object.fromEntries(
    [...sides].filter((id) => battleCards(game.players[id]!).length === 0).map((id) => [id, null]),
  );
  return settle({ ...game, standoff: { hex, pledges, endsTurn } });
}

const edgeOf = (kind: CardKind | null): Edge => ({ ...NO_EDGE, ...(kind ? CARDS[kind].edge : {}) });

/** Fights the standoff once every side has pledged. Pledged cards go to the discard pile. */
function settle(game: Game): Game {
  const { standoff } = game;
  if (!standoff) return game;
  const combatants = game.ships.filter((s) => sameHex(s.hex, standoff.hex));
  const sides = [...new Set(combatants.map((s) => s.owner))];
  if (sides.some((id) => !(id in standoff.pledges))) return game;

  const pledged = (p: Player) => p.hand.find((c) => c.id === standoff.pledges[p.id]);
  const cards: Record<PlayerId, CardKind | null> = Object.fromEntries(
    sides.map((id) => [id, pledged(game.players[id]!)?.kind ?? null]),
  );
  const edges = Object.fromEntries(sides.map((id) => [id, edgeOf(cards[id]!)]));
  const battle = fight(standoff.hex, combatants, createRng(hashSeed(game.map.seed, game.turn, 0xd10)), edges, cards);

  const sunk = new Set(battle.throws.flatMap((t) => t.sunk));
  const ships = game.ships.filter((s) => !sunk.has(s.id));
  const players = game.players.map((p) => {
    const card = pledged(p);
    return card ? { ...p, hand: p.hand.filter((c) => c !== card), discard: [...p.discard, card] } : p;
  });
  const alive = players.filter((p) => ships.some((s) => s.owner === p.id));
  const result: Result | null = alive.length > 1 ? null : { winner: alive[0]?.id ?? null, by: 'sinking' };
  const after = { ...game, ships, players, battle, standoff: null, result };
  return standoff.endsTurn || result ? endTurn(after) : goOn(after);
}

/** Most points, then most coins, then most ships. Null if still level. */
function leader(game: Game, players: readonly Player[]): PlayerId | null {
  const standing = (p: Player) => [victoryPoints(p), p.coins, game.ships.filter((s) => s.owner === p.id).length];
  const ranked = [...players].sort((a, b) => {
    const [x, y] = [standing(a), standing(b)];
    return y[0]! - x[0]! || y[1]! - x[1]! || y[2]! - x[2]!;
  });
  const [first, second] = ranked.map(standing);
  return first!.every((v, i) => v === second![i]) ? null : ranked[0]!.id;
}

/** Finds who acts next, ending the year if nobody can. */
function endTurn(before: Game): Game {
  const game = { ...before, turn: before.turn + 1 };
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
  const income = game.players.map((p) => islandsHeld(game, p.id).length);
  const scored = game.players.map(
    (p) => game.revealed.find((id) => !p.scored.includes(id) && OBJECTIVES[id].isMet(game, p.id)) ?? null,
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
  if (Math.max(...next.players.map(victoryPoints)) >= WIN_POINTS) {
    const result: Result = { winner: leader(next, next.players), by: 'points' };
    return { ...next, result, yearEnd: { ...report, revealed: null, event: null } };
  }

  const hero = next.players.find((p) => p.controller === 'human');
  let event: EventRecord | null = null;
  if (hero && next.ships.some((s) => s.owner === hero.id)) [next, event] = tellTale(next, hero.id);

  const revealed = next.hidden[0] ?? null;
  const year = game.year + 1;
  const players = next.players.map(
    (p): Player => ({
      ...p,
      hand: [],
      discard: [...p.discard, ...p.hand],
      passed: false,
      factionActionUsed: false,
      tokens: { ...p.tokens, action: Math.max(1, FACTIONS[p.faction].tokens.action + p.omens.tokens) },
      omens: { ...p.omens, tokens: 0 },
    }),
  );
  // The player who goes first next year buys first.
  const first = (year - 1) % players.length;
  return {
    ...next,
    players,
    year,
    phase: 'market',
    active: first,
    shopping: players.map((p) => p.id),
    revealed: revealed ? [...next.revealed, revealed] : next.revealed,
    hidden: revealed ? next.hidden.slice(1) : next.hidden,
    yearEnd: { ...report, revealed, event },
  };
}

/** Picks one tile where the player has a ship, and lets its terrain decide their luck. */
function tellTale(game: Game, hero: PlayerId): [Game, EventRecord] {
  const rng = rngFor(game, 0x7a1e);
  const tiles = [...new Map(game.ships.filter((s) => s.owner === hero).map((s) => [hexKey(s.hex), s.hex])).values()];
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
      const after = steal(game, rivalOf(game, hero).id, effect.amount);
      const lost = purse - after.players[hero]!.coins;
      return record(after, lost > 0 ? `Your rival gains ${coins(lost)} of yours.` : 'Your hold was empty, so they got nothing.');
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

/** Takes a card out of the market and turns the next one face up in its place. */
function restock(game: Game, cardId: number): Game {
  const index = game.market.findIndex((c) => c.id === cardId);
  const market = [...game.market];
  if (game.supply.length > 0) market.splice(index, 1, game.supply[0]!);
  else market.splice(index, 1);
  return { ...game, market, supply: game.supply.slice(1) };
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

const leaveMarket = (game: Game): Game =>
  nextShopper({ ...game, turn: game.turn + 1, shopping: game.shopping.filter((id) => id !== game.active) });

/** Passes the market to the next player still buying, or closes it and starts the year. */
function nextShopper(game: Game): Game {
  const count = game.players.length;
  for (let step = 1; step <= count; step++) {
    const id = (game.active + step) % count;
    if (game.shopping.includes(id)) return { ...game, active: id };
  }
  let next: Game = { ...game, phase: 'sail', shopping: [], active: (game.year - 1) % count };
  for (const p of game.players) {
    next = drawCards(next, p.id, Math.max(1, HAND_SIZE + p.omens.draw));
    next = updatePlayer(next, p.id, (q) => ({ ...q, omens: { ...q.omens, draw: 0 } }));
  }
  // Someone with nothing to do at all is skipped.
  return canAct(next, next.players[next.active]!) ? next : endTurn(next);
}
