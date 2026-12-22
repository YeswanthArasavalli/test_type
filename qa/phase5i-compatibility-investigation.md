# Phase 5I Compatibility Investigation

**Scope:** Read-only investigation of the `empty` examination status and the supplied audit report's missing practice-result screenshot. No application, test, configuration, storage, or evidence files were changed. This report is the only file created for this investigation.

**Repository state inspected:** branch `phase5i-scoring-integrity`; HEAD `b845c64c97d2ddddead4c38d47bb2c2669a78295`, the Phase 5H baseline. The current Phase 5I changes are uncommitted.

## Findings

### 1. Status and storage model

- `Session` (`src/storage.ts`) has no persisted `status` property. Regular practice sessions are treated as completed when adapted into `AnalyticsRecord`.
- `StoredExam.status` is the persisted exam discriminator. Phase 5H accepts only `completed` and `interrupted`; Phase 5I accepts `completed`, `interrupted`, and `empty`.
- IndexedDB stores the exam as a plain object in the `exams` object store, keyed by `id`. The database name is `ap-typing-trainer`; the database version is still 3. There is no database-level enum or schema migration for the status string.
- The live draft is stored under the existing Local Storage key `typing-active-exam-v1`. Settings remain under `ap-typing-settings-v1`; their existing settings version is unchanged. Neither settings key stores the terminal exam status.
- `empty` is created when a terminal manual submission or timer expiry has zero entry events. A timer-expired draft recovered after its deadline is also `empty` if it has no entry events. A non-expired draft recovered after reload/browser close is `interrupted`, including one with no typed characters. There is no `abandoned` persisted status in this model; abandonment is not silently mapped to `empty`.

### 2. Current Phase 5I acceptance and rejection points

| Location | Current Phase 5I behaviour |
|---|---|
| `src/Phase2.tsx` finalization | Saves `status: 'empty'` when `resultMetrics.entryEvents === 0`; otherwise saves `completed`. |
| `src/Phase2.tsx` recovery | Saves `empty` only for an expired recovered draft with zero entry events; saves non-expired recovered drafts as `interrupted`. |
| `src/storage.ts` `StoredExam` and `isStoredExam` | Type and validator accept the three statuses. Other required fields remain validated. |
| `src/storage.ts` `readExams` | Reads all exam rows, filters through `isStoredExam`, then sorts. `empty` is retained by the current validator. |
| `src/App.tsx` history | Shows `Empty attempt`, provides an empty-attempt filter, and displays `N/A` for its WPM and accuracy. |
| `src/analytics.ts` | Unification carries the status through. Completed aggregates select only `status === 'completed'`; empty attempts are counted separately. Exam trend/profile inputs are drawn from completed exam records. |
| `src/Phase3.tsx` dashboard/analytics | Shows empty records separately and explains their exclusion from completed totals. |
| `src/storage.ts` backup export | `buildBackup()` uses `readExams()`, so current exports include accepted empty attempts in `exams`; schema version remains 1. |
| `src/storage.ts` backup validation | Requires schema version 1 and validates every `exams` item with `isStoredExam`; current Phase 5I accepts `empty`. |
| `src/storage.ts` restore | Validates first, then merges records by ID, retaining existing records with matching IDs and adding new IDs. It does not rewrite historical exam records. |

### 3. Phase 5H baseline behaviour

The baseline uses the same IndexedDB database version 3 and the same `exams` object store. Its `StoredExam` type and `isStoredExam` validator allow only `completed` and `interrupted`. `readExams()` filters every stored exam through that validator, so a Phase 5I `empty` row remains physically present in IndexedDB but is silently absent from Phase 5H history and analytics.

The baseline's backup format is `type-ap-backup`, schema version 1. It validates each item in `exams` with its two-status `isStoredExam`. A Phase 5I backup containing an `empty` exam fails the whole backup validation with an incompatible-record error; the baseline does not restore a partial backup. An old-format backup containing only completed/interrupted exams is accepted by the current Phase 5I implementation.

Both backup validators inspect required fields and known enum values but do not reject unknown object properties. Optional metadata can therefore pass structural validation. However, Phase 5H does not read an added `empty` metadata property. It classifies by the existing `status` field, so extra metadata cannot correct its history or dashboard semantics.

### 4. Verified Phase 5I behaviour

The current code still saves a distinct empty status for zero-entry manual/timer completion, carries it through the current validator and history, and excludes it from completed totals. Backup restore accepts and merges the empty record in Phase 5I. Existing historical rows are left intact: the database version and object stores are unchanged, `saveExam` does not replace an existing ID, and merge restore adds only IDs that are not already present.

The prior full Phase 5I validation run on this unchanged source passed 126 unit tests, 46 development E2E tests, the production build, and 46 production-preview E2E tests. Relevant browser regressions cover empty manual/timer submissions and empty-attempt backup merge restore. The focused compatibility investigation itself did not rerun tests or access a browser profile.

## Solution options

### A. Reuse an existing status and add optional metadata

Examples considered: store `status: 'completed'` with `empty: true` or a special `reason`, or store `status: 'interrupted'` with an empty marker.

- **Current-version behaviour:** Phase 5I could inspect the added metadata and keep empty attempts out of completed totals, but only if every reader, exporter, restore path, and aggregation follows that rule.
- **Phase 5H behaviour:** Its structural validator accepts unknown properties, but it ignores them. With `status: 'completed'`, Phase 5H shows/counts the attempt as completed. With `status: 'interrupted'`, it shows/counts it as interrupted.
- **Backup compatibility:** A completed/interrupted status lets Phase 5H's status validator accept the record and backup, but the empty meaning is lost to Phase 5H. Keeping `status: 'empty'` still fails Phase 5H validation regardless of added metadata.
- **Restore compatibility:** Phase 5H restores a completed/interrupted representation without the new semantics. Phase 5I can recover metadata only while it remains in the record and is consistently preserved.
- **Dashboard impact:** Phase 5H counts `completed` as completed and `interrupted` as interrupted. Either representation misclassifies the attempt.
- **Risk:** High semantic corruption. It violates the requirement not to inflate completed stats or relabel an empty attempt as interrupted. **Not recommended.**

### B. Version-aware readers that preserve unknown statuses

Change current readers to retain an unrecognized status as an opaque/unsupported record instead of filtering it out; show it as unclassified in history, exclude it from completed and interrupted aggregates, and preserve it through export/restore.

- **Current-version behaviour:** Protects records from being silently dropped if a later version adds another status. History can show an unsupported status without asserting it is completed, interrupted, or abandoned.
- **Phase 5H behaviour:** No improvement without changing Phase 5H. Its known-status validator still filters `empty` from IndexedDB and rejects it in backups.
- **Backup compatibility:** Phase 5I could preserve unknown values in a future-tolerant backup reader, but schema 1 and the Phase 5H enum remain incompatible with `empty`.
- **Restore compatibility:** Current/newer versions can round-trip unknown records opaquely. Phase 5H cannot restore an `empty` record in the `exams` array.
- **Dashboard impact:** Current/newer dashboards can safely exclude unsupported statuses from completed and interrupted totals. Phase 5H still omits the record.
- **Risk:** Low for forward compatibility, but it does not resolve the identified rollback to Phase 5H. **Useful as a supplement, insufficient alone.**

### C. Explicit minimum-version compatibility; rollback unsupported

Document that a version which writes empty attempts is the minimum reader version. A stronger technical boundary would version the persistent formats: advance IndexedDB to version 4 and backup schema to version 2 while continuing to accept schema-1 backups in the new version. The version-4 upgrade must preserve all v3 stores/rows. New backups should declare the minimum reader version and retain empty statuses.

- **Current-version behaviour:** Reads/migrates v3 data without rewriting historical records, writes v4, and continues importing existing schema-1 backups. It exports schema 2 with the `empty` status and an explicit minimum reader version.
- **Phase 5H behaviour:** An old schema-1 backup with only old statuses continues to be readable by Phase 5I. Phase 5H rejects schema-2 backups explicitly. If IndexedDB is upgraded to v4, a v3 Phase 5H app cannot open it (IndexedDB `VersionError`) instead of silently filtering `empty` rows. Phase 5H itself cannot provide a graceful message because it predates the guard.
- **Backup compatibility:** Forward compatibility for old backups is maintained in Phase 5I by accepting v1 and v2. Backward compatibility for new backups is intentionally not promised; Phase 5H rejects v2 rather than importing a misclassified empty attempt.
- **Restore compatibility:** Phase 5I restores both schema versions. Phase 5H rollback is unsupported and must be documented; the v4 database rows remain in browser storage, but Phase 5H cannot read them.
- **Dashboard impact:** Phase 5I continues to count `empty` separately. Phase 5H is blocked from opening v4 rather than displaying a wrong completed/interrupted count.
- **Risk:** The old application becomes unusable against the upgraded database, so rollback requires restoring a backup in a compatible Phase 5I-or-newer build. This is an availability trade-off, not a data rewrite. It must be announced and supported operationally. **Most reliable way to prevent silent misclassification if rollback is formally unsupported.**

### D. Keep an old-format projection and place empty attempts in an extension/sidecar

The baseline backup validator does not reject unknown top-level fields, but its restore code reconstructs only the known fields and discards extras. A schema-1 backup could put only completed/interrupted rows in `exams` and place empty rows in an optional `emptyAttempts` extension.

- **Current-version behaviour:** Phase 5I could read and restore the extension, keeping empty rows separate and preserving totals.
- **Phase 5H behaviour:** Its validator accepts the backup because the `exams` array contains only known statuses; its restore ignores the unknown extension. It does not misclassify empties, but they are not restored into Phase 5H history.
- **Backup compatibility:** The JSON file retains the sidecar, but baseline restore silently discards that section. The baseline's subsequent backup omits those attempts.
- **Restore compatibility:** Only Phase 5I-aware restore imports the empty section. Legacy restore is partial even though it reports success unless the export/import contract adds an explicit warning external to the baseline.
- **Dashboard impact:** Phase 5H avoids inflating totals, but the attempt is absent from its history; Phase 5I can show/count it separately.
- **Risk:** Can preserve the data in an original backup file but cannot ensure complete legacy restore or prevent later omission. It is not a transparent fully compatible round-trip. **Not recommended as the sole strategy.**

## Recommendation

Use **C as the compatibility contract**, with **B-style tolerant readers in the new version** as a forward-compatibility safeguard. This makes rollback limits explicit and prevents a Phase 5H build from silently presenting the new status as completed or silently filtering it while using the same database version. Preserve import of existing schema-1 backups in the newer version, and introduce the minimum-reader marker/version only with a non-destructive v3-to-v4 migration plan and documented rollback procedure.

Trade-off: Phase 5H rollback will no longer open the upgraded database and cannot restore new schema-2 backups. That is preferable to silent loss or incorrect exam totals only if the owner accepts and communicates the minimum-version policy. No implementation is recommended without that approval.

## Missing evidence reference

The supplied `qa/phase5i-independent-real-user-audit.md` links to `evidence/phase5i-independent-audit/16-practice-result.png` in two places. That file is absent. Nearby files include `15-practice-after-entry.png` and `15-practice-before-submit.png`, but neither should be renamed or represented as the missing result without evidence that it is the same capture.

Suggested documentation correction: keep the evidence directory unchanged and correct the audit's evidence index to say the practice-result screenshot is unavailable/missing. If an owner later authorizes a new capture, add it as newly dated evidence with an accurate label; do not invent or rename the missing file.

## Status

Investigation was completed before implementation and no files were changed during that investigation. The owner subsequently approved the recommended minimum-version policy. Implementation and verification are recorded in `qa/phase5i-compatibility-closure.md`.
