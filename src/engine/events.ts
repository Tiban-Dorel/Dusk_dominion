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
      text: 'Three fat merchantmen out of the south. One gun across the leader’s bows and they strike their colours, and pay handsomely to be let go on their way.',
      effect: { type: 'coins', amount: 2 },
    },
    curse: {
      title: 'The Kraken',
      text: 'The water alongside boils up white, and grey arms as thick as a mainmast come in over the rail.',
      effect: { type: 'kraken', beat: 6 },
    },
  },
  shallows: {
    blessing: {
      title: 'Pearl Beds',
      text: 'The divers come up blowing and laughing, with their fists full of pearls.',
      effect: { type: 'coins', amount: 2 },
    },
    curse: {
      title: 'Run Aground',
      text: 'She takes the ground on a falling tide, and there she sits on the bar until the springs float her off.',
      effect: { type: 'tokens', amount: -1 },
    },
  },
  kelp: {
    blessing: {
      title: 'The Mermaid’s Gift',
      text: 'A mermaid comes alongside in the second dog watch and trades a song for a story. In the morning there is something precious lying on the rail.',
      effect: { type: 'market' },
    },
    curse: {
      title: 'Tangled Rudder',
      text: 'The weed has fouled the rudder. The divers who go down to cut it free want double pay, and they get it.',
      effect: { type: 'coins', amount: -1 },
    },
  },
  beach: {
    blessing: {
      title: 'Buried Treasure',
      text: 'An old chart with a cross on a sandy spit, and four men digging through two watches. The chest was worth every blister.',
      effect: { type: 'coins', amount: 3 },
    },
    curse: {
      title: 'Marooned',
      text: 'You put the ringleaders ashore on the spit with a pistol and a bottle of water, as the articles allow, but their shares have to go with them.',
      effect: { type: 'coins', amount: -2 },
    },
  },
  haunted: {
    blessing: {
      title: 'The Ghost Crew',
      text: 'A hulk lies in the cove with not a living soul aboard. That night drowned sailors climb up out of the water, man her, and run up your colours.',
      effect: { type: 'ship' },
    },
    curse: {
      title: 'Cursed Gold',
      text: 'Gold from the cove, cold as the grave to the touch. No chandler will take it, and every time it goes over the side it turns up again in the bread bag.',
      effect: { type: 'card', kind: 'cursed' },
    },
  },
  jungle: {
    blessing: {
      title: 'Treasure in the Jungle',
      text: 'Two days up the river, past the vines and the snakes, an idol of green stone with emeralds for eyes. It has no eyes now.',
      effect: { type: 'coins', amount: 2 },
    },
    curse: {
      title: 'Jungle Fever',
      text: 'The watering party brings back the fever. It goes through the forecastle a hammock at a time, and next year she sails short-handed.',
      effect: { type: 'tokens', amount: -1 },
    },
  },
  temple: {
    blessing: {
      title: 'The Oracle',
      text: 'The old priestess reads the foam in a brass bowl and tells you where the wind will be next week. She is right.',
      effect: { type: 'tokens', amount: 1 },
    },
    curse: {
      title: 'The Sea God’s Price',
      text: 'The temple bells ring with no hand on the ropes. The priests say the god wants paying, and they hold out the plate.',
      effect: { type: 'coins', amount: -2 },
    },
  },
  ruins: {
    blessing: {
      title: 'An Ancient Relic',
      text: 'Under a fallen column lies a scroll in a hand nobody aboard can read, and the chaplain will not put it down.',
      effect: { type: 'draw', amount: 2 },
    },
    curse: {
      title: 'Sirens',
      text: 'Singing comes out of the broken arches, and for a whole watch the helmsman steers wherever the song tells him.',
      effect: { type: 'draw', amount: -1 },
    },
  },
  wreck: {
    blessing: {
      title: 'Salvage',
      text: 'Her magazine is still dry, there is round shot in the racks, and three gunners have been living in her stern cabin. They are very glad to see you.',
      effect: { type: 'card', kind: 'gunners' },
    },
    curse: {
      title: 'Wreckers',
      text: 'The wreck was a lure. Wreckers come over the side in the night, strip your hold, and are gone before the morning watch.',
      effect: { type: 'coins', amount: -1 },
    },
  },
  sunken: {
    blessing: {
      title: 'Treasure Under Glass',
      text: 'Through the clear water you can see the island’s strongroom with its door hanging open. The divers bring up what the tide has left.',
      effect: { type: 'coins', amount: 2 },
    },
    curse: {
      title: 'The Bells Below',
      text: 'All night the church bell of the drowned island tolls under your keel. In the morning not a man will go aloft.',
      effect: { type: 'tokens', amount: -1 },
    },
  },
  atlantis: {
    blessing: {
      title: 'The Court’s Library',
      text: 'A drowned librarian of Atlantis passes a book out through a window, then goes back to its desk without a word.',
      effect: { type: 'card', kind: 'astrolabe' },
    },
    curse: {
      title: 'The Court Takes Notice',
      text: 'Pale faces watch from every window of the risen city, and your crew lose their stomach for a fight.',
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
