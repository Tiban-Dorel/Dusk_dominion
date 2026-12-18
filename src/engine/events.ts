import type { CardKind } from './cards';
import type { Terrain } from './map';

/**
 * At the end of each year, the sea tells a story at one tile where the player has a ship. Every terrain has its own
 * blessing and its own curse.
 */

export type EventEffect =
  | { readonly type: 'coins'; readonly amount: number }
  /** A d10 against one ship there: it sinks below `beat`, unless it is the player's last ship. */
  | { readonly type: 'kraken'; readonly beat: number }
  /** A new ship on the tile, if there is room. */
  | { readonly type: 'ship' }
  /** Action tokens next year, up or down. */
  | { readonly type: 'tokens'; readonly amount: number }
  /** Cards drawn next year, up or down. */
  | { readonly type: 'draw'; readonly amount: number }
  /** A card straight into the discard pile. */
  | { readonly type: 'card'; readonly kind: CardKind }
  /** The dearest card in the market, free. */
  | { readonly type: 'market' };

export interface SeaEvent {
  readonly title: string;
  readonly text: string;
  readonly effect: EventEffect;
}

export interface Tale {
  readonly blessing: SeaEvent;
  readonly curse: SeaEvent;
}

export const TALES: Record<Terrain, Tale> = {
  sea: {
    blessing: {
      title: 'A Merchant Convoy',
      text: 'A fat convoy of merchantmen strikes its colours without a shot, and pays well to sail on.',
      effect: { type: 'coins', amount: 2 },
    },
    curse: {
      title: 'The Kraken',
      text: 'The water boils, and grey arms as long as masts rise around your ship.',
      effect: { type: 'kraken', beat: 6 },
    },
  },
  shallows: {
    blessing: {
      title: 'Pearl Beds',
      text: 'The divers come up laughing, with fists full of pearls.',
      effect: { type: 'coins', amount: 2 },
    },
    curse: {
      title: 'Run Aground',
      text: 'The tide goes out and leaves your ship sitting on a sandbar until spring.',
      effect: { type: 'tokens', amount: -1 },
    },
  },
  kelp: {
    blessing: {
      title: 'The Mermaid’s Gift',
      text: 'A mermaid trades a song for a story, and leaves something precious on the rail.',
      effect: { type: 'market' },
    },
    curse: {
      title: 'Tangled Rudder',
      text: 'The kelp has the rudder, and the divers who cut it free want paying.',
      effect: { type: 'coins', amount: -1 },
    },
  },
  beach: {
    blessing: {
      title: 'Buried Treasure',
      text: 'An old map, a cross in the sand, and a chest that was worth the digging.',
      effect: { type: 'coins', amount: 3 },
    },
    curse: {
      title: 'Marooned',
      text: 'Half the crew stays ashore with the rum and the parrots, and takes its wages along.',
      effect: { type: 'coins', amount: -2 },
    },
  },
  haunted: {
    blessing: {
      title: 'The Ghost Crew',
      text: 'Drowned sailors climb aboard an empty hulk in the cove and swear themselves to your flag.',
      effect: { type: 'ship' },
    },
    curse: {
      title: 'Cursed Gold',
      text: 'Gold from the cove, cold as the grave. Nobody will take it, and nobody can throw it away.',
      effect: { type: 'card', kind: 'cursed' },
    },
  },
  jungle: {
    blessing: {
      title: 'Treasure in the Jungle',
      text: 'Past the vines and the snakes, a stone idol with emerald eyes.',
      effect: { type: 'coins', amount: 2 },
    },
    curse: {
      title: 'Jungle Fever',
      text: 'The fever takes the crew one by one. Next year the ship sails short-handed.',
      effect: { type: 'tokens', amount: -1 },
    },
  },
  temple: {
    blessing: {
      title: 'The Oracle',
      text: 'The priestess reads the foam and tells you where the wind will be.',
      effect: { type: 'tokens', amount: 1 },
    },
    curse: {
      title: 'The Sea God’s Price',
      text: 'The temple bells ring by themselves. The god wants an offering.',
      effect: { type: 'coins', amount: -2 },
    },
  },
  ruins: {
    blessing: {
      title: 'An Ancient Relic',
      text: 'Under the fallen columns lies a scroll in a language only the sea remembers.',
      effect: { type: 'draw', amount: 2 },
    },
    curse: {
      title: 'Sirens',
      text: 'Singing drifts from the broken arches, and the crew forgets its orders.',
      effect: { type: 'draw', amount: -1 },
    },
  },
  wreck: {
    blessing: {
      title: 'Salvage',
      text: 'The wreck still holds dry powder, round shot, and gunners glad to be found.',
      effect: { type: 'card', kind: 'gunners' },
    },
    curse: {
      title: 'Wreckers',
      text: 'The wreck was bait. Wreckers strip your hold and sell the cargo to the Choir.',
      effect: { type: 'coins', amount: -1 },
    },
  },
  sunken: {
    blessing: {
      title: 'Treasure Under Glass',
      text: 'Through the clear water you can see the island’s strongroom, its door open. Your divers bring up what the tide left.',
      effect: { type: 'coins', amount: 2 },
    },
    curse: {
      title: 'The Bells Below',
      text: 'All night the church bell of the drowned island rings under your keel. In the morning nobody will go aloft.',
      effect: { type: 'tokens', amount: -1 },
    },
  },
  atlantis: {
    blessing: {
      title: 'The Court’s Library',
      text: 'A drowned librarian of Atlantis hands you a book through a window, and goes back to its work.',
      effect: { type: 'card', kind: 'astrolabe' },
    },
    curse: {
      title: 'The Court Takes Notice',
      text: 'Pale faces watch from every window of the risen city, and your crew loses the will to fight.',
      effect: { type: 'draw', amount: -1 },
    },
  },
};

/** What an event did, for the year's report. */
export interface EventRecord {
  readonly terrain: Terrain;
  readonly hex: { readonly q: number; readonly r: number };
  readonly blessed: boolean;
  readonly title: string;
  readonly text: string;
  /** What came of it, in a sentence. */
  readonly outcome: string;
}
