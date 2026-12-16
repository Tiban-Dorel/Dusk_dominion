import { PALETTE as P } from '../../../src/render/palette';
import { blob, num, polygon, smoothClosed, transform } from '../../../src/render/shapes';
import { drawWater } from '../legacy-water';
import { inHex, ramp, rim, ROCK_RAMP, spire, type Style } from '../kit';

export const facet: Style = {
  id: 'facet',
  name: 'Faceted',
  how: 'Low-poly spire on the game’s existing sea. The closest match to today’s reef and isle tiles.',
  draw(center, rng, rock) {
    let out = drawWater(center, rng);
    if (rock) {
      const shore = blob(rng, 46, 0.09);
      const ring = (sx: number, sy: number, dx = 0) => smoothClosed(transform(shore, sx, sy, dx, 46));
      out +=
        `<path d="${ring(1.45, 0.68)}" fill="${P.shoalOuter}" opacity=".6"/>` +
        `<path d="${ring(1.2, 0.5)}" fill="${P.shoalMid}" opacity=".7"/>` +
        `<path d="${ring(1.33, 0.59)}" fill="none" stroke="${P.foam}" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="26 15 8 19" opacity=".6"/>` +
        `<path d="${ring(0.98, 0.36)}" fill="${P.foam}"/>` +
        `<path d="${ring(0.9, 0.28, 10)}" fill="${P.rockMid}" opacity=".65"/>`;
      const s = spire(rng);
      for (let r = 0; r < s.length - 1; r++) {
        for (let c = 0; c < 4; c++) {
          const [a, b, d, e] = [s[r]![c]!, s[r]![c + 1]!, s[r + 1]![c + 1]!, s[r + 1]![c]!];
          const tris = rng.next() < 0.5 ? [[a, b, d], [a, d, e]] : [[a, b, e], [b, d, e]];
          for (const t of tris) {
            const shade = [0.08, 0.3, 0.68, 0.92][c]! + rng.range(-0.15, 0.15) + (r === 0 ? 0.14 : 0);
            const fill = ramp(ROCK_RAMP, shade);
            out += `<path d="${polygon(t)}" fill="${fill}" stroke="${fill}" stroke-width=".6"/>`;
          }
        }
      }
      // Foam laps over the foot.
      const foot = s[0]!;
      out += `<path d="M${num(foot[0]!.x - 5)} ${num(foot[0]!.y + 1)}Q${num(foot[2]!.x)} ${num(foot[2]!.y + 9)} ${num(foot[4]!.x + 5)} ${num(foot[4]!.y + 1)}" fill="none" stroke="${P.foam}" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="17 4 30 5"/>`;
    }
    return inHex(out) + rim();
  },
};
