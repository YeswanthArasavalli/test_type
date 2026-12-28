import { describe, expect, it } from 'vitest';
import { analyzeMistakes } from './errorAnalysis';
import { buildContinuousPassage, passages } from './passages';

describe('deterministic mistake alignment', () => {
  it('localizes an omitted character without cascading later characters', () => {
    const result = analyzeMistakes('The court received the record.', 'The court recived the record.');
    expect(result.characters.filter((x) => x.type === 'missing')).toHaveLength(1);
    expect(result.characters.filter((x) => x.type === 'substitution')).toHaveLength(0);
    expect(result.words.filter((x) => x.type === 'substitution').map((x) => x.expected)).toEqual(['received']);
  });
  it('distinguishes extra and omitted words and leaves unattempted text out of errors', () => {
    const result = analyzeMistakes('Court staff shall verify every entry today.', 'Court staff verify every entry');
    expect(result.words.some((x) => x.expected === 'shall' && x.type === 'missing')).toBe(true);
    expect(result.unattemptedCharacters).toBeGreaterThan(0);
    expect(result.words.some((x) => x.expected === 'today.' && x.type === 'missing')).toBe(false);
  });
  it('recognizes transpositions, capitalization and punctuation', () => {
    const result = analyzeMistakes('Order, No. 12', 'order; No. 21');
    expect(result.characters.some((x) => x.type === 'transposition')).toBe(true);
    expect(result.characters.some((x) => x.type === 'capitalization')).toBe(true);
    expect(result.characters.some((x) => x.type === 'punctuation')).toBe(true);
  });
  it('classifies missing and extra letters without charging untouched suffixes', () => {
    const missing = analyzeMistakes('court', 'cort');
    expect(missing.characters).toContainEqual(expect.objectContaining({ expected:'u', typed:'', type:'missing' }));
    const extra = analyzeMistakes('court', 'couurt');
    expect(extra.characters).toContainEqual(expect.objectContaining({ expected:'', typed:'u', type:'extra' }));
    const partial = analyzeMistakes('one two three', 'one');
    expect(partial.words).toHaveLength(0);
    expect(partial.unattemptedCharacters).toBeGreaterThan(0);
  });
  it('records a matching partial final word as incomplete and not as a substitution after earlier punctuation errors', () => {
    const reference = 'The reader’s note includes attachments.';
    const answer = "The reader's note includes a";
    const timerExpiry = analyzeMistakes(reference, answer);
    const manualSubmit = analyzeMistakes(reference, answer);
    expect(timerExpiry.characters).toContainEqual(expect.objectContaining({ expected:'’', typed:"'", type:'punctuation' }));
    expect(timerExpiry.words.some((x) => x.expected === 'attachments.' && x.type === 'substitution')).toBe(false);
    expect(timerExpiry.incompleteWords).toContainEqual(expect.objectContaining({ expected:'attachments.', typed:'a', type:'incomplete' }));
    expect(manualSubmit).toEqual(timerExpiry);
    expect(timerExpiry.omittedWords).toBe(0);
  });
  it('separates a mistyped unfinished final word from its unattempted suffix', () => {
    const reference='The reader’s check includes attachments.';
    const answer="The reader's check includes attache";
    const result=analyzeMistakes(reference,answer);
    expect(result.incompleteWords).toEqual([expect.objectContaining({expected:'attachments.',typed:'attache',type:'incomplete',unattemptedSuffix:'nts.'})]);
    expect(result.words.some((x)=>x.expected==='attachments.'&&x.type==='substitution')).toBe(false);
    expect(result.characters).toContainEqual(expect.objectContaining({expected:'’',typed:"'",type:'punctuation'}));
    expect(result.unattemptedCharacters).toBe(4);
  });

  it('reports short and nearly complete final words with their remaining suffixes', () => {
    const expected='The attachments.';
    const cases=[['a','ttachments.'],['at','tachments.'],['attach','ments.'],['attachments','.']] as const;
    for(const [typed,suffix] of cases){
      const result=analyzeMistakes(expected,`The ${typed}`);
      expect(result.incompleteWords).toContainEqual(expect.objectContaining({expected:'attachments.',typed,type:'incomplete',unattemptedSuffix:suffix}));
      expect(result.words.some((x)=>x.expected==='attachments.'&&x.type==='substitution')).toBe(false);
    }
  });

  it('keeps an unfinished-looking word completed once a later word is entered', () => {
    const result=analyzeMistakes('The attachments. today.','The attache today.');
    expect(result.incompleteWords).toHaveLength(0);
    expect(result.words).toContainEqual(expect.objectContaining({expected:'attachments.',typed:'attache',type:'substitution'}));
  });

  it('treats a mistyped final word followed by a space as a completed substitution', () => {
    const result=analyzeMistakes('The attachments.','The attache ');
    expect(result.incompleteWords).toHaveLength(0);
    expect(result.words).toContainEqual(expect.objectContaining({expected:'attachments.',typed:'attache',type:'substitution'}));
  });
  it('keeps punctuation-only substitutions in character analysis without creating word spelling errors', () => {
    const result = analyzeMistakes('The reader’s note is filed.', "The reader's note is filed.");
    expect(result.characters).toContainEqual(expect.objectContaining({ expected:'’', typed:"'", type:'punctuation' }));
    expect(result.words).toHaveLength(0);
    expect(result.wordWeaknesses).toHaveLength(0);
  });
  it('keeps standalone punctuation visible as a character error without counting it as an extra word', () => {
    const result = analyzeMistakes('The record is complete.', 'The record , is complete.');
    expect(result.characters).toContainEqual(expect.objectContaining({ expected:'', typed:',', type:'punctuation' }));
    expect(result.extraWords).toBe(0);
    expect(result.words).toHaveLength(0);
  });
  it('does not reconcile standalone punctuation in the unattempted suffix of a full continuous library reference', () => {
    const run=buildContinuousPassage(passages[0]!);
    expect(run.passageIds).toHaveLength(passages.length);
    const reference=`${run.text}\n\n, and continue.`;
    const result=analyzeMistakes(reference,`X`);
    const attemptedOnly=analyzeMistakes(reference[0]!,`X`);
    expect(result.characters).toHaveLength(1);
    expect(result.words).toEqual(attemptedOnly.words);
    expect(result.omittedWords).toBe(attemptedOnly.omittedWords);
    expect(result.extraWords).toBe(attemptedOnly.extraWords);
  });
  it('treats a mistyped final token with an untouched suffix as incomplete', () => {
    const result = analyzeMistakes('The file includes attachments.', 'The file includes attx');
    expect(result.incompleteWords).toContainEqual(expect.objectContaining({expected:'attachments.',typed:'attx',type:'incomplete',unattemptedSuffix:'chments.'}));
    expect(result.characters.some((x) => x.type === 'substitution' && x.typed === 'x')).toBe(true);
    expect(result.words.some((x) => x.expected==='attachments.'&&x.type==='substitution')).toBe(false);
  });
  it('aligns omitted, extra, and repeated words within attempted text', () => {
    const omitted = analyzeMistakes('one two three', 'one three');
    expect(omitted.words).toContainEqual(expect.objectContaining({ expected:'two', type:'missing' }));
    const extra = analyzeMistakes('one two three', 'one extra two three');
    expect(extra.words).toContainEqual(expect.objectContaining({ expected:'', typed:'extra', type:'extra' }));
    const repeated = analyzeMistakes('file file signed', 'file signed');
    expect(repeated.words).toContainEqual(expect.objectContaining({ expected:'file', type:'missing' }));
  });
  it('classifies whitespace and number differences', () => {
    const newline = analyzeMistakes('first\nsecond', 'first second');
    expect(newline.characters.some((x) => x.type === 'space')).toBe(true);
    const number = analyzeMistakes('Ref 42/2026', 'Ref 42/2028');
    expect(number.characters).toContainEqual(expect.objectContaining({ expected:'6', typed:'8', type:'number' }));
  });
  it('keeps alignment work bounded for a long passage with a local omission', () => {
    const expected = ('record entry reference and verified case. ').repeat(3000);
    const typed = expected.slice(0, 3500) + expected.slice(3501);
    const result = analyzeMistakes(expected, typed);
    expect(result.characters.filter((x) => x.type === 'missing')).toHaveLength(1);
    expect(result.characters.filter((x) => x.type === 'substitution')).toHaveLength(0);
  });
  it('reports joined words as isolated missing-space and spacing errors without cascading diffs', () => {
    const result = analyzeMistakes('A clear message respects the purpose first,', 'Aclear message respectsthe purposefirst,');
    expect(result.characters).toHaveLength(3);
    expect(result.characters.every((x) => /\s/u.test(x.expected) && x.typed === '')).toBe(true);
    expect(result.words).toHaveLength(3);
    expect(result.words.every((x) => x.type === 'spacing')).toBe(true);
    expect(result.words.map((x) => [x.expected, x.typed])).toEqual([
      ['A clear', 'Aclear'],
      ['respects the', 'respectsthe'],
      ['purpose first,', 'purposefirst,'],
    ]);
    expect(result.omittedWords).toBe(0);
    expect(result.extraWords).toBe(0);
  });
  it('reports a single joined word as one missing space rather than a wrong word plus missing word', () => {
    const result = analyzeMistakes('A clear message', 'Aclear message');
    expect(result.characters).toEqual([
      expect.objectContaining({ expected: ' ', typed: '', type: 'missing' }),
    ]);
    expect(result.words).toEqual([
      expect.objectContaining({ expected: 'A clear', typed: 'Aclear', type: 'spacing' }),
    ]);
    expect(result.omittedWords).toBe(0);
    expect(result.extraWords).toBe(0);
  });
  it('reports omitted and repeated words as single word errors without character explosions', () => {
    const omitted = analyzeMistakes('A clear message', 'A message');
    expect(omitted.characters).toHaveLength(0);
    expect(omitted.words).toEqual([expect.objectContaining({ expected: 'clear', type: 'missing' })]);
    expect(omitted.omittedWords).toBe(1);
    const repeated = analyzeMistakes('A clear message', 'A clear clear message');
    expect(repeated.characters).toHaveLength(0);
    expect(repeated.words).toEqual([expect.objectContaining({ typed: 'clear', type: 'extra' })]);
    expect(repeated.extraWords).toBe(1);
  });
  it('reports a split word as one extra-space and spacing error', () => {
    const result = analyzeMistakes('A clear message', 'A cl ear message');
    expect(result.characters).toEqual([
      expect.objectContaining({ expected: '', typed: ' ', type: 'extra' }),
    ]);
    expect(result.words).toEqual([
      expect.objectContaining({ expected: 'clear', typed: 'cl ear', type: 'spacing' }),
    ]);
    expect(result.omittedWords).toBe(0);
    expect(result.extraWords).toBe(0);
  });
  it('terminates when a submitted answer is much shorter than its passage', () => {
    const result = analyzeMistakes(('verified court record and official order. ').repeat(50), 'abcde');
    expect(result.attemptedCharacters).toBe(5);
    expect(result.unattemptedCharacters).toBeGreaterThan(1000);
    expect(result.characters.filter((x) => x.type === 'substitution')).toHaveLength(5);
  });
});
