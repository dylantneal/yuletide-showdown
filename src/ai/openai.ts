// Thin wrapper around the OpenAI Chat Completions API, called straight from
// the browser. Your key is kept in this browser's local storage only.

export interface AiSettings {
  apiKey: string;
  model: string;
}

export class AiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly retryable = false,
  ) {
    super(message);
  }
}

const BASE_URL = 'https://api.openai.com/v1';

export type FetchFn = typeof fetch;

/** Models that rejected `reasoning_effort`, so we stop sending it to them. */
const noReasoningParam = new Set<string>();

export function isChatModel(id: string): boolean {
  if (!/^(gpt-|o\d|chatgpt-)/.test(id)) return false;
  return !/(audio|realtime|tts|transcribe|image|search|embedding|instruct|moderation|codex|computer-use|dall-e|whisper|deep-research|-pro\b|oss)/.test(id);
}

/** Picks a sensible default: the newest full GPT model, then a mini, then anything. */
export function pickDefaultModel(ids: string[]): string {
  const version = (id: string, suffix: string) => {
    const m = id.match(new RegExp(`^gpt-(\\d+(?:\\.\\d+)?)${suffix}$`));
    return m ? parseFloat(m[1]) : -1;
  };
  for (const suffix of ['', '-mini']) {
    const best = ids
      .filter((id) => version(id, suffix) >= 0)
      .sort((a, b) => version(b, suffix) - version(a, suffix))[0];
    if (best) return best;
  }
  return ids.find((id) => id === 'gpt-4o') ?? ids[0] ?? '';
}

function supportsReasoningEffort(model: string): boolean {
  return /^(o\d|gpt-([5-9]|\d\d))/.test(model) && !model.includes('chat') && !noReasoningParam.has(model);
}

async function toAiError(res: Response): Promise<AiError> {
  let message = '';
  let code = '';
  try {
    const data = await res.json();
    message = data?.error?.message ?? '';
    code = data?.error?.code ?? '';
  } catch {
    // Not JSON; fall through to the generic messages.
  }
  if (res.status === 401) return new AiError('OpenAI rejected the API key. Check it on the Setup screen.', 401);
  if (res.status === 429 && code === 'insufficient_quota') {
    return new AiError('Your OpenAI account is out of credits, or billing is not set up yet.', 429);
  }
  if (res.status === 429) return new AiError('OpenAI is rate-limiting requests. Trying again…', 429, true);
  if (res.status === 404 || code === 'model_not_found') {
    return new AiError('That model is not available to your API key. Pick another on the Setup screen.', res.status);
  }
  if (res.status >= 500) return new AiError('OpenAI had a server problem. Trying again…', res.status, true);
  if (/response_format|json_schema/i.test(message)) {
    return new AiError('That model does not support structured answers. Pick a newer model on the Setup screen.', res.status);
  }
  return new AiError(message || `OpenAI request failed (${res.status})`, res.status);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function listModels(apiKey: string, fetchImpl: FetchFn = fetch): Promise<string[]> {
  let res: Response;
  try {
    res = await fetchImpl(`${BASE_URL}/models`, { headers: { Authorization: `Bearer ${apiKey}` } });
  } catch {
    throw new AiError("Couldn't reach OpenAI. Check your internet connection.", undefined, true);
  }
  if (!res.ok) throw await toAiError(res);
  const data = await res.json();
  const ids: string[] = (data?.data ?? []).map((m: { id: string }) => m.id);
  return ids.filter(isChatModel).sort();
}

export interface JsonRequest {
  system: string;
  user: string;
  schemaName: string;
  schema: Record<string, unknown>;
  /** Thinking effort for reasoning models; ignored by models that don't support it. */
  effort?: 'low' | 'medium' | 'high';
  timeoutMs?: number;
  /** How many times to retry temporary failures (default 3). */
  maxRetries?: number;
  signal?: AbortSignal;
}

async function requestOnce<T>(settings: AiSettings, req: JsonRequest, fetchImpl: FetchFn): Promise<T> {
  const body: Record<string, unknown> = {
    model: settings.model,
    messages: [
      { role: 'system', content: req.system },
      { role: 'user', content: req.user },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: { name: req.schemaName, strict: true, schema: req.schema },
    },
  };
  const sendEffort = !!req.effort && supportsReasoningEffort(settings.model);
  if (sendEffort) body.reasoning_effort = req.effort;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort('timeout'), req.timeoutMs ?? 180_000);
  const onAbort = () => controller.abort('cancelled');
  req.signal?.addEventListener('abort', onAbort);

  let res: Response;
  try {
    res = await fetchImpl(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.apiKey}` },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    if (req.signal?.aborted) throw new AiError('Cancelled');
    if (controller.signal.aborted) throw new AiError('OpenAI took too long to answer.', undefined, true);
    throw new AiError("Couldn't reach OpenAI. Check your internet connection.", undefined, true);
  } finally {
    clearTimeout(timeout);
    req.signal?.removeEventListener('abort', onAbort);
  }

  if (!res.ok) {
    const err = await toAiError(res);
    if (res.status === 400 && sendEffort && /reasoning/i.test(err.message)) {
      noReasoningParam.add(settings.model);
      return requestOnce<T>(settings, req, fetchImpl);
    }
    throw err;
  }

  const data = await res.json();
  const choice = data?.choices?.[0];
  if (choice?.message?.refusal) throw new AiError(`The model declined: ${choice.message.refusal}`);
  if (choice?.finish_reason === 'length') throw new AiError('The answer was cut off. Trying again…', undefined, true);
  try {
    return JSON.parse(choice?.message?.content ?? '') as T;
  } catch {
    throw new AiError('Got an unreadable answer from OpenAI. Trying again…', undefined, true);
  }
}

/** Sends a request whose answer must match `schema`, retrying temporary failures. */
export async function chatJson<T>(settings: AiSettings, req: JsonRequest, fetchImpl: FetchFn = fetch): Promise<T> {
  if (!settings.apiKey) throw new AiError('Add your OpenAI API key on the Setup screen first.');
  if (!settings.model) throw new AiError('Pick a model on the Setup screen first.');
  const delays = [1500, 4000, 9000].slice(0, req.maxRetries ?? 3);
  for (let attempt = 0; ; attempt++) {
    try {
      return await requestOnce<T>(settings, req, fetchImpl);
    } catch (err) {
      const retryable = err instanceof AiError && err.retryable;
      if (!retryable || attempt >= delays.length || req.signal?.aborted) throw err;
      await sleep(delays[attempt]);
    }
  }
}
