import { beforeEach, describe, expect, it } from 'vitest';
import { genericExamConfiguration, validateExamConfiguration } from './exam';
import { EXAM_PROFILES_KEY, emptyExamProfileStore, loadExamProfileStore, mergeExamProfiles, normalizeExamProfileStore, persistExamProfileStore, rememberExamConfiguration, removeExamProfile, sameExamConfiguration, selectExamProfile, upsertExamProfile } from './examProfiles';

const base = validateExamConfiguration(genericExamConfiguration);

describe('local exam profiles', () => {
  beforeEach(() => localStorage.clear());

  it('starts empty and recovers from malformed or incompatible stored data', () => {
    expect(loadExamProfileStore()).toEqual(emptyExamProfileStore);
    localStorage.setItem(EXAM_PROFILES_KEY, '{broken');
    expect(loadExamProfileStore()).toEqual(emptyExamProfileStore);
    const normalized = normalizeExamProfileStore({
      profiles: [
        { id: 'one', name: 'District rules', configuration: { ...base, durationMinutes: 10, preset: 'custom' }, createdAt: '2026-12-20T00:00:00.000Z', updatedAt: '2026-12-21T00:00:00.000Z' },
        { id: 'one', name: 'Duplicate id', configuration: base },
        { id: 'two', name: 'district RULES', configuration: base },
        { id: '', name: 'No id', configuration: base },
        { id: 'three', name: '   ', configuration: base },
        { id: 'four', name: 'Bad configuration', configuration: 'nope' },
      ],
      lastUsedProfileId: 'missing',
      lastConfiguration: { durationMinutes: 99 },
    });
    expect(normalized.profiles.map((profile) => profile.name)).toEqual(['District rules']);
    expect(normalized.profiles[0]?.configuration.durationMinutes).toBe(10);
    expect(normalized.lastUsedProfileId).toBeNull();
    expect(normalized.lastConfiguration?.durationMinutes).toBe(30);
  });

  it('saves a named profile and updates the same name without creating duplicates', () => {
    const first = upsertExamProfile(emptyExamProfileStore, '  My exam rules  ', { ...base, durationMinutes: 20, preset: 'custom' }, new Date('2026-12-20T10:00:00.000Z'));
    expect(first.error).toBeUndefined();
    expect(first.profile).toMatchObject({ name: 'My exam rules' });
    expect(first.store.profiles).toHaveLength(1);
    expect(first.store.lastUsedProfileId).toBe(first.profile?.id);
    expect(first.store.lastConfiguration?.durationMinutes).toBe(20);

    const second = upsertExamProfile(first.store, 'my exam RULES', { ...base, durationMinutes: 30, preset: 'blind' }, new Date('2026-12-21T10:00:00.000Z'));
    expect(second.store.profiles).toHaveLength(1);
    expect(second.profile?.id).toBe(first.profile?.id);
    expect(second.profile?.createdAt).toBe('2026-12-20T10:00:00.000Z');
    expect(second.profile?.updatedAt).toBe('2026-12-21T10:00:00.000Z');
    expect(second.store.lastConfiguration?.durationMinutes).toBe(30);
    expect(persistExamProfileStore(second.store)).toBe(true);
    expect(loadExamProfileStore()).toMatchObject({ lastUsedProfileId: first.profile?.id, lastConfiguration: { durationMinutes: 30, preset: 'blind' } });
  });

  it('rejects an empty name and handles selecting, deleting, and remembering rules', () => {
    const empty = upsertExamProfile(emptyExamProfileStore, '   ', base);
    expect(empty.error).toMatch(/Enter a profile name/);
    expect(empty.profile).toBeUndefined();

    const saved = upsertExamProfile(emptyExamProfileStore, 'First', { ...base, durationMinutes: 5, preset: 'custom' }, new Date('2026-12-20T10:00:00.000Z')).store;
    const other = upsertExamProfile(saved, 'Second', { ...base, durationMinutes: 15, preset: 'custom' }, new Date('2026-12-20T11:00:00.000Z')).store;
    const firstId = other.profiles.find((profile) => profile.name === 'First')!.id;
    const selected = selectExamProfile(other, firstId);
    expect(selected.profile?.name).toBe('First');
    expect(selected.store.lastConfiguration?.durationMinutes).toBe(5);
    expect(selectExamProfile(other, 'missing').store.lastUsedProfileId).toBeNull();

    const remembered = rememberExamConfiguration(other, { ...other.lastConfiguration!, durationMinutes: 12 });
    expect(remembered.lastConfiguration?.durationMinutes).toBe(12);
    expect(sameExamConfiguration(remembered.lastConfiguration, { ...other.lastConfiguration!, durationMinutes: 12 })).toBe(true);
    expect(sameExamConfiguration(remembered.lastConfiguration, null)).toBe(false);

    const removed = removeExamProfile(selected.store, firstId);
    expect(removed.profiles.map((profile) => profile.name)).toEqual(['Second']);
    expect(removed.lastUsedProfileId).toBeNull();
    expect(removed.lastConfiguration).toBeNull();
  });

  it('merges restored profiles by id without replacing existing ones', () => {
    const existing = upsertExamProfile(emptyExamProfileStore, 'Existing', { ...base, durationMinutes: 5 }, new Date('2026-12-20T10:00:00.000Z'));
    const incoming = [
      existing.profile!,
      { ...existing.profile!, id: 'incoming-profile', name: 'Restored rules', configuration: { ...base, durationMinutes: 25 } },
    ];
    const merged = mergeExamProfiles(existing.store, incoming);
    expect(merged.added).toBe(1);
    expect(merged.store.profiles.map((profile) => profile.name)).toEqual(['Existing', 'Restored rules']);
    expect(merged.store.profiles[0]?.configuration.durationMinutes).toBe(5);
    expect(mergeExamProfiles(merged.store, incoming).added).toBe(0);
  });
});
