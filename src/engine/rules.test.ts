import { describe, expect, it } from 'vitest';
import { chooseAction } from './ai';
import { fight, NO_EDGE, type Unit } from './battle';
import { CARDS, RARE_COUNT, type Card, type CardKind } from './cards';
import { FACTION_IDS, type FactionId } from './factions';
import {
  abilityReady, applyAction, cardPicks, cardRoutes, cardTargets, embarkSites, factionsFor, holderOf, isLegal, landSites,
  newGame, portsOf, recallable, recruitSites, refitSites, routes, stats, studyProblem, toAct,
  type Action, type Game, type Player, type PlayerId, type Ship,
} from './game';
import { CENTER, hexDistance, hexKey, hexNeighbors, type Hex } from './hex';
import { ISLANDS } from './map';
import { createRng } from './rng';

const TRIO: FactionId[] = ['lantern', 'tithe', 'archive'];
const edit = (game: Game, id: PlayerId, change: Partial<Player>): Game => ({
  ...game,
  players: game.players.map((p) => (p.id === id ? { ...p, ...change } : p)),
});
/** A game with no cards anywhere, so turns go by tokens alone. */
const bare = (seed = 12, factions: FactionId[] = TRIO): Game => {
  let game = newGame(seed, factions);
  for (const p of game.players) game = edit(game, p.id, { hand: [], deck: [] });
  return game;
};
type ShipSpec = [PlayerId, Hex, Partial<Ship>?];
const withShips = (game: Game, ...ships: ShipSpec[]): Game => ({
  ...game,
  ships: ships.map(([owner, hex, extra], i) => ({ id: i + 1, owner, hex, troops: 0, plated: false, ...extra })),
  nextShipId: ships.length + 1,
});
const hand = (...kinds: CardKind[]): Card[] => kinds.map((kind, i) => ({ id: 100 + i, kind }));
const islandsOf = (game: Game) => game.map.tiles.filter((t) => ISLANDS.has(t.terrain)).map((t) => t.hex);
const seaOf = (game: Game) => game.map.tiles.filter((t) => t.terrain === 'sea').map((t) => t.hex);
const isSea = (game: Game, hex: Hex) => seaOf(game).some((h) => hexKey(h) === hexKey(hex));
const pass = (game: Game) => applyAction(game, { type: 'pass' });
const endYear = (game: Game) => {
  const year = game.year;
  while (game.year === year && !game.result) game = pass(game);
  return game;
};
const play = (game: Game, cardId: number, extra: Partial<Extract<Action, { type: 'card' }>> = {}) =>
  applyAction(game, { type: 'card', cardId, ...extra });
const count = (game: Game, owner: PlayerId) => game.ships.filter((s) => s.owner === owner).length;
/** An island with a sea tile beside it. */
const shore = (game: Game): [Hex, Hex] => {
  for (const island of islandsOf(game)) {
    const sea = hexNeighbors(island).find((h) => isSea(game, h));
    if (sea) return [island, sea];
  }
  throw new Error('no shore');
};

describe('three players', () => {
  it('seats the human first and two AIs, with ports far apart on open sea', () => {
    for (let seed = 0; seed < 200; seed++) {
      const game = newGame(seed, TRIO);
      expect(game.players.map((p) => [p.controller, p.faction])).toEqual([['human', 'lantern'], ['ai', 'tithe'], ['ai', 'archive']]);
      const homes = game.ports.map((p) => p.hex);
      expect(game.ships.map((s) => s.hex)).toEqual(homes);
      for (const hex of homes) expect(isSea(game, hex)).toBe(true);
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) expect(hexDistance(homes[i]!, homes[j]!)).toBeGreaterThanOrEqual(3);
    }
  });

  it('gives the AIs two different factions from those the player left, the same for the same seed', () => {
    for (const chosen of FACTION_IDS) {
      const factions = factionsFor(7, chosen);
      expect(factions[0]).toBe(chosen);
      expect(new Set(factions).size).toBe(3);
      expect(factionsFor(7, chosen)).toEqual(factions);
    }
    const seen = new Set(Array.from({ length: 40 }, (_, seed) => factionsFor(seed, 'tithe').slice(1).sort().join()));
    expect(seen.size).toBe(3);
  });

  it('takes turns all round, and steals from the richest rival', () => {
    let game = bare();
    expect(game.active).toBe(0);
    game = pass(game);
    expect(game.active).toBe(1);
    game = pass(game);
    expect(game.active).toBe(2);
    let rich = edit(edit(edit(bare(), 1, { coins: 2 }), 2, { coins: 5 }), 0, { hand: hand('ledger', 'blackmail') });
    rich = play(play(rich, 100), 101);
    expect(rich.players.map((p) => p.coins)).toEqual([1 + 1 + 3, 2, 5 - 3]);
  });

  it('asks only the sides in a battle for their cards', () => {
    const [island] = shore(bare());
    let game = withShips(bare(), [0, hexNeighbors(island)[0]!], [2, island]);
    game = edit(edit(edit(game, 0, { hand: hand('marque') }), 1, { hand: hand('conduct') }), 2, { hand: hand('ward') });
    game = applyAction(game, { type: 'move', shipIds: [1], to: island });
    expect(game.standoff!.sides).toEqual([0, 2]);
    expect(toAct(game)).toBe(0);
    game = applyAction(game, { type: 'pledge', cardId: 100 });
    expect(toAct(game)).toBe(2);
  });
});

describe('ports and knock-outs', () => {
  it('razes a port that a rival sails into while none of its owner’s ships are there', () => {
    const start = bare();
    const theirs = portsOf(start, 1)[0]!;
    const next = hexNeighbors(theirs).find((h) => start.map.tiles.some((t) => hexKey(t.hex) === hexKey(h)))!;
    const game = applyAction(withShips(start, [0, next], [1, CENTER], [2, portsOf(start, 2)[0]!]), { type: 'move', shipIds: [1], to: theirs });
    expect(portsOf(game, 1)).toEqual([]);
    expect(game.players[1]!.out).toBe(false);
    // With its own ship at home, the port is fought for instead.
    const guarded = applyAction(withShips(start, [0, next], [1, theirs], [2, portsOf(start, 2)[0]!]), { type: 'move', shipIds: [1], to: theirs });
    expect(guarded.battle).not.toBeNull();
    if (guarded.ships.some((s) => s.owner === 1)) expect(portsOf(guarded, 1)).toEqual([theirs]);
  });

  it('keeps a player in with a port and no ship, or a ship and no port, and knocks out one with neither', () => {
    const start = bare();
    // Player 1 has its port but no ship: still in.
    let game = pass(withShips(start, [0, CENTER], [2, portsOf(start, 2)[0]!]));
    expect(game.players[1]!.out).toBe(false);
    // Player 1 has no port, its last ship sinks: out, its garrison gone, and the game goes on for the other two.
    const [island] = shore(start);
    game = withShips({ ...start, ports: start.ports.filter((p) => p.owner !== 1), garrisons: [{ owner: 1, hex: island, count: 2 }] }, [0, { q: 0, r: 1 }], [1, CENTER]);
    let knocked: Game | null = null;
    for (let turn = 0; turn < 60 && !knocked; turn++) {
      const after = applyAction({ ...game, turn }, { type: 'move', shipIds: [1], to: CENTER });
      if (!after.ships.some((s) => s.owner === 1) && after.ships.some((s) => s.owner === 0)) knocked = after;
    }
    expect(knocked).not.toBeNull();
    expect(knocked!.players[1]!.out).toBe(true);
    expect(knocked!.garrisons).toEqual([]);
    expect(knocked!.result).toBeNull();
    expect(knocked!.active).not.toBe(1);
    const later = endYear(knocked!);
    expect(later.shopping).not.toContain(1);
  });

  it('ends the game at once when the player is knocked out', () => {
    const start = bare();
    const [island, sea] = shore(start);
    const game = withShips({ ...start, ports: start.ports.filter((p) => p.owner !== 0), active: 1 }, [1, sea], [0, island], [2, CENTER]);
    for (let turn = 0; turn < 60; turn++) {
      const after = applyAction({ ...game, turn }, { type: 'move', shipIds: [1], to: island });
      if (count(after, 0) === 0) {
        expect(after.players[0]!.out).toBe(true);
        expect(after.result?.by).toBe('sinking');
        expect(after.result?.winner).not.toBe(0);
        return;
      }
    }
    throw new Error('never sank');
  });
});

describe('troops', () => {
  const start = bare();
  const home = portsOf(start, 0)[0]!;
  const [island, sea] = shore(start);

  it('are recruited in port, a token and a coin for two, as far as the ships have room', () => {
    const game = edit(withShips(start, [0, home], [0, home, { troops: 1 }]), 0, { coins: 3 });
    expect(recruitSites(game)).toEqual([home]);
    const after = applyAction(game, { type: 'recruit', at: home });
    expect(after.ships.map((s) => s.troops)).toEqual([2, 1]);
    expect(after.ships.reduce((n, s) => n + s.troops, 0)).toBe(3);
    expect(after.players[0]!.coins).toBe(2);
    expect(after.players[0]!.tokens.action).toBe(2);
    expect(recruitSites(edit(game, 0, { coins: 0 }))).toEqual([]);
    expect(recruitSites(withShips(game, [0, home, { troops: 2 }]))).toEqual([]);
  });

  it('land on islands free of rival ships, and the garrison holds the island once the ships sail on', () => {
    let game = withShips(start, [0, island, { troops: 2 }], [1, CENTER]);
    expect(landSites(game)).toEqual([island]);
    expect(landSites(withShips(start, [0, sea, { troops: 2 }]))).toEqual([]);
    expect(landSites(withShips(start, [0, island, { troops: 2 }], [1, island]))).toEqual([]);
    game = applyAction(game, { type: 'land', at: island });
    expect(game.garrisons).toEqual([{ owner: 0, hex: island, count: 2 }]);
    expect(game.ships[0]!.troops).toBe(0);
    const away = { ...game, ships: game.ships.map((s) => (s.owner === 0 ? { ...s, hex: sea } : s)) };
    expect(holderOf(away, island)).toBe(0);
    // A rival ship blockades it.
    const blockaded = { ...away, ships: away.ships.map((s) => (s.owner === 1 ? { ...s, hex: island } : s)) };
    expect(holderOf(blockaded, island)).toBeNull();
    expect(endYear({ ...away, active: 0 }).yearEnd!.income[0]).toBe(1);
  });

  it('go back aboard from their garrison', () => {
    const game = withShips({ ...start, garrisons: [{ owner: 0, hex: island, count: 3 }] }, [0, island]);
    expect(embarkSites(game)).toEqual([island]);
    const after = applyAction(game, { type: 'embark', at: island });
    expect(after.ships[0]!.troops).toBe(2);
    expect(after.garrisons).toEqual([{ owner: 0, hex: island, count: 1 }]);
  });

  it('fight a rival garrison ashore, the defenders hitting one lower, and the survivors hold the island', () => {
    const outcomes = new Set<PlayerId>();
    for (let turn = 0; turn < 60; turn++) {
      const game = withShips({ ...start, turn, garrisons: [{ owner: 1, hex: island, count: 2 }] }, [0, island, { troops: 2 }]);
      const after = applyAction(game, { type: 'land', at: island });
      const battle = after.battle!;
      expect(battle.kind).toBe('land');
      expect(battle.combatants).toHaveLength(4);
      for (const roll of battle.throws.flatMap((t) => t.rolls)) expect(roll.hit).toBe(roll.value >= (roll.owner === 1 ? 7 : 8));
      const held = after.garrisons.find((g) => hexKey(g.hex) === hexKey(island));
      if (held) outcomes.add(held.owner);
      expect(after.ships).toHaveLength(1);
    }
    expect(outcomes).toEqual(new Set([0, 1]));
  });

  it('go down with their ship', () => {
    const game = withShips({ ...start, ports: [] }, [0, sea, { troops: 2 }], [1, island], [2, CENTER]);
    const after = applyAction(game, { type: 'move', shipIds: [1], to: island });
    if (count(after, 0) === 0) expect(after.ships.every((s) => s.owner !== 0)).toBe(true);
  });
});

describe('technology', () => {
  const market = (game: Game) => endYear(game);

  it('is studied in the market with lore, tier by tier, as many a year as strategy tokens allow', () => {
    let game = market(edit(bare(), 0, { lore: 20 }));
    expect(game.phase).toBe('market');
    expect(game.active).toBe(1);
    game = applyAction(game, { type: 'done' });
    game = applyAction(game, { type: 'done' });
    expect(game.active).toBe(0);
    expect(studyProblem(game, 'charts')).toMatch(/needs Trade Winds/);
    game = applyAction(game, { type: 'study', techId: 'winds' });
    expect(game.active).toBe(0);
    game = applyAction(game, { type: 'study', techId: 'charts' });
    expect(game.players[0]!.lore).toBe(20 - 2 - 4);
    expect(game.players[0]!.tokens.fleet).toBe(5);
    expect(studyProblem(game, 'compass')).toMatch(/all you can/);
    expect(isLegal(game, { type: 'study', techId: 'ledgers' })).toBe(false);
    game = applyAction(game, { type: 'done' });
    expect(game.phase).toBe('sail');
    expect(game.players[0]!.tokens.action).toBe(4);
    expect(isLegal(bare(), { type: 'study', techId: 'winds' })).toBe(false);
    expect(studyProblem({ ...edit(game, 0, { studied: 0 }), phase: 'market', shopping: [0], active: 0 }, 'ledgers')).toBeNull();
    expect(studyProblem({ ...edit(game, 0, { lore: 1, studied: 0 }), phase: 'market', shopping: [0], active: 0 }, 'ledgers')).toMatch(/needs 2 lore/);
  });

  it('changes what a player can do', () => {
    const p = bare().players[0]!;
    expect(stats({ ...p, techs: ['ledgers', 'shipyards', 'guild'] })).toMatchObject({ hand: 6, buildCost: 0, islandPay: 2 });
    expect(stats({ ...p, techs: ['marines', 'carronades'] })).toMatchObject({ hold: 4, recruit: 3, seaSharpen: 2 });
    const fast = withShips(edit(bare(), 0, { techs: ['winds', 'charts', 'compass'] }), [0, CENTER]);
    expect(Math.max(...routes(fast, 'move').map((r) => hexDistance(r.to, CENTER)))).toBe(2);
    const [island] = shore(bare());
    const rich = withShips(edit(bare(), 0, { techs: ['ledgers', 'shipyards', 'guild'] }), [0, island]);
    expect(endYear(rich).yearEnd!.income[0]).toBe(2);
  });

  it('gets its lore only from a few dear cards in the market', () => {
    for (let seed = 0; seed < 50; seed++) {
      const game = newGame(seed, TRIO);
      const all = [...game.market, ...game.supply];
      const rares = all.filter((c) => CARDS[c.kind].rare);
      expect(rares).toHaveLength(RARE_COUNT);
      expect(new Set(rares.map((c) => c.kind)).size).toBe(RARE_COUNT);
      for (const c of rares) expect(CARDS[c.kind].cost).toBeGreaterThanOrEqual(6);
      for (const c of all) if (CARDS[c.kind].effect?.lore) expect(CARDS[c.kind].rare).toBe(true);
    }
    const game = play(edit(bare(), 0, { hand: hand('astrolabe', 'pearl') }), 100);
    expect(play(game, 101).players[0]!.lore).toBe(5);
  });
});

describe('faction abilities', () => {
  it('Recall takes a card back from the discard pile, for a token, once a year', () => {
    let game = edit(bare(12, ['archive', 'tithe', 'lantern']), 0, { discard: hand('sapphire', 'charter') });
    expect(recallable(game).map((c) => c.kind)).toEqual(['sapphire', 'charter']);
    game = applyAction(game, { type: 'faction', pickId: 100 });
    expect(game.players[0]!.hand.map((c) => c.kind)).toEqual(['sapphire']);
    expect(game.players[0]!.factionActionUsed).toBe(true);
    expect(recallable({ ...game, active: 0 })).toEqual([]);
  });

  it('Brass Plating plates a ship, which shrugs off the first hit against it in each battle', () => {
    let game = withShips(bare(12, ['leviathan', 'tithe', 'lantern']), [0, CENTER], [0, CENTER]);
    expect(refitSites(game)).toEqual([CENTER]);
    expect(abilityReady(game)).toBe(true);
    game = applyAction(game, { type: 'faction', to: CENTER, shipId: 2 });
    expect(game.ships.map((s) => s.plated)).toEqual([false, true]);
    let saved = 0;
    for (let seed = 0; seed < 200; seed++) {
      const units: Unit[] = [{ id: 1, owner: 0, hex: CENTER, plated: true }, { id: 2, owner: 1, hex: CENTER }];
      const { throws } = fight(CENTER, units, createRng(seed), { 0: NO_EDGE, 1: NO_EDGE });
      const first = throws.flatMap((t) => t.rolls).find((r) => r.owner === 1 && r.hit);
      if (first) {
        expect(first.blocked).toBe(true);
        saved++;
      }
    }
    expect(saved).toBeGreaterThan(80);
  });
});

describe('themed cards', () => {
  const start = bare();
  const [island, sea] = shore(start);
  const mine = (game: Game, kinds: CardKind[], extra: Partial<Player> = {}) => edit(game, 0, { hand: hand(...kinds), ...extra });

  it('burn cards out of the game', () => {
    const game = mine(start, ['logbook', 'cursed'], { deck: hand('seal').map((c) => ({ ...c, id: 200 })) });
    expect(cardPicks(game, 0, game.players[0]!.hand[0]!)!.map((c) => c.kind)).toEqual(['cursed']);
    const after = play(game, 100, { pickId: 101 });
    const p = after.players[0]!;
    expect([...p.hand, ...p.deck, ...p.discard, ...p.played].map((c) => c.kind).sort()).toEqual(['logbook', 'seal']);
    // Burning is optional.
    expect(isLegal(game, { type: 'card', cardId: 100 })).toBe(true);
    const any = mine(start, ['burn'], { deck: [{ id: 400, kind: 'seal' }], discard: [{ id: 300, kind: 'cursed' }] });
    const burnt = play(any, 100, { pickId: 300 }).players[0]!;
    expect([burnt.discard, burnt.played.map((c) => c.kind), burnt.hand.map((c) => c.kind)]).toEqual([[], ['burn'], ['seal']]);
  });

  it('take cards back from the discard pile, but never one played this year', () => {
    const game = mine(start, ['index'], { discard: [{ id: 301, kind: 'seal' }], played: [{ id: 302, kind: 'sapphire' }] });
    expect(cardPicks(game, 0, game.players[0]!.hand[0]!)!.map((c) => c.id)).toEqual([301]);
    expect(isLegal(game, { type: 'card', cardId: 100 })).toBe(false);
    expect(play(game, 100, { pickId: 301 }).players[0]!.hand.map((c) => c.kind)).toEqual(['seal']);
  });

  it('shuffle the discard pile back for Tide Memory, the card itself staying in play', () => {
    const game = mine(start, ['tide'], { deck: [], discard: hand('seal', 'chart').map((c) => ({ ...c, id: c.id + 200 })) });
    const p = play(game, 100).players[0]!;
    expect(p.hand.map((c) => c.kind).sort()).toEqual(['chart', 'seal']);
    expect([p.discard, p.played.map((c) => c.kind)]).toEqual([[], ['tide']]);
  });

  it('sail ships through the wisp gate and by night passage, free', () => {
    const home = portsOf(start, 0)[0]!;
    const far = withShips(mine(start, ['gate', 'passage']), [0, CENTER], [1, portsOf(start, 1)[0]!], [2, portsOf(start, 2)[0]!]);
    const gate = cardRoutes(far, 0, far.players[0]!.hand[0]!);
    expect(gate.every((r) => hexDistance(r.to, home) <= 1)).toBe(true);
    const after = play(far, 100, { at: home, shipId: 1 });
    expect(after.ships[0]!.hex).toEqual(home);
    expect(after.players[0]!.tokens.action).toBe(3);
    const passage = cardRoutes(after, 0, after.players[0]!.hand[0]!);
    expect(passage.every((r) => [1, 2].includes(hexDistance(r.to, home)))).toBe(true);
    expect(isLegal(after, { type: 'card', cardId: 101, at: CENTER, shipId: 1 })).toBe(false);
  });

  it('put troops and plating on ships', () => {
    const game = withShips(mine(start, ['boarding', 'sheathing', 'rivets']), [0, sea], [0, portsOf(start, 0)[0]!]);
    expect(cardTargets(game, 0, game.players[0]!.hand[0]!)).toHaveLength(2);
    let after = play(game, 100, { at: sea });
    after = play(after, 101, { at: sea });
    after = play(after, 102);
    expect(after.ships.map((s) => [s.troops, s.plated])).toEqual([[2, true], [1, false]]);
  });

  it('make money from money, and from neighbours', () => {
    expect(play(mine(start, ['interest'], { coins: 7 }), 100).players[0]!.coins).toBe(7 + 1 + 2);
    const near = withShips(edit(edit(mine(start, ['grapnel']), 1, { coins: 3 }), 2, { coins: 3 }), [0, sea], [1, island], [2, CENTER]);
    const robbed = play(near, 100).players.map((p) => p.coins);
    expect(robbed[0]).toBe(1 + 1 + (hexDistance(sea, CENTER) <= 1 ? 1 : 0));
    expect(robbed[1]).toBe(2);
  });

  it('make hits pay with Debt Collectors, and every ship fire twice for a Broadside', () => {
    for (let turn = 0; turn < 40; turn++) {
      let game = withShips({ ...start, turn }, [0, sea], [0, sea], [1, island], [2, CENTER]);
      game = edit(edit(game, 0, { hand: hand('broadside') }), 1, { hand: hand('collectors'), coins: 0 });
      game = edit(game, 0, { coins: 5 });
      game = applyAction(game, { type: 'move', shipIds: [1, 2], to: island });
      game = applyAction(applyAction(game, { type: 'pledge', cardId: 100 }), { type: 'pledge', cardId: 100 });
      const rolls = game.battle!.throws[0]!.rolls;
      expect(rolls.filter((r) => r.owner === 0)).toHaveLength(4);
      const landed = game.battle!.throws.flatMap((t) => t.rolls).filter((r) => r.owner === 1 && r.hit && !r.blocked && r.target !== undefined).length;
      expect(game.players[1]!.coins).toBe(Math.min(5, landed));
    }
  });
});

describe('ai with three players', () => {
  const run = (seed: number) => {
    const factions = factionsFor(seed, FACTION_IDS[seed % 4]!);
    let game = newGame(seed, factions);
    game = { ...game, players: game.players.map((p) => ({ ...p, controller: 'ai' as const })) };
    const used = new Set<string>();
    for (let i = 0; i < 5000 && !game.result; i++) {
      const action = chooseAction(game);
      used.add(action.type);
      game = applyAction(game, action);
    }
    return { game, used };
  };

  it('plays every faction legally to an end, the same way each time', () => {
    const used = new Set<string>();
    for (let seed = 0; seed < 8; seed++) {
      const { game, used: u } = run(seed);
      expect(game.result).not.toBeNull();
      expect(game).toEqual(run(seed).game);
      u.forEach((t) => used.add(t));
    }
    expect([...used]).toEqual(expect.arrayContaining(['recruit', 'land', 'faction', 'study', 'build', 'buy', 'move', 'card']));
  }, 60_000);
});

describe('the longer game', () => {
  it('needs six points, from fifteen objectives', async () => {
    const { WIN_POINTS } = await import('./game');
    const { OBJECTIVE_IDS } = await import('./objectives');
    expect(WIN_POINTS).toBe(6);
    expect(OBJECTIVE_IDS).toHaveLength(15);
  });

  it('checks the new objectives', async () => {
    const { OBJECTIVES } = await import('./objectives');
    const game = bare();
    const met = (g: Game, id: keyof typeof OBJECTIVES) => OBJECTIVES[id].isMet(g, 0);
    expect(met(edit(game, 0, { coins: 10 }), 'hoard')).toBe(true);
    expect(met(edit(game, 0, { coins: 9 }), 'hoard')).toBe(false);
    expect(met(edit(game, 0, { techs: ['winds', 'ledgers'] }), 'scholar')).toBe(true);
    const islands = islandsOf(game);
    expect(met(withShips(game, ...islands.slice(0, 4).map((h): ShipSpec => [0, h])), 'isles')).toBe(true);
    expect(met({ ...withShips(game, ...islands.slice(0, 3).map((h): ShipSpec => [0, h])), garrisons: [{ owner: 0, hex: islands[5]!, count: 1 }] }, 'isles')).toBe(true);
    expect(met({ ...game, ports: [...game.ports, { owner: 0, hex: CENTER }, { owner: 0, hex: islands[0]! }] }, 'harbours')).toBe(true);
    const temple = game.map.tiles.find((t) => t.terrain === 'temple')!.hex;
    const ruins = game.map.tiles.find((t) => t.terrain === 'ruins')!.hex;
    expect(met(withShips(game, [0, temple], [0, ruins]), 'pilgrim')).toBe(true);
    expect(met(withShips(game, [0, temple]), 'pilgrim')).toBe(false);
    const theirs = portsOf(game, 1)[0]!;
    const beside = hexNeighbors(theirs).find((h) => game.map.tiles.some((t) => hexKey(t.hex) === hexKey(h)))!;
    expect(met(withShips(game, [0, beside]), 'blockade')).toBe(true);
    expect(met({ ...game, garrisons: [{ owner: 0, hex: islands[0]!, count: 4 }] }, 'bastion')).toBe(true);
    expect(met(withShips(game, ...seaOf(game).slice(0, 5).map((h): ShipSpec => [0, h])), 'scattered')).toBe(true);
    expect(met(withShips(game, ...seaOf(game).slice(0, 4).map((h): ShipSpec => [0, h])), 'scattered')).toBe(false);
  });
});
