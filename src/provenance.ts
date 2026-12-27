export const CURRENT_APP_VERSION = 'v1.2';
export const CURRENT_PROVENANCE_SCHEMA_VERSION = 1;
export const CURRENT_SCORING_RULES_VERSION = '2026.12.1';

export type ScoreProvenance = {
  appVersion: string;
  schemaVersion: number;
  scoringRulesVersion: string;
  recordedAt?: string;
};

export function currentProvenance(now = new Date()): ScoreProvenance {
  return {
    appVersion: CURRENT_APP_VERSION,
    schemaVersion: CURRENT_PROVENANCE_SCHEMA_VERSION,
    scoringRulesVersion: CURRENT_SCORING_RULES_VERSION,
    recordedAt: now.toISOString(),
  };
}

export function normalizeProvenance(raw: unknown): ScoreProvenance | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const value = raw as Partial<ScoreProvenance>;
  if (typeof value.appVersion !== 'string' || !value.appVersion) return undefined;
  if (typeof value.scoringRulesVersion !== 'string' || !value.scoringRulesVersion) return undefined;
  if (typeof value.schemaVersion !== 'number' || !Number.isFinite(value.schemaVersion)) return undefined;
  return {
    appVersion: value.appVersion,
    schemaVersion: Math.max(0, Math.floor(value.schemaVersion)),
    scoringRulesVersion: value.scoringRulesVersion,
    ...(typeof value.recordedAt === 'string' && Number.isFinite(Date.parse(value.recordedAt)) ? { recordedAt: value.recordedAt } : {}),
  };
}

export function isCurrentProvenance(raw: unknown): boolean {
  const value = normalizeProvenance(raw);
  return Boolean(
    value &&
      value.scoringRulesVersion === CURRENT_SCORING_RULES_VERSION &&
      value.schemaVersion === CURRENT_PROVENANCE_SCHEMA_VERSION,
  );
}

export function legacyReason(raw: unknown): string | undefined {
  const value = normalizeProvenance(raw);
  if (!value) return 'Saved before score provenance was recorded.';
  if (value.scoringRulesVersion !== CURRENT_SCORING_RULES_VERSION) {
    return `Scored with an older rules version (${value.scoringRulesVersion}).`;
  }
  if (value.schemaVersion !== CURRENT_PROVENANCE_SCHEMA_VERSION) {
    return `Saved with an older record schema (v${value.schemaVersion}).`;
  }
  return undefined;
}
