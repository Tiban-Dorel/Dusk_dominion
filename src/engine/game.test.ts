import { describe, expect, it } from 'vitest';
import { chooseAction } from './ai';
import { applyAction, isLegal, newGame, portOf, routes, victoryPoints, type Action, type Game } from './game';
import { CENTER, hexDistance, hexKey, type Hex } from './hex';

const at = (q: number, r: number): Hex => ({ q, r });
const sail = (game: Game): Game => {
  const { shipId, to } = routes(game, 'move')[0]!;
  return applyAction(game, { type: 'move', shipIds: [shipId], to });
};
const sailTo = (game: Game, to: Hex, ...shipIds: number[]) => applyAction(game, { type: 'move', shipIds, to });
const pass = (game: Game) => applyAction(game, { type: 'pass' });
const build = (game: Game) => applyAction(game, { type: 'build' });
/** Replaces the fleets: [owner, hex] pairs, with ids from 1. */
const withShips = (game: Game, ...ships: [number, Hex][]): Game => ({
  ...game,
  ships: ships.map(([owner, hex], i) => ({ id: i + 1, owner, hex })),
  nextShipId: ships.length + 1,
});
const count = (game: Game, owner: number) => game.ships.filter((s) => s.owner === owner).length;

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
});

describe('sailing', () => {
  it('moves one tile for one token, leaving the old state alone', () => {
    const before = newGame(12);
    const after = sail(before);
    expect(hexDistance(before.ships[0]!.hex, after.ships[0]!.hex)).toBe(1);
    expect(after.players[0]!.tokens.action).toBe(2);
    expect(before).toEqual(newGame(12));
  });

  it('moves several ships from different tiles together for one token', () => {
    const game = withShips(newGame(12), [0, at(0, 2)], [0, at(1, 1)], [0, at(0, 2)], [1, at(0, -3)]);
    const after = sailTo(game, at(0, 1), 1, 2, 3);
    expect(after.ships.slice(0, 3).every((s) => hexKey(s.hex) === '0,1')).toBe(true);
    expect(after.players[0]!.tokens.action).toBe(2);
  });

  it('refuses moves that break the rules', () => {
    const game = withShips(newGame(12), [0, at(0, 2)], [0, at(2, 0)], [1, at(0, -3)]);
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
    const game = withShips(newGame(12), [0, at(0, 1)], [0, at(0, 1)], [0, at(0, 2)], [0, at(0, 2)], [1, at(0, -3)]);
    expect(isLegal(game, { type: 'move', shipIds: [3], to: at(0, 1) })).toBe(true);
    expect(isLegal(game, { type: 'move', shipIds: [3, 4], to: at(0, 1) })).toBe(false);
  });
});

describe('faction action', () => {
  const wisplight = (game: Game) => applyAction(game, { type: 'faction', ...routes(game, 'faction')[0]! });

  it('sails one ship exactly two tiles for a token, once per round', () => {
    const game = newGame(12);
    let after = wisplight(game);
    expect(hexDistance(game.ships[0]!.hex, after.ships[0]!.hex)).toBe(2);
    expect(after.players[0]!.tokens.action).toBe(2);
    after = pass(after);
    expect(routes(after, 'faction')).toEqual([]);
    expect(() => applyAction(after, { type: 'faction', shipId: 1, to: at(0, 0) })).toThrow();
    after = pass(after);
    expect(after.round).toBe(2);
    expect(routes(after, 'faction').length).toBeGreaterThan(0);
  });

  it('is not open to a faction without one', () => {
    expect(routes(pass(newGame(12)), 'faction')).toEqual([]);
  });
});

describe('new ships', () => {
  it('builds in the own port for a token, up to the fleet pool', () => {
    let game = build(newGame(12));
    expect(game.ships.at(-1)).toEqual({ id: 3, owner: 0, hex: portOf(game, 0) });
    expect(game.players[0]!.tokens.action).toBe(2);
    game = build(pass(game));
    expect(count(game, 0)).toBe(3);
    expect(isLegal(game, { type: 'build' })).toBe(false);
    expect(isLegal(game, { type: 'card', cardId: 1 })).toBe(false);
  });

  it('launches one from a card, which costs the card and the turn but no token', () => {
    const game = applyAction(newGame(12), { type: 'card', cardId: 4 });
    expect(count(game, 0)).toBe(2);
    expect(game.players[0]!.hand.map((c) => c.id)).toEqual([1, 2, 3, 5]);
    expect(game.players[0]!.tokens.action).toBe(3);
    expect(game.active).toBe(1);
    expect(isLegal(pass(game), { type: 'card', cardId: 4 })).toBe(false);
  });
});

describe('turns', () => {
  it('alternates one action each, then starts a new round with fresh tokens', () => {
    let game = newGame(12);
    const order: number[] = [];
    while (game.round === 1) {
      order.push(game.active);
      game = game.active === 0 ? sail(game) : pass(game);
    }
    expect(order).toEqual([0, 1, 0, 0]);
    expect(game.active).toBe(0);
    expect(game.players.map((p) => p.tokens.action)).toEqual([3, 3]);
  });

  it('starts a new round when everyone passes', () => {
    expect(pass(pass(newGame(12))).round).toBe(2);
  });
});

describe('battles', () => {
  /** A lone ship of each side meets at (0, 1), on a different roll of the dice each turn number. */
  const duel = (turn: number, mine = 1, theirs = 1) =>
    sailTo(
      {
        ...withShips(
          newGame(12),
          ...Array.from({ length: mine }, (): [number, Hex] => [0, at(0, 2)]),
          ...Array.from({ length: theirs }, (): [number, Hex] => [1, at(0, 1)]),
        ),
        turn,
      },
      at(0, 1),
      ...Array.from({ length: mine }, (_, i) => i + 1),
    );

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
      if (game.result!.winner === 0) tally.mine++, expect(left).toEqual([1, 0]);
      else if (game.result!.winner === 1) tally.theirs++, expect(left).toEqual([0, 1]);
      else tally.both++, expect(left).toEqual([0, 0]);
    }
    // One hit alone: .21 / .51 each. Both at once: .09 / .51.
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

  it('goes on after a battle if both sides still have ships, and forgets it next turn', () => {
    const start = withShips(newGame(12), [0, at(0, 2)], [0, at(3, 0)], [1, at(0, 1)], [1, at(0, -3)]);
    const game = sailTo(start, at(0, 1), 1);
    expect(game.battle).not.toBeNull();
    expect([game.result, game.active]).toEqual([null, 1]);
    expect(pass(game).battle).toBeNull();
  });

  it('fights for a port when a ship is launched beside a rival', () => {
    const game = newGame(12);
    const blocked = withShips(game, [0, at(0, 0)], [1, portOf(game, 0)]);
    expect(build(blocked).battle!.combatants).toHaveLength(2);
  });

  it('allows nothing more once the game is over', () => {
    const over = duel(1);
    const actions: Action[] = [{ type: 'pass' }, { type: 'build' }, { type: 'card', cardId: 1 }];
    for (const action of actions) expect(isLegal(over, action)).toBe(false);
    expect(routes(over, 'move')).toEqual([]);
  });
});

describe('objectives', () => {
  it('gives each player one point for the centre, once', () => {
    let game = withShips(newGame(12), [0, at(0, 1)], [1, at(0, -2)]);
    game = sailTo(game, CENTER, 1);
    expect(game.players.map(victoryPoints)).toEqual([1, 0]);
    game = sailTo(pass(game), at(0, 1), 1);
    game = sailTo(game, CENTER, 1);
    expect(game.players.map(victoryPoints)).toEqual([1, 0]);
  });

  it('gives nothing to a ship sunk on arrival', () => {
    for (let turn = 0; turn < 100; turn++) {
      const start = { ...withShips(newGame(12), [0, at(0, 1)], [1, CENTER]), turn };
      const game = sailTo(start, CENTER, 1);
      expect(victoryPoints(game.players[0]!)).toBe(count(game, 0));
    }
  });
});

describe('ai', () => {
  it('heads for the centre about 80% of the time', () => {
    const runs = 4000;
    let closer = 0;
    for (let i = 0; i < runs; i++) {
      const game = { ...pass(newGame(i % 40)), turn: i };
      const action = chooseAction(game);
      if (action.type !== 'move') throw new Error('expected a move');
      if (hexDistance(action.to, CENTER) < hexDistance(game.ships[1]!.hex, CENTER)) closer++;
    }
    expect(closer / runs).toBeGreaterThan(0.77);
    expect(closer / runs).toBeLessThan(0.83);
  });

  it('plays full games legally and repeatably, as plain data', () => {
    const play = (seed: number) => {
      let game = newGame(seed);
      for (let i = 0; i < 80 && !game.result; i++) game = applyAction(game, chooseAction(game));
      return game;
    };
    for (let seed = 0; seed < 30; seed++) {
      const end = play(seed);
      expect(end).toEqual(play(seed));
      expect(JSON.parse(JSON.stringify(end))).toEqual(end);
    }
  });
});
