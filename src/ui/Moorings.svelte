<script lang="ts">
  import { CARDS, MOORINGS, type Card } from '../engine/cards';
  import { drawCard } from '../render/cards';

  interface Props {
    /** The player's moored cards, oldest first. */
    cards: readonly Card[];
  }
  let { cards }: Props = $props();
</script>

<!-- Moored cards stay in play: they sit by the hand, face up, for as long as they last. -->
<section class="moorings" aria-label="Moored cards in play: {cards.length} of {MOORINGS}">
  <h3>Moored</h3>
  <ul>
    {#each cards as card, i (card.id)}
      {@const info = CARDS[card.kind]}
      <li title="{info.name}: {info.text}{cards.length === MOORINGS && i === 0 ? ' The next card you moor sends this one to your discard pile.' : ''}">
        <svg viewBox="0 0 100 170" role="img" aria-label="{info.name}. {info.text}">{@html drawCard(card)}</svg>
      </li>
    {/each}
  </ul>
</section>

<style>
  .moorings {
    position: absolute;
    left: 10px;
    bottom: calc(100% + 8px);
    padding: 4px 6px 6px;
    border-radius: 10px;
    background: #0d1226c0;
    border: 1px solid #ffc48a40;
  }
  h3 {
    margin: 0 0 3px;
    font-weight: 400;
    font-size: 0.8rem;
    color: var(--sun);
    text-align: center;
  }
  ul {
    display: flex;
    gap: 5px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    width: 40px;
    animation: moor 0.5s cubic-bezier(0.2, 1.3, 0.4, 1);
  }
  svg {
    display: block;
    width: 100%;
    filter: drop-shadow(0 2px 4px #0008);
  }
  @keyframes moor {
    from {
      transform: translateY(40px) rotate(-8deg);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    li {
      animation: none;
    }
  }
</style>
