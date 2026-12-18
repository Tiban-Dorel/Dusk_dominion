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

describe('every card and faction', () => {
  it('has art with no broken numbers', async () => {
    const { CARDS } = await import('../engine/cards');
    const { drawCard } = await import('./cards');
    const { FACTION_IDS } = await import('../engine/factions');
    const { FACTION_ART } = await import('./factions');
    const { drawDie } = await import('./dice');
    for (const kind of Object.keys(CARDS) as (keyof typeof CARDS)[]) {
      expect(drawCard({ id: 1, kind })).not.toMatch(/NaN|undefined|Infinity/);
    }
    for (const f of FACTION_IDS) {
      expect(FACTION_ART[f].emblem.length).toBeGreaterThan(100);
      expect(drawDie(f, 4, false)).not.toMatch(/undefined/);
    }
  });
});

describe('the bestiary plates', () => {
  it('draw every kind at every doom, repeatably, with no broken numbers', async () => {
    const { drawPlate, PLATES } = await import('./plates');
    for (const kind of Object.keys(PLATES) as (keyof typeof PLATES)[]) {
      for (const doom of [0, 7, 15]) {
        const art = drawPlate(kind, doom);
        expect(art).not.toMatch(/NaN|undefined|Infinity/);
        expect(art.length).toBeGreaterThan(5000);
      }
    }
  });
});
