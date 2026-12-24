import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { AiSettings } from '../ai/openai';
import { computeAwards } from '../awards';
import { replay, teamName, tryApply } from '../engine/engine';
import type { GameEvent, GameState } from '../engine/types';
import { money } from '../format';
import { sfx, stopMusic, stopSpeaking } from '../sound';
import { PHONES_AVAILABLE } from '../phones/link';
import {
  EMPTY_INBOX,
  handlePhoneMessage,
  phoneView,
  settleRace,
  turnKey,
  type BoardScreen,
  type BuzzTime,
  type RaceResult,
  type TypedAnswer,
} from '../phones/protocol';
import type { HostRoom } from '../phones/useHostRoom';
import { downloadJson, type Prefs, type SavedGame } from '../storage';
import { BoardGrid, GameOver, RoundEnd, TieView } from './BoardViews';
import { ClueView } from './ClueView';
import { Modal, Toast } from './common';
import { Bokeh, Garland, IconBell, IconExpand, IconMenu, IconPhone, IconShrink, IconUndo, Lights, SnowCanvas, type LightMood } from './decor';
import { enterFullscreen, exitFullscreen, fullscreenSupported, isFullscreen, useFullscreen, useIdleCursor } from './fullscreen';
import { FinalView } from './FinalView';
import { animateTag, burstFromTeam, celebrate, floatDelta, goldGlitter, stopCelebrating } from './fx';
import { JoinCard, JoinedTeams, PhoneLobby, RoomStatus, phoneCounts } from './PhoneJoin';
import { RoundIntro } from './RoundIntro';

function isTyping(el: EventTarget | null): boolean {
  const t = el as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}

const NUMBER_WORDS = ['One', 'Two', 'Three'];

/**
 * After the first phone buzzes, wait this long for others before deciding.
 * Phones say how quickly they reacted, so a phone on a slower connection
 * still wins if its player was quicker.
 */
const BUZZ_WINDOW_MS = 250;

/** Keeps the TV from dimming or sleeping mid-game. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const get = async () => {
      try {
        if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
        const l = await navigator.wakeLock.request('screen');
        if (gone) void l.release().catch(() => {});
        else lock = l;
      } catch {
        /* not allowed here; no harm */
      }
    };
    void get();
    document.addEventListener('visibilitychange', get);
    return () => {
      gone = true;
      document.removeEventListener('visibilitychange', get);
      void lock?.release().catch(() => {});
    };
  }, []);
}

function roundLabel(state: GameState): string {
  const p = state.phase;
  if (p.kind === 'finalWagers' || p.kind === 'finalClue' || p.kind === 'finalReveal') return 'Final Round';
  if (p.kind === 'clue' && p.clue.source === 'tiebreaker') return 'Tiebreaker';
  if (p.kind === 'tie') return 'A tie!';
  if (p.kind === 'gameOver') return 'Merry Christmas';
  return `Round ${NUMBER_WORDS[state.roundIndex] ?? state.roundIndex + 1}`;
}

/** The action Space triggers in the current state, if any. */
function primaryEvent(state: GameState): GameEvent | null {
  const p = state.phase;
  if (p.kind === 'clue' && p.clue.stage === 'reading') return { type: 'OPEN_BUZZERS' };
  if (p.kind === 'clue' && p.clue.stage === 'done') return { type: 'CONTINUE' };
  if (p.kind === 'roundEnd') return { type: 'NEXT_ROUND' };
  return null;
}

function baseMood(state: GameState): LightMood {
  const p = state.phase;
  if (p.kind === 'gameOver') return 'party';
  if (p.kind === 'clue' && p.clue.isWager && p.clue.stage !== 'done') return 'gold';
  if (p.kind === 'clue' && p.clue.stage === 'buzzing') return 'chase';
  if (p.kind === 'finalClue') return 'chase';
  return 'idle';
}

function roundIsFresh(state: GameState): boolean {
  if (state.phase.kind !== 'board') return false;
  const round = state.board.rounds[state.roundIndex];
  return !round.categories.some((c) => c.clues.some((q) => state.usedClueIds.includes(q.id)));
}

export function Game({
  saved,
  onChange,
  onQuit,
  onNewGame,
  ai,
  prefs,
  onPrefs,
  room,
}: {
  saved: SavedGame;
  onChange: (g: SavedGame) => void;
  onQuit: () => void;
  onNewGame: () => void;
  ai: AiSettings | null;
  prefs: Prefs;
  onPrefs: (p: Prefs) => void;
  /** The phones' room, when phone play is on. */
  room: HostRoom | null;
}) {
  const { state } = useMemo(() => replay(saved.board, saved.config, saved.events), [saved]);
  const [toast, setToast] = useState<string | null>(null);
  const [menu, setMenu] = useState<null | 'menu' | 'scores' | 'phones'>(null);
  const [lobbyDone, setLobbyDone] = useState(false);
  const [flash, setFlash] = useState<LightMood | null>(null);
  const flashTimer = useRef<number | null>(null);
  const [introDone, setIntroDone] = useState<number[]>([]);
  const [fillRound, setFillRound] = useState<number | null>(null);
  // Phone play: the last buzz race, an answer typed on a phone, a present picked on a phone.
  const [race, setRace] = useState<RaceResult | null>(null);
  const [typed, setTyped] = useState<TypedAnswer | null>(null);
  const [pendingPick, setPendingPick] = useState<{ clueId: string; nonce: number } | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  useWakeLock();
  const full = useFullscreen();
  const cursorIdle = useIdleCursor(full);
  // The host's little buttons fade away while the mouse is still, so the TV shows just the game.
  const chromeIdle = useIdleCursor(true, 3200);
  const wasFull = useRef(full);

  // Esc always drops out of full screen, so say how to get back.
  useEffect(() => {
    if (wasFull.current && !full) setToast('Left full screen. Press F to go back.');
    wasFull.current = full;
  }, [full]);

  const flipFullscreen = useCallback(() => {
    if (isFullscreen()) {
      exitFullscreen();
      return;
    }
    void enterFullscreen().then((ok) => {
      if (!ok) setToast("The browser wouldn't go full screen. Try Ctrl+Cmd+F on a Mac or F11 on Windows.");
    });
  }, []);

  const flashLights = useCallback((mood: LightMood, ms: number) => {
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    setFlash(mood);
    flashTimer.current = window.setTimeout(() => setFlash(null), ms);
  }, []);

  /** Sounds, lights and confetti for something that just happened. */
  const react = useCallback(
    (event: GameEvent, before: GameState, after: GameState) => {
      const seat = (id: string) => Math.max(0, after.config.teams.findIndex((t) => t.id === id));
      switch (event.type) {
        case 'SELECT_CLUE':
          if (after.phase.kind === 'clue' && after.phase.clue.isWager) {
            sfx.golden();
            window.setTimeout(goldGlitter, 250);
          }
          break;
        case 'SET_WAGER':
        case 'FINAL_WAGER':
          sfx.lockIn();
          break;
        case 'FINAL_RULE':
          // The right/wrong sting already played when the host ruled; this is the wager coming off the paper.
          if (event.correct) {
            sfx.twinkle();
            flashLights('good', 1600);
            animateTag(event.teamId, 'bounce');
            burstFromTeam(event.teamId);
          } else {
            sfx.lockIn();
            flashLights('bad', 1300);
            animateTag(event.teamId, 'shake');
          }
          break;
        case 'BUZZ':
          sfx.buzz(seat(event.teamId));
          animateTag(event.teamId, 'swing');
          break;
        case 'RULE': {
          const teamId = before.phase.kind === 'clue' ? before.phase.clue.answeringTeamId : null;
          if (event.correct) {
            sfx.correct();
            flashLights('good', 1600);
            if (teamId) {
              animateTag(teamId, 'bounce');
              burstFromTeam(teamId);
            }
          } else {
            sfx.wrong();
            flashLights('bad', 1300);
            if (teamId) animateTag(teamId, 'shake');
          }
          break;
        }
        case 'TIME_UP':
          sfx.timeUp();
          break;
        case 'SHOW_ANSWER':
        case 'FINAL_SHOW_CLUE':
          sfx.reveal();
          break;
      }
      // Every score change floats up off its tag, so the room sees exactly what happened.
      for (const t of after.config.teams) {
        const delta = after.scores[t.id] - before.scores[t.id];
        if (delta !== 0) window.setTimeout(() => floatDelta(t.id, delta), 140);
      }
      if (after.phase.kind === 'gameOver' && before.phase.kind !== 'gameOver') {
        window.setTimeout(
          () => {
            sfx.fanfare();
            celebrate(9000);
          },
          event.type === 'RULE' ? 700 : 150,
        );
      }
    },
    [flashLights],
  );

  // The latest game, even in the moment between a change and the redraw it
  // causes, so two things arriving at once (two phones buzzing) can't both act
  // on the same moment.
  const live = useRef({ saved, state });
  if (live.current.saved !== saved) live.current = { saved, state };

  const commit = useCallback(
    (next: SavedGame, nextState: GameState) => {
      live.current = { saved: next, state: nextState };
      onChange(next);
    },
    [onChange],
  );

  const dispatch = useCallback(
    (event: GameEvent, quiet = false): boolean => {
      const { saved: s, state: before } = live.current;
      const result = tryApply(before, event);
      if (!result.ok) {
        if (!quiet) setToast(result.error);
        return false;
      }
      commit({ ...s, events: [...s.events, event] }, result.state);
      react(event, before, result.state);
      return true;
    },
    [commit, react],
  );

  // ---- buzz races: the first phone opens a short window, then the quickest reaction wins ----
  const raceRef = useRef<{ turn: string; entries: BuzzTime[]; timer: number; timeUp: boolean } | null>(null);
  const cancelRace = useCallback(() => {
    if (raceRef.current) window.clearTimeout(raceRef.current.timer);
    raceRef.current = null;
  }, []);
  const settle = useCallback(() => {
    const r = raceRef.current;
    raceRef.current = null;
    if (!r || r.entries.length === 0) return;
    const result = settleRace(r.turn, r.entries);
    const first = result.times[0];
    const ok = dispatch(first.ms === null ? { type: 'BUZZ', teamId: first.teamId } : { type: 'BUZZ', teamId: first.teamId, ms: first.ms }, true);
    if (ok) setRace(result);
    // The clock ran out while the race was being settled, and the buzz didn't take after all.
    else if (r.timeUp) dispatch({ type: 'TIME_UP' }, true);
  }, [dispatch]);
  const joinRace = useCallback(
    (teamId: string, turn: string, ms: number | null) => {
      let r = raceRef.current;
      if (r && r.turn !== turn) {
        cancelRace();
        r = null;
      }
      if (!r) {
        r = { turn, entries: [], timer: window.setTimeout(settle, BUZZ_WINDOW_MS), timeUp: false };
        raceRef.current = r;
      }
      if (!r.entries.some((e) => e.teamId === teamId)) r.entries.push({ teamId, ms });
    },
    [cancelRace, settle],
  );
  useEffect(() => cancelRace, [cancelRace]);

  /** What the host's own clicks and keys do (phones go through the race above). */
  const hostDispatch = useCallback(
    (event: GameEvent, quiet = false): boolean => {
      if (event.type === 'BUZZ') {
        // The host saw who slapped the table first: that settles it, whatever the phones say.
        cancelRace();
        setRace(null);
      }
      if (event.type === 'TIME_UP' && raceRef.current) {
        // Someone buzzed just before the clock ran out; let the race finish.
        raceRef.current.timeUp = true;
        return false;
      }
      return dispatch(event, quiet);
    },
    [dispatch, cancelRace],
  );

  const undo = useCallback(() => {
    const s = live.current.saved;
    if (s.events.length === 0) return;
    cancelRace();
    stopSpeaking();
    sfx.undo();
    const next = { ...s, events: s.events.slice(0, -1) };
    commit(next, replay(next.board, next.config, next.events).state);
    setToast('Undone');
  }, [commit, cancelRace]);

  const fresh = roundIsFresh(state);
  const showIntro = fresh && !introDone.includes(state.roundIndex);
  // Before the very first clue, a moment for everyone to join on their phones.
  const showLobby = !!room && !lobbyDone && saved.events.length === 0;
  const screen: BoardScreen = state.phase.kind === 'board' ? (showLobby ? 'lobby' : showIntro ? 'intro' : null) : null;
  const gameOver = state.phase.kind === 'gameOver';
  const awards = useMemo(() => (gameOver ? computeAwards(saved.board, saved.config, saved.events) : []), [gameOver, saved]);

  // A present picked on a phone: back to the board if need be, then unwrap it there.
  const pickRef = useRef<{ clueId: string; nonce: number } | null>(null);
  const remotePick = useCallback(
    (clueId: string, afterClue: boolean) => {
      if (pickRef.current) return;
      if (afterClue && !dispatch({ type: 'CONTINUE' }, true)) return;
      const pick = { clueId, nonce: Date.now() };
      pickRef.current = pick;
      setPendingPick(pick);
    },
    [dispatch],
  );
  const pickDone = useCallback(() => {
    pickRef.current = null;
    setPendingPick(null);
  }, []);
  useEffect(() => {
    if (state.phase.kind !== 'board' && pickRef.current) pickDone();
  }, [state.phase.kind, pickDone]);

  // Phones: tell them what's happening, and take their buzzes, picks, wagers and answers.
  const publish = room?.publish;
  const listen = room?.listen;
  useEffect(() => {
    publish?.(phoneView(state, saved.inbox, { screen, race, typed, awards }));
  }, [publish, state, saved.inbox, screen, race, typed, awards]);
  const phoneCtx = useRef({ screen, typed });
  phoneCtx.current = { screen, typed };
  useEffect(
    () =>
      listen?.((msg) => {
        const { saved: s, state: now } = live.current;
        const action = handlePhoneMessage(now, s.inbox ?? EMPTY_INBOX, msg, phoneCtx.current);
        switch (action.kind) {
          case 'event':
            dispatch(action.event, true);
            break;
          case 'inbox':
            commit({ ...s, inbox: action.inbox }, now);
            break;
          case 'buzz':
            joinRace(action.teamId, action.turn, action.ms);
            break;
          case 'pick':
            remotePick(action.clueId, action.afterClue);
            break;
          case 'typed':
            // First answer in wins; remember it at once so a second one can't sneak in before the redraw.
            phoneCtx.current = { ...phoneCtx.current, typed: action.answer };
            setTyped(action.answer);
            break;
        }
      }),
    [listen, commit, dispatch, joinRace, remotePick],
  );

  // Leaving the end screen (undo, new game) stops the party.
  useEffect(() => {
    if (state.phase.kind !== 'gameOver') stopCelebrating();
  }, [state.phase.kind]);
  useEffect(
    () => () => {
      stopCelebrating();
      stopMusic();
      if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    },
    [],
  );

  // the presents drop in once per round; undoing back to an untouched board doesn't replay it
  useEffect(() => {
    if (!fresh) setFillRound(null);
  }, [fresh]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (isTyping(e.target)) return;
        e.preventDefault();
        undo();
        return;
      }
      if (menu || isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        flipFullscreen();
        return;
      }
      const p = state.phase;
      if (e.key === ' ') {
        // A focused button handles Space itself.
        if ((e.target as HTMLElement)?.tagName === 'BUTTON') return;
        const ev = primaryEvent(state);
        if (ev) {
          e.preventDefault();
          dispatch(ev);
        }
        return;
      }
      if (/^[1-9]$/.test(e.key) && p.kind === 'clue' && p.clue.stage === 'buzzing') {
        const team = state.config.teams[Number(e.key) - 1];
        if (team && p.clue.eligible.includes(team.id) && !p.clue.lockedOut.includes(team.id)) {
          e.preventDefault();
          hostDispatch({ type: 'BUZZ', teamId: team.id });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, dispatch, hostDispatch, undo, menu, flipFullscreen]);

  const p = state.phase;
  return (
    <div className={`game phase-${p.kind} ${cursorIdle ? 'hide-cursor' : ''} ${chromeIdle && !menu ? 'chrome-idle' : ''}`}>
      <Bokeh />
      <SnowCanvas density={p.kind === 'gameOver' ? 2.6 : 0.7} />
      <header className="topbar">
        <div className="brand">Yuletide Showdown</div>
        <div className="round-label">{roundLabel(state)}</div>
        <div className="top-actions">
          {room && (
            <button
              className={`icon-btn phone-btn ${room.status}`}
              onClick={() => setMenu('phones')}
              title={`Join on a phone (room ${room.code})`}
              aria-label="Join on a phone"
            >
              <IconPhone />
            </button>
          )}
          <button
            className="icon-btn"
            onClick={flipFullscreen}
            title={full ? 'Leave full screen (F)' : 'Full screen (F)'}
            aria-label={full ? 'Leave full screen' : 'Full screen'}
          >
            {full ? <IconShrink /> : <IconExpand />}
          </button>
          <button
            className="icon-btn"
            onClick={() => onPrefs({ ...prefs, sound: !prefs.sound })}
            title={prefs.sound ? 'Mute sounds' : 'Turn sounds on'}
            aria-label={prefs.sound ? 'Mute sounds' : 'Turn sounds on'}
          >
            <IconBell off={!prefs.sound} />
          </button>
          <button className="icon-btn" onClick={undo} disabled={saved.events.length === 0} title="Undo (⌘Z / Ctrl+Z)" aria-label="Undo">
            <IconUndo />
          </button>
          <button className="icon-btn" onClick={() => setMenu('menu')} title="Menu" aria-label="Menu">
            <IconMenu />
          </button>
        </div>
        <Lights mood={flash ?? baseMood(state)} />
      </header>

      <main className="stage">
        {p.kind === 'board' && showLobby && room && (
          <PhoneLobby room={room} teams={state.config.teams} onDone={() => setLobbyDone(true)} />
        )}
        {p.kind === 'board' && !showLobby && showIntro && (
          <RoundIntro
            key={state.roundIndex}
            state={state}
            showFullscreenTip={!full && fullscreenSupported()}
            onDone={() => {
              setIntroDone((d) => [...d, state.roundIndex]);
              setFillRound(state.roundIndex);
            }}
          />
        )}
        {p.kind === 'board' && !showLobby && !showIntro && (
          <BoardGrid
            state={state}
            dispatch={dispatch}
            fill={fresh && fillRound === state.roundIndex}
            remotePick={pendingPick}
            onRemotePickDone={pickDone}
          />
        )}
        {p.kind === 'clue' && (
          <ClueView
            key={p.clue.clueId ?? 'tiebreaker'}
            state={state}
            clue={p.clue}
            dispatch={hostDispatch}
            ai={ai}
            autoRead={prefs.autoRead}
            race={race && race.turn === turnKey(p.clue) ? race.times : null}
            typed={typed && typed.turn === turnKey(p.clue) ? typed : null}
          />
        )}
        {p.kind === 'roundEnd' && <RoundEnd state={state} dispatch={dispatch} />}
        {(p.kind === 'finalWagers' || p.kind === 'finalClue' || p.kind === 'finalReveal') && (
          <FinalView
            state={state}
            phase={p}
            dispatch={dispatch}
            ai={ai}
            autoRead={prefs.autoRead}
            inbox={saved.inbox ?? EMPTY_INBOX}
            phones={!!room}
            phonesByTeam={room ? phoneCounts(room) : {}}
          />
        )}
        {p.kind === 'tie' && <TieView state={state} teamIds={p.teamIds} dispatch={dispatch} />}
        {p.kind === 'gameOver' && <GameOver state={state} winnerIds={p.winnerIds} awards={awards} onNewGame={onNewGame} />}
      </main>

      <Scoreboard state={state} dispatch={hostDispatch} phones={room ? phoneCounts(room) : null} />

      <Toast message={toast} onDone={clearToast} />

      {menu === 'menu' && (
        <Modal title="Menu" onClose={() => setMenu(null)}>
          <div className="stack">
            <button className="btn" onClick={() => setMenu('scores')}>
              Fix a score, or change who picks next
            </button>
            {p.kind === 'board' && (
              <button
                className="btn"
                onClick={() => {
                  if (confirm('End this round now? Any presents left on the board are skipped.')) {
                    dispatch({ type: 'END_ROUND' });
                    setMenu(null);
                  }
                }}
              >
                End this round early
              </button>
            )}
            <div className="menu-row">
              <label className="check">
                <input type="checkbox" checked={prefs.sound} onChange={(e) => onPrefs({ ...prefs, sound: e.target.checked })} /> Sounds
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={prefs.volume}
                disabled={!prefs.sound}
                aria-label="Volume"
                onChange={(e) => onPrefs({ ...prefs, volume: Number(e.target.value) })}
                onPointerUp={() => sfx.correct()}
              />
            </div>
            <label className="check">
              <input type="checkbox" checked={prefs.autoRead} onChange={(e) => onPrefs({ ...prefs, autoRead: e.target.checked })} /> Read
              every clue aloud with the computer's voice
            </label>
            {PHONES_AVAILABLE && (
              <label className="check">
                <input type="checkbox" checked={prefs.phones} onChange={(e) => onPrefs({ ...prefs, phones: e.target.checked })} /> Players
                can buzz in from their phones
              </label>
            )}
            <button className="btn" onClick={() => downloadJson(`yuletide-board-${saved.board.createdAt.slice(0, 10)}.json`, saved.board)}>
              Download a backup of this board
            </button>
            <button className="btn btn-quiet" onClick={onQuit}>
              Back to setup (the game stays saved)
            </button>
          </div>
          <ul className="hint shortcuts">
            <li>
              <kbd>Space</kbd> next step
            </li>
            <li>
              <kbd>1</kbd>–<kbd>9</kbd> team buzzes in
            </li>
            <li>
              <kbd>R</kbd> read the clue aloud
            </li>
            <li>
              <kbd>F</kbd> full screen
            </li>
            <li>
              <kbd>⌘Z</kbd> undo
            </li>
          </ul>
        </Modal>
      )}

      {menu === 'scores' && <ScoreFixer state={state} dispatch={dispatch} onClose={() => setMenu(null)} />}

      {menu === 'phones' && room && (
        <Modal title="Join on a phone" onClose={() => setMenu(null)}>
          <JoinCard room={room} />
          <JoinedTeams room={room} teams={state.config.teams} />
          <RoomStatus room={room} />
        </Modal>
      )}
    </div>
  );
}

const TILTS = [-2.2, 1.6, -1.1, 2.3, -1.8, 1.1, -1.5, 2];

function Scoreboard({
  state,
  dispatch,
  phones,
}: {
  state: GameState;
  dispatch: (e: GameEvent) => boolean;
  /** Phones joined, per team. */
  phones: Record<string, number> | null;
}) {
  const clue = state.phase.kind === 'clue' ? state.phase.clue : null;
  const buzzing = clue?.stage === 'buzzing';
  const showControl = state.phase.kind === 'board' || (clue?.source === 'board' && clue.stage !== 'done');
  const finalists = state.phase.kind === 'finalWagers' ? state.phase.eligible : null;
  return (
    <footer className="scoreboard">
      <Garland />
      <div className="tags" style={{ gridTemplateColumns: `repeat(${state.config.teams.length}, minmax(0, 1fr))` }}>
        {state.config.teams.map((t, i) => {
          const out =
            (!!clue && (!clue.eligible.includes(t.id) || clue.lockedOut.includes(t.id))) || (!!finalists && !finalists.includes(t.id));
          const canBuzz = buzzing && !out;
          const answering = clue?.answeringTeamId === t.id && clue.stage === 'answering';
          const picking = showControl && state.controlTeamId === t.id;
          return (
            <div
              key={t.id}
              data-team-tag={t.id}
              className={`tag-wrap ${out ? 'out' : ''} ${answering ? 'answering' : ''} ${canBuzz ? 'can-buzz' : ''} ${picking ? 'picking' : ''}`}
              style={{ '--team': t.color, '--tilt': `${TILTS[i % TILTS.length]}deg` } as CSSProperties}
            >
              <span className="tag-string" />
              <div
                className="tag"
                onClick={canBuzz ? () => dispatch({ type: 'BUZZ', teamId: t.id }) : undefined}
                role={canBuzz ? 'button' : undefined}
                title={canBuzz ? `${t.name} buzzed in (or press ${i + 1})` : undefined}
              >
                <span className="tag-hole" />
                {picking && (
                  <span className="tag-star" title="Picks the next present">
                    ★
                  </span>
                )}
                <div className="tag-name">{t.name}</div>
                <div className="tag-members">{t.members.length > 0 ? t.members.join(' & ') : ' '}</div>
                <AnimatedMoney className="tag-score" value={state.scores[t.id]} />
                {canBuzz && <kbd className="tag-key">{i + 1}</kbd>}
                {answering && <span className="tag-badge">answering</span>}
                {!!phones?.[t.id] && (
                  <span className="tag-phones" title={`${phones[t.id]} phone${phones[t.id] > 1 ? 's' : ''} joined`}>
                    <IconPhone size={13} />
                    {phones[t.id] > 1 && phones[t.id]}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </footer>
  );
}

function AnimatedMoney({ value, className }: { value: number; className: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(value);
      from.current = value;
      return;
    }
    const t0 = performance.now();
    const dur = 750;
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(start + (value - start) * eased));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
      setShown(value);
    };
  }, [value]);
  return <div className={`${className} ${value < 0 ? 'neg' : ''}`}>{money(shown)}</div>;
}

function ScoreFixer({ state, dispatch, onClose }: { state: GameState; dispatch: (e: GameEvent) => boolean; onClose: () => void }) {
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const canSetControl = state.phase.kind === 'board' || state.phase.kind === 'roundEnd';
  const apply = (teamId: string, sign: 1 | -1) => {
    const n = Number((amounts[teamId] ?? '').replace(/[$,\s]/g, ''));
    if (!Number.isInteger(n) || n <= 0) return;
    if (dispatch({ type: 'ADJUST_SCORE', teamId, delta: sign * n })) setAmounts({ ...amounts, [teamId]: '' });
  };
  return (
    <Modal title="Fix a score" onClose={onClose} wide>
      <p className="hint">For mistakes and family rulings. Undo takes back any change.</p>
      <table className="fix-table">
        <tbody>
          {state.config.teams.map((t) => (
            <tr key={t.id}>
              <td>
                <span className="swatch" style={{ background: t.color }} /> {t.name}
              </td>
              <td className={`fix-score ${state.scores[t.id] < 0 ? 'neg' : ''}`}>{money(state.scores[t.id])}</td>
              <td>
                <input
                  inputMode="numeric"
                  placeholder="amount"
                  value={amounts[t.id] ?? ''}
                  onChange={(e) => setAmounts({ ...amounts, [t.id]: e.target.value })}
                />
              </td>
              <td className="nowrap">
                <button className="btn btn-small" onClick={() => apply(t.id, 1)}>
                  + Add
                </button>{' '}
                <button className="btn btn-small" onClick={() => apply(t.id, -1)}>
                  − Take away
                </button>
              </td>
              <td>
                {canSetControl && (
                  <label className="check">
                    <input
                      type="radio"
                      name="control"
                      checked={state.controlTeamId === t.id}
                      onChange={() => dispatch({ type: 'SET_CONTROL', teamId: t.id })}
                    />{' '}
                    picks next
                  </label>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!canSetControl && <p className="hint">You can change who picks next once this clue is finished.</p>}
      <p className="hint">Picking next: {teamName(state, state.controlTeamId)}</p>
    </Modal>
  );
}
