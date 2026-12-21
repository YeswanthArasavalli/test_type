import { describe, expect, it } from 'vitest';
import { genericExamConfiguration, validateExamConfiguration } from './exam';

describe('examination presentation configuration', () => {
  it('always hides the on-screen passage during a printed-reference exam', () => {
    const printed = validateExamConfiguration({ ...genericExamConfiguration, presentation: 'printed', hiddenPassage: false });
    expect(printed.presentation).toBe('printed');
    expect(printed.hiddenPassage).toBe(true);
  });

  it('keeps on-screen and explicit hidden presentation choices distinct', () => {
    expect(validateExamConfiguration({ ...genericExamConfiguration, presentation: 'on-screen', hiddenPassage: false }).hiddenPassage).toBe(false);
    expect(validateExamConfiguration({ ...genericExamConfiguration, presentation: 'on-screen', hiddenPassage: true }).hiddenPassage).toBe(true);
  });
});
