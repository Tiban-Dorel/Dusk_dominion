<script lang="ts">
  import type { FactionId } from '../engine/factions';
  import type { PlayerId, Port, Ship } from '../engine/game';
  import { CENTER, hexDistance, hexKey, type Hex } from '../engine/hex';
  import { ISLANDS, TERRAIN_NAMES, type GameMap, type Tile } from '../engine/map';
  import { COIN_ICON, CROWN } from '../render/icons';
  import { boundsOf, HEX_SIZE, hexToPoint, pointToHex, type Point } from '../render/layout';
  import { PALETTE } from '../render/palette';
  import { hexPath } from '../render/shapes';
  import { ANCHORAGE, drawPort } from '../render/ship';
  import { drawTile, TILE_DEFS } from '../render/tiles';
  import { bearing } from './bearing';
  import { clamp, fit, pan, toWorld, zoomAt, type Camera, type Insets } from './camera';
  import ShipSprite from './ShipSprite.svelte';

  interface Props {
    map: GameMap;
    ports: readonly Port[];
    ships: readonly Ship[];
    /** The player at this screen, who may only drag their own ships. */
    me: PlayerId;
    factionOf: (player: PlayerId) => FactionId;
    insets: Insets;
    selected: Tile | null;
    /** Tiles to light up as destinations. */
    targets: readonly Hex[];
    /** Whether the player can drag their ships now. */
    canGrab: boolean;
    /** The tile under whatever is being dragged. */
    hovered: Tile | null;
    /** The ship being dragged, drawn faded. */
    grabbedShip: number | null;
    /** A tap on a tile, and the ship nearest to it if the tile holds any. */
    ontap: (tile: Tile | null, ship: Ship | null) => void;
    onshipgrab: (ship: Ship, e: PointerEvent) => void;
    /** A destination chosen with the keyboard. */
    ontargetkey: (tile: Tile) => void;
  }
  let {
    map, ports, ships, me, factionOf, insets, selected, targets, canGrab, hovered, grabbedShip, ontap, onshipgrab,
    ontargetkey,
  }: Props = $props();

  /** Finger or mouse travel, in pixels, that turns a tap into a drag. */
  const TAP_SLOP = 8;
  /** Places and sizes for one, two or three ships sharing a tile. Bigger crowds form rows of three. */
  const BERTHS: readonly { scale: number; spots: readonly (readonly [number, number])[] }[] = [
    { scale: 1, spots: [[0, 0]] },
    { scale: 0.82, spots: [[-31, -5], [31, 7]] },
    { scale: 0.72, spots: [[0, -22], [-34, 12], [34, 12]] },
  ];
  /** A port stands at the top of its tile, with its ships moored below. */
  const PORT_RISE = 34;
  const MOORING = 38;
  const OUTLINE = hexPath(HEX_SIZE - 3, 7);

  let width = $state(0);
  let height = $state(0);
  /** null means "show the whole map", which also follows window resizes. */
  let moved = $state.raw<Camera | null>(null);

  const bounds = $derived(boundsOf(map.tiles.map((t) => t.hex)));
  const view = $derived({ width, height });
  const camera = $derived(moved ? clamp(moved, bounds, view) : fit(bounds, view, insets));
  const byKey = $derived(new Map(map.tiles.map((t) => [hexKey(t.hex), t])));
  const drawn = $derived(
    map.tiles.map((t) => ({ key: hexKey(t.hex), at: hexToPoint(t.hex), art: drawTile(t, map.seed) })),
  );
  /** Islands pay a coin a year to whoever has a ship there; a badge says so, ringed in the holder's colour. */
  const islands = $derived(
    map.tiles
      .filter((t) => ISLANDS.has(t.terrain))
      .map((t) => ({ key: hexKey(t.hex), at: hexToPoint(t.hex), holder: ships.find((s) => hexKey(s.hex) === hexKey(t.hex))?.owner ?? null })),
  );
  const RING: Record<FactionId, string> = { lantern: '#8fb8ff', tithe: '#ff6b5e' };
  const selectedAt = $derived(selected && hexToPoint(selected.hex));
  const targetTiles = $derived(targets.flatMap((hex) => byKey.get(hexKey(hex)) ?? []));
  const fleet = $derived(
    ships.map((ship) => {
      const tile = hexToPoint(ship.hex);
      const key = hexKey(ship.hex);
      const inPort = ports.some((p) => hexKey(p.hex) === key);
      const anchor = inPort ? { x: 0, y: MOORING } : ANCHORAGE[byKey.get(key)?.terrain ?? 'sea'];
      const moored = ships.filter((s) => hexKey(s.hex) === key);
      const { scale, spots } = BERTHS[Math.min(moored.length, BERTHS.length) - 1]!;
      const place = moored.indexOf(ship);
      const [dx, dy] = spots[place % spots.length]!;
      const row = Math.floor(place / spots.length) * 16;
      return { ship, scale, at: { x: tile.x + anchor.x + dx, y: tile.y + anchor.y + dy + row } };
    }),
  );

  export function zoom(factor: number) {
    moved = zoomAt(camera, { x: width / 2, y: height / 2 }, factor);
  }
  export function recenter() {
    moved = null;
  }

  /** The tile under a point on the page, or null if the HUD or empty space is there. */
  export function tileAt(clientX: number, clientY: number): Tile | null {
    if (!host.contains(document.elementFromPoint(clientX, clientY))) return null;
    return pick({ clientX, clientY });
  }

  const pick = (e: { clientX: number; clientY: number }) =>
    byKey.get(hexKey(pointToHex(toWorld(camera, local(e))))) ?? null;

  let host: HTMLDivElement;
  const pointers = new Map<number, Point>();
  let travel = 0;
  let multiTouch = false;

  function local(e: { clientX: number; clientY: number }): Point {
    const box = host.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }

  function onpointerdown(e: PointerEvent) {
    if (e.button !== 0) return;
    if (canGrab && pointers.size === 0) {
      const tile = pick(e);
      const ship = tile && shipNear(toWorld(camera, local(e)), tile, me);
      if (ship) return onshipgrab(ship, e);
    }
    if (pointers.size === 0) {
      travel = 0;
      multiTouch = false;
    } else {
      multiTouch = true;
    }
    pointers.set(e.pointerId, local(e));
    host.setPointerCapture(e.pointerId);
  }

  function onpointermove(e: PointerEvent) {
    const before = pointers.get(e.pointerId);
    if (!before) return;
    const now = local(e);
    const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
    pointers.set(e.pointerId, now);
    travel += Math.hypot(now.x - before.x, now.y - before.y);

    if (other) {
      // Pinch: follow the midpoint and the spread of the two fingers.
      const mid = { x: (before.x + other.x) / 2, y: (before.y + other.y) / 2 };
      const spread = (p: Point) => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
      const zoomed = zoomAt(camera, mid, spread(now) / spread(before));
      moved = pan(zoomed, (now.x - before.x) / 2, (now.y - before.y) / 2);
    } else if (travel > TAP_SLOP) {
      moved = pan(camera, now.x - before.x, now.y - before.y);
    }
  }

  function onpointerup(e: PointerEvent) {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size > 0 || multiTouch || travel > TAP_SLOP) return;
    const tile = pick(e);
    ontap(tile, tile && shipNear(toWorld(camera, local(e)), tile));
  }

  /** The whole tile counts as a tap on its ship, since ships are tiny on a phone. */
  function shipNear(point: Point, tile: Tile, owner?: PlayerId): Ship | null {
    const distance = (at: Point) => Math.hypot(at.x - point.x, at.y - point.y);
    const here = fleet.filter(
      (f) => hexKey(f.ship.hex) === hexKey(tile.hex) && (owner === undefined || f.ship.owner === owner),
    );
    here.sort((a, b) => distance(a.at) - distance(b.at));
    return here[0]?.ship ?? null;
  }

  function targetLabel(tile: Tile): string {
    const name = TERRAIN_NAMES[tile.terrain];
    if (ports.some((p) => p.owner === me && hexKey(p.hex) === hexKey(tile.hex))) return 'Your port';
    const nearest = ships
      .filter((s) => s.owner === me)
      .sort((x, y) => hexDistance(x.hex, tile.hex) - hexDistance(y.hex, tile.hex))[0];
    return nearest ? `${name}, ${bearing(nearest.hex, tile.hex)}` : name;
  }

  function onwheel(e: WheelEvent) {
    e.preventDefault();
    const pixels = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 33 : e.deltaY;
    moved = zoomAt(camera, local(e), Math.exp(-pixels * (e.ctrlKey ? 0.01 : 0.0015)));
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = 60;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => (moved = pan(camera, step, 0)),
      ArrowRight: () => (moved = pan(camera, -step, 0)),
      ArrowUp: () => (moved = pan(camera, 0, step)),
      ArrowDown: () => (moved = pan(camera, 0, -step)),
      '+': () => zoom(1.25),
      '=': () => zoom(1.25),
      '-': () => zoom(0.8),
      '0': recenter,
    };
    const action = actions[e.key];
    if (!action) return;
    e.preventDefault();
    action();
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
  class="map"
  role="application"
  aria-label="Sea map. Arrow keys pan, plus and minus zoom, zero shows the whole map."
  tabindex="0"
  bind:this={host}
  bind:clientWidth={width}
  bind:clientHeight={height}
  {onpointerdown}
  {onpointermove}
  {onpointerup}
  onpointercancel={(e) => pointers.delete(e.pointerId)}
  {onwheel}
  {onkeydown}
>
  <svg {width} {height}>
    <defs>{@html TILE_DEFS}</defs>
    {#if width > 0}
      <g transform="translate({camera.x} {camera.y}) scale({camera.scale})">
        {#each drawn as tile (tile.key)}
          <g transform="translate({tile.at.x} {tile.at.y})" aria-hidden="true">{@html tile.art}</g>
        {/each}
        <g transform="translate({hexToPoint(CENTER).x} {hexToPoint(CENTER).y - 58}) scale(.95) translate(-24 -24)" aria-hidden="true">
          {@html CROWN}
        </g>
        {#each islands as island (island.key)}
          <g transform="translate({island.at.x + 50} {island.at.y - 64})" aria-hidden="true">
            <circle r="17" fill="#0d1226d0" stroke={island.holder === null ? '#ffc48a80' : RING[factionOf(island.holder)]} stroke-width={island.holder === null ? 2 : 4} />
            <g transform="translate(-12 -12) scale(.5)">{@html COIN_ICON}</g>
          </g>
        {/each}
        {#each ports as port (hexKey(port.hex))}
          {@const at = hexToPoint(port.hex)}
          <g transform="translate({at.x} {at.y - PORT_RISE})" aria-hidden="true">{@html drawPort(factionOf(port.owner))}</g>
        {/each}
        {#if selectedAt}
          <path
            d={OUTLINE}
            transform="translate({selectedAt.x} {selectedAt.y})"
            fill={PALETTE.sun}
            fill-opacity=".1"
            stroke={PALETTE.sun}
            stroke-width="4"
          />
        {/if}
        {#each targetTiles as tile (hexKey(tile.hex))}
          {@const at = hexToPoint(tile.hex)}
          <path
            class="target"
            class:hovered={tile === hovered}
            d={OUTLINE}
            transform="translate({at.x} {at.y})"
            role="button"
            tabindex="0"
            aria-label={targetLabel(tile)}
            onkeydown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              ontargetkey(tile);
            }}
          />
        {/each}
        {#each fleet as { ship, at, scale } (ship.id)}
          <ShipSprite {at} {scale} faction={factionOf(ship.owner)} faded={ship.id === grabbedShip} />
        {/each}
      </g>
    {/if}
  </svg>
</div>

<style>
  .map {
    position: absolute;
    inset: 0;
    overflow: hidden;
    touch-action: none;
    cursor: grab;
    user-select: none;
    -webkit-user-select: none;
  }
  .map:active {
    cursor: grabbing;
  }
  .map:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: -4px;
  }
  svg {
    display: block;
  }
  .target {
    fill: var(--sun);
    fill-opacity: 0.16;
    stroke: var(--sun);
    stroke-width: 4;
    stroke-dasharray: 14 9;
    stroke-linecap: round;
    outline: none;
    cursor: pointer;
  }
  .target.hovered,
  .target:focus-visible {
    fill-opacity: 0.42;
    stroke-width: 7;
    stroke-dasharray: none;
  }
</style>
