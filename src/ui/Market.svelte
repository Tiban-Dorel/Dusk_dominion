<script lang="ts">
  import { flip } from 'svelte/animate';
  import { scale } from 'svelte/transition';
  import { CARDS, type Card } from '../engine/cards';
  import { drawCard } from '../render/cards';
  import { COIN_ICON } from '../render/icons';

  interface Props {
    cards: readonly Card[];
    coins: number;
    /** What the rival last did here, if anything. */
    news: string;
    onbuy: (cardId: number) => void;
    ondone: () => void;
  }
  let { cards, coins, news, onbuy, ondone }: Props = $props();

  let chosenId = $state<number | null>(null);
  /** The chosen card, or the first one if it was sold. */
  const chosen = $derived(cards.find((c) => c.id === chosenId) ?? cards[0] ?? null);
  const info = $derived(chosen && CARDS[chosen.kind]);
</script>

<h2>The market</h2>
<p>
  Cards you buy go to your discard pile, and reach your hand once your deck runs out and is shuffled. You take turns
  with your rival, one card at a time.
</p>
{#if news}<p class="news">{news}</p>{/if}

<div class="purse">
  <svg viewBox="0 0 48 48" aria-hidden="true">{@html COIN_ICON}</svg>
  <span>You have {#key coins}<span class="num spent">{coins}</span>{/key} {coins === 1 ? 'coin' : 'coins'}</span>
</div>

<ul class="row" aria-label="Cards for sale">
  {#each cards as card (card.id)}
    {@const cost = CARDS[card.kind].cost}
    <li animate:flip={{ duration: 260 }} out:scale={{ duration: 220, start: 1.25, opacity: 0 }}>
      <button
        class="card"
        class:chosen={card === chosen}
        class:dear={cost > coins}
        aria-pressed={card === chosen}
        aria-label="{CARDS[card.kind].name}, {cost} coins"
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
    <button class="buy" disabled={info.cost > coins} onclick={() => onbuy(chosen.id)}>
      {#if info.cost > coins}
        Costs <span class="num">{info.cost}</span> coins
      {:else}
        Buy for <span class="num">{info.cost}</span> {info.cost === 1 ? 'coin' : 'coins'}
      {/if}
    </button>
  </section>
{:else}
  <p>The market is sold out.</p>
{/if}

<button class="done" onclick={ondone}>Done buying</button>

<style>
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
