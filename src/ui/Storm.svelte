<script lang="ts">
  /*
   * The storm that blows up while the doom deck is turned: the light goes, rain drives down the sides of the screen,
   * and now and then lightning. The rain is one canvas, drawn only while the storm is up or still dying away.
   */
  import { reducedMotion } from './fx';

  interface Props {
    /** True while the storm is up. */
    active: boolean;
    /** How dark the screen goes, from 0 to 1. */
    darkness?: number;
  }
  let { active, darkness = 0.6 }: Props = $props();

  let canvas = $state<HTMLCanvasElement>();
  let flashing = $state(false);

  interface Drop {
    x: number;
    y: number;
    speed: number;
    length: number;
    alpha: number;
  }

  /** How far the wind leans the rain, in pixels across for each pixel down. */
  const SLANT = 0.22;
  /** The share of the width on either side where the rain falls thickest. */
  const BAND = 0.24;
  const MAX_DROPS = 220;
  /** The drops in the air, kept from one storm effect to the next so the rain dies away rather than vanishing. */
  const drops: Drop[] = [];
  /** How hard it rains, from 0 to 1. */
  let strength = 0;

  /** Lightning, when it pleases: a double flicker. Also called for the moment a card is turned. */
  export function flash() {
    if (reducedMotion()) return;
    flashing = true;
    setTimeout(() => (flashing = false), 90);
    setTimeout(() => (flashing = true), 170);
    setTimeout(() => (flashing = false), 300);
  }

  /** A place for a new drop: mostly in the bands down the sides, a few across the middle. */
  function place(width: number): number {
    const side = Math.random() < 0.5;
    if (Math.random() < 0.88) {
      // Thickest at the very edge, thinning towards the middle.
      const into = Math.pow(Math.random(), 1.7) * width * BAND;
      return side ? into : width - into;
    }
    return Math.random() * width;
  }

  $effect(() => {
    if (!active || reducedMotion()) return;
    const timer = setInterval(() => {
      if (Math.random() < 0.45) flash();
    }, 2600);
    return () => clearInterval(timer);
  });

  $effect(() => {
    const el = canvas;
    if (!el || reducedMotion()) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const wanted = active;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const resize = () => {
      el.width = Math.round(innerWidth * ratio);
      el.height = Math.round(innerHeight * ratio);
    };
    resize();
    addEventListener('resize', resize);

    let frame = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const w = innerWidth;
      const h = innerHeight;
      // The rain thickens as the storm comes on, and thins as it passes.
      strength = Math.max(0, Math.min(1, strength + (wanted ? dt / 1.6 : -dt / 1.2)));
      const target = Math.round(MAX_DROPS * strength);
      while (drops.length < target) {
        drops.push({ x: place(w), y: -Math.random() * h, speed: 900 + Math.random() * 700, length: 14 + Math.random() * 22, alpha: 0.25 + Math.random() * 0.45 });
      }

      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.3;
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]!;
        d.y += d.speed * dt;
        d.x += d.speed * dt * SLANT;
        if (d.y - d.length > h || d.x > w + 40) {
          // A drop that has fallen is reused while the rain keeps up, and let go as it thins.
          if (drops.length > target) {
            drops.splice(i, 1);
            continue;
          }
          d.x = place(w) - h * SLANT * 0.3;
          d.y = -d.length - Math.random() * 60;
        }
        ctx.strokeStyle = `rgba(190, 220, 235, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.length * SLANT, d.y - d.length);
        ctx.stroke();
      }
      if (wanted || drops.length > 0) frame = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, w, h);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('resize', resize);
    };
  });
</script>

<div class="storm" class:active style:--dark={darkness} aria-hidden="true">
  <div class="gloom"></div>
  <div class="edges"></div>
  <canvas bind:this={canvas}></canvas>
  <div class="lightning" class:on={flashing}></div>
</div>

<style>
  .storm {
    position: fixed;
    inset: 0;
    pointer-events: none;
  }
  .gloom,
  .edges,
  .lightning,
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .gloom {
    background: radial-gradient(ellipse at 50% 45%, #050b1866 0%, #02040cdd 75%, #000000ee 100%);
    opacity: 0;
    transition: opacity 1.6s ease;
  }
  .active .gloom {
    opacity: var(--dark);
  }
  /* The sides darkest of all, where the rain is driving. */
  .edges {
    background: linear-gradient(90deg, #02060cbb 0%, transparent 26%, transparent 74%, #02060cbb 100%);
    opacity: 0;
    transition: opacity 1.8s ease;
  }
  .active .edges {
    opacity: 1;
  }
  .lightning {
    background: radial-gradient(ellipse at 30% 0%, #e8f4ff 0%, #b8d4ff55 45%, transparent 80%);
    opacity: 0;
    mix-blend-mode: screen;
  }
  .lightning.on {
    opacity: 0.55;
  }
</style>
