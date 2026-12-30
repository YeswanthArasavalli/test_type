import type { Metrics } from './engine';
import type { ScoreResult, ScoringProfile } from './scoring';
import type { MistakeAnalysis } from './errorAnalysis';
import { EXAM_PROFILES_KEY, loadExamProfileStore, mergeExamProfiles, normalizeExamProfile, persistExamProfileStore, type ExamProfile } from './examProfiles';
import { clearBackupStatus, loadBackupStatus, normalizeBackupStatus, persistBackupStatus, type BackupStatus } from './backupStatus';
import { legacyReason, normalizeProvenance, type ScoreProvenance } from './provenance';
import type { PresetResult } from './examPresets';
export type FeedbackSettings = { correctHighlight: boolean; incorrectHighlight: boolean; currentCharacterHighlight: boolean; currentWordHighlight: boolean; completedTextHighlight: boolean; referenceFollowing: boolean; liveWpm: boolean; liveAccuracy: boolean; liveErrorCount: boolean; timer: boolean };
export const defaultFeedbackSettings: FeedbackSettings = { correctHighlight: true, incorrectHighlight: true, currentCharacterHighlight: true, currentWordHighlight: true, completedTextHighlight: true, referenceFollowing: true, liveWpm: true, liveAccuracy: true, liveErrorCount: true, timer: true };
export type Settings = { targetWpm: number; targetAccuracy: number; fontSize: number; fontFamily: string; lineSpacing: number; defaultDuration: number; defaultCategory: string; defaultDifficulty: string; dailyPracticeMinutes:number; examinationDate:string; preferredExamDuration:number; feedback: FeedbackSettings; targetMigrationPending: boolean };
export const defaultSettings: Settings = { targetWpm: 48, targetAccuracy: 98, fontSize: 22, fontFamily: 'Georgia', lineSpacing: 1.8, defaultDuration: 0, defaultCategory: 'All', defaultDifficulty: 'All', dailyPracticeMinutes:45, examinationDate:'', preferredExamDuration:15, feedback: defaultFeedbackSettings, targetMigrationPending: false };
export type CompletionReason = 'passage-complete' | 'content-complete' | 'manual' | 'timer-expired';
export type Session = Metrics & { id: string; passageId: string; passageTitle: string; passageTextSnapshot?: string; answer?: string; mode: 'Practice' | 'Timed test'; completionReason?: CompletionReason; completedAt: string; duration: number; entryMetricsAvailable?: boolean; scoringProfile?: ScoringProfile; score?: ScoreResult; mistakeAnalysis?: MistakeAnalysis; editing?: EditingStatistics; trainingSnapshot?: { targetWpm: number; targetAccuracy: number; feedback: FeedbackSettings }; provenance?: ScoreProvenance; legacyRecord?: boolean; legacyReason?: string; presetResult?: PresetResult; hardCopy?: boolean };
const DB_NAME = 'ap-typing-trainer';
// Phase 5I raises this without changing stores or rewriting records. Phase 5H
// (DB v3) cannot open this database, so rollback must use a Phase 5H backup.
const DB_VERSION = 4;

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB is unavailable'));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains('sessions')) request.result.createObjectStore('sessions', { keyPath: 'id' }); if (!request.result.objectStoreNames.contains('exams')) request.result.createObjectStore('exams', { keyPath: 'id' }); if (!request.result.objectStoreNames.contains('customPassages')) request.result.createObjectStore('customPassages', { keyPath: 'id' }); if (!request.result.objectStoreNames.contains('planCompletions')) request.result.createObjectStore('planCompletions', { keyPath: 'id' }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open local history'));
  });
}

export type EditingStatistics = { backspaceActions: number; deleteActions: number; invalidKeyActions?: number; deletedCharacters: number; selectionReplacements: number; undoActions: number; redoActions: number };
export type StoredExam = { id: string; status: string; startedAt: string; finishedAt: string; passageId: string; passageTitle: string; passageTextSnapshot?: string; configuration: unknown; answer: string; reason: string; metrics: Metrics; intervals: unknown[]; mode: 'exam' | 'accuracy' | 'drill' | 'endurance'; weaknessSummary: unknown[]; targetSnapshot?: { targetWpm:number; targetAccuracy:number }; scoringProfile?: ScoringProfile; score?: ScoreResult; mistakeAnalysis?: MistakeAnalysis; editing?: EditingStatistics; interruptionCount?: number; interruptionSeconds?: number; pausedSeconds?: number; provenance?: ScoreProvenance; legacyRecord?: boolean; legacyReason?: string; presetResult?: PresetResult; hardCopy?: boolean };
export type CustomPassage = { id: string; title: string; category: string; difficulty: 'Intermediate' | 'Advanced' | 'Expert'; text: string; origin: 'custom' | 'ai-generated'; hardCopy?: boolean; createdAt: string; updatedAt: string };
export type PlanCompletion = { id: string; activityId: string; date: string; completedAt: string; linkedSessionId?: string };
export const CURRENT_BACKUP_SCHEMA = 3;
export const CURRENT_MINIMUM_APP_VERSION = 'v1.1';
export type BackupData = { format: 'type-ap-backup'; schemaVersion: 3; minimumAppVersion: 'v1.1'; exportedAt: string; sessions: Session[]; exams: StoredExam[]; customPassages: CustomPassage[]; planCompletions: PlanCompletion[]; examProfiles: ExamProfile[]; settings: Settings; backupStatus?: BackupStatus };
export type ValidatedBackup = { backup: BackupData; counts: Record<string,number>; duplicateIds: number; sourceSchemaVersion: 1 | 2 | 3; minimumAppVersion: 'Phase 5H' | 'Phase 5I' | 'v1.1'; warnings: string[] };
export async function saveExam(exam: StoredExam): Promise<boolean> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('exams', 'readwrite'); const store = tx.objectStore('exams'); const check = store.get(exam.id);
    check.onsuccess = () => { if (!check.result) store.add(exam); };
    tx.oncomplete = () => { db.close(); resolve(!check.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
export async function readExams(): Promise<StoredExam[]> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const request = db.transaction('exams', 'readonly').objectStore('exams').getAll();
    request.onsuccess = () => { db.close(); resolve((request.result as unknown[]).filter(isStoredExam).map(normalizeExam).sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

function allFromStore<T>(db: IDBDatabase, name: string) { return new Promise<T[]>((resolve,reject) => { const r=db.transaction(name,'readonly').objectStore(name).getAll(); r.onsuccess=()=>resolve(r.result as T[]); r.onerror=()=>reject(r.error); }); }
export async function readCustomPassages() { const db=await database(); try { return (await allFromStore<CustomPassage>(db,'customPassages')).filter(isCustomPassage).map(normalizeCustomPassage).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)); } finally { db.close(); } }
export async function saveCustomPassage(item: CustomPassage) { if (!isCustomPassage(item)) throw new Error('Custom passage is invalid.'); const db=await database(); return new Promise<void>((resolve,reject)=>{ const tx=db.transaction('customPassages','readwrite'); tx.objectStore('customPassages').put(item); tx.oncomplete=()=>{db.close();resolve();}; tx.onerror=()=>{db.close();reject(tx.error);}; tx.onabort=()=>{db.close();reject(tx.error ?? new Error('Passage save was cancelled.'));}; }); }
export async function deleteCustomPassage(id: string) { const db=await database(); return new Promise<void>((resolve,reject)=>{ const tx=db.transaction('customPassages','readwrite'); tx.objectStore('customPassages').delete(id); tx.oncomplete=()=>{db.close();resolve();}; tx.onerror=()=>{db.close();reject(tx.error);}; }); }
export async function clearUserData(){const db=await database();return new Promise<void>((resolve,reject)=>{const tx=db.transaction(['sessions','exams','customPassages','planCompletions'],'readwrite');for(const name of ['sessions','exams','customPassages','planCompletions'])tx.objectStore(name).clear();tx.oncomplete=()=>{db.close();localStorage.removeItem('ap-typing-settings-v1');localStorage.removeItem(AI_PROVIDER_STORAGE_KEY);localStorage.removeItem('typing-active-exam-v1');localStorage.removeItem(EXAM_PROFILES_KEY);clearBackupStatus();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};tx.onabort=()=>{db.close();reject(tx.error ?? new Error('Data deletion was rolled back.'));};});}
export async function readPlanCompletions() { const db=await database(); try { return (await allFromStore<PlanCompletion>(db,'planCompletions')).filter(isPlanCompletion); } finally { db.close(); } }
export async function savePlanCompletion(item: PlanCompletion) { const db=await database(); return new Promise<boolean>((resolve,reject)=>{ const tx=db.transaction('planCompletions','readwrite'); const store=tx.objectStore('planCompletions'); const check=store.get(item.id); check.onsuccess=()=>{if(!check.result)store.add(item);}; tx.oncomplete=()=>{db.close();resolve(!check.result);}; tx.onerror=()=>{db.close();reject(tx.error);}; }); }

export async function buildBackup(): Promise<BackupData> { const [sessions,exams,customPassages,planCompletions]=await Promise.all([readSessions(),readExams(),readCustomPassages(),readPlanCompletions()]); return {format:'type-ap-backup',schemaVersion:3,minimumAppVersion:'v1.1',exportedAt:new Date().toISOString(),sessions,exams,customPassages,planCompletions,examProfiles:loadExamProfileStore().profiles,settings:loadSettings(),backupStatus:loadBackupStatus()}; }
export function validateBackup(value: unknown): ValidatedBackup {
 if(!value||typeof value!=='object')throw new Error('Backup must contain a JSON object.'); const x=value as Partial<Omit<BackupData,'schemaVersion'|'minimumAppVersion'|'examProfiles'|'backupStatus'>> & {schemaVersion?:number;minimumAppVersion?:string;examProfiles?:unknown;backupStatus?:unknown};
 if(x.format!=='type-ap-backup')throw new Error('Unsupported backup format. No existing data was changed.');
 if(x.schemaVersion!==1&&x.schemaVersion!==2&&x.schemaVersion!==3)throw new Error(`Backup schema version ${String(x.schemaVersion)} is not supported. Import was stopped before changing existing data.`);
 const rawMinimumAppVersion=x.schemaVersion===1?'Phase 5H':x.minimumAppVersion;
 if(x.schemaVersion===2&&rawMinimumAppVersion!=='Phase 5H'&&rawMinimumAppVersion!=='Phase 5I'&&rawMinimumAppVersion!=='v1.1')throw new Error('This backup version is not supported by the app. Import was stopped before changing existing data.');
 if(x.schemaVersion===2&&rawMinimumAppVersion!=='Phase 5I')throw new Error('This backup was created by a newer app version. Import was stopped before changing existing data.');
 if(x.schemaVersion===3&&rawMinimumAppVersion!=='v1.1')throw new Error('This backup was created by a newer app version. Import was stopped before changing existing data.');
 const minimumAppVersion:'Phase 5H'|'Phase 5I'|'v1.1'=x.schemaVersion===1?'Phase 5H':x.schemaVersion===2?'Phase 5I':'v1.1';
 if(!Array.isArray(x.sessions)||!Array.isArray(x.exams)||!Array.isArray(x.customPassages)||!Array.isArray(x.planCompletions)||!x.settings||typeof x.settings!=='object')throw new Error('Backup is missing required data sections.');
 if(x.examProfiles!==undefined&&!Array.isArray(x.examProfiles))throw new Error('Backup contains an invalid or incompatible record. No data was restored.');
 if(!x.sessions.every(isSession)||!x.exams.every(isStoredExam)||!x.customPassages.every(isCustomPassage)||!x.planCompletions.every(isPlanCompletion))throw new Error('Backup contains an invalid or incompatible record. No data was restored.');
 const rawProfiles=(x.examProfiles ?? []) as unknown[];const normalizedProfiles=rawProfiles.map((item)=>normalizeExamProfile(item));if(normalizedProfiles.some((item)=>item===null))throw new Error('Backup contains an invalid or incompatible record. No data was restored.');
 const profileItems=normalizedProfiles as ExamProfile[];
 const unique=<T extends {id:string}>(items:T[])=>{const map=new Map<string,T>();let duplicates=0; for(const item of items){if(map.has(item.id)){duplicates++;continue;}map.set(item.id,item);}return {items:[...map.values()],duplicates};};
 const a=unique(x.sessions),b=unique(x.exams),c=unique(x.customPassages),d=unique(x.planCompletions),e=unique(profileItems); const settings=normalizeSettings(x.settings);
 const backupStatus = x.backupStatus === undefined ? undefined : normalizeBackupStatus(x.backupStatus);
 return {backup:{format:'type-ap-backup',schemaVersion:3,minimumAppVersion:'v1.1',exportedAt:typeof x.exportedAt==='string'?x.exportedAt:new Date().toISOString(),sessions:a.items.map(normalizeSession),exams:b.items.map(normalizeExam),customPassages:c.items.map(normalizeCustomPassage),planCompletions:d.items,examProfiles:e.items,settings,...(backupStatus ? {backupStatus} : {})},counts:{sessions:a.items.length,exams:b.items.length,customPassages:c.items.length,planCompletions:d.items.length,examProfiles:e.items.length},duplicateIds:a.duplicates+b.duplicates+c.duplicates+d.duplicates+e.duplicates,sourceSchemaVersion:x.schemaVersion,minimumAppVersion,warnings:x.schemaVersion===1?['This earlier backup format is supported. Its minimum compatible app version is inferred from its backup format.']:[]};
}
export async function restoreBackup(raw: unknown): Promise<{ added: Record<string,number>; duplicateIds:number }> {
 const {backup,duplicateIds}=validateBackup(raw); const priorSettings=loadSettings(); const priorProfiles=loadExamProfileStore(); const priorBackupStatus=loadBackupStatus();
 const rollbackLocal=()=>{try{persistSettings(priorSettings);}catch{}try{persistExamProfileStore(priorProfiles);}catch{}try{persistBackupStatus(priorBackupStatus);}catch{}};
 try { persistSettings(backup.settings); if(backup.backupStatus) persistBackupStatus(backup.backupStatus); } catch { throw new Error('Browser settings storage is unavailable. No practice data was restored.'); }
 const mergedProfiles=mergeExamProfiles(priorProfiles,backup.examProfiles);
 if(!persistExamProfileStore(mergedProfiles.store)) { rollbackLocal(); throw new Error('Browser settings storage is unavailable. No practice data was restored.'); }
 let db:IDBDatabase;
 try { db=await database(); } catch(error) { rollbackLocal(); throw error; }
 try { const tx=db.transaction(['sessions','exams','customPassages','planCompletions'],'readwrite');
  const names=['sessions','exams','customPassages','planCompletions'] as const; const incoming=[backup.sessions,backup.exams,backup.customPassages,backup.planCompletions] as Array<Array<{id:string}>>; const added={sessions:0,exams:0,customPassages:0,planCompletions:0};
  const requests=names.map((name)=>tx.objectStore(name).getAll());
  requests.forEach((req,index)=>{req.onsuccess=()=>{const known=new Set((req.result as Array<{id:string}>).map((v)=>v.id));const store=tx.objectStore(names[index]!);for(const item of incoming[index]!){if(!known.has(item.id)){store.add(item);known.add(item.id);added[names[index] as keyof typeof added]++;}}};});
  await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error ?? new Error('Restore transaction was rolled back.'));});
  return {added:{...added,examProfiles:mergedProfiles.added},duplicateIds};
 } catch(error) { rollbackLocal(); throw error; } finally { db.close(); }
}

function isCustomPassage(v:unknown):v is CustomPassage { if(!v||typeof v!=='object')return false;const x=v as Partial<CustomPassage>;return typeof x.id==='string'&&x.id.length>0&&typeof x.title==='string'&&x.title.trim().length>0&&typeof x.category==='string'&&['Intermediate','Advanced','Expert'].includes(x.difficulty ?? '')&&typeof x.text==='string'&&x.text.trim().length>0&&['custom','ai-generated'].includes(x.origin ?? '')&&(x.hardCopy===undefined||typeof x.hardCopy==='boolean')&&typeof x.createdAt==='string'&&Number.isFinite(Date.parse(x.createdAt))&&typeof x.updatedAt==='string'&&Number.isFinite(Date.parse(x.updatedAt)); }
function normalizeCustomPassage(value: CustomPassage): CustomPassage { return { ...value, hardCopy: value.hardCopy === true }; }
function isPlanCompletion(v:unknown):v is PlanCompletion {if(!v||typeof v!=='object')return false;const x=v as Partial<PlanCompletion>;return typeof x.id==='string'&&typeof x.activityId==='string'&&typeof x.date==='string'&&typeof x.completedAt==='string'&&Number.isFinite(Date.parse(x.completedAt));}
function isStoredExam(v:unknown):v is StoredExam {if(!v||typeof v!=='object')return false;const x=v as Partial<StoredExam>;const m=x.metrics as Partial<Metrics>|undefined;const keys=['grossWpm','netWpm','accuracy','entered','correct','incorrect','correctedMistakes','remainingMistakes','errorPercentage','wordsTyped','completion','activeSeconds'];return typeof x.id==='string'&&typeof x.status==='string'&&x.status.length>0&&typeof x.startedAt==='string'&&Number.isFinite(Date.parse(x.startedAt))&&typeof x.finishedAt==='string'&&Number.isFinite(Date.parse(x.finishedAt))&&typeof x.passageId==='string'&&typeof x.passageTitle==='string'&&(x.passageTextSnapshot===undefined||typeof x.passageTextSnapshot==='string')&&typeof x.answer==='string'&&typeof x.reason==='string'&&!!m&&keys.every((k)=>Number.isFinite(m[k as keyof Metrics]))&&['exam','accuracy','drill','endurance'].includes(x.mode ?? '')&&Array.isArray(x.intervals)&&Array.isArray(x.weaknessSummary);}

export async function readSessions(): Promise<Session[]> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const request = db.transaction('sessions', 'readonly').objectStore('sessions').getAll();
    request.onsuccess = () => { const items = (request.result as unknown[]).filter(isSession).map(normalizeSession).sort((a, b) => b.completedAt.localeCompare(a.completedAt)); db.close(); resolve(items); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}

export async function saveSession(session: Session): Promise<boolean> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', 'readwrite');
    const store = tx.objectStore('sessions');
    const check = store.get(session.id);
    check.onsuccess = () => { if (!check.result) store.add(session); };
    tx.oncomplete = () => { db.close(); resolve(!check.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function updateSession(session: Session): Promise<void> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', 'readwrite');
    tx.objectStore('sessions').put(session);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export async function updateExam(exam: StoredExam): Promise<void> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('exams', 'readwrite');
    tx.objectStore('exams').put(exam);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

export const AI_PROVIDER_STORAGE_KEY = 'ap-ai-provider-v1';
export type AiProviderConfig = { baseUrl: string; apiKey: string; model: string };
const emptyAiProviderConfig: AiProviderConfig = { baseUrl: '', apiKey: '', model: '' };
export function loadAiProviderConfig(): AiProviderConfig {
  try {
    const parsed = JSON.parse(localStorage.getItem(AI_PROVIDER_STORAGE_KEY) ?? 'null') as Partial<AiProviderConfig> | null;
    if (!parsed || typeof parsed !== 'object') return { ...emptyAiProviderConfig };
    return { baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '', apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '', model: typeof parsed.model === 'string' ? parsed.model : '' };
  } catch { return { ...emptyAiProviderConfig }; }
}
export function persistAiProviderConfig(config: AiProviderConfig): void {
  if (!config.baseUrl && !config.apiKey && !config.model) { localStorage.removeItem(AI_PROVIDER_STORAGE_KEY); return; }
  localStorage.setItem(AI_PROVIDER_STORAGE_KEY, JSON.stringify({ baseUrl: config.baseUrl, apiKey: config.apiKey, model: config.model }));
}
export function loadSettings(): Settings {
  try {
    const parsed = JSON.parse(localStorage.getItem('ap-typing-settings-v1') ?? 'null') as Partial<Settings> | null;
    if (!parsed || typeof parsed !== 'object') return defaultSettings;
    return normalizeSettings(parsed);
  } catch { return defaultSettings; }
}
export function persistSettings(settings: Settings) { localStorage.setItem('ap-typing-settings-v1', JSON.stringify({ ...settings, version: 3 })); }
export function normalizeSettings(parsed:Partial<Settings> & { version?: number }):Settings { const legacyDefaultNeedsChoice = parsed.version !== undefined && parsed.version < 3 && parsed.targetWpm === 45; return { ...defaultSettings, ...parsed, feedback: { ...defaultFeedbackSettings, ...(parsed.feedback ?? {}) }, targetMigrationPending: parsed.targetMigrationPending ?? legacyDefaultNeedsChoice,
  targetWpm: clamp(parsed.targetWpm, 10, 150, defaultSettings.targetWpm), targetAccuracy: clamp(parsed.targetAccuracy, 50, 100, defaultSettings.targetAccuracy),
  fontSize: clamp(parsed.fontSize, 16, 36, defaultSettings.fontSize), lineSpacing: clamp(parsed.lineSpacing, 1.2, 2.6, defaultSettings.lineSpacing),
  defaultDuration: [0, 1, 5, 10, 15, 20, 30].includes(parsed.defaultDuration ?? -1) ? parsed.defaultDuration! : 0,
  fontFamily: ['Georgia', 'Arial', 'Verdana', 'Courier New'].includes(parsed.fontFamily ?? '') ? parsed.fontFamily! : defaultSettings.fontFamily,
  defaultCategory: ['All', 'General English', 'Legal English', 'Court Proceedings', 'Judgments and Orders', 'Government Administration','Official Correspondence','Statutory and Constitutional','Technical and Financial','Legal & Court Drafting','News Articles & Editorials','Government Circulars & Official Notices','Formal Business & Office Correspondence','General Formal English'].includes(parsed.defaultCategory ?? '') ? parsed.defaultCategory! : 'All',
  defaultDifficulty: ['All', 'Intermediate', 'Advanced', 'Expert'].includes(parsed.defaultDifficulty ?? '') ? parsed.defaultDifficulty! : 'All',
  dailyPracticeMinutes:clamp(parsed.dailyPracticeMinutes,10,240,defaultSettings.dailyPracticeMinutes), examinationDate:typeof parsed.examinationDate==='string'&&/^\d{4}-\d{2}-\d{2}$/u.test(parsed.examinationDate)?parsed.examinationDate:'', preferredExamDuration:[5,10,15,20,30].includes(parsed.preferredExamDuration ?? -1)?parsed.preferredExamDuration!:15,
 }; }
function clamp(value: unknown, min: number, max: number, fallback: number) { return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback; }

function isSession(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<Session>;
  const numeric = ['grossWpm', 'netWpm', 'accuracy', 'entered', 'correct', 'incorrect', 'correctedMistakes', 'remainingMistakes', 'errorPercentage', 'wordsTyped', 'completion', 'activeSeconds', 'duration'] as const;
  return typeof s.id === 'string' && typeof s.passageId === 'string' && typeof s.passageTitle === 'string' && (s.passageTextSnapshot===undefined||typeof s.passageTextSnapshot==='string') && (s.answer===undefined||typeof s.answer==='string') &&
    (s.mode === 'Practice' || s.mode === 'Timed test') && typeof s.completedAt === 'string' && Number.isFinite(Date.parse(s.completedAt)) &&
    numeric.every((key) => typeof s[key] === 'number' && Number.isFinite(s[key]));
}

function normalizeSession(value: Session): Session {
  const s = value as Session & Partial<Metrics>;
  const entryMetricsAvailable = typeof s.entryMetricsAvailable === 'boolean' ? s.entryMetricsAvailable : Number.isFinite(s.entryEvents) && Number.isFinite(s.correctEntryEvents) && Number.isFinite(s.incorrectEntryEvents) && Number.isFinite(s.historicalAccuracy);
  const provenance = normalizeProvenance(s.provenance);
  const reason = legacyReason(provenance);
  const legacyRecord = reason !== undefined || s.legacyRecord === true;
  return { ...s,
    ...(provenance ? { provenance } : {}),
    hardCopy: s.hardCopy === true,
    legacyRecord,
    ...(reason ? { legacyReason: reason } : s.legacyReason ? { legacyReason: s.legacyReason } : {}),
    entryEvents: Number.isFinite(s.entryEvents) ? s.entryEvents! : s.entered,
    correctEntryEvents: Number.isFinite(s.correctEntryEvents) ? s.correctEntryEvents! : s.correct,
    incorrectEntryEvents: Number.isFinite(s.incorrectEntryEvents) ? s.incorrectEntryEvents! : s.incorrect,
    historicalAccuracy: Number.isFinite(s.historicalAccuracy) ? s.historicalAccuracy! : s.accuracy,
    uncorrectedMistakes: Number.isFinite(s.uncorrectedMistakes) ? s.uncorrectedMistakes! : s.remainingMistakes,
    entryMetricsAvailable,
    completionReason: ['passage-complete', 'content-complete', 'manual', 'timer-expired'].includes(s.completionReason ?? '') ? s.completionReason : 'manual',
  };
}

function normalizeExam(value: StoredExam): StoredExam {
  const raw = value as StoredExam & { provenance?: unknown };
  const provenance = normalizeProvenance(raw.provenance);
  const reason = legacyReason(provenance);
  const legacyRecord = reason !== undefined || raw.legacyRecord === true;
  return {
    ...raw,
    ...(provenance ? { provenance } : {}),
    hardCopy: raw.hardCopy === true,
    legacyRecord,
    ...(reason ? { legacyReason: reason } : raw.legacyReason ? { legacyReason: raw.legacyReason } : {}),
  };
}

export function performanceEligibleSession(session: Session): boolean {
  if (session.legacyRecord) return false;
  if (session.entered <= 0 || session.duration < 10) return false;
  if (session.scoringProfile?.id === 'no-penalty') return false;
  if (!session.score) return false;
  if (session.score.scoreAvailable === false) return false;
  if (session.score.performanceEligible !== true) return false;
  return true;
}

export function summarize(sessions: Session[], now = new Date()) {
  const eligible = sessions.filter(performanceEligibleSession);
  const visible = sessions.filter((s) => !s.legacyRecord);
  const today = visible.filter((s) => new Date(s.completedAt).toDateString() === now.toDateString());
  const avg = (items: Session[], key: 'netWpm' | 'accuracy') => items.length ? items.reduce((sum, s) => sum + s[key], 0) / items.length : 0;
  return { todaySeconds: today.reduce((sum, s) => sum + s.duration, 0), todayCount: today.length, totalCount: visible.length, averageWpm: avg(eligible, 'netWpm'), bestWpm: eligible.length ? Math.max(...eligible.map((s) => s.netWpm)) : 0, averageAccuracy: avg(eligible, 'accuracy') };
}
