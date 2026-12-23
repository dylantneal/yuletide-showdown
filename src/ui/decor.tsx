import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';

/** Small deterministic random numbers, so decorations don't jump around on re-render. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function useWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 1200 : window.innerWidth));
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(Math.round(el.getBoundingClientRect().width));
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

// ---------- string lights ----------

export type LightMood = 'idle' | 'chase' | 'good' | 'bad' | 'gold' | 'party';
const BULB_COLORS = ['#ff4545', '#ffc23d', '#3bd97a', '#4aa8ff', '#ff8a3d'];
const GOLD = '#ffd75e';

/** A strand of big old-fashioned bulbs draped in swags. Its mood follows the game. */
export function Lights({ mood = 'idle', className = '' }: { mood?: LightMood; className?: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { d, bulbs } = useMemo(() => {
    const top = 3;
    const sag = 16;
    const swags = Math.max(2, Math.round(width / 220));
    const sw = width / swags;
    let path = `M0 ${top}`;
    const list: { x: number; y: number; angle: number; c: number; dur: number; delay: number }[] = [];
    const r = rng(7);
    for (let i = 0; i < swags; i++) {
      const x0 = i * sw;
      const x1 = (i + 1) * sw;
      const cx = (i + 0.5) * sw;
      const cy = top + sag * 2;
      path += ` Q ${cx.toFixed(1)} ${cy} ${x1.toFixed(1)} ${top}`;
      const per = 4;
      for (let k = 0; k < per; k++) {
        const t = (k + 0.5) / per;
        const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
        const y = (1 - t) * (1 - t) * top + 2 * (1 - t) * t * cy + t * t * top;
        const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
        const dy = 2 * (1 - t) * (cy - top) + 2 * t * (top - cy);
        list.push({
          x,
          y,
          angle: (Math.atan2(dy, dx) * 180) / Math.PI,
          c: list.length % BULB_COLORS.length,
          dur: 2.4 + r() * 3,
          delay: -r() * 5,
        });
      }
    }
    return { d: path, bulbs: list };
  }, [width]);

  return (
    <div ref={ref} className={`lights m-${mood} ${className}`} aria-hidden="true">
      <svg width={width} height={74} viewBox={`0 0 ${width} 74`}>
        <defs>
          {[...BULB_COLORS, GOLD].map((c, i) => (
            <radialGradient key={i} id={`${uid}g${i}`}>
              <stop offset="0%" stopColor={c} stopOpacity="0.75" />
              <stop offset="45%" stopColor={c} stopOpacity="0.22" />
              <stop offset="100%" stopColor={c} stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>
        <path className="wire" d={d} />
        {bulbs.map((b, i) => {
          const ci = mood === 'gold' ? BULB_COLORS.length : b.c;
          const color = mood === 'gold' ? GOLD : BULB_COLORS[b.c];
          return (
            <g
              key={i}
              className={`bulb c${b.c}`}
              transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) rotate(${(b.angle * 0.7).toFixed(1)})`}
              style={{ '--i': i, '--dur': `${b.dur.toFixed(2)}s`, '--delay': `${b.delay.toFixed(2)}s` } as CSSProperties}
            >
              <g className="lit">
                <circle className="glow" cx="0" cy="19" r="22" fill={`url(#${uid}g${ci})`} />
                <path className="glass" d="M0 6 C-7.5 9 -8.2 20 0 30.5 C8.2 20 7.5 9 0 6 Z" fill={color} />
                <ellipse cx="-2.6" cy="14" rx="1.5" ry="4.2" fill="#fff" opacity="0.6" />
              </g>
              <rect className="socket" x="-3.6" y="-1" width="7.2" height="8.5" rx="1.6" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ---------- pine garland ----------

const NEEDLES = ['#0b3a22', '#11502f', '#186a3e', '#0a2f1c', '#22814b', '#2f9558'];

export function Garland() {
  const [ref, width] = useWidth<HTMLDivElement>();
  const art = useMemo(() => {
    const r = rng(42);
    const paths = NEEDLES.map(() => [] as string[]);
    const mid = (x: number) => 17 + Math.sin(x / 95) * 2.5 + Math.sin(x / 31) * 1;
    for (let x = -8; x < width + 8; x += 2.1) {
      const yc = mid(x);
      for (let k = 0; k < 3; k++) {
        const a = r() * Math.PI * 2;
        const len = 6 + r() * 9;
        const x2 = x + Math.cos(a) * len;
        const y2 = yc + Math.sin(a) * len * 0.72;
        paths[Math.floor(r() * NEEDLES.length)].push(`M${x.toFixed(1)} ${yc.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`);
      }
    }
    const berries: { x: number; y: number; r: number }[] = [];
    const baubles: { x: number; y: number; c: string }[] = [];
    for (let x = 40 + r() * 60; x < width - 20; x += 90 + r() * 90) {
      const y = mid(x);
      if (r() < 0.6) {
        for (let k = 0; k < 3; k++) berries.push({ x: x + (r() - 0.5) * 9, y: y + (r() - 0.5) * 7, r: 2.4 + r() * 1.3 });
      } else {
        baubles.push({ x, y: y + 3, c: r() < 0.5 ? '#e8b43a' : '#c9283b' });
      }
    }
    return { paths: paths.map((p) => p.join('')), berries, baubles };
  }, [width]);
  return (
    <div ref={ref} className="garland" aria-hidden="true">
      <svg width={width} height={36} viewBox={`0 0 ${width} 36`}>
        {art.paths.map((p, i) => (
          <path key={i} d={p} stroke={NEEDLES[i]} strokeWidth="1.7" strokeLinecap="round" fill="none" />
        ))}
        {art.baubles.map((b, i) => (
          <g key={`b${i}`}>
            <circle cx={b.x} cy={b.y} r="5.5" fill={b.c} />
            <circle cx={b.x - 1.8} cy={b.y - 1.8} r="1.6" fill="#fff" opacity="0.55" />
          </g>
        ))}
        {art.berries.map((b, i) => (
          <g key={`r${i}`}>
            <circle cx={b.x} cy={b.y} r={b.r} fill="#d4182e" />
            <circle cx={b.x - 0.8} cy={b.y - 0.8} r={b.r * 0.35} fill="#fff" opacity="0.5" />
          </g>
        ))}
      </svg>
    </div>
  );
}

// ---------- snowfall ----------

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  sway: number;
  phase: number;
  speed: number;
  layer: number;
}

const LAYERS = [
  { r: [0.7, 1.5], vy: [10, 20], alpha: 0.35 },
  { r: [1.5, 2.4], vy: [20, 36], alpha: 0.55 },
  { r: [2.4, 3.8], vy: [34, 56], alpha: 0.85 },
];

/** Soft three-layer snowfall on a canvas. `density` 1 is a gentle fall. */
export function SnowCanvas({ density = 1, className = '' }: { density?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const densityRef = useRef(density);
  densityRef.current = density;

  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext('2d');
    if (!canvas || !c) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0;
    let h = 0;
    let flakes: Flake[] = [];
    let raf = 0;
    let last = performance.now();

    const make = (y?: number): Flake => {
      const roll = Math.random();
      const layer = roll < 0.5 ? 0 : roll < 0.85 ? 1 : 2;
      const L = LAYERS[layer];
      return {
        x: Math.random() * w,
        y: y ?? Math.random() * h,
        r: L.r[0] + Math.random() * (L.r[1] - L.r[0]),
        vy: L.vy[0] + Math.random() * (L.vy[1] - L.vy[0]),
        sway: 8 + Math.random() * 26,
        phase: Math.random() * Math.PI * 2,
        speed: 0.25 + Math.random() * 0.6,
        layer,
      };
    };
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const target = () => Math.min(420, Math.round(((w * h) / 9000) * densityRef.current * (reduce ? 0.4 : 1)));
    const draw = (time: number) => {
      c.clearRect(0, 0, w, h);
      for (let layer = 0; layer < 3; layer++) {
        c.beginPath();
        for (const f of flakes) {
          if (f.layer !== layer) continue;
          const x = f.x + Math.sin(f.phase + time * f.speed) * f.sway;
          c.moveTo(x + f.r, f.y);
          c.arc(x, f.y, f.r, 0, Math.PI * 2);
        }
        c.fillStyle = `rgba(255,255,255,${LAYERS[layer].alpha})`;
        c.fill();
      }
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const want = target();
      while (flakes.length < want) flakes.push(make(-10));
      if (flakes.length > want) flakes.length = want;
      for (const f of flakes) {
        f.y += f.vy * dt;
        if (f.y > h + 6) {
          f.y = -6;
          f.x = Math.random() * w;
        }
      }
      draw(now / 1000);
    };

    resize();
    flakes = Array.from({ length: target() }, () => make());
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    if (reduce) draw(0);
    else raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} className={`snow-canvas ${className}`} aria-hidden="true" />;
}

// ---------- snowy hills with pines ----------

function pine(x: number, base: number, h: number): string {
  const w = h * 0.55;
  const tiers = 3;
  let d = '';
  for (let i = 0; i < tiers; i++) {
    const top = base - h + (i * h) / (tiers + 0.4);
    const bottom = base - h * 0.12 - ((tiers - 1 - i) * h) / 5.2;
    const half = (w / 2) * (0.55 + (i * 0.45) / (tiers - 1));
    d += `M${x} ${top.toFixed(1)}L${(x + half).toFixed(1)} ${bottom.toFixed(1)}L${(x - half).toFixed(1)} ${bottom.toFixed(1)}Z`;
  }
  d += `M${x - h * 0.04} ${base - h * 0.14}h${h * 0.08}v${h * 0.16}h${-h * 0.08}Z`;
  return d;
}

export function Hills({ className = '' }: { className?: string }) {
  const art = useMemo(() => {
    const r = rng(11);
    const W = 1600;
    const back: string[] = [];
    const front: string[] = [];
    const ridge = (x: number, base: number, amp: number, k: number) => base - Math.sin(x / k) * amp - Math.sin(x / (k * 0.37)) * amp * 0.3;
    for (let x = 10; x < W; x += 26 + r() * 40) back.push(pine(x, ridge(x, 128, 14, 210) + 4, 34 + r() * 30));
    for (let x = 30; x < W; x += 70 + r() * 120) front.push(pine(x, ridge(x, 160, 10, 160) + 6, 46 + r() * 40));
    const hill = (base: number, amp: number, k: number) => {
      let d = `M0 200L0 ${ridge(0, base, amp, k).toFixed(1)}`;
      for (let x = 20; x <= W; x += 20) d += `L${x} ${ridge(x, base, amp, k).toFixed(1)}`;
      return `${d}L${W} 200Z`;
    };
    return { back: back.join(''), front: front.join(''), hillBack: hill(128, 14, 210), hillFront: hill(160, 10, 160) };
  }, []);
  return (
    <svg className={`hills ${className}`} viewBox="0 0 1600 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d={art.back} fill="#0f2a33" />
      <path d={art.hillBack} fill="#20384a" />
      <path d={art.front} fill="#0b2219" />
      <path d={art.hillFront} fill="#dfe9f2" />
      <path d={art.hillFront} fill="url(#hillShade)" />
      <defs>
        <linearGradient id="hillShade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#9fb6c9" stopOpacity="0.55" />
        </linearGradient>
      </defs>
    </svg>
  );
}

// ---------- out-of-focus tree lights ----------

const BOKEH = ['255,70,80', '255,190,60', '60,210,120', '90,160,255', '255,130,60'];

/** Big soft out-of-focus Christmas lights drifting behind everything, like a photo taken by the tree. */
export function Bokeh({ count = 22, seed = 5 }: { count?: number; seed?: number }) {
  const dots = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: count }, (_, i) => {
      // Up top they stay out to the sides so titles sit on clean night sky; the rest glow down behind the
      // gift tags. The middle of the screen, where the clue and the host's buttons live, stays calm.
      const nearTop = r() < 0.45;
      const side = r() < 0.5 ? r() * 24 : 76 + r() * 24;
      return {
        x: nearTop ? side : r() * 100,
        y: nearTop ? 10 + r() * 24 : 80 + r() * 22,
        size: 4 + r() * 9,
        c: BOKEH[i % BOKEH.length],
        a: 0.16 + r() * 0.2,
        dur: 6 + r() * 8,
        delay: -r() * 14,
        drift: Math.round((r() - 0.5) * 50),
      };
    });
  }, [count, seed]);
  return (
    <div className="bokeh" aria-hidden="true">
      {dots.map((d, i) => (
        <span
          key={i}
          style={
            {
              left: `${d.x.toFixed(1)}%`,
              top: `${d.y.toFixed(1)}%`,
              width: `${d.size.toFixed(2)}rem`,
              height: `${d.size.toFixed(2)}rem`,
              '--c': d.c,
              '--a': d.a.toFixed(2),
              '--dur': `${d.dur.toFixed(1)}s`,
              '--delay': `${d.delay.toFixed(1)}s`,
              '--drift': `${d.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** Slowly turning rays of golden light, for the big moments. */
export function Rays({ className = '' }: { className?: string }) {
  return <div className={`rays ${className}`} aria-hidden="true" />;
}

// ---------- ornaments & icons ----------

export function GoldenOrnament({ size = 130 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 100 125" aria-hidden="true" className="golden-ornament">
      <defs>
        <radialGradient id="ornGold" cx="34%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#fffbe6" />
          <stop offset="22%" stopColor="#ffe07a" />
          <stop offset="60%" stopColor="#e0a21f" />
          <stop offset="100%" stopColor="#7a4d05" />
        </radialGradient>
        <linearGradient id="ornCap" x1="0" x2="1">
          <stop offset="0" stopColor="#8a6a1c" />
          <stop offset="0.5" stopColor="#f3d77a" />
          <stop offset="1" stopColor="#8a6a1c" />
        </linearGradient>
      </defs>
      <path d="M50 0 V14" stroke="#e9cf8a" strokeWidth="1.6" />
      <path d="M44 15 a6 6 0 1 1 12 0" fill="none" stroke="#e9cf8a" strokeWidth="2.4" />
      <rect x="39" y="17" width="22" height="12" rx="2.5" fill="url(#ornCap)" />
      <circle cx="50" cy="75" r="45" fill="url(#ornGold)" />
      <path d="M8 68 Q50 86 92 68" stroke="#b1172a" strokeWidth="7" fill="none" opacity="0.85" />
      <path d="M9 69 Q50 87 91 69" stroke="#ffe9a8" strokeWidth="1" fill="none" opacity="0.7" />
      <g fill="#fff8d8" opacity="0.9">
        <circle cx="30" cy="92" r="2" />
        <circle cx="50" cy="98" r="2" />
        <circle cx="70" cy="92" r="2" />
        <circle cx="40" cy="50" r="1.4" />
        <circle cx="62" cy="48" r="1.4" />
      </g>
      <ellipse cx="33" cy="52" rx="10" ry="5.5" fill="#fff" opacity="0.55" transform="rotate(-32 33 52)" />
    </svg>
  );
}

export function Holly({ className = '' }: { className?: string }) {
  return (
    <svg className={`holly ${className}`} viewBox="0 0 80 60" aria-hidden="true">
      <path
        d="M38 30 C30 22 24 26 18 18 C20 26 12 26 6 24 C12 30 8 36 4 40 C14 38 18 44 24 40 C26 34 32 34 38 30 Z"
        fill="#1f7a47"
        stroke="#0f4a2a"
        strokeWidth="1.2"
      />
      <path
        d="M42 30 C50 22 56 26 62 18 C60 26 68 26 74 24 C68 30 72 36 76 40 C66 38 62 44 56 40 C54 34 48 34 42 30 Z"
        fill="#24884f"
        stroke="#0f4a2a"
        strokeWidth="1.2"
      />
      <path d="M38 30 L10 32 M42 30 L70 32" stroke="#0f4a2a" strokeWidth="1" opacity="0.6" />
      <circle cx="36" cy="34" r="5.5" fill="#d4182e" />
      <circle cx="45" cy="35" r="5.5" fill="#c11226" />
      <circle cx="40.5" cy="27" r="5.5" fill="#e0233a" />
      <circle cx="38.8" cy="25.4" r="1.6" fill="#fff" opacity="0.6" />
    </svg>
  );
}

export function StarTopper({ size = 90 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="star-topper">
      <defs>
        <radialGradient id="starGold" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#fffbe0" />
          <stop offset="0.4" stopColor="#ffd75e" />
          <stop offset="1" stopColor="#c48a12" />
        </radialGradient>
      </defs>
      <path
        d="M50 4 L61.8 36.6 L96 37.6 L69 58.6 L78.6 92 L50 72.4 L21.4 92 L31 58.6 L4 37.6 L38.2 36.6 Z"
        fill="url(#starGold)"
        stroke="#a87410"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M50 4 L50 72.4 M4 37.6 L69 58.6 M96 37.6 L31 58.6" stroke="#fff6c9" strokeWidth="1" opacity="0.5" />
    </svg>
  );
}

function Icon({ children, size = 18, label }: { children: ReactNode; size?: number; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className="icon"
    >
      {children}
    </svg>
  );
}

export const IconDice = (p: { size?: number }) => (
  <Icon {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" />
    <circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    <circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" />
    <circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" />
  </Icon>
);
export const IconSpeaker = (p: { size?: number }) => (
  <Icon {...p}>
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
    <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
  </Icon>
);
export const IconUndo = (p: { size?: number }) => (
  <Icon {...p}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </Icon>
);
export const IconMenu = (p: { size?: number }) => (
  <Icon {...p}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Icon>
);
export const IconExpand = (p: { size?: number }) => (
  <Icon {...p}>
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </Icon>
);
export const IconShrink = (p: { size?: number }) => (
  <Icon {...p}>
    <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
  </Icon>
);
export const IconBell = (p: { size?: number; off?: boolean }) => (
  <Icon size={p.size}>
    <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
    <path d="M10 20.5a2 2 0 0 0 4 0" />
    {p.off && <path d="M3 3l18 18" />}
  </Icon>
);
export const IconLock = (p: { size?: number }) => (
  <Icon {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
  </Icon>
);
export const IconCheck = (p: { size?: number }) => (
  <Icon {...p}>
    <path d="M4.5 12.5 9.5 17.5 19.5 6.5" />
  </Icon>
);
export const IconX = (p: { size?: number }) => (
  <Icon {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icon>
);
export const IconGift = (p: { size?: number }) => (
  <Icon {...p}>
    <rect x="3.5" y="9" width="17" height="11.5" rx="1.5" />
    <path d="M2.5 9h19M12 9v11.5" />
    <path d="M12 9c-1.5-3.5-6-4.5-6-1.5 0 1.3 1.6 1.5 6 1.5zM12 9c1.5-3.5 6-4.5 6-1.5 0 1.3-1.6 1.5-6 1.5z" />
  </Icon>
);
export const IconPencil = (p: { size?: number }) => (
  <Icon {...p}>
    <path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8 18.5z" />
  </Icon>
);
export const IconSearch = (p: { size?: number }) => (
  <Icon {...p}>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="M15 15l5 5" />
  </Icon>
);
export const IconWrench = (p: { size?: number }) => (
  <Icon {...p}>
    <path d="M14.5 5.5a4.5 4.5 0 0 0 5.6 5.6L12 19.2a2.1 2.1 0 0 1-3-3l8.1-8.1z" />
  </Icon>
);
export const IconFlag = (p: { size?: number }) => (
  <Icon {...p}>
    <path d="M5.5 21V4" />
    <path d="M5.5 4.5h11l-2.2 4 2.2 4h-11" />
  </Icon>
);
export const IconPhone = (p: { size?: number }) => (
  <Icon {...p}>
    <rect x="6.5" y="2.5" width="11" height="19" rx="2.6" />
    <path d="M10.5 18.3h3" />
  </Icon>
);
export const IconAlert = (p: { size?: number }) => (
  <Icon {...p}>
    <path d="M12 3.5 21.5 20h-19z" />
    <path d="M12 10v4.5M12 17.2v.3" />
  </Icon>
);
