import { FACTIONS, type FactionId } from './factions';
import { HULLS, type HullId } from './hulls';
import type { TechId } from './tech';

/** Everything about a player that their faction sets and their technologies improve. */
export interface Stats {
  /** Action tokens at the start of each year. */
  readonly action: number;
  /** The most ships the player may have on one tile. */
  readonly fleet: number;
  /** Cards drawn at the start of each year. */
  readonly hand: number;
  /** Coins taken off the price of every new ship, which never falls below nothing. */
  readonly discount: number;
  /** Troops every ship carries beyond what its hull holds. */
  readonly holdBonus: number;
  /** How many captains the player may have alive at once. */
  readonly captains: number;
  /** Troops raised for each coin spent on them. */
  readonly recruit: number;
  /** How much lower than usual the player's dice need to roll at sea. */
  readonly seaSharpen: number;
  /** The same, for the player's troops ashore. */
  readonly landSharpen: number;
  /** Added to both the coin and the mana an island of the player's is worth. */
  readonly islandBonus: number;
  /** Tiles every move covers beyond what its hull reaches. */
  readonly reachBonus: number;
  /** Whether a garrison on or next to a port keeps it from being razed. */
  readonly citadels: boolean;
}

export const BASE_HAND = 5;
export const BASE_RECRUIT = 2;

export function statsOf(player: { readonly faction: FactionId; readonly techs: readonly TechId[] }): Stats {
  const has = (id: TechId) => player.techs.includes(id);
  const { tokens } = FACTIONS[player.faction];
  return {
    action: tokens.action + (has('winds') ? 1 : 0),
    fleet: tokens.fleet + (has('charts') ? 2 : 0),
    hand: BASE_HAND + (has('ledgers') ? 1 : 0),
    discount: has('shipyards') ? 2 : 0,
    holdBonus: has('marines') ? 2 : 0,
    captains: player.faction === 'leviathan' ? 2 : 1,
    recruit: has('marines') ? 3 : BASE_RECRUIT,
    seaSharpen: has('carronades') ? 2 : 0,
    landSharpen: has('citadels') ? 2 : 0,
    islandBonus: has('guild') ? 1 : 0,
    reachBonus: has('compass') ? 1 : 0,
    citadels: has('citadels'),
  };
}

/** What a ship of `hull` costs a player with these stats. */
export const shipCost = (stats: Stats, hull: HullId): number => Math.max(0, HULLS[hull].cost - stats.discount);

/** Troops a ship of `hull` carries for a player with these stats. */
export const holdOf = (stats: Stats, hull: HullId): number => HULLS[hull].hold + stats.holdBonus;

/** Tiles one move takes a ship of `hull`, for a player with these stats. */
export const reachOf = (stats: Stats, hull: HullId): number => HULLS[hull].reach + stats.reachBonus;

/** Whether a player knows how to build `hull`. */
export const knowsHull = (player: { readonly techs: readonly TechId[] }, hull: HullId): boolean => {
  const needs = HULLS[hull].needs;
  return needs === null || player.techs.includes(needs);
};
