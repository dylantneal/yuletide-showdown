import { describe, expect, it } from 'vitest';
import { applyRoundValues, validateBoard } from '../engine/board';
import { clueContainsResponse, localMatch, normalize } from '../judge/match';
import { boardPlayed, mergePlayed, mixBoard, playedFrom, READY_BOARDS, readyBoard } from './index';
import type { Level } from './pool';

/** A repeatable random number generator, so mixes are testable. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const levels: Level[] = ['family', 'kids'];
const allCategories = READY_BOARDS.flatMap((b) => b.categories);
const allFinals = READY_BOARDS.flatMap((b) => [b.final, b.tiebreaker]);

describe('ready-made boards', () => {
  it('each make a valid one-round board with a Golden Ornament, Final and tiebreaker', () => {
    for (const ready of READY_BOARDS) {
      const b = validateBoard(JSON.parse(JSON.stringify(readyBoard(ready, seeded(1)))));
      expect(b.title).toBe(ready.title);
      expect(b.audience).toBe(ready.level);
      expect(b.rounds).toHaveLength(1);
      expect(b.rounds[0].categories).toHaveLength(6);
      expect(b.rounds[0].categories.map((c) => c.clues.map((q) => q.value))).toEqual(Array(6).fill([1, 5, 10, 20, 30]));
      expect(b.rounds[0].wagerClueIds).toHaveLength(1);
      expect(b.tiebreaker).toBeDefined();
    }
  });

  it('have five clues and a spare in every category, and unique ids', () => {
    for (const c of allCategories) {
      expect(c.clues, c.title).toHaveLength(5);
      expect(c.spare, c.title).toBeDefined();
    }
    expect(new Set(allCategories.map((c) => c.id)).size).toBe(allCategories.length);
    expect(new Set(allFinals.map((f) => f.id)).size).toBe(allFinals.length);
  });

  it('never give away an answer in its own clue', () => {
    for (const c of allCategories) {
      for (const q of [...c.clues, c.spare!]) expect(clueContainsResponse(q.clue, q.response), q.clue).toBe(false);
    }
    for (const f of allFinals) expect(clueContainsResponse(f.clue, f.response), f.clue).toBe(false);
  });

  it('never repeat an answer within the family or kids collection', () => {
    for (const level of levels) {
      const pool = READY_BOARDS.filter((b) => b.level === level);
      const responses = pool.flatMap((b) => [
        ...b.categories.flatMap((c) => [...c.clues, c.spare!].map((q) => q.response)),
        b.final.response,
        b.tiebreaker.response,
      ]);
      const seen = new Map<string, string>();
      for (const r of responses) {
        const key = normalize(r);
        expect(seen.get(key), `"${r}" appears twice in the ${level} boards`).toBeUndefined();
        seen.set(key, r);
      }
    }
  });

  it('accept their own answers and alternates', () => {
    for (const q of [...allCategories.flatMap((c) => [...c.clues, c.spare!]), ...allFinals]) {
      expect(localMatch(q.response, q.response, q.alternates), q.response).toBe('match');
      for (const alt of q.alternates) expect(localMatch(alt, q.response, q.alternates), alt).toBe('match');
      expect(q.funFact.length, q.clue).toBeGreaterThan(10);
    }
  });

  it('hide the Golden Ornament in a different place on different days', () => {
    const spots = new Set(Array.from({ length: 12 }, (_, i) => readyBoard(READY_BOARDS[1], seeded(i + 1)).rounds[0].wagerClueIds[0]));
    expect(spots.size).toBeGreaterThan(1);
  });
});

describe('Mix it up', () => {
  const none = { categories: [], finals: [] };

  it('deals six categories per round from one collection, without repeats', () => {
    for (const level of levels) {
      for (const rounds of [1, 2] as const) {
        const b = validateBoard(JSON.parse(JSON.stringify(mixBoard(READY_BOARDS, { level, rounds, played: none }, seeded(7)))));
        expect(b.rounds).toHaveLength(rounds);
        const ids = b.rounds.flatMap((r) => r.categories.map((c) => c.id));
        expect(ids).toHaveLength(6 * rounds);
        expect(new Set(ids).size).toBe(ids.length);
        const pool = new Set(READY_BOARDS.filter((x) => x.level === level).flatMap((x) => x.categories.map((c) => c.id)));
        for (const id of ids) expect(pool.has(id)).toBe(true);
        expect(b.final.clue).not.toBe(b.tiebreaker?.clue);
        if (rounds === 2) expect(b.rounds[1].categories[0].clues.map((q) => q.value)).toEqual([2, 10, 20, 40, 60]);
      }
    }
  });

  it('avoids two categories on the same topic in a round', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const b = mixBoard(READY_BOARDS, { level: 'family', rounds: 1, played: none }, seeded(seed));
      const kinds = b.rounds[0].categories.map((c) => allCategories.find((x) => x.id === c.id)!.kind);
      expect(new Set(kinds).size).toBe(6);
    }
  });

  it('serves categories and Finals you have not played yet first', () => {
    const first = mixBoard(READY_BOARDS, { level: 'family', rounds: 2, played: none }, seeded(3));
    const played = playedFrom(first, READY_BOARDS);
    expect(played.categories).toHaveLength(12);
    expect(played.finals).toHaveLength(2);
    const second = mixBoard(READY_BOARDS, { level: 'family', rounds: 2, played }, seeded(4));
    const again = second.rounds.flatMap((r) => r.categories.map((c) => c.id)).filter((id) => played.categories.includes(id));
    expect(again).toEqual([]);
    expect(played.finals).not.toContain(playedFrom(second, READY_BOARDS).finals[0]);
  });

  it('remembers what was played, most recent last', () => {
    const a = { categories: ['x', 'y'], finals: ['f1'] };
    const b = { categories: ['x', 'z'], finals: ['f2'] };
    expect(mergePlayed(a, b)).toEqual({ categories: ['y', 'x', 'z'], finals: ['f1', 'f2'] });
    const ids = READY_BOARDS[2].categories.map((c) => c.id);
    expect(boardPlayed(ids, { categories: ids.slice(0, 3), finals: [] })).toBe(false);
    expect(boardPlayed(ids, { categories: ids.slice(0, 4), finals: [] })).toBe(true);
  });
});

describe('saved boards', () => {
  it('play with today\'s values, whatever they were saved with', () => {
    const fresh = mixBoard(READY_BOARDS, { level: 'family', rounds: 2, played: { categories: [], finals: [] } });
    const old = {
      ...fresh,
      rounds: fresh.rounds.map((round, r) => ({
        ...round,
        categories: round.categories.map((c) => ({ ...c, clues: c.clues.map((q, i) => ({ ...q, value: (i + 1) * 200 * (r + 1) })) })),
      })),
    };
    const updated = applyRoundValues(validateBoard(JSON.parse(JSON.stringify(old))));
    expect(updated.rounds[0].categories[0].clues.map((q) => q.value)).toEqual([1, 5, 10, 20, 30]);
    expect(updated.rounds[1].categories[5].clues.map((q) => q.value)).toEqual([2, 10, 20, 40, 60]);
    expect(updated.rounds[1].wagerClueIds).toEqual(fresh.rounds[1].wagerClueIds);
  });
});
