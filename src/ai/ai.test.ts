import { describe, expect, it, vi } from 'vitest';
import { AiError, chatJson, isChatModel, listModels, pickDefaultModel } from './openai';
import { localProblems } from './generate';
import { planSchema } from './prompts';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function completion(content: unknown) {
  return jsonResponse(200, { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(content) } }] });
}

const req = { system: 's', user: 'u', schemaName: 'x', schema: { type: 'object' }, effort: 'low' as const };

describe('chatJson', () => {
  it('sends a strict JSON schema and parses the answer', async () => {
    const fetchMock = vi.fn(async () => completion({ ok: 1 }));
    const out = await chatJson({ apiKey: 'k', model: 'gpt-5' }, req, fetchMock as unknown as typeof fetch);
    expect(out).toEqual({ ok: 1 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    const body = JSON.parse(init.body as string);
    expect(body.response_format.json_schema.strict).toBe(true);
    expect(body.reasoning_effort).toBe('low');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer k');
  });

  it('does not send reasoning_effort to non-reasoning models', async () => {
    const fetchMock = vi.fn(async () => completion({}));
    await chatJson({ apiKey: 'k', model: 'gpt-4.1' }, req, fetchMock as unknown as typeof fetch);
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.reasoning_effort).toBeUndefined();
  });

  it('retries without reasoning_effort if the model rejects it', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(400, { error: { message: "Unsupported parameter: 'reasoning_effort'" } }))
      .mockResolvedValueOnce(completion({ ok: 2 }));
    const out = await chatJson({ apiKey: 'k', model: 'gpt-5-test' }, req, fetchMock as unknown as typeof fetch);
    expect(out).toEqual({ ok: 2 });
    const second = JSON.parse((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body as string);
    expect(second.reasoning_effort).toBeUndefined();
  });

  it('gives a clear message for a bad key and does not retry', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(401, { error: { message: 'Incorrect API key' } }));
    await expect(chatJson({ apiKey: 'bad', model: 'gpt-5' }, req, fetchMock as unknown as typeof fetch)).rejects.toThrow(
      'OpenAI rejected the API key',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports an out-of-credits account', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(429, { error: { code: 'insufficient_quota', message: 'quota' } }));
    await expect(chatJson({ apiKey: 'k', model: 'gpt-5' }, req, fetchMock as unknown as typeof fetch)).rejects.toThrow(
      'out of credits',
    );
  });

  it('retries a server error', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(503, {}))
      .mockResolvedValueOnce(completion({ ok: 3 }));
    const promise = chatJson({ apiKey: 'k', model: 'gpt-5' }, req, fetchMock as unknown as typeof fetch);
    await vi.advanceTimersByTimeAsync(2000);
    await expect(promise).resolves.toEqual({ ok: 3 });
    vi.useRealTimers();
  });

  it('requires a key', async () => {
    await expect(chatJson({ apiKey: '', model: 'gpt-5' }, req)).rejects.toBeInstanceOf(AiError);
  });
});

describe('models', () => {
  it('lists chat models only', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(200, { data: ['gpt-5', 'gpt-4o-realtime-preview', 'text-embedding-3-small', 'gpt-5-mini', 'tts-1'].map((id) => ({ id })) }),
    );
    expect(await listModels('k', fetchMock as unknown as typeof fetch)).toEqual(['gpt-5', 'gpt-5-mini']);
    expect(isChatModel('gpt-image-1')).toBe(false);
  });

  it('picks the newest full model by default', () => {
    expect(pickDefaultModel(['gpt-4.1', 'gpt-5', 'gpt-5.2', 'gpt-5.2-mini', 'gpt-4o'])).toBe('gpt-5.2');
    expect(pickDefaultModel(['gpt-5-mini', 'gpt-4o-mini'])).toBe('gpt-5-mini');
    expect(pickDefaultModel(['gpt-4o', 'o3'])).toBe('gpt-4o');
  });
});

describe('generation helpers', () => {
  it('builds a plan schema with one key per round', () => {
    expect(planSchema(2).required).toEqual(['round1', 'round2', 'final', 'tiebreaker']);
    expect(planSchema(1).required).toEqual(['round1', 'final', 'tiebreaker']);
  });

  it('flags giveaways, empties and duplicates locally', () => {
    const c = (clue: string, response: string) => ({ clue, response, alternates: [], funFact: '' });
    const problems = localProblems([
      c('Rudolph has a shiny red nose', 'Rudolph'),
      c('This snowman came alive when given a magic hat', 'Frosty'),
      c('', 'Nothing'),
      c('Another snowman clue that is different', 'Frosty'),
    ]);
    expect([...problems.keys()].sort()).toEqual([0, 2, 3]);
  });
});
