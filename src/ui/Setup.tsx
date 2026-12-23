import { useEffect, useRef, useState } from 'react';
import type { AiSettings } from '../ai/openai';
import { DEFAULT_GEN_OPTIONS, type GenOptions } from '../ai/prompts';
import { newId } from '../engine/board';
import type { Board, GameConfig, Team } from '../engine/types';
import { DEFAULT_TEAM_NAMES, TEAM_COLORS } from '../format';
import { PHONES_AVAILABLE } from '../phones/link';
import type { HostRoom } from '../phones/useHostRoom';
import { PRACTICE_BOARD } from '../practiceBoard';
import { downloadJson, readBoardFile, storage, type Prefs } from '../storage';
import { AiConnection, BoardMaker } from './BoardMaker';
import { IconCheck, IconPhone, IconX } from './decor';
import { JoinStrip, phoneCounts } from './PhoneJoin';

type Source = 'ai' | 'file' | 'practice';

function defaultTeams(): Team[] {
  return [0, 1].map((i) => ({ id: newId('team_'), name: DEFAULT_TEAM_NAMES[i], members: [], color: TEAM_COLORS[i] }));
}

function describeBoard(b: Board): string {
  const rounds = b.rounds.length === 2 ? '2 rounds' : '1 round';
  const made = new Date(b.createdAt);
  const when = isNaN(made.getTime()) || b.id === PRACTICE_BOARD.id
    ? ''
    : ` · made ${made.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} at ${made.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
  return `${rounds} + Final${b.tiebreaker ? ' + tiebreaker' : ''}${when}`;
}

export function Setup({
  ai,
  onAi,
  prefs,
  onPrefs,
  hasGameInProgress,
  onStart,
  room = null,
  onTeams,
}: {
  ai: AiSettings;
  onAi: (s: AiSettings) => void;
  prefs: Prefs;
  onPrefs: (p: Prefs) => void;
  hasGameInProgress: boolean;
  onStart: (board: Board, config: GameConfig) => void;
  /** The phones' room, so players can join and pick a team before the game starts. */
  room?: HostRoom | null;
  onTeams?: (teams: Team[]) => void;
}) {
  const saved = storage.setup();
  const [teams, setTeams] = useState<Team[]>(saved?.teams?.length ? saved.teams : defaultTeams());
  const [buzzSeconds, setBuzzSeconds] = useState(saved?.buzzSeconds ?? 8);
  const [finalSeconds, setFinalSeconds] = useState(saved?.finalSeconds ?? 30);
  const [gen, setGen] = useState<GenOptions>(saved?.gen ?? DEFAULT_GEN_OPTIONS);
  const [firstPick, setFirstPick] = useState<string>('random');
  const [board, setBoard] = useState<Board | null>(() => storage.board());
  const [source, setSource] = useState<Source>(board ? 'file' : 'ai');
  const [fileError, setFileError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  // Phones that have joined see the teams as they're typed in.
  useEffect(() => onTeams?.(teams), [teams, onTeams]);
  const phones = phoneCounts(room);

  function persist(patch: Partial<{ teams: Team[]; buzzSeconds: number; finalSeconds: number; gen: GenOptions }>) {
    storage.setSetup({ teams, buzzSeconds, finalSeconds, gen, ...patch });
  }

  function updateTeams(next: Team[]) {
    setTeams(next);
    persist({ teams: next });
  }

  function chooseBoard(b: Board | null) {
    setBoard(b);
    storage.setBoard(b);
  }

  const namedTeams = teams.filter((t) => t.name.trim());
  const problems = [
    !board && 'Make or load a board first.',
    namedTeams.length === 0 && 'Add at least one team.',
    new Set(namedTeams.map((t) => t.name.trim().toLowerCase())).size !== namedTeams.length && 'Two teams have the same name.',
  ].filter(Boolean) as string[];
  const firstPickName = namedTeams.find((t) => t.id === firstPick)?.name;
  const rulesSummary = [
    buzzSeconds > 0 ? `${buzzSeconds}s to buzz` : 'no buzz timer',
    finalSeconds > 0 ? `${finalSeconds}s Final` : 'untimed Final',
    firstPickName ? `${firstPickName} first` : 'random first pick',
    prefs.sound ? 'sound on' : 'sound off',
  ].join(' · ');

  function start() {
    if (!board || problems.length > 0) return;
    if (hasGameInProgress && !confirm('Start a new game? The game in progress will be discarded.')) return;
    const cleanTeams = namedTeams.map((t) => ({ ...t, name: t.name.trim(), members: t.members.map((m) => m.trim()).filter(Boolean) }));
    const first =
      firstPick !== 'random' && cleanTeams.some((t) => t.id === firstPick)
        ? firstPick
        : cleanTeams[Math.floor(Math.random() * cleanTeams.length)].id;
    onStart(board, { teams: cleanTeams, buzzSeconds, finalSeconds, firstTeamId: first });
  }

  return (
    <div className="setup">
      <section className="card paper">
        <h2>
          <span className="step">1</span> Who's playing?
        </h2>
        <div className="team-list">
          {teams.map((t, i) => (
            <div className="team-row" key={t.id}>
              <kbd className="team-key" title={`Buzzes in with the ${i + 1} key`}>
                {i + 1}
              </kbd>
              <select
                className="color-select"
                value={t.color}
                style={{ background: t.color }}
                onChange={(e) => updateTeams(teams.map((x) => (x.id === t.id ? { ...x, color: e.target.value } : x)))}
                aria-label="Team color"
              >
                {TEAM_COLORS.map((c) => (
                  <option key={c} value={c} style={{ background: c }}>
                    ●
                  </option>
                ))}
              </select>
              <span className="team-name-wrap">
                <input
                  className="team-name"
                  value={t.name}
                  placeholder="Team name"
                  onChange={(e) => updateTeams(teams.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)))}
                />
                {!!phones[t.id] && (
                  <span className="team-phones" title={`${phones[t.id]} phone${phones[t.id] > 1 ? 's' : ''} joined`}>
                    <IconPhone size={13} />
                    {phones[t.id]}
                  </span>
                )}
              </span>
              <input
                className="team-members"
                value={t.members.join(', ')}
                placeholder="Who's on it? (optional)"
                onChange={(e) =>
                  updateTeams(teams.map((x) => (x.id === t.id ? { ...x, members: e.target.value.split(',') } : x)))
                }
              />
              <button className="icon-btn" aria-label="Remove team" title="Remove team" onClick={() => updateTeams(teams.filter((x) => x.id !== t.id))}>
                <IconX />
              </button>
            </div>
          ))}
        </div>
        {teams.length < 8 && (
          <button
            className="btn btn-quiet add-team"
            onClick={() =>
              updateTeams([
                ...teams,
                {
                  id: newId('team_'),
                  name: DEFAULT_TEAM_NAMES.find((n) => !teams.some((t) => t.name === n)) ?? `Team ${teams.length + 1}`,
                  members: [],
                  color: TEAM_COLORS.find((c) => !teams.some((t) => t.color === c)) ?? TEAM_COLORS[0],
                },
              ])
            }
          >
            + Add a team
          </button>
        )}
        {room && <JoinStrip room={room} />}
      </section>

      <section className="card paper">
        <h2>
          <span className="step">2</span> The questions
        </h2>
        <div className="tabs">
          <button className={source === 'ai' ? 'active' : ''} onClick={() => setSource('ai')}>
            New board
          </button>
          <button className={source === 'file' ? 'active' : ''} onClick={() => setSource('file')}>
            Saved board
          </button>
          <button className={source === 'practice' ? 'active' : ''} onClick={() => setSource('practice')}>
            Practice
          </button>
        </div>

        {board && (
          <div className="board-ready">
            <span className="board-ready-text">
              <span className="ready-check">
                <IconCheck size={16} />
              </span>
              <b>{board.id === PRACTICE_BOARD.id ? 'Practice board ready' : 'Board wrapped and ready'}</b>
              <span className="board-ready-desc">{describeBoard(board)}</span>
            </span>
            <span className="row">
              <button className="btn btn-small" onClick={() => downloadJson(`yuletide-board-${board.createdAt.slice(0, 10)}.json`, board)}>
                Back it up
              </button>
              <button className="btn btn-small btn-quiet" onClick={() => chooseBoard(null)}>
                Clear
              </button>
            </span>
          </div>
        )}

        {source === 'ai' && (
          <>
            <AiConnection settings={ai} onChange={onAi} />
            <BoardMaker
              settings={ai}
              options={gen}
              onOptions={(o) => {
                setGen(o);
                persist({ gen: o });
              }}
              onBoard={(b) => {
                chooseBoard(b);
              }}
            />
            {ai.apiKey && <p className="hint">Leave the key connected: the AI also judges answers during the game.</p>}
          </>
        )}

        {source === 'file' && (
          <div>
            <p className="hint">Open a board you backed up earlier. No peeking inside: the answers are in there!</p>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setFileError('');
                try {
                  chooseBoard(await readBoardFile(file));
                } catch (err) {
                  setFileError(err instanceof Error ? err.message : String(err));
                }
              }}
            />
            <button className="btn" onClick={() => fileInput.current?.click()}>
              Choose board file…
            </button>
            {fileError && <p className="error">{fileError}</p>}
          </div>
        )}

        {source === 'practice' && (
          <div>
            <p className="hint">A short built-in board for a rehearsal. No API key needed.</p>
            <button className="btn" onClick={() => chooseBoard(structuredClone(PRACTICE_BOARD))}>
              Use the practice board
            </button>
          </div>
        )}
      </section>

      <details className="card paper rules">
        <summary>
          <h2>
            <span className="step">3</span> House rules
          </h2>
          <span className="rules-summary">{rulesSummary}</span>
          <span className="rules-chevron" aria-hidden="true" />
        </summary>
        <div className="grid-2">
          <label className="field">
            <span>Time to buzz in</span>
            <select
              value={buzzSeconds}
              onChange={(e) => {
                setBuzzSeconds(Number(e.target.value));
                persist({ buzzSeconds: Number(e.target.value) });
              }}
            >
              <option value={5}>5 seconds (like the show)</option>
              <option value={8}>8 seconds</option>
              <option value={10}>10 seconds</option>
              <option value={15}>15 seconds</option>
              <option value={0}>No timer</option>
            </select>
          </label>
          <label className="field">
            <span>Time to write the Final answer</span>
            <select
              value={finalSeconds}
              onChange={(e) => {
                setFinalSeconds(Number(e.target.value));
                persist({ finalSeconds: Number(e.target.value) });
              }}
            >
              <option value={30}>30 seconds (like the show)</option>
              <option value={45}>45 seconds</option>
              <option value={60}>60 seconds</option>
              <option value={0}>No timer</option>
            </select>
          </label>
          <label className="field">
            <span>Who picks first</span>
            <select value={firstPick} onChange={(e) => setFirstPick(e.target.value)}>
              <option value="random">Random team</option>
              {namedTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <div className="field">
            <span>Extras</span>
            <label className="check">
              <input type="checkbox" checked={prefs.sound} onChange={(e) => onPrefs({ ...prefs, sound: e.target.checked })} /> Sound
              effects and music
            </label>
            <label className="check">
              <input type="checkbox" checked={prefs.autoRead} onChange={(e) => onPrefs({ ...prefs, autoRead: e.target.checked })} />{' '}
              Read clues aloud with the computer's voice
            </label>
            <label className="check">
              <input type="checkbox" checked={prefs.fullscreen} onChange={(e) => onPrefs({ ...prefs, fullscreen: e.target.checked })} />{' '}
              Go full screen when the game starts
            </label>
            {PHONES_AVAILABLE && (
              <label className="check">
                <input type="checkbox" checked={prefs.phones} onChange={(e) => onPrefs({ ...prefs, phones: e.target.checked })} /> Players
                can buzz in from their phones
              </label>
            )}
          </div>
        </div>
      </details>

      <div className="start-bar">
        <button className="btn btn-gold btn-big" disabled={problems.length > 0} onClick={start}>
          Let the games begin
        </button>
        {problems.length > 0 && <span className="hint">{problems.join(' ')}</span>}
      </div>
    </div>
  );
}
