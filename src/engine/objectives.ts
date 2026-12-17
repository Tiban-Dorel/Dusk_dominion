import type { Garrison, Player, PlayerId, Port, Ship } from './game';
import { CENTER, hexDistance, hexKey } from './hex';
import type { Terrain } from './map';
import { ISLANDS, type GameMap } from './map';

export type ObjectiveId =
  | 'center' | 'landless' | 'rim' | 'together' | 'armada' | 'conquest' | 'beachhead'
  | 'hoard' | 'scholar' | 'isles' | 'harbours' | 'pilgrim' | 'blockade' | 'bastion' | 'scattered';

/** What an objective needs to know: the board and the players, not the whole game. */
export interface Board {
  readonly players: readonly Player[];
  readonly map: GameMap;
  readonly ships: readonly Ship[];
  readonly garrisons: readonly Garrison[];
  readonly ports: readonly Port[];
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
const onTerrain = (board: Board, player: PlayerId, terrain: Terrain) => fleetOf(board, player).some((s) => terrainAt(board, s) === terrain);
/** Islands held: by a garrison no rival ship blockades, or by ships alone. Kept here so objectives need no game rules. */
function islandCount(board: Board, player: PlayerId): number {
  const keys = new Set<string>();
  for (const t of board.map.tiles) {
    if (!ISLANDS.has(t.terrain)) continue;
    const key = hexKey(t.hex);
    const owners = new Set(board.ships.filter((s) => hexKey(s.hex) === key).map((s) => s.owner));
    const garrison = board.garrisons.find((g) => hexKey(g.hex) === key);
    const holder = garrison
      ? [...owners].some((o) => o !== garrison.owner) ? null : garrison.owner
      : owners.size === 1 ? [...owners][0] : null;
    if (holder === player) keys.add(key);
  }
  return keys.size;
}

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
  conquest: {
    id: 'conquest',
    name: 'Conquistador',
    text: 'Have garrisons on three islands.',
    isMet: (board, player) => board.garrisons.filter((g) => g.owner === player).length >= 3,
  },
  beachhead: {
    id: 'beachhead',
    name: 'Beachhead',
    text: 'Have a garrison within two tiles of a rival’s port.',
    isMet: (board, player) =>
      board.garrisons.some(
        (g) => g.owner === player && board.ports.some((p) => p.owner !== player && hexDistance(p.hex, g.hex) <= 2),
      ),
  },
  hoard: {
    id: 'hoard',
    name: 'Dragon’s Hoard',
    text: 'Have ten coins.',
    isMet: (board, player) => (board.players[player]?.coins ?? 0) >= 10,
  },
  scholar: {
    id: 'scholar',
    name: 'Learned Captain',
    text: 'Know two technologies.',
    isMet: (board, player) => (board.players[player]?.techs.length ?? 0) >= 2,
  },
  isles: {
    id: 'isles',
    name: 'Lord of the Isles',
    text: 'Hold four islands.',
    isMet: (board, player) => islandCount(board, player) >= 4,
  },
  harbours: {
    id: 'harbours',
    name: 'Harbour Master',
    text: 'Have three ports.',
    isMet: (board, player) => board.ports.filter((p) => p.owner === player).length >= 3,
  },
  pilgrim: {
    id: 'pilgrim',
    name: 'Pilgrimage',
    text: 'Have a ship at a marine temple and one at a ruined temple.',
    isMet: (board, player) => onTerrain(board, player, 'temple') && onTerrain(board, player, 'ruins'),
  },
  blockade: {
    id: 'blockade',
    name: 'Blockade',
    text: 'Have a ship next to a rival’s port.',
    isMet: (board, player) =>
      fleetOf(board, player).some((s) => board.ports.some((p) => p.owner !== player && hexDistance(p.hex, s.hex) === 1)),
  },
  bastion: {
    id: 'bastion',
    name: 'Bastion',
    text: 'Have a garrison of four troops or more.',
    isMet: (board, player) => board.garrisons.some((g) => g.owner === player && g.count >= 4),
  },
  scattered: {
    id: 'scattered',
    name: 'Far-Flung Fleet',
    text: 'Have ships on five different tiles.',
    isMet: (board, player) => new Set(fleetOf(board, player).map((s) => hexKey(s.hex))).size >= 5,
  },
};

export const OBJECTIVE_IDS = Object.keys(OBJECTIVES) as ObjectiveId[];
