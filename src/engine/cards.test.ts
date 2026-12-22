import { describe, expect, it } from 'vitest';
import { fight, NO_EDGE, type Unit } from './battle';
import { allied, CARDS, MARKET_KINDS, type Card, type CardKind } from './cards';
import { DEEP, HORRORS, type HorrorKind } from './deep';
import type { FactionId } from './factions';
import { applyAction, cardTargets, newGame, type Game, type Player, type PlayerId, type Ship } from './game';
import { CENTER, hexNeighbors, type Hex } from './hex';
import { createRng } from './rng';

const edit = (game: Game, change: Partial<Player>): Game => ({
  ...game,
  players: game.players.map((p) => (p.id === 0 ? { ...p, ...change } : p)),
});
const bare = (faction: FactionId = 'lantern', seed = 12): Game => {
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
const play = (game: Game, cardId: number, at?: Hex) => applyAction(game, { type: 'card', cardId, ...(at ? { at } : {}) });
const me = (game: Game) => game.players[0]!;

describe('stuns in battle', () => {
  const unit = (id: number, owner: PlayerId, extra: Partial<Unit> = {}): Unit => ({ id, owner, hex: CENTER, ...extra });

  it('a stunned unit rolls no dice in the first throw, and rolls again after', () => {
    const battle = fight(CENTER, [unit(1, 0), unit(2, 0), unit(3, DEEP, { stunned: true, hp: 6 })], createRng(3));
    expect(battle.throws[0]!.rolls.some((r) => r.shipId === 3)).toBe(false);
    if (battle.throws.length > 1) expect(battle.throws[1]!.rolls.some((r) => r.shipId === 3)).toBe(true);
    expect(battle.stunned).toEqual([3]);
  });

  it('a stunning battle card takes the toughest enemy out of the first throw', () => {
    const units = [unit(1, 0), unit(2, DEEP), unit(3, DEEP, { dice: 3, hp: 4 })];
    const battle = fight(CENTER, units, createRng(5), { 0: { ...NO_EDGE, stun: 1 } });
    const first = battle.throws[0]!.rolls;
    expect(first.some((r) => r.shipId === 3)).toBe(false);
    expect(first.some((r) => r.shipId === 2)).toBe(true);
  });

  it('battles without a stun are thrown exactly as before', () => {
    const units = [unit(1, 0), unit(2, 0), unit(3, DEEP, { hp: 3, dice: 2 })];
    const plain = fight(CENTER, units, createRng(9));
    expect(plain.stunned).toBeUndefined();
    expect(fight(CENTER, units, createRng(9), { 0: NO_EDGE })).toEqual(plain);
  });
});

describe('The Drowned Bell', () => {
  it('stuns the horrors on a tile next to your ships, which then stay put until the year ends', () => {
    const near = hexNeighbors(CENTER)[0]!;
    let game = withShips(edit(bare(), { hand: hand('bell') }), [0, CENTER], horror('kraken', near), horror('sleeper', CENTER));
    expect(cardTargets(game, 0, me(game).hand[0]!)).toEqual([near]);
    game = play(game, 100, near);
    const kraken = game.ships.find((s) => s.horror === 'kraken')!;
    expect(kraken.stunned).toBe(true);
    // The Sleeper never flinches.
    expect(game.ships.find((s) => s.horror === 'sleeper')!.stunned).toBeFalsy();
  });

  it('cannot be played with no horror in reach', () => {
    const game = withShips(edit(bare(), { hand: hand('bell') }), [0, CENTER]);
    expect(cardTargets(game, 0, me(game).hand[0]!)).toEqual([]);
  });
});

describe('ally bonuses', () => {
  it('pay more after another card of the same faction this year', () => {
    const alone = play(edit(bare('tithe'), { hand: hand('collector'), coins: 0 }), 100);
    expect(me(alone).coins).toBe(2);
    let game = edit(bare('tithe'), { hand: hand('charter', 'levy', 'collector'), coins: 0 });
    // A plain card is no ally.
    game = play(game, 100);
    expect(allied(me(game), 'collector')).toBe(false);
    game = play(game, 101);
    expect(allied(me(game), 'collector')).toBe(true);
    const before = me(game).coins;
    game = play(game, 102);
    expect(me(game).coins - before).toBe(4);
  });
});

describe('the new cards', () => {
  it('are all sold in the market, at a price', () => {
    const fresh: CardKind[] = ['lamplit', 'collector', 'marginalia', 'bosun', 'axes', 'bell', 'chainshot', 'grapeshot'];
    for (const kind of fresh) expect(MARKET_KINDS).toContain(kind);
  });

  it('give ally bonuses only to cards of a faction', () => {
    for (const info of Object.values(CARDS)) if (info.ally || info.allyEdge) expect(info.affinity).toBeDefined();
  });
});
