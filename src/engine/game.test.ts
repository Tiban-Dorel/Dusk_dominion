import { describe, expect, it } from 'vitest';
import { chooseAction, targetOf } from './ai';
import { CARDS, MARKET_KINDS, type Card, type CardKind } from './cards';
import { TALES } from './events';
import {
  applyAction, BUILD_COST, cardProblem, cardTargets, HAND_SIZE, isLegal, newGame, portsOf, routes, toAct,
  victoryPoints, WIN_POINTS, type Action, type Game, type PlayerId,
} from './game';
import type { Terrain } from './map';
import { CENTER, hexDistance, hexKey, hexNeighbors, type Hex } from './hex';
import { ISLANDS } from './map';
import { OBJECTIVE_IDS, OBJECTIVES, type ObjectiveId } from './objectives';

const at = (q: number, r: number): Hex => ({ q, r });
const sail = (game: Game): Game => {
  const { shipId, to } = routes(game, 'move')[0]!;
  return applyAction(game, { type: 'move', shipIds: [shipId], to });
};
const sailTo = (game: Game, to: Hex, ...shipIds: number[]) => applyAction(game, { type: 'move', shipIds, to });
const pass = (game: Game) => applyAction(game, { type: 'pass' });
const portOf = (game: Game, player: PlayerId) => portsOf(game, player)[0]!;
const build = (game: Game) => applyAction(game, { type: 'build', at: portOf(game, game.active) });
/** Replaces the fleets: [owner, hex] pairs, with ids from 1. */
const withShips = (game: Game, ...ships: [number, Hex][]): Game => ({
  ...game,
  ships: ships.map(([owner, hex], i) => ({ id: i + 1, owner, hex, troops: 0, plated: false })),
  nextShipId: ships.length + 1,
});
/** Changes one player. */
const edit = (game: Game, id: PlayerId, change: Partial<Game['players'][number]>): Game => ({
  ...game,
  players: game.players.map((p) => (p.id === id ? { ...p, ...change } : p)),
});
const hand = (...kinds: CardKind[]): Card[] => kinds.map((kind, i) => ({ id: 100 + i, kind }));
const count = (game: Game, owner: number) => game.ships.filter((s) => s.owner === owner).length;
const coins = (game: Game) => game.players.map((p) => p.coins);
/** A new game with no cards anywhere, so turns go by tokens alone. */
const fresh = (seed: number): Game =>
  edit(edit(newGame(seed), 0, { hand: [], deck: [] }), 1, { hand: [], deck: [] });
/** Both players pass until the year is over. The market stays open. */
const endYear = (game: Game) => {
  const year = game.year;
  while (game.year === year && !game.result) game = pass(game);
  return game;
};
const closeMarket = (game: Game) => {
  while (game.phase === 'market' && !game.result) game = applyAction(game, { type: 'done' });
  return game;
};
const finishYear = (game: Game) => closeMarket(endYear(game));
const islandsOf = (game: Game) => game.map.tiles.filter((t) => ISLANDS.has(t.terrain)).map((t) => t.hex);
const seaOf = (game: Game) => game.map.tiles.filter((t) => t.terrain === 'sea').map((t) => t.hex);

describe('setup', () => {
  it('gives each side a port on open sea with a ship in it, on opposite sides of every map', () => {
    for (let seed = 0; seed < 300; seed++) {
      const { map, ships, ports } = newGame(seed);
      expect(ships.map((s) => s.hex)).toEqual(ports.map((p) => p.hex));
      for (const { hex } of ports) {
        expect(map.tiles.find((t) => hexKey(t.hex) === hexKey(hex))?.terrain).toBe('sea');
        expect(hexDistance(hex, CENTER)).toBe(map.radius);
      }
      expect(hexDistance(ports[0]!.hex, ports[1]!.hex)).toBeGreaterThanOrEqual(4);
    }
  });

  it('deals five of ten starting cards and a coin each, and turns one objective that nobody already meets', () => {
    for (let seed = 0; seed < 100; seed++) {
      const game = newGame(seed);
      for (const p of game.players) {
        expect([p.hand.length, p.deck.length, p.discard.length, p.coins]).toEqual([HAND_SIZE, 5, 0, 1]);
        const kinds = [...p.hand, ...p.deck].map((c) => c.kind).sort();
        const faction = p.faction === 'lantern' ? 'wisp' : 'ledger';
        expect(kinds).toEqual([...Array(7).fill('charter'), 'conduct', 'marque', faction].sort());
      }
      expect(game.market).toHaveLength(5);
      expect(game.revealed).toHaveLength(1);
      expect(new Set([...game.revealed, ...game.hidden])).toEqual(new Set(OBJECTIVE_IDS));
      for (const p of game.players) expect(OBJECTIVES[game.revealed[0]!].isMet(game, p.id)).toBe(false);
      const ids = [...game.market, ...game.supply, ...game.players.flatMap((p) => [...p.hand, ...p.deck])].map((c) => c.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(Math.max(...ids)).toBeLessThan(game.nextCardId);
    }
  });
});

describe('sailing', () => {
  it('moves one tile for one token, leaving the old state alone', () => {
    const before = fresh(12);
    const after = sail(before);
    expect(hexDistance(before.ships[0]!.hex, after.ships[0]!.hex)).toBe(1);
    expect(after.players[0]!.tokens.action).toBe(2);
    expect(before).toEqual(fresh(12));
  });

  it('moves several ships from different tiles together for one token', () => {
    const game = withShips(fresh(12), [0, at(0, 2)], [0, at(1, 1)], [0, at(0, 2)], [1, at(0, -3)]);
    const after = sailTo(game, at(0, 1), 1, 2, 3);
    expect(after.ships.slice(0, 3).every((s) => hexKey(s.hex) === '0,1')).toBe(true);
    expect(after.players[0]!.tokens.action).toBe(2);
  });

  it('refuses moves that break the rules', () => {
    const game = withShips(fresh(12), [0, at(0, 2)], [0, at(2, 0)], [1, at(0, -3)]);
    const bad: [string, number[], Hex][] = [
      ['nobody', [], at(0, 1)],
      ['the same ship twice', [1, 1], at(0, 1)],
      ['too far', [1], at(0, 0)],
      ['one of two too far', [1, 2], at(0, 1)],
      ['staying put', [1], at(0, 2)],
      ['off the map', [2], at(4, 0)],
      ['a rival ship', [3], at(0, -2)],
      ['an unknown ship', [9], at(0, 1)],
    ];
    for (const [why, shipIds, to] of bad) {
      expect(isLegal(game, { type: 'move', shipIds, to }), why).toBe(false);
    }
    expect(() => sailTo(game, at(0, 0), 1)).toThrow();
  });

  it('keeps each side within its fleet pool on a tile', () => {
    const game = withShips(fresh(12), [0, at(0, 1)], [0, at(0, 1)], [0, at(0, 2)], [0, at(0, 2)], [1, at(0, -3)]);
    expect(isLegal(game, { type: 'move', shipIds: [3], to: at(0, 1) })).toBe(true);
    expect(isLegal(game, { type: 'move', shipIds: [3, 4], to: at(0, 1) })).toBe(false);
  });
});

describe('faction actions', () => {
  const special = (game: Game) => applyAction(game, { type: 'faction', ...routes(game, 'faction')[0]! });

  it('Wisplight sails one ship exactly two tiles for a token, once per year', () => {
    const game = fresh(12);
    let after = special(game);
    expect(hexDistance(game.ships[0]!.hex, after.ships[0]!.hex)).toBe(2);
    expect(after.players[0]!.tokens.action).toBe(2);
    after = pass(after);
    expect(routes(after, 'faction')).toEqual([]);
    after = finishYear(after);
    expect(after.year).toBe(2);
    // The rival goes first in year 2.
    expect(routes(pass(after), 'faction').length).toBeGreaterThan(0);
  });

  it('Collect the Tithe sails one tile onto an island only, and takes a coin', () => {
    const start = pass(fresh(12));
    const island = islandsOf(start).find((hex) => hexNeighbors(hex).some((n) => seaOf(start).some((s) => hexKey(s) === hexKey(n))))!;
    const from = hexNeighbors(island).find((n) => seaOf(start).some((s) => hexKey(s) === hexKey(n)))!;
    const game = withShips(start, [0, portOf(start, 0)], [1, from]);
    const options = routes(game, 'faction');
    expect(options.length).toBeGreaterThan(0);
    for (const r of options) {
      expect(ISLANDS.has(game.map.tiles.find((t) => hexKey(t.hex) === hexKey(r.to))!.terrain)).toBe(true);
      expect(hexDistance(r.to, from)).toBe(1);
    }
    const after = applyAction(game, { type: 'faction', shipId: 2, to: island });
    expect(coins(after)).toEqual([0, 2]);
    expect(after.players[1]!.factionActionUsed).toBe(true);
  });
});

describe('building', () => {
  it('costs a token and two coins, and needs room in port', () => {
    const rich = edit(fresh(12), 0, { coins: 10 });
    let game = build(rich);
    expect(game.ships.at(-1)).toEqual({ id: 3, owner: 0, hex: portOf(game, 0), troops: 0, plated: false });
    expect(game.players[0]!.tokens.action).toBe(2);
    expect(game.players[0]!.coins).toBe(10 - BUILD_COST);
    game = build(pass(game));
    expect(count(game, 0)).toBe(3);
    expect(isLegal(pass(game), { type: 'build', at: portOf(game, 0) })).toBe(false);
  });

  it('is refused without the coins, or away from a port of your own', () => {
    const game = fresh(12);
    expect(isLegal(game, { type: 'build', at: portOf(game, 0) })).toBe(false);
    const rich = edit(game, 0, { coins: BUILD_COST });
    expect(isLegal(rich, { type: 'build', at: portOf(game, 0) })).toBe(true);
    expect(isLegal(rich, { type: 'build', at: portOf(game, 1) })).toBe(false);
    expect(isLegal(rich, { type: 'build', at: CENTER })).toBe(false);
  });
});

describe('cards', () => {
  const play = (game: Game, cardId: number, where?: Hex) => applyAction(game, { type: 'card', cardId, at: where });

  it('are free: the turn goes on until a token is spent or the player passes', () => {
    let game = play(edit(fresh(12), 0, { hand: hand('charter', 'seal', 'marque') }), 100);
    expect(coins(game)).toEqual([2, 1]);
    expect([game.active, game.players[0]!.tokens.action]).toEqual([0, 3]);
    game = play(game, 101);
    expect(coins(game)).toEqual([4, 1]);
    expect(game.players[0]!.hand.map((c) => c.kind)).toEqual(['marque']);
    expect(game.players[0]!.played.map((c) => c.kind)).toEqual(['charter', 'seal']);
    expect(sail(game).active).toBe(1);
  });

  it('can still be played with no tokens left, and the turn passes once nothing is left to play', () => {
    let game = edit(fresh(12), 0, { hand: hand('charter', 'charter'), tokens: { action: 0, fleet: 3, strategy: 2 } });
    game = play(game, 100);
    expect(game.active).toBe(0);
    game = play(game, 101);
    expect(game.active).toBe(1);
  });

  it('do what they say', () => {
    const islands = islandsOf(fresh(12));
    const base = withShips(edit(fresh(12), 1, { coins: 3 }), [0, islands[0]!], [0, islands[1]!], [1, seaOf(fresh(12))[2]!]);
    const deck = hand('charter', 'charter');
    const after = (kind: CardKind, where?: Hex) => play(edit(base, 0, { hand: [{ id: 50, kind }], deck }), 50, where);
    expect(coins(after('levy'))).toEqual([1 + 3, 3]);
    expect(coins(after('blackmail'))).toEqual([3, 1]);
    expect(coins(after('ledger'))).toEqual([3, 2]);
    expect(after('wisp').players[0]!.tokens.action).toBe(4);
    const orders = after('orders').players[0]!;
    expect([orders.tokens.action, orders.hand.length, orders.deck.length]).toEqual([4, 1, 1]);
    expect(after('chart').players[0]!.hand).toHaveLength(2);
    expect(coins(after('sapphire'))[0]).toBe(4);
  });

  it('found ports under your ships, and launch free ships in them', () => {
    const base = withShips(fresh(12), [0, at(0, 1)], [1, seaOf(fresh(12))[0]!]);
    const game = edit(base, 0, { hand: [{ id: 50, kind: 'deed' }, { id: 51, kind: 'shipwright' }] });
    expect(cardTargets(game, 0, { id: 50, kind: 'deed' })).toEqual([at(0, 1)]);
    expect(isLegal(game, { type: 'card', cardId: 50 })).toBe(false);
    expect(isLegal(game, { type: 'card', cardId: 50, at: CENTER })).toBe(false);
    const founded = play(game, 50, at(0, 1));
    expect(portsOf(founded, 0)).toEqual([portOf(game, 0), at(0, 1)]);
    const launched = play(founded, 51, at(0, 1));
    expect(launched.ships.filter((s) => hexKey(s.hex) === '0,1')).toHaveLength(2);
    expect(launched.active).toBe(0);
    // Building works in the new port too.
    expect(isLegal(edit(launched, 0, { coins: 2 }), { type: 'build', at: at(0, 1) })).toBe(true);
  });

  it('refuse to be wasted, and say why', () => {
    const game = edit(edit(fresh(12), 1, { coins: 0 }), 0, { hand: hand('blackmail', 'conduct', 'cursed') });
    expect(isLegal(game, { type: 'card', cardId: 100 })).toBe(false);
    expect(cardProblem(game, 100)).toMatch(/no coins/);
    expect(cardProblem(game, 101)).toMatch(/battle/);
    expect(cardProblem(game, 102)).toMatch(/cannot be played/);
  });
});

describe('years', () => {
  it('alternates one action each until both are out, then refunds tokens and opens the market', () => {
    let game = fresh(12);
    const order: number[] = [];
    while (game.year === 1) {
      order.push(game.active);
      game = game.active === 0 ? sail(game) : pass(game);
    }
    expect(order).toEqual([0, 1, 0, 0]);
    expect(game.phase).toBe('market');
    expect(game.yearEnd?.year).toBe(1);
    expect(isLegal(game, { type: 'pass' })).toBe(false);
    game = closeMarket(game);
    expect([game.phase, game.active, game.yearEnd]).toEqual(['sail', 1, null]);
    expect(game.players.map((p) => p.tokens.action)).toEqual([3, 3]);
  });

  it('pays a coin per island held and turns a new objective', () => {
    const start = fresh(12);
    const [a, b] = islandsOf(start);
    const game = endYear(withShips(start, [0, a!], [0, b!], [0, b!], [1, seaOf(start)[3]!]));
    expect(game.yearEnd!.income).toEqual([2, 0]);
    expect(game.players[1]!.coins).toBe(1);
    expect(game.revealed).toHaveLength(2);
    expect(game.yearEnd!.revealed).toBe(game.revealed[1]);
    expect(game.hidden).toHaveLength(OBJECTIVE_IDS.length - 2);
  });

  it('discards unplayed cards, and deals five fresh ones once the market closes, reshuffling as needed', () => {
    const start = edit(fresh(12), 0, { hand: hand('conduct', 'marque'), deck: hand('charter', 'charter', 'charter').map((c) => ({ ...c, id: c.id + 10 })) });
    let game = endYear(start);
    expect(game.players[0]!.hand).toEqual([]);
    expect(game.players[0]!.discard.map((c) => c.kind)).toEqual(['conduct', 'marque']);
    game = closeMarket(game);
    const p = game.players[0]!;
    expect(p.hand).toHaveLength(5);
    expect([...p.hand.map((c) => c.kind)].sort()).toEqual(['charter', 'charter', 'charter', 'conduct', 'marque']);
    expect([p.deck.length, p.discard.length]).toEqual([0, 0]);
  });

  it('scores only face-up objectives, one per player per year', () => {
    const start = { ...fresh(12), revealed: ['center', 'armada'] as ObjectiveId[], hidden: ['rim', 'landless', 'together'] as ObjectiveId[] };
    // Six ships on the centre meet both, and Wolf Pack (face down) too. One spare, in case a kraken comes.
    const six = Array.from({ length: 6 }, (): [number, Hex] => [0, CENTER]);
    let game = finishYear(withShips(start, ...six, [1, seaOf(start)[0]!]));
    expect(game.players[0]!.scored).toEqual(['center']);
    game = endYear(game);
    expect(game.players[0]!.scored).toEqual(['center', 'armada']);
  });

  /** Every point but one already scored, by both players. */
  const nearly: ObjectiveId[] = ['armada', 'rim', 'hoard', 'scholar', 'harbours'];

  it('ends the game when someone reaches six points', () => {
    const start = edit({ ...fresh(12), revealed: ['center', ...nearly] }, 0, { scored: nearly });
    const game = endYear(withShips(start, [0, CENTER], [1, seaOf(start)[0]!]));
    expect(victoryPoints(game.players[0]!)).toBe(WIN_POINTS);
    expect(game.result).toEqual({ winner: 0, by: 'points' });
    expect(game.yearEnd!.event).toBeNull();
    expect(isLegal(game, { type: 'pass' })).toBe(false);
  });

  it('breaks a tie at six by coins, then ships, then calls it a draw', () => {
    let start = edit({ ...fresh(12), revealed: ['center', ...nearly] }, 0, { scored: nearly });
    start = withShips(edit(start, 1, { scored: nearly }), [0, CENTER], [1, CENTER]);
    expect(endYear(edit(start, 1, { coins: 4 })).result).toEqual({ winner: 1, by: 'points' });
    const level = withShips(start, [0, CENTER], [0, CENTER], [1, CENTER]);
    expect(endYear(level).result).toEqual({ winner: 0, by: 'points' });
    expect(endYear(start).result).toEqual({ winner: null, by: 'points' });
  });
});

describe('market', () => {
  const shop = (coins: number[]) => endYear(edit(edit(fresh(12), 0, { coins: coins[0]! }), 1, { coins: coins[1]! }));

  it('takes turns, starting with next year\'s first player, until both are done', () => {
    let game = shop([20, 20]);
    expect(game.active).toBe(1);
    const first = game.market[0]!;
    game = applyAction(game, { type: 'buy', cardId: first.id });
    expect(game.players[1]!.discard.map((c) => c.id)).toContain(first.id);
    expect(game.players[1]!.coins).toBe(20 - CARDS[first.kind].cost);
    expect(game.market).toHaveLength(5);
    expect(game.market.map((c) => c.id)).not.toContain(first.id);
    expect(game.active).toBe(0);
    game = applyAction(game, { type: 'done' });
    expect(game.active).toBe(1);
    game = applyAction(game, { type: 'buy', cardId: game.market[0]!.id });
    expect([game.active, game.phase]).toEqual([1, 'market']);
    game = applyAction(game, { type: 'done' });
    expect(game.phase).toBe('sail');
  });

  it('refuses what you cannot afford', () => {
    const game = shop([0, 0]);
    for (const card of game.market) expect(isLegal(game, { type: 'buy', cardId: card.id })).toBe(false);
    expect(isLegal(game, { type: 'move', shipIds: [1], to: at(0, 0) })).toBe(false);
  });

  it('sells only cards far better than the starting ones', () => {
    for (const kind of MARKET_KINDS) expect(CARDS[kind].cost).toBeGreaterThanOrEqual(2);
  });
});

describe('events', () => {
  it('has a blessing and a curse for every terrain', () => {
    const terrains = Object.keys(TALES) as Terrain[];
    expect(terrains).toHaveLength(9);
    const titles = terrains.flatMap((t) => [TALES[t].blessing.title, TALES[t].curse.title]);
    expect(new Set(titles).size).toBe(18);
  });

  it('happens each year on a tile where the player has a ship, never for the rival alone', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const start = withShips(fresh(seed), [0, at(0, 1)], [0, at(1, 1)], [1, at(-1, -1)]);
      const game = endYear(start);
      const event = game.yearEnd!.event!;
      expect(['0,1', '1,1']).toContain(hexKey(event.hex));
      expect(event.terrain).toBe(start.map.tiles.find((t) => hexKey(t.hex) === hexKey(event.hex))!.terrain);
      seen.add(`${event.terrain}:${event.blessed}`);
      expect(game.players[0]!.coins).toBeGreaterThanOrEqual(0);
      expect(count(game, 0)).toBeGreaterThanOrEqual(1);
    }
    expect(seen.size).toBeGreaterThan(8);
  });

  it('never lets the kraken sink the last ship', () => {
    for (let seed = 0; seed < 300; seed++) {
      const game = endYear(withShips(fresh(seed), [0, seaOf(fresh(seed))[1]!], [1, at(-1, -1)]));
      expect(count(game, 0)).toBe(1);
      expect(game.result).toBeNull();
    }
  });
});

describe('objectives', () => {
  const met = (game: Game, id: ObjectiveId, ...ships: [number, Hex][]) => OBJECTIVES[id].isMet(withShips(game, ...ships), 0);
  const game = fresh(12);
  const island = islandsOf(game)[0]!;
  const rim = game.map.tiles.map((t) => t.hex).filter((h) => hexDistance(h, CENTER) === 3);

  it('checks each of the first five', () => {
    expect(met(game, 'center', [0, CENTER], [0, rim[0]!])).toBe(true);
    expect(met(game, 'center', [0, at(0, 1)])).toBe(false);
    expect(met(game, 'landless', [0, rim[0]!], [0, seaOf(game)[0]!])).toBe(true);
    expect(met(game, 'landless', [0, island])).toBe(false);
    expect(met(game, 'rim', [0, rim[0]!], [0, rim[5]!])).toBe(true);
    expect(met(game, 'rim', [0, rim[0]!], [0, CENTER])).toBe(false);
    expect(met(game, 'together', [0, at(1, 1)], [0, at(1, 1)])).toBe(true);
    expect(met(game, 'together', [0, at(1, 1)])).toBe(false);
    expect(met(game, 'together', [0, at(1, 1)], [0, at(1, 0)])).toBe(false);
    expect(met(game, 'armada', ...Array.from({ length: 5 }, (): [number, Hex] => [0, CENTER]))).toBe(true);
    expect(met(game, 'armada', ...Array.from({ length: 4 }, (): [number, Hex] => [0, CENTER]))).toBe(false);
  });
});

describe('battles', () => {
  /**
   * A lone ship of each side meets at (0, 1), on a different roll of the dice each turn number. Neither side has a
   * port, so whoever loses every ship is out.
   */
  const duel = (turn: number, mine = 1, theirs = 1, cards: [CardKind[], CardKind[]] = [[], []]) => {
    let game = withShips(
      { ...fresh(12), ports: [] },
      ...Array.from({ length: mine }, (): [number, Hex] => [0, at(0, 2)]),
      ...Array.from({ length: theirs }, (): [number, Hex] => [1, at(0, 1)]),
    );
    game = edit(edit({ ...game, turn }, 0, { hand: hand(...cards[0]) }), 1, { hand: hand(...cards[1]) });
    return sailTo(game, at(0, 1), ...Array.from({ length: mine }, (_, i) => i + 1));
  };

  it('rolls d10s until a side is gone, sinking on 8, 9 and 10 only', () => {
    const faces = new Set<number>();
    for (let turn = 0; turn < 500; turn++) {
      const { throws } = duel(turn).battle!;
      throws.forEach((t, i) => {
        for (const roll of t.rolls) {
          faces.add(roll.value);
          expect(roll.hit).toBe(roll.value >= 8);
        }
        expect(t.sunk.length > 0).toBe(i === throws.length - 1);
      });
    }
    expect([...faces].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('is an even fight, and ends the game with the right winner', () => {
    const tally = { mine: 0, theirs: 0, both: 0 };
    for (let turn = 0; turn < 4000; turn++) {
      const game = duel(turn);
      const left = [count(game, 0), count(game, 1)];
      expect(game.result!.by).toBe('sinking');
      if (game.result!.winner === 0) tally.mine++, expect(left).toEqual([1, 0]);
      else if (game.result!.winner === 1) tally.theirs++, expect(left).toEqual([0, 1]);
      else tally.both++, expect(left).toEqual([0, 0]);
    }
    expect(tally.mine / 4000).toBeCloseTo(0.412, 1);
    expect(tally.theirs / 4000).toBeCloseTo(0.412, 1);
    expect(tally.both / 4000).toBeCloseTo(0.176, 1);
  });

  it('lets every ship of a fleet roll, and sinks one ship for each hit', () => {
    for (let turn = 0; turn < 300; turn++) {
      const game = duel(turn, 3, 2);
      const { throws, combatants } = game.battle!;
      expect(throws[0]!.rolls).toHaveLength(5);
      const sunk = throws.flatMap((t) => t.sunk);
      expect(new Set(sunk).size).toBe(sunk.length);
      expect(game.ships).toHaveLength(combatants.length - sunk.length);
      expect(Math.min(count(game, 0), count(game, 1))).toBe(0);
    }
  });

  it('waits for each side holding battle cards to pledge, attacker first', () => {
    const met = duel(1, 1, 1, [['marque'], ['conduct', 'charter']]);
    expect(met.standoff).not.toBeNull();
    expect(met.battle).toBeNull();
    expect(toAct(met)).toBe(0);
    expect(isLegal(met, { type: 'pass' })).toBe(false);
    expect(isLegal(met, { type: 'pledge', cardId: 999 })).toBe(false);
    const half = applyAction(met, { type: 'pledge', cardId: 100 });
    expect(toAct(half)).toBe(1);
    // A turn card is no good in battle.
    expect(isLegal(half, { type: 'pledge', cardId: 101 })).toBe(false);
    const done = applyAction(half, { type: 'pledge', cardId: 100 });
    expect(done.standoff).toBeNull();
    expect(done.battle!.cards).toEqual({ 0: 'marque', 1: 'conduct' });
    // The pledged cards are spent; anything else stays in hand unless its owner was knocked out.
    expect(done.players.map((p) => p.hand.filter((c) => c.kind !== 'charter'))).toEqual([[], []]);
  });

  it('skips the pledge for sides with no battle cards', () => {
    const met = duel(1, 1, 1, [['charter'], ['marque']]);
    expect(toAct(met)).toBe(1);
    expect(applyAction(met, { type: 'pledge', cardId: null }).battle!.cards).toEqual({ 0: null, 1: null });
  });

  it('gives an extra first die for a Letter of Marque, and blocks the first hit for a Safe Conduct', () => {
    let blocked = 0;
    for (let turn = 0; turn < 300; turn++) {
      let game = duel(turn, 1, 1, [['marque'], ['conduct']]);
      game = applyAction(applyAction(game, { type: 'pledge', cardId: 100 }), { type: 'pledge', cardId: 100 });
      const { throws } = game.battle!;
      expect(throws[0]!.rolls.filter((r) => r.owner === 0)).toHaveLength(2);
      expect(throws[0]!.rolls.filter((r) => r.shipId === null)).toHaveLength(1);
      expect(throws[1]?.rolls ?? []).not.toContainEqual(expect.objectContaining({ shipId: null }));
      const hitsOnRival = throws.flatMap((t) => t.rolls).filter((r) => r.owner === 0 && r.hit);
      if (hitsOnRival.length > 0) {
        expect(hitsOnRival[0]!.blocked).toBe(true);
        blocked++;
      }
      expect(throws.flatMap((t) => t.rolls).filter((r) => r.blocked)).toHaveLength(Math.min(1, hitsOnRival.length));
    }
    expect(blocked).toBeGreaterThan(200);
  });

  it('goes on after a battle if both sides still have ships, and forgets it next turn', () => {
    const start = withShips(fresh(12), [0, at(0, 2)], [0, at(3, 0)], [1, at(0, 1)], [1, at(0, -3)]);
    const game = sailTo(edit(edit(start, 0, { hand: [] }), 1, { hand: [] }), at(0, 1), 1);
    expect(game.battle).not.toBeNull();
    expect([game.result, game.active]).toEqual([null, 1]);
    expect(pass(game).battle).toBeNull();
  });

  it('fights for a port when a ship is built beside a rival', () => {
    const game = edit(fresh(12), 0, { coins: 5, hand: [] });
    const blocked = edit(withShips(game, [0, at(0, 0)], [1, portOf(game, 0)]), 1, { hand: [] });
    expect(build(blocked).battle!.combatants).toHaveLength(2);
  });

  it('allows nothing more once the game is over', () => {
    const over = duel(1);
    const actions: Action[] = [{ type: 'pass' }, { type: 'build', at: CENTER }, { type: 'card', cardId: 1 }];
    for (const action of actions) expect(isLegal(over, action)).toBe(false);
    expect(routes(over, 'move')).toEqual([]);
  });
});

describe('ai', () => {
  const play = (seed: number, turns = 3000) => {
    let game = newGame(seed);
    const log: Action[] = [];
    for (let i = 0; i < turns && !game.result; i++) {
      const action = chooseAction(game);
      log.push(action);
      game = applyAction(game, action);
    }
    return { game, log };
  };

  it('targets a face-up objective it has not scored, the same one all year', () => {
    const game = { ...fresh(5), revealed: ['center', 'rim', 'armada'] as ObjectiveId[] };
    const scored = edit(game, 1, { scored: ['center', 'armada'] });
    expect(targetOf(scored, 1)).toBe('rim');
    expect(targetOf(edit(game, 1, { scored: ['center', 'rim', 'armada'] }), 1)).toBeNull();
    expect(targetOf({ ...game, turn: 9 }, 1)).toBe(targetOf(game, 1));
  });

  it('sails for the centre when that is the objective', () => {
    for (let seed = 0; seed < 20; seed++) {
      const game = pass({ ...fresh(seed), revealed: ['center'] });
      const action = chooseAction(game);
      if (action.type === 'move' || action.type === 'faction') {
        const to = action.to;
        expect(hexDistance(to!, CENTER)).toBeLessThanOrEqual(hexDistance(game.ships[1]!.hex, CENTER));
      }
    }
  });

  it('builds toward an Armada when it can afford to', () => {
    const game = edit(pass({ ...fresh(3), revealed: ['armada'] }), 1, { coins: 6, hand: [] });
    expect(chooseAction(game).type).toBe('build');
  });

  it('pledges a battle card when it has one', () => {
    let game = withShips(fresh(12), [0, at(0, 2)], [1, at(0, 1)]);
    game = edit(edit(game, 0, { hand: [] }), 1, { hand: hand('marque') });
    const met = sailTo(game, at(0, 1), 1);
    expect(toAct(met)).toBe(1);
    expect(chooseAction(met)).toEqual({ type: 'pledge', cardId: 100 });
  });

  it('plays whole games legally and repeatably as both sides, as plain data, reaching an end', () => {
    const ends = { points: 0, sinking: 0, open: 0 };
    const used = new Set<string>();
    for (let seed = 0; seed < 12; seed++) {
      const { game, log } = play(seed);
      expect(game).toEqual(play(seed).game);
      expect(JSON.parse(JSON.stringify(game))).toEqual(game);
      ends[game.result?.by ?? 'open']++;
      for (const a of log) used.add(a.type);
    }
    expect(ends.open).toBe(0);
    expect(ends.points).toBeGreaterThan(0);
    expect([...used]).toEqual(expect.arrayContaining(['build', 'buy', 'card', 'done', 'faction', 'move', 'pass', 'pledge']));
  }, 60_000);
});
