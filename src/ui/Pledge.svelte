<script lang="ts">
  import { CARDS, type Card } from '../engine/cards';
  import { drawCard } from '../render/cards';

  interface Props {
    /** The battle cards in the player's hand. */
    cards: readonly Card[];
    place: string;
    rival: string;
    mine: number;
    theirs: number;
    /** Troops on a beach rather than ships at sea. */
    ashore?: boolean;
    onpledge: (cardId: number | null) => void;
  }
  let { cards, place, rival, mine, theirs, ashore = false, onpledge }: Props = $props();
  const unit = (n: number) => (ashore ? (n === 1 ? 'troop' : 'troops') : n === 1 ? 'ship' : 'ships');
</script>

<h2>{ashore ? 'Battle ashore!' : 'Battle!'}</h2>
<p>
  {place}: your <span class="num">{mine}</span> {unit(mine)} against {rival}{#if theirs > 1}
    (<span class="num">{theirs}</span>){/if}. Play a battle card? The Deep knows no tricks, but it never flees.
</p>

<ul>
  {#each cards as card (card.id)}
    <li>
      <button class="row" onclick={() => onpledge(card.id)}>
        <svg viewBox="0 0 100 170" aria-hidden="true">{@html drawCard(card)}</svg>
        <span><b>{CARDS[card.kind].name}</b>{CARDS[card.kind].text.replace('Play when a battle starts. ', '')}</span>
      </button>
    </li>
  {/each}
</ul>

<button class="plain" onclick={() => onpledge(null)}>Fight without a card</button>

<style>
  h2,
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
    font-size: 1.1rem;
    line-height: 1.4;
  }
  ul {
    display: grid;
    gap: 10px;
    margin: 18px 0 0;
    padding: 0;
    list-style: none;
  }
  button {
    width: 100%;
    border: 1px solid #ffc48a59;
    border-radius: 12px;
    background: #26305c;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  button:hover {
    border-color: var(--sun);
    background: #303b6e;
  }
  button:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 2px;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 12px;
    font-size: 1.05rem;
    line-height: 1.3;
    text-align: left;
  }
  .row svg {
    flex: none;
    width: 48px;
  }
  b {
    display: block;
    font-weight: 400;
    font-size: 1.2rem;
    color: var(--sun);
  }
  .plain {
    margin-top: 12px;
    padding: 12px;
    font-size: 1.2rem;
  }
</style>
