import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { teamName } from '../engine/engine';
import type { GameState } from '../engine/types';
import { sfx } from '../sound';
import { GoldenOrnament, IconGift } from './decor';

const ROUND_NAMES = ['Round One', 'Round Two', 'Round Three'];

/**
 * Opens each round the way the show does: a title card, then the host reads
 * out the categories one at a time before the board appears.
 */
export function RoundIntro({
  state,
  onDone,
  showFullscreenTip = false,
}: {
  state: GameState;
  onDone: () => void;
  showFullscreenTip?: boolean;
}) {
  const round = state.board.rounds[state.roundIndex];
  const n = round.categories.length;
  const [step, setStep] = useState(0); // 0 = title card, 1..n = categories
  const golden = round.wagerClueIds.length;
  const picker = teamName(state, state.controlTeamId);
  const pickerColor = state.config.teams.find((t) => t.id === state.controlTeamId)?.color;
  const presents = round.categories.reduce((sum, c) => sum + c.clues.length, 0);

  useEffect(() => {
    if (step === 0) sfx.roundIntro();
    else sfx.category();
  }, [step]);

  const next = useCallback(() => {
    if (step >= n) onDone();
    else setStep((s) => s + 1);
  }, [step, n, onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Esc also leaves full screen, so S is the skip key that's safe on the TV.
      if (e.key === 'Escape' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        onDone();
        return;
      }
      // a focused button already clicks itself on Space/Enter
      if (tag === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, onDone]);

  return (
    <div className="round-intro">
      {step === 0 ? (
        <div className="intro-title" key="title">
          {state.board.rounds.length > 1 && (
            <div className="kicker">
              {state.roundIndex + 1} of {state.board.rounds.length}
            </div>
          )}
          <h1>{ROUND_NAMES[state.roundIndex] ?? `Round ${state.roundIndex + 1}`}</h1>
          <div className="intro-stats">
            {state.roundIndex === 0 ? (
              <span className="stat">
                <IconGift size={22} /> <b>{presents}</b> presents
              </span>
            ) : (
              <span className="stat">
                <b>×2</b> every present
              </span>
            )}
            {golden > 0 && (
              <span className="stat stat-gold">
                <GoldenOrnament size={20} /> <b>{golden}</b> Golden {golden === 1 ? 'Ornament' : 'Ornaments'}
              </span>
            )}
          </div>
          <p className="intro-picker">
            <b className="team-pill" style={{ '--team': pickerColor } as CSSProperties}>
              {picker}
            </b>{' '}
            picks first
          </p>
        </div>
      ) : (
        <div className="intro-cat" key={step}>
          <div className="kicker">
            {step} of {n}
          </div>
          <div className="felt-banner">{round.categories[step - 1].title}</div>
        </div>
      )}
      <div className="intro-controls">
        <button className="btn btn-gold btn-big" autoFocus onClick={next}>
          {step === 0 ? 'Meet the categories' : step >= n ? 'Bring out the presents' : 'Next category'} <kbd>Space</kbd>
        </button>
        <button className="link-btn" onClick={onDone}>
          Skip <kbd>S</kbd>
        </button>
        {showFullscreenTip && (
          <p className="hint intro-tip">
            <kbd>F</kbd> full screen
          </p>
        )}
      </div>
      <div className="intro-dots" aria-hidden="true">
        {Array.from({ length: n + 1 }, (_, i) => (
          <span key={i} className={i === step ? 'on' : i < step ? 'done' : ''} />
        ))}
      </div>
    </div>
  );
}
