import { describe, expect, it } from 'vitest';
import { addWordMistakeEvidence, makeDrill } from './training';
describe('word error drill evidence',()=>{
  it('requires repeated opportunities before calling a word weakness recurring',()=>{
    const once=addWordMistakeEvidence([], [{word:'jurisdiction',errors:1,opportunities:1,entered:['jurisdication']}]);
    expect(once[0]?.confidence).toBe('insufficient sample');
    const repeated=addWordMistakeEvidence([], [{word:'jurisdiction',errors:2,opportunities:3,entered:['jurisdication','juridiction']}]);
    expect(repeated[0]?.confidence).toBe('recurring');
    expect(makeDrill(repeated).text).toContain('jurisdiction');
  });
});
