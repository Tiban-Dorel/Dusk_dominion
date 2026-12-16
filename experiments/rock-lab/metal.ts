import { num, polygon } from '../../src/render/shapes';
import { galleon, sloop, type Scene } from './scenes';

/**
 * Ships as cast-metal figurines standing on the glass board: one alloy each,
 * a little enamel, a base plate and a cast shadow.
 */
const METALS = {
  brass: { body: ['#fff4c8', '#e6b155', '#a06a22', '#4a2c10'], sail: ['#7a4a16', '#fff3c4', '#c88f35', '#ffe7a0', '#6a3e12'], edge: '#3a220c', trim: 'pewter' },
  pewter: { body: ['#f6f8fc', '#b3b9c9', '#636a80', '#262a3c'], sail: ['#3e4356', '#eef1f7', '#8c93a8', '#dde2ec', '#33374a'], edge: '#1a1d2b', trim: 'brass' },
} as const;
type Metal = keyof typeof METALS;

const stops = (colors: readonly string[]) =>
  colors.map((c, i) => `<stop offset="${(i / (colors.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('');

export const METAL_DEFS =
  `<filter id="piece-shadow" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="5" dy="7" stdDeviation="3.2" flood-color="#04050d" flood-opacity=".75"/></filter>` +
  (Object.keys(METALS) as Metal[])
    .map((m) =>
      `<linearGradient id="${m}-body" x1="0" y1="0" x2=".35" y2="1">${stops(METALS[m].body)}</linearGradient>` +
      `<linearGradient id="${m}-sail" x1="0" y1="0" x2="1" y2=".15">${stops(METALS[m].sail)}</linearGradient>`,
    )
    .join('') +
  `<linearGradient id="enamel-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a7a"/><stop offset=".45" stop-color="#c8283c"/><stop offset="1" stop-color="#6a1028"/></linearGradient>` +
  `<linearGradient id="enamel-black" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4660"/><stop offset=".4" stop-color="#15131f"/><stop offset="1" stop-color="#05040a"/></linearGradient>` +
  `<linearGradient id="enamel-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset="1" stop-color="#ffc24a"/></linearGradient>`;

let clips = 0;

function piece(scene: Scene, metal: Metal): string {
  const m = METALS[metal];
  const plate = `<ellipse cx="0" cy="30" rx="74" ry="11" fill="url(#${metal}-body)" stroke="${m.edge}" stroke-width="1.4"/>` +
    `<ellipse cx="0" cy="27.5" rx="70" ry="8.5" fill="url(#${metal}-body)" stroke="#ffffff" stroke-opacity=".35" stroke-width=".8"/>`;
  let parts = '';
  for (const s of scene.shapes) {
    const d = polygon(s.pts);
    const first = s.colors[0];
    const sail = s.dir === Math.PI / 2;
    const fill =
      first === '#ff8a6b' ? 'url(#enamel-red)'
      : first === '#2b2446' ? 'url(#enamel-black)'
      : first === '#fff0a8' ? 'url(#enamel-gold)'
      : first === '#ffe09a' || first === '#fff3da' ? `url(#${m.trim}-body)`
      : sail ? `url(#${metal}-sail)` : `url(#${metal}-body)`;
    parts += `<path d="${d}" fill="${fill}" stroke="${m.edge}" stroke-width="1.5" stroke-linejoin="round"/>`;
    if (sail) {
      // Cast seams across the sail.
      const ys = s.pts.map((p) => p.y);
      const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
      const id = `seam${++clips}`;
      let seams = '';
      for (let k = 1; k < 4; k++) {
        const y = top + ((bottom - top) * k) / 4;
        seams += `M-90 ${num(y)}Q0 ${num(y + 5)} 90 ${num(y)}`;
      }
      parts += `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${seams}" clip-path="url(#${id})" fill="none" stroke="${m.edge}" stroke-opacity=".55" stroke-width="1.1"/>` +
        `<path d="${seams}" clip-path="url(#${id})" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".8" transform="translate(0 1.2)"/>`;
    }
    parts += `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width=".9" transform="translate(.9 .9)" stroke-linejoin="round"/>`;
  }
  for (const l of scene.lines ?? []) {
    const d = `M${l.map((p) => `${num(p.x)} ${num(p.y)}`).join('L')}`;
    parts += `<path d="${d}" stroke="${m.edge}" stroke-width="2"/><path d="${d}" stroke="#fff" stroke-opacity=".5" stroke-width=".7"/>`;
  }
  // Rivets along the gunwale.
  for (let x = -44; x <= 40; x += 12) parts += `<circle cx="${x}" cy="${num(12 + Math.abs(x) * 0.03)}" r="1.5" fill="url(#${m.trim}-body)" stroke="${m.edge}" stroke-width=".6"/>`;
  return `<g filter="url(#piece-shadow)" fill="none">${plate}${parts}</g>`;
}

export const SHIPS = [
  { id: 'sloop', name: 'Pewter sloop', draw: () => piece(sloop(), 'pewter') },
  { id: 'galleon', name: 'Brass galleon', draw: () => piece(galleon(), 'brass') },
] as const;
