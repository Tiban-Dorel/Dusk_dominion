<script lang="ts">
  import { FACTIONS } from '../engine/factions';
  import { victoryPoints, type Player } from '../engine/game';
  import { FACTION_ART } from '../render/factions';
  import { ACTION_TOKEN, FLEET_ICON, STRATEGY_ICON } from '../render/icons';
  import { drawShip } from '../render/ship';

  interface Props {
    player: Player;
    shipCount: number;
  }
  let { player, shipCount }: Props = $props();

  const faction = $derived(FACTIONS[player.faction]);
  const tokens = $derived(player.tokens);
  const points = $derived(victoryPoints(player));
  const art = $derived(FACTION_ART[faction.id]);
  const pools = $derived([
    { icon: ACTION_TOKEN, name: 'Action', count: tokens.action },
    { icon: FLEET_ICON, name: 'Fleet', count: tokens.fleet },
    { icon: STRATEGY_ICON, name: 'Strategy', count: tokens.strategy },
  ]);
</script>

<p class="who">
  {player.controller === 'ai' ? 'Your rival' : 'Your faction'},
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

<h3>Tokens</h3>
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
  <p><b><span class="num">{shipCount}</span> {shipCount === 1 ? 'ship' : 'ships'}</b><br />An action token sails ships one tile, or builds a new one in port.</p>
</div>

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
  .ship p,
  .none {
    margin: 0;
  }
</style>
