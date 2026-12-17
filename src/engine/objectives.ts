import type { PlayerId, Ship } from './game';
import { CENTER, hexDistance, hexKey } from './hex';
import { ISLANDS, type GameMap } from './map';

export type ObjectiveId = 'center' | 'landless' | 'rim' | 'together' | 'armada';

/** What an objective needs to know: the board, not the whole game. */
export interface Board {
  readonly map: GameMap;
  readonly ships: readonly Ship[];
}

export interface Objective {
  readonly id: ObjectiveId;
  readonly name: string;
  readonly text: string;
  /** Checked at the end of each year, once it has been revealed. */
  readonly isMet: (board: Board, player: PlayerId) => boolean;
}

const fleetOf = (board: Board, player: PlayerId) => board.ships.filter((s) => s.owner === player);
const terrainAt = (board: Board, ship: Ship) => board.map.tiles.find((t) => hexKey(t.hex) === hexKey(ship.hex))?.terrain;

export const OBJECTIVES: Record<ObjectiveId, Objective> = {
  center: {
    id: 'center',
    name: 'Heart of the Sea',
    text: 'Have a ship on the centre of the map.',
    isMet: (board, player) => fleetOf(board, player).some((s) => hexKey(s.hex) === hexKey(CENTER)),
  },
  landless: {
    id: 'landless',
    name: 'No Port but the Sea',
    text: 'Have no ship on any island.',
    isMet: (board, player) => {
      const fleet = fleetOf(board, player);
      return fleet.length > 0 && fleet.every((s) => !ISLANDS.has(terrainAt(board, s)!));
    },
  },
  rim: {
    id: 'rim',
    name: 'Edge of the World',
    text: 'Have every ship on the edge of the map.',
    isMet: (board, player) => {
      const fleet = fleetOf(board, player);
      return fleet.length > 0 && fleet.every((s) => hexDistance(s.hex, CENTER) === board.map.radius);
    },
  },
  together: {
    id: 'together',
    name: 'Wolf Pack',
    text: 'Have all your ships, at least two, together on one tile.',
    isMet: (board, player) => {
      const fleet = fleetOf(board, player);
      return fleet.length >= 2 && new Set(fleet.map((s) => hexKey(s.hex))).size === 1;
    },
  },
  armada: {
    id: 'armada',
    name: 'Armada',
    text: 'Have five ships.',
    isMet: (board, player) => fleetOf(board, player).length >= 5,
  },
};

export const OBJECTIVE_IDS = Object.keys(OBJECTIVES) as ObjectiveId[];
