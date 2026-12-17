import type { Edge } from './battle';
import type { FactionId } from './factions';
import type { Rng } from './rng';

/**
 * Every card in the game. Each player starts with the same plain deck plus one card of their faction, and buys
 * better cards from the market at the end of each year, as in Dominion or Ascension. Many market cards lean towards a
 * faction's way of playing, but anyone may buy any of them.
 */
export type CardKind =
  // Starting deck
  | 'charter' | 'conduct' | 'marque'
  // One per faction
  | 'wisp' | 'ledger' | 'logbook' | 'rivets'
  // The market
  | 'seal' | 'sapphire' | 'levy' | 'parley' | 'chart' | 'orders' | 'blackmail' | 'deed' | 'shipwright'
  | 'ward' | 'gunners' | 'pact'
  | 'interest' | 'grapnel' | 'collectors'
  | 'gate' | 'passage' | 'lamplighters'
  | 'tide' | 'index' | 'burn'
  | 'sheathing' | 'broadside' | 'boarding'
  // Rare: only a few are shuffled into each market
  | 'astrolabe' | 'atlas' | 'annals' | 'codex' | 'schematics' | 'pearl'
  // Only from an event
  | 'cursed';

/** What a card does when played on your turn. Everything listed happens, in this order. */
export interface TurnEffect {
  /** Burns a card (removes it from the game): from the hand, or from the hand or discard pile. Optional. */
  readonly burn?: 'hand' | 'any';
  /** Takes a card from the discard pile into the hand. */
  readonly recall?: boolean;
  readonly coins?: number;
  /** One more coin for each island the player holds. */
  readonly coinsPerIsland?: number;
  /** One more coin for every this many coins the player already has. */
  readonly interest?: number;
  /** Action tokens for the rest of the year. */
  readonly tokens?: number;
  /** Lore, spent on technologies. */
  readonly lore?: number;
  /** Coins taken from the richest rival, as many as they have. */
  readonly steal?: number;
  /** Coins taken from each rival with a ship on or next to a tile where the player has one. */
  readonly raid?: number;
  /** The discard pile is shuffled into the draw pile before drawing. */
  readonly tide?: boolean;
  readonly draw?: number;
  /** Founds a port on the tile the card is played on, which must hold one of your ships and no port. */
  readonly port?: boolean;
  /** Troops aboard a ship on the tile the card is played on. */
  readonly troops?: number;
  /** Troops aboard a ship in one of the player's ports, wherever there is room. */
  readonly troopsInPort?: number;
  /** Plates a ship on the tile the card is played on. */
  readonly plate?: boolean;
  /**
   * One ship sails, free: through the wisp gate to a port of the player or next to one, or up to two tiles.
   */
  readonly sail?: 'gate' | 'passage';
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
  /** The faction whose way of playing it suits. Only a matter of style: anyone can buy it. */
  readonly affinity?: FactionId;
  /** Only a few rare cards are shuffled into each market, one copy each. */
  readonly rare?: boolean;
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

  wisp: card({ kind: 'wisp', name: 'Bottled Wisp', tag: 'Gain an action', when: 'turn', cost: 0, affinity: 'lantern',
    text: 'The wisp in the jar knows a shortcut. Gain an action token for this year.', effect: { tokens: 1 } }),
  ledger: card({ kind: 'ledger', name: 'Tithe Ledger', tag: 'Collect a debt', when: 'turn', cost: 0, affinity: 'tithe',
    text: 'Three hundred years of interest. Gain a coin, and take a coin from your richest rival.', effect: { coins: 1, steal: 1 } }),
  logbook: card({ kind: 'logbook', name: 'Salvaged Logbook', tag: 'Burn, then draw', when: 'turn', cost: 0, affinity: 'archive',
    text: 'Read it, file it, burn what is not worth keeping. You may burn a card from your hand, taking it out of the game. Then draw a card.',
    effect: { burn: 'hand', draw: 1 } }),
  rivets: card({ kind: 'rivets', name: 'Rivet Gang', tag: 'Coin and a troop', when: 'turn', cost: 0, affinity: 'leviathan',
    text: 'Dockhands who would rather fight than hammer. Gain a coin, and put a troop aboard a ship of yours in port.',
    effect: { coins: 1, troopsInPort: 1 } }),

  parley: card({ kind: 'parley', name: 'Moonlit Parley', tag: 'Coin and card', when: 'turn', cost: 2, affinity: 'archive',
    text: 'A quiet word between captains. Gain a coin and draw a card.', effect: { coins: 1, draw: 1 } }),
  seal: card({ kind: 'seal', name: 'Guild Seal', tag: 'Gain 2 coins', when: 'turn', cost: 3,
    text: 'The merchant guilds pay for protection. Gain two coins.', effect: { coins: 2 } }),
  chart: card({ kind: 'chart', name: 'Smuggler’s Chart', tag: 'Draw 2 cards', when: 'turn', cost: 3, affinity: 'lantern',
    text: 'Secret coves and the friends who keep them. Draw two cards.', effect: { draw: 2 } }),
  levy: card({ kind: 'levy', name: 'Island Levy', tag: 'Coins per island', when: 'turn', cost: 4, affinity: 'tithe',
    text: 'The islanders pay what they owe. Gain a coin, and one more for each island you hold.', effect: { coins: 1, coinsPerIsland: 1 } }),
  orders: card({ kind: 'orders', name: 'Admiralty Orders', tag: 'Action and card', when: 'turn', cost: 4, affinity: 'lantern',
    text: 'Sealed orders, to be opened at sea. Gain an action token for this year, and draw a card.', effect: { tokens: 1, draw: 1 } }),
  blackmail: card({ kind: 'blackmail', name: 'Ransom Letter', tag: 'Steal 2 coins', when: 'turn', cost: 4, affinity: 'tithe',
    text: 'Someone your richest rival cares about is your guest. Take two coins from them.', effect: { steal: 2 } }),
  shipwright: card({ kind: 'shipwright', name: 'Shipwright’s Bond', tag: 'Free ship', when: 'turn', cost: 4, affinity: 'leviathan',
    text: 'Play on one of your ports: a new ship is launched there, free.', effect: { ship: true } }),
  deed: card({ kind: 'deed', name: 'Harbour Deed', tag: 'Found a port', when: 'turn', cost: 5,
    text: 'Play on a tile where you have a ship: you found a port there, and can build ships in it.', effect: { port: true } }),
  sapphire: card({ kind: 'sapphire', name: 'Star Sapphire', tag: 'Gain 3 coins', when: 'turn', cost: 5,
    text: 'A stone as blue as the evening star, and every jeweller wants it. Gain three coins.', effect: { coins: 3 } }),
  ward: card({ kind: 'ward', name: 'Sea Witch’s Ward', tag: 'Battle: 2 shields', when: 'battle', cost: 4,
    text: 'Play when a battle starts. The first two hits against you are blocked.', edge: { shields: 2 } }),
  gunners: card({ kind: 'gunners', name: 'Hired Gunners', tag: 'Battle: 2 extra dice', when: 'battle', cost: 4, affinity: 'leviathan',
    text: 'Play when a battle starts. You roll two extra dice in the first throw.', edge: { extraDice: 2 } }),
  pact: card({ kind: 'pact', name: 'Kraken Pact', tag: 'Battle: hit on 6', when: 'battle', cost: 6,
    text: 'Play when a battle starts. All battle long, your dice hit on 6 or more.', edge: { sharpen: 2 } }),

  interest: card({ kind: 'interest', name: 'Compound Interest', tag: 'Coins grow', when: 'turn', cost: 4, affinity: 'tithe',
    text: 'Money makes money. Gain a coin, and one more for every three coins you already have.', effect: { coins: 1, interest: 3 } }),
  grapnel: card({ kind: 'grapnel', name: 'Grapnel Raid', tag: 'Rob your neighbours', when: 'turn', cost: 3, affinity: 'tithe',
    text: 'Hooks over the rail, and a quick look in the hold. Take a coin from each rival with a ship on or next to a tile where you have one.',
    effect: { raid: 1 } }),
  collectors: card({ kind: 'collectors', name: 'Debt Collectors', tag: 'Battle: hits pay', when: 'battle', cost: 4, affinity: 'tithe',
    text: 'Play when a battle starts. You roll one extra die in the first throw, and each hit you land takes a coin from its victim.',
    edge: { extraDice: 1, plunder: 1 } }),

  gate: card({ kind: 'gate', name: 'Wisp Gate', tag: 'Ship to a port', when: 'turn', cost: 4, affinity: 'lantern',
    text: 'The wisps open a door in the fog. One of your ships, anywhere, appears in one of your ports or next to it. Free.',
    effect: { sail: 'gate' } }),
  passage: card({ kind: 'passage', name: 'Night Passage', tag: 'Sail 2, free', when: 'turn', cost: 3, affinity: 'lantern',
    text: 'No moon, no lights, no witnesses. One of your ships sails up to two tiles, free.', effect: { sail: 'passage' } }),
  lamplighters: card({ kind: 'lamplighters', name: 'Lamplighters', tag: 'Gain 2 actions', when: 'turn', cost: 5, affinity: 'lantern',
    text: 'Every lamp in the fleet is lit, and every crew awake. Gain two action tokens for this year.', effect: { tokens: 2 } }),

  tide: card({ kind: 'tide', name: 'Tide Memory', tag: 'Reshuffle, draw 2', when: 'turn', cost: 4, affinity: 'archive',
    text: 'The sea gives back what it takes. Shuffle your discard pile into your deck, then draw two cards.', effect: { tide: true, draw: 2 } }),
  index: card({ kind: 'index', name: 'Sunken Index', tag: 'Take back a card', when: 'turn', cost: 3, affinity: 'archive',
    text: 'Everything is catalogued, even the things you threw away. Take a card from your discard pile into your hand.',
    effect: { recall: true } }),
  burn: card({ kind: 'burn', name: 'Burn the Logbook', tag: 'Burn, then draw', when: 'turn', cost: 3, affinity: 'archive',
    text: 'Some pages are better forgotten. You may burn a card from your hand or your discard pile, taking it out of the game. Then draw a card.',
    effect: { burn: 'any', draw: 1 } }),

  sheathing: card({ kind: 'sheathing', name: 'Copper Sheathing', tag: 'Plate a ship', when: 'turn', cost: 4, affinity: 'leviathan',
    text: 'Play on a tile with a ship of yours: it is plated, and shrugs off the first hit against it in every battle.',
    effect: { plate: true } }),
  broadside: card({ kind: 'broadside', name: 'Broadside', tag: 'Battle: die per ship', when: 'battle', cost: 5, affinity: 'leviathan',
    text: 'Play when a battle starts. In the first throw you roll one extra die for each of your ships in the fight.',
    edge: { perShip: 1 } }),
  boarding: card({ kind: 'boarding', name: 'Boarding Party', tag: '2 troops aboard', when: 'turn', cost: 3, affinity: 'leviathan',
    text: 'Play on a tile with a ship of yours: two troops come aboard, if it has room.', effect: { troops: 2 } }),

  astrolabe: card({ kind: 'astrolabe', name: 'Brass Astrolabe', tag: 'Gain 2 lore', when: 'turn', cost: 6, rare: true,
    text: 'It measures the stars, and then it starts measuring other things. Gain two lore.', effect: { lore: 2 } }),
  atlas: card({ kind: 'atlas', name: 'Star Atlas', tag: '2 lore, an action', when: 'turn', cost: 7, rare: true, affinity: 'lantern',
    text: 'Every star the wisps have ever followed. Gain two lore and an action token.', effect: { lore: 2, tokens: 1 } }),
  annals: card({ kind: 'annals', name: 'Ledger of Ages', tag: '2 lore, a coin', when: 'turn', cost: 7, rare: true, affinity: 'tithe',
    text: 'Every debt since the empire drowned, and what it taught. Gain two lore and a coin.', effect: { lore: 2, coins: 1 } }),
  codex: card({ kind: 'codex', name: 'Drowned Codex', tag: '2 lore, burn', when: 'turn', cost: 7, rare: true, affinity: 'archive',
    text: 'The book the librarians went down for. Gain two lore, and you may burn a card from your hand.', effect: { burn: 'hand', lore: 2 } }),
  schematics: card({ kind: 'schematics', name: 'Leviathan Schematics', tag: '2 lore, a troop', when: 'turn', cost: 7, rare: true, affinity: 'leviathan',
    text: 'How to build a hull around a heart. Gain two lore, and put a troop aboard a ship of yours in port.', effect: { lore: 2, troopsInPort: 1 } }),
  pearl: card({ kind: 'pearl', name: 'Oracle’s Pearl', tag: 'Gain 3 lore', when: 'turn', cost: 8, rare: true,
    text: 'Look into it and the sea looks back, and tells you things. Gain three lore.', effect: { lore: 3 } }),

  cursed: card({ kind: 'cursed', name: 'Cursed Doubloon', tag: 'Does nothing', when: 'dead', cost: 0,
    text: 'Cold as the grave. Nobody will take it, and it cannot be played. It only takes up room in your hand, unless you burn it.' }),
};

export interface Card {
  readonly id: number;
  readonly kind: CardKind;
}

export const FACTION_CARD: Record<FactionId, CardKind> = { lantern: 'wisp', tithe: 'ledger', archive: 'logbook', leviathan: 'rivets' };

/** The ten cards each player starts with. */
export const starterKinds = (faction: FactionId): CardKind[] => [
  FACTION_CARD[faction],
  ...Array<CardKind>(7).fill('charter'),
  'conduct',
  'marque',
];

const MARKET_COPIES = 1;
/** Rare cards shuffled into each market, one of each kind drawn. */
export const RARE_COUNT = 5;
/** The cards sold in every market, one copy each. */
export const MARKET_KINDS = (Object.keys(CARDS) as CardKind[]).filter((k) => CARDS[k].cost > 0 && !CARDS[k].rare);
export const RARE_KINDS = (Object.keys(CARDS) as CardKind[]).filter((k) => CARDS[k].rare);

/** The market's cards, shuffled, with ids from `firstId`: every common one, and a few rare ones. */
export function marketDeck(rng: Rng, firstId: number): Card[] {
  const rares = rng.shuffle(RARE_KINDS).slice(0, RARE_COUNT);
  const kinds = [...MARKET_KINDS.flatMap((kind) => Array<CardKind>(MARKET_COPIES).fill(kind)), ...rares];
  return rng.shuffle(kinds).map((kind, i) => ({ id: firstId + i, kind }));
}
