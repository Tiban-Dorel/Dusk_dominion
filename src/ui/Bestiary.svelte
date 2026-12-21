<script lang="ts" module>
  import type { HorrorKind } from '../engine/deep';

  /** A piece of the Deep the player tapped on, for the bestiary to describe. */
  export type Beast =
    | { readonly kind: HorrorKind; readonly hp?: number }
    | { readonly kind: 'shrine' }
    | { readonly kind: 'drowned'; readonly count: number };
</script>

<script lang="ts">
  import { HIT_ABOVE } from '../engine/battle';
  import { DROWNED, HORRORS, OLD_ONES, type OldOneId } from '../engine/deep';
  import { drawPlate, PLATE_VIEWBOX, PLATES } from '../render/plates';

  interface Props {
    beast: Beast;
    /** How close the Sleeper is to waking: the plate cracks, and eyes open, as it rises. */
    doom: number;
    foe?: OldOneId;
  }
  let { beast, doom, foe = 'ommoth' }: Props = $props();

  const info = $derived.by(() => {
    if (beast.kind === 'shrine') {
      const old = OLD_ONES[foe];
      return { name: old.shrine.name, text: old.shrine.text, line: `Launches a ${HORRORS[old.servant].name.toLowerCase()} each year` };
    }
    if (beast.kind === 'drowned') {
      const n = beast.count;
      return { name: DROWNED.name, text: DROWNED.text, line: `${n} ${n === 1 ? 'walks' : 'walk'} this island` };
    }
    const h = HORRORS[beast.kind];
    const hp = beast.hp ?? h.hp;
    const hits = HIT_ABOVE + 1 - h.sharpen;
    const parts = [
      `${h.dice} ${h.dice === 1 ? 'die' : 'dice'}, hitting on ${hits}+`,
      h.hp > 1 && `${hp} ${hp === 1 ? 'hit' : 'hits'} left`,
      h.bounty > 0 && `${h.bounty} ${h.bounty === 1 ? 'coin' : 'coins'} bounty`,
    ].filter(Boolean);
    return { name: h.name, text: h.text, line: parts.join(' · ') };
  });
  const plate = $derived(PLATES[beast.kind]);
</script>

<p class="who">A thing of the Deep</p>
<div class="entry">
  <svg class="plate" viewBox={PLATE_VIEWBOX} role="img" aria-label="Plate {plate.numeral}: {info.name}">{@html drawPlate(beast.kind, doom)}</svg>
  <div class="words">
    <h2>{info.name}</h2>
    <p class="line">{info.line}</p>
    <p class="text">{info.text}</p>
  </div>
</div>
<blockquote>
  <p>“{plate.quote}”</p>
  <footer>— {plate.source}</footer>
</blockquote>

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
  .entry {
    display: flex;
    align-items: flex-start;
    gap: 16px;
    margin: 12px 0 14px;
  }
  .plate {
    flex: none;
    width: clamp(116px, 34vw, 150px);
    filter: drop-shadow(0 6px 14px #000a) drop-shadow(0 0 18px #7be0a022);
  }
  .plate :global(.pulse) {
    animation: pulse 5s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.35;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .plate :global(.pulse) {
      animation: none;
    }
  }
  h2 {
    font-size: 1.6rem;
    line-height: 1.1;
    color: #7be0a0;
  }
  .line {
    margin: 6px 0 10px;
    font-size: 1rem;
    opacity: 0.85;
  }
  .text {
    font-size: 1.05rem;
    line-height: 1.45;
  }
  blockquote {
    margin: 0;
    padding: 10px 0 0;
    border-top: 1px solid #7be0a033;
    font-style: italic;
    opacity: 0.8;
  }
  blockquote p {
    font-size: 1.05rem;
    line-height: 1.4;
  }
  footer {
    margin-top: 4px;
    text-align: right;
    font-size: 0.95rem;
    opacity: 0.8;
  }
</style>
