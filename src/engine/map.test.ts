import { describe, expect, it } from 'vitest';
import { CENTER, hexDisc, hexDistance, hexKey, hexNeighbors } from './hex';
import { FEATURES, generateMap, growMap, ISLANDS, isRisen } from './map';

describe('hex', () => {
  it('fills a disc', () => {
    expect(hexDisc(0)).toHaveLength(1);
    expect(hexDisc(3)).toHaveLength(37);
    expect(hexDisc(3).every((h) => hexDistance(h, { q: 0, r: 0 }) <= 3)).toBe(true);
  });
  it('has six neighbours one step away', () => {
    const hex = { q: 2, r: -1 };
    expect(hexNeighbors(hex).map((n) => hexDistance(hex, n))).toEqual([1, 1, 1, 1, 1, 1]);
  });
});

describe('generateMap', () => {
  it('repeats for the same seed and varies between seeds', () => {
    expect(generateMap(42)).toEqual(generateMap(42));
    expect(generateMap(42).tiles).not.toEqual(generateMap(43).tiles);
  });
  it('always deals the same number of each terrain', () => {
    for (let seed = 0; seed < 50; seed++) {
      const count = (t: string) => generateMap(seed).tiles.filter((x) => x.terrain === t).length;
      expect(count('sea')).toBe(20);
      expect(FEATURES.map(count)).toEqual([3, 2, 2, 2, 2, 2, 2, 2]);
    }
  });
  it('survives a JSON round trip', () => {
    const map = generateMap(7);
    expect(JSON.parse(JSON.stringify(map))).toEqual(map);
  });
});

describe('the risen ring', () => {
  it('adds one ring of tiles around the edge, the same for the same seed, with islands among them', () => {
    const map = generateMap(7);
    const grown = growMap(map);
    expect(grown.radius).toBe(map.radius + 1);
    const ring = grown.tiles.slice(map.tiles.length);
    expect(ring.every((t) => hexDistance(t.hex, CENTER) === grown.radius && isRisen(t.hex))).toBe(true);
    expect(new Set(grown.tiles.map((t) => hexKey(t.hex))).size).toBe(grown.tiles.length);
    expect(ring.filter((t) => ISLANDS.has(t.terrain)).length).toBeGreaterThanOrEqual(4);
    expect(growMap(generateMap(7))).toEqual(grown);
  });
});
