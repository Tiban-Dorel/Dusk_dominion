export type FactionId = 'lantern' | 'tithe';

export interface Tokens {
  /** Spent to move or build ships. Back to full at the start of each year. */
  readonly action: number;
  /** The most ships the player may have on one tile. */
  readonly fleet: number;
  /** Shown, but nothing spends them yet. */
  readonly strategy: number;
}

/** A special move: one ship sails exactly `range` tiles. Costs an action token, once per year. */
export interface FactionAction {
  readonly name: string;
  readonly text: string;
  readonly range: number;
  /** Whether the ship may only end on an island. */
  readonly toIslands: boolean;
  /** Coins taken from the rival when the ship arrives. */
  readonly levy: number;
}

export interface Faction {
  readonly id: FactionId;
  readonly name: string;
  readonly motto: string;
  readonly story: string;
  readonly tokens: Tokens;
  readonly action: FactionAction | null;
}

export const FACTIONS: Record<FactionId, Faction> = {
  lantern: {
    id: 'lantern',
    name: 'The Lantern Fleet',
    motto: 'Follow no star you cannot steal.',
    story:
      'Wreckers once, they lured ships onto the rocks with false lights. Then something in the deep began to answer the lamps. Now each captain sails with a captive wisp at the stern, and it always knows the way to gold.',
    tokens: { action: 3, fleet: 3, strategy: 2 },
    action: {
      name: 'Wisplight',
      text: 'Once per year, spend an action token to sail one ship exactly two tiles.',
      range: 2,
      toIslands: false,
      levy: 0,
    },
  },
  tithe: {
    id: 'tithe',
    name: 'The Red Tithe',
    motto: 'All debts float to the surface.',
    story:
      'They were tax collectors for an empire that now lies under forty fathoms of water. Nobody told them to stop. Their red hulls still make the old rounds, ledgers open and grapnels ready, and the interest has been growing for three hundred years.',
    tokens: { action: 3, fleet: 3, strategy: 2 },
    action: {
      name: 'Collect the Tithe',
      text: 'Once per year, spend an action token to sail one ship to a neighbouring island and take a coin from your rival.',
      range: 1,
      toIslands: true,
      levy: 1,
    },
  },
};
