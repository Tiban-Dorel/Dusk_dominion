import type { CardKind } from './cards';
import type { HorrorKind } from './deep';
import type { PlayerId } from './game';
import type { Hex } from './hex';
import type { Rng } from './rng';

/** A die sinks an enemy when it rolls higher than this, unless a card or technology sharpens it. */
export const HIT_ABOVE = 7;

/**
 * Something that fights: a ship at sea, or a troop ashore. Troops have no lasting identity, so a land battle gives
 * them negative ids of its own.
 */
export interface Unit {
  readonly id: number;
  readonly owner: PlayerId;
  readonly hex: Hex;
  /** Brass plating: shrugs off the first hit against it in each battle. */
  readonly plated?: boolean;
  /** Set for a creature of the Deep, which is drawn and named as one. */
  readonly horror?: HorrorKind;
  /** Hits it can still take before it sinks: 1 unless said otherwise. */
  readonly hp?: number;
  /** Dice it rolls in each throw: 1 unless said otherwise. */
  readonly dice?: number;
  /** How much lower than usual its own dice need to roll, on top of its side's edge. */
  readonly sharpen?: number;
  /** A captain fighting ashore: drawn with a gold die. */
  readonly captain?: boolean;
  /** Stunned before the battle, by a card: it rolls no dice in the first throw. */
  readonly stunned?: boolean;
  /** A port's guns, with Harbour Batteries: drawn as the port. */
  readonly battery?: boolean;
}

export interface Roll {
  /** null for an extra die from a card. */
  readonly shipId: number | null;
  readonly owner: PlayerId;
  readonly value: number;
  readonly hit: boolean;
  /** A hit that a shield or plating stopped. */
  readonly blocked: boolean;
  /** The unit the hit fell on, blocked or not. */
  readonly target?: number;
}

/** Every surviving unit rolls its dice, all at the same time. */
export interface Throw {
  readonly rolls: readonly Roll[];
  /** Ids of the units this throw sank. */
  readonly sunk: readonly number[];
}

/** What each side brings besides its units. */
export interface Edge {
  /** Hits against this side that are blocked, from the first on. */
  readonly shields: number;
  /** Extra dice this side rolls in the first throw. */
  readonly extraDice: number;
  /** Extra dice in the first throw for each of this side's units. */
  readonly perShip: number;
  /** How much lower than usual this side's dice need to roll to hit. */
  readonly sharpen: number;
  /** Coins each landed hit takes from the victim's owner. */
  readonly plunder: number;
  /** Enemy units stunned for the first throw, the toughest first: they roll no dice in it. */
  readonly stun: number;
  /** Whether this side's hits go straight through shields and plating. */
  readonly pierce: boolean;
}

/** The full record of a fight, so the screen can replay it throw by throw. */
export interface Battle {
  /** At sea between ships, ashore between troops, or ships firing on troops ashore that cannot answer. */
  readonly kind: 'sea' | 'land' | 'bombard';
  readonly hex: Hex;
  readonly combatants: readonly Unit[];
  readonly throws: readonly Throw[];
  /** The battle card each side played, by player id. */
  readonly cards: Readonly<Record<PlayerId, CardKind | null>>;
  /** Hits taken by units that are still afloat at the end, by unit id. Only tough units can have any. */
  readonly hurt: Readonly<Record<number, number>>;
  /** Units that rolled no dice in the first throw, stunned by a card. */
  readonly stunned?: readonly number[];
}

export const NO_EDGE: Edge = { shields: 0, extraDice: 0, perShip: 0, sharpen: 0, plunder: 0, stun: 0, pierce: false };

/**
 * Rolls until at most one side is left. Several sides can go down in the same throw. Each hit falls on a random enemy
 * unit. A tough unit rolls several dice and takes several hits to sink.
 */
export function fight(
  hex: Hex,
  combatants: readonly Unit[],
  rng: Rng,
  edges: Readonly<Record<PlayerId, Edge>> = {},
  cards: Battle['cards'] = {},
  kind: Battle['kind'] = 'sea',
): Battle {
  const throws: Throw[] = [];
  const shields = new Map(combatants.map((s) => [s.owner, edges[s.owner]?.shields ?? 0]));
  const plating = new Set(combatants.filter((s) => s.plated).map((s) => s.id));
  const life = new Map(combatants.map((s) => [s.id, Math.max(1, s.hp ?? 1)]));
  const sharpOf = new Map(combatants.map((s) => [s.id, s.sharpen ?? 0]));
  // The stunned sit out the first throw: those a card stunned earlier, and the toughest enemies of a side whose
  // battle card stuns. Tougher means more dice, then more hits to sink.
  const dazed = new Set(combatants.filter((s) => s.stunned).map((s) => s.id));
  for (const owner of new Set(combatants.map((s) => s.owner))) {
    const count = edges[owner]?.stun ?? 0;
    if (count <= 0) continue;
    const toughest = combatants
      .filter((s) => s.owner !== owner && !dazed.has(s.id))
      .sort((a, b) => (b.dice ?? 1) - (a.dice ?? 1) || (b.hp ?? 1) - (a.hp ?? 1) || a.id - b.id);
    for (const s of toughest.slice(0, count)) dazed.add(s.id);
  }
  let afloat = [...combatants];
  while (new Set(afloat.map((s) => s.owner)).size > 1) {
    const awake = throws.length === 0 ? afloat.filter((s) => !dazed.has(s.id)) : afloat;
    const dice: { shipId: number | null; owner: PlayerId }[] = awake.flatMap((s) =>
      Array.from({ length: Math.max(1, s.dice ?? 1) }, () => ({ shipId: s.id, owner: s.owner })),
    );
    if (throws.length === 0) {
      for (const owner of new Set(afloat.map((s) => s.owner))) {
        const edge = edges[owner];
        const extra = (edge?.extraDice ?? 0) + (edge?.perShip ?? 0) * afloat.filter((s) => s.owner === owner).length;
        for (let i = 0; i < extra; i++) dice.push({ shipId: null, owner });
      }
    }
    const sunk: number[] = [];
    const rolls = dice.map(({ shipId, owner }): Roll => {
      const value = rng.int(1, 10);
      const own = shipId === null ? 0 : (sharpOf.get(shipId) ?? 0);
      const hit = value > HIT_ABOVE - (edges[owner]?.sharpen ?? 0) - own;
      if (!hit) return { shipId, owner, value, hit, blocked: false };
      const enemies = afloat.filter((s) => s.owner !== owner && !sunk.includes(s.id));
      if (enemies.length === 0) return { shipId, owner, value, hit, blocked: false };
      const victim = enemies[rng.int(0, enemies.length - 1)]!;
      const pierce = edges[owner]?.pierce ?? false;
      if (!pierce && plating.has(victim.id)) {
        plating.delete(victim.id);
        return { shipId, owner, value, hit, blocked: true, target: victim.id };
      }
      const shield = pierce ? 0 : (shields.get(victim.owner) ?? 0);
      if (shield > 0) {
        shields.set(victim.owner, shield - 1);
        return { shipId, owner, value, hit, blocked: true, target: victim.id };
      }
      const left = life.get(victim.id)! - 1;
      life.set(victim.id, left);
      if (left <= 0) sunk.push(victim.id);
      return { shipId, owner, value, hit, blocked: false, target: victim.id };
    });
    throws.push({ rolls, sunk });
    afloat = afloat.filter((s) => !sunk.includes(s.id));
  }
  const hurt = Object.fromEntries(
    afloat.filter((s) => life.get(s.id)! < Math.max(1, s.hp ?? 1)).map((s) => [s.id, Math.max(1, s.hp ?? 1) - life.get(s.id)!]),
  );
  return dazed.size > 0 ? { kind, hex, combatants, throws, cards, hurt, stunned: [...dazed] } : { kind, hex, combatants, throws, cards, hurt };
}
