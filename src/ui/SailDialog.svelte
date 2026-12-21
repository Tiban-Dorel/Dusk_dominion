<script lang="ts">
  import type { FactionId } from '../engine/factions';
  import type { Load, Muster, Ship } from '../engine/game';
  import { hexKey, type Hex } from '../engine/hex';
  import { HULLS, hullOf } from '../engine/hulls';
  import { drawPort, drawShip } from '../render/ship';
  import { bearing } from './bearing';

  interface Props {
    faction: FactionId;
    /** The ships that can reach `to`. */
    ships: readonly Ship[];
    to: Hex;
    /** What to call the tile a ship is on. */
    placeName: (hex: Hex) => string;
    /** How many may go. */
    max: number;
    /** The ships chosen to begin with. */
    preset: readonly number[];
    /** Also offer to build a ship, when the tile is the player's port. */
    canBuild: boolean;
    /** How many troops a ship can carry. */
    hold: (ship: Ship) => number;
    /** The troops the chosen ships could share out, by the tile they start from. */
    musters: (shipIds: readonly number[]) => Muster[];
    /** Why the ships cannot sail with the troops shared out so, or null. */
    problem: (shipIds: readonly number[], load: readonly Load[]) => string | null;
    onsail: (shipIds: number[], load: Load[]) => void;
    onbuild: () => void;
  }
  let { faction, ships, to, placeName, max, preset, canBuild, hold, musters, problem, onsail, onbuild }: Props = $props();

  const limit = $derived(Math.min(max, ships.length));
  /** The ships the player picked, or null while the preset stands. */
  let picked = $state<number[] | null>(null);
  const chosen = $derived(picked ?? preset.filter((id) => ships.some((s) => s.id === id)).slice(0, limit));
  const chosenKey = $derived(chosen.join(','));

  function toggle(id: number) {
    if (chosen.includes(id)) picked = chosen.filter((c) => c !== id);
    else if (limit === 1) picked = [id];
    else if (chosen.length < limit) picked = [...chosen, id];
  }

  /** One troop where the ships start: a captain, or a plain troop. */
  interface Token {
    readonly id: string;
    readonly captain: boolean;
    /** The tile it stands on, by key. */
    readonly origin: string;
  }
  const groups = $derived(musters(chosen));
  const tokens = $derived(
    groups.flatMap((g): Token[] => {
      const origin = hexKey(g.hex);
      return Array.from({ length: g.troops }, (_, i) => ({ id: `${origin}:${i}`, captain: i < g.captains, origin }));
    }),
  );
  /** Whether the troops of a tile have more than one place to go. */
  const choices = (g: Muster) => g.troops > 0 && (g.ashore || g.ships.length > 1);
  const ashoreSpot = (origin: string) => `ashore:${origin}`;
  const shipSpot = (id: number) => `ship:${id}`;

  /** Where every troop stands to begin with: those aboard stay aboard, and the garrison stays ashore. */
  function defaults(): Record<string, string> {
    const spots: Record<string, string> = {};
    for (const g of groups) {
      const origin = hexKey(g.hex);
      const mine = tokens.filter((t) => t.origin === origin);
      const leaders = mine.filter((t) => t.captain);
      const plain = mine.filter((t) => !t.captain);
      for (const ship of g.ships) {
        const captains = ship.captains ?? 0;
        for (const t of leaders.splice(0, captains)) spots[t.id] = shipSpot(ship.id);
        for (const t of plain.splice(0, ship.troops - captains)) spots[t.id] = shipSpot(ship.id);
      }
      for (const t of [...leaders, ...plain]) spots[t.id] = ashoreSpot(origin);
    }
    return spots;
  }
  /** Where the player has put the troops, for the ships chosen when they did. */
  let custom = $state<{ readonly key: string; readonly spots: Record<string, string> } | null>(null);
  const spots = $derived(custom?.key === chosenKey ? custom.spots : defaults());
  const at = (spot: string) => tokens.filter((t) => spots[t.id] === spot);

  const load = $derived<Load[]>(
    chosen.map((id) => {
      const aboard = at(shipSpot(id));
      const captains = aboard.filter((t) => t.captain).length;
      return captains > 0 ? { shipId: id, troops: aboard.length, captains } : { shipId: id, troops: aboard.length };
    }),
  );
  const why = $derived(chosen.length === 0 ? null : problem(chosen, load));

  /** Why the last drop was refused, for a moment. */
  let note = $state('');

  /** Moves a troop to a ship or ashore, if it may go there. */
  function place(id: string, spot: string) {
    const token = tokens.find((t) => t.id === id);
    if (!token || spots[id] === spot) return;
    const group = groups.find((g) => hexKey(g.hex) === token.origin)!;
    if (spot.startsWith('ashore:')) {
      if (spot !== ashoreSpot(token.origin) || !group.ashore) return;
    } else {
      const ship = group.ships.find((s) => shipSpot(s.id) === spot);
      if (!ship) {
        note = 'Troops can only board ships on the tile where they stand.';
        return;
      }
      if (at(spot).length >= hold(ship)) {
        note = `That ${HULLS[hullOf(ship)].name.toLowerCase()} is full.`;
        return;
      }
    }
    note = '';
    custom = { key: chosenKey, spots: { ...spots, [id]: spot } };
  }

  /** Every troop of a tile aboard, captains first, as many as fit; or every one ashore. */
  function everyone(g: Muster, aboard: boolean) {
    const origin = hexKey(g.hex);
    const next = { ...spots };
    const mine = tokens.filter((t) => t.origin === origin).sort((a, b) => Number(b.captain) - Number(a.captain));
    const room = new Map(g.ships.map((s) => [s.id, aboard ? hold(s) : 0]));
    for (const t of mine) {
      const ship = g.ships.find((s) => room.get(s.id)! > 0);
      if (ship) room.set(ship.id, room.get(ship.id)! - 1);
      next[t.id] = ship ? shipSpot(ship.id) : g.ashore ? ashoreSpot(origin) : next[t.id]!;
    }
    note = '';
    custom = { key: chosenKey, spots: next };
  }

  // Dragging a troop: it follows the pointer, and drops on the ship or beach beneath it.
  let drag = $state<{ readonly id: string; readonly pointer: number; readonly x0: number; readonly y0: number; dx: number; dy: number } | null>(null);
  /** The ship or beach under a dragged troop. */
  let over = $state<string | null>(null);
  /** A troop tapped, waiting for a ship or the beach to be tapped. */
  let held = $state<string | null>(null);
  /** Set when a drag ends, so the click that follows does not also pick the troop up. */
  let dragged = false;
  const DRAG_START = 6;

  function spotUnder(e: PointerEvent, self: Element): string | null {
    for (const hit of document.elementsFromPoint(e.clientX, e.clientY)) {
      if (self.contains(hit)) continue;
      const spot = hit.closest('[data-spot]');
      if (spot) return spot.getAttribute('data-spot');
    }
    return null;
  }

  function grab(e: PointerEvent, id: string) {
    if (e.button !== 0) return;
    drag = { id, pointer: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function follow(e: PointerEvent) {
    if (drag?.pointer !== e.pointerId) return;
    drag.dx = e.clientX - drag.x0;
    drag.dy = e.clientY - drag.y0;
    over = Math.hypot(drag.dx, drag.dy) >= DRAG_START ? spotUnder(e, e.currentTarget as Element) : null;
  }
  function release(e: PointerEvent) {
    if (drag?.pointer !== e.pointerId) return;
    const { id, dx, dy } = drag;
    const spot = over;
    drag = null;
    over = null;
    if (Math.hypot(dx, dy) < DRAG_START) return;
    dragged = true;
    held = null;
    if (spot) place(id, spot);
  }
  function cancel() {
    drag = null;
    over = null;
  }
  function tapToken(id: string) {
    if (dragged) {
      dragged = false;
      return;
    }
    held = held === id ? null : id;
  }
  function tapSpot(spot: string) {
    if (!held) return;
    place(held, spot);
    held = null;
  }

  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
</script>

{#snippet token(t: Token)}
  {@const moving = drag?.id === t.id}
  <button
    class="token"
    class:captain={t.captain}
    class:moving
    class:held={held === t.id}
    style={moving ? `transform: translate(${drag!.dx}px, ${drag!.dy}px) scale(1.15)` : ''}
    aria-pressed={held === t.id}
    aria-label={t.captain ? 'Captain' : 'Troop'}
    onpointerdown={(e) => grab(e, t.id)}
    onpointermove={follow}
    onpointerup={release}
    onpointercancel={cancel}
    onclick={() => tapToken(t.id)}
  >
    <svg viewBox="0 0 48 48" aria-hidden="true">
      {#if t.captain}
        <path d="M6 26Q24 8 42 26Q34 22 24 24Q14 22 6 26Z" fill="#1b1420" stroke="var(--sun)" stroke-width="2" stroke-linejoin="round" />
        <path d="M12 24Q24 30 36 24" fill="none" stroke="var(--sun)" stroke-width="2" />
        <circle cx="24" cy="18" r="3" fill="#f7e6d3" />
      {:else}
        <path d="M14 42V8" stroke="#f7e6d3" stroke-width="3.4" stroke-linecap="round" />
        <path d="M15 8h22l-6 8 6 8H15Z" fill="var(--sun)" stroke="#0d1226" stroke-width="1.8" />
      {/if}
    </svg>
  </button>
{/snippet}

<h2>{canBuild ? 'Your port' : 'Set sail'}</h2>

{#if canBuild}
  <button class="row build" onclick={onbuild}>
    <svg viewBox="-50 -42 100 84" aria-hidden="true">{@html drawPort(faction)}</svg>
    <span>Build here<small>Ships and troops, paid for with your islands</small></span>
  </button>
  <p>Or bring ships home:</p>
{:else}
  <p>
    To {placeName(to).toLowerCase().startsWith('your') ? placeName(to).toLowerCase() : `the ${placeName(to).toLowerCase()}`}.
    {#if ships.length > 1}
      {#if limit === 1}Choose one ship.{:else}Choose up to <span class="num">{limit}</span> ships.{/if}
    {/if}
  </p>
{/if}

{#if ships.length > 1 || canBuild}
  <ul class="ships">
    {#each ships as ship (ship.id)}
      {@const on = chosen.includes(ship.id)}
      <li>
        <button class="row" class:on aria-pressed={on} disabled={!on && limit > 1 && chosen.length >= limit} onclick={() => toggle(ship.id)}>
          <svg viewBox="-50 -42 100 84" aria-hidden="true">{@html drawShip(faction)}</svg>
          <span>
            {HULLS[hullOf(ship)].name}, {placeName(ship.hex).toLowerCase()}
            <small>
              to the {bearing(to, ship.hex)}{ship.troops > 0 ? `, ${plural(ship.troops, 'troop', 'troops')} aboard` : ''}
            </small>
          </span>
          <svg class="mark" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            {#if on}<path d="m7 12.5 3.5 3.5L17 8.5" />{/if}
          </svg>
        </button>
      </li>
    {/each}
  </ul>
{/if}

{#each groups.filter((g) => g.troops > 0) as g (hexKey(g.hex))}
  {@const origin = hexKey(g.hex)}
  {@const ashore = ashoreSpot(origin)}
  <section class="muster" aria-label="Troops at {placeName(g.hex)}">
    <h3>
      Troops at {placeName(g.hex).toLowerCase()}
      {#if choices(g)}
        <span class="quick">
          <button onclick={() => everyone(g, true)}>All aboard</button>
          {#if g.ashore}<button onclick={() => everyone(g, false)}>All ashore</button>{/if}
        </span>
      {/if}
    </h3>
    <div class="spots">
      {#if g.ashore}
        <div class="spot beach" class:over={over === ashore} data-spot={ashore}>
          <button class="label" disabled={!held} onclick={() => tapSpot(ashore)}>
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <path d="M4 34Q14 20 24 26T44 30V42H4Z" fill="#c9a45a" stroke="#5a2f48" stroke-width="2" stroke-linejoin="round" />
              <path d="M22 26V10M22 10Q30 8 34 14M22 10Q14 8 10 14M22 10Q28 14 28 20" fill="none" stroke="#4f8a4a" stroke-width="2.4" stroke-linecap="round" />
            </svg>
            <span>Ashore<small>They hold the island</small></span>
          </button>
          <div class="slots">
            {#each at(ashore) as t (t.id)}{@render token(t)}{:else}<span class="empty">Nobody</span>{/each}
          </div>
        </div>
      {/if}
      {#each g.ships as ship (ship.id)}
        {@const spot = shipSpot(ship.id)}
        {@const aboard = at(spot)}
        <div class="spot" class:over={over === spot} data-spot={spot}>
          <button class="label" disabled={!held} onclick={() => tapSpot(spot)}>
            <svg viewBox="-50 -42 100 84" aria-hidden="true">{@html drawShip(faction)}</svg>
            <span>{HULLS[hullOf(ship)].name}<small><span class="num">{aboard.length}</span> of <span class="num">{hold(ship)}</span> aboard</small></span>
          </button>
          <div class="slots">
            {#each aboard as t (t.id)}{@render token(t)}{/each}
            {#each Array.from({ length: Math.max(0, hold(ship) - aboard.length) }) as _, i (i)}<span class="slot"></span>{/each}
          </div>
        </div>
      {/each}
    </div>
  </section>
{/each}

{#if groups.some(choices)}
  <p class="hint">
    Drag troops onto the ship that should carry them{groups.some((g) => g.ashore && g.troops > 0) ? ', or onto the beach to leave them' : ''}. Or tap
    a troop, then where it goes.
  </p>
{/if}
{#if note || why}<p class="problem" role="alert">{note || why}</p>{/if}

<button class="go" disabled={chosen.length === 0 || why !== null} onclick={() => onsail([...chosen], load)}>
  {#if chosen.length === 0}
    Choose a ship
  {:else}
    {@const troops = load.reduce((n, l) => n + l.troops, 0)}
    Set sail{chosen.length > 1 ? ` with ${chosen.length} ships` : ''}{troops > 0 ? `, ${plural(troops, 'troop', 'troops')} aboard` : ''}
  {/if}
</button>

<style>
  h2 {
    margin: 0;
    padding-right: 34px;
    font-size: 1.7rem;
    font-weight: 400;
  }
  h3 {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin: 0 0 8px;
    font-size: 1.15rem;
    font-weight: 400;
    color: var(--sun);
  }
  p {
    margin: 8px 0 12px;
    font-size: 1.1rem;
  }
  h2 + .row {
    margin-top: 14px;
  }
  ul {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  button {
    border: 1px solid #ffc48a33;
    border-radius: 12px;
    background: #26305c;
    color: inherit;
    font: inherit;
    font-size: 1.15rem;
    cursor: pointer;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    padding: 6px 14px 6px 8px;
    text-align: left;
  }
  .row svg {
    flex: none;
    width: 68px;
  }
  .row span {
    flex: 1;
  }
  small {
    display: block;
    font-size: 0.95rem;
    opacity: 0.8;
  }
  button:hover:enabled,
  .row.on {
    border-color: var(--sun);
  }
  button:disabled {
    cursor: default;
  }
  .row:disabled {
    opacity: 0.5;
  }
  button:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 2px;
  }
  .row .mark {
    width: 26px;
    fill: none;
    stroke: #f7e6d380;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .on .mark {
    stroke: #3a1f3a;
    stroke-width: 2.4;
  }
  .on .mark circle {
    fill: var(--sun);
    stroke: var(--sun);
  }
  .muster {
    margin-top: 16px;
    padding: 12px;
    border-radius: 12px;
    background: #ffc48a12;
  }
  .quick {
    display: flex;
    gap: 6px;
  }
  .quick button {
    padding: 3px 10px;
    font-size: 0.95rem;
  }
  .spots {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 8px;
  }
  .spot {
    display: grid;
    gap: 6px;
    padding: 8px;
    border: 2px dashed #ffc48a40;
    border-radius: 12px;
    background: #0d122680;
    transition:
      border-color 0.12s,
      background 0.12s;
  }
  .spot.beach {
    background: #c9a45a1f;
  }
  .spot.over {
    border-color: var(--sun);
    background: #ffc48a2e;
  }
  .label {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0;
    border: 0;
    background: none;
    font-size: 1.05rem;
    text-align: left;
  }
  .label:enabled {
    text-decoration: underline dotted #ffc48a80;
  }
  .label svg {
    flex: none;
    width: 44px;
  }
  .slots {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    min-height: 40px;
    align-items: center;
  }
  .slot {
    width: 36px;
    height: 36px;
    border: 2px dashed #f7e6d340;
    border-radius: 50%;
  }
  .empty {
    opacity: 0.6;
    font-size: 0.95rem;
  }
  .token {
    position: relative;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: 2px solid #ffc48a80;
    border-radius: 50%;
    background: #26305c;
    touch-action: none;
    cursor: grab;
    transition: transform 0.12s;
  }
  .token svg {
    width: 26px;
  }
  .token.captain {
    border-color: var(--sun);
    background: #3a1f3a;
  }
  .token.held {
    outline: 3px solid var(--sun);
    outline-offset: 2px;
  }
  .token.moving {
    z-index: 5;
    cursor: grabbing;
    transition: none;
    box-shadow: 0 6px 16px #0008;
  }
  .hint {
    font-size: 0.95rem;
    opacity: 0.8;
  }
  .problem {
    color: #ff9f8a;
  }
  .go {
    width: 100%;
    margin-top: 16px;
    padding: 12px;
    background: var(--sun);
    color: #3a1f3a;
    font-size: 1.25rem;
  }
  .go:disabled {
    opacity: 0.6;
  }
</style>
