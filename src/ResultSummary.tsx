import { formatTime } from './engine';

export type OutcomeValues = {
  netWpm: number;
  accuracy: number;
  entered: number;
  errors: number;
  backspaces: number;
  seconds: number;
};

export function CoreOutcomeGrid({ netWpm, accuracy, entered, errors, backspaces, seconds }: OutcomeValues) {
  const values: Array<[string, string, boolean?]> = [
    ['NET WPM', netWpm.toFixed(1)],
    ['ACCURACY', entered > 0 ? `${accuracy.toFixed(1)}%` : 'Unavailable'],
    ['ERRORS', String(errors), errors > 0],
    ['BACKSPACES', String(backspaces)],
    ['TIME', formatTime(seconds)],
  ];
  return <div className="result-grid core-result-grid">{values.map(([label, value, error]) => <div key={label}><span>{label}</span><strong className={error ? 'error-number' : undefined}>{value}</strong></div>)}</div>;
}

const errorGuide: Array<[string, string]> = [
  ['Omission', 'a letter or word from the passage was left out.'],
  ['Substitution', 'a different character or word was typed in place of the correct one.'],
  ['Addition', 'an extra character or word was typed that is not in the passage.'],
  ['Spacing', 'a space was missing, extra, or in the wrong place, joining or splitting words.'],
  ['Capitalization', 'a letter was typed in the wrong case.'],
  ['Punctuation', 'a punctuation mark was missing, wrong, or extra.'],
];

export function MistakeReviewGuide() {
  return <div className="mistake-review-guide">
    <p><strong>How to read mistakes:</strong> the review compares your final answer with the passage word by word and character by character.</p>
    <ul>{errorGuide.map(([name, meaning]) => <li key={name}><strong>{name}</strong>: {meaning}</li>)}</ul>
  </div>;
}

export function LegacyBadge() {
  return <span className="legacy-badge">Legacy record</span>;
}

export function LegacyNotice({ legacyRecord, legacyReason, canRecalculate, onRecalculate, busy = false }: { legacyRecord?: boolean; legacyReason?: string; canRecalculate: boolean; onRecalculate?: () => void; busy?: boolean }) {
  if (!legacyRecord) return null;
  return <div className="legacy-notice" role="note">
    <p><LegacyBadge /> This result was saved under older scoring rules and is excluded from personal bests, averages, and score-profile statistics. {legacyReason ? <span>{legacyReason}</span> : null}</p>
    {canRecalculate && onRecalculate ? <button type="button" className="outline-btn" onClick={onRecalculate} disabled={busy}>{busy ? 'Recalculating…' : 'Recalculate using current rules'}</button> : <p className="legacy-unavailable"><strong>Legacy record (cannot recompute)</strong> — the original passage or answer was not stored, so this record stays readable but excluded from performance statistics.</p>}
  </div>;
}

export function PracticeScoreStatus({ profileId, score, performanceEligible, completion, mode }: { profileId?: string; score?: { finalScore: number; maximumMarks: number; scorePercentage: number; scoreAvailable?: boolean }; performanceEligible?: boolean; completion: number; mode: string }) {
  const noPenalty = profileId === 'no-penalty';
  const insufficient = !noPenalty && (performanceEligible === false || performanceEligible === undefined);
  if (noPenalty) {
    return <div className="result-status-panel neutral">
      <strong>No-penalty practice · not scored</strong>
      <p>This session is for learning only. No penalties were applied and it is not counted in scored performance averages.</p>
    </div>;
  }
  if (insufficient) {
    return <div className="result-status-panel warning" role="status">
      <strong>Not counted</strong>
      <p className="score-warning"><strong>Insufficient attempt for a performance result.</strong> You completed {completion.toFixed(1)}% of {mode === 'Timed test' ? 'the starting passage' : 'the passage'}. A low-penalty raw score does not indicate success and is not included in performance averages.</p>
      {score ? <p>Raw practice score: {score.scoreAvailable === false ? 'Unavailable' : `${score.finalScore.toFixed(2)} / ${score.maximumMarks}`}</p> : null}
    </div>;
  }
  return <div className="result-status-panel success">
    <strong>Scored practice result</strong>
    {score ? <p className="result-score-value">{score.scoreAvailable === false ? 'Score unavailable' : `${score.finalScore.toFixed(2)} / ${score.maximumMarks} (${score.scorePercentage}%)`}</p> : null}
  </div>;
}

export function ExamPresetStatus({ status, reasons, disclaimer }: { status: 'PASS' | 'FAIL'; reasons: string[]; disclaimer?: string }) {
  return <div className={`result-status-panel exam-${status.toLowerCase()}`} role="status">
    <div className="preset-verdict"><span className="preset-verdict-label">RESULT</span><strong>{status}</strong></div>
    {reasons.length > 0 && <><p><strong>Why:</strong></p><ul>{reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul></>}
    {disclaimer && <p className="preset-disclaimer">{disclaimer}</p>}
  </div>;
}
