import '@fontsource/im-fell-english/400.css';
import './page.css';
import { hexDisc, type Hex } from '../../src/engine/hex';
import { createRng, hashSeed } from '../../src/engine/rng';
import { boundsOf, hexToPoint } from '../../src/render/layout';
import { TILE_DEFS } from '../../src/render/tiles';
import { LEGACY_DEFS } from '../rock-lab/legacy-water';
import { MEDAL_DEFS, medallionTile, SUBJECTS } from '../rock-lab/medallions';
import { METAL_DEFS, SHIPS } from '../rock-lab/metal';
import { glass } from '../rock-lab/styles/glass';

type Kind = (typeof SUBJECTS)[number]['id'] | 'sea';
const $ = (id: string) => document.getElementById(id)!;
const BOARD: Record<string, Kind> = {
  '0,-2': 'haunted', '2,-2': 'jungle', '-2,0': 'kelp', '2,0': 'wreck', '0,0': 'temple',
  '-1,2': 'beach', '1,1': 'ruins', '-2,1': 'shallows',
};
const FLEET: Record<string, (typeof SHIPS)[number]['id']> = { '1,-1': 'galleon', '-1,-1': 'sloop' };

let seed = 5;
let job = 0;

function tile(hex: Hex, kind: Kind): string {
  const rng = createRng(hashSeed(seed, hex.q, hex.r));
  const subject = SUBJECTS.find((s) => s.id === kind);
  return medallionTile(hexToPoint(hex), rng, subject ? subject.make(createRng(hashSeed(seed, 7, hex.q, hex.r))) : null);
}
const ship = (id: string, scale: number) => `<g transform="translate(0 -4) scale(${scale})">${SHIPS.find((s) => s.id === id)!.draw()}</g>`;

function draw() {
  const mine = ++job;
  const tasks: (() => void)[] = SUBJECTS.map((s) => () => ($(`t-${s.id}`).innerHTML = tile({ q: 0, r: 0 }, s.id)));
  for (const s of SHIPS) tasks.push(() => ($(`p-${s.id}`).innerHTML = tile({ q: 3, r: 3 }, 'sea') + ship(s.id, 0.84)));
  const hexes = hexDisc(2);
  const b = boundsOf(hexes);
  const map = $('map');
  map.setAttribute('viewBox', `${b.minX} ${b.minY} ${b.maxX - b.minX} ${b.maxY - b.minY}`);
  map.innerHTML = hexes.map((h) => { const p = hexToPoint(h); return `<g transform="translate(${p.x} ${p.y})"></g>`; }).join('') + '<g id="fleet"></g>';
  hexes.forEach((h, i) => tasks.push(() => ((map.children[i] as Element).innerHTML = tile(h, BOARD[`${h.q},${h.r}`] ?? 'sea'))));
  tasks.push(() => {
    $('fleet').innerHTML = Object.entries(FLEET)
      .map(([key, id]) => { const [q, r] = key.split(',').map(Number); const p = hexToPoint({ q: q!, r: r! }); return `<g transform="translate(${p.x} ${p.y})">${ship(id, 0.8)}</g>`; })
      .join('');
  });
  const work = () => {
    if (mine !== job) return;
    const start = performance.now();
    while (tasks.length && performance.now() - start < 30) tasks.shift()!();
    if (tasks.length) requestAnimationFrame(work);
  };
  work();
}

$('defs').innerHTML = TILE_DEFS + LEGACY_DEFS + (glass.defs ?? '') + MEDAL_DEFS + METAL_DEFS;
$('tiles').innerHTML = SUBJECTS.map((s) => `<figure><svg id="t-${s.id}" viewBox="-101 -88 202 176" role="img" aria-label="${s.name}"></svg><figcaption>${s.name}</figcaption></figure>`).join('');
$('pieces').innerHTML = SHIPS.map((s) => `<figure><svg id="p-${s.id}" viewBox="-101 -88 202 176" role="img" aria-label="${s.name} standing on a sea tile"></svg><figcaption>${s.name}</figcaption></figure>`).join('');
$('reroll').addEventListener('click', () => {
  seed = (seed * 31 + 17) % 999_983;
  draw();
});
draw();
