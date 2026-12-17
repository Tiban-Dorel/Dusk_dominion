import type { Edge } from './battle';
import type { FactionId } from './factions';
import type { Rng } from './rng';

/**
 * Every card in the game. Each player starts with the same plain deck plus one card of their faction, and buys
 * better cards from the market at the end of each year, as in Dominion or Ascension.
 */
export type CardKind =
  // Starting deck
  | 'charter' | 'conduct' | 'marque'
  // One per faction
  | 'wisp' | 'ledger'
  // The market
  | 'seal' | 'sapphire' | 'levy' | 'parley' | 'chart' | 'orders' | 'blackmail' | 'deed' | 'shipwright'
  | 'ward' | 'gunners' | 'pact'
  // Only from an event
  | 'cursed';

/** What a card does when played on your turn. Everything listed happens, in this order. */
export interface TurnEffect {
  readonly coins?: number;
  /** One more coin for each island where you have a ship. */
  readonly coinsPerIsland?: number;
  /** Coins taken from the rival, as many as they have. */
  readonly steal?: number;
  /** Action tokens for the rest of the year. */
  readonly tokens?: number;
  readonly draw?: number;
  /** Founds a port on the tile the card is played on, which must hold one of your ships and no port. */
  readonly port?: boolean;
  /** Launches a ship, free, in the port the card is played on. */
  readonly ship?: boolean;
}

export interface CardInfo {
  readonly kind: CardKind;
  readonly name: string;
  /** A few words for the card face. */
  readonly tag: string;
  readonly text: string;
  /** 'turn' cards are played on your turn, 'battle' cards when ships meet. 'dead' cards do nothing. */
  readonly when: 'turn' | 'battle' | 'dead';
  /** Price in the market; 0 for cards that are never sold. */
  readonly cost: number;
  readonly effect?: TurnEffect;
  readonly edge?: Partial<Edge>;
}

const card = (info: CardInfo) => info;

export const CARDS: Record<CardKind, CardInfo> = {
  charter: card({ kind: 'charter', name: 'Trade Charter', tag: 'Gain a coin', when: 'turn', cost: 0,
    text: 'A harbour master signs your papers. Gain one coin.', effect: { coins: 1 } }),
  conduct: card({ kind: 'conduct', name: 'Safe Conduct', tag: 'Battle: shield', when: 'battle', cost: 0,
    text: 'Play when a battle starts. The first hit against you is blocked.', edge: { shields: 1 } }),
  marque: card({ kind: 'marque', name: 'Letter of Marque', tag: 'Battle: extra die', when: 'battle', cost: 0,
    text: 'Play when a battle starts. You roll one extra die in the first throw.', edge: { extraDice: 1 } }),

  wisp: card({ kind: 'wisp', name: 'Bottled Wisp', tag: 'Gain an action', when: 'turn', cost: 0,
    text: 'The wisp in the jar knows a shortcut. Gain an action token for this year.', effect: { tokens: 1 } }),
  ledger: card({ kind: 'ledger', name: 'Tithe Ledger', tag: 'Collect a debt', when: 'turn', cost: 0,
    text: 'Three hundred years of interest. Gain a coin, and take a coin from your rival.', effect: { coins: 1, steal: 1 } }),

  parley: card({ kind: 'parley', name: 'Moonlit Parley', tag: 'Coin and card', when: 'turn', cost: 2,
    text: 'A quiet word between captains. Gain a coin and draw a card.', effect: { coins: 1, draw: 1 } }),
  seal: card({ kind: 'seal', name: 'Guild Seal', tag: 'Gain 2 coins', when: 'turn', cost: 3,
    text: 'The merchant guilds pay for protection. Gain two coins.', effect: { coins: 2 } }),
  chart: card({ kind: 'chart', name: 'Smuggler’s Chart', tag: 'Draw 2 cards', when: 'turn', cost: 3,
    text: 'Secret coves and the friends who keep them. Draw two cards.', effect: { draw: 2 } }),
  levy: card({ kind: 'levy', name: 'Island Levy', tag: 'Coins per island', when: 'turn', cost: 4,
    text: 'The islanders pay what they owe. Gain a coin, and one more for each island where you have a ship.', effect: { coins: 1, coinsPerIsland: 1 } }),
  orders: card({ kind: 'orders', name: 'Admiralty Orders', tag: 'Action and card', when: 'turn', cost: 4,
    text: 'Sealed orders, to be opened at sea. Gain an action token for this year, and draw a card.', effect: { tokens: 1, draw: 1 } }),
  blackmail: card({ kind: 'blackmail', name: 'Ransom Letter', tag: 'Steal 2 coins', when: 'turn', cost: 4,
    text: 'Someone your rival cares about is your guest. Take two coins from your rival.', effect: { steal: 2 } }),
  shipwright: card({ kind: 'shipwright', name: 'Shipwright’s Bond', tag: 'Free ship', when: 'turn', cost: 4,
    text: 'Play on one of your ports: a new ship is launched there, free.', effect: { ship: true } }),
  deed: card({ kind: 'deed', name: 'Harbour Deed', tag: 'Found a port', when: 'turn', cost: 5,
    text: 'Play on a tile where you have a ship: you found a port there, and can build ships in it.', effect: { port: true } }),
  sapphire: card({ kind: 'sapphire', name: 'Star Sapphire', tag: 'Gain 3 coins', when: 'turn', cost: 5,
    text: 'A stone as blue as the evening star, and every jeweller wants it. Gain three coins.', effect: { coins: 3 } }),
  ward: card({ kind: 'ward', name: 'Sea Witch’s Ward', tag: 'Battle: 2 shields', when: 'battle', cost: 4,
    text: 'Play when a battle starts. The first two hits against you are blocked.', edge: { shields: 2 } }),
  gunners: card({ kind: 'gunners', name: 'Hired Gunners', tag: 'Battle: 2 extra dice', when: 'battle', cost: 4,
    text: 'Play when a battle starts. You roll two extra dice in the first throw.', edge: { extraDice: 2 } }),
  pact: card({ kind: 'pact', name: 'Kraken Pact', tag: 'Battle: hit on 6', when: 'battle', cost: 6,
    text: 'Play when a battle starts. All battle long, your dice hit on 6 or more.', edge: { sharpen: 2 } }),

  cursed: card({ kind: 'cursed', name: 'Cursed Doubloon', tag: 'Does nothing', when: 'dead', cost: 0,
    text: 'Cold as the grave. Nobody will take it, and it cannot be played. It only takes up room in your hand.' }),
};

export interface Card {
  readonly id: number;
  readonly kind: CardKind;
}

export const FACTION_CARD: Record<FactionId, CardKind> = { lantern: 'wisp', tithe: 'ledger' };

/** The ten cards each player starts with. */
export const starterKinds = (faction: FactionId): CardKind[] => [
  FACTION_CARD[faction],
  ...Array<CardKind>(7).fill('charter'),
  'conduct',
  'marque',
];

const MARKET_COPIES = 2;
export const MARKET_KINDS = (Object.keys(CARDS) as CardKind[]).filter((k) => CARDS[k].cost > 0);

/** The market's cards, shuffled, with ids from `firstId`. */
export const marketDeck = (rng: Rng, firstId: number): Card[] =>
  rng.shuffle(MARKET_KINDS.flatMap((kind) => Array<CardKind>(MARKET_COPIES).fill(kind))).map((kind, i) => ({ id: firstId + i, kind }));
