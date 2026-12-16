<script lang="ts">
  import { FACTIONS } from '../engine/factions';
  import { victoryPoints, type Player } from '../engine/game';
  import { FACTION_ART } from '../render/factions';
  import { CROWN } from '../render/icons';

  interface Props {
    players: readonly Player[];
    onclick: () => void;
  }
  let { players, onclick }: Props = $props();

  const label = $derived(
    players.map((p) => `${FACTIONS[p.faction].name} ${victoryPoints(p)}`).join(', '),
  );
</script>

<button class="victory" {onclick} aria-label="Victory points: {label}. Show objectives.">
  <svg class="crown" viewBox="0 0 48 48" aria-hidden="true">{@html CROWN}</svg>
  {#each players as player (player.id)}
    <svg class="emblem" viewBox="0 0 64 64" aria-hidden="true">{@html FACTION_ART[player.faction].emblem}</svg>
    {#key victoryPoints(player)}
      <span class="num" class:scored={victoryPoints(player) > 0}>{victoryPoints(player)}</span>
    {/key}
  {/each}
</button>

<style>
  .victory {
    position: absolute;
    top: max(10px, env(safe-area-inset-top));
    left: max(8px, env(safe-area-inset-left));
    display: flex;
    align-items: center;
    gap: 6px;
    height: 46px;
    padding: 0 14px 0 10px;
    border: 1px solid #ffc48a66;
    border-radius: 23px;
    background: var(--panel);
    color: var(--foam);
    font-size: 1.35rem;
    cursor: pointer;
    touch-action: manipulation;
  }
  .victory:hover {
    border-color: var(--sun);
  }
  .victory:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 2px;
  }
  .crown {
    width: 28px;
  }
  .emblem {
    width: 26px;
    margin-left: 6px;
  }
  .scored {
    color: var(--sun);
    animation: score 0.9s ease-out;
  }
  @keyframes score {
    30% {
      transform: scale(2);
    }
  }
  /* Keeps clear of the rail, which fills the left edge of short screens. */
  @media (max-height: 420px) {
    .victory {
      left: max(84px, calc(env(safe-area-inset-left) + 76px));
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .scored {
      animation: none;
    }
  }
</style>
