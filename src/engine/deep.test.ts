import { describe, expect, it } from 'vitest';
import {
  BROKEN_WARD_DOOM, DEEP, DOOM_MAX, HORRORS, intentOf, OLD_ONES, sleeperHp, stirringsFor, type HorrorKind, type OmenId,
} from './deep';
import { FACTIONS } from './factions';
import { applyAction, newGame, portsOf, toAct, type Game, type PlayerId, type Ship } from './game';
import { CENTER, hexDistance, hexKey, hexNeighbors, type Hex } from './hex';
import { ISLANDS } from './map';
import type { ObjectiveId } from './objectives';

type Spec = [PlayerId, Hex, Partial<Ship>?];
const withShips = (game: Game, ...ships: Spec[]): Game => ({
  ...game,
  ships: ships.map(([owner, hex, extra], i) => ({ id: i + 1, owner, hex, troops: 0, plated: false, ...extra })),
  nextShipId: ships.length + 1,
});
const horror = (kind: HorrorKind, hex: Hex, hp?: number): Spec => [DEEP, hex, { horror: kind, hp: hp ?? HORRORS[kind].hp }];
const edit = (game: Game, change: Partial<Game['players'][number]>): Game => ({
  ...game,
  players: game.players.map((p) => (p.id === 0 ? { ...p, ...change } : p)),
});
const withDeep = (game: Game, change: Partial<Game['deep']>): Game => ({ ...game, deep: { ...game.deep, ...change } });
/** The seed's map with an empty sea, no cards and no technology, and the Deep standing still until a test sets it going. */
const quiet = (seed = 12): Game => {
  const game = edit(newGame(seed), { hand: [], deck: [], techs: [], tokens: FACTIONS.lantern.tokens });
  // No ward face up, so none is sealed by chance, whatever the shuffle turned.
  const blank = { ...game, ships: [], ports: game.ports.filter((p) => p.owner === 0), garrisons: [], revealed: [], deadlines: {} };
  // Doom from nothing, so tests count only what they cause.
  return withDeep(blank, { stirrings: 0, doom: 0 });
};
const terrainOf = (game: Game, hex: Hex) => game.map.tiles.find((t) => hexKey(t.hex) === hexKey(hex))!.terrain;
const tilesOf = (game: Game, ...terrains: string[]) => game.map.tiles.filter((t) => terrains.includes(t.terrain)).map((t) => t.hex);
const home = (game: Game) => portsOf(game, 0)[0]!;
const step = (game: Game) => applyAction(game, toAct(game) === DEEP ? { type: 'deep' } : { type: 'pass' });
/** Plays on until the year ends, the player passing and the Deep stirring. */
const endYear = (game: Game) => {
  const year = game.year;
  while (game.year === year && !game.result) game = step(game);
  return game;
};
const closeMarket = (game: Game) => {
  while (game.phase === 'market' && !game.result) game = applyAction(game, { type: 'done' });
  return game;
};
const sailTo = (game: Game, to: Hex, ...shipIds: number[]) => applyAction(game, { type: 'move', shipIds, to });
const doomOf = (game: Game) => game.deep.doom;
/** Forces the next omen. */
const omen = (game: Game, id: OmenId): Game => withDeep(game, { omens: [id] });

describe('stirrings', () => {
  it('grow with doom', () => {
    expect([0, 4, 5, 10, 15, 20].map(stirringsFor)).toEqual([2, 2, 3, 4, 5, 6]);
  });

  it('come after each of the player’s turns, while the Deep has any left, and all of them once the player passes', () => {
    const start = quiet();
    const sea = tilesOf(start, 'sea');
    const kraken = sea.find((h) => hexDistance(h, CENTER) === 2 && hexDistance(h, home(start)) > 4)!;
    // A Choir ship far from any temple always has somewhere to sail.
    const cultist = horror('cultist', kraken);
    let game = withDeep(withShips(start, [0, home(start)], cultist), { stirrings: 2 });
    const order: string[] = [];
    while (game.year === 1) {
      order.push(toAct(game) === DEEP ? 'deep' : 'me');
      const ship = game.ships.find((s) => s.owner === 0)!;
      const to = hexNeighbors(ship.hex).find((h) => hexDistance(h, CENTER) <= 3 && !game.ships.some((s) => s.owner === DEEP && hexKey(s.hex) === hexKey(h)))!;
      game = toAct(game) === DEEP ? applyAction(game, { type: 'deep' }) : sailTo(game, to, ship.id);
    }
    expect(order).toEqual(['me', 'deep', 'me', 'deep', 'me']);
  });

  it('move every horror that has somewhere to go, all at once, and remember the moves', () => {
    const start = quiet();
    const far = tilesOf(start, 'sea').filter((h) => hexDistance(h, CENTER) === 3 && hexDistance(h, home(start)) >= 4);
    let game = withDeep(withShips(start, [0, home(start)], horror('cultist', far[0]!), horror('cultist', far[1]!)), { stirrings: 1 });
    const willMove = game.ships.filter((s) => s.owner === DEEP && intentOf(game, s) !== null).map((s) => s.id);
    expect(willMove.length).toBeGreaterThan(0);
    game = applyAction(game, { type: 'pass' });
    expect(toAct(game)).toBe(DEEP);
    game = applyAction(game, { type: 'deep' });
    expect(game.deep.deeds.map((d) => d.id).sort()).toEqual(willMove);
    for (const d of game.deep.deeds) expect(hexDistance(d.from, d.to)).toBe(1);
  });
});

describe('the Choir', () => {
  const start = quiet();
  const grounds = tilesOf(start, 'temple', 'ruins');

  it('sails for an unguarded port within two tiles, to burn it', () => {
    const port = home(start);
    const two = start.map.tiles.map((t) => t.hex).find((h) => hexDistance(h, port) === 2)!;
    const ship = withShips(start, [0, CENTER], horror('cultist', two)).ships[1]!;
    expect(hexDistance(intentOf(withShips(start, [0, CENTER], horror('cultist', two)), ship)!, port)).toBe(1);
    // A ship of the player's in port guards it.
    const guarded = withShips(start, [0, port], horror('cultist', two));
    const to = intentOf(guarded, guarded.ships[1]!);
    if (to) expect(hexDistance(to, port)).not.toBe(0);
  });

  it('heads for the nearest temple or ruin, the first ship there sings and the next moves on', () => {
    const temple = grounds[0]!;
    const from = hexNeighbors(temple).find((h) => hexDistance(h, CENTER) <= 3 && !grounds.some((g) => hexKey(g) === hexKey(h)) && hexDistance(h, home(start)) > 3);
    if (!from) return;
    const game = withShips(start, horror('cultist', temple), horror('cultist', from), horror('cultist', temple));
    expect(intentOf(game, game.ships[0]!)).toBeNull();
    const second = intentOf(game, game.ships[1]!);
    expect(second && hexKey(second)).not.toBe(hexKey(temple));
    expect(intentOf(game, game.ships[2]!)).not.toBeNull();
  });

  it('finishes a rite at the end of the year: doom rises by one and the ship is gone', () => {
    const temple = grounds[0]!;
    const game = endYear(omen(withShips(start, [0, home(start)], horror('cultist', temple)), 'calm'));
    expect(game.ships.filter((s) => s.owner === DEEP)).toEqual([]);
    expect(game.yearEnd!.mythos!.causes.map((c) => c.amount)).toEqual([1, 1]);
    expect(doomOf(game)).toBe(2);
    // The screen is told which ship sang, and where, though it is gone.
    expect(game.yearEnd!.mythos!.rites).toEqual([expect.objectContaining({ horror: 'cultist', hex: temple })]);
  });
});

describe('krakens', () => {
  const start = quiet();

  it('hunt the nearest ship within three tiles on open water, but never onto an island', () => {
    const water = (h: Hex) => !ISLANDS.has(terrainOf(start, h));
    const [k, ship] = (() => {
      for (const a of start.map.tiles.filter((t) => water(t.hex))) {
        for (const b of start.map.tiles.filter((t) => water(t.hex) && hexDistance(t.hex, a.hex) === 3)) return [a.hex, b.hex];
      }
      throw new Error('no water');
    })();
    const game = withShips(start, [0, ship], horror('kraken', k));
    const to = intentOf(game, game.ships[1]!);
    if (to) {
      expect(hexDistance(to, ship)).toBe(2);
      expect(water(to)).toBe(true);
    }
    const island = tilesOf(start, 'beach', 'jungle', 'haunted', 'temple', 'ruins').find((h) => hexNeighbors(h).some(water))!;
    const beside = hexNeighbors(island).find((h) => hexDistance(h, CENTER) <= 3 && water(h))!;
    const safe = withShips(start, [0, island], horror('kraken', beside));
    const move = intentOf(safe, safe.ships[1]!);
    if (move) expect(hexKey(move)).not.toBe(hexKey(island));
  });

  it('attack when they reach a ship, and a battle follows on the Deep’s turn', () => {
    const sea = tilesOf(start, 'sea', 'shallows', 'kelp', 'wreck');
    const pair = sea.flatMap((a) => sea.filter((b) => hexDistance(a, b) === 1).map((b) => [a, b] as const))[0]!;
    let game = withDeep(withShips(start, [0, pair[0]], [0, home(start)], horror('kraken', pair[1])), { stirrings: 1 });
    game = applyAction(game, { type: 'pass' });
    game = applyAction(game, { type: 'deep' });
    expect(game.battle?.hex ?? game.standoff?.hex).toEqual(pair[0]);
  });
});

describe('shrines', () => {
  const start = quiet();
  const island = tilesOf(start, 'haunted', 'jungle', 'beach', 'temple', 'ruins').find((h) => hexNeighbors(h).some((n) => hexDistance(n, CENTER) <= 3))!;
  const beside = hexNeighbors(island).find((h) => hexDistance(h, CENTER) <= 3)!;
  const shrined = (game: Game) => ({ ...game, ports: [...game.ports, { owner: DEEP, hex: island }] });

  it('burn when the player’s ships stand on them with no Choir ship there, taking a point of doom', () => {
    let game = withDeep(shrined(withShips(start, [0, beside])), { doom: 5 });
    game = sailTo(game, island, 1);
    expect(game.ports.filter((p) => p.owner === DEEP)).toEqual([]);
    expect(doomOf(game)).toBe(4);
  });

  it('stand while the Drowned guard them, until troops take the island', () => {
    const guarded = (troops: number) =>
      withDeep({ ...shrined(withShips(start, [0, beside, { troops }])), garrisons: [{ owner: DEEP, hex: island, count: 1 }] }, { doom: 5 });
    expect(sailTo(guarded(0), island, 1).ports.some((p) => p.owner === DEEP)).toBe(true);
    let burned = 0;
    for (let turn = 0; turn < 20; turn++) {
      // The troops aboard storm the beach as the ship comes in.
      const after = sailTo({ ...guarded(4), turn }, island, 1);
      const held = after.garrisons.find((g) => hexKey(g.hex) === hexKey(island));
      expect(after.ports.some((p) => p.owner === DEEP)).toBe(held?.owner === DEEP);
      if (held?.owner === 0) {
        burned++;
        expect(doomOf(after)).toBe(4);
      }
    }
    expect(burned).toBeGreaterThan(10);
  });

  it('launch a Choir ship each year, unless the player’s ships are on them', () => {
    const game = endYear(omen(shrined(withShips(start, [0, home(start)])), 'calm'));
    expect(game.ships.filter((s) => s.horror === 'cultist').map((s) => s.hex)).toEqual([island]);
    expect(game.yearEnd!.mythos!.launched).toBe(1);
    expect(game.yearEnd!.mythos!.launchedAt).toEqual([island]);
  });
});

describe('the Sleeper’s turn', () => {
  const start = withShips(quiet(), [0, home(quiet())]);

  it('raises doom by one a year, and by two for each ward that runs out of time', () => {
    let game = omen({ ...start, revealed: ['armada', 'hoard'] as ObjectiveId[], deadlines: { armada: 1, hoard: 2 } }, 'calm');
    game = endYear(game);
    expect(game.yearEnd!.broken).toEqual(['armada']);
    expect(game.broken).toEqual(['armada']);
    expect(doomOf(game)).toBe(1 + BROKEN_WARD_DOOM);
    expect(game.yearEnd!.mythos!.causes.map((c) => c.amount)).toEqual([1, BROKEN_WARD_DOOM]);
    // A broken ward can no longer be sealed.
    expect(game.revealed).toContain('armada');
  });

  it('draws every omen once before the deck is shuffled again', () => {
    let game = start;
    const seen: OmenId[] = [];
    for (let year = 0; year < OLD_ONES.ommoth.omens.length; year++) {
      game = endYear(game);
      seen.push(game.yearEnd!.mythos!.omen);
      // Keep the Sleeper asleep, and the sea clear, so every year ends the same way.
      game = closeMarket(withDeep({ ...game, ships: game.ships.filter((s) => s.owner === 0), ports: portsOf(game, 0).map((hex) => ({ owner: 0, hex })), garrisons: [] }, { doom: 0 }));
    }
    expect(new Set(seen).size).toBe(OLD_ONES.ommoth.omens.length);
  });

  it('carries out the omens', () => {
    const after = (id: OmenId, game = start) => endYear(omen(game, id));
    const kraken = after('kraken');
    expect(kraken.ships.filter((s) => s.horror === 'kraken')).toHaveLength(1);
    // The screen is told where each omen struck, and an omen that strikes no tile names none.
    expect(kraken.yearEnd!.mythos!.omenAt).toEqual([kraken.ships.find((s) => s.horror === 'kraken')!.hex]);
    expect(after('calm').yearEnd!.mythos!.omenAt).toEqual([]);
    expect(hexDistance(kraken.ships.find((s) => s.horror === 'kraken')!.hex, CENTER)).toBeLessThanOrEqual(1);
    const drowned = after('drowned');
    expect(drowned.garrisons).toEqual([expect.objectContaining({ owner: DEEP, count: 2 })]);
    expect(drowned.yearEnd!.mythos!.omenAt).toEqual([drowned.garrisons[0]!.hex]);
    const bones = after('bones', { ...start, garrisons: [{ owner: DEEP, hex: tilesOf(start, 'jungle')[0]!, count: 2 }] });
    expect(bones.garrisons[0]!.count).toBe(3);
    const shrine = after('shrine');
    expect(shrine.ports.filter((p) => p.owner === DEEP)).toHaveLength(1);
    const choir = after('choir');
    expect(choir.ports.filter((p) => p.owner === DEEP)).toHaveLength(1);
    expect(choir.ships.filter((s) => s.horror === 'cultist').length).toBeGreaterThanOrEqual(1);
    expect(doomOf(after('dreams'))).toBe(2);
    expect(after('moon').players[0]!.omens.tokens).toBe(-1);
    expect(after('whispers').players[0]!.discard.map((c) => c.kind)).toContain('cursed');
    expect(doomOf(after('calm'))).toBe(1);
  });
});

describe('despair', () => {
  const start = withShips(quiet(), [0, home(quiet())]);
  const [half, late] = OLD_ONES.ommoth.dreads;

  it('comes at half and three quarters of the track', () => {
    expect([half.at, late.at]).toEqual([DOOM_MAX / 2, (DOOM_MAX * 3) / 4]);
  });

  it('at half: a kraken rises, and from then on the Drowned grow every year and the Choir fields one more ship', () => {
    const game = endYear(omen(withDeep(start, { doom: half.at - 1 }), 'calm'));
    expect(game.deep.dread).toBe(1);
    expect(game.yearEnd!.mythos!.dreads.map((d) => d.id)).toEqual(['half']);
    expect(game.ships.filter((s) => s.horror === 'kraken')).toHaveLength(1);
    // The sea widens by a ring, and its two wards are turned with three years to seal them.
    expect([start.map.radius, game.map.radius]).toEqual([3, 4]);
    expect(game.map.tiles).toHaveLength(start.map.tiles.length + 24);
    expect(game.map.tiles.slice(0, start.map.tiles.length)).toEqual(start.map.tiles);
    expect(game.revealed).toEqual(expect.arrayContaining(['frontier', 'beacons']));
    expect([game.deadlines.frontier, game.deadlines.beacons]).toEqual([start.year + 3, start.year + 3]);
    // Even with doom back below the mark, the black tide keeps feeding the Drowned.
    const jungle = tilesOf(start, 'jungle')[0]!;
    const next = endYear(omen(closeMarket(withDeep({ ...game, garrisons: [{ owner: DEEP, hex: jungle, count: 2 }] }, { doom: 2 })), 'calm'));
    expect(next.garrisons.find((g) => g.owner === DEEP)!.count).toBe(3);
    expect(next.yearEnd!.mythos!.tolls).toHaveLength(1);
    expect(next.yearEnd!.mythos!.dreads).toEqual([]);
  });

  it('at three quarters: fewer cards and more stirrings every year; both marks come at once if doom leaps past them', () => {
    const game = endYear(omen(withDeep(start, { doom: late.at - 1 }), 'calm'));
    expect(game.yearEnd!.mythos!.dreads.map((d) => d.id)).toEqual(['half', 'late']);
    expect(game.garrisons.some((g) => g.owner === DEEP)).toBe(true);
    const sailing = closeMarket(edit(game, { deck: Array.from({ length: 10 }, (_, i) => ({ id: 500 + i, kind: 'charter' as const })) }));
    expect(sailing.players[0]!.hand).toHaveLength(4);
    expect(sailing.deep.stirrings).toBe(stirringsFor(sailing.deep.doom) + 1);
  });
});

describe('the awakening', () => {
  const start = withShips(quiet(), [0, home(quiet())], [0, CENTER]);
  const waking = (sealed: ObjectiveId[] = []) =>
    endYear(omen(withDeep(edit(start, { scored: sealed }), { doom: DOOM_MAX - 1 }), 'calm'));

  it('comes at full doom: the Sleeper surfaces on the Maw, wounded by each ward sealed, and flings the ships there aside', () => {
    const game = waking(['rim', 'hoard']);
    expect(game.yearEnd!.mythos!.awoke).toBe(true);
    expect(game.deep.awake).toBe(true);
    const sleeper = game.ships.find((s) => s.horror === 'sleeper')!;
    expect(sleeper.hex).toEqual(CENTER);
    expect(sleeper.hp).toBe(sleeperHp(2));
    expect(sleeperHp(2)).toBe(HORRORS.sleeper.hp - 2);
    expect(game.ships.filter((s) => s.owner === 0 && hexKey(s.hex) === hexKey(CENTER))).toEqual([]);
    expect(game.ships.filter((s) => s.owner === 0)).toHaveLength(2);
    expect(game.result).toBeNull();
  });

  it('gives the player one last year: the game is lost if the Sleeper is still there when it ends', () => {
    const game = endYear(closeMarket(waking()));
    expect(game.result).toEqual({ winner: null, by: 'awakened' });
  });

  it('is won outright by sinking the Sleeper, whose wounds last from battle to battle', () => {
    let wins = 0;
    let wounded = 0;
    for (let turn = 0; turn < 60; turn++) {
      const year = closeMarket(waking(['rim', 'hoard', 'armada', 'scholar']));
      const ships = year.ships.filter((s) => s.owner === 0).map((s) => s.id);
      const game = applyAction(withShips({ ...year, turn }, [0, hexNeighbors(CENTER)[0]!], [0, hexNeighbors(CENTER)[0]!], [0, hexNeighbors(CENTER)[0]!], horror('sleeper', CENTER, 2)), {
        type: 'move', shipIds: [1, 2, 3], to: CENTER,
      });
      expect(ships.length).toBeGreaterThan(0);
      if (game.result?.by === 'banished') {
        wins++;
        expect(game.result.winner).toBe(0);
      } else {
        const sleeper = game.ships.find((s) => s.horror === 'sleeper');
        if (sleeper && sleeper.hp === 1) wounded++;
      }
    }
    expect(wins).toBeGreaterThan(5);
    expect(wins + wounded).toBeGreaterThan(10);
  });

  it('still counts a fifth ward sealed in the Last Dusk as a win', () => {
    const four: ObjectiveId[] = ['rim', 'hoard', 'armada', 'scholar'];
    let game = closeMarket(waking(four));
    game = { ...game, revealed: [...game.revealed, 'landless'], deadlines: { ...game.deadlines, landless: game.year } };
    game = endYear(game);
    expect(game.result).toEqual({ winner: 0, by: 'wards' });
  });
});
