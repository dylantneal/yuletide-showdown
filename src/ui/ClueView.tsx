import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { writeReplacementClue } from '../ai/generate';
import type { AiSettings } from '../ai/openai';
import { findBoardClue, teamName, wagerLimits } from '../engine/engine';
import type { ActiveClue, GameEvent, GameState } from '../engine/types';
import { money, signedMoney } from '../format';
import { speak, stopSpeaking } from '../sound';
import { Countdown, Modal, WagerInput } from './common';
import { GoldenOrnament, Holly, IconFlag, IconGift, IconSpeaker, Rays } from './decor';
import { zoomFromTile } from './fx';
import { JudgePanel } from './JudgePanel';

export function ClueView({
  state,
  clue,
  dispatch,
  ai,
  autoRead,
}: {
  state: GameState;
  clue: ActiveClue;
  dispatch: (e: GameEvent) => boolean;
  ai: AiSettings | null;
  autoRead: boolean;
}) {
  const [problemOpen, setProblemOpen] = useState(false);
  const zoomRef = useRef<HTMLDivElement>(null);
  const name = (id: string | null) => teamName(state, id);
  const color = (id: string | null) => state.config.teams.find((t) => t.id === id)?.color;

  useLayoutEffect(() => zoomFromTile(zoomRef.current), []);

  useEffect(() => {
    if (autoRead && clue.stage === 'reading') speak(clue.content.clue);
  }, [autoRead, clue.stage, clue.content.clue]);
  useEffect(() => () => stopSpeaking(), []);

  // R reads the clue aloud.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      if (e.metaKey || e.ctrlKey || e.altKey || problemOpen) return;
      if (e.key.toLowerCase() === 'r' && clue.stage !== 'wager') speak(clue.content.clue);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clue.stage, clue.content.clue, problemOpen]);

  if (clue.stage === 'wager') {
    const teamId = clue.eligible[0];
    const { min, max } = wagerLimits(state, teamId);
    return (
      <div className="clue-view golden">
        <div className="golden-splash" ref={zoomRef}>
          <Rays className="golden-rays" />
          <div className="ornament-swing">
            <GoldenOrnament size={120} />
          </div>
          <h1>A Golden Ornament!</h1>
          <p className="golden-who">
            <b className="team-pill" style={{ '--team': color(teamId) } as CSSProperties}>
              {name(teamId)}
            </b>{' '}
            found it in <span className="golden-cat">{clue.categoryTitle}</span>
          </p>
          <WagerInput min={min} max={max} buttonLabel="Lock in the wager" onSubmit={(amount) => dispatch({ type: 'SET_WAGER', amount })} />
        </div>
      </div>
    );
  }

  const long = clue.content.clue.length > 150;
  const valueLabel =
    clue.source === 'tiebreaker' ? 'Tiebreaker' : clue.isWager ? `Golden Ornament · ${money(clue.wager ?? 0)}` : money(clue.value);
  return (
    <div className={`clue-view stage-${clue.stage} ${clue.isWager ? 'golden' : ''} ${clue.source === 'tiebreaker' ? 'tiebreak' : ''}`}>
      <div className="clue-card" ref={zoomRef}>
        <Holly className="corner tl" />
        <Holly className="corner br" />
        <div className="clue-header">
          <span className="clue-cat">{clue.categoryTitle}</span>
          <span className="clue-value">{valueLabel}</span>
        </div>
        <div className="clue-body">
          <p className={`clue-text ${long ? 'long' : ''} ${clue.revealed ? 'small' : ''}`}>{clue.content.clue}</p>
          {clue.revealed && (
            <div className="answer">
              <div className="answer-label">The answer</div>
              <div className="answer-text">{clue.content.response}</div>
              {clue.content.funFact && (
                <div className="fun-fact">
                  <IconGift size={16} /> {clue.content.funFact}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="clue-controls">
        {clue.stage === 'reading' && (
          <div className="host-dock">
            <button className="btn btn-gold btn-big" onClick={() => dispatch({ type: 'OPEN_BUZZERS' })}>
              {clue.isWager ? "I've read it" : 'Open the buzzers'} <kbd>Space</kbd>
            </button>
            <button
              className="icon-btn icon-btn-lg"
              onClick={() => speak(clue.content.clue)}
              title="Read it aloud (R)"
              aria-label="Read it aloud"
            >
              <IconSpeaker size={22} />
            </button>
            <button className="btn btn-quiet" onClick={() => dispatch({ type: 'SHOW_ANSWER' })}>
              Skip to the answer
            </button>
          </div>
        )}

        {clue.stage === 'buzzing' && (
          <>
            <div className="buzz-head">
              <span className="buzz-call">{clue.lockedOut.length > 0 ? 'Anyone else?' : 'Buzz in!'}</span>
              {state.config.buzzSeconds > 0 && (
                <Countdown
                  seconds={state.config.buzzSeconds}
                  resetKey={`${clue.clueId}-${clue.lockedOut.length}-${clue.content.clue}`}
                  onExpire={() => dispatch({ type: 'TIME_UP' })}
                  tickFrom={3}
                />
              )}
            </div>
            <div className="row center wrap">
              {state.config.teams.map((t, i) =>
                clue.eligible.includes(t.id) && !clue.lockedOut.includes(t.id) ? (
                  <button
                    key={t.id}
                    className="btn team-buzz"
                    style={{ '--team': t.color } as CSSProperties}
                    onClick={() => dispatch({ type: 'BUZZ', teamId: t.id })}
                  >
                    <kbd>{i + 1}</kbd> {t.name}
                  </button>
                ) : null,
              )}
              <button className="btn btn-quiet" onClick={() => dispatch({ type: 'SHOW_ANSWER' })}>
                Nobody knows
              </button>
            </div>
          </>
        )}

        {clue.stage === 'answering' && clue.answeringTeamId && (
          <JudgePanel
            key={`${clue.answeringTeamId}-${clue.attempts.length}-${clue.content.clue}`}
            teamName={name(clue.answeringTeamId)}
            teamColor={color(clue.answeringTeamId)}
            category={clue.categoryTitle}
            clue={clue.content.clue}
            response={clue.content.response}
            alternates={clue.content.alternates}
            ai={ai}
            revealed={clue.revealed}
            onRule={(correct) => dispatch({ type: 'RULE', correct })}
            onReveal={() => dispatch({ type: 'SHOW_ANSWER' })}
          />
        )}

        {clue.stage === 'done' && (
          <>
            <Outcome state={state} clue={clue} />
            <button className="btn btn-gold btn-big" autoFocus onClick={() => dispatch({ type: 'CONTINUE' })}>
              {clue.source === 'tiebreaker' ? 'Crown the winner' : 'Back to the presents'} <kbd>Space</kbd>
            </button>
          </>
        )}
      </div>

      <button
        className="icon-btn problem-btn"
        onClick={() => setProblemOpen(true)}
        title="Problem with this clue?"
        aria-label="Problem with this clue?"
      >
        <IconFlag size={16} />
      </button>

      {problemOpen && <ProblemMenu state={state} clue={clue} ai={ai} dispatch={dispatch} onClose={() => setProblemOpen(false)} />}
    </div>
  );
}

function Outcome({ state, clue }: { state: GameState; clue: ActiveClue }) {
  if (clue.source === 'tiebreaker') {
    return (
      <div className="outcome">
        {clue.winnerId ? (
          <span className="chip ok">{teamName(state, clue.winnerId)} wins the tiebreaker!</span>
        ) : (
          <span className="chip">Nobody got it, so the tie stands.</span>
        )}
      </div>
    );
  }
  return (
    <div className="outcome">
      {clue.attempts.length === 0 && <span className="chip">Nobody got that one.</span>}
      {clue.attempts.map((a, i) => (
        <span key={i} className={`chip ${a.correct ? 'ok' : 'bad'}`}>
          {a.correct ? '✓' : '✗'} {teamName(state, a.teamId)} <b>{signedMoney(a.delta)}</b>
        </span>
      ))}
      {clue.attempts.length > 0 && !clue.winnerId && !clue.isWager && <span className="chip">Nobody got it right.</span>}
    </div>
  );
}

function ProblemMenu({
  state,
  clue,
  ai,
  dispatch,
  onClose,
}: {
  state: GameState;
  clue: ActiveClue;
  ai: AiSettings | null;
  dispatch: (e: GameEvent) => boolean;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isBoard = clue.source === 'board';
  const category = isBoard ? state.board.rounds[state.roundIndex].categories.find((c) => c.id === clue.categoryId) : undefined;
  const spare = category?.spare && !state.sparesUsed.includes(category.id) ? category.spare : undefined;
  const row = isBoard && clue.clueId ? (findBoardClue(state.board, state.roundIndex, clue.clueId)?.row ?? 2) : 3;

  async function writeNew() {
    if (!ai) return;
    setBusy(true);
    setError('');
    try {
      const allResponses = state.board.rounds.flatMap((r) => r.categories.flatMap((c) => c.clues.map((q) => q.response)));
      const content = await writeReplacementClue(ai, {
        categoryTitle: clue.categoryTitle,
        rowIndex: row,
        audience: state.board.audience,
        avoid: [...allResponses, clue.content.response],
      });
      dispatch({ type: 'REPLACE_CLUE', content });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Problem with this clue?" onClose={busy ? undefined : onClose}>
      <p className="hint">Wrong fact, confusing clue, or an argument brewing? Swap it out. Any points from it are taken back.</p>
      <div className="stack">
        {spare && (
          <button
            className="btn"
            disabled={busy}
            onClick={() => {
              dispatch({ type: 'REPLACE_CLUE', content: spare, spareCategoryId: category!.id });
              onClose();
            }}
          >
            Use the spare clue (instant)
          </button>
        )}
        {ai?.apiKey && (
          <button className="btn" disabled={busy} onClick={writeNew}>
            {busy ? 'Writing a fresh clue…' : 'Have the AI write a new one (about 20 seconds)'}
          </button>
        )}
        {isBoard && (
          <button
            className="btn btn-quiet"
            disabled={busy}
            onClick={() => {
              dispatch({ type: 'THROW_OUT' });
              onClose();
            }}
          >
            Throw it out (no points, back to the board)
          </button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
    </Modal>
  );
}
