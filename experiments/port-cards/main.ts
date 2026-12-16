import '@fontsource/im-fell-english/400.css';
import '../wood-ships/page.css';
import './page.css';
import { hexDisc, type Hex } from '../../src/engine/hex';
import type { Terrain } from '../../src/engine/map';
import { drawCard } from '../../src/render/cards';
import { boundsOf, hexToPoint } from '../../src/render/layout';
import { drawPort, drawShip } from '../../src/render/ship';
import { drawTile, TILE_DEFS } from '../../src/render/tiles';

const $ = (id: string) => document.getElementById(id)!;
const tile = (hex: Hex, terrain: Terrain) => drawTile({ hex, terrain }, 5);
const defs = `<defs>${TILE_DEFS}</defs>`;

$('ports').innerHTML = (['lantern', 'tithe'] as const)
  .map((f) => `<figure><svg viewBox="-101 -88 202 176" role="img" aria-label="Port of ${f}">${defs}${tile({ q: 3, r: 3 }, 'sea')}<g transform="scale(1.7)">${drawPort(f)}</g></svg><figcaption>${f === 'lantern' ? 'Lantern Fleet' : 'Red Tithe'} port</figcaption></figure>`)
  .join('');

const board: Record<string, Terrain> = { '0,0': 'temple', '0,-1': 'haunted', '1,0': 'jungle', '-1,1': 'beach', '-1,0': 'kelp' };
const hexes = hexDisc(1);
const b = boundsOf(hexes);
const put = (hex: Hex, svg: string) => { const p = hexToPoint(hex); return `<g transform="translate(${p.x} ${p.y})">${svg}</g>`; };
$('board').setAttribute('viewBox', `${b.minX} ${b.minY - 20} ${b.maxX - b.minX} ${b.maxY - b.minY + 20}`);
$('board').innerHTML = hexes.map((h) => put(h, tile(h, board[`${h.q},${h.r}`] ?? 'sea'))).join('') +
  put({ q: 0, r: 1 }, `<g transform="translate(-26 0)">${drawPort('lantern')}</g><g transform="translate(30 10)">${drawShip('lantern')}</g>`) +
  put({ q: 1, r: -1 }, drawShip('tithe'));
$('cards').innerHTML = Array.from({ length: 7 }, (_, i) => `<svg viewBox="0 0 100 170" role="img" aria-label="Card ${i + 1}">${drawCard({ id: i + 1 })}</svg>`).join('');
