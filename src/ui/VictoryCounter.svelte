<script lang="ts">
  import { DOOM_MAX, OLD_ONES, dreadsOf, type OldOneId } from '../engine/deep';
  import { DEEP, WIN_POINTS } from '../engine/game';
  import { doomEye, WARD_ICON } from '../render/deep';

  interface Props {
    /** Wards the player has sealed. */
    sealed: number;
    doom: number;
    /** True once the Sleeper has woken: the eye is wide open and the track burns. */
    awake: boolean;
    /** Marks of the doom track whose despair has come: the track darkens with each. */
    dread: number;
    onclick: () => void;
    foe?: OldOneId;
  }
  let { sealed, doom, awake, dread, onclick, foe = 'ommoth' }: Props = $props();
  const DREADS = $derived(dreadsOf(foe));

  let ward = $state<SVGSVGElement>();
  let eye = $state<SVGSVGElement>();
  /** The ward seal for the player, the eye for the Deep: for particles to fly to. */
  export const spot = (player: number): Element | undefined => (player === DEEP ? eye : ward);

  const share = $derived(Math.min(1, doom / DOOM_MAX));
  const label = $derived(
    awake
      ? `Wards sealed ${sealed} of ${WIN_POINTS}. ${OLD_ONES[foe].name.split(',')[0]} is awake. Show the wards.`
      : `Wards sealed ${sealed} of ${WIN_POINTS}. Doom ${doom} of ${DOOM_MAX}.${dread > 0 ? ` ${DREADS[dread - 1]!.title}.` : ''} Show the wards.`,
  );
</script>

<button class="track" class:awake class:gloom={dread === 1} class:night={dread >= 2} {onclick} aria-label={label}>
  <svg class="icon" viewBox="0 0 48 48" aria-hidden="true" bind:this={ward}>{@html WARD_ICON}</svg>
  {#key sealed}
    <span class="num" class:scored={sealed > 0}>{sealed}<small>/{WIN_POINTS}</small></span>
  {/key}
  <svg class="icon eye" viewBox="0 0 48 48" aria-hidden="true" bind:this={eye}>{@html doomEye(awake ? 1 : share)}</svg>
  <span class="meter" aria-hidden="true">
    <span class="fill" style:width="{share * 100}%"></span>
    {#each DREADS as mark, i (mark.id)}
      <span class="mark" class:come={i < dread} style:left="{(mark.at / DOOM_MAX) * 100}%"></span>
    {/each}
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
  /* Despair: the track sinks into the dark as the marks are passed. */
  .track.gloom {
    border-color: #7be0a088;
    background: linear-gradient(90deg, var(--panel) 40%, #0f2a2088);
  }
  .track.night {
    border-color: #7be0a0bb;
    background: linear-gradient(90deg, var(--panel) 20%, #12382a);
    animation: dread 3.2s ease-in-out infinite;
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
  .mark {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    margin-left: -1px;
    background: #f7e6d399;
    z-index: 1;
  }
  .mark.come {
    background: #0d1226;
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
    .track.night,
    .track.awake {
      animation: none;
    }
  }
</style>
