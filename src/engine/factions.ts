export type FactionId = 'lantern' | 'tithe' | 'archive' | 'leviathan';

export const FACTION_IDS: readonly FactionId[] = ['lantern', 'tithe', 'archive', 'leviathan'];

export interface Tokens {
  /** Spent to move, build or recruit. Back to full at the start of each year. */
  readonly action: number;
  /** The most ships the player may have on one tile. */
  readonly fleet: number;
}

export interface Faction {
  readonly id: FactionId;
  readonly name: string;
  readonly motto: string;
  readonly story: string;
  readonly tokens: Tokens;
}

export const FACTIONS: Record<FactionId, Faction> = {
  lantern: {
    id: 'lantern',
    name: 'The Lantern Fleet',
    motto: 'Follow no star you cannot steal.',
    story:
      'They were wreckers once, showing false lights on the headlands to bring ships onto the rocks. Then something under the sea began to answer the lamps. Now every Lantern captain sails with a wisp in a jar lashed to the taffrail, and it always knows where the gold is.',
    tokens: { action: 3, fleet: 3 },
  },
  tithe: {
    id: 'tithe',
    name: 'The Red Tithe',
    motto: 'All debts float to the surface.',
    story:
      'They collected taxes for an empire that now lies forty fathoms down, and nobody ever told them to stop. Their red hulls still make the old rounds with the ledgers open and the grapnels ready. The interest has been running for three hundred years.',
    tokens: { action: 3, fleet: 3 },
  },
  archive: {
    id: 'archive',
    name: 'The Drowned Archive',
    motto: 'Nothing written is ever lost.',
    story:
      'When the sea took the great library, the librarians stayed at their desks. Fifty fathoms down they still keep the catalogue, and still send ships up after overdue books. Whatever you throw away, they have filed. Whatever they have no use for, they burn.',
    tokens: { action: 3, fleet: 3 },
  },
  leviathan: {
    id: 'leviathan',
    name: 'The Brass Leviathans',
    motto: 'Iron ribs, brass hearts.',
    story:
      'The shipwrights of Gallowmere build their hulls round the bones of the beasts they hunt, and sheathe them in brass from the drowned foundries. Their decks are crowded with marines, and their captains reckon their wealth in rivets.',
    tokens: { action: 3, fleet: 3 },
  },
};
