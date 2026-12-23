// All sounds are synthesized in the browser, so the game stays one file:
// sleigh bells, celesta, music box, handbells, a muted trombone, and three
// public-domain carols (Jingle Bells, Deck the Halls, and the Shchedryk chant
// better known as Carol of the Bells).

let ctx: AudioContext | null = null;
let bus: GainNode | null = null; // everything goes in here (dry + reverb)
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let enabled = true;
let volume = 0.8;

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (!on) stopMusic();
}

export function setVolume(v: number) {
  volume = Math.max(0, Math.min(1, v));
  if (master) master.gain.value = volume;
}

function audio(): AudioContext | null {
  if (!enabled) return null;
  try {
    if (!ctx) {
      const ac = new AudioContext();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.25;
      master = ac.createGain();
      master.gain.value = volume;
      comp.connect(master).connect(ac.destination);

      const verb = ac.createConvolver();
      verb.buffer = impulse(ac, 2.4, 3.4);
      const wet = ac.createGain();
      wet.gain.value = 0.32;
      verb.connect(wet).connect(comp);

      bus = ac.createGain();
      bus.connect(comp);
      bus.connect(verb);

      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      ctx = ac;
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function impulse(ac: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

// ---------- notes ----------

const SEMI: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

export function hz(note: string): number {
  const m = /^([A-G](?:#|b)?)(-?\d)$/.exec(note);
  if (!m) return 440;
  const midi = SEMI[m[1]] + (Number(m[2]) + 1) * 12;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// ---------- instruments ----------

type Partial = [ratio: number, amp: number, decay: number];
const CELESTA: Partial[] = [
  [1, 1, 1],
  [2, 0.3, 0.55],
  [3, 0.1, 0.35],
  [4.2, 0.05, 0.2],
];
const MUSIC_BOX: Partial[] = [
  [1, 1, 1],
  [2, 0.22, 0.7],
  [4, 0.2, 0.4],
  [6.1, 0.06, 0.22],
];
const GLOCK: Partial[] = [
  [1, 1, 1],
  [2.76, 0.35, 0.45],
  [5.4, 0.18, 0.25],
  [8.93, 0.08, 0.15],
];
const HANDBELL: Partial[] = [
  [1, 1, 1],
  [2, 0.55, 0.8],
  [2.4, 0.35, 0.65],
  [3, 0.25, 0.5],
  [4.17, 0.18, 0.35],
  [5.43, 0.1, 0.25],
];

function env(ac: AudioContext, t: number, peak: number, attack: number, decayTo: number, dest: AudioNode): GainNode {
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, decayTo);
  g.connect(dest);
  return g;
}

function bell(f: number, t: number, vol: number, decay: number, partials: Partial[], dest?: AudioNode) {
  const ac = ctx!;
  const out = dest ?? bus!;
  for (const [ratio, amp, dm] of partials) {
    const freq = f * ratio;
    if (freq > 16000) continue;
    const o = ac.createOscillator();
    o.frequency.value = freq;
    const end = t + decay * dm;
    o.connect(env(ac, t, vol * amp, 0.004, end, out));
    o.start(t);
    o.stop(end + 0.05);
  }
}

const celesta = (n: string, t: number, vol = 0.16, decay = 1.3, dest?: AudioNode) => bell(hz(n), t, vol, decay, CELESTA, dest);
const musicBox = (n: string, t: number, vol = 0.15, decay = 1.4, dest?: AudioNode) => bell(hz(n), t, vol, decay, MUSIC_BOX, dest);
const glock = (n: string, t: number, vol = 0.14, decay = 1.1, dest?: AudioNode) => bell(hz(n), t, vol, decay, GLOCK, dest);
const handbell = (n: string, t: number, vol = 0.14, decay = 2.4, dest?: AudioNode) => bell(hz(n), t, vol, decay, HANDBELL, dest);

function noiseBurst(t: number, dur: number, vol: number, type: BiquadFilterType, freq: number, q: number, dest?: AudioNode, offset = Math.random() * 0.5) {
  const ac = ctx!;
  const src = ac.createBufferSource();
  src.buffer = noise;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  src.connect(f).connect(env(ac, t, vol, 0.002, t + dur, dest ?? bus!));
  src.start(t, offset, dur + 0.05);
}

/** One shake of a bunch of sleigh bells. */
function jingle(t: number, vol: number, dest?: AudioNode) {
  const ac = ctx!;
  noiseBurst(t, 0.06 + Math.random() * 0.04, vol * 0.9, 'bandpass', 6500 + Math.random() * 2500, 1.5, dest);
  for (let i = 0; i < 3; i++) {
    const o = ac.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 2600 + Math.random() * 4200;
    const end = t + 0.05 + Math.random() * 0.1;
    o.connect(env(ac, t, vol * 0.22, 0.001, end, dest ?? bus!));
    o.start(t);
    o.stop(end + 0.02);
  }
}

function sleighBells(t: number, dur: number, vol = 0.1, dest?: AudioNode) {
  let x = 0;
  while (x < dur) {
    const shape = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, x / dur));
    jingle(t + x, vol * shape, dest);
    x += 0.035 + Math.random() * 0.035;
  }
}

/** A short "ching" on a beat. */
function ching(t: number, vol = 0.09, dest?: AudioNode) {
  jingle(t, vol, dest);
  jingle(t + 0.03, vol * 0.7, dest);
  jingle(t + 0.07, vol * 0.4, dest);
}

function whoosh(t: number, dur: number, vol: number, from: number, to: number) {
  const ac = ctx!;
  const src = ac.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 0.9;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(bus!);
  src.start(t);
  src.stop(t + dur + 0.05);
}

/** Wrapping paper crinkling. */
function rustle(t: number, dur: number, vol: number) {
  for (let i = 0; i < 14; i++) {
    noiseBurst(t + Math.random() * dur, 0.015 + Math.random() * 0.035, vol * (0.4 + Math.random() * 0.6), 'bandpass', 1800 + Math.random() * 4000, 2.5);
  }
}

/** A muted trombone note, for the friendly "wah-wah". */
function trombone(f: number, t: number, dur: number, vol: number, bendTo = 1) {
  const ac = ctx!;
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f, t);
  o.frequency.linearRampToValueAtTime(f * bendTo, t + dur);
  const lfo = ac.createOscillator();
  lfo.frequency.value = 5.2;
  const depth = ac.createGain();
  depth.gain.setValueAtTime(0, t);
  depth.gain.linearRampToValueAtTime(f * 0.018, t + dur);
  lfo.connect(depth).connect(o.frequency);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 7;
  lp.frequency.setValueAtTime(250, t);
  lp.frequency.linearRampToValueAtTime(1300, t + 0.1);
  lp.frequency.linearRampToValueAtTime(420, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.04);
  g.gain.setValueAtTime(vol, t + dur - 0.08);
  g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(lp).connect(g).connect(bus!);
  o.start(t);
  lfo.start(t);
  o.stop(t + dur + 0.05);
  lfo.stop(t + dur + 0.05);
}

function bass(n: string, t: number, dur: number, vol = 0.16, dest?: AudioNode) {
  const ac = ctx!;
  for (const [type, mul] of [
    ['triangle', 1],
    ['sine', 0.6],
  ] as const) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = hz(n);
    o.connect(env(ac, t, vol * mul, 0.01, t + dur, dest ?? bus!));
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}

/** Soft warm chord, like distant strings. */
function pad(notes: string[], t: number, dur: number, vol = 0.035, dest?: AudioNode) {
  const ac = ctx!;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1600;
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.4, dur / 3));
  g.gain.setValueAtTime(vol, t + dur * 0.7);
  g.gain.linearRampToValueAtTime(0, t + dur);
  lp.connect(g).connect(dest ?? bus!);
  for (const n of notes) {
    for (const cents of [-7, 7]) {
      const o = ac.createOscillator();
      o.type = 'triangle';
      o.frequency.value = hz(n);
      o.detune.value = cents;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }
}

function woodblock(t: number, vol = 0.12, f = 1250) {
  const ac = ctx!;
  const o = ac.createOscillator();
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.04);
  o.connect(env(ac, t, vol, 0.001, t + 0.07, bus!));
  o.start(t);
  o.stop(t + 0.1);
  noiseBurst(t, 0.012, vol * 0.5, 'bandpass', 2800, 3);
}

/** Harp-like pluck. */
function pluck(n: string, t: number, vol = 0.1, decay = 1) {
  const ac = ctx!;
  const o = ac.createOscillator();
  o.type = 'triangle';
  o.frequency.value = hz(n);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(5000, t);
  lp.frequency.exponentialRampToValueAtTime(700, t + decay * 0.6);
  o.connect(lp).connect(env(ac, t, vol, 0.002, t + decay, bus!));
  o.start(t);
  o.stop(t + decay + 0.05);
}

// ---------- tunes ----------

type Melody = [note: string | null, beats: number][];

function playMelody(m: Melody, t0: number, beat: number, inst: (n: string, t: number) => void): number {
  let t = t0;
  for (const [n, b] of m) {
    if (n) inst(n, t);
    t += b * beat;
  }
  return t;
}

// Jingle Bells (James Lord Pierpont, 1857), chorus with the final ending.
const JINGLE_BELLS: Melody = [
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],
  ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
  ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
  ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1],
  ['C5', 4],
];
const JINGLE_CHORDS = [
  ['C3', 'G2', ['C4', 'E4', 'G4']],
  ['C3', 'G2', ['C4', 'E4', 'G4']],
  ['C3', 'G2', ['C4', 'E4', 'G4']],
  ['C3', 'G2', ['C4', 'E4', 'G4']],
  ['F2', 'C3', ['F3', 'A3', 'C4']],
  ['C3', 'G2', ['C4', 'E4', 'G4']],
  ['G2', 'D3', ['G3', 'B3', 'F4']],
  ['C3', 'G2', ['C4', 'E4', 'G4']],
] as const;

// Deck the Halls (traditional Welsh), first line.
const DECK_THE_HALLS: Melody = [
  ['G5', 1.5], ['F5', 0.5], ['E5', 1], ['D5', 1],
  ['C5', 1], ['D5', 1], ['E5', 1], ['C5', 1],
  ['D5', 0.5], ['E5', 0.5], ['F5', 0.5], ['D5', 0.5], ['E5', 1.5], ['D5', 0.5],
  ['C5', 1], ['B4', 1], ['C5', 2],
];

const PENTATONIC = ['C6', 'D6', 'E6', 'G6', 'A6', 'C7', 'D7', 'E7'];
const BUZZ_BELLS = ['G5', 'C6', 'E5', 'A5', 'D6', 'F5', 'B5', 'D5'];
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];

function now(): number | null {
  const ac = audio();
  return ac ? ac.currentTime + 0.03 : null;
}

export const sfx = {
  /** A team buzzes in: each seat has its own handbell. */
  buzz(seat = 0) {
    const t = now();
    if (t === null) return;
    handbell(BUZZ_BELLS[seat % BUZZ_BELLS.length], t, 0.2, 1.8);
    ching(t, 0.08);
  },
  correct() {
    const t = now();
    if (t === null) return;
    ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => celesta(n, t + i * 0.065, 0.17, 1.2));
    sleighBells(t, 0.7, 0.075);
    handbell('C6', t + 0.28, 0.1, 2);
  },
  wrong() {
    const t = now();
    if (t === null) return;
    trombone(hz('G3'), t, 0.3, 0.13);
    trombone(hz('F#3'), t + 0.34, 0.75, 0.13, 0.94);
  },
  timeUp() {
    const t = now();
    if (t === null) return;
    ['G5', 'E5', 'C5'].forEach((n, i) => handbell(n, t + i * 0.2, 0.11, 1.6));
  },
  reveal() {
    const t = now();
    if (t === null) return;
    whoosh(t, 0.45, 0.06, 400, 5000);
    celesta('E6', t + 0.25, 0.1);
    celesta('B6', t + 0.33, 0.08);
  },
  /** Ripping into a present. */
  unwrap() {
    const t = now();
    if (t === null) return;
    rustle(t, 0.3, 0.09);
    whoosh(t + 0.05, 0.3, 0.05, 900, 6000);
    celesta(pick(PENTATONIC), t + 0.2, 0.08);
  },
  twinkle() {
    const t = now();
    if (t === null) return;
    celesta(pick(PENTATONIC), t, 0.045, 0.9);
  },
  golden() {
    const t = now();
    if (t === null) return;
    const gliss = ['G4', 'A4', 'B4', 'D5', 'E5', 'G5', 'A5', 'B5', 'D6', 'E6', 'G6'];
    gliss.forEach((n, i) => pluck(n, t + i * 0.045, 0.09, 1.2));
    sleighBells(t + 0.1, 1.2, 0.07);
    ['G6', 'B6', 'D7'].forEach((n) => celesta(n, t + 0.55, 0.09, 2.2));
    handbell('G4', t + 0.55, 0.16, 3);
    pad(['G3', 'B3', 'D4'], t + 0.5, 2.2, 0.03);
  },
  category() {
    const t = now();
    if (t === null) return;
    whoosh(t, 0.3, 0.035, 600, 3000);
    handbell(pick(['D5', 'G5', 'A5']), t + 0.12, 0.12, 2);
  },
  roundIntro() {
    const t = now();
    if (t === null) return;
    const beat = 0.32;
    const end = playMelody(DECK_THE_HALLS, t, beat, (n, at) => musicBox(n, at, 0.15, 1.1));
    const bassLine: [string, number][] = [
      ['C3', 0], ['G2', 2], ['C3', 4], ['E3', 6], ['G2', 8], ['C3', 10], ['G2', 12], ['C3', 14],
    ];
    bassLine.forEach(([n, b]) => bass(n, t + b * beat, beat * 2, 0.1));
    for (let b = 0; b < 16; b += 1) ching(t + b * beat, b % 2 === 0 ? 0.05 : 0.03);
    handbell('C5', end, 0.12, 2.4);
    glock('C6', end, 0.08, 2);
  },
  finalIntro() {
    const t = now();
    if (t === null) return;
    handbell('G3', t, 0.2, 3.5);
    pad(['G3', 'Bb3', 'D4'], t, 3, 0.04);
    ['D5', 'Bb4', 'G4', 'D4'].forEach((n, i) => celesta(n, t + 0.5 + i * 0.16, 0.08, 1.6));
  },
  lockIn() {
    const t = now();
    if (t === null) return;
    woodblock(t, 0.1, 900);
    celesta('G6', t + 0.06, 0.07);
  },
  tick() {
    const t = now();
    if (t === null) return;
    woodblock(t, 0.09);
  },
  undo() {
    const t = now();
    if (t === null) return;
    whoosh(t, 0.25, 0.03, 3000, 500);
  },
  /** The end-of-game celebration: the Jingle Bells chorus with the whole band. */
  fanfare() {
    const t = now();
    if (t === null) return;
    const beat = 0.34;
    const end = playMelody(JINGLE_BELLS, t, beat, (n, at) => {
      glock(n, at, 0.12, 0.9);
      celesta(n, at, 0.07, 0.9);
    });
    JINGLE_CHORDS.forEach(([root, fifth, chord], bar) => {
      const b0 = t + bar * 4 * beat;
      bass(root, b0, beat * 1.8, 0.12);
      bass(fifth, b0 + 2 * beat, beat * 1.8, 0.1);
      pad([...chord], b0, beat * 4, 0.025);
    });
    for (let b = 0; b < 32; b++) ching(t + b * beat, b % 2 === 0 ? 0.07 : 0.045);
    sleighBells(end - beat * 0.5, 1.6, 0.09);
    ['C5', 'E5', 'G5', 'C6'].forEach((n) => handbell(n, end, 0.09, 3));
    ['C6', 'E6', 'G6', 'C7', 'E7'].forEach((n, i) => celesta(n, end + 0.1 + i * 0.07, 0.08, 1.6));
  },
};

// ---------- Final Round thinking music ----------
// The four-note Shchedryk chant (Mykola Leontovych, 1916; public domain) on a
// music box, with layers joining as the clock runs down.

let musicBus: GainNode | null = null;
let musicTimer: number | null = null;

export function stopMusic() {
  if (musicTimer !== null) window.clearInterval(musicTimer);
  musicTimer = null;
  if (musicBus && ctx) {
    const b = musicBus;
    b.gain.cancelScheduledValues(ctx.currentTime);
    b.gain.setValueAtTime(b.gain.value, ctx.currentTime);
    b.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.12);
    window.setTimeout(() => b.disconnect(), 400);
  }
  musicBus = null;
}

/** Plays thinking music lasting `totalSeconds`, starting `elapsedSeconds` in. */
export function startFinalMusic(totalSeconds: number, elapsedSeconds = 0) {
  stopMusic();
  const ac = audio();
  if (!ac || totalSeconds <= 0) return;
  const b = ac.createGain();
  b.gain.value = 1;
  b.connect(bus!);
  musicBus = b;

  const BAR = 1; // seconds per bar of 3 beats
  const beat = BAR / 3;
  const totalBars = Math.floor(totalSeconds / BAR);
  const startAt = ac.currentTime + 0.05 - elapsedSeconds;
  const BASS = ['G2', 'G2', 'F2', 'F2', 'Eb2', 'Eb2', 'D2', 'D2'];
  const CHORDS = [
    ['G3', 'Bb3', 'D4'],
    ['G3', 'Bb3', 'D4'],
    ['F3', 'A3', 'C4'],
    ['F3', 'A3', 'C4'],
    ['Eb3', 'G3', 'Bb3'],
    ['Eb3', 'G3', 'Bb3'],
    ['D3', 'F#3', 'A3'],
    ['D3', 'F#3', 'A3'],
  ];
  let nextBar = Math.max(0, Math.ceil(elapsedSeconds / BAR - 0.001));

  const scheduleBar = (bar: number) => {
    const t = startAt + bar * BAR;
    const left = totalBars - bar;
    const lead = (n: string, at: number) => musicBox(n, at, 0.13, 0.9, b);
    lead('Bb5', t);
    lead('A5', t + beat);
    lead('Bb5', t + beat * 1.5);
    lead('G5', t + beat * 2);
    if (bar >= 4) bass(BASS[bar % 8], t, BAR * 0.95, 0.12, b);
    if (bar >= 8) pad(CHORDS[bar % 8], t, BAR, 0.022, b);
    if (left <= 14) {
      celesta('Bb4', t, 0.07, 0.7, b);
      celesta('A4', t + beat, 0.06, 0.5, b);
      celesta('Bb4', t + beat * 1.5, 0.06, 0.5, b);
      celesta('G4', t + beat * 2, 0.07, 0.7, b);
    }
    if (left <= 8) for (let i = 0; i < 3; i++) ching(t + i * beat, i === 0 ? 0.06 : 0.035, b);
    if (left <= 3) for (let i = 0; i < 3; i++) woodblockAt(t + i * beat, b);
  };

  const pump = () => {
    if (!ctx || musicBus !== b) return;
    while (nextBar < totalBars && startAt + nextBar * BAR < ctx.currentTime + 0.6) {
      scheduleBar(nextBar);
      nextBar++;
    }
    if (nextBar >= totalBars && musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  };
  pump();
  musicTimer = window.setInterval(pump, 150);
}

function woodblockAt(t: number, dest: AudioNode) {
  const ac = ctx!;
  const o = ac.createOscillator();
  o.frequency.setValueAtTime(1150, t);
  o.frequency.exponentialRampToValueAtTime(820, t + 0.04);
  o.connect(env(ac, t, 0.07, 0.001, t + 0.07, dest));
  o.start(t);
  o.stop(t + 0.1);
}

/** The big bell when the Final clock runs out. */
export function finalTimeUp() {
  const t = now();
  if (t === null) return;
  handbell('G3', t, 0.22, 4);
  handbell('D4', t, 0.12, 3.5);
  handbell('G4', t + 0.02, 0.1, 3.5);
  pad(['G3', 'Bb3', 'D4', 'G4'], t, 3, 0.04);
}

// ---------- speech ----------

const NOVELTY = /bells|boing|bubbles|cellos|jester|organ|trinoids|whisper|zarvox|wobble|bahh|bad news|good news|superstar|albert|ralph|fred|junior|grandma|grandpa|rocko|shelley|flo|eddy|reed|sandy/i;

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => /^en([-_]|$)/i.test(v.lang) && !NOVELTY.test(v.name));
  const score = (v: SpeechSynthesisVoice) =>
    (/(premium|enhanced|natural|neural)/i.test(v.name) ? 10 : 0) +
    (/(google uk english|daniel|serena|kate|moira|samantha|karen|allison|ava|zoe|libby|sonia|ryan|aria|jenny|guy)/i.test(v.name) ? 5 : 0) +
    (/en[-_]GB/i.test(v.lang) ? 1 : 0);
  return [...voices].sort((a, b) => score(b) - score(a))[0];
}

// Each reading gets a number, so only the latest one can say it finished.
let reading = 0;

/** Reads text aloud with the nicest English voice this computer has. `onDone` runs if it reads to the end. */
export function speak(text: string, onDone?: () => void) {
  const mine = ++reading;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (onDone) u.onend = () => mine === reading && onDone();
    const voice = pickVoice();
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    }
    u.rate = 0.95;
    u.pitch = 1;
    window.speechSynthesis.speak(u);
  } catch {
    // Speech isn't available in this browser.
  }
}

export function stopSpeaking() {
  reading++;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
