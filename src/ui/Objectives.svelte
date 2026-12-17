<script lang="ts">
  import { FACTIONS } from '../engine/factions';
  import { WIN_POINTS, type Player } from '../engine/game';
  import { OBJECTIVES, type ObjectiveId } from '../engine/objectives';
  import { FACTION_ART } from '../render/factions';

  interface Props {
    players: readonly Player[];
    revealed: readonly ObjectiveId[];
    hidden: number;
    /** Which revealed objectives each player meets right now, by player id. */
    meets: (player: Player, id: ObjectiveId) => boolean;
    onplayer: (player: Player) => void;
  }
  let { players, revealed, hidden, meets, onplayer }: Props = $props();
</script>

<h2>Objectives</h2>
<p class="rule">
  A new objective is turned face up each year. When the year ends, each side scores one face-up objective it meets, for a
  victory point. The first to <span class="num">{WIN_POINTS}</span> points wins.
</p>

{#each revealed.map((id) => OBJECTIVES[id]) as objective (objective.id)}
  <section>
    <h3>{objective.name}</h3>
    <p>{objective.text}</p>
    <ul>
      {#each players as player (player.id)}
        {@const done = player.scored.includes(objective.id)}
        <li>
          <button onclick={() => onplayer(player)}>
            <svg viewBox="0 0 64 64" aria-hidden="true">{@html FACTION_ART[player.faction].emblem}</svg>
            <span class="name">{FACTIONS[player.faction].name}</span>
            <span class="state" class:done>{done ? 'Scored' : meets(player, objective.id) ? 'Met for now' : 'Not yet'}</span>
            <svg class="mark" class:done viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              {#if done}<path d="m7 12.5 3.5 3.5L17 8.5" />{/if}
            </svg>
          </button>
        </li>
      {/each}
    </ul>
  </section>
{/each}

{#if hidden > 0}
  <p class="hidden">
    <span class="num">{hidden}</span> more {hidden === 1 ? 'objective lies' : 'objectives lie'} face down.
  </p>
{/if}

<style>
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
    margin-top: 6px;
    font-size: 1.1rem;
    line-height: 1.4;
  }
  section {
    margin-top: 20px;
  }
  .hidden {
    margin-top: 20px;
    opacity: 0.75;
  }
  h3 {
    font-size: 1.35rem;
    color: var(--sun);
  }
  ul {
    display: grid;
    gap: 8px;
    margin: 14px 0 0;
    padding: 0;
    list-style: none;
  }
  button {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 8px 12px;
    border: 1px solid #ffc48a33;
    border-radius: 12px;
    background: #26305c;
    color: inherit;
    font: inherit;
    font-size: 1.1rem;
    text-align: left;
    cursor: pointer;
  }
  button:hover {
    border-color: var(--sun);
  }
  button:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 2px;
  }
  button svg {
    flex: none;
    width: 36px;
  }
  .name {
    flex: 1;
  }
  .state.done {
    color: var(--sun);
  }
  button .mark {
    width: 24px;
    fill: none;
    stroke: #f7e6d380;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .mark.done {
    stroke: #3a1f3a;
    stroke-width: 2.4;
  }
  .mark.done circle {
    fill: var(--sun);
    stroke: var(--sun);
  }
</style>
