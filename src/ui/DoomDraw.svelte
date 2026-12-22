<script lang="ts">
  /*
   * The storm at the end of the year. First each ward sealed this year is stamped in gold light against the dark.
   * Then the doom deck comes up out of the dark, its top card is turned, and the omen is read. Then the card draws aside, to the left, and stays there with a line about what is happening on the map
   * while the Deep's doings are shown.
   */
  import { OLD_ONES, OMENS, type OldOneId, type OmenId } from '../engine/deep';
  import { OBJECTIVES, type ObjectiveId } from '../engine/objectives';
  import { WARD_ICON } from '../render/deep';
  import { drawOmen, OMEN_BACK } from '../render/omens';

  interface Props {
    omen: OmenId;
    foe: OldOneId;
    /** Cards left in the doom deck before this one was drawn. */
    deck: number;
    /**
     * 'seal' while wards are sealed, before the deck comes up; 'draw' while the card is turned and read in the middle;
     * 'aside' once the map has the stage.
     */
    stage: 'seal' | 'draw' | 'aside';
    /** The ward being sealed now, if any. */
    ward: ObjectiveId | null;
    /** What the omen did, in a sentence. */
    outcome: string;
    /** What the map is showing now, once the card is aside. */
    caption: string;
    /** On to the next beat. */
    onhurry: () => void;
    /** The whole show, skipped. */
    onskip: () => void;
  }
  let { omen, foe, deck, stage, ward, outcome, caption, onhurry, onskip }: Props = $props();
  const info = $derived(OMENS[omen]);
  /** The deck as drawn: a few backs for thickness, never more than there are cards. */
  const backs = $derived(Math.max(1, Math.min(4, deck)));

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onskip();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onhurry();
    }
  }
</script>

<svelte:window {onkeydown} />

<!-- A tap anywhere hurries the show on; the skip button ends it. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="doom {stage}" onclick={onhurry}>
  {#if stage === 'seal'}
    {#if ward}
      {#key ward}
        <div class="ward" aria-live="polite">
          <div class="light" aria-hidden="true"></div>
          <svg class="stamp" viewBox="0 0 48 48" aria-hidden="true">{@html WARD_ICON}</svg>
          <p class="kind">A ward is sealed</p>
          <h2>{OBJECTIVES[ward].name}</h2>
          <p class="text">{OBJECTIVES[ward].text}</p>
        </div>
      {/key}
    {/if}
  {:else}
    <div class="deck" aria-hidden="true">
      {#each Array.from({ length: backs }) as _, i (i)}
        <svg viewBox="0 0 100 170" style:--i={i}>{@html OMEN_BACK}</svg>
      {/each}
      <p class="left"><span class="num">{Math.max(0, deck - 1)}</span> left in the doom deck</p>
    </div>

    <div class="drawn">
      <div class="flip" aria-hidden="true">
        <div class="side back"><svg viewBox="0 0 100 170">{@html OMEN_BACK}</svg></div>
        <div class="side face"><svg viewBox="0 0 100 170">{@html drawOmen(omen)}</svg></div>
      </div>
    </div>

    <div class="words" aria-live="polite">
      {#if stage === 'draw'}
        <p class="kind">{OLD_ONES[foe].name.split(',')[0]} turns a card of doom</p>
        <h2>{info.title}</h2>
        <p class="text">{info.text}</p>
        <p class="outcome">{outcome}</p>
      {:else}
        {#key caption}
          <p class="caption">{caption}</p>
        {/key}
      {/if}
    </div>
  {/if}

  <button
    class="skip"
    onclick={(e) => {
      e.stopPropagation();
      onskip();
    }}
  >
    Skip
  </button>
</div>

<style>
  .doom {
    position: fixed;
    inset: 0;
    z-index: 16;
    cursor: pointer;
    --card: min(210px, 42vw, 30vh);
  }

  /* The deck, left of the middle, rising out of the dark. */
  .deck {
    position: absolute;
    left: calc(50% - var(--card) * 1.25);
    top: 40%;
    width: calc(var(--card) * 0.62);
    translate: -50% -50%;
    animation: rise 0.6s cubic-bezier(0.2, 0.8, 0.3, 1) both;
    transition:
      opacity 0.5s ease,
      translate 0.6s ease;
  }
  .deck svg {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    border-radius: 6px;
    box-shadow: 0 6px 18px #000a;
    transform: translate(calc(var(--i) * -2px), calc(var(--i) * -3px));
  }
  /* Keeps the deck's box the shape of a card. */
  .deck::before {
    content: '';
    display: block;
    aspect-ratio: 100 / 170;
  }
  .left {
    margin: 8px 0 0;
    color: #b6ffcf;
    font-size: 0.95rem;
    text-align: center;
    text-shadow: 0 1px 4px #000;
    white-space: nowrap;
  }
  .aside .deck {
    opacity: 0;
    translate: -80% -50%;
  }
  @keyframes rise {
    from {
      opacity: 0;
      translate: -50% -30%;
    }
  }

  /* The card drawn: it leaves the deck, turns over in the middle, then draws aside. */
  .drawn {
    position: absolute;
    left: 50%;
    top: 40%;
    width: var(--card);
    translate: -50% -50%;
    perspective: 900px;
    animation: appear 0.2s ease 0.5s both;
    transition:
      left 0.8s cubic-bezier(0.4, 0, 0.2, 1),
      top 0.8s cubic-bezier(0.4, 0, 0.2, 1),
      width 0.8s cubic-bezier(0.4, 0, 0.2, 1),
      translate 0.8s cubic-bezier(0.4, 0, 0.2, 1);
  }
  .aside .drawn {
    left: max(12px, env(safe-area-inset-left));
    top: 50%;
    width: min(120px, 24vw);
    translate: 0 -50%;
  }
  .flip {
    position: relative;
    aspect-ratio: 100 / 170;
    transform-style: preserve-3d;
    animation: draw 1.5s cubic-bezier(0.3, 0.7, 0.3, 1) 0.5s both;
  }
  /* Each side of the card is a box of its own: Chrome does not hide the back of an svg turned away. */
  .side {
    position: absolute;
    inset: 0;
    border-radius: 8px;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }
  .side svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .face {
    box-shadow:
      0 0 36px #7be0a0aa,
      0 12px 30px #000c;
  }
  .back {
    transform: rotateY(180deg);
  }
  /* The fade is the wrapper's: an opacity animated on the turning card would flatten it, and show its face mirrored. */
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
  /* Every step names the same transforms, so the turn is a true turn in depth and never a flat mirror. */
  @keyframes draw {
    from {
      transform: translate3d(calc(var(--card) * -1.25), 0, 0) rotateY(180deg) scale(0.62);
    }
    12% {
      transform: translate3d(calc(var(--card) * -1.25), -18%, 0) rotateY(180deg) scale(0.62);
    }
    55% {
      transform: translate3d(0, -6%, 0) rotateY(180deg) scale(1);
    }
    85% {
      transform: translate3d(0, 0, 0) rotateY(-8deg) scale(1.06);
    }
    to {
      transform: translate3d(0, 0, 0) rotateY(0deg) scale(1);
    }
  }

  /* The omen's words under the card, and later a caption beside it. */
  .words {
    position: absolute;
    left: 50%;
    top: calc(40% + var(--card) * 0.85 + 12px);
    width: min(520px, 92vw);
    translate: -50% 0;
    text-align: center;
    text-shadow: 0 1px 6px #000;
    animation: words 0.6s ease 1.9s both;
  }
  .aside .words {
    left: calc(max(12px, env(safe-area-inset-left)) + min(120px, 24vw) + 14px);
    top: 50%;
    width: min(330px, 60vw);
    translate: 0 -50%;
    text-align: left;
    animation: none;
  }
  @keyframes words {
    from {
      opacity: 0;
      translate: -50% 10px;
    }
  }
  h2,
  p {
    margin: 0;
    font-weight: 400;
  }
  .kind {
    color: #7be0a0;
    font-size: 1rem;
    opacity: 0.85;
  }
  h2 {
    margin-top: 2px;
    color: #b6ffcf;
    font-size: 1.8rem;
  }
  .text {
    margin-top: 6px;
    color: var(--foam);
    font-size: 1.1rem;
    font-style: italic;
    line-height: 1.35;
  }
  .outcome {
    margin-top: 8px;
    color: var(--sun);
    font-size: 1.15rem;
  }
  .caption {
    padding: 8px 14px;
    border: 1px solid #7be0a055;
    border-radius: 12px;
    background: #0b1712e6;
    color: #b6ffcf;
    font-size: 1.1rem;
    line-height: 1.3;
    box-shadow: 0 0 20px #7be0a033;
    animation: caption 0.35s ease both;
  }
  @keyframes caption {
    from {
      opacity: 0;
      transform: translateX(-10px);
    }
  }

  /* A ward sealed: gold light breaks through the storm, and the seal is stamped down into it. */
  .ward {
    position: absolute;
    left: 50%;
    top: 42%;
    width: min(460px, 90vw);
    translate: -50% -50%;
    text-align: center;
    text-shadow: 0 1px 6px #000;
    animation: seal-out 0.45s ease 2.2s forwards;
  }
  .light {
    position: absolute;
    left: 50%;
    top: 60px;
    width: 520px;
    height: 520px;
    translate: -50% -50%;
    border-radius: 50%;
    background: radial-gradient(circle, #ffd77a88 0%, #ffc48a33 30%, transparent 65%);
    pointer-events: none;
    animation: light 1.4s ease-out 0.35s both;
  }
  .stamp {
    position: relative;
    display: block;
    width: 120px;
    margin: 0 auto 10px;
    filter: drop-shadow(0 0 18px #ffd77a);
    animation: stamp 0.6s cubic-bezier(0.5, 0, 0.75, 0) both;
  }
  .ward .kind {
    position: relative;
    color: var(--sun);
    animation: words-in 0.5s ease 0.6s both;
  }
  .ward h2 {
    position: relative;
    color: #ffe7b0;
    animation: words-in 0.5s ease 0.7s both;
  }
  .ward .text {
    position: relative;
    font-style: normal;
    animation: words-in 0.5s ease 0.8s both;
  }
  @keyframes stamp {
    from {
      opacity: 0;
      transform: scale(2.6) rotate(-20deg);
    }
    70% {
      opacity: 1;
    }
    to {
      transform: scale(1) rotate(0);
    }
  }
  @keyframes light {
    from {
      opacity: 0;
      transform: scale(0.3);
    }
    30% {
      opacity: 1;
    }
    to {
      opacity: 0.55;
      transform: scale(1);
    }
  }
  @keyframes words-in {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
  }
  /* As the light flies to the counter, the seal shrinks after it. */
  @keyframes seal-out {
    to {
      opacity: 0;
      transform: scale(0.6) translate(-30vw, -30vh);
    }
  }

  .skip {
    position: absolute;
    right: max(14px, env(safe-area-inset-right));
    bottom: max(14px, env(safe-area-inset-bottom));
    padding: 8px 18px;
    border: 1px solid #7be0a066;
    border-radius: 18px;
    background: #0b1712cc;
    color: #b6ffcf;
    font: inherit;
    font-size: 1rem;
    cursor: pointer;
  }
  .skip:hover,
  .skip:focus-visible {
    border-color: #7be0a0;
    outline: none;
  }

  @media (prefers-reduced-motion: reduce) {
    .deck,
    .drawn,
    .flip,
    .words,
    .ward,
    .ward *,
    .light {
      animation: none;
    }
    .drawn,
    .deck {
      transition: none;
    }
  }
</style>
