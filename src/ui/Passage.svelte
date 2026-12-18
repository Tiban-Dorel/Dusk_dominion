<script lang="ts">
  import { DOOM_MAX, type Dread } from '../engine/deep';
  import { doomEye } from '../render/deep';

  interface Props {
    dread: Dread;
    onclose: () => void;
  }
  let { dread, onclose }: Props = $props();

  /** Each line rises out of the dark after the one before it. */
  const LINE_MS = 1400;
  /** A tap anywhere shows the rest at once; the button then closes the page. */
  let hurried = $state(false);
  let button = $state<HTMLButtonElement>();

  $effect(() => {
    const timer = setTimeout(() => button?.focus(), LINE_MS * dread.narration.length);
    return () => clearTimeout(timer);
  });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<div class="passage" class:hurried class:late={dread.id === 'late'} role="dialog" aria-modal="true" aria-label={dread.title} tabindex="-1" onclick={() => (hurried = true)}>
  <div class="page">
    <svg class="eye" viewBox="0 0 48 48" aria-hidden="true">{@html doomEye(dread.at / DOOM_MAX)}</svg>
    <p class="kicker">Doom reaches <span class="num">{dread.at}</span> of <span class="num">{DOOM_MAX}</span></p>
    <h1>{dread.title}</h1>
    {#each dread.narration as line, i (i)}
      <p class="line" style:animation-delay="{hurried ? 0 : 600 + i * LINE_MS}ms">{line}</p>
    {/each}
    <div class="rules" style:animation-delay="{hurried ? 0 : 600 + dread.narration.length * LINE_MS}ms">
      <p>{dread.now}</p>
      <p class="ever">{dread.ever}</p>
      <button bind:this={button} onclick={(e) => { e.stopPropagation(); onclose(); }}>Sail on</button>
    </div>
  </div>
</div>

<style>
  .passage {
    position: fixed;
    inset: 0;
    z-index: 30;
    overflow: auto;
    display: grid;
    place-items: center;
    padding: max(24px, env(safe-area-inset-top)) 20px max(28px, env(safe-area-inset-bottom));
    background: radial-gradient(ellipse at 50% 110%, #12382a 0%, #0b1a1f 45%, #05070d 100%);
    color: #f7e6d3;
    animation: fall 1.2s ease-out both;
  }
  .passage.late {
    background: radial-gradient(ellipse at 50% 110%, #1d3a2c 0%, #070d10 50%, #020305 100%);
  }
  .page {
    max-width: 34rem;
    text-align: center;
  }
  .eye {
    width: 64px;
    height: 64px;
    filter: drop-shadow(0 0 14px #7be0a088);
  }
  .kicker {
    margin: 6px 0 0;
    color: #7be0a0;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    font-size: 0.85rem;
  }
  h1 {
    margin: 4px 0 18px;
    font-weight: 400;
    font-size: clamp(2rem, 7vw, 2.8rem);
    color: #c8f5dc;
    text-shadow: 0 0 22px #7be0a066;
  }
  .line,
  .rules {
    opacity: 0;
    animation: rise 1.1s ease-out forwards;
  }
  .line {
    margin: 0 0 14px;
    font-size: 1.15rem;
    line-height: 1.5;
  }
  .rules {
    margin-top: 20px;
    padding-top: 14px;
    border-top: 1px solid #7be0a044;
  }
  .rules p {
    margin: 0 0 8px;
    font-size: 1rem;
    line-height: 1.4;
    opacity: 0.85;
  }
  .ever {
    color: #7be0a0;
  }
  button {
    margin-top: 10px;
    font: inherit;
    font-size: 1.3rem;
    padding: 9px 34px;
    border-radius: 999px;
    border: 2px solid #7be0a0;
    background: #14402e;
    color: #f7e6d3;
    cursor: pointer;
    box-shadow: 0 0 20px #7be0a040;
  }
  button:focus-visible {
    outline: 2px solid #c8f5dc;
    outline-offset: 3px;
  }
  @keyframes fall {
    from {
      opacity: 0;
    }
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(10px);
      filter: blur(3px);
    }
    to {
      opacity: 1;
      transform: none;
      filter: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .passage,
    .line,
    .rules {
      animation: none;
      opacity: 1;
    }
  }
</style>
