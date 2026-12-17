<script lang="ts">
  import { CARDS, type Card } from '../engine/cards';
  import { drawCard } from '../render/cards';

  interface Props {
    title: string;
    note: string;
    cards: readonly Card[];
    /** Where each card is now, when it could come from more than one pile. */
    whereOf?: (card: Card) => string;
    /** A label for choosing none, when choosing is optional. */
    skip?: string;
    onchoose: (cardId: number | null) => void;
  }
  let { title, note, cards, whereOf, skip, onchoose }: Props = $props();
</script>

<h2>{title}</h2>
<p>{note}</p>

<ul>
  {#each cards as card (card.id)}
    <li>
      <button class="row" onclick={() => onchoose(card.id)}>
        <svg viewBox="0 0 100 170" aria-hidden="true">{@html drawCard(card)}</svg>
        <span>
          <b>{CARDS[card.kind].name}</b>
          {#if whereOf}<small>{whereOf(card)}</small>{/if}
          {CARDS[card.kind].tag}
        </span>
      </button>
    </li>
  {/each}
</ul>

{#if skip}
  <button class="skip" onclick={() => onchoose(null)}>{skip}</button>
{/if}

<style>
  h2,
  p {
    margin: 0 0 8px;
    font-weight: 400;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 6px;
    max-height: 60vh;
    overflow: auto;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 6px 10px;
    border-radius: 10px;
    border: 1.5px solid #f7e6d330;
    background: #0d122680;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .row:hover,
  .row:focus-visible {
    border-color: #ffc48a;
  }
  .row svg {
    flex: none;
    width: 44px;
  }
  .row span {
    display: grid;
    gap: 2px;
  }
  small {
    opacity: 0.7;
  }
  .skip {
    margin-top: 10px;
    font: inherit;
    padding: 6px 18px;
    border-radius: 999px;
    border: 1.5px solid #f7e6d360;
    background: transparent;
    color: inherit;
    cursor: pointer;
  }
</style>
