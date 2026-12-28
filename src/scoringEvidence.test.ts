import { describe, expect, it } from 'vitest';
import { applyAnswerEdit, calculateMetrics, createTypingLedger, emptyTypingLedger, reconcileTypingLedger } from './engine';
import { buildScoringEvidence, timedAttemptReferenceCharacters } from './scoringEvidence';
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
    expect(metrics.historicalAccuracy).toBe(87.5);
    expect(metrics.uncorrectedMistakes).toBe(1);
    expect(metrics.entryEvents).toBe(metrics.correctEntryEvents + metrics.incorrectEntryEvents);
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

  it('scores an incorrect first character against the full-library reference without suffix punctuation evidence', () => {
    const run=buildContinuousPassage(passages[0]!);
    const reference=`${run.text}\n\n, standalone punctuation remains unattempted.`;
    expect(run.passageIds).toHaveLength(passages.length);
    const fullLedger=reconcileTypingLedger(reference,'X',createTypingLedger(reference,'X'));
    const attemptedReference=reference[0]!;
    const shortLedger=reconcileTypingLedger(attemptedReference,'X',createTypingLedger(attemptedReference,'X'));
    const full=buildScoringEvidence(reference,'X',fullLedger,actions);
    const short=buildScoringEvidence(attemptedReference,'X',shortLedger,actions);
    expect(full.mistakeAnalysis.characters).toHaveLength(1);
    expect(full.mistakeAnalysis.words).toEqual(short.mistakeAnalysis.words);
    expect(scorePractice(full.evidence,standardProfile)).toEqual(scorePractice(short.evidence,standardProfile));
  });

  it('counts omitted and repeated words as one final word error in scoring evidence', () => {
    const reference = 'A clear message';
    for (const answer of ['A message', 'A clear clear message']) {
      const ledger = reconcileTypingLedger(reference, answer, createTypingLedger(reference, answer));
      const built = buildScoringEvidence(reference, answer, ledger, actions);
      expect(built.mistakeAnalysis.characters).toHaveLength(0);
      expect(built.evidence.incorrectCharacterErrors).toBe(1);
      expect(built.evidence.incorrectEntryEvents).toBe(1);
      expect(scorePractice(built.evidence, standardProfile).finalScore).toBe(99.5);
    }
  });

  it('measures timed continuous completion against the starting passage and scales eligibility to active time', () => {
    const run=buildContinuousPassage(passages[0]!);
    const firstLength=run.passageBoundaries![0]!.end;
    const answer=run.text.slice(0,179);
    const ledger=reconcileTypingLedger(run.text,answer,createTypingLedger(run.text,answer));
    expect(firstLength).toBe(206);
    expect(calculateMetrics(run.text,answer,60,ledger,true,firstLength).completion).toBe(87);
    expect(calculateMetrics(run.text,answer,60,ledger,true).completion).toBe(0);
    expect(timedAttemptReferenceCharacters(firstLength,60)).toBe(206);
    expect(timedAttemptReferenceCharacters(9691,60)).toBe(300);
    expect(timedAttemptReferenceCharacters(0,60)).toBe(0);
    expect(timedAttemptReferenceCharacters(206,60)).toBe(206);
    expect(timedAttemptReferenceCharacters(run.text.length,60)).toBe(300);
    expect(timedAttemptReferenceCharacters(run.text.length,1800)).toBe(9000);
    const built=buildScoringEvidence(run.text,answer,ledger,actions,{referenceCharacters:timedAttemptReferenceCharacters(run.text.length,60)});
    expect(scorePractice(built.evidence,standardProfile).performanceEligible).toBe(true);
    const tiny='X';
    const tinyLedger=reconcileTypingLedger(run.text,tiny,createTypingLedger(run.text,tiny));
    const tinyBuilt=buildScoringEvidence(run.text,tiny,tinyLedger,actions,{referenceCharacters:timedAttemptReferenceCharacters(run.text.length,60)});
    expect(scorePractice(tinyBuilt.evidence,standardProfile).performanceEligible).toBe(false);
    const shortAttempt=run.text.slice(0,25);
    const shortLedger=reconcileTypingLedger(run.text,shortAttempt,createTypingLedger(run.text,shortAttempt));
    expect(scorePractice(buildScoringEvidence(run.text,shortAttempt,shortLedger,actions,{referenceCharacters:timedAttemptReferenceCharacters(run.text.length,1800)}).evidence,standardProfile).performanceEligible).toBe(false);
    const instantBuilt=buildScoringEvidence(run.text,answer,ledger,actions,{referenceCharacters:timedAttemptReferenceCharacters(run.text.length,0)});
    expect(scorePractice(instantBuilt.evidence,standardProfile).performanceEligible).toBe(true);
  });
});
