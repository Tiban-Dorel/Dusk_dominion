import type { TechId } from './tech';

/**
 * The kinds of ship a player can build. Sloops and brigantines can be built from the start; frigates need the
 * Leviathans' Frigate Keels, and clippers the Lantern Fleet's Clipper Lines, both bought in the market.
 */
export type HullId = 'sloop' | 'brigantine' | 'frigate' | 'clipper';

export const HULL_IDS: readonly HullId[] = ['sloop', 'brigantine', 'frigate', 'clipper'];

export interface Hull {
  readonly id: HullId;
  readonly name: string;
  readonly plural: string;
  /** What it is for, in a line. */
  readonly role: string;
  readonly text: string;
  /** Coins to build it, before any technology. */
  readonly cost: number;
  /** Dice it rolls in every throw. */
  readonly dice: number;
  /** How much lower than usual its dice need to roll: a sloop's need to roll higher. */
  readonly sharpen: number;
  /** Hits it takes to sink. */
  readonly hp: number;
  /** Troops it carries, before any technology. */
  readonly hold: number;
  /** Tiles one move takes it, before any technology. */
  readonly reach: number;
  /** The technology that lets it be built, if any. */
  readonly needs: TechId | null;
}

export const HULLS: Record<HullId, Hull> = {
  sloop: {
    id: 'sloop',
    name: 'Sloop',
    plural: 'Sloops',
    role: 'Picket and claimer',
    text: 'One mast and a crew of fishermen. It hits only on 9 or more and carries one troop, but a coin buys one, and a lone sloop is too small for krakens and ghost ships to hunt.',
    cost: 1,
    dice: 1,
    sharpen: -1,
    hp: 1,
    hold: 1,
    reach: 1,
    needs: null,
  },
  brigantine: {
    id: 'brigantine',
    name: 'Brigantine',
    plural: 'Brigantines',
    role: 'The workhorse',
    text: 'Two masts, a few guns and room for two troops. It does everything a little.',
    cost: 2,
    dice: 1,
    sharpen: 0,
    hp: 1,
    hold: 2,
    reach: 1,
    needs: null,
  },
  frigate: {
    id: 'frigate',
    name: 'Frigate',
    plural: 'Frigates',
    role: 'The warship',
    text: 'A full deck of guns. It rolls two dice and takes two hits to sink, and its wounds are mended at the end of each year.',
    cost: 4,
    dice: 2,
    sharpen: 0,
    hp: 2,
    hold: 2,
    reach: 1,
    needs: 'keels',
  },
  clipper: {
    id: 'clipper',
    name: 'Clipper',
    plural: 'Clippers',
    role: 'The fast transport',
    text: 'A cloud of canvas on a narrow hull. Every move it makes may cover two tiles, and it carries three troops.',
    cost: 3,
    dice: 1,
    sharpen: 0,
    hp: 1,
    hold: 3,
    reach: 2,
    needs: 'lines',
  },
};

/** A ship's hull. Ships from before there were hulls, and the Deep's, count as brigantines. */
export const hullOf = (ship: { readonly hull?: HullId }): HullId => ship.hull ?? 'brigantine';

/** New ships to build, by hull. */
export type Fleet = Partial<Record<HullId, number>>;

/** How many ships an order holds, of every hull. */
export const fleetSize = (fleet: Fleet): number => HULL_IDS.reduce((n, id) => n + (fleet[id] ?? 0), 0);

/** The order as a list of hulls, the cheapest first. */
export const fleetHulls = (fleet: Fleet): HullId[] => HULL_IDS.flatMap((id) => Array.from({ length: fleet[id] ?? 0 }, () => id));

/** A fleet order in words, such as "2 sloops and a frigate". */
export function fleetWords(fleet: Fleet): string {
  const parts = HULL_IDS.filter((id) => (fleet[id] ?? 0) > 0).map((id) => {
    const n = fleet[id]!;
    return n === 1 ? `a ${HULLS[id].name.toLowerCase()}` : `${n} ${HULLS[id].plural.toLowerCase()}`;
  });
  return parts.length <= 1 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/** What a captain costs to recruit. */
export const CAPTAIN_COST = 3;

export const CAPTAIN = {
  name: 'Captain',
  plural: 'Captains',
  text: 'Every crew has one sailor the others follow ashore. A captain fights as a troop: he hits two lower than the rest, and the first hit on him in each battle is shrugged off. At sea, the ship that carries him hits one lower. If his ship sinks, he goes down with it.',
} as const;
