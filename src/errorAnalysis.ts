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
  if (expectedText.startsWith(typedText)) {
    const categories = Object.fromEntries([...new Set(characters.map((x) => x.type))].map((type) => [type, characters.filter((x) => x.type === type).length]));
    const expectedTokens = [...expectedText.matchAll(tokenPattern)];
    const partial = typedText && !/\s$/u.test(typedText) ? expectedTokens.find((match) => (match.index ?? 0) < typedText.length && (match.index ?? 0) + match[0].length > typedText.length) : undefined;
    const partialStart = partial?.index ?? typedText.length;
    const partialEnd=partialStart+(partial?.[0].length??0), typedEnd=expectedCodePointOffset(expectedText,typedText.length), partialTokenEnd=expectedCodePointOffset(expectedText,partialEnd);
    const incompleteWords: WordDifference[] = partial ? [{ expected:partial[0], typed:typedText.slice(partialStart), type:'incomplete', expectedIndex:expectedCodePointOffset(expectedText,partialStart), typedIndex:expectedCodePointOffset(typedText,partialStart), unattemptedSuffix:[...expectedText].slice(typedEnd,partialTokenEnd).join('') }] : [];
    return { characters, words:[], incompleteWords, categories, attemptedCharacters:typed.length, unattemptedCharacters:Math.max(0,expected.length-typed.length), omittedWords:0, extraWords:0, wordWeaknesses:[] };
  }
  if(characters.length===1&&/\s/u.test(characters[0]!.expected||characters[0]!.typed)){
    const categories={[characters[0]!.type]:1};
    return {characters,words:[],incompleteWords:[],categories,attemptedCharacters:typed.length,unattemptedCharacters:Math.max(0,expected.length-typed.length),omittedWords:0,extraWords:0,wordWeaknesses:[]};
  }
  const expectedTokens = [...expectedText.matchAll(tokenPattern)];
  const lastAttempted = ops.reduce((latest, op) => op.bi < typed.length ? Math.max(latest, op.ai + 1) : latest, 0);
  const typedWords = typedText.match(tokenPattern) ?? [];
  // Include enough expected text to realign short omitted/extra words, but
  // keep the word window tied to the furthest aligned attempted character.
  const expectedWords = expectedTokens.filter((match) => (match.index ?? 0) < lastAttempted + 32).map((match) => match[0]);
  const wops = alignOptimal(expectedWords, typedWords, (a, b) => a === b, true).map(({kind, expectedIndex:ai, typedIndex:bi}) => ({kind, ai, bi}));
  const words: WordDifference[] = [];
  const incompleteWords: WordDifference[] = [];
  const typedTokens=[...typedText.matchAll(tokenPattern)];
  const wordCounts = new Map<string,{word:string;errors:number;opportunities:number;entered:Set<string>}>();
  for (let n = 0; n < wops.length; n++) {
    const op = wops[n]!; if (op.kind === 'same') continue; const next = wops[n + 1];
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
  // Word anchors disambiguate omissions and substitutions. Rebuild differences
  // from anchored token pairs so one shifted word does not cascade into later
  // character or whitespace errors. A lone spacing error returns above.
  const originalCharacters=[...characters]; const repaired:CharacterDifference[]=[];
  const makeCodePointOffsets=(text:string)=>{const offsets=new Uint32Array(text.length+1);let unit=0,point=0;while(unit<text.length){offsets[unit]=point;const width=(text.codePointAt(unit)??0)>0xffff?2:1;if(width===2)offsets[unit+1]=point;unit+=width;point++;}offsets[text.length]=point;return offsets;};
  const expectedCodePointOffsets=makeCodePointOffsets(expectedText),typedCodePointOffsets=makeCodePointOffsets(typedText);
  const leftAnchor:boolean[]=[];let seenLeft=false;for(const op of wops){leftAnchor.push(seenLeft);if(op.kind==='same')seenLeft=true;}
  const rightAnchor:boolean[]=Array(wops.length).fill(false);let seenRight=false;for(let i=wops.length-1;i>=0;i--){rightAnchor[i]=seenRight;if(wops[i]!.kind==='same')seenRight=true;}
  for(let wordOpIndex=0;wordOpIndex<wops.length;wordOpIndex++){const op=wops[wordOpIndex]!;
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
  for(const word of words.filter((x)=>x.type==='missing')){
    const match=expectedTokens[word.expectedIndex];if(!match)continue;
    const matchEnd=(match.index??0)+match[0].length;
    if((match.index??Infinity)>=lastAttempted||(!/\s$/u.test(typedText)&& (match.index??0)<typed.length&&matchEnd>typed.length))continue;
    const offset=expectedCodePointOffsets[match.index??0]!;
    for(let i=0;i<[...match[0]].length;i++)if(!repaired.some((x)=>x.type==='missing'&&x.expectedIndex===offset+i))repaired.push({expected:[...match[0]][i]!,typed:'',type:'missing',expectedIndex:offset+i,typedIndex:word.typedIndex});
  }
  for(const word of words.filter((x)=>x.type==='extra')){
    const token=typedTokens[word.typedIndex];if(!token)continue;
    const offset=typedCodePointOffsets[token.index??0]!;
    for(let i=0;i<[...token[0]].length;i++)if(!repaired.some((x)=>x.type==='extra'&&x.typedIndex===offset+i))repaired.push({expected:'',typed:[...token[0]][i]!,type:'extra',expectedIndex:word.expectedIndex,typedIndex:offset+i});
  }
  // Word alignment owns token boundaries, while character accuracy also
  // counts one separator with each inserted or omitted word when present.
  const structuralWordEdits=words.filter((x)=>x.type==='extra'||x.type==='missing');
  if(!structuralWordEdits.length){
    for(const item of originalCharacters.filter((x)=>x.type==='space'||x.type==='punctuation'||x.type==='number'||x.type==='missing'&&/\s/u.test(x.expected)||x.type==='extra'&&/\s/u.test(x.typed)))if(!repaired.some((x)=>x.type===item.type&&x.expectedIndex===item.expectedIndex&&x.typedIndex===item.typedIndex))repaired.push(item);
  }else for(const word of structuralWordEdits){
    const expectedToken=expectedTokens[word.expectedIndex],typedToken=typedTokens[word.typedIndex];
    if(word.type==='extra'&&typedToken){
      const tokenEnd=(typedToken.index??0)+typedToken[0].length;const separatorIndex=/\s/u.test(typedText[tokenEnd]??'')?tokenEnd:/\s/u.test(typedText[(typedToken.index??0)-1]??'')?(typedToken.index??0)-1:-1;
      if(separatorIndex>=0){const typedIndex=expectedCodePointOffset(typedText,separatorIndex);const expectedIndex=expectedCodePointOffset(expectedText,expectedToken?.index??0);if(!repaired.some((x)=>x.type==='space'&&x.typedIndex===typedIndex))repaired.push({expected:'',typed:' ',type:'space',expectedIndex,typedIndex});}
    }else if(word.type==='missing'&&expectedToken){
      const tokenEnd=(expectedToken.index??0)+expectedToken[0].length;const separatorIndex=/\s/u.test(expectedText[tokenEnd]??'')?tokenEnd:/\s/u.test(expectedText[(expectedToken.index??0)-1]??'')?(expectedToken.index??0)-1:-1;
      if(separatorIndex>=0){const expectedIndex=expectedCodePointOffset(expectedText,separatorIndex);const typedIndex=expectedCodePointOffset(typedText,typedToken?.index??typedText.length);if(!repaired.some((x)=>x.type==='missing'&&/\s/u.test(x.expected)&&Math.abs(x.expectedIndex-expectedIndex)<=1))repaired.push({expected:' ',typed:'',type:'missing',expectedIndex,typedIndex});}
    }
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
