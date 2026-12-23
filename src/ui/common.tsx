import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { sfx } from '../sound';
import { IconX } from './decor';

export function Modal({ title, children, onClose, wide }: { title: string; children: ReactNode; onClose?: () => void; wide?: boolean }) {
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal paper ${wide ? 'modal-wide' : ''}`} role="dialog" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          {onClose && (
            <button className="icon-btn" onClick={onClose} aria-label="Close">
              <IconX />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * A candy-cane timer that counts down from `seconds` and restarts whenever
 * `resetKey` changes. Click it to pause.
 */
export function Countdown({
  seconds,
  resetKey,
  onExpire,
  autoStart = true,
  tickFrom = 0,
  onRunningChange,
}: {
  seconds: number;
  resetKey: string | number;
  onExpire: () => void;
  autoStart?: boolean;
  /** Tick once a second for the last this-many seconds. */
  tickFrom?: number;
  onRunningChange?: (running: boolean, elapsedMs: number) => void;
}) {
  const total = seconds * 1000;
  const [left, setLeft] = useState(total);
  const [running, setRunning] = useState(autoStart);
  const leftRef = useRef(left);
  leftRef.current = left;
  const expireRef = useRef(onExpire);
  expireRef.current = onExpire;
  const runningCb = useRef(onRunningChange);
  runningCb.current = onRunningChange;

  useEffect(() => {
    setLeft(total);
    leftRef.current = total;
    setRunning(autoStart);
  }, [resetKey, total, autoStart]);

  useEffect(() => {
    runningCb.current?.(running && leftRef.current > 0, total - leftRef.current);
    if (!running) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const next = leftRef.current - (now - last);
      last = now;
      if (next <= 0) {
        setLeft(0);
        leftRef.current = 0;
        setRunning(false);
        window.clearInterval(id);
        expireRef.current();
      } else {
        setLeft(next);
        leftRef.current = next;
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [running, resetKey, total]);

  const secs = Math.ceil(left / 1000);
  useEffect(() => {
    if (running && tickFrom > 0 && secs > 0 && secs <= tickFrom) sfx.tick();
  }, [secs, running, tickFrom]);

  // One bulb a second for the buzzer; longer clocks share 15 bulbs. They go dark from the right.
  const bulbs = seconds <= 15 ? Math.max(1, seconds) : 15;
  const slice = total / bulbs;
  return (
    <button
      type="button"
      className={`countdown ${running ? '' : 'paused'} ${secs <= 3 && left > 0 ? 'urgent' : ''} ${left <= 0 ? 'over' : ''}`}
      onClick={() => left > 0 && setRunning((r) => !r)}
      title={running ? 'Click to pause the clock' : 'Click to start the clock'}
      aria-label={left <= 0 ? "Time's up" : `${secs} seconds left${running ? '' : ', paused'}`}
    >
      <span className="cd-strand" aria-hidden="true">
        {Array.from({ length: bulbs }, (_, i) => {
          const on = Math.max(0, Math.min(1, (left - i * slice) / slice));
          const t = (i + 0.5) / bulbs;
          return (
            <span
              key={i}
              className="cd-bulb"
              style={
                {
                  '--c': COUNTDOWN_COLORS[i % COUNTDOWN_COLORS.length],
                  '--on': on.toFixed(2),
                  '--sag': (2 * Math.sqrt(t * (1 - t))).toFixed(3),
                  '--r': `${i % 2 ? 6 : -6}deg`,
                } as CSSProperties
              }
            >
              <svg viewBox="-9 -2 18 34">
                <rect className="cd-socket" x="-3.6" y="-1.5" width="7.2" height="9" rx="1.6" />
                <path className="cd-glass" d="M0 6 C-7.5 9 -8.2 20 0 30.5 C8.2 20 7.5 9 0 6 Z" />
                <path className="cd-lit" d="M0 6 C-7.5 9 -8.2 20 0 30.5 C8.2 20 7.5 9 0 6 Z" />
                <ellipse className="cd-shine" cx="-2.6" cy="14" rx="1.5" ry="4.2" />
              </svg>
            </span>
          );
        })}
      </span>
      <span className="countdown-text">{left <= 0 ? "Time's up!" : running ? `${secs}` : `${secs} · paused`}</span>
    </button>
  );
}

const COUNTDOWN_COLORS = ['#ff4545', '#ffc23d', '#3bd97a', '#4aa8ff', '#ff8a3d'];

export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(onDone, 3500);
    return () => window.clearTimeout(id);
  }, [message, onDone]);
  if (!message) return null;
  return (
    <div className="toast" role="status">
      {message}
    </div>
  );
}

/** A number field for wagers. Can be masked so onlookers can't read it. */
export function WagerInput({
  min,
  max,
  onSubmit,
  secret,
  buttonLabel = 'Lock it in',
  autoFocus = true,
  initial,
}: {
  min: number;
  max: number;
  onSubmit: (amount: number) => void;
  secret?: boolean;
  buttonLabel?: string;
  autoFocus?: boolean;
  /** Starts filled in (a wager sent from a phone). */
  initial?: number;
}) {
  const [text, setText] = useState(initial === undefined ? '' : String(initial));
  const amount = Number(text.replace(/[$,\s]/g, ''));
  const valid = text.trim() !== '' && Number.isInteger(amount) && amount >= min && amount <= max;
  return (
    <form
      className="wager-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSubmit(amount);
      }}
    >
      <div className="wager-row">
        <label className="wager-label">
          <span className="wager-dollar">$</span>
          <input
            className={`wager-input ${secret ? 'secret' : ''}`}
            inputMode="numeric"
            autoComplete="off"
            autoFocus={autoFocus}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={secret ? '' : `${min}–${max.toLocaleString('en-US')}`}
            aria-label="Wager amount"
          />
        </label>
        <button className="btn btn-gold" type="submit" disabled={!valid}>
          {buttonLabel}
        </button>
      </div>
      {/* The range is already in the box; only speak up when the number won't do. */}
      <div className={`wager-hint ${text.trim() !== '' && !valid ? 'bad' : ''}`} aria-live="polite">
        {text.trim() !== '' && !valid ? `Pick a whole number from $${min.toLocaleString('en-US')} to $${max.toLocaleString('en-US')}.` : '\u00a0'}
      </div>
    </form>
  );
}
