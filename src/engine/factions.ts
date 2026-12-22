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
      'Wreckers once, showing false lights to bring ships onto the rocks, until something under the sea answered the lamps. Every captain now sails with a wisp in a jar, and it always knows where the gold is.',
    tokens: { action: 3, fleet: 3 },
  },
  tithe: {
    id: 'tithe',
    name: 'The Red Tithe',
    motto: 'All debts float to the surface.',
    story:
      'Tax collectors for an empire forty fathoms down, and nobody told them to stop. Their red hulls still make the rounds, ledgers open and grapnels ready.',
    tokens: { action: 3, fleet: 3 },
  },
  archive: {
    id: 'archive',
    name: 'The Drowned Archive',
    motto: 'Nothing written is ever lost.',
    story:
      'When the sea took the great library, the librarians stayed at their desks. They still send ships up after overdue books, and whatever you throw away, they have filed.',
    tokens: { action: 3, fleet: 3 },
  },
  leviathan: {
    id: 'leviathan',
    name: 'The Brass Leviathans',
    motto: 'Iron ribs, brass hearts.',
    story:
      'The shipwrights of Gallowmere build their hulls round the bones of sea beasts and sheathe them in brass. Their decks are crowded with marines.',
    tokens: { action: 3, fleet: 3 },
  },
};
