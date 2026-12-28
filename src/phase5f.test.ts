import { describe, expect, it } from 'vitest';
import { analyzeMistakes } from './errorAnalysis';
import { applyAnswerEdit, calculateMetrics, createTypingLedger, emptyTypingLedger } from './engine';
import { passages } from './passages';
import { countInvalidInputEvents, scorePractice, standardProfile, competitiveProfile, extremeProfile, normalizeScoringProfile } from './scoring';

const passage = 'The Court, on 12 May, received two records.\nThe clerk filed the original.';
function scoreAnswer(answer: string, profile = standardProfile) {
  const ledger = createTypingLedger(passage, answer); const analysis = analyzeMistakes(passage, answer);
  const invalid = countInvalidInputEvents(ledger.errorObservations ?? []);
  const activeErrors=(ledger.events??[]).filter((x)=>x.active&&x.incorrect).length;
  const alignmentErrors=Math.max(0,analysis.characters.length-activeErrors);
  return { ledger, analysis, score: scorePractice({ attemptedCharacters:[...answer].length, referenceCharacters:[...passage].length, incorrectCharacterErrors:analysis.characters.length, incorrectWordErrors:analysis.words.filter((x)=>['substitution','transposition','capitalization'].includes(x.type)).length, incorrectEntryEvents:ledger.incorrectEntryEvents+alignmentErrors, invalidInputEvents:invalid, invalidKeyActions:0, correctedMistakes:0, backspaceActions:0, deletedCharacters:0, omittedWords:analysis.omittedWords, extraWords:analysis.extraWords }, profile) };
}

describe('Phase 5F alignment-aware event scoring', () => {
  it('keeps the exact production control at 100', () => {
    const result = scoreAnswer(passage);
    expect(result.score.finalScore).toBe(100);
    expect(result.ledger.incorrectEntryEvents).toBe(0);
    expect(result.analysis.characters).toHaveLength(0);
  });

  it('charges one missing letter once and does not fabricate an invalid key event', () => {
    const result = scoreAnswer(passage.replace('Court', 'Cort'));
    expect(result.analysis.characters.filter((x)=>x.type==='missing')).toHaveLength(1);
    expect(result.ledger.incorrectEntryEvents).toBe(0);
    expect(countInvalidInputEvents(result.ledger.errorObservations ?? [])).toBe(0);
    expect(result.score.typingMistakeEvents).toBe(1);
    expect(result.score.finalScore).toBe(99.5);
  });

  it('aligns an inserted space so later correct characters are not charged', () => {
    const result = scoreAnswer(passage.replace('received two', 'received  two'));
    expect(result.analysis.characters).toHaveLength(1);
    expect(result.analysis.characters[0]).toMatchObject({type:'extra',typed:' '});
    expect(result.ledger.incorrectEntryEvents).toBe(1);
    expect(countInvalidInputEvents(result.ledger.errorObservations ?? [])).toBe(0);
    expect(result.score.finalScore).toBe(99.5);
  });

  it('bounds omitted and extra word analysis to attempted content', () => {
    const missing = analyzeMistakes('The Court, on 12 May, received two records.', 'The on 12 May, received two records.');
    const extra = analyzeMistakes('The Court, on 12 May, received two records.', 'The small Court, on 12 May, received two records.');
    expect(missing.omittedWords).toBe(1);
    expect(missing.extraWords).toBe(0);
    expect(extra.omittedWords).toBe(0);
    expect(extra.extraWords).toBe(1);
  });

  it('scores one omitted word plus one later independent substitution without a cascade', () => {
    const expected = 'The Court, on 12 May, received two records.';
    const analysis = analyzeMistakes(expected, 'The on 12 May, received too records.');
    expect(analysis.omittedWords).toBe(1);
    expect(analysis.characters.filter((x)=>x.type==='substitution')).toHaveLength(1);
    expect(analysis.characters.filter((x)=>x.type==='missing')).toHaveLength(0);
  });

  it('does not erase a real corrected error or count an offset as correction', () => {
    const target = 'The Court';
    const wrong = applyAnswerEdit('', 'The Xourt', target, emptyTypingLedger);
    const fixed = applyAnswerEdit('The Xourt', target, target, wrong, {start:4,end:5,inputType:'insertText'});
    expect(fixed.entryEvents).toBe(10);
    expect(fixed.incorrectEntryEvents).toBe(1);
    expect(calculateMetrics(target, target, 5, fixed)).toMatchObject({correctedMistakes:1,remainingMistakes:0});
  });

  it('keeps long exact prefixes accurate and excludes the unattempted suffix from word errors', () => {
    const reference = passages.find((x)=>x.title==='Assessment of a Disputed Service Record')!.text;
    const result = analyzeMistakes(reference, reference.slice(0,876));
    expect(result.attemptedCharacters).toBe(876);
    expect(result.characters).toHaveLength(0);
    expect(result.omittedWords).toBe(0);
    expect(result.extraWords).toBe(0);
    expect(result.unattemptedCharacters).toBe(reference.length - 876);
    expect(calculateMetrics(reference, reference.slice(0,876), 600).accuracy).toBe(100);
    expect(calculateMetrics(reference, reference.slice(0,876), 600).completion).toBe(Math.round(876/reference.length*100));
  });

  it('keeps one controlled long-prefix error localized', () => {
    const reference=passages.find((x)=>x.title==='Assessment of a Disputed Service Record')!.text;
    const prefix=[...reference.slice(0,876)]; const original=prefix[450]!; prefix[450]=original==='x'?'y':'x';
    const result=analyzeMistakes(reference,prefix.join(''));
    expect(result.characters).toHaveLength(1);
    expect(result.words.filter((x)=>x.type==='missing')).toHaveLength(0);
    expect(result.omittedWords).toBe(0); expect(result.extraWords).toBe(0);
  });

  it('recognizes a transposition and separates punctuation and numeric substitutions', () => {
    const transposed=analyzeMistakes('The Court','The Cuort');
    const punctuation=analyzeMistakes('The Court, on 12 May,','The Court; on 13 May,');
    expect(transposed.characters.filter((x)=>x.type==='transposition')).toHaveLength(2);
    expect(punctuation.characters.filter((x)=>x.type==='punctuation')).toHaveLength(1);
    expect(punctuation.characters.filter((x)=>x.type==='number')).toHaveLength(1);
  });

  it('keeps custom omission penalties at zero for an exact partial prefix', () => {
    const reference = passages.find((x)=>x.title==='Assessment of a Disputed Service Record')!.text;
    const analysis = analyzeMistakes(reference, reference.slice(0,876));
    const custom = normalizeScoringProfile({id:'test',name:'Custom',basis:'entry-events',maximumMarks:100,characterPenalty:0,wordPenalty:0,correctedMistakePenalty:0,backspacePenalty:0,typingMistakePenalty:0,invalidKeyPenalty:0,deletedCharacterPenalty:0,omittedWordPenalty:1,extraWordPenalty:1,scoreFloor:0});
    const result = scorePractice({attemptedCharacters:876,incorrectCharacterErrors:0,incorrectWordErrors:0,incorrectEntryEvents:0,invalidInputEvents:0,correctedMistakes:0,backspaceActions:0,deletedCharacters:0,omittedWords:analysis.omittedWords,extraWords:analysis.extraWords}, custom);
    expect(result.omittedWordDeduction).toBe(0);
    expect(result.extraWordDeduction).toBe(0);
    expect(result.finalScore).toBe(100);
  });

  it('preserves the approved standard, competitive, extreme and custom arithmetic', () => {
    const make = (profile:typeof standardProfile) => scorePractice({attemptedCharacters:20,incorrectCharacterErrors:8,incorrectWordErrors:0,incorrectEntryEvents:10,invalidInputEvents:2,invalidKeyActions:0,correctedMistakes:5,backspaceActions:5,deletedCharacters:0,omittedWords:0,extraWords:0}, profile).finalScore;
    expect(make(standardProfile)).toBe(89);
    expect(make(competitiveProfile)).toBe(78);
    expect(make(extremeProfile)).toBe(53);
    const custom = normalizeScoringProfile({...standardProfile,id:'custom',maximumMarks:80,backspacePenalty:2.5,typingMistakePenalty:.75,invalidKeyPenalty:1.25});
    expect(scorePractice({attemptedCharacters:20,incorrectCharacterErrors:8,incorrectWordErrors:0,incorrectEntryEvents:10,invalidInputEvents:2,correctedMistakes:5,backspaceActions:5,deletedCharacters:0,omittedWords:0,extraWords:0},custom).finalScore).toBe(59);
  });

  it('covers the mandatory Standard scoring cases without double-counting active ledger errors', () => {
    const target='Court, on 12 May';
    const exact=(answer:string)=>{const ledger=createTypingLedger(target,answer);const analysis=analyzeMistakes(target,answer);const active=(ledger.events??[]).filter((x)=>x.active&&x.incorrect).length;const invalid=countInvalidInputEvents(ledger.errorObservations??[]);return scorePractice({attemptedCharacters:[...answer].length,incorrectCharacterErrors:analysis.characters.length,incorrectWordErrors:analysis.words.filter((x)=>['substitution','transposition','capitalization'].includes(x.type)).length,incorrectEntryEvents:ledger.incorrectEntryEvents+Math.max(0,analysis.characters.length-active),invalidInputEvents:invalid,invalidKeyActions:0,correctedMistakes:0,backspaceActions:0,deletedCharacters:0,omittedWords:analysis.omittedWords,extraWords:analysis.extraWords},standardProfile).finalScore;};
    expect(exact(target)).toBe(100);
    expect(exact('Cort, on 12 May')).toBe(99.5);
    expect(exact('Coourt, on 12 May')).toBe(99.5);
    expect(exact('Court,  on 12 May')).toBe(99.5);
    expect(exact('Court,on 12 May')).toBe(99.5);
    expect(exact('Caurt, on 12 May')).toBe(99.5);
    expect(exact('court, on 12 May')).toBe(99.5);
    expect(exact('C#urt, on 12 May')).toBe(99);
  });

  it('preserves historical correction and Backspace penalties in the Standard matrix', () => {
    const target='Court on';
    const finalScore=(answer:string,ledger:ReturnType<typeof createTypingLedger>)=>{const analysis=analyzeMistakes(target,answer);const active=(ledger.events??[]).filter((x)=>x.active&&x.incorrect).length;return scorePractice({attemptedCharacters:[...answer].length,incorrectCharacterErrors:analysis.characters.length,incorrectWordErrors:0,incorrectEntryEvents:ledger.incorrectEntryEvents+Math.max(0,analysis.characters.length-active),invalidInputEvents:countInvalidInputEvents(ledger.errorObservations??[]),invalidKeyActions:0,correctedMistakes:ledger.incorrectEntryEvents-active,backspaceActions:ledger.editing?.backspaceActions??0,deletedCharacters:ledger.editing?.deletedCharacters??0,omittedWords:analysis.omittedWords,extraWords:analysis.extraWords},standardProfile).finalScore;};
    let ledger=applyAnswerEdit('', 'Caurt on', target, emptyTypingLedger);
    ledger=applyAnswerEdit('Caurt on','Curt on',target,ledger,{start:2,end:3,inputType:'deleteContentBackward'});
    ledger=applyAnswerEdit('Curt on','Court on',target,ledger,{start:2,end:2,inputType:'insertText'});
    expect(finalScore('Court on',ledger)).toBe(98.5);

    let extraSpace=applyAnswerEdit('', 'Court  on',target,emptyTypingLedger);
    extraSpace=applyAnswerEdit('Court  on','Court on',target,extraSpace,{start:7,end:7,inputType:'deleteContentBackward'});
    expect(finalScore('Court on',extraSpace)).toBe(98.5);

    let retyped=applyAnswerEdit('',target,target,emptyTypingLedger);
    retyped=applyAnswerEdit(target,'Cort on',target,retyped,{start:3,end:3,inputType:'deleteContentBackward'});
    retyped=applyAnswerEdit('Cort on',target,target,retyped,{start:2,end:2,inputType:'insertText'});
    expect(finalScore(target,retyped)).toBe(99);

    let selected=applyAnswerEdit('', 'Caurt on',target,emptyTypingLedger);
    selected=applyAnswerEdit('Caurt on',target,target,selected,{start:1,end:2,inputType:'insertReplacementText'});
    expect(selected.editing?.selectionReplacements).toBe(1);
    expect(finalScore(target,selected)).toBe(99.5);

    let repeatedErrors=applyAnswerEdit('', 'Caurt on',target,emptyTypingLedger);
    repeatedErrors=applyAnswerEdit('Caurt on','Curt on',target,repeatedErrors,{start:2,end:3,inputType:'deleteContentBackward'});
    repeatedErrors=applyAnswerEdit('Curt on','Court on',target,repeatedErrors,{start:2,end:2,inputType:'insertText'});
    repeatedErrors=applyAnswerEdit('Court on','Caurt on',target,repeatedErrors,{start:1,end:2,inputType:'insertReplacementText'});
    expect(repeatedErrors.incorrectEntryEvents).toBe(2);
    expect(finalScore('Caurt on',repeatedErrors)).toBe(98);
  });

  it('documents word, repeated-token, multiline and prefix-edge alignment counts', () => {
    const omitted=analyzeMistakes('The Court, on 12 May.','The on 12 May.');
    const extra=analyzeMistakes('The Court, on 12 May.','The small Court, on 12 May.');
    const repeated=analyzeMistakes('file file signed','file file file signed');
    const transposed=analyzeMistakes('The Court','The Cuort');
    const multiline=analyzeMistakes('The Court.\nThe clerk filed.','The Court.\nThe clerk filed.');
    const suffix=analyzeMistakes('Court record and verified order.','Court recX');
    const multiExpected=('record entry reference and verified case. ').repeat(50);
    const multiTyped=multiExpected.replace('record entry','record entry extra').replace('verified case','case');
    const multiple=analyzeMistakes(multiExpected,multiTyped);
    expect(omitted).toMatchObject({omittedWords:1,extraWords:0});
    expect(omitted.characters.filter((x)=>x.type==='missing')).toHaveLength(0);
    expect(extra).toMatchObject({omittedWords:0,extraWords:1});
    expect(extra.characters.filter((x)=>x.type==='extra')).toHaveLength(0);
    expect(extra.characters.filter((x)=>x.type==='space')).toHaveLength(0);
    expect(repeated).toMatchObject({omittedWords:0,extraWords:1});
    expect(repeated.characters.filter((x)=>x.type==='extra')).toHaveLength(0);
    expect(repeated.characters.filter((x)=>x.type==='space')).toHaveLength(0);
    expect(transposed.characters.filter((x)=>x.type==='transposition')).toHaveLength(2);
    expect(multiline.characters).toHaveLength(0);
    expect(suffix.omittedWords).toBe(0);
    expect(suffix.characters).toHaveLength(1);
    expect(suffix.characters[0]).toMatchObject({expected:'o',typed:'X',type:'substitution',expectedIndex:9});
    expect(multiple).toMatchObject({omittedWords:1,extraWords:1});
    expect(multiple.characters).toHaveLength(0);
  });

  it('reconciles final character differences with accuracy while keeping event history separate', () => {
    const fixtures = [
      ['Repeated letters', 'letter file', 'leter file'],
      ['Repeated spaces', 'one  file', 'one file'],
      ['Insertion', 'one file signed.', 'one extra file signed.'],
      ['Punctuation and word edits', 'The reader’s check includes attachments.', "The reader's checj includes attacje."],
      ['Partial final word', 'The reader’s check includes attachments.', "The reader's check includes a"],
    ] as const;
    for (const [name, expected, typed] of fixtures) {
      const analysis = analyzeMistakes(expected, typed);
      const metrics = calculateMetrics(expected, typed, 60, undefined, true);
      expect(analysis.characters.length + analysis.omittedWords + analysis.extraWords, name).toBe(metrics.incorrect);
      expect(analysis.attemptedCharacters).toBe([...typed].length);
      expect(analysis.unattemptedCharacters).toBeGreaterThanOrEqual(0);
      expect(analysis.words.every((x) => x.type !== 'incomplete'), name).toBe(true);
    }
    const aligned = analyzeMistakes('The reader\u2019s check includes attachments.', "The reader's checj includes attacje.");
    expect(aligned.characters.some((x)=>x.type==='punctuation'&&x.expected==='\u2019'&&x.typed==="'")).toBe(true);
    expect(aligned.words.map((x)=>[x.expected,x.typed])).toEqual([['check','checj'],['attachments.','attacje.']]);
    const insertedAnalysis=analyzeMistakes('one file signed.','one extra file signed.');
    const insertedMetrics=calculateMetrics('one file signed.','one extra file signed.',60,undefined,true);
    expect(insertedAnalysis.characters).toHaveLength(0);
    expect(insertedAnalysis.words).toEqual([expect.objectContaining({ type: 'extra', typed: 'extra' })]);
    expect(insertedMetrics).toMatchObject({ entered:22, correct:21, incorrect:1, accuracy:95.5 });
    const eventLedger = applyAnswerEdit('', 'A cx', 'A cl', emptyTypingLedger);
    const corrected = applyAnswerEdit('A cx', 'A c', 'A cl', eventLedger);
    const finalLedger = applyAnswerEdit('A c', 'A cl', 'A cl', corrected);
    const reconciled = calculateMetrics('A cl', 'A cl', 60, finalLedger);
    expect(reconciled.incorrectEntryEvents).toBe(1);
    expect(reconciled.correctedMistakes).toBe(1);
    expect(reconciled.uncorrectedMistakes).toBe(0);
    expect(reconciled.incorrect).toBe(0);
    expect(reconciled.historicalAccuracy).toBeCloseTo(80);
    expect(reconciled.accuracy).toBe(100);
  });

  it('measures representative alignment latency and keeps long partial work bounded', () => {
    const longest=[...passages].sort((a,b)=>b.text.length-a.text.length)[0]!.text;
    const editExpected=('record entry reference and verified case. ').repeat(50);
    const editTyped=editExpected.replace('record entry','record entry extra').replace('verified case','case');
    const repeatedCharacters=('aaaaaaaaab ').repeat(1_000);
    const repeatedCharactersTyped=repeatedCharacters.slice(0,5_000)+repeatedCharacters.slice(5_001);
    const cases=[['short',passage.slice(0,80),passage.slice(0,79)],['medium',passage.repeat(12),passage.repeat(12).slice(0,500)],['long-partial',longest,longest.slice(0,876)],['long-complete',longest,longest],['repeated-words',('file file signed ').repeat(200),('file signed file ').repeat(200)],['repeated-characters',repeatedCharacters,repeatedCharactersTyped],['multiple-insertions-omissions',editExpected,editTyped]] as const;
    const timings=cases.map(([name,expected,typed])=>{const start=performance.now();const analysis=analyzeMistakes(expected,typed);return {name,expectedCharacters:[...expected].length,typedCharacters:[...typed].length,elapsedMs:Number((performance.now()-start).toFixed(2)),characters:analysis.characters.length,omittedWords:analysis.omittedWords,extraWords:analysis.extraWords};});
    console.info('Phase 5F alignment timings',JSON.stringify(timings));
    expect(timings.every((x)=>Number.isFinite(x.elapsedMs)&&x.elapsedMs<2_000)).toBe(true);
  });

  it('keeps the 120,000-character exact-prefix regression responsive', () => {
    const expected=('The Court received and reviewed the verified record. ').repeat(2_400);
    const typed=expected.slice(0,60_000);
    expect(expected.length).toBeGreaterThan(120_000);
    const start=performance.now(); const result=analyzeMistakes(expected,typed); const elapsed=performance.now()-start;
    console.info('Phase 5G 120k prefix timing',JSON.stringify({expectedCharacters:expected.length,typedCharacters:typed.length,elapsedMs:Number(elapsed.toFixed(2))}));
    expect(result.characters).toHaveLength(0); expect(result.omittedWords).toBe(0); expect(result.extraWords).toBe(0);
    expect(elapsed).toBeLessThan(5_000);
  });
});
