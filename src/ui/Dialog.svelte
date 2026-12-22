<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    open: boolean;
    label: string;
    onclose: () => void;
    children: Snippet;
  }
  let { open, label, onclose, children }: Props = $props();

  /** How long the closing slide takes; matches the CSS below. */
  const CLOSE_MS = 180;
  /** How far, in pixels, a sheet must be pulled down to close. */
  const PULL_TO_CLOSE = 90;

  let dialog: HTMLDialogElement;
  let closing = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Browsers may close a dialog themselves, such as on a second Escape; the owner must then hear of it. */
  let closedByUs = false;

  $effect(() => {
    if (open) {
      clearTimeout(timer);
      closing = false;
      pull = 0;
      if (!dialog.open) {
        dialog.showModal();
        // Opening focuses the first button, which may sit below a long text (the year’s report ends in one), and
        // the browser scrolls down to it; a dialog opened again also keeps where it was left. Reading starts at the top.
        dialog.scrollTop = 0;
      }
    } else if (dialog.open && !closing) {
      // Let the sheet slide away before the dialog leaves the page.
      closing = true;
      timer = setTimeout(() => {
        closing = false;
        pull = 0;
        closedByUs = true;
        dialog.close();
        closedByUs = false;
      }, CLOSE_MS);
    }
  });

  // Pulling the handle down, the way phone sheets close.
  let pull = $state(0);
  let pullFrom: { id: number; y: number } | null = null;

  function grab(e: PointerEvent) {
    pullFrom = { id: e.pointerId, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function drag(e: PointerEvent) {
    if (pullFrom?.id !== e.pointerId) return;
    pull = Math.max(0, e.clientY - pullFrom.y);
  }
  /**
   * Whether the press that ends in a click began on the backdrop. A tap on the map can open a dialog on its
   * pointerup; the click that follows then lands on the new backdrop and must not close it again.
   */
  let pressedBackdrop = false;

  function release(e: PointerEvent) {
    if (pullFrom?.id !== e.pointerId) return;
    pullFrom = null;
    if (pull > PULL_TO_CLOSE) onclose();
    else pull = 0;
  }
</script>

<!-- A click that lands on the dialog element itself is a click on the backdrop. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
  bind:this={dialog}
  class:closing
  class:pulling={pull > 0}
  style:--pull="{pull}px"
  aria-label={label}
  oncancel={(e) => {
    e.preventDefault();
    onclose();
  }}
  onclose={() => !closedByUs && open && onclose()}
  onpointerdown={(e) => (pressedBackdrop = e.target === dialog)}
  onclick={(e) => {
    if (e.target === dialog && pressedBackdrop) onclose();
    pressedBackdrop = false;
  }}
>
  <div class="grip" aria-hidden="true" onpointerdown={grab} onpointermove={drag} onpointerup={release} onpointercancel={release}>
    <span></span>
  </div>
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
    box-shadow: 0 20px 60px #0d1226;
  }
  dialog[open] {
    animation: pop 0.24s cubic-bezier(0.2, 0.9, 0.3, 1.15);
  }
  dialog.closing {
    animation: unpop 0.18s ease-in forwards;
  }
  dialog::backdrop {
    background: #0d1226b8;
    animation: fade 0.24s ease-out;
  }
  dialog.closing::backdrop {
    animation: fade 0.18s ease-in reverse forwards;
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: scale(0.94) translateY(12px);
    }
  }
  @keyframes unpop {
    to {
      opacity: 0;
      transform: scale(0.96) translateY(8px);
    }
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  .grip {
    display: none;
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

  /* Phones: a sheet that rises from the bottom, within reach of a thumb. */
  @media (max-width: 600px) and (min-height: 501px) {
    dialog {
      width: 100%;
      max-width: none;
      max-height: 88dvh;
      margin: auto 0 0;
      border-width: 1px 0 0;
      border-radius: 22px 22px 0 0;
      transform: translateY(var(--pull));
    }
    dialog[open] {
      animation: slide 0.3s cubic-bezier(0.2, 0.9, 0.3, 1);
    }
    dialog.closing {
      animation: unslide 0.18s ease-in forwards;
    }
    dialog:not(.pulling) {
      transition: transform 0.2s ease-out;
    }
    .grip {
      position: sticky;
      top: 0;
      z-index: 1;
      display: grid;
      place-items: center;
      height: 22px;
      margin-bottom: -22px;
      touch-action: none;
      cursor: grab;
    }
    .grip span {
      width: 42px;
      height: 5px;
      border-radius: 3px;
      background: #f7e6d34d;
    }
    .body {
      padding: 26px 20px max(22px, env(safe-area-inset-bottom));
    }
  }
  @keyframes slide {
    from {
      transform: translateY(100%);
    }
  }
  @keyframes unslide {
    from {
      transform: translateY(var(--pull));
    }
    to {
      transform: translateY(100%);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    dialog[open],
    dialog.closing,
    dialog::backdrop {
      animation: none;
    }
  }
</style>
