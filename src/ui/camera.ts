import type { Bounds, Point } from '../render/layout';

/** screen = world * scale + (x, y) */
export interface Camera {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Room to leave at each edge of the screen, in pixels, for the HUD. */
export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

const MIN_SCALE = 0.15;
const MAX_SCALE = 4;

export const toWorld = (camera: Camera, p: Point): Point => ({
  x: (p.x - camera.x) / camera.scale,
  y: (p.y - camera.y) / camera.scale,
});

export const pan = (camera: Camera, dx: number, dy: number): Camera => ({
  ...camera,
  x: camera.x + dx,
  y: camera.y + dy,
});

/** Zooms while keeping the world point under `anchor` still. */
export function zoomAt(camera: Camera, anchor: Point, factor: number): Camera {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, camera.scale * factor));
  const k = scale / camera.scale;
  return { scale, x: anchor.x - (anchor.x - camera.x) * k, y: anchor.y - (anchor.y - camera.y) * k };
}

/** Shows the whole map, centred in the space the HUD leaves free. */
export function fit(bounds: Bounds, view: Size, insets: Insets): Camera {
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;
  const freeWidth = view.width - insets.left - insets.right;
  const freeHeight = view.height - insets.top - insets.bottom;
  const raw = Math.min(freeWidth / width, freeHeight / height);
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, raw));
  return {
    scale,
    x: insets.left + freeWidth / 2 - ((bounds.minX + bounds.maxX) / 2) * scale,
    y: insets.top + freeHeight / 2 - ((bounds.minY + bounds.maxY) / 2) * scale,
  };
}

/** Stops the map from being dragged out of sight: its edge can reach mid-screen at most. */
export function clamp(camera: Camera, bounds: Bounds, view: Size): Camera {
  const limit = (value: number, min: number, max: number, size: number) =>
    Math.min(size / 2 - min * camera.scale, Math.max(size / 2 - max * camera.scale, value));
  return {
    scale: camera.scale,
    x: limit(camera.x, bounds.minX, bounds.maxX, view.width),
    y: limit(camera.y, bounds.minY, bounds.maxY, view.height),
  };
}

/**
 * Part way from one camera to another. The world point at `mid` on the screen travels in a straight line, and the
 * scale changes by even steps of zoom, so a glide feels like one steady move.
 */
export function lerpCamera(from: Camera, to: Camera, t: number, mid: Point): Camera {
  const a = toWorld(from, mid);
  const b = toWorld(to, mid);
  const scale = from.scale * Math.pow(to.scale / from.scale, t);
  const world = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  return { scale, x: mid.x - world.x * scale, y: mid.y - world.y * scale };
}

/** A camera that puts a world point in the middle of the free space, at a given scale. */
export function centerOn(point: Point, scale: number, view: Size, insets: Insets): Camera {
  const s = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
  const cx = insets.left + (view.width - insets.left - insets.right) / 2;
  const cy = insets.top + (view.height - insets.top - insets.bottom) / 2;
  return { scale: s, x: cx - point.x * s, y: cy - point.y * s };
}
