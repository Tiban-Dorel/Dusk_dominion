<script lang="ts" module>
  /** A big word across the middle of the screen for a moment that matters: a new year, a battle. */
  export interface Shout {
    readonly id: number;
    readonly title: string;
    readonly sub?: string;
    readonly tone?: 'gold' | 'red';
  }
</script>

<script lang="ts">
  import Words from './Words.svelte';

  interface Props {
    shout: Shout | null;
  }
  let { shout }: Props = $props();
</script>

{#if shout}
  {#key shout.id}
    <div class="banner {shout.tone ?? 'gold'}" aria-live="polite">
      <div class="ribbon"></div>
      <p class="title"><Words text={shout.title} /></p>
      {#if shout.sub}<p class="sub">{shout.sub}</p>{/if}
    </div>
  {/key}
{/if}

<style>
  .banner {
    position: fixed;
    left: 0;
    right: 0;
    top: 38%;
    z-index: 15;
    display: grid;
    justify-items: center;
    pointer-events: none;
    color: #ffdca0;
    text-align: center;
    /* Fast in, a long slow drift while it is read, then gone: the moment hangs in the air. */
    animation: hold 2s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
  }
  .ribbon {
    position: absolute;
    inset: -14px 0;
    background: linear-gradient(90deg, transparent, #0d1226d8 18%, #0d1226d8 82%, transparent);
    border-block: 1px solid #ffc48a55;
    transform-origin: center;
    animation: unfurl 2s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
  }
  .red {
    color: #ffb3a6;
  }
  .red .ribbon {
    background: linear-gradient(90deg, transparent, #3a0f22e0 18%, #3a0f22e0 82%, transparent);
    border-color: #ff6b5e77;
  }
  p {
    position: relative;
    margin: 0;
    text-shadow: 0 2px 14px #0d1226;
  }
  .title {
    font-size: clamp(2.4rem, 11vw, 4rem);
    line-height: 1.1;
    letter-spacing: 0.02em;
    animation: slow 2s cubic-bezier(0.15, 0.9, 0.25, 1) forwards;
  }
  .sub {
    font-size: 1.2rem;
    color: var(--foam);
    opacity: 0.9;
  }
  @keyframes hold {
    0% {
      opacity: 0;
    }
    10%,
    78% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
  @keyframes unfurl {
    from {
      transform: scaleX(0.2);
    }
    18% {
      transform: none;
    }
  }
  @keyframes slow {
    from {
      transform: scale(1.5);
      filter: blur(6px);
    }
    15% {
      transform: scale(1);
      filter: none;
    }
    to {
      transform: scale(1.08);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .title,
    .ribbon {
      animation: none;
    }
  }
</style>
