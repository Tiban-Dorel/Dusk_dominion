import type { Edge } from './battle';
import type { OldOneId } from './deep';
import type { FactionId } from './factions';
import type { Rng } from './rng';

/**
 * Every card in the game. Each player starts with the same plain deck plus one card of their faction, and buys
 * better cards from the market at the end of each year, as in Dominion or Ascension. Many market cards lean towards a
 * faction's way of playing, but anyone may buy any of them.
 *
 * The market is the sea's black market: cursed gold, ghost crews, reef bargains and drowned books. The strongest
 * cards are pacts with the Deep, which raise doom, or cursed treasure, which leaves a Cursed Doubloon in the deck.
 */
export type CardKind =
  // Starting deck
  | 'charter' | 'candle' | 'conduct' | 'marque' | 'breeze' | 'current'
  // One per faction
  | 'wisp' | 'ledger' | 'logbook' | 'rivets'
  // The market
  | 'seal' | 'sapphire' | 'levy' | 'parley' | 'chart' | 'orders' | 'blackmail' | 'deed' | 'shipwright'
  | 'ward' | 'gunners' | 'pact'
  | 'interest' | 'grapnel' | 'collectors'
  | 'gate' | 'passage' | 'lamplighters'
  | 'tide' | 'index' | 'burn'
  | 'sheathing' | 'broadside' | 'boarding'
  | 'harpoon' | 'elder' | 'bargain' | 'hymnal' | 'tear' | 'crew' | 'offering' | 'souls'
  // Rare: only a few are shuffled into each market
  | 'astrolabe' | 'atlas' | 'annals' | 'codex' | 'schematics' | 'pearl' | 'sunstone' | 'trident'
  // Allies: stronger when another card of the same faction was played first this year
  | 'lamplit' | 'collector' | 'marginalia' | 'bosun' | 'axes'
  // Stuns: a horror or an enemy that loses its turn, or its first throw
  | 'bell' | 'chainshot' | 'grapeshot'
  // Moored: they stay in play once played, and keep working
  | 'cat' | 'figurehead' | 'counting' | 'shelf' | 'drums' | 'beacon'
  // Only sold against one Great Old One
  | 'breakwater'
  // Only from an event, or as the price of cursed treasure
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
  /** Mana, kept until it is spent in the market on cards and technologies. */
  readonly mana?: number;
  /** A bounty: coins for each horror on or next to a tile where the player has a ship, counting at most two. */
  readonly bounty?: number;
  /** Coins for each of the Old One's servants (Choir ship, ghost ship or Tidecaller) on or next to a tile where the player has a ship. */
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
   * One ship sails, free: through the wisp gate to a port of the player or next to one, up to two tiles ('passage'),
   * or one tile ('breeze').
   */
  readonly sail?: 'gate' | 'passage' | 'breeze';
  /** Launches a ship, free, in the port the card is played on. */
  readonly ship?: boolean;
  /**
   * Hits on the Deep at the tile the card is played on, which must be on or next to one of your ships: the weakest
   * horrors there first, then the Drowned. Sunk horrors pay their bounty.
   */
  readonly smite?: number;
  /** Burns a Choir shrine on or next to one of your ships, even one the Drowned guard. Doom falls by one. */
  readonly scour?: boolean;
  /** Doom rises (or, below zero, falls) by this much, at once. */
  readonly doom?: number;
  /** Cursed Doubloons put into the discard pile: the price of cursed treasure. */
  readonly curse?: number;
  /** Walls off an island the player holds: it stops foundering, and Tidecallers can never call the tide there. */
  readonly wall?: boolean;
  /**
   * Stuns every horror on the tile the card is played on, which must be on or next to one of your ships: until the year
   * ends they do not move, and in their next battle they roll no dice in the first throw. The Sleeper never flinches.
   */
  readonly stun?: boolean;
}

/** What an ally bonus may add: only things that need no tile of their own. */
export type AllyEffect = Pick<TurnEffect, 'coins' | 'mana' | 'tokens' | 'draw' | 'troopsInPort'>;

/**
 * What a moored card keeps doing, for as long as it stays in play. A player keeps at most `MOORINGS` of them; mooring
 * another sends the oldest to the discard pile.
 */
export interface Ongoing {
  /** Action tokens at the start of each year. */
  readonly action?: number;
  /** Cards drawn at the start of each year. */
  readonly hand?: number;
  /** Coins and mana gained at the start of each year. */
  readonly yearCoins?: number;
  readonly yearMana?: number;
  /** Hits blocked in every battle the player fights. */
  readonly shields?: number;
  /** How much lower the player's troops ashore need to roll. */
  readonly landSharpen?: number;
}

export const MOORINGS = 2;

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
  /** Only sold in games against this Great Old One. */
  readonly foe?: OldOneId;
  readonly effect?: TurnEffect;
  readonly edge?: Partial<Edge>;
  /**
   * Ally bonus, as in Star Realms: added when the player has already played another card of the same faction this
   * year, on a turn card to its effect and on a battle card to its edge.
   */
  readonly ally?: AllyEffect;
  readonly allyEdge?: Partial<Edge>;
  /** Moored, as an Ascension construct: once played the card stays in play, and does this for as long as it does. */
  readonly keep?: Ongoing;
}

const card = (info: CardInfo) => info;

export const CARDS: Record<CardKind, CardInfo> = {
  charter: card({ kind: 'charter', name: 'Trade Charter', tag: 'Gain a coin', when: 'turn', cost: 0,
    text: 'A harbour master signs your papers. Gain one coin.', effect: { coins: 1 } }),
  candle: card({ kind: 'candle', name: 'Sea Candle', tag: 'Mana, a card', when: 'turn', cost: 0,
    text: 'A stub of grey wax that burns green, and something below the waves drinks the light. Gain a mana, and draw a card.',
    effect: { mana: 1, draw: 1 } }),
  conduct: card({ kind: 'conduct', name: 'Safe Conduct', tag: 'Battle: shield', when: 'battle', cost: 0,
    text: 'Play when a battle starts. The first hit against you is blocked.', edge: { shields: 1 } }),
  marque: card({ kind: 'marque', name: 'Letter of Marque', tag: 'Battle: extra die', when: 'battle', cost: 0,
    text: 'Play when a battle starts. You roll one extra die in the first throw.', edge: { extraDice: 1 } }),
  breeze: card({ kind: 'breeze', name: 'Fair Wind', tag: 'Sail 1, free', when: 'turn', cost: 0,
    text: 'The wind comes round behind you, just this once. One of your ships sails one tile, free: no action token.',
    effect: { sail: 'breeze' } }),
  current: card({ kind: 'current', name: 'Ghost Current', tag: 'Sail 2, free', when: 'turn', cost: 0,
    text: 'A cold current that runs against the wind, and pulls. One of your ships sails up to two tiles, free: no action token.',
    effect: { sail: 'passage' } }),

  wisp: card({ kind: 'wisp', name: 'Bottled Wisp', tag: 'Gain an action', when: 'turn', cost: 0, affinity: 'lantern',
    text: 'The wisp in the jar knows a shortcut. Gain an action token for this year.', effect: { tokens: 1 } }),
  ledger: card({ kind: 'ledger', name: 'Tithe Ledger', tag: 'Collect a debt', when: 'turn', cost: 0, affinity: 'tithe',
    text: 'Three hundred years of interest, and the Deep owes most of it. Gain a coin, and one more for each horror on or next to your ships (two at most).', effect: { coins: 1, bounty: 1 } }),
  logbook: card({ kind: 'logbook', name: 'Salvaged Logbook', tag: 'Burn, then draw', when: 'turn', cost: 0, affinity: 'archive',
    text: 'Read it, file it, burn what is not worth keeping. You may burn a card from your hand, taking it out of the game. Then draw a card.',
    effect: { burn: 'hand', draw: 1 } }),
  rivets: card({ kind: 'rivets', name: 'Rivet Gang', tag: 'Coin and a troop', when: 'turn', cost: 0, affinity: 'leviathan',
    text: 'Dockhands who would rather fight than hammer. Gain a coin, and put a troop aboard a ship of yours in port.',
    effect: { coins: 1, troopsInPort: 1 } }),

  // Coin: reef gold and buried treasure. The best of it is cursed.
  offering: card({ kind: 'offering', name: 'Shell Offering', tag: 'Gain 2 mana', when: 'turn', cost: 2,
    text: 'Pearls and pink shells left on the tideline at dusk. By morning they are gone, and something is grateful. Gain two mana.',
    effect: { mana: 2 } }),
  souls: card({ kind: 'souls', name: 'Jar of Souls', tag: '3 mana, a card', when: 'turn', cost: 4, affinity: 'archive',
    text: 'Drowned sailors, bottled and labelled by the librarians. Uncork one and it whispers what it knew. Gain three mana, and draw a card.',
    effect: { mana: 3, draw: 1 } }),
  tear: card({ kind: 'tear', name: 'Mermaid’s Tear', tag: 'Coin, mana, card', when: 'turn', cost: 2,
    text: 'Caught in a glass vial before it touched the deck. It tastes of salt and of things she should not know. Gain a coin and a mana, and draw a card.',
    effect: { coins: 1, mana: 1, draw: 1 } }),
  seal: card({ kind: 'seal', name: 'Reef Gold', tag: '4 coins, a curse', when: 'turn', cost: 3,
    text: 'Pale, strange gold from the reef, worked by no hand you know. It spends well, but something always comes back with the change. Gain four coins, and put a Cursed Doubloon in your discard pile.',
    effect: { coins: 4, curse: 1 } }),
  parley: card({ kind: 'parley', name: 'Right of Parley', tag: 'Coin, 2 cards', when: 'turn', cost: 3, affinity: 'archive',
    text: 'Under the old code nobody may harm a captain who asks to parley, not even a Choir priest. Gain a coin and draw two cards.',
    effect: { coins: 1, draw: 2 } }),
  levy: card({ kind: 'levy', name: 'Fishing Rights', tag: 'Coins per island', when: 'turn', cost: 4, affinity: 'tithe',
    text: 'The shoals off the reef are always full, and nobody asks why. Gain two coins, and one more for each island you hold.',
    effect: { coins: 2, coinsPerIsland: 1 } }),
  interest: card({ kind: 'interest', name: 'Heart in a Chest', tag: 'Coins grow', when: 'turn', cost: 4, affinity: 'tithe',
    text: 'Cut out your heart and lock it in a chest, and your gold can never leave you. Gain a coin, and one more for every two coins you already have.',
    effect: { coins: 1, interest: 2 } }),
  sapphire: card({ kind: 'sapphire', name: 'Cursed Gold', tag: '6 coins, a curse', when: 'turn', cost: 5,
    text: 'Eight hundred and eighty-two pieces, and every one of them must be given back. Gain six coins, and put a Cursed Doubloon in your discard pile.',
    effect: { coins: 6, curse: 1 } }),
  bargain: card({ kind: 'bargain', name: 'The Reef Bargain', tag: 'Pact: 6 coins, 2 actions', when: 'turn', cost: 4,
    text: 'An old captain rowed out to the reef one night and came back with gold, fish and a promise. Gain six coins and two action tokens. Doom rises by one.',
    effect: { coins: 6, tokens: 2, doom: 1 } }),
  blackmail: card({ kind: 'blackmail', name: 'The Black Spot', tag: '3 coins a horror', when: 'turn', cost: 4, affinity: 'tithe',
    text: 'Mark a monster, and the islands pay for its head. Gain three coins for each horror on or next to your ships (two at most).',
    effect: { bounty: 3 } }),
  grapnel: card({ kind: 'grapnel', name: 'Rob the Faithful', tag: '3 coins a servant', when: 'turn', cost: 3, affinity: 'tithe',
    text: 'Hooks over the rail, and a quick look in the hold: the Deep’s servants carry offerings. Gain three coins for each Choir ship, ghost ship or Tidecaller on or next to a tile where you have a ship.',
    effect: { raid: 3 } }),

  // Cards and actions: ghost crews and stolen charts.
  chart: card({ kind: 'chart', name: 'Compass of Desire', tag: 'Draw 3 cards', when: 'turn', cost: 3, affinity: 'lantern',
    text: 'Its needle does not point north. It points to what you want most. Draw three cards.', effect: { draw: 3 } }),
  orders: card({ kind: 'orders', name: 'Dead Man’s Watch', tag: 'Action, 2 cards', when: 'turn', cost: 4, affinity: 'lantern',
    text: 'A crew that never sleeps, because it no longer needs to. Gain an action token for this year, and draw two cards.',
    effect: { tokens: 1, draw: 2 } }),
  lamplighters: card({ kind: 'lamplighters', name: 'Corpse Lights', tag: '2 actions, a card', when: 'turn', cost: 5, affinity: 'lantern',
    text: 'Green lights burn at every masthead, and the dead crew climb to work. Gain two action tokens for this year, and draw a card.',
    effect: { tokens: 2, draw: 1 } }),
  hymnal: card({ kind: 'hymnal', name: 'Choir Hymnal', tag: 'Pact: 2 mana, 2 cards', when: 'turn', cost: 4, affinity: 'archive',
    text: 'Taken from a drowned priest. Read it aloud and you will understand the Choir, and the Choir will hear you. Gain two mana and draw two cards. Doom rises by one.',
    effect: { mana: 2, draw: 2, doom: 1 } }),
  tide: card({ kind: 'tide', name: 'Tide’s Return', tag: 'Reshuffle, draw 3', when: 'turn', cost: 4, affinity: 'archive',
    text: 'The sea gives back everything it takes, eventually, and a little changed. Shuffle your discard pile into your deck, then draw three cards.',
    effect: { tide: true, draw: 3 } }),
  index: card({ kind: 'index', name: 'Sunken Index', tag: 'Take back, a mana', when: 'turn', cost: 3, affinity: 'archive',
    text: 'Everything is catalogued, even the things you threw away. Take a card from your discard pile into your hand, and gain a mana.',
    effect: { recall: true, mana: 1 } }),
  burn: card({ kind: 'burn', name: 'Burn the Logbook', tag: 'Burn, draw 2', when: 'turn', cost: 3, affinity: 'archive',
    text: 'Some pages are better forgotten. You may burn a card from your hand or your discard pile, taking it out of the game. Then draw two cards.',
    effect: { burn: 'any', draw: 2 } }),

  // Ships and crews.
  gate: card({ kind: 'gate', name: 'Through the Locker', tag: 'Ship home, a card', when: 'turn', cost: 4, affinity: 'lantern',
    text: 'The ship goes down off one coast, and comes up dripping off another. One of your ships, anywhere, appears in one of your ports or next to it. Free. Draw a card.',
    effect: { draw: 1, sail: 'gate' } }),
  passage: card({ kind: 'passage', name: 'Moonlight Run', tag: 'Sail 2, a card', when: 'turn', cost: 3, affinity: 'lantern',
    text: 'Under the moon the crew are only bones, and bones need no rest. One of your ships sails up to two tiles, free. Draw a card.',
    effect: { draw: 1, sail: 'passage' } }),
  shipwright: card({ kind: 'shipwright', name: 'Raise the Wreck', tag: 'Free ship, a card', when: 'turn', cost: 4, affinity: 'leviathan',
    text: 'A drowned hull and a drowned crew, and they want one more voyage. Play on one of your ports: a ship is launched there, free. Draw a card.',
    effect: { draw: 1, ship: true } }),
  deed: card({ kind: 'deed', name: 'Smugglers’ Haven', tag: 'Found a port', when: 'turn', cost: 4,
    text: 'A cove, a cave and a lantern in the window. Play on a tile where you have a ship: you found a port there, and gain a coin.',
    effect: { coins: 1, port: true } }),
  boarding: card({ kind: 'boarding', name: 'Reef-Kin Boarders', tag: '3 troops aboard', when: 'turn', cost: 3, affinity: 'leviathan',
    text: 'Islanders with wide eyes and cold hands, who can hold their breath far too long. Play on a tile with a ship of yours: three troops come aboard, if it has room.',
    effect: { troops: 3 } }),
  sheathing: card({ kind: 'sheathing', name: 'Coral Hull', tag: 'Plate, a card', when: 'turn', cost: 3, affinity: 'leviathan',
    text: 'The reef grows over the hull overnight, harder than copper. Play on a tile with a ship of yours: it is plated, and shrugs off the first hit against it in every battle. Draw a card.',
    effect: { draw: 1, plate: true } }),

  // Against the Deep.
  harpoon: card({ kind: 'harpoon', name: 'Whaler’s Harpoon', tag: 'Strike: 2 hits', when: 'turn', cost: 4, affinity: 'leviathan',
    text: 'Barbed iron, blessed twice and dipped in silver. Play on a tile with horrors or the Drowned, on or next to one of your ships: they take two hits, the weakest first. Each horror sunk pays its bounty.',
    effect: { smite: 2 } }),
  elder: card({ kind: 'elder', name: 'Elder Sign', tag: 'Burn a shrine', when: 'turn', cost: 5,
    text: 'A star with a burning eye, older than the Choir and older than their god. Play on a Choir shrine on or next to one of your ships: it cracks and burns, even if the Drowned guard it. Doom falls by one.',
    effect: { scour: true } }),

  // Battle.
  ward: card({ kind: 'ward', name: 'Sea Witch’s Charm', tag: 'Battle: 3 shields', when: 'battle', cost: 4,
    text: 'A crab claw, a lock of hair and a coin from a dead man’s eye. Play when a battle starts. The first three hits against you are blocked.',
    edge: { shields: 3 } }),
  gunners: card({ kind: 'gunners', name: 'Drowned Gunners', tag: 'Battle: 3 extra dice', when: 'battle', cost: 4, affinity: 'leviathan',
    text: 'They died at their guns and never left them. Play when a battle starts. You roll three extra dice in the first throw.',
    edge: { extraDice: 3 } }),
  crew: card({ kind: 'crew', name: 'Crew of the Damned', tag: 'Battle: 2 shields, 2 dice', when: 'battle', cost: 5,
    text: 'In the moonlight they are bones, and bones do not bleed. Play when a battle starts. The first two hits against you are blocked, and you roll two extra dice in the first throw.',
    edge: { shields: 2, extraDice: 2 } }),
  broadside: card({ kind: 'broadside', name: 'Silver Shot', tag: 'Battle: dice per ship', when: 'battle', cost: 5, affinity: 'leviathan',
    text: 'Melted-down altar plate, rammed into every gun. Play when a battle starts. In the first throw you roll one extra die for each of your ships in the fight, and the first hit against you is blocked.',
    edge: { perShip: 1, shields: 1 } }),
  collectors: card({ kind: 'collectors', name: 'Wreckers’ Hooks', tag: 'Battle: hits pay 2', when: 'battle', cost: 4, affinity: 'tithe',
    text: 'Play when a battle starts. You roll two extra dice in the first throw, and each hit you land on a horror pays two coins: what is in its belly is yours.',
    edge: { extraDice: 2, plunder: 2 } }),
  pact: card({ kind: 'pact', name: 'Kraken Pact', tag: 'Battle: hit on 6, +1 die', when: 'battle', cost: 6,
    text: 'Something with too many arms fights on your side, for now. Play when a battle starts. All battle long, your dice hit on 6 or more, and you roll an extra die in the first throw.',
    edge: { sharpen: 2, extraDice: 1 } }),

  // Rare: forbidden books and relics, full of mana.
  astrolabe: card({ kind: 'astrolabe', name: 'Wrong Stars', tag: '2 mana, a card', when: 'turn', cost: 5, rare: true,
    text: 'It measures stars that are not in our sky, and they are getting closer. Gain two mana and draw a card.', effect: { mana: 2, draw: 1 } }),
  atlas: card({ kind: 'atlas', name: 'Sunken City Chart', tag: '2 mana, 2 actions', when: 'turn', cost: 6, rare: true, affinity: 'lantern',
    text: 'Streets under the sea, with angles that are wrong. Gain two mana and two action tokens.', effect: { mana: 2, tokens: 2 } }),
  annals: card({ kind: 'annals', name: 'The Marsh Ledger', tag: '2 mana, 3 coins', when: 'turn', cost: 6, rare: true, affinity: 'tithe',
    text: 'A refinery’s accounts: gold in, fish out, and a column headed only “Tithe”. Gain two mana and three coins.', effect: { mana: 2, coins: 3 } }),
  codex: card({ kind: 'codex', name: 'Drowned Codex', tag: '3 mana, burn', when: 'turn', cost: 6, rare: true, affinity: 'archive',
    text: 'The book the librarians went down for, and came back up for changed. Gain three mana, and you may burn a card from your hand.', effect: { burn: 'hand', mana: 3 } }),
  schematics: card({ kind: 'schematics', name: 'Hull Schematics', tag: '2 mana, 2 troops', when: 'turn', cost: 6, rare: true, affinity: 'leviathan',
    text: 'How to build a hull around a heart that still beats. Gain two mana, and put two troops aboard your ships in port.', effect: { mana: 2, troopsInPort: 2 } }),
  pearl: card({ kind: 'pearl', name: 'Oracle’s Pearl', tag: 'Pact: 5 mana', when: 'turn', cost: 6, rare: true,
    text: 'Look into it and the sea looks back, and tells you everything. Gain five mana. Doom rises by one.', effect: { mana: 5, doom: 1 } }),
  sunstone: card({ kind: 'sunstone', name: 'Sun Shard', tag: 'Doom falls 2', when: 'turn', cost: 8, rare: true,
    text: 'A sliver of the sun that fell, still warm. Hold it up and the Sleeper flinches in its dream. Doom falls by two.', effect: { doom: -2 } }),
  trident: card({ kind: 'trident', name: 'Sea King’s Trident', tag: 'Strike: 4 hits', when: 'turn', cost: 7, rare: true,
    text: 'The sea obeys whoever holds it, and the things in the sea remember. Play on a tile with horrors or the Drowned, on or next to one of your ships: they take four hits, the weakest first. Each horror sunk pays its bounty.',
    effect: { smite: 4 } }),

  // Allies: each pays more on the heels of another card of its faction.
  lamplit: card({ kind: 'lamplit', name: 'Lamplit Rigging', tag: 'Action; ally: a card', when: 'turn', cost: 3, affinity: 'lantern',
    text: 'Lanterns hung from every yard, so the crew can work all night. Gain an action token for this year. Ally: if you played another Lantern card this year, draw a card too.',
    effect: { tokens: 1 }, ally: { draw: 1 } }),
  collector: card({ kind: 'collector', name: 'The Debt Collector', tag: '2 coins; ally: 2 more', when: 'turn', cost: 3, affinity: 'tithe',
    text: 'He knocks once, and he never needs to knock twice. Gain two coins. Ally: if you played another Tithe card this year, gain two more.',
    effect: { coins: 2 }, ally: { coins: 2 } }),
  marginalia: card({ kind: 'marginalia', name: 'Marginalia', tag: 'Mana, card; ally: more', when: 'turn', cost: 3, affinity: 'archive',
    text: 'Notes in a dead librarian’s hand, in the margins of a book about the sea. Gain a mana and draw a card. Ally: if you played another Archive card this year, gain another mana and draw another card.',
    effect: { mana: 1, draw: 1 }, ally: { mana: 1, draw: 1 } }),
  bosun: card({ kind: 'bosun', name: 'Brass Bosun', tag: '2 troops; ally: 2 coins', when: 'turn', cost: 3, affinity: 'leviathan',
    text: 'A clockwork bosun with a whistle for a mouth, and nobody sleeps through it. Put two troops aboard your ships in port. Ally: if you played another Leviathan card this year, gain two coins as well.',
    effect: { troopsInPort: 2 }, ally: { coins: 2 } }),
  axes: card({ kind: 'axes', name: 'Boarding Axes', tag: 'Battle: 2 dice + ally', when: 'battle', cost: 4, affinity: 'leviathan',
    text: 'Short, heavy, and sharpened on the anvil. Play when a battle starts. You roll two extra dice in the first throw. Ally: if you played a Leviathan card this year, your dice also hit one lower all battle long.',
    edge: { extraDice: 2 }, allyEdge: { sharpen: 1 } }),

  // Stuns: the enemy loses its move, or its first throw.
  bell: card({ kind: 'bell', name: 'The Drowned Bell', tag: 'Stun horrors, a card', when: 'turn', cost: 4, affinity: 'archive',
    text: 'A church bell from a village the sea took. When it rings, the things below remember they were once afraid. Play on a tile on or next to your ships: every horror there is stunned. Until the year ends it does not move, and in its next battle it rolls no dice in the first throw. Draw a card.',
    effect: { stun: true, draw: 1 } }),
  chainshot: card({ kind: 'chainshot', name: 'Chain Shot', tag: 'Battle: stun 2, +1 die', when: 'battle', cost: 4,
    text: 'Two balls and a fathom of chain, to bring down masts and arms alike. Play when a battle starts. The two toughest enemies are stunned: they roll no dice in the first throw. You roll an extra die in the first throw.',
    edge: { stun: 2, extraDice: 1 } }),
  grapeshot: card({ kind: 'grapeshot', name: 'Grapeshot', tag: 'Battle: stun + ally', when: 'battle', cost: 3, affinity: 'tithe',
    text: 'Nails, buttons and bent coins, fired point-blank. Play when a battle starts. The toughest enemy is stunned and rolls no dice in the first throw, and each hit you land on a horror pays a coin. Ally: if you played a Tithe card this year, you roll two extra dice in the first throw.',
    edge: { stun: 1, plunder: 1 }, allyEdge: { extraDice: 2 } }),

  // Moored: they stay in play and keep working, two at a time.
  cat: card({ kind: 'cat', name: 'The Ship’s Cat', tag: 'Moored: +1 card a year', when: 'turn', cost: 5,
    text: 'Black, one-eyed and older than the ship. While she is aboard, the crew dreams well. Moored: this card stays in play. Every year, you draw one more card.',
    effect: {}, keep: { hand: 1 } }),
  figurehead: card({ kind: 'figurehead', name: 'Brass Figurehead', tag: 'Moored: shield in battle', when: 'turn', cost: 5, affinity: 'leviathan',
    text: 'A brass angel with her eyes shut, riveted to the bow. Moored: this card stays in play. In every battle you fight, the first hit against you is blocked.',
    effect: {}, keep: { shields: 1 } }),
  counting: card({ kind: 'counting', name: 'Counting House', tag: 'Moored: 2 coins a year', when: 'turn', cost: 5, affinity: 'tithe',
    text: 'A clerk on every quay, and a ledger for every keel. Gain a coin now. Moored: this card stays in play. At the start of every year, gain two coins.',
    effect: { coins: 1 }, keep: { yearCoins: 2 } }),
  shelf: card({ kind: 'shelf', name: 'The Whispering Shelf', tag: 'Moored: mana a year', when: 'turn', cost: 4, affinity: 'archive',
    text: 'The books on it talk among themselves at night, and you can learn a great deal by listening. Draw a card. Moored: this card stays in play. At the start of every year, gain a mana.',
    effect: { draw: 1 }, keep: { yearMana: 1 } }),
  drums: card({ kind: 'drums', name: 'Reef War Drums', tag: 'Moored: sharp troops', when: 'turn', cost: 4,
    text: 'Shark skin over a giant clam, beaten on the beach before every landing. Moored: this card stays in play. Your troops ashore hit one lower.',
    effect: {}, keep: { landSharpen: 1 } }),
  beacon: card({ kind: 'beacon', name: 'Lighthouse Keeper', tag: 'Moored: +1 action', when: 'turn', cost: 7, rare: true, affinity: 'lantern',
    text: 'She keeps the light burning on a rock nobody else can find, and every ship that sees it comes home. Moored: this card stays in play. Every year, you have one more action token.',
    effect: {}, keep: { action: 1 } }),

  breakwater: card({ kind: 'breakwater', name: 'Breakwater', tag: 'Save an island', when: 'turn', cost: 3, foe: 'atlantis',
    text: 'Stone, timber and every pair of hands on the island, working through the spring tide. Play on an island you hold: it stops foundering, and the Tidecallers can never call the tide there.',
    effect: { wall: true } }),

  cursed: card({ kind: 'cursed', name: 'Cursed Doubloon', tag: 'Does nothing', when: 'dead', cost: 0,
    text: 'Cold as the grave. Nobody will take it, and it cannot be played. It only takes up room in your hand, unless you burn it.' }),
};

export interface Card {
  readonly id: number;
  readonly kind: CardKind;
}

/**
 * Whether a card's ally bonus is on: another card of its faction was played this year, or is moored in play, as a
 * base counts for allies in Star Realms.
 */
export function allied(player: { readonly played: readonly Card[]; readonly fixtures?: readonly Card[] }, kind: CardKind): boolean {
  const { affinity } = CARDS[kind];
  return !!affinity && [...player.played, ...(player.fixtures ?? [])].some((c) => CARDS[c.kind].affinity === affinity);
}

/** A turn card's effect, with its ally bonus added when it is on. */
export function effectOf(player: { readonly played: readonly Card[]; readonly fixtures?: readonly Card[] }, kind: CardKind): TurnEffect {
  const { effect = {}, ally } = CARDS[kind];
  if (!ally || !allied(player, kind)) return effect;
  const sum = { ...effect } as Record<string, number | boolean | string | undefined>;
  for (const [key, n] of Object.entries(ally)) sum[key] = ((sum[key] as number | undefined) ?? 0) + (n ?? 0);
  return sum as TurnEffect;
}

export const FACTION_CARD: Record<FactionId, CardKind> = { lantern: 'wisp', tithe: 'ledger', archive: 'logbook', leviathan: 'rivets' };

/** The cards each player starts with. */
export const starterKinds = (faction: FactionId): CardKind[] => [
  FACTION_CARD[faction],
  ...Array<CardKind>(5).fill('charter'),
  'candle',
  'breeze',
  'breeze',
  'current',
  'conduct',
  'marque',
];

const MARKET_COPIES = 1;
/** Rare cards shuffled into each market, one of each kind drawn. */
export const RARE_COUNT = 5;
/** The cards sold in every market, one copy each; and those sold only against one Old One. */
export const MARKET_KINDS = (Object.keys(CARDS) as CardKind[]).filter((k) => CARDS[k].cost > 0 && !CARDS[k].rare && !CARDS[k].foe);
const FOE_KINDS = (Object.keys(CARDS) as CardKind[]).filter((k) => CARDS[k].foe);
export const RARE_KINDS = (Object.keys(CARDS) as CardKind[]).filter((k) => CARDS[k].rare);

/** The market's cards, shuffled, with ids from `firstId`: every common one, and a few rare ones. */
export function marketDeck(rng: Rng, firstId: number, foe: OldOneId = 'ommoth'): Card[] {
  const rares = rng.shuffle(RARE_KINDS).slice(0, RARE_COUNT);
  // Breakwaters come in pairs: one is never enough against the tide.
  const special = FOE_KINDS.filter((k) => CARDS[k].foe === foe).flatMap((k) => [k, k]);
  const kinds = [...MARKET_KINDS.flatMap((kind) => Array<CardKind>(MARKET_COPIES).fill(kind)), ...rares, ...special];
  return rng.shuffle(kinds).map((kind, i) => ({ id: firstId + i, kind }));
}
