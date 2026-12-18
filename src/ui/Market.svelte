<script lang="ts">
  import { flip } from 'svelte/animate';
  import { scale } from 'svelte/transition';
  import { CARDS, type Card } from '../engine/cards';
  import { FACTIONS } from '../engine/factions';
  import { drawCard } from '../render/cards';
  import { COIN_ICON, MANA_ICON } from '../render/icons';
  import PayPicker, { type Isle } from './PayPicker.svelte';

  interface Props {
    cards: readonly Card[];
    coins: number;
    /** The player's islands not yet spent this year. */
    islands: readonly Isle[];
    /** The best islands to spend for a cost, or null if it cannot be paid. */
    suggest: (cost: number) => string[] | null;
    /** Why a cost cannot be paid with these islands and the purse, or null. */
    problem: (cost: number, keys: readonly string[]) => string | null;
    /** News to tell in the market, if any. */
    news: string;
    onbuy: (cardId: number, keys: readonly string[]) => void;
    ondone: () => void;
  }
  let { cards, coins, islands, suggest, problem, news, onbuy, ondone }: Props = $props();

  let chosenId = $state<number | null>(null);
  /** The chosen card, or the first one if it was sold. */
  const chosen = $derived(cards.find((c) => c.id === chosenId) ?? cards[0] ?? null);
  const info = $derived(chosen && CARDS[chosen.kind]);
  /** Mana and coins together: what the player could spend on cards this year. */
  const mana = $derived(islands.reduce((n, i) => n + i.mana, 0));
  const affords = (cost: number) => suggest(cost) !== null;

  /** The islands to spend on the chosen card: the best way to pay, until the player picks otherwise. */
  let picked = $state<{ cardId: number; keys: string[] } | null>(null);
  const keys = $derived.by(() => {
    if (!chosen || !info) return [];
    return picked?.cardId === chosen.id ? picked.keys : (suggest(info.cost) ?? islands.filter((i) => i.mana > 0).map((i) => i.key));
  });
  const why = $derived(info ? problem(info.cost, keys) : null);

  function toggle(key: string) {
    if (!chosen) return;
    picked = { cardId: chosen.id, keys: keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key] };
  }
</script>

<h2>The market</h2>
<p>
  The sea’s black market: cursed gold, ghost crews and drowned books. Pay with the mana of your islands, and coins for
  the rest. Cards you buy go to your discard pile, and reach your hand once your deck runs out and is shuffled. A <b>pact</b> raises doom when played; <b>cursed</b> treasure leaves
  a Cursed Doubloon in your deck. Each year the oldest card nobody bought sinks out of the market.
</p>
{#if news}<p class="news">{news}</p>{/if}

<div class="purse">
  <svg viewBox="0 0 48 48" aria-hidden="true">{@html MANA_ICON}</svg>
  <span>{#key mana}<span class="num spent">{mana}</span>{/key} mana in your islands</span>
  <svg viewBox="0 0 48 48" aria-hidden="true">{@html COIN_ICON}</svg>
  <span>{#key coins}<span class="num spent">{coins}</span>{/key} {coins === 1 ? 'coin' : 'coins'}</span>
</div>

<ul class="row" aria-label="Cards for sale">
  {#each cards as card (card.id)}
    {@const cost = CARDS[card.kind].cost}
    <li animate:flip={{ duration: 260 }} out:scale={{ duration: 220, start: 1.25, opacity: 0 }}>
      <button
        class="card"
        class:chosen={card === chosen}
        class:dear={!affords(cost)}
        aria-pressed={card === chosen}
        aria-label="{CARDS[card.kind].name}, costs {cost}"
        onclick={() => (chosenId = card.id)}
      >
        <svg viewBox="0 0 100 170" aria-hidden="true">{@html drawCard(card)}</svg>
        <span class="cost num">{cost}</span>
      </button>
    </li>
  {/each}
</ul>

{#if chosen && info}
  <section aria-live="polite">
    <h3>{info.name}</h3>
    <p>{info.text}</p>
    {#if info.affinity || info.rare}
      <p class="suits">
        {info.rare ? 'Rare: only a few come to market each game.' : ''}
        {info.affinity ? `In the way of ${FACTIONS[info.affinity].name}.` : ''}
      </p>
    {/if}
    {#if info.cost > 0}
      <PayPicker currency="mana" cost={info.cost} purse={coins} {islands} chosen={keys} problem={why} ontoggle={toggle} />
    {/if}
    <button class="buy" disabled={why !== null} onclick={() => onbuy(chosen.id, keys)}>
      {#if !affords(info.cost)}
        Costs <span class="num">{info.cost}</span>: more than you can pay
      {:else}
        Buy for <span class="num">{info.cost}</span>
      {/if}
    </button>
  </section>
{:else}
  <p>The market is sold out.</p>
{/if}

<button class="done" onclick={ondone}>Done buying</button>

<style>
  .suits {
    font-size: 0.9rem;
    opacity: 0.75;
    font-style: italic;
  }
  h2,
  h3,
  p {
    margin: 0;
    font-weight: 400;
  }
  h2 {
    padding-right: 34px;
    font-size: 1.7rem;
  }
  p {
    margin-top: 8px;
    font-size: 1.05rem;
    line-height: 1.4;
  }
  .news {
    color: var(--sun);
  }
  .purse {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 14px;
    font-size: 1.2rem;
  }
  .purse svg {
    width: 28px;
  }
  .purse span + svg {
    margin-left: 10px;
  }
  .row {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(66px, 1fr));
    gap: 8px;
    margin: 14px 0 0;
    padding: 0;
    list-style: none;
  }
  .card {
    position: relative;
    width: 100%;
    padding: 0;
    border: 0;
    border-radius: 8px;
    background: none;
    cursor: pointer;
    transition: transform 0.15s;
  }
  .card svg {
    display: block;
    width: 100%;
  }
  .card:hover {
    transform: translateY(-3px);
  }
  .card.chosen {
    outline: 3px solid var(--sun);
    outline-offset: 2px;
    transform: translateY(-4px);
  }
  .spent {
    display: inline-block;
    color: #ffd77a;
    animation: bump 0.5s cubic-bezier(0.3, 1.8, 0.5, 1);
  }
  @keyframes bump {
    from {
      transform: scale(1.6);
    }
  }
  .card.dear svg {
    filter: saturate(0.5) brightness(0.7);
  }
  .cost {
    position: absolute;
    top: -6px;
    right: -6px;
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border: 2px solid #8a4f45;
    border-radius: 50%;
    background: #ffd77a;
    color: #3a1f3a;
    font-size: 1rem;
  }
  section {
    margin-top: 16px;
    padding: 12px 14px;
    border-radius: 12px;
    background: #ffc48a1a;
  }
  h3 {
    font-size: 1.3rem;
    color: var(--sun);
  }
  button.buy,
  button.done {
    width: 100%;
    margin-top: 12px;
    padding: 11px;
    border: 1px solid #ffc48a59;
    border-radius: 12px;
    background: #26305c;
    color: inherit;
    font: inherit;
    font-size: 1.2rem;
    cursor: pointer;
  }
  button.buy:enabled {
    background: var(--sun);
    color: #3a1f3a;
  }
  button.buy:active:enabled,
  button.done:active {
    transform: scale(0.97);
  }
  button.buy,
  button.done {
    transition: transform 0.12s;
  }
  button.buy:disabled {
    opacity: 0.6;
    cursor: default;
  }
  button.done:hover {
    border-color: var(--sun);
  }
  button:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 2px;
  }
</style>
