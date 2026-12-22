/*
 * A small particle layer for splashes, sparks and coins. It is one canvas over the
 * board, drawn only while particles are alive: when the last one fades the loop
 * stops, so an idle game costs nothing. Particles come from a fixed pool and are
 * drawn from sprites made once, which keeps a burst cheap on a phone.
 */

import type { Point } from '../render/layout';

type Kind = 'spark' | 'splash' | 'ember' | 'smoke' | 'coin' | 'splinter' | 'gold' | 'doom';

interface Particle {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds lived and seconds to live. */
  age: number;
  life: number;
  size: number;
  spin: number;
  angle: number;
  /** For coins flying to a counter: where they go, and when they start to home in. */
  to: Point | null;
  from: Point | null;
}

interface Recipe {
  count: number;
  speed: [number, number];
  life: [number, number];
  size: [number, number];
  gravity: number;
  /** Share of speed kept each second. */
  drag: number;
  /** Direction, in radians, and how far either side of it particles may go. */
  angle?: number;
  spread?: number;
  /** Particles that grow as they fade, like smoke, rather than shrink. */
  grow?: boolean;
}

const RECIPES: Record<Kind, Recipe> = {
  spark: { count: 18, speed: [90, 260], life: [0.35, 0.8], size: [5, 10], gravity: 120, drag: 0.12 },
  splash: { count: 16, speed: [70, 170], life: [0.45, 0.8], size: [4, 8], gravity: 420, drag: 0.4, angle: -Math.PI / 2, spread: 1.1 },
  ember: { count: 22, speed: [40, 140], life: [0.8, 1.6], size: [5, 11], gravity: -60, drag: 0.35 },
  smoke: { count: 10, speed: [15, 50], life: [0.9, 1.6], size: [16, 28], gravity: -30, drag: 0.5, grow: true },
  coin: { count: 6, speed: [120, 220], life: [0.8, 1.0], size: [13, 15], gravity: 0, drag: 0.2 },
  splinter: { count: 14, speed: [110, 260], life: [0.6, 1.1], size: [5, 9], gravity: 520, drag: 0.5, angle: -Math.PI / 2, spread: 1.4 },
  gold: { count: 40, speed: [60, 220], life: [1.6, 2.8], size: [5, 10], gravity: 50, drag: 0.6, angle: -Math.PI / 2, spread: 1.3 },
  /** The Deep's green sea-fire, rising off a rite and flying to the doom eye. */
  doom: { count: 26, speed: [30, 120], life: [0.9, 1.7], size: [6, 12], gravity: -70, drag: 0.35 },
};

/** The most particles alive at once. A burst past this is cut short rather than slowing the game. */
const MAX = 260;

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let canvas: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let ratio = 1;
let frame = 0;
let last = 0;
const live: Particle[] = [];
const pool: Particle[] = [];
let sprites: Record<string, HTMLCanvasElement> | null = null;

function glow(color: string, core: string, size = 32): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, core);
  grad.addColorStop(0.25, color);
  grad.addColorStop(1, 'transparent');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function coinSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  g.fillStyle = '#8a4f45';
  g.beginPath();
  g.arc(16, 17, 13, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffd77a';
  g.beginPath();
  g.arc(16, 15.5, 12, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#e0a13f';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(16, 15.5, 7.5, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#fff3c4';
  g.beginPath();
  g.ellipse(12, 10, 3.2, 2, -0.6, 0, Math.PI * 2);
  g.fill();
  return c;
}

function splinterSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 12;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6b4126';
  g.fillRect(2, 3, 28, 6);
  g.fillStyle = '#a06a3f';
  g.fillRect(2, 3, 28, 2);
  return c;
}

function makeSprites() {
  return {
    spark: glow('#ffc48a', '#fffbe8'),
    ember: glow('#ff7a4a', '#ffe0a0'),
    splash: glow('#9fe3ff', '#ffffff'),
    smoke: glow('#3a3550aa', '#5a5470aa', 48),
    gold: glow('#ffd77a', '#fffbe8'),
    doom: glow('#7be0a0', '#e6fff0'),
    coin: coinSprite(),
    splinter: splinterSprite(),
  };
}

/** Gives the layer its canvas. Call once the canvas is in the page. */
export function attach(el: HTMLCanvasElement): () => void {
  canvas = el;
  ctx = el.getContext('2d');
  sprites ??= makeSprites();
  resize();
  addEventListener('resize', resize);
  return () => {
    removeEventListener('resize', resize);
    cancelAnimationFrame(frame);
    frame = 0;
    live.length = 0;
    canvas = null;
    ctx = null;
  };
}

function resize() {
  if (!canvas) return;
  // Particles are soft blobs: two pixels per point is plenty, even on a sharper screen.
  ratio = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
}

const between = ([lo, hi]: [number, number]) => lo + Math.random() * (hi - lo);

function spawn(kind: Kind, x: number, y: number, recipe: Recipe): Particle | null {
  if (live.length >= MAX) return null;
  const p = pool.pop() ?? ({} as Particle);
  const angle = recipe.angle !== undefined ? recipe.angle + (Math.random() - 0.5) * 2 * (recipe.spread ?? Math.PI) : Math.random() * Math.PI * 2;
  const speed = between(recipe.speed);
  p.kind = kind;
  p.x = x;
  p.y = y;
  p.vx = Math.cos(angle) * speed;
  p.vy = Math.sin(angle) * speed;
  p.age = 0;
  p.life = between(recipe.life);
  p.size = between(recipe.size);
  p.spin = (Math.random() - 0.5) * 12;
  p.angle = Math.random() * Math.PI * 2;
  p.to = null;
  p.from = null;
  live.push(p);
  return p;
}

/** Throws particles out from a point on the page. `scale` multiplies how many and how far. */
export function burst(at: Point | null, kind: Kind, scale = 1): void {
  if (!at || !ctx || reducedMotion()) return;
  const recipe = RECIPES[kind];
  const count = Math.round(recipe.count * scale);
  for (let i = 0; i < count; i++) {
    const p = spawn(kind, at.x, at.y, recipe);
    if (p) {
      p.vx *= Math.sqrt(scale);
      p.vy *= Math.sqrt(scale);
    }
  }
  start();
}

/**
 * Sends coins from one point to another, such as from a card to the purse; sea-fire, from a rite to the doom eye; or
 * gold light, from a ward sealed to the counter.
 */
export function fly(from: Point | null, to: Point | null, count: number, kind: 'coin' | 'doom' | 'gold' = 'coin'): void {
  if (!from || !to || !ctx || reducedMotion() || count <= 0) return;
  const recipe = RECIPES[kind];
  const shown = Math.min(count, 8);
  for (let i = 0; i < shown; i++) {
    const p = spawn(kind, from.x, from.y, recipe);
    if (!p) break;
    p.from = { x: from.x, y: from.y };
    p.to = to;
    // Coins leave one after another, a little apart.
    p.age = -i * 0.07;
    p.life = 0.75;
  }
  start();
}

function start() {
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

function tick(now: number) {
  // A long pause, such as a hidden tab, should not throw particles across the screen.
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!ctx || !canvas || !sprites) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  for (let i = live.length - 1; i >= 0; i--) {
    const p = live[i]!;
    p.age += dt;
    if (p.age >= p.life) {
      live[i] = live[live.length - 1]!;
      live.pop();
      pool.push(p);
      continue;
    }
    if (p.age < 0) continue;
    const t = p.age / p.life;
    const recipe = RECIPES[p.kind];

    if (p.to && p.from) {
      // A coin arcs up and over to where it is going.
      const k = easeInOut(t);
      const lift = Math.sin(t * Math.PI) * -60;
      p.x = p.from.x + (p.to.x - p.from.x) * k + p.vx * 0.12 * Math.sin(t * Math.PI);
      p.y = p.from.y + (p.to.y - p.from.y) * k + lift;
    } else {
      const keep = Math.pow(recipe.drag, dt);
      p.vx *= keep;
      p.vy = p.vy * keep + recipe.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    p.angle += p.spin * dt;

    const fade = p.to ? (t > 0.85 ? (1 - t) / 0.15 : 1) : 1 - t * t;
    const size = recipe.grow ? p.size * (0.6 + t * 1.2) : p.size * (p.to ? 1 : 1 - t * 0.5);
    const sprite = sprites[p.kind]!;
    ctx.globalAlpha = fade;
    if (p.kind === 'coin' || p.kind === 'splinter') {
      ctx.globalCompositeOperation = 'source-over';
      const w = p.kind === 'coin' ? size * Math.max(0.25, Math.abs(Math.cos(p.angle))) : size * 2;
      const h = p.kind === 'coin' ? size : size * 0.7;
      if (p.kind === 'splinter') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
        ctx.restore();
      } else {
        ctx.drawImage(sprite, p.x - w / 2, p.y - h / 2, w, h);
      }
    } else {
      ctx.globalCompositeOperation = p.kind === 'smoke' ? 'source-over' : 'lighter';
      const s = size * 2.4;
      ctx.drawImage(sprite, p.x - s / 2, p.y - s / 2, s, s);
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  if (live.length > 0) {
    frame = requestAnimationFrame(tick);
  } else {
    frame = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

/** The middle of an element on the page, for aiming particles at it. */
export function centerOf(el: Element | null | undefined): Point | null {
  if (!el) return null;
  const box = el.getBoundingClientRect();
  if (box.width === 0 && box.height === 0) return null;
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** A short buzz on phones that have one, to confirm a tap or warn of a mistake. */
export function buzz(pattern: number | number[]): void {
  if (reducedMotion() || !matchMedia('(pointer: coarse)').matches) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Some browsers refuse without a recent tap; it is only a nicety.
  }
}
