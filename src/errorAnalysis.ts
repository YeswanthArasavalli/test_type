import { alignAttempt, alignOptimal, alignSequences } from './alignment';
export type CharacterDifference = { expected: string; typed: string; type: 'substitution' | 'missing' | 'extra' | 'transposition' | 'capitalization' | 'space' | 'punctuation' | 'number'; expectedIndex: number; typedIndex: number };
export type WordDifference = { expected: string; typed: string; type: 'substitution' | 'missing' | 'extra' | 'capitalization' | 'spacing' | 'transposition' | 'incomplete'; expectedIndex: number; typedIndex: number; unattemptedSuffix?: string };
export type MistakeAnalysis = { characters: CharacterDifference[]; words: WordDifference[]; incompleteWords?: WordDifference[]; categories: Record<string, number>; attemptedCharacters: number; unattemptedCharacters: number; omittedWords: number; extraWords: number; wordWeaknesses: Array<{ word: string; errors: number; opportunities: number; entered: string[] }> };
function baseType(a: string, b: string): CharacterDifference['type'] {
  if (/\s/u.test(a) || /\s/u.test(b)) return 'space';
  if (a.toLocaleLowerCase() === b.toLocaleLowerCase()) return 'capitalization';
  if (/\d/u.test(a) || /\d/u.test(b)) return 'number';
  if (/\p{P}/u.test(a) || /\p{P}/u.test(b)) return 'punctuation';
  return 'substitution';
}
function expectedCodePointOffset(text:string, unitIndex:number) { return [...text.slice(0,unitIndex)].length; }
function makeCodePointOffsets(text:string) {
  const offsets = new Uint32Array(text.length + 1);
  let unit = 0; let point = 0;
  while (unit < text.length) {
    offsets[unit] = point;
    const width = (text.codePointAt(unit) ?? 0) > 0xffff ? 2 : 1;
    if (width === 2) offsets[unit + 1] = point;
    unit += width; point++;
  }
  offsets[text.length] = point;
  return offsets;
}
type TokenSpan = { tokenIndex: number; text: string; unitStart: number; unitEnd: number; start: number; end: number };
type SpacingWordGroup = { expectedIndex: number; expectedEndIndex: number; typedIndex: number; typedEndIndex: number; expected: string; typed: string; charKey: string };
export function analyzeMistakes(expectedText: string, typedText: string) {
  const { expected, typed, operations } = alignAttempt(expectedText, typedText);
  const ops = operations.map(({kind, expectedIndex:ai, typedIndex:bi}) => ({kind, ai, bi}));
  const characters: CharacterDifference[] = [];
  for (let n = 0; n < ops.length; n++) {
    const op = ops[n]!;
    if (op.kind === 'same') continue;
    const next = ops[n + 1];
    if (op.kind === 'substitution' && next?.kind === 'substitution' && expected[op.ai] === typed[next.bi] && expected[next.ai] === typed[op.bi]) {
      characters.push({ expected: expected[op.ai]!, typed: typed[op.bi]!, type: 'transposition', expectedIndex: op.ai, typedIndex: op.bi });
      characters.push({ expected: expected[next.ai]!, typed: typed[next.bi]!, type: 'transposition', expectedIndex: next.ai, typedIndex: next.bi }); n++; continue;
    }
    if (op.kind === 'missing' && (op.bi < typed.length || typed.length >= expected.length)) characters.push({ expected: expected[op.ai]!, typed: '', type: 'missing', expectedIndex: op.ai, typedIndex: op.bi });
    else if (op.kind === 'missing') continue;
    else if (op.kind === 'extra') characters.push({ expected: '', typed: typed[op.bi]!, type: 'extra', expectedIndex: op.ai, typedIndex: op.bi });
    else characters.push({ expected: expected[op.ai]!, typed: typed[op.bi]!, type: baseType(expected[op.ai]!, typed[op.bi]!), expectedIndex: op.ai, typedIndex: op.bi });
  }
  // Punctuation remains in character alignment, but punctuation-only tokens
  // (for example a stray comma) are not standalone word omissions/extras.
  const tokenPattern = /(?=[^\s]*[\p{L}\p{N}])[^\s]+/gu;
  const expectedTokens = [...expectedText.matchAll(tokenPattern)];
  const typedTokens = [...typedText.matchAll(tokenPattern)];
  if (expectedText.startsWith(typedText)) {
    const categories = Object.fromEntries([...new Set(characters.map((x) => x.type))].map((type) => [type, characters.filter((x) => x.type === type).length]));
    const partial = typedText && !/\s$/u.test(typedText) ? expectedTokens.find((match) => (match.index ?? 0) < typedText.length && (match.index ?? 0) + match[0].length > typedText.length) : undefined;
    const partialStart = partial?.index ?? typedText.length;
    const partialEnd=partialStart+(partial?.[0].length??0), typedEnd=expectedCodePointOffset(expectedText,typedText.length), partialTokenEnd=expectedCodePointOffset(expectedText,partialEnd);
    const incompleteWords: WordDifference[] = partial ? [{ expected:partial[0], typed:typedText.slice(partialStart), type:'incomplete', expectedIndex:expectedCodePointOffset(expectedText,partialStart), typedIndex:expectedCodePointOffset(typedText,partialStart), unattemptedSuffix:[...expectedText].slice(typedEnd,partialTokenEnd).join('') }] : [];
    return { characters, words:[], incompleteWords, categories, attemptedCharacters:typed.length, unattemptedCharacters:Math.max(0,expected.length-typed.length), omittedWords:0, extraWords:0, wordWeaknesses:[] };
  }
  const expectedCodePointOffsets = makeCodePointOffsets(expectedText);
  const typedCodePointOffsets = makeCodePointOffsets(typedText);
  const expectedTokenSpans: TokenSpan[] = expectedTokens.map((match, tokenIndex) => {
    const unitStart = match.index ?? 0; const unitEnd = unitStart + match[0].length;
    return { tokenIndex, text: match[0], unitStart, unitEnd, start: expectedCodePointOffsets[unitStart]!, end: expectedCodePointOffsets[unitEnd]! };
  });
  const typedTokenSpans: TokenSpan[] = typedTokens.map((match, tokenIndex) => {
    const unitStart = match.index ?? 0; const unitEnd = unitStart + match[0].length;
    return { tokenIndex, text: match[0], unitStart, unitEnd, start: typedCodePointOffsets[unitStart]!, end: typedCodePointOffsets[unitEnd]! };
  });
  const originalCharacters = [...characters];
  const charKey = (x: CharacterDifference) => `${x.type}:${x.expectedIndex}:${x.typedIndex}`;
  const expectedChars = [...expectedText]; const typedChars = [...typedText];
  const isWhitespace = (ch: string | undefined) => Boolean(ch && /\s/u.test(ch));
  const spacingGroups: SpacingWordGroup[] = [];
  const usedExpectedTokens = new Set<number>(); const usedTypedTokens = new Set<number>();
  for (const difference of originalCharacters) {
    if (difference.type === 'missing' && difference.typed === '' && isWhitespace(difference.expected)) {
      const expectedSpaceIndex = difference.expectedIndex;
      let previous: TokenSpan | undefined; let next: TokenSpan | undefined;
      for (const span of expectedTokenSpans) { if (span.end <= expectedSpaceIndex) previous = span; else if (!next && span.start > expectedSpaceIndex) next = span; }
      if (!previous || !next || next.tokenIndex !== previous.tokenIndex + 1) continue;
      if (expectedChars.slice(previous.end, expectedSpaceIndex).some((ch) => !isWhitespace(ch))) continue;
      if (expectedChars.slice(expectedSpaceIndex + 1, next.start).some((ch) => !isWhitespace(ch))) continue;
      const typedSpaceIndex = difference.typedIndex;
      const typedSpan = typedTokenSpans.find((span) => span.start < typedSpaceIndex && typedSpaceIndex < span.end);
      if (!typedSpan || usedTypedTokens.has(typedSpan.tokenIndex)) continue;
      let expectedEndIndex = next.tokenIndex; let joined = previous.text + next.text;
      while (joined.length < typedSpan.text.length && expectedEndIndex + 1 < expectedTokenSpans.length) { expectedEndIndex++; joined += expectedTokenSpans[expectedEndIndex]!.text; }
      if (joined !== typedSpan.text) continue;
      let contiguous = true;
      for (let index = previous.tokenIndex; index < expectedEndIndex; index++) {
        const left = expectedTokenSpans[index]!; const right = expectedTokenSpans[index + 1];
        if (!right || usedExpectedTokens.has(left.tokenIndex) || expectedChars.slice(left.end, right.start).some((ch) => !isWhitespace(ch))) { contiguous = false; break; }
      }
      if (!contiguous || usedExpectedTokens.has(expectedEndIndex)) continue;
      const lastExpected = expectedTokenSpans[expectedEndIndex]!;
      for (let index = previous.tokenIndex; index <= expectedEndIndex; index++) usedExpectedTokens.add(index);
      usedTypedTokens.add(typedSpan.tokenIndex);
      spacingGroups.push({
        expectedIndex: previous.tokenIndex, expectedEndIndex, typedIndex: typedSpan.tokenIndex, typedEndIndex: typedSpan.tokenIndex,
        expected: expectedText.slice(previous.unitStart, lastExpected.unitEnd), typed: typedSpan.text, charKey: charKey(difference),
      });
    } else if (difference.type === 'extra' && difference.expected === '' && isWhitespace(difference.typed)) {
      const typedSpaceIndex = difference.typedIndex;
      let typedPrevious: TokenSpan | undefined; let typedNext: TokenSpan | undefined;
      for (const span of typedTokenSpans) { if (span.end <= typedSpaceIndex) typedPrevious = span; else if (!typedNext && span.start > typedSpaceIndex) typedNext = span; }
      if (!typedPrevious || !typedNext || typedNext.tokenIndex !== typedPrevious.tokenIndex + 1) continue;
      if (typedChars.slice(typedPrevious.end, typedSpaceIndex).some((ch) => !isWhitespace(ch))) continue;
      if (typedChars.slice(typedSpaceIndex + 1, typedNext.start).some((ch) => !isWhitespace(ch))) continue;
      const expectedPosition = difference.expectedIndex;
      const expectedSpan = expectedTokenSpans.find((span) => span.start <= expectedPosition && expectedPosition <= span.end && !usedExpectedTokens.has(span.tokenIndex));
      if (!expectedSpan || usedTypedTokens.has(typedPrevious.tokenIndex) || usedTypedTokens.has(typedNext.tokenIndex)) continue;
      let typedEndIndex = typedNext.tokenIndex; let split = typedPrevious.text + typedNext.text;
      while (split.length < expectedSpan.text.length && typedEndIndex + 1 < typedTokenSpans.length) { typedEndIndex++; split += typedTokenSpans[typedEndIndex]!.text; }
      if (split !== expectedSpan.text) continue;
      let contiguous = true;
      for (let index = typedPrevious.tokenIndex; index < typedEndIndex; index++) {
        const left = typedTokenSpans[index]!; const right = typedTokenSpans[index + 1];
        if (!right || usedTypedTokens.has(left.tokenIndex) || typedChars.slice(left.end, right.start).some((ch) => !isWhitespace(ch))) { contiguous = false; break; }
      }
      if (!contiguous || usedTypedTokens.has(typedEndIndex)) continue;
      const lastTyped = typedTokenSpans[typedEndIndex]!;
      for (let index = typedPrevious.tokenIndex; index <= typedEndIndex; index++) usedTypedTokens.add(index);
      usedExpectedTokens.add(expectedSpan.tokenIndex);
      spacingGroups.push({
        expectedIndex: expectedSpan.tokenIndex, expectedEndIndex: expectedSpan.tokenIndex, typedIndex: typedPrevious.tokenIndex, typedEndIndex,
        expected: expectedSpan.text, typed: typedText.slice(typedPrevious.unitStart, lastTyped.unitEnd), charKey: charKey(difference),
      });
    }
  }
  spacingGroups.sort((a, b) => a.expectedIndex - b.expectedIndex || a.typedIndex - b.typedIndex);
  const spacingWord = (group: SpacingWordGroup): WordDifference => ({ expected: group.expected, typed: group.typed, type: 'spacing', expectedIndex: group.expectedIndex, typedIndex: group.typedIndex });
  const spacingExpectedTokenIndexes = new Set<number>(); const spacingTypedTokenIndexes = new Set<number>(); const spacingCharKeys = new Set<string>();
  for (const group of spacingGroups) {
    spacingCharKeys.add(group.charKey);
    for (let index = group.expectedIndex; index <= group.expectedEndIndex; index++) spacingExpectedTokenIndexes.add(index);
    for (let index = group.typedIndex; index <= group.typedEndIndex; index++) spacingTypedTokenIndexes.add(index);
  }
  if(characters.length===1&&/\s/u.test(characters[0]!.expected||characters[0]!.typed)){
    const categories={[characters[0]!.type]:1};
    return {characters,words:spacingGroups.map(spacingWord),incompleteWords:[],categories,attemptedCharacters:typed.length,unattemptedCharacters:Math.max(0,expected.length-typed.length),omittedWords:0,extraWords:0,wordWeaknesses:[]};
  }
  const lastAttempted = ops.reduce((latest, op) => op.bi < typed.length ? Math.max(latest, op.ai + 1) : latest, 0);
  const typedWords = typedTokens.map((match) => match[0]);
  // Include enough expected text to realign short omitted/extra words, but
  // keep the word window tied to the furthest aligned attempted character.
  const expectedWords = expectedTokens.filter((match) => (match.index ?? 0) < lastAttempted + 32).map((match) => match[0]);
  const wops = alignOptimal(expectedWords, typedWords, (a, b) => a === b, true).map(({kind, expectedIndex:ai, typedIndex:bi}) => ({kind, ai, bi}));
  const words: WordDifference[] = [];
  const incompleteWords: WordDifference[] = [];
  const wordCounts = new Map<string,{word:string;errors:number;opportunities:number;entered:Set<string>}>();
  for (let n = 0; n < wops.length; n++) {
    const op = wops[n]!; if (op.kind === 'same') continue;
    if (spacingExpectedTokenIndexes.has(op.ai) || spacingTypedTokenIndexes.has(op.bi)) continue;
    const next = wops[n + 1];
    const expectedWord=expectedWords[op.ai]??'',typedWord=typedWords[op.bi]??'';
    const token=expectedTokens[op.ai];const typedToken=typedTokens[op.bi];
    const expectedStart=expectedCodePointOffset(expectedText,token?.index??0), typedStart=expectedCodePointOffset(typedText,typedToken?.index??0);
    const expectedEnd=expectedStart+[...(token?.[0]??'')].length;
    const unattemptedSuffix=[...expectedText].slice(Math.max(expectedStart,Math.min(lastAttempted,expectedEnd)),expectedEnd).join('');
    const partialFinalWord=op.kind==='substitution'&&op.bi===typedWords.length-1&&Boolean(typedWord)&&!/\s$/u.test(typedText)&&unattemptedSuffix.length>0;
    if(partialFinalWord){incompleteWords.push({expected:expectedWord,typed:typedWord,type:'incomplete',expectedIndex:expectedStart,typedIndex:typedStart,unattemptedSuffix});continue;}
    const punctuationOnly=op.kind==='substitution'&&expectedWord!==typedWord&&expectedWord.replace(/[^\p{L}\p{N}]/gu,'')===typedWord.replace(/[^\p{L}\p{N}]/gu,'');
    if(punctuationOnly){const key=expectedWord.toLocaleLowerCase();const row=wordCounts.get(key)??{word:expectedWord,errors:0,opportunities:0,entered:new Set<string>()};row.opportunities++;row.entered.add(typedWord);wordCounts.set(key,row);continue;}
    if (op.kind !== 'extra' && op.bi < typedWords.length) { const want=expectedWords[op.ai]!; const key=want.toLocaleLowerCase(); const row=wordCounts.get(key) ?? {word:want,errors:0,opportunities:0,entered:new Set<string>()};row.errors++;row.opportunities++;if(typedWords[op.bi])row.entered.add(typedWords[op.bi]!);wordCounts.set(key,row); }
    if (op.kind === 'substitution' && next?.kind === 'substitution' && expectedWords[op.ai] === typedWords[next.bi] && expectedWords[next.ai] === typedWords[op.bi]) { words.push({ expected: expectedWords[op.ai]!, typed: typedWords[op.bi]!, type: 'transposition', expectedIndex: op.ai, typedIndex: op.bi }, { expected: expectedWords[next.ai]!, typed: typedWords[next.bi]!, type: 'transposition', expectedIndex: next.ai, typedIndex: next.bi }); n++; continue; }
    if (op.kind === 'missing' && op.bi < typedWords.length && (expectedTokens[op.ai]?.index ?? Infinity) < lastAttempted || op.kind === 'missing' && typed.length >= expected.length) words.push({ expected: expectedWords[op.ai]!, typed: '', type: 'missing', expectedIndex: op.ai, typedIndex: op.bi });
    else if (op.kind === 'missing') continue;
    else if (op.kind === 'extra') words.push({ expected: '', typed: typedWords[op.bi]!, type: 'extra', expectedIndex: op.ai, typedIndex: op.bi });
    else { const a = expectedWords[op.ai]!, b = typedWords[op.bi]!; words.push({ expected: a, typed: b, type: a.toLocaleLowerCase() === b.toLocaleLowerCase() ? 'capitalization' : 'substitution', expectedIndex: op.ai, typedIndex: op.bi }); }
  }
  for (const group of spacingGroups) words.push(spacingWord(group));
  if (spacingGroups.length) words.sort((a, b) => a.expectedIndex - b.expectedIndex || a.typedIndex - b.typedIndex);
  // Word anchors disambiguate omissions and substitutions. Rebuild differences
  // from anchored token pairs so one shifted word does not cascade into later
  // character or whitespace errors. A lone spacing error returns above.
  const structuralWordEdits=words.filter((x)=>x.type==='extra'||x.type==='missing');
  const structuralExpectedTokenIndexes=new Set(structuralWordEdits.filter((x)=>x.type==='missing').map((x)=>x.expectedIndex));
  const structuralTypedTokenIndexes=new Set(structuralWordEdits.filter((x)=>x.type==='extra').map((x)=>x.typedIndex));
  const repaired:CharacterDifference[]=[];
  const leftAnchor:boolean[]=[];let seenLeft=false;for(const op of wops){leftAnchor.push(seenLeft);if(op.kind==='same')seenLeft=true;}
  const rightAnchor:boolean[]=Array(wops.length).fill(false);let seenRight=false;for(let i=wops.length-1;i>=0;i--){rightAnchor[i]=seenRight;if(wops[i]!.kind==='same')seenRight=true;}
  for(let wordOpIndex=0;wordOpIndex<wops.length;wordOpIndex++){const op=wops[wordOpIndex]!;
    if(spacingExpectedTokenIndexes.has(op.ai)||spacingTypedTokenIndexes.has(op.bi))continue;
    if(structuralExpectedTokenIndexes.has(op.ai)||structuralTypedTokenIndexes.has(op.bi))continue;
    const expectedToken=expectedTokens[op.ai],typedToken=typedTokens[op.bi];
    const wanted=expectedToken?.[0]??'',entered=op.kind==='missing'?'':typedWords[op.bi]??'';
    const expectedStart=expectedToken?.index===undefined?0:expectedCodePointOffsets[expectedToken.index]!;
    const typedStart=typedToken?.index===undefined?typed.length:typedCodePointOffsets[typedToken.index]!;
    const inExpected=(x:CharacterDifference)=>Boolean(wanted)&&x.expectedIndex>=expectedStart&&x.expectedIndex<expectedStart+[...wanted].length;
    const inTyped=(x:CharacterDifference)=>Boolean(entered)&&x.typedIndex>=typedStart&&x.typedIndex<typedStart+[...entered].length;
    const hasLeftAnchor=leftAnchor[wordOpIndex]||false;
    const hasRightAnchor=rightAnchor[wordOpIndex]||false;
    if(op.kind!=='same'&&(!hasLeftAnchor||!hasRightAnchor)){
      const tailWord=typedWords[op.bi]??'',expectedWord=expectedWords[op.ai]??'';
      const isPartialFinalWord=hasLeftAnchor&&op.bi===typedWords.length-1&&Boolean(typedToken)&&Boolean(expectedToken)&&Boolean(tailWord)&&typedText.endsWith(tailWord)&&tailWord.length<expectedWord.length&&expectedWord.startsWith(tailWord);
      if(!isPartialFinalWord)repaired.push(...originalCharacters.filter((x)=>inExpected(x)||inTyped(x)));
      continue;
    }
    if(op.kind==='missing'&&(op.bi>=typedWords.length||expectedToken&&(!/\s$/u.test(typedText)&&(expectedToken.index??0)<typed.length&&(expectedToken.index??0)+expectedToken[0].length>typed.length)))continue;
    for(let i=repaired.length-1;i>=0;i--)if(!/\s/u.test(repaired[i]!.expected||repaired[i]!.typed)&& (inExpected(repaired[i]!)||inTyped(repaired[i]!)))repaired.splice(i,1);
    if(op.kind==='same')continue;
    if(op.kind==='missing'){
      [...wanted].forEach((char,index)=>repaired.push({expected:char,typed:'',type:'missing',expectedIndex:expectedStart+index,typedIndex:typedStart}));
      continue;
    }
    if(op.kind==='extra'){
      [...entered].forEach((char,index)=>repaired.push({expected:'',typed:char,type:'extra',expectedIndex:expectedStart,typedIndex:typedStart+index}));
      continue;
    }
    const local=alignSequences([...wanted],[...entered],(a,b)=>a===b);
    for(let n=0;n<local.length;n++){const x=local[n]!,next=local[n+1];if(x.kind==='same')continue;
      if(x.kind==='substitution'&&next?.kind==='substitution'&&wanted[x.expectedIndex]===entered[next.typedIndex]&&wanted[next.expectedIndex]===entered[x.typedIndex]){repaired.push({expected:wanted[x.expectedIndex]!,typed:entered[x.typedIndex]!,type:'transposition',expectedIndex:expectedStart+x.expectedIndex,typedIndex:typedStart+x.typedIndex},{expected:wanted[next.expectedIndex]!,typed:entered[next.typedIndex]!,type:'transposition',expectedIndex:expectedStart+next.expectedIndex,typedIndex:typedStart+next.typedIndex});n++;continue;}
      if(x.kind==='missing')repaired.push({expected:wanted[x.expectedIndex]!,typed:'',type:'missing',expectedIndex:expectedStart+x.expectedIndex,typedIndex:typedStart+x.typedIndex});
      else if(x.kind==='extra')repaired.push({expected:'',typed:entered[x.typedIndex]!,type:'extra',expectedIndex:expectedStart+x.expectedIndex,typedIndex:typedStart+x.typedIndex});
      else repaired.push({expected:wanted[x.expectedIndex]!,typed:entered[x.typedIndex]!,type:baseType(wanted[x.expectedIndex]!,entered[x.typedIndex]!),expectedIndex:expectedStart+x.expectedIndex,typedIndex:typedStart+x.typedIndex});
    }
  }
  if(!structuralWordEdits.length){
    for(const item of originalCharacters.filter((x)=>x.type==='space'||x.type==='punctuation'||x.type==='number'||x.type==='missing'&&/\s/u.test(x.expected)||x.type==='extra'&&/\s/u.test(x.typed)))if(!repaired.some((x)=>x.type===item.type&&x.expectedIndex===item.expectedIndex&&x.typedIndex===item.typedIndex))repaired.push(item);
  }
  for(const item of originalCharacters){
    if(!spacingCharKeys.has(charKey(item)))continue;
    if(!repaired.some((x)=>x.type===item.type&&x.expectedIndex===item.expectedIndex&&x.typedIndex===item.typedIndex))repaired.push(item);
  }
  repaired.sort((a,b)=>a.typedIndex-b.typedIndex||a.expectedIndex-b.expectedIndex);
  for(let index=repaired.length-1;index>=0;index--){const item=repaired[index]!;const spuriousExtra=item.type==='extra'&&wops.some((op)=>op.kind==='same'&&typedTokens[op.bi]&&item.typedIndex>=expectedCodePointOffset(typedText,typedTokens[op.bi]!.index??0)&&item.typedIndex<expectedCodePointOffset(typedText,(typedTokens[op.bi]!.index??0)+typedTokens[op.bi]![0].length));if(spuriousExtra)repaired.splice(index,1);}
  const standalonePunctuation = (text:string) => [...text.matchAll(/(?<!\S)[^\s\p{L}\p{N}]+(?=\s|$)/gu)].map((match)=>({text:match[0],index:match.index??0}));
  const expectedPunctuation=standalonePunctuation(expectedText).filter((item)=>expectedCodePointOffset(expectedText,item.index)<lastAttempted), typedPunctuation=standalonePunctuation(typedText);
  for(const token of typedPunctuation){if(expectedPunctuation.some((item)=>item.text===token.text&&Math.abs(item.index-token.index)<3))continue;[...token.text].forEach((char,index)=>{const typedIndex=expectedCodePointOffset(typedText,token.index)+index;for(let i=repaired.length-1;i>=0;i--)if(repaired[i]!.typedIndex===typedIndex)repaired.splice(i,1);repaired.push({expected:'',typed:char,type:'punctuation',expectedIndex:expectedCodePointOffset(expectedText,Math.min(token.index,expectedText.length)),typedIndex});});}
  for(const token of expectedPunctuation){if(typedPunctuation.some((item)=>item.text===token.text&&Math.abs(item.index-token.index)<3))continue;[...token.text].forEach((char,index)=>{const expectedIndex=expectedCodePointOffset(expectedText,token.index)+index;if(!repaired.some((item)=>item.expectedIndex===expectedIndex))repaired.push({expected:char,typed:'',type:'punctuation',expectedIndex,typedIndex:expectedCodePointOffset(typedText,Math.min(token.index,typedText.length))});});}
  repaired.sort((a,b)=>a.typedIndex-b.typedIndex||a.expectedIndex-b.expectedIndex);
  characters.splice(0,characters.length,...repaired);
  const categories = Object.fromEntries([...new Set(characters.map((x) => x.type))].map((type) => [type, characters.filter((x) => x.type === type).length]));
  for(const op of wops)if(op.kind==='same'){const want=expectedWords[op.ai]!;const key=want.toLocaleLowerCase();const row=wordCounts.get(key) ?? {word:want,errors:0,opportunities:0,entered:new Set<string>()};row.opportunities++;row.entered.add(typedWords[op.bi]!);wordCounts.set(key,row);}
  return { characters, words, incompleteWords, categories, attemptedCharacters: typed.length, unattemptedCharacters: Math.max(0, expected.length - lastAttempted), omittedWords: words.filter((x) => x.type === 'missing').length, extraWords: words.filter((x) => x.type === 'extra').length, wordWeaknesses:[...wordCounts.values()].map((x)=>({word:x.word,errors:x.errors,opportunities:x.opportunities,entered:[...x.entered]})).filter((x)=>x.errors>0) };
}
