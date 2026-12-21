/** Axial hex coordinates. Nothing here knows about pixels: see render/layout.ts. */
export interface Hex {
  readonly q: number;
  readonly r: number;
}

/** The middle of every map. */
export const CENTER: Hex = { q: 0, r: 0 };

const DIRECTIONS: readonly Hex[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

export const hexKey = ({ q, r }: Hex): string => `${q},${r}`;

export const sameHex = (a: Hex, b: Hex): boolean => a.q === b.q && a.r === b.r;

/** Whether `hex` is among `hexes`. */
export const includesHex = (hexes: readonly Hex[], hex: Hex | undefined): boolean => !!hex && hexes.some((h) => sameHex(h, hex));

/** The hexes without repeats, in the order they first appear. */
export const uniqueHexes = (hexes: readonly Hex[]): Hex[] => [...new Map(hexes.map((h) => [hexKey(h), h])).values()];

export const hexNeighbors = ({ q, r }: Hex): Hex[] =>
  DIRECTIONS.map((d) => ({ q: q + d.q, r: r + d.r }));

export const hexDistance = (a: Hex, b: Hex): number => {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
};

/** Every hex within `radius` steps of the origin. */
export function hexDisc(radius: number): Hex[] {
  const out: Hex[] = [];
  for (let q = -radius; q <= radius; q++) {
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) {
      out.push({ q, r });
    }
  }
  return out;
}

/** Rounds fractional axial coordinates to the hex that contains them. */
export function hexRound(q: number, r: number): Hex {
  const s = -q - r;
  let rq = Math.round(q);
  let rr = Math.round(r);
  const rs = Math.round(s);
  const dq = Math.abs(rq - q);
  const dr = Math.abs(rr - r);
  const ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return { q: rq + 0, r: rr + 0 }; // + 0 turns -0 into 0
}
