// Ready-made boards for playing without an API key, plus "Mix it up", which
// deals a fresh board from every ready-made category, unplayed ones first.

import { newId, placeWagers, ROUND_VALUES, WAGER_COUNTS } from '../engine/board';
import type { Board, BoardRound, ClueContent, FinalContent } from '../engine/types';

export type Level = 'family' | 'kids';

export interface PoolCategory {
  id: string;
  title: string;
  /** Rough topic, so a mixed round doesn't get two movie categories. */
  kind: string;
  clues: ClueContent[];
  spare?: ClueContent;
}

export interface PoolFinal extends FinalContent {
  id: string;
}

export interface ReadyBoard {
  key: string;
  title: string;
  level: Level;
  blurb: string;
  categories: PoolCategory[];
  final: PoolFinal;
  tiebreaker: PoolFinal;
}

type Row = [clue: string, response: string, alternates: string[], funFact: string];

function content([clue, response, alternates, funFact]: Row): ClueContent {
  return { clue, response, alternates, funFact };
}

export function cat(id: string, title: string, kind: string, rows: Row[], spare?: Row): PoolCategory {
  return { id, title, kind, clues: rows.map(content), spare: spare ? content(spare) : undefined };
}

export function fin(id: string, category: string, row: Row): PoolFinal {
  return { id, category, ...content(row) };
}

// ---------------------------------------------------------------------------
// Building a playable board
// ---------------------------------------------------------------------------

function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function toFinal({ id: _id, ...rest }: PoolFinal): FinalContent {
  return rest;
}

/** Hides fresh Golden Ornaments each time, so a replayed board still surprises. */
export function buildBoard(
  opts: { key: string; title: string; level: Level; rounds: PoolCategory[][]; final: PoolFinal; tiebreaker: PoolFinal },
  rng: () => number = Math.random,
): Board {
  const rounds: BoardRound[] = opts.rounds.map((cats, r) => {
    const values = ROUND_VALUES[r] ?? ROUND_VALUES[ROUND_VALUES.length - 1];
    const categories = cats.map((c) => ({
      id: c.id,
      title: c.title,
      clues: c.clues.map((clue, i) => ({ ...clue, id: `${c.id}-${i}`, value: values[i] })),
      spare: c.spare,
    }));
    return { categories, wagerClueIds: placeWagers({ categories }, WAGER_COUNTS[r] ?? 2, rng) };
  });
  return {
    version: 1,
    id: newId(`ready-${opts.key}-`),
    title: opts.title,
    createdAt: new Date().toISOString(),
    rounds,
    final: toFinal(opts.final),
    tiebreaker: toFinal(opts.tiebreaker),
    audience: opts.level,
  };
}

export function readyBoard(b: ReadyBoard, rng: () => number = Math.random): Board {
  return buildBoard({ key: b.key, title: b.title, level: b.level, rounds: [b.categories], final: b.final, tiebreaker: b.tiebreaker }, rng);
}

// ---------------------------------------------------------------------------
// Mix it up
// ---------------------------------------------------------------------------

export interface Played {
  /** Category ids, oldest first. */
  categories: string[];
  /** Final and tiebreaker ids, oldest first. */
  finals: string[];
}

/** Never-played items first (in random order), then the ones played longest ago. */
export function freshFirst<T extends { id: string }>(items: T[], played: string[], rng: () => number): T[] {
  const age = (id: string) => played.lastIndexOf(id); // -1 = never played
  return shuffle(items, rng).sort((a, b) => age(a.id) - age(b.id));
}

export function mixBoard(
  boards: ReadyBoard[],
  opts: { level: Level; rounds: 1 | 2; played: Played },
  rng: () => number = Math.random,
): Board {
  const pool = boards.filter((b) => b.level === opts.level);
  const queue = freshFirst(pool.flatMap((b) => b.categories), opts.played.categories, rng);
  const perRound = Math.min(6, Math.floor(queue.length / opts.rounds));
  const rounds: PoolCategory[][] = [];
  for (let r = 0; r < opts.rounds; r++) {
    const round: PoolCategory[] = [];
    // First pass: one category per topic. Second pass: fill any gaps.
    for (const strict of [true, false]) {
      for (let i = 0; i < queue.length && round.length < perRound; i++) {
        if (strict && round.some((c) => c.kind === queue[i].kind)) continue;
        round.push(queue[i]);
        queue.splice(i--, 1);
      }
    }
    rounds.push(round);
  }
  const [final, tiebreaker] = freshFirst(
    pool.flatMap((b) => [b.final, b.tiebreaker]),
    opts.played.finals,
    rng,
  );
  const title = opts.level === 'kids' ? 'Kids’ mixed bag' : 'Mixed bag';
  return buildBoard({ key: 'mix', title, level: opts.level, rounds, final, tiebreaker }, rng);
}

/** What a game on this board uses up, for "Played" tags and fresher mixes. */
export function playedFrom(board: Board, boards: ReadyBoard[]): Played {
  const categoryIds = new Set(boards.flatMap((b) => b.categories.map((c) => c.id)));
  const finals = boards.flatMap((b) => [b.final, b.tiebreaker]);
  const finalId = (f: FinalContent | undefined) => (f ? finals.find((x) => x.clue === f.clue)?.id : undefined);
  return {
    categories: board.rounds.flatMap((r) => r.categories.map((c) => c.id)).filter((id) => categoryIds.has(id)),
    finals: [finalId(board.final), finalId(board.tiebreaker)].filter((id): id is string => !!id),
  };
}

export function mergePlayed(a: Played, b: Played): Played {
  // Re-played items move to the end (most recent); the list stays short.
  const merge = (x: string[], y: string[]) => [...x.filter((id) => !y.includes(id)), ...y].slice(-200);
  return { categories: merge(a.categories, b.categories), finals: merge(a.finals, b.finals) };
}

/** True when most of this board's categories have been played before. */
export function boardPlayed(categoryIds: string[], played: Played): boolean {
  const seen = categoryIds.filter((id) => played.categories.includes(id)).length;
  return categoryIds.length > 0 && seen * 2 > categoryIds.length;
}
