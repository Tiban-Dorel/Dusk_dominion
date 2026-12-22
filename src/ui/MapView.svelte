<script lang="ts">
  import { untrack } from 'svelte';
  import { fade } from 'svelte/transition';
  import type { FactionId } from '../engine/factions';
  import { BATTERY, claimAt, DEEP, holderOf, type Claim, type Garrison, type PlayerId, type Port, type Ship } from '../engine/game';
  import { CENTER, hexDistance, hexKey, type Hex } from '../engine/hex';
  import { ISLANDS, TERRAIN_NAMES, worthOf, type GameMap, type Tile } from '../engine/map';
  import type { OldOneId } from '../engine/deep';
  import { hullOf } from '../engine/hulls';
  import { DEEP_COLOR, drawMaw, drawShrine, HORROR_DEFS } from '../render/deep';
  import { FACTION_ART } from '../render/factions';
  import { ACTION_TOKEN, COIN_ICON, MANA_ICON } from '../render/icons';
  import { boundsOf, HEX_HEIGHT, HEX_SIZE, hexToPoint, pointToHex, type Point } from '../render/layout';
  import { PALETTE } from '../render/palette';
  import { discard, loadSvg, paint, release } from '../render/raster';
  import { hexPath } from '../render/shapes';
  import { ANCHORAGE, drawBattery, drawCaptain, drawPort, drawTroop } from '../render/ship';
  import { drawTile, TILE_ART_DEFS, TILE_DEFS } from '../render/tiles';
  import { bearing } from './bearing';
  import { reducedMotion } from './fx';
  import { centerOn, clamp, fit, lerpCamera, pan, toWorld, zoomAt, type Camera, type Insets } from './camera';
  import { boardPatch, covers, detailPatch, placement, sharpEnough, type Patch } from './detail';
  import ShipSprite from './ShipSprite.svelte';

  interface Props {
    map: GameMap;
    ports: readonly Port[];
    ships: readonly Ship[];
    /** Troops ashore, each holding its island. */
    garrisons: readonly Garrison[];
    /** Islands claimed by players, spent or ready. */
    claims: readonly Claim[];
    /** The player at this screen, who may only drag their own ships. */
    me: PlayerId;
    factionOf: (player: PlayerId) => FactionId;
    /** True once the Sleeper has risen from the Maw. */
    awake?: boolean;
    /** The Old One, whose shrines are drawn on the Deep's ports. */
    foe?: OldOneId;
    /** Islands foundering, which the tide will drown next, and islands behind a breakwater. */
    foundering?: readonly Hex[];
    walls?: readonly Hex[];
    insets: Insets;
    selected: Tile | null;
    /** Tiles to light up as destinations. */
    targets: readonly Hex[];
    /** Whether the player can drag their ships now. */
    canGrab: boolean;
    /** Whether a token is picked up, so a touch anywhere on a ship's tile takes the ship rather than panning. */
    armed: boolean;
    /** Where ships are about to fight, marked until the battle is over. */
    battleAt: Hex | null;
    /** The tile under whatever is being dragged. */
    hovered: Tile | null;
    /** The ship being dragged, drawn faded. */
    grabbedShip: number | null;
    /** A tap on a tile, and the ship nearest to it if the tile holds any. */
    ontap: (tile: Tile | null, ship: Ship | null) => void;
    onshipgrab: (ship: Ship, e: PointerEvent) => void;
    /** A destination chosen with the keyboard. */
    ontargetkey: (tile: Tile) => void;
    /** True while the player has panned or zoomed away from the whole map. */
    zoomed?: boolean;
    /** True while a finger, mouse or glide is moving the camera, so decoration elsewhere can rest. */
    moving?: boolean;
    /** True once the board's glass is painted and the map can be seen. */
    ready?: boolean;
  }
  let {
    map, ports, ships, garrisons, claims, me, factionOf, awake = false, foe = 'ommoth', foundering = [], walls = [], insets, selected, targets, canGrab, armed, battleAt, hovered, grabbedShip, ontap,
    onshipgrab, ontargetkey, zoomed = $bindable(false), moving = $bindable(false), ready = $bindable(false),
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
  /** Quiet time, in milliseconds, after a pan or zoom before a sharp close-up is painted. */
  const SETTLE_MS = 140;
  /**
   * How near a ship, in screen pixels, a touch must start to pick it up when no token is armed. Farther off, the
   * touch pans the map as usual.
   */
  const GRAB_REACH_PX = 30;

  let width = $state(0);
  let height = $state(0);
  /** null means "show the whole map", which also follows window resizes. */
  let moved = $state.raw<Camera | null>(null);

  const bounds = $derived(boundsOf(map.tiles.map((t) => t.hex)));
  const view = $derived({ width, height });
  /** The whole map, framed in the room the bars leave. */
  const fitted = $derived(fit(bounds, view, insets));
  const camera = $derived(moved ? clamp(moved, bounds, view) : fitted);
  $effect(() => {
    zoomed = moved !== null;
  });
  $effect(() => {
    ready = board !== null;
  });
  const byKey = $derived(new Map(map.tiles.map((t) => [hexKey(t.hex), t])));
  const drawn = $derived(
    map.tiles.map((t) => ({ key: hexKey(t.hex), at: hexToPoint(t.hex), art: drawTile(t, map.seed) })),
  );
  /**
   * What each island is worth in coins and mana, on a badge ringed in its holder's colour. A claimed island already
   * spent this year is dimmed until the next.
   */
  const islands = $derived(
    map.tiles
      .filter((t) => ISLANDS.has(t.terrain))
      .map((t) => ({
        key: hexKey(t.hex),
        at: hexToPoint(t.hex),
        worth: worthOf(t),
        relic: t.relic ?? null,
        holder: holderOf({ claims, garrisons }, t.hex),
        spent: claimAt({ claims }, t.hex)?.spent ?? false,
      })),
  );

  /*
   * The glass tiles are painted into canvases, never drawn as live SVG: a whole map
   * is some 16,000 shards, and redrawing them on each frame of a drag made panning
   * crawl. The board canvas holds the whole map, sharp at the zoom that fits it.
   * Zoomed in further, a detail canvas paints what is in view at screen sharpness,
   * once the camera settles. Moving either one is a cheap job for the graphics chip.
   */
  let boardCanvas = $state<HTMLCanvasElement>();
  let detailCanvas = $state<HTMLCanvasElement>();
  let board = $state.raw<Patch | null>(null);
  let detail = $state.raw<Patch | null>(null);
  let boardSeed: number | null = null;
  /**
   * Bumped when the browser may have thrown the painted glass away: a hidden tab, a page kept in the back-forward
   * cache, or a lost graphics context. Both pictures are painted again; ships never float over an empty sea.
   */
  let fresh = $state(0);
  /** The value of fresh when each picture was painted. */
  let boardFresh = 0;
  let detailFresh = 0;
  let boardJob = 0;
  let detailJob = 0;
  /** True between the board canvas losing its context and the browser restoring it; nothing paints meanwhile. */
  let contextGone = false;
  /** Past 3, extra pixels are invisible and cost memory. */
  const pixelRatio = () => Math.min(3, window.devicePixelRatio || 1);

  /** The tiles that reach into a patch, placed on the map. */
  function artIn(patch: Patch): string {
    const reachX = HEX_SIZE + 6;
    const reachY = HEX_HEIGHT / 2 + 6;
    let out = '';
    for (const { at, art } of drawn) {
      if (at.x + reachX < patch.x || at.x - reachX > patch.x + patch.w) continue;
      if (at.y + reachY < patch.y || at.y - reachY > patch.y + patch.h) continue;
      out += `<g transform="translate(${at.x} ${at.y})">${art}</g>`;
    }
    return out;
  }

  // The board: painted for each new map, and again if the window grows enough to blur it.
  $effect(() => {
    const canvas = boardCanvas;
    if (!canvas || width === 0 || contextGone) return;
    const seed = map.seed;
    const round = fresh;
    const want = boardPatch(bounds, fitted.scale, pixelRatio());
    const have = untrack(() => board);
    if (have && boardSeed === seed && boardFresh === round && have.px >= want.px * 0.8) return;
    if (boardSeed !== seed) {
      // Never show the last game's sea under this game's ships.
      board = null;
      detail = null;
    }
    const job = ++boardJob;
    loadSvg(TILE_ART_DEFS, artIn(want), want)
      .then((image) => {
        if (job !== boardJob) return discard(image);
        paint(canvas, image);
        boardSeed = seed;
        boardFresh = round;
        board = want;
      })
      .catch((error: unknown) => console.error(error));
  });

  // The close-up: painted once the camera rests somewhere the board looks soft.
  $effect(() => {
    const canvas = detailCanvas;
    const base = board;
    const cam = camera;
    const size = view;
    const round = fresh;
    if (!canvas || !base || contextGone) return;
    const ratio = pixelRatio();
    if (sharpEnough(base, cam, ratio)) {
      detailJob++;
      if (untrack(() => detail)) {
        detail = null;
        release(canvas);
      }
      return;
    }
    const have = untrack(() => detail);
    if (have && detailFresh === round && covers(have, cam, size, base, ratio)) return;
    const timer = setTimeout(() => {
      const want = detailPatch(cam, size, base, ratio);
      if (!want) return;
      const job = ++detailJob;
      loadSvg(TILE_ART_DEFS, artIn(want), want)
        .then((image) => {
          if (job !== detailJob) return discard(image);
          paint(canvas, image);
          detailFresh = round;
          detail = want;
        })
        .catch((error: unknown) => console.error(error));
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  });

  /** Points across the board, as fractions of its size, checked for paint. */
  const SAMPLES: readonly (readonly [number, number])[] = [[0.5, 0.5], [0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]];
  /** True when the board canvas has lost its picture: none of a few points across it is painted. */
  function blank(canvas: HTMLCanvasElement): boolean {
    if (canvas.width === 0 || canvas.height === 0) return true;
    try {
      const pen = canvas.getContext('2d');
      if (!pen) return true;
      for (const [fx, fy] of SAMPLES) {
        const x = Math.floor(canvas.width * fx);
        const y = Math.floor(canvas.height * fy);
        if (pen.getImageData(x, y, 1, 1).data[3] !== 0) return false;
      }
      return true;
    } catch {
      // A canvas the browser will not read back: repaint, but keep showing what is there meanwhile.
      return false;
    }
  }

  /**
   * Paints the glass again. When the old picture is gone, the ship's wheel shows until the new one is ready, rather
   * than ships over nothing.
   */
  function repaint(lost: boolean) {
    if (lost) {
      board = null;
      detail = null;
    }
    fresh++;
  }

  // Coming back to the page: browsers may drop a hidden tab's canvases, often without saying so.
  $effect(() => {
    const canvas = boardCanvas;
    const close = detailCanvas;
    if (!canvas) return;
    const back = () => {
      if (document.visibilityState !== 'visible') return;
      repaint(untrack(() => board) !== null && blank(canvas));
    };
    const shown = (e: PageTransitionEvent) => {
      if (e.persisted) back();
    };
    /*
     * A lost context is one the browser took back, usually for want of memory on a phone. Painting into it again
     * at once would only ask for that memory again, and the browser may answer by losing it once more, or by
     * reloading the whole page, over and over. So wait: the wheel shows until the browser gives the canvas back.
     */
    const lost = () => {
      contextGone = true;
      board = null;
      detail = null;
      // Stops any paint already on its way into the lost canvas.
      boardJob++;
      detailJob++;
    };
    const restored = () => {
      if (!contextGone) return;
      contextGone = false;
      repaint(true);
    };
    const detailRestored = () => {
      if (!contextGone) repaint(false);
    };
    document.addEventListener('visibilitychange', back);
    window.addEventListener('pageshow', shown);
    canvas.addEventListener('contextlost', lost);
    canvas.addEventListener('contextrestored', restored);
    close?.addEventListener('contextrestored', detailRestored);
    return () => {
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('pageshow', shown);
      canvas.removeEventListener('contextlost', lost);
      canvas.removeEventListener('contextrestored', restored);
      close?.removeEventListener('contextrestored', detailRestored);
    };
  });

  const RING: Record<FactionId, string> = { lantern: '#8fb8ff', tithe: '#ff6b5e', archive: '#5fd8cc', leviathan: '#f0b55a' };
  /** The colour that marks what a side holds: the faction's, or the Deep's green. */
  const ringOf = (owner: PlayerId) => (owner === DEEP ? DEEP_COLOR : RING[factionOf(owner)]);
  const selectedAt = $derived(selected && hexToPoint(selected.hex));
  const targetTiles = $derived(targets.flatMap((hex) => byKey.get(hexKey(hex)) ?? []));
  /** Where ships float on a tile, from its centre: lower down on islands and in port. */
  const anchorOf = (hex: Hex): Point => {
    const key = hexKey(hex);
    return ports.some((p) => hexKey(p.hex) === key) ? { x: 0, y: MOORING } : ANCHORAGE[byKey.get(key)?.terrain ?? 'sea'];
  };
  const fleet = $derived.by(() => {
    const byTile = new Map<string, Ship[]>();
    for (const s of ships) {
      const key = hexKey(s.hex);
      byTile.set(key, [...(byTile.get(key) ?? []), s]);
    }
    return ships.map((ship) => {
      const tile = hexToPoint(ship.hex);
      const anchor = anchorOf(ship.hex);
      const moored = byTile.get(hexKey(ship.hex))!;
      const { scale, spots } = BERTHS[Math.min(moored.length, BERTHS.length) - 1]!;
      const place = moored.indexOf(ship);
      const [dx, dy] = spots[place % spots.length]!;
      const row = Math.floor(place / spots.length) * 16;
      return { ship, scale, at: { x: tile.x + anchor.x + dx, y: tile.y + anchor.y + dy + row } };
    });
  });

  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  let tween = 0;

  /** Moves the camera smoothly. null glides back to the whole map. */
  export function glide(target: Camera | null, ms = 600): Promise<void> {
    cancelAnimationFrame(tween);
    tween = 0;
    const from = camera;
    const to = target ? clamp(target, bounds, view) : fitted;
    if (ms <= 0 || reducedMotion() || width === 0) {
      moved = target;
      return Promise.resolve();
    }
    const start = performance.now();
    const mid = { x: width / 2, y: height / 2 };
    moving = true;
    return new Promise((resolve) => {
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / ms);
        moved = lerpCamera(from, to, ease(t), mid);
        if (t < 1) {
          tween = requestAnimationFrame(step);
        } else {
          tween = 0;
          moved = target;
          moving = pointers.size > 0;
          resolve();
        }
      };
      tween = requestAnimationFrame(step);
    });
  }

  /** A touch or wheel takes the camera back from any glide. */
  function stopGlide() {
    if (!tween) return;
    cancelAnimationFrame(tween);
    tween = 0;
    moving = pointers.size > 0;
  }

  export function zoom(factor: number) {
    glide(zoomAt(camera, { x: width / 2, y: height / 2 }, factor), 220);
  }
  export function recenter() {
    glide(null, 450);
  }
  /** Glides in on a tile, and gives back where the camera was so it can return. */
  export function focus(hex: Hex, zoomBy = 1.7): Camera | null {
    const before = moved;
    const scale = Math.max(camera.scale, fitted.scale * zoomBy);
    glide(centerOn(hexToPoint(hex), scale, view, insets), 700);
    return before;
  }

  /** Where a tile's middle is on the page. */
  export function screenOf(hex: Hex): Point | null {
    if (!host || width === 0) return null;
    const box = host.getBoundingClientRect();
    const at = hexToPoint(hex);
    return { x: box.left + camera.x + at.x * camera.scale, y: box.top + camera.y + at.y * camera.scale };
  }

  /** Where ships float on a tile, on the page: lower down on islands and in port. */
  export function shipPoint(hex: Hex): Point | null {
    const middle = screenOf(hex);
    if (!middle) return null;
    const anchor = anchorOf(hex);
    return { x: middle.x + anchor.x * camera.scale, y: middle.y + anchor.y * camera.scale };
  }

  /**
   * Target rings are drawn thicker when the map is small on screen, so they never vanish on a phone. Only the rings
   * read this, so a pan with none lit costs nothing extra.
   */
  const ring = $derived(Math.max(5, 2.6 / camera.scale));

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
    stopGlide();
    if (canGrab && pointers.size === 0) {
      const tile = pick(e);
      const reach = armed ? Infinity : GRAB_REACH_PX / camera.scale;
      const ship = tile && shipNear(toWorld(camera, local(e)), tile, me, reach);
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
    moving = true;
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
    moving = pointers.size > 0 || tween !== 0;
    if (pointers.size > 0 || multiTouch || travel > TAP_SLOP) return;
    const tile = pick(e);
    ontap(tile, tile && shipNear(toWorld(camera, local(e)), tile));
  }

  /**
   * The ship on a tile nearest a point. By default the whole tile counts as a tap on its ship, since ships are tiny
   * on a phone; `reach`, in world units, can ask for a closer touch.
   */
  function shipNear(point: Point, tile: Tile, owner?: PlayerId, reach = Infinity): Ship | null {
    const distance = (at: Point) => Math.hypot(at.x - point.x, at.y - point.y);
    const here = fleet.filter(
      (f) => hexKey(f.ship.hex) === hexKey(tile.hex) && (owner === undefined || f.ship.owner === owner),
    );
    here.sort((a, b) => distance(a.at) - distance(b.at));
    const nearest = here[0];
    // The ship's middle sits above its anchor point, where the hull is.
    return nearest && distance({ x: nearest.at.x, y: nearest.at.y - 10 }) <= reach ? nearest.ship : null;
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
    stopGlide();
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
  onpointercancel={(e) => {
    pointers.delete(e.pointerId);
    moving = pointers.size > 0 || tween !== 0;
  }}
  {onwheel}
  {onkeydown}
>
  <canvas
    bind:this={boardCanvas}
    class="art board"
    class:shown={board}
    style:width={board && `${board.w}px`}
    style:height={board && `${board.h}px`}
    style:transform={board && placement(board, camera)}
    aria-hidden="true"
  ></canvas>
  <canvas
    bind:this={detailCanvas}
    class="art"
    hidden={!detail}
    style:width={detail && `${detail.w}px`}
    style:height={detail && `${detail.h}px`}
    style:transform={detail && placement(detail, camera)}
    aria-hidden="true"
  ></canvas>
  <!-- Ships and ports wait for the sea, rather than floating over nothing while it paints. -->
  <svg {width} {height} class="pieces" class:shown={board}>
    <defs>{@html TILE_DEFS}{@html HORROR_DEFS}</defs>
    {#if width > 0}
      <g transform="translate({camera.x} {camera.y}) scale({camera.scale})">
        <g class="maw" class:awake transform="translate({hexToPoint(CENTER).x} {hexToPoint(CENTER).y - 58}) scale(1.5)" aria-hidden="true">
          {@html drawMaw(awake)}
        </g>
        {#each islands as island (island.key)}
          <g class="worth" class:spent={island.spent} transform="translate({island.at.x + 42} {island.at.y - 64})" aria-hidden="true">
            <rect x="-29" y="-15" width="58" height="30" rx="15" fill="#0d1226d8" stroke={island.holder === null ? '#ffc48a80' : ringOf(island.holder)} stroke-width={island.holder === null ? 2 : 4} />
            <g transform="translate(-27 -11) scale(.46)">{@html COIN_ICON}</g>
            <text x="-3.5" y="6" text-anchor="middle" class="count">{island.worth.coin}</text>
            <g transform="translate(1 -11) scale(.46)">{@html MANA_ICON}</g>
            <text x="24" y="6" text-anchor="middle" class="count">{island.worth.mana}</text>
          </g>
          {#if island.relic}
            <!-- A relic of a faction: holding the island gives a footing in its technologies. -->
            <g class="relic" transform="translate({island.at.x - 14} {island.at.y - 78})" aria-hidden="true">
              <circle cx="14" cy="14" r="15" fill="#0d1226d8" stroke="#ffc48a" stroke-width="1.6" />
              <g transform="scale(.4375)">{@html FACTION_ART[island.relic].emblem}</g>
            </g>
          {/if}
        {/each}
        {#each garrisons as garrison (hexKey(garrison.hex))}
          {@const at = hexToPoint(garrison.hex)}
          {@const captains = garrison.captains ?? 0}
          {@const kind = garrison.owner === DEEP ? 'deep' : factionOf(garrison.owner)}
          <!-- Carved figures standing on the island: a troop or two, the captain in front, and how many hold it. -->
          <g transform="translate({at.x - 52} {at.y - 40})" aria-hidden="true">
            {#if garrison.count - captains > 1}
              <g transform="translate(-14 -6) scale(.36)">{@html drawTroop(kind)}</g>
            {/if}
            {#if garrison.count - captains > 0}
              <g transform="translate({captains > 0 ? -2 : 4} -2) scale(.4)">{@html drawTroop(kind)}</g>
            {/if}
            {#if captains > 0 && kind !== 'deep'}
              <g transform="translate(14 0) scale(.42)">{@html drawCaptain(kind)}</g>
            {/if}
            <g transform="translate(-20 -4)">
              <circle r="10.5" fill="#0d1226e0" stroke={ringOf(garrison.owner)} stroke-width="2.4" />
              <text y="5" text-anchor="middle" class="count">{garrison.count}</text>
            </g>
          </g>
        {/each}
        {#each foundering as hex (hexKey(hex))}
          {@const at = hexToPoint(hex)}
          <!-- Foundering: the sea already lapping over the island, in rings of pale water. -->
          <g transform="translate({at.x} {at.y})" aria-hidden="true" class="founder">
            <path d={OUTLINE} fill="#3f8fb0" fill-opacity=".28" stroke="#9fe8ff" stroke-width="4" stroke-dasharray="14 10" />
          </g>
        {/each}
        {#each walls as hex (hexKey(hex))}
          {@const at = hexToPoint(hex)}
          <!-- A breakwater: a stone sea wall round the island's shore. -->
          <g transform="translate({at.x} {at.y})" aria-hidden="true">
            <path d={OUTLINE} fill="none" stroke="#c9bca4" stroke-width="7" stroke-dasharray="18 5" opacity=".85" />
          </g>
        {/each}
        {#each ports as port (hexKey(port.hex))}
          {@const at = hexToPoint(port.hex)}
          <g transform="translate({at.x} {at.y - PORT_RISE})" aria-hidden="true">{@html port.owner === DEEP ? drawShrine(foe) : drawPort(factionOf(port.owner))}</g>
          {#if (port.guns ?? 0) > 0}
            <g transform="translate({at.x + 50} {at.y - PORT_RISE + 34}) scale(1.15)" aria-hidden="true">{@html drawBattery(port.guns!, BATTERY.hp)}</g>
          {/if}
        {/each}
        {#if selectedAt}
          {#key selectedAt}
            <g transform="translate({selectedAt.x} {selectedAt.y})">
              <path class="selected" d={OUTLINE} fill={PALETTE.sun} fill-opacity=".12" stroke={PALETTE.sun} stroke-width="5" />
            </g>
          {/key}
        {/if}
        {#if battleAt}
          {@const at = hexToPoint(battleAt)}
          <g transform="translate({at.x} {at.y})" aria-hidden="true">
            <path class="battle" d={OUTLINE} />
          </g>
        {/if}
        {#each targetTiles as tile (hexKey(tile.hex))}
          {@const at = hexToPoint(tile.hex)}
          <path
            class="target"
            class:hovered={tile === hovered}
            style:--ring="{ring}px"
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
          <ShipSprite
            {at}
            {scale}
            faction={factionOf(ship.owner)}
            horror={ship.owner === DEEP ? (ship.horror ?? 'cultist') : null}
            hp={ship.hp ?? null}
            faded={ship.id === grabbedShip}
            troops={ship.troops}
            plated={ship.plated}
            hull={hullOf(ship)}
            captains={ship.captains ?? 0}
            stunned={ship.stunned ?? false}
          />
        {/each}
      </g>
    {/if}
  </svg>
  <!-- The glass takes a moment to paint; a turning ship's wheel holds its place until it does. -->
  {#if !board}
    <div class="loading" role="status" out:fade={{ duration: 350 }}>
      <svg class="wheel" viewBox="0 0 48 48" aria-hidden="true">{@html ACTION_TOKEN}</svg>
      <p>Charting the sea…</p>
    </div>
  {/if}
</div>

<style>
  .count {
    font: 700 15px 'IM Fell English', Georgia, serif;
    fill: #f7e6d3;
  }
  .worth {
    transition: opacity 0.4s;
  }
  .worth.spent {
    opacity: 0.4;
  }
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
    /* Above the canvases. */
    position: relative;
  }
  .art {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
    pointer-events: none;
    will-change: transform;
  }
  .board {
    opacity: 0;
    transition: opacity 0.35s;
  }
  .pieces {
    opacity: 0;
    transition: opacity 0.35s;
  }
  .pieces.shown {
    opacity: 1;
  }
  .loading {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 14px;
    pointer-events: none;
    color: var(--foam);
    /* Brief loads show nothing at all, rather than a flash of the wheel. */
    animation: appear 0.3s ease-out 0.15s backwards;
  }
  .wheel {
    width: 64px;
    height: 64px;
    filter: drop-shadow(0 0 14px #ffc48a66);
    animation: turn 1.6s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
    will-change: transform;
  }
  .loading p {
    margin: 0;
    font-size: 1.15rem;
    opacity: 0.85;
  }
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .wheel {
      animation-duration: 4s;
      animation-timing-function: linear;
    }
  }
  .board.shown {
    opacity: 1;
  }
  /* Destinations: a dashed ring that drifts slowly round, so they read as 'go here' at a glance. */
  .target {
    fill: var(--sun);
    fill-opacity: 0.18;
    stroke: var(--sun);
    stroke-width: var(--ring, 5px);
    stroke-dasharray: 14 9;
    stroke-linecap: round;
    outline: none;
    cursor: pointer;
    animation: march 1.6s linear infinite;
  }
  @keyframes march {
    to {
      stroke-dashoffset: -46;
    }
  }
  .target.hovered,
  .target:focus-visible {
    fill-opacity: 0.45;
    stroke-width: calc(var(--ring, 5px) * 1.6);
    stroke-dasharray: none;
  }
  .selected {
    transform-box: fill-box;
    transform-origin: center;
    animation: pop 0.28s cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  @keyframes pop {
    from {
      transform: scale(1.12);
      opacity: 0;
    }
  }
  .maw.awake {
    filter: drop-shadow(0 0 10px #7be0a0);
  }
  .battle {
    fill: #ff6b5e;
    fill-opacity: 0.18;
    stroke: #ff6b5e;
    stroke-width: 7;
    transform-box: fill-box;
    transform-origin: center;
    animation: alarm 0.9s ease-in-out infinite alternate;
  }
  @keyframes alarm {
    to {
      fill-opacity: 0.38;
      transform: scale(1.05);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .target,
    .selected,
    .battle {
      animation: none;
    }
  }
</style>
