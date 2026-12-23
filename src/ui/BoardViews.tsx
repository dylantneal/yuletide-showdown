import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import type { Award } from '../awards';
import { isLastRound, leaders, teamName } from '../engine/engine';
import type { GameEvent, GameState } from '../engine/types';
import { money } from '../format';
import { sfx } from '../sound';
import { Hills, Rays, StarTopper } from './decor';
import { rememberTile, sparkleFrom } from './fx';

function listNames(names: string[]): string {
  if (names.length <= 2) return names.join(' & ');
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

const PAPERS = ['paper-red', 'paper-green', 'paper-candy', 'paper-plaid', 'paper-gold', 'paper-ice'];

export function BoardGrid({
  state,
  dispatch,
  fill,
  remotePick,
  onRemotePickDone,
}: {
  state: GameState;
  dispatch: (e: GameEvent) => boolean;
  fill: boolean;
  /** A present the picking team chose on a phone. */
  remotePick?: { clueId: string; nonce: number } | null;
  onRemotePickDone?: () => void;
}) {
  const round = state.board.rounds[state.roundIndex];
  const rows = Math.max(...round.categories.map((c) => c.clues.length));
  const opening = useRef(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const picker = state.config.teams.find((t) => t.id === state.controlTeamId);

  // Presents drop in one by one, in a random order, when a round begins.
  const delays = useMemo(() => {
    const count = round.categories.length * rows;
    const order = Array.from({ length: count }, (_, i) => i).sort(() => Math.random() - 0.5);
    const d: number[] = [];
    order.forEach((cell, k) => (d[cell] = 120 + k * (1500 / count)));
    return d;
  }, [round, rows]);

  useEffect(() => {
    if (!fill) return;
    const ids = delays.map((ms) => window.setTimeout(() => sfx.twinkle(), ms + 180));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [fill, delays]);

  function open(el: HTMLElement, clueId: string) {
    if (opening.current) return;
    opening.current = true;
    const rect = el.getBoundingClientRect();
    rememberTile(rect);
    sparkleFrom(rect);
    el.classList.add('opening');
    sfx.unwrap();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(
      () => {
        if (!dispatch({ type: 'SELECT_CLUE', clueId })) {
          el.classList.remove('opening');
          opening.current = false;
        }
      },
      reduce ? 0 : 280,
    );
  }

  // A phone picked a present: give everyone a beat to see which one, then unwrap it just like a click.
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    if (!remotePick) return;
    const t = window.setTimeout(() => {
      const el = gridRef.current?.querySelector<HTMLElement>(`[data-clue-id="${CSS.escape(remotePick.clueId)}"]`);
      onRemotePickDone?.();
      if (el) {
        el.classList.add('chosen');
        window.setTimeout(() => el.isConnected && openRef.current(el, remotePick.clueId), 420);
      }
    }, 380);
    return () => window.clearTimeout(t);
  }, [remotePick, onRemotePickDone]);

  return (
    <div className="board-wrap">
      <div className="board" ref={gridRef} style={{ gridTemplateColumns: `repeat(${round.categories.length}, minmax(0, 1fr))` }}>
        {round.categories.map((c, col) => (
          <div key={c.id} className={`board-cat ${fill ? 'fill' : ''}`} style={{ '--fill-delay': `${col * 70}ms` } as CSSProperties}>
            <span>{c.title}</span>
          </div>
        ))}
        {Array.from({ length: rows }, (_, r) =>
          round.categories.map((c, col) => {
            const q = c.clues[r];
            if (!q) return <div key={`${c.id}-${r}`} className="tile empty" />;
            const used = state.usedClueIds.includes(q.id);
            const paper = PAPERS[(col + state.roundIndex * 2) % PAPERS.length];
            if (used) return <div key={q.id} className="tile used" aria-label="Already opened" />;
            return (
              <button
                key={q.id}
                data-clue-id={q.id}
                className={`tile present ${paper} ${fill ? 'fill' : ''}`}
                style={
                  {
                    '--fill-delay': `${delays[r * round.categories.length + col]}ms`,
                    '--glint-delay': `${((r * 5 + col * 7) % 13) * 0.75}s`,
                  } as CSSProperties
                }
                onClick={(e) => open(e.currentTarget, q.id)}
                aria-label={`${c.title} for ${money(q.value)}`}
              >
                <span className="ribbon-v" />
                <span className="ribbon-h" />
                <span className="shine" />
                <span className="bow" />
                <span className="gift-tag">{money(q.value)}</span>
              </button>
            );
          }),
        )}
      </div>
      <p className="board-hint">
        <span className="picker-pill" style={{ '--team': picker?.color } as CSSProperties}>
          <span className="picker-star" aria-hidden="true">
            ★
          </span>
          <span>
            <b>{picker?.name ?? 'Someone'}</b>, pick a present!
          </span>
        </span>
      </p>
    </div>
  );
}

function Standings({ state }: { state: GameState }) {
  const sorted = [...state.config.teams].sort((a, b) => state.scores[b.id] - state.scores[a.id]);
  // Tied teams share a place (1, 1, 3), and everyone tied for the lead gets the gold frame.
  const place = (score: number) => 1 + sorted.filter((o) => state.scores[o.id] > score).length;
  return (
    <ol className="standings">
      {sorted.map((t, i) => (
        <li
          key={t.id}
          className={place(state.scores[t.id]) === 1 ? 'lead' : undefined}
          style={{ '--team': t.color, '--i': i } as CSSProperties}
        >
          <span className="standings-place">{place(state.scores[t.id])}</span>
          <span className="swatch" />
          <span className="standings-name">{t.name}</span>
          <span className={`standings-score ${state.scores[t.id] < 0 ? 'neg' : ''}`}>{money(state.scores[t.id])}</span>
        </li>
      ))}
    </ol>
  );
}

export function RoundEnd({ state, dispatch }: { state: GameState; dispatch: (e: GameEvent) => boolean }) {
  const last = isLastRound(state);
  // Preview who picks first next round (lowest score; first in seating order on ties).
  const lowest = [...state.config.teams].reduce((a, b) => (state.scores[b.id] < state.scores[a.id] ? b : a));
  const finalists = state.config.teams.filter((t) => state.scores[t.id] > 0);
  useEffect(() => sfx.category(), []);
  return (
    <div className="interstitial">
      <div className="kicker">That's a wrap on</div>
      <h1>Round {['One', 'Two', 'Three'][state.roundIndex] ?? state.roundIndex + 1}</h1>
      <Standings state={state} />
      {!last && (
        <p className="next-up">
          Everything's worth double next round.{' '}
          <b className="team-pill" style={{ '--team': lowest.color } as CSSProperties}>
            {lowest.name}
          </b>{' '}
          picks first.
        </p>
      )}
      {last && finalists.length > 0 && (
        <p className="next-up">
          {finalists.length === state.config.teams.length
            ? 'Everyone plays the Final!'
            : `${listNames(finalists.map((t) => t.name))} ${finalists.length > 1 ? 'play' : 'plays'} the Final.`}
        </p>
      )}
      {last && finalists.length === 0 && <p className="next-up">Nobody is above $0, so there's no Final this year.</p>}
      <button className="btn btn-gold btn-big" autoFocus onClick={() => dispatch({ type: 'NEXT_ROUND' })}>
        {last ? (finalists.length > 0 ? 'On to the Final' : 'See the results') : 'Start Round Two'} <kbd>Space</kbd>
      </button>
    </div>
  );
}

export function TieView({ state, teamIds, dispatch }: { state: GameState; teamIds: string[]; dispatch: (e: GameEvent) => boolean }) {
  const canTiebreak = !!state.board.tiebreaker && !state.tiebreakerUsed;
  useEffect(() => sfx.finalIntro(), []);
  return (
    <div className="interstitial">
      <div className="kicker">Well, would you look at that</div>
      <h1>It's a tie!</h1>
      <p>
        {listNames(teamIds.map((id) => teamName(state, id)))} are level on {money(state.scores[teamIds[0]])}.
      </p>
      <Standings state={state} />
      <div className="row center">
        {canTiebreak && (
          <button className="btn btn-gold btn-big" onClick={() => dispatch({ type: 'START_TIEBREAKER' })}>
            Play the tiebreaker
          </button>
        )}
        <button className="btn btn-big" onClick={() => dispatch({ type: 'DECLARE_WINNERS' })}>
          Share the crown
        </button>
      </div>
      {canTiebreak && <p className="hint">One clue. First tied team to get it right wins.</p>}
    </div>
  );
}

export function GameOver({
  state,
  winnerIds,
  awards = [],
  onNewGame,
}: {
  state: GameState;
  winnerIds: string[];
  awards?: Award[];
  onNewGame: () => void;
}) {
  const names = winnerIds.map((id) => teamName(state, id));
  const members = winnerIds.flatMap((id) => state.config.teams.find((t) => t.id === id)?.members ?? []);
  return (
    <div className="interstitial game-over">
      <Rays className="win-rays" />
      <Hills className="game-over-hills" />
      <div className="game-over-content">
        <StarTopper size={120} />
        <div className="kicker">The champions of Christmas {new Date().getFullYear()}</div>
        <h1>{names.length === 1 ? `${names[0]} wins!` : `${listNames(names)} share the crown!`}</h1>
        {members.length > 0 && <p className="members">Merry Christmas, {listNames(members)}!</p>}
        <Standings state={state} />
        {leaders(state).length > 1 && winnerIds.length === 1 && <p className="hint">Won it on the tiebreaker.</p>}
        {awards.length > 0 && (
          <ul className="awards" aria-label="Awards">
            {awards.map((a, i) => (
              <li key={a.id} className="award" style={{ '--i': i } as CSSProperties}>
                <span className="award-title">{a.title}</span>
                <span className="award-who">
                  {a.teamIds.map((id) => (
                    <b key={id} className="team-pill" style={{ '--team': state.config.teams.find((t) => t.id === id)?.color } as CSSProperties}>
                      {teamName(state, id)}
                    </b>
                  ))}
                </span>
                <span className="award-detail">{a.detail}</span>
              </li>
            ))}
          </ul>
        )}
        <button className="btn btn-gold btn-big" onClick={onNewGame}>
          Play again
        </button>
      </div>
    </div>
  );
}
