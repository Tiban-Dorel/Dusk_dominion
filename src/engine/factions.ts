export type FactionId = 'lantern' | 'tithe';

export interface Tokens {
  /** Spent to move or build ships. */
  readonly action: number;
  /** The most ships the player may have on one tile. */
  readonly fleet: number;
  /** Shown, but nothing spends them yet. */
  readonly strategy: number;
}

/** A special move: one ship sails `range` tiles. Costs an action token, once per round. */
export interface FactionAction {
  readonly name: string;
  readonly text: string;
  readonly range: number;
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
      text: 'Once per round, spend an action token to sail one ship exactly two tiles.',
      range: 2,
    },
  },
  tithe: {
    id: 'tithe',
    name: 'The Red Tithe',
    motto: 'All debts float to the surface.',
    story:
      'They were tax collectors for an empire that now lies under forty fathoms of water. Nobody told them to stop. Their red hulls still make the old rounds, ledgers open and grapnels ready, and the interest has been growing for three hundred years.',
    tokens: { action: 3, fleet: 3, strategy: 2 },
    action: null,
  },
};
