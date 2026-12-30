import { beforeEach, describe, expect, it } from 'vitest';
import { buildContinuousPassage, filterPassages, passageTier, passages, phase1Passages } from './passages';
import { genericExamConfiguration, validateExamConfiguration } from './exam';
import { EXAM_PROFILES_KEY, emptyExamProfileStore, loadExamProfileStore, persistExamProfileStore, upsertExamProfile } from './examProfiles';
import { backupReminder, dismissBackupReminder, loadBackupStatus, recordBackupExported } from './backupStatus';
import { AI_PROVIDER_STORAGE_KEY,buildBackup,clearUserData,defaultSettings,loadAiProviderConfig,loadSettings,normalizeSettings,persistAiProviderConfig,persistSettings,readCustomPassages,readExams,readPlanCompletions,readSessions,restoreBackup,saveCustomPassage,saveExam,savePlanCompletion,saveSession,summarize,validateBackup,type CustomPassage,type Session,type StoredExam } from './storage';
import { aggregateAnalytics, unifyRecords } from './analytics';
import { currentProvenance } from './provenance';

describe('passage library', () => {
  it('contains 50 distinct original practice passages across categories and difficulty levels', () => {
    expect(phase1Passages).toHaveLength(50); expect(new Set(phase1Passages.map((p) => p.text)).size).toBe(50);
    expect(new Set(passages.map((p) => p.category)).size).toBeGreaterThanOrEqual(5);
  });
  it('filters by category, difficulty, and length', () => {
    const legalExpert = filterPassages('Legal English', 'Expert');
    expect(legalExpert.length).toBeGreaterThan(0); expect(legalExpert.every((p) => p.category === 'Legal English' && p.difficulty === 'Expert')).toBe(true);
    const longPassages = filterPassages('All', 'All', 'Long');
    expect(longPassages.length).toBeGreaterThan(0);
    expect(longPassages.every((p) => passageTier(p) === 'Long' && p.text.trim().split(/\s+/).length >= 450)).toBe(true);
    expect(filterPassages('All', 'All', 'Short').every((p) => passageTier(p) === 'Short' && p.text.trim().split(/\s+/).length >= 50 && p.text.trim().split(/\s+/).length <= 90)).toBe(true);
    expect(passages.filter((p) => p.text.includes('\n\n')).length).toBeGreaterThanOrEqual(5);
  });
  it('offers the complete unique passage library as a continuous set for long timed sessions', () => {
    const run = buildContinuousPassage(passages[0]);
    expect(run.text.length).toBeGreaterThanOrEqual(5 * 75 * 30);
    expect(run.passageIds).toHaveLength(passages.length);
    expect(new Set(run.passageIds).size).toBe(passages.length);
    expect(run.text).toContain(passages.find((p) => Number(p.id.slice(2)) >= 81)!.text.replace(/[‘’]/gu, "'").replace(/[“”]/gu, '"').slice(0, 80));
    expect(run.title).toContain('continuous set');
  });
});

describe('local persistence', () => {
  beforeEach(async () => { localStorage.clear(); await new Promise<void>((resolve, reject) => { const req = indexedDB.deleteDatabase('ap-typing-trainer'); req.onsuccess = () => resolve(); req.onerror = () => reject(req.error); req.onblocked = () => reject(new Error('IndexedDB deletion was blocked')); }); });
  it('persists AI provider settings locally, recovers from invalid JSON, and clears them with local data', async () => {
    expect(loadAiProviderConfig()).toEqual({ baseUrl: '', apiKey: '', model: '' });
    persistAiProviderConfig({ baseUrl: 'http://localhost:11434/v1', apiKey: 'local-test-key', model: 'llama3' });
    expect(localStorage.getItem(AI_PROVIDER_STORAGE_KEY)).toContain('local-test-key');
    expect(loadAiProviderConfig()).toEqual({ baseUrl: 'http://localhost:11434/v1', apiKey: 'local-test-key', model: 'llama3' });
    localStorage.setItem(AI_PROVIDER_STORAGE_KEY, '{bad');
    expect(loadAiProviderConfig()).toEqual({ baseUrl: '', apiKey: '', model: '' });
    persistAiProviderConfig({ baseUrl: 'https://api.openai.com/v1', apiKey: 'remote-test-key', model: 'gpt-alpha' });
    await clearUserData();
    expect(loadAiProviderConfig()).toEqual({ baseUrl: '', apiKey: '', model: '' });
    expect(localStorage.getItem(AI_PROVIDER_STORAGE_KEY)).toBeNull();
  });
  it('loads defaults, persists valid settings, and recovers from invalid stored JSON', () => {
    expect(loadSettings()).toEqual(defaultSettings);
    persistSettings({ ...defaultSettings, targetWpm: 55 }); expect(loadSettings().targetWpm).toBe(55);
    localStorage.setItem('ap-typing-settings-v1', '{bad'); expect(loadSettings()).toEqual(defaultSettings);
  });
  it('uses the 48 WPM default and leaves ambiguous legacy 45 WPM targets to a one-time choice', () => {
    expect(defaultSettings.targetWpm).toBe(48);
    const pending = normalizeSettings({ version: 2, targetWpm: 45 }); expect(pending.targetMigrationPending).toBe(true);
    persistSettings({ ...pending, fontSize: 24 }); expect(loadSettings().targetMigrationPending).toBe(true);
    expect(normalizeSettings({ version: 2, targetWpm: 55 }).targetWpm).toBe(55);
    expect(normalizeSettings({ version: 3, targetWpm: 45 }).targetMigrationPending).toBe(false);
  });
  it('stores history once per id and reads newest first', async () => {
    const base = { grossWpm: 20, netWpm: 18, accuracy: 90, entered: 100, correct: 90, incorrect: 10, correctedMistakes: 2, remainingMistakes: 10, errorPercentage: 10, wordsTyped: 20, entryEvents: 103, correctEntryEvents: 101, incorrectEntryEvents: 2, historicalAccuracy: 98.1, uncorrectedMistakes: 0, completion: 40, activeSeconds: 30, passageId: 'p-01', passageTitle: 'One', mode: 'Practice' as const, duration: 30 };
    const s1: Session = { ...base, id: 'one', completedAt: '2026-12-01T00:00:00.000Z' };
    const s2: Session = { ...base, id: 'two', completedAt: '2026-12-02T00:00:00.000Z' };
    expect(await saveSession(s1)).toBe(true); expect(await saveSession(s1)).toBe(false); await saveSession(s2);
    expect((await readSessions()).map((s) => s.id)).toEqual(['two', 'one']);
  });
  it('keeps legacy history readable and ignores malformed stored rows', async () => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('ap-typing-trainer', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('sessions', { keyPath: 'id' });
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result; const tx = db.transaction('sessions', 'readwrite'); const store = tx.objectStore('sessions');
        store.add({ id: 'legacy', passageId: 'p-01', passageTitle: 'Earlier session', mode: 'Practice', completedAt: '2026-01-01T00:00:00.000Z', duration: 30, grossWpm: 20, netWpm: 18, accuracy: 90, entered: 100, correct: 90, incorrect: 10, correctedMistakes: 2, remainingMistakes: 10, errorPercentage: 10, wordsTyped: 20, completion: 40, activeSeconds: 30 });
        store.add({ id: 'broken', passageId: 'p-02', passageTitle: 'Bad record', mode: 'Practice', completedAt: 'not a date' });
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => { db.close(); reject(tx.error); };
      };
    });
    const sessions = await readSessions();
    expect(sessions).toHaveLength(1); expect(sessions[0].id).toBe('legacy');
    expect(sessions[0].entryEvents).toBe(100); expect(sessions[0].historicalAccuracy).toBe(90);
    const migrated: StoredExam = { id:'exam-one', status:'interrupted', startedAt:'2026-01-02T00:00:00.000Z', finishedAt:'2026-01-02T00:01:00.000Z', passageId:'p-77', passageTitle:'Synthetic examination', configuration:{ durationMinutes:15 }, answer:'', reason:'interrupted-after-reload-or-browser-close', metrics:sessions[0]!, intervals:[], mode:'exam', weaknessSummary:[] };
    expect(await saveExam(migrated)).toBe(true); expect(await readExams()).toMatchObject([{ id:'exam-one', status:'interrupted' }]);
    expect((await readSessions()).map((s) => s.id)).toEqual(['legacy']);
  });
  it('opens Phase 5H database version 3 without rewriting or dropping historical examination records',async()=>{
    const oldExam={id:'phase5h-record',status:'interrupted',startedAt:'2026-01-02T00:00:00.000Z',finishedAt:'2026-01-02T00:01:00.000Z',passageId:'p-old',passageTitle:'Phase 5H historical record',configuration:{durationMinutes:15},answer:'sample',reason:'reload',metrics:{grossWpm:20,netWpm:18,accuracy:90,entered:10,correct:9,incorrect:1,correctedMistakes:0,remainingMistakes:1,errorPercentage:10,wordsTyped:2,entryEvents:10,correctEntryEvents:9,incorrectEntryEvents:1,historicalAccuracy:90,uncorrectedMistakes:1,completion:1,activeSeconds:10},intervals:[],mode:'exam',weaknessSummary:[]};
    await new Promise<void>((resolve,reject)=>{const req=indexedDB.open('ap-typing-trainer',3);req.onupgradeneeded=()=>{const db=req.result;for(const name of ['sessions','exams','customPassages','planCompletions'])if(!db.objectStoreNames.contains(name))db.createObjectStore(name,{keyPath:'id'});};req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result;const tx=db.transaction('exams','readwrite');tx.objectStore('exams').add(oldExam);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};});
    expect(await readExams()).toMatchObject([{id:'phase5h-record',status:'interrupted',passageTitle:'Phase 5H historical record'}]);const db=await new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('ap-typing-trainer');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});expect(db.version).toBe(4);expect(db.objectStoreNames.contains('exams')).toBe(true);db.close();
  });
  it('calculates dashboard figures from actual stored sessions', () => {
    const base = { grossWpm: 20, netWpm: 18, accuracy: 90, entered: 100, correct: 90, incorrect: 10, correctedMistakes: 2, remainingMistakes: 10, errorPercentage: 10, wordsTyped: 20, entryEvents: 103, correctEntryEvents: 101, incorrectEntryEvents: 2, historicalAccuracy: 98.1, uncorrectedMistakes: 0, completion: 40, activeSeconds: 65, passageId: 'p-01', passageTitle: 'One', mode: 'Practice' as const, duration: 65 };
    const scored = { scoringProfile: { id: 'standard', name: 'Standard' }, score: { performanceEligible: true, scoreAvailable: true }, provenance: currentProvenance() };
    const sessions = [{ ...base, ...scored, id: 'today', completedAt: new Date().toISOString() }, { ...base, ...scored, id: 'old', netWpm: 24, accuracy: 96, completedAt: '2026-01-01T00:00:00.000Z' }] as unknown as Session[];
    expect(summarize(sessions)).toMatchObject({ todaySeconds: 65, todayCount: 1, totalCount: 2, averageWpm: 21, bestWpm: 24, averageAccuracy: 93 });
  });
  it('excludes legacy, unscored, no-penalty, and implausibly short records from dashboard bests and averages', () => {
    const base = { grossWpm: 20, netWpm: 18, accuracy: 90, entered: 100, correct: 90, incorrect: 10, correctedMistakes: 2, remainingMistakes: 10, errorPercentage: 10, wordsTyped: 20, entryEvents: 103, correctEntryEvents: 101, incorrectEntryEvents: 2, historicalAccuracy: 98.1, uncorrectedMistakes: 0, completion: 40, activeSeconds: 65, passageId: 'p-01', passageTitle: 'One', mode: 'Practice' as const, duration: 65, completedAt: new Date().toISOString() };
    const good = { ...base, scoringProfile: { id: 'standard', name: 'Standard' }, score: { performanceEligible: true, scoreAvailable: true }, provenance: currentProvenance(), legacyRecord: false };
    const legacy = { ...base, id: 'legacy', netWpm: 99, accuracy: 100, legacyRecord: true };
    const noPenalty = { ...good, id: 'no-penalty', netWpm: 120, scoringProfile: { id: 'no-penalty', name: 'No penalty' } };
    const notEligible = { ...good, id: 'not-eligible', netWpm: 130, score: { performanceEligible: false, scoreAvailable: true } };
    const scoreless = { ...base, id: 'scoreless', netWpm: 140 };
    const tooShort = { ...good, id: 'too-short', netWpm: 150, duration: 5, activeSeconds: 5 };
    const result = summarize([good, legacy, noPenalty, notEligible, scoreless, tooShort] as unknown as Session[]);
    expect(result).toMatchObject({ totalCount: 5, todayCount: 5, averageWpm: 18, bestWpm: 18, averageAccuracy: 90 });
  });
  it('marks legacy stored sessions without provenance and preserves the flags without losing records', async () => {
    const row = { id: 'legacy-row', passageId: 'p-01', passageTitle: 'Earlier session', mode: 'Practice', completedAt: '2026-01-01T00:00:00.000Z', duration: 30, grossWpm: 99, netWpm: 98, accuracy: 100, entered: 100, correct: 100, incorrect: 0, correctedMistakes: 0, remainingMistakes: 0, errorPercentage: 0, wordsTyped: 20, completion: 100, activeSeconds: 30 };
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('ap-typing-trainer', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('sessions', { keyPath: 'id' });
      req.onerror = () => reject(req.error);
      req.onsuccess = () => { const db = req.result; const tx = db.transaction('sessions', 'readwrite'); tx.objectStore('sessions').add(row); tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => { db.close(); reject(tx.error); }; };
    });
    const sessions = await readSessions();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ id: 'legacy-row', legacyRecord: true });
    expect(sessions[0]?.legacyReason).toMatch(/provenance/i);
    expect(summarize(sessions)).toMatchObject({ totalCount: 0, bestWpm: 0, averageWpm: 0, averageAccuracy: 0 });
    const records = unifyRecords(sessions, []);
    expect(records[0]).toMatchObject({ legacyRecord: true });
    expect(aggregateAnalytics(records)).toMatchObject({ bestWpm: null, averageSessionWpm: null, weightedGrossWpm: null, scoreProfiles: [] });
    const backup = await buildBackup();
    await clearUserData();
    await restoreBackup(JSON.parse(JSON.stringify(backup)));
    const restored = await readSessions();
    expect(restored).toHaveLength(1);
    expect(restored[0]).toMatchObject({ id: 'legacy-row', legacyRecord: true });
  });
  it('round-trips all local records and preferences through a non-destructive versioned backup', async()=>{
    const metrics={grossWpm:30,netWpm:28,accuracy:95,entered:100,correct:95,incorrect:5,correctedMistakes:2,remainingMistakes:3,errorPercentage:5,wordsTyped:20,entryEvents:105,correctEntryEvents:100,incorrectEntryEvents:5,historicalAccuracy:95.2,uncorrectedMistakes:3,completion:50,activeSeconds:120};
    const session:Session={...metrics,id:'backup-session',passageId:'p-01',passageTitle:'Built in',mode:'Practice',completedAt:'2026-12-20T00:00:00.000Z',duration:120};
    const timed:Session={...session,id:'backup-timed',mode:'Timed test',passageTitle:'Timed built in'};
    const exam:StoredExam={id:'backup-exam',status:'completed',startedAt:'2026-12-20T01:00:00.000Z',finishedAt:'2026-12-20T01:10:00.000Z',passageId:'p-77',passageTitle:'Synthetic exam',configuration:{durationMinutes:10},answer:'text',reason:'timer-expired',metrics,intervals:[],mode:'exam',weaknessSummary:[]};
    const phase2=[{...exam,id:'backup-interrupted',status:'interrupted' as const,mode:'exam' as const,reason:'reload'},{...exam,id:'backup-accuracy',mode:'accuracy' as const},{...exam,id:'backup-drill',mode:'drill' as const},{...exam,id:'backup-endurance',mode:'endurance' as const,intervals:[{start:0,end:60,netWpm:28}]}];
    const passage:CustomPassage={id:'custom-one',title:'Custom record',category:'General English',difficulty:'Advanced',text:'A sufficiently long synthetic custom practice text.',origin:'custom',createdAt:'2026-12-20T00:00:00.000Z',updatedAt:'2026-12-20T00:00:00.000Z'};
    const generated:CustomPassage={...passage,id:'ai-one',title:'Mock generated',origin:'ai-generated'};
    await saveSession(session);await saveSession(timed);for(const record of [exam,...phase2])await saveExam(record);await saveCustomPassage(passage);await saveCustomPassage(generated);await savePlanCompletion({id:'plan-one',activityId:'activity-one',date:'2026-12-20',completedAt:'2026-12-20T02:00:00.000Z'});persistSettings({...defaultSettings,dailyPracticeMinutes:75,examinationDate:'2027-01-15'});
    const backup=await buildBackup();expect(backup.schemaVersion).toBe(3);expect(backup.minimumAppVersion).toBe('v1.1');expect(backup.sessions).toHaveLength(2);expect(backup.exams).toHaveLength(5);expect(backup.customPassages).toHaveLength(2);expect(backup.planCompletions).toHaveLength(1);expect(JSON.stringify(backup)).not.toContain('AI_API_KEY');
    await clearUserData();const result=await restoreBackup(JSON.parse(JSON.stringify(backup)));expect(Object.values(result.added).reduce((a,b)=>a+b,0)).toBe(10);const restoredSessions=await readSessions();const restoredExams=await readExams();const restoredPassages=await readCustomPassages();expect(restoredSessions.map((x)=>x.id).sort()).toEqual(['backup-session','backup-timed']);expect(restoredSessions.find((x)=>x.id==='backup-session')).toMatchObject({netWpm:28,accuracy:95,entryEvents:105,duration:120});expect(restoredExams.map((x)=>x.id).sort()).toEqual(['backup-accuracy','backup-drill','backup-endurance','backup-exam','backup-interrupted']);expect(restoredExams.find((x)=>x.id==='backup-interrupted')).toMatchObject({status:'interrupted',mode:'exam',metrics:{netWpm:28,accuracy:95}});expect(restoredExams.find((x)=>x.id==='backup-endurance')?.intervals).toEqual([{start:0,end:60,netWpm:28}]);expect(restoredPassages.map((x)=>x.id).sort()).toEqual(['ai-one','custom-one']);expect(restoredPassages.find((x)=>x.id==='ai-one')).toMatchObject({origin:'ai-generated',text:passage.text});expect((await readPlanCompletions())[0]?.id).toBe('plan-one');expect(loadSettings()).toMatchObject({dailyPracticeMinutes:75,examinationDate:'2027-01-15'});
    const again=await restoreBackup(backup);expect(Object.values(again.added).every((x)=>x===0)).toBe(true);
  });
  it('rejects malformed backup data before merging and keeps existing records intact',async()=>{
    const s:Session={grossWpm:20,netWpm:18,accuracy:90,entered:10,correct:9,incorrect:1,correctedMistakes:0,remainingMistakes:1,errorPercentage:10,wordsTyped:2,entryEvents:10,correctEntryEvents:9,incorrectEntryEvents:1,historicalAccuracy:90,uncorrectedMistakes:1,completion:1,activeSeconds:10,id:'keep',passageId:'p-01',passageTitle:'Keep',mode:'Practice',completedAt:'2026-12-20T00:00:00.000Z',duration:10};await saveSession(s);persistSettings({...defaultSettings,targetWpm:71});const backup=await buildBackup();const invalid={...backup,schemaVersion:4,settings:{...defaultSettings,targetWpm:99}};await expect(restoreBackup(invalid)).rejects.toThrow(/before changing existing data/);expect((await readSessions()).map((x)=>x.id)).toEqual(['keep']);expect(loadSettings().targetWpm).toBe(71);
  });
  it('imports Phase 5H schema 1 backups and reports their inferred minimum version',async()=>{
    const backup=await buildBackup();const phase5h={...backup,schemaVersion:1 as const};delete (phase5h as {minimumAppVersion?:string}).minimumAppVersion;const checked=(await import('./storage')).validateBackup(phase5h);expect(checked.sourceSchemaVersion).toBe(1);expect(checked.minimumAppVersion).toBe('Phase 5H');expect(checked.warnings.join(' ')).toMatch(/This earlier backup format is supported/);await expect(restoreBackup(phase5h)).resolves.toMatchObject({added:{sessions:0,exams:0}});
  });
  it('preserves unknown examination statuses in history without counting them as completed',async()=>{
    const base:StoredExam={id:'unknown-status',status:'future-status',startedAt:'2026-12-20T01:00:00.000Z',finishedAt:'2026-12-20T01:10:00.000Z',passageId:'p-77',passageTitle:'Future status record',configuration:{},answer:'',reason:'future-version',metrics:{grossWpm:0,netWpm:0,accuracy:0,entered:0,correct:0,incorrect:0,correctedMistakes:0,remainingMistakes:0,errorPercentage:0,wordsTyped:0,entryEvents:0,correctEntryEvents:0,incorrectEntryEvents:0,historicalAccuracy:0,uncorrectedMistakes:0,completion:0,activeSeconds:0},intervals:[],mode:'exam',weaknessSummary:[]};await saveExam(base);expect(await readExams()).toMatchObject([{id:'unknown-status',status:'future-status'}]);const {unifyRecords,aggregateAnalytics}=await import('./analytics');const records=unifyRecords([],await readExams());expect(aggregateAnalytics(records)).toMatchObject({completed:0,unsupported:1});expect(records[0]?.status).toBe('future-status');
  });
  it('rolls back every backup record and restores prior settings when the IndexedDB transaction aborts',async()=>{
    const base:Omit<Session,'id'>={grossWpm:20,netWpm:18,accuracy:90,entered:10,correct:9,incorrect:1,correctedMistakes:0,remainingMistakes:1,errorPercentage:10,wordsTyped:2,entryEvents:10,correctEntryEvents:9,incorrectEntryEvents:1,historicalAccuracy:90,uncorrectedMistakes:1,completion:1,activeSeconds:10,passageId:'p-01',passageTitle:'Keep',mode:'Practice',completedAt:'2026-12-20T00:00:00.000Z',duration:10};
    await saveSession({...base,id:'keep'});persistSettings({...defaultSettings,targetWpm:55});const backup=await buildBackup();backup.sessions.push({...base,id:'incoming'});persistSettings({...defaultSettings,targetWpm:77});
    const original=IDBDatabase.prototype.transaction;let armed=true;IDBDatabase.prototype.transaction=function(...args:Parameters<IDBDatabase['transaction']>){const tx=original.apply(this,args);if(armed&&args[1]==='readwrite'&&Array.isArray(args[0])&&args[0].includes('sessions')){armed=false;queueMicrotask(()=>{try{tx.abort();}catch{}});}return tx;};
    try{await expect(restoreBackup(backup)).rejects.toThrow();}finally{IDBDatabase.prototype.transaction=original;}
    expect((await readSessions()).map((x)=>x.id)).toEqual(['keep']);expect(loadSettings().targetWpm).toBe(77);
  });
  it('upgrades a Phase 2 database without discarding its stores',async()=>{
    await new Promise<void>((resolve,reject)=>{const req=indexedDB.open('ap-typing-trainer',2);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('sessions'))req.result.createObjectStore('sessions',{keyPath:'id'});if(!req.result.objectStoreNames.contains('exams'))req.result.createObjectStore('exams',{keyPath:'id'});};req.onsuccess=()=>{const db=req.result;const tx=db.transaction(['sessions','exams'],'readwrite');tx.objectStore('sessions').put({id:'phase2-row',passageId:'p-01',passageTitle:'Retained',mode:'Practice',completedAt:'2026-12-20T00:00:00.000Z',duration:0,grossWpm:0,netWpm:0,accuracy:0,entered:0,correct:0,incorrect:0,correctedMistakes:0,remainingMistakes:0,errorPercentage:0,wordsTyped:0,completion:0,activeSeconds:0});tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};};req.onerror=()=>reject(req.error);});expect((await readSessions()).map((x)=>x.id)).toContain('phase2-row');expect(await readCustomPassages()).toEqual([]);
  });
  it('round-trips saved exam profiles in schema 3 backups while still accepting schema 2 backups',async()=>{
    const config=validateExamConfiguration({...genericExamConfiguration,durationMinutes:10,preset:'custom'});
    const saved=upsertExamProfile(emptyExamProfileStore,'My rules',config,new Date('2026-12-20T00:00:00.000Z'));
    persistExamProfileStore(saved.store);recordBackupExported(1,new Date('2026-12-20T00:00:00.000Z'));
    const backup=await buildBackup();expect(backup.schemaVersion).toBe(3);expect(backup.minimumAppVersion).toBe('v1.1');expect(backup.examProfiles).toHaveLength(1);
    await clearUserData();expect(loadExamProfileStore().profiles).toEqual([]);expect(localStorage.getItem(EXAM_PROFILES_KEY)).toBeNull();expect(loadBackupStatus().lastBackupAt).toBeNull();
    const restored=await restoreBackup(JSON.parse(JSON.stringify(backup)));expect(restored.added.examProfiles).toBe(1);
    expect(loadExamProfileStore().profiles[0]).toMatchObject({name:'My rules',configuration:{durationMinutes:10,preset:'custom'}});
    expect((await restoreBackup(backup)).added.examProfiles).toBe(0);
    const legacy2={...JSON.parse(JSON.stringify(backup)),schemaVersion:2,minimumAppVersion:'Phase 5I'};delete legacy2.examProfiles;
    const checked=validateBackup(legacy2);expect(checked.sourceSchemaVersion).toBe(2);expect(checked.backup.examProfiles).toEqual([]);expect(checked.counts.examProfiles).toBe(0);
    await expect(restoreBackup(legacy2)).resolves.toMatchObject({added:{examProfiles:0}});
    expect(()=>validateBackup({...JSON.parse(JSON.stringify(backup)),examProfiles:[{id:'bad',name:'',configuration:config}]})).toThrow(/invalid or incompatible record/);
    expect(()=>validateBackup({...JSON.parse(JSON.stringify(backup)),examProfiles:'nope'})).toThrow(/invalid or incompatible record/);
    expect(()=>validateBackup({...JSON.parse(JSON.stringify(backup)),minimumAppVersion:'v2.0'})).toThrow(/newer app version/);
  });
  it('preserves backup-status metadata through export, clear, and restore without re-triggering the reminder',async()=>{
    const now=new Date('2026-12-20T00:00:00.000Z');
    recordBackupExported(20,now);
    const backup=await buildBackup();
    expect(backup.backupStatus).toMatchObject({sessionsAtBackup:20,lastBackupAt:now.toISOString()});
    await clearUserData();
    expect(loadBackupStatus().lastBackupAt).toBeNull();
    await restoreBackup(JSON.parse(JSON.stringify(backup)));
    const restored=loadBackupStatus();
    expect(restored).toMatchObject({sessionsAtBackup:20,lastBackupAt:now.toISOString()});
    expect(backupReminder(restored,20,new Date('2026-12-21T00:00:00.000Z'))).toBeNull();
    expect(backupReminder(restored,21,new Date('2026-12-21T00:00:00.000Z'))).toBeNull();
    expect(backupReminder(restored,30,new Date('2026-12-21T00:00:00.000Z'))?.kind).toBe('sessions');
    dismissBackupReminder(restored,now);
    const dismissed=await buildBackup();
    await clearUserData();
    await restoreBackup(JSON.parse(JSON.stringify(dismissed)));
    expect(loadBackupStatus().dismissedAt).toBe(now.toISOString());
    expect(backupReminder(loadBackupStatus(),90,new Date('2027-06-01T00:00:00.000Z'))).toBeNull();
  });
});
