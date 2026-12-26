import { validateExamConfiguration, type ExamConfiguration } from './exam';

export type ExamProfile = { id: string; name: string; createdAt: string; updatedAt: string; configuration: ExamConfiguration };
export type ExamProfileStore = { version: 1; profiles: ExamProfile[]; lastUsedProfileId: string | null; lastConfiguration: ExamConfiguration | null };
export const EXAM_PROFILES_KEY = 'ap-typing-exam-profiles-v1';
export const EXAM_PROFILE_NAME_LIMIT = 60;
export const emptyExamProfileStore: ExamProfileStore = { version: 1, profiles: [], lastUsedProfileId: null, lastConfiguration: null };

function validIso(value: unknown, fallback: string) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : fallback;
}

export function normalizeExamProfile(raw: unknown, now = new Date().toISOString()): ExamProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Partial<ExamProfile>;
  const name = typeof value.name === 'string' ? value.name.trim().slice(0, EXAM_PROFILE_NAME_LIMIT) : '';
  const id = typeof value.id === 'string' ? value.id.trim().slice(0, 100) : '';
  if (!name || !id || !value.configuration || typeof value.configuration !== 'object' || Array.isArray(value.configuration)) return null;
  const createdAt = validIso(value.createdAt, now);
  return { id, name, createdAt, updatedAt: validIso(value.updatedAt, createdAt), configuration: validateExamConfiguration(value.configuration as Partial<ExamConfiguration>) };
}

export function normalizeExamProfileStore(raw: unknown): ExamProfileStore {
  if (!raw || typeof raw !== 'object') return { ...emptyExamProfileStore, profiles: [] };
  const value = raw as Partial<ExamProfileStore>;
  const profiles: ExamProfile[] = [];
  const seen = new Set<string>();
  const now = new Date().toISOString();
  if (Array.isArray(value.profiles)) {
    for (const item of value.profiles) {
      const normalized = normalizeExamProfile(item, now);
      if (normalized && !seen.has(normalized.id) && !profiles.some((profile) => profile.name.toLowerCase() === normalized.name.toLowerCase())) {
        seen.add(normalized.id);
        profiles.push(normalized);
      }
    }
  }
  const lastUsedProfileId = typeof value.lastUsedProfileId === 'string' && seen.has(value.lastUsedProfileId) ? value.lastUsedProfileId : null;
  const lastConfiguration = value.lastConfiguration && typeof value.lastConfiguration === 'object' && !Array.isArray(value.lastConfiguration)
    ? validateExamConfiguration(value.lastConfiguration as Partial<ExamConfiguration>)
    : null;
  return { version: 1, profiles, lastUsedProfileId, lastConfiguration };
}

export function loadExamProfileStore(): ExamProfileStore {
  try {
    return normalizeExamProfileStore(JSON.parse(localStorage.getItem(EXAM_PROFILES_KEY) ?? 'null'));
  } catch {
    return normalizeExamProfileStore(null);
  }
}

export function persistExamProfileStore(store: ExamProfileStore): boolean {
  try {
    localStorage.setItem(EXAM_PROFILES_KEY, JSON.stringify(normalizeExamProfileStore(store)));
    return true;
  } catch {
    return false;
  }
}

export function upsertExamProfile(store: ExamProfileStore, name: string, configuration: ExamConfiguration, now = new Date()): { store: ExamProfileStore; profile?: ExamProfile; error?: string } {
  const cleanName = name.trim().slice(0, EXAM_PROFILE_NAME_LIMIT);
  if (!cleanName) return { store, error: 'Enter a profile name before saving.' };
  const timestamp = now.toISOString();
  const existing = store.profiles.find((profile) => profile.name.toLowerCase() === cleanName.toLowerCase());
  const profile: ExamProfile = {
    id: existing?.id ?? `profile-${crypto.randomUUID()}`,
    name: cleanName,
    createdAt: existing?.createdAt ?? timestamp,
    updatedAt: timestamp,
    configuration: validateExamConfiguration(configuration),
  };
  const profiles = existing ? store.profiles.map((item) => (item.id === existing.id ? profile : item)) : [profile, ...store.profiles];
  return { store: { ...store, profiles, lastUsedProfileId: profile.id, lastConfiguration: profile.configuration }, profile };
}

export function removeExamProfile(store: ExamProfileStore, id: string): ExamProfileStore {
  const profiles = store.profiles.filter((profile) => profile.id !== id);
  return {
    ...store,
    profiles,
    lastUsedProfileId: store.lastUsedProfileId === id ? null : store.lastUsedProfileId,
    lastConfiguration: store.lastUsedProfileId === id ? null : store.lastConfiguration,
  };
}

export function selectExamProfile(store: ExamProfileStore, id: string): { store: ExamProfileStore; profile: ExamProfile | null } {
  const profile = store.profiles.find((item) => item.id === id) ?? null;
  if (!profile) return { store: { ...store, lastUsedProfileId: null }, profile: null };
  return { store: { ...store, lastUsedProfileId: profile.id, lastConfiguration: profile.configuration }, profile };
}

export function rememberExamConfiguration(store: ExamProfileStore, configuration: ExamConfiguration): ExamProfileStore {
  return { ...store, lastConfiguration: validateExamConfiguration(configuration) };
}

export function sameExamConfiguration(a: ExamConfiguration | null, b: ExamConfiguration | null): boolean {
  return a === b || (!!a && !!b && JSON.stringify(a) === JSON.stringify(b));
}

export function mergeExamProfiles(store: ExamProfileStore, incoming: ExamProfile[]): { store: ExamProfileStore; added: number } {
  let added = 0;
  const profiles = [...store.profiles];
  const ids = new Set(profiles.map((profile) => profile.id));
  for (const item of incoming) {
    if (!ids.has(item.id)) {
      ids.add(item.id);
      profiles.push(item);
      added += 1;
    }
  }
  return { store: { ...store, profiles }, added };
}
