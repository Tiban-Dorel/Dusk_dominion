import { describe, expect, it } from 'vitest';
import { chooseAction, targetOf } from './ai';
import { CARDS, MARKET_KINDS, type Card, type CardKind } from './cards';
import { DEEP, SHRINE_GROUNDS, WARD_YEARS, type HorrorKind } from './deep';
import { TALES } from './events';
import { FACTIONS } from './factions';
import {
  applyAction, BUILD_COST, OPENING_DOOM, cardProblem, cardTargets, HAND_SIZE, isLegal, newGame, OPENING_WARDS, portsOf, routes, toAct,
  victoryPoints, WIN_POINTS, type Action, type Game, type PlayerId, type Ship,
} from './game';
import { CENTER, hexDistance, hexKey, hexNeighbors, type Hex } from './hex';
import { ISLANDS, type Terrain } from './map';
import { OBJECTIVE_IDS, OBJECTIVES, type ObjectiveId } from './objectives';

const at = (q: number, r: number): Hex => ({ q, r });
const sail = (game: Game): Game => {
  const { shipId, to } = routes(game, 'move')[0]!;
  return applyAction(game, { type: 'move', shipIds: [shipId], to });
};
const sailTo = (game: Game, to: Hex, ...shipIds: number[]) => applyAction(game, { type: 'move', shipIds, to });
const portOf = (game: Game) => portsOf(game, 0)[0]!;
const shipAt = (at: Hex) => ({ type: 'build', at, ships: { brigantine: 1 }, troops: 0, exhaust: [] }) as const;
const build = (game: Game) => applyAction(game, shipAt(portOf(game)));
type Spec = [PlayerId, Hex, Partial<Ship>?];
/** Replaces every ship, the Deep's too: [owner, hex, extra] triples, with ids from 1. */
const withShips = (game: Game, ...ships: Spec[]): Game => ({
  ...game,
  ships: ships.map(([owner, hex, extra], i) => ({ id: i + 1, owner, hex, troops: 0, plated: false, ...extra })),
  nextShipId: ships.length + 1,
});
/** A horror of the Deep, for withShips. */
const horror = (kind: HorrorKind, hex: Hex, hp?: number): Spec => [DEEP, hex, { horror: kind, ...(hp ? { hp } : {}) }];
/** Changes the player. */
const edit = (game: Game, change: Partial<Game['players'][number]>): Game => ({
  ...game,
  players: game.players.map((p) => (p.id === 0 ? { ...p, ...change } : p)),
});
const withDeep = (game: Game, change: Partial<Game['deep']>): Game => ({ ...game, deep: { ...game.deep, ...change } });
const hand = (...kinds: CardKind[]): Card[] => kinds.map((kind, i) => ({ id: 100 + i, kind }));
const count = (game: Game, owner: number) => game.ships.filter((s) => s.owner === owner).length;
const coins = (game: Game) => game.players[0]!.coins;
/**
 * A new game with no cards anywhere, no technology, and an empty sea: no horror, shrine or Drowned, so turns go by tokens
 * alone.
 */
const fresh = (seed: number): Game => {
  const game = edit(newGame(seed), { hand: [], deck: [], techs: [], tokens: FACTIONS.lantern.tokens });
  return {
    ...game,
    ships: game.ships.filter((s) => s.owner !== DEEP),
    ports: game.ports.filter((p) => p.owner !== DEEP),
    garrisons: [],
  };
};
/** The player passes until the year is over. The market stays open. */
const endYear = (game: Game) => {
  const year = game.year;
  while (game.year === year && !game.result) game = applyAction(game, toAct(game) === DEEP ? { type: 'deep' } : { type: 'pass' });
  return game;
};
const closeMarket = (game: Game) => {
  while (game.phase === 'market' && !game.result) game = applyAction(game, { type: 'done' });
  return game;
};
const finishYear = (game: Game) => closeMarket(endYear(game));
const islandsOf = (game: Game) => game.map.tiles.filter((t) => ISLANDS.has(t.terrain)).map((t) => t.hex);
const seaOf = (game: Game) => game.map.tiles.filter((t) => t.terrain === 'sea').map((t) => t.hex);
const terrainOf = (game: Game, hex: Hex) => game.map.tiles.find((t) => hexKey(t.hex) === hexKey(hex))!.terrain;

describe('setup', () => {
  it('gives the player a port on open sea on the southern rim, with a ship in it', () => {
    for (let seed = 0; seed < 300; seed++) {
      const game = newGame(seed);
      const home = portOf(game);
      expect(game.players).toHaveLength(1);
      expect(game.ships.filter((s) => s.owner === 0).map((s) => s.hex)).toEqual([home]);
      expect(terrainOf(game, home)).toBe('sea');
      expect(hexDistance(home, CENTER)).toBe(game.map.radius);
    }
  });

  it('puts a shrine and two Choir ships far away, off the temples, and the Drowned on an island by the Maw', () => {
    for (let seed = 0; seed < 300; seed++) {
      const game = newGame(seed);
      const home = portOf(game);
      const shrines = game.ports.filter((p) => p.owner === DEEP);
      expect(shrines).toHaveLength(1);
      const shrine = shrines[0]!.hex;
      expect(ISLANDS.has(terrainOf(game, shrine))).toBe(true);
      if (islandsOf(game).some((h) => SHRINE_GROUNDS.includes(terrainOf(game, h)))) expect(SHRINE_GROUNDS).toContain(terrainOf(game, shrine));
      expect(hexDistance(shrine, home)).toBeGreaterThanOrEqual(3);
      expect(game.ships.filter((s) => s.owner === DEEP)).toEqual([2, 3].map((id) => ({ id, owner: DEEP, hex: shrine, troops: 0, plated: false, horror: 'cultist', hp: 1 })));
      expect(game.garrisons).toHaveLength(1);
      const drowned = game.garrisons[0]!;
      expect([drowned.owner, drowned.count]).toEqual([DEEP, 3]);
      expect(ISLANDS.has(terrainOf(game, drowned.hex))).toBe(true);
      expect(hexDistance(drowned.hex, home)).toBeGreaterThanOrEqual(2);
      // The Deep has a head start on doom.
      expect(game.deep).toMatchObject({ doom: OPENING_DOOM.ommoth, stirrings: 2, queue: [], awake: false, dread: 0 });
    }
  });

  it('deals five of twelve starting cards and a coin, and turns two wards with three years to seal them', () => {
    for (let seed = 0; seed < 100; seed++) {
      const game = newGame(seed);
      const p = game.players[0]!;
      expect([p.hand.length, p.deck.length, p.discard.length, p.coins]).toEqual([HAND_SIZE, 7, 0, 1]);
      const kinds = [...p.hand, ...p.deck].map((c) => c.kind).sort();
      expect(kinds).toEqual([...Array(5).fill('charter'), 'candle', 'breeze', 'breeze', 'current', 'conduct', 'marque', 'wisp'].sort());
      expect(game.market).toHaveLength(5);
      expect(game.revealed).toHaveLength(OPENING_WARDS);
      expect(new Set([...game.revealed, ...game.hidden])).toEqual(new Set(OBJECTIVE_IDS));
      expect(OBJECTIVES[game.revealed[0]!].isMet(game, 0)).toBe(false);
      for (const id of game.revealed) expect(game.deadlines[id]).toBe(WARD_YEARS);
      const ids = [...game.market, ...game.supply, ...p.hand, ...p.deck].map((c) => c.id);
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
    const game = withShips(fresh(12), [0, at(0, 2)], [0, at(1, 1)], [0, at(0, 2)]);
    const after = sailTo(game, at(0, 1), 1, 2, 3);
    expect(after.ships.every((s) => hexKey(s.hex) === '0,1')).toBe(true);
    expect(after.players[0]!.tokens.action).toBe(2);
  });

  it('refuses moves that break the rules', () => {
    const game = withShips(fresh(12), [0, at(0, 2)], [0, at(2, 0)], horror('cultist', at(0, -3)));
    const bad: [string, number[], Hex][] = [
      ['nobody', [], at(0, 1)],
      ['the same ship twice', [1, 1], at(0, 1)],
      ['too far', [1], at(0, 0)],
      ['one of two too far', [1, 2], at(0, 1)],
      ['staying put', [1], at(0, 2)],
      ['off the map', [2], at(4, 0)],
      ['a horror', [3], at(0, -2)],
      ['an unknown ship', [9], at(0, 1)],
    ];
    for (const [why, shipIds, to] of bad) expect(isLegal(game, { type: 'move', shipIds, to }), why).toBe(false);
    expect(() => sailTo(game, at(0, 0), 1)).toThrow();
  });

  it('keeps the fleet within its pool on a tile', () => {
    const game = withShips(fresh(12), [0, at(0, 1)], [0, at(0, 1)], [0, at(0, 2)], [0, at(0, 2)]);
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
    expect(routes(after, 'faction')).toEqual([]);
    after = finishYear(after);
    expect(after.year).toBe(2);
    expect(routes(after, 'faction').length).toBeGreaterThan(0);
  });

  it('Collect the Tithe sails one tile onto an island only, where the islanders pay a coin', () => {
    const start = edit({ ...newGame(12, 'tithe'), ships: [], garrisons: [], ports: [] }, { hand: [], deck: [] });
    const island = islandsOf(start).find((hex) => hexNeighbors(hex).some((n) => seaOf(start).some((s) => hexKey(s) === hexKey(n))))!;
    const from = hexNeighbors(island).find((n) => seaOf(start).some((s) => hexKey(s) === hexKey(n)))!;
    const game = withShips(start, [0, from]);
    const options = routes(game, 'faction');
    expect(options.length).toBeGreaterThan(0);
    for (const r of options) {
      expect(ISLANDS.has(terrainOf(game, r.to))).toBe(true);
      expect(hexDistance(r.to, from)).toBe(1);
    }
    const after = applyAction(game, { type: 'faction', shipId: 1, to: island });
    expect(coins(after)).toBe(2);
    expect(after.players[0]!.factionActionUsed).toBe(true);
  });
});

describe('building', () => {
  it('costs a token and two coins, and needs room in port', () => {
    const rich = edit(fresh(12), { coins: 10 });
    let game = build(rich);
    expect(game.ships.at(-1)).toEqual({ id: rich.nextShipId, owner: 0, hex: portOf(game), troops: 0, plated: false, hull: 'brigantine' });
    expect(game.players[0]!.tokens.action).toBe(2);
    expect(coins(game)).toBe(10 - BUILD_COST);
    game = build(game);
    expect(count(game, 0)).toBe(3);
    expect(isLegal(game, shipAt(portOf(game)))).toBe(false);
  });

  it('is refused without the coins, or away from a port of your own', () => {
    const game = fresh(12);
    expect(isLegal(game, shipAt(portOf(game)))).toBe(false);
    const rich = edit(game, { coins: BUILD_COST });
    expect(isLegal(rich, shipAt(portOf(game)))).toBe(true);
    expect(isLegal(rich, shipAt(CENTER))).toBe(false);
  });
});

describe('cards', () => {
  const play = (game: Game, cardId: number, where?: Hex) => applyAction(game, { type: 'card', cardId, at: where });

  it('are free: the turn goes on until a token is spent or the player passes', () => {
    let game = play(edit(fresh(12), { hand: hand('charter', 'seal', 'marque') }), 100);
    expect(coins(game)).toBe(2);
    expect(game.players[0]!.tokens.action).toBe(3);
    game = play(game, 101);
    expect(coins(game)).toBe(6);
    expect(game.players[0]!.hand.map((c) => c.kind)).toEqual(['marque']);
    expect(game.players[0]!.played.map((c) => c.kind)).toEqual(['charter', 'seal']);
    expect(sail(game).turn).toBe(game.turn + 1);
  });

  it('can still be played with no tokens left, and the year ends once nothing is left to play', () => {
    let game = edit(fresh(12), { hand: hand('charter', 'charter'), tokens: { action: 0, fleet: 3 } });
    game = play(game, 100);
    expect(game.phase).toBe('sail');
    game = play(game, 101);
    expect([game.phase, game.yearEnd?.year]).toEqual(['market', 1]);
  });

  it('do what they say', () => {
    const islands = islandsOf(fresh(12));
    const sea = seaOf(fresh(12)).find((h) => hexNeighbors(h).some((n) => hexKey(n) === hexKey(islands[0]!)))!;
    const ships = withShips(fresh(12), [0, islands[0]!], [0, islands[1]!], horror('cultist', sea), horror('kraken', sea));
    const base = { ...ships, claims: islands.slice(0, 2).map((hex) => ({ owner: 0, hex, spent: false })) };
    const deck = hand('charter', 'charter');
    const after = (kind: CardKind, where?: Hex) => play(edit(base, { hand: [{ id: 50, kind }], deck }), 50, where);
    expect(coins(after('levy'))).toBe(1 + 2 + 2);
    // Two horrors beside a ship: the bounty counts both.
    expect(coins(after('blackmail'))).toBe(1 + 6);
    expect(coins(after('ledger'))).toBe(1 + 1 + 2);
    expect(coins(after('grapnel'))).toBe(1 + 3);
    expect(after('wisp').players[0]!.tokens.action).toBe(4);
    const orders = after('orders').players[0]!;
    expect([orders.tokens.action, orders.hand.length, orders.deck.length]).toEqual([4, 2, 0]);
    expect(after('chart').players[0]!.hand).toHaveLength(2);
    // Cursed treasure pays well, and leaves a Cursed Doubloon behind.
    const gold = after('sapphire');
    expect(coins(gold)).toBe(1 + 6);
    expect(gold.players[0]!.discard.map((c) => c.kind)).toEqual(['cursed']);
    expect(gold.nextCardId).toBe(base.nextCardId + 1);
  });

  it('strike the Deep, burn its shrines, and bargain with it', () => {
    const islands = islandsOf(fresh(12));
    const sea = seaOf(fresh(12)).find((h) => hexNeighbors(h).some((n) => hexKey(n) === hexKey(islands[0]!)))!;
    const far = seaOf(fresh(12)).find((h) => hexDistance(h, sea) > 3)!;
    const base = withDeep(withShips(fresh(12), [0, islands[0]!], horror('cultist', sea), horror('kraken', sea), horror('kraken', far)), { doom: 5 });
    const holding = (kind: CardKind, extra: Partial<Game> = {}) => edit({ ...base, ...extra }, { hand: [{ id: 50, kind }], deck: [] });

    // A harpoon only reaches horrors on or next to your ships, and falls on the weakest first.
    const harpoon = holding('harpoon');
    expect(cardTargets(harpoon, 0, { id: 50, kind: 'harpoon' })).toEqual([sea]);
    const struck = play(harpoon, 50, sea);
    expect(struck.ships.filter((s) => s.owner === DEEP).map((s) => [s.horror, s.hp ?? 2])).toEqual([['kraken', 1], ['kraken', 2]]);
    expect(coins(struck)).toBe(1 + 1);
    // The trident sinks them both, for both bounties.
    const trident = play(holding('trident'), 50, sea);
    expect(trident.ships.filter((s) => hexKey(s.hex) === hexKey(sea))).toEqual([]);
    expect(coins(trident)).toBe(1 + 1 + 2);
    // Hits left over fall on the Drowned.
    const beach = holding('harpoon', { ships: base.ships.filter((s) => s.owner === 0), garrisons: [{ owner: DEEP, hex: islands[0]!, count: 3 }] });
    expect(play(beach, 50, islands[0]!).garrisons).toEqual([{ owner: DEEP, hex: islands[0]!, count: 1 }]);

    // An Elder Sign burns a shrine next to your ships, even a guarded one, and doom falls.
    const shrine = holding('elder', { ports: [...base.ports, { owner: DEEP, hex: sea }] });
    expect(cardTargets(shrine, 0, { id: 50, kind: 'elder' })).toEqual([sea]);
    const burned = play(shrine, 50, sea);
    expect([burned.ports.some((p) => p.owner === DEEP), burned.deep.doom]).toEqual([false, 4]);
    expect(cardProblem(holding('elder'), 50)).toMatch(/No Choir shrine/);

    // Pacts pay well, and the Sleeper hears.
    const bargain = play(holding('bargain'), 50);
    expect([coins(bargain), bargain.players[0]!.tokens.action, bargain.deep.doom]).toEqual([1 + 6, 5, 6]);
    expect(play(holding('pearl'), 50).players[0]!.mana).toBe(5);
    expect(play(holding('sunstone'), 50).deep.doom).toBe(3);
  });

  it('can sink the woken Sleeper outside any battle', () => {
    const near = hexNeighbors(CENTER)[0]!;
    const game = edit(withDeep(withShips(fresh(12), [0, near], horror('sleeper', CENTER, 3)), { awake: true }), { hand: [{ id: 50, kind: 'trident' }] });
    expect(play(game, 50, CENTER).result).toEqual({ winner: 0, by: 'banished' });
  });

  it('found ports under your ships, and launch free ships in them', () => {
    const base = withShips(fresh(12), [0, at(0, 1)]);
    const game = edit(base, { hand: [{ id: 50, kind: 'deed' }, { id: 51, kind: 'shipwright' }] });
    expect(cardTargets(game, 0, { id: 50, kind: 'deed' })).toEqual([at(0, 1)]);
    expect(isLegal(game, { type: 'card', cardId: 50 })).toBe(false);
    expect(isLegal(game, { type: 'card', cardId: 50, at: CENTER })).toBe(false);
    const founded = play(game, 50, at(0, 1));
    expect(portsOf(founded, 0)).toEqual([portOf(game), at(0, 1)]);
    const launched = play(founded, 51, at(0, 1));
    expect(launched.ships.filter((s) => hexKey(s.hex) === '0,1')).toHaveLength(2);
    // Building works in the new port too.
    expect(isLegal(edit(launched, { coins: 2 }), shipAt(at(0, 1)))).toBe(true);
  });

  it('refuse to be wasted, and say why', () => {
    const game = edit(fresh(12), { hand: hand('blackmail', 'conduct', 'cursed', 'grapnel') });
    expect(isLegal(game, { type: 'card', cardId: 100 })).toBe(false);
    expect(cardProblem(game, 100)).toMatch(/No horror/);
    expect(cardProblem(game, 101)).toMatch(/battle/);
    expect(cardProblem(game, 102)).toMatch(/cannot be played/);
    expect(cardProblem(game, 103)).toMatch(/No Choir ship/);
  });
});

describe('years', () => {
  it('lets the player act until out of tokens, then refunds them and opens the market', () => {
    let game = fresh(12);
    let turns = 0;
    while (game.year === 1) {
      game = sail(game);
      turns++;
    }
    expect(turns).toBe(3);
    expect(game.phase).toBe('market');
    expect(game.yearEnd?.year).toBe(1);
    expect(isLegal(game, { type: 'pass' })).toBe(false);
    game = closeMarket(game);
    expect([game.phase, game.active, game.yearEnd]).toEqual(['sail', 0, null]);
    expect(game.players[0]!.tokens.action).toBe(3);
  });

  it('turns a new ward, due three years on', () => {
    const game = endYear(fresh(12));
    expect(game.revealed).toHaveLength(OPENING_WARDS + 1);
    expect(game.yearEnd!.revealed).toBe(game.revealed.at(-1));
    expect(game.deadlines[game.revealed.at(-1)!]).toBe(2 + WARD_YEARS - 1);
    expect(game.hidden).toHaveLength(OBJECTIVE_IDS.length - OPENING_WARDS - 1);
  });

  it('discards unplayed cards, and deals five fresh ones once the market closes, reshuffling as needed', () => {
    const start = edit(fresh(12), { hand: hand('conduct', 'marque'), deck: hand('charter', 'charter', 'charter').map((c) => ({ ...c, id: c.id + 10 })) });
    let game = endYear(start);
    expect(game.players[0]!.hand).toEqual([]);
    expect(game.players[0]!.discard.map((c) => c.kind)).toEqual(expect.arrayContaining(['conduct', 'marque']));
    game = closeMarket(game);
    const p = game.players[0]!;
    expect(p.hand.length).toBeGreaterThanOrEqual(4);
    expect(p.hand.map((c) => c.kind)).toEqual(expect.arrayContaining(['charter', 'charter', 'charter', 'conduct', 'marque'].slice(0, p.hand.length - 1)));
  });

  it('seals every face-up ward the player meets, and only those', () => {
    const start = { ...fresh(12), revealed: ['center', 'armada'] as ObjectiveId[], hidden: ['rim', 'landless', 'together'] as ObjectiveId[] };
    // Six ships on the centre meet both, and Wolf Pack (face down) too. One spare, in case a kraken comes.
    const six = Array.from({ length: 6 }, (): Spec => [0, CENTER]);
    const game = endYear(withShips(start, ...six));
    expect(game.players[0]!.scored).toEqual(['center', 'armada']);
    expect(game.yearEnd!.sealed).toEqual(['center', 'armada']);
  });

  /** Every ward but one already sealed. */
  const nearly: ObjectiveId[] = ['armada', 'rim', 'hoard', 'scholar'];

  it('wins the game when the fifth ward is sealed', () => {
    const start = edit({ ...fresh(12), revealed: ['center', ...nearly] }, { scored: nearly });
    const game = endYear(withShips(start, [0, CENTER]));
    expect(victoryPoints(game.players[0]!)).toBe(WIN_POINTS);
    expect(game.result).toEqual({ winner: 0, by: 'wards' });
    expect(game.yearEnd!.mythos).toBeNull();
    expect(isLegal(game, { type: 'pass' })).toBe(false);
  });
});

describe('market', () => {
  const shop = (mana: number) => endYear(edit(fresh(12), { mana }));

  it('lets the player buy until done, then starts the year', () => {
    let game = shop(20);
    expect([game.active, game.phase]).toEqual([0, 'market']);
    const purse = game.players[0]!.mana;
    const first = game.market[0]!;
    game = applyAction(game, { type: 'buy', cardId: first.id, exhaust: [] });
    expect(game.players[0]!.discard.map((c) => c.id)).toContain(first.id);
    expect(game.players[0]!.mana).toBe(purse - CARDS[first.kind].cost);
    expect(game.market).toHaveLength(5);
    expect(game.market.map((c) => c.id)).not.toContain(first.id);
    game = applyAction(game, { type: 'done' });
    expect(game.phase).toBe('sail');
  });

  it('refuses what you cannot afford', () => {
    // Coins never buy cards: only mana does.
    const game = edit(shop(0), { mana: 0, coins: 50 });
    for (const card of game.market) expect(isLegal(game, { type: 'buy', cardId: card.id, exhaust: [] })).toBe(false);
    expect(isLegal(game, { type: 'move', shipIds: [1], to: at(0, 0) })).toBe(false);
  });

  it('sells only cards far better than the starting ones', () => {
    for (const kind of MARKET_KINDS) expect(CARDS[kind].cost).toBeGreaterThanOrEqual(2);
  });
});

describe('events', () => {
  it('has a blessing and a curse for every terrain', () => {
    const terrains = Object.keys(TALES) as Terrain[];
    expect(terrains).toHaveLength(11);
    const titles = terrains.flatMap((t) => [TALES[t].blessing.title, TALES[t].curse.title]);
    expect(new Set(titles).size).toBe(22);
  });

  it('happens each year on a tile where the player has a ship', () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      const start = withShips(fresh(seed), [0, at(0, 1)], [0, at(1, 1)]);
      const game = endYear(start);
      const event = game.yearEnd!.event!;
      expect(['0,1', '1,1']).toContain(hexKey(event.hex));
      expect(event.terrain).toBe(terrainOf(start, event.hex));
      seen.add(`${event.terrain}:${event.blessed}`);
      expect(coins(game)).toBeGreaterThanOrEqual(0);
      expect(count(game, 0)).toBeGreaterThanOrEqual(1);
    }
    expect(seen.size).toBeGreaterThan(8);
  });

  it('never lets the kraken of a tale sink the last ship', () => {
    for (let seed = 0; seed < 300; seed++) {
      const game = endYear(withShips(fresh(seed), [0, seaOf(fresh(seed))[1]!]));
      expect(count(game, 0)).toBe(1);
      expect(game.result).toBeNull();
    }
  });
});

describe('wards', () => {
  const met = (game: Game, id: ObjectiveId, ...ships: Spec[]) => OBJECTIVES[id].isMet(withShips(game, ...ships), 0);
  const game = fresh(12);
  const island = islandsOf(game)[0]!;
  const rim = game.map.tiles.map((t) => t.hex).filter((h) => hexDistance(h, CENTER) === 3);

  it('checks the ones about where the fleet is', () => {
    expect(met(game, 'center', [0, CENTER], [0, rim[0]!])).toBe(true);
    expect(met(game, 'center', [0, at(0, 1)])).toBe(false);
    expect(met(game, 'landless', [0, rim[0]!], [0, seaOf(game)[0]!])).toBe(true);
    expect(met(game, 'landless', [0, island])).toBe(false);
    expect(met(game, 'rim', [0, rim[0]!], [0, rim[5]!])).toBe(true);
    expect(met(game, 'rim', [0, rim[0]!], [0, CENTER])).toBe(false);
    expect(met(game, 'together', [0, at(1, 1)], [0, at(1, 1)])).toBe(true);
    expect(met(game, 'together', [0, at(1, 1)])).toBe(false);
    expect(met(game, 'together', [0, at(1, 1)], [0, at(1, 0)])).toBe(false);
    expect(met(game, 'armada', ...Array.from({ length: 5 }, (): Spec => [0, CENTER]))).toBe(true);
    expect(met(game, 'armada', ...Array.from({ length: 4 }, (): Spec => [0, CENTER]), horror('kraken', CENTER))).toBe(false);
  });

  it('checks the ones about the Deep', () => {
    const temple = game.map.tiles.find((t) => t.terrain === 'temple')!.hex;
    expect(OBJECTIVES.purge.isMet(game, 0)).toBe(true);
    expect(OBJECTIVES.purge.isMet({ ...game, garrisons: [{ owner: DEEP, hex: island, count: 1 }] }, 0)).toBe(false);
    expect(OBJECTIVES.purge.isMet({ ...game, garrisons: [{ owner: 0, hex: island, count: 1 }] }, 0)).toBe(true);
    expect(met(game, 'silence', [0, CENTER], horror('cultist', at(0, 1)))).toBe(terrainOf(game, at(0, 1)) !== 'temple' && terrainOf(game, at(0, 1)) !== 'ruins');
    expect(met(game, 'silence', [0, CENTER], horror('cultist', temple))).toBe(false);
    expect(met(game, 'silence', [0, CENTER], horror('kraken', temple))).toBe(true);
  });
});

describe('battles', () => {
  /**
   * A lone ship meets a lone Choir ship at (0, 1), on a different roll of the dice each turn number. The player has no
   * port, so losing every ship loses the game.
   */
  const duel = (turn: number, mine = 1, theirs = 1, cards: CardKind[] = [], kind: HorrorKind = 'cultist') => {
    let game = withShips(
      { ...fresh(12), ports: [] },
      ...Array.from({ length: mine }, (): Spec => [0, at(0, 2)]),
      ...Array.from({ length: theirs }, () => horror(kind, at(0, 1))),
    );
    game = edit({ ...game, turn }, { hand: hand(...cards) });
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

  it('is an even fight against a Choir ship, and pays its bounty', () => {
    const tally = { mine: 0, theirs: 0, both: 0 };
    for (let turn = 0; turn < 4000; turn++) {
      const game = duel(turn);
      const left = [count(game, 0), count(game, DEEP)];
      if (left[0] === 1) {
        tally.mine++;
        expect(left).toEqual([1, 0]);
        expect([game.result, coins(game)]).toEqual([null, 2]);
      } else {
        expect(game.result).toEqual({ winner: null, by: 'sinking' });
        if (left[1] === 1) tally.theirs++;
        else tally.both++;
      }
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
      expect(Math.min(count(game, 0), count(game, DEEP))).toBe(0);
    }
  });

  it('lets a kraken roll two dice and take two hits, and keeps its wounds', () => {
    let wounded = 0;
    for (let turn = 0; turn < 300; turn++) {
      const game = duel(turn, 3, 1, [], 'kraken');
      const { throws } = game.battle!;
      expect(throws[0]!.rolls.filter((r) => r.owner === DEEP)).toHaveLength(2);
      const hits = throws.flatMap((t) => t.rolls).filter((r) => r.owner === 0 && r.hit).length;
      const kraken = game.ships.find((s) => s.owner === DEEP);
      if (kraken) {
        expect(kraken.hp ?? 2).toBe(2 - hits);
        if (kraken.hp === 1) wounded++;
      } else {
        expect(hits).toBeGreaterThanOrEqual(2);
        expect(coins(game)).toBe(3);
      }
    }
    expect(wounded).toBeGreaterThan(0);
  });

  it('waits for the player to pledge a battle card; the Deep never plays one', () => {
    const met = duel(1, 1, 1, ['marque', 'charter']);
    expect(met.standoff).not.toBeNull();
    expect(met.battle).toBeNull();
    expect(toAct(met)).toBe(0);
    expect(isLegal(met, { type: 'pass' })).toBe(false);
    expect(isLegal(met, { type: 'pledge', cardId: 999 })).toBe(false);
    // A turn card is no good in battle.
    expect(isLegal(met, { type: 'pledge', cardId: 101 })).toBe(false);
    const done = applyAction(met, { type: 'pledge', cardId: 100 });
    expect(done.standoff).toBeNull();
    expect(done.battle!.cards).toEqual({ 0: 'marque', [DEEP]: null });
    expect(done.players[0]!.hand.map((c) => c.kind)).toEqual(['charter']);
  });

  it('skips the pledge without battle cards', () => {
    const met = duel(1, 1, 1, ['charter']);
    expect(met.standoff).toBeNull();
    expect(met.battle!.cards).toEqual({ 0: null, [DEEP]: null });
  });

  it('gives an extra first die for a Letter of Marque, and blocks the first hit for a Safe Conduct', () => {
    let blocked = 0;
    for (let turn = 0; turn < 300; turn++) {
      const marque = applyAction(duel(turn, 1, 1, ['marque']), { type: 'pledge', cardId: 100 });
      const { throws } = marque.battle!;
      expect(throws[0]!.rolls.filter((r) => r.owner === 0)).toHaveLength(2);
      expect(throws[0]!.rolls.filter((r) => r.shipId === null)).toHaveLength(1);
      expect(throws[1]?.rolls ?? []).not.toContainEqual(expect.objectContaining({ shipId: null }));
      const shielded = applyAction(duel(turn, 1, 1, ['conduct']), { type: 'pledge', cardId: 100 });
      const hits = shielded.battle!.throws.flatMap((t) => t.rolls).filter((r) => r.owner === DEEP && r.hit);
      if (hits.length > 0) {
        expect(hits[0]!.blocked).toBe(true);
        blocked++;
      }
    }
    expect(blocked).toBeGreaterThan(100);
  });

  it('burns an undefended port when a horror sails into it', () => {
    const start = withShips(fresh(12), [0, CENTER]);
    const home = portOf(start);
    const beside = hexNeighbors(home).find((h) => hexDistance(h, CENTER) <= start.map.radius)!;
    let game = withShips({ ...start, deep: { ...start.deep, stirrings: 1 } }, [0, CENTER], horror('cultist', beside));
    game = sail(game);
    expect(toAct(game)).toBe(DEEP);
    game = applyAction(game, { type: 'deep' });
    expect(portsOf(game, 0)).toEqual([]);
    expect(game.result).toBeNull();
  });

  it('allows nothing more once the game is over', () => {
    const over = [...Array(50).keys()].map((t) => duel(t)).find((g) => g.result)!;
    const actions: Action[] = [{ type: 'pass' }, shipAt(CENTER), { type: 'card', cardId: 1 }, { type: 'deep' }];
    for (const action of actions) expect(isLegal(over, action)).toBe(false);
    expect(routes(over, 'move')).toEqual([]);
  });
});

describe('ai', () => {
  const play = (seed: number, turns = 4000) => {
    let game = newGame(seed);
    game = { ...game, players: game.players.map((p) => ({ ...p, controller: 'ai' as const })) };
    const log: Action[] = [];
    for (let i = 0; i < turns && !game.result; i++) {
      const action = chooseAction(game);
      log.push(action);
      game = applyAction(game, action);
    }
    return { game, log };
  };

  it('works toward the open ward that breaks soonest', () => {
    const game = { ...fresh(5), revealed: ['center', 'rim', 'armada'] as ObjectiveId[], deadlines: { center: 3, rim: 2, armada: 4 } };
    expect(targetOf(game, 0)).toBe('rim');
    expect(targetOf(edit(game, { scored: ['rim'] }), 0)).toBe('center');
    expect(targetOf({ ...game, broken: ['rim'] }, 0)).toBe('center');
    expect(targetOf(edit(game, { scored: ['center', 'rim', 'armada'] }), 0)).toBeNull();
  });

  it('sails for the centre when that is the ward', () => {
    for (let seed = 0; seed < 20; seed++) {
      const game = { ...fresh(seed), revealed: ['center'] as ObjectiveId[], deadlines: { center: 3 } };
      const action = chooseAction(game);
      if (action.type === 'move' || action.type === 'faction') {
        expect(hexDistance(action.to!, CENTER)).toBeLessThanOrEqual(hexDistance(game.ships[0]!.hex, CENTER));
      }
    }
  });

  it('builds toward an Armada when it can afford to', () => {
    const game = edit({ ...fresh(3), revealed: ['armada'] as ObjectiveId[], deadlines: { armada: 3 } }, { coins: 6 });
    expect(chooseAction(game).type).toBe('build');
  });

  it('lets the Deep stir when it is the Deep’s turn, and pledges a battle card when it has one', () => {
    const start = withShips(fresh(12), [0, at(0, 2)], horror('cultist', at(-1, 2)));
    expect(chooseAction({ ...start, deep: { ...start.deep, queue: [2] } })).toEqual({ type: 'deep' });
    let game = withShips(fresh(12), [0, at(0, 2)], horror('cultist', at(0, 1)));
    game = edit(game, { hand: hand('marque') });
    expect(chooseAction(sailTo(game, at(0, 1), 1))).toEqual({ type: 'pledge', cardId: 100 });
  });

  it('plays whole games legally and repeatably, as plain data, reaching an end', () => {
    const used = new Set<string>();
    const ends = new Set<string>();
    for (let seed = 0; seed < 10; seed++) {
      const { game, log } = play(seed);
      expect(game).toEqual(play(seed).game);
      expect(JSON.parse(JSON.stringify(game))).toEqual(game);
      expect(game.result).not.toBeNull();
      ends.add(game.result!.by);
      for (const a of log) used.add(a.type);
    }
    expect([...used]).toEqual(expect.arrayContaining(['build', 'buy', 'card', 'deep', 'done', 'faction', 'move', 'pledge']));
    expect(ends.size).toBeGreaterThan(0);
  }, 60_000);
});
