<script lang="ts">
  import { HORRORS, type HorrorKind } from '../engine/deep';
  import type { FactionId } from '../engine/factions';
  import { HULLS, type HullId } from '../engine/hulls';
  import { drawHorror } from '../render/deep';
  import type { Point } from '../render/layout';
  import { drawCaptain, drawShip, drawTroop } from '../render/ship';

  interface Props {
    at: Point;
    faction: FactionId;
    scale: number;
    faded: boolean;
    /** Troops aboard, captains included: a carved marine by the stern, with how many. */
    troops?: number;
    /** Brass plating, shown as a ring round the hull. */
    plated?: boolean;
    /** Set for a piece of the Deep, drawn as its creature or ship instead of the faction's. */
    horror?: HorrorKind | null;
    /** A horror's hits left, shown when it can take more than one. */
    hp?: number | null;
    /** A player's ship's hull: smaller for a sloop, larger for a frigate, with a wake behind a clipper. */
    hull?: HullId;
    /** Captains aboard, shown as a carved captain by the bow. */
    captains?: number;
    /** A horror stunned by a card: stars wheel over its head. */
    stunned?: boolean;
  }
  let { at, faction, scale, faded, troops = 0, plated = false, horror = null, hp = null, hull = 'brigantine', captains = 0, stunned = false }: Props = $props();
  const wounds = $derived(horror && HORRORS[horror].hp > 1 ? (hp ?? HORRORS[horror].hp) : null);
  /** A wounded frigate shows the hits it has left, as a horror does. */
  const hurt = $derived(!horror && hp !== null && hp < HULLS[hull].hp ? hp : null);
  const SIZE: Record<HullId, number> = { sloop: 0.78, brigantine: 1, frigate: 1.16, clipper: 0.96 };
</script>

<g class="ship" class:faded class:horror style:transform="translate({at.x}px, {at.y}px) scale({scale})" aria-hidden="true">
  <!-- The inner group rises from the water when a ship is built; the outer one sails. -->
  <g class="hull">
    {#if plated}
      <ellipse cx="0" cy="22" rx="40" ry="10" fill="none" stroke="#f0b55a" stroke-width="3" stroke-dasharray="6 4" />
    {/if}
    {#if horror}
      {@html drawHorror(horror)}
      {#if stunned}
        <!-- Stunned: a ring of little stars wheeling over it until it comes to its senses. -->
        <g class="daze" transform="translate(0 -62)">
          <ellipse rx="26" ry="7" fill="none" stroke="#ffe7a8" stroke-width="1.6" stroke-dasharray="4 5" opacity=".8" />
          <g class="spin">
            {#each [0, 120, 240] as turn (turn)}
              <path
                transform="rotate({turn}) translate(24 0) rotate({-turn})"
                d="M0-6l1.6 4.2 4.4.4-3.4 2.8 1 4.4L0 3.4l-3.6 2.4 1-4.4-3.4-2.8 4.4-.4Z"
                fill="#ffe7a8"
                stroke="#5a2f48"
                stroke-width=".8"
              />
            {/each}
          </g>
        </g>
      {/if}
      {#if wounds !== null}
        <g transform="translate(30 -30)">
          <circle r="11" fill="#12261d" stroke="#7be0a0" stroke-width="2" />
          <text y="5" text-anchor="middle" class="troops">{wounds}</text>
        </g>
      {/if}
    {:else}
      {#if hull === 'clipper'}
        <path d="M-46 20h-26M-44 28h-34M-46 12h-18" stroke="#f7e6d3" stroke-width="2.4" stroke-linecap="round" opacity=".55" />
      {/if}
      <g transform="scale({SIZE[hull]})">{@html drawShip(faction)}</g>
      {#if hurt !== null}
        <g transform="translate(30 -30)">
          <circle r="11" fill="#3a1420" stroke="#ff9a5a" stroke-width="2" />
          <text y="5" text-anchor="middle" class="troops">{hurt}</text>
        </g>
      {/if}
    {/if}
    {#if captains > 0}
      <!-- The captain aboard, carved, by the bow; a number with him for more than one. -->
      <g transform="translate(-40 33) scale(.3)">{@html drawCaptain(faction)}</g>
      {#if captains > 1}
        <g transform="translate(-48 -8)">
          <circle r="8" fill="#1b1420" stroke="#f0b55a" stroke-width="1.6" />
          <text y="4" text-anchor="middle" class="troops small">{captains}</text>
        </g>
      {/if}
    {/if}
    {#if troops - captains > 0}
      <!-- The troops aboard: one carved marine by the stern, and how many there are. -->
      <g transform="translate(40 33) scale(.29)">{@html drawTroop(faction)}</g>
      <g transform="translate(50 -6)">
        <circle r="10" fill="#97284e" stroke="#f7e6d3" stroke-width="2" />
        <text y="5" text-anchor="middle" class="troops">{troops - captains}</text>
      </g>
    {/if}
  </g>
</g>

<style>
  .troops {
    font: 700 14px 'IM Fell English', Georgia, serif;
    fill: #f7e6d3;
  }
  .small {
    font-size: 11px;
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
  .spin {
    transform: scaleY(0.3);
    animation: daze 2.4s linear infinite;
  }
  @keyframes daze {
    from {
      transform: scaleY(0.3) rotate(0deg);
    }
    to {
      transform: scaleY(0.3) rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ship {
      transition: none;
    }
    .hull,
    .horror .hull,
    .spin {
      animation: none;
    }
  }
</style>
