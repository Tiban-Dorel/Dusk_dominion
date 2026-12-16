import type { Point } from '../../../src/render/layout';
import { blob, num, pt, smoothClosed, transform } from '../../../src/render/shapes';
import { burin, inHex, noise, outline, rim, spire, type Style } from '../kit';

const INK = '#2b2146';
const PAPER = '#ecd2a6';

export const engraving: Style = {
  id: 'engraving',
  name: 'Engraved chart',
  how: 'Copperplate sea chart: one ink, and all the tone comes from swelling line widths.',
  defs: `<linearGradient id="vellum" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#f3dfb9"/><stop offset="1" stop-color="#dcb488"/></linearGradient>`,
  draw(center, rng, rock) {
    let d = '';
    const gap = 5;
    for (let row = Math.floor((center.y - 95) / gap); row * gap < center.y + 95; row++) {
      const line: Point[] = [];
      const widths: number[] = [];
      for (let x = Math.floor((center.x - 104) / 4) * 4; x <= center.x + 108; x += 4) {
        const y0 = row * gap;
        const swell = Math.sin(x / 15 + 2.5 * Math.sin(y0 / 37) + y0 / 23);
        line.push({ x: x - center.x, y: y0 + swell * 2.1 + 3 * Math.sin(x / 60 + y0 / 50) - center.y });
        widths.push(0.35 + 1.5 * Math.max(0, swell * 0.5 + 0.1 + noise(x / 60, y0 / 34, 9) * 0.75) ** 1.5);
      }
      d += burin(line, (i) => widths[i]!);
    }
    let out = `<path d="M-110-100H110V100H-110Z" fill="url(#vellum)"/><path d="${d}" fill="${INK}"/>`;
    if (rock) {
      // Water-lining: the rings old charts draw around every coast.
      const shore = blob(rng, 42, 0.07, 10);
      const ring = (k: number) => smoothClosed(transform(shore, k, k * 0.48, 0, 47));
      out += `<path d="${ring(1.62)}" fill="${PAPER}"/>`;
      [1.62, 1.47, 1.33, 1.21, 1.1, 1.01].forEach((k, i) => {
        out += `<path d="${ring(k)}" fill="none" stroke="${INK}" stroke-width="${num(0.5 + i * 0.22)}"/>`;
      });
      const s = spire(rng, 5, 64, 116, 46);
      out += `<path d="M${outline(s).map(pt).join('L')}Z" fill="#f6e5c4" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`;
      // Read the spire as a surface: u left to right, v waterline to peak.
      const at = (u: number, v: number): Point => {
        const [fc, fr] = [Math.min(3.999, u * 4), Math.min(5.999, v * 6)];
        const [c, r] = [Math.floor(fc), Math.floor(fr)];
        const l = (a: Point, b: Point, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
        return l(l(s[r]![c]!, s[r]![c + 1]!, fc - c), l(s[r + 1]![c]!, s[r + 1]![c + 1]!, fc - c), fr - r);
      };
      let hatch = '';
      const ridge = (v: number) => 0.45 + 0.1 * Math.sin(v * 17 + center.x);
      for (let v = 0.02; v < 0.95; v += 0.021) {
        const from = ridge(v) + rng.range(-0.04, 0.04);
        const p = Array.from({ length: 9 }, (_, i) => at(from + (0.99 - from) * (i / 8), Math.max(0, v - 0.05 * (i / 8))));
        hatch += burin(p, (i) => 0.3 + 1.9 * (i / 8) ** 0.8);
      }
      for (let v = 0.03; v < 0.9; v += 0.05) {
        const to = rng.range(0.1, 0.26);
        hatch += burin([0, 1, 2, 3].map((i) => at((to * i) / 3, v - 0.02 * i + 0.03)), (i) => 1.1 - i * 0.33);
      }
      // Cracks down the lit face.
      for (let i = 0; i < 5; i++) {
        const u = rng.range(0.18, 0.46);
        const v = rng.range(0.25, 0.85);
        hatch += burin([0, 1, 2, 3, 4].map((k) => at(u + rng.range(-0.03, 0.03), v - k * 0.045)), (k) => 1.5 - Math.abs(k - 1.5) * 0.5);
      }
      for (let u = 0.62; u < 0.97; u += 0.055) {
        hatch += burin(Array.from({ length: 12 }, (_, i) => at(u, 0.02 + i * 0.065 * (1.1 - (u - 0.6) * 0.5))), (i) => 0.9 - i * 0.06);
      }
      out += `<path d="${hatch}" fill="${INK}"/>`;
    }
    return inHex(out) + rim(INK, 2.4);
  },
};
