import '@fontsource/im-fell-english/400.css';
import './page.css';
import { hexDisc, type Hex } from '../../src/engine/hex';
import { createRng, hashSeed } from '../../src/engine/rng';
import { boundsOf, hexToPoint } from '../../src/render/layout';
import { TILE_DEFS } from '../../src/render/tiles';
import { LEGACY_DEFS } from '../rock-lab/legacy-water';
import { SEA_ONLY, SUBJECTS, type Scene } from '../rock-lab/scenes';
import { glass, glassScene } from '../rock-lab/styles/glass';
import { painted, paintScene } from '../rock-lab/styles/painted';

const $ = (id: string) => document.getElementById(id)!;
const STYLES = [
  { id: 'glass', name: 'Stained glass', rock: glass, scene: glassScene },
  { id: 'paint', name: 'Painted swirl', rock: painted, scene: paintScene },
] as const;
type Kind = (typeof SUBJECTS)[number]['id'] | 'rock' | 'sea';
const ALL: { id: Kind; name: string }[] = [{ id: 'rock', name: 'Lone rock' }, ...SUBJECTS];
const MAP: Record<string, Kind> = {
  '0,0': 'port', '0,-2': 'storm', '2,-2': 'skull', '-2,0': 'atoll', '2,0': 'plateau',
  '0,2': 'rock', '-2,2': 'shallow', '1,0': 'sloop', '-1,-1': 'galleon',
};

let seed = 11;
let job = 0;

function tile(style: (typeof STYLES)[number], hex: Hex, kind: Kind): string {
  const center = hexToPoint(hex);
  const rng = createRng(hashSeed(seed, hex.q, hex.r));
  if (kind === 'rock') return style.rock.draw(center, rng, true);
  let scene: Scene = SEA_ONLY;
  if (kind !== 'sea') {
    const subject = SUBJECTS.find((s) => s.id === kind)!;
    scene = subject.make(createRng(hashSeed(seed, 99, hex.q, hex.r)));
  }
  return style.scene(center, rng, scene);
}

/** Runs the queued drawing a few tiles per frame, so the page never freezes. */
function draw() {
  const mine = ++job;
  const tasks: (() => void)[] = [];
  for (const k of ALL) {
    for (const s of STYLES) tasks.push(() => ($(`${k.id}-${s.id}`).innerHTML = tile(s, { q: 0, r: 0 }, k.id)));
  }
  const hexes = hexDisc(2);
  const b = boundsOf(hexes);
  for (const s of STYLES) {
    const svg = $(`map-${s.id}`);
    svg.setAttribute('viewBox', `${b.minX} ${b.minY} ${b.maxX - b.minX} ${b.maxY - b.minY}`);
    svg.innerHTML = hexes.map((h) => { const p = hexToPoint(h); return `<g transform="translate(${p.x} ${p.y})"></g>`; }).join('');
    hexes.forEach((h, i) => tasks.push(() => ((svg.children[i] as Element).innerHTML = tile(s, h, MAP[`${h.q},${h.r}`] ?? 'sea'))));
  }
  const work = () => {
    if (mine !== job) return;
    const start = performance.now();
    while (tasks.length && performance.now() - start < 30) tasks.shift()!();
    if (tasks.length) requestAnimationFrame(work);
  };
  work();
}

$('defs').innerHTML = TILE_DEFS + LEGACY_DEFS + (glass.defs ?? '');
$('pairs').innerHTML = ALL.map(
  (k) =>
    `<section><h3>${k.name}</h3><div class="pair">` +
    STYLES.map((s) => `<svg id="${k.id}-${s.id}" viewBox="-101 -88 202 176" role="img" aria-label="${k.name}, ${s.name}"></svg>`).join('') +
    `</div></section>`,
).join('');
$('reroll').addEventListener('click', () => {
  seed = (seed * 31 + 17) % 999_983;
  draw();
});
draw();
