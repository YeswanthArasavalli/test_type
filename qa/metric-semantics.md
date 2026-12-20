# Typing metric semantics

## Counted values

- **Current answer length:** Unicode code points currently present, including extras.
- **Correct / incorrect answer characters:** current characters compared case-sensitively, by position, with the passage. Extras are incorrect.
- **Character entry events:** each character inserted or substituted. Deletion is not an entry event. A retyped character is a new event.
- **Correct / incorrect entry events:** each newly entered character compared with the expected character at its edit position when entered.
- **Historical typing accuracy:** correct entry events ÷ all entry events × 100. It is shown as `—` when no entry event exists.
- **Final answer accuracy:** correct current answer characters ÷ current answer length × 100. It is shown as `—` when the answer is empty; the stored numeric value is 0.
- **Corrected mistakes:** incorrect entry-event marks that have since been removed through edits. The edit ledger retains marks for unchanged characters and removes marks for deleted or replaced characters.
- **Uncorrected mistakes:** incorrect entry-event marks still attached to characters in the current answer. This is distinct from positional answer errors, which can also reflect correct characters shifted by an edit.
- **Gross WPM:** character entry events ÷ 5 ÷ active minutes.
- **Net WPM:** max(0, gross WPM × final answer accuracy ÷ 100).
- **Error percentage:** positional answer errors ÷ current answer length × 100; zero when empty.
- **Words typed:** floor(current answer length ÷ 5). **Completion:** correctly matching characters ÷ passage length × 100, capped at 100.

All rates round to one decimal where shown. Active seconds are floored for saved display. When duration is zero, gross and net WPM are zero.

## Worked cases

1. **One error corrected:** target `cat`; enter `c`, `x`, backspace, `a`, `t` in 10 seconds. Entry events = 4; correct events = 3; incorrect events = 1; historical accuracy = 75%; current answer = `cat`, final answer accuracy = 100%; corrected = 1, uncorrected = 0; gross = 4 ÷ 5 ÷ (10/60) = 4.8 WPM; net = 4.8 WPM.
2. **Same position mistyped twice:** target `cat`; enter `c`, `x`, backspace, `y`, backspace, `a`, `t` in 10 seconds. Entry events = 5; correct events = 3; incorrect events = 2; historical accuracy = 60%; final answer accuracy = 100%; corrected = 2, uncorrected = 0; gross = 6.0 WPM; net = 6.0 WPM.
3. **One current error remains:** target `cat`; enter `c`, `x`, `t` in 10 seconds. Entry events = 3; correct events = 2; incorrect events = 1; historical and final accuracy = 66.7%; corrected = 0, uncorrected = 1; gross = 3.6 WPM; net = 2.4 WPM.
4. **Correct character deleted, then wrong replacement:** target `abc`; enter `abc`, backspace, then `x`. Entry events = 4; correct events = 3; incorrect events = 1; historical accuracy = 75%; final answer `abx` accuracy = 66.7%; corrected = 0, uncorrected = 1.
5. **Empty submission:** current answer length and event counts are zero; both accuracy displays show `—`; gross/net WPM, error percentage, and completion are zero. The saved numeric accuracy is zero so an empty attempt is never treated as 100%.

## Session endings

Normal practice completes on exact completion of its selected passage. Timed practice starts with that passage, then proceeds through the other 49 unique passages once. Timer expiry, manual submission, single-passage completion, and full-set completion use distinct result reasons. A finalized session ignores later input and the finalization guard plus IndexedDB key check prevent duplicate saves.

These formulas are practice metrics only; they are not asserted to be official examination scoring rules.

## Phase 3 aggregate reporting

- **Session-average net WPM:** arithmetic mean of each included completed record's saved net WPM. Each session has equal weight, regardless of length.
- **Duration-weighted gross WPM:** sum of saved gross WPM × active seconds ÷ sum of active seconds across included completed records with positive active time. It is an aggregate gross rate; it is not the mean of saved net WPM.
- **Historical entry accuracy:** sum of correct entry events ÷ sum of correct plus incorrect entry events × 100. Sessions without event-ledger evidence are omitted and counted as unavailable coverage; their fallback zeros do not enter the denominator.
- **Final-answer accuracy:** sum of saved final correct characters ÷ sum of current entered characters × 100 for records with a non-empty current answer. This is distinct from historical entry accuracy.
- **Error rate:** sum of incorrect entry events ÷ sum of applicable entry events × 100. Legacy records without event evidence are omitted; this is an entry-event rate, distinct from positional final-answer errors.
- **Corrections per minute:** sum of corrected mistake marks ÷ total active seconds × 60. Rates are not averaged across sessions.
- **Daily trend:** completed records are grouped by local calendar day. Daily net WPM is the arithmetic mean of included records for that day; practice minutes sum active time; accuracy and error percentages use their corresponding total counts.
- **Examination trend:** completed examination records only. Interrupted examinations remain visible when status is explicitly selected but never count as completed exam performance.
- **Endurance consistency:** each completed endurance record is listed with net WPM, accuracy and duration. Its rolling consistency value is population standard deviation of net WPM over that endurance record and up to the two immediately preceding endurance records. One sample has no standard deviation; no missing interval data is synthesized.
- **Duplicate prevention:** session and exam rows are unified by their stable record ID before filtering and aggregation, so the shared source representation cannot count twice.

Filtered analytics default to completed records. Status can be changed to include interrupted records for inspection; interrupted records remain excluded from performance aggregates. Empty denominators display unavailable rather than a fabricated percentage. Historical data is not recalculated under new definitions.
