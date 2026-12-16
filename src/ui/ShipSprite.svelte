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
  {@html drawShip(faction)}
</g>

<style>
  .ship {
    pointer-events: none;
    transition: transform 0.8s cubic-bezier(0.45, 0.05, 0.3, 1), opacity 0.15s;
  }
  .faded {
    opacity: 0.35;
  }
  @media (prefers-reduced-motion: reduce) {
    .ship {
      transition: none;
    }
  }
</style>
