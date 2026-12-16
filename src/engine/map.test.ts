import { describe, expect, it } from 'vitest';
import { hexDisc, hexDistance, hexNeighbors } from './hex';
import { FEATURES, generateMap } from './map';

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
