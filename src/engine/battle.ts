import type { CardKind } from './cards';
import type { PlayerId, Ship } from './game';
import type { Hex } from './hex';
import type { Rng } from './rng';

/** A die sinks an enemy when it rolls higher than this, unless a card sharpens it. */
export const HIT_ABOVE = 7;

export interface Roll {
  /** null for the extra die of a Letter of Marque. */
  readonly shipId: number | null;
  readonly owner: PlayerId;
  readonly value: number;
  readonly hit: boolean;
  /** A hit that a Safe Conduct stopped. */
  readonly blocked: boolean;
}

/** Every surviving ship rolls once, all at the same time. */
export interface Throw {
  readonly rolls: readonly Roll[];
  /** Ids of the ships this throw sank. */
  readonly sunk: readonly number[];
}

/** What each side brings besides its ships. */
export interface Edge {
  /** Hits against this side that are blocked, from the first on. */
  readonly shields: number;
  /** Extra dice this side rolls in the first throw. */
  readonly extraDice: number;
  /** How much lower than usual this side's dice need to roll to hit. */
  readonly sharpen: number;
}

/** The full record of a fight, so the screen can replay it throw by throw. */
export interface Battle {
  readonly hex: Hex;
  readonly combatants: readonly Ship[];
  readonly throws: readonly Throw[];
  /** The battle card each side played, by player id. */
  readonly cards: Readonly<Record<PlayerId, CardKind | null>>;
}

export const NO_EDGE: Edge = { shields: 0, extraDice: 0, sharpen: 0 };

/** Rolls until at most one side is left. Both sides can go down in the same throw. */
export function fight(
  hex: Hex,
  combatants: readonly Ship[],
  rng: Rng,
  edges: Readonly<Record<PlayerId, Edge>> = {},
  cards: Battle['cards'] = {},
): Battle {
  const throws: Throw[] = [];
  const shields = new Map(combatants.map((s) => [s.owner, edges[s.owner]?.shields ?? 0]));
  let afloat = [...combatants];
  while (new Set(afloat.map((s) => s.owner)).size > 1) {
    const dice: { shipId: number | null; owner: PlayerId }[] = afloat.map((s) => ({ shipId: s.id, owner: s.owner }));
    if (throws.length === 0) {
      for (const owner of new Set(afloat.map((s) => s.owner))) {
        for (let i = 0; i < (edges[owner]?.extraDice ?? 0); i++) dice.push({ shipId: null, owner });
      }
    }
    const sunk: number[] = [];
    const rolls = dice.map(({ shipId, owner }): Roll => {
      const value = rng.int(1, 10);
      const hit = value > HIT_ABOVE - (edges[owner]?.sharpen ?? 0);
      const victim = hit ? afloat.find((s) => s.owner !== owner && !sunk.includes(s.id)) : undefined;
      if (!victim) return { shipId, owner, value, hit, blocked: false };
      const shield = shields.get(victim.owner) ?? 0;
      if (shield > 0) {
        shields.set(victim.owner, shield - 1);
        return { shipId, owner, value, hit, blocked: true };
      }
      sunk.push(victim.id);
      return { shipId, owner, value, hit, blocked: false };
    });
    throws.push({ rolls, sunk });
    afloat = afloat.filter((s) => !sunk.includes(s.id));
  }
  return { hex, combatants, throws, cards };
}
