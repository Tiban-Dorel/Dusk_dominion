<script lang="ts">
  import type { FactionId } from '../engine/factions';
  import type { Ship } from '../engine/game';
  import type { Hex } from '../engine/hex';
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
    /** Also offer to build a ship, when the tile is the player's port. */
    canBuild: boolean;
    onsail: (shipIds: number[]) => void;
    onbuild: () => void;
  }
  let { faction, ships, to, placeName, max, canBuild, onsail, onbuild }: Props = $props();

  const limit = $derived(Math.min(max, ships.length));
  /** Ships on one tile are alike, so the only question is how many go. */
  const together = $derived(ships.length > 1 && new Set(ships.map((s) => `${s.hex.q},${s.hex.r}`)).size === 1);
  let chosen = $state<number[]>([]);

  function toggle(id: number) {
    if (chosen.includes(id)) chosen = chosen.filter((c) => c !== id);
    else if (limit === 1) chosen = [id];
    else if (chosen.length < limit) chosen = [...chosen, id];
  }
</script>

<h2>{canBuild ? 'Your port' : 'Which ships sail?'}</h2>

{#if together && !canBuild}
  <p>From {placeName(ships[0]!.hex)}, to the {bearing(to, ships[0]!.hex)}. How many sail?</p>
  <div class="counts">
    {#each Array.from({ length: limit }, (_, i) => i + 1) as n (n)}
      <button class="count" onclick={() => onsail(ships.slice(0, n).map((s) => s.id))}>
        <span class="boats" aria-hidden="true">
          {#each Array.from({ length: n }) as _, i (i)}
            <svg viewBox="-50 -42 100 84">{@html drawShip(faction)}</svg>
          {/each}
        </span>
        <span><span class="num">{n}</span> {n === 1 ? 'ship' : 'ships'}{n === ships.length ? ' (all)' : ''}</span>
      </button>
    {/each}
  </div>
{:else}
{#if canBuild}
  <button class="row" onclick={onbuild}>
    <svg viewBox="-50 -42 100 84" aria-hidden="true">{@html drawPort(faction)}</svg>
    <span>Build here<small>Ships and troops, paid for with your islands</small></span>
  </button>
  <p>Or bring ships home:</p>
{:else}
  <p>{#if limit === 1}Choose one ship.{:else}Choose up to <span class="num">{limit}</span> ships.{/if}</p>
{/if}

<ul>
  {#each ships as ship (ship.id)}
    {@const on = chosen.includes(ship.id)}
    <li>
      <button class="row" class:on aria-pressed={on} disabled={!on && limit > 1 && chosen.length >= limit} onclick={() => toggle(ship.id)}>
        <svg viewBox="-50 -42 100 84" aria-hidden="true">{@html drawShip(faction)}</svg>
        <span>{placeName(ship.hex)}<small>to the {bearing(to, ship.hex)}</small></span>
        <svg class="mark" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          {#if on}<path d="m7 12.5 3.5 3.5L17 8.5" />{/if}
        </svg>
      </button>
    </li>
  {/each}
</ul>

<button class="go" disabled={chosen.length === 0} onclick={() => onsail(chosen)}>Set sail</button>
{/if}

<style>
  h2 {
    margin: 0;
    padding-right: 34px;
    font-size: 1.7rem;
    font-weight: 400;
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
    font-size: 1rem;
    opacity: 0.8;
  }
  button:hover:enabled,
  .row.on {
    border-color: var(--sun);
  }
  button:disabled {
    opacity: 0.5;
    cursor: default;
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
  .counts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
    gap: 10px;
  }
  .count {
    display: grid;
    justify-items: center;
    gap: 6px;
    padding: 12px 8px;
    transition: transform 0.12s;
  }
  .count:active {
    transform: scale(0.96);
  }
  .boats {
    display: flex;
    justify-content: center;
    height: 40px;
  }
  .boats svg {
    width: 46px;
    margin: 0 -8px;
  }
  .go {
    width: 100%;
    margin-top: 16px;
    padding: 12px;
    background: var(--sun);
    color: #3a1f3a;
    font-size: 1.25rem;
  }
</style>
