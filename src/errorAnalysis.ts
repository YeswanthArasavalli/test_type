export type CharacterDifference = { expected: string; typed: string; type: 'substitution' | 'missing' | 'extra' | 'transposition' | 'capitalization' | 'space' | 'punctuation' | 'number'; expectedIndex: number; typedIndex: number };
export type WordDifference = { expected: string; typed: string; type: 'substitution' | 'missing' | 'extra' | 'capitalization' | 'spacing' | 'transposition'; expectedIndex: number; typedIndex: number };
export type MistakeAnalysis = { characters: CharacterDifference[]; words: WordDifference[]; categories: Record<string, number>; attemptedCharacters: number; unattemptedCharacters: number; omittedWords: number; extraWords: number; wordWeaknesses: Array<{ word: string; errors: number; opportunities: number; entered: string[] }> };
function baseType(a: string, b: string): CharacterDifference['type'] {
  if (/\s/u.test(a) || /\s/u.test(b)) return 'space';
  if (a.toLocaleLowerCase() === b.toLocaleLowerCase()) return 'capitalization';
  if (/\d/u.test(a) || /\d/u.test(b)) return 'number';
  if (/\p{P}/u.test(a) || /\p{P}/u.test(b)) return 'punctuation';
  return 'substitution';
}
function align<T>(a: T[], b: T[], equal: (x: T, y: T) => boolean, preferDeletion = false) {
  const band = Math.min(128, Math.max(32, Math.abs(a.length - b.length)));
  const width = band * 2 + 1; const rows: Int32Array[] = [];
  const first = new Int32Array(width); first.fill(1_000_000_000); for (let j = 0; j <= Math.min(b.length, band); j++) first[j + band] = j; rows.push(first);
  for (let i = 1; i <= a.length; i++) {
    const row = new Int32Array(width); row.fill(1_000_000_000);
    for (let j = Math.max(0, i - band); j <= Math.min(b.length, i + band); j++) {
      if (j === 0) { row[band - i] = i; continue; }
      const deletion = rows[i - 1]![j - (i - 1) + band]! + 1;
      const insertion = row[j - 1 - i + band]! + 1;
      const substitution = rows[i - 1]![j - (i - 1) + band - 1]! + (equal(a[i - 1]!, b[j - 1]!) ? 0 : 1);
      row[j - i + band] = Math.min(deletion, insertion, substitution);
    }
    rows.push(row);
  }
  const ops: Array<{ kind: 'same' | 'substitution' | 'missing' | 'extra'; ai: number; bi: number }> = [];
  let i = a.length, j = b.length;
  while (i || j) {
    const here = rows[i]![j - i + band]!;
    if (j === 0 && i > 0) { ops.push({ kind: 'missing', ai: --i, bi: 0 }); continue; }
    if (i === 0 && j > 0) { ops.push({ kind: 'extra', ai: 0, bi: --j }); continue; }
    if (i && j && equal(a[i - 1]!, b[j - 1]!) && here === rows[i - 1]![j - 1 - (i - 1) + band]) { ops.push({ kind: 'same', ai: --i, bi: --j }); continue; }
    if (preferDeletion && i && here === rows[i - 1]![j - (i - 1) + band]! + 1) { ops.push({ kind: 'missing', ai: --i, bi: j }); continue; }
    if (preferDeletion && j && here === rows[i]![j - 1 - i + band]! + 1) { ops.push({ kind: 'extra', ai: i, bi: --j }); continue; }
    if (i && j && here === rows[i - 1]![j - 1 - (i - 1) + band]! + 1) { ops.push({ kind: 'substitution', ai: --i, bi: --j }); continue; }
    if (i && here === rows[i - 1]![j - (i - 1) + band]! + 1) { ops.push({ kind: 'missing', ai: --i, bi: j }); continue; }
    if (j && here === rows[i]![j - 1 - i + band]! + 1) { ops.push({ kind: 'extra', ai: i, bi: --j }); continue; }
    if (i) { ops.push({ kind: 'missing', ai: --i, bi: j }); continue; }
    ops.push({ kind: 'extra', ai: i, bi: --j });
  }
  return ops.reverse();
}
export function analyzeMistakes(expectedText: string, typedText: string) {
  const expected = [...expectedText], typed = [...typedText];
  const lookAhead = typed.length < 16 ? 1 : 128;
  const attemptedWindow = expected.slice(0, Math.min(expected.length, typed.length + lookAhead));
  const ops = align(attemptedWindow, typed, (a, b) => a === b);
  const characters: CharacterDifference[] = [];
  for (let n = 0; n < ops.length; n++) {
    const op = ops[n]!;
    if (op.kind === 'same') continue;
    const next = ops[n + 1];
    if (op.kind === 'substitution' && next?.kind === 'substitution' && expected[op.ai] === typed[next.bi] && expected[next.ai] === typed[op.bi]) {
      characters.push({ expected: expected[op.ai]!, typed: typed[op.bi]!, type: 'transposition', expectedIndex: op.ai, typedIndex: op.bi });
      characters.push({ expected: expected[next.ai]!, typed: typed[next.bi]!, type: 'transposition', expectedIndex: next.ai, typedIndex: next.bi }); n++; continue;
    }
    if (op.kind === 'missing' && op.bi < typed.length) characters.push({ expected: expected[op.ai]!, typed: '', type: 'missing', expectedIndex: op.ai, typedIndex: op.bi });
    else if (op.kind === 'missing') continue;
    else if (op.kind === 'extra') characters.push({ expected: '', typed: typed[op.bi]!, type: 'extra', expectedIndex: op.ai, typedIndex: op.bi });
    else characters.push({ expected: expected[op.ai]!, typed: typed[op.bi]!, type: baseType(expected[op.ai]!, typed[op.bi]!), expectedIndex: op.ai, typedIndex: op.bi });
  }
  const tokenPattern = /\S+/gu;
  const expectedTokens = [...expectedText.matchAll(tokenPattern)];
  const lastAttempted = ops.reduce((latest, op) => op.bi < typed.length ? Math.max(latest, op.ai + 1) : latest, 0);
  const expectedWords = expectedTokens.filter((match) => (match.index ?? 0) < lastAttempted).map((match) => match[0]);
  const typedWords = typedText.match(/\S+/gu) ?? [];
  const wops = align(expectedWords, typedWords, (a, b) => a === b, true);
  const words: WordDifference[] = [];
  const wordCounts = new Map<string,{word:string;errors:number;opportunities:number;entered:Set<string>}>();
  for (let n = 0; n < wops.length; n++) {
    const op = wops[n]!; if (op.kind === 'same') continue; const next = wops[n + 1];
    if (op.kind !== 'extra' && op.bi < typedWords.length) { const want=expectedWords[op.ai]!; const key=want.toLocaleLowerCase(); const row=wordCounts.get(key) ?? {word:want,errors:0,opportunities:0,entered:new Set<string>()};row.errors++;row.opportunities++;if(typedWords[op.bi])row.entered.add(typedWords[op.bi]!);wordCounts.set(key,row); }
    if (op.kind === 'substitution' && next?.kind === 'substitution' && expectedWords[op.ai] === typedWords[next.bi] && expectedWords[next.ai] === typedWords[op.bi]) { words.push({ expected: expectedWords[op.ai]!, typed: typedWords[op.bi]!, type: 'transposition', expectedIndex: op.ai, typedIndex: op.bi }, { expected: expectedWords[next.ai]!, typed: typedWords[next.bi]!, type: 'transposition', expectedIndex: next.ai, typedIndex: next.bi }); n++; continue; }
    if (op.kind === 'missing' && op.bi < typedWords.length) words.push({ expected: expectedWords[op.ai]!, typed: '', type: 'missing', expectedIndex: op.ai, typedIndex: op.bi });
    else if (op.kind === 'missing') continue;
    else if (op.kind === 'extra') words.push({ expected: '', typed: typedWords[op.bi]!, type: 'extra', expectedIndex: op.ai, typedIndex: op.bi });
    else { const a = expectedWords[op.ai]!, b = typedWords[op.bi]!; words.push({ expected: a, typed: b, type: a.toLocaleLowerCase() === b.toLocaleLowerCase() ? 'capitalization' : 'substitution', expectedIndex: op.ai, typedIndex: op.bi }); }
  }
  const categories = Object.fromEntries([...new Set(characters.map((x) => x.type))].map((type) => [type, characters.filter((x) => x.type === type).length]));
  for(const op of wops)if(op.kind==='same'){const want=expectedWords[op.ai]!;const key=want.toLocaleLowerCase();const row=wordCounts.get(key) ?? {word:want,errors:0,opportunities:0,entered:new Set<string>()};row.opportunities++;row.entered.add(typedWords[op.bi]!);wordCounts.set(key,row);}
  return { characters, words, categories, attemptedCharacters: typed.length, unattemptedCharacters: Math.max(0, expected.length - lastAttempted), omittedWords: words.filter((x) => x.type === 'missing').length, extraWords: words.filter((x) => x.type === 'extra').length, wordWeaknesses:[...wordCounts.values()].map((x)=>({word:x.word,errors:x.errors,opportunities:x.opportunities,entered:[...x.entered]})).filter((x)=>x.errors>0) };
}
