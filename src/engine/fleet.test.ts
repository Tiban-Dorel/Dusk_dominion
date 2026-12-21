import { describe, expect, it } from 'vitest';
import { chooseAction } from './ai';
import { CARDS } from './cards';
import {
  courtSize, DEEP, DOOM_MAX, galleonMax, HORRORS, intentOf, musterHp, OLD_ONE_IDS, OLD_ONES, type HorrorKind,
  type OldOneId, type OmenId,
} from './deep';
import {
  applyAction, buildCost, buildProblem, captainsOf, garrisonAt, isLegal, newGame, portsOf, routes, techLock, toAct, type Game,
  type PlayerId, type Ship,
} from './game';
import { CENTER, hexDistance, hexKey, hexNeighbors, type Hex } from './hex';
import { HULLS } from './hulls';
import { ISLANDS } from './map';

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
/** The seed's map against `foe`, with an empty sea, no cards and a still Deep. */
const quiet = (foe: OldOneId = 'ommoth', seed = 12): Game => {
  const game = edit(newGame(seed, 'lantern', foe), { hand: [], deck: [] });
  const blank = { ...game, ships: [], ports: game.ports.filter((p) => p.owner === 0), garrisons: [], revealed: [], deadlines: {} };
  return withDeep(blank, { stirrings: 0, foundering: [] });
};
const tilesOf = (game: Game, ...terrains: string[]) => game.map.tiles.filter((t) => terrains.includes(t.terrain)).map((t) => t.hex);
const terrainOf = (game: Game, hex: Hex) => game.map.tiles.find((t) => hexKey(t.hex) === hexKey(hex))!.terrain;
const home = (game: Game) => portsOf(game, 0)[0]!;
const step = (game: Game) => applyAction(game, toAct(game) === DEEP ? { type: 'deep' } : { type: 'pass' });
const endYear = (game: Game) => {
  const year = game.year;
  while (game.year === year && !game.result) game = step(game);
  return game;
};
const omen = (game: Game, id: OmenId): Game => withDeep(game, { omens: [id] });
const islandsOf = (game: Game) => game.map.tiles.filter((t) => ISLANDS.has(t.terrain)).map((t) => t.hex);

describe('hulls', () => {
  const start = edit(quiet(), { coins: 20 });
  const port = home(start);

  it('cost what their hull costs, less with Shipyards', () => {
    const p = start.players[0]!;
    expect(buildCost(p, { sloop: 1 }, 0)).toBe(1);
    expect(buildCost(p, { brigantine: 1, sloop: 2 }, 2)).toBe(5);
    expect(buildCost({ ...p, techs: ['keels', 'lines'] }, { frigate: 1, clipper: 1 }, 0)).toBe(7);
    expect(buildCost({ ...p, techs: ['ledgers', 'shipyards', 'keels'] }, { frigate: 1, sloop: 1 }, 0)).toBe(2);
  });

  it('open with technologies: frigates with Frigate Keels, clippers with Clipper Lines', () => {
    const game = withShips(start, [0, port]);
    expect(buildProblem(game, port, { frigate: 1 }, 0)).toMatch(/Frigate Keels/);
    expect(buildProblem(game, port, { clipper: 1 }, 0)).toMatch(/Clipper Lines/);
    const keels = edit(game, { techs: ['keels'] });
    expect(buildProblem(keels, port, { frigate: 1 }, 0)).toBeNull();
    // The Lantern Fleet has a footing in its own Clipper Lines, but none yet in the Leviathans' Frigate Keels.
    expect(techLock(game, 0, 'lines')).toBeNull();
    expect(techLock(game, 0, 'keels')).toMatch(/footing/);
    expect(isLegal(edit(game, { mana: 20 }), { type: 'learn', techId: 'lines', exhaust: [] })).toBe(false);
    const built = applyAction(keels, { type: 'build', at: port, ships: { frigate: 1 }, troops: 0, exhaust: [] });
    expect(built.ships.at(-1)).toMatchObject({ hull: 'frigate', owner: 0 });
  });

  it('carry what their hull holds, and Marines add two to each', () => {
    const game = withShips(edit(start, { techs: ['keels', 'lines'] }), [0, port]);
    const built = applyAction(game, { type: 'build', at: port, ships: { sloop: 1, clipper: 1 }, troops: 4, exhaust: [] });
    const troops = built.ships.filter((s) => s.owner === 0).map((s) => [s.hull ?? 'brigantine', s.troops]);
    expect(troops.reduce((n, [, t]) => n + (t as number), 0)).toBe(4);
    expect(isLegal(game, { type: 'build', at: port, ships: { sloop: 1, clipper: 1 }, troops: 7, exhaust: [] })).toBe(false);
    const marines = edit(game, { techs: ['keels', 'lines', 'marines'] });
    expect(isLegal(marines, { type: 'build', at: port, ships: { sloop: 1 }, troops: 5, exhaust: [] })).toBe(true);
  });

  it('sail as far as their hull reaches: a clipper two tiles, three with the Wisp Compass', () => {
    const game = withShips(start, [0, CENTER, { hull: 'clipper' }], [0, CENTER, { hull: 'sloop' }]);
    const far = (g: Game, id: number) => Math.max(...routes(g).filter((r) => r.shipId === id).map((r) => hexDistance(r.to, CENTER)));
    expect([far(game, 1), far(game, 2)]).toEqual([2, 1]);
    const compass = edit(game, { techs: ['winds', 'charts', 'compass'] });
    expect([far(compass, 1), far(compass, 2)]).toEqual([3, 2]);
  });

  it('fight as their hull fights: a frigate rolls two dice and takes two hits', () => {
    const sea = tilesOf(start, 'sea').find((h) => hexDistance(h, CENTER) === 1)!;
    const game = withShips(start, [0, CENTER, { hull: 'frigate' }], horror('kraken', sea));
    const fought = applyAction(game, { type: 'move', shipIds: [1], to: sea });
    const frigate = fought.battle!.combatants.find((u) => u.id === 1)!;
    expect([frigate.dice, frigate.hp]).toEqual([2, 2]);
    const sloop = applyAction(withShips(start, [0, CENTER, { hull: 'sloop' }], horror('kraken', sea)), { type: 'move', shipIds: [1], to: sea });
    expect(sloop.battle!.combatants.find((u) => u.id === 1)!.sharpen).toBe(HULLS.sloop.sharpen);
  });

  it('mend their wounds at the end of the year', () => {
    const game = withShips(start, [0, port, { hull: 'frigate', hp: 1 }]);
    const after = endYear(game);
    expect(after.ships.find((s) => s.id === 1)!.hp).toBeUndefined();
  });

  it('a lone sloop is beneath a kraken’s notice, but not two ships together', () => {
    const water = tilesOf(start, 'sea', 'shallows', 'kelp', 'wreck');
    const [a, b] = [water.find((h) => hexDistance(h, CENTER) === 1)!, water.find((h) => hexDistance(h, CENTER) === 2)!];
    const kraken = (g: Game) => g.ships.find((s) => s.horror === 'kraken')!;
    // Alone, the sloop changes nothing: the kraken goes where it would with no ship about at all.
    const none = withShips(start, [0, port], horror('kraken', b));
    const lone = withShips(start, [0, port], [0, a, { hull: 'sloop' }], horror('kraken', b));
    expect(intentOf(lone, kraken(lone))).toEqual(intentOf(none, kraken(none)));
    const pair = withShips(start, [0, a, { hull: 'sloop' }], [0, a, { hull: 'sloop' }], horror('kraken', b));
    expect(hexDistance(intentOf(pair, kraken(pair))!, a)).toBe(hexDistance(a, b) - 1);
  });
});

describe('captains', () => {
  const start = edit(quiet(), { coins: 20 });
  const port = home(start);
  const recruit = (game: Game, captains: number, troops = 0): Game =>
    applyAction(game, { type: 'build', at: port, ships: {}, troops, captains, exhaust: [] });

  it('cost three coins, go aboard like a troop, and only one at a time', () => {
    const game = withShips(start, [0, port]);
    const after = recruit(game, 1, 1);
    expect(after.players[0]!.coins).toBe(20 - 3 - 1);
    expect(after.ships[0]).toMatchObject({ troops: 2, captains: 1 });
    expect(captainsOf(after, 0)).toBe(1);
    const next = { ...after, players: after.players.map((p) => ({ ...p, tokens: { ...p.tokens, action: 3 } })) };
    expect(buildProblem(next, port, {}, 0, 1)).toMatch(/already have a captain/);
  });

  it('come two at a time for the Brass Leviathans', () => {
    const game = withShips({ ...start, players: start.players.map((p) => ({ ...p, faction: 'leviathan' as const })) }, [0, port]);
    expect(buildProblem(game, port, {}, 0, 2)).toBeNull();
    expect(buildProblem(game, port, {}, 0, 3)).toMatch(/only 2 captains/);
  });

  it('go ashore with the troops, fight with a gold die that hits two lower, and shrug off the first hit', () => {
    const island = islandsOf(start).find((h) => hexDistance(h, port) === 1) ?? islandsOf(start)[0]!;
    const from = hexNeighbors(island).find((h) => start.map.tiles.some((t) => hexKey(t.hex) === hexKey(h)))!;
    let game = withShips(start, [0, from, { troops: 2, captains: 1 }]);
    game = { ...game, garrisons: [{ owner: DEEP, hex: island, count: 1 }] };
    const after = applyAction(game, { type: 'move', shipIds: [1], to: island });
    const captain = after.battle!.combatants.find((u) => u.captain)!;
    expect(captain).toMatchObject({ owner: 0, plated: true, sharpen: 2 });
    const held = garrisonAt(after, island)!;
    if (held.owner === 0) {
      const alive = !after.battle!.throws.some((t) => t.sunk.includes(captain.id));
      expect(held.captains ?? 0).toBe(alive ? 1 : 0);
    }
  });

  it('board first when there is room for only some, and make their ship hit one lower', () => {
    const island = islandsOf(start)[0]!;
    const to = hexNeighbors(island).find((h) => start.map.tiles.some((t) => hexKey(t.hex) === hexKey(h) && !ISLANDS.has(t.terrain)))!;
    let game = withShips(start, [0, island, { hull: 'sloop' }]);
    game = { ...game, garrisons: [{ owner: 0, hex: island, count: 3, captains: 1 }] };
    const after = applyAction(game, { type: 'move', shipIds: [1], to, carry: true });
    expect(after.ships[0]).toMatchObject({ troops: 1, captains: 1 });
    expect(garrisonAt(after, island)).toEqual({ owner: 0, hex: island, count: 2 });
    const water = tilesOf(start, 'sea');
    const a = water.find((h) => water.some((w) => hexDistance(w, h) === 1))!;
    const kraken = water.find((w) => hexDistance(w, a) === 1)!;
    const led = withShips(start, [0, a, { hull: 'sloop', troops: 1, captains: 1 }], horror('kraken', kraken));
    const fought = applyAction(led, { type: 'move', shipIds: [1], to: kraken });
    expect(fought.battle!.combatants.find((u) => u.id === 1)!.sharpen).toBe(HULLS.sloop.sharpen + 1);
  });
});

describe('the Hollow Armada', () => {
  it('opens with the Widow’s Wake by the Maw, and a graveyard with a ghost ship on a far wreck', () => {
    for (const seed of [1, 2, 3, 12]) {
      const game = newGame(seed, 'lantern', 'armada');
      const galleon = game.ships.find((s) => s.horror === 'galleon')!;
      expect(galleon.hp).toBe(galleonMax(0, 0));
      expect(hexDistance(galleon.hex, CENTER)).toBeLessThanOrEqual(1);
      const yard = game.ports.find((p) => p.owner === DEEP)!;
      expect(ISLANDS.has(terrainOf(game, yard.hex))).toBe(false);
      expect(game.ships.some((s) => s.horror === 'ghost' && hexKey(s.hex) === hexKey(yard.hex))).toBe(true);
      expect(game.revealed).not.toContain('silence');
    }
  });

  it('grows with doom, and weakens for good each time she is sunk', () => {
    expect([0, 5, 10, 15, 20].map((d) => galleonMax(d, 0))).toEqual([3, 4, 5, 6, 7]);
    expect(galleonMax(10, 1)).toBe(3);
    expect(musterHp(0, 0)).toBe(7);
    expect(musterHp(2, 3)).toBe(2);
  });

  it('sails once a year toward the nearest port', () => {
    const start = quiet('armada');
    const far = tilesOf(start, 'sea').filter((h) => hexDistance(h, home(start)) >= 4)[0]!;
    let game = withDeep(withShips(start, [0, home(start)], horror('galleon', far, 3)), { stirrings: 3, moves: 1 });
    game = applyAction(game, { type: 'pass' });
    let moved = 0;
    while (toAct(game) === DEEP) {
      game = applyAction(game, { type: 'deep' });
      moved += game.deep.deeds.filter((d) => d.kind === 'galleon').length;
    }
    expect(moved).toBe(1);
    expect(hexDistance(game.ships.find((s) => s.horror === 'galleon')!.hex, home(start))).toBe(hexDistance(far, home(start)) - 1);
  });

  it('sunk, takes doom down with her, and comes back weaker at the year’s end', () => {
    const start = quiet('armada');
    const sea = tilesOf(start, 'sea').find((h) => hexDistance(h, CENTER) === 1)!;
    const from = hexNeighbors(sea).find((h) => start.map.tiles.some((t) => hexKey(t.hex) === hexKey(h)))!;
    let sank: Game | null = null;
    for (let turn = 0; turn < 40 && !sank; turn++) {
      const game = withDeep({ ...withShips(start, [0, from, { hull: 'frigate' }], [0, from, { hull: 'frigate' }], [0, from, { hull: 'frigate' }], horror('galleon', sea, 1)), turn }, { doom: 8 });
      const after = applyAction(game, { type: 'move', shipIds: [1, 2, 3], to: sea });
      if (!after.ships.some((s) => s.horror === 'galleon')) sank = after;
    }
    expect(sank).not.toBeNull();
    expect(sank!.deep.sunk).toBe(1);
    expect(sank!.deep.doom).toBeLessThanOrEqual(6 + 3);
    const later = endYear(omen(sank!, 'calm'));
    const back = later.ships.find((s) => s.horror === 'galleon')!;
    expect(later.deep.sunk).toBe(1);
    expect(back.hp).toBe(galleonMax(later.deep.doom, 1));
    expect(back.hp).toBeLessThan(galleonMax(later.deep.doom, 0));
  });

  it('takes on every crew the sea takes: a lost ship raises doom', () => {
    const start = quiet('armada');
    const sea = tilesOf(start, 'sea').find((h) => hexDistance(h, CENTER) === 1)!;
    const from = hexNeighbors(sea).find((h) => start.map.tiles.some((t) => hexKey(t.hex) === hexKey(h)))!;
    for (let turn = 0; turn < 40; turn++) {
      const game = { ...withShips(start, [0, from, { hull: 'sloop' }], [0, home(start)], horror('galleon', sea, 6)), turn };
      const after = applyAction(game, { type: 'move', shipIds: [1], to: sea });
      if (!after.ships.some((s) => s.id === 1)) {
        expect(after.deep.doom).toBe(game.deep.doom + 1);
        return;
      }
    }
    throw new Error('the sloop never sank');
  });

  it('musters the crews of the wrecks, and her ghosts hunt ships close by', () => {
    const start = quiet('armada');
    const wreck = tilesOf(start, 'wreck')[0]!;
    const game = withShips(start, [0, home(start)], horror('ghost', wreck));
    const after = endYear(omen(game, 'calm'));
    expect(after.yearEnd!.mythos!.causes.map((c) => c.label)).toContain('The dead muster from a wreck');
    expect(after.ships.some((s) => s.horror === 'ghost' && hexKey(s.hex) === hexKey(wreck))).toBe(false);
  });

  it('wakes at the Last Muster, and sinking her then wins', () => {
    const start = quiet('armada');
    const sea = tilesOf(start, 'sea').find((h) => hexDistance(h, CENTER) === 1)!;
    let game = withDeep(withShips(start, [0, home(start)], horror('galleon', sea, 3)), { doom: DOOM_MAX - 1, sunk: 1 });
    game = endYear(omen(game, 'calm'));
    expect(game.deep.awake).toBe(true);
    expect(game.ships.find((s) => s.horror === 'galleon')!.hp).toBe(musterHp(1, 0));
  });
});

describe('Atlantis’ Fate', () => {
  it('opens with an island foundering by the Maw, and a spire with a Tidecaller', () => {
    const game = newGame(12, 'lantern', 'atlantis');
    expect(game.deep.foundering).toHaveLength(1);
    expect(game.ships.some((s) => s.horror === 'tidecaller')).toBe(true);
    const kinds = (g: Game) => g.supply.concat(g.market).flatMap((c) => ('kind' in c ? [c.kind] : []));
    expect(kinds(game).filter((k) => k === 'breakwater')).toHaveLength(2);
    expect(kinds(newGame(12)).some((k) => k === 'breakwater')).toBe(false);
  });

  it('calls the tide where a Tidecaller stands on an unguarded island: first it founders, then it drowns', () => {
    const start = quiet('atlantis');
    const island = islandsOf(start).find((h) => hexDistance(h, home(start)) >= 2)!;
    let game: Game = { ...withShips(start, [0, home(start)], horror('tidecaller', island)), claims: [{ owner: 0, hex: island, spent: false }] };
    game = endYear(omen(game, 'calm'));
    expect(game.deep.foundering.map(hexKey)).toContain(hexKey(island));
    expect(terrainOf(game, island)).not.toBe('sunken');
    game = { ...withShips(game, [0, home(game)], horror('tidecaller', island)), phase: 'sail', active: 0 };
    game = endYear(omen(game, 'calm'));
    expect(terrainOf(game, island)).toBe('sunken');
    expect(game.claims.some((c) => hexKey(c.hex) === hexKey(island))).toBe(false);
    expect(game.deep.foundering.map(hexKey)).not.toContain(hexKey(island));
  });

  it('cannot call the tide over troops on the beach, nor behind a breakwater', () => {
    const start = quiet('atlantis');
    const island = islandsOf(start).find((h) => hexDistance(h, home(start)) >= 2)!;
    const guarded = { ...withShips(start, [0, home(start)], horror('tidecaller', island)), garrisons: [{ owner: 0, hex: island, count: 1 }] };
    expect(endYear(omen(guarded, 'calm')).deep.foundering).toHaveLength(0);
    const walled = withDeep(withShips(start, [0, home(start)], horror('tidecaller', island)), { walls: [island] });
    expect(endYear(omen(walled, 'calm')).deep.foundering).toHaveLength(0);
  });

  it('lets a breakwater save a foundering island of yours', () => {
    const start = quiet('atlantis');
    const island = islandsOf(start)[0]!;
    let game = withDeep({ ...withShips(start, [0, home(start)]), claims: [{ owner: 0, hex: island, spent: false }] }, { foundering: [island] });
    game = edit(game, { hand: [{ id: 900, kind: 'breakwater' }] });
    expect(CARDS.breakwater.foe).toBe('atlantis');
    game = applyAction(game, { type: 'card', cardId: 900, at: island });
    expect(game.deep.foundering).toHaveLength(0);
    expect(game.deep.walls.map(hexKey)).toEqual([hexKey(island)]);
  });

  it('rises at the Maw, held by the Court; taking it wins', () => {
    const start = quiet('atlantis');
    let game = withDeep(withShips(start, [0, home(start)]), { doom: DOOM_MAX - 1 });
    game = endYear(omen(game, 'calm'));
    expect(game.deep.awake).toBe(true);
    expect(terrainOf(game, CENTER)).toBe('atlantis');
    expect(garrisonAt(game, CENTER)).toMatchObject({ owner: DEEP, count: courtSize(0) });
    // A landing that leaves the attackers on the walls takes the crown.
    const next = hexNeighbors(CENTER)[0]!;
    for (let turn = 0; turn < 60; turn++) {
      const sail = {
        ...withShips(game, [0, next, { troops: 12, captains: 1, hull: 'clipper' }]),
        garrisons: [{ owner: DEEP, hex: CENTER, count: 1 }],
        phase: 'sail' as const,
        turn,
        players: game.players.map((p) => ({ ...p, passed: false, tokens: { ...p.tokens, action: 2 } })),
      };
      const after = applyAction(sail, { type: 'move', shipIds: [1], to: CENTER });
      if (garrisonAt(after, CENTER)?.owner === 0) {
        expect(after.result).toEqual({ winner: 0, by: 'banished' });
        return;
      }
    }
    throw new Error('the Court was never beaten');
  });
});

describe('every Old One', () => {
  it('has two despairs with a passage each, and an omen deck of its own', () => {
    for (const id of OLD_ONE_IDS) {
      const foe = OLD_ONES[id];
      expect(foe.dreads.map((d) => d.at)).toEqual([DOOM_MAX / 2, (DOOM_MAX * 3) / 4]);
      for (const d of foe.dreads) expect(d.narration.length).toBeGreaterThanOrEqual(4);
      expect(foe.omens).toHaveLength(9);
    }
  });

  it('plays out with the captain AI, every year ending and the game ending', () => {
    for (const foe of OLD_ONE_IDS) {
      let game = newGame(7, 'leviathan', foe);
      game = { ...game, players: game.players.map((p) => ({ ...p, controller: 'ai' as const })) };
      for (let i = 0; i < 4000 && !game.result; i++) game = applyAction(game, chooseAction(game));
      expect(game.result).not.toBeNull();
    }
  });
});
