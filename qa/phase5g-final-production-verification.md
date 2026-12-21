# Phase 5G Final Production Verification

**Date:** 21 December 2026
**Production URL:** https://typing-trainer-blush.vercel.app/
**Browser:** Playwright Chromium 161.0.8219.4
**New verification:** A16, A17, A18 passed in isolated contexts
**Owner decision:** Phase 5 accepted and closed at 9/10 readiness; Phase 6 remains unauthorized

## Summary and evidence boundary

The outstanding production acceptance gates A16–A18 passed against the actual production URL. Each gate used a fresh Playwright Chromium context. A18 used two pages in the same fresh context. All browser input used normal rendered UI and sequential keyboard events. The only direct browser-storage inspection was a read-only query of the synthetic records created by those tests in their isolated contexts.

The previously independent acceptance report remains the evidence source for A01–A15. This report distinguishes those results from this engineering-executed production evidence and from historical local automated tests. It does not claim that an independent auditor executed A16–A18.

## Production identity

- The live production URL returned HTTP 200 from a Vercel server during each gate.
- A fresh `git ls-remote` check confirmed repository `YeswanthArasavalli/typing_trainer` main at `9cfaf425a12ec3c08c3e27292ac7298325c4acf4`, matching the expected source in the preceding acceptance report.
- The prior independent report identified deployment `E7jMJdTShdi7F7rUXHKzRE29rVsE`, Ready, and reported that its deployed source tree matched the approved candidate.
- The connected Vercel API returned 404 for both the supplied deployment ID and production alias, and its deployment listing returned no records. Therefore this run could not freshly confirm that the same deployment ID is still assigned to the production alias. No newer deployment was observed through that connector. The previous identity is carried forward, with this access limitation recorded.
- The application exposes no runtime commit hash. This remains a metadata limitation; observed production behavior in A16–A18 is consistent with the accepted Phase 5G candidate.

## A01–A18 cumulative acceptance matrix

| ID | Acceptance check | Cumulative result | Evidence |
|---|---|---|---|
| A01 | Deployed runtime identity | **Partial** | Prior production identity and source comparison carried forward; current URL returned 200 and showed the expected behavior. Vercel deployment API was unavailable and no runtime hash is exposed. |
| A02 | Standard corrected interior-space score | **Pass** | Prior independent browser report: 98.50/100, B1/O1/I0, no final differences. |
| A03 | Competitive corrected interior-space score | **Pass** | Prior report: 97/100, B1/O1/I0. |
| A04 | Extreme corrected interior-space score | **Pass** | Prior report: 93/100, B1/O1/I0. |
| A05 | Custom corrected interior-space score | **Pass** | Prior report: 76.75/80, B1/O1/I0. |
| A06 | Corrected leading-space score | **Pass** | Prior report: 98.50, B1/O1/I0. |
| A07 | Delete and retype required space | **Pass** | Prior report: 99, B1/O0/I0, no final differences. |
| A08 | Repeated-word insertion | **Pass** | Prior report: 98, B0/O4/I0; one extra `two`, four charged entries including the separator. |
| A09 | Standard mandatory scoring | **Pass** | Prior report: 89/100, B5/O8/I2. |
| A10 | Competitive mandatory scoring | **Pass** | Prior report: 78/100, B5/O8/I2. |
| A11 | Extreme mandatory scoring | **Pass** | Prior report: 53/100, B5/O8/I2. |
| A12 | Custom mandatory scoring | **Pass** | Prior report: 59/80, B5/O8/I2. |
| A13 | Printed reference hidden; Guided and Blind distinct | **Pass** | Prior report checked DOM/accessibility, disabled feedback, saved configuration, and post-submit comparison. |
| A14 | Printed mode during interruption | **Pass** | Prior report observed hidden reference during a 15-second simulated interruption and saved interruption data. |
| A15 | Historical target details | **Pass** | Prior report showed saved 48 WPM / 98% and result details after settings change and reload. Legacy missing-target behavior remains untested. |
| A16 | Endurance pause, recovery, and deduplication | **Pass** | This run measured a 12.280-second pause; details showed 3 active, 12.284 paused, and 15.284 total seconds. One interrupted record remained after a second reload. |
| A17 | Exact 876-character long prefix | **Pass** | This run typed the exact rendered prefix of a 3,209-character passage; 100/100, 100% accuracy, 27% completion, 0 character and word differences. |
| A18 | Cross-tab ownership and terminal deduplication | **Pass** | This run showed Tab B read-only with Start disabled; Tab A completed and one completed record remained after both tabs reloaded. |

## A16 — Endurance pause and reload recovery

**Expected:** One interrupted result, typed progress retained, active and paused durations visible, total equal to their sum, and no duplicate after repeated reload.

**Observed:** A fresh context began with zero history rows. A five-minute endurance session typed `The Court, on 12 May, received two records.`. The measured pause was **12.280 seconds** using real elapsed time. After resume, additional text was entered and the page reloaded before completion. Recovery reported “An interrupted session was recovered from its saved draft.”

| Measurement | Displayed / persisted value |
|---|---:|
| Active duration | 3 seconds |
| Paused duration | 12.284 seconds |
| Active + paused duration | 15.284 seconds |
| Record status / reason | `interrupted` / `interrupted-after-reload-or-browser-close` |
| History rows after recovery | 1 |
| History rows after another reload | 1 |
| Persisted synthetic endurance records | 1 |

The saved answer exactly matched the entered text. The result was interrupted, not completed. The displayed paused time differed from the measured pause by 0.004 seconds; the displayed total equals active plus paused. Synthetic record ID: `9a9e0f56-9522-4846-a059-631fb2ccb177`.

The first exploratory script pass queried history before waiting for the recovery update and saw zero rows. A subsequent run exposed the status and duration decimals; the initial harness checks also had integer-only parsing and a case-sensitive status assertion. The final run waited for the recovery status, parsed fractional seconds, and passed the full gate. No application change was made.

## A17 — Exact long-prefix scoring

**Expected:** First 876 characters exactly; 100/100; 100% final accuracy; about 27% completion; no false character/word errors or suffix deductions.

**Observed:** Production rendered 3,209 reference characters. The 876-character prefix was sent using sequential keyboard events and the input value was compared byte-for-byte with that prefix before submission. The result showed:

- Score **100.00 / 100**; total deductions **0.00**.
- Final-answer accuracy **100%**; completion **27%**.
- Character differences **0**; word differences **0**; omitted words **0**; extra words **0**.
- Custom basis: entry events. Maximum 100. Omitted-word penalty 1 and extra-word penalty 1. Character, word, corrected-mistake, Backspace, typing-mistake, invalid-key, and deleted-character penalties were explicitly set to 0.
- Persisted synthetic record ID: `fb1658b2-9a78-4318-9753-00777f6523c1`.

## A18 — Cross-tab ownership

**Expected:** Tab B cannot create a competing session; Tab A remains owner and completes; exactly one terminal result persists after both tabs reload.

**Observed:** Initial history count was 0. Tab A began an examination and typed `The Court`. Tab B reported: “An examination or endurance session is active in another tab. This tab is read-only until it finishes.” Its Start button was disabled, and a normal UI click was blocked. Tab A retained its input and completed via early submission.

| Count / record check | Result |
|---|---:|
| Tab A history after completion | 1 |
| Tab A history after reload | 1 |
| Tab B history after reload | 1 |
| Matching persisted terminal records before reload | 1 |
| Matching persisted terminal records after reload | 1 |
| Final record | `completed`, reason `early-submission` |

Synthetic record ID: `8dc203e6-fa26-407d-8f74-ed20d73ba026`. No interrupted duplicate was present.

## D01–D07 defect closure matrix

| Defect | Status | Cumulative basis and remaining limits |
|---|---|---|
| D01 — Historical whitespace and repeated-word penalties | **Closed for tested cases** | A02–A12 passed in prior independent checks. |
| D02 — Long-answer analysis | **Closed for tested cases** | A17 now passed against production with exact-prefix comparison and zero false differences. Other answer shapes beyond tested cases remain outside this gate. |
| D03 — Cross-tab ownership | **Closed for tested cases** | A18 confirmed read-only second tab, retained owner, and one terminal record after reloads. |
| D04 — Historical result target details | **Closed for tested saved records** | A15 preserved numeric 48/98 target. Legacy missing-target display remains untested. |
| D05 — Endurance paused-duration recovery | **Closed for tested recovery path** | A16 verified actual measured pause, saved/displayed duration arithmetic, retained text, and no duplicate. Legacy missing-duration behavior remains untested. |
| D06 — Initial live WPM | **Closed for initial display** | Supplementary production check showed “Net Calculating… WPM”. Sustained WPM threshold behavior was not measured in this run. |
| D07 — Printed reference exposure | **Closed for tested cases** | A13–A14 prior independent evidence covered DOM/accessibility hiding, disabled feedback, interruption, and saved reference comparison. |

## Lightweight supplementary checks

- Passage Library displayed **350 passages** and rendered 350 cards.
- Navigation marks rendered as readable symbols/text: `⌂`, `⌨`, `◷`, `E`, `A`, `D`, `T`, `▤`, `G`, `P`, `C`, `AI`, `◴`, `⚙`.
- A fresh context showed settings **48 WPM / 98%**.
- Initial live WPM displayed **“Net Calculating… WPM”**, not an extreme transient value.
- Backup export, duplicate-safe restore, invalid-backup rejection, offline operation, and reconnection were not tested in this pass. They remain optional evidence gaps, not confirmed defects.

## Evidence files and reproducibility

The reproducible script is [phase5g-final-production-verification.mjs](phase5g-final-production-verification.mjs). It accepts `16`, `17`, `18`, or `supplemental`; each invocation uses a fresh context and writes cumulative JSON results. Screenshots and results are under `qa/evidence/phase5g-final-production/`:

- A16: setup, active, paused, pre-reload, recovery status, recovered detail.
- A17: configuration, pre-submit answer, and result.
- A18: Tab A active, Tab B blocked, Tab A completed, Tab B final history.
- Supplementary: passage library and initial WPM.

Browser was Chromium 161.0.8219.4. Production page responses returned HTTP 200. Results were executed on 21 December 2026; exact UTC completion timestamps are in `results.json`.

## Release decision

**Confirmed functional release blockers:** none found in A16–A18 or the supplementary checks.

**Evidence limitations:** Vercel’s connected deployment API returned 404, so deployment ID `E7jMJdTShdi7F7rUXHKzRE29rVsE` could not be freshly mapped to the current production alias. No runtime hash is exposed. Legacy missing target/duration cases and optional backup/offline/service-worker checks remain untested. Prior independent source/deployment identity is carried forward and the live URL served the tested Phase 5G behavior.

**Readiness:** 9/10. The primary acceptance gaps are closed; the remaining point reflects production metadata and optional/legacy evidence limits.

**Phase 5:** Owner accepted functional closure at 9/10 readiness on 21 December 2026. A01–A15 remain prior independent evidence and A16–A18 are engineering-executed production checks; this closure does not reclassify the latter as independent audit evidence.

**Phase 6:** Do not start under this authorization. The owner may separately authorize Phase 6 planning after approving Phase 5 closure.

## Data and change-scope confirmation

All synthetic sessions were created in fresh isolated Playwright contexts and were discarded when those contexts closed. The owner’s Chrome profile, QA Chrome profile, genuine candidate data, and backups were not accessed. No application source files were modified. No GitHub branch, PR, or commit was changed; no production deployment was created or modified. No live AI inference or paid service was used.

## Owner acceptance and closure record

On 21 December 2026, the owner approved Phase 5 functional closure at **9/10 readiness** and accepted the cumulative evidence: independent production browser acceptance for A02–A15 and isolated engineering-executed production verification for A16–A18. The owner acknowledged A01 as partial because fresh Vercel deployment metadata and a runtime commit hash were unavailable, accepted the documented residual evidence limitations, and considered all seven previously confirmed functional defects closed for their tested scenarios.

Phase 5 is recorded as owner-accepted and closed. No Phase 5H or other correction cycle is authorized. No application functionality was changed for this closure record. The verification script, acceptance reports, JSON results, and screenshots are retained in the QA paths listed above.

Phase 6 implementation is not authorized. The next separately authorized task is safe identification and cleanup of historical synthetic audit records from the genuine candidate workspace, followed by Phase 6 planning. That cleanup and planning have not been started by this closure update.
