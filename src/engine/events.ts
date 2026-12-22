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
      text: 'Three fat merchantmen. One gun across the leader’s bows, and they pay to be let go.',
      effect: { type: 'coins', amount: 2 },
    },
    curse: {
      title: 'The Kraken',
      text: 'The water boils alongside, and grey arms as thick as a mainmast come over the rail.',
      effect: { type: 'kraken', beat: 6 },
    },
  },
  shallows: {
    blessing: {
      title: 'Pearl Beds',
      text: 'The divers come up laughing, fists full of pearls.',
      effect: { type: 'coins', amount: 2 },
    },
    curse: {
      title: 'Run Aground',
      text: 'She takes the ground on a falling tide and sits on the bar until spring.',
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
      text: 'The weed has fouled the rudder, and the divers want double pay to cut it free.',
      effect: { type: 'coins', amount: -1 },
    },
  },
  beach: {
    blessing: {
      title: 'Buried Treasure',
      text: 'An old chart, a cross on a sandy spit, and a chest worth the blisters.',
      effect: { type: 'coins', amount: 3 },
    },
    curse: {
      title: 'Marooned',
      text: 'You maroon the ringleaders, as the articles allow, and their shares go ashore with them.',
      effect: { type: 'coins', amount: -2 },
    },
  },
  haunted: {
    blessing: {
      title: 'The Ghost Crew',
      text: 'Drowned sailors climb out of the cove, man an empty hulk, and run up your colours.',
      effect: { type: 'ship' },
    },
    curse: {
      title: 'Cursed Gold',
      text: 'Gold as cold as the grave. No chandler will take it, and it will not stay overboard.',
      effect: { type: 'card', kind: 'cursed' },
    },
  },
  jungle: {
    blessing: {
      title: 'Treasure in the Jungle',
      text: 'Up the river, past the snakes, an idol with emeralds for eyes. It has no eyes now.',
      effect: { type: 'coins', amount: 2 },
    },
    curse: {
      title: 'Jungle Fever',
      text: 'The watering party brings back fever. Next year she sails short-handed.',
      effect: { type: 'tokens', amount: -1 },
    },
  },
  temple: {
    blessing: {
      title: 'The Oracle',
      text: 'The old priestess reads the foam and tells you where the wind will be. She is right.',
      effect: { type: 'tokens', amount: 1 },
    },
    curse: {
      title: 'The Sea God’s Price',
      text: 'The temple bells ring with no hand on the ropes, and the priests hold out the plate.',
      effect: { type: 'coins', amount: -2 },
    },
  },
  ruins: {
    blessing: {
      title: 'An Ancient Relic',
      text: 'Under a fallen column, an old pilot’s book full of soundings nobody else has taken.',
      effect: { type: 'draw', amount: 2 },
    },
    curse: {
      title: 'Sirens',
      text: 'Singing from the broken arches, and for a whole watch the helmsman steers by it.',
      effect: { type: 'draw', amount: -1 },
    },
  },
  wreck: {
    blessing: {
      title: 'Salvage',
      text: 'Dry powder in her magazine, and three gunners living in her stern cabin, glad to sign on.',
      effect: { type: 'card', kind: 'gunners' },
    },
    curse: {
      title: 'Wreckers',
      text: 'The wreck was a lure. Wreckers strip your hold in the night.',
      effect: { type: 'coins', amount: -1 },
    },
  },
  sunken: {
    blessing: {
      title: 'Treasure Under Glass',
      text: 'The drowned strongroom’s door hangs open, and the divers bring up what the tide left.',
      effect: { type: 'coins', amount: 2 },
    },
    curse: {
      title: 'The Bells Below',
      text: 'The drowned church bell tolls under your keel all night. In the morning nobody will go aloft.',
      effect: { type: 'tokens', amount: -1 },
    },
  },
  atlantis: {
    blessing: {
      title: 'The Court’s Library',
      text: 'A drowned librarian of Atlantis passes a book out through a window, without a word.',
      effect: { type: 'card', kind: 'astrolabe' },
    },
    curse: {
      title: 'The Court Takes Notice',
      text: 'Pale faces watch from every window of the risen city, and your crew lose their nerve.',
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
