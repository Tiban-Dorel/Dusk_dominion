import type { Rng } from '../../../src/engine/rng';
import type { Point } from '../../../src/render/layout';
import { PALETTE as P } from '../../../src/render/palette';
import { num, pt, smoothClosed } from '../../../src/render/shapes';
import { inHex, mix, noise, outline, rim, sample, smoothOpen, spire, type Style } from '../kit';

const INK = '#141735';
const R = 20;
const TONES = [P.seaDeep, P.seaMid, mix(P.seaMid, P.seaLight, 0.6), P.seaLight];

/** One fish-scale wave of the seigaiha pattern, in four tones. */
const scales = TONES.map(
  (t, i) =>
    `<g id="sei-${i}"><circle r="${R}" fill="${t}" stroke="${INK}" stroke-width="1.2"/>` +
    [15.5, 11, 6.5].map((r, k) => `<circle r="${r}" fill="none" stroke="${k === 0 ? P.foam : P.crest}" stroke-opacity="${k === 0 ? 0.75 : 0.6}" stroke-width="${k === 0 ? 1.5 : 1.2}"/>`).join('') +
    `<circle r="2.6" fill="${P.crest}" opacity=".7"/></g>`,
).join('');

export const woodblock: Style = {
  id: 'woodblock',
  name: 'Woodblock',
  how: 'Ukiyo-e print: a seigaiha wave pattern, ink outlines and clawed breakers around the rock.',
  defs:
    scales +
    `<linearGradient id="bokashi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.rockLit}"/><stop offset=".45" stop-color="${P.rockWarm}"/><stop offset="1" stop-color="${P.rockDeep}"/></linearGradient>` +
    `<linearGradient id="breaker" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.seaLight}"/><stop offset="1" stop-color="${P.seaDeep}"/></linearGradient>`,
  draw(center, rng, rock) {
    let out = '';
    const step = R / 2;
    for (let row = Math.floor((center.y - 90) / step); row * step < center.y + 110; row++) {
      const shift = row & 1 ? R : 0;
      for (let col = Math.floor((center.x - 125) / (2 * R)); col * 2 * R < center.x + 125; col++) {
        const [x, y] = [col * 2 * R + shift, row * step];
        const tone = Math.min(3, Math.floor(noise(x / 85, y / 50, 5) * 4.4));
        out += `<use href="#sei-${tone}" x="${num(x - center.x)}" y="${num(y - center.y)}"/>`;
      }
    }
    if (rock) out += drawRock(rng);
    return inHex(out) + rim(INK, 3);
  },
};

function drawRock(rng: Rng): string {
  const s = spire(rng, 5, 62, 118, 48);
  const edge = smoothClosed(outline(s));
  // Brush marks run down the shaded side.
  let marks = '';
  let light = '';
  for (let i = 0; i < 15; i++) {
    const row = rng.int(1, 4);
    const u = rng.range(1.9, 3.8);
    const c = Math.floor(u);
    const [a, b] = [s[row + 1]!, s[row - (row > 1 ? 1 : 0)]!];
    const at = (r: Point[]) => ({ x: r[c]!.x + (r[c + 1]!.x - r[c]!.x) * (u - c), y: r[c]!.y });
    const [p, q] = [at(a), at(b)];
    marks += `M${pt(p)}Q${num(p.x + rng.range(-2, 5))} ${num((p.y + q.y) / 2)} ${pt(q)}`;
  }
  for (let r = 1; r < 5; r++) {
    const [a, b] = [s[r]![1]!, s[r + 1]![1]!];
    light += `M${num(a.x - 3)} ${num(a.y)}L${num(b.x - 1)} ${num(b.y + 4)}`;
  }
  const side = [...s.map((r) => r[2]!), ...s.slice(0, -1).map((r) => r.at(-1)!).reverse()];
  const flip = rng.next() < 0.5;
  return (
    `<path d="${edge}" fill="url(#bokashi)" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>` +
    `<path d="M${side.map(pt).join('L')}Z" fill="${P.rockDeep}" opacity=".62"/>` +
    `<path d="${marks}" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>` +
    `<path d="${light}" fill="none" stroke="${P.sun}" stroke-width="2.2" stroke-linecap="round" opacity=".75"/>` +
    `<g${flip ? ' transform="scale(-1 1)"' : ''}>${breaker(rng, 0.72, true)}${breaker(rng, 1, false)}</g>`
  );
}

/** A rearing wave with a clawed lip. */
function breaker(rng: Rng, k: number, mirror: boolean): string {
  const put = (x: number, y: number): Point => ({ x: (mirror ? -1 : 1) * x * (mirror ? 0.92 : 1), y: 66 + (y - 66) * k });
  const lip = [put(-92, 46), put(-78, 22), put(-60, 3), put(-38, -7), put(-19, 0), put(-12, 15)];
  const face = [put(-22, 11), put(-35, 17), put(-38, 36), put(-24, 54), put(6, 66), put(44, 72)];
  const body = `${smoothOpen([...lip, ...face])}L${pt(put(140, 76))}L${pt(put(140, 160))}L${pt(put(-140, 160))}L${pt(put(-140, 60))}Z`;
  let ribs = '';
  for (const t of [0.22, 0.42, 0.62, 0.82]) {
    const line = [0, 1, 2, 3, 4].map((i) => {
      const a = lip[4 - i]!;
      const b = face[Math.min(5, i + 1)]!;
      return { x: a.x + (b.x - a.x) * (1 - t) - (i === 4 ? 4 : 0), y: a.y + (b.y - a.y) * (1 - t) + 6 + i * 3 };
    });
    ribs += smoothOpen(line);
  }
  // Foam: lobes and claws share one ink outline because the ink is laid down first.
  const crest = sample(lip, 4).slice(3);
  let lobes = '';
  let claws = '';
  const dir = mirror ? -1 : 1;
  const lobe = (x: number, y: number, r: number) => {
    lobes += `M${num(x - r)} ${num(y)}a${num(r)} ${num(r)} 0 1 0 ${num(2 * r)} 0a${num(r)} ${num(r)} 0 1 0 ${num(-2 * r)} 0`;
  };
  crest.forEach((p, i) => {
    lobe(p.x, p.y, rng.range(3.2, 5.4) * (0.7 + k * 0.3));
    if (i > 2) {
      const l = rng.range(7, 11) * k;
      claws += `M${pt(p)}q${num(dir * l * 0.9)} ${num(l * 0.1)} ${num(dir * l * 0.75)} ${num(l)}`;
    }
  });
  for (let x = -34; x <= 42; x += 8) lobe(put(x, 0).x, 66 + x * 0.12 + rng.range(-2, 2), rng.range(3.5, 6));
  let spray = '';
  for (let i = 0; i < 9; i++) {
    const p = put(rng.range(-62, 2), rng.range(-34, -12));
    spray += `<circle cx="${num(p.x)}" cy="${num(p.y)}" r="${num(rng.range(0.9, 2.2))}"/>`;
  }
  return (
    `<path d="${body}" fill="url(#breaker)" stroke="${INK}" stroke-width="2.4"/>` +
    `<path d="${ribs}" fill="none" stroke="${P.crest}" stroke-width="2" stroke-linecap="round" opacity=".85"/>` +
    `<g stroke="${INK}" stroke-linecap="round" fill="none"><path d="${claws}" stroke-width="5.2"/><path d="${lobes}" stroke-width="3"/></g>` +
    `<path d="${claws}" fill="none" stroke="${P.foam}" stroke-width="2.7" stroke-linecap="round"/><path d="${lobes}" fill="${P.foam}"/><g fill="${P.foam}">${spray}</g>`
  );
}
