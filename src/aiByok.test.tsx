import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GenerationPanel } from './Phase3';
import { buildBackup, clearUserData, saveCustomPassage, type CustomPassage } from './storage';

const sentinelKey = 'sk-byok-local-sentinel-9f3a7c2e';
const generatedText = Array.from({ length: 8 }, (_, index) =>
  Array.from(
    { length: 4 },
    (_, sentence) =>
      `Paragraph ${index + 1}, sentence ${sentence + 1}, records the administrative review, the supporting documents, the hearing notes, and the written reasons for a fair decision.`,
  ).join(' '),
).join('\n\n');

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
}

function installProviderFetch() {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetcher = vi.fn(async (rawUrl: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(rawUrl), init });
    if (String(rawUrl) === 'https://api.openai.com/v1/models') {
      return jsonResponse({ data: [{ id: 'gpt-zeta' }, { id: 'gpt-alpha' }, { id: 'gpt-middle' }, { id: 'gpt-alpha' }] });
    }
    if (String(rawUrl) === 'https://api.openai.com/v1/chat/completions') {
      return jsonResponse({
        choices: [
          {
            message: {
              content: `\`\`\`json\n${JSON.stringify({ title: 'Mock generated review', text: generatedText })}\n\`\`\``,
            },
          },
        ],
      });
    }
    throw new Error(`Unexpected request: ${String(rawUrl)}`);
  });
  vi.stubGlobal('fetch', fetcher);
  return { fetcher, calls };
}

async function collectIndexedDbText() {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('ap-typing-trainer', 4);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    const values: unknown[] = [];
    for (const name of Array.from(db.objectStoreNames)) {
      values.push(
        await new Promise<unknown[]>((resolve, reject) => {
          const request = db.transaction(name, 'readonly').objectStore(name).getAll();
          request.onsuccess = () => resolve(request.result as unknown[]);
          request.onerror = () => reject(request.error);
        }),
      );
    }
    return JSON.stringify(values);
  } finally {
    db.close();
  }
}

describe('AI Passage Lab BYOK flow', () => {
  afterEach(async () => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    await clearUserData();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('makes zero network calls on load and does not probe /api/generate', async () => {
    const { fetcher } = installProviderFetch();
    render(<GenerationPanel onSave={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'AI passage lab' })).toBeTruthy();
    expect(screen.getByLabelText('Base URL')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Discover Models' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Generate synthetic passage' })).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('shows an actionable validation error before any request when Generate is clicked without a Base URL', async () => {
    const { fetcher } = installProviderFetch();
    const user = userEvent.setup();
    render(<GenerationPanel onSave={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Generate synthetic passage' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/base URL/iu);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('discovers and selects a model, generates via chat completions, saves with Hard Copy, and persists provider settings locally while excluding them from backups', async () => {
    const { fetcher, calls } = installProviderFetch();
    const saved: CustomPassage[] = [];
    const onSave = vi.fn(async (passage: CustomPassage) => {
      saved.push(passage);
      await saveCustomPassage(passage);
    });
    const user = userEvent.setup();
    render(<GenerationPanel onSave={onSave} />);

    await user.click(screen.getByRole('button', { name: 'OpenAI' }));
    expect((screen.getByLabelText('Base URL') as HTMLInputElement).value).toBe('https://api.openai.com/v1');

    const keyInput = screen.getByLabelText('API key') as HTMLInputElement;
    expect(keyInput.type).toBe('password');
    await user.type(keyInput, sentinelKey);
    expect(keyInput.value).toBe(sentinelKey);
    await user.click(screen.getByRole('button', { name: 'Show API key' }));
    expect(keyInput.type).toBe('text');
    await user.click(screen.getByRole('button', { name: 'Hide API key' }));
    expect(keyInput.type).toBe('password');

    await user.click(screen.getByRole('button', { name: 'Discover Models' }));
    expect(await screen.findByText('3 models found')).toBeTruthy();
    const modelSelect = screen.getByLabelText('Model', { selector: 'select' }) as HTMLSelectElement;
    expect(Array.from(modelSelect.options).map((option) => option.text)).toEqual([
      'Select a discovered model',
      'gpt-alpha',
      'gpt-middle',
      'gpt-zeta',
    ]);
    await user.selectOptions(modelSelect, 'gpt-alpha');
    expect((screen.getByLabelText('Model ID') as HTMLInputElement).value).toBe('gpt-alpha');

    await user.type(screen.getByLabelText('Optional topic or reference text'), 'Fictional administrative records context.');
    await user.click(screen.getByRole('button', { name: 'Generate synthetic passage' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Confirm consent/u);
    expect(calls).toHaveLength(1);

    await user.click(screen.getByLabelText(/I consent to sending this text/u));
    await user.click(screen.getByRole('button', { name: 'Generate synthetic passage' }));
    expect(await screen.findByRole('heading', { name: 'Review generated text' })).toBeTruthy();
    expect((screen.getByLabelText('Passage title') as HTMLInputElement).value).toBe('Mock generated review');

    await user.selectOptions(screen.getByLabelText('Hard copy availability'), 'Yes');
    await user.click(screen.getByLabelText(/I reviewed this synthetic passage and approve saving it/u));
    await user.click(screen.getByRole('button', { name: 'Save approved passage' }));
    expect(await screen.findByText(/Saved as AI-generated Hard Copy passage/u)).toBeTruthy();
    expect(onSave).toHaveBeenCalledOnce();
    expect(saved[0]).toMatchObject({
      title: 'Mock generated review',
      category: 'Legal English',
      difficulty: 'Expert',
      origin: 'ai-generated',
      hardCopy: true,
      text: generatedText,
    });

    const providerCalls = calls.filter((call) => call.url.startsWith('https://api.openai.com/v1/'));
    expect(providerCalls).toHaveLength(2);
    expect(calls.some((call) => call.url.includes('/api/generate'))).toBe(false);
    const discoveryHeaders = providerCalls[0]?.init?.headers as Record<string, string>;
    expect(discoveryHeaders.authorization).toBe(`Bearer ${sentinelKey}`);
    const chatBody = JSON.parse(String(providerCalls[1]?.init?.body)) as {
      model: string;
      messages: Array<{ role: string; content: string }>;
    };
    expect(chatBody.model).toBe('gpt-alpha');
    expect(chatBody.messages[0]?.content).toContain('Fictional administrative records context.');
    expect((providerCalls[1]?.init?.headers as Record<string, string> | undefined)?.authorization).toBe(`Bearer ${sentinelKey}`);

    const backup = await buildBackup();
    expect(backup.customPassages).toHaveLength(1);
    expect(backup.customPassages[0]).toMatchObject({ origin: 'ai-generated', hardCopy: true });
    const savedProvider = JSON.parse(localStorage.getItem('ap-ai-provider-v1') ?? 'null') as Record<string, unknown> | null;
    expect(savedProvider).toEqual({ baseUrl: 'https://api.openai.com/v1', apiKey: sentinelKey, model: 'gpt-alpha' });
    const settingsValues = localStorage.getItem('ap-typing-settings-v1') ?? '';
    const sessionValues = Object.values(sessionStorage).join(' ');
    const databaseValues = await collectIndexedDbText();
    for (const stored of [JSON.stringify(backup), settingsValues, sessionValues, databaseValues]) {
      expect(stored).not.toContain(sentinelKey);
    }
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('restores saved Base URL, API key, and model after a remount with zero network calls', async () => {
    const { fetcher } = installProviderFetch();
    const user = userEvent.setup();
    const first = render(<GenerationPanel onSave={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'OpenAI' }));
    await user.type(screen.getByLabelText('API key'), sentinelKey);
    await user.type(screen.getByLabelText('Model ID'), 'saved-manual-model');
    first.unmount();

    render(<GenerationPanel onSave={vi.fn()} />);
    expect((screen.getByLabelText('Base URL') as HTMLInputElement).value).toBe('https://api.openai.com/v1');
    const keyInput = screen.getByLabelText('API key') as HTMLInputElement;
    expect(keyInput.value).toBe(sentinelKey);
    expect(keyInput.type).toBe('password');
    expect((screen.getByLabelText('Model ID') as HTMLInputElement).value).toBe('saved-manual-model');
    expect(screen.getByRole('button', { name: 'OpenAI' }).getAttribute('aria-pressed')).toBe('true');
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(fetcher).not.toHaveBeenCalled();
  });
});
