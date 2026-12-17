<script lang="ts">
  import { CARDS, type Card } from '../engine/cards';
  import { drawCard } from '../render/cards';

  interface Props {
    cards: readonly Card[];
    open: boolean;
    /** The card picked up to be played, if any. */
    picked: number | null;
    /** Cards left in the draw pile and in the discard pile. */
    piles: { deck: number; discard: number };
    onopen: () => void;
    oncarddown: (card: Card, e: PointerEvent) => void;
    oncardclick: (card: Card, e: MouseEvent) => void;
  }
  let { cards, open, picked, piles, onopen, oncarddown, oncardclick }: Props = $props();

  const middle = $derived((cards.length - 1) / 2);
</script>

{#if open}
  <p class="hint">
    Tap a card to play it. Port and ship cards go on a glowing tile; battle cards wait for a fight.
    <small>Draw pile <span class="num">{piles.deck}</span> · Discard <span class="num">{piles.discard}</span></small>
  </p>
{/if}
<div class="hand" class:open role="group" aria-label="Your hand" style:--gaps={cards.length - 1}>
  {#each cards as card, i (card.id)}
    <button
      class="card"
      class:picked={card.id === picked}
      style:--i={i - middle}
      style:--drop="{(i - middle) ** 2}px"
      aria-label="{open ? '' : 'Open your hand: '}{CARDS[card.kind].name}. {CARDS[card.kind].text}"
      onpointerdown={(e) => oncarddown(card, e)}
      onclick={(e) => (open ? oncardclick(card, e) : onopen())}
    >
      <svg viewBox="0 0 100 170" aria-hidden="true">{@html drawCard(card)}</svg>
    </button>
  {/each}
</div>

<style>
  .hand {
    --w: 76px;
    --spread: 30px;
    --turn: 5deg;
    position: absolute;
    left: 50%;
    bottom: 0;
    width: calc(var(--w) + var(--spread) * var(--gaps));
    height: 78px;
    transform: translateX(-50%);
    pointer-events: none;
  }
  .hand.open {
    --w: min(140px, 32vw, 36vh);
    /* Big hands squeeze together to fit the screen. */
    --spread: min(105px, 14.5vw, calc((100vw - var(--w) - 24px) / max(var(--gaps), 1)));
    --turn: 4deg;
    height: calc(var(--w) * 1.7 + 30px);
  }
  .card {
    position: absolute;
    top: 8px;
    left: calc(50% - var(--w) / 2);
    width: var(--w);
    padding: 0;
    border: 0;
    background: none;
    cursor: grab;
    pointer-events: auto;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    transform: translate(calc(var(--i) * var(--spread)), calc(var(--drop) * 2)) rotate(calc(var(--i) * var(--turn)));
    transform-origin: 50% 100%;
    transition: transform 0.2s ease-out, width 0.2s ease-out, left 0.2s ease-out;
    filter: drop-shadow(0 2px 5px #0d1226b0);
  }
  .card svg {
    display: block;
    width: 100%;
  }
  .hand:not(.open):hover .card {
    top: 2px;
  }
  .hand.open .card:hover {
    top: -8px;
  }
  .card.picked {
    opacity: 0.35;
  }
  .card:focus-visible {
    outline: 3px solid var(--sun);
    outline-offset: 1px;
    border-radius: 8px;
  }
  .hint {
    position: absolute;
    left: 50%;
    bottom: calc(min(140px, 32vw, 36vh) * 1.7 + 44px);
    transform: translateX(-50%);
    box-sizing: border-box;
    width: max-content;
    max-width: calc(100vw - 24px);
    margin: 0;
    padding: 7px 16px 8px;
    border-radius: 18px;
    background: var(--panel);
    color: var(--sun);
    font-size: 1.15rem;
    text-align: center;
    pointer-events: none;
  }
  .hint small {
    display: block;
    margin-top: 2px;
    color: var(--foam);
    font-size: 0.9rem;
    opacity: 0.8;
  }
  /* Leaves room for the End button on phones. */
  @media (max-width: 500px) {
    .hand:not(.open) {
      --spread: 26px;
      left: calc(50% - 22px);
    }
  }
  @media (max-height: 500px) {
    .hand:not(.open) {
      height: 44px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .card {
      transition: none;
    }
  }
</style>
