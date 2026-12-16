import { createRng, hashSeed, type Rng } from '../../src/engine/rng';
import { HEX_HEIGHT, HEX_SIZE, type Point } from '../../src/render/layout';
import { PALETTE } from '../../src/render/palette';
import { num, pt } from '../../src/render/shapes';

const ROW = 25;
const WAVELENGTH = 50;
const STEP = 5;

/**
 * Height of wave row `row` at world x. It depends only on world position, so
 * swells run unbroken from one tile to the next.
 */
function crestY(row: number, x: number): number {
  const rowRng = createRng(hashSeed(row, 77));
  const phase = rowRng.range(0, WAVELENGTH);
  const drift = rowRng.range(0, Math.PI * 2);
  const t = (((x + phase) / WAVELENGTH) % 1 + 1) % 1;
  // Rounded troughs meeting in sharp crests, like a woodblock-print sea.
  const peak = 1 - Math.sin(Math.PI * t) ** 0.8;
  const strength = 7 + 3 * Math.sin(x / 130 + drift);
  return row * ROW + 5 * Math.sin(x / 95 + drift) - peak * strength;
}

/** The sea under every tile. `center` is the tile's world position. */
export function drawWater(center: Point, rng: Rng): string {
  const half = HEX_HEIGHT / 2;
  const first = Math.floor((center.y - half) / ROW) - 1;
  const last = Math.ceil((center.y + half) / ROW) + 1;
  const xs: number[] = [];
  const start = Math.floor((center.x - HEX_SIZE) / STEP) * STEP;
  for (let x = start; x <= center.x + HEX_SIZE + STEP; x += STEP) xs.push(x);

  let out = '';
  for (let row = first; row <= last; row++) {
    const line = xs.map((x) => ({ x: x - center.x, y: crestY(row, x) - center.y }));
    const crest = `M${line.map(pt).join('L')}`;
    const floor = num((row + 1) * ROW + 16 - center.y);
    out += `<path d="${crest}L${num(line.at(-1)!.x)} ${floor}L${num(line[0]!.x)} ${floor}Z" fill="url(#swell)"/>`;
    out += `<path d="${crest}" fill="none" stroke="${PALETTE.crest}" stroke-width="1" opacity=".5"/>`;
  }
  return out + drawGlints(rng);
}

/** Flecks of sunset caught on the water. */
function drawGlints(rng: Rng): string {
  let d = '';
  for (let i = rng.int(4, 6); i > 0; i--) {
    const x = rng.range(-62, 50);
    const y = rng.range(-66, 66);
    const w = rng.range(6, 15);
    d += `M${num(x)} ${num(y)}q${num(w / 2)} 2.6 ${num(w)} 0`;
  }
  return `<path d="${d}" fill="none" stroke="${PALETTE.sun}" stroke-width="1.7" stroke-linecap="round" opacity=".8"/>`;
}

/** The game's old sea and bevel gradients, which these experiments still use. */
export const LEGACY_DEFS =
  `<linearGradient id="swell" x1="0" y1="0" x2="0" y2="1">` +
  `<stop offset="0" stop-color="${PALETTE.seaLight}"/><stop offset=".4" stop-color="${PALETTE.seaMid}"/><stop offset="1" stop-color="${PALETTE.seaDeep}"/></linearGradient>` +
  `<linearGradient id="bevel" x1="0" y1="0" x2=".7" y2="1">` +
  `<stop offset="0" stop-color="${PALETTE.sun}" stop-opacity=".75"/><stop offset=".5" stop-color="${PALETTE.crest}" stop-opacity=".2"/><stop offset="1" stop-color="${PALETTE.night}" stop-opacity=".8"/></linearGradient>`;
