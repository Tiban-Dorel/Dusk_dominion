import '@fontsource/im-fell-english/400.css';
import './lab.css';
import { hexDisc, type Hex } from '../../src/engine/hex';
import { createRng, hashSeed } from '../../src/engine/rng';
import { boundsOf, hexToPoint } from '../../src/render/layout';
import { TILE_DEFS } from '../../src/render/tiles';
import { LEGACY_DEFS } from '../rock-lab/legacy-water';
import type { Style } from './kit';
import { engraving } from './styles/engraving';
import { facet } from './styles/facet';
import { glass } from './styles/glass';
import { painted } from './styles/painted';
import { paper } from './styles/paper';
import { pixel, relief } from './styles/relief';
import { woodblock } from './styles/woodblock';

const STYLES: readonly Style[] = [facet, woodblock, paper, engraving, glass, painted, relief, pixel];
const ROCKS = ['0,0', '2,-2', '-2,1', '0,2', '-1,-1'];
const $ = (id: string) => document.getElementById(id)!;

let seed = 7;
let mapJob = 0;
let current = STYLES.find((s) => s.id === location.hash.slice(1)) ?? STYLES[0]!;

const tile = (style: Style, hex: Hex, rock: boolean) =>
  style.draw(hexToPoint(hex), createRng(hashSeed(seed, hex.q, hex.r)), rock);

function drawTiles() {
  for (const s of STYLES) {
    $(`tile-${s.id}`).innerHTML = tile(s, { q: 0, r: 0 }, true);
  }
}

function drawMap() {
  const hexes = hexDisc(2);
  const b = boundsOf(hexes);
  $('map').setAttribute('viewBox', `${b.minX} ${b.minY} ${b.maxX - b.minX} ${b.maxY - b.minY}`);
  $('map').innerHTML = hexes
    .map((h) => {
      const p = hexToPoint(h);
      return `<g transform="translate(${p.x} ${p.y})"></g>`;
    })
    .join('');
  // Fill in a few tiles per frame, so slow styles never freeze the page.
  const slots = [...$('map').children];
  const style = current;
  const job = ++mapJob;
  let next = 0;
  const work = () => {
    if (job !== mapJob) return;
    const start = performance.now();
    while (next < hexes.length && performance.now() - start < 30) {
      const h = hexes[next]!;
      slots[next++]!.innerHTML = tile(style, h, ROCKS.includes(`${h.q},${h.r}`));
    }
    if (next < hexes.length) requestAnimationFrame(work);
  };
  work();
  $('map-name').textContent = current.name;
  for (const s of STYLES) $(`pick-${s.id}`).setAttribute('aria-pressed', String(s === current));
}

$('defs').innerHTML = TILE_DEFS + LEGACY_DEFS + STYLES.map((s) => s.defs ?? '').join('');
$('tiles').innerHTML = STYLES.map(
  (s) =>
    `<button id="pick-${s.id}"><svg id="tile-${s.id}" viewBox="-101 -88 202 176" role="img" aria-label="${s.name} rock tile"></svg>` +
    `<b>${s.name}</b><span>${s.how}</span></button>`,
).join('');
for (const s of STYLES) {
  $(`pick-${s.id}`).addEventListener('click', () => {
    current = s;
    history.replaceState(null, '', `#${s.id}`);
    drawMap();
    $('board').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
}
$('reroll').addEventListener('click', () => {
  seed = (seed * 31 + 17) % 999_983;
  drawTiles();
  drawMap();
});
drawTiles();
drawMap();
