import '@fontsource/im-fell-english/400.css';
import './page.css';
import { hexDisc, type Hex } from '../../src/engine/hex';
import { createRng, hashSeed } from '../../src/engine/rng';
import { boundsOf, hexToPoint } from '../../src/render/layout';
import { TILE_DEFS } from '../../src/render/tiles';
import { LEGACY_DEFS } from '../rock-lab/legacy-water';
import { MEDAL_DEFS, medallionTile, SUBJECTS } from '../rock-lab/medallions';
import { glass } from '../rock-lab/styles/glass';
import { DESIGNS, WOOD_DEFS, woodShip } from '../rock-lab/wood';

const $ = (id: string) => document.getElementById(id)!;
const SEED = 5;
const BOARD: Record<string, string> = { '0,0': 'temple', '0,-1': 'haunted', '1,0': 'jungle', '-1,1': 'beach', '-1,0': 'kelp' };
const FLEET: Record<string, 'sloop' | 'galleon'> = { '1,-1': 'galleon', '0,1': 'sloop' };

const tile = (hex: Hex, kind?: string) => {
  const subject = SUBJECTS.find((s) => s.id === kind);
  return medallionTile(hexToPoint(hex), createRng(hashSeed(SEED, hex.q, hex.r)), subject ? subject.make(createRng(hashSeed(SEED, 7, hex.q, hex.r))) : null);
};
const sea = tile({ q: 3, r: 3 });
const placed = (svg: string) => `<g transform="translate(0 -2) scale(.8)">${svg}</g>`;

$('defs').innerHTML = TILE_DEFS + LEGACY_DEFS + (glass.defs ?? '') + MEDAL_DEFS + WOOD_DEFS;
$('designs').innerHTML = DESIGNS.map(
  (d, i) =>
    `<section><h3>${String.fromCharCode(65 + i)}. ${d.name}</h3><p>${d.note}</p><div class="pair">` +
    (['sloop', 'galleon'] as const).map((k) => `<svg viewBox="-101 -88 202 176" role="img" aria-label="${d.name} ${k}">${sea}${placed(woodShip(d, k))}</svg>`).join('') +
    `</div></section>`,
).join('');

const hexes = hexDisc(1);
const b = boundsOf(hexes);
const map = $('map');
map.setAttribute('viewBox', `${b.minX} ${b.minY - 20} ${b.maxX - b.minX} ${b.maxY - b.minY + 20}`);
const ground = hexes.map((h) => { const p = hexToPoint(h); return `<g transform="translate(${p.x} ${p.y})">${tile(h, BOARD[`${h.q},${h.r}`])}</g>`; }).join('');
function show(id: string) {
  const design = DESIGNS.find((d) => d.id === id) ?? DESIGNS[0];
  map.innerHTML = ground + Object.entries(FLEET).map(([key, kind]) => {
    const [q, r] = key.split(',').map(Number);
    const p = hexToPoint({ q: q!, r: r! });
    return `<g transform="translate(${p.x} ${p.y})">${placed(woodShip(design, kind))}</g>`;
  }).join('');
  for (const d of DESIGNS) $(`pick-${d.id}`).setAttribute('aria-pressed', String(d === design));
  try { history.replaceState(null, '', `#${design.id}`); } catch { /* the frame may refuse */ }
}
$('pick').innerHTML = DESIGNS.map((d, i) => `<button id="pick-${d.id}">${String.fromCharCode(65 + i)}. ${d.name}</button>`).join('');
for (const d of DESIGNS) $(`pick-${d.id}`).addEventListener('click', () => show(d.id));
show(location.hash.slice(1));
