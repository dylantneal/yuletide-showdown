// Builds a board with AI: plan categories → write clues → fact-check → fix.
// Nothing here ever shows clue text or answers to the host.

import { assembleBoard, CATEGORIES_PER_ROUND, CLUES_PER_CATEGORY, ROUND_VALUES, type RawBoard } from '../engine/board';
import type { Board, ClueContent, FinalContent } from '../engine/types';
import { clueContainsResponse, normalize } from '../judge/match';
import { AiError, chatJson, type AiSettings } from './openai';
import {
  categoryCluesSchema,
  checkPrompt,
  checkSchema,
  difficultyLabel,
  fixPrompt,
  fixSchema,
  planPrompt,
  planSchema,
  rerollPrompt,
  singleCategoryPlanSchema,
  singleCluePrompt,
  singleClueSchema,
  writeCategoryPrompt,
  type CategoryBrief,
  type CheckItem,
  type GenOptions,
  type SingleKind,
} from './prompts';

export interface CategoryPlan {
  title: string;
  description: string;
}

export interface BoardPlan {
  rounds: CategoryPlan[][];
  final: CategoryPlan;
  tiebreaker: CategoryPlan;
}

function cleanPlan(c: CategoryPlan | undefined): CategoryPlan {
  return { title: (c?.title ?? '').trim().slice(0, 40), description: (c?.description ?? '').trim() };
}

function cleanClue(c: Partial<ClueContent> | undefined): ClueContent {
  return {
    clue: (c?.clue ?? '').trim(),
    response: (c?.response ?? '').trim(),
    alternates: (c?.alternates ?? []).map((a) => a.trim()).filter(Boolean),
    funFact: (c?.funFact ?? '').trim(),
  };
}

// ---------------------------------------------------------------------------
// Step 1: categories
// ---------------------------------------------------------------------------

export async function planBoard(settings: AiSettings, o: GenOptions, signal?: AbortSignal): Promise<BoardPlan> {
  const p = planPrompt(o);
  for (let attempt = 0; attempt < 2; attempt++) {
    const out = await chatJson<Record<string, CategoryPlan[] | CategoryPlan>>(settings, {
      ...p,
      schemaName: 'board_plan',
      schema: planSchema(o.rounds),
      effort: 'low',
      signal,
    });
    const rounds = Array.from({ length: o.rounds }, (_, i) =>
      ((out[`round${i + 1}`] as CategoryPlan[]) ?? []).map(cleanPlan).filter((c) => c.title),
    );
    if (rounds.every((r) => r.length >= CATEGORIES_PER_ROUND)) {
      return {
        rounds: rounds.map((r) => r.slice(0, CATEGORIES_PER_ROUND)),
        final: cleanPlan(out.final as CategoryPlan),
        tiebreaker: cleanPlan(out.tiebreaker as CategoryPlan),
      };
    }
  }
  throw new AiError('The model did not return enough categories. Try again.');
}

export type PlanSlot = { round: number; index: number } | 'final' | 'tiebreaker';

export async function rerollCategory(
  settings: AiSettings,
  o: GenOptions,
  plan: BoardPlan,
  slot: PlanSlot,
): Promise<CategoryPlan> {
  const existing = [...plan.rounds.flat(), plan.final, plan.tiebreaker].map((c) => c.title);
  const where =
    slot === 'final'
      ? 'the Final round (one harder clue)'
      : slot === 'tiebreaker'
        ? 'the tiebreaker clue'
        : `round ${slot.round + 1}`;
  const out = await chatJson<CategoryPlan>(settings, {
    ...rerollPrompt(o, where, existing),
    schemaName: 'category',
    schema: singleCategoryPlanSchema,
    effort: 'low',
  });
  return cleanPlan(out);
}

// ---------------------------------------------------------------------------
// Step 2: clues, with fact-checking
// ---------------------------------------------------------------------------

/** Problems we can spot without AI. */
export function localProblems(items: ClueContent[]): Map<number, string> {
  const problems = new Map<number, string>();
  const seen = new Map<string, number>();
  items.forEach((c, i) => {
    const words = c.clue.split(/\s+/).filter(Boolean).length;
    if (!c.clue || !c.response) problems.set(i, 'The clue or response is empty.');
    else if (clueContainsResponse(c.clue, c.response)) problems.set(i, 'The clue contains the response.');
    else if (words > 45) problems.set(i, 'The clue is too long to read aloud comfortably.');
    else if (c.response.split(/\s+/).length > 8) problems.set(i, 'The response is too long.');
    const key = normalize(c.response);
    if (key && seen.has(key)) problems.set(i, 'Same response as another clue in this category.');
    else if (key) seen.set(key, i);
  });
  return problems;
}

type Stage = 'writing' | 'checking' | 'fixing';

async function aiCheck(
  settings: AiSettings,
  brief: CategoryBrief,
  items: ClueContent[],
  indexes: number[],
  difficulty: (i: number) => string,
  signal?: AbortSignal,
): Promise<Map<number, string>> {
  const payload: CheckItem[] = indexes.map((i) => ({ index: i, difficulty: difficulty(i), ...items[i] }));
  const out = await chatJson<{ results: { index: number; ok: boolean; problem: string }[] }>(settings, {
    ...checkPrompt(brief, payload),
    schemaName: 'fact_check',
    schema: checkSchema,
    effort: 'medium',
    signal,
  });
  const problems = new Map<number, string>();
  for (const r of out.results ?? []) {
    if (indexes.includes(r.index) && !r.ok) problems.set(r.index, r.problem || 'Flagged by the fact-checker.');
  }
  return problems;
}

/**
 * Checks `items`, rewrites anything flagged, and re-checks the rewrites,
 * up to two rounds of fixes. Returns the items and which ones are still flagged.
 */
async function checkAndFix(
  settings: AiSettings,
  brief: CategoryBrief,
  items: ClueContent[],
  difficulty: (i: number) => string,
  avoidResponses: string[],
  onStage: (s: Stage) => void,
  signal?: AbortSignal,
): Promise<{ items: ClueContent[]; flagged: Set<number>; rewritten: number; checked: boolean }> {
  let toCheck = items.map((_, i) => i);
  let flagged = new Map<number, string>();
  // Flagged clues the fixer didn't return a rewrite for stay flagged.
  let carried = new Map<number, string>();
  let rewritten = 0;
  let checked = true;
  for (let pass = 0; pass < 3; pass++) {
    onStage('checking');
    const local = localProblems(items);
    let ai = new Map<number, string>();
    try {
      ai = await aiCheck(settings, brief, items, toCheck, difficulty, signal);
    } catch (err) {
      if (signal?.aborted) throw err;
      // If checking fails we keep the clues rather than lose the work.
      checked = false;
    }
    flagged = new Map([...carried, ...local, ...ai]);
    if (flagged.size === 0 || pass === 2 || !checked) break;

    onStage('fixing');
    const fixIdx = [...flagged.keys()];
    const keep = items.filter((_, i) => !flagged.has(i)).map((c) => c.response);
    const out = await chatJson<{ clues: (ClueContent & { index: number })[] }>(settings, {
      ...fixPrompt(
        brief,
        fixIdx.map((i) => ({
          index: i,
          difficulty: difficulty(i),
          oldClue: items[i].clue,
          oldResponse: items[i].response,
          problem: flagged.get(i)!,
        })),
        [...keep, ...avoidResponses],
      ),
      schemaName: 'fixed_clues',
      schema: fixSchema,
      effort: 'low',
      signal,
    });
    const replaced: number[] = [];
    for (const fix of out.clues ?? []) {
      if (fixIdx.includes(fix.index)) {
        items[fix.index] = cleanClue(fix);
        replaced.push(fix.index);
      }
    }
    rewritten += replaced.length;
    if (replaced.length === 0) break;
    carried = new Map([...flagged].filter(([i]) => !replaced.includes(i)));
    toCheck = replaced;
  }
  return { items, flagged: new Set(flagged.keys()), rewritten, checked };
}

export interface CategoryResult {
  title: string;
  clues: ClueContent[];
  spare?: ClueContent;
  rewritten: number;
  unresolved: number;
  checked: boolean;
}

export async function writeCategory(
  settings: AiSettings,
  brief: CategoryBrief,
  avoidResponses: string[],
  onStage: (s: Stage) => void,
  signal?: AbortSignal,
): Promise<CategoryResult> {
  onStage('writing');
  let clues: ClueContent[] = [];
  let spare: ClueContent | undefined;
  for (let attempt = 0; attempt < 2 && clues.length < CLUES_PER_CATEGORY; attempt++) {
    const out = await chatJson<{ clues: ClueContent[]; spare: ClueContent }>(settings, {
      ...writeCategoryPrompt(brief, avoidResponses),
      schemaName: 'category_clues',
      schema: categoryCluesSchema,
      effort: 'low',
      signal,
    });
    clues = (out.clues ?? []).map(cleanClue).filter((c) => c.clue && c.response).slice(0, CLUES_PER_CATEGORY);
    spare = out.spare ? cleanClue(out.spare) : undefined;
  }
  if (clues.length < CLUES_PER_CATEGORY) throw new AiError('The model wrote too few clues for this category. Try again.');

  // Index 5 is the spare clue.
  const items = spare?.clue ? [...clues, spare] : [...clues];
  const difficulty = (i: number) => (i < CLUES_PER_CATEGORY ? difficultyLabel(i) : '3 of 5 (spare)');
  const result = await checkAndFix(settings, brief, items, difficulty, avoidResponses, onStage, signal);

  const main = result.items.slice(0, CLUES_PER_CATEGORY);
  let spareOut: ClueContent | undefined = result.items[CLUES_PER_CATEGORY];
  let spareOk = !!spareOut && !result.flagged.has(CLUES_PER_CATEGORY);
  // If a main clue is still flagged, swap in a good spare.
  const stillBad = [...result.flagged].filter((i) => i < CLUES_PER_CATEGORY);
  if (stillBad.length > 0 && spareOk) {
    main[stillBad[0]] = spareOut!;
    stillBad.shift();
    spareOk = false;
  }
  if (!spareOk) spareOut = undefined;
  return {
    title: brief.title,
    clues: main,
    spare: spareOut,
    rewritten: result.rewritten,
    unresolved: stillBad.length,
    checked: result.checked,
  };
}

export async function writeSingleClue(
  settings: AiSettings,
  brief: CategoryBrief,
  kind: SingleKind,
  avoidResponses: string[],
  onStage: (s: Stage) => void = () => {},
  signal?: AbortSignal,
  replacementIndex = 2,
): Promise<{ clue: ClueContent; rewritten: number; unresolved: number; checked: boolean }> {
  onStage('writing');
  const out = await chatJson<ClueContent>(settings, {
    ...singleCluePrompt(brief, kind, avoidResponses, replacementIndex),
    schemaName: 'clue',
    schema: singleClueSchema,
    effort: kind === 'final' ? 'medium' : 'low',
    signal,
  });
  const clue = cleanClue(out);
  if (!clue.clue || !clue.response) throw new AiError('The model returned an empty clue. Try again.');
  const label =
    kind === 'final' ? 'Final (harder)' : kind === 'tiebreaker' ? 'tiebreaker (medium-hard)' : difficultyLabel(replacementIndex);
  const result = await checkAndFix(settings, brief, [clue], () => label, avoidResponses, onStage, signal);
  return { clue: result.items[0], rewritten: result.rewritten, unresolved: result.flagged.size, checked: result.checked };
}

// ---------------------------------------------------------------------------
// Step 3: run everything, a few requests at a time
// ---------------------------------------------------------------------------

export type TaskStatus = 'waiting' | Stage | 'done' | 'error';

export interface TaskInfo {
  key: string;
  label: string;
  group: string;
  status: TaskStatus;
  error?: string;
  note?: string;
}

type TaskResult = { kind: 'category'; result: CategoryResult } | { kind: 'single'; clue: ClueContent };

const CONCURRENCY = 4;

export class BoardGenerator {
  private results = new Map<string, TaskResult>();
  private running = false;
  readonly tasks: TaskInfo[];

  constructor(
    private settings: AiSettings,
    private options: GenOptions,
    private plan: BoardPlan,
    private onChange: (tasks: TaskInfo[]) => void,
  ) {
    this.tasks = [
      ...plan.rounds.flatMap((cats, r) =>
        cats.map((c, i) => ({ key: `r${r}c${i}`, label: c.title, group: `Round ${r + 1}`, status: 'waiting' as TaskStatus })),
      ),
      { key: 'final', label: plan.final.title, group: 'Final', status: 'waiting' },
      { key: 'tiebreaker', label: plan.tiebreaker.title, group: 'Tiebreaker', status: 'waiting' },
    ];
  }

  private update(key: string, patch: Partial<TaskInfo>) {
    const t = this.tasks.find((x) => x.key === key);
    if (t) Object.assign(t, patch);
    this.onChange(this.tasks.map((x) => ({ ...x })));
  }

  private usedResponses(): string[] {
    return [...this.results.values()].flatMap((r) =>
      r.kind === 'category' ? r.result.clues.map((c) => c.response) : [r.clue.response],
    );
  }

  private brief(key: string): CategoryBrief {
    const base = { audience: this.options.audience, options: this.options, roundCount: this.plan.rounds.length };
    if (key === 'final' || key === 'tiebreaker') {
      const c = this.plan[key];
      return { ...base, title: c.title, description: c.description, roundIndex: 0, values: [] };
    }
    const [, r, i] = key.match(/^r(\d+)c(\d+)$/)!.map(Number);
    const c = this.plan.rounds[r][i];
    return { ...base, title: c.title, description: c.description, roundIndex: r, values: ROUND_VALUES[r] };
  }

  private async runTask(key: string, signal: AbortSignal) {
    const brief = this.brief(key);
    const onStage = (status: Stage) => this.update(key, { status });
    try {
      if (key === 'final' || key === 'tiebreaker') {
        const r = await writeSingleClue(this.settings, brief, key, this.usedResponses(), onStage, signal);
        this.results.set(key, { kind: 'single', clue: r.clue });
        this.update(key, { status: 'done', note: noteFor(r.rewritten, r.unresolved, r.checked) });
      } else {
        const r = await writeCategory(this.settings, brief, this.usedResponses(), onStage, signal);
        this.results.set(key, { kind: 'category', result: r });
        this.update(key, { status: 'done', note: noteFor(r.rewritten, r.unresolved, r.checked) });
      }
    } catch (err) {
      if (signal.aborted) {
        this.update(key, { status: 'waiting' });
        return;
      }
      this.update(key, { status: 'error', error: err instanceof Error ? err.message : String(err) });
    }
  }

  /** Runs every task that isn't done yet. Safe to call again to retry failures. */
  async run(signal: AbortSignal): Promise<boolean> {
    if (this.running) return false;
    this.running = true;
    try {
      const pending = this.tasks.filter((t) => !this.results.has(t.key)).map((t) => t.key);
      pending.forEach((k) => this.update(k, { status: 'waiting', error: undefined }));
      const queue = [...pending];
      const worker = async () => {
        while (queue.length > 0 && !signal.aborted) await this.runTask(queue.shift()!, signal);
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, worker));
      return this.tasks.every((t) => this.results.has(t.key));
    } finally {
      this.running = false;
    }
  }

  /** Rewrites any clue whose response repeats one elsewhere on the board. */
  async removeDuplicates(signal: AbortSignal): Promise<void> {
    const seen = new Set<string>();
    for (const t of this.tasks) {
      const r = this.results.get(t.key);
      if (!r) continue;
      if (r.kind === 'single') {
        seen.add(normalize(r.clue.response));
        continue;
      }
      for (let i = 0; i < r.result.clues.length; i++) {
        const key = normalize(r.result.clues[i].response);
        if (!seen.has(key)) {
          seen.add(key);
          continue;
        }
        try {
          const fresh = await writeSingleClue(this.settings, this.brief(t.key), 'replacement', this.usedResponses(), () => {}, signal, i);
          r.result.clues[i] = fresh.clue;
          seen.add(normalize(fresh.clue.response));
        } catch {
          // A repeated answer is a minor flaw; keep going.
        }
      }
    }
  }

  assemble(): Board {
    const cat = (key: string) => {
      const r = this.results.get(key);
      if (r?.kind !== 'category') throw new Error(`Missing clues for ${key}`);
      return { title: r.result.title, clues: r.result.clues, spare: r.result.spare };
    };
    const single = (key: 'final' | 'tiebreaker'): FinalContent => {
      const r = this.results.get(key);
      if (r?.kind !== 'single') throw new Error(`Missing ${key} clue`);
      return { ...r.clue, category: this.plan[key].title };
    };
    const raw: RawBoard = {
      rounds: this.plan.rounds.map((cats, ri) => cats.map((_, ci) => cat(`r${ri}c${ci}`))),
      final: single('final'),
      tiebreaker: single('tiebreaker'),
      audience: this.options.audience,
    };
    return assembleBoard(raw);
  }
}

function noteFor(rewritten: number, unresolved: number, checked: boolean): string | undefined {
  if (!checked) return 'Written, but the fact-check could not run';
  if (unresolved > 0) return `Checked; ${unresolved} clue${unresolved > 1 ? 's' : ''} may be shaky`;
  if (rewritten > 0) return `Checked; ${rewritten} clue${rewritten > 1 ? 's' : ''} rewritten`;
  return 'Checked';
}

/** Writes one fresh clue during the game (when a clue gets thrown out). */
export async function writeReplacementClue(
  settings: AiSettings,
  args: { categoryTitle: string; rowIndex: number; audience?: string; avoid: string[] },
): Promise<ClueContent> {
  const brief: CategoryBrief = {
    title: args.categoryTitle,
    description: '',
    roundIndex: 0,
    roundCount: 1,
    values: [],
    audience: args.audience ?? 'family',
  };
  const r = await writeSingleClue(settings, brief, 'replacement', args.avoid, () => {}, undefined, args.rowIndex);
  return r.clue;
}
