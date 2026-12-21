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
      'Wreckers once, they lured ships onto the rocks with false lights. Then something in the deep began to answer the lamps. Now each captain sails with a captive wisp at the stern, and it always knows the way to gold.',
    tokens: { action: 3, fleet: 3 },
  },
  tithe: {
    id: 'tithe',
    name: 'The Red Tithe',
    motto: 'All debts float to the surface.',
    story:
      'They were tax collectors for an empire that now lies under forty fathoms of water. Nobody told them to stop. Their red hulls still make the old rounds, ledgers open and grapnels ready, and the interest has been growing for three hundred years.',
    tokens: { action: 3, fleet: 3 },
  },
  archive: {
    id: 'archive',
    name: 'The Drowned Archive',
    motto: 'Nothing written is ever lost.',
    story:
      'When the sea took the great library, the librarians stayed at their desks. They still keep the catalogue, three hundred feet down, and still send ships up for overdue books. Whatever you threw away, they have filed, and whatever they no longer need, they burn.',
    tokens: { action: 3, fleet: 3 },
  },
  leviathan: {
    id: 'leviathan',
    name: 'The Brass Leviathans',
    motto: 'Iron ribs, brass hearts.',
    story:
      'The shipwrights of Gallowmere build their hulls around the bones of the beasts they hunt, and plate them in brass from the drowned foundries. Their decks are crowded with marines, and their captains count their wealth in rivets.',
    tokens: { action: 3, fleet: 3 },
  },
};
