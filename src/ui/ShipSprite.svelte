<script lang="ts">
  import type { FactionId } from '../engine/factions';
  import type { Point } from '../render/layout';
  import { drawShip } from '../render/ship';

  interface Props {
    at: Point;
    faction: FactionId;
    scale: number;
    faded: boolean;
  }
  let { at, faction, scale, faded }: Props = $props();
</script>

<g class="ship" class:faded style:transform="translate({at.x}px, {at.y}px) scale({scale})" aria-hidden="true">
  <!-- The inner group rises from the water when a ship is built; the outer one sails. -->
  <g class="hull">{@html drawShip(faction)}</g>
</g>

<style>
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
