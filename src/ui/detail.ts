import type { Bounds } from '../render/layout';
import type { Camera, Size } from './camera';

/**
 * The map's glass is thousands of shards: far too many for the browser to redraw
 * on every frame of a drag. So it is painted once into images, which the browser
 * can slide and scale almost for free. A patch is one such image: a rectangle of
 * the world, and how many canvas pixels it spends on each world unit.
 */
export interface Patch {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly px: number;
}

/** iOS Safari refuses canvases past 4096 pixels a side or 16.7M pixels. */
export const MAX_SIDE = 4096;
/** About 32 MB a canvas, so a phone holds the board and a close-up comfortably. */
export const MAX_AREA = 8_000_000;
/** Room for the tile rims, which stroke a little past the hexes. */
const RIM = 6;
/** A close-up paints this much extra on each side, as a share of the view, so short pans stay sharp. */
const SPARE = 0.25;
/** How much sharper than the screen the whole-board image is painted. */
const BOARD_EXTRA = 1.5;
/** Blur we accept before painting a close-up: 10% stretched. */
const SLACK = 1.1;

/** Lowers the sharpness, if needed, so the canvas stays within what browsers allow. */
function withinLimits(x: number, y: number, w: number, h: number, px: number): Patch {
  const limit = Math.min(px, MAX_SIDE / w, MAX_SIDE / h, Math.sqrt(MAX_AREA / (w * h)));
  return { x, y, w, h, px: limit };
}

/** The whole board, sharp enough for the camera that shows it all. */
export function boardPatch(bounds: Bounds, fitScale: number, dpr: number): Patch {
  const px = Math.max(1, fitScale * dpr) * BOARD_EXTRA;
  return withinLimits(
    bounds.minX - RIM,
    bounds.minY - RIM,
    bounds.maxX - bounds.minX + 2 * RIM,
    bounds.maxY - bounds.minY + 2 * RIM,
    px,
  );
}

/** Canvas pixels per world unit that the screen shows at this camera. */
export const screenPx = (camera: Camera, dpr: number) => camera.scale * dpr;

/** Whether this image is sharp enough for the camera. */
export const sharpEnough = (patch: Patch, camera: Camera, dpr: number) =>
  patch.px * SLACK >= screenPx(camera, dpr);

/** The part of the board the camera sees, in world units, or null if it sees none. */
function seen(camera: Camera, view: Size, board: Patch): { x0: number; y0: number; x1: number; y1: number } | null {
  const x0 = Math.max(board.x, -camera.x / camera.scale);
  const y0 = Math.max(board.y, -camera.y / camera.scale);
  const x1 = Math.min(board.x + board.w, (view.width - camera.x) / camera.scale);
  const y1 = Math.min(board.y + board.h, (view.height - camera.y) / camera.scale);
  return x1 > x0 && y1 > y0 ? { x0, y0, x1, y1 } : null;
}

/** Whether a close-up still serves the camera: sharp enough and covering all it sees. */
export function covers(patch: Patch, camera: Camera, view: Size, board: Patch, dpr: number): boolean {
  if (!sharpEnough(patch, camera, dpr)) return false;
  const s = seen(camera, view, board);
  return !s || (s.x0 >= patch.x && s.y0 >= patch.y && s.x1 <= patch.x + patch.w && s.y1 <= patch.y + patch.h);
}

/** A close-up of what the camera sees, with some spare around it, at screen sharpness. */
export function detailPatch(camera: Camera, view: Size, board: Patch, dpr: number): Patch | null {
  const s = seen(camera, view, board);
  if (!s) return null;
  const padX = (s.x1 - s.x0) * SPARE;
  const padY = (s.y1 - s.y0) * SPARE;
  const x0 = Math.max(board.x, s.x0 - padX);
  const y0 = Math.max(board.y, s.y0 - padY);
  const x1 = Math.min(board.x + board.w, s.x1 + padX);
  const y1 = Math.min(board.y + board.h, s.y1 + padY);
  return withinLimits(x0, y0, x1 - x0, y1 - y0, screenPx(camera, dpr));
}

/** The CSS that lays a patch's canvas over the world, under the camera. */
export function placement(patch: Patch, camera: Camera): string {
  const x = camera.x + patch.x * camera.scale;
  const y = camera.y + patch.y * camera.scale;
  return `translate(${x}px, ${y}px) scale(${camera.scale})`;
}
