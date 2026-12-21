import { describe, expect, it } from 'vitest';
import { chooseAction } from './ai';
import { fight, NO_EDGE, type Unit } from './battle';
import { CARDS, RARE_COUNT, type Card, type CardKind } from './cards';
import { DEEP, HORRORS, type HorrorKind } from './deep';
import { FACTION_IDS, type FactionId } from './factions';
import {
  applyAction, cardPicks, cardRoutes, cardTargets, carriable, holderOf, isLegal, newGame,
  buildSites, canBuild, funds, islandWorth, payment, paymentProblem, portsOf, routes, stats, footing,
  isTech, loadProblem, priceOf, techCost, techLock, toAct,
  type Action, type Game, type Load, type Player, type PlayerId, type Ship, type Ware,
} from './game';
import { CENTER, hexDistance, hexKey, hexNeighbors, type Hex } from './hex';
import { ISLANDS } from './map';
import { createRng } from './rng';
import { STARTING_TECH, TECH_IDS, TECHS, type TechId } from './tech';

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
/** The cards in the market, technologies left out. */
const cardsOf = (wares: readonly Ware[]): Card[] => wares.filter((w): w is Card => !isTech(w));
/** Puts technologies face up in the market, for the player to buy. */
const stock = (game: Game, ...techs: TechId[]): Game => ({
  ...game,
  market: [...game.market.filter((w) => !isTech(w) || !techs.includes(w.tech)), ...techs.map((tech, i) => ({ id: 9000 + i, tech }))],
});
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

describe('sailing cards', () => {
  it('Fair Wind sails a ship one tile and Ghost Current up to two, with no token spent', () => {
    const start = bare();
    const sea = seaOf(start).find((h) => hexDistance(h, CENTER) === 2)!;
    const game = edit(withShips(start, [0, sea]), { hand: hand('breeze', 'current') });
    const reach = (kind: CardKind) => cardRoutes(game, 0, game.players[0]!.hand.find((c) => c.kind === kind)!).map((r) => hexDistance(sea, r.to));
    expect(Math.max(...reach('breeze'))).toBe(1);
    expect(Math.max(...reach('current'))).toBe(2);
    const to = hexNeighbors(sea).find((h) => isSea(game, h))!;
    const after = play(game, 100, { at: to, shipId: 1 });
    expect(after.ships[0]!.hex).toEqual(to);
    expect(after.players[0]!.tokens.action).toBe(game.players[0]!.tokens.action);
  });
});

describe('troops', () => {
  const start = bare();
  const home = portsOf(start, 0)[0]!;
  const [island, sea] = shore(start);

  it('are built in port, a coin for two, as far as the ships have room', () => {
    const game = edit(withShips(start, [0, home], [0, home, { troops: 1 }]), { coins: 3 });
    const build = (ships: number, troops: number) => ({ type: 'build', at: home, ships: { brigantine: ships }, troops, exhaust: [] }) as const;
    expect(buildSites(edit(game, { coins: 1 }))).toEqual([home]);
    const after = applyAction(game, build(0, 3));
    expect(after.ships.map((s) => s.troops)).toEqual([2, 2]);
    expect(after.players[0]!.coins).toBe(1);
    // The Lantern Fleet starts with Trade Winds: four tokens, less the one spent.
    expect(after.players[0]!.tokens.action).toBe(3);
    expect(isLegal(game, build(0, 4))).toBe(false);
    expect(isLegal(edit(game, { coins: 0 }), build(0, 1))).toBe(false);
    // With no room aboard and a single coin, only a sloop can still be built.
    const full = withShips(edit(game, { coins: 1 }), [0, home, { troops: 2 }]);
    expect(buildSites(full)).toEqual([home]);
    expect(canBuild(full, home, {}, 1)).toBe(false);
    expect(canBuild(full, home, { sloop: 1 }, 0)).toBe(true);
    // Built with a ship, they can go aboard it too: a ship and five troops cost 2 + 3.
    const both = applyAction(edit(game, { coins: 5 }), build(1, 5));
    expect(both.ships.map((s) => s.troops)).toEqual([2, 2, 2]);
    expect(both.players[0]!.coins).toBe(0);
  });

  it('go ashore by themselves on islands free of horrors and claim them, and the claim stays when everyone leaves', () => {
    let game = withShips(start, [0, sea, { troops: 2 }], horror('kraken', CENTER));
    game = applyAction(game, { type: 'move', shipIds: [1], to: island });
    expect(game.garrisons).toEqual([{ owner: 0, hex: island, count: 2 }]);
    expect(game.ships[0]!.troops).toBe(0);
    expect(game.claims).toEqual([{ owner: 0, hex: island, spent: false }]);
    // Only one token went: to sail. Landing is free.
    expect(game.players[0]!.tokens.action).toBe(start.players[0]!.tokens.action - 1);
    const away = { ...game, ships: game.ships.map((s) => (s.owner === 0 ? { ...s, hex: sea } : s)), garrisons: [] };
    expect(holderOf(away, island)).toBe(0);
    // At sea they stay aboard.
    const back = applyAction(withShips(start, [0, island, { troops: 2 }]), { type: 'move', shipIds: [1], to: sea });
    expect(back.ships[0]!.troops).toBe(2);
  });

  it('lose their island to the Drowned when nobody is left to hold it', () => {
    // The Drowned already stand on every other island, so ours is the only free one.
    const others = islandsOf(start).filter((h) => hexKey(h) !== hexKey(island)).map((hex) => ({ owner: DEEP, hex, count: 1 }));
    const left: Game = { ...withShips(start, [0, sea]), garrisons: others, claims: [{ owner: 0, hex: island, spent: false }] };
    const omen = (g: Game): Game => ({ ...g, deep: { ...g.deep, omens: ['drowned'] } });
    const lost = endYear(omen(left));
    expect(lost.claims).toEqual([]);
    expect(holderOf(lost, island)).toBe(DEEP);
    expect(lost.yearEnd!.mythos!.outcome).toMatch(/was yours/);
    // A garrison keeps it: the island is not free, and they only grow where they stand.
    const held = endYear(omen({ ...left, garrisons: [...others, { owner: 0, hex: island, count: 1 }] }));
    expect(held.claims).toEqual([{ owner: 0, hex: island, spent: false }]);
  });

  it('sail along from their garrison when asked, as many as fit, and stay ashore when not', () => {
    const game = withShips({ ...start, garrisons: [{ owner: 0, hex: island, count: 3 }] }, [0, island]);
    expect(carriable(game, [1])).toBe(2);
    const taken = applyAction(game, { type: 'move', shipIds: [1], to: sea, carry: true });
    expect(taken.ships[0]!.troops).toBe(2);
    expect(taken.garrisons).toEqual([{ owner: 0, hex: island, count: 1 }]);
    const left = applyAction(game, { type: 'move', shipIds: [1], to: sea, carry: false });
    expect(left.ships[0]!.troops).toBe(0);
    expect(left.garrisons).toEqual([{ owner: 0, hex: island, count: 3 }]);
    expect(carriable(withShips(start, [0, island]), [1])).toBe(0);
  });

  it('are shared out among the sailing ships as the player says, and those on no ship stay ashore', () => {
    const garrison = { owner: 0, hex: island, count: 3, captains: 1 };
    const game = withShips({ ...start, garrisons: [garrison] }, [0, island, { troops: 1 }], [0, island]);
    const move = (load: Load[]): Action => ({ type: 'move', shipIds: [1, 2], to: sea, load });
    // Four troops in all, the captain among them: the captain and a troop aboard the second ship, two left ashore.
    const after = applyAction(game, move([{ shipId: 2, troops: 2, captains: 1 }]));
    expect(after.ships.map((s) => [s.troops, s.captains ?? 0])).toEqual([[0, 0], [2, 1]]);
    expect(after.garrisons).toEqual([{ owner: 0, hex: island, count: 2 }]);
    expect(after.claims).toEqual([{ owner: 0, hex: island, spent: false }]);
    // Everyone off the ships and ashore, claiming the island.
    const ashore = applyAction(withShips(start, [0, island, { troops: 2 }]), { type: 'move', shipIds: [1], to: sea, load: [] });
    expect([ashore.ships[0]!.troops, ashore.garrisons]).toEqual([0, [{ owner: 0, hex: island, count: 2 }]]);
    expect(ashore.claims).toEqual([{ owner: 0, hex: island, spent: false }]);
    // Not more than are there, nor more than fit, nor a captain who is not there.
    const crowded = { ...game, garrisons: [{ ...garrison, count: 4 }] };
    expect(loadProblem(game, [1, 2], [{ shipId: 1, troops: 2, captains: 1 }, { shipId: 2, troops: 2 }])).toBeNull();
    expect(loadProblem(game, [1, 2], [{ shipId: 1, troops: 2 }, { shipId: 2, troops: 2 }])).toMatch(/not there/);
    expect(loadProblem(edit(crowded, { techs: ['marines'] }), [1, 2], [{ shipId: 1, troops: 4 }, { shipId: 2, troops: 3 }])).toMatch(/not there/);
    expect(loadProblem(game, [1, 2], [{ shipId: 1, troops: 3 }])).toMatch(/room/);
    expect(loadProblem(game, [1, 2], [{ shipId: 1, troops: 2, captains: 2 }])).toMatch(/not there/);
    expect(loadProblem(game, [1], [{ shipId: 2, troops: 1 }])).toMatch(/Only the ships that sail/);
    // At sea there is nowhere to leave anyone, so every troop must go aboard a ship that sails.
    const afloat = withShips(start, [0, home, { troops: 2 }], [0, home]);
    expect(isLegal(afloat, { type: 'move', shipIds: [1, 2], to: island, load: [{ shipId: 1, troops: 1 }] })).toBe(false);
    const open = routes(afloat).find((r) => !islandsOf(start).some((h) => hexKey(h) === hexKey(r.to)))!.to;
    const swapped = applyAction(afloat, { type: 'move', shipIds: [1, 2], to: open, load: [{ shipId: 2, troops: 2 }] });
    expect(swapped.ships.map((s) => s.troops)).toEqual([0, 2]);
  });

  it('fight the Drowned ashore, who hit one lower on their own beach, and the survivors hold the island', () => {
    const outcomes = new Set<PlayerId>();
    for (let turn = 0; turn < 60; turn++) {
      const game = withShips({ ...start, turn, garrisons: [{ owner: DEEP, hex: island, count: 2 }] }, [0, sea, { troops: 2 }]);
      expect(holderOf(game, island)).toBe(DEEP);
      const after = applyAction(game, { type: 'move', shipIds: [1], to: island });
      const battle = after.battle!;
      expect(battle.kind).toBe('land');
      expect(battle.combatants).toHaveLength(4);
      for (const roll of battle.throws.flatMap((t) => t.rolls)) expect(roll.hit).toBe(roll.value >= (roll.owner === DEEP ? 7 : 8));
      const held = after.garrisons.find((g) => hexKey(g.hex) === hexKey(island));
      if (held) outcomes.add(held.owner);
      // Only a win on the beach claims the island.
      expect(after.claims).toEqual(held?.owner === 0 ? [{ owner: 0, hex: island, spent: false }] : []);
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

/** Islands claimed by the player, with `troops` of theirs ashore on each. */
const held = (game: Game, hexes: readonly Hex[], troops = 1, spent = false): Game => ({
  ...game,
  claims: hexes.map((hex) => ({ owner: 0, hex, spent })),
  garrisons: troops > 0 ? hexes.map((hex) => ({ owner: 0, hex, count: troops })) : [],
});

describe('islands', () => {
  const start = edit(bare(), { techs: [] });
  const islands = islandsOf(start);
  const tileAt = (hex: Hex) => start.map.tiles.find((t) => hexKey(t.hex) === hexKey(hex))!;

  it('are each worth some coin and mana, leaning by terrain', () => {
    for (let seed = 0; seed < 30; seed++) {
      const map = newGame(seed).map;
      for (const t of map.tiles) {
        if (!ISLANDS.has(t.terrain)) expect([t.coin, t.mana]).toEqual([undefined, undefined]);
        else {
          expect(t.coin! + t.mana!).toBeGreaterThanOrEqual(2);
          expect(t.coin! + t.mana!).toBeLessThanOrEqual(4);
          if (t.terrain === 'beach' || t.terrain === 'jungle') expect(t.coin).toBeGreaterThan(t.mana!);
          if (t.terrain === 'haunted' || t.terrain === 'temple') expect(t.mana).toBeGreaterThan(t.coin!);
        }
      }
    }
  });

  it('pay for building with their coins, the purse paying the rest, and are spent until next year', () => {
    const home = portsOf(start, 0)[0]!;
    const coinIsles = islands.filter((h) => tileAt(h).coin! >= 2).slice(0, 2);
    let game = edit(held(withShips(start, [0, home]), coinIsles), { coins: 1 });
    expect(funds(game, 0, 'coin')).toBe(1 + coinIsles.reduce((n, h) => n + islandWorth(game, 0, h).coin, 0));
    // One island is enough for a ship: the best payment spends it and keeps the purse.
    const paid = payment(game, 0, 2, 'coin')!;
    expect([paid.exhaust.length, paid.purse]).toEqual([1, 0]);
    // Spending both is wasteful, and refused.
    expect(paymentProblem(game, 0, coinIsles, 2, 'coin')).toMatch(/not needed/);
    expect(paymentProblem(game, 0, [islands.find((h) => !coinIsles.includes(h))!], 2, 'coin')).toMatch(/your own islands/);
    game = applyAction(game, { type: 'build', at: home, ships: { brigantine: 1 }, troops: 0, exhaust: paid.exhaust });
    expect(game.claims.filter((c) => c.spent).map((c) => c.hex)).toEqual(paid.exhaust);
    expect(game.players[0]!.coins).toBe(1);
    // Spent islands cannot pay again this year, and are ready once the next one starts.
    expect(paymentProblem(game, 0, paid.exhaust, 2, 'coin')).toMatch(/not yet spent/);
    game = endYear(game);
    expect(game.claims.some((c) => c.spent)).toBe(true);
    while (game.phase === 'market') game = applyAction(game, { type: 'done' });
    expect(game.claims.every((c) => !c.spent)).toBe(true);
  });

  it('pay for cards with their mana', () => {
    const manaIsle = islands.find((h) => tileAt(h).mana! >= 2)!;
    let game = endYear(edit(held(start, [manaIsle]), { coins: 0 }));
    const mana = islandWorth(game, 0, manaIsle).mana;
    const card = cardsOf(game.market).find((c) => CARDS[c.kind].cost > 0 && CARDS[c.kind].cost <= mana);
    if (!card) return;
    expect(isLegal(game, { type: 'buy', cardId: card.id, exhaust: [] })).toBe(false);
    game = applyAction(game, { type: 'buy', cardId: card.id, exhaust: [manaIsle] });
    expect(game.claims[0]!.spent).toBe(true);
    expect(game.players[0]!.discard.map((c) => c.id)).toContain(card.id);
  });
});

describe('technology', () => {
  /** The market, with every technology face up. */
  const market = (game: Game) => stock(endYear(game), ...TECH_IDS);
  const learn = (techId: TechId, exhaust: Hex[] = []): Action => ({ type: 'learn', techId, exhaust });

  it('starts with the faction’s own level I technology, which the others can buy', () => {
    for (const faction of FACTION_IDS) {
      const game = newGame(3, faction);
      expect(game.players[0]!.techs).toEqual([STARTING_TECH[faction]]);
      expect(TECHS[STARTING_TECH[faction]]).toMatchObject({ faction, level: 1 });
      // Each faction's starting technology is open to the others, with no footing needed.
      for (const other of FACTION_IDS) {
        if (other !== faction) expect(techLock(game, 0, STARTING_TECH[other])).toBeNull();
      }
    }
    expect(newGame(3, 'lantern').players[0]!.tokens.action).toBe(4);
    expect(newGame(3, 'archive').players[0]!.hand).toHaveLength(6);
  });

  it('is bought in the market with mana, never coins, and level II needs a footing in its faction', () => {
    let game = edit(market(bare()), { mana: 20, coins: 50 });
    expect(game.phase).toBe('market');
    expect(isLegal(game, learn('winds'))).toBe(false);
    expect(techLock(game, 0, 'winds')).toMatch(/already know/);
    // Trade Winds is a footing in the Lantern Fleet, but not in the Leviathans.
    expect(techLock(game, 0, 'compass')).toBeNull();
    expect(techLock(game, 0, 'carronades')).toMatch(/footing/);
    expect(isLegal(game, learn('carronades'))).toBe(false);
    game = applyAction(game, learn('compass'));
    expect(game.players[0]!.techs).toContain('compass');
    expect([game.players[0]!.mana, game.players[0]!.coins]).toEqual([20 - 5, 50]);
    // Once the market is turned again, a technology out of reach goes back under the pile.
    expect(game.market.some((w) => isTech(w) && w.tech === 'carronades')).toBe(false);
    game = applyAction(game, learn('marines'));
    expect(techLock(game, 0, 'carronades')).toBeNull();
    game = applyAction(stock(game, 'carronades'), learn('carronades'));
    expect(game.players[0]!.mana).toBe(20 - 5 - 5 - 5);
    // A full purse of coins buys nothing.
    expect(isLegal(edit(game, { mana: 0 }), learn('ledgers'))).toBe(false);
    // Never at sea.
    expect(isLegal(edit(bare(), { mana: 20 }), learn('compass'))).toBe(false);
  });

  it('is dealt from the market’s pile with the cards, and only those the player could buy come face up', () => {
    for (let seed = 0; seed < 20; seed++) {
      for (const faction of FACTION_IDS) {
        const game = newGame(seed, faction);
        const techs = [...game.market, ...game.supply].flatMap((w) => (isTech(w) ? [w.tech] : []));
        expect(techs.sort()).toEqual(TECH_IDS.filter((id) => id !== STARTING_TECH[faction]).sort());
        expect(game.market).toHaveLength(5);
        for (const w of game.market) if (isTech(w)) expect(techLock(game, 0, w.tech)).toBeNull();
      }
    }
    // Only what is face up can be learned.
    const game = edit(endYear(bare()), { mana: 20 });
    const hidden = TECH_IDS.find((id) => techLock(game, 0, id) === null && !game.market.some((w) => isTech(w) && w.tech === id))!;
    expect(isLegal(game, learn(hidden))).toBe(false);
    expect(isLegal(stock(game, hidden), learn(hidden))).toBe(true);
  });

  it('costs five mana, whatever its level', () => {
    const p = bare().players[0]!;
    for (const id of TECH_IDS) expect([TECHS[id].cost, techCost(p, id)]).toEqual([5, 5]);
  });

  it('that sinks out of the market goes back under the pile', () => {
    const start = edit(bare(), { coins: 0 });
    const tech = TECH_IDS.find((id) => techLock(start, 0, id) === null && id !== 'winds')!;
    const game = { ...start, market: [{ id: 9000, tech }, ...start.market.slice(0, 4)], supply: [...start.supply] };
    const after = endYear(game);
    expect(after.market.some((w) => w.id === 9000)).toBe(false);
    expect(after.supply.at(-1)).toEqual({ id: 9000, tech });
  });

  it('gets a footing from islands with a faction’s relic', () => {
    for (let seed = 0; seed < 20; seed++) {
      const relics = newGame(seed).map.tiles.filter((t) => t.relic);
      expect(relics.every((t) => ISLANDS.has(t.terrain))).toBe(true);
      expect(new Set(relics.map((t) => t.relic)).size).toBe(relics.length);
      expect(relics.length).toBe(Math.min(4, newGame(seed).map.tiles.filter((t) => ISLANDS.has(t.terrain)).length));
    }
    const start = bare();
    const relic = start.map.tiles.find((t) => t.relic && t.relic !== 'lantern')!;
    const level2 = TECH_IDS.find((id) => TECHS[id].faction === relic.relic && TECHS[id].level === 2)!;
    expect(footing(start, 0, relic.relic!)).toBe(0);
    const held = { ...start, claims: [{ owner: 0, hex: relic.hex, spent: true }] };
    expect(footing(held, 0, relic.relic!)).toBe(1);
    expect(techLock(held, 0, level2)).toBeNull();
    const game = market(edit(held, { mana: 5 }));
    expect(applyAction(game, learn(level2)).players[0]!.techs).toContain(level2);
  });

  it('changes what a player can do', () => {
    const p = bare().players[0]!;
    expect(stats({ ...p, techs: ['ledgers', 'shipyards', 'guild'] })).toMatchObject({ hand: 6, discount: 2, coinBonus: 1, manaBonus: 1 });
    expect(stats({ ...p, techs: ['tolls', 'guild'] })).toMatchObject({ coinBonus: 2, manaBonus: 1 });
    expect(stats({ ...p, techs: ['marines', 'carronades'] })).toMatchObject({ holdBonus: 2, recruit: 3, seaSharpen: 2 });
    const fast = withShips(edit(bare(), { techs: ['winds', 'charts', 'compass'] }), [0, CENTER]);
    expect(Math.max(...routes(fast).map((r) => hexDistance(r.to, CENTER)))).toBe(2);
    const [island] = shore(bare());
    const plain = islandWorth(edit(bare(), { techs: [] }), 0, island);
    const rich = edit(bare(), { techs: ['ledgers', 'shipyards', 'guild'] });
    expect(islandWorth(rich, 0, island)).toEqual({ coin: plain.coin + 1, mana: plain.mana + 1 });
    // The Scriptorium makes every card a mana cheaper, but none free.
    const scribe = { ...p, techs: ['scriptorium' as const] };
    expect([priceOf(scribe, 'sapphire'), priceOf(scribe, 'tear'), techCost(scribe, 'compass')]).toEqual([4, 1, 4]);
  });

  it('gets mana from forbidden books, a few rare ones in each market', () => {
    for (let seed = 0; seed < 50; seed++) {
      const game = newGame(seed);
      const all = cardsOf([...game.market, ...game.supply]);
      const rares = all.filter((c) => CARDS[c.kind].rare);
      expect(rares).toHaveLength(RARE_COUNT);
      expect(new Set(rares.map((c) => c.kind)).size).toBe(RARE_COUNT);
      for (const c of rares) expect(CARDS[c.kind].cost).toBeGreaterThanOrEqual(5);
    }
    const game = play(edit(bare(), { hand: hand('astrolabe', 'pearl') }), 100);
    expect(play(game, 101).players[0]!.mana).toBe(7);
  });
});

describe('the end of the year', () => {
  it('trades the coins left over for mana, two for one', () => {
    const game = endYear(edit(bare(), { coins: 5, mana: 1 }));
    expect([game.players[0]!.coins, game.players[0]!.mana]).toEqual([1, 3]);
    expect(game.yearEnd!.exchange).toEqual({ coins: 4, mana: 2 });
    expect(endYear(edit(bare(), { coins: 1 })).yearEnd!.exchange).toBeNull();
  });
});

describe('the Sea Candle', () => {
  it('gives a mana and draws a card', () => {
    const game = edit(bare(), { hand: hand('candle'), deck: hand('charter').map((c) => ({ ...c, id: 200 })), mana: 0 });
    const after = play(game, 100);
    expect(after.players[0]!.mana).toBe(1);
    expect(after.players[0]!.hand.map((c) => c.kind)).toEqual(['charter']);
  });
});

describe('paying for cards', () => {
  it('takes mana from islands and the mana purse, never coins', () => {
    // Set after the year ends, which trades coins left over for mana.
    const game = edit(endYear(bare()), { coins: 50, mana: 0 });
    const card = cardsOf(game.market).find((c) => CARDS[c.kind].cost > 0)!;
    const cost = CARDS[card.kind].cost;
    expect(isLegal(game, { type: 'buy', cardId: card.id, exhaust: [] })).toBe(false);
    expect(paymentProblem(game, 0, [], cost, 'mana')).toMatch(/mana/);
    const rich = edit(game, { mana: cost });
    expect(payment(rich, 0, cost, 'mana')).toEqual({ exhaust: [], purse: cost });
    const after = applyAction(rich, { type: 'buy', cardId: card.id, exhaust: [] });
    expect([after.players[0]!.mana, after.players[0]!.coins]).toEqual([0, 50]);
  });
});

describe('plated ships', () => {
  it('shrug off the first hit against them in each battle', () => {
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
    expect(after.players[0]!.tokens.action).toBe(stats(after.players[0]!).action);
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
    expect([...used]).toEqual(expect.arrayContaining(['build', 'buy', 'move', 'card', 'deep']));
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
    // Islands count for their coins, unless already spent.
    const rich = islandsOf(game).find((h) => islandWorth(held(game, [h], 2), 0, h).coin > 0)!;
    const purse = 10 - islandWorth(held(game, [rich], 2), 0, rich).coin;
    expect(met(edit(held(game, [rich], 2), { coins: purse }), 'hoard')).toBe(true);
    expect(met(edit(held(game, [rich], 2, true), { coins: purse }), 'hoard')).toBe(false);
    expect(met(edit(game, { techs: ['winds', 'ledgers'] }), 'scholar')).toBe(false);
    expect(met(edit(game, { techs: ['winds', 'ledgers', 'marines'] }), 'scholar')).toBe(true);
    const islands = islandsOf(game);
    const claimed = (n: number) => ({ ...game, claims: islands.slice(0, n).map((hex) => ({ owner: 0, hex, spent: true })) });
    expect(met(claimed(4), 'isles')).toBe(true);
    expect(met(claimed(3), 'isles')).toBe(false);
    // Ships alone hold nothing.
    expect(met(withShips(game, ...islands.slice(0, 4).map((h): ShipSpec => [0, h])), 'isles')).toBe(false);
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
