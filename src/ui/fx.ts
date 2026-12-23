// Little visual effects driven from game events: confetti bursts, gift tags
// that swing or bounce, and the zoom from a present to its clue.

import { signedMoney } from '../format';

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let layer: HTMLDivElement | null = null;
function fxLayer(): HTMLDivElement {
  if (!layer || !layer.isConnected) {
    layer = document.createElement('div');
    layer.className = 'fx-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
  }
  return layer;
}

const FESTIVE = ['#e23b45', '#f4c451', '#3bb56c', '#fff8ec', '#ffd75e', '#c9283b'];
const GOLDS = ['#ffd75e', '#f4c451', '#fff3c4', '#e0a21f'];

type Kind = 'confetti' | 'star' | 'dot' | 'flake';

export interface BurstOptions {
  count?: number;
  spread?: number; // radians
  angle?: number; // radians, -PI/2 is straight up
  power?: number;
  gravity?: number;
  kinds?: Kind[];
  colors?: string[];
}

export function burst(x: number, y: number, opts: BurstOptions = {}) {
  if (reduceMotion()) return;
  const { count = 40, spread = Math.PI * 0.85, angle = -Math.PI / 2, power = 560, gravity = 950, kinds = ['confetti', 'star', 'dot'], colors = FESTIVE } = opts;
  const root = fxLayer();
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    const kind = kinds[i % kinds.length];
    el.className = `p p-${kind}`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.setProperty('--c', colors[Math.floor(Math.random() * colors.length)]);
    const a = angle + (Math.random() - 0.5) * spread;
    const v = power * (0.4 + Math.random() * 0.8);
    const vx = Math.cos(a) * v;
    const vy = Math.sin(a) * v;
    const dur = 1.1 + Math.random() * 0.9;
    const spin = (Math.random() - 0.5) * 1000;
    const frames: Keyframe[] = [];
    for (let k = 0; k <= 8; k++) {
      const t = (dur * k) / 8;
      const drag = 1 - Math.min(0.5, t * 0.35);
      frames.push({
        transform: `translate(${(vx * t * drag).toFixed(1)}px, ${(vy * t + 0.5 * gravity * t * t).toFixed(1)}px) rotate(${((spin * k) / 8).toFixed(0)}deg)`,
        opacity: k < 6 ? 1 : k === 8 ? 0 : 0.7,
      });
    }
    root.appendChild(el);
    const anim = el.animate(frames, { duration: dur * 1000, easing: 'linear' });
    anim.onfinish = () => el.remove();
    anim.oncancel = () => el.remove();
  }
}

function center(el: Element | null): { x: number; y: number } | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function tagOf(teamId: string): HTMLElement | null {
  return document.querySelector(`[data-team-tag="${CSS.escape(teamId)}"] .tag`);
}

export function burstFromTeam(teamId: string) {
  const c = center(tagOf(teamId));
  if (c) burst(c.x, c.y - 20, { count: 46 });
}

/** Gold sparkles fly out of a present as it's opened. */
export function sparkleFrom(rect: DOMRect) {
  burst(rect.left + rect.width / 2, rect.top + rect.height / 2, {
    count: 26,
    spread: Math.PI * 2,
    power: 330,
    gravity: 380,
    kinds: ['star', 'dot'],
    colors: GOLDS,
  });
}

/** A "+$800" (or "−$400") that floats up off a team's gift tag, so everyone sees what changed. */
export function floatDelta(teamId: string, delta: number) {
  const tag = tagOf(teamId);
  if (!tag || delta === 0) return;
  const r = tag.getBoundingClientRect();
  const el = document.createElement('span');
  el.className = `delta ${delta > 0 ? 'up' : 'down'}`;
  el.textContent = signedMoney(delta);
  // Slapped onto the top of the tag like a sticker: it never covers the score while it counts, and it
  // stays below the host's buttons (a pill floating up from the middle tag used to cross them).
  el.style.left = `${r.left + r.width / 2}px`;
  el.style.top = `${r.top + 6}px`;
  fxLayer().appendChild(el);
  const at = (y: string, deg: number, s: number) => `translate(-50%, ${y}) rotate(${deg}deg) scale(${s})`;
  const frames: Keyframe[] = reduceMotion()
    ? [{ opacity: 1, transform: at('-50%', -4, 1) }, { opacity: 1, transform: at('-50%', -4, 1) }]
    : [
        { transform: at('-50%', -14, 0.3), opacity: 0 },
        { transform: at('-50%', 5, 1.15), opacity: 1, offset: 0.12 },
        { transform: at('-50%', -4, 1), opacity: 1, offset: 0.24 },
        { transform: at('-50%', -4, 1), opacity: 1, offset: 0.82 },
        { transform: at('-95%', -4, 0.9), opacity: 0 },
      ];
  const anim = el.animate(frames, { duration: 2500, easing: 'cubic-bezier(.2,.8,.3,1)' });
  anim.onfinish = () => el.remove();
  anim.oncancel = () => el.remove();
}

export function goldGlitter() {
  burst(window.innerWidth / 2, window.innerHeight * 0.42, {
    count: 70,
    spread: Math.PI * 2,
    power: 520,
    gravity: 420,
    kinds: ['star', 'dot'],
    colors: GOLDS,
  });
}

let celebrating: number | null = null;
/** Bursts of confetti all over the screen for a while. */
export function celebrate(ms = 6000) {
  if (reduceMotion()) return;
  stopCelebrating();
  const started = performance.now();
  const fire = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    burst(w * (0.15 + Math.random() * 0.7), h * (0.25 + Math.random() * 0.35), {
      count: 34,
      spread: Math.PI * 2,
      power: 420,
      gravity: 500,
      kinds: ['confetti', 'star', 'flake', 'dot'],
    });
    if (performance.now() - started > ms) stopCelebrating();
  };
  fire();
  burst(0, window.innerHeight, { angle: -Math.PI / 3, spread: 0.6, power: 1100, count: 50 });
  burst(window.innerWidth, window.innerHeight, { angle: (-2 * Math.PI) / 3, spread: 0.6, power: 1100, count: 50 });
  celebrating = window.setInterval(fire, 420);
}

export function stopCelebrating() {
  if (celebrating !== null) window.clearInterval(celebrating);
  celebrating = null;
}

const TAG_FRAMES: Record<'swing' | 'bounce' | 'shake', { frames: Keyframe[]; duration: number }> = {
  swing: {
    frames: [
      { transform: 'rotate(0deg)' },
      { transform: 'rotate(10deg)' },
      { transform: 'rotate(-8deg)' },
      { transform: 'rotate(5deg)' },
      { transform: 'rotate(-3deg)' },
      { transform: 'rotate(1deg)' },
      { transform: 'rotate(0deg)' },
    ],
    duration: 1300,
  },
  bounce: {
    frames: [
      { transform: 'translateY(0) scale(1)' },
      { transform: 'translateY(-16px) scale(1.08)' },
      { transform: 'translateY(0) scale(0.97)' },
      { transform: 'translateY(-6px) scale(1.03)' },
      { transform: 'translateY(0) scale(1)' },
    ],
    duration: 800,
  },
  shake: {
    frames: [
      { transform: 'translateX(0)' },
      { transform: 'translateX(-9px) rotate(-3deg)' },
      { transform: 'translateX(8px) rotate(3deg)' },
      { transform: 'translateX(-6px) rotate(-2deg)' },
      { transform: 'translateX(4px)' },
      { transform: 'translateX(0)' },
    ],
    duration: 600,
  },
};

export function animateTag(teamId: string, kind: keyof typeof TAG_FRAMES) {
  if (reduceMotion()) return;
  const el = tagOf(teamId);
  if (!el) return;
  const { frames, duration } = TAG_FRAMES[kind];
  el.animate(frames, { duration, easing: 'ease-out' });
}

// The present the host clicked, so its clue can grow out of it.
let lastTile: DOMRect | null = null;
export function rememberTile(rect: DOMRect) {
  lastTile = rect;
}

/** Grows `el` out of the last clicked present, if there was one. */
export function zoomFromTile(el: HTMLElement | null) {
  const from = lastTile;
  lastTile = null;
  if (!el || !from || reduceMotion()) return;
  const to = el.getBoundingClientRect();
  if (to.width === 0 || to.height === 0) return;
  const sx = from.width / to.width;
  const sy = from.height / to.height;
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  el.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.4, borderRadius: '14px' },
      { transform: 'translate(0, 0) scale(1, 1)', opacity: 1 },
    ],
    { duration: 520, easing: 'cubic-bezier(.2,.85,.25,1)' },
  );
}
