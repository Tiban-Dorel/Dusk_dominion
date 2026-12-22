import type { Game } from '../engine/game';
import { SAVE_VERSION, decodeSave, encodeSave, type Save } from '../engine/save';

/**
 * The game in progress, kept in the browser’s local storage so that a closed tab, a reload or a crash does not lose
 * it. Storage can be missing, full or forbidden (private windows, strict settings): every call here survives that,
 * and the game simply goes unsaved.
 */

const KEY = 'dusk-dominion/save';

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** The saved game, or null if there is none this version can play. */
export function loadSave(): Save | null {
  try {
    return decodeSave(storage()?.getItem(KEY) ?? null);
  } catch {
    return null;
  }
}

/** Writes the game down. Returns false if the browser would not keep it. */
export function writeSave(game: Game, checkpoints: readonly Game[]): boolean {
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(KEY, encodeSave({ version: SAVE_VERSION, savedAt: Date.now(), game, checkpoints }));
    return true;
  } catch {
    // Most likely the quota: try again without the earlier turns before giving up.
    try {
      store.setItem(KEY, encodeSave({ version: SAVE_VERSION, savedAt: Date.now(), game, checkpoints: [] }));
      return true;
    } catch {
      return false;
    }
  }
}

export function clearSave(): void {
  try {
    storage()?.removeItem(KEY);
  } catch {
    // Nothing to do: there is no save to clear.
  }
}

/**
 * Drops the latest state and goes back to the last checkpoint, for a game that will not play on. Returns the save
 * as it now stands, or null (and no save at all) if there was nothing to go back to.
 */
export function rewindSave(): Save | null {
  const save = loadSave();
  const back = save?.checkpoints.at(-1);
  if (!save || !back) {
    clearSave();
    return null;
  }
  const checkpoints = save.checkpoints.slice(0, -1);
  writeSave(back, checkpoints);
  return { ...save, game: back, checkpoints };
}
