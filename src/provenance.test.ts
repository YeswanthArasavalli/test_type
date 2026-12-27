import { describe, expect, it } from 'vitest';
import {
  CURRENT_APP_VERSION,
  CURRENT_PROVENANCE_SCHEMA_VERSION,
  CURRENT_SCORING_RULES_VERSION,
  currentProvenance,
  isCurrentProvenance,
  legacyReason,
  normalizeProvenance,
} from './provenance';

describe('score provenance', () => {
  it('creates current provenance with the app, schema, scoring rules, and timestamp', () => {
    const now = new Date('2026-12-26T10:30:00.000Z');
    const provenance = currentProvenance(now);
    expect(provenance).toEqual({
      appVersion: CURRENT_APP_VERSION,
      schemaVersion: CURRENT_PROVENANCE_SCHEMA_VERSION,
      scoringRulesVersion: CURRENT_SCORING_RULES_VERSION,
      recordedAt: now.toISOString(),
    });
    expect(isCurrentProvenance(provenance)).toBe(true);
    expect(legacyReason(provenance)).toBeUndefined();
  });

  it('normalizes valid provenance and drops malformed or optional invalid fields', () => {
    expect(normalizeProvenance({ appVersion: 'v1.2', schemaVersion: 1.9, scoringRulesVersion: '2026.12.1', recordedAt: 'not a date' })).toEqual({
      appVersion: 'v1.2',
      schemaVersion: 1,
      scoringRulesVersion: '2026.12.1',
    });
    expect(normalizeProvenance({ appVersion: 'v1.2', schemaVersion: -2, scoringRulesVersion: '2026.12.1' })).toEqual({
      appVersion: 'v1.2',
      schemaVersion: 0,
      scoringRulesVersion: '2026.12.1',
    });
    expect(normalizeProvenance(null)).toBeUndefined();
    expect(normalizeProvenance({ appVersion: '', schemaVersion: 1, scoringRulesVersion: 'x' })).toBeUndefined();
    expect(normalizeProvenance({ appVersion: 'v1.2', schemaVersion: Number.NaN, scoringRulesVersion: 'x' })).toBeUndefined();
    expect(normalizeProvenance({ appVersion: 'v1.2', schemaVersion: 1 })).toBeUndefined();
  });

  it('explains why records without current provenance are legacy', () => {
    expect(legacyReason(undefined)).toMatch(/before score provenance/i);
    expect(legacyReason({ appVersion: 'v1.1', schemaVersion: 1, scoringRulesVersion: '2025.01.1' })).toMatch(/older rules version/i);
    expect(legacyReason({ appVersion: 'v1.2', schemaVersion: 0, scoringRulesVersion: CURRENT_SCORING_RULES_VERSION })).toMatch(/older record schema/i);
    expect(isCurrentProvenance(undefined)).toBe(false);
    expect(isCurrentProvenance({ appVersion: 'v1.2', schemaVersion: 1, scoringRulesVersion: '2025.01.1' })).toBe(false);
    expect(isCurrentProvenance({ appVersion: 'v1.2', schemaVersion: 2, scoringRulesVersion: CURRENT_SCORING_RULES_VERSION })).toBe(false);
  });
});
