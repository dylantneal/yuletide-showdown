import { describe, expect, it } from 'vitest';
import { applyEvent, createGame, replay, tryApply, wagerLimits } from './engine';
import { assembleBoard, placeWagers, validateBoard } from './board';
import type { Board, GameConfig, GameEvent, GameState } from './types';

function makeBoard(roundCount = 2): Board {
  const rounds = Array.from({ length: roundCount }, (_, r) => ({
    categories: Array.from({ length: 6 }, (_, c) => ({
      id: `r${r}c${c}`,
      title: `Category ${r}-${c}`,
      clues: Array.from({ length: 5 }, (_, i) => ({
        id: `r${r}c${c}q${i}`,
        value: (i + 1) * 200 * (r + 1),
        clue: `Clue ${r}-${c}-${i}`,
        response: `Response ${r}-${c}-${i}`,
        alternates: [],
        funFact: '',
      })),
      spare: { clue: 'Spare clue', response: 'Spare', alternates: [], funFact: '' },
    })),
    wagerClueIds: r === 0 ? ['r0c0q3'] : ['r1c0q3', 'r1c1q4'],
  }));
  return {
    version: 1,
    id: 'test',
    createdAt: '2026-12-22',
    rounds,
    final: { category: 'Final', clue: 'Final clue', response: 'Final response', alternates: [], funFact: '' },
    tiebreaker: { category: 'Tie', clue: 'Tie clue', response: 'Tie response', alternates: [], funFact: '' },
  };
}

const config: GameConfig = {
  teams: [
    { id: 'A', name: 'Team A', members: ['Ann', 'Al'], color: 'red' },
    { id: 'B', name: 'Team B', members: ['Bo'], color: 'green' },
    { id: 'C', name: 'Team C', members: ['Cy', 'Cat'], color: 'gold' },
  ],
  buzzSeconds: 5,
  finalSeconds: 30,
  firstTeamId: 'A',
};

function play(state: GameState, ...events: GameEvent[]): GameState {
  return events.reduce(applyEvent, state);
}

function start(board = makeBoard()) {
  return createGame(board, config);
}

function clue(state: GameState) {
  if (state.phase.kind !== 'clue') throw new Error(`Expected clue phase, got ${state.phase.kind}`);
  return state.phase.clue;
}

/** Plays every remaining clue in the round with nobody answering. */
function exhaustRound(state: GameState): GameState {
  let s = state;
  for (const cat of s.board.rounds[s.roundIndex].categories) {
    for (const q of cat.clues) {
      if (s.usedClueIds.includes(q.id)) continue;
      s = play(s, { type: 'SELECT_CLUE', clueId: q.id });
      s = play(s, { type: 'THROW_OUT' });
    }
  }
  return s;
}

describe('regular clues', () => {
  it('a correct answer adds the value and passes control', () => {
    let s = play(start(), { type: 'SELECT_CLUE', clueId: 'r0c1q1' }, { type: 'OPEN_BUZZERS' }, { type: 'BUZZ', teamId: 'B' });
    expect(clue(s).answeringTeamId).toBe('B');
    s = play(s, { type: 'RULE', correct: true });
    expect(s.scores.B).toBe(400);
    expect(s.controlTeamId).toBe('B');
    expect(clue(s).stage).toBe('done');
    expect(clue(s).revealed).toBe(true);
    s = play(s, { type: 'CONTINUE' });
    expect(s.phase.kind).toBe('board');
    expect(s.usedClueIds).toContain('r0c1q1');
  });

  it('a wrong answer deducts, locks the team out and reopens buzzing', () => {
    let s = play(
      start(),
      { type: 'SELECT_CLUE', clueId: 'r0c1q2' },
      { type: 'OPEN_BUZZERS' },
      { type: 'BUZZ', teamId: 'A' },
      { type: 'RULE', correct: false },
    );
    expect(s.scores.A).toBe(-600);
    expect(clue(s).stage).toBe('buzzing');
    expect(clue(s).revealed).toBe(false);
    expect(tryApply(s, { type: 'BUZZ', teamId: 'A' }).ok).toBe(false);
    s = play(s, { type: 'BUZZ', teamId: 'C' }, { type: 'RULE', correct: true });
    expect(s.scores.C).toBe(600);
    expect(s.controlTeamId).toBe('C');
  });

  it('when every team is wrong the answer is revealed and control stays put', () => {
    let s = play(start(), { type: 'SELECT_CLUE', clueId: 'r0c2q0' }, { type: 'OPEN_BUZZERS' });
    for (const t of ['B', 'A', 'C']) s = play(s, { type: 'BUZZ', teamId: t }, { type: 'RULE', correct: false });
    expect(clue(s).stage).toBe('done');
    expect(clue(s).revealed).toBe(true);
    expect(s.scores).toEqual({ A: -200, B: -200, C: -200 });
    expect(s.controlTeamId).toBe('A');
  });

  it('time running out reveals the answer without scoring', () => {
    const s = play(start(), { type: 'SELECT_CLUE', clueId: 'r0c2q0' }, { type: 'OPEN_BUZZERS' }, { type: 'TIME_UP' });
    expect(clue(s).stage).toBe('done');
    expect(s.scores).toEqual({ A: 0, B: 0, C: 0 });
  });

  it('cannot buzz before buzzing opens', () => {
    const s = play(start(), { type: 'SELECT_CLUE', clueId: 'r0c2q0' });
    expect(tryApply(s, { type: 'BUZZ', teamId: 'A' }).ok).toBe(false);
  });

  it('cannot pick a clue that was already played', () => {
    let s = play(start(), { type: 'SELECT_CLUE', clueId: 'r0c2q0' }, { type: 'SHOW_ANSWER' }, { type: 'CONTINUE' });
    expect(tryApply(s, { type: 'SELECT_CLUE', clueId: 'r0c2q0' }).ok).toBe(false);
    s = play(s, { type: 'SELECT_CLUE', clueId: 'r0c2q1' });
    expect(clue(s).value).toBe(400);
  });

  it('revealing mid-answer, then ruling wrong, ends the clue (no rebound)', () => {
    const s = play(
      start(),
      { type: 'SELECT_CLUE', clueId: 'r0c3q0' },
      { type: 'OPEN_BUZZERS' },
      { type: 'BUZZ', teamId: 'B' },
      { type: 'SHOW_ANSWER' },
      { type: 'RULE', correct: false },
    );
    expect(clue(s).stage).toBe('done');
    expect(s.scores.B).toBe(-200);
  });
});

describe('Golden Ornaments (wager clues)', () => {
  it('only the team in control plays, and a correct answer wins the wager', () => {
    let s = play(start(), { type: 'SELECT_CLUE', clueId: 'r0c0q3' });
    expect(clue(s).stage).toBe('wager');
    expect(clue(s).eligible).toEqual(['A']);
    s = play(s, { type: 'SET_WAGER', amount: 750 });
    expect(clue(s).answeringTeamId).toBe('A');
    s = play(s, { type: 'RULE', correct: true });
    expect(s.scores.A).toBe(750);
    expect(clue(s).stage).toBe('done');
  });

  it('a wrong answer loses the wager and ends the clue; control stays', () => {
    const s = play(start(), { type: 'SELECT_CLUE', clueId: 'r0c0q3' }, { type: 'SET_WAGER', amount: 1000 }, { type: 'RULE', correct: false });
    expect(s.scores.A).toBe(-1000);
    expect(clue(s).stage).toBe('done');
    expect(s.controlTeamId).toBe('A');
  });

  it('limits: $5 up to the larger of your score and the round top value', () => {
    let s = start();
    expect(wagerLimits(s, 'A')).toEqual({ min: 5, max: 1000 });
    s = play(s, { type: 'ADJUST_SCORE', teamId: 'A', delta: 3000 });
    expect(wagerLimits(s, 'A')).toEqual({ min: 5, max: 3000 });
    s = play(s, { type: 'SELECT_CLUE', clueId: 'r0c0q3' });
    expect(tryApply(s, { type: 'SET_WAGER', amount: 4 }).ok).toBe(false);
    expect(tryApply(s, { type: 'SET_WAGER', amount: 3001 }).ok).toBe(false);
    expect(tryApply(s, { type: 'SET_WAGER', amount: 12.5 }).ok).toBe(false);
    expect(tryApply(s, { type: 'SET_WAGER', amount: 3000 }).ok).toBe(true);
  });

  it('a negative score can still wager up to the round top value', () => {
    const s = play(start(), { type: 'ADJUST_SCORE', teamId: 'A', delta: -800 });
    expect(wagerLimits(s, 'A').max).toBe(1000);
  });
});

describe('fixing bad clues', () => {
  it('throwing out a clue reverses its scoring and control', () => {
    let s = play(
      start(),
      { type: 'SELECT_CLUE', clueId: 'r0c1q4' },
      { type: 'OPEN_BUZZERS' },
      { type: 'BUZZ', teamId: 'B' },
      { type: 'RULE', correct: false },
      { type: 'BUZZ', teamId: 'C' },
      { type: 'RULE', correct: true },
    );
    expect(s.scores).toEqual({ A: 0, B: -1000, C: 1000 });
    s = play(s, { type: 'THROW_OUT' });
    expect(s.scores).toEqual({ A: 0, B: 0, C: 0 });
    expect(s.controlTeamId).toBe('A');
    expect(s.phase.kind).toBe('board');
    expect(s.usedClueIds).toContain('r0c1q4');
  });

  it('replacing a clue reverses scoring and restarts it with new content', () => {
    let s = play(
      start(),
      { type: 'SELECT_CLUE', clueId: 'r0c1q0' },
      { type: 'OPEN_BUZZERS' },
      { type: 'BUZZ', teamId: 'B' },
      { type: 'RULE', correct: false },
    );
    s = play(s, { type: 'REPLACE_CLUE', content: { clue: 'New', response: 'New answer', alternates: [], funFact: '' }, spareCategoryId: 'r0c1' });
    expect(s.scores.B).toBe(0);
    expect(clue(s).stage).toBe('reading');
    expect(clue(s).lockedOut).toEqual([]);
    expect(clue(s).content.response).toBe('New answer');
    expect(s.sparesUsed).toEqual(['r0c1']);
    expect(s.replacements.r0c1q0.response).toBe('New answer');
    expect(tryApply(s, { type: 'REPLACE_CLUE', content: clue(s).content, spareCategoryId: 'r0c1' }).ok).toBe(false);
  });

  it('replacing a Golden Ornament keeps the wager', () => {
    const s = play(
      start(),
      { type: 'SELECT_CLUE', clueId: 'r0c0q3' },
      { type: 'SET_WAGER', amount: 500 },
      { type: 'REPLACE_CLUE', content: { clue: 'New', response: 'X', alternates: [], funFact: '' } },
    );
    expect(clue(s).stage).toBe('answering');
    expect(clue(s).wager).toBe(500);
    expect(clue(s).answeringTeamId).toBe('A');
  });
});

describe('rounds and the Final', () => {
  it('the round ends when the board is empty, and the lowest score picks first next round', () => {
    let s = play(start(), { type: 'ADJUST_SCORE', teamId: 'A', delta: 1000 }, { type: 'ADJUST_SCORE', teamId: 'C', delta: -200 });
    s = exhaustRound(s);
    expect(s.phase.kind).toBe('roundEnd');
    s = play(s, { type: 'NEXT_ROUND' });
    expect(s.roundIndex).toBe(1);
    expect(s.controlTeamId).toBe('C');
    expect(s.phase.kind).toBe('board');
  });

  it('a round can be ended early', () => {
    let s = play(start(), { type: 'END_ROUND' });
    expect(s.phase.kind).toBe('roundEnd');
    s = play(s, { type: 'NEXT_ROUND' });
    expect(s.roundIndex).toBe(1);
  });

  it('only teams above $0 play the Final; wagers come in with each ruling, limited to the score', () => {
    let s = play(
      start(makeBoard(1)),
      { type: 'ADJUST_SCORE', teamId: 'A', delta: 2000 },
      { type: 'ADJUST_SCORE', teamId: 'B', delta: 500 },
      { type: 'END_ROUND' },
      { type: 'NEXT_ROUND' },
    );
    expect(s.phase.kind).toBe('finalWagers');
    if (s.phase.kind !== 'finalWagers') return;
    expect(s.phase.eligible).toEqual(['A', 'B']);
    // Wagers are on paper, so the clue can be shown straight away.
    s = play(s, { type: 'FINAL_SHOW_CLUE' }, { type: 'FINAL_START_REVEAL' });
    if (s.phase.kind !== 'finalReveal') throw new Error('expected reveal');
    // Lowest score first.
    expect(s.phase.order).toEqual(['B', 'A']);
    expect(tryApply(s, { type: 'FINAL_RULE', teamId: 'A', correct: true, wager: 0 }).ok).toBe(false);
    expect(tryApply(s, { type: 'FINAL_RULE', teamId: 'B', correct: true }).ok).toBe(false);
    expect(tryApply(s, { type: 'FINAL_RULE', teamId: 'B', correct: true, wager: 501 }).ok).toBe(false);
    expect(tryApply(s, { type: 'FINAL_RULE', teamId: 'B', correct: true, wager: -1 }).ok).toBe(false);
    expect(tryApply(s, { type: 'FINAL_RULE', teamId: 'B', correct: true, wager: 12.5 }).ok).toBe(false);
    s = play(
      s,
      { type: 'FINAL_RULE', teamId: 'B', correct: true, wager: 500 },
      { type: 'FINAL_RULE', teamId: 'A', correct: false, wager: 1500 },
    );
    expect(s.scores).toEqual({ A: 500, B: 1000, C: 0 });
    if (s.phase.kind !== 'finalReveal') throw new Error('expected reveal');
    expect(s.phase.wagers).toEqual({ A: 1500, B: 500 });
    expect(s.phase.results).toEqual({ A: false, B: true });
    s = play(s, { type: 'FINISH_GAME' });
    expect(s.phase).toEqual({ kind: 'gameOver', winnerIds: ['B'] });
  });

  it('still replays games saved when wagers were typed in before the clue', () => {
    let s = play(
      start(makeBoard(1)),
      { type: 'ADJUST_SCORE', teamId: 'A', delta: 2000 },
      { type: 'ADJUST_SCORE', teamId: 'B', delta: 500 },
      { type: 'END_ROUND' },
      { type: 'NEXT_ROUND' },
    );
    expect(tryApply(s, { type: 'FINAL_WAGER', teamId: 'C', amount: 0 }).ok).toBe(false);
    expect(tryApply(s, { type: 'FINAL_WAGER', teamId: 'B', amount: 501 }).ok).toBe(false);
    s = play(
      s,
      { type: 'FINAL_WAGER', teamId: 'A', amount: 1500 },
      { type: 'FINAL_WAGER', teamId: 'B', amount: 500 },
      { type: 'FINAL_SHOW_CLUE' },
      { type: 'FINAL_START_REVEAL' },
      { type: 'FINAL_RULE', teamId: 'B', correct: true },
      { type: 'FINAL_RULE', teamId: 'A', correct: false },
    );
    expect(s.scores).toEqual({ A: 500, B: 1000, C: 0 });
  });

  it('if nobody qualifies for the Final the game ends', () => {
    const s = play(start(makeBoard(1)), { type: 'END_ROUND' }, { type: 'NEXT_ROUND' });
    expect(s.phase.kind).toBe('tie');
  });

  it('a tie goes to the tiebreaker, and the first correct team wins', () => {
    let s = play(
      start(makeBoard(1)),
      { type: 'ADJUST_SCORE', teamId: 'A', delta: 1000 },
      { type: 'ADJUST_SCORE', teamId: 'B', delta: 1000 },
      { type: 'END_ROUND' },
      { type: 'NEXT_ROUND' },
      { type: 'FINAL_SHOW_CLUE' },
      { type: 'FINAL_START_REVEAL' },
      { type: 'FINAL_RULE', teamId: 'A', correct: false, wager: 0 },
      { type: 'FINAL_RULE', teamId: 'B', correct: false, wager: 0 },
      { type: 'FINISH_GAME' },
    );
    expect(s.phase).toEqual({ kind: 'tie', teamIds: ['A', 'B'] });
    s = play(s, { type: 'START_TIEBREAKER' });
    expect(clue(s).eligible).toEqual(['A', 'B']);
    s = play(s, { type: 'OPEN_BUZZERS' });
    expect(tryApply(s, { type: 'BUZZ', teamId: 'C' }).ok).toBe(false);
    s = play(s, { type: 'BUZZ', teamId: 'B' }, { type: 'RULE', correct: false }, { type: 'BUZZ', teamId: 'A' }, { type: 'RULE', correct: true });
    // The tiebreaker doesn't change scores.
    expect(s.scores.A).toBe(1000);
    s = play(s, { type: 'CONTINUE' });
    expect(s.phase).toEqual({ kind: 'gameOver', winnerIds: ['A'] });
  });

  it('a tie can be settled as co-champions', () => {
    const s = play(start(makeBoard(1)), { type: 'END_ROUND' }, { type: 'NEXT_ROUND' }, { type: 'DECLARE_WINNERS' });
    expect(s.phase).toEqual({ kind: 'gameOver', winnerIds: ['A', 'B', 'C'] });
  });
});

describe('event log', () => {
  it('replaying the log rebuilds the same state, and undo is dropping the last event', () => {
    const events: GameEvent[] = [
      { type: 'SELECT_CLUE', clueId: 'r0c1q1' },
      { type: 'OPEN_BUZZERS' },
      { type: 'BUZZ', teamId: 'B' },
      { type: 'RULE', correct: true },
      { type: 'CONTINUE' },
    ];
    const board = makeBoard();
    const full = replay(board, config, events);
    expect(full.applied).toBe(5);
    expect(full.state).toEqual(play(createGame(board, config), ...events));
    const undone = replay(board, config, events.slice(0, -1));
    expect(undone.state.phase.kind).toBe('clue');
    expect(undone.state.scores.B).toBe(400);
  });

  it('stops replaying at an invalid event instead of crashing', () => {
    const { applied } = replay(makeBoard(), config, [
      { type: 'SELECT_CLUE', clueId: 'r0c1q1' },
      { type: 'BUZZ', teamId: 'A' },
      { type: 'OPEN_BUZZERS' },
    ]);
    expect(applied).toBe(1);
  });

  it('never mutates the previous state', () => {
    const s0 = play(start(), { type: 'SELECT_CLUE', clueId: 'r0c1q1' }, { type: 'OPEN_BUZZERS' });
    const snapshot = structuredClone(s0);
    play(s0, { type: 'BUZZ', teamId: 'A' }, { type: 'RULE', correct: false });
    expect(s0).toEqual(snapshot);
  });
});

describe('board helpers', () => {
  it('places Golden Ornaments in different categories', () => {
    const board = makeBoard();
    for (let i = 0; i < 50; i++) {
      const ids = placeWagers(board.rounds[1], 2);
      const cats = ids.map((id) => id.slice(0, 4));
      expect(new Set(cats).size).toBe(2);
    }
  });

  it('assembles a board with values and validates it round-trip', () => {
    const cat = (t: string) => ({
      title: t,
      clues: Array.from({ length: 5 }, (_, i) => ({ clue: `c${i}`, response: `r${i}`, alternates: [], funFact: '' })),
    });
    const board = assembleBoard({
      rounds: [Array.from({ length: 6 }, (_, i) => cat(`A${i}`)), Array.from({ length: 6 }, (_, i) => cat(`B${i}`))],
      final: { category: 'F', clue: 'f', response: 'fr', alternates: [], funFact: '' },
    });
    expect(board.rounds[0].categories[0].clues.map((c) => c.value)).toEqual([200, 400, 600, 800, 1000]);
    expect(board.rounds[1].categories[0].clues.map((c) => c.value)).toEqual([400, 800, 1200, 1600, 2000]);
    expect(board.rounds[0].wagerClueIds).toHaveLength(1);
    expect(board.rounds[1].wagerClueIds).toHaveLength(2);
    expect(validateBoard(JSON.parse(JSON.stringify(board)))).toEqual(JSON.parse(JSON.stringify(board)));
  });

  it('rejects broken board files with a readable message', () => {
    expect(() => validateBoard({})).toThrow('Unknown board file version');
    const board = JSON.parse(JSON.stringify(makeBoard()));
    board.rounds[0].categories[2].clues[1].response = '';
    expect(() => validateBoard(board)).toThrow('Round 1, category 3, clue 2 has no response');
  });
});
