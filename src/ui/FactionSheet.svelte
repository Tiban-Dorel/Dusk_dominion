<script lang="ts">
  import { CARDS, type CardKind } from '../engine/cards';
  import { FACTIONS } from '../engine/factions';
  import { stats, victoryPoints, type Player } from '../engine/game';
  import { CAPTAIN, CAPTAIN_COST, HULL_IDS, HULLS } from '../engine/hulls';
  import { holdOf, knowsHull, reachOf, shipCost } from '../engine/stats';
  import { LEVEL_NAMES, TECHS } from '../engine/tech';
  import { FACTION_ART } from '../render/factions';
  import { ACTION_TOKEN, COIN_ICON, FLEET_ICON, MANA_ICON } from '../render/icons';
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
  /** The hulls this player can build, with what each costs, carries and how far it sails. */
  const hulls = $derived(
    HULL_IDS.map((id) => ({
      id,
      name: HULLS[id].name,
      known: knowsHull(player, id),
      needs: HULLS[id].needs ? TECHS[HULLS[id].needs!].name : null,
      cost: shipCost(s, id),
      hold: holdOf(s, id),
      reach: reachOf(s, id),
    })),
  );
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const tokens = $derived(player.tokens);
  const points = $derived(victoryPoints(player));
  const art = $derived(FACTION_ART[faction.id]);
  const pools = $derived([
    { icon: COIN_ICON, name: 'Coins', count: player.coins },
    { icon: ACTION_TOKEN, name: 'Action', count: tokens.action },
    { icon: FLEET_ICON, name: 'Fleet', count: tokens.fleet },
    { icon: MANA_ICON, name: 'Mana', count: player.mana },
  ]);
</script>

<p class="who">
  Your faction{player.out ? ', lost at sea' : ''}, <span class="num">{points}</span>
  {points === 1 ? 'ward' : 'wards'} sealed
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
    An action token sails ships, or builds ships, troops and captains in port. Troops go ashore by themselves when their
    ships reach an island, and claim it. A coin raises <span class="num">{s.recruit}</span> troops.
  </p>
</div>
<ul class="hulls">
  {#each hulls as h (h.id)}
    <li class:locked={!h.known}>
      <b>{h.name}</b>
      {#if h.known}
        {plural(h.cost, 'coin', 'coins')}, carries {plural(h.hold, 'troop', 'troops')}, sails {plural(h.reach, 'tile', 'tiles')}.
      {:else}
        Needs {h.needs}.
      {/if}
    </li>
  {/each}
  <li>
    <b>{CAPTAIN.name}</b>
    {plural(CAPTAIN_COST, 'coin', 'coins')}; you may have {s.captains === 1 ? 'one' : s.captains} at once. Hits two lower than a troop and shrugs
    off the first hit.
  </li>
</ul>

<h3>Technologies</h3>
{#if player.techs.length > 0}
  <ul class="collection">
    {#each player.techs as id (id)}
      <li title={TECHS[id].text}>{TECHS[id].name} <small>({FACTIONS[TECHS[id].faction].name}, {LEVEL_NAMES[TECHS[id].level]})</small></li>
    {/each}
  </ul>
{:else}
  <p class="none">None yet. Buy them in the market with mana, at the end of each year.</p>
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
  .hulls {
    margin: 4px 0 12px;
    padding-left: 1.1em;
  }
  .hulls li.locked {
    opacity: 0.6;
  }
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
