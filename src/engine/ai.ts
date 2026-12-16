import { routes, type Action, type Game, type Route } from './game';
import { CENTER, hexDistance } from './hex';
import { createRng, hashSeed } from './rng';

/** How often the AI heads for the centre rather than drifting somewhere else. */
const CENTER_BIAS = 0.8;

/**
 * Picks the active player's action. It only ever sails one ship, or passes. The dice depend only on the map seed and the
 * turn number, so the same game always plays out the same way.
 */
export function chooseAction(game: Game): Action {
  const rng = createRng(hashSeed(game.map.seed, game.turn, 0xa1));
  const moves = routes(game, 'move');
  const isCloser = (route: Route) => {
    const ship = game.ships.find((s) => s.id === route.shipId)!;
    return hexDistance(route.to, CENTER) < hexDistance(ship.hex, CENTER);
  };
  const closer = moves.filter(isCloser);
  const others = moves.filter((m) => !isCloser(m));
  // On the centre itself nothing is closer, so any move will do.
  const wanted = rng.next() < CENTER_BIAS ? closer : others;
  const options = wanted.length > 0 ? wanted : moves;
  const pick = options[rng.int(0, options.length - 1)];
  return pick ? { type: 'move', shipIds: [pick.shipId], to: pick.to } : { type: 'pass' };
}
