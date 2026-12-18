import { DEEP, singers } from './deep';
import type { Claim, Garrison, Player, PlayerId, Port, Ship } from './game';
import { CENTER, hexDistance, hexKey } from './hex';
import type { Terrain } from './map';
import { ISLANDS, isRisen, worthOf, type GameMap } from './map';
import { statsOf } from './stats';

export type ObjectiveId =
  | 'center' | 'landless' | 'rim' | 'together' | 'armada' | 'conquest' | 'purge'
  | 'hoard' | 'scholar' | 'isles' | 'harbours' | 'pilgrim' | 'silence' | 'bastion' | 'scattered'
  // Only turned when the black tide raises a new ring of sea.
  | 'frontier' | 'beacons';

/** What an objective needs to know: the board and the players, not the whole game. */
export interface Board {
  readonly players: readonly Player[];
  readonly map: GameMap;
  readonly ships: readonly Ship[];
  readonly garrisons: readonly Garrison[];
  readonly ports: readonly Port[];
  readonly claims: readonly Claim[];
}

/**
 * A ward: one of the old signs that bind the Sleeper. One is turned face up each year, and must be sealed within a few
 * years or it breaks.
 */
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
/** Islands claimed. Kept here so objectives need no game rules. */
const islandCount = (board: Board, player: PlayerId): number => board.claims.filter((c) => c.owner === player).length;

/** Coins a player could spend now: the purse, and the coins their unspent islands are worth. */
function coinsInHand(board: Board, player: PlayerId): number {
  const p = board.players[player];
  if (!p) return 0;
  const bonus = statsOf(p).islandBonus;
  return board.claims
    .filter((c) => c.owner === player && !c.spent)
    .reduce((n, c) => {
      const tile = board.map.tiles.find((t) => hexKey(t.hex) === hexKey(c.hex));
      return n + (tile ? worthOf(tile).coin + bonus : 0);
    }, p.coins);
}

export const OBJECTIVES: Record<ObjectiveId, Objective> = {
  center: {
    id: 'center',
    name: 'Stand upon the Maw',
    text: 'Have a ship on the Maw, the centre of the map.',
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
  purge: {
    id: 'purge',
    name: 'Purge the Drowned',
    text: 'Leave no Drowned on any island.',
    isMet: (board) => !board.garrisons.some((g) => g.owner === DEEP),
  },
  hoard: {
    id: 'hoard',
    name: 'Dragon’s Hoard',
    text: 'Have ten coins to spend: in your purse, and in islands not yet spent this year.',
    isMet: (board, player) => coinsInHand(board, player) >= 10,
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
  silence: {
    id: 'silence',
    name: 'Silence the Choir',
    text: 'Leave no Choir ship singing at a temple or ruin.',
    isMet: (board) => singers(board).length === 0,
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
  frontier: {
    id: 'frontier',
    name: 'The Risen Shore',
    text: 'Hold an island on the risen ring, the new edge of the sea that came up with the black tide.',
    isMet: (board, player) => board.claims.some((c) => c.owner === player && isRisen(c.hex)),
  },
  beacons: {
    id: 'beacons',
    name: 'Lanterns on the Rim',
    text: 'Have ships on three different tiles of the risen ring, to light the new edge of the sea.',
    isMet: (board, player) => new Set(fleetOf(board, player).filter((s) => isRisen(s.hex)).map((s) => hexKey(s.hex))).size >= 3,
  },
};

/** Wards that only the black tide brings, with the new ring of sea it raises. */
export const RISEN_WARDS: readonly ObjectiveId[] = ['frontier', 'beacons'];

/** The wards shuffled into every game. */
export const OBJECTIVE_IDS = (Object.keys(OBJECTIVES) as ObjectiveId[]).filter((id) => !RISEN_WARDS.includes(id));
