import { describe, expect, it } from 'vitest';
import { chooseAction } from './ai';
import { fight, NO_EDGE, type Unit } from './battle';
import { CARDS, RARE_COUNT, type Card, type CardKind } from './cards';
import { DEEP, HORRORS, type HorrorKind } from './deep';
import { FACTION_IDS, type FactionId } from './factions';
import {
  abilityReady, applyAction, cardPicks, cardRoutes, cardTargets, embarkSites, holderOf, isLegal, landSites, newGame,
  portsOf, recallable, recruitSites, refitSites, routes, stats, studyProblem, toAct,
  type Action, type Game, type Player, type PlayerId, type Ship,
} from './game';
import { CENTER, hexDistance, hexKey, hexNeighbors, type Hex } from './hex';
import { ISLANDS } from './map';
import { createRng } from './rng';

const edit = (game: Game, change: Partial<Player>): Game => ({
  ...game,
  players: game.players.map((p) => (p.id === 0 ? { ...p, ...change } : p)),
});
/** A game with no cards and an empty sea, so turns go by tokens alone. */
const bare = (seed = 12, faction: FactionId = 'lantern'): Game => {
  const game = edit(newGame(seed, faction), { hand: [], deck: [] });
  return { ...game, ships: game.ships.filter((s) => s.owner === 0), ports: game.ports.filter((p) => p.owner === 0), garrisons: [] };
};
type ShipSpec = [PlayerId, Hex, Partial<Ship>?];
const withShips = (game: Game, ...ships: ShipSpec[]): Game => ({
  ...game,
  ships: ships.map(([owner, hex, extra], i) => ({ id: i + 1, owner, hex, troops: 0, plated: false, ...extra })),
  nextShipId: ships.length + 1,
});
const horror = (kind: HorrorKind, hex: Hex): ShipSpec => [DEEP, hex, { horror: kind, hp: HORRORS[kind].hp }];
const hand = (...kinds: CardKind[]): Card[] => kinds.map((kind, i) => ({ id: 100 + i, kind }));
const islandsOf = (game: Game) => game.map.tiles.filter((t) => ISLANDS.has(t.terrain)).map((t) => t.hex);
const seaOf = (game: Game) => game.map.tiles.filter((t) => t.terrain === 'sea').map((t) => t.hex);
const isSea = (game: Game, hex: Hex) => seaOf(game).some((h) => hexKey(h) === hexKey(hex));
const endYear = (game: Game) => {
  const year = game.year;
  while (game.year === year && !game.result) game = applyAction(game, toAct(game) === DEEP ? { type: 'deep' } : { type: 'pass' });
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

describe('ports and the end', () => {
  it('keeps the player in with a port and no ship, or a ship and no port', () => {
    const start = bare();
    expect(applyAction(withShips(start, [0, CENTER]), { type: 'pass' }).result).toBeNull();
    const noPort = { ...withShips(start, [0, CENTER]), ports: [] };
    expect(applyAction(noPort, { type: 'pass' }).result).toBeNull();
  });

  it('loses the game when the last ship sinks with no port left', () => {
    const start = bare();
    const [island, sea] = shore(start);
    const game = withShips({ ...start, ports: [] }, [0, sea], horror('cultist', island));
    for (let turn = 0; turn < 60; turn++) {
      const after = applyAction({ ...game, turn }, { type: 'move', shipIds: [1], to: island });
      if (count(after, 0) === 0) {
        expect(after.players[0]!.out).toBe(true);
        expect(after.result).toEqual({ winner: null, by: 'sinking' });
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
    const game = edit(withShips(start, [0, home], [0, home, { troops: 1 }]), { coins: 3 });
    expect(recruitSites(game)).toEqual([home]);
    const after = applyAction(game, { type: 'recruit', at: home });
    expect(after.ships.map((s) => s.troops)).toEqual([2, 1]);
    expect(after.ships.reduce((n, s) => n + s.troops, 0)).toBe(3);
    expect(after.players[0]!.coins).toBe(2);
    expect(after.players[0]!.tokens.action).toBe(2);
    expect(recruitSites(edit(game, { coins: 0 }))).toEqual([]);
    expect(recruitSites(withShips(game, [0, home, { troops: 2 }]))).toEqual([]);
  });

  it('land on islands free of horrors, and the garrison holds the island once the ships sail on', () => {
    let game = withShips(start, [0, island, { troops: 2 }], horror('kraken', CENTER));
    expect(landSites(game)).toEqual([island]);
    expect(landSites(withShips(start, [0, sea, { troops: 2 }]))).toEqual([]);
    expect(landSites(withShips(start, [0, island, { troops: 2 }], horror('cultist', island)))).toEqual([]);
    game = applyAction(game, { type: 'land', at: island });
    expect(game.garrisons).toEqual([{ owner: 0, hex: island, count: 2 }]);
    expect(game.ships[0]!.troops).toBe(0);
    const away = { ...game, ships: game.ships.map((s) => (s.owner === 0 ? { ...s, hex: sea } : s)) };
    expect(holderOf(away, island)).toBe(0);
    // A Choir ship blockades it.
    const blockaded = { ...away, ships: away.ships.map((s) => (s.owner === DEEP ? { ...s, hex: island } : s)) };
    expect(holderOf(blockaded, island)).toBeNull();
    expect(endYear({ ...away, active: 0 }).yearEnd!.income).toBe(1);
  });

  it('go back aboard from their garrison', () => {
    const game = withShips({ ...start, garrisons: [{ owner: 0, hex: island, count: 3 }] }, [0, island]);
    expect(embarkSites(game)).toEqual([island]);
    const after = applyAction(game, { type: 'embark', at: island });
    expect(after.ships[0]!.troops).toBe(2);
    expect(after.garrisons).toEqual([{ owner: 0, hex: island, count: 1 }]);
  });

  it('fight the Drowned ashore, who hit one lower on their own beach, and the survivors hold the island', () => {
    const outcomes = new Set<PlayerId>();
    for (let turn = 0; turn < 60; turn++) {
      const game = withShips({ ...start, turn, garrisons: [{ owner: DEEP, hex: island, count: 2 }] }, [0, island, { troops: 2 }]);
      expect(holderOf(game, island)).toBeNull();
      expect(holderOf({ ...game, ships: [] }, island)).toBe(DEEP);
      const after = applyAction(game, { type: 'land', at: island });
      const battle = after.battle!;
      expect(battle.kind).toBe('land');
      expect(battle.combatants).toHaveLength(4);
      for (const roll of battle.throws.flatMap((t) => t.rolls)) expect(roll.hit).toBe(roll.value >= (roll.owner === DEEP ? 7 : 8));
      const held = after.garrisons.find((g) => hexKey(g.hex) === hexKey(island));
      if (held) outcomes.add(held.owner);
      expect(after.ships).toHaveLength(1);
    }
    expect(outcomes).toEqual(new Set([0, DEEP]));
  });

  it('go down with their ship', () => {
    const game = withShips(start, [0, sea, { troops: 2 }], horror('cultist', island));
    const after = applyAction(game, { type: 'move', shipIds: [1], to: island });
    if (count(after, 0) === 0) expect(after.ships.every((s) => s.owner !== 0)).toBe(true);
  });
});

describe('technology', () => {
  const market = (game: Game) => endYear(game);

  it('is studied at sea on your own turn, whenever there is lore for it, tier by tier', () => {
    let game = edit(bare(), { lore: 20 });
    expect([game.phase, game.active]).toEqual(['sail', 0]);
    expect(studyProblem(game, 'charts')).toMatch(/needs Trade Winds/);
    game = applyAction(game, { type: 'study', techId: 'winds' });
    // Free: the turn goes on, and Trade Winds brings its action token at once.
    expect([game.active, game.players[0]!.tokens.action]).toEqual([0, 4]);
    game = applyAction(game, { type: 'study', techId: 'charts' });
    game = applyAction(game, { type: 'study', techId: 'compass' });
    expect(game.players[0]!.lore).toBe(20 - 2 - 4 - 6);
    expect(game.players[0]!.tokens.fleet).toBe(5);
    expect(studyProblem(edit(game, { lore: 1 }), 'ledgers')).toMatch(/needs 2 lore/);
    // Never in the market.
    const shop = market(game);
    expect(shop.phase).toBe('market');
    expect(isLegal(shop, { type: 'study', techId: 'ledgers' })).toBe(false);
  });

  it('keeps the turn open while lore can still be spent', () => {
    let game = edit(bare(), { hand: hand('tear'), deck: [], tokens: { action: 0, fleet: 3 }, lore: 1 });
    game = play(game, 100);
    expect([game.phase, game.active, game.players[0]!.lore]).toEqual(['sail', 0, 2]);
    game = applyAction(game, { type: 'study', techId: 'winds' });
    // Trade Winds gave a token, so the turn still goes on.
    expect(game.players[0]!.tokens.action).toBe(1);
  });

  it('changes what a player can do', () => {
    const p = bare().players[0]!;
    expect(stats({ ...p, techs: ['ledgers', 'shipyards', 'guild'] })).toMatchObject({ hand: 6, buildCost: 0, islandPay: 2 });
    expect(stats({ ...p, techs: ['marines', 'carronades'] })).toMatchObject({ hold: 4, recruit: 3, seaSharpen: 2 });
    const fast = withShips(edit(bare(), { techs: ['winds', 'charts', 'compass'] }), [0, CENTER]);
    expect(Math.max(...routes(fast, 'move').map((r) => hexDistance(r.to, CENTER)))).toBe(2);
    const [island] = shore(bare());
    const rich = withShips(edit(bare(), { techs: ['ledgers', 'shipyards', 'guild'] }), [0, island]);
    expect(endYear(rich).yearEnd!.income).toBe(2);
  });

  it('gets its lore from forbidden books, a few rare ones in each market', () => {
    for (let seed = 0; seed < 50; seed++) {
      const game = newGame(seed);
      const all = [...game.market, ...game.supply];
      const rares = all.filter((c) => CARDS[c.kind].rare);
      expect(rares).toHaveLength(RARE_COUNT);
      expect(new Set(rares.map((c) => c.kind)).size).toBe(RARE_COUNT);
      for (const c of rares) expect(CARDS[c.kind].cost).toBeGreaterThanOrEqual(5);
    }
    const game = play(edit(bare(), { hand: hand('astrolabe', 'pearl') }), 100);
    expect(play(game, 101).players[0]!.lore).toBe(7);
  });
});

describe('faction abilities', () => {
  it('Recall takes a card back from the discard pile, for a token, once a year', () => {
    let game = edit(bare(12, 'archive'), { discard: hand('sapphire', 'charter') });
    expect(recallable(game).map((c) => c.kind)).toEqual(['sapphire', 'charter']);
    game = applyAction(game, { type: 'faction', pickId: 100 });
    expect(game.players[0]!.hand.map((c) => c.kind)).toEqual(['sapphire']);
    expect(game.players[0]!.factionActionUsed).toBe(true);
    expect(recallable({ ...game, active: 0 })).toEqual([]);
  });

  it('Brass Plating plates a ship, which shrugs off the first hit against it in each battle', () => {
    let game = withShips(bare(12, 'leviathan'), [0, CENTER], [0, CENTER]);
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
  const mine = (game: Game, kinds: CardKind[], extra: Partial<Player> = {}) => edit(game, { hand: hand(...kinds), ...extra });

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
    const far = withShips(mine(start, ['gate', 'passage']), [0, CENTER]);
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

  it('make money from money, and from the Choir', () => {
    expect(play(mine(start, ['interest'], { coins: 7 }), 100).players[0]!.coins).toBe(7 + 1 + 3);
    const near = withShips(mine(start, ['grapnel']), [0, sea], horror('cultist', island), horror('kraken', island), horror('cultist', CENTER));
    const choirNear = hexDistance(sea, CENTER) <= 1 ? 2 : 1;
    expect(play(near, 100).players[0]!.coins).toBe(1 + 3 * choirNear);
  });

  it('make hits on horrors pay with Wreckers’ Hooks, and every ship fire twice for a Broadside', () => {
    for (let turn = 0; turn < 40; turn++) {
      let game = withShips({ ...start, turn }, [0, sea], [0, sea], horror('cultist', island), horror('cultist', island));
      game = edit(game, { hand: hand('broadside', 'collectors'), coins: 0 });
      game = applyAction(game, { type: 'move', shipIds: [1, 2], to: island });
      const broadside = applyAction(game, { type: 'pledge', cardId: 100 });
      expect(broadside.battle!.throws[0]!.rolls.filter((r) => r.owner === 0)).toHaveLength(4);
      const collect = applyAction(game, { type: 'pledge', cardId: 101 });
      const landed = collect.battle!.throws.flatMap((t) => t.rolls).filter((r) => r.owner === 0 && r.hit && !r.blocked && r.target !== undefined).length;
      const sunk = collect.battle!.throws.flatMap((t) => t.sunk).filter((id) => id > 2).length;
      expect(collect.players[0]!.coins).toBe(2 * landed + sunk * HORRORS.cultist.bounty);
    }
  });
});

describe('the captain AI', () => {
  const run = (seed: number) => {
    let game = newGame(seed, FACTION_IDS[seed % 4]!);
    game = { ...game, players: game.players.map((p) => ({ ...p, controller: 'ai' as const })) };
    const used = new Set<string>();
    for (let i = 0; i < 8000 && !game.result; i++) {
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
    expect([...used]).toEqual(expect.arrayContaining(['recruit', 'faction', 'build', 'buy', 'move', 'card', 'deep']));
  }, 60_000);
});

describe('the wards', () => {
  it('needs five, from fifteen', async () => {
    const { WIN_POINTS } = await import('./game');
    const { OBJECTIVE_IDS } = await import('./objectives');
    expect(WIN_POINTS).toBe(5);
    expect(OBJECTIVE_IDS).toHaveLength(15);
  });

  it('checks the rest', async () => {
    const { OBJECTIVES } = await import('./objectives');
    const game = bare();
    const met = (g: Game, id: keyof typeof OBJECTIVES) => OBJECTIVES[id].isMet(g, 0);
    expect(met(edit(game, { coins: 10 }), 'hoard')).toBe(true);
    expect(met(edit(game, { coins: 9 }), 'hoard')).toBe(false);
    expect(met(edit(game, { techs: ['winds', 'ledgers'] }), 'scholar')).toBe(true);
    const islands = islandsOf(game);
    expect(met(withShips(game, ...islands.slice(0, 4).map((h): ShipSpec => [0, h])), 'isles')).toBe(true);
    expect(met({ ...withShips(game, ...islands.slice(0, 3).map((h): ShipSpec => [0, h])), garrisons: [{ owner: 0, hex: islands[5]!, count: 1 }] }, 'isles')).toBe(true);
    // The Drowned on one of them spoil it.
    expect(met({ ...withShips(game, ...islands.slice(0, 3).map((h): ShipSpec => [0, h])), garrisons: [{ owner: DEEP, hex: islands[0]!, count: 1 }] }, 'isles')).toBe(false);
    expect(met({ ...game, ports: [...game.ports, { owner: 0, hex: CENTER }, { owner: 0, hex: islands[0]! }] }, 'harbours')).toBe(true);
    expect(met({ ...game, ports: [...game.ports, { owner: 0, hex: CENTER }, { owner: DEEP, hex: islands[0]! }] }, 'harbours')).toBe(false);
    const temple = game.map.tiles.find((t) => t.terrain === 'temple')!.hex;
    const ruins = game.map.tiles.find((t) => t.terrain === 'ruins')!.hex;
    expect(met(withShips(game, [0, temple], [0, ruins]), 'pilgrim')).toBe(true);
    expect(met(withShips(game, [0, temple]), 'pilgrim')).toBe(false);
    expect(met({ ...game, garrisons: [{ owner: 0, hex: islands[0]!, count: 4 }] }, 'bastion')).toBe(true);
    expect(met(withShips(game, ...seaOf(game).slice(0, 5).map((h): ShipSpec => [0, h])), 'scattered')).toBe(true);
    expect(met(withShips(game, ...seaOf(game).slice(0, 4).map((h): ShipSpec => [0, h])), 'scattered')).toBe(false);
  });
});
