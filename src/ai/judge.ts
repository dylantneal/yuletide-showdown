import { localMatch } from '../judge/match';
import { chatJson, type AiSettings } from './openai';
import { judgePrompt, judgeSchema } from './prompts';

export type JudgeResult =
  | { verdict: 'correct' | 'incorrect'; source: 'match' | 'ai' }
  | { verdict: 'unknown'; error: string };

export interface JudgeArgs {
  category: string;
  clue: string;
  response: string;
  alternates: string[];
  given: string;
}

/** The judge's "unknown" when there is no API key to ask the AI with (a practice board, say). */
export const NO_AI_JUDGE = 'Not an exact match, and the AI judge needs an API key.';

/**
 * Checks a spoken response without revealing the answer: an instant local
 * match first, then the AI judge for anything unclear.
 */
export async function judgeResponse(settings: AiSettings | null, args: JudgeArgs): Promise<JudgeResult> {
  if (localMatch(args.given, args.response, args.alternates) === 'match') {
    return { verdict: 'correct', source: 'match' };
  }
  if (!settings?.apiKey || !settings.model) {
    return { verdict: 'unknown', error: NO_AI_JUDGE };
  }
  try {
    const out = await chatJson<{ reasoning: string; correct: boolean }>(settings, {
      ...judgePrompt(args),
      schemaName: 'judgement',
      schema: judgeSchema,
      effort: 'low',
      timeoutMs: 25_000,
      maxRetries: 1,
    });
    return { verdict: out.correct ? 'correct' : 'incorrect', source: 'ai' };
  } catch (err) {
    return { verdict: 'unknown', error: err instanceof Error ? err.message : String(err) };
  }
}
