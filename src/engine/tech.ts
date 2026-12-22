import type { FactionId } from './factions';

/**
 * Technologies are cards bought in the market with mana, like any other card, except that a technology is never
 * shuffled into the deck: once bought it is known for the rest of the game, and works from then on. They are dealt
 * from the market's pile with the other cards, but only those the player could buy ever come face up.
 *
 * Each technology belongs to a faction, and comes in two levels. Anyone may buy a level I technology. A level II one
 * needs a footing in its faction first: one of that faction's technologies already known, or an island held that
 * carries one of the faction's relics. Each faction starts the game knowing its own level I technology, which the
 * others can still buy. Every technology costs the same, whatever its level.
 */

export type TechId =
  | 'winds' | 'compass' | 'lines' | 'signals' | 'witchlight'
  | 'tolls' | 'shipyards' | 'guild' | 'credit' | 'batteries'
  | 'ledgers' | 'charts' | 'scriptorium' | 'academy' | 'requiem'
  | 'marines' | 'carronades' | 'keels' | 'citadels' | 'mortars' | 'vanguard';

export interface Tech {
  readonly id: TechId;
  readonly name: string;
  readonly faction: FactionId;
  /** 1 or 2. */
  readonly level: 1 | 2;
  /** Mana, in the market. */
  readonly cost: number;
  readonly text: string;
}

/** Mana for a technology, of either level. */
export const TECH_COST = 5;

/** How much footing in a faction (its technologies known, its relics held) a technology of each level needs. */
export const FOOTING_NEEDED = [0, 0, 1] as const;

const tech = (id: TechId, name: string, faction: FactionId, level: 1 | 2, text: string): Tech => ({
  id, name, faction, level, text, cost: TECH_COST,
});

export const TECHS: Record<TechId, Tech> = {
  winds: tech('winds', 'Trade Winds', 'lantern', 1, 'One more action token every year.'),
  compass: tech('compass', 'Wisp Compass', 'lantern', 2, 'Every move your ships make may go one tile further.'),
  lines: tech('lines', 'Clipper Lines', 'lantern', 2, 'You can build clippers: three coins, two tiles a move, three troops aboard.'),
  signals: tech('signals', 'Convoy Signals', 'lantern', 2, 'One more ship fits on one tile.'),
  witchlight: tech('witchlight', 'Witchlight Gunnery', 'lantern', 2,
    'At sea, the hits of your ships and guns go straight through shields and plating.'),

  tolls: tech('tolls', 'Harbour Tolls', 'tithe', 1, 'Every island you hold is worth one more coin.'),
  shipyards: tech('shipyards', 'Shipyards', 'tithe', 2, 'Every ship costs two coins fewer to build.'),
  guild: tech('guild', 'Guild Charter', 'tithe', 2, 'Every island you hold is worth one more coin and one more mana.'),
  credit: tech('credit', 'Letters of Credit', 'tithe', 2,
    'Every time you build, the bankers pay the first coin: whatever you build costs one coin less.'),
  batteries: tech('batteries', 'Harbour Batteries', 'tithe', 2,
    'You can build guns in your ports, three coins a battery. They fight every battle there like a ship that cannot sail: two dice, three hits to silence, and mended every year.'),

  ledgers: tech('ledgers', 'Ledgers', 'archive', 1, 'Draw one more card every year.'),
  charts: tech('charts', 'Deep Charts', 'archive', 2, 'Two more ships fit on one tile.'),
  scriptorium: tech('scriptorium', 'Scriptorium', 'archive', 2, 'Every card in the market costs one mana less, but never less than one.'),
  academy: tech('academy', 'Officers’ Roll', 'archive', 2, 'You may have as many captains as ships fit on one tile.'),
  requiem: tech('requiem', 'Drowned Requiem', 'archive', 2, 'Each ship or troop of yours lost in battle gives you a mana.'),

  marines: tech('marines', 'Marines', 'leviathan', 1, 'Each ship carries two more troops, and a coin raises three troops instead of two.'),
  carronades: tech('carronades', 'Carronades', 'leviathan', 2, 'At sea, your dice hit two lower.'),
  keels: tech('keels', 'Frigate Keels', 'leviathan', 2, 'You can build frigates: four coins, two dice, two hits to sink, and mended every year.'),
  citadels: tech('citadels', 'Citadels', 'leviathan', 2, 'Your troops hit two lower, and no port of yours can be razed while a garrison of yours is on or next to it.'),
  mortars: tech('mortars', 'Bomb Ketches', 'leviathan', 2,
    'For an action token, bombard an island the Drowned hold: every ship of yours on or next to it fires its dice at them.'),
  vanguard: tech('vanguard', 'Storming Parties', 'leviathan', 2, 'In every battle ashore, one more troop joins your side.'),
};

/** Every technology, by faction and then by level. */
export const TECH_IDS = Object.keys(TECHS) as TechId[];

/** The level I technology each faction starts the game knowing. */
export const STARTING_TECH: Record<FactionId, TechId> = {
  lantern: 'winds',
  tithe: 'tolls',
  archive: 'ledgers',
  leviathan: 'marines',
};

export const LEVEL_NAMES = ['', 'I', 'II'] as const;
