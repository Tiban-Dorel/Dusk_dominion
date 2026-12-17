import { describe, expect, it } from 'vitest';
import { hexDisc } from '../engine/hex';
import { generateMap } from '../engine/map';
import { hexToPoint, pointToHex } from './layout';
import { drawTile } from './tiles';

describe('layout', () => {
  it('maps points near a centre back to the same hex', () => {
    for (const hex of hexDisc(4)) {
      const { x, y } = hexToPoint(hex);
      for (const [dx, dy] of [[0, 0], [80, 0], [-80, 0], [0, 80], [0, -80]] as const) {
        expect(pointToHex({ x: x + dx, y: y + dy })).toEqual(hex);
      }
    }
  });
});

describe('drawTile', () => {
  it('is repeatable and never emits broken numbers', { timeout: 30_000 }, () => {
    for (let seed = 0; seed < 20; seed++) {
      for (const tile of generateMap(seed).tiles) {
        const art = drawTile(tile, seed);
        expect(art).toBe(drawTile(tile, seed));
        expect(art).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  });
});
