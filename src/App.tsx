import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AiSettings } from './ai/openai';
import { replay } from './engine/engine';
import { PHONES_AVAILABLE } from './phones/link';
import type { Team } from './engine/types';
import { lobbyView } from './phones/protocol';
import { useHostRoom } from './phones/useHostRoom';
import { setSoundEnabled, setVolume } from './sound';
import { storage, type Prefs, type SavedGame } from './storage';
import { Bokeh, Hills, Lights, SnowCanvas } from './ui/decor';
import { enterFullscreen } from './ui/fullscreen';
import { Game } from './ui/Game';
import { Setup } from './ui/Setup';

function isFinished(game: SavedGame): boolean {
  return replay(game.board, game.config, game.events).state.phase.kind === 'gameOver';
}

/** "Round Two", "Final Round"… for the resume banner. */
function whereWeAre(game: SavedGame): string {
  const { state } = replay(game.board, game.config, game.events);
  const kind = state.phase.kind;
  if (kind === 'finalWagers' || kind === 'finalClue' || kind === 'finalReveal') return 'Final Round';
  if (kind === 'tie' || (kind === 'clue' && state.phase.clue.source === 'tiebreaker')) return 'Tiebreaker';
  return `Round ${['One', 'Two', 'Three'][state.roundIndex] ?? state.roundIndex + 1}`;
}

export function App() {
  const [ai, setAi] = useState<AiSettings>({ apiKey: storage.apiKey(), model: storage.model() });
  const [prefs, setPrefs] = useState<Prefs>(storage.prefs());
  const [game, setGame] = useState<SavedGame | null>(() => storage.game());
  // After a refresh mid-game, go straight back to the game.
  const [screen, setScreen] = useState<'setup' | 'game'>(() => (game && !isFinished(game) ? 'game' : 'setup'));
  // Phones join this TV's room; it stays open from setup through the game.
  const [roomCode] = useState(storage.roomCode);
  const room = useHostRoom(PHONES_AVAILABLE && prefs.phones, roomCode);
  const inGame = screen === 'game' && !!game;
  // On the setup screen, phones can already pick from the teams being typed in.
  const [setupTeams, setSetupTeams] = useState<Team[]>(() => storage.setup()?.teams ?? []);
  const onTeams = useCallback((teams: Team[]) => setSetupTeams(teams), []);
  const publish = room?.publish;
  useEffect(() => {
    if (publish && !inGame) publish(lobbyView(setupTeams));
  }, [publish, inGame, setupTeams]);

  useEffect(() => setSoundEnabled(prefs.sound), [prefs.sound]);
  useEffect(() => setVolume(prefs.volume), [prefs.volume]);

  function updateGame(g: SavedGame | null) {
    setGame(g);
    storage.setGame(g);
  }

  function updateAi(s: AiSettings) {
    setAi(s);
    storage.setApiKey(s.apiKey);
    storage.setModel(s.model);
  }

  function updatePrefs(p: Prefs) {
    setPrefs(p);
    storage.setPrefs(p);
  }

  const inProgress = !!game && !isFinished(game);
  const progress = useMemo(() => (game && inProgress ? whereWeAre(game) : ''), [game, inProgress]);

  // Called straight from the click, which browsers require before they'll go full screen.
  function openGame() {
    if (prefs.fullscreen) void enterFullscreen();
    setScreen('game');
  }

  if (screen === 'game' && game) {
    return (
      <Game
        saved={game}
        onChange={updateGame}
        onQuit={() => setScreen('setup')}
        onNewGame={() => {
          updateGame(null);
          setScreen('setup');
        }}
        ai={ai.apiKey && ai.model ? ai : null}
        prefs={prefs}
        onPrefs={updatePrefs}
        room={room}
      />
    );
  }

  return (
    <div className="setup-screen">
      <Bokeh count={16} seed={9} />
      <SnowCanvas density={0.8} />
      <Lights className="page-lights" />
      <header className="hero">
        <h1>Yuletide Showdown</h1>
        <p>Where even the host doesn't know the answers.</p>
        <Hills className="hero-hills" />
      </header>
      {inProgress && (
        <div className="resume-banner paper">
          <span className="resume-text">
            <b>Game in progress</b>
            <span className="resume-where">{progress}</span>
          </span>
          <button className="btn btn-gold" onClick={openGame}>
            Resume
          </button>
          <button
            className="btn btn-quiet"
            onClick={() => {
              if (confirm('Throw away the game in progress? This cannot be undone.')) updateGame(null);
            }}
          >
            Throw it away
          </button>
        </div>
      )}
      <Setup
        ai={ai}
        onAi={updateAi}
        prefs={prefs}
        onPrefs={updatePrefs}
        hasGameInProgress={inProgress}
        room={room}
        onTeams={onTeams}
        onStart={(board, config) => {
          updateGame({ board, config, events: [] });
          openGame();
        }}
      />
    </div>
  );
}
