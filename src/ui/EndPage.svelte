<script lang="ts">
  import { victoryPoints, type Game, type PlayerId } from '../engine/game';
  import { roseWindow } from '../render/rose';
  import { onMount } from 'svelte';
  import { burst, centerOf } from './fx';

  interface Props {
    game: Game;
    me: PlayerId;
    onplayagain: () => void;
  }
  let { game, me, onplayagain }: Props = $props();

  const player = $derived(game.players[me]!);
  const won = $derived(game.result?.winner === me);
  const points = $derived(victoryPoints(player));
  const by = $derived(game.result?.by ?? 'sinking');
  const title = $derived(
    by === 'wards' ? 'The Sleeper is bound' : by === 'banished' ? 'Dawn' : by === 'awakened' ? 'The last dusk' : 'Lost at sea',
  );
  const story = $derived.by(() => {
    if (by === 'wards') return `The fifth ward is sealed, and Ommoth sinks back into the dark under the Maw. It will sleep for another age, and the Gloaming Choir will have to wait.`;
    if (by === 'banished') return `Ommoth, the Drowned Sun, goes down for the last time, and the sun it swallowed comes back up out of the sea. For the first time in living memory, it is morning.`;
    if (by === 'awakened') return `The year runs out with Ommoth still on the Maw. It opens its eye, the sun inside it goes out, and the dusk becomes night for good.`;
    return `Your last port is ash and your last ship is lost. There is nobody left to stand against the Choir, and the Sleeper wakes in its own time.`;
  });

  const focus = (button: HTMLButtonElement) => button.focus();

  let rose: SVGSVGElement;
  // A few bursts of gold for a win, a drift of smoke for a loss: a moment, not a fireworks show.
  onMount(() => {
    const timers = [0, 450, 900, 1500, 2300].map((delay, i) =>
      setTimeout(() => {
        const middle = centerOf(rose);
        if (!middle) return;
        const box = rose.getBoundingClientRect();
        const at = {
          x: middle.x + (i === 0 ? 0 : (Math.random() - 0.5) * box.width * 0.9),
          y: middle.y + (i === 0 ? 0 : (Math.random() - 0.6) * box.height * 0.8),
        };
        if (won) burst(at, i === 0 ? 'gold' : 'spark', i === 0 ? 1.4 : 1);
        else if (i < 3) burst(at, 'smoke', 1.2);
      }, delay + 350),
    );
    return () => timers.forEach(clearTimeout);
  });
</script>

<main class:won>
  <svg viewBox="-110 -110 220 220" aria-hidden="true" bind:this={rose}>{@html roseWindow(player.faction, won ? 'dawn' : 'night')}</svg>
  <div>
    <h1>{title}</h1>
    <p>{story}</p>
    <p class="tally">
      Year <span class="num">{game.year}</span>, <span class="num">{points}</span>
      {points === 1 ? 'ward' : 'wards'} sealed, doom <span class="num">{game.deep.doom}</span>
    </p>
    <button use:focus onclick={onplayagain}>Play again</button>
  </div>
</main>

<style>
  main {
    position: absolute;
    inset: 0;
    /* Over the whole board and its dock; only the particles go above. */
    z-index: 12;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 22px;
    padding: 20px;
    overflow: auto;
    background: radial-gradient(90% 70% at 50% 30%, #262c5c 0%, #141738 55%, var(--night) 100%);
    color: var(--foam);
    text-align: center;
    animation: rise 0.7s ease-out;
  }
  main.won {
    background: radial-gradient(90% 70% at 50% 30%, #a8566b 0%, #4b2f5c 50%, var(--night) 100%);
  }
  svg {
    flex: none;
    width: min(420px, 82vw, 52vh);
    filter: drop-shadow(0 12px 28px #0008);
    animation: reveal 1.4s cubic-bezier(0.2, 0.8, 0.2, 1);
    /* Spun as one picture, rather than redrawn and re-shadowed on each frame. */
    will-change: transform;
  }
  @keyframes reveal {
    from {
      transform: rotate(-40deg) scale(0.6);
      opacity: 0;
    }
  }
  h1 {
    animation: rise 0.8s ease-out 0.4s backwards;
  }
  p,
  button {
    animation: rise 0.8s ease-out 0.8s backwards;
  }
  h1 {
    margin: 0;
    font-size: clamp(2.8rem, 9vmin, 4.2rem);
    font-weight: 400;
    line-height: 1;
  }
  .won h1 {
    color: #ffdca0;
  }
  p {
    max-width: 24em;
    margin: 14px auto 0;
    font-size: 1.25rem;
    line-height: 1.4;
    text-wrap: balance;
  }
  .tally {
    color: var(--sun);
  }
  button {
    margin-top: 24px;
    padding: 13px 34px;
    border: 0;
    border-radius: 14px;
    background: var(--sun);
    color: #3a1f3a;
    font: inherit;
    font-size: 1.35rem;
    cursor: pointer;
  }
  button:hover {
    background: #ffd9ae;
  }
  button:focus-visible {
    outline: 2px solid var(--foam);
    outline-offset: 3px;
  }
  @media (max-height: 500px) {
    main {
      flex-direction: row;
      gap: 36px;
    }
    svg {
      width: min(44vw, 86vh);
    }
  }
  @keyframes rise {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    main,
    svg,
    h1,
    p,
    button {
      animation: none;
    }
  }
</style>
