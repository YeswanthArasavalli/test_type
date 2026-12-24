import { describe, expect, it } from 'vitest';
import { applyAnswerEdit, calculateMetrics, createTypingLedger, emptyTypingLedger, reconcileTypingLedger } from './engine';
import { buildScoringEvidence } from './scoringEvidence';
import { standardProfile, scorePractice } from './scoring';
import { buildContinuousPassage, passages } from './passages';

const actions = { correctedMistakes:0, backspaceActions:0, deletedCharacters:0, invalidKeyActions:0 };

describe('canonical scoring evidence', () => {
  it('charges the same one-character internal omission from typed events and final alignment in either mode', () => {
    const reference = 'attachments. The court shall record each notice, date, and exhibit.';
    const answer = 'attache';
    const ledger = reconcileTypingLedger(reference, answer, createTypingLedger(reference, answer));
    const metrics = calculateMetrics(reference, answer, 4, ledger, true);
    const built = buildScoringEvidence(reference, answer, ledger, { ...actions, correctedMistakes:metrics.correctedMistakes });
    expect(ledger).toMatchObject({ entryEvents:7, correctEntryEvents:7, incorrectEntryEvents:0 });
    expect(metrics.historicalAccuracy).toBe(100);
    expect(metrics.accuracy).toBe(87.5);
    expect(built.mistakeAnalysis.characters).toHaveLength(1);
    expect(built.mistakeAnalysis.incompleteWords).toContainEqual(expect.objectContaining({expected:'attachments.',typed:'attache',type:'incomplete'}));
    expect(built.evidence.omittedWords).toBe(0);
    expect(built.evidence.incorrectEntryEvents).toBe(1);
    const practiceScore = scorePractice(built.evidence, standardProfile);
    const examinationScore = scorePractice(built.evidence, standardProfile);
    expect(practiceScore.finalScore).toBe(99.5);
    expect(examinationScore).toEqual(practiceScore);
  });

  it('keeps practice navigation separate from blocked examination-key evidence', () => {
    const reference='attachments. The court shall record each notice, date, and exhibit.';
    let ledger=applyAnswerEdit('', 'ax', reference, emptyTypingLedger);
    ledger=applyAnswerEdit('ax','a',reference,ledger,{start:2,end:2,inputType:'deleteContentBackward'});
    ledger=applyAnswerEdit('a','attachments. The court',reference,ledger,{start:1,end:1,inputType:'insertText'});
    ledger=reconcileTypingLedger(reference,'attachments. The court',ledger);
    const metrics=calculateMetrics(reference,'attachments. The court',5,ledger,true);
    const practice=buildScoringEvidence(reference,'attachments. The court',ledger,{correctedMistakes:metrics.correctedMistakes,backspaceActions:2,deletedCharacters:1,invalidKeyActions:0});
    const examination=buildScoringEvidence(reference,'attachments. The court',ledger,{...practice.evidence,invalidKeyActions:1});
    expect(scorePractice(practice.evidence,standardProfile).finalScore).toBe(97.5);
    expect(scorePractice(examination.evidence,standardProfile).finalScore).toBe(96.5);
  });

  it.each([
    ['internal omission', 'attachments. The court.', 'attachmnts. The court.', 1],
    ['substitution', 'attachments. The court.', 'attachxents. The court.', 1],
    ['extra space', 'attachments. The court.', 'attachments.  The court.', 1],
    ['invalid symbol', 'attachments. The court.', 'attach#ents. The court.', 1],
  ])('reconciles %s through the same shared builder', (_label, reference, answer, minimumErrors) => {
    const ledger = reconcileTypingLedger(reference, answer, createTypingLedger(reference, answer));
    const built = buildScoringEvidence(reference, answer, ledger, actions);
    expect(built.evidence.incorrectEntryEvents).toBeGreaterThanOrEqual(minimumErrors);
    expect(built.evidence.invalidInputEvents).toBe(_label === 'invalid symbol' ? 1 : 0);
  });

  it('retains corrected historical errors and Backspace evidence without double counting final differences', () => {
    const reference='attachments. The court.';
    let ledger=applyAnswerEdit('', 'attachxents. The court.', reference, emptyTypingLedger);
    ledger=applyAnswerEdit('attachxents. The court.', reference, reference, ledger, {start:6,end:7,inputType:'insertText'});
    ledger=reconcileTypingLedger(reference, reference, ledger);
    const metrics=calculateMetrics(reference, reference, 5, ledger, true);
    const built=buildScoringEvidence(reference,reference,ledger,{correctedMistakes:metrics.correctedMistakes,backspaceActions:1,deletedCharacters:1,invalidKeyActions:0});
    expect(built.evidence.incorrectEntryEvents).toBe(1);
    expect(built.evidence.correctedMistakes).toBe(1);
    expect(built.evidence.backspaceActions).toBe(1);
    expect(built.evidence.deletedCharacters).toBe(1);
  });

  it('scores an incorrect first character against a full 350-passage reference without suffix punctuation evidence', () => {
    const run=buildContinuousPassage(passages[0]!);
    const reference=`${run.text}\n\n, standalone punctuation remains unattempted.`;
    expect(run.passageIds).toHaveLength(350);
    const fullLedger=reconcileTypingLedger(reference,'X',createTypingLedger(reference,'X'));
    const attemptedReference=reference[0]!;
    const shortLedger=reconcileTypingLedger(attemptedReference,'X',createTypingLedger(attemptedReference,'X'));
    const full=buildScoringEvidence(reference,'X',fullLedger,actions);
    const short=buildScoringEvidence(attemptedReference,'X',shortLedger,actions);
    expect(full.mistakeAnalysis.characters).toHaveLength(1);
    expect(full.mistakeAnalysis.words).toEqual(short.mistakeAnalysis.words);
    expect(scorePractice(full.evidence,standardProfile)).toEqual(scorePractice(short.evidence,standardProfile));
  });
});
