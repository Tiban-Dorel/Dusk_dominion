<script lang="ts">
  import type { FactionId } from '../engine/factions';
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
  }
  let { at, faction, scale, faded, troops = 0, plated = false }: Props = $props();
</script>

<g class="ship" class:faded style:transform="translate({at.x}px, {at.y}px) scale({scale})" aria-hidden="true">
  <!-- The inner group rises from the water when a ship is built; the outer one sails. -->
  <g class="hull">
    {#if plated}
      <ellipse cx="0" cy="22" rx="40" ry="10" fill="none" stroke="#f0b55a" stroke-width="3" stroke-dasharray="6 4" />
    {/if}
    {@html drawShip(faction)}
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
  .faded {
    opacity: 0.35;
  }
  @media (prefers-reduced-motion: reduce) {
    .ship {
      transition: none;
    }
    .hull {
      animation: none;
    }
  }
</style>
