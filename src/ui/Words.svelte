<script lang="ts">
  /** Text with its numbers set in a plainer face: IM Fell's old-style 1 and 0 read as the letters I and o. */
  interface Props {
    text: string;
  }
  let { text }: Props = $props();

  const parts = $derived(text.split(/(\d+)/).filter(Boolean));
</script>

{#each parts as part, i (i)}{#if /^\d+$/.test(part)}<span class="num">{part}</span>{:else}{part}{/if}{/each}
