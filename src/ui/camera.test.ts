import { expect, it } from 'vitest';
import { clamp, fit, toWorld, zoomAt } from './camera';

const bounds = { minX: -550, maxX: 550, minY: -606, maxY: 606 };
const view = { width: 390, height: 844 };

it('keeps the point under the cursor still while zooming, even at the limits', () => {
  const anchor = { x: 120, y: 300 };
  for (const factor of [1.5, 0.7, 1000, 0.0001]) {
    const before = { x: 50, y: 80, scale: 0.8 };
    const a = toWorld(before, anchor);
    const b = toWorld(zoomAt(before, anchor, factor), anchor);
    expect(b.x).toBeCloseTo(a.x);
    expect(b.y).toBeCloseTo(a.y);
  }
});

it('fits the whole map on a phone, beside the HUD', () => {
  const camera = fit(bounds, view, { top: 56, right: 10, bottom: 100, left: 70 });
  expect(bounds.minX * camera.scale + camera.x).toBeGreaterThanOrEqual(70 - 1e-9);
  expect(bounds.maxX * camera.scale + camera.x).toBeLessThanOrEqual(view.width - 10 + 1e-9);
});

it('never lets the map leave the screen', () => {
  const camera = clamp({ x: 99999, y: -99999, scale: 1 }, bounds, view);
  expect(bounds.minX + camera.x).toBe(view.width / 2);
  expect(bounds.maxY + camera.y).toBe(view.height / 2);
});
