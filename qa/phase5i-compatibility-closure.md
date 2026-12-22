# Phase 5I Compatibility Closure

## Outcome

The approved minimum-version policy and tolerant-reader correction are implemented locally. Empty attempts remain distinct from completed and interrupted examinations. Existing Phase 5H records remain readable by Phase 5I. Phase 5H rollback after the database upgrade is explicitly unsupported.

## Compatibility contract

| Data | Phase 5H format | Phase 5I format | Phase 5I behaviour |
|---|---|---|---|
| IndexedDB | Version 3, stores `sessions`, `exams`, `customPassages`, `planCompletions` | Version 4, same stores | Opens v3 and upgrades without deleting stores or rewriting records. Future non-empty exam status strings are preserved and surfaced as unsupported. |
| Backup | Schema 1; no minimum-version field; historical status values are `completed` and `interrupted` | Schema 2; `minimumAppVersion: "Phase 5I"` | Imports schema 1 and schema 2. Schema 1 is identified as a Phase 5H backup with an explicit preview note. Schema 2 requires the Phase 5I minimum marker. |

Phase 5H cannot open a database after Phase 5I upgrades it to v4. A schema-2 backup is not promised to work in Phase 5H. To roll back, use a Phase 5I-or-newer application and a backup that application supports. Phase 5I reads prior Phase 5H records and v1 backups without changing their historical values.

## Implementation details

- `src/storage.ts`: raised IndexedDB from v3 to v4 without changing stores or migrating record values. New exports use backup schema 2 and declare `minimumAppVersion: "Phase 5I"`. Validation accepts schema 1 or 2, checks version compatibility and all sections before restore can mutate settings or IndexedDB, and reports the source schema/minimum version and legacy warning. Restore remains merge-by-ID, preserving existing matching IDs.
- `src/storage.ts` and `src/analytics.ts`: status readers accept any non-empty string, retaining unknown records. Aggregates include only explicit `completed` records as completed; unknown values are counted separately and omitted from completed/interrupted performance calculations.
- `src/App.tsx` and `src/Phase3.tsx`: history displays unsupported status values with N/A performance, keeps endurance records in their existing category, and offers an unsupported-status analytics filter. Backup preview displays source schema and minimum application version. Settings explains the rollback boundary and legacy import support.
- `src/Phase2.tsx`: only completed and interrupted attempts enter accuracy comparison; an unknown future status is not interpreted as a completed attempt.
- `src/data.test.ts`, `e2e/phase2.spec.ts`, `e2e/phase3.spec.ts`: added v3 record preservation, schema-1 import, schema-2 export/restore, empty status round-trip, unknown status preservation, and incompatible schema/minimum rejection coverage. Rejection checks verify records and settings remain unchanged.
- `qa/phase5i-independent-real-user-audit.md`: both references to missing `16-practice-result.png` now state that the file is absent. No screenshot was created, renamed, or substituted.

## Verification

Commands ran sequentially. The browser suites and build used a temporary isolated workspace. E2E used synthetic local data and isolated browser contexts. The existing repository QA screenshots were preserved.

| Command | Result | Exit code |
|---|---|---:|
| `npm run lint` | PASS; no lint findings | 0 |
| `npm run typecheck` | PASS | 0 |
| `npm test` | PASS; 16 files, 129 tests | 0 |
| `npm run test:e2e` | PASS; 47 development E2E tests | 0 |
| `npm run build` | PASS; production build completed | 0 |
| `$env:E2E_PREVIEW='1'; npm run test:e2e` | PASS; 47 production-preview E2E tests | 0 |
| `git diff --check` | PASS; no whitespace errors | 0 |

## Data and publication boundary

No genuine candidate data was imported or accessed. No existing browser profile was cleared or modified. Tests used synthetic records and isolated contexts. No production files, settings, or records were changed. No commit, push, pull request, merge, or deployment was performed.

## Owner review

Local implementation and verification are complete. The intentional trade-off is that Phase 5H cannot reopen an IndexedDB database after Phase 5I upgrades it to v4; schema-2 backups also require Phase 5I or newer. Owner review is requested before any further action.
