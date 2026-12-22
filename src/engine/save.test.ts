import { describe, expect, it } from 'vitest';
import { chooseAction } from './ai';
import { OLD_ONE_IDS } from './deep';
import { FACTION_IDS } from './factions';
import { applyAction, newGame, type Game } from './game';
import { CHECKPOINTS, SAVE_VERSION, decodeSave, encodeSave, isPlayable, nextCheckpoints } from './save';

const saveOf = (game: Game, checkpoints: readonly Game[] = []) => encodeSave({ version: SAVE_VERSION, savedAt: 1, game, checkpoints });

describe('saved games', () => {
  it('play on exactly as if they had never been saved', () => {
    for (const foe of OLD_ONE_IDS) {
      for (const [i, faction] of FACTION_IDS.entries()) {
        let game = newGame(100 + i, faction, foe);
        let reloaded = game;
        for (let step = 0; step < 6000 && !game.result; step++) {
          const action = chooseAction(game);
          game = applyAction(game, action);
          reloaded = applyAction(reloaded, action);
          // Every so often the game goes through a save and back, and must not drift from the one that did not.
          if (step % 7 === 0 && !reloaded.result) reloaded = decodeSave(saveOf(reloaded))!.game;
          expect(reloaded.turn).toBe(game.turn);
        }
        expect(JSON.stringify(reloaded)).toBe(JSON.stringify(game));
      }
    }
  });

  it('keep a modest size', () => {
    const game = newGame(7, 'lantern');
    const text = saveOf(game, Array.from({ length: CHECKPOINTS }, () => game));
    expect(text.length).toBeLessThan(1_000_000);
  });

  it('turn down anything that is not a save of this version', () => {
    const game = newGame(3, 'lantern');
    expect(decodeSave(null)).toBeNull();
    expect(decodeSave('')).toBeNull();
    expect(decodeSave('{not json')).toBeNull();
    expect(decodeSave('[]')).toBeNull();
    expect(decodeSave(JSON.stringify({ version: SAVE_VERSION + 1, savedAt: 1, game, checkpoints: [] }))).toBeNull();
    expect(decodeSave(JSON.stringify({ version: SAVE_VERSION, savedAt: 1, game: { ...game, players: [] }, checkpoints: [] }))).toBeNull();
    expect(decodeSave(JSON.stringify({ version: SAVE_VERSION, savedAt: 1, game: { ...game, deep: null }, checkpoints: [] }))).toBeNull();
    expect(decodeSave(saveOf(game))?.game.map.seed).toBe(3);
  });

  it('drop broken checkpoints but keep the game', () => {
    const game = newGame(4, 'lantern');
    const text = JSON.stringify({ version: SAVE_VERSION, savedAt: 1, game, checkpoints: [game, { junk: true }, 5] });
    expect(decodeSave(text)?.checkpoints).toHaveLength(1);
  });

  it('do not offer a finished game', () => {
    const game = newGame(5, 'lantern');
    expect(isPlayable({ ...game, result: { winner: null, by: 'awakened' } })).toBe(false);
  });

  it('take one checkpoint a turn, and only the last few', () => {
    let game = newGame(6, 'lantern');
    let checkpoints: readonly Game[] = [];
    for (let step = 0; step < 400 && !game.result; step++) {
      const action = chooseAction(game);
      if (action.type !== 'deep') checkpoints = nextCheckpoints(checkpoints, game);
      game = applyAction(game, action);
    }
    expect(checkpoints.length).toBe(CHECKPOINTS);
    const turns = checkpoints.map((c) => `${c.year}/${c.phase}/${c.turn}`);
    expect(new Set(turns).size).toBe(turns.length);
  });
});
