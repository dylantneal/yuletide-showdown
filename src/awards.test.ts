import { describe, expect, it } from 'vitest';
import { computeAwards } from './awards';
import type { Board, GameConfig, GameEvent } from './engine/types';

const board: Board = {
  version: 1,
  id: 'awards',
  createdAt: '2026-12-22',
  rounds: [
    {
      categories: Array.from({ length: 2 }, (_, c) => ({
        id: `c${c}`,
        title: `Category ${c}`,
        clues: Array.from({ length: 3 }, (_, i) => ({ id: `c${c}q${i}`, value: (i + 1) * 200, clue: `Clue ${c}-${i}`, response: 'x', alternates: [], funFact: '' })),
      })),
      wagerClueIds: ['c1q2'],
    },
  ],
  final: { category: 'Final', clue: 'Final clue', response: 'x', alternates: [], funFact: '' },
};

const config: GameConfig = {
  teams: [
    { id: 'A', name: 'Team A', members: [], color: 'red' },
    { id: 'B', name: 'Team B', members: [], color: 'green' },
    { id: 'C', name: 'Team C', members: [], color: 'gold' },
  ],
  buzzSeconds: 5,
  finalSeconds: 30,
  firstTeamId: 'A',
};

const clue = (clueId: string, teamId: string, correct: boolean, ms?: number): GameEvent[] => [
  { type: 'SELECT_CLUE', clueId },
  { type: 'OPEN_BUZZERS' },
  ms === undefined ? { type: 'BUZZ', teamId } : { type: 'BUZZ', teamId, ms },
  { type: 'RULE', correct },
  ...(correct ? [] : ([{ type: 'SHOW_ANSWER' }] as GameEvent[])),
  { type: 'CONTINUE' },
];

describe('end-of-game awards', () => {
  it('hands out the quickest buzz, most right answers, Golden Ornaments and the bravest Final wager', () => {
    const events: GameEvent[] = [
      ...clue('c0q0', 'A', true, 512),
      ...clue('c0q1', 'A', true, 640),
      ...clue('c0q2', 'B', true, 287),
      ...clue('c1q0', 'C', false),
      ...clue('c1q1', 'A', true),
      // A is back in control, and finds the Golden Ornament.
      { type: 'SELECT_CLUE', clueId: 'c1q2' },
      { type: 'SET_WAGER', amount: 600 },
      { type: 'RULE', correct: true },
      { type: 'CONTINUE' },
      { type: 'NEXT_ROUND' },
      { type: 'FINAL_SHOW_CLUE' },
      { type: 'FINAL_START_REVEAL' },
      { type: 'FINAL_RULE', teamId: 'B', correct: false, wager: 600 },
      { type: 'FINAL_RULE', teamId: 'A', correct: true, wager: 500 },
      { type: 'FINISH_GAME' },
    ];
    const awards = computeAwards(board, config, events);
    expect(awards.map((a) => [a.id, a.teamIds, a.detail])).toEqual([
      ['quickest', ['B'], '0.29 s'],
      ['most-right', ['A'], '4 right'],
      ['golden', ['A'], 'Won a Golden Ornament'],
      ['bravest', ['B'], '$600'],
    ]);
  });

  it('leaves out awards nobody really earned', () => {
    // No phone buzzes, one right answer each, no Golden Ornament, nobody risked anything.
    const events: GameEvent[] = [...clue('c0q0', 'A', true), ...clue('c0q1', 'B', true), ...clue('c0q2', 'C', true)];
    expect(computeAwards(board, config, events)).toEqual([]);
  });
});
