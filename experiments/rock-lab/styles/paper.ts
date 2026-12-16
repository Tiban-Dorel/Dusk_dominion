import type { Point } from '../../../src/render/layout';
import { PALETTE as P } from '../../../src/render/palette';
import { blob, num, polygon, smoothClosed, transform } from '../../../src/render/shapes';
import { inHex, lattice, mix, ramp, rim, ROCK_RAMP, smoothOpen, type Style } from '../kit';

const SEA = [P.seaDeep, mix(P.seaDeep, P.seaMid, 0.6), P.seaMid, mix(P.seaMid, P.seaLight, 0.5)];
const sheet = (d: string, fill: string, lift: number) =>
  `<path d="${d}" fill="${P.night}" opacity=".22" transform="translate(${num(lift * 1.3)} ${num(lift * 1.5)})"/>` +
  `<path d="${d}" fill="${P.night}" opacity=".3" transform="translate(${num(lift * 0.6)} ${num(lift * 0.7)})"/>` +
  `<path d="${d}" fill="${fill}" stroke="${mix(fill, P.foam, 0.35)}" stroke-width=".8"/>`;

export const paper: Style = {
  id: 'paper',
  name: 'Cut paper',
  how: 'Stacked sheets with cast shadows. The rock climbs like a paper contour model.',
  draw(center, rng, rock) {
    let out = `<path d="M-110-100H110V100H-110Z" fill="${P.seaDeep}"/>`;
    const gap = 27;
    for (let row = Math.floor((center.y - 100) / gap); row * gap < center.y + 100; row++) {
      const line: Point[] = [];
      for (let x = Math.floor((center.x - 120) / 10) * 10; x <= center.x + 130; x += 10) {
        const y = row * gap + 7 * Math.sin(x / 29 + lattice(row, 1) * 6.3) + 4 * Math.sin(x / 67 + lattice(row, 2) * 6.3);
        line.push({ x: x - center.x, y: y - center.y });
      }
      const tone = SEA[(((row * 3) % 4) + 4 + Math.floor(lattice(row, 3) * 2)) % 4]!;
      out += sheet(`${smoothOpen(line)}V130H-140Z`, tone, -2.4);
    }
    if (rock) {
      const shore = blob(rng, 44, 0.13, 9);
      const at = (sx: number, dy: number, dx = 0) => smoothClosed(transform(shore, sx, sx * 0.6, dx, dy));
      out += sheet(at(1.62, 34), P.shoalOuter, 3.2);
      out += sheet(at(1.36, 33), P.shoalMid, 3.2);
      out += sheet(at(1.14, 32), P.shoalInner, 3);
      // Torn white surf: the same outline with a ragged edge.
      const torn = Array.from({ length: 44 }, (_, i) => {
        const a = (i / 44) * Math.PI * 2;
        const r = 42 + rng.range(-3.4, 3.4);
        return { x: Math.cos(a) * r, y: 31 + Math.sin(a) * r * 0.6 };
      });
      out += sheet(smoothClosed(torn), P.foam, 2.6);
      const lean = rng.range(6, 15) * (rng.next() < 0.5 ? -1 : 1);
      // Angular sheets, each cut a little differently, rising to a blade.
      const n = 12;
      const turn = rng.range(0, 1);
      const corners = Array.from({ length: 8 }, () => rng.range(0.82, 1.14));
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const r = 37 * (1 - t) ** 0.72 * (i % 4 === 3 ? 1.1 : 1) + 2.5;
        const cut = corners.map((k, c) => {
          const a = turn + (c / 8) * Math.PI * 2;
          const reach = r * k * rng.range(0.93, 1.07);
          return { x: Math.cos(a) * reach + lean * t * t * 1.3, y: 29 - t * 94 + Math.sin(a) * reach * 0.6 - (c === 6 || c === 5 ? 9 * t : 0) };
        });
        out += sheet(polygon(cut), ramp([...ROCK_RAMP].reverse(), t * 1.02), 2.8);
      }
    }
    return inHex(out) + rim(mix(P.seaDeep, P.night, 0.4), 2);
  },
};
