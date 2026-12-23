import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { money } from '../format';
import { SnowCanvas } from '../ui/decor';
import { celebrate, stopCelebrating } from '../ui/fx';
import { openLink, type Link, type LinkStatus } from './link';
import { FINAL_KEY, MAX_ANSWER, normalizeCode, type PhoneMessage, type PhoneScene, type PhoneTeam, type PhoneView } from './protocol';

/*
 * The phone in a player's hand: join with the room code, pick your team, and
 * it's your buzzer (plus your wager slip and answer card for the Final).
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
  const [teamId, setTeamId] = useState<string | null>(() => session.get(teamKey));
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
      session.set(teamKey, id);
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
        <p className="phone-note">The host is setting up the game. Hang tight.</p>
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
    </div>
  );
}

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
  const name = (id: string | null | undefined) => view.teams.find((t) => t.id === id)?.name ?? 'Someone';
  const s = view.scene;
  let body: ReactNode;
  switch (s.kind) {
    case 'board':
    case 'clue':
      body = <Buzzer scene={s} team={team} name={name} send={send} live={live} />;
      break;
    case 'wager':
      body =
        s.teamId === team.id ? (
          <GoldenWager scene={s} team={team} send={send} />
        ) : (
          <Note big>
            <b>{name(s.teamId)}</b> found a Golden Ornament!
          </Note>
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
        <Note big>
          {result === undefined ? 'Eyes on the TV!' : result ? '✓ You got it!' : '✗ Not this time'}
        </Note>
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
        </button>
        <span className="phone-round">{view.round}</span>
      </header>
      {!live && <div className="phone-offline">Reconnecting…</div>}
      <main className="phone-main">{body}</main>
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

type BuzzScene = Extract<PhoneScene, { kind: 'board' | 'clue' }>;
type BuzzLook = 'off' | 'armed' | 'open' | 'sent' | 'mine' | 'other' | 'out';

function Buzzer({
  scene,
  team,
  name,
  send,
  live,
}: {
  scene: BuzzScene;
  team: PhoneTeam;
  name: (id: string | null | undefined) => string;
  send: (m: PhoneMessage) => void;
  live: boolean;
}) {
  const clue = scene.kind === 'clue' ? scene : null;
  // Each time buzzing opens (again, after a wrong answer) is its own race.
  const race = clue ? `${clue.key}:${clue.lockedOut.length}` : '';
  const [pressed, setPressed] = useState('');
  const [tooSoon, setTooSoon] = useState(false);
  const eligible = !!clue && clue.eligible.includes(team.id);
  const out = !!clue && clue.lockedOut.includes(team.id);
  const open = !!clue && clue.stage === 'buzzing' && eligible && !out;

  useEffect(() => {
    if (open) buzz(40);
  }, [open]);
  useEffect(() => {
    if (!tooSoon) return;
    const t = window.setTimeout(() => setTooSoon(false), 700);
    return () => window.clearTimeout(t);
  }, [tooSoon]);

  let look: BuzzLook;
  let line: ReactNode;
  if (!clue) {
    look = 'off';
    line =
      scene.kind === 'board' && scene.pickerId === team.id ? (
        'Your pick! Call out a present.'
      ) : (
        <>
          <b>{name(scene.kind === 'board' ? scene.pickerId : null)}</b> is picking
        </>
      );
  } else if (clue.stage === 'answering') {
    const mine = clue.answeringId === team.id;
    look = mine ? 'mine' : 'other';
    line = mine ? (
      "You're in! Answer out loud."
    ) : (
      <>
        <b>{name(clue.answeringId)}</b> is answering
      </>
    );
  } else if (clue.stage === 'done') {
    look = clue.winnerId === team.id ? 'mine' : 'off';
    line =
      clue.winnerId === team.id ? (
        '✓ Nice one!'
      ) : clue.winnerId ? (
        <>
          <b>{name(clue.winnerId)}</b> got it
        </>
      ) : (
        'Nobody got that one'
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
      send({ type: 'buzz', teamId: team.id, key: clue.key });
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
        <span className="buzzer-face">{look === 'open' ? 'Buzz' : look === 'out' ? '✗' : look === 'mine' ? '★' : ''}</span>
      </button>
      {clue && (
        <p className="phone-clue-meta">
          {clue.tiebreak ? 'Tiebreaker' : clue.category}
          {!clue.tiebreak && <> · {money(clue.value)}</>}
        </p>
      )}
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

function MoneyInput({
  min,
  max,
  label,
  onSubmit,
  disabled,
}: {
  min: number;
  max: number;
  label: string;
  onSubmit: (n: number) => void;
  disabled?: boolean;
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
  return (
    <div className="card paper phone-card golden">
      <div className="phone-card-kicker">Golden Ornament!</div>
      <h2 className="phone-card-title">{scene.category}</h2>
      <MoneyInput
        min={scene.min}
        max={scene.max}
        label={sent ? 'Sending…' : 'Lock in the wager'}
        disabled={sent}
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
            max={scene.max[team.id] ?? 0}
            label="Lock it in"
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

function FinalAnswer({ scene, team, send }: { scene: Extract<PhoneScene, { kind: 'finalClue' }>; team: PhoneTeam; send: (m: PhoneMessage) => void }) {
  const receipt = useReceipt(scene.answered[team.id]);
  const [text, setText] = useState('');
  const [sentText, setSentText] = useState('');
  const eligible = scene.eligible.includes(team.id);
  const clean = text.replace(/\s+/g, ' ').trim();
  const unchanged = clean === sentText && receipt.acked;
  return (
    <div className="card paper phone-card final">
      <div className="phone-card-kicker">{scene.category}</div>
      <p className="phone-final-clue">{scene.clue}</p>
      {eligible ? (
        <form
          className="phone-answer"
          onSubmit={(e) => {
            e.preventDefault();
            if (!clean || unchanged) return;
            send({ type: 'answer', teamId: team.id, text: clean, id: receipt.start() });
            setSentText(clean);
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
          <button className="btn btn-gold btn-big" type="submit" disabled={!clean || unchanged || receipt.pending}>
            {receipt.pending ? 'Sending…' : unchanged ? '✓ Sent' : scene.answered[team.id] ? 'Send this instead' : 'Send answer'}
          </button>
          <p className={`phone-note ${receipt.failed ? 'bad' : ''}`}>
            {receipt.failed
              ? "That didn't reach the TV. Try again."
              : unchanged
                ? 'The TV has it. You can change it until pens down.'
                : scene.answered[team.id] && !receipt.id
                  ? 'Your teammate sent an answer. Sending yours replaces it.'
                  : ' '}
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
