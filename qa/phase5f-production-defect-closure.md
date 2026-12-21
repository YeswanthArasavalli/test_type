# Phase 5F Production Defect Closure

**Status: CLOSED — verified local correction candidate**
**Branch:** `phase5f-production-fixes`
**Production baseline:** `d8e90b80f041bb1aa5f7afd1a321668adc952c8a`

## Verification stall investigation

The stalls had both an implementation cause and an environment contribution.

The application regression was in `analyzeMistakes`: converting every token's UTF-16 offset to a code-point offset by spreading the text prefix repeatedly, and scanning prior/following word operations for each token, made long reconciliation quadratic. The 120,000-character repeated-passage test took 17.6 seconds and exceeded its 5-second test bound. Replacing repeated prefix scans with precomputed code-point offset arrays and linear anchor flags reduced the measured long-passage test below that bound. The corrected 120,000-character test passes in the complete suite.

The local environment also had limited headroom. At investigation time, Node was `v24.22.1`, npm was `11.19.1`, 991 MB of 16 GB physical memory was free, and CPU samples were 30% and 38%. Dependencies were present (`npm ls --depth=0` succeeded). A pre-existing project Vite server was listening on `::1:5173`; the Playwright config targets `127.0.0.1:4173`. A fresh Vite server on 4173 took 23.846 seconds to become ready. OmniRoute and Playwright MCP Node processes were separately identified and left running; the pre-existing 5173 Vite server was also left running. No unrelated process was terminated. With the project server warm, the final dev and preview suites completed normally.

## Final score reconciliation

At final submission, scoring retains every historical ledger error event, including corrected errors. It counts active incorrect ledger events and compares that count with the final aligned character differences. Any positive difference is added to the entry-event scoring evidence once:

`unobservedFinalErrors = max(0, finalAlignedCharacterErrors - activeIncorrectLedgerEvents)`

`scoreEntryErrors = historicalLedgerIncorrectEntryEvents + unobservedFinalErrors`

An alignment-derived missing character or other unmatched difference is a scoring deduction only; it does not create a keyboard event, invalid-key event, or contribution to historical entry accuracy. Active observed errors are not charged again. Invalid input remains in the invalid-input bucket and is subtracted from ordinary typing mistakes by the scoring engine. Backspace stays a separate action penalty. Inactive corrected errors remain historical events and keep their original ordinary penalty. Errors beyond the attempted region are not added by final alignment.

## Standard scoring matrix

All cases below were checked by the focused unit scoring matrix. The production rendering also verified the missing-letter and extra-space cases with keyboard-driven input.

| Case | Expected | Actual |
| --- | ---: | ---: |
| Perfect answer | 100 | 100 |
| One missing letter | 99.5 | 99.5 |
| One extra letter | 99.5 | 99.5 |
| One extra space | 99.5 | 99.5 |
| One missing internal space | 99.5 | 99.5 |
| One incorrect alphabet entry | 99.5 | 99.5 |
| One capitalization error | 99.5 | 99.5 |
| One invalid symbol replacing a letter | 99 | 99 |
| One ordinary error corrected with one Backspace | 98.5 | 98.5 |
| One extra space corrected with one Backspace | 98.5 | 98.5 |
| One correct letter deleted and retyped | 99 | 99 |
| Exact correctly typed long prefix | 100 | 100 |
| Exact long prefix with custom omission penalties | 100 | 100 |

The existing insufficient-attempt policy remains separate: short attempts are labelled insufficient in rendered tests. Existing approved arithmetic remains covered: Standard `89/100`, Competitive `78/100`, Extreme `53/100`, and custom `59/80`.

Additional tested counts under the approved entry-event policy:

| Input | Expected and actual aligned counts |
| --- | --- |
| Omit `Court,` within attempted text | 1 omitted word; 6 missing characters |
| Add `small` | 1 extra word; 5 extra characters |
| Add repeated `file` | 1 extra word; 4 extra characters |
| Adjacent character transposition | 2 transposed character marks |
| One inserted word and one later omitted word in the long repeated passage | 1 extra word, 1 omitted word, 13 character differences; no cascade |
| Multiline exact answer | 0 differences |
| Typo at the last attempted character before an untouched suffix | 1 substitution at index 9; 0 omitted words |
| Repeated corrected error followed by a remaining error | 2 historical incorrect events; 1 corrected; final score 98 |
| Selection replacement correction | 1 selection replacement; final score 99.5 |

## D01–D06 closure evidence

- **D01 — alignment-aware score and ledger:** rendered keyboard flow verified a single missing letter and an extra space each at `99.50/100`; final character and event counts were checked. The scoring unit matrix covers missing/extra characters and spaces, capitalization, invalid symbols, corrections, and repeated historical errors.
- **D02 — long-answer analysis:** the 3,209-character audit passage's exact 876-character prefix rendered at 100% accuracy with zero missing characters, omitted words, or extra words. Custom omission penalties remain zero for an exact prefix.
- **D03 — cross-tab ownership and reload:** two pages in one browser context showed one active owner; opening the second page did not create a result. Completion produced one terminal record. Reload recovery retained the captured answer, and repeated reload did not duplicate the saved record.
- **D04 — saved detail:** history detail retained scoring profile, score/deduction summary, target snapshot, captured answer, configuration, and available mistake details after changing the current target setting and reloading.
- **D05 — endurance recovery:** typed, paused, resumed, and reloaded. One interrupted endurance record was recovered, retained captured answer and elapsed time, and remained a single record after another reload.
- **D06 — live WPM:** live WPM remained in the neutral calculating state for the first five active seconds; the later live value appeared. Existing final WPM unit and browser tests passed.

All browser runs used isolated synthetic Playwright contexts. Existing production records and browser data were not accessed. No passage data or identifiers changed. `src/passageAudit.test.ts` confirms 350 passages with unique IDs; storage tests cover legacy records, backup merge, settings, and offline history. Database `ap-typing-trainer`, settings key `ap-typing-settings-v1`, and active-draft key `typing-active-exam-v1` remain unchanged. Added stored exam fields are optional.

## Alignment timings

`performance.now()` measurements from the final focused unit run:

| Case | Expected / typed characters | Time | Differences |
| --- | ---: | ---: | --- |
| Short | 73 / 73 | 0.03 ms | 0 |
| Medium partial | 876 / 500 | 0.06 ms | 0 |
| Long partial, longest passage | 9,691 / 876 | 0.17 ms | 0 |
| Long complete, longest passage | 9,691 / 9,691 | 0.91 ms | 0 |
| Repeated words | 3,400 / 3,400 | 5.86 ms | 11 character marks, 1 omitted and 1 extra word |
| Repeated characters | 11,000 / 10,999 | 5.40 ms | 1 |
| Multiple insertion/omission edits | 2,100 / 2,097 | 1.46 ms | 13, 1 omitted and 1 extra word |

These are local synthetic measurements, not device-wide guarantees. No nontermination or unbounded memory growth was observed in these cases. The dynamic-programming band is capped at 128 and the long repeated-passage regression now completes under its test timeout.

## Complete verification

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm test -- --pool=vmThreads --no-file-parallelism --maxWorkers=1 --silent=false` — **96/96 passed**.
- `npm run build` — passed.
- `npm run test:e2e` — **27/27 passed** against the development server.
- `E2E_PREVIEW=1 npm run test:e2e` — **27/27 passed** against the freshly built production preview.
- `git diff --check` — passed; only Git line-ending notices were emitted.

## Changed files

- `src/alignment.ts` — deterministic bounded character and word sequence alignment.
- `src/engine.ts` — historical event ledger and final reconciliation support.
- `src/errorAnalysis.ts` — anchored word/character analysis, bounded prefix accounting, and linear offset mapping.
- `src/Phase2.tsx` — session ownership/recovery persistence and unmatched final-error scoring reconciliation.
- `src/storage.ts` — optional target and pause snapshots without schema/key changes.
- `src/App.tsx`, `src/App.css` — neutral initial live WPM and saved examination detail/history filtering.
- `src/phase5f.test.ts` — scoring matrix, count, and alignment latency coverage.
- `e2e/phase5f.spec.ts` — rendered scoring, reload, cross-tab, long-prefix, saved-detail, endurance, and WPM regressions.
- `qa/phase5f-production-defect-closure.md` — this report.

The candidate remains local. No push, merge, deployment, live AI use, or paid service was involved.
