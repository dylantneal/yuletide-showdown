import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { openLink, type Link, type LinkStatus } from './link';
import { LOBBY, type PhoneView } from './protocol';

export interface PhonePlayer {
  id: string;
  teamId: string | null;
}

/** The TV's side of the room: it tells the phones what's happening and hears them back. */
export interface HostRoom {
  code: string;
  status: LinkStatus;
  players: PhonePlayer[];
  publish: (view: PhoneView) => void;
  listen: (handler: (msg: unknown) => void) => () => void;
}

const HEARTBEAT_MS = 4000;

export function useHostRoom(enabled: boolean, code: string): HostRoom | null {
  const [status, setStatus] = useState<LinkStatus>('connecting');
  const [players, setPlayers] = useState<PhonePlayer[]>([]);
  const link = useRef<Link | null>(null);
  const view = useRef<PhoneView>(LOBBY);
  const sent = useRef('');
  const handlers = useRef(new Set<(msg: unknown) => void>());

  useEffect(() => {
    if (!enabled) return;
    setStatus('connecting');
    const send = () => {
      sent.current = JSON.stringify(view.current);
      l.send('state', view.current);
    };
    const l = openLink(code, 'host', {
      status: setStatus,
      message: (event, payload) => {
        if (event === 'hello') send();
        else if (event === 'phone') for (const h of handlers.current) h(payload);
      },
      members: (m) =>
        setPlayers(
          Object.entries(m)
            .filter(([key]) => key !== 'host')
            .map(([id, meta]) => ({ id, teamId: typeof meta.teamId === 'string' ? meta.teamId : null })),
        ),
      joined: send,
    });
    l.track({ host: true });
    link.current = l;
    // A steady beat lets phones that slept or missed a message catch up.
    const beat = window.setInterval(send, HEARTBEAT_MS);
    return () => {
      window.clearInterval(beat);
      l.close();
      link.current = null;
      setPlayers([]);
    };
  }, [enabled, code]);

  const publish = useCallback((v: PhoneView) => {
    view.current = v;
    const json = JSON.stringify(v);
    if (json === sent.current) return;
    sent.current = json;
    link.current?.send('state', v);
  }, []);

  const listen = useCallback((handler: (msg: unknown) => void) => {
    handlers.current.add(handler);
    return () => {
      handlers.current.delete(handler);
    };
  }, []);

  return useMemo(() => (enabled ? { code, status, players, publish, listen } : null), [enabled, code, status, players, publish, listen]);
}
