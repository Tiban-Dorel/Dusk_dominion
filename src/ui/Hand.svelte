<script lang="ts">
  import { cubicOut } from 'svelte/easing';
  import { CARDS, type Card } from '../engine/cards';
  import { drawCard } from '../render/cards';

  interface Props {
    cards: readonly Card[];
    /** The card picked up to be played, if any. */
    picked: number | null;
    /** Cards that could be played right now, which glow. */
    playable: (card: Card) => boolean;
    onopen: (card: Card) => void;
    oncarddown: (card: Card, e: PointerEvent) => void;
  }
  let { cards, picked, playable, onopen, oncarddown }: Props = $props();

  const middle = $derived((cards.length - 1) / 2);

  /** Cards slide up from below, one after another, as if dealt. */
  function deal(_: Element, { index }: { index: number }) {
    return {
      delay: 60 + index * 70,
      duration: 380,
      easing: cubicOut,
      css: (t: number) => `transform: translateY(${(1 - t) * 120}%) rotate(${(1 - t) * -12}deg); opacity: ${Math.min(1, t * 2)}`,
    };
  }
  /** A card leaving the hand rises and fades. */
  function leave(_: Element) {
    return {
      duration: 260,
      easing: cubicOut,
      css: (t: number) => `transform: translateY(${(1 - t) * -60}%) scale(${1 + (1 - t) * 0.15}); opacity: ${t}`,
    };
  }
</script>

<div class="hand" role="group" aria-label="Your hand: {cards.length} cards" style:--gaps={Math.max(cards.length - 1, 1)}>
  {#each cards as card, i (card.id)}
    {@const info = CARDS[card.kind]}
    <div class="slot" style:--i={i - middle} style:--drop="{(i - middle) ** 2}px">
      <button
        class="card"
        class:picked={card.id === picked}
        class:live={playable(card)}
        aria-label="{info.name}. {info.text} Open your hand."
        onpointerdown={(e) => oncarddown(card, e)}
        onclick={() => onopen(card)}
        in:deal={{ index: i }}
        out:leave
      >
        <svg viewBox="0 0 100 170" aria-hidden="true">{@html drawCard(card)}</svg>
      </button>
    </div>
  {/each}
</div>

<style>
  .hand {
    --w: 72px;
    /* Cards squeeze together to leave room at the sides. */
    --spread: min(44px, calc((100vw - var(--w) - 40px) / var(--gaps)));
    --turn: 4deg;
    position: relative;
    width: calc(var(--w) + var(--spread) * var(--gaps));
    max-width: 100%;
    height: 66px;
    margin: 0 auto;
    pointer-events: none;
  }
  .slot {
    position: absolute;
    top: 6px;
    left: calc(50% - var(--w) / 2);
    width: var(--w);
    transform: translate(calc(var(--i) * var(--spread)), calc(var(--drop) * 1.5)) rotate(calc(var(--i) * var(--turn)));
    transform-origin: 50% 120%;
    transition: transform 0.25s ease-out;
  }
  .card {
    display: block;
    width: 100%;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: none;
    cursor: pointer;
    pointer-events: auto;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
    /* A box shadow follows the card's rounded corners and is far cheaper than a filter. */
    box-shadow: 0 2px 8px #0d1226c0;
    transition:
      translate 0.18s ease-out,
      box-shadow 0.2s,
      opacity 0.2s;
  }
  .card svg {
    display: block;
    width: 100%;
    border-radius: 6px;
  }
  .card.live {
    box-shadow:
      0 0 0 2px #ffc48acc,
      0 0 14px #ffc48a80,
      0 2px 8px #0d1226c0;
  }
  .card:hover,
  .card:focus-visible {
    translate: 0 -28%;
  }
  .card:active {
    translate: 0 -18%;
  }
  .card.picked {
    opacity: 0.3;
  }
  .card:focus-visible {
    outline: 3px solid var(--sun);
    outline-offset: 1px;
  }
  @media (min-width: 900px) and (min-height: 600px) {
    .hand {
      --w: 96px;
      --spread: min(66px, calc((100vw - 600px) / var(--gaps)));
      height: 92px;
    }
    .card:hover {
      translate: 0 -45%;
    }
  }
  @media (max-height: 500px) and (orientation: landscape) {
    .hand {
      --w: 58px;
      --spread: 34px;
      height: 46px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .slot,
    .card {
      transition: none;
    }
  }
</style>
