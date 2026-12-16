import { fight, type Battle } from './battle';
import { FACTIONS, type FactionId, type Tokens } from './factions';
import { CENTER, hexDistance, hexKey, type Hex } from './hex';
import { generateMap, type GameMap } from './map';
import { OBJECTIVES, type ObjectiveId } from './objectives';
import { createRng, hashSeed } from './rng';

/** A player's place in `Game.players`, which is also the turn order. */
export type PlayerId = number;

export interface Ship {
  readonly id: number;
  readonly owner: PlayerId;
  readonly hex: Hex;
}

/** Where a player's new ships appear. */
export interface Port {
  readonly owner: PlayerId;
  readonly hex: Hex;
}

/** Every card does the same for now: it launches a ship from its owner's port. */
export interface Card {
  readonly id: number;
}

export interface Player {
  readonly id: PlayerId;
  readonly controller: 'human' | 'ai';
  readonly faction: FactionId;
  readonly tokens: Tokens;
  /** Out until the next round. */
  readonly passed: boolean;
  /** True once the faction action has been used this round. */
  readonly factionActionUsed: boolean;
  readonly hand: readonly Card[];
  /** Objectives this player has accomplished. Each is worth one victory point. */
  readonly scored: readonly ObjectiveId[];
}

/** The whole game as plain data. Only applyAction makes a new one. */
export interface Game {
  readonly map: GameMap;
  readonly round: number;
  /** Turns taken since the start, by anyone. */
  readonly turn: number;
  /** Whose turn it is. */
  readonly active: PlayerId;
  readonly players: readonly Player[];
  readonly ports: readonly Port[];
  readonly ships: readonly Ship[];
  readonly nextShipId: number;
  /** The fight the last action caused, if any. */
  readonly battle: Battle | null;
  /** Set once a side has no ships left. Nobody wins if the last ships sink together. */
  readonly result: { readonly winner: PlayerId | null } | null;
}

/** The one thing a player does on their turn. */
export type Action =
  /** Any number of ships sail to one neighbouring tile, for one action token. */
  | { readonly type: 'move'; readonly shipIds: readonly number[]; readonly to: Hex }
  /** One ship makes the faction's special move, for one action token. */
  | { readonly type: 'faction'; readonly shipId: number; readonly to: Hex }
  /** A new ship in the player's port, for one action token. */
  | { readonly type: 'build' }
  /** Discards a card for its effect. Costs the turn, but no token. */
  | { readonly type: 'card'; readonly cardId: number }
  /** Sits out the rest of the round. */
  | { readonly type: 'pass' };

/** A ship and a tile it could sail to. */
export interface Route {
  readonly shipId: number;
  readonly to: Hex;
}

const HAND_SIZE = 5;

export function newGame(seed: number): Game {
  const map = generateMap(seed);
  const [home, away] = startingHexes(map);
  const player = (id: PlayerId, controller: Player['controller'], faction: FactionId): Player => ({
    id,
    controller,
    faction,
    tokens: FACTIONS[faction].tokens,
    passed: false,
    factionActionUsed: false,
    hand: Array.from({ length: HAND_SIZE }, (_, i) => ({ id: i + 1 })),
    scored: [],
  });
  return {
    map,
    round: 1,
    turn: 0,
    active: 0,
    players: [player(0, 'human', 'lantern'), player(1, 'ai', 'tithe')],
    ports: [
      { owner: 0, hex: home },
      { owner: 1, hex: away },
    ],
    ships: [
      { id: 1, owner: 0, hex: home },
      { id: 2, owner: 1, hex: away },
    ],
    nextShipId: 3,
    battle: null,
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

const canAct = (player: Player): boolean => !player.passed && player.tokens.action > 0;

const sameHex = (a: Hex, b: Hex): boolean => hexKey(a) === hexKey(b);

export const portOf = (game: Game, player: PlayerId): Hex => game.ports.find((p) => p.owner === player)!.hex;

/** How many more ships the active player may bring to a tile. */
export function roomAt(game: Game, hex: Hex): number {
  const here = game.ships.filter((s) => s.owner === game.active && sameHex(s.hex, hex)).length;
  return game.players[game.active]!.tokens.fleet - here;
}

/** Where each of the active player's ships can go, by sailing or by the faction action. */
export function routes(game: Game, by: 'move' | 'faction'): Route[] {
  const player = game.players[game.active]!;
  const special = FACTIONS[player.faction].action;
  if (game.result || !canAct(player)) return [];
  if (by === 'faction' && (!special || player.factionActionUsed)) return [];
  const range = by === 'faction' ? special!.range : 1;
  const open = game.map.tiles.map((t) => t.hex).filter((hex) => roomAt(game, hex) > 0);
  return game.ships
    .filter((ship) => ship.owner === game.active)
    .flatMap((ship) =>
      open.filter((to) => hexDistance(ship.hex, to) === range).map((to) => ({ shipId: ship.id, to })),
    );
}

/** Whether the active player may act and has room in port for another ship. */
const canLaunch = (game: Game): boolean =>
  !game.result && canAct(game.players[game.active]!) && roomAt(game, portOf(game, game.active)) > 0;

export function isLegal(game: Game, action: Action): boolean {
  if (game.result) return false;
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
      return canLaunch(game);
    case 'card':
      return canLaunch(game) && game.players[game.active]!.hand.some((c) => c.id === action.cardId);
    case 'pass':
      return true;
  }
}

/** Plays the active player's turn and hands over to the next. Throws if the rules forbid it. */
export function applyAction(before: Game, action: Action): Game {
  if (!isLegal(before, action)) throw new Error(`Illegal action: ${JSON.stringify(action)}`);
  const game: Game = { ...before, battle: null };
  const spend = (p: Player): Player => ({ ...p, tokens: { ...p.tokens, action: p.tokens.action - 1 } });
  switch (action.type) {
    case 'move':
      return endTurn(sail(updateActive(game, spend), action.shipIds, action.to));
    case 'faction':
      return endTurn(
        sail(updateActive(game, (p) => ({ ...spend(p), factionActionUsed: true })), [action.shipId], action.to),
      );
    case 'build':
      return endTurn(launch(updateActive(game, spend)));
    case 'card':
      return endTurn(
        launch(updateActive(game, (p) => ({ ...p, hand: p.hand.filter((c) => c.id !== action.cardId) }))),
      );
    case 'pass':
      return endTurn(updateActive(game, (p) => ({ ...p, passed: true })));
  }
}

const updateActive = (game: Game, change: (player: Player) => Player): Game => ({
  ...game,
  players: game.players.map((p) => (p.id === game.active ? change(p) : p)),
});

const sail = (game: Game, shipIds: readonly number[], to: Hex): Game =>
  resolveBattle({ ...game, ships: game.ships.map((s) => (shipIds.includes(s.id) ? { ...s, hex: to } : s)) }, to);

function launch(game: Game): Game {
  const hex = portOf(game, game.active);
  const ship: Ship = { id: game.nextShipId, owner: game.active, hex };
  return resolveBattle({ ...game, ships: [...game.ships, ship], nextShipId: ship.id + 1 }, hex);
}

/** Fights it out if rival ships now share `hex`, and ends the game if a side is wiped out. */
function resolveBattle(game: Game, hex: Hex): Game {
  const combatants = game.ships.filter((s) => sameHex(s.hex, hex));
  if (new Set(combatants.map((s) => s.owner)).size < 2) return game;
  const battle = fight(hex, combatants, createRng(hashSeed(game.map.seed, game.turn, 0xd10)));
  const sunk = new Set(battle.throws.flatMap((t) => t.sunk));
  const ships = game.ships.filter((s) => !sunk.has(s.id));
  const alive = game.players.filter((p) => ships.some((s) => s.owner === p.id));
  return { ...game, ships, battle, result: alive.length > 1 ? null : { winner: alive[0]?.id ?? null } };
}

/** Scores the active player, then finds who acts next, starting a new round if nobody can. */
function endTurn(before: Game): Game {
  const game = updateActive({ ...before, turn: before.turn + 1 }, (p) => ({
    ...p,
    scored: [
      ...p.scored,
      ...Object.values(OBJECTIVES)
        .filter((o) => !p.scored.includes(o.id) && o.isMet(before, p.id))
        .map((o) => o.id),
    ],
  }));
  if (game.result) return game;

  const count = game.players.length;
  for (let step = 1; step <= count; step++) {
    const next = game.players[(game.active + step) % count]!;
    if (canAct(next)) return { ...game, active: next.id };
  }
  return {
    ...game,
    round: game.round + 1,
    active: 0,
    players: game.players.map((p) => ({
      ...p,
      passed: false,
      factionActionUsed: false,
      tokens: { ...p.tokens, action: FACTIONS[p.faction].tokens.action },
    })),
  };
}
