/*
 * The line between the TV and the phones: a Supabase Realtime channel named
 * after the room code. Messages go through Supabase's servers and nothing is
 * stored there; there are no tables. Only the project's address and its public
 * ("publishable") key are built into the page.
 */
import { RealtimeClient } from '@supabase/realtime-js';

const SUPABASE_URL: string | undefined = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY: string | undefined = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

/** Phone play needs the game's Supabase project, set when the page is built. */
export const PHONES_AVAILABLE = !!SUPABASE_URL && !!SUPABASE_KEY;

export type LinkStatus = 'connecting' | 'live' | 'offline';

/** Who's in the room, by presence key, with what each last said about itself. */
export type Members = Record<string, Record<string, unknown>>;

export interface Link {
  send(event: 'state' | 'phone' | 'hello', payload: unknown): void;
  /** Tells the room about yourself (kept up to date across reconnects). */
  track(meta: Record<string, unknown>): void;
  close(): void;
}

export function openLink(
  room: string,
  me: string,
  on: {
    status?: (s: LinkStatus) => void;
    message?: (event: string, payload: unknown) => void;
    members?: (m: Members) => void;
    /** Called each time the channel (re)joins. */
    joined?: () => void;
  },
): Link {
  // One socket per link, so throwing a link away really starts over (phones
  // that slept can come back with a dead socket that doesn't know it yet).
  const client = new RealtimeClient(`${SUPABASE_URL!.replace(/\/+$/, '').replace(/^http/, 'ws')}/realtime/v1`, {
    params: { apikey: SUPABASE_KEY! },
    heartbeatIntervalMs: 15000,
  });
  const channel = client.channel(`yuletide-${room}`, {
    config: { broadcast: { self: false }, presence: { key: me } },
  });
  let meta: Record<string, unknown> | null = null;
  let closed = false;
  const joined = () => (channel.state as string) === 'joined';

  channel.on('broadcast', { event: '*' }, (msg) => {
    if (!closed) on.message?.(msg.event, msg.payload);
  });
  channel.on('presence', { event: 'sync' }, () => {
    if (closed) return;
    const out: Members = {};
    for (const [key, metas] of Object.entries(channel.presenceState())) {
      const last = metas[metas.length - 1];
      if (last) out[key] = last as Record<string, unknown>;
    }
    on.members?.(out);
  });
  channel.subscribe((status) => {
    if (closed) return;
    if (status === 'SUBSCRIBED') {
      on.status?.('live');
      if (meta) void channel.track(meta);
      on.joined?.();
    } else if (status === 'CLOSED') {
      on.status?.('offline');
    } else {
      on.status?.('connecting');
    }
  });

  return {
    send(event, payload) {
      if (!closed && joined()) void channel.send({ type: 'broadcast', event, payload });
    },
    track(m) {
      meta = m;
      if (!closed && joined()) void channel.track(m);
    },
    close() {
      closed = true;
      void channel.unsubscribe().finally(() => client.disconnect());
    },
  };
}
