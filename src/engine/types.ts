// Core data types for the game. The engine is pure TypeScript (no React),
// so every rule can be unit-tested on its own.

export interface ClueContent {
  clue: string;
  response: string;
  /** Other forms a judge should accept (alternate spellings, surname only, etc.). */
  alternates: string[];
  /** One-line fun fact shown when the answer is revealed. */
  funFact: string;
}

export interface BoardClue extends ClueContent {
  id: string;
  value: number;
}

export interface BoardCategory {
  id: string;
  title: string;
  /** Ordered from lowest to highest value. */
  clues: BoardClue[];
  /** Emergency replacement clue if one gets thrown out. */
  spare?: ClueContent;
}

export interface BoardRound {
  categories: BoardCategory[];
  /** Clue ids hiding a Golden Ornament (the wager clue). */
  wagerClueIds: string[];
}

export interface FinalContent extends ClueContent {
  category: string;
}

export interface Board {
  version: 1;
  id: string;
  /** Set on ready-made boards, e.g. "Deck the Halls". */
  title?: string;
  createdAt: string;
  /** One round (short game) or two (full game). */
  rounds: BoardRound[];
  final: FinalContent;
  tiebreaker?: FinalContent;
  /** Who the questions were written for (used when writing replacement clues mid-game). */
  audience?: string;
}

export interface Team {
  id: string;
  name: string;
  members: string[];
  color: string;
}

export interface GameConfig {
  teams: Team[];
  /** Seconds to buzz in after buzzing opens. 0 = no timer. */
  buzzSeconds: number;
  /** Seconds to write the Final response. 0 = no timer. */
  finalSeconds: number;
  /** Team that picks the very first clue. */
  firstTeamId: string;
}

export type ClueStage = 'wager' | 'reading' | 'buzzing' | 'answering' | 'done';

export interface Attempt {
  teamId: string;
  correct: boolean;
  delta: number;
}

export interface ActiveClue {
  source: 'board' | 'tiebreaker';
  /** Board clue id; null for the tiebreaker. */
  clueId: string | null;
  categoryId: string | null;
  categoryTitle: string;
  value: number;
  content: ClueContent;
  isWager: boolean;
  wager: number | null;
  stage: ClueStage;
  /** Teams allowed to answer this clue. */
  eligible: string[];
  answeringTeamId: string | null;
  lockedOut: string[];
  attempts: Attempt[];
  /** Whether the correct response is visible on screen. */
  revealed: boolean;
  winnerId: string | null;
  /** Score changes caused by this clue (reverted if it's thrown out). */
  deltas: Record<string, number>;
  controlBefore: string;
}

export type Phase =
  | { kind: 'board' }
  | { kind: 'clue'; clue: ActiveClue }
  | { kind: 'roundEnd' }
  | { kind: 'finalWagers'; eligible: string[]; wagers: Record<string, number> }
  | { kind: 'finalClue'; eligible: string[]; wagers: Record<string, number> }
  | {
      kind: 'finalReveal';
      order: string[];
      wagers: Record<string, number>;
      index: number;
      results: Record<string, boolean>;
    }
  | { kind: 'tie'; teamIds: string[] }
  | { kind: 'gameOver'; winnerIds: string[] };

export interface GameState {
  board: Board;
  config: GameConfig;
  roundIndex: number;
  scores: Record<string, number>;
  controlTeamId: string;
  usedClueIds: string[];
  replacements: Record<string, ClueContent>;
  /** Category ids whose spare clue has been used. */
  sparesUsed: string[];
  tiebreakerUsed: boolean;
  phase: Phase;
}

/**
 * Every change to the game is one of these events. The game state is always
 * rebuilt by replaying the event list, so scores can't drift and Undo is just
 * "drop the last event".
 */
export type GameEvent =
  | { type: 'SELECT_CLUE'; clueId: string }
  | { type: 'SET_WAGER'; amount: number }
  | { type: 'OPEN_BUZZERS' }
  /** `ms`: how quickly a phone buzzed after its ornament lit up (phones only; used for the awards). */
  | { type: 'BUZZ'; teamId: string; ms?: number }
  | { type: 'RULE'; correct: boolean }
  | { type: 'TIME_UP' }
  | { type: 'SHOW_ANSWER' }
  | { type: 'CONTINUE' }
  | { type: 'THROW_OUT' }
  | { type: 'REPLACE_CLUE'; content: ClueContent; spareCategoryId?: string }
  | { type: 'ADJUST_SCORE'; teamId: string; delta: number }
  | { type: 'SET_CONTROL'; teamId: string }
  | { type: 'END_ROUND' }
  | { type: 'NEXT_ROUND' }
  /** Only in games saved before wagers moved to paper; they're now entered with FINAL_RULE. */
  | { type: 'FINAL_WAGER'; teamId: string; amount: number }
  | { type: 'FINAL_SHOW_CLUE' }
  | { type: 'FINAL_START_REVEAL' }
  /** Teams write their Final wager on paper; the host types it in at the reveal, along with the ruling. */
  | { type: 'FINAL_RULE'; teamId: string; correct: boolean; wager?: number }
  | { type: 'FINISH_GAME' }
  | { type: 'START_TIEBREAKER' }
  | { type: 'DECLARE_WINNERS' };
