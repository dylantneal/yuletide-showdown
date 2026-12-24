import type { Board, BoardRound, ClueContent, FinalContent } from './types';

/** Clue values per round, lowest to highest. Round 2 doubles round 1. */
export const ROUND_VALUES: number[][] = [
  [1, 5, 10, 20, 30],
  [2, 10, 20, 40, 60],
];

/** Golden Ornaments per round: one in the first round, two in the second. */
export const WAGER_COUNTS = [1, 2];

/**
 * How often the show's wager clue lands on each row (top to bottom). It's
 * almost never on the cheapest row and most often on the fourth.
 */
const ROW_WEIGHTS = [0.01, 0.09, 0.3, 0.39, 0.21];

export const CATEGORIES_PER_ROUND = 6;
export const CLUES_PER_CATEGORY = 5;

export function newId(prefix = ''): string {
  return prefix + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

function weightedRow(rng: () => number): number {
  let r = rng();
  for (let i = 0; i < ROW_WEIGHTS.length; i++) {
    r -= ROW_WEIGHTS[i];
    if (r <= 0) return i;
  }
  return ROW_WEIGHTS.length - 1;
}

/** Hides `count` Golden Ornaments, each in a different category. */
export function placeWagers(round: Pick<BoardRound, 'categories'>, count: number, rng: () => number = Math.random): string[] {
  const categoryOrder = round.categories.map((_, i) => i);
  for (let i = categoryOrder.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [categoryOrder[i], categoryOrder[j]] = [categoryOrder[j], categoryOrder[i]];
  }
  return categoryOrder.slice(0, Math.min(count, round.categories.length)).map((ci) => {
    const clues = round.categories[ci].clues;
    return clues[Math.min(weightedRow(rng), clues.length - 1)].id;
  });
}

export interface RawCategory {
  title: string;
  clues: ClueContent[];
  spare?: ClueContent;
}

export interface RawBoard {
  rounds: RawCategory[][];
  final: FinalContent;
  tiebreaker?: FinalContent;
  audience?: string;
}

/**
 * Gives every clue today's value for its row, so a board saved or backed up
 * before the values changed plays with the new ones.
 */
export function applyRoundValues(board: Board): Board {
  return {
    ...board,
    rounds: board.rounds.map((round, r) => {
      const values = ROUND_VALUES[r] ?? ROUND_VALUES[ROUND_VALUES.length - 1];
      return {
        ...round,
        categories: round.categories.map((cat) => ({
          ...cat,
          clues: cat.clues.map((clue, i) => ({ ...clue, value: values[i] ?? clue.value })),
        })),
      };
    }),
  };
}

/** Turns generated content into a playable board: ids, values and Golden Ornaments. */
export function assembleBoard(raw: RawBoard, rng: () => number = Math.random): Board {
  const rounds: BoardRound[] = raw.rounds.map((cats, r) => {
    const values = ROUND_VALUES[r] ?? ROUND_VALUES[ROUND_VALUES.length - 1];
    const categories = cats.map((cat) => ({
      id: newId('cat_'),
      title: cat.title,
      clues: cat.clues.slice(0, CLUES_PER_CATEGORY).map((clue, i) => ({ ...clue, id: newId('clue_'), value: values[i] })),
      spare: cat.spare,
    }));
    return { categories, wagerClueIds: placeWagers({ categories }, WAGER_COUNTS[r] ?? 2, rng) };
  });
  return {
    version: 1,
    id: newId('board_'),
    createdAt: new Date().toISOString(),
    rounds,
    final: raw.final,
    tiebreaker: raw.tiebreaker,
    audience: raw.audience,
  };
}

// ---------------------------------------------------------------------------
// Checking a board loaded from a file
// ---------------------------------------------------------------------------

function isStr(v: unknown): v is string {
  return typeof v === 'string';
}

function checkContent(v: unknown, where: string): ClueContent {
  const o = v as Record<string, unknown>;
  if (!o || typeof o !== 'object') throw new Error(`${where} is missing`);
  if (!isStr(o.clue) || !o.clue.trim()) throw new Error(`${where} has no clue text`);
  if (!isStr(o.response) || !o.response.trim()) throw new Error(`${where} has no response`);
  const alternates = Array.isArray(o.alternates) ? o.alternates.filter(isStr) : [];
  return { clue: o.clue, response: o.response, alternates, funFact: isStr(o.funFact) ? o.funFact : '' };
}

function checkFinal(v: unknown, where: string): FinalContent {
  const content = checkContent(v, where);
  const category = (v as Record<string, unknown>).category;
  if (!isStr(category) || !category.trim()) throw new Error(`${where} has no category`);
  return { ...content, category };
}

/** Validates a board file and returns a clean copy, or throws with a readable message. */
export function validateBoard(data: unknown): Board {
  const b = data as Record<string, unknown>;
  if (!b || typeof b !== 'object') throw new Error('Not a board file');
  if (b.version !== 1) throw new Error('Unknown board file version');
  if (!Array.isArray(b.rounds) || b.rounds.length < 1 || b.rounds.length > 2) {
    throw new Error('A board needs one or two rounds');
  }
  const seen = new Set<string>();
  const rounds: BoardRound[] = b.rounds.map((round: unknown, r: number) => {
    const ro = round as Record<string, unknown>;
    if (!Array.isArray(ro?.categories) || ro.categories.length === 0) throw new Error(`Round ${r + 1} has no categories`);
    const categories = ro.categories.map((cat: unknown, ci: number) => {
      const co = cat as Record<string, unknown>;
      const where = `Round ${r + 1}, category ${ci + 1}`;
      if (!isStr(co?.id) || !isStr(co.title)) throw new Error(`${where} is malformed`);
      if (!Array.isArray(co.clues) || co.clues.length === 0) throw new Error(`${where} has no clues`);
      const clues = co.clues.map((clue: unknown, qi: number) => {
        const qo = clue as Record<string, unknown>;
        const content = checkContent(clue, `${where}, clue ${qi + 1}`);
        if (!isStr(qo.id) || typeof qo.value !== 'number') throw new Error(`${where}, clue ${qi + 1} is malformed`);
        if (seen.has(qo.id)) throw new Error('Duplicate clue ids in board file');
        seen.add(qo.id);
        return { ...content, id: qo.id, value: qo.value };
      });
      return { id: co.id, title: co.title, clues, spare: co.spare ? checkContent(co.spare, `${where} spare`) : undefined };
    });
    const allIds = new Set(categories.flatMap((c) => c.clues.map((q) => q.id)));
    const wagerClueIds = Array.isArray(ro.wagerClueIds) ? ro.wagerClueIds.filter((id): id is string => isStr(id) && allIds.has(id)) : [];
    return { categories, wagerClueIds };
  });
  return {
    version: 1,
    id: isStr(b.id) ? b.id : newId('board_'),
    title: isStr(b.title) && b.title.trim() ? b.title : undefined,
    createdAt: isStr(b.createdAt) ? b.createdAt : new Date().toISOString(),
    rounds,
    final: checkFinal(b.final, 'Final'),
    tiebreaker: b.tiebreaker ? checkFinal(b.tiebreaker, 'Tiebreaker') : undefined,
    audience: isStr(b.audience) ? b.audience : undefined,
  };
}

export function countClues(board: Board): number {
  return board.rounds.reduce((n, r) => n + r.categories.reduce((m, c) => m + c.clues.length, 0), 0) + 1;
}
