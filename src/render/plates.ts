import type { HorrorKind } from '../engine/deep';
import { createRng, type Rng } from '../engine/rng';
import { LEAD, pane, shards } from './glass/glass';
import { mix } from './glass/color';
import { at, curve, flat, oval, rect, ribbon, shape, type Shape } from './glass/shapes';
import type { Point } from './layout';
import { num, polygon } from './shapes';

/**
 * The bestiary's plates: each thing of the Deep in a window of its own, cut from the same glass as the map's tiles.
 *
 * On the map the glass is lit by the low dusk sun, from the upper left. These windows are lit from below, by the sun
 * that drowned under the Maw, so their tops sink into the dark and every creature stands as a silhouette against a
 * glow that should not be there. They are drawn the way a church draws its saints: frontal, symmetric, framed, and
 * never shown whole.
 */

export type PlateKind = HorrorKind | 'shrine' | 'drowned';

/** The window's bottom, the springing line of its arch, and its half width. */
const [FOOT, SPRING, HALF] = [92, -40, 64];
/** Radius of each arc of the pointed arch; its centre sits this far across the middle line. */
const [ARC, ARC_X] = [88, 24];

// Glass for the dark, listed lit to shaded.
const DEPTHS = ['#b9d99a', '#6fa585', '#335f5c', '#1a3340', '#0d1828', '#070b16'];
const NIGHT = ['#232a3c', '#131a29', '#090c15'];
/** Night with the Deep's light on the horizon. */
const DUSK = ['#4f8574', '#2a4450', '#151d2c', '#090c15'];
const SHADE = ['#3b3346', '#241d2e', '#120e19'];
const TAR = ['#2c2c36', '#17171e', '#0a0a0f'];
const SHROUD = ['#3d4240', '#22262a', '#121417'];
const WET = ['#4c5652', '#2b3133', '#15191c'];
const BONE = ['#efe6cc', '#cbbd9c', '#8f8068'];
const PALE = ['#e8f7d8', '#b9e3b8', '#7fbf9a'];
const HALO = ['#eef2bc', '#b8cf86', '#6f8a5a'];
const EMBER = ['#f0b070', '#a8483a', '#4a1824'];
const BRUISE = ['#5a4466', '#3a2b48', '#1e1728'];
const STONE = ['#55536a', '#2e2c3c', '#15141d'];
const ROCK = ['#4a3f52', '#2e2738', '#18141f'];
const SAND = ['#7a7364', '#4f4a42', '#2c2925', '#16140f'];
const VOID = ['#140c14', '#07050a'];
const GLOW = '#b6ffcf';
const INK = '#0a0d1d';

/** The words under each window: a plate number, a name in the old sailors' Latin, and a line from a log. */
export const PLATES: Record<PlateKind, { numeral: string; caption: string; quote: string; source: string }> = {
  cultist: { numeral: 'I', caption: 'CHORVS NIGER', quote: 'We heard them singing an hour before we saw a light. The bosun wept and could not say why.', source: 'log of the Merrow' },
  kraken: { numeral: 'II', caption: 'KRAKEN ABYSSI', quote: 'Forty fathoms of line, and the lead came up warm.', source: 'log of the Saint Brendan' },
  shrine: { numeral: 'III', caption: 'LAPIS CANENS', quote: 'The mason swore the stone had four sides. I walked round it and counted five.', source: 'a letter, unsent' },
  drowned: { numeral: 'IV', caption: 'SVBMERSI', quote: 'Among them I knew my brother, three winters drowned. He did not look up.', source: 'log of the Lantern' },
  sleeper: { numeral: 'V', caption: 'SOL SVBMERSVS', quote: 'The sun is not gone. It is only very deep.', source: 'scratched on a mast' },
  ghost: { numeral: 'VI', caption: 'NAVIS VMBRARVM', quote: 'You could read the stars through her mainsail, and the man at her wheel was my father.', source: 'log of the Tern' },
  galleon: { numeral: 'VII', caption: 'VIDVA PROFVNDI', quote: 'She keeps a muster roll. I saw my own name on it, written in a hand I knew.', source: 'a deserter’s confession' },
  tidecaller: { numeral: 'VIII', caption: 'VOCATOR MARIS', quote: 'They sang to the beach as you would sing to a child, and the beach lay down.', source: 'log of the Halcyon' },
};

// --- Lighting.

/** Lit from a point below the window: 0 next to it, 1 far away. */
const fromBelow =
  (x = 0, y = FOOT + 26, reach = 250) =>
  (p: Point) =>
    Math.min(1, Math.hypot(p.x - x, p.y - y) / reach);

/** A silhouette with light behind it: darkest in the middle, lit at the rim. */
const backlit =
  (c: Point, r: number, rim = 0.4) =>
  (p: Point) =>
    rim + (1 - rim) * Math.max(0, 1 - Math.hypot(p.x - c.x, p.y - c.y) / r);

/** Lighter toward `light` along y, for bands lit from one edge. */
const towards = (light: number, dark: number) => (p: Point) => Math.max(0, Math.min(1, (p.y - light) / (dark - light)));

// --- Pieces.

/** Everything a plate paints: glass, then lead lines, then glows and fine work over the glass. */
interface Art {
  shapes: Shape[];
  lines: Point[][];
  over: string;
}

/** A soft glow, which pulses gently in the bestiary. */
const glow = (x: number, y: number, r: number, strength = 0.7) =>
  `<circle class="pulse" cx="${num(x)}" cy="${num(y)}" r="${num(r)}" fill="url(#plate-glow)" opacity="${strength}"/>`;

/** An arm of the Deep from `a` to `b`, tapering, its tip curling over by `curl` (radians a step; 0 for none). */
function armLine(a: Point, b: Point, bend: number, curl = 0): Point[] {
  const line = curve(a, b, bend, 10);
  if (curl === 0) return line;
  let [prev, tip] = [line[line.length - 2]!, b];
  let angle = Math.atan2(tip.y - prev.y, tip.x - prev.x);
  let step = Math.hypot(tip.x - prev.x, tip.y - prev.y) * 0.8;
  for (let k = 0; k < 5; k++) {
    angle += curl;
    step *= 0.78;
    prev = tip;
    tip = at(tip.x + Math.cos(angle) * step, tip.y + Math.sin(angle) * step);
    line.push(tip);
  }
  return line;
}

const arm = (line: Point[], w: number, colors: readonly string[], shade: (p: Point) => number): Shape =>
  shape(ribbon(line, (t) => Math.max(0.7, w * (1 - t) ** 0.85)), colors, 0, { shade });

/** Dim eyes down the inside of an arm, where suckers ought to be. */
function eyesAlong(line: Point[], w: number, count: number, side = 1): Shape[] {
  const out: Shape[] = [];
  for (let k = 0; k < count; k++) {
    const i = 1 + k;
    const t = i / (line.length - 1);
    const [a, b] = [line[i - 1]!, line[i + 1]!];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const off = w * (1 - t) * 0.22 * side;
    const r = Math.max(0.7, w * (1 - t) * 0.17);
    out.push(shape(oval(line[i]!.x - ((b.y - a.y) / len) * off, line[i]!.y + ((b.x - a.x) / len) * off, r, r * 0.7, undefined, 0, 8), PALE, 0, flat(0.55)));
  }
  return out;
}

/** An almond eye, its lid open by `open` (0 shut to 1 wide). */
function eye(x: number, y: number, rx: number, open: number): { shapes: Shape[]; over: string } {
  const ry = Math.max(0.7, rx * 0.42 * open);
  const lid = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return at(x + Math.cos(a) * rx, y + Math.sin(a) * ry * (1 - Math.abs(Math.cos(a)) ** 3 * 0.4));
  });
  const shapes = [shape(lid, open < 0.25 ? PALE : BONE, 0, flat(0.15))];
  if (open >= 0.25) {
    shapes.push(shape(oval(x, y, ry * 0.95, ry * 0.95, undefined, 0, 14), PALE, 0, flat(0.35)));
    shapes.push(shape(oval(x, y, Math.max(0.5, ry * 0.18), ry * 0.85, undefined, 0, 10), VOID, 0));
  }
  return { shapes, over: glow(x, y, rx * 1.8, 0.35 + open * 0.4) };
}

const wave = (x0: number, x1: number, y: number, amp: number, period: number, step = 4) =>
  Array.from({ length: Math.round((x1 - x0) / step) + 1 }, (_, i) => at(x0 + i * step, y + Math.sin((x0 + i * step) / period) * amp));

const WIDE = (y0: number, y1: number) => rect(-90, y0, 180, y1 - y0);

// --- The plates.

/** I. A Choir ship on a still sea. Its reflection is not a ship. */
function choir(rng: Rng): Art {
  const sea = 12;
  const shapes: Shape[] = [
    shape(WIDE(-150, sea), DUSK, 19, { shade: (p) => (sea - p.y) / 110 }),
    shape(WIDE(sea, 130), DEPTHS, 19, { shade: fromBelow(0, 140, 220) }),
  ];
  const lines: Point[][] = [];
  // The reflection: a drowned bell tower, hanging point down.
  const spire = [at(-10, sea + 2), at(10, sea + 2), at(10, 58), at(13, 60), at(0, 96), at(-13, 60), at(-10, 58)];
  shapes.push(shape(spire, PALE, 7, { shade: (p) => 0.1 + (p.y - sea) / 140 }));
  for (const s of [-1, 1]) shapes.push(shape([at(s * 16, sea + 2), at(s * 24, sea + 2), at(s * 24, 46), at(s * 20, 70), at(s * 16, 46)], PALE, 0, { shade: () => 0.55 }));
  for (const y of [26, 42]) shapes.push(shape([at(-4, y - 6), at(4, y - 6), at(4, y + 2), at(0, y + 6), at(-4, y + 2)], VOID, 0));
  for (let y = sea + 9; y < 92; y += 11 + rng.range(-2, 2)) lines.push(wave(-34, 34, y, 1.2, 5 + rng.range(0, 3)));
  // The hull, tarred black, and its torn sails.
  const deck = (x: number) => -6 - (x + 48) * 0.04;
  shapes.push(shape([at(-50, -14), at(-46, deck(-46)), at(44, deck(44)), at(58, -14), at(40, 6), at(30, sea + 1), at(-34, sea + 1), at(-48, 4)], TAR, 10, { shade: (p) => 0.35 + (sea - p.y) / 40 }));
  shapes.push(shape(rect(-2, -116, 4, 110), TAR, 0, flat(0.6)));
  shapes.push(shape(rect(-34, -100, 68, 3), TAR, 0, flat(0.5)), shape(rect(-22, -118, 44, 2.6), TAR, 0, flat(0.5)));
  const ragged = (l: number, r: number, top: number, bottom: number, n: number) => [
    at(l, top),
    at(r, top),
    at(r + 2, bottom - 4),
    ...Array.from({ length: n }, (_, i) => at(r - ((r - l) * (i + 1)) / (n + 1), bottom + (i % 2 ? -7 : 2) + rng.range(-2, 2))),
    at(l - 1, bottom - 2),
  ];
  shapes.push(shape(ragged(-31, 31, -97, -50, 7), SHROUD, 11, { shade: (p) => 0.2 + (-50 - p.y) / 70 }));
  shapes.push(shape(ragged(-20, 20, -115, -102, 4), SHROUD, 0, flat(0.6)));
  shapes.push(shape([at(2, -126), at(18, -123), at(2, -119)], PALE, 0, flat(0.4)));
  // Three singers, hooded, their lanterns behind their heads like halos.
  let over = '';
  for (const x of [-26, -4, 18]) {
    shapes.push(shape(oval(x, -24, 9.5, 9.5, undefined, 0, 20), HALO, 0, { shade: backlit(at(x, -24), 10, 0.1) }));
    shapes.push(shape([at(x - 6.5, -5), at(x - 5.6, -17), at(x - 2, -26), at(x, -29), at(x + 2, -26), at(x + 5.6, -17), at(x + 6.5, -5)], TAR, 0, flat(0.7)));
    shapes.push(shape(oval(x, -18, 2.4, 3.4, undefined, 0, 10), VOID, 0));
    over += glow(x, -24, 16, 0.45);
  }
  // Lanterns at bow and stern, and their light in the water.
  for (const [x, y] of [[58, -22], [-50, -26]] as const) {
    shapes.push(shape(rect(x - 2.4, y - 3.4, 4.8, 6.8), [GLOW, '#7be0a0'], 0, flat(0.1)));
    for (let k = 0; k < 3; k++) shapes.push(shape(rect(x - 1.2 + rng.range(-2, 2), sea + 4 + k * 9, 2.4, 5), PALE, 0, flat(0.2)));
    over += glow(x, y, 14);
  }
  return { shapes, lines, over };
}

/** II. The kraken from below: a vast dark shape against the light, reaching up for a small hull. */
function kraken(rng: Rng, doom: number): Art {
  const surface = -64;
  const shapes: Shape[] = [shape(WIDE(-150, 130), DEPTHS, 21, { shade: fromBelow(0, FOOT + 10, 200) })];
  // The surface seen from underneath, dark, and the keel of a ship on it.
  shapes.push(shape([at(-90, -150), at(90, -150), ...wave(-90, 90, surface, 1.6, 8, 10).reverse()], NIGHT, 13, { shade: (p) => (surface - p.y) / 60 }));
  for (const [x, w] of [[-44, 22], [-6, 14], [26, 10]] as const) shapes.push(shape(ribbon(wave(x, x + w, surface - 9 + rng.range(-3, 3), 1, 4), () => 1.6), BONE, 0, flat(0.55)));
  shapes.push(shape([at(4, surface + 1), at(52, surface + 1), at(46, surface + 7), at(36, surface + 10), at(14, surface + 10), at(6, surface + 6)], [INK], 0));
  shapes.push(shape([at(8, surface + 6), at(5, surface + 13), at(11, surface + 9)], [INK], 0));
  // Its arms, behind the body.
  const body = at(0, 30);
  const shade = (p: Point) => 0.6 + 0.4 * fromBelow(0, FOOT + 20, 200)(p);
  const reach: [Point, Point, number, number, number][] = [
    [at(-6, 18), at(34, surface + 14), 0.18, 15, -0.9],
    [at(4, 16), at(-10, surface + 8), -0.22, 14, 0.9],
    [at(-12, 22), at(-56, -36), 0.22, 14, 0.85],
    [at(12, 22), at(60, -24), -0.2, 13, -0.8],
    [at(-14, 32), at(-66, 34), 0.3, 11, 0.7],
    [at(14, 32), at(64, 48), -0.25, 11, 0],
    [at(-2, 16), at(-36, surface + 4), -0.3, 8, 0.6],
  ];
  const arms = reach.map(([a, b, bend, w, curl]) => ({ line: armLine(a, b, bend, curl), w }));
  for (const a of arms) shapes.push(arm(a.line, a.w, SHADE, shade));
  shapes.push(...eyesAlong(arms[0]!.line, arms[0]!.w, 6, 1), ...eyesAlong(arms[2]!.line, arms[2]!.w, 5, -1));
  // The head and the mantle, which runs on past the window.
  shapes.push(shape(oval(0, 100, 36, 62, undefined, 0, 28), SHADE, 24, { shade: backlit(at(0, 104), 50, 0.6) }));
  shapes.push(shape(oval(body.x, body.y, 27, 22, undefined, 0, 24), SHADE, 22, { shade: backlit(body, 28, 0.62) }));
  // One eye, which opens as doom rises.
  const e = eye(0, 32, 10, doom / 15);
  shapes.push(...e.shapes);
  // A sounding line let down from the ship, knotted every fathom.
  let line = `<path d="M24 ${surface + 10}V-6" stroke="${BONE[1]}" stroke-width=".8" fill="none" opacity=".85"/>`;
  for (let y = surface + 18; y < -6; y += 8) line += `<path d="M22.6 ${y}h2.8" stroke="${BONE[1]}" stroke-width="1.1"/>`;
  line += `<path d="M24-6l2.6 6-2.6 3-2.6-3z" fill="${INK}" stroke="${BONE[2]}" stroke-width=".6"/>`;
  let over = e.over + line;
  for (let k = 0; k < 7; k++) over += `<circle cx="${num(rng.range(-50, 50))}" cy="${num(rng.range(-50, 10))}" r="${num(rng.range(0.8, 2))}" fill="none" stroke="${BONE[0]}" stroke-width=".6" opacity=".6"/>`;
  return { shapes, lines: [], over };
}

/** III. The shrine: a black standing stone whose sides do not agree with each other. */
function shrine(rng: Rng, doom: number): Art {
  const shapes: Shape[] = [shape(WIDE(-150, 130), DEPTHS, 20, { shade: fromBelow(0, 64, 190) })];
  // The rock, and a pool of lit water at the stone's foot.
  const rock = [at(-90, 130), at(-90, 58), at(-58, 50), at(-30, 54), at(0, 48), at(32, 54), at(60, 48), at(90, 56), at(90, 130)];
  shapes.push(shape(rock, ROCK, 13, { shade: towards(50, 120) }));
  shapes.push(shape(oval(0, 62, 44, 7, undefined, 0, 22), PALE, 0, { shade: backlit(at(0, 62), 44, 0.1) }));
  // The stone. Its left side shows at the top and its right side at the foot, and both can't be true.
  const front = [at(-22, -86), at(20, -92), at(26, 58), at(-24, 62)];
  shapes.push(shape([at(-35, -78), at(-22, -86), at(-23, -12), at(-36, -6)], STONE, 0, flat(0.35)));
  shapes.push(shape([at(23.4, -8), at(36, -14), at(38, 52), at(26, 58)], STONE, 0, flat(0.35)));
  shapes.push(shape([at(-35, -78), at(-20, -94), at(20, -92), at(-22, -86)], STONE, 0, flat(0.2)));
  shapes.push(shape(front, STONE, 12, { shade: backlit(at(0, -20), 60, 0.55) }));
  // Offerings: skulls, a shell, a fish's spine.
  for (const [x, y, s] of [[-44, 66, 1], [-30, 72, 0.8], [46, 70, 0.9]] as const) {
    shapes.push(shape(oval(x, y, 5.5 * s, 4.6 * s, undefined, 0, 12), BONE, 0, flat(0.3)));
    shapes.push(shape(oval(x - 2 * s, y - 0.5, 1.3 * s, 1.5 * s, undefined, 0, 8), VOID, 0), shape(oval(x + 2 * s, y - 0.5, 1.3 * s, 1.5 * s, undefined, 0, 8), VOID, 0));
  }
  shapes.push(shape([at(54, 82), ...Array.from({ length: 7 }, (_, i) => at(54 + Math.cos(Math.PI + (i / 6) * Math.PI) * 9, 82 + Math.sin(Math.PI + (i / 6) * Math.PI) * 8))], BONE, 0, flat(0.45)));
  // The carvings, lit from inside: a spiral that does not close, a lidded eye, and the sea.
  let spiral = '';
  for (let k = 0; k <= 40; k++) {
    const a = k * 0.42;
    const r = 2 + k * 0.42;
    spiral += `${k ? 'L' : 'M'}${num(Math.cos(a) * r)} ${num(-52 + Math.sin(a) * r)}`;
  }
  const open = doom / 15;
  const lid = 6 * open;
  const cut = (d: string, w = 1.6) =>
    `<path d="${d}" fill="none" stroke="${GLOW}" stroke-width="${w * 2.6}" stroke-linecap="round" opacity=".18" class="pulse"/><path d="${d}" fill="none" stroke="${GLOW}" stroke-width="${w}" stroke-linecap="round"/>`;
  let over = glow(0, -30, 46, 0.25);
  over += cut(spiral);
  over += cut(`M-12-14Q0-${num(14 + 8 + lid)} 12-14M-12-14Q0-${num(14 - 8 + lid * 0.3)} 12-14`);
  if (open < 0.3) over += cut('M-8-10l-2 4M-3-9l-1 4M3-9l1 4M8-10l2 4', 1.1);
  else over += `<circle cx="0" cy="-14" r="${num(2 + lid * 0.5)}" fill="${GLOW}"/>`;
  for (const y of [12, 24, 36]) over += cut(`M-14 ${y}q3.5-4 7 0t7 0 7 0 7 0`, 1.4);
  for (let k = 0; k < 4; k++) over += cut(`M${num(rng.range(-30, -26))} ${num(-60 + k * 12)}h3`, 1);
  return { shapes, lines: [], over };
}

/** One of the Drowned walking up the beach: hooded, head bowed, faceless. Feet at (x, y), `s` big; `cut` hides it below the waterline. */
function drowned(x: number, y: number, s: number, cut = Infinity, coins = false): Shape[] {
  const P = (px: number, py: number) => at(x + px * s, Math.min(y + py * s, cut));
  const shade = (p: Point) => 0.35 + 0.6 * Math.min(1, (y - p.y) / (22 * s));
  const out = [
    shape([P(-3.6, -14.5), P(-2.4, -16.4), P(2.4, -16.4), P(3.6, -14.5), P(4.6, -6), P(5.6, 0), P(4, -1.2), P(3, 0.6), P(1.5, -0.8), P(0, 0.8), P(-1.6, -0.6), P(-3, 0.7), P(-4.2, -1), P(-5.4, 0), P(-4.4, -6)], WET, 0, { shade }),
    shape(ribbon([P(-3.3, -14), P(-4, -10), P(-4.3, -6)], () => 1.4 * s), WET, 0, flat(0.6)),
    shape(ribbon([P(3.3, -14), P(4, -10), P(4.3, -6)], () => 1.4 * s), WET, 0, flat(0.6)),
    shape(ribbon([P(1.8, -16), P(3, -11), P(2.2, -6), P(3, -3)], (t) => 0.9 * s * (1 - t * 0.6)), ['#6a8a5c', '#3a5440'], 0, flat(0.5)),
    shape([P(-3.5, -15), P(-3.3, -19), P(-1.6, -21.8), P(0.8, -22.6), P(2.9, -21.2), P(3.9, -18.4), P(3.7, -15)], WET, 0, { shade }),
    shape(oval(x + 0.6 * s, Math.min(y - 17.8 * s, cut), 1.7 * s, 2.1 * s, undefined, 0, 12), VOID, 0),
  ];
  if (coins) for (const dx of [-0.3, 1.5]) out.push(shape(oval(x + dx * s, y - 18.2 * s, 0.5 * s, 0.5 * s, undefined, 0, 10), ['#d6b46a', '#8a6a34'], 0, flat(0.35)));
  return out;
}

/** IV. The Drowned, walking up out of the sea in single file. */
function drownedPlate(rng: Rng): Art {
  const [horizon, shore] = [-40, 44];
  const shapes: Shape[] = [
    shape(WIDE(-150, horizon), NIGHT, 20, { shade: (p) => 0.1 + (horizon - p.y) / 120 }),
    shape(oval(-30, -88, 9, 9, undefined, 0, 20), ['#d9d2b8', '#a9a28a', '#6f6a5c'], 0, { shade: (p) => 0.2 + (p.x + 39) / 40 }),
    shape([at(-90, horizon), at(90, horizon), ...wave(-90, 90, shore, 2.4, 11, 10).reverse()], DEPTHS, 17, { shade: (p) => 0.75 - ((p.y - horizon) / (shore - horizon)) * 0.6 }),
    shape([...wave(-90, 90, shore, 2.4, 11, 10), at(90, 130), at(-90, 130)], SAND, 18, { shade: towards(shore, 130) }),
  ];
  // Wet footprints up the beach.
  for (let k = 0; k < 8; k++) {
    const t = k / 7;
    shapes.push(shape(oval(2 - t * 26 + (k % 2 ? 3 : -3), shore + 12 + t * 34, 1.6 + t * 1.6, 0.9 + t * 0.9, undefined, 0, 8), ['#1d1b18'], 0));
  }
  shapes.push(shape(ribbon(wave(-90, 90, shore - 1, 2.4, 11, 6), () => 3.2), BONE, 0, flat(0.15)));
  // From the farthest, still waist-deep, to the nearest, who has pennies on its eyes.
  const walkers: [number, number, number, number?][] = [
    [40, -16, 1.1, -22],
    [24, 10, 1.5, 0],
    [4, shore + 10, 2],
    [-22, 98, 3],
  ];
  for (const [x, y, s, cut] of walkers) {
    shapes.push(...drowned(x, y, s, cut));
    if (cut !== undefined) shapes.push(shape(ribbon(wave(x - 7 * s, x + 7 * s, cut, 0.6, 2, 2), () => 1.3), BONE, 0, flat(0.2)));
  }
  shapes.push(...drowned(40, 160, 5, Infinity, true));
  const lines: Point[][] = [];
  let over = glow(-30, -88, 24, 0.2);
  for (let k = 0; k < 5; k++) over += `<path d="M${num(-22 + rng.range(-8, 8))} ${num(98 + k * 6)}v${num(rng.range(2, 4))}" stroke="${PALE[1]}" stroke-width=".7" opacity=".55"/>`;
  return { shapes, lines, over };
}

/** V. Ommoth: a black sun, its corona the only warmth left, held in a mandorla of arms above the Maw. */
function sleeper(rng: Rng): Art {
  const c = at(0, -30);
  const shapes: Shape[] = [shape(WIDE(-150, 130), ['#2a1a24', '#140c16', '#07050a'], 16, { shade: (p) => Math.min(1, Math.hypot(p.x - c.x, p.y - c.y) / 120) })];
  // The Maw, turning slowly below.
  shapes.push(shape([...wave(-90, 90, 66, 1.4, 9, 10), at(90, 130), at(-90, 130)], DEPTHS.slice(2), 13, { shade: backlit(at(0, 84), 80, 0.1) }));
  // The corona: uneven black-red rays.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rng.range(-0.05, 0.05);
    const [r0, r1, w] = [38, 52 + rng.range(0, 34) * (i % 2 ? 0.6 : 1), 0.07 + rng.range(0, 0.04)];
    shapes.push(shape([at(c.x + Math.cos(a - w) * r0, c.y + Math.sin(a - w) * r0), at(c.x + Math.cos(a) * r1, c.y + Math.sin(a) * r1), at(c.x + Math.cos(a + w) * r0, c.y + Math.sin(a + w) * r0)], EMBER, 0, flat(0.15 + rng.range(0, 0.5))));
  }
  // The mandorla: two pairs of arms rising out of the Maw and meeting over the sun.
  const shade = (p: Point) => 0.35 + 0.6 * Math.min(1, Math.hypot(p.x, p.y - 110) / 230);
  for (const s of [-1, 1]) {
    const outer = armLine(at(s * 46, 120), at(s * 4, -120), s * -0.28, s * 0.9);
    const inner = armLine(at(s * 30, 120), at(s * 10, -98), s * -0.22, s * -0.8);
    shapes.push(arm(outer, 10, BRUISE, shade), arm(inner, 7, BRUISE, shade), ...eyesAlong(outer, 10, 5, -s));
  }
  // The dead sun itself, and at its lower rim the edge of an eye.
  shapes.push(shape(oval(c.x, c.y, 39, 39, undefined, 0, 36), VOID, 12, { shade: backlit(c, 39, 0.3) }));
  const e = eye(0, c.y + 26, 15, 0.55);
  shapes.push(...e.shapes);
  let over = `<circle cx="${c.x}" cy="${c.y}" r="39" fill="none" stroke="#ffcf8a" stroke-width="2.6" class="pulse"/><circle cx="${c.x}" cy="${c.y}" r="44" fill="none" stroke="#ff9a5a" stroke-width="5" opacity=".15"/>`;
  over += e.over;
  for (const [rx, ry] of [[52, 9], [34, 6], [18, 3]] as const) over += `<ellipse cx="0" cy="86" rx="${rx}" ry="${ry}" fill="none" stroke="${PALE[2]}" stroke-width="1" stroke-dasharray="${rx * 1.4} ${rx * 0.5}" opacity=".7"/>`;
  return { shapes, lines: [], over };
}


/** VI. A ghost ship under a full moon: the moon shows through her hull, and her crew are only outlines. */
function ghostPlate(rng: Rng): Art {
  const sea = 18;
  const moon = at(-20, -78);
  const shapes: Shape[] = [
    shape(WIDE(-150, sea), NIGHT, 17, { shade: (p) => Math.min(1, Math.hypot(p.x - moon.x, p.y - moon.y) / 130) }),
    shape(oval(moon.x, moon.y, 30, 30, undefined, 0, 30), BONE, 9, { shade: backlit(moon, 30, 0.1) }),
    shape(WIDE(sea, 130), DEPTHS.slice(2), 17, { shade: towards(sea, 130) }),
  ];
  const lines: Point[][] = [];
  for (let y = sea + 10; y < 92; y += 12 + rng.range(-2, 2)) lines.push(wave(-60, 60, y, 1.2, 6 + rng.range(0, 3)));
  // The hull, glass you can see through, so the moon's light falls on the water beneath it.
  shapes.push(shape([at(-52, -8), at(48, -14), at(60, -20), at(44, 6), at(30, sea), at(-38, sea), at(-50, 4)], PALE, 9, { shade: (p) => 0.35 + (p.y + 14) / 60 }));
  for (const x of [-30, -10, 10, 30]) shapes.push(shape(rect(x - 2.4, -2, 4.8, 4), VOID, 0));
  // Two masts, and sails in rags.
  for (const [x, top] of [[-16, -110], [22, -96]] as const) {
    shapes.push(shape(rect(x - 1.6, top, 3.2, -8 - top), SHROUD, 0, flat(0.5)));
    for (let k = 0; k < 2; k++) {
      const y0 = top + 10 + k * 34;
      shapes.push(shape([at(x - 22, y0), at(x + 22, y0), at(x + 20, y0 + 26), at(x + 8, y0 + 22), at(x - 4, y0 + 28), at(x - 20, y0 + 24)], PALE, 0, flat(0.4 + k * 0.2)));
    }
  }
  // The crew at the rail: outlines and nothing else.
  let over = glow(moon.x, moon.y, 46, 0.35);
  for (const x of [-34, -20, 6, 30]) over += `<path d="M${x} -12v-10a3 3 0 0 1 6 0v10" fill="none" stroke="${GLOW}" stroke-width=".9" opacity=".8"/><circle cx="${x + 3}" cy="-27" r="3" fill="none" stroke="${GLOW}" stroke-width=".9" opacity=".8"/>`;
  return { shapes, lines, over };
}

/** VII. The Widow's Wake, bow on, towering over the viewer: a wall of tarred planks, gunports lit green, a figurehead in mourning. */
function galleonPlate(rng: Rng, doom: number): Art {
  const sea = 56;
  const shapes: Shape[] = [shape(WIDE(-150, sea), DUSK, 17, { shade: (p) => (sea - p.y) / 160 }), shape(WIDE(sea, 130), DEPTHS.slice(1), 17, { shade: towards(sea, 130) })];
  const lines: Point[][] = [];
  for (let y = sea + 9; y < 92; y += 11 + rng.range(-2, 2)) lines.push(wave(-60, 60, y, 1.4, 6 + rng.range(0, 3)));
  // The hull, flaring out above the waterline.
  shapes.push(shape([at(-14, sea), at(14, sea), at(46, -10), at(52, -40), at(-52, -40), at(-46, -10)], TAR, 13, { shade: backlit(at(0, 10), 70, 0.5) }));
  shapes.push(shape([at(-58, -40), at(58, -40), at(54, -62), at(-54, -62)], TAR, 8, flat(0.7)));
  // Three tiers of gunports, more lit the higher doom has climbed.
  let over = '';
  const lit = 2 + Math.floor(doom / 4);
  let n = 0;
  for (const [y, w] of [[-52, 44], [-26, 38], [0, 28]] as const) {
    for (let k = -2; k <= 2; k++) {
      const x = (k * w) / 2.2;
      const on = n++ < lit;
      shapes.push(shape(rect(x - 3.2, y - 3, 6.4, 6), on ? [GLOW, '#7be0a0'] : VOID, 0, flat(0.2)));
      if (on) over += glow(x, y, 7, 0.4);
    }
  }
  // The figurehead: a widow, veiled, her hands folded.
  shapes.push(shape([at(-6, 30), at(6, 30), at(9, 6), at(0, -2), at(-9, 6)], BONE, 0, { shade: backlit(at(0, 14), 16, 0.2) }));
  shapes.push(shape([at(-10, 8), at(0, -6), at(10, 8), at(6, 20), at(-6, 20)], SHROUD, 0, flat(0.6)));
  // Masts and black sails against the dusk.
  for (const x of [-30, 0, 30]) {
    shapes.push(shape(rect(x - 1.8, -132, 3.6, 70), TAR, 0, flat(0.6)));
    shapes.push(shape([at(x - 20, -120), at(x + 20, -120), at(x + 22, -96), at(x - 22, -96)], SHROUD, 0, flat(0.35)));
    shapes.push(shape([at(x - 24, -92), at(x + 24, -92), at(x + 26, -68), at(x - 26, -68)], SHROUD, 0, flat(0.5)));
  }
  over += glow(0, -134, 12, 0.6);
  return { shapes, lines, over };
}

/** VIII. A Tidecaller's white boat off a little island, the priests singing, the sea already over the doorsteps. */
function tidecallerPlate(rng: Rng): Art {
  const sea = 20;
  const shapes: Shape[] = [shape(WIDE(-150, sea), DUSK, 17, { shade: (p) => (sea - p.y) / 140 }), shape(WIDE(sea, 130), DEPTHS, 17, { shade: fromBelow(0, 140, 220) })];
  const lines: Point[][] = [];
  // The island going under: a roof and a chimney, the water to the eaves.
  shapes.push(shape([at(10, sea), at(30, sea - 22), at(50, sea)], ['#c06a5a', '#8a4a4a', '#4f2f3a'], 0, flat(0.35)));
  shapes.push(shape(rect(38, sea - 30, 5, 14), STONE, 0, flat(0.5)));
  shapes.push(shape([at(-60, sea), at(-46, sea - 10), at(-30, sea)], ROCK, 0, flat(0.5)));
  // The house beneath the surface, lit from below.
  shapes.push(shape(rect(12, sea + 2, 36, 30), PALE, 7, { shade: (p) => 0.2 + (p.y - sea) / 60 }));
  for (const x of [18, 34]) shapes.push(shape(rect(x, sea + 10, 7, 8), VOID, 0));
  for (let y = sea + 10; y < 92; y += 12 + rng.range(-2, 2)) lines.push(wave(-60, 8, y, 1, 5 + rng.range(0, 3)));
  // The boat: a white hull with a shell for a prow.
  shapes.push(shape([at(-48, sea - 6), at(-2, sea - 6), at(6, sea - 20), at(10, sea - 14), at(2, sea + 4), at(-44, sea + 4)], BONE, 8, flat(0.15)));
  shapes.push(shape(oval(6, sea - 20, 6, 8, undefined, 0, 14), PALE, 0, flat(0.1)));
  // Three priests, robed in white, singing.
  let over = '';
  for (const x of [-38, -26, -14]) {
    shapes.push(shape([at(x - 4, sea - 6), at(x - 3, sea - 24), at(x, sea - 30), at(x + 3, sea - 24), at(x + 4, sea - 6)], PALE, 0, flat(0.3)));
    over += `<path d="M${x} ${sea - 34}q6 -8 12 -4t12 -6" fill="none" stroke="${GLOW}" stroke-width=".9" opacity=".7" class="pulse"/>`;
  }
  over += glow(-26, sea - 30, 26, 0.35);
  return { shapes, lines, over };
}

const BUILD: Record<PlateKind, (rng: Rng, doom: number) => Art> = {
  cultist: choir, kraken, shrine, drowned: drownedPlate, sleeper, ghost: ghostPlate, galleon: galleonPlate, tidecaller: tidecallerPlate,
};
const SEED: Record<PlateKind, number> = { cultist: 11, kraken: 41, shrine: 51, drowned: 61, sleeper: 71, ghost: 81, galleon: 91, tidecaller: 101 };

// --- The window.

/** The window's outline, `d` in from the glass (negative is outward), bottom left round to bottom right. */
function outline(d: number): Point[] {
  const r = ARC - d;
  const top = Math.acos(-ARC_X / r);
  const side = Array.from({ length: 6 }, (_, i) => at(-HALF + d, FOOT - ((FOOT - SPRING) * i) / 5));
  const arc = Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI + ((top - Math.PI) * (i + 1)) / 8;
    return at(ARC_X + Math.cos(a) * r, SPRING - Math.sin(a) * r);
  });
  const left = [...side, ...arc];
  return [...left, ...left.slice(0, -1).reverse().map((p) => at(-p.x, p.y))];
}

/** Cracks that run in from the frame, one for every three points of doom. */
function cracks(doom: number, rng: Rng): string {
  const edge = outline(0);
  let d = '';
  for (let k = 0; k < Math.floor(doom / 3); k++) {
    const i = rng.int(1, edge.length - 2);
    let p = edge[i]!;
    let angle = Math.atan2(-10 - p.y, -p.x) + rng.range(-0.5, 0.5);
    d += `M${num(p.x)} ${num(p.y)}`;
    for (let s = 0; s < rng.int(4, 7); s++) {
      angle += rng.range(-0.7, 0.7);
      p = at(p.x + Math.cos(angle) * rng.range(6, 14), p.y + Math.sin(angle) * rng.range(6, 14));
      d += `L${num(p.x)} ${num(p.y)}`;
      if (rng.next() < 0.25) d += `l${num(rng.range(-8, 8))} ${num(rng.range(-8, 8))}M${num(p.x)} ${num(p.y)}`;
    }
  }
  return d ? `<path d="${d}" fill="none" stroke="#e2efd8" stroke-width=".6" opacity=".5" transform="translate(.7 .7)"/><path d="${d}" fill="none" stroke="${LEAD}" stroke-width="1.4" stroke-linejoin="round"/>` : '';
}

/** The whole plate, for a viewBox of PLATE_VIEWBOX. Darkens and cracks as `doom` rises. */
function build(kind: PlateKind, doom: number): string {
  const rng = createRng(SEED[kind]);
  const art = BUILD[kind](rng, doom);
  const glass = outline(0);
  let inner = art.shapes.map((s) => shards(s, rng)).join('');
  for (const l of art.lines) inner += `<path d="M${l.map((p) => `${num(p.x)} ${num(p.y)}`).join('L')}" fill="none" stroke="${LEAD}" stroke-width="1.5" stroke-linecap="round"/>`;
  inner += art.over + cracks(doom, createRng(SEED[kind] + 99));

  let out =
    `<defs><linearGradient id="pane" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#050818" stop-opacity=".45"/></linearGradient>` +
    `<radialGradient id="plate-glow"><stop offset="0" stop-color="${GLOW}" stop-opacity=".8"/><stop offset="1" stop-color="${GLOW}" stop-opacity="0"/></radialGradient>` +
    `<clipPath id="plate-window"><path d="${polygon(glass)}"/></clipPath></defs>`;
  out += `<g clip-path="url(#plate-window)">${inner}</g>`;

  // The frame: beads of verdigris and bruise, the lead greener the closer the Sleeper is to waking.
  const outer = outline(-9);
  const rot = Math.min(1, doom / 15) * 0.45;
  for (let i = 0; i < glass.length - 1; i++) {
    const bead = [outer[i]!, outer[i + 1]!, glass[i + 1]!, glass[i]!];
    out += pane(polygon(bead), mix(i % 2 ? '#3a2b48' : '#2f5a4c', '#6f9c84', rot), 1.6);
  }
  const apex = outer[13]!;
  out += pane(polygon(oval(0, apex.y + 5, 5, 5, undefined, 0, 14)), '#7be0a0', 1.6);
  out += `<path d="${polygon(glass)}" fill="none" stroke="${LEAD}" stroke-width="3.4" stroke-linejoin="round"/><path d="M${outer.map((p) => `${num(p.x)} ${num(p.y)}`).join('L')}" fill="none" stroke="${LEAD}" stroke-width="3.4" stroke-linejoin="round"/>`;

  // The sill, with the plate's number and name let into it.
  const plate = PLATES[kind];
  out += pane(polygon(rect(-HALF - 12, FOOT, 2 * HALF + 24, 34)), '#1c1a24', 3.4);
  out +=
    `<text x="0" y="${FOOT + 15}" text-anchor="middle" font-family="'IM Fell English', Georgia, serif" font-size="9" letter-spacing="2" fill="${BONE[2]}">PL. ${plate.numeral}</text>` +
    `<text x="0" y="${FOOT + 28}" text-anchor="middle" font-family="'IM Fell English', Georgia, serif" font-size="11.5" letter-spacing="2.4" fill="${BONE[0]}">${plate.caption}</text>`;
  return out;
}

export const PLATE_VIEWBOX = '-82 -140 164 268';

const made = new Map<string, string>();

/** A plate, built once for each kind and each stage of cracking. */
export function drawPlate(kind: PlateKind, doom: number): string {
  const d = Math.max(0, Math.min(15, Math.round(doom)));
  const key = `${kind}:${d}`;
  if (!made.has(key)) made.set(key, build(kind, d));
  return made.get(key)!;
}
