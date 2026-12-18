<script lang="ts" module>
  import type { TechId } from '../engine/tech';

  /** A technology the player does not know yet. */
  export interface TechOffer {
    readonly id: TechId;
    /** In mana, for this player. */
    readonly cost: number;
    /** Why the player cannot buy it whatever they pay, or null. */
    readonly lock: string | null;
  }
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import { flip } from 'svelte/animate';
  import { scale } from 'svelte/transition';
  import { CARDS, type Card, type CardKind } from '../engine/cards';
  import { FACTION_IDS, FACTIONS } from '../engine/factions';
  import { FOOTING_NEEDED, LEVEL_NAMES, TECHS } from '../engine/tech';
  import { drawCard, drawTech } from '../render/cards';
  import { MANA_ICON } from '../render/icons';
  import PayPicker, { type Isle } from './PayPicker.svelte';

  interface Props {
    cards: readonly Card[];
    /** Every technology the player does not know, by faction and level. */
    techs: readonly TechOffer[];
    /** Mana kept from cards, which pays whatever the islands leave. */
    mana: number;
    /** The player's islands not yet spent this year. */
    islands: readonly Isle[];
    /** What a card costs the player, in mana. */
    price: (kind: CardKind) => number;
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
  let { cards, techs, mana, islands, price, suggest, problem, news, onbuy, onlearn, ondone }: Props = $props();

  /** What is chosen: a card by id, or a technology. */
  type Pick = { readonly kind: 'card'; readonly id: number } | { readonly kind: 'tech'; readonly id: TechId };
  let choice = $state<Pick | null>(null);
  /** The chosen card or technology; the first card if it was sold, or the first technology if no card is left. */
  const chosen = $derived.by((): Pick | null => {
    if (choice?.kind === 'card' && cards.some((c) => c.id === choice!.id)) return choice;
    if (choice?.kind === 'tech' && techs.some((t) => t.id === choice!.id)) return choice;
    if (cards[0]) return { kind: 'card', id: cards[0].id };
    return techs[0] ? { kind: 'tech', id: techs[0].id } : null;
  });
  const keyOf = (p: Pick) => `${p.kind}:${p.id}`;
  const isChosen = (p: Pick) => chosen !== null && keyOf(chosen) === keyOf(p);
  const chosenCard = $derived(chosen?.kind === 'card' ? cards.find((c) => c.id === chosen.id)! : null);
  const chosenTech = $derived(chosen?.kind === 'tech' ? techs.find((t) => t.id === chosen.id)! : null);
  const cost = $derived(chosenCard ? price(chosenCard.kind) : chosenTech ? chosenTech.cost : 0);
  /** Mana in the islands: with the mana kept, what the player could spend on cards this year. */
  const islandMana = $derived(islands.reduce((n, i) => n + i.mana, 0));
  const affords = (c: number) => suggest(c) !== null;

  /** Technologies left to buy, by faction. */
  const byFaction = $derived(
    FACTION_IDS.map((f) => ({ faction: f, offers: techs.filter((t) => TECHS[t.id].faction === f) })).filter((g) => g.offers.length > 0),
  );

  /** The islands to spend on the chosen card: the best way to pay, until the player picks otherwise. */
  let picked = $state<{ key: string; keys: string[] } | null>(null);
  const keys = $derived.by(() => {
    if (!chosen) return [];
    return picked?.key === keyOf(chosen) ? picked.keys : (suggest(cost) ?? islands.filter((i) => i.mana > 0).map((i) => i.key));
  });
  const why = $derived(chosenTech?.lock ?? (chosen ? problem(cost, keys) : null));

  /** The chosen card's details, brought into view when the player picks one further down the market. */
  let detail = $state<HTMLElement>();
  async function choose(p: Pick) {
    choice = p;
    await tick();
    detail?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function toggle(key: string) {
    if (!chosen) return;
    picked = { key: keyOf(chosen), keys: keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key] };
  }
</script>

<h2>The market</h2>
<p>
  The sea’s black market: cursed gold, ghost crews and drowned books. Cards are bought with <b>mana</b> only: the mana of
  your islands, and mana kept from cards for the rest. Coins never buy cards. Cards you buy go to your discard pile, and
  reach your hand once your deck runs out and is shuffled. A <b>pact</b> raises doom when played; <b>cursed</b> treasure
  leaves a Cursed Doubloon in your deck. Each year the oldest card nobody bought sinks out of the market.
</p>
{#if news}<p class="news">{news}</p>{/if}

<div class="purse">
  <svg viewBox="0 0 48 48" aria-hidden="true">{@html MANA_ICON}</svg>
  <span>{#key islandMana}<span class="num spent">{islandMana}</span>{/key} mana in your islands</span>
  <span class="plus">and</span>
  <span>{#key mana}<span class="num spent">{mana}</span>{/key} kept</span>
</div>

<ul class="row" aria-label="Cards for sale">
  {#each cards as card (card.id)}
    {@const c = price(card.kind)}
    <li animate:flip={{ duration: 260 }} out:scale={{ duration: 220, start: 1.25, opacity: 0 }}>
      <button
        class="card"
        class:chosen={isChosen({ kind: 'card', id: card.id })}
        class:dear={!affords(c)}
        aria-pressed={isChosen({ kind: 'card', id: card.id })}
        aria-label="{CARDS[card.kind].name}, costs {c} mana"
        onclick={() => choose({ kind: 'card', id: card.id })}
      >
        <svg viewBox="0 0 100 170" aria-hidden="true">{@html drawCard(card)}</svg>
        <span class="cost num">{c}</span>
      </button>
    </li>
  {/each}
</ul>

{#if byFaction.length > 0}
  <h3 class="techs-title">Technologies</h3>
  <p class="techs-note">
    Always for sale, and known for good once bought: a technology never goes into your deck. A level II technology needs
    a footing in its faction first: one of its technologies, or an island holding one of its relics.
  </p>
  <div class="groups">
    {#each byFaction as group (group.faction)}
      <div class="group">
        <h4>{FACTIONS[group.faction].name}</h4>
        <ul class="row small" aria-label="Technologies of {FACTIONS[group.faction].name}">
          {#each group.offers as offer (offer.id)}
            <li animate:flip={{ duration: 260 }} out:scale={{ duration: 220, start: 1.25, opacity: 0 }}>
              <button
                class="card"
                class:chosen={isChosen({ kind: 'tech', id: offer.id })}
                class:dear={!affords(offer.cost)}
                class:locked={offer.lock !== null}
                aria-pressed={isChosen({ kind: 'tech', id: offer.id })}
                aria-label="{TECHS[offer.id].name}, level {TECHS[offer.id].level}, costs {offer.cost} mana{offer.lock ? ', locked' : ''}"
                onclick={() => choose({ kind: 'tech', id: offer.id })}
              >
                <svg viewBox="0 0 100 170" aria-hidden="true">{@html drawTech(offer.id)}</svg>
                <span class="cost num">{offer.cost}</span>
                {#if offer.lock}
                  <svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                {/if}
              </button>
            </li>
          {/each}
        </ul>
      </div>
    {/each}
  </div>
{/if}

{#if chosenCard}
  {@const info = CARDS[chosenCard.kind]}
  <section aria-live="polite" bind:this={detail}>
    <h3>{info.name}</h3>
    <p>{info.text}</p>
    {#if info.affinity || info.rare}
      <p class="suits">
        {info.rare ? 'Rare: only a few come to market each game.' : ''}
        {info.affinity ? `In the way of ${FACTIONS[info.affinity].name}.` : ''}
      </p>
    {/if}
    {#if cost > 0}
      <PayPicker currency="mana" {cost} purse={mana} {islands} chosen={keys} problem={why} ontoggle={toggle} />
    {/if}
    <button class="buy" disabled={why !== null} onclick={() => onbuy(chosenCard.id, keys)}>
      {#if !affords(cost)}
        Costs <span class="num">{cost}</span> mana: more than you have
      {:else}
        Buy for <span class="num">{cost}</span> mana
      {/if}
    </button>
  </section>
{:else if chosenTech}
  {@const tech = TECHS[chosenTech.id]}
  <section aria-live="polite" bind:this={detail}>
    <h3>{tech.name}</h3>
    <p>{tech.text}</p>
    <p class="suits">
      A level {LEVEL_NAMES[tech.level]} technology of {FACTIONS[tech.faction].name}.
      {FOOTING_NEEDED[tech.level] > 0 ? 'It needs a footing in their ways: one of their technologies, or an island with one of their relics.' : 'Anyone may buy it.'}
    </p>
    {#if chosenTech.lock}
      <p class="problem" role="alert">{chosenTech.lock}</p>
    {:else}
      <PayPicker currency="mana" {cost} purse={mana} {islands} chosen={keys} problem={why} ontoggle={toggle} />
    {/if}
    <button class="buy" disabled={why !== null} onclick={() => onlearn(chosenTech.id, keys)}>
      {#if chosenTech.lock}
        Not open to you yet
      {:else if !affords(cost)}
        Costs <span class="num">{cost}</span> mana: more than you have
      {:else}
        Learn for <span class="num">{cost}</span> mana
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
  .techs-title {
    margin-top: 18px;
  }
  .techs-note {
    font-size: 0.95rem;
    opacity: 0.8;
  }
  .groups {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 0 14px;
  }
  .row.small {
    grid-template-columns: repeat(auto-fill, minmax(50px, 1fr));
    gap: 6px;
    margin-top: 8px;
  }
  h4 {
    margin: 12px 0 0;
    font-size: 1.05rem;
    font-weight: 400;
    opacity: 0.85;
  }
  .card.locked svg:first-child {
    filter: grayscale(0.8) brightness(0.55);
  }
  .card .lock {
    position: absolute;
    left: 50%;
    top: 46%;
    width: 20px;
    padding: 3px;
    border-radius: 50%;
    background: #0d1226c0;
    transform: translate(-50%, -50%);
    fill: none;
    stroke: #f7e6d3;
    stroke-width: 2;
    stroke-linecap: round;
  }
  .problem {
    color: #ff9f8a;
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
