import { checkAnswer } from '../judge/match';
import { chatJson, type AiSettings, type FetchFn } from './openai';
import { judgePrompt, judgeSchema } from './prompts';

/**
 * Where a verdict came from: 'match' the answer card exactly, 'typo' the card
 * with a harmless spelling slip, 'card' not on the card (and no AI judge to
 * ask), 'ai' the AI judge.
 */
export type JudgeResult = {
  verdict: 'correct' | 'incorrect';
  source: 'match' | 'typo' | 'card' | 'ai';
  /** Set when the AI judge should have been asked but couldn't be reached. */
  aiError?: string;
};

export interface JudgeArgs {
  category: string;
  clue: string;
  response: string;
  alternates: string[];
  given: string;
}

/**
 * Checks a response without revealing the answer. An exact match with the
 * answer card counts at once. Anything else goes to the AI judge when a key is
 * connected, because only it can tell a spelling slip from a different word,
 * or a right answer said another way. Without one, the card decides.
 */
export async function judgeResponse(settings: AiSettings | null, args: JudgeArgs, fetchImpl?: FetchFn): Promise<JudgeResult> {
  const local = checkAnswer(args.given, args.response, args.alternates);
  if (local === 'exact') return { verdict: 'correct', source: 'match' };
  const offline: JudgeResult = local === 'typo' ? { verdict: 'correct', source: 'typo' } : { verdict: 'incorrect', source: 'card' };
  if (!settings?.apiKey || !settings.model) return offline;
  try {
    const out = await chatJson<{ reasoning: string; correct: boolean }>(
      settings,
      {
        ...judgePrompt(args),
        schemaName: 'judgement',
        schema: judgeSchema,
        effort: 'low',
        timeoutMs: 25_000,
        maxRetries: 1,
      },
      fetchImpl,
    );
    return { verdict: out.correct ? 'correct' : 'incorrect', source: 'ai' };
  } catch (err) {
    return { ...offline, aiError: err instanceof Error ? err.message : String(err) };
  }
}
