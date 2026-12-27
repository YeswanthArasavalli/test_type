export type AlignmentKind = 'same' | 'substitution' | 'missing' | 'extra';
export type AlignmentOperation = { kind: AlignmentKind; expectedIndex: number; typedIndex: number };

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
  const lookAhead = typed.length < 16 ? 1 : 128;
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
