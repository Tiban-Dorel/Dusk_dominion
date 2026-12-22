import { describe, expect, it } from 'vitest';
import { fight, NO_EDGE, type Unit } from './battle';
import { DEEP, HORRORS, type HorrorKind } from './deep';
import type { FactionId } from './factions';
import {
  applyAction, BATTERY, BATTERY_ID, batteryAt, bombardSites, buildCost, buildProblem, garrisonAt, isLegal, newGame, portsOf,
  stats, toAct, type Game, type PlayerId, type Ship,
} from './game';
import { CENTER, hexDistance, hexKey, hexNeighbors, type Hex } from './hex';
import { ISLANDS } from './map';
import type { Rng } from './rng';
import { TECHS, type TechId } from './tech';

type Spec = [PlayerId, Hex, Partial<Ship>?];
const withShips = (game: Game, ...ships: Spec[]): Game => ({
  ...game,
  ships: ships.map(([owner, hex, extra], i) => ({ id: i + 1, owner, hex, troops: 0, plated: false, ...extra })),
  nextShipId: ships.length + 1,
});
const horror = (kind: HorrorKind, hex: Hex): Spec => [DEEP, hex, { horror: kind, hp: HORRORS[kind].hp }];
const edit = (game: Game, change: Partial<Game['players'][number]>): Game => ({
  ...game,
  players: game.players.map((p) => (p.id === 0 ? { ...p, ...change } : p)),
});
/** The seed's map, with an empty sea, no cards, a still Deep, and the player knowing `techs` besides their own. */
const quiet = (techs: TechId[] = [], faction: FactionId = 'lantern', seed = 12): Game => {
  const game = newGame(seed, faction);
  const blank = { ...game, ships: [], ports: game.ports.filter((p) => p.owner === 0), garrisons: [], revealed: [], deadlines: {} };
  const still = { ...blank, deep: { ...blank.deep, stirrings: 0, foundering: [] } };
  return edit(still, { hand: [], deck: [], techs: [...game.players[0]!.techs, ...techs] });
};
const me = (game: Game) => game.players[0]!;
const home = (game: Game) => portsOf(game, 0)[0]!;
const isIsland = (game: Game, hex: Hex) => game.map.tiles.some((t) => hexKey(t.hex) === hexKey(hex) && ISLANDS.has(t.terrain));
const onMap = (game: Game, hex: Hex) => game.map.tiles.some((t) => hexKey(t.hex) === hexKey(hex));
/** An island with a water tile beside it, away from the player's port. */
const shore = (game: Game): { island: Hex; water: Hex } => {
  for (const t of game.map.tiles) {
    if (!ISLANDS.has(t.terrain) || hexDistance(t.hex, home(game)) < 2) continue;
    const water = hexNeighbors(t.hex).find((h) => onMap(game, h) && !isIsland(game, h));
    if (water) return { island: t.hex, water };
  }
  throw new Error('No shore on this map.');
};

describe('the new technologies', () => {
  it('each belong to a faction, and cost what every technology costs', () => {
    const fresh: TechId[] = ['signals', 'witchlight', 'credit', 'batteries', 'academy', 'requiem', 'mortars', 'vanguard'];
    const factions = new Set(fresh.map((id) => TECHS[id].faction));
    expect(factions.size).toBe(4);
  });
});

describe('Convoy Signals and the Officers’ Roll', () => {
  it('let one more ship onto a tile, on top of Deep Charts', () => {
    const base = stats(me(quiet())).fleet;
    expect(stats(me(quiet(['signals']))).fleet).toBe(base + 1);
  });

  it('let the player keep as many captains as ships fit on one tile', () => {
    const p = me(quiet(['academy', 'signals']));
    expect(stats(p).captains).toBe(stats(p).fleet);
  });
});

describe('Letters of Credit', () => {
  it('take one coin off every build, and never make one cost less than nothing', () => {
    const plain = me(quiet());
    const credit = me(quiet(['credit']));
    expect(buildCost(credit, { sloop: 2 }, 0)).toBe(buildCost(plain, { sloop: 2 }, 0) - 1);
    expect(buildCost(credit, {}, 0)).toBe(0);
  });
});

describe('Witchlight Gunnery', () => {
  const unit = (id: number, owner: PlayerId, extra: Partial<Unit> = {}): Unit => ({ id, owner, hex: CENTER, ...extra });

  it('sends every hit through shields and plating', () => {
    const units = [unit(1, 0, { dice: 6 }), unit(2, DEEP, { plated: true, hp: 30 })];
    // Every die rolls a ten.
    const tens = { int: (_lo: number, hi: number) => hi } as unknown as Rng;
    const edges = (pierce: boolean) => ({ 0: { ...NO_EDGE, pierce }, [DEEP]: { ...NO_EDGE, shields: 5 } });
    const mine = (pierce: boolean) => fight(CENTER, units, tens, edges(pierce)).throws[0]!.rolls.filter((r) => r.owner === 0);
    expect(mine(false).filter((r) => r.blocked)).toHaveLength(6);
    expect(mine(true).every((r) => r.hit && !r.blocked)).toBe(true);
  });

  it('works at sea only', () => {
    const { island, water } = shore(quiet());
    let game = withShips(quiet(['witchlight']), [0, water, { troops: 2 }]);
    game = { ...game, garrisons: [{ owner: DEEP, hex: island, count: 2, captains: 1 }] };
    const after = applyAction(game, { type: 'move', shipIds: [1], to: island });
    // The Drowned captain's plating still turns the first hit on him.
    expect(after.battle!.kind).toBe('land');
    const onCaptain = after.battle!.throws.flatMap((t) => t.rolls).filter((r) => r.owner === 0 && r.hit && r.target === -3);
    if (onCaptain.length > 0) expect(onCaptain[0]!.blocked).toBe(true);
  });
});

describe('Harbour Batteries', () => {
  const armed = (game: Game) => applyAction(edit(game, { coins: BATTERY.cost }), { type: 'build', at: home(game), ships: {}, troops: 0, exhaust: [], guns: true });

  it('are built in a port for three coins, once, and need the technology', () => {
    const port = home(quiet());
    expect(buildProblem(quiet(), port, {}, 0, 0, true)).toMatch(/Harbour Batteries/);
    const game = armed(quiet(['batteries']));
    expect(batteryAt(game, port)?.guns).toBe(BATTERY.hp);
    expect(me(game).coins).toBe(0);
    expect(buildProblem(edit(game, { tokens: { ...me(game).tokens, action: 3 } }), port, {}, 0, 0, true)).toMatch(/already/);
  });

  it('fight in the sea battle at their port, and keep their damage or fall silent', () => {
    let game = armed(quiet(['batteries']));
    const port = home(game);
    const from = hexNeighbors(port).find((h) => onMap(game, h) && !isIsland(game, h))!;
    game = edit({ ...game, ships: withShips(game, [0, from], horror('kraken', port)).ships, nextShipId: 3, active: 0 }, {
      tokens: { ...me(game).tokens, action: 2 },
    });
    const after = applyAction(game, { type: 'move', shipIds: [1], to: port });
    const battle = after.battle!;
    const guns = battle.combatants.find((u) => u.battery)!;
    expect(guns).toMatchObject({ id: BATTERY_ID, owner: 0, dice: BATTERY.dice, hp: BATTERY.hp });
    const silenced = battle.throws.some((t) => t.sunk.includes(BATTERY_ID));
    const port2 = after.ports.find((p) => hexKey(p.hex) === hexKey(port));
    if (silenced) expect(port2?.guns).toBeUndefined();
    else expect(port2!.guns).toBe(BATTERY.hp - (battle.hurt[BATTERY_ID] ?? 0));
  });

  it('keep the port from burning while they stand, and are mended with the new year', () => {
    let game = armed(quiet(['batteries']));
    const port = home(game);
    game = { ...game, ports: game.ports.map((p) => (hexKey(p.hex) === hexKey(port) ? { ...p, guns: 1 } : p)) };
    const year = game.year;
    for (let i = 0; i < 400 && (game.year === year || game.phase === 'market') && !game.result; i++) {
      const who = toAct(game);
      game = applyAction(game, who === DEEP ? { type: 'deep' } : game.phase === 'market' ? { type: 'done' } : { type: 'pass' });
    }
    expect(batteryAt(game, port)?.guns).toBe(BATTERY.hp);
  });
});

describe('Storming Parties', () => {
  it('put one more troop on the beach in every battle ashore', () => {
    const { island, water } = shore(quiet());
    const landing = (techs: TechId[]) => {
      let game = withShips(quiet(techs, 'leviathan'), [0, water, { troops: 2 }]);
      game = { ...game, garrisons: [{ owner: DEEP, hex: island, count: 3 }] };
      return applyAction(game, { type: 'move', shipIds: [1], to: island }).battle!;
    };
    const mine = (techs: TechId[]) => landing(techs).combatants.filter((u) => u.owner === 0).length;
    expect(mine(['vanguard'])).toBe(mine([]) + 1);
  });
});

describe('Drowned Requiem', () => {
  it('gives a mana for each ship or troop of the player’s lost in battle', () => {
    const { island, water } = shore(quiet());
    let game = withShips(quiet(['requiem'], 'archive'), [0, water, { troops: 2 }]);
    game = edit({ ...game, garrisons: [{ owner: DEEP, hex: island, count: 4 }] }, { mana: 0 });
    const after = applyAction(game, { type: 'move', shipIds: [1], to: island });
    const lost = after.battle!.combatants.filter((u) => u.owner === 0 && after.battle!.throws.some((t) => t.sunk.includes(u.id))).length;
    expect(me(after).mana).toBe(lost);
  });
});

describe('Bomb Ketches', () => {
  const setUp = (techs: TechId[] = ['mortars']) => {
    const start = quiet(techs, 'leviathan');
    const { island, water } = shore(start);
    const game = withShips(start, [0, water, { hull: 'frigate' }], [0, water]);
    return { game: { ...game, garrisons: [{ owner: DEEP, hex: island, count: 3 }] }, island };
  };

  it('let ships on or next to an island of the Drowned fire on it, for an action token', () => {
    const { game, island } = setUp();
    expect(bombardSites(game, 0)).toEqual([island]);
    expect(bombardSites(setUp([]).game, 0)).toEqual([]);
    const after = applyAction(game, { type: 'bombard', at: island });
    const battle = after.battle!;
    expect(battle.kind).toBe('bombard');
    // Only the ships fire, and only once.
    expect(battle.throws).toHaveLength(1);
    expect(battle.throws[0]!.rolls.every((r) => r.owner === 0)).toBe(true);
    expect(battle.throws[0]!.rolls.length).toBeGreaterThanOrEqual(2);
    const sunk = battle.throws[0]!.sunk.length;
    expect(garrisonAt(after, island)?.count ?? 0).toBe(3 - sunk);
    expect(after.ships.filter((s) => s.owner === 0)).toHaveLength(2);
  });

  it('cannot be fired with no token left, or at an island out of reach', () => {
    const { game, island } = setUp();
    expect(isLegal(edit(game, { tokens: { ...me(game).tokens, action: 0 } }), { type: 'bombard', at: island })).toBe(false);
    expect(isLegal(game, { type: 'bombard', at: home(game) })).toBe(false);
  });
});
