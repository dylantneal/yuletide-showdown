import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { encode } from 'uqr';
import type { Team } from '../engine/types';
import { joinSite, joinUrl, shortSite } from '../phones/protocol';
import type { HostRoom } from '../phones/useHostRoom';
import { sfx } from '../sound';
import { IconPhone, StarTopper } from './decor';

/** A QR code drawn as one SVG path (ink on paper, so any phone camera reads it). */
export function Qr({ text, className = '' }: { text: string; className?: string }) {
  const { d, size } = useMemo(() => {
    const qr = encode(text, { ecc: 'M', border: 2 });
    let path = '';
    qr.data.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        if (!row[x]) {
          x++;
          continue;
        }
        const start = x;
        while (x < row.length && row[x]) x++;
        path += `M${start} ${y}h${x - start}v1h${start - x}z`;
      }
    });
    return { d: path, size: qr.size };
  }, [text]);
  return (
    <svg className={`qr ${className}`} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label="Scan to join on your phone">
      <rect width={size} height={size} fill="#fffaf0" />
      <path d={d} fill="#1b140e" />
    </svg>
  );
}

export function phoneCounts(room: HostRoom | null): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const p of room?.players ?? []) if (p.teamId) counts[p.teamId] = (counts[p.teamId] ?? 0) + 1;
  return counts;
}

/** The QR code, the web address and the room code, for the TV. */
export function JoinCard({ room }: { room: HostRoom }) {
  const site = joinSite(window.location);
  return (
    <div className="join-card paper">
      <Qr text={joinUrl(room.code, window.location)} className="join-qr" />
      <div className="join-text">
        <span className="join-small">Scan, or go to</span>
        <span className="join-site">{shortSite(site)}</span>
        <span className="join-small">and enter</span>
        <span className="join-code">{room.code}</span>
      </div>
    </div>
  );
}

/** Who has a phone in hand, team by team. */
export function JoinedTeams({ room, teams }: { room: HostRoom; teams: Team[] }) {
  const counts = phoneCounts(room);
  return (
    <div className="joined-teams">
      {teams.map((t) => (
        <span key={t.id} className={`joined-team ${counts[t.id] ? 'on' : ''}`} style={{ '--team': t.color } as CSSProperties}>
          <b>{t.name}</b>
          <span className="joined-count">
            <IconPhone size={15} /> {counts[t.id] ?? 0}
          </span>
        </span>
      ))}
    </div>
  );
}

/** A sleigh bell each time another phone joins a team. */
function useJoinJingle(room: HostRoom) {
  const joined = room.players.filter((p) => p.teamId).length;
  const before = useRef(joined);
  useEffect(() => {
    if (joined > before.current) sfx.twinkle();
    before.current = joined;
  }, [joined]);
}

/** A small version for the setup screen, so people can grab their phones while the host gets ready. */
export function JoinStrip({ room }: { room: HostRoom }) {
  useJoinJingle(room);
  const site = joinSite(window.location);
  return (
    <div className="join-strip">
      <Qr text={joinUrl(room.code, window.location)} className="join-strip-qr" />
      <div className="join-strip-text">
        <b>Phones can join now.</b>
        <span>
          Scan, or go to <b className="nowrap">{shortSite(site)}</b> and enter <b className="join-strip-code">{room.code}</b>
        </span>
        <RoomStatus room={room} />
      </div>
    </div>
  );
}

export function RoomStatus({ room }: { room: HostRoom }) {
  if (room.status === 'live') return null;
  return (
    <p className="hint center">{room.status === 'connecting' ? 'Connecting to the phone server…' : "Can't reach the phone server. Is the internet on?"}</p>
  );
}

/** Before Round One: everyone grabs a phone. Number keys on the computer still work too. */
export function PhoneLobby({ room, teams, onDone }: { room: HostRoom; teams: Team[]; onDone: () => void }) {
  useJoinJingle(room);
  const counts = phoneCounts(room);
  const everyone = teams.length > 0 && teams.every((t) => counts[t.id]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onDone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDone]);

  return (
    <div className="phone-lobby">
      <StarTopper size={56} />
      <div className="kicker">Your phone is your buzzer</div>
      <JoinCard room={room} />
      <JoinedTeams room={room} teams={teams} />
      <RoomStatus room={room} />
      <p className="lobby-how">
        When the buzzers open, the ornament on your phone lights up: <b>tap it</b>. Too soon and it freezes for a moment.
      </p>
      <button className={`btn btn-gold btn-big ${everyone ? 'ready-pulse' : ''}`} autoFocus onClick={onDone}>
        {everyone ? "Everyone's in. Let's play!" : "Let's play"}
      </button>
    </div>
  );
}
