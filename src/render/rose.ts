import type { FactionId } from '../engine/factions';
import { createRng } from '../engine/rng';
import { mix } from './glass/color';
import { LEAD, seaPanes } from './glass/glass';
import { drawShip } from './ship';
import { EDGE } from './ships/wood';
import { num } from './shapes';

/** Sky colours from the horizon outward. */
const SKY = {
  dawn: ['#fff3cf', '#ffd27f', '#f79a5c', '#d9577a', '#7a3d86'],
  night: ['#93a7cf', '#5263a3', '#333d7c', '#222758', '#15183a'],
};
const RINGS = [0, 26, 48, 72, 98, 130];
const RAYS = 22;
/** Where the sea meets the sky. */
const HORIZON = 24;

/**
 * A round window in a wooden frame: the faction's ship sailing into the dawn,
 * or going down at night. For a viewBox of -110 -110 220 220. Needs the map's defs.
 */
export function roseWindow(faction: FactionId, mood: keyof typeof SKY): string {
  const rng = createRng(mood === 'dawn' ? 5 : 9);
  const at = (ray: number, r: number) => {
    const a = ((ray % RAYS) / RAYS) * Math.PI * 2;
    return `${num(Math.cos(a) * r)} ${num(HORIZON + Math.sin(a) * r)}`;
  };
  let sky = '';
  for (let ring = 0; ring < SKY[mood].length; ring++) {
    const [inner, outer] = [RINGS[ring]!, RINGS[ring + 1]!];
    // Outer panes sit half a step round, like brickwork.
    const turn = ring % 2 ? 0.5 : 0;
    for (let ray = 0; ray < RAYS; ray++) {
      const color = mix(SKY[mood][ring]!, rng.next() < 0.5 ? '#ffffff' : '#1a1440', rng.range(0, 0.16));
      const [a, b] = [ray + turn, ray + 1 + turn];
      sky += `<path d="M${at(a, inner)}L${at(a, outer)} ${at(b, outer)} ${at(b, inner)}Z" fill="${color}"/>`;
    }
  }
  const ship =
    mood === 'dawn'
      ? `<g transform="translate(0 -8) scale(1.55)">${drawShip(faction)}</g>`
      : `<g transform="translate(-6 20) rotate(-38) scale(1.45)">${drawShip(faction)}</g>`;
  return (
    `<clipPath id="rose-${mood}"><circle r="97"/></clipPath>` +
    `<clipPath id="rose-sea-${mood}"><path d="M-110 ${HORIZON}q14-7 28 0t28 0 28 0 28 0 28 0 28 0 28 0 28 0V110H-110Z"/></clipPath>` +
    `<g clip-path="url(#rose-${mood})">` +
    `<g stroke="${LEAD}" stroke-width="1.8" stroke-linejoin="round">${sky}</g>${ship}` +
    `<g clip-path="url(#rose-sea-${mood})">${seaPanes({ x: 0, y: 0 })}</g>` +
    `<path d="M-110 ${HORIZON}q14-7 28 0t28 0 28 0 28 0 28 0 28 0 28 0 28 0" fill="none" stroke="${LEAD}" stroke-width="3"/></g>` +
    `<circle r="101" fill="none" stroke="${EDGE}" stroke-width="13"/><circle r="101" fill="none" stroke="url(#w-walnut)" stroke-width="10"/>` +
    `<circle r="97.5" fill="none" stroke="#e6b155" stroke-width="1.4"/>`
  );
}
