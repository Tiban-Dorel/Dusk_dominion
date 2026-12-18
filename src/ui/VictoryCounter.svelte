<script lang="ts">
  import { DOOM_MAX } from '../engine/deep';
  import { DEEP, WIN_POINTS } from '../engine/game';
  import { doomEye, WARD_ICON } from '../render/deep';

  interface Props {
    /** Wards the player has sealed. */
    sealed: number;
    doom: number;
    /** True once the Sleeper has woken: the eye is wide open and the track burns. */
    awake: boolean;
    onclick: () => void;
  }
  let { sealed, doom, awake, onclick }: Props = $props();

  let ward = $state<SVGSVGElement>();
  let eye = $state<SVGSVGElement>();
  /** The ward seal for the player, the eye for the Deep: for particles to fly to. */
  export const spot = (player: number): Element | undefined => (player === DEEP ? eye : ward);

  const share = $derived(Math.min(1, doom / DOOM_MAX));
  const label = $derived(
    awake
      ? `Wards sealed ${sealed} of ${WIN_POINTS}. The Sleeper is awake. Show the wards.`
      : `Wards sealed ${sealed} of ${WIN_POINTS}. Doom ${doom} of ${DOOM_MAX}. Show the wards.`,
  );
</script>

<button class="track" class:awake {onclick} aria-label={label}>
  <svg class="icon" viewBox="0 0 48 48" aria-hidden="true" bind:this={ward}>{@html WARD_ICON}</svg>
  {#key sealed}
    <span class="num" class:scored={sealed > 0}>{sealed}<small>/{WIN_POINTS}</small></span>
  {/key}
  <svg class="icon eye" viewBox="0 0 48 48" aria-hidden="true" bind:this={eye}>{@html doomEye(awake ? 1 : share)}</svg>
  <span class="meter" aria-hidden="true">
    <span class="fill" style:width="{share * 100}%"></span>
  </span>
  {#key doom}
    <span class="num doom">{awake ? '!' : doom}</span>
  {/key}
</button>

<style>
  .track {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 46px;
    padding: 0 14px 0 8px;
    border: 1px solid #ffc48a66;
    border-radius: 23px;
    background: var(--panel);
    color: var(--foam);
    font-size: 1.35rem;
    cursor: pointer;
    touch-action: manipulation;
  }
  .track:hover {
    border-color: var(--sun);
  }
  .track:focus-visible {
    outline: 2px solid var(--sun);
    outline-offset: 2px;
  }
  .track.awake {
    border-color: #7be0a0;
    animation: dread 1.8s ease-in-out infinite;
  }
  @keyframes dread {
    50% {
      box-shadow: 0 0 18px #7be0a088;
    }
  }
  .icon {
    width: 30px;
  }
  .eye {
    margin-left: 6px;
  }
  small {
    font-size: 0.8rem;
    opacity: 0.7;
  }
  .meter {
    position: relative;
    width: 52px;
    height: 8px;
    border-radius: 4px;
    background: #12261d;
    overflow: hidden;
  }
  .fill {
    position: absolute;
    inset: 0 auto 0 0;
    background: linear-gradient(90deg, #3f8f68, #7be0a0);
    transition: width 0.8s ease;
  }
  .doom {
    color: #7be0a0;
    animation: score 0.9s cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  .scored {
    color: var(--sun);
    animation: score 0.9s cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  @keyframes score {
    30% {
      transform: scale(1.8);
    }
  }
  .track:active {
    transform: scale(0.97);
  }
  .num {
    display: inline-block;
    min-width: 0.6em;
  }
  @media (max-width: 380px) {
    .meter {
      width: 30px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .scored,
    .doom,
    .track.awake {
      animation: none;
    }
  }
</style>
