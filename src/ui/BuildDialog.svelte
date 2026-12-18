<script lang="ts">
  import { untrack } from 'svelte';
  import type { FactionId } from '../engine/factions';
  import { drawPort } from '../render/ship';
  import PayPicker, { type Isle } from './PayPicker.svelte';

  interface Props {
    faction: FactionId;
    /** The port's name. */
    place: string;
    /** How many new ships fit in the port. */
    maxShips: number;
    /** How many troops could go aboard, with this many new ships. */
    troopRoom: (ships: number) => number;
    costOf: (ships: number, troops: number) => number;
    shipCost: number;
    /** Troops raised for each coin. */
    perCoin: number;
    purse: number;
    islands: readonly Isle[];
    /** The best islands to spend for a cost, or null if it cannot be paid. */
    suggest: (cost: number) => string[] | null;
    /** Why this build, paid this way, cannot be made, or null. */
    problem: (ships: number, troops: number, keys: readonly string[]) => string | null;
    onbuild: (ships: number, troops: number, keys: readonly string[]) => void;
  }
  let { faction, place, maxShips, troopRoom, costOf, shipCost, perCoin, purse, islands, suggest, problem, onbuild }: Props = $props();

  // Start from a ship if one can be had, or else a coin's worth of troops.
  const opening = untrack(() => {
    if (maxShips > 0 && suggest(costOf(1, 0)) !== null) return { ships: 1, troops: 0 };
    return { ships: 0, troops: Math.min(perCoin, troopRoom(0)) };
  });
  let ships = $state(opening.ships);
  let troops = $state(opening.troops);
  let chosen = $state<string[]>(untrack(() => suggest(costOf(opening.ships, opening.troops)) ?? []));

  const cost = $derived(costOf(ships, troops));
  const room = $derived(troopRoom(ships));
  const why = $derived(problem(ships, troops, chosen));

  /** Changes what is built, and picks the best way to pay for it afresh. */
  function set(nextShips: number, nextTroops: number) {
    ships = Math.max(0, Math.min(maxShips, nextShips));
    troops = Math.max(0, Math.min(troopRoom(ships), nextTroops));
    chosen = suggest(costOf(ships, troops)) ?? islands.filter((i) => i.coin > 0).map((i) => i.key);
  }

  function toggle(key: string) {
    chosen = chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key];
  }
</script>

<h2>Build at {place}</h2>
<p>
  One action token builds as many ships and troops as the port has room for. Troops go aboard the ships here, new ones
  included.
</p>

<div class="steppers">
  <div class="stepper">
    <svg viewBox="-50 -42 100 84" aria-hidden="true">{@html drawPort(faction)}</svg>
    <span class="what">
      Ships
      <small><span class="num">{shipCost}</span> {shipCost === 1 ? 'coin' : 'coins'} each{maxShips === 0 ? ', and the port is full' : ''}</small>
    </span>
    <button aria-label="One ship fewer" disabled={ships === 0} onclick={() => set(ships - 1, troops)}>−</button>
    <span class="n num" aria-live="polite">{ships}</span>
    <button aria-label="One ship more" disabled={ships >= maxShips} onclick={() => set(ships + 1, troops)}>+</button>
  </div>
  <div class="stepper">
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M14 42V8" stroke="#f7e6d3" stroke-width="3" stroke-linecap="round" />
      <path d="M15 8h22l-6 8 6 8H15Z" fill="var(--sun)" stroke="#0d1226" stroke-width="1.6" />
    </svg>
    <span class="what">
      Troops
      <small><span class="num">{perCoin}</span> for a coin; room aboard for <span class="num">{room}</span></small>
    </span>
    <button aria-label="One troop fewer" disabled={troops === 0} onclick={() => set(ships, troops - 1)}>−</button>
    <span class="n num" aria-live="polite">{troops}</span>
    <button aria-label="One troop more" disabled={troops >= room} onclick={() => set(ships, troops + 1)}>+</button>
  </div>
</div>

<p class="cost">Costs <span class="num">{cost}</span> {cost === 1 ? 'coin' : 'coins'}</p>

<PayPicker currency="coin" {cost} {purse} {islands} {chosen} problem={ships + troops > 0 ? why : null} ontoggle={toggle} />

<button class="go" disabled={why !== null} onclick={() => onbuild(ships, troops, chosen)}>
  {#if ships + troops === 0}
    Choose what to build
  {:else}
    Build {[ships > 0 && `${ships} ${ships === 1 ? 'ship' : 'ships'}`, troops > 0 && `${troops} ${troops === 1 ? 'troop' : 'troops'}`].filter(Boolean).join(' and ')}
  {/if}
</button>

<style>
  h2 {
    margin: 0;
    padding-right: 34px;
    font-size: 1.7rem;
    font-weight: 400;
  }
  p {
    margin: 8px 0 12px;
    font-size: 1.05rem;
  }
  .steppers {
    display: grid;
    gap: 8px;
  }
  .stepper {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 10px 6px 8px;
    border: 1px solid #ffc48a33;
    border-radius: 12px;
    background: #26305c;
    font-size: 1.15rem;
  }
  .stepper svg {
    flex: none;
    width: 52px;
    height: 44px;
  }
  .what {
    flex: 1;
  }
  small {
    display: block;
    font-size: 0.95rem;
    opacity: 0.8;
  }
  .n {
    min-width: 1.6em;
    text-align: center;
    font-size: 1.4rem;
  }
  button {
    border: 1px solid #ffc48a59;
    border-radius: 12px;
    background: #1b2347;
    color: inherit;
    font: inherit;
    cursor: pointer;
    transition: transform 0.12s;
  }
  .stepper button {
    width: 40px;
    height: 40px;
    font-size: 1.4rem;
  }
  button:active:enabled {
    transform: scale(0.94);
  }
  button:disabled {
    opacity: 0.45;
    cursor: default;
  }
  button:hover:enabled {
    border-color: var(--sun);
  }
  button:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 2px;
  }
  .cost {
    margin: 14px 0 0;
    font-size: 1.2rem;
    color: var(--sun);
  }
  .go {
    width: 100%;
    margin-top: 12px;
    padding: 12px;
    font-size: 1.25rem;
  }
  .go:enabled {
    background: var(--sun);
    color: #3a1f3a;
  }
</style>
