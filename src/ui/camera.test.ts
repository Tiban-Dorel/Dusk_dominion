import { expect, it } from 'vitest';
import { centerOn, clamp, fit, lerpCamera, toWorld, zoomAt } from './camera';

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

it('glides from one camera to another and lands exactly', () => {
  const mid = { x: 195, y: 422 };
  const a = { x: 10, y: 20, scale: 0.3 };
  const b = { x: -400, y: -100, scale: 1.2 };
  const start = lerpCamera(a, b, 0, mid);
  expect(start.x).toBeCloseTo(a.x);
  expect(start.y).toBeCloseTo(a.y);
  const end = lerpCamera(a, b, 1, mid);
  expect(end.x).toBeCloseTo(b.x);
  expect(end.y).toBeCloseTo(b.y);
  expect(end.scale).toBeCloseTo(b.scale);
  // Half way in zoom is the geometric mean.
  expect(lerpCamera(a, b, 0.5, mid).scale).toBeCloseTo(0.6);
});

it('centres a point in the space the HUD leaves free', () => {
  const insets = { top: 100, right: 0, bottom: 200, left: 0 };
  const camera = centerOn({ x: 50, y: -30 }, 2, view, insets);
  expect(50 * camera.scale + camera.x).toBeCloseTo(view.width / 2);
  expect(-30 * camera.scale + camera.y).toBeCloseTo(100 + (844 - 300) / 2);
});
