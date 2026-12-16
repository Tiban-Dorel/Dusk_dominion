import type { PlayerId, Ship } from './game';
import type { Hex } from './hex';
import type { Rng } from './rng';

/** A ship sinks an enemy when its d10 rolls higher than this. */
export const HIT_ABOVE = 7;

export interface Roll {
  readonly shipId: number;
  readonly owner: PlayerId;
  readonly value: number;
  readonly hit: boolean;
}

/** Every surviving ship rolls once, all at the same time. */
export interface Throw {
  readonly rolls: readonly Roll[];
  /** Ids of the ships this throw sank. */
  readonly sunk: readonly number[];
}

/** The full record of a fight, so the screen can replay it throw by throw. */
export interface Battle {
  readonly hex: Hex;
  readonly combatants: readonly Ship[];
  readonly throws: readonly Throw[];
}

/** Rolls until at most one side is left. Both sides can go down in the same throw. */
export function fight(hex: Hex, combatants: readonly Ship[], rng: Rng): Battle {
  const throws: Throw[] = [];
  let afloat = [...combatants];
  while (new Set(afloat.map((s) => s.owner)).size > 1) {
    const rolls = afloat.map((ship): Roll => {
      const value = rng.int(1, 10);
      return { shipId: ship.id, owner: ship.owner, value, hit: value > HIT_ABOVE };
    });
    const sunk: number[] = [];
    for (const roll of rolls) {
      if (!roll.hit) continue;
      const victim = afloat.find((s) => s.owner !== roll.owner && !sunk.includes(s.id));
      if (victim) sunk.push(victim.id);
    }
    throws.push({ rolls, sunk });
    afloat = afloat.filter((s) => !sunk.includes(s.id));
  }
  return { hex, combatants, throws };
}
