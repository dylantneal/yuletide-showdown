import { useEffect, useState, type CSSProperties } from 'react';
import type { AiSettings } from '../ai/openai';
import { teamName } from '../engine/engine';
import type { GameEvent, GameState, Phase } from '../engine/types';
import { money, signedMoney } from '../format';
import { finalTimeUp, sfx, speak, startFinalMusic, stopMusic, stopSpeaking } from '../sound';
import { Countdown, WagerInput } from './common';
import { IconGift, IconPencil, IconSpeaker, StarTopper } from './decor';
import { JudgePanel } from './JudgePanel';

type FinalPhase = Extract<Phase, { kind: 'finalWagers' | 'finalClue' | 'finalReveal' }>;

/*
 * The Final, played without anyone touching the computer but the host
 * (it's plugged into the TV): teams write their wager and their answer on
 * paper, and the host types both in at the reveal.
 */
export function FinalView({
  state,
  phase,
  dispatch,
  ai,
  autoRead,
}: {
  state: GameState;
  phase: FinalPhase;
  dispatch: (e: GameEvent) => boolean;
  ai: AiSettings | null;
  autoRead: boolean;
}) {
  const final = state.board.final;
  const name = (id: string) => teamName(state, id);
  const color = (id: string) => state.config.teams.find((t) => t.id === id)?.color;

  if (phase.kind === 'finalWagers') return <FinalWagers state={state} phase={phase} dispatch={dispatch} />;

  if (phase.kind === 'finalClue') return <FinalClue state={state} dispatch={dispatch} autoRead={autoRead} />;

  // Reveal, lowest score first.
  const current = phase.order[phase.index];
  const allDone = phase.index >= phase.order.length;
  return (
    <div className="clue-view final">
      <div className="clue-card final-card">
        <div className="clue-header">
          <span className="clue-cat">{final.category}</span>
          <span className="clue-value">Final Round</span>
        </div>
        <div className="clue-body compact">
          <p className="clue-text small">{final.clue}</p>
          {allDone && (
            <div className="answer">
              <div className="answer-label">The answer</div>
              <div className="answer-text">{final.response}</div>
              {final.funFact && (
                <div className="fun-fact">
                  <IconGift size={16} /> {final.funFact}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="final-results">
        {phase.order.slice(0, phase.index).map((id) => {
          const ok = phase.results[id];
          const wager = phase.wagers[id];
          return (
            <div key={id} className={`final-result ${ok ? 'ok' : 'bad'}`} style={{ '--team': color(id) } as CSSProperties}>
              <b className="fr-name">{name(id)}</b>
              <span className="fr-mark" aria-label={ok ? 'got it' : 'missed it'}>
                {ok ? '✓' : '✗'}
              </span>
              <b className="fr-delta">{signedMoney(ok ? wager : -wager)}</b>
              <span className="fr-total">{money(state.scores[id])}</span>
            </div>
          );
        })}
      </div>
      <div className="clue-controls">
        {!allDone && <FinalTurn key={current} state={state} teamId={current} dispatch={dispatch} ai={ai} />}
        {allDone && (
          <button className="btn btn-gold btn-big" autoFocus onClick={() => dispatch({ type: 'FINISH_GAME' })}>
            And the winner is…
          </button>
        )}
      </div>
    </div>
  );
}

/** One team's reveal: judge what they wrote, then type in the wager from their paper. */
function FinalTurn({
  state,
  teamId,
  dispatch,
  ai,
}: {
  state: GameState;
  teamId: string;
  dispatch: (e: GameEvent) => boolean;
  ai: AiSettings | null;
}) {
  const [ruling, setRuling] = useState<boolean | null>(null);
  const final = state.board.final;
  const name = teamName(state, teamId);
  const color = state.config.teams.find((t) => t.id === teamId)?.color;
  const max = Math.max(0, state.scores[teamId]);

  if (ruling === null) {
    return (
      <JudgePanel
        teamName={name}
        teamColor={color}
        category={final.category}
        clue={final.clue}
        response={final.response}
        alternates={final.alternates}
        ai={ai}
        revealed={false}
        prompt={`What did ${name} write?`}
        title={
          <>
            <b>{name}</b>, show us your answer
          </>
        }
        onRule={(correct) => {
          if (correct) sfx.correct();
          else sfx.wrong();
          setRuling(correct);
        }}
      />
    );
  }

  return (
    <div className="judge final-wager-step" style={{ '--team': color } as CSSProperties}>
      <div className="judge-title">
        {ruling ? (
          <>
            ✓ <b>{name}</b> got it! What did they wager?
          </>
        ) : (
          <>
            ✗ <b>{name}</b> missed it. What did they wager?
          </>
        )}
      </div>
      <WagerInput
        min={0}
        max={max}
        buttonLabel={ruling ? 'Add it on' : 'Take it off'}
        onSubmit={(wager) => dispatch({ type: 'FINAL_RULE', teamId, correct: ruling, wager })}
      />
      <div className="judge-buttons">
        <button className="btn btn-quiet btn-small" onClick={() => setRuling(null)}>
          Change the ruling
        </button>
      </div>
    </div>
  );
}

function FinalWagers({
  state,
  phase,
  dispatch,
}: {
  state: GameState;
  phase: Extract<Phase, { kind: 'finalWagers' }>;
  dispatch: (e: GameEvent) => boolean;
}) {
  const sittingOut = state.config.teams.filter((t) => !phase.eligible.includes(t.id));
  useEffect(() => sfx.finalIntro(), []);
  return (
    <div className="clue-view final final-wagers">
      <StarTopper size={64} />
      <div className="kicker">The Final Round</div>
      <div className="felt-banner">{state.board.final.category}</div>
      <p className="lede">Write your wager on paper, and keep it secret.</p>
      <div className="row center wrap">
        {phase.eligible.map((id) => {
          const team = state.config.teams.find((t) => t.id === id);
          return (
            <div key={id} className="wager-slip" style={{ '--team': team?.color } as CSSProperties}>
              <b>{teamName(state, id)}</b>
              <span>
                <IconPencil size={14} /> $0 to {money(state.scores[id])}
              </span>
            </div>
          );
        })}
      </div>
      {sittingOut.length > 0 && (
        <p className="hint center">
          {sittingOut.map((t) => t.name).join(', ')} {sittingOut.length > 1 ? 'sit' : 'sits'} this one out (you need more than $0).
        </p>
      )}
      <div className="clue-controls">
        <button className="btn btn-gold btn-big" onClick={() => dispatch({ type: 'FINAL_SHOW_CLUE' })}>
          Reveal the Final clue
        </button>
      </div>
    </div>
  );
}

function FinalClue({ state, dispatch, autoRead }: { state: GameState; dispatch: (e: GameEvent) => boolean; autoRead: boolean }) {
  const final = state.board.final;
  const seconds = state.config.finalSeconds;
  const [timerStarted, setTimerStarted] = useState(false);
  const [timeUp, setTimeUp] = useState(false);
  useEffect(() => {
    if (autoRead) speak(final.clue);
    return () => stopSpeaking();
  }, [autoRead, final.clue]);
  useEffect(() => () => stopMusic(), []);
  return (
    <div className="clue-view final">
      <div className="clue-card final-card">
        <div className="clue-header">
          <span className="clue-cat">{final.category}</span>
          <span className="clue-value">Final Round</span>
        </div>
        <div className="clue-body">
          <p className="clue-text">{final.clue}</p>
        </div>
      </div>
      <div className="clue-controls">
        {seconds > 0 && timerStarted && (
          <Countdown
            seconds={seconds}
            resetKey="final"
            onExpire={() => {
              stopMusic();
              finalTimeUp();
              setTimeUp(true);
            }}
            onRunningChange={(running, elapsed) => (running ? startFinalMusic(seconds, elapsed / 1000) : stopMusic())}
          />
        )}
        <div className="host-dock">
          {seconds > 0 && !timerStarted && (
            <button className="btn btn-gold btn-big" onClick={() => setTimerStarted(true)}>
              Start the {seconds}-second clock
            </button>
          )}
          <button className="icon-btn icon-btn-lg" onClick={() => speak(final.clue)} title="Read it aloud" aria-label="Read it aloud">
            <IconSpeaker size={22} />
          </button>
          <button
            className={`btn ${timeUp || seconds === 0 ? 'btn-gold btn-big' : 'btn-quiet'}`}
            onClick={() => {
              stopMusic();
              dispatch({ type: 'FINAL_START_REVEAL' });
            }}
          >
            Pens down: reveal the answers
          </button>
        </div>
        {!timeUp && <p className="hint">Write your answer under your wager.</p>}
      </div>
    </div>
  );
}
