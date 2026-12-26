export type MistakeScope = 'character' | 'word';

export interface MistakeDescription {
  label: string;
  explanation: string;
}

const CHARACTER_MISTAKES: Record<string, MistakeDescription> = {
  substitution: {
    label: 'Wrong character',
    explanation: 'A different character was typed in place of the expected passage character. Replace it with the character in the correct column.',
  },
  missing: {
    label: 'Missing character',
    explanation: 'A passage character was left out. Type the missing character to match the passage.',
  },
  extra: {
    label: 'Extra character',
    explanation: 'An extra character was typed that is not in the passage. Delete it.',
  },
  transposition: {
    label: 'Swapped letters',
    explanation: 'Two adjacent letters were typed in the opposite order. Reverse them to match the passage.',
  },
  capitalization: {
    label: 'Capitalization differs',
    explanation: 'The same letter was typed with a different upper or lower case. Match the passage capitalization.',
  },
  space: {
    label: 'Spacing differs',
    explanation: 'A space is missing, extra, or in the wrong place. Match the spacing in the passage.',
  },
  punctuation: {
    label: 'Punctuation differs',
    explanation: 'A punctuation mark is missing, extra, or different. Match the punctuation in the passage.',
  },
  number: {
    label: 'Number differs',
    explanation: 'A digit is missing, extra, or different. Match the number in the passage.',
  },
};

const WORD_MISTAKES: Record<string, MistakeDescription> = {
  substitution: {
    label: 'Wrong word',
    explanation: 'A different word was typed in place of the passage word. Replace it with the correct word.',
  },
  transposition: {
    label: 'Swapped words',
    explanation: 'Two adjacent words were typed in the opposite order. Reverse them to match the passage.',
  },
  missing: {
    label: 'Missing word',
    explanation: 'A word from the passage was left out. Type the missing word.',
  },
  extra: {
    label: 'Extra word',
    explanation: 'A word was typed that is not in the passage. Delete the extra word.',
  },
  capitalization: {
    label: 'Capitalization differs',
    explanation: 'The word uses different upper or lower case from the passage. Match the passage capitalization.',
  },
  spacing: {
    label: 'Spacing differs',
    explanation: 'Words are joined or separated differently from the passage. Match the passage spacing.',
  },
  incomplete: {
    label: 'Word unfinished',
    explanation: 'The final word was not completed. Type the remaining letters shown in the correct column.',
  },
};

const FALLBACK: MistakeDescription = {
  label: 'Other difference',
  explanation: 'The typed text differs from the passage here. Compare the two columns and correct the highlighted part.',
};

export function describeMistake(type: string, scope: MistakeScope): MistakeDescription {
  const table = scope === 'character' ? CHARACTER_MISTAKES : WORD_MISTAKES;
  return table[type] ?? FALLBACK;
}

export function formatMistakeValue(
  value: string | undefined,
  side: 'expected' | 'typed',
  scope: MistakeScope,
): { text: string; empty: boolean } {
  if (value === undefined || value === '') {
    return {
      text: side === 'typed' ? 'Nothing typed' : scope === 'word' ? 'No word expected' : 'No character expected',
      empty: true,
    };
  }
  if (value === ' ') return { text: 'Space', empty: false };
  if (value === '\n' || value === '\r\n') return { text: 'Line break', empty: false };
  if (value === '\t') return { text: 'Tab', empty: false };
  return { text: value, empty: false };
}
