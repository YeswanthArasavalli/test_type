import { repeatedParagraphs,standardizedWordCount } from './passageAudit.ts';
import type { Passage } from './passages.ts';
export type GenerationInput={category:string;subject:string;difficulty:'Intermediate'|'Advanced'|'Expert';targetStandardizedWords:number;durationMinutes:number;targetWpm:number;punctuationComplexity:'Standard'|'Advanced'|'High';numericalComplexity:'Low'|'Moderate'|'High';referenceText?:string;referenceConsent?:boolean};
const categories=['General English','Legal English','Court proceedings','Judgment-style prose','Government administration','Official correspondence','Administrative reports','Procedural notices'];
export function validateGenerationInput(x:unknown):GenerationInput{if(!x||typeof x!=='object')throw new Error('Generation settings are required.');const v=x as Partial<GenerationInput>;if(!categories.includes(v.category ?? ''))throw new Error('Choose a supported passage category.');if(typeof v.subject!=='string'||v.subject.trim().length<3||v.subject.length>160)throw new Error('Subject must be between 3 and 160 characters.');if(!['Intermediate','Advanced','Expert'].includes(v.difficulty ?? ''))throw new Error('Choose a supported difficulty.');if(!Number.isInteger(v.targetStandardizedWords)||v.targetStandardizedWords!<100||v.targetStandardizedWords!>2500)throw new Error('Target length must be between 100 and 2,500 standardized words.');if(![5,10,15,20,30].includes(v.durationMinutes ?? -1))throw new Error('Choose a supported test duration.');if(![45,60,75].includes(v.targetWpm ?? -1))throw new Error('Choose 45, 60, or 75 WPM.');if(!['Standard','Advanced','High'].includes(v.punctuationComplexity ?? ''))throw new Error('Choose a supported punctuation level.');if(!['Low','Moderate','High'].includes(v.numericalComplexity ?? ''))throw new Error('Choose a supported numeric complexity.');const referenceText=typeof v.referenceText==='string'?v.referenceText.trim():undefined;if(referenceText&&referenceText.length>3000)throw new Error('Reference text is limited to 3,000 characters.');if(referenceText&&v.referenceConsent!==true)throw new Error('Explicit consent is required before reference text can be sent.');return{category:v.category!,subject:v.subject.trim(),difficulty:v.difficulty!,targetStandardizedWords:v.targetStandardizedWords!,durationMinutes:v.durationMinutes!,targetWpm:v.targetWpm!,punctuationComplexity:v.punctuationComplexity!,numericalComplexity:v.numericalComplexity!,referenceConsent:v.referenceConsent,...(referenceText?{referenceText}:{})};}
export const GENERATION_MIN_LENGTH_RATIO = 0.8;
export const GENERATION_TARGET_TRIM_RATIO = 1.1;
export function generationMaxTokens(targetStandardizedWords: number) {
  return Math.min(12_000, Math.max(1500, Math.ceil(targetStandardizedWords * 2.5) + 500));
}
export function buildGenerationPrompt(v:GenerationInput, options?: { previousStandardizedWords?: number }) {
  const targetCharacters = v.targetStandardizedWords * 5;
  const approximateWords = Math.round(targetCharacters / 6);
  const minCharacters = Math.ceil(targetCharacters * GENERATION_MIN_LENGTH_RATIO);
  const maxCharacters = Math.floor(targetCharacters * GENERATION_TARGET_TRIM_RATIO);
  const retryNote =
    options?.previousStandardizedWords !== undefined
      ? `\nImportant: your previous attempt was too short at ${options.previousStandardizedWords.toFixed(1)} standardized words. Write a complete replacement passage near ${targetCharacters} characters (${v.targetStandardizedWords} standardized words).`
      : '';
  return `Write one original synthetic English typing-practice passage. It must not claim to be a genuine judgment, official record, or official examination passage. Use coherent formal prose with varied sentence structures and logical progression.\nCategory: ${v.category}\nSubject: ${v.subject}\nDifficulty: ${v.difficulty}\nLength: the "text" value must contain about ${targetCharacters} characters including spaces (${v.targetStandardizedWords} standardized words, where each standardized word is 5 Unicode characters including spaces; this is about ${approximateWords} English words). Keep the text between ${minCharacters} and ${maxCharacters} characters. Develop several coherent paragraphs instead of returning a brief summary, and do not pad with repeated boilerplate.\nIntended timing: ${v.durationMinutes} minutes at ${v.targetWpm} WPM.\nPunctuation complexity: ${v.punctuationComplexity}. Numerical and reference-code complexity: ${v.numericalComplexity}.\nAvoid Markdown, HTML, and code fences. Return a JSON object with title and text strings. Synthetic provenance is required. ${v.referenceText?`Use this user-provided reference only as topic/context, do not quote it at length, and do not state unsupported facts:\n${v.referenceText}`:''}${retryNote}`;
}
export function trimGeneratedText(text: string, targetStandardizedWords: number) {
  const maxCharacters = Math.floor(targetStandardizedWords * GENERATION_TARGET_TRIM_RATIO * 5);
  const minCharacters = Math.ceil(targetStandardizedWords * GENERATION_MIN_LENGTH_RATIO * 5);
  const characters = Array.from(text);
  if (characters.length <= maxCharacters) return text;
  let cut = -1;
  for (let index = maxCharacters - 1; index >= minCharacters; index--) {
    if (/[.!?]/u.test(characters[index]!)) {
      let boundary = index + 1;
      while (boundary < characters.length && /["')\]\u201d\u2019]/u.test(characters[boundary]!)) boundary++;
      if (boundary <= maxCharacters && (boundary === characters.length || /\s/u.test(characters[boundary]!))) {
        cut = boundary;
        break;
      }
    }
  }
  if (cut < 0) {
    for (let index = maxCharacters - 1; index >= 0; index--) {
      if (/\s/u.test(characters[index]!)) {
        cut = index;
        break;
      }
    }
  }
  if (cut < 0) cut = maxCharacters;
  return characters.slice(0, cut).join('').trim();
}
export function validateGeneratedText(text:string,target:number){const normalized=text.normalize('NFC').replace(/\r\n?/gu,'\n').trim();const warnings:string[]=[];if(!normalized)return{safe:false,text:normalized,warnings:['The provider returned empty text.']};if(/<\/?(?:script|iframe|object|embed|style|svg|math|html|body|img|a)\b|javascript\s*:/iu.test(normalized))return{safe:false,text:normalized,warnings:['HTML or executable-looking content was rejected.']};if(/```|~~~|^\s{0,3}#{1,6}\s/mu.test(normalized))warnings.push('Markdown markers were found. Review formatting before practice.');const paragraphs=normalized.split(/\n\s*\n/u).filter(Boolean);const p:Passage={id:'validation',title:'Generated preview',category:'General English',difficulty:'Advanced',text:normalized};if(repeatedParagraphs([p]).length)warnings.push('Repeated paragraphs were detected.');const sentence=normalized.split(/[.!?]+\s+/u).map((x)=>x.trim().toLowerCase()).filter(Boolean);if(new Set(sentence).size<sentence.length*.8)warnings.push('Repeated sentence patterns were detected.');const words=standardizedWordCount(normalized);if(words<target*.8)warnings.push(`Passage is shorter than requested: ${words.toFixed(1)} standardized words versus ${target}.`);if(words>target*1.25)warnings.push(`Passage is longer than requested: ${words.toFixed(1)} standardized words versus ${target}.`);if(paragraphs.length<2)warnings.push('The passage contains fewer than two paragraphs; review its coherence and structure.');return{safe:true,text:normalized,warnings};}

export type AiProviderPreset = { id: string; label: string; baseUrl: string };
export const AI_PROVIDER_PRESETS: readonly AiProviderPreset[] = [
  { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
  { id: 'openrouter', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1' },
  { id: 'groq', label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1' },
  { id: 'ollama', label: 'Ollama (Local)', baseUrl: 'http://localhost:11434/v1' },
  { id: 'custom', label: 'Custom', baseUrl: '' },
];

export function validateProviderBaseUrl(value: string): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) throw new Error('Enter a provider base URL.');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Enter a valid provider base URL, such as https://api.openai.com/v1.');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('Base URL must use https://. Plain http:// is allowed only for localhost or 127.0.0.1.');
  }
  if (url.protocol === 'http:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
    throw new Error('Base URL must use https://. Plain http:// is allowed only for localhost or 127.0.0.1.');
  }
  if (url.username || url.password) throw new Error('Base URL must not include embedded credentials.');
  if (url.search) throw new Error('Base URL must not include a query string.');
  if (url.hash) throw new Error('Base URL must not include a fragment.');
  return raw.replace(/\/+$/u, '');
}

export function isLocalProviderBaseUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
  } catch {
    return false;
  }
}

export function validateProviderConnection(input: { baseUrl: string; apiKey?: string }): { baseUrl: string; apiKey: string; local: boolean } {
  const baseUrl = validateProviderBaseUrl(input.baseUrl);
  const local = isLocalProviderBaseUrl(baseUrl);
  const apiKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : '';
  if (!local && !apiKey) {
    throw new Error('Enter an API key for this remote provider. It is kept only in page memory and never saved.');
  }
  return { baseUrl, apiKey, local };
}

export function parseModelList(payload: unknown): string[] {
  const raw = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object' && Array.isArray((payload as { data?: unknown }).data)
      ? ((payload as { data: unknown[] }).data)
      : null;
  if (!raw) throw new Error('The provider returned a malformed model list.');
  const ids = raw
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string') return (item as { id: string }).id.trim();
      return '';
    })
    .filter(Boolean);
  const sorted = Array.from(new Set(ids)).sort((a, b) => a.localeCompare(b));
  if (!sorted.length) throw new Error('The provider returned no usable models. Enter the Model ID manually or check the provider.');
  return sorted;
}

export function parseGeneratedPassageContent(content: string): { title: string; text: string } {
  if (typeof content !== 'string' || !content.trim()) throw new Error('The provider returned an invalid response structure.');
  const candidates = [content.trim()];
  for (const match of content.matchAll(/```(?:json)?\s*([\s\S]*?)```/giu)) {
    if (match[1]?.trim()) candidates.push(match[1].trim());
  }
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (!parsed || typeof parsed !== 'object') continue;
      const record = parsed as { title?: unknown; text?: unknown };
      if (typeof record.title === 'string' && typeof record.text === 'string' && record.text.trim()) {
        return { title: record.title.trim().slice(0, 120), text: record.text };
      }
    } catch {
      // Try the next candidate, such as a JSON block wrapped in Markdown fences.
    }
  }
  throw new Error('The provider returned an invalid response structure.');
}

export function extractChatCompletion(payload: unknown): { content: string; finishReason: string | null } {
  const choices = payload && typeof payload === 'object' ? (payload as { choices?: unknown }).choices : undefined;
  const first = Array.isArray(choices)
    ? (choices[0] as { finish_reason?: unknown; message?: { content?: unknown } } | undefined)
    : undefined;
  const content = first?.message?.content;
  if (typeof content !== 'string' || !content.trim() || content.length > 60_000) {
    throw new Error('The provider returned an invalid response structure.');
  }
  return { content, finishReason: typeof first?.finish_reason === 'string' ? first.finish_reason : null };
}

export function extractChatCompletionContent(payload: unknown): string {
  return extractChatCompletion(payload).content;
}

type ProviderRequestKind = 'models' | 'chat';
type ProviderRequestInput = {
  fetcher: typeof fetch;
  url: string;
  init: RequestInit;
  signal?: AbortSignal;
  timeoutMs: number;
  local: boolean;
  cancelMessage: string;
  kind: ProviderRequestKind;
};

function providerHttpError(status: number, kind: ProviderRequestKind): Error {
  if (status === 401 || status === 403) {
    return new Error(
      kind === 'models'
        ? 'The provider rejected the API key. Check it and try again.'
        : 'The provider rejected the API key or does not allow this model. Check the key and model.',
    );
  }
  if (status === 404) {
    return new Error(
      kind === 'models'
        ? 'This provider does not expose GET /models. Enter the Model ID manually instead.'
        : 'The provider could not find the chat completions endpoint or model. Check the Base URL and Model ID.',
    );
  }
  if (status === 429) {
    return new Error('The provider is rate limiting requests. Wait and try again. No automatic retry was made.');
  }
  return new Error(`The provider returned an error (HTTP ${status}). No automatic retry was made.`);
}

async function requestProviderJson<T>(
  input: ProviderRequestInput,
  parse: (payload: unknown) => T | Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  let abortedByCaller = Boolean(input.signal?.aborted);
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, input.timeoutMs);
  const onAbort = () => {
    abortedByCaller = true;
    controller.abort();
  };
  if (input.signal) {
    if (input.signal.aborted) controller.abort();
    else input.signal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    let response: Response;
    try {
      response = await input.fetcher(input.url, { ...input.init, signal: controller.signal });
    } catch {
      if (timedOut) throw new Error('Provider request timed out. No automatic retry was made.');
      if (abortedByCaller || input.signal?.aborted) throw new Error(input.cancelMessage);
      if (input.local) {
        throw new Error(
          'Could not reach the local provider. Confirm it is running and allows browser requests (for Ollama, start it with OLLAMA_ORIGINS=*).',
        );
      }
      throw new Error(
        'Could not reach the provider from this browser. Check the Base URL and network, or confirm the provider allows browser (CORS) requests. No automatic retry was made.',
      );
    }
    if (!response.ok) throw providerHttpError(response.status, input.kind);
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      if (timedOut) throw new Error('Provider request timed out. No automatic retry was made.');
      if (abortedByCaller || input.signal?.aborted) throw new Error(input.cancelMessage);
      throw new Error('The provider returned an invalid response structure.');
    }
    return await parse(payload);
  } finally {
    clearTimeout(timer);
    input.signal?.removeEventListener('abort', onAbort);
  }
}

function defaultFetcher(url: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return fetch(url, init);
}

export async function discoverProviderModels(input: {
  baseUrl: string;
  apiKey?: string;
  signal?: AbortSignal;
  fetcher?: typeof fetch;
  timeoutMs?: number;
}): Promise<string[]> {
  const connection = validateProviderConnection(input);
  const headers: Record<string, string> = { accept: 'application/json' };
  if (connection.apiKey) headers.authorization = `Bearer ${connection.apiKey}`;
  return requestProviderJson(
    {
      fetcher: input.fetcher ?? defaultFetcher,
      url: `${connection.baseUrl}/models`,
      init: { method: 'GET', headers, cache: 'no-store', referrerPolicy: 'no-referrer' },
      signal: input.signal,
      timeoutMs: input.timeoutMs ?? 15_000,
      local: connection.local,
      cancelMessage: 'Model discovery was cancelled.',
      kind: 'models',
    },
    (payload) => parseModelList(payload),
  );
}

export async function requestProviderPassage(input: {
  baseUrl: string;
  apiKey?: string;
  model: string;
  generation: GenerationInput;
  signal?: AbortSignal;
  fetcher?: typeof fetch;
  timeoutMs?: number;
}): Promise<{ title: string; text: string }> {
  const connection = validateProviderConnection(input);
  const model = typeof input.model === 'string' ? input.model.trim() : '';
  if (!model) throw new Error('Choose or enter a model ID before generating.');
  const generation = validateGenerationInput(input.generation);
  const target = generation.targetStandardizedWords;
  const minimumWords = target * GENERATION_MIN_LENGTH_RATIO;
  const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json' };
  if (connection.apiKey) headers.authorization = `Bearer ${connection.apiKey}`;
  const requestOnce = (prompt: string) =>
    requestProviderJson(
      {
        fetcher: input.fetcher ?? defaultFetcher,
        url: `${connection.baseUrl}/chat/completions`,
        init: {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model,
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.65,
            max_tokens: generationMaxTokens(target),
          }),
          cache: 'no-store',
          referrerPolicy: 'no-referrer',
        },
        signal: input.signal,
        timeoutMs: input.timeoutMs ?? 60_000,
        local: connection.local,
        cancelMessage: 'Generation cancelled locally. The provider may still complete a request already received; no automatic retry was made.',
        kind: 'chat',
      },
      (payload) => {
        const { content, finishReason } = extractChatCompletion(payload);
        if (finishReason === 'length') {
          throw new Error(
            'The provider stopped because it reached the output-token limit before finishing the passage. No passage was saved; try again or choose a different model.',
          );
        }
        const parsed = parseGeneratedPassageContent(content);
        const validation = validateGeneratedText(parsed.text, target);
        if (!validation.safe) {
          throw new Error(validation.warnings.join(' ') || 'The provider returned text that cannot be saved.');
        }
        return { title: parsed.title, text: validation.text, words: standardizedWordCount(validation.text) };
      },
    );
  let result = await requestOnce(buildGenerationPrompt(generation));
  if (result.words < minimumWords) {
    result = await requestOnce(buildGenerationPrompt(generation, { previousStandardizedWords: result.words }));
  }
  if (result.words < minimumWords) {
    throw new Error(
      `The provider returned a passage shorter than requested: ${result.words.toFixed(1)} standardized words versus the ${target}-word target (minimum ${Math.ceil(minimumWords)}). No passage was saved. Try again or choose a different model.`,
    );
  }
  return {
    title: result.title || `${generation.subject} · synthetic passage`,
    text: trimGeneratedText(result.text, target),
  };
}
