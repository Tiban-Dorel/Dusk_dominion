/**
 * The technology tree: three branches of three tiers, and a Yard of two that opens new hulls. Each tier needs the one before it in the same branch, and costs
 * lore, which forbidden books, pearls and pacts give. A tech is studied at sea on the player's own turn, as a free
 * action, whenever they have the lore; it works at once and lasts for the rest of the game.
 */

export type Branch = 'helm' | 'hull' | 'hold' | 'yard';

export type TechId =
  | 'winds' | 'charts' | 'compass'
  | 'marines' | 'carronades' | 'citadels'
  | 'ledgers' | 'shipyards' | 'guild'
  | 'keels' | 'lines';

export interface Tech {
  readonly id: TechId;
  readonly name: string;
  readonly branch: Branch;
  /** 1 to 3. */
  readonly tier: number;
  readonly cost: number;
  readonly text: string;
  /** The tech this one needs, if any. */
  readonly needs: TechId | null;
}

export const BRANCHES: Record<Branch, { readonly name: string; readonly text: string }> = {
  helm: { name: 'Helm', text: 'Speed and reach' },
  hull: { name: 'Hull', text: 'War and troops' },
  hold: { name: 'Hold', text: 'Trade and cards' },
  yard: { name: 'Yard', text: 'New hulls' },
};

/** Lore for a tech of each tier. */
export const TIER_COST = [0, 2, 4, 6] as const;

const tech = (id: TechId, name: string, branch: Branch, tier: number, needs: TechId | null, text: string): Tech => ({
  id, name, branch, tier, needs, text, cost: TIER_COST[tier]!,
});

export const TECHS: Record<TechId, Tech> = {
  winds: tech('winds', 'Trade Winds', 'helm', 1, null, 'One more action token every year.'),
  charts: tech('charts', 'Deep Charts', 'helm', 2, 'winds', 'Two more ships fit on one tile.'),
  compass: tech('compass', 'Wisp Compass', 'helm', 3, 'charts', 'Every move your ships make may go one tile further.'),
  marines: tech('marines', 'Marines', 'hull', 1, null, 'Each ship carries two more troops, and a coin raises three troops instead of two.'),
  carronades: tech('carronades', 'Carronades', 'hull', 2, 'marines', 'At sea, your dice hit two lower.'),
  citadels: tech('citadels', 'Citadels', 'hull', 3, 'carronades', 'Your troops hit two lower, and no port of yours can be razed while a garrison of yours is on or next to it.'),
  ledgers: tech('ledgers', 'Ledgers', 'hold', 1, null, 'Draw one more card every year.'),
  shipyards: tech('shipyards', 'Shipyards', 'hold', 2, 'ledgers', 'Every ship costs two coins fewer to build.'),
  guild: tech('guild', 'Guild Charter', 'hold', 3, 'shipyards', 'Every island you hold is worth one more coin and one more mana.'),
  keels: tech('keels', 'Frigate Keels', 'yard', 1, null, 'You can build frigates: four coins, two dice, two hits to sink, and mended every year.'),
  lines: tech('lines', 'Clipper Lines', 'yard', 2, 'keels', 'You can build clippers: three coins, two tiles a move, three troops aboard.'),
};

export const TECH_IDS = Object.keys(TECHS) as TechId[];
