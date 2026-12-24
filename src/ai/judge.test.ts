import { describe, expect, it, vi } from 'vitest';
import { judgeResponse } from './judge';

const clue = { category: 'Rhyme Time', clue: 'A baby cat that rhymes with mitten', response: 'Kitten', alternates: [] };
const key = { apiKey: 'k', model: 'gpt-5' };

function aiSays(correct: boolean) {
  return vi.fn(
    async () =>
      new Response(
        JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ reasoning: 'r', correct }) } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
  );
}

describe('judgeResponse without a key', () => {
  it('accepts the card and harmless slips, and rejects anything else', async () => {
    expect(await judgeResponse(null, { ...clue, given: 'kitten' })).toEqual({ verdict: 'correct', source: 'match' });
    expect(await judgeResponse(null, { ...clue, given: 'kiten' })).toEqual({ verdict: 'correct', source: 'typo' });
    expect(await judgeResponse(null, { ...clue, given: 'Mitten' })).toEqual({ verdict: 'incorrect', source: 'card' });
  });
});

describe('judgeResponse with a key', () => {
  it('counts an exact match without asking the AI', async () => {
    const fetchMock = aiSays(false);
    expect(await judgeResponse(key, { ...clue, given: 'What is a kitten?' }, fetchMock as unknown as typeof fetch)).toEqual({
      verdict: 'correct',
      source: 'match',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks the AI about anything else, near-spellings included', async () => {
    const no = aiSays(false);
    expect(await judgeResponse(key, { ...clue, given: 'Mitten' }, no as unknown as typeof fetch)).toEqual({
      verdict: 'incorrect',
      source: 'ai',
    });
    const body = JSON.parse((no.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.messages[1].content).toContain('The player said: Mitten');

    const yes = aiSays(true);
    expect(await judgeResponse(key, { ...clue, given: 'kiten' }, yes as unknown as typeof fetch)).toEqual({
      verdict: 'correct',
      source: 'ai',
    });
    expect(yes).toHaveBeenCalledOnce();
  });

  it('falls back to the card if the AI judge can’t be reached', async () => {
    const down = vi.fn(async () => new Response(JSON.stringify({ error: { message: 'Incorrect API key' } }), { status: 401 }));
    const r = await judgeResponse(key, { ...clue, given: 'Mitten' }, down as unknown as typeof fetch);
    expect(r.verdict).toBe('incorrect');
    expect(r.source).toBe('card');
    expect(r.aiError).toMatch(/API key/);
  });
});
