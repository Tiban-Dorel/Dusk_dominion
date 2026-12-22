<script lang="ts">
  import { untrack } from 'svelte';
  import type { FactionId } from '../engine/factions';
  import { CAPTAIN, HULL_IDS, HULLS, fleetSize, fleetWords, type Fleet, type HullId } from '../engine/hulls';
  import { drawCaptain, drawPort, drawShip, drawTroop } from '../render/ship';
  import PayPicker, { type Isle } from './PayPicker.svelte';

  interface Props {
    faction: FactionId;
    /** The port's name. */
    place: string;
    /** How many new ships fit in the port. */
    maxShips: number;
    /** What each hull costs this player, and why it cannot be built yet (null if it can). */
    hulls: Record<HullId, { cost: number; locked: string | null }>;
    /** How many troops could go aboard, with these new ships. */
    troopRoom: (ships: Fleet) => number;
    costOf: (ships: Fleet, troops: number, captains: number, guns: boolean) => number;
    /** Guns for the port, with Harbour Batteries: what they cost, and whether the port has them already. Null without. */
    battery: { cost: number; built: boolean } | null;
    /** How many more captains may be recruited, and what one costs. */
    captainsLeft: number;
    captainCost: number;
    /** Troops raised for each coin. */
    perCoin: number;
    purse: number;
    islands: readonly Isle[];
    /** The best islands to spend for a cost, or null if it cannot be paid. */
    suggest: (cost: number) => string[] | null;
    /** Why this build, paid this way, cannot be made, or null. */
    problem: (ships: Fleet, troops: number, captains: number, guns: boolean, keys: readonly string[]) => string | null;
    onbuild: (ships: Fleet, troops: number, captains: number, guns: boolean, keys: readonly string[]) => void;
  }
  let {
    faction, place, maxShips, hulls, troopRoom, costOf, battery, captainsLeft, captainCost, perCoin, purse, islands, suggest, problem, onbuild,
  }: Props = $props();

  /** How big each hull is drawn, smallest to largest. */
  const SCALE: Record<HullId, number> = { sloop: 0.72, brigantine: 0.88, frigate: 1.04, clipper: 0.94 };

  // Start from a brigantine if one can be had, or else a coin's worth of troops.
  const opening = untrack(() => {
    const one: Fleet = { brigantine: 1 };
    if (maxShips > 0 && suggest(costOf(one, 0, 0, false)) !== null) return { ships: one, troops: 0 };
    return { ships: {} as Fleet, troops: Math.min(perCoin, troopRoom({})) };
  });
  let ships = $state<Fleet>(opening.ships);
  let troops = $state(opening.troops);
  let captains = $state(0);
  let guns = $state(false);
  let chosen = $state<string[]>(untrack(() => suggest(costOf(opening.ships, opening.troops, 0, false)) ?? []));

  const count = $derived(fleetSize(ships));
  const cost = $derived(costOf(ships, troops, captains, guns));
  const room = $derived(troopRoom(ships));
  const why = $derived(problem(ships, troops, captains, guns, chosen));
  const nothing = $derived(count + troops + captains === 0 && !guns);

  /** Changes what is built, and picks the best way to pay for it afresh. */
  function set(nextShips: Fleet, nextTroops: number, nextCaptains = captains, nextGuns = guns) {
    ships = nextShips;
    guns = nextGuns;
    const space = troopRoom(ships);
    captains = Math.max(0, Math.min(captainsLeft, space, nextCaptains));
    troops = Math.max(0, Math.min(space - captains, nextTroops));
    chosen = suggest(costOf(ships, troops, captains, guns)) ?? islands.filter((i) => i.coin > 0).map((i) => i.key);
  }

  const add = (id: HullId, by: number) => set({ ...ships, [id]: Math.max(0, (ships[id] ?? 0) + by) }, troops);

  function toggle(key: string) {
    chosen = chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key];
  }

  const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
</script>

<h2>Build at {place}</h2>
<p>
  One action token builds as many ships and troops as the port has room for{maxShips === 0 ? ', and the port is full of ships' : ''}. Troops and
  captains go aboard the ships here, new ones included.
</p>

<div class="steppers">
  {#each HULL_IDS as id (id)}
    {@const hull = hulls[id]}
    {@const n = ships[id] ?? 0}
    <div class="stepper" class:locked={hull.locked !== null}>
      <svg viewBox="-50 -42 100 84" aria-hidden="true"><g transform="scale({SCALE[id]})">{@html drawShip(faction)}</g></svg>
      <span class="what">
        {HULLS[id].name}
        <small>{hull.locked ?? `${coins(hull.cost)}. ${HULLS[id].role}.`}</small>
      </span>
      {#if hull.locked === null}
        <button aria-label="One {HULLS[id].name.toLowerCase()} fewer" disabled={n === 0} onclick={() => add(id, -1)}>−</button>
        <span class="n num" aria-live="polite">{n}</span>
        <button aria-label="One {HULLS[id].name.toLowerCase()} more" disabled={count >= maxShips} onclick={() => add(id, 1)}>+</button>
      {/if}
    </div>
  {/each}
  <div class="stepper">
    <svg viewBox="-36 -112 72 116" aria-hidden="true">{@html drawTroop(faction)}</svg>
    <span class="what">
      Troops
      <small><span class="num">{perCoin}</span> for a coin; room aboard for <span class="num">{room - captains}</span></small>
    </span>
    <button aria-label="One troop fewer" disabled={troops === 0} onclick={() => set(ships, troops - 1)}>−</button>
    <span class="n num" aria-live="polite">{troops}</span>
    <button aria-label="One troop more" disabled={troops + captains >= room} onclick={() => set(ships, troops + 1)}>+</button>
  </div>
  <div class="stepper" class:locked={captainsLeft === 0 && captains === 0}>
    <svg viewBox="-36 -118 72 122" aria-hidden="true">{@html drawCaptain(faction)}</svg>
    <span class="what">
      {CAPTAIN.name}
      <small>{captainsLeft === 0 && captains === 0 ? 'Your crews already follow every captain they can.' : `${coins(captainCost)}. Hits easily, shrugs off a hit.`}</small>
    </span>
    {#if captainsLeft > 0 || captains > 0}
      <button aria-label="One captain fewer" disabled={captains === 0} onclick={() => set(ships, troops, captains - 1)}>−</button>
      <span class="n num" aria-live="polite">{captains}</span>
      <button aria-label="One captain more" disabled={captains >= captainsLeft || troops + captains >= room} onclick={() => set(ships, troops, captains + 1)}
        >+</button
      >
    {/if}
  </div>
  {#if battery}
    <div class="stepper" class:locked={battery.built}>
      <svg viewBox="-50 -42 100 84" aria-hidden="true">{@html drawPort(faction)}</svg>
      <span class="what">
        Battery
        <small>{battery.built ? 'This port already has its guns.' : `${coins(battery.cost)}. Fights for the port like a ship that cannot sail.`}</small>
      </span>
      {#if !battery.built}
        <button aria-label="No battery" disabled={!guns} onclick={() => set(ships, troops, captains, false)}>−</button>
        <span class="n num" aria-live="polite">{guns ? 1 : 0}</span>
        <button aria-label="A battery" disabled={guns} onclick={() => set(ships, troops, captains, true)}>+</button>
      {/if}
    </div>
  {/if}
</div>

<p class="cost">Costs <span class="num">{cost}</span> {cost === 1 ? 'coin' : 'coins'}</p>

<PayPicker currency="coin" {cost} {purse} {islands} {chosen} problem={nothing ? null : why} ontoggle={toggle} />

<button class="go" disabled={why !== null} onclick={() => onbuild(ships, troops, captains, guns, chosen)}>
  {#if nothing}
    Choose what to build
  {:else}
    Build {[
      count > 0 && fleetWords(ships),
      troops > 0 && `${troops} ${troops === 1 ? 'troop' : 'troops'}`,
      captains > 0 && (captains === 1 ? 'a captain' : `${captains} captains`),
      guns && 'a battery',
    ]
      .filter(Boolean)
      .join(' and ')}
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
  .stepper.locked {
    opacity: 0.6;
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
