<script lang="ts">
  import App from './App.svelte';
  import { clearSave, loadSave, rewindSave } from './storage';

  /**
   * The page’s last line of defence: if the game’s screen breaks while drawing, this page takes its place instead of
   * a blank window. The game was saved before the move that broke it, so the player can take it up again, step back a
   * turn if the latest state is what breaks, or start afresh.
   */

  let failure = $state<string | null>(null);
  /** Whether there is still an earlier turn to go back to. */
  let canRewind = $state(false);

  function onFailure(error: unknown) {
    console.error('The game’s screen broke', error);
    failure = error instanceof Error ? error.message : String(error);
    canRewind = (loadSave()?.checkpoints.length ?? 0) > 0;
  }

  function again(reset: () => void, how: 'resume' | 'rewind' | 'fresh') {
    if (how === 'rewind') rewindSave();
    if (how === 'fresh') clearSave();
    failure = null;
    reset();
  }
</script>

<svelte:boundary onerror={onFailure}>
  <App />

  {#snippet failed(_error, reset)}
    <main>
      <h1>The lantern gutters</h1>
      <p>Something broke while the sea was being drawn. Your game was saved before the last move.</p>
      <div class="choices">
        <button onclick={() => again(reset, 'resume')}>Back to the start menu</button>
        {#if canRewind}
          <button onclick={() => again(reset, 'rewind')}>Go back a turn</button>
        {/if}
        <button onclick={() => again(reset, 'fresh')}>Forget the saved game</button>
        <button onclick={() => location.reload()}>Reload the page</button>
      </div>
      {#if failure}
        <details>
          <summary>What went wrong</summary>
          <pre>{failure}</pre>
        </details>
      {/if}
    </main>
  {/snippet}
</svelte:boundary>

<style>
  main {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 24px 16px;
    background: radial-gradient(ellipse at 50% 120%, #4b3366 0%, #13224a 60%, #0d1226 100%);
    color: #f7e6d3;
    text-align: center;
  }
  h1 {
    margin: 0;
    font-weight: 400;
    color: #ffc48a;
  }
  p {
    max-width: 32rem;
    margin: 0;
  }
  .choices {
    display: grid;
    gap: 8px;
    width: min(100%, 20rem);
  }
  button {
    font: inherit;
    padding: 8px 20px;
    border-radius: 999px;
    border: 2px solid #ffc48a;
    background: #97284e;
    color: inherit;
    cursor: pointer;
  }
  details {
    max-width: 32rem;
    opacity: 0.7;
    font-size: 0.85rem;
  }
  pre {
    white-space: pre-wrap;
    text-align: left;
  }
</style>
