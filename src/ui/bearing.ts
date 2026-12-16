import type { Hex } from '../engine/hex';
import { hexToPoint } from '../render/layout';

const WINDS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];

/** Compass direction from one tile to another. */
export function bearing(from: Hex, to: Hex): string {
  const [a, b] = [hexToPoint(from), hexToPoint(to)];
  const eighth = Math.round(Math.atan2(b.y - a.y, b.x - a.x) / (Math.PI / 4));
  return WINDS[(eighth + 8) % 8]!;
}
