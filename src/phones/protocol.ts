/*
 * What the TV tells the phones, and what the phones can send back.
 *
 * The TV stays in charge. Phones only ever get a "view" of the game made for
 * them (never a correct answer), and everything a phone sends is checked
 * against the real game before it counts.
 */
import { wagerLimits } from '../engine/engine';
import type { ActiveClue, GameEvent, GameState } from '../engine/types';

export interface PhoneTeam {
  id: string;
  name: string;
  color: string;
  members: string[];
  score: number;
}

export type PhoneScene =
  | { kind: 'lobby' }
  | { kind: 'board'; pickerId: string }
  /** A Golden Ornament: the team that found it names its wager. */
  | { kind: 'wager'; key: string; teamId: string; category: string; min: number; max: number }
  | {
      kind: 'clue';
      key: string;
      category: string;
      value: number;
      golden: boolean;
      tiebreak: boolean;
      stage: 'reading' | 'buzzing' | 'answering' | 'done';
      eligible: string[];
      lockedOut: string[];
      answeringId: string | null;
      winnerId: string | null;
    }
  | { kind: 'roundEnd' }
  /** `locked` maps a team to the receipt of the wager the TV is holding for it. */
  | { kind: 'finalWagers'; category: string; eligible: string[]; max: Record<string, number>; locked: Record<string, string> }
  | { kind: 'finalClue'; category: string; clue: string; eligible: string[]; locked: Record<string, string>; answered: Record<string, string> }
  | { kind: 'finalReveal'; eligible: string[]; results: Record<string, boolean> }
  | { kind: 'tie'; teamIds: string[] }
  | { kind: 'gameOver'; winnerIds: string[] };

export interface PhoneView {
  round: string;
  teams: PhoneTeam[];
  scene: PhoneScene;
}

/** Each wager or answer carries a random id; the TV echoes it back as the receipt. */
export type PhoneMessage =
  | { type: 'buzz'; teamId: string; key: string }
  | { type: 'wager'; teamId: string; key: string; amount: number; id: string }
  | { type: 'answer'; teamId: string; text: string; id: string };

/** Final wagers and answers sent from phones, kept with the saved game until the reveal. */
export interface PhoneInbox {
  wagers: Record<string, { amount: number; id: string }>;
  answers: Record<string, { text: string; id: string }>;
}

export const EMPTY_INBOX: PhoneInbox = { wagers: {}, answers: {} };
export const LOBBY: PhoneView = { round: '', teams: [], scene: { kind: 'lobby' } };
export const FINAL_KEY = 'final';
export const MAX_ANSWER = 120;

const NUMBER_WORDS = ['One', 'Two', 'Three'];

export function clueKey(clue: ActiveClue): string {
  return clue.clueId ?? 'tiebreaker';
}

function roundName(state: GameState): string {
  const p = state.phase;
  if (p.kind === 'finalWagers' || p.kind === 'finalClue' || p.kind === 'finalReveal') return 'Final Round';
  if (p.kind === 'tie' || (p.kind === 'clue' && p.clue.source === 'tiebreaker')) return 'Tiebreaker';
  if (p.kind === 'gameOver') return 'Merry Christmas';
  return `Round ${NUMBER_WORDS[state.roundIndex] ?? state.roundIndex + 1}`;
}

function receipts<T extends { id: string }>(eligible: string[], from: Record<string, T>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of eligible) if (from[id]) out[id] = from[id].id;
  return out;
}

/** The game as the phones see it. Never includes a correct answer. */
export function phoneView(state: GameState, inbox: PhoneInbox = EMPTY_INBOX): PhoneView {
  const teams = state.config.teams.map((t) => ({
    id: t.id,
    name: t.name,
    color: t.color,
    members: t.members,
    score: state.scores[t.id] ?? 0,
  }));
  return { round: roundName(state), teams, scene: sceneFor(state, inbox) };
}

function sceneFor(state: GameState, inbox: PhoneInbox): PhoneScene {
  const p = state.phase;
  const final = state.board.final;
  switch (p.kind) {
    case 'board':
      return { kind: 'board', pickerId: state.controlTeamId };
    case 'clue': {
      const c = p.clue;
      if (c.stage === 'wager') {
        const teamId = c.eligible[0];
        return { kind: 'wager', key: clueKey(c), teamId, category: c.categoryTitle, ...wagerLimits(state, teamId) };
      }
      return {
        kind: 'clue',
        key: clueKey(c),
        category: c.categoryTitle,
        value: c.isWager ? (c.wager ?? 0) : c.value,
        golden: c.isWager,
        tiebreak: c.source === 'tiebreaker',
        stage: c.stage,
        eligible: c.eligible,
        lockedOut: c.lockedOut,
        answeringId: c.answeringTeamId,
        winnerId: c.winnerId,
      };
    }
    case 'roundEnd':
      return { kind: 'roundEnd' };
    case 'finalWagers':
      return {
        kind: 'finalWagers',
        category: final.category,
        eligible: p.eligible,
        max: Object.fromEntries(p.eligible.map((id) => [id, Math.max(0, state.scores[id] ?? 0)])),
        locked: receipts(p.eligible, inbox.wagers),
      };
    case 'finalClue':
      return {
        kind: 'finalClue',
        category: final.category,
        clue: final.clue,
        eligible: p.eligible,
        locked: receipts(p.eligible, inbox.wagers),
        answered: receipts(p.eligible, inbox.answers),
      };
    case 'finalReveal':
      return {
        kind: 'finalReveal',
        eligible: p.order,
        results: Object.fromEntries(p.order.slice(0, p.index).map((id) => [id, !!p.results[id]])),
      };
    case 'tie':
      return { kind: 'tie', teamIds: p.teamIds };
    case 'gameOver':
      return { kind: 'gameOver', winnerIds: p.winnerIds };
  }
}

/**
 * Checks a message from a phone against the real game. Returns the game event
 * it stands for, or the updated inbox, or nothing if it doesn't count (too
 * late, wrong team, out of range…). Phones are never trusted.
 */
export function handlePhoneMessage(state: GameState, inbox: PhoneInbox, msg: unknown): { event?: GameEvent; inbox?: PhoneInbox } {
  if (!msg || typeof msg !== 'object') return {};
  const m = msg as Record<string, unknown>;
  const teamId = typeof m.teamId === 'string' ? m.teamId : '';
  if (!state.config.teams.some((t) => t.id === teamId)) return {};
  const id = typeof m.id === 'string' ? m.id.slice(0, 24) : '';
  const p = state.phase;

  if (m.type === 'buzz') {
    if (p.kind !== 'clue' || p.clue.stage !== 'buzzing' || m.key !== clueKey(p.clue)) return {};
    if (!p.clue.eligible.includes(teamId) || p.clue.lockedOut.includes(teamId)) return {};
    return { event: { type: 'BUZZ', teamId } };
  }

  if (m.type === 'wager') {
    const amount = m.amount;
    if (typeof amount !== 'number' || !Number.isInteger(amount)) return {};
    if (m.key === FINAL_KEY) {
      if (p.kind !== 'finalWagers' || !p.eligible.includes(teamId) || !id) return {};
      if (amount < 0 || amount > Math.max(0, state.scores[teamId] ?? 0)) return {};
      return { inbox: { ...inbox, wagers: { ...inbox.wagers, [teamId]: { amount, id } } } };
    }
    if (p.kind !== 'clue' || p.clue.stage !== 'wager' || m.key !== clueKey(p.clue) || p.clue.eligible[0] !== teamId) return {};
    const { min, max } = wagerLimits(state, teamId);
    if (amount < min || amount > max) return {};
    return { event: { type: 'SET_WAGER', amount } };
  }

  if (m.type === 'answer') {
    if (p.kind !== 'finalClue' || !p.eligible.includes(teamId) || typeof m.text !== 'string' || !id) return {};
    const text = m.text.replace(/\s+/g, ' ').trim().slice(0, MAX_ANSWER);
    const answers = { ...inbox.answers };
    if (text) answers[teamId] = { text, id };
    else delete answers[teamId];
    return { inbox: { ...inbox, answers } };
  }

  return {};
}

// ---------------- room codes and the join link ----------------

/** No vowels (so no rude words) and nothing that looks like a number. */
const CODE_LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';

export function makeRoomCode(rand: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 4; i++) code += CODE_LETTERS[Math.floor(rand() * CODE_LETTERS.length) % CODE_LETTERS.length];
  return code;
}

export function normalizeCode(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 4);
}

/** Where phones go to join: this site, unless it's a local copy phones can't reach. */
export const PUBLIC_SITE = 'https://yuletide-showdown.vercel.app/';

type Where = Pick<Location, 'protocol' | 'hostname' | 'origin' | 'pathname'>;

export function joinSite(where: Where): string {
  const local = ['localhost', '127.0.0.1', '[::1]', ''].includes(where.hostname) || where.hostname.endsWith('.localhost');
  if ((where.protocol === 'https:' || where.protocol === 'http:') && !local) {
    return where.origin + where.pathname.replace(/[^/]*$/, '');
  }
  return PUBLIC_SITE;
}

export function joinUrl(code: string, where: Where): string {
  return `${joinSite(where)}?join=${code}`;
}

/** "yuletide-showdown.vercel.app", for people typing it in. */
export function shortSite(site: string): string {
  return site.replace(/^https?:\/\//, '').replace(/\/$/, '');
}
