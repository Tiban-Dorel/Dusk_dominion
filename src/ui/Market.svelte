<script lang="ts">
  import { tick } from 'svelte';
  import { flip } from 'svelte/animate';
  import { scale } from 'svelte/transition';
  import { CARDS, type CardKind } from '../engine/cards';
  import { FACTIONS } from '../engine/factions';
  import { isTech, type Ware } from '../engine/game';
  import { FOOTING_NEEDED, LEVEL_NAMES, TECHS, type TechId } from '../engine/tech';
  import { drawCard, drawTech } from '../render/cards';
  import { MANA_ICON } from '../render/icons';
  import PayPicker, { type Isle } from './PayPicker.svelte';

  interface Props {
    /** The cards and technologies for sale, face up. */
    wares: readonly Ware[];
    /** Mana kept from cards, which pays whatever the islands leave. */
    mana: number;
    /** The player's islands not yet spent this year. */
    islands: readonly Isle[];
    /** What a card costs the player, in mana. */
    price: (kind: CardKind) => number;
    /** What a technology costs the player, in mana. */
    techPrice: (id: TechId) => number;
    /** The best islands to spend for a cost, or null if it cannot be paid. */
    suggest: (cost: number) => string[] | null;
    /** Why a cost cannot be paid with these islands and the kept mana, or null. */
    problem: (cost: number, keys: readonly string[]) => string | null;
    /** News to tell in the market, if any. */
    news: string;
    onbuy: (cardId: number, keys: readonly string[]) => void;
    onlearn: (techId: TechId, keys: readonly string[]) => void;
    ondone: () => void;
  }
  let { wares, mana, islands, price, techPrice, suggest, problem, news, onbuy, onlearn, ondone }: Props = $props();

  const costOf = (w: Ware) => (isTech(w) ? techPrice(w.tech) : price(w.kind));
  const nameOf = (w: Ware) => (isTech(w) ? TECHS[w.tech].name : CARDS[w.kind].name);

  /** The ware chosen by id; the first if it was sold. */
  let choice = $state<number | null>(null);
  const chosen = $derived(wares.find((w) => w.id === choice) ?? wares[0] ?? null);
  const cost = $derived(chosen ? costOf(chosen) : 0);
  /** Mana in the islands: with the mana kept, what the player could spend on cards this year. */
  const islandMana = $derived(islands.reduce((n, i) => n + i.mana, 0));
  const affords = (c: number) => suggest(c) !== null;

  /** The islands to spend on the chosen ware: the best way to pay, until the player picks otherwise. */
  let picked = $state<{ id: number; keys: string[] } | null>(null);
  const keys = $derived.by(() => {
    if (!chosen) return [];
    return picked?.id === chosen.id ? picked.keys : (suggest(cost) ?? islands.filter((i) => i.mana > 0).map((i) => i.key));
  });
  const why = $derived(chosen ? problem(cost, keys) : null);

  /** The chosen ware's details, brought into view when the player picks one further down the market. */
  let detail = $state<HTMLElement>();
  async function choose(id: number) {
    choice = id;
    await tick();
    detail?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function toggle(key: string) {
    if (!chosen) return;
    picked = { id: chosen.id, keys: keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key] };
  }

  function buy() {
    if (!chosen) return;
    if (isTech(chosen)) onlearn(chosen.tech, keys);
    else onbuy(chosen.id, keys);
  }
</script>

<h2>The market</h2>
<p>
  The sea’s black market: cursed gold, ghost crews and drowned books. Cards are bought with <b>mana</b> only: the mana of
  your islands, and mana kept from cards for the rest. Coins never buy cards. Cards you buy go to your discard pile, and
  reach your hand once your deck runs out and is shuffled. A <b>pact</b> raises doom when played; <b>cursed</b> treasure
  leaves a Cursed Doubloon in your deck. <b>Technologies</b> come up among the cards, five mana each, and are known for
  good once bought; only those open to you ever come face up. Each year the oldest card nobody bought sinks out of the
  market.
</p>
{#if news}<p class="news">{news}</p>{/if}

<div class="purse">
  <svg viewBox="0 0 48 48" aria-hidden="true">{@html MANA_ICON}</svg>
  <span>{#key islandMana}<span class="num spent">{islandMana}</span>{/key} mana in your islands</span>
  <span class="plus">and</span>
  <span>{#key mana}<span class="num spent">{mana}</span>{/key} kept</span>
</div>

<ul class="row" aria-label="Cards for sale">
  {#each wares as ware (ware.id)}
    {@const c = costOf(ware)}
    <li animate:flip={{ duration: 260 }} out:scale={{ duration: 220, start: 1.25, opacity: 0 }}>
      <button
        class="card"
        class:chosen={chosen?.id === ware.id}
        class:dear={!affords(c)}
        aria-pressed={chosen?.id === ware.id}
        aria-label="{nameOf(ware)}{isTech(ware) ? ', a technology' : ''}, costs {c} mana"
        onclick={() => choose(ware.id)}
      >
        <svg viewBox="0 0 100 170" aria-hidden="true">{@html isTech(ware) ? drawTech(ware.tech) : drawCard(ware)}</svg>
        <span class="cost num">{c}</span>
      </button>
    </li>
  {/each}
</ul>

{#if chosen}
  <section aria-live="polite" bind:this={detail}>
    {#if isTech(chosen)}
      {@const tech = TECHS[chosen.tech]}
      <h3>{tech.name}</h3>
      <p>{tech.text}</p>
      <p class="suits">
        A level {LEVEL_NAMES[tech.level]} technology of {FACTIONS[tech.faction].name}, known for good once bought: it never
        goes into your deck.
        {FOOTING_NEEDED[tech.level] > 0 ? 'Open to you through your footing in their ways.' : ''}
      </p>
    {:else}
      {@const info = CARDS[chosen.kind]}
      <h3>{info.name}</h3>
      <p>{info.text}</p>
      {#if info.affinity || info.rare}
        <p class="suits">
          {info.rare ? 'Rare: only a few come to market each game.' : ''}
          {info.affinity ? `In the way of ${FACTIONS[info.affinity].name}.` : ''}
        </p>
      {/if}
    {/if}
    {#if cost > 0}
      <PayPicker currency="mana" {cost} purse={mana} {islands} chosen={keys} problem={why} ontoggle={toggle} />
    {/if}
    <button class="buy" disabled={why !== null} onclick={buy}>
      {#if !affords(cost)}
        Costs <span class="num">{cost}</span> mana: more than you have
      {:else}
        {isTech(chosen) ? 'Learn' : 'Buy'} for <span class="num">{cost}</span> mana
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
  .plus {
    opacity: 0.7;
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
