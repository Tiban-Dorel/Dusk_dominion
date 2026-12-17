<script lang="ts">
  import { CARDS, type CardKind } from '../engine/cards';
  import { FACTIONS } from '../engine/factions';
  import { stats, victoryPoints, type Player } from '../engine/game';
  import { TECHS } from '../engine/tech';
  import { FACTION_ART } from '../render/factions';
  import { ACTION_TOKEN, COIN_ICON, FLEET_ICON, LORE_ICON, STRATEGY_ICON } from '../render/icons';
  import { drawShip } from '../render/ship';

  interface Props {
    player: Player;
    shipCount: number;
    /** Troops aboard the player's ships and ashore. */
    troops: number;
  }
  let { player, shipCount, troops }: Props = $props();

  const owned = $derived([...player.hand, ...player.deck, ...player.discard, ...player.played]);
  const s = $derived(stats(player));
  /** Each kind of card the player owns, and how many, dearest first. */
  const collection = $derived.by(() => {
    const counts = new Map<CardKind, number>();
    for (const card of owned) counts.set(card.kind, (counts.get(card.kind) ?? 0) + 1);
    return [...counts].sort(([a], [b]) => CARDS[b].cost - CARDS[a].cost);
  });

  const faction = $derived(FACTIONS[player.faction]);
  const tokens = $derived(player.tokens);
  const points = $derived(victoryPoints(player));
  const art = $derived(FACTION_ART[faction.id]);
  const pools = $derived([
    { icon: COIN_ICON, name: 'Coins', count: player.coins },
    { icon: ACTION_TOKEN, name: 'Action', count: tokens.action },
    { icon: FLEET_ICON, name: 'Fleet', count: tokens.fleet },
    { icon: STRATEGY_ICON, name: 'Strategy', count: tokens.strategy },
    { icon: LORE_ICON, name: 'Lore', count: player.lore },
  ]);
</script>

<p class="who">
  {player.controller === 'ai' ? 'A rival' : 'Your faction'}{player.out ? ', out of the game' : ''},
  <span class="num">{points}</span> victory {points === 1 ? 'point' : 'points'}
</p>

<header>
  <svg viewBox="0 0 64 64" aria-hidden="true">{@html art.emblem}</svg>
  <div>
    <h2>{faction.name}</h2>
    <p class="motto">{faction.motto}</p>
  </div>
</header>

<p>{faction.story}</p>

<h3>Treasury</h3>
<ul class="pools">
  {#each pools as pool (pool.name)}
    <li>
      <svg viewBox="0 0 48 48" aria-hidden="true">{@html pool.icon}</svg>
      <span>{pool.name} <b class="num">{pool.count}</b></span>
    </li>
  {/each}
</ul>

<h3>Ships</h3>
<div class="ship">
  <svg viewBox="-50 -42 100 84" aria-hidden="true">{@html drawShip(faction.id)}</svg>
  <p>
    <b><span class="num">{shipCount}</span> {shipCount === 1 ? 'ship' : 'ships'}, <span class="num">{troops}</span> {troops === 1 ? 'troop' : 'troops'}</b><br />
    An action token sails ships {s.range === 1 ? 'one tile' : 'up to two tiles'}, builds a new one in port for
    <span class="num">{s.buildCost}</span> {s.buildCost === 1 ? 'coin' : 'coins'}, recruits <span class="num">{s.recruit}</span> troops in port
    for a coin, or lands troops on an island. Each ship carries <span class="num">{s.hold}</span> troops.
  </p>
</div>

<h3>Technologies</h3>
{#if player.techs.length > 0}
  <ul class="collection">
    {#each player.techs as id (id)}
      <li title={TECHS[id].text}>{TECHS[id].name}</li>
    {/each}
  </ul>
{:else}
  <p class="none">None yet. Lore from rare cards pays for them in the market.</p>
{/if}

<h3>Deck</h3>
<p class="cards">
  <span class="num">{owned.length}</span> cards: <span class="num">{player.hand.length}</span> in hand,
  <span class="num">{player.deck.length}</span> to draw, <span class="num">{player.played.length}</span> played,
  <span class="num">{player.discard.length}</span> discarded.
</p>
{#if player.controller === 'human'}
  <ul class="collection">
    {#each collection as [kind, count] (kind)}
      <li title={CARDS[kind].text}><span class="num">{count}</span> × {CARDS[kind].name}</li>
    {/each}
  </ul>
{/if}

<h3>Abilities</h3>
{#if faction.action}
  <p class="none"><b>{faction.action.name}</b><br />{faction.action.text}</p>
{:else}
  <p class="none">None yet.</p>
{/if}

<style>
  header {
    display: flex;
    align-items: center;
    gap: 16px;
    padding-right: 34px;
  }
  header svg {
    flex: none;
    width: 76px;
  }
  h2 {
    margin: 0;
    font-size: 1.7rem;
    font-weight: 400;
    line-height: 1.1;
  }
  h3 {
    margin: 22px 0 8px;
    font-size: 1.2rem;
    font-weight: 400;
    color: var(--sun);
  }
  p {
    margin: 16px 0 0;
    font-size: 1.1rem;
    line-height: 1.45;
  }
  .who {
    margin: -8px 34px 14px 0;
  }
  .motto {
    margin-top: 5px;
    color: var(--sun);
    line-height: 1.25;
  }
  .pools {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 22px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 1.1rem;
  }
  .pools li {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .pools svg {
    width: 30px;
  }
  b {
    font-weight: 400;
    color: var(--sun);
  }
  .ship {
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .ship svg {
    flex: none;
    width: 96px;
    border-radius: 10px;
    background: linear-gradient(#33284f, #2f6f86);
  }
  .cards {
    margin-top: 0;
  }
  .collection {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 10px 0 0;
    padding: 0;
    list-style: none;
  }
  .collection li {
    padding: 3px 10px 4px;
    border-radius: 10px;
    background: #26305c;
    font-size: 1rem;
  }
  .ship p,
  .none {
    margin: 0;
  }
</style>
