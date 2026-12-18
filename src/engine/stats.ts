import { FACTIONS, type FactionId } from './factions';
import type { TechId } from './tech';

/** Everything about a player that their faction sets and their technologies improve. */
export interface Stats {
  /** Action tokens at the start of each year. */
  readonly action: number;
  /** The most ships the player may have on one tile. */
  readonly fleet: number;
  /** Cards drawn at the start of each year. */
  readonly hand: number;
  /** Coins a new ship costs. */
  readonly buildCost: number;
  /** Troops one ship can carry. */
  readonly hold: number;
  /** Troops raised for each coin spent on them. */
  readonly recruit: number;
  /** How much lower than usual the player's dice need to roll at sea. */
  readonly seaSharpen: number;
  /** The same, for the player's troops ashore. */
  readonly landSharpen: number;
  /** Added to both the coin and the mana an island of the player's is worth. */
  readonly islandBonus: number;
  /** How many tiles a plain move may cover. */
  readonly range: number;
  /** Whether a garrison on or next to a port keeps it from being razed. */
  readonly citadels: boolean;
}

export const BASE_HAND = 5;
export const BASE_BUILD_COST = 2;
export const BASE_HOLD = 2;
export const BASE_RECRUIT = 2;

export function statsOf(player: { readonly faction: FactionId; readonly techs: readonly TechId[] }): Stats {
  const has = (id: TechId) => player.techs.includes(id);
  const { tokens } = FACTIONS[player.faction];
  return {
    action: tokens.action + (has('winds') ? 1 : 0),
    fleet: tokens.fleet + (has('charts') ? 2 : 0),
    hand: BASE_HAND + (has('ledgers') ? 1 : 0),
    buildCost: has('shipyards') ? 0 : BASE_BUILD_COST,
    hold: BASE_HOLD + (has('marines') ? 2 : 0),
    recruit: has('marines') ? 3 : BASE_RECRUIT,
    seaSharpen: has('carronades') ? 2 : 0,
    landSharpen: has('citadels') ? 2 : 0,
    islandBonus: has('guild') ? 1 : 0,
    range: has('compass') ? 2 : 1,
    citadels: has('citadels'),
  };
}
