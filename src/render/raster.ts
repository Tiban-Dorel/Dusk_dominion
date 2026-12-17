/**
 * Paints SVG art into a canvas, in the browser. The heavy work, the browser
 * drawing every shard, happens once here instead of on every frame.
 */

export interface Area {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Canvas pixels per world unit. */
  readonly px: number;
}

/** Loads SVG markup as an image the size of the canvas it will fill. */
export async function loadSvg(defs: string, body: string, area: Area): Promise<HTMLImageElement> {
  const width = Math.ceil(area.w * area.px);
  const height = Math.ceil(area.h * area.px);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
    `viewBox="${area.x} ${area.y} ${area.w} ${area.h}" preserveAspectRatio="none">` +
    `<defs>${defs}</defs>${body}</svg>`;
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const image = new Image(width, height);
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('The map art could not be drawn.'));
      image.src = url;
    });
  } catch (error) {
    discard(image);
    throw error;
  }
  return image;
}

/** Lets go of an image from loadSvg. Safari may reread the SVG while drawing, so only after painting. */
export function discard(image: HTMLImageElement): void {
  URL.revokeObjectURL(image.src);
}

/** Replaces the canvas's picture. Resizing and drawing in one go, so no blank frame shows. */
export function paint(canvas: HTMLCanvasElement, image: HTMLImageElement): void {
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')?.drawImage(image, 0, 0, image.width, image.height);
  discard(image);
}

/** Frees a canvas's memory. */
export function release(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}
