import type { FactionId } from '../engine/factions';
import { LEAD } from './glass/glass';

/** Facet colours, lit to shaded. */
const GLASS: Record<FactionId | 'deep', readonly string[]> = {
  deep: ['#3a4a44', '#26332e', '#18211d', '#0c120f'],
  lantern: ['#5a6fd0', '#3d4da8', '#2b3784', '#1d2560'],
  tithe: ['#f0605a', '#cf3340', '#a0202f', '#6e1526'],
  archive: ['#5fc4c4', '#2f9a9e', '#1f7178', '#134a52'],
  leviathan: ['#6fa08a', '#4a7d68', '#33594a', '#1f3a30'],
};
const GOLD = ['#fff0c0', '#ffd27a', '#e8a447', '#b5742c'];
/** The Deep's hits glow its own sickly green. */
const GREEN = ['#d8ffe4', '#9cf0b8', '#5cc488', '#2f7e56'];

const FACETS = ['M24 3 12 28 24 35 36 28Z', 'M24 3 3 22v7l9-1Z', 'M24 3 45 22v7l-9-1Z', 'M3 29l9-1 12 7v11Z', 'M45 29l-9-1-12 7v11Z'];
const SHADE = [0, 1, 2, 2, 3];

/** A ten-sided die in leaded glass showing `value`, for a 48 x 48 box. It turns gold on a hit. */
export function drawDie(faction: FactionId | 'deep', value: number, hit: boolean): string {
  const colors = hit ? (faction === 'deep' ? GREEN : GOLD) : GLASS[faction];
  return (
    FACETS.map((d, i) => `<path d="${d}" fill="${colors[SHADE[i]!]}" stroke="${LEAD}" stroke-width="1.8" stroke-linejoin="round"/>`).join('') +
    `<path d="M22 9 14.5 26" stroke="#fff" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round"/>` +
    `<text x="24" y="28" text-anchor="middle" font-family="'Times New Roman', 'Noto Serif', serif" font-weight="700" font-size="${value === 10 ? 13 : 16}" fill="${hit ? (faction === 'deep' ? '#0c2a1a' : '#4a2340') : '#fff6e6'}">${value}</text>`
  );
}
