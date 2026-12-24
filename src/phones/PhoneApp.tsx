import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { answerFont, money, signedMoney } from '../format';
import { GoldenOrnament, IconGift, SnowCanvas } from '../ui/decor';
import { celebrate, stopCelebrating } from '../ui/fx';
import { openLink, type Link, type LinkStatus } from './link';
import {
  FINAL_KEY,
  MAX_ANSWER,
  normalizeCode,
  type BuzzTime,
  type PhoneCategory,
  type PhoneMessage,
  type PhoneScene,
  type PhoneTeam,
  type PhoneView,
} from './protocol';

/*
 * The phone in a player's hand: join with the room code, pick your team, and
 * it's your buzzer. When it's your team's turn it's also where you pick the
 * next present, type your answer, and lock in your wagers.
 * Everything happens on the TV; the phone just shows what's needed now.
 */

// Per tab, so two phones' worth of tabs on one computer still count as two.
const session = {
  get: (k: string) => {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string | null) => {
    try {
      if (v === null) sessionStorage.removeItem(k);
      else sessionStorage.setItem(k, v);
    } catch {
      /* private mode: fine, just not remembered */
    }
  },
};

const randomId = () => Math.random().toString(36).slice(2, 10);

/**
 * A phone remembers its team for this long after it was last in the game, so
 * a reload or a nap mid-game drops it straight back in. A phone opened for
 * another game later on (rescanning the code reuses the old tab) asks again.
 */
const REMEMBER_TEAM_MS = 3 * 60 * 60 * 1000;

function rememberedTeam(key: string): string | null {
  const raw = session.get(key);
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as { teamId?: unknown; at?: unknown };
    const fresh = typeof saved.at === 'number' && Date.now() - saved.at < REMEMBER_TEAM_MS;
    return fresh && typeof saved.teamId === 'string' ? saved.teamId : null;
  } catch {
    return null; // Saved by an older version, with no time on it: ask again.
  }
}

function rememberTeam(key: string, teamId: string | null) {
  session.set(key, teamId ? JSON.stringify({ teamId, at: Date.now() }) : null);
}

function myId(): string {
  let id = session.get('yuletide.phone.id');
  if (!id) {
    id = `p${randomId()}`;
    session.set('yuletide.phone.id', id);
  }
  return id;
}

const buzz = (pattern: number | number[]) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not on this phone */
  }
};

const secs = (ms: number) => `${(ms / 1000).toFixed(2)} s`;

/** Tapping before the lights come on freezes the buzzer this long (a quarter second, like the show). */
const TOO_SOON_MS = 250;

function isView(x: unknown): x is PhoneView {
  const v = x as PhoneView | null;
  return !!v && Array.isArray(v.teams) && !!v.scene && typeof v.scene.kind === 'string';
}

export function PhoneApp({ initialCode }: { initialCode: string }) {
  const [code, setCode] = useState(() => normalizeCode(initialCode));

  // Keep the address in step, so a refresh lands back in the same room.
  useEffect(() => {
    document.title = code.length === 4 ? `Yuletide Showdown · ${code}` : 'Join Yuletide Showdown';
    const url = new URL(window.location.href);
    url.searchParams.set('join', code);
    window.history.replaceState(null, '', url);
  }, [code]);

  return (
    <div className="phone">
      <SnowCanvas density={0.3} />
      {code.length === 4 ? <PhoneRoom key={code} code={code} onLeave={() => setCode('')} /> : <JoinForm onJoin={setCode} />}
    </div>
  );
}

function JoinForm({ onJoin }: { onJoin: (code: string) => void }) {
  const [text, setText] = useState('');
  const code = normalizeCode(text);
  return (
    <form
      className="phone-center phone-join"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length === 4) onJoin(code);
      }}
    >
      <h1 className="phone-title">Yuletide Showdown</h1>
      <label className="phone-label" htmlFor="room-code">
        Room code on the TV
      </label>
      <input
        id="room-code"
        className="phone-code-input"
        value={code}
        onChange={(e) => setText(e.target.value)}
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="ABCD"
        autoFocus
      />
      <button className="btn btn-gold btn-big" disabled={code.length !== 4}>
        Join
      </button>
      <a className="phone-host-link" href="?host">
        Host a game on this device instead
      </a>
    </form>
  );
}

function PhoneRoom({ code, onLeave }: { code: string; onLeave: () => void }) {
  const me = useMemo(myId, []);
  const teamKey = `yuletide.phone.team.${code}`;
  const [teamId, setTeamId] = useState<string | null>(() => rememberedTeam(teamKey));
  const [view, setView] = useState<PhoneView | null>(null);
  const [status, setStatus] = useState<LinkStatus>('connecting');
  const [epoch, setEpoch] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const lastSeen = useRef(0);
  const startedAt = useRef(Date.now());
  const link = useRef<Link | null>(null);

  useEffect(() => {
    const l = openLink(code, me, {
      status: setStatus,
      message: (event, payload) => {
        if (event === 'state' && isView(payload)) {
          lastSeen.current = Date.now();
          setView(payload);
        }
      },
      joined: () => l.send('hello', {}),
    });
    link.current = l;
    return () => {
      l.close();
      link.current = null;
    };
  }, [code, me, epoch]);

  // Tell the TV which team this phone is on.
  useEffect(() => {
    link.current?.track({ teamId });
  }, [teamId, epoch]);

  // Still playing: keep remembering the team.
  useEffect(() => {
    if (!teamId) return;
    const t = window.setInterval(() => rememberTeam(teamKey, teamId), 60_000);
    return () => window.clearInterval(t);
  }, [teamKey, teamId]);

  // The TV checks in every few seconds. If it goes quiet while we're looking
  // (a phone that slept often has a dead line that doesn't know it), start over.
  useEffect(() => {
    const opened = Date.now();
    const tick = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (document.visibilityState === 'visible' && t - Math.max(lastSeen.current, opened) > 12000) setEpoch((e) => e + 1);
    }, 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') link.current?.send('hello', {});
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [epoch]);

  // Keep the screen on while playing.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const get = async () => {
      try {
        if (document.visibilityState === 'visible' && 'wakeLock' in navigator) lock = await navigator.wakeLock.request('screen');
      } catch {
        /* not allowed here; no harm */
      }
    };
    void get();
    document.addEventListener('visibilitychange', get);
    return () => {
      document.removeEventListener('visibilitychange', get);
      void lock?.release().catch(() => {});
    };
  }, []);

  const choose = useCallback(
    (id: string | null) => {
      rememberTeam(teamKey, id);
      setTeamId(id);
    },
    [teamKey],
  );
  const send = useCallback((m: PhoneMessage) => link.current?.send('phone', m), []);

  const fresh = now - lastSeen.current < 12000;
  if (!view) {
    const slow = now - startedAt.current > 8000;
    return (
      <div className="phone-center">
        <div className="phone-code-chip">{code}</div>
        <p className="phone-big">{slow ? "Can't find that game" : 'Finding the TV…'}</p>
        {slow && <p className="phone-note">Check the code on the TV. {status !== 'live' && 'Is this phone online?'}</p>}
        <button className="btn btn-quiet" onClick={onLeave}>
          Use a different code
        </button>
      </div>
    );
  }

  if (view.teams.length === 0) {
    return (
      <div className="phone-center">
        <div className="phone-code-chip">{code}</div>
        <p className="phone-big">You're in!</p>
        <p className="phone-note">The host is setting up the teams. Hang tight.</p>
      </div>
    );
  }

  const team = view.teams.find((t) => t.id === teamId);
  if (!team) return <TeamPicker teams={view.teams} onPick={choose} />;

  return <Play view={view} team={team} send={send} live={status === 'live' && fresh} onSwitch={() => choose(null)} />;
}

function TeamPicker({ teams, onPick }: { teams: PhoneTeam[]; onPick: (id: string) => void }) {
  return (
    <div className="phone-center phone-pick">
      <h1 className="phone-title small">Which team are you on?</h1>
      <div className="phone-teams">
        {teams.map((t) => (
          <button key={t.id} className="phone-team-btn" style={{ '--team': t.color } as CSSProperties} onClick={() => onPick(t.id)}>
            <b>{t.name}</b>
            {t.members.length > 0 && <span>{t.members.join(' & ')}</span>}
          </button>
        ))}
      </div>
      <p className="phone-note">Picked the wrong one? Tap your team's name at the top to switch.</p>
    </div>
  );
}

type Namer = (id: string | null | undefined) => string;

function Play({
  view,
  team,
  send,
  live,
  onSwitch,
}: {
  view: PhoneView;
  team: PhoneTeam;
  send: (m: PhoneMessage) => void;
  live: boolean;
  onSwitch: () => void;
}) {
  const name: Namer = (id) => view.teams.find((t) => t.id === id)?.name ?? 'Someone';
  const s = view.scene;
  let body: ReactNode;
  switch (s.kind) {
    case 'lobby':
      body = (
        <>
          <p className="phone-big">
            You're on <b className="phone-team-name">{team.name}</b>!
          </p>
          <button className="btn btn-quiet btn-small phone-switch" onClick={onSwitch}>
            Pick a different team
          </button>
          <HowTo />
          <p className="phone-note">Waiting for the host to start…</p>
        </>
      );
      break;
    case 'intro':
      body = (
        <>
          <p className="phone-kicker">{s.title}</p>
          <p className="phone-big">Eyes on the TV for the categories!</p>
          <HowTo />
        </>
      );
      break;
    case 'board':
      body =
        s.pickerId === team.id ? (
          <PickPresent board={s.board} team={team} send={send} live={live} title="Your pick! Choose a present." />
        ) : (
          <Buzzer scene={s} team={team} name={name} send={send} live={live} />
        );
      break;
    case 'clue':
      body = <ClueScreen scene={s} team={team} name={name} send={send} live={live} />;
      break;
    case 'wager':
      body =
        s.teamId === team.id ? (
          <GoldenWager scene={s} team={team} send={send} />
        ) : (
          <>
            <GoldenOrnament size={110} />
            <Note big>
              <b>{name(s.teamId)}</b> found a Golden Ornament!
            </Note>
            <p className="phone-note">They're choosing how much to wager.</p>
          </>
        );
      break;
    case 'roundEnd':
      body = <Standings view={view} team={team} title="End of the round" />;
      break;
    case 'finalWagers':
      body = <FinalWager scene={s} team={team} send={send} />;
      break;
    case 'finalClue':
      body = <FinalAnswer scene={s} team={team} send={send} />;
      break;
    case 'finalReveal': {
      const result = s.results[team.id];
      body = (
        <>
          <Note big>{result === undefined ? 'Eyes on the TV!' : result ? '✓ You got it!' : '✗ Not this time'}</Note>
          {s.answer && <AnswerCard answer={s.answer} />}
        </>
      );
      break;
    }
    case 'tie':
      body = <Note big>It's a tie! Get ready for a tiebreaker.</Note>;
      break;
    case 'gameOver': {
      const won = s.winnerIds.includes(team.id);
      body = (
        <>
          {won && <Confetti />}
          <Standings view={view} team={team} title={won ? 'You won! Merry Christmas!' : `${s.winnerIds.map(name).join(' & ')} won!`} />
          {s.awards.length > 0 && (
            <ul className="phone-awards">
              {s.awards.map((a) => (
                <li key={a.id} className={a.teamIds.includes(team.id) ? 'mine' : undefined}>
                  <span className="phone-award-title">{a.title}</span>
                  <span>
                    {a.teamIds.map(name).join(' & ')} · {a.detail}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      );
      break;
    }
    default:
      body = <Note big>Eyes on the TV!</Note>;
  }

  return (
    <div className="phone-play" style={{ '--team': team.color } as CSSProperties}>
      <header className="phone-head">
        <button className="phone-tag" onClick={onSwitch} title="Switch team">
          <span className="phone-tag-name">{team.name}</span>
          <span className={`phone-tag-score ${team.score < 0 ? 'neg' : ''}`}>{money(team.score)}</span>
          <ScorePop score={team.score} />
        </button>
        <span className="phone-round">{view.round}</span>
      </header>
      {!live && <div className="phone-offline">Reconnecting…</div>}
      <main className="phone-main">{body}</main>
    </div>
  );
}

/** "+$10" floats up off the team's tag whenever its score changes. */
function ScorePop({ score }: { score: number }) {
  const before = useRef(score);
  const [pop, setPop] = useState<{ delta: number; n: number } | null>(null);
  useEffect(() => {
    const delta = score - before.current;
    before.current = score;
    if (delta === 0) return;
    setPop((p) => ({ delta, n: (p?.n ?? 0) + 1 }));
    buzz(delta > 0 ? [40, 50, 40] : 160);
    const t = window.setTimeout(() => setPop(null), 1900);
    return () => window.clearTimeout(t);
  }, [score]);
  if (!pop) return null;
  return (
    <span key={pop.n} className={`score-pop ${pop.delta > 0 ? 'up' : 'down'}`} aria-hidden="true">
      {signedMoney(pop.delta)}
    </span>
  );
}

function HowTo() {
  return (
    <div className="phone-howto">
      <p>
        <b>To buzz in:</b> when the host opens the buzzers, your ornament lights up. Tap it! Too soon and it freezes for a moment.
      </p>
      <p>
        <b>First in?</b> Say your answer out loud, or type it on your phone.
      </p>
      <p>
        <b>Your team's pick?</b> Choose the next present right here.
      </p>
    </div>
  );
}

function Confetti() {
  useEffect(() => {
    buzz([60, 80, 60, 80, 160]);
    celebrate(5000);
    return () => stopCelebrating();
  }, []);
  return null;
}

function Note({ children, big }: { children: ReactNode; big?: boolean }) {
  return <p className={big ? 'phone-big' : 'phone-note'}>{children}</p>;
}

function AnswerCard({ answer, funFact }: { answer: string; funFact?: string | null }) {
  return (
    <div className="phone-answer-card">
      <span className="phone-answer-label">The answer</span>
      <span className={`phone-answer-text${answerFont(answer)}`}>{answer}</span>
      {funFact && (
        <span className="phone-fun-fact">
          <IconGift size={14} /> {funFact}
        </span>
      )}
    </div>
  );
}

/** The presents still wrapped, by category: tap one to open it on the TV. */
function PickPresent({
  board,
  team,
  send,
  live,
  title,
}: {
  board: PhoneCategory[];
  team: PhoneTeam;
  send: (m: PhoneMessage) => void;
  live: boolean;
  title: string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  // If the TV didn't take it (someone else picked first), let them try again.
  useEffect(() => {
    if (!picked) return;
    const t = window.setTimeout(() => setPicked(null), 5000);
    return () => window.clearTimeout(t);
  }, [picked]);
  return (
    <div className="pick">
      <p className="phone-line look-mine">
        <span>{picked ? 'Unwrapping it on the TV…' : title}</span>
      </p>
      <div className="pick-board">
        {board.map((cat) => (
          <div key={cat.title} className="pick-cat">
            <div className="pick-title">{cat.title}</div>
            <div className="pick-cells">
              {cat.cells.map((cell) => (
                <button
                  key={cell.id}
                  className={`pick-cell ${cell.id === picked ? 'picked' : ''}`}
                  disabled={!cell.open || !!picked || !live}
                  aria-label={cell.open ? `${cat.title} for ${money(cell.value)}` : 'Already opened'}
                  onClick={() => {
                    setPicked(cell.id);
                    buzz(30);
                    send({ type: 'pick', teamId: team.id, clueId: cell.id });
                  }}
                >
                  {cell.open ? money(cell.value) : ''}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

type ClueScene = Extract<PhoneScene, { kind: 'clue' }>;
type BuzzScene = Extract<PhoneScene, { kind: 'board' | 'clue' }>;
type BuzzLook = 'off' | 'armed' | 'open' | 'sent' | 'mine' | 'other' | 'out';

function ClueScreen({ scene, team, name, send, live }: { scene: ClueScene; team: PhoneTeam; name: Namer; send: (m: PhoneMessage) => void; live: boolean }) {
  if (scene.stage === 'answering' && scene.answeringId === team.id) {
    return <Answering scene={scene} team={team} send={send} />;
  }
  if (scene.stage === 'done') {
    const mine = scene.winnerId === team.id;
    const myDelta = scene.attempts.filter((a) => a.teamId === team.id).reduce((sum, a) => sum + a.delta, 0);
    return (
      <div className="clue-done">
        <p className={`phone-line ${mine ? 'look-mine' : ''}`}>
          <span>
            {mine ? (
              <>✓ Nice one!</>
            ) : scene.winnerId ? (
              <>
                <b>{name(scene.winnerId)}</b> got it
              </>
            ) : (
              'Nobody got that one'
            )}
          </span>
        </p>
        {!mine && myDelta < 0 && <p className="phone-note">That one cost you {money(-myDelta)}.</p>}
        {scene.answer && <AnswerCard answer={scene.answer} funFact={scene.funFact} />}
        {scene.board && scene.pickerId === team.id && <PickPresent board={scene.board} team={team} send={send} live={live} title="Your pick next!" />}
      </div>
    );
  }
  return <Buzzer scene={scene} team={team} name={name} send={send} live={live} />;
}

/** "Team Jingle was quicker: 0.42 s to your 0.51 s", or similar, once a buzz race is settled. */
function RaceLine({ times, team, name }: { times: BuzzTime[]; team: PhoneTeam; name: Namer }) {
  const first = times[0];
  if (!first) return null;
  const mineTime = times.find((t) => t.teamId === team.id);
  if (first.teamId === team.id) return first.ms === null ? null : <p className="race-line">First in! {secs(first.ms)}</p>;
  if (mineTime && mineTime.ms !== null && first.ms !== null) {
    const gap = mineTime.ms - first.ms;
    return (
      <p className="race-line">
        {gap < 10 ? 'Beaten by a whisker!' : `${name(first.teamId)} was ${secs(gap)} quicker.`}
      </p>
    );
  }
  return first.ms === null ? null : (
    <p className="race-line">
      {name(first.teamId)} buzzed in {secs(first.ms)} after the lights.
    </p>
  );
}

function Buzzer({ scene, team, name, send, live }: { scene: BuzzScene; team: PhoneTeam; name: Namer; send: (m: PhoneMessage) => void; live: boolean }) {
  const clue = scene.kind === 'clue' ? scene : null;
  // Each time buzzing opens (again, after a wrong answer) is its own race.
  const race = clue ? clue.turn : '';
  const [pressed, setPressed] = useState('');
  const [tooSoon, setTooSoon] = useState(false);
  const eligible = !!clue && clue.eligible.includes(team.id);
  const out = !!clue && clue.lockedOut.includes(team.id);
  const open = !!clue && clue.stage === 'buzzing' && eligible && !out;
  // When this phone's ornament lit up, so it can say how quickly its player reacted.
  const litAt = useRef<{ race: string; at: number } | null>(null);

  useLayoutEffect(() => {
    if (open) litAt.current = { race, at: performance.now() };
  }, [open, race]);
  useEffect(() => {
    if (open) buzz(40);
  }, [open]);
  useEffect(() => {
    if (!tooSoon) return;
    const t = window.setTimeout(() => setTooSoon(false), TOO_SOON_MS);
    return () => window.clearTimeout(t);
  }, [tooSoon]);

  let look: BuzzLook;
  let line: ReactNode;
  if (!clue) {
    look = 'off';
    line = (
      <>
        <b>{name(scene.kind === 'board' ? scene.pickerId : null)}</b> is picking
      </>
    );
  } else if (clue.stage === 'answering') {
    look = 'other';
    line = (
      <>
        <b>{name(clue.answeringId)}</b> is answering
      </>
    );
  } else if (!eligible) {
    look = 'off';
    line = clue.golden ? (
      <>
        Golden Ornament for <b>{name(clue.eligible[0])}</b>
      </>
    ) : (
      'Sit this one out'
    );
  } else if (out) {
    look = 'out';
    line = "You've had your go on this one";
  } else if (clue.stage === 'reading') {
    look = 'armed';
    line = tooSoon ? 'Too soon! Wait for the lights.' : 'Get ready…';
  } else {
    look = pressed === race ? 'sent' : 'open';
    line = pressed === race ? 'Buzzed!' : 'Buzz in!';
  }

  const press = () => {
    if (!clue || !live) return;
    if (open && !tooSoon && pressed !== race) {
      const lit = litAt.current;
      const ms = lit && lit.race === race ? performance.now() - lit.at : null;
      send({ type: 'buzz', teamId: team.id, turn: clue.turn, ms });
      setPressed(race);
      buzz(70);
    } else if (clue.stage === 'reading' && eligible && !out && !tooSoon) {
      // Jumping the gun costs you a moment, like on the show.
      setTooSoon(true);
      buzz([30, 60, 30]);
    }
  };

  return (
    <div className="phone-buzz">
      <p className={`phone-line look-${look}`} aria-live="polite">
        <span>{line}</span>
      </p>
      <button
        className={`buzzer look-${look} ${tooSoon ? 'too-soon' : ''}`}
        onPointerDown={(e) => {
          e.preventDefault();
          press();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            press();
          }
        }}
        aria-label="Buzz in"
        aria-disabled={look !== 'open' && look !== 'armed'}
      >
        <span className="buzzer-cap" />
        <span className="buzzer-face">{look === 'open' ? 'Buzz' : look === 'out' ? '✗' : ''}</span>
      </button>
      {clue && clue.stage === 'answering' && <RaceLine times={clue.times} team={team} name={name} />}
      {clue && (
        <p className="phone-clue-meta">
          {clue.tiebreak ? 'Tiebreaker' : clue.category}
          {!clue.tiebreak && <> · {money(clue.value)}</>}
        </p>
      )}
    </div>
  );
}

/** This team buzzed in (or found the Golden Ornament): say it out loud, or type it here. */
function Answering({ scene, team, send }: { scene: ClueScene; team: PhoneTeam; send: (m: PhoneMessage) => void }) {
  const [text, setText] = useState('');
  const receipt = useReceipt(scene.typed?.id);
  const clean = text.replace(/\s+/g, ' ').trim();
  const mine = receipt.id !== null && scene.typed?.id === receipt.id;
  const teammate = !!scene.typed && !mine;
  const first = scene.times[0];
  useEffect(() => buzz([90, 60, 90]), []);
  return (
    <div className="answering">
      <div className="answering-star" aria-hidden="true">
        ★
      </div>
      <p className="phone-line look-mine">
        <span>{scene.golden ? 'Your Golden Ornament clue!' : "You're in!"}</span>
      </p>
      {first?.teamId === team.id && first.ms !== null && <p className="race-line">First in! {secs(first.ms)}</p>}
      {scene.typed ? (
        <div className="typed-answer">
          <span className="phone-answer-label">{teammate ? 'Your teammate answered' : 'You answered'}</span>
          <span className={`typed-text${answerFont(scene.typed.text)}`}>{scene.typed.text}</span>
          <span className="phone-note">Eyes on the TV for the verdict…</span>
        </div>
      ) : (
        <form
          className="answer-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!clean || receipt.pending) return;
            send({ type: 'answer', teamId: team.id, turn: scene.turn, text: clean, id: receipt.start() });
            (document.activeElement as HTMLElement | null)?.blur();
          }}
        >
          <p className="phone-note">Say it out loud, or type it here:</p>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX_ANSWER}
            placeholder="Your answer"
            aria-label="Your answer"
            autoComplete="off"
            autoCorrect="off"
            enterKeyHint="send"
          />
          <button className="btn btn-gold btn-big" type="submit" disabled={!clean || receipt.pending}>
            {receipt.pending ? 'Sending…' : 'Send it'}
          </button>
          {receipt.failed && <p className="phone-note bad">That didn't reach the TV. Try again, or just say it.</p>}
        </form>
      )}
      <p className="phone-clue-meta">
        {scene.tiebreak ? 'Tiebreaker' : scene.category}
        {!scene.tiebreak && <> · {money(scene.value)}</>}
      </p>
    </div>
  );
}

/** How a sent wager or answer is doing: the TV echoes our id back once it has it. */
function useReceipt(receipt: string | undefined) {
  const [id, setId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const acked = !!id && receipt === id;
  useEffect(() => {
    if (!id || acked) return;
    const t = window.setTimeout(() => setFailed(true), 5000);
    return () => window.clearTimeout(t);
  }, [id, acked]);
  const start = () => {
    const next = randomId();
    setId(next);
    setFailed(false);
    return next;
  };
  return { id, acked, pending: !!id && !acked && !failed, failed: failed && !acked, start };
}

interface Quick {
  label: string;
  amount: number;
}

/** Handy amounts to tap instead of typing. */
function quickAmounts(min: number, max: number, low: string): Quick[] {
  const half = Math.max(min, Math.floor(max / 2));
  const out: Quick[] = [{ label: low, amount: min }];
  if (half > min && half < max) out.push({ label: 'Half', amount: half });
  if (max > min) out.push({ label: 'All in', amount: max });
  return out;
}

function MoneyInput({
  min,
  max,
  label,
  onSubmit,
  disabled,
  quick = [],
}: {
  min: number;
  max: number;
  label: string;
  onSubmit: (n: number) => void;
  disabled?: boolean;
  quick?: Quick[];
}) {
  const [text, setText] = useState('');
  const amount = Number(text.replace(/[$,\s]/g, ''));
  const valid = text.trim() !== '' && Number.isInteger(amount) && amount >= min && amount <= max;
  return (
    <form
      className="phone-money"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !disabled) onSubmit(amount);
      }}
    >
      <label className="wager-label">
        <span className="wager-dollar">$</span>
        <input
          className="wager-input"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`${min}–${max.toLocaleString('en-US')}`}
          aria-label="Wager amount"
        />
      </label>
      {quick.length > 0 && (
        <div className="quick-amounts">
          {quick.map((q) => (
            <button
              key={q.label}
              type="button"
              className={`quick-amount ${valid && amount === q.amount ? 'on' : ''}`}
              onClick={() => setText(String(q.amount))}
            >
              <b>{q.label}</b>
              <span>{money(q.amount)}</span>
            </button>
          ))}
        </div>
      )}
      <button className="btn btn-gold btn-big" type="submit" disabled={!valid || disabled}>
        {label}
      </button>
      <span className={`phone-note ${text.trim() !== '' && !valid ? 'bad' : ''}`}>
        {money(min)} to {money(max)}
      </span>
    </form>
  );
}

function GoldenWager({ scene, team, send }: { scene: Extract<PhoneScene, { kind: 'wager' }>; team: PhoneTeam; send: (m: PhoneMessage) => void }) {
  const [sent, setSent] = useState(false);
  useEffect(() => buzz([50, 40, 50, 40, 120]), []);
  return (
    <div className="card paper phone-card golden">
      <GoldenOrnament size={72} />
      <div className="phone-card-kicker">You found a Golden Ornament!</div>
      <h2 className="phone-card-title">{scene.category}</h2>
      <p className="phone-note">How much will you wager?</p>
      <MoneyInput
        min={scene.min}
        max={scene.max}
        label={sent ? 'Sending…' : 'Lock in the wager'}
        disabled={sent}
        quick={quickAmounts(scene.min, scene.max, 'Safe')}
        onSubmit={(amount) => {
          send({ type: 'wager', teamId: team.id, key: scene.key, amount, id: randomId() });
          setSent(true);
          window.setTimeout(() => setSent(false), 4000);
        }}
      />
    </div>
  );
}

function FinalWager({ scene, team, send }: { scene: Extract<PhoneScene, { kind: 'finalWagers' }>; team: PhoneTeam; send: (m: PhoneMessage) => void }) {
  const receipt = useReceipt(scene.locked[team.id]);
  const [amount, setAmount] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  if (!scene.eligible.includes(team.id)) {
    return <Note big>The Final is for teams above $0. Play along for fun!</Note>;
  }
  const max = scene.max[team.id] ?? 0;
  const teamLocked = !!scene.locked[team.id];
  const showForm = editing || receipt.failed || (!teamLocked && !receipt.pending);
  return (
    <div className="card paper phone-card">
      <div className="phone-card-kicker">Final Round</div>
      <h2 className="phone-card-title">{scene.category}</h2>
      {showForm ? (
        <>
          <p className="phone-note">Your wager stays secret until the reveal.</p>
          <MoneyInput
            min={0}
            max={max}
            label="Lock it in"
            quick={quickAmounts(0, max, 'Nothing')}
            onSubmit={(n) => {
              send({ type: 'wager', teamId: team.id, key: FINAL_KEY, amount: n, id: receipt.start() });
              setAmount(n);
              setEditing(false);
            }}
          />
          {receipt.failed && <p className="phone-note bad">That didn't reach the TV. Try again.</p>}
        </>
      ) : (
        <>
          <p className="phone-locked">
            {receipt.pending ? 'Sending…' : receipt.acked && amount !== null ? `✓ ${money(amount)} locked in` : '✓ Your team is locked in'}
          </p>
          <button className="btn btn-quiet" onClick={() => setEditing(true)}>
            Change it
          </button>
        </>
      )}
    </div>
  );
}

/** How long typing has to pause before a Final answer saves itself to the TV. */
const DRAFT_PAUSE_MS = 800;

function FinalAnswer({ scene, team, send }: { scene: Extract<PhoneScene, { kind: 'finalClue' }>; team: PhoneTeam; send: (m: PhoneMessage) => void }) {
  const receipt = useReceipt(scene.answered[team.id]);
  const [text, setText] = useState('');
  const [sentText, setSentText] = useState('');
  // Every answer this phone has sent, so a teammate's answer can be told apart from our own.
  const mine = useRef(new Set<string>());
  const eligible = scene.eligible.includes(team.id);
  const clean = text.replace(/\s+/g, ' ').trim();
  const onTv = scene.answered[team.id];
  const teammate = !!onTv && !mine.current.has(onTv);
  const unchanged = clean === sentText && receipt.acked;

  const submit = (answer: string) => {
    const id = receipt.start();
    mine.current.add(id);
    send({ type: 'answer', teamId: team.id, text: answer, id });
    setSentText(answer);
  };
  // Typing saves itself after a short pause, so an answer nobody sent isn't lost at pens down.
  const submitRef = useRef(submit);
  submitRef.current = submit;
  useEffect(() => {
    if (!eligible || !clean || clean === sentText) return;
    const t = window.setTimeout(() => submitRef.current(clean), DRAFT_PAUSE_MS);
    return () => window.clearTimeout(t);
  }, [eligible, clean, sentText]);

  return (
    <div className="card paper phone-card final">
      <div className="phone-card-kicker">{scene.category}</div>
      <p className="phone-final-clue">{scene.clue}</p>
      {eligible && !scene.locked[team.id] && (
        <p className="phone-note bad">Your team didn't lock in a wager, so tell the host your wager at the reveal.</p>
      )}
      {eligible ? (
        <form
          className="phone-answer"
          onSubmit={(e) => {
            e.preventDefault();
            if (clean && !unchanged) submit(clean);
            (document.activeElement as HTMLElement | null)?.blur();
          }}
        >
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX_ANSWER}
            rows={2}
            placeholder="Your answer"
            aria-label="Your answer"
            autoComplete="off"
          />
          <button className="btn btn-gold btn-big" type="submit" disabled={!clean || receipt.pending}>
            {receipt.pending ? 'Sending…' : unchanged ? '✓ Sent' : teammate ? 'Send this instead' : 'Send answer'}
          </button>
          <p className={`phone-note ${receipt.failed && !teammate ? 'bad' : ''}`}>
            {teammate
              ? clean
                ? 'Your teammate sent an answer too. Yours replaces it when you send.'
                : 'Your teammate sent an answer. Type here to replace it.'
              : receipt.failed
                ? "That didn't reach the TV. Try again."
                : unchanged
                  ? 'The TV has it. You can change it until pens down.'
                  : 'What you type goes to the TV by itself.'}
          </p>
        </form>
      ) : (
        <p className="phone-note">Play along for fun!</p>
      )}
    </div>
  );
}

function Standings({ view, team, title }: { view: PhoneView; team: PhoneTeam; title: string }) {
  const sorted = [...view.teams].sort((a, b) => b.score - a.score);
  return (
    <div className="phone-standings">
      <p className="phone-big">{title}</p>
      <ol>
        {sorted.map((t) => (
          <li key={t.id} className={t.id === team.id ? 'me' : undefined} style={{ '--team': t.color } as CSSProperties}>
            <span>{t.name}</span>
            <b className={t.score < 0 ? 'neg' : undefined}>{money(t.score)}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
