<script lang="ts" module>
  /** One of the player's islands not yet spent this year. */
  export interface Isle {
    readonly key: string;
    readonly name: string;
    readonly coin: number;
    readonly mana: number;
  }
</script>

<script lang="ts">
  import { COIN_ICON, MANA_ICON } from '../render/icons';

  interface Props {
    /** What the islands are spent for: coins to build, mana to buy cards. */
    currency: 'coin' | 'mana';
    cost: number;
    /** The purse of the same currency, which pays whatever the islands leave: coins, or mana kept from cards. */
    purse: number;
    islands: readonly Isle[];
    /** Keys of the islands to spend. */
    chosen: readonly string[];
    /** Why the chosen islands cannot pay, or null. */
    problem: string | null;
    ontoggle: (key: string) => void;
  }
  let { currency, cost, purse, islands, chosen, problem, ontoggle }: Props = $props();

  const word = $derived(currency === 'coin' ? 'coin' : 'mana');
  const paidByIslands = $derived(islands.filter((i) => chosen.includes(i.key)).reduce((n, i) => n + i[currency], 0));
  const owed = $derived(Math.max(0, cost - paidByIslands));
  /** Islands that would add nothing here. */
  const useless = (isle: Isle) => isle[currency] <= 0;
</script>

<div class="pay">
  {#if islands.length > 0}
    <p class="note">
      Spend islands for their {word}. A spent island is ready again next year, but cannot pay for anything else until
      then{currency === 'coin' ? ', cards included' : ''}.
    </p>
    <ul>
      {#each islands as isle (isle.key)}
        {@const on = chosen.includes(isle.key)}
        <li>
          <button class="isle" class:on aria-pressed={on} disabled={!on && useless(isle)} onclick={() => ontoggle(isle.key)}>
            <span class="name">{isle.name}</span>
            <span class="val" class:main={currency === 'coin'}>
              <svg viewBox="0 0 48 48" aria-hidden="true">{@html COIN_ICON}</svg><span class="num">{isle.coin}</span>
            </span>
            <span class="val" class:main={currency === 'mana'}>
              <svg viewBox="0 0 48 48" aria-hidden="true">{@html MANA_ICON}</svg><span class="num">{isle.mana}</span>
            </span>
            <svg class="mark" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              {#if on}<path d="m7 12.5 3.5 3.5L17 8.5" />{/if}
            </svg>
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="note">You have no islands ready to spend: sail troops to an island to claim it.</p>
  {/if}
  <p class="sum">
    {#if cost === 0}
      Free.
    {:else}
      {#if paidByIslands > 0}Islands pay <span class="num">{Math.min(paidByIslands, cost)}</span>{#if paidByIslands > cost} (<span class="num">{paidByIslands - cost}</span> wasted){/if}{owed > 0 ? ', and ' : '.'}{/if}
      {#if owed > 0}
        {#if currency === 'coin'}
          {paidByIslands > 0 ? 'your purse' : 'Your purse'} pays <span class="num">{owed}</span> {owed === 1 ? 'coin' : 'coins'} of your <span class="num">{purse}</span>.
        {:else}
          {paidByIslands > 0 ? 'your kept mana' : 'Your kept mana'} pays <span class="num">{owed}</span> of your <span class="num">{purse}</span>.
        {/if}
      {/if}
    {/if}
  </p>
  {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
</div>

<style>
  .pay {
    margin-top: 12px;
  }
  p {
    margin: 0 0 8px;
  }
  .note {
    font-size: 0.95rem;
    opacity: 0.8;
  }
  ul {
    display: grid;
    gap: 6px;
    margin: 0 0 10px;
    padding: 0;
    list-style: none;
  }
  .isle {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 6px 10px 6px 14px;
    border: 1px solid #ffc48a33;
    border-radius: 12px;
    background: #26305c;
    color: inherit;
    font: inherit;
    font-size: 1.05rem;
    text-align: left;
    cursor: pointer;
  }
  .isle:hover:enabled,
  .isle.on {
    border-color: var(--sun);
  }
  .isle:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .isle:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 2px;
  }
  .name {
    flex: 1;
  }
  .val {
    display: flex;
    align-items: center;
    gap: 2px;
    opacity: 0.5;
  }
  .val.main {
    opacity: 1;
  }
  .val svg {
    width: 22px;
  }
  .mark {
    flex: none;
    width: 24px;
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
  .sum {
    font-size: 1.05rem;
  }
  .problem {
    color: #ff9f8a;
  }
</style>
