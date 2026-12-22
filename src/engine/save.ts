import { DEEP } from './deep';
import { toAct, type Game } from './game';

/**
 * Saved games: a game in progress, written out as text and read back. The engine keeps `Game` as plain data, so a save
 * is that data as JSON, with a version and a few earlier states to fall back on if the latest one will not play.
 */

/**
 * Raised whenever the shape of `Game`, or the rules a saved game was played under, change in a way an older save
 * cannot survive. A save from another version is set aside, not loaded.
 */
export const SAVE_VERSION = 3;

/** How many earlier states a save keeps, so a game that breaks can go back a turn or two. */
export const CHECKPOINTS = 4;

export interface Save {
  readonly version: number;
  /** When it was written, in milliseconds since the epoch. */
  readonly savedAt: number;
  readonly game: Game;
  /** Earlier states of the same game, oldest first, each taken before one of the player’s turns. */
  readonly checkpoints: readonly Game[];
}

export function encodeSave(save: Save): string {
  return JSON.stringify(save);
}

/** The save in a text, or null if it is not one this version of the game can play. Never throws. */
export function decodeSave(text: string | null): Save | null {
  if (!text) return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data) || data.version !== SAVE_VERSION || typeof data.savedAt !== 'number') return null;
  if (!isPlayable(data.game)) return null;
  const checkpoints = Array.isArray(data.checkpoints) ? data.checkpoints.filter(isPlayable) : [];
  return { version: SAVE_VERSION, savedAt: data.savedAt, game: data.game, checkpoints };
}

/**
 * The checkpoints to keep once `before` has been played on: a new one is taken when the player starts a turn, so going
 * back undoes a whole turn rather than one ship’s move.
 */
export function nextCheckpoints(checkpoints: readonly Game[], before: Game): readonly Game[] {
  const last = checkpoints[checkpoints.length - 1];
  if (last && last.turn === before.turn && last.year === before.year && last.phase === before.phase) return checkpoints;
  return [...checkpoints, before].slice(-CHECKPOINTS);
}

/** True if a value looks enough like a game in progress for the engine to take it up. */
export function isPlayable(value: unknown): value is Game {
  if (!isRecord(value) || value.result !== null) return false;
  const { map, players, deep } = value;
  if (!isRecord(map) || typeof map.seed !== 'number' || !Array.isArray(map.tiles) || map.tiles.length === 0) return false;
  if (!Array.isArray(players) || players.length !== 1 || !isRecord(players[0])) return false;
  if (!isRecord(deep) || !Array.isArray(deep.queue)) return false;
  const lists = ['ports', 'ships', 'garrisons', 'claims', 'market', 'supply', 'shopping', 'revealed', 'hidden', 'broken'] as const;
  if (!lists.every((key) => Array.isArray(value[key]))) return false;
  if (typeof value.year !== 'number' || typeof value.turn !== 'number' || (value.phase !== 'sail' && value.phase !== 'market')) return false;
  try {
    const next = toAct(value as unknown as Game);
    return next === 0 || next === DEEP;
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
