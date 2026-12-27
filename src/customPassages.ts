import type { Passage } from './passages';
import type { CustomPassage } from './storage';
import { standardizedWordCount, actualWordCount } from './passageAudit';
export type PassageSource = Passage & { origin?: 'built-in' | 'custom' | 'ai-generated' };
export function validateCustomPassage(input: { title:string; category:string; difficulty:string; text:string; origin?:'custom'|'ai-generated'; hardCopy?: boolean }) {
 const title=input.title.trim(),category=input.category.trim(),text=input.text.replace(/\r\n?/gu,'\n').normalize('NFC').trim();
 if(title.length<2||title.length>120)throw new Error('Title must be between 2 and 120 characters.');
 if(category.length<2||category.length>80)throw new Error('Category must be between 2 and 80 characters.');
 if(text.length<25)throw new Error('Passage must contain at least 25 characters.');
 if(text.length>100_000)throw new Error('Passage is too large. Keep custom passages under 100,000 characters.');
 if(!['Intermediate','Advanced','Expert'].includes(input.difficulty))throw new Error('Choose a supported difficulty.');
 return {title,category,text,difficulty:input.difficulty as CustomPassage['difficulty'],origin:input.origin ?? 'custom',hardCopy:input.hardCopy === true};
}
export function passageLengthStats(text:string){return {characters:Array.from(text.normalize('NFC').replace(/\r\n?/gu,'\n')).length,actualWords:actualWordCount(text),standardizedWords:standardizedWordCount(text)};}
export function chooseRandomPassage(candidates:PassageSource[],recentIds:string[],random:()=>number=Math.random){
 if(!candidates.length)return null;const recent=new Set(recentIds);const fresh=candidates.filter((p)=>!recent.has(p.id));const pool=fresh.length?fresh:candidates;const index=Math.min(pool.length-1,Math.floor(Math.max(0,Math.min(.999999,random()))*pool.length));return {passage:pool[index]!,reusedRecent:fresh.length===0};
}
