<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    open: boolean;
    label: string;
    onclose: () => void;
    children: Snippet;
  }
  let { open, label, onclose, children }: Props = $props();

  let dialog: HTMLDialogElement;
  $effect(() => {
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  });
</script>

<!-- A click that lands on the dialog element itself is a click on the backdrop. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} aria-label={label} {onclose} onclick={(e) => e.target === dialog && onclose()}>
  <div class="body">
    {@render children()}
    <button class="close" onclick={onclose} aria-label="Close">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
    </button>
  </div>
</dialog>

<style>
  dialog {
    box-sizing: border-box;
    width: min(440px, calc(100vw - 24px));
    max-height: calc(100dvh - 24px);
    padding: 0;
    border: 1px solid #ffc48a59;
    border-radius: 18px;
    background: #1a2044;
    color: var(--foam);
    overflow: auto;
    overscroll-behavior: contain;
  }
  dialog::backdrop {
    background: #0d1226b8;
  }
  .body {
    position: relative;
    padding: 26px 24px 24px;
  }
  .close {
    position: absolute;
    top: 10px;
    right: 10px;
    width: 44px;
    height: 44px;
    padding: 10px;
    border: 0;
    border-radius: 50%;
    background: none;
    color: inherit;
    cursor: pointer;
  }
  .close:hover {
    color: var(--sun);
  }
  .close:focus-visible {
    outline: 2px solid var(--sun);
  }
  .close svg {
    display: block;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
  }
</style>
