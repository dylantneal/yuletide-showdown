import { describe, expect, it } from 'vitest';
import { validateBoard } from './engine/board';
import { clueContainsResponse } from './judge/match';
import { PRACTICE_BOARD } from './practiceBoard';

describe('practice board', () => {
  it('is a valid board with 30 clues, a Golden Ornament, Final and tiebreaker', () => {
    const b = validateBoard(JSON.parse(JSON.stringify(PRACTICE_BOARD)));
    expect(b.rounds).toHaveLength(1);
    expect(b.rounds[0].categories.flatMap((c) => c.clues)).toHaveLength(30);
    expect(b.rounds[0].wagerClueIds).toEqual(['p-santa-3']);
    expect(b.tiebreaker).toBeDefined();
  });

  it('never gives away its own answers', () => {
    for (const c of PRACTICE_BOARD.rounds[0].categories) {
      for (const q of c.clues) expect(clueContainsResponse(q.clue, q.response), q.clue).toBe(false);
    }
  });
});
