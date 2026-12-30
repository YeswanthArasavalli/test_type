import { describe, expect, it } from 'vitest';
import {
  AI_PROVIDER_PRESETS,
  discoverProviderModels,
  isLocalProviderBaseUrl,
  parseGeneratedPassageContent,
  parseModelList,
  requestProviderPassage,
  validateGeneratedText,
  validateGenerationInput,
  validateProviderBaseUrl,
  validateProviderConnection,
} from './aiGeneration';
import { generateRequest } from '../api/generate';

const input = {
  category: 'Legal English',
  subject: 'Administrative appeal',
  difficulty: 'Expert',
  targetStandardizedWords: 100,
  durationMinutes: 5,
  targetWpm: 45,
  punctuationComplexity: 'Advanced',
  numericalComplexity: 'Moderate',
};
const env = {
  AI_PROVIDER_ID: 'Mock proxy',
  AI_MODEL: 'mock-model',
  AI_BASE_URL: 'https://provider.invalid/v1',
  AI_API_KEY: 'server-only-key',
  AI_ACCESS_KEY: 'test-private-key-12345678901234567890',
};
const passageText = Array.from(
  { length: 8 },
  (_, i) => `Paragraph ${i + 1} explains the administrative review, supporting record, and written reasons for a fair outcome.`,
).join('\n\n');

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('optional AI generation', () => {
  it('validates request bounds and requires explicit reference-text consent', () => {
    expect(() => validateGenerationInput({ ...input, referenceText: 'private text' })).toThrow(/consent/);
    expect(validateGenerationInput({ ...input, referenceText: 'private text', referenceConsent: true }).referenceText).toBe('private text');
    expect(() => validateGenerationInput({ ...input, targetStandardizedWords: 20 })).toThrow(/length/);
  });

  it('reports short and repeated content, and rejects executable-looking text', () => {
    expect(validateGeneratedText('<script>alert(1)</script>', 100).safe).toBe(false);
    expect(validateGeneratedText('Short text.', 100).warnings.some((x) => x.includes('shorter'))).toBe(true);
    const text = Array.from({ length: 8 }, (_, i) => `Paragraph ${i} discusses record review and reasoned decisions in detail.`).join('\n\n');
    expect(validateGeneratedText(`${text}\n\n${text}`, 100).warnings).toContain('Repeated paragraphs were detected.');
  });

  it('keeps the legacy server route disabled without server configuration and rejects unauthorized requests', async () => {
    expect((await generateRequest({ method: 'POST', body: input, env: {} })).status).toBe(503);
    expect((await generateRequest({ method: 'POST', body: input, env, headers: { 'x-ai-access-key': 'wrong' } })).status).toBe(401);
    expect((await generateRequest({ method: 'GET', env: {} })).body).toMatchObject({ configured: false });
  });

  it('uses mocked server provider responses, validates output, and never retries errors', async () => {
    let calls = 0;
    const fetcher = (async () => {
      calls++;
      return jsonResponse({
        choices: [
          {
            message: {
              content: JSON.stringify({
                title: 'Synthetic review',
                text: Array.from(
                  { length: 8 },
                  (_, i) => `Paragraph ${i} explains the administrative review, supporting record, and written reasons for a fair outcome.`,
                ).join('\n\n'),
              }),
            },
          },
        ],
      });
    }) as typeof fetch;
    const res = await generateRequest({ method: 'POST', headers: { 'x-ai-access-key': env.AI_ACCESS_KEY }, body: input, env, ip: 'test-success', fetcher });
    expect(res.status).toBe(200);
    expect(calls).toBe(1);
    const err = await generateRequest({
      method: 'POST',
      headers: { 'x-ai-access-key': env.AI_ACCESS_KEY },
      body: input,
      env,
      ip: 'test-error',
      fetcher: async () => new Response('secret error body', { status: 500 }),
    });
    expect(err.status).toBe(502);
    expect(JSON.stringify(err.body)).not.toContain('secret error body');
  });

  it('maps mocked server timeout and malformed provider output to safe single-attempt errors', async () => {
    const timeout = await generateRequest({
      method: 'POST',
      headers: { 'x-ai-access-key': env.AI_ACCESS_KEY },
      body: input,
      env,
      ip: 'test-timeout',
      fetcher: async () => {
        const error = new Error('internal detail');
        error.name = 'TimeoutError';
        throw error;
      },
    });
    expect(timeout.status).toBe(504);
    expect(JSON.stringify(timeout.body)).not.toContain('internal detail');
    const invalid = await generateRequest({
      method: 'POST',
      headers: { 'x-ai-access-key': env.AI_ACCESS_KEY },
      body: input,
      env,
      ip: 'test-invalid',
      fetcher: async () => jsonResponse({ choices: [{ message: { content: 'not valid JSON' } }] }),
    });
    expect(invalid.status).toBe(502);
    expect(JSON.stringify(invalid.body)).toContain('invalid response structure');
  });
});

describe('BYOK provider configuration', () => {
  it('offers presets for OpenAI, OpenRouter, Groq, local Ollama, and Custom', () => {
    expect(AI_PROVIDER_PRESETS.map((preset) => preset.label)).toEqual(['OpenAI', 'OpenRouter', 'Groq', 'Ollama (Local)', 'Custom']);
    expect(AI_PROVIDER_PRESETS.find((preset) => preset.label === 'OpenAI')?.baseUrl).toBe('https://api.openai.com/v1');
    expect(AI_PROVIDER_PRESETS.find((preset) => preset.label === 'OpenRouter')?.baseUrl).toBe('https://openrouter.ai/api/v1');
    expect(AI_PROVIDER_PRESETS.find((preset) => preset.label === 'Groq')?.baseUrl).toBe('https://api.groq.com/openai/v1');
    expect(AI_PROVIDER_PRESETS.find((preset) => preset.label === 'Ollama (Local)')?.baseUrl).toBe('http://localhost:11434/v1');
    expect(AI_PROVIDER_PRESETS.find((preset) => preset.label === 'Custom')?.baseUrl).toBe('');
  });

  it('accepts https and loopback http base URLs while stripping trailing slashes', () => {
    expect(validateProviderBaseUrl('  https://api.openai.com/v1///  ')).toBe('https://api.openai.com/v1');
    expect(validateProviderBaseUrl('https://openrouter.ai/api/v1/')).toBe('https://openrouter.ai/api/v1');
    expect(validateProviderBaseUrl('http://localhost:11434/v1/')).toBe('http://localhost:11434/v1');
    expect(validateProviderBaseUrl('http://127.0.0.1:11434/v1')).toBe('http://127.0.0.1:11434/v1');
    expect(isLocalProviderBaseUrl('http://localhost:11434/v1')).toBe(true);
    expect(isLocalProviderBaseUrl('http://127.0.0.1:1234/v1')).toBe(true);
    expect(isLocalProviderBaseUrl('https://api.openai.com/v1')).toBe(false);
  });

  it('rejects remote http, invalid schemes, embedded credentials, and query strings', () => {
    for (const value of [
      'http://api.example.com/v1',
      'http://localhost.evil.example/v1',
      'ftp://api.example.com/v1',
      'file:///tmp/models',
      'javascript:alert(1)',
      '',
    ]) {
      expect(() => validateProviderBaseUrl(value)).toThrow();
    }
    expect(() => validateProviderBaseUrl('http://api.example.com/v1')).toThrow(/https:\/\/.*localhost/u);
    expect(() => validateProviderBaseUrl('https://user:pass@api.example.com/v1')).toThrow(/credentials/u);
    expect(() => validateProviderBaseUrl('https://api.example.com/v1?key=1')).toThrow(/query/u);
    expect(() => validateProviderBaseUrl('https://api.example.com/v1#fragment')).toThrow(/fragment/u);
  });

  it('requires an API key for remote providers but not for loopback providers', () => {
    expect(validateProviderConnection({ baseUrl: 'https://api.openai.com/v1', apiKey: '  sk-test  ' })).toEqual({
      baseUrl: 'https://api.openai.com/v1',
      apiKey: 'sk-test',
      local: false,
    });
    expect(validateProviderConnection({ baseUrl: 'http://localhost:11434/v1' })).toEqual({
      baseUrl: 'http://localhost:11434/v1',
      apiKey: '',
      local: true,
    });
    expect(() => validateProviderConnection({ baseUrl: 'https://api.openai.com/v1', apiKey: '   ' })).toThrow(/API key/u);
  });
});

describe('BYOK model discovery', () => {
  it('parses, deduplicates, and alphabetically sorts model IDs', () => {
    expect(
      parseModelList({
        data: [{ id: 'zeta-model' }, { id: 'alpha-model' }, { id: 'alpha-model' }, { id: '' }, { id: 42 }, null],
      }),
    ).toEqual(['alpha-model', 'zeta-model']);
    expect(parseModelList([{ id: 'b' }, 'a'])).toEqual(['a', 'b']);
    expect(() => parseModelList({ data: 'not-an-array' })).toThrow(/malformed model list/u);
    expect(() => parseModelList({ data: [] })).toThrow(/no usable models/u);
  });

  it('calls GET /models with a trimmed bearer key, sorts discovered models, and never retries', async () => {
    const calls: Array<{ url: string; method: string; authorization: string | undefined }> = [];
    const fetcher = (async (rawUrl: RequestInfo | URL, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      calls.push({ url: String(rawUrl), method: init?.method ?? 'GET', authorization: headers?.authorization });
      return jsonResponse({ data: [{ id: 'gpt-zeta' }, { id: 'gpt-alpha' }] });
    }) as typeof fetch;

    await expect(
      discoverProviderModels({ baseUrl: 'https://api.openai.com/v1/', apiKey: '  sk-test  ', fetcher }),
    ).resolves.toEqual(['gpt-alpha', 'gpt-zeta']);
    expect(calls).toEqual([{ url: 'https://api.openai.com/v1/models', method: 'GET', authorization: 'Bearer sk-test' }]);
  });

  it('allows an empty key for localhost Ollama and omits the authorization header', async () => {
    const calls: Array<{ url: string; authorization: string | undefined }> = [];
    const fetcher = (async (rawUrl: RequestInfo | URL, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      calls.push({ url: String(rawUrl), authorization: headers?.authorization });
      return jsonResponse({ data: [{ id: 'llama3' }] });
    }) as typeof fetch;

    await expect(discoverProviderModels({ baseUrl: 'http://localhost:11434/v1', apiKey: '', fetcher })).resolves.toEqual(['llama3']);
    expect(calls).toEqual([{ url: 'http://localhost:11434/v1/models', authorization: undefined }]);
  });

  it('blocks remote discovery without a key before any network request', async () => {
    let calls = 0;
    const fetcher = (async () => {
      calls++;
      return jsonResponse({ data: [] });
    }) as typeof fetch;
    await expect(discoverProviderModels({ baseUrl: 'https://api.openai.com/v1', apiKey: '', fetcher })).rejects.toThrow(/API key/u);
    expect(calls).toBe(0);
  });

  it('returns actionable, sanitized errors for auth, missing /models, rate limits, and CORS/network failures', async () => {
    const base = { baseUrl: 'https://api.openai.com/v1', apiKey: 'sk-test' };
    await expect(
      discoverProviderModels({ ...base, fetcher: (async () => jsonResponse({ error: 'secret' }, 401)) as typeof fetch }),
    ).rejects.toThrow(/rejected the API key/u);
    await expect(
      discoverProviderModels({ ...base, fetcher: (async () => new Response('secret body', { status: 404 })) as typeof fetch }),
    ).rejects.toThrow(/does not expose GET \/models.*Model ID manually/iu);
    await expect(
      discoverProviderModels({ ...base, fetcher: (async () => new Response('secret body', { status: 429 })) as typeof fetch }),
    ).rejects.toThrow(/rate limiting/u);
    await expect(
      discoverProviderModels({ ...base, fetcher: (async () => jsonResponse({ data: [] })) as typeof fetch }),
    ).rejects.toThrow(/no usable models/u);
    const remoteNetwork = discoverProviderModels({
      ...base,
      fetcher: (async () => {
        throw new TypeError('Failed to fetch');
      }) as typeof fetch,
    });
    await expect(remoteNetwork).rejects.toThrow(/allows browser \(CORS\) requests/u);
    const localNetwork = discoverProviderModels({
      baseUrl: 'http://127.0.0.1:11434/v1',
      fetcher: (async () => {
        throw new TypeError('Failed to fetch');
      }) as typeof fetch,
    });
    await expect(localNetwork).rejects.toThrow(/OLLAMA_ORIGINS=\*/u);
  });

  it('times out discovery once without retrying', async () => {
    let calls = 0;
    const fetcher = ((_url: RequestInfo | URL, init?: RequestInit) => {
      calls++;
      return new Promise<Response>((_resolve, reject) => {
        if (init?.signal?.aborted) {
          reject(new DOMException('Aborted', 'AbortError'));
          return;
        }
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
      });
    }) as typeof fetch;
    await expect(
      discoverProviderModels({ baseUrl: 'https://api.openai.com/v1', apiKey: 'sk-test', timeoutMs: 10, fetcher }),
    ).rejects.toThrow(/timed out/u);
    expect(calls).toBe(1);
  });
});

describe('BYOK chat completion parsing and requests', () => {
  it('parses direct and markdown-fenced JSON responses and rejects malformed structures', () => {
    expect(parseGeneratedPassageContent('{"title":"Direct title","text":"Direct body"}')).toEqual({ title: 'Direct title', text: 'Direct body' });
    expect(parseGeneratedPassageContent('```json\n{"title":"Fenced title","text":"Fenced body"}\n```')).toEqual({
      title: 'Fenced title',
      text: 'Fenced body',
    });
    expect(parseGeneratedPassageContent('Here is the passage:\n```JSON\n{"title":"Embedded","text":"  Body text  "}\n```\nReady.')).toEqual({
      title: 'Embedded',
      text: '  Body text  ',
    });
    expect(() => parseGeneratedPassageContent('not JSON')).toThrow(/invalid response structure/u);
    expect(() => parseGeneratedPassageContent('{"title":"Missing text"}')).toThrow(/invalid response structure/u);
    expect(() => parseGeneratedPassageContent('{"title":"Empty","text":"   "}')).toThrow(/invalid response structure/u);
  });

  it('posts to /chat/completions with selected model, prompt, bearer key, and parses fenced JSON without retries', async () => {
    const calls: Array<{ url: string; headers: Record<string, string>; body: { model?: string; messages?: Array<{ role: string; content: string }> } }> = [];
    const fetcher = (async (rawUrl: RequestInfo | URL, init?: RequestInit) => {
      calls.push({
        url: String(rawUrl),
        headers: init?.headers as Record<string, string>,
        body: JSON.parse(String(init?.body)) as { model?: string; messages?: Array<{ role: string; content: string }> },
      });
      return jsonResponse({
        choices: [{ message: { content: `\`\`\`json\n${JSON.stringify({ title: 'Fenced review', text: passageText })}\n\`\`\`` } }],
      });
    }) as typeof fetch;

    const generation = validateGenerationInput({ ...input, referenceText: 'Fictional records context.', referenceConsent: true });
    const result = await requestProviderPassage({
      baseUrl: 'https://api.openai.com/v1/',
      apiKey: ' sk-test ',
      model: 'gpt-alpha',
      generation,
      fetcher,
    });

    expect(result).toEqual({ title: 'Fenced review', text: passageText });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe('https://api.openai.com/v1/chat/completions');
    expect(calls[0]?.headers.authorization).toBe('Bearer sk-test');
    expect(calls[0]?.headers['content-type']).toBe('application/json');
    expect(calls[0]?.body.model).toBe('gpt-alpha');
    expect(calls[0]?.body.messages).toHaveLength(1);
    expect(calls[0]?.body.messages?.[0]?.role).toBe('user');
    expect(calls[0]?.body.messages?.[0]?.content).toContain('Subject: Administrative appeal');
    expect(calls[0]?.body.messages?.[0]?.content).toContain('Fictional records context.');
  });

  it('requires a selected model and remote API key before sending, and allows local Ollama without a key', async () => {
    const generation = validateGenerationInput(input);
    const base = { baseUrl: 'https://api.openai.com/v1', apiKey: 'sk-test', model: 'gpt-alpha', generation };
    let calls = 0;
    const fetcher = (async (_rawUrl: RequestInfo | URL, init?: RequestInit) => {
      calls++;
      expect((init?.headers as Record<string, string> | undefined)?.authorization).toBeUndefined();
      return jsonResponse({ choices: [{ message: { content: JSON.stringify({ title: 'Local', text: passageText }) } }] });
    }) as typeof fetch;

    await expect(requestProviderPassage({ ...base, model: '   ', fetcher })).rejects.toThrow(/model ID/u);
    await expect(requestProviderPassage({ ...base, apiKey: '', fetcher })).rejects.toThrow(/API key/u);
    expect(calls).toBe(0);

    await expect(
      requestProviderPassage({ ...base, baseUrl: 'http://localhost:11434/v1', apiKey: '', fetcher }),
    ).resolves.toEqual({ title: 'Local', text: passageText });
    expect(calls).toBe(1);
  });

  it('maps provider errors, malformed output, timeouts, and cancellation to safe single-attempt messages', async () => {
    const generation = validateGenerationInput(input);
    const base = { baseUrl: 'https://api.openai.com/v1', apiKey: 'sk-test', model: 'gpt-alpha', generation };

    await expect(
      requestProviderPassage({ ...base, fetcher: (async () => jsonResponse({ error: 'secret' }, 403)) as typeof fetch }),
    ).rejects.toThrow(/rejected the API key/u);
    await expect(
      requestProviderPassage({ ...base, fetcher: (async () => new Response('secret body', { status: 500 })) as typeof fetch }),
    ).rejects.toThrow(/HTTP 500.*No automatic retry/u);
    await expect(
      requestProviderPassage({ ...base, fetcher: (async () => jsonResponse({ choices: [] })) as typeof fetch }),
    ).rejects.toThrow(/invalid response structure/u);
    await expect(
      requestProviderPassage({
        ...base,
        fetcher: (async () => jsonResponse({ choices: [{ message: { content: 'not JSON' } }] })) as typeof fetch,
      }),
    ).rejects.toThrow(/invalid response structure/u);

    const timeoutFetcher = ((_url: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
      });
    }) as typeof fetch;
    await expect(requestProviderPassage({ ...base, timeoutMs: 10, fetcher: timeoutFetcher })).rejects.toThrow(/timed out/u);

    const controller = new AbortController();
    let cancelledCalls = 0;
    const cancellingFetcher = ((_url: RequestInfo | URL, init?: RequestInit) => {
      cancelledCalls++;
      return new Promise<Response>((_resolve, reject) => {
        if (init?.signal?.aborted) {
          reject(new DOMException('Aborted', 'AbortError'));
          return;
        }
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
      });
    }) as typeof fetch;
    const pending = requestProviderPassage({ ...base, signal: controller.signal, fetcher: cancellingFetcher });
    controller.abort();
    await expect(pending).rejects.toThrow(/Generation cancelled locally/u);
    expect(cancelledCalls).toBe(1);
  });
});
