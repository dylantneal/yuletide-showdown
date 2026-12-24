/*
 * What the TV tells the phones, and what the phones can send back.
 *
 * The TV stays in charge. Phones only ever get a "view" of the game made for
 * them (an answer only once it's showing on the TV), and everything a phone
 * sends is checked against the real game before it counts.
 */
import type { Award } from '../awards';
import { wagerLimits } from '../engine/engine';
import type { ActiveClue, GameEvent, GameState, Team } from '../engine/types';

export interface PhoneTeam {
  id: string;
  name: string;
  color: string;
  members: string[];
  score: number;
}

/** One present on the board, for the team picking from its phone. */
export interface PhoneCell {
  id: string;
  value: number;
  /** Still wrapped. */
  open: boolean;
}

export interface PhoneCategory {
  title: string;
  cells: PhoneCell[];
}

/** How quickly a phone buzzed, in milliseconds after its ornament lit up (null if it didn't say). */
export interface BuzzTime {
  teamId: string;
  ms: number | null;
}

/** One buzz race, settled: the times, quickest first. */
export interface RaceResult {
  turn: string;
  times: BuzzTime[];
}

/** An answer typed on the answering team's phone. */
export interface TypedAnswer {
  turn: string;
  teamId: string;
  text: string;
  id: string;
}

export interface ClueAttempt {
  teamId: string;
  correct: boolean;
  delta: number;
}

export type PhoneScene =
  /** Before the game, or the TV's join screen: pick a team and get ready. */
  | { kind: 'lobby' }
  /** The TV is introducing a round. */
  | { kind: 'intro'; title: string }
  | { kind: 'board'; pickerId: string; board: PhoneCategory[] }
  /** A Golden Ornament: the team that found it names its wager. */
  | { kind: 'wager'; key: string; teamId: string; category: string; min: number; max: number }
  | {
      kind: 'clue';
      key: string;
      /** This buzz race (and answer turn). It changes after each wrong answer. */
      turn: string;
      category: string;
      value: number;
      golden: boolean;
      tiebreak: boolean;
      stage: 'reading' | 'buzzing' | 'answering' | 'done';
      eligible: string[];
      lockedOut: string[];
      answeringId: string | null;
      winnerId: string | null;
      attempts: ClueAttempt[];
      /** How quickly each phone buzzed in this race, quickest first. */
      times: BuzzTime[];
      /** The answer the answering team typed on a phone, if it did. */
      typed: { id: string; text: string } | null;
      /** Only once the answer is showing on the TV. */
      answer: string | null;
      funFact: string | null;
      /** Who picks next, and (once the clue is over) the presents left to choose from. */
      pickerId: string;
      board: PhoneCategory[] | null;
    }
  | { kind: 'roundEnd' }
  /** `locked` maps a team to the receipt of the wager the TV is holding for it. */
  | { kind: 'finalWagers'; category: string; eligible: string[]; max: Record<string, number>; locked: Record<string, string> }
  | { kind: 'finalClue'; category: string; clue: string; eligible: string[]; locked: Record<string, string>; answered: Record<string, string> }
  | { kind: 'finalReveal'; eligible: string[]; results: Record<string, boolean>; answer: string | null }
  | { kind: 'tie'; teamIds: string[] }
  | { kind: 'gameOver'; winnerIds: string[]; awards: Award[] };

export interface PhoneView {
  round: string;
  teams: PhoneTeam[];
  scene: PhoneScene;
}

/** Each wager or answer carries a random id; the TV echoes it back as the receipt. */
export type PhoneMessage =
  | { type: 'buzz'; teamId: string; turn: string; ms: number | null }
  | { type: 'pick'; teamId: string; clueId: string }
  | { type: 'wager'; teamId: string; key: string; amount: number; id: string }
  /** With a turn, an answer to the clue in play; without one, the Final answer. */
  | { type: 'answer'; teamId: string; text: string; id: string; turn?: string };

/** Final wagers and answers sent from phones, kept with the saved game until the reveal. */
export interface PhoneInbox {
  wagers: Record<string, { amount: number; id: string }>;
  answers: Record<string, { text: string; id: string }>;
}

/** What the TV is showing while the game sits on the board (the game itself can't tell). */
export type BoardScreen = 'lobby' | 'intro' | null;

/** Things the TV knows that aren't part of the game's rules. */
export interface ViewExtras {
  screen?: BoardScreen;
  race?: RaceResult | null;
  typed?: TypedAnswer | null;
  awards?: Award[];
}

/** What a phone's message turns into on the TV. */
export type PhoneAction =
  | { kind: 'none' }
  | { kind: 'event'; event: GameEvent }
  | { kind: 'inbox'; inbox: PhoneInbox }
  | { kind: 'buzz'; teamId: string; turn: string; ms: number | null }
  /** `afterClue`: picked while the last answer was still on screen, so go back to the board first. */
  | { kind: 'pick'; clueId: string; afterClue: boolean }
  | { kind: 'typed'; answer: TypedAnswer };

export const EMPTY_INBOX: PhoneInbox = { wagers: {}, answers: {} };
export const LOBBY: PhoneView = { round: '', teams: [], scene: { kind: 'lobby' } };
export const FINAL_KEY = 'final';
export const MAX_ANSWER = 120;
/** No human reacts this slowly, so anything bigger is junk. */
const MAX_BUZZ_MS = 60_000;

const NUMBER_WORDS = ['One', 'Two', 'Three'];

export function clueKey(clue: ActiveClue): string {
  return clue.clueId ?? 'tiebreaker';
}

/** A short fingerprint of a clue's wording, so a swapped-in clue starts fresh. */
function fingerprint(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** Names one buzz race and the answer that follows it. */
export function turnKey(clue: ActiveClue): string {
  return `${clueKey(clue)}:${clue.lockedOut.length}:${fingerprint(clue.content.clue)}`;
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

function phoneTeams(teams: Team[], scores: Record<string, number>): PhoneTeam[] {
  return teams.map((t) => ({ id: t.id, name: t.name, color: t.color, members: t.members, score: scores[t.id] ?? 0 }));
}

/** The setup screen's teams, so phones can pick one before the game starts. */
export function lobbyView(teams: Team[]): PhoneView {
  const named = teams.filter((t) => t.name.trim());
  return { round: '', teams: phoneTeams(named, {}), scene: { kind: 'lobby' } };
}

/** The presents for the picking team, with `exclude` (the clue just played) counted as opened. */
function phoneBoard(state: GameState, exclude: string | null = null): PhoneCategory[] {
  const round = state.board.rounds[state.roundIndex];
  return round.categories.map((c) => ({
    title: c.title,
    cells: c.clues.map((q) => ({ id: q.id, value: q.value, open: !state.usedClueIds.includes(q.id) && q.id !== exclude })),
  }));
}

/** The game as the phones see it. An answer appears only once it's on the TV. */
export function phoneView(state: GameState, inbox: PhoneInbox = EMPTY_INBOX, extras: ViewExtras = {}): PhoneView {
  return { round: roundName(state), teams: phoneTeams(state.config.teams, state.scores), scene: sceneFor(state, inbox, extras) };
}

function sceneFor(state: GameState, inbox: PhoneInbox, extras: ViewExtras): PhoneScene {
  const p = state.phase;
  const final = state.board.final;
  switch (p.kind) {
    case 'board':
      if (extras.screen === 'lobby') return { kind: 'lobby' };
      if (extras.screen === 'intro') return { kind: 'intro', title: roundName(state) };
      return { kind: 'board', pickerId: state.controlTeamId, board: phoneBoard(state) };
    case 'clue': {
      const c = p.clue;
      if (c.stage === 'wager') {
        const teamId = c.eligible[0];
        return { kind: 'wager', key: clueKey(c), teamId, category: c.categoryTitle, ...wagerLimits(state, teamId) };
      }
      const turn = turnKey(c);
      const typed = extras.typed && extras.typed.turn === turn && c.stage === 'answering' ? extras.typed : null;
      const next = c.stage === 'done' && c.source === 'board' ? phoneBoard(state, c.clueId) : null;
      return {
        kind: 'clue',
        key: clueKey(c),
        turn,
        category: c.categoryTitle,
        value: c.isWager ? (c.wager ?? 0) : c.value,
        golden: c.isWager,
        tiebreak: c.source === 'tiebreaker',
        stage: c.stage,
        eligible: c.eligible,
        lockedOut: c.lockedOut,
        answeringId: c.answeringTeamId,
        winnerId: c.winnerId,
        attempts: c.attempts.map((a) => ({ teamId: a.teamId, correct: a.correct, delta: a.delta })),
        times: extras.race && extras.race.turn === turn ? extras.race.times : [],
        typed: typed ? { id: typed.id, text: typed.text } : null,
        answer: c.revealed ? c.content.response : null,
        funFact: c.revealed && c.content.funFact ? c.content.funFact : null,
        pickerId: state.controlTeamId,
        board: next && next.some((cat) => cat.cells.some((cell) => cell.open)) ? next : null,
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
        // The TV shows the answer once every team has been revealed.
        answer: p.index >= p.order.length ? final.response : null,
      };
    case 'tie':
      return { kind: 'tie', teamIds: p.teamIds };
    case 'gameOver':
      return { kind: 'gameOver', winnerIds: p.winnerIds, awards: extras.awards ?? [] };
  }
}

function inRound(state: GameState, clueId: string): boolean {
  return state.board.rounds[state.roundIndex].categories.some((c) => c.clues.some((q) => q.id === clueId));
}

function cleanText(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, MAX_ANSWER);
}

/**
 * Checks a message from a phone against the real game, and says what it
 * stands for: a game event, a buzz for the race, a present picked, a typed
 * answer, or a Final wager or answer for the inbox. Anything that doesn't
 * count (too late, wrong team, out of range…) is `none`. Phones are never
 * trusted.
 */
export function handlePhoneMessage(
  state: GameState,
  inbox: PhoneInbox,
  msg: unknown,
  ctx: { screen?: BoardScreen; typed?: TypedAnswer | null } = {},
): PhoneAction {
  const none: PhoneAction = { kind: 'none' };
  if (!msg || typeof msg !== 'object') return none;
  const m = msg as Record<string, unknown>;
  const teamId = typeof m.teamId === 'string' ? m.teamId : '';
  if (!state.config.teams.some((t) => t.id === teamId)) return none;
  const id = typeof m.id === 'string' ? m.id.slice(0, 24) : '';
  const p = state.phase;

  if (m.type === 'buzz') {
    if (p.kind !== 'clue' || p.clue.stage !== 'buzzing' || m.turn !== turnKey(p.clue)) return none;
    if (!p.clue.eligible.includes(teamId) || p.clue.lockedOut.includes(teamId)) return none;
    const ms = typeof m.ms === 'number' && Number.isFinite(m.ms) && m.ms >= 0 && m.ms <= MAX_BUZZ_MS ? Math.round(m.ms) : null;
    return { kind: 'buzz', teamId, turn: m.turn, ms };
  }

  if (m.type === 'pick') {
    const clueId = typeof m.clueId === 'string' ? m.clueId : '';
    if (ctx.screen || teamId !== state.controlTeamId || !inRound(state, clueId) || state.usedClueIds.includes(clueId)) return none;
    if (p.kind === 'board') return { kind: 'pick', clueId, afterClue: false };
    if (p.kind === 'clue' && p.clue.source === 'board' && p.clue.stage === 'done' && p.clue.clueId !== clueId) {
      return { kind: 'pick', clueId, afterClue: true };
    }
    return none;
  }

  if (m.type === 'wager') {
    const amount = m.amount;
    if (typeof amount !== 'number' || !Number.isInteger(amount)) return none;
    if (m.key === FINAL_KEY) {
      if (p.kind !== 'finalWagers' || !p.eligible.includes(teamId) || !id) return none;
      if (amount < 0 || amount > Math.max(0, state.scores[teamId] ?? 0)) return none;
      return { kind: 'inbox', inbox: { ...inbox, wagers: { ...inbox.wagers, [teamId]: { amount, id } } } };
    }
    if (p.kind !== 'clue' || p.clue.stage !== 'wager' || m.key !== clueKey(p.clue) || p.clue.eligible[0] !== teamId) return none;
    const { min, max } = wagerLimits(state, teamId);
    if (amount < min || amount > max) return none;
    return { kind: 'event', event: { type: 'SET_WAGER', amount } };
  }

  if (m.type === 'answer') {
    if (typeof m.text !== 'string' || !id) return none;
    const text = cleanText(m.text);
    if (typeof m.turn === 'string') {
      // An answer to the clue in play: only from the team answering, once per turn.
      if (p.kind !== 'clue' || p.clue.stage !== 'answering' || p.clue.answeringTeamId !== teamId) return none;
      if (m.turn !== turnKey(p.clue) || !text || ctx.typed?.turn === m.turn) return none;
      return { kind: 'typed', answer: { turn: m.turn, teamId, text, id } };
    }
    if (p.kind !== 'finalClue' || !p.eligible.includes(teamId)) return none;
    const answers = { ...inbox.answers };
    if (text) answers[teamId] = { text, id };
    else delete answers[teamId];
    return { kind: 'inbox', inbox: { ...inbox, answers } };
  }

  return none;
}

/** Teams with a phone in the room that haven't locked in their Final wager yet. */
export function teamsStillWagering(eligible: string[], inbox: PhoneInbox, phonesByTeam: Record<string, number>): string[] {
  return eligible.filter((id) => (phonesByTeam[id] ?? 0) > 0 && !inbox.wagers[id]);
}

/** Settles a buzz race: the quickest reaction wins; phones that didn't say how fast go last, in the order they arrived. */
export function settleRace(turn: string, entries: BuzzTime[]): RaceResult {
  const ranked = entries
    .map((e, arrival) => ({ e, arrival }))
    .sort((a, b) => (a.e.ms ?? Infinity) - (b.e.ms ?? Infinity) || a.arrival - b.arrival)
    .map(({ e }) => e);
  return { turn, times: ranked };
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
