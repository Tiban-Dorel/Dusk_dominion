<script lang="ts">
  import { HORRORS, type HorrorKind } from '../engine/deep';
  import type { FactionId } from '../engine/factions';
  import { drawHorror } from '../render/deep';
  import type { Point } from '../render/layout';
  import { drawShip } from '../render/ship';

  interface Props {
    at: Point;
    faction: FactionId;
    scale: number;
    faded: boolean;
    /** Troops aboard, shown as a badge on the stern. */
    troops?: number;
    /** Brass plating, shown as a ring round the hull. */
    plated?: boolean;
    /** Set for a piece of the Deep, drawn as its creature or ship instead of the faction's. */
    horror?: HorrorKind | null;
    /** A horror's hits left, shown when it can take more than one. */
    hp?: number | null;
  }
  let { at, faction, scale, faded, troops = 0, plated = false, horror = null, hp = null }: Props = $props();
  const wounds = $derived(horror && HORRORS[horror].hp > 1 ? (hp ?? HORRORS[horror].hp) : null);
</script>

<g class="ship" class:faded class:horror style:transform="translate({at.x}px, {at.y}px) scale({scale})" aria-hidden="true">
  <!-- The inner group rises from the water when a ship is built; the outer one sails. -->
  <g class="hull">
    {#if plated}
      <ellipse cx="0" cy="22" rx="40" ry="10" fill="none" stroke="#f0b55a" stroke-width="3" stroke-dasharray="6 4" />
    {/if}
    {#if horror}
      {@html drawHorror(horror)}
      {#if wounds !== null}
        <g transform="translate(30 -30)">
          <circle r="11" fill="#12261d" stroke="#7be0a0" stroke-width="2" />
          <text y="5" text-anchor="middle" class="troops">{wounds}</text>
        </g>
      {/if}
    {:else}
      {@html drawShip(faction)}
    {/if}
    {#if troops > 0}
      <g transform="translate(30 -26)">
        <circle r="11" fill="#97284e" stroke="#f7e6d3" stroke-width="2" />
        <text y="5" text-anchor="middle" class="troops">{troops}</text>
      </g>
    {/if}
  </g>
</g>

<style>
  .troops {
    font: 700 14px 'IM Fell English', Georgia, serif;
    fill: #f7e6d3;
  }
  .ship {
    pointer-events: none;
    transition:
      transform 0.8s cubic-bezier(0.45, 0.05, 0.3, 1),
      opacity 0.15s;
  }
  .hull {
    animation: launch 0.7s cubic-bezier(0.2, 1.4, 0.4, 1);
  }
  @keyframes launch {
    from {
      transform: translateY(26px) scale(0.4);
      opacity: 0;
    }
  }
  .horror .hull {
    animation: surface 1.1s cubic-bezier(0.2, 1, 0.4, 1);
  }
  @keyframes surface {
    from {
      transform: translateY(30px) scaleY(0.2);
      opacity: 0;
    }
  }
  .faded {
    opacity: 0.35;
  }
  @media (prefers-reduced-motion: reduce) {
    .ship {
      transition: none;
    }
    .hull,
    .horror .hull {
      animation: none;
    }
  }
</style>
