import { useEffect, useRef, useState } from 'react';
import type { AiSettings } from '../ai/openai';
import { DEFAULT_GEN_OPTIONS, type GenOptions } from '../ai/prompts';
import { boardPlayed, mergePlayed, mixBoard, playedFrom, READY_BOARDS, readyBoard, type Level } from '../boards';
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

type Source = 'ai' | 'ready' | 'file';

function isReadyMade(b: Board): boolean {
  return !!b.title || b.id === PRACTICE_BOARD.id || b.id.startsWith('ready-');
}

function defaultTeams(): Team[] {
  return [0, 1].map((i) => ({ id: newId('team_'), name: DEFAULT_TEAM_NAMES[i], members: [], color: TEAM_COLORS[i] }));
}

function describeBoard(b: Board): string {
  const rounds = b.rounds.length === 2 ? '2 rounds' : '1 round';
  const made = new Date(b.createdAt);
  const when = isNaN(made.getTime()) || isReadyMade(b)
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
  const [source, setSource] = useState<Source>(() =>
    board ? (isReadyMade(board) ? 'ready' : 'file') : ai.apiKey ? 'ai' : 'ready',
  );
  const [played] = useState(() => storage.played());
  const [mixLevel, setMixLevel] = useState<Level>('family');
  const [mixRounds, setMixRounds] = useState<1 | 2>(1);
  const boardIsPlayed = !!board && boardPlayed(board.rounds.flatMap((r) => r.categories.map((c) => c.id)), played);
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
    // Remember the ready-made categories, so "Mix it up" deals fresh ones next time.
    storage.setPlayed(mergePlayed(storage.played(), playedFrom(board, READY_BOARDS)));
    onStart(board, { teams: cleanTeams, buzzSeconds, finalSeconds, firstTeamId: first });
  }

  return (
    <div className="setup">
      <HostGuide open={!saved} />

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
          <button className={source === 'ready' ? 'active' : ''} onClick={() => setSource('ready')}>
            Ready-made
          </button>
          <button className={source === 'file' ? 'active' : ''} onClick={() => setSource('file')}>
            Saved board
          </button>
        </div>

        {board && (
          <div className="board-ready">
            <span className="board-ready-text">
              <span className="ready-check">
                <IconCheck size={16} />
              </span>
              <b>{board.title ? `${board.title} is ready` : 'Board wrapped and ready'}</b>
              <span className="board-ready-desc">{describeBoard(board)}</span>
              {board.title && (
                <span className="board-ready-cats">
                  {board.rounds.map((r) => r.categories.map((c) => c.title).join(' · ')).join(' / ')}
                </span>
              )}
              {boardIsPlayed && <span className="board-played-note">You've played most of these before. Mix it up for fresh ones?</span>}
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

        {source === 'ready' && (
          <div>
            <p className="hint">
              Written ahead of time, so no API key is needed. Each is one round with a Final and a tiebreaker. You only see the category
              names here; the answers stay hidden.
            </p>
            <div className="ready-grid">
              {READY_BOARDS.map((b) => {
                const chosen = !!board?.id.startsWith(`ready-${b.key}-`);
                return (
                  <button key={b.key} className={`ready-board${chosen ? ' on' : ''}`} onClick={() => chooseBoard(readyBoard(b))}>
                    <span className="ready-board-head">
                      <b className="ready-board-title">{b.title}</b>
                      {b.level === 'kids' && <span className="ready-tag kids">Kids 8–12</span>}
                      {boardPlayed(b.categories.map((c) => c.id), played) && <span className="ready-tag played">Played</span>}
                    </span>
                    <span className="ready-board-blurb">{b.blurb}</span>
                    <span className="ready-board-cats">{b.categories.map((c) => c.title).join(' · ')}</span>
                  </button>
                );
              })}
            </div>
            <div className="mix-row">
              <span className="mix-label">
                <b>Mix it up</b>
                <span className="hint">Deals a new board from all the categories above, ones you haven't played first.</span>
              </span>
              <span className="mix-controls">
                <select value={mixLevel} onChange={(e) => setMixLevel(e.target.value as Level)} aria-label="Who's playing">
                  <option value="family">For everyone</option>
                  <option value="kids">For kids 8–12</option>
                </select>
                <select value={mixRounds} onChange={(e) => setMixRounds(Number(e.target.value) as 1 | 2)} aria-label="How long">
                  <option value={1}>1 round</option>
                  <option value={2}>2 rounds (a longer game)</option>
                </select>
                <button className="btn" onClick={() => chooseBoard(mixBoard(READY_BOARDS, { level: mixLevel, rounds: mixRounds, played }))}>
                  Shuffle me a board
                </button>
              </span>
            </div>
            {ai.apiKey && ai.model ? (
              <p className="hint judge-note">
                <span className="ok-text">AI judge on.</span> Answers that aren't an exact match for the card go to the AI judge, so a
                spelling slip counts and a different word doesn't.
              </p>
            ) : (
              <p className="hint judge-note">
                Answers are checked against each answer card, forgiving small spelling slips. For a judge that also accepts other ways of
                saying it, connect an OpenAI key on the{' '}
                <button className="link-btn" onClick={() => setSource('ai')}>
                  New board
                </button>{' '}
                tab. You can still play these boards.
              </p>
            )}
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

/** A one-minute guide for whoever runs the laptop. Open on the first visit. */
function HostGuide({ open }: { open: boolean }) {
  return (
    <details className="card paper rules host-guide" open={open}>
      <summary>
        <h2>
          <span className="step">★</span> How to host
        </h2>
        <span className="rules-summary">A one-minute guide for whoever runs the laptop</span>
        <span className="rules-chevron" aria-hidden="true" />
      </summary>
      <ol className="host-steps">
        <li>
          <b>Before the fun starts:</b> add the teams, choose the questions, and plug the laptop into the TV.
        </li>
        <li>
          <b>Phones are buzzers:</b> players scan the code in step 1 and tap their team. A team without a phone can slap the table
          instead; press its number key.
        </li>
        <li>
          <b>Each clue:</b> the team with the ★ picks a present on its phone, or you click it. Read the clue out loud, then press{' '}
          <kbd>Space</kbd> to open the buzzers. Or press <kbd>R</kbd>: the computer reads it and opens them itself.
        </li>
        <li>
          <b>Answers:</b> an answer typed on a phone appears on the TV and is checked for you, by the AI judge if an OpenAI key is
          connected. For a spoken answer, type what you heard. Press <kbd>Enter</kbd> to confirm. Nobody sees the answer first, so the
          host can play too.
        </li>
        <li>
          <b>Oops?</b> <kbd>⌘Z</kbd> or <kbd>Ctrl+Z</kbd> undoes anything, even scores. <kbd>F</kbd> switches full screen on and off.
        </li>
      </ol>
    </details>
  );
}
