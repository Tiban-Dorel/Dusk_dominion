import type { Game, PlayerId } from './game';
import { CENTER, hexKey } from './hex';

export type ObjectiveId = 'center';

export interface Objective {
  readonly id: ObjectiveId;
  readonly name: string;
  readonly text: string;
  /** Checked at the end of each of the player's turns, until they have scored it. */
  readonly isMet: (game: Game, player: PlayerId) => boolean;
}

export const OBJECTIVES: Record<ObjectiveId, Objective> = {
  center: {
    id: 'center',
    name: 'Heart of the Sea',
    text: 'Sail a ship to the centre of the map.',
    isMet: (game, player) =>
      game.ships.some((s) => s.owner === player && hexKey(s.hex) === hexKey(CENTER)),
  },
};
