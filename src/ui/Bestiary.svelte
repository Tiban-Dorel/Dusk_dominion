<script lang="ts" module>
  import type { HorrorKind } from '../engine/deep';

  /** A piece of the Deep the player tapped on, for the bestiary to describe. */
  export type Beast =
    | { readonly kind: HorrorKind; readonly hp?: number }
    | { readonly kind: 'shrine' }
    | { readonly kind: 'drowned'; readonly count: number };
</script>

<script lang="ts">
  import { DROWNED, HORRORS, SHRINE } from '../engine/deep';
  import { DEEP_EMBLEM, drawHorror, drawShrine } from '../render/deep';

  interface Props {
    beast: Beast;
  }
  let { beast }: Props = $props();

  const info = $derived.by(() => {
    if (beast.kind === 'shrine') return { name: SHRINE.name, text: SHRINE.text, art: drawShrine(), line: 'Launches a Choir ship each year' };
    if (beast.kind === 'drowned') {
      const n = beast.count;
      return { name: DROWNED.name, text: DROWNED.text, art: null, line: `${n} ${n === 1 ? 'walks' : 'walk'} this island` };
    }
    const h = HORRORS[beast.kind];
    const hp = beast.hp ?? h.hp;
    const hits = 8 - h.sharpen;
    const parts = [
      `${h.dice} ${h.dice === 1 ? 'die' : 'dice'}, hitting on ${hits}+`,
      h.hp > 1 && `${hp} ${hp === 1 ? 'hit' : 'hits'} left`,
      h.bounty > 0 && `${h.bounty} ${h.bounty === 1 ? 'coin' : 'coins'} bounty`,
    ].filter(Boolean);
    return { name: h.name, text: h.text, art: drawHorror(h.kind), line: parts.join(' · ') };
  });
</script>

<p class="who">A thing of the Deep</p>
<header>
  {#if info.art}
    <svg class="art" viewBox="-60 -70 120 100" aria-hidden="true">{@html info.art}</svg>
  {:else}
    <svg class="art emblem" viewBox="0 0 64 64" aria-hidden="true">{@html DEEP_EMBLEM}</svg>
  {/if}
  <div>
    <h2>{info.name}</h2>
    <p class="line">{info.line}</p>
  </div>
</header>
<p>{info.text}</p>

<style>
  h2,
  p {
    margin: 0;
    font-weight: 400;
  }
  .who {
    padding-right: 34px;
    opacity: 0.75;
  }
  header {
    display: flex;
    align-items: center;
    gap: 14px;
    margin: 10px 0 14px;
  }
  .art {
    flex: none;
    width: 120px;
    filter: drop-shadow(0 0 12px #7be0a055);
  }
  .art.emblem {
    width: 72px;
  }
  h2 {
    font-size: 1.6rem;
    color: #7be0a0;
  }
  .line {
    margin-top: 4px;
    font-size: 1rem;
    opacity: 0.85;
  }
  p {
    font-size: 1.1rem;
    line-height: 1.45;
  }
</style>
