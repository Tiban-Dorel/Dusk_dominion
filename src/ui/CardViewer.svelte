<script lang="ts" module>
  /** What the player can do with a card right now. */
  export interface CardUse {
    /** The button's words, or null for no button. */
    readonly action: string | null;
    /** Why it cannot be played, or what happens to it instead. */
    readonly note: string | null;
  }
</script>

<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { CARDS, type Card } from '../engine/cards';
  import { drawCard } from '../render/cards';

  interface Props {
    cards: readonly Card[];
    /** The card to show first. */
    first: number;
    piles: { deck: number; discard: number };
    useOf: (card: Card) => CardUse;
    onuse: (card: Card) => void;
    onclose: () => void;
  }
  let { cards, first, piles, useOf, onuse, onclose }: Props = $props();

  let strip: HTMLDivElement;
  let shown = $state(0);
  const card = $derived(cards[Math.min(shown, cards.length - 1)]);
  const info = $derived(card && CARDS[card.kind]);
  const use = $derived(card ? useOf(card) : null);

  onMount(() => {
    const index = Math.max(0, cards.findIndex((c) => c.id === first));
    shown = index;
    // Jump straight to the tapped card, then let later moves glide.
    tick().then(() => scrollTo(index, 'instant'));
    playButton?.focus({ preventScroll: true });
  });

  function scrollTo(index: number, behavior: ScrollBehavior = 'smooth') {
    const el = strip?.children[index] as HTMLElement | undefined;
    if (!el) return;
    strip.scrollTo({ left: el.offsetLeft - (strip.clientWidth - el.clientWidth) / 2, behavior });
  }

  /** The card nearest the middle of the strip is the one being looked at. */
  function onscroll() {
    const middle = strip.scrollLeft + strip.clientWidth / 2;
    let best = 0;
    let bestDistance = Infinity;
    [...strip.children].forEach((el, i) => {
      const box = el as HTMLElement;
      const distance = Math.abs(box.offsetLeft + box.clientWidth / 2 - middle);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    });
    shown = best;
  }

  function step(by: number) {
    const next = Math.max(0, Math.min(cards.length - 1, shown + by));
    shown = next;
    scrollTo(next);
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onclose();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(1);
    }
  }

  let playButton = $state<HTMLButtonElement>();
</script>

<svelte:window {onkeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="veil" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="viewer" role="dialog" aria-modal="true" aria-label="Your hand">
    <header>
      <h2>Your hand</h2>
      <p>
        <span class="num">{cards.length}</span> {cards.length === 1 ? 'card' : 'cards'} · draw pile
        <span class="num">{piles.deck}</span> · discard <span class="num">{piles.discard}</span>
      </p>
      <button class="close" onclick={onclose} aria-label="Close your hand">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </header>

    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="strip" bind:this={strip} {onscroll} onclick={(e) => e.target === e.currentTarget && onclose()}>
      {#each cards as c, i (c.id)}
        <button
          class="big"
          class:current={i === shown}
          style:--delay="{Math.abs(i - shown) * 40}ms"
          aria-label={CARDS[c.kind].name}
          aria-current={i === shown}
          onclick={() => (i === shown ? use?.action && onuse(c) : step(i - shown))}
        >
          <svg viewBox="0 0 100 170" aria-hidden="true">{@html drawCard(c)}</svg>
        </button>
      {/each}
    </div>

    {#if cards.length > 1}
      <div class="dots" aria-hidden="true">
        {#each cards as c, i (c.id)}
          <span class:on={i === shown}></span>
        {/each}
      </div>
    {/if}

    {#if card && info && use}
      <section aria-live="polite">
        {#key card.id}
          <div class="text">
            <h3>{info.name}</h3>
            <p>{info.text}</p>
            {#if info.flavor}<p class="flavor">{info.flavor}</p>{/if}
            {#if use.note}<p class="note" class:battle={info.when === 'battle'}>{use.note}</p>{/if}
          </div>
        {/key}
        {#if use.action}
          <button class="use" bind:this={playButton} onclick={() => onuse(card)}>{use.action}</button>
        {:else}
          <button class="use quiet" onclick={onclose}>Back to the map</button>
        {/if}
      </section>
    {/if}
  </div>
</div>

<style>
  .veil {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    align-items: end;
    background: #0d1226c8;
    animation: fade 0.2s ease-out;
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  .viewer {
    display: grid;
    gap: 10px;
    box-sizing: border-box;
    width: 100%;
    max-width: 720px;
    max-height: 100dvh;
    margin: 0 auto;
    padding: 14px 0 max(16px, env(safe-area-inset-bottom));
    color: var(--foam);
    animation: rise 0.32s cubic-bezier(0.2, 0.9, 0.3, 1);
  }
  @keyframes rise {
    from {
      transform: translateY(40px);
      opacity: 0;
    }
  }
  header {
    position: relative;
    padding: 0 64px 0 20px;
  }
  h2,
  h3,
  p {
    margin: 0;
    font-weight: 400;
  }
  h2 {
    font-size: 1.5rem;
  }
  header p {
    font-size: 0.95rem;
    opacity: 0.8;
  }
  .close {
    position: absolute;
    top: -6px;
    right: 12px;
    width: 46px;
    height: 46px;
    padding: 11px;
    border: 1px solid #ffc48a59;
    border-radius: 50%;
    background: var(--panel);
    color: inherit;
    cursor: pointer;
  }
  .close svg {
    display: block;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
  }
  .strip {
    --card: min(56vw, 230px, calc((100dvh - 330px) / 1.7));
    display: flex;
    gap: 14px;
    padding: 18px calc(50% - var(--card) / 2) 10px;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .strip::-webkit-scrollbar {
    display: none;
  }
  .big {
    flex: none;
    width: var(--card);
    padding: 0;
    border: 0;
    border-radius: 9px;
    background: none;
    cursor: pointer;
    scroll-snap-align: center;
    box-shadow: 0 10px 26px #0d1226d0;
    transform: scale(0.86);
    opacity: 0.6;
    transition:
      transform 0.25s ease-out,
      opacity 0.25s,
      box-shadow 0.25s;
    animation: deal 0.42s cubic-bezier(0.2, 0.9, 0.3, 1.1) var(--delay) backwards;
    -webkit-tap-highlight-color: transparent;
  }
  @keyframes deal {
    from {
      transform: translateY(60px) scale(0.7);
      opacity: 0;
    }
  }
  .big.current {
    transform: none;
    opacity: 1;
    box-shadow:
      0 0 0 2px #ffc48a99,
      0 12px 30px #0d1226e0,
      0 0 40px #ffc48a40;
  }
  .big svg {
    display: block;
    width: 100%;
    border-radius: 9px;
  }
  .big:focus-visible {
    outline: 3px solid var(--sun);
    outline-offset: 3px;
  }
  .dots {
    display: flex;
    justify-content: center;
    gap: 6px;
  }
  .dots span {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #f7e6d340;
    transition:
      background 0.2s,
      transform 0.2s;
  }
  .dots .on {
    background: var(--sun);
    transform: scale(1.3);
  }
  section {
    display: grid;
    gap: 12px;
    margin: 0 16px;
    padding: 14px 16px 16px;
    border: 1px solid #ffc48a40;
    border-radius: 18px;
    background: #1a2044f2;
  }
  .text {
    min-height: 5.2em;
    animation: fade 0.2s ease-out;
  }
  h3 {
    font-size: 1.4rem;
    color: var(--sun);
  }
  .text p {
    margin-top: 4px;
    font-size: 1.08rem;
    line-height: 1.35;
  }
  .text .flavor {
    font-size: 0.92rem;
    font-style: italic;
    opacity: 0.75;
  }
  .text .note {
    color: #c9cde6;
    font-size: 1rem;
  }
  .text .note.battle {
    color: #ff9d8f;
  }
  .use {
    width: 100%;
    padding: 13px;
    border: 0;
    border-radius: 14px;
    background: var(--sun);
    color: #3a1f3a;
    font: inherit;
    font-size: 1.3rem;
    cursor: pointer;
    transition: transform 0.12s;
  }
  .use:active {
    transform: scale(0.97);
  }
  .use.quiet {
    border: 1px solid #ffc48a59;
    background: #26305c;
    color: inherit;
    font-size: 1.15rem;
  }
  .use:focus-visible,
  .close:focus-visible {
    outline: 2px solid var(--foam);
    outline-offset: 2px;
  }
  /* Phones on their side: cards on the left, words on the right. */
  @media (max-height: 500px) and (orientation: landscape) {
    .viewer {
      grid-template-columns: 1fr minmax(260px, 40%);
      grid-template-rows: auto 1fr auto;
      align-items: center;
      max-width: none;
      height: 100dvh;
      padding: 10px max(12px, env(safe-area-inset-right)) 10px max(12px, env(safe-area-inset-left));
    }
    header {
      grid-column: 1 / -1;
    }
    .strip {
      --card: min(34vw, calc(100dvh - 120px) / 1.7);
      grid-row: 2 / 4;
      align-self: stretch;
      align-items: center;
      padding-top: 6px;
    }
    .dots {
      display: none;
    }
    section {
      grid-row: 2 / 4;
      margin: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .veil,
    .viewer,
    .big,
    .text {
      animation: none;
    }
  }
</style>
