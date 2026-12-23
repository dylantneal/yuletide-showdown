import type {
  ActiveClue,
  Board,
  BoardCategory,
  BoardClue,
  ClueContent,
  ClueStage,
  GameConfig,
  GameEvent,
  GameState,
  Phase,
} from './types';

/** Thrown when an event isn't allowed by the rules in the current state. */
export class RuleError extends Error {}

function fail(message: string): never {
  throw new RuleError(message);
}

export const MIN_WAGER = 5;

// ---------------------------------------------------------------------------
// Creating and replaying games
// ---------------------------------------------------------------------------

export function createGame(board: Board, config: GameConfig): GameState {
  if (config.teams.length === 0) fail('Add at least one team');
  if (!config.teams.some((t) => t.id === config.firstTeamId)) fail('First team must be one of the teams');
  return {
    board,
    config,
    roundIndex: 0,
    scores: Object.fromEntries(config.teams.map((t) => [t.id, 0])),
    controlTeamId: config.firstTeamId,
    usedClueIds: [],
    replacements: {},
    sparesUsed: [],
    tiebreakerUsed: false,
    phase: { kind: 'board' },
  };
}

/**
 * Rebuilds the game from its event log. Stops at the first event that isn't
 * valid (which should never happen) so a damaged save still loads.
 */
export function replay(
  board: Board,
  config: GameConfig,
  events: GameEvent[],
): { state: GameState; applied: number } {
  let state = createGame(board, config);
  let applied = 0;
  for (const event of events) {
    const result = tryApply(state, event);
    if (!result.ok) break;
    state = result.state;
    applied++;
  }
  return { state, applied };
}

export function tryApply(
  state: GameState,
  event: GameEvent,
): { ok: true; state: GameState } | { ok: false; error: string } {
  try {
    return { ok: true, state: applyEvent(state, event) };
  } catch (err) {
    if (err instanceof RuleError) return { ok: false, error: err.message };
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Read-only helpers (used by the UI too)
// ---------------------------------------------------------------------------

export function teamIds(state: GameState): string[] {
  return state.config.teams.map((t) => t.id);
}

export function teamName(state: GameState, teamId: string | null | undefined): string {
  return state.config.teams.find((t) => t.id === teamId)?.name ?? 'Unknown team';
}

export function findBoardClue(
  board: Board,
  roundIndex: number,
  clueId: string,
): { category: BoardCategory; clue: BoardClue; row: number } | null {
  const round = board.rounds[roundIndex];
  if (!round) return null;
  for (const category of round.categories) {
    const row = category.clues.findIndex((c) => c.id === clueId);
    if (row >= 0) return { category, clue: category.clues[row], row };
  }
  return null;
}

export function clueContent(state: GameState, clue: BoardClue): ClueContent {
  return state.replacements[clue.id] ?? clue;
}

export function roundTopValue(board: Board, roundIndex: number): number {
  const round = board.rounds[roundIndex];
  return Math.max(0, ...round.categories.flatMap((c) => c.clues.map((q) => q.value)));
}

/** Golden Ornament limits: $5 up to your score, or the round's top value if that's higher. */
export function wagerLimits(state: GameState, teamId: string): { min: number; max: number } {
  return {
    min: MIN_WAGER,
    max: Math.max(state.scores[teamId] ?? 0, roundTopValue(state.board, state.roundIndex)),
  };
}

/** Only teams with more than $0 play the Final. */
export function finalEligibleIds(state: GameState): string[] {
  return teamIds(state).filter((id) => state.scores[id] > 0);
}

export function remainingClueIds(state: GameState): string[] {
  const round = state.board.rounds[state.roundIndex];
  return round.categories
    .flatMap((c) => c.clues.map((q) => q.id))
    .filter((id) => !state.usedClueIds.includes(id));
}

export function isLastRound(state: GameState): boolean {
  return state.roundIndex >= state.board.rounds.length - 1;
}

export function leaders(state: GameState): string[] {
  const ids = teamIds(state);
  const top = Math.max(...ids.map((id) => state.scores[id]));
  return ids.filter((id) => state.scores[id] === top);
}

function lowestScoringTeam(state: GameState): string {
  // First team in seating order wins ties, so the result is deterministic.
  let best = state.config.teams[0].id;
  for (const t of state.config.teams) {
    if (state.scores[t.id] < state.scores[best]) best = t.id;
  }
  return best;
}

// ---------------------------------------------------------------------------
// The rules
// ---------------------------------------------------------------------------

function clone(state: GameState): GameState {
  return {
    ...state,
    scores: { ...state.scores },
    usedClueIds: [...state.usedClueIds],
    replacements: { ...state.replacements },
    sparesUsed: [...state.sparesUsed],
    phase: structuredClone(state.phase),
  };
}

function activeClue(phase: Phase, ...stages: ClueStage[]): ActiveClue {
  if (phase.kind !== 'clue') fail('No clue is in play');
  if (!stages.includes(phase.clue.stage)) fail(`Not allowed while the clue is in the "${phase.clue.stage}" stage`);
  return phase.clue;
}

function afterClue(state: GameState): Phase {
  return remainingClueIds(state).length === 0 ? { kind: 'roundEnd' } : { kind: 'board' };
}

function revertClueScoring(state: GameState, clue: ActiveClue) {
  for (const [teamId, delta] of Object.entries(clue.deltas)) {
    state.scores[teamId] -= delta;
  }
  state.controlTeamId = clue.controlBefore;
}

function endOfGamePhase(state: GameState): Phase {
  const top = leaders(state);
  return top.length > 1 ? { kind: 'tie', teamIds: top } : { kind: 'gameOver', winnerIds: top };
}

function requireTeam(state: GameState, teamId: string) {
  if (!(teamId in state.scores)) fail('Unknown team');
}

export function applyEvent(state: GameState, event: GameEvent): GameState {
  const s = clone(state);
  const p = s.phase;

  switch (event.type) {
    case 'SELECT_CLUE': {
      if (p.kind !== 'board') fail('Not picking a clue right now');
      if (s.usedClueIds.includes(event.clueId)) fail('That clue has already been played');
      const found = findBoardClue(s.board, s.roundIndex, event.clueId) ?? fail('No such clue on this board');
      const isWager = s.board.rounds[s.roundIndex].wagerClueIds.includes(event.clueId);
      s.phase = {
        kind: 'clue',
        clue: {
          source: 'board',
          clueId: event.clueId,
          categoryId: found.category.id,
          categoryTitle: found.category.title,
          value: found.clue.value,
          content: clueContent(s, found.clue),
          isWager,
          wager: null,
          stage: isWager ? 'wager' : 'reading',
          eligible: isWager ? [s.controlTeamId] : teamIds(s),
          answeringTeamId: null,
          lockedOut: [],
          attempts: [],
          revealed: false,
          winnerId: null,
          deltas: {},
          controlBefore: s.controlTeamId,
        },
      };
      return s;
    }

    case 'SET_WAGER': {
      const c = activeClue(p, 'wager');
      const teamId = c.eligible[0];
      const { min, max } = wagerLimits(s, teamId);
      if (!Number.isInteger(event.amount) || event.amount < min || event.amount > max) {
        fail(`Wager must be a whole number from $${min} to $${max}`);
      }
      c.wager = event.amount;
      c.stage = 'answering';
      c.answeringTeamId = teamId;
      return s;
    }

    case 'OPEN_BUZZERS': {
      activeClue(p, 'reading').stage = 'buzzing';
      return s;
    }

    case 'BUZZ': {
      const c = activeClue(p, 'buzzing');
      if (!c.eligible.includes(event.teamId)) fail('That team is not playing this clue');
      if (c.lockedOut.includes(event.teamId)) fail('That team already had a turn on this clue');
      c.stage = 'answering';
      c.answeringTeamId = event.teamId;
      return s;
    }

    case 'RULE': {
      const c = activeClue(p, 'answering');
      const teamId = c.answeringTeamId ?? fail('Nobody is answering');
      const amount = c.isWager ? (c.wager ?? 0) : c.value;
      const delta = c.source === 'board' ? (event.correct ? amount : -amount) : 0;
      s.scores[teamId] += delta;
      if (delta !== 0) c.deltas[teamId] = (c.deltas[teamId] ?? 0) + delta;
      c.attempts.push({ teamId, correct: event.correct, delta });
      c.answeringTeamId = null;

      if (event.correct) {
        c.winnerId = teamId;
        c.stage = 'done';
        c.revealed = true;
        if (c.source === 'board') s.controlTeamId = teamId;
        return s;
      }

      c.lockedOut.push(teamId);
      const everyoneTried = c.eligible.every((id) => c.lockedOut.includes(id));
      // A wrong answer on a Golden Ornament ends it; so does a wrong answer once
      // the response is already on screen, or when nobody is left to buzz.
      if (c.isWager || c.revealed || everyoneTried) {
        c.stage = 'done';
        c.revealed = true;
      } else {
        c.stage = 'buzzing';
      }
      return s;
    }

    case 'TIME_UP': {
      const c = activeClue(p, 'buzzing');
      c.stage = 'done';
      c.revealed = true;
      return s;
    }

    case 'SHOW_ANSWER': {
      const c = activeClue(p, 'reading', 'buzzing', 'answering');
      c.revealed = true;
      // With nobody answering, revealing ends the clue. Mid-answer, the
      // operator can still rule on the response after seeing it.
      if (c.stage !== 'answering') c.stage = 'done';
      return s;
    }

    case 'CONTINUE': {
      const c = activeClue(p, 'done');
      if (c.source === 'tiebreaker') {
        s.phase = { kind: 'gameOver', winnerIds: c.winnerId ? [c.winnerId] : [...c.eligible] };
        return s;
      }
      s.usedClueIds.push(c.clueId!);
      s.phase = afterClue(s);
      return s;
    }

    case 'THROW_OUT': {
      if (p.kind !== 'clue' || p.clue.source !== 'board') fail('No board clue to throw out');
      revertClueScoring(s, p.clue);
      s.usedClueIds.push(p.clue.clueId!);
      s.phase = afterClue(s);
      return s;
    }

    case 'REPLACE_CLUE': {
      if (p.kind !== 'clue') fail('No clue to replace');
      const c = p.clue;
      if (event.spareCategoryId) {
        if (s.sparesUsed.includes(event.spareCategoryId)) fail('That spare clue was already used');
        s.sparesUsed.push(event.spareCategoryId);
      }
      if (c.source === 'board') {
        revertClueScoring(s, c);
        s.replacements[c.clueId!] = event.content;
      }
      c.content = event.content;
      c.lockedOut = [];
      c.attempts = [];
      c.revealed = false;
      c.winnerId = null;
      c.deltas = {};
      if (c.isWager && c.wager !== null) {
        c.stage = 'answering';
        c.answeringTeamId = c.eligible[0];
      } else {
        c.stage = c.isWager ? 'wager' : 'reading';
        c.answeringTeamId = null;
      }
      return s;
    }

    case 'ADJUST_SCORE': {
      requireTeam(s, event.teamId);
      if (!Number.isInteger(event.delta) || event.delta === 0) fail('Enter a whole-dollar amount');
      s.scores[event.teamId] += event.delta;
      return s;
    }

    case 'SET_CONTROL': {
      requireTeam(s, event.teamId);
      if (p.kind !== 'board' && p.kind !== 'roundEnd') fail('You can only change who picks between clues');
      s.controlTeamId = event.teamId;
      return s;
    }

    case 'END_ROUND': {
      if (p.kind !== 'board') fail('Finish the current clue first');
      s.phase = { kind: 'roundEnd' };
      return s;
    }

    case 'NEXT_ROUND': {
      if (p.kind !== 'roundEnd') fail('The round is not over');
      if (!isLastRound(s)) {
        s.roundIndex++;
        // Lowest score picks first in the second round, as on the show.
        s.controlTeamId = lowestScoringTeam(s);
        s.phase = { kind: 'board' };
        return s;
      }
      const eligible = finalEligibleIds(s);
      s.phase = eligible.length === 0 ? endOfGamePhase(s) : { kind: 'finalWagers', eligible, wagers: {} };
      return s;
    }

    case 'FINAL_WAGER': {
      if (p.kind !== 'finalWagers') fail('Not taking Final wagers right now');
      if (!p.eligible.includes(event.teamId)) fail('That team is not in the Final');
      const max = s.scores[event.teamId];
      if (!Number.isInteger(event.amount) || event.amount < 0 || event.amount > max) {
        fail(`Wager must be a whole number from $0 to $${max}`);
      }
      p.wagers[event.teamId] = event.amount;
      return s;
    }

    case 'FINAL_SHOW_CLUE': {
      if (p.kind !== 'finalWagers') fail('Not taking Final wagers right now');
      // Wagers are written on paper and typed in at the reveal, so none are needed yet.
      const tooBig = p.eligible.filter((id) => p.wagers[id] > s.scores[id]);
      if (tooBig.length > 0) fail(`Re-enter the wager for: ${tooBig.map((id) => teamName(s, id)).join(', ')}`);
      s.phase = { kind: 'finalClue', eligible: p.eligible, wagers: p.wagers };
      return s;
    }

    case 'FINAL_START_REVEAL': {
      if (p.kind !== 'finalClue') fail('The Final clue has not been shown');
      // Reveal from lowest score to highest (sort is stable, so ties keep seating order).
      const order = [...p.eligible].sort((a, b) => s.scores[a] - s.scores[b]);
      s.phase = { kind: 'finalReveal', order, wagers: p.wagers, index: 0, results: {} };
      return s;
    }

    case 'FINAL_RULE': {
      if (p.kind !== 'finalReveal') fail('Not revealing Final responses');
      if (p.index >= p.order.length) fail('Every response has been revealed');
      if (p.order[p.index] !== event.teamId) fail(`It's ${teamName(s, p.order[p.index])}'s turn`);
      const wager = event.wager ?? p.wagers[event.teamId];
      if (wager === undefined) fail(`Enter ${teamName(s, event.teamId)}'s wager`);
      const max = Math.max(0, s.scores[event.teamId]);
      if (!Number.isInteger(wager) || wager < 0 || wager > max) fail(`Wager must be a whole number from $0 to $${max}`);
      s.scores[event.teamId] += event.correct ? wager : -wager;
      p.wagers[event.teamId] = wager;
      p.results[event.teamId] = event.correct;
      p.index++;
      return s;
    }

    case 'FINISH_GAME': {
      if (p.kind !== 'finalReveal' || p.index < p.order.length) fail('Reveal every Final response first');
      s.phase = endOfGamePhase(s);
      return s;
    }

    case 'START_TIEBREAKER': {
      if (p.kind !== 'tie') fail('There is no tie');
      const tb = s.board.tiebreaker ?? fail('This board has no tiebreaker clue');
      if (s.tiebreakerUsed) fail('The tiebreaker was already played');
      s.tiebreakerUsed = true;
      s.phase = {
        kind: 'clue',
        clue: {
          source: 'tiebreaker',
          clueId: null,
          categoryId: null,
          categoryTitle: tb.category,
          value: 0,
          content: { clue: tb.clue, response: tb.response, alternates: tb.alternates, funFact: tb.funFact },
          isWager: false,
          wager: null,
          stage: 'reading',
          eligible: [...p.teamIds],
          answeringTeamId: null,
          lockedOut: [],
          attempts: [],
          revealed: false,
          winnerId: null,
          deltas: {},
          controlBefore: s.controlTeamId,
        },
      };
      return s;
    }

    case 'DECLARE_WINNERS': {
      if (p.kind !== 'tie') fail('There is no tie');
      s.phase = { kind: 'gameOver', winnerIds: [...p.teamIds] };
      return s;
    }
  }
}
