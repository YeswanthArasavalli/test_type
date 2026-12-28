export type AlignmentKind = 'same' | 'substitution' | 'missing' | 'extra';
export type AlignmentOperation = { kind: AlignmentKind; expectedIndex: number; typedIndex: number };
export type LiveReferenceCharacterState = 'correct' | 'wrong' | 'missing' | 'untyped';
export type LiveReferenceAlignment = {
  cursor: number;
  wordStart: number;
  wordEnd: number;
  states: ReadonlyMap<number, LiveReferenceCharacterState>;
  extras: ReadonlyMap<number, string[]>;
  stateAt: (expectedIndex: number) => LiveReferenceCharacterState;
  extrasAt: (expectedIndex: number) => string[];
};

type WordToken = { index: number; text: string };
const whitespace = /\s/u;

function isWhitespaceToken<T>(item: T) { return whitespace.test(String(item)); }

/** Collects whole whitespace-delimited tokens starting at a known word boundary. */
function collectWordTokens<T>(items: T[], start: number): WordToken[] {
  const tokens: WordToken[] = [];
  let position = start;
  let characters = 0;
  while (position < items.length && tokens.length < 16 && characters < 256) {
    if (isWhitespaceToken(items[position]!)) { position++; characters++; continue; }
    const index = position;
    let text = '';
    while (position < items.length && !isWhitespaceToken(items[position]!)) {
      text += String(items[position]);
      position++;
      characters++;
    }
    tokens.push({ index, text });
  }
  return tokens;
}

function atWordStart<T>(items: T[], index: number) {
  return index < items.length && !isWhitespaceToken(items[index]!) && (index === 0 || isWhitespaceToken(items[index - 1]!));
}

/** Recognizes omitted and extra whole words without letting a single word
 * mistake shift the alignment of every following character. The decision is
 * confirmed by an optimal token-level alignment so a typo in a repeated word
 * still reads as a substitution instead of an insertion plus omission.
 */
function wholeWordSkip<T>(expected: T[], typed: T[], expectedIndex: number, typedIndex: number): { kind: 'missing' | 'extra'; target: number } | null {
  if (!atWordStart(expected, expectedIndex) || !atWordStart(typed, typedIndex)) return null;
  const expectedTokens = collectWordTokens(expected, expectedIndex);
  const typedTokens = collectWordTokens(typed, typedIndex);
  if (!expectedTokens.length || !typedTokens.length) return null;
  const expectedText = new Set(expectedTokens.map((token) => token.text));
  if (!typedTokens.some((token) => expectedText.has(token.text))) return null;
  const tokenOperations = alignOptimal(expectedTokens.map((token) => token.text), typedTokens.map((token) => token.text), (a, b) => a === b, true);
  if (tokenOperations[0]?.kind === 'missing' && tokenOperations[0].typedIndex === 0) {
    let count = 0;
    while (tokenOperations[count]?.kind === 'missing' && tokenOperations[count]!.typedIndex === 0) count++;
    if (count > 0 && count < expectedTokens.length) return { kind: 'missing', target: expectedTokens[count]!.index };
  }
  if (tokenOperations[0]?.kind === 'extra' && tokenOperations[0].expectedIndex === 0) {
    let count = 0;
    while (tokenOperations[count]?.kind === 'extra' && tokenOperations[count]!.expectedIndex === 0) count++;
    if (count > 0 && count < typedTokens.length) return { kind: 'extra', target: typedTokens[count]!.index };
  }
  return null;
}

/**
 * Deterministic unit-cost alignment. Callers bound the expected window to the
 * attempted prefix plus a 128-character look-ahead, so the band stays useful
 * for long partial answers without comparing an unattempted suffix as errors.
 * Ties prefer same, then substitution, then missing, then extra.
 */
export function alignSequences<T>(expected: T[], typed: T[], equal: (a: T, b: T) => boolean, preferMissing = false): AlignmentOperation[] {
  const operations: AlignmentOperation[] = []; let i = 0, j = 0;
  while (i < expected.length && j < typed.length) {
    if (equal(expected[i]!, typed[j]!)) { operations.push({kind:'same',expectedIndex:i++,typedIndex:j++}); continue; }
    // Mark both characters of an adjacent swap as substitutions; the analysis
    // layer presents the pair as one transposition while event scoring charges
    // the two actual wrong character entries.
    if (i + 1 < expected.length && j + 1 < typed.length && equal(expected[i]!,typed[j + 1]!) && equal(expected[i + 1]!,typed[j]!)) {
      operations.push({kind:'substitution',expectedIndex:i++,typedIndex:j++},{kind:'substitution',expectedIndex:i++,typedIndex:j++}); continue;
    }
    const wordSkip = wholeWordSkip(expected, typed, i, j);
    if (wordSkip) {
      if (wordSkip.kind === 'missing') {
        while (i < wordSkip.target && i < expected.length) operations.push({ kind: 'missing', expectedIndex: i++, typedIndex: j });
      } else {
        while (j < wordSkip.target && j < typed.length) operations.push({ kind: 'extra', expectedIndex: i, typedIndex: j++ });
      }
      continue;
    }
    const nextExpectedMatches = i + 1 < expected.length && equal(expected[i + 1]!, typed[j]!);
    const nextTypedMatches = j + 1 < typed.length && equal(expected[i]!, typed[j + 1]!);
    const remainingToken=(items:T[],at:number)=>{let end=at;while(end<items.length&&!/\s/u.test(String(items[end])))end++;return end-at;};
    const expectedWordRemaining=remainingToken(expected,i), typedWordRemaining=remainingToken(typed,j);
    let bestExpectedSkip=0,bestTypedSkip=0,bestCost=Infinity;
    const limit=8;
    if(!nextExpectedMatches&&!nextTypedMatches)for(let di=0;di<=limit&&i+di<expected.length;di++)for(let dj=0;dj<=limit&&j+dj<typed.length;dj++){
      if(di===0&&dj===0)continue;const cost=di+dj;if(cost>bestCost)continue;
      if(equal(expected[i+di]!,typed[j+dj]!)){if(cost<bestCost||di>bestExpectedSkip){bestCost=cost;bestExpectedSkip=di;bestTypedSkip=dj;}}
    }
    if(bestCost<Infinity&&bestExpectedSkip>bestTypedSkip&&expectedWordRemaining>typedWordRemaining){for(let n=0;n<bestExpectedSkip;n++)operations.push({kind:'missing',expectedIndex:i++,typedIndex:j});continue;}
    if(bestCost<Infinity&&bestTypedSkip>bestExpectedSkip&&typedWordRemaining>expectedWordRemaining){for(let n=0;n<bestTypedSkip;n++)operations.push({kind:'extra',expectedIndex:i,typedIndex:j++});continue;}
    // Ambiguous repeated symbols resolve to a missing expected item first for
    // word alignment; character alignment prefers an insertion when it has an
    // exact one-character anchor immediately after the current input.
    if (nextTypedMatches) { operations.push({kind:'extra',expectedIndex:i,typedIndex:j++}); continue; }
    if (nextExpectedMatches && (preferMissing || expectedWordRemaining > typedWordRemaining || /\s/u.test(String(expected[i])))) { operations.push({kind:'missing',expectedIndex:i++,typedIndex:j}); continue; }
    operations.push({kind:'substitution',expectedIndex:i++,typedIndex:j++});
  }
  while (i < expected.length) operations.push({kind:'missing',expectedIndex:i++,typedIndex:j});
  while (j < typed.length) operations.push({kind:'extra',expectedIndex:i,typedIndex:j++});
  return operations;
}

/** Linear-space-band dynamic program used for final result analysis. */
export function alignOptimal<T>(expected:T[], typed:T[], equal:(a:T,b:T)=>boolean, preferMissing=false):AlignmentOperation[] {
  const band=Math.min(128,Math.max(32,Math.abs(expected.length-typed.length))); const width=band*2+1; const rows:Int32Array[]=[];
  const first=new Int32Array(width); first.fill(1_000_000_000); for(let j=0;j<=Math.min(typed.length,band);j++)first[j+band]=j; rows.push(first);
  for(let i=1;i<=expected.length;i++){const row=new Int32Array(width);row.fill(1_000_000_000);for(let j=Math.max(0,i-band);j<=Math.min(typed.length,i+band);j++){if(j===0){row[band-i]=i;continue;}const missing=rows[i-1]![j-i+1+band]!+1;const extra=row[j-i-1+band]!+1;const substitution=rows[i-1]![j-i+band]!+(equal(expected[i-1]!,typed[j-1]!)?0:1);row[j-i+band]=Math.min(missing,extra,substitution);}rows.push(row);}
  const reversed:AlignmentOperation[]=[];let i=expected.length,j=typed.length;
  while(i||j){if(j===0){reversed.push({kind:'missing',expectedIndex:--i,typedIndex:0});continue;}if(i===0){reversed.push({kind:'extra',expectedIndex:0,typedIndex:--j});continue;}const here=rows[i]![j-i+band]!;const diagonal=rows[i-1]![j-i+band]!;if(equal(expected[i-1]!,typed[j-1]!)&&here===diagonal){reversed.push({kind:'same',expectedIndex:--i,typedIndex:--j});continue;}const missingCost=rows[i-1]![j-i+1+band]!+1;const extraCost=rows[i]![j-i-1+band]!+1;const substitutionCost=diagonal+1;if(preferMissing&&here===missingCost){reversed.push({kind:'missing',expectedIndex:--i,typedIndex:j});continue;}if(preferMissing&&here===extraCost){reversed.push({kind:'extra',expectedIndex:i,typedIndex:--j});continue;}if(here===substitutionCost){reversed.push({kind:'substitution',expectedIndex:--i,typedIndex:--j});continue;}if(here===missingCost){reversed.push({kind:'missing',expectedIndex:--i,typedIndex:j});continue;}if(here===extraCost){reversed.push({kind:'extra',expectedIndex:i,typedIndex:--j});continue;}reversed.push({kind:'substitution',expectedIndex:--i,typedIndex:--j});}
  return reversed.reverse();
}

/** Reads only the leading code points needed for alignment, so a very long
 * reference (a continuous 1,000-passage session) is never copied in full on
 * every keystroke. */
function codePointWindow(text: string, limit: number) {
  const result: string[] = [];
  if (limit <= 0) return result;
  for (const char of text) {
    result.push(char);
    if (result.length >= limit) break;
  }
  return result;
}

function alignWindow(expectedText: string, typedText: string, preferMissing = false) {
  const typed = [...typedText];
  // Spaced short answers need enough look-ahead to see the following words
  // after a skipped space, character, or word. Single short unspaced tokens
  // keep the historical one-character look-ahead so a fragment is not
  // stretched across an unrelated distant match.
  const lookAhead = typed.length < 16 && !whitespace.test(typedText) ? 1 : 128;
  const window = codePointWindow(expectedText, typed.length + lookAhead);
  if (!preferMissing && expectedText.startsWith(typedText)) {
    const operations: AlignmentOperation[] = [];
    for (let i = 0; i < typed.length; i++) operations.push({ kind: 'same', expectedIndex: i, typedIndex: i });
    for (let i = typed.length; i < window.length; i++) operations.push({ kind: 'missing', expectedIndex: i, typedIndex: typed.length });
    return { typed, window, operations };
  }
  return { typed, window, operations: alignSequences(window, typed, (a, b) => a === b, preferMissing) };
}

export function alignAttemptFast(expectedText: string, typedText: string) {
  return alignWindow(expectedText, typedText);
}

export function alignedReferenceCursor(expectedText:string,typedText:string){const {operations,typed}=alignAttemptFast(expectedText,typedText);return operations.reduce((cursor,operation)=>operation.kind==='extra'||operation.typedIndex>=typed.length?cursor:Math.max(cursor,operation.expectedIndex+1),0);}

export function alignAttempt(expectedText: string, typedText: string, preferMissing = false) {
  return { expected: [...expectedText], ...alignWindow(expectedText, typedText, preferMissing) };
}

const LIVE_CURSOR_TAIL = 512;
const LIVE_VIEW_MARGIN = 512;
const LIVE_LOOKAHEAD = 512;
const LIVE_ANCHOR_LENGTH = 24;
const LIVE_SEARCH_RADIUS = 2048;

function wordBoundsInText(text: string, cursor: number) {
  const position = Math.max(0, Math.min(cursor, text.length));
  let start = position;
  while (start > 0 && !whitespace.test(text[start - 1] ?? '')) start--;
  let end = position;
  while (end < text.length && !whitespace.test(text[end] ?? '')) end++;
  return { start, end };
}

/** Finds an exact anchor inside a bounded slice of `haystack`, preferring the
 * occurrence closest to `approximate`. */
function findAnchor(haystack: string, needle: string, approximate: number) {
  if (!needle) return -1;
  const searchStart = Math.max(0, Math.floor(approximate) - LIVE_SEARCH_RADIUS);
  const searchEnd = Math.min(haystack.length, Math.ceil(approximate) + LIVE_SEARCH_RADIUS + needle.length);
  if (searchEnd <= searchStart) return -1;
  const region = haystack.slice(searchStart, searchEnd);
  let closest = -1;
  let closestDistance = Infinity;
  let from = 0;
  for (let attempts = 0; attempts < 64; attempts++) {
    const found = region.indexOf(needle, from);
    if (found < 0) break;
    const index = searchStart + found;
    const distance = Math.abs(index - approximate);
    if (distance < closestDistance) { closest = index; closestDistance = distance; }
    from = found + 1;
  }
  return closest;
}

/** Aligns a bounded slice of expected text against the corresponding typed
 * slice, using a short exact anchor to recover the cumulative error offset. */
function alignSlice(expectedText: string, typedText: string, expectedStart: number, expectedEnd: number, typedStart: number, typedEnd: number) {
  const expected = expectedText.slice(expectedStart, expectedEnd).split('');
  const typed = typedText.slice(typedStart, typedEnd).split('');
  return { expected, typed, operations: alignSequences(expected, typed, (a, b) => a === b, false) };
}

/**
 * Bounded live-reference alignment for the typing UI. Only states inside the
 * visible reference window are retained, so rendering stays proportional to
 * what is on screen even for an endurance session spanning 1,000 passages.
 * Untyped look-ahead is never reported as an error: missing operations that
 * were not caused by consumed typed input stay untyped. Indexes are UTF-16
 * offsets, matching the `slice().split('')` rendering used by the screens.
 */
export function alignLiveReference(expectedText: string, typedText: string, viewStart = 0, viewLength = Infinity): LiveReferenceAlignment {
  const states = new Map<number, LiveReferenceCharacterState>();
  const extras = new Map<number, string[]>();
  const expectedLength = expectedText.length;
  const typedLength = typedText.length;
  const normalizedStart = Number.isFinite(viewStart) ? Math.max(0, Math.min(expectedLength, Math.floor(viewStart))) : 0;
  const normalizedLength = Number.isFinite(viewLength) ? Math.max(0, Math.floor(viewLength)) : expectedLength;
  const normalizedEnd = Math.min(expectedLength, normalizedStart + normalizedLength);
  const inView = (index: number) => index >= normalizedStart && index < normalizedEnd;

  // The overwhelmingly common case: no differences so far. Avoid copying the
  // entire expected prefix and typed string on every keystroke.
  if (expectedText.startsWith(typedText)) {
    const cursor = typedLength;
    for (let index = normalizedStart; index < Math.min(normalizedEnd, cursor); index++) states.set(index, 'correct');
    const bounds = wordBoundsInText(expectedText, cursor);
    return {
      cursor,
      wordStart: bounds.start,
      wordEnd: bounds.end,
      states,
      extras,
      stateAt: (expectedIndex) => states.get(expectedIndex) ?? 'untyped',
      extrasAt: (expectedIndex) => extras.get(expectedIndex) ?? [],
    };
  }

  let cursor = 0;
  if (typedLength > LIVE_CURSOR_TAIL * 2) {
    // Long endurance answers: align only the live tail near the cursor.
    const tailStart = Math.max(0, typedLength - LIVE_CURSOR_TAIL);
    let typedAnchorStart = tailStart;
    let expectedAnchorStart = -1;
    const anchorOffsets = [0, 16, 32, 64, 128, 256];
    for (const offset of anchorOffsets) {
      if (tailStart + offset >= typedLength) break;
      const anchor = typedText.slice(tailStart + offset, Math.min(typedLength, tailStart + offset + LIVE_ANCHOR_LENGTH));
      const found = findAnchor(expectedText, anchor, tailStart + offset);
      if (found >= 0) { typedAnchorStart = tailStart + offset; expectedAnchorStart = found; break; }
    }
    if (expectedAnchorStart < 0) {
      typedAnchorStart = tailStart;
      expectedAnchorStart = Math.max(0, Math.min(expectedLength, tailStart));
    }
    const cursorExpectedEnd = Math.min(expectedLength, expectedAnchorStart + (typedLength - typedAnchorStart) + LIVE_LOOKAHEAD);
    const cursorAlignment = alignSlice(expectedText, typedText, expectedAnchorStart, cursorExpectedEnd, typedAnchorStart, typedLength);
    cursor = expectedAnchorStart;
    for (const operation of cursorAlignment.operations) {
      if (operation.kind === 'extra' || operation.typedIndex >= cursorAlignment.typed.length) continue;
      cursor = Math.max(cursor, expectedAnchorStart + operation.expectedIndex + 1);
    }
    cursor = Math.min(cursor, expectedLength);
  } else {
    const expectedEnd = Math.min(expectedLength, typedLength + LIVE_LOOKAHEAD);
    const cursorAlignment = alignSlice(expectedText, typedText, 0, expectedEnd, 0, typedLength);
    for (const operation of cursorAlignment.operations) {
      if (operation.kind === 'extra' || operation.typedIndex >= cursorAlignment.typed.length) continue;
      cursor = Math.max(cursor, operation.expectedIndex + 1);
    }
    cursor = Math.min(cursor, expectedLength);
  }

  // Align a bounded window around the requested view. The anchor keeps the
  // offset stable after an earlier skipped/extra word without walking either
  // full string.
  const expectedLocalStart = Math.max(0, normalizedStart - LIVE_VIEW_MARGIN);
  const expectedLocalEnd = Math.min(expectedLength, normalizedEnd + LIVE_VIEW_MARGIN);
  let typedLocalStart = 0;
  let expectedSliceStart = expectedLocalStart;
  if (expectedSliceStart > 0 && expectedLocalEnd > expectedLocalStart) {
    let found = -1;
    let matchedOffset = 0;
    const offsets = [0, 8, 16, 32, 64, 128, 256];
    for (const offset of offsets) {
      const probeStart = expectedLocalStart + offset;
      if (probeStart >= expectedLocalEnd) break;
      const anchor = expectedText.slice(probeStart, Math.min(expectedLocalEnd, probeStart + LIVE_ANCHOR_LENGTH));
      if (!anchor) continue;
      const approximateTyped = Math.max(0, Math.min(typedLength, probeStart - (cursor - typedLength)));
      const candidate = findAnchor(typedText, anchor, approximateTyped);
      if (candidate >= 0) { found = candidate; matchedOffset = offset; break; }
    }
    if (found >= 0) {
      typedLocalStart = found - matchedOffset;
      if (typedLocalStart < 0) {
        expectedSliceStart += -typedLocalStart;
        typedLocalStart = 0;
      }
    } else if (expectedLocalStart >= typedLength + LIVE_LOOKAHEAD) {
      // The requested view is entirely beyond what has been typed.
      typedLocalStart = typedLength;
      expectedSliceStart = expectedLength;
    } else {
      const shift = cursor - typedLength;
      typedLocalStart = Math.max(0, Math.min(typedLength, expectedLocalStart - shift));
    }
  } else if (expectedLocalStart >= expectedLength) {
    typedLocalStart = typedLength;
    expectedSliceStart = expectedLength;
  }
  typedLocalStart = Math.max(0, Math.min(typedLength, typedLocalStart));
  if (expectedSliceStart >= expectedLength) {
    const bounds = wordBoundsInText(expectedText, cursor);
    return {
      cursor,
      wordStart: bounds.start,
      wordEnd: bounds.end,
      states,
      extras,
      stateAt: (expectedIndex) => states.get(expectedIndex) ?? 'untyped',
      extrasAt: (expectedIndex) => extras.get(expectedIndex) ?? [],
    };
  }
  const expectedSliceEnd = Math.max(expectedSliceStart, Math.min(expectedLength, expectedLocalEnd));
  const typedLocalEnd = Math.max(typedLocalStart, Math.min(typedLength, typedLocalStart + (expectedSliceEnd - expectedSliceStart) + LIVE_LOOKAHEAD));
  const viewAlignment = alignSlice(expectedText, typedText, expectedSliceStart, expectedSliceEnd, typedLocalStart, typedLocalEnd);
  for (const operation of viewAlignment.operations) {
    const typedIndex = typedLocalStart + operation.typedIndex;
    const expectedIndex = expectedSliceStart + operation.expectedIndex;
    if (operation.kind === 'extra') {
      if (typedIndex >= typedLength) continue;
      if (expectedIndex >= normalizedStart && expectedIndex <= normalizedEnd) {
        const list = extras.get(expectedIndex) ?? [];
        list.push(typedText[typedIndex] ?? '');
        extras.set(expectedIndex, list);
      }
      continue;
    }
    if (typedIndex >= typedLength) continue;
    if (!inView(expectedIndex)) continue;
    if (operation.kind === 'same') states.set(expectedIndex, 'correct');
    else if (operation.kind === 'substitution') states.set(expectedIndex, 'wrong');
    else states.set(expectedIndex, 'missing');
  }
  const bounds = wordBoundsInText(expectedText, cursor);
  return {
    cursor,
    wordStart: bounds.start,
    wordEnd: bounds.end,
    states,
    extras,
    stateAt: (expectedIndex) => states.get(expectedIndex) ?? 'untyped',
    extrasAt: (expectedIndex) => extras.get(expectedIndex) ?? [],
  };
}
