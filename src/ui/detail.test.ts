import { describe, expect, it } from 'vitest';
import { fit } from './camera';
import { boardPatch, covers, detailPatch, MAX_AREA, MAX_SIDE, placement, sharpEnough } from './detail';

const bounds = { minX: -550, maxX: 550, minY: -606, maxY: 606 };
const phone = { width: 390, height: 844 };
const insets = { top: 56, right: 10, bottom: 100, left: 70 };

describe('the board image', () => {
  it('is sharper than the screen when the whole map shows', () => {
    const camera = fit(bounds, phone, insets);
    const board = boardPatch(bounds, camera.scale, 3);
    expect(sharpEnough(board, camera, 3)).toBe(true);
    expect(board.x).toBeLessThan(bounds.minX);
    expect(board.x + board.w).toBeGreaterThan(bounds.maxX);
  });

  it('stays within what phone browsers allow, however dense the screen', () => {
    const board = boardPatch(bounds, 4, 3);
    expect(board.w * board.px).toBeLessThanOrEqual(MAX_SIDE + 1e-6);
    expect(board.h * board.px).toBeLessThanOrEqual(MAX_SIDE + 1e-6);
    expect(board.w * board.h * board.px ** 2).toBeLessThanOrEqual(MAX_AREA + 1);
  });
});

describe('the close-up', () => {
  const board = boardPatch(bounds, fit(bounds, phone, insets).scale, 3);
  const zoomed = { x: 100, y: 200, scale: 3 };

  it('is needed once the board would look stretched', () => {
    expect(sharpEnough(board, zoomed, 3)).toBe(false);
  });

  it('covers what the camera sees, at screen sharpness', () => {
    const patch = detailPatch(zoomed, phone, board, 3)!;
    expect(patch.px).toBeCloseTo(9);
    expect(covers(patch, zoomed, phone, board, 3)).toBe(true);
    expect(patch.w * patch.h * patch.px ** 2).toBeLessThanOrEqual(MAX_AREA + 1);
  });

  it('survives a short pan, but not a long one or a deeper zoom', () => {
    const patch = detailPatch(zoomed, phone, board, 3)!;
    expect(covers(patch, { ...zoomed, x: zoomed.x + 20 }, phone, board, 3)).toBe(true);
    expect(covers(patch, { ...zoomed, x: zoomed.x + 600 }, phone, board, 3)).toBe(false);
    expect(covers(patch, { ...zoomed, scale: 4 }, phone, board, 3)).toBe(false);
  });

  it('is never painted for empty sea past the board', () => {
    const away = { x: 50_000, y: 0, scale: 3 };
    expect(detailPatch(away, phone, board, 3)).toBeNull();
  });
});

it('lines a canvas up with the world under the camera', () => {
  const patch = { x: -100, y: 50, w: 200, h: 100, px: 2 };
  expect(placement(patch, { x: 10, y: 20, scale: 2 })).toBe('translate(-190px, 120px) scale(2)');
});
