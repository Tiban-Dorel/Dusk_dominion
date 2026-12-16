import { hexRound, type Hex } from '../engine/hex';

/** Flat-top hexes. Centre-to-corner distance, in world units. */
export const HEX_SIZE = 100;
export const HEX_HEIGHT = Math.sqrt(3) * HEX_SIZE;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export const hexToPoint = ({ q, r }: Hex): Point => ({
  x: HEX_SIZE * 1.5 * q,
  y: HEX_HEIGHT * (r + q / 2),
});

export function pointToHex({ x, y }: Point): Hex {
  const q = x / (HEX_SIZE * 1.5);
  return hexRound(q, y / HEX_HEIGHT - q / 2);
}

export interface Bounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export function boundsOf(hexes: readonly Hex[]): Bounds {
  const points = hexes.map(hexToPoint);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return {
    minX: Math.min(...xs) - HEX_SIZE,
    maxX: Math.max(...xs) + HEX_SIZE,
    minY: Math.min(...ys) - HEX_HEIGHT / 2,
    maxY: Math.max(...ys) + HEX_HEIGHT / 2,
  };
}
