import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyAnswerEdit, calculateMetrics, emptyTypingLedger, formatTime, reconcileTypingLedger, withCanonicalBackspaceActions, type TextEdit, type TypingLedger } from './engine';
import { buildContinuousPassage, keyboardFriendlyPracticeText, categories, filterPassages, isHardCopy, passageTier, passages, type Passage, type PassageSourceFilter } from './passages';
import { loadSettings, persistSettings, readExams, readSessions, saveSession, updateSession, updateExam, type Session, type Settings, type StoredExam } from './storage';
import { currentProvenance } from './provenance';
import { canRecalculateExam, canRecalculateSession, recalculateExam, recalculateSession } from './recalculation';
import { CoreOutcomeGrid, ExamPresetStatus, LegacyBadge, LegacyNotice, MistakeReviewGuide, PracticeScoreStatus } from './ResultSummary';
import './App.css';
import './Phase5Result.css';
import './ResponsiveAcceptance.css';
import Phase2 from './Phase2';
import StartTest from './StartTest';
import Phase5Settings from './Phase5Settings';
import Phase5Analytics from './Phase5Analytics';
import { noPenaltyProfile, standardProfile, scorePractice, type ScoringProfile } from './scoring';
import { buildScoringEvidence, timedAttemptReferenceCharacters } from './scoringEvidence';
import { hasTimedSessionExpired, timedSessionRemainingMs } from './timer';
import { PassagePreview } from './PassagePreview';
import { passageLengthStats } from './customPassages';
import { useModalDialog } from './useModalDialog';
import { MistakeReviewSection } from './MistakeReportView';
import { durationLabel } from './copy';
import { ExamConfigurationSummary } from './ExamConfigurationSummary';
import { CandidateGuide } from './CandidateGuide';
declare const __BUILD_ID__:string;
import { AnalyticsPanel,DataTools,GenerationPanel,PassageManager,PerformanceDashboard,TrainingPlanPanel } from './Phase3';
import { unifyRecords } from './analytics';
import { deleteCustomPassage,readCustomPassages,readPlanCompletions,saveCustomPassage,savePlanCompletion,clearUserData,type CustomPassage,type PlanCompletion } from './storage';

type Page = 'Dashboard' | 'Typing Practice' | 'Timed Tests' | 'Exam Simulation' | 'Accuracy Practice' | 'Targeted Drills' | 'Endurance Training' | 'Passage Library' | 'Practice History' | 'Settings' | 'Analytics' | 'Training Plan' | 'Custom Passages' | 'AI Passage Lab';
const pageRoutes: Record<Page, string> = {
  Dashboard: 'dashboard',
  'Typing Practice': 'practice',
  'Timed Tests': 'timed',
  'Exam Simulation': 'exam',
  'Accuracy Practice': 'accuracy',
  'Targeted Drills': 'drills',
  'Endurance Training': 'endurance',
  'Passage Library': 'library',
  'Practice History': 'history',
  Settings: 'settings',
  Analytics: 'analytics',
  'Training Plan': 'training-plan',
  'Custom Passages': 'custom-passages',
  'AI Passage Lab': 'ai-lab',
};
const hashRoutes = new Map(Object.entries(pageRoutes).map(([name, slug]) => [`#/${slug}`, name as Page]));
function pageFromHash(hash = window.location.hash): Page | null {
  return hashRoutes.get(hash.trim().toLowerCase().replace(/\/+$/u, '')) ?? null;
}
const nav: Array<{ name: Page; mark: string }> = [
  { name: 'Dashboard', mark: '⌂' }, { name: 'Typing Practice', mark: '⌨' }, { name: 'Timed Tests', mark: '◷' },
  { name: 'Passage Library', mark: '▤' }, { name: 'Practice History', mark: '◴' }, { name: 'Settings', mark: '⚙' },
];
const durations = [1, 5, 10, 15, 20, 30];
nav.splice(3, 0, { name: 'Exam Simulation', mark: 'E' }, { name: 'Accuracy Practice', mark: 'A' }, { name: 'Targeted Drills', mark: 'D' }, { name: 'Endurance Training', mark: 'T' });
nav.splice(8,0,{name:'Analytics',mark:'G'},{name:'Training Plan',mark:'P'},{name:'Custom Passages',mark:'C'},{name:'AI Passage Lab',mark:'AI'});

export default function App() {
  const [page, setPage] = useState<Page>(() => pageFromHash() ?? 'Dashboard');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [examRecords, setExamRecords] = useState<StoredExam[]>([]);
  const [customPassages,setCustomPassages]=useState<CustomPassage[]>([]);const [planCompletions,setPlanCompletions]=useState<PlanCompletion[]>([]);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [notice, setNotice] = useState('');
  const [updateWaiting,setUpdateWaiting]=useState(false);
  const [mobileNavOpen,setMobileNavOpen]=useState(false);
  const [phase2Active,setPhase2Active]=useState(false);const handlePhase2Busy=useCallback((busy:boolean)=>setPhase2Active(busy),[]);
  const [selected, setSelected] = useState<Passage | null>(null);
  const [previewPassage, setPreviewPassage] = useState<Passage | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [sourcePassage, setSourcePassage] = useState<Passage | null>(null);
  const [categoryFilter, setCategoryFilter] = useState(settings.defaultCategory);
  const [difficultyFilter, setDifficultyFilter] = useState(settings.defaultDifficulty);
  const [lengthFilter, setLengthFilter] = useState('All lengths');
  const [sourceFilter, setSourceFilter] = useState<PassageSourceFilter>('All');
  const [active, setActive] = useState(false);
  const [answer, setAnswer] = useState('');
  const [typingLedger, setTypingLedger] = useState<TypingLedger>(emptyTypingLedger);
  const editingActionsRef = useRef({ backspaceActions:0, deleteActions:0, invalidKeyActions:0 });
  const scoringProfileRef = useRef<ScoringProfile>(noPenaltyProfile);
  const sessionPoolRef = useRef<Passage[]>(passages);
  const hardCopyRef = useRef(false);
  const [hardCopySession, setHardCopySession] = useState(false);
  const [duration, setDuration] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const pausedAtRef = useRef<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [allowPause, setAllowPause] = useState(true);
  const [result, setResult] = useState<Session | null>(null);
  const finalized = useRef(false);
  const typingRef = useRef<HTMLTextAreaElement>(null);
  const editRangeRef = useRef<TextEdit | null>(null);
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [todayLabel] = useState(() => new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date()));

  const finish = useCallback((mode: 'Practice' | 'Timed test' = duration ? 'Timed test' : 'Practice', reason: Session['completionReason'] = 'manual', answerOverride?: string, ledgerOverride?: TypingLedger) => {
    if (!selected || finalized.current) return;
    finalized.current = true;
    const actualStart = startedAtRef.current;
    const stopAt = pausedAtRef.current ?? Date.now();
    const seconds = actualStart !== null ? (duration ? Math.min(stopAt - actualStart, duration * 60_000) / 1000 : (stopAt - actualStart) / 1000) : 0;
    const finalAnswer = answerOverride ?? answer;
    const finalLedger = withCanonicalBackspaceActions(reconcileTypingLedger(selected.text, answerOverride ?? answer, ledgerOverride ?? typingLedger), editingActionsRef.current.backspaceActions);
    const firstPassageLength = selected.passageBoundaries?.[0]?.end;
    const timedContinuous = duration > 0 && firstPassageLength !== undefined;
    const m = calculateMetrics(selected.text, finalAnswer, seconds, finalLedger, true, timedContinuous ? firstPassageLength : undefined);
    const { evidence, mistakeAnalysis } = buildScoringEvidence(selected.text, finalAnswer, finalLedger, { correctedMistakes:m.correctedMistakes, backspaceActions:m.backspaceActions ?? 0, deletedCharacters:m.deletedCharacters ?? 0, invalidKeyActions:editingActionsRef.current.invalidKeyActions }, timedContinuous ? { referenceCharacters: timedAttemptReferenceCharacters(selected.text.length, seconds) } : undefined);
    const scoringProfile = { ...scoringProfileRef.current };
    const score = scorePractice(evidence, scoringProfile);
    const saved: Session = { ...m, id: crypto.randomUUID(), passageId: selected.id, passageTitle: selected.title, passageTextSnapshot:selected.text, answer: finalAnswer, mode, completionReason: reason, completedAt: new Date().toISOString(), duration: m.activeSeconds, scoringProfile, score, mistakeAnalysis, provenance: currentProvenance(), hardCopy: hardCopyRef.current, trainingSnapshot: { targetWpm: settings.targetWpm, targetAccuracy: settings.targetAccuracy, feedback: settings.feedback }, editing: { backspaceActions: m.backspaceActions ?? 0, deleteActions: editingActionsRef.current.deleteActions, invalidKeyActions: editingActionsRef.current.invalidKeyActions, deletedCharacters: m.deletedCharacters ?? 0, selectionReplacements: m.selectionReplacements ?? 0, undoActions: 0, redoActions: 0 } };
    setResult(saved); setActive(false); setPreviewPassage(null); requestAnimationFrame(() => window.scrollTo(0, 0));
    saveSession(saved).then((wasSaved) => { if (wasSaved) setSessions((items) => [saved, ...items]); }).catch(() => setNotice('Result is shown, but local history could not be saved. Check browser storage permissions.'));
  }, [selected, duration, answer, typingLedger, settings.targetWpm, settings.targetAccuracy, settings.feedback]);

  const refreshData=useCallback(()=>{void Promise.all([readSessions(),readExams(),readCustomPassages(),readPlanCompletions()]).then(([a,b,c,d])=>{setSessions(a);setExamRecords(b);setCustomPassages(c);setPlanCompletions(d);setSettings(loadSettings());}).catch(()=>setNotice('Some local preparation data could not be opened. Check browser storage permissions.'));},[]);
  useEffect(() => { refreshData(); }, [refreshData]);
  useEffect(() => { if (page === 'Dashboard' || page === 'Analytics' || page === 'Practice History' || page === 'Training Plan') refreshData(); }, [page, refreshData]);
  useEffect(()=>{if(!('serviceWorker'in navigator))return;let disposed=false;void navigator.serviceWorker.register(`/sw.js?build=${encodeURIComponent(__BUILD_ID__)}`).then((registration)=>{if(disposed)return;if(registration.waiting&&navigator.serviceWorker.controller)setUpdateWaiting(true);registration.addEventListener('updatefound',()=>{const worker=registration.installing;if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller&&!disposed)setUpdateWaiting(true);});});}).catch((e)=>setNotice(`Offline support could not be enabled (${e instanceof Error?e.message:'registration failed'}). Online practice remains available.`));return()=>{disposed=true;};},[]);
  useEffect(() => {
    if (startedAt === null || paused || result) return;
    const tick = () => {
      const seconds = (Date.now() - startedAt) / 1000;
      setElapsed(seconds);
      if (hasTimedSessionExpired(startedAt, Date.now(), duration)) finish('Timed test', 'timer-expired');
    };
    tick(); const id = window.setInterval(tick, 1000);
    const expiryId = duration > 0 ? window.setTimeout(() => finish('Timed test', 'timer-expired'), timedSessionRemainingMs(startedAt, Date.now(), duration)) : null;
    return () => { window.clearInterval(id); if (expiryId !== null) window.clearTimeout(expiryId); };
  }, [startedAt, paused, result, duration, finish]);

  const metric = useMemo(() => calculateMetrics(selected?.text.slice(0, Math.min(selected.text.length, answer.length + 128)) ?? '', answer, elapsed, typingLedger), [selected, answer, elapsed, typingLedger]);
  const passageMeta=useMemo(()=>new Map([...passages,...customPassages].map((p)=>[p.id,{category:p.category,difficulty:p.difficulty}])),[customPassages]);
  const analyticsRecords=useMemo(()=>unifyRecords(sessions,examRecords,passageMeta),[sessions,examRecords,passageMeta]);
  const recurringWeaknesses=useMemo(()=>{const map=new Map<string,{kind:string;label:string;errors:number;opportunities:number}>();for(const r of examRecords){if(r.status!=='completed')continue;for(const item of (r.weaknessSummary ?? []) as Array<{kind?:string;label?:string;errors?:number;opportunities?:number;confidence?:string}>){if(item.confidence!=='recurring'||!item.label||!item.kind)continue;const key=`${item.kind}:${item.label}`,x=map.get(key)??{kind:item.kind,label:item.label,errors:0,opportunities:0};x.errors+=item.errors??0;x.opportunities+=item.opportunities??0;map.set(key,x);}}return [...map.values()].map((x)=>({...x,rate:x.opportunities?x.errors/x.opportunities*100:0})).sort((a,b)=>b.rate-a.rate||b.opportunities-a.opportunities);},[examRecords]);
  const allPassages = useMemo(() => [...passages, ...customPassages], [customPassages]);
  const allCategories = useMemo(() => [...new Set(allPassages.map((item) => item.category))], [allPassages]);
  const filtered = useMemo(() => filterPassages(categoryFilter, difficultyFilter, lengthFilter, sourceFilter, allPassages), [categoryFilter, difficultyFilter, lengthFilter, sourceFilter, allPassages]);

  function begin(passage: Passage, minutes: number, profile: ScoringProfile = minutes ? standardProfile : noPenaltyProfile, pool: Passage[] = passages, policy: { allowPause?: boolean; hardCopy?: boolean } = { allowPause: true }) {
    hardCopyRef.current = policy.hardCopy === true; setHardCopySession(policy.hardCopy === true);
    scoringProfileRef.current = { ...profile }; sessionPoolRef.current = pool; editingActionsRef.current = { backspaceActions:0, deleteActions:0, invalidKeyActions:0 }; const run = minutes ? buildContinuousPassage(passage, pool) : { ...passage, text: keyboardFriendlyPracticeText(passage.text) };
    setSourcePassage(passage); setPreviewPassage(null); setSelected(run); setDuration(minutes); setAllowPause(policy.allowPause !== false); setAnswer(''); setTypingLedger(emptyTypingLedger); editRangeRef.current = null; setElapsed(0); setStartedAt(null); startedAtRef.current = null; pausedAtRef.current = null; setPaused(false); setResult(null); setActive(true); finalized.current = false;
    goPage(minutes ? 'Timed Tests' : 'Typing Practice');
    requestAnimationFrame(() => { window.scrollTo(0, 0); typingRef.current?.focus({ preventScroll: true }); });
  }
  function restart() { if (sourcePassage) begin(sourcePassage, duration, scoringProfileRef.current, sessionPoolRef.current, { allowPause, hardCopy: hardCopyRef.current }); }
  function handleAnswer(next: string) {
    if (startedAtRef.current === null) { startedAtRef.current = Date.now() - elapsed * 1000; setStartedAt(startedAtRef.current); }
    const nextLedger = applyAnswerEdit(answer, next, selected?.text.slice(0, Math.min(selected.text.length, next.length + 128)) ?? '', typingLedger, editRangeRef.current ?? undefined);
    editRangeRef.current = null;
    setTypingLedger(nextLedger);
    setAnswer(next);
    if (selected && duration > 0 && next.length >= selected.text.length) window.setTimeout(() => finish('Timed test', 'content-complete', next, nextLedger), 0);
    else if (selected && duration === 0 && [...next].length >= [...selected.text].length && next === selected.text) window.setTimeout(() => finish('Practice', 'passage-complete', next, nextLedger), 0);
  }
  function changeSettings(patch: Partial<Settings>) {
    const updated = { ...settings, ...patch, targetMigrationPending: patch.targetMigrationPending ?? (patch.targetWpm !== undefined ? false : settings.targetMigrationPending) }; setSettings(updated);
    try { persistSettings(updated); } catch { setNotice('Settings could not be saved to local storage.'); }
  }
  useEffect(() => { window.scrollTo(0, 0); }, [page]);
  function goPage(next: Page) {
    const nextHash = `#/${pageRoutes[next]}`;
    if (window.location.hash !== nextHash) window.location.hash = nextHash;
    setPage(next);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const onHashChange = () => {
      const next = pageFromHash();
      if (next) setPage(next);
      else if (!window.location.hash || window.location.hash === '#') setPage('Dashboard');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return <div className="shell">
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <aside className={`sidebar${mobileNavOpen ? ' mobile-open' : ''}`} onKeyDown={(event)=>{if(event.key==='Escape')setMobileNavOpen(false);}}>
      <a className="brand" href="#/dashboard" onClick={(e) => { e.preventDefault(); goPage('Dashboard'); }} title="TestType — Typing Exam Simulator. Practice under pressure. Improve with precision."><span className="brand-icon" aria-hidden="true">T<span>.</span></span><span><strong>TestType</strong><small>Typing Exam Simulator</small></span></a>
      <button className="mobile-menu-toggle" type="button" aria-controls="main-navigation" aria-expanded={mobileNavOpen} onClick={()=>setMobileNavOpen((open)=>!open)}>{mobileNavOpen?'Close menu':'Menu'}</button>
      <div className="nav-label">WORKSPACE</div>
      <nav id="main-navigation" aria-label="Main navigation" onKeyDown={(event)=>{if(event.key==='Escape')setMobileNavOpen(false);}}>{nav.map(({ name, mark }, index) => <Fragment key={name}>{index === 0 && <div className="nav-section-label" aria-hidden="true">Practice</div>}{index === 3 && <div className="nav-section-label" aria-hidden="true">Exam &amp; skills</div>}{index === 8 && <div className="nav-section-label" aria-hidden="true">Library &amp; insights</div>}{index === 12 && <div className="nav-section-label" aria-hidden="true">History &amp; settings</div>}<button type="button" aria-current={page === name ? 'page' : undefined} className={`nav-item ${page === name ? 'selected' : ''}`} onClick={() => { if (active && allowPause && startedAtRef.current !== null) { pausedAtRef.current = Date.now(); setElapsed((pausedAtRef.current - startedAtRef.current) / 1000); setPaused(true); } setResult(null); setPreviewPassage(null); goPage(name); setMobileNavOpen(false); }}><span className="nav-mark" aria-hidden="true">{mark}</span>{name}{name === 'Timed Tests' && <span className="nav-arrow" aria-hidden="true">&rsaquo;</span>}</button></Fragment>)}</nav>
      <div className="sidebar-bottom"><div className="target-card"><div className="target-overline">YOUR DAILY TARGET</div><div className="target-reading">{settings.targetWpm}<span> WPM</span></div><div className="target-track"><span style={{ width: `${Math.min(100, settings.targetWpm / 75 * 100)}%` }} /></div><div className="target-foot">{settings.targetAccuracy}% accuracy</div></div><div className="sidebar-foot"><span className="status-dot" />All progress saved locally</div></div>
    </aside>
    <main className="main" id="main-content" tabIndex={-1}>
      <header className="topbar"><div className="crumb">PREPARATION <span>/</span> {page.toUpperCase()}</div><div className="top-actions"><button className="guide-button" type="button" aria-label="Open candidate guide" onClick={() => setGuideOpen(true)}>Guide</button>{updateWaiting&&!active&&!phase2Active&&<button className="update-available" onClick={()=>{const onChange=()=>window.location.reload();navigator.serviceWorker.addEventListener('controllerchange',onChange,{once:true});void navigator.serviceWorker.getRegistration().then((r)=>r?.waiting?.postMessage({type:'SKIP_WAITING'}));}}>Update available · reload safely</button>}<span className="today-label">{todayLabel}</span><div className="avatar" aria-hidden="true">Y</div></div></header>
      {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
      {page === 'Dashboard' && <PerformanceDashboard records={analyticsRecords} settings={settings} weaknesses={recurringWeaknesses} onPage={(p)=>goPage(p as Page)} onOpenGuide={() => setGuideOpen(true)} />}
      {page === 'Passage Library' && <Library filtered={filtered} category={categoryFilter} difficulty={difficultyFilter} length={lengthFilter} source={sourceFilter} categoryOptions={allCategories} setCategory={setCategoryFilter} setDifficulty={setDifficultyFilter} setLength={setLengthFilter} setSource={setSourceFilter} visible={filtersVisible} setVisible={setFiltersVisible} onOpen={setPreviewPassage} />}
      {(page === 'Typing Practice' || page === 'Timed Tests') && <>{active && selected ? <TypingScreen passage={selected} answer={answer} duration={duration} elapsed={elapsed} paused={paused} hasStarted={startedAt !== null} allowPause={allowPause} hardCopy={hardCopySession} metrics={metric} settings={settings} inputRef={typingRef} editRangeRef={editRangeRef} onAnswer={handleAnswer} onEditKey={(key,repeat)=>{if(key==='Backspace'&&!repeat)editingActionsRef.current.backspaceActions++;if(key==='Delete'&&!repeat)editingActionsRef.current.deleteActions++;if(/^F(?:[1-9]|1[0-2])$/u.test(key)&&!repeat)editingActionsRef.current.invalidKeyActions++;}} onPause={() => { if (paused && pausedAtRef.current !== null && startedAtRef.current !== null) { startedAtRef.current += Date.now() - pausedAtRef.current; setStartedAt(startedAtRef.current); pausedAtRef.current = null; setPaused(false); } else if (startedAtRef.current !== null) { pausedAtRef.current = Date.now(); setElapsed((pausedAtRef.current - startedAtRef.current) / 1000); setPaused(true); } }} onFinish={() => finish(duration ? 'Timed test' : 'Practice', 'manual')} onRestart={restart} /> : result ? <Result session={result} onRestart={restart} onRecalculated={(next) => setResult(next)} onRefresh={refreshData} onLibrary={() => { setResult(null); goPage('Passage Library'); }} /> : <StartTest key={page} page={page} settings={settings} customPassages={customPassages} onStart={begin} onLibrary={() => goPage('Passage Library')} onCustomPassages={() => goPage('Custom Passages')} />}</>}
      {page === 'Practice History' && <History sessions={sessions} exams={examRecords} onRefresh={refreshData} />}
       {page === 'Analytics'&&<><AnalyticsPanel records={analyticsRecords} categories={[...new Set([...passages,...customPassages].map((p)=>p.category))]}/><Phase5Analytics records={analyticsRecords}/></>}
      {page === 'Training Plan'&&<TrainingPlanPanel settings={settings} records={analyticsRecords} weaknesses={recurringWeaknesses} completions={planCompletions} onSettings={changeSettings} onRegenerate={refreshData} onPage={(p)=>goPage(p as Page)} onComplete={(a,date)=>{const value:PlanCompletion={id:`${date}|${a.id}`,activityId:a.id,date,completedAt:new Date().toISOString()};void savePlanCompletion(value).then((added)=>{if(added)setPlanCompletions((x)=>[...x,value]);}).catch(()=>setNotice('Plan completion could not be saved.'));}}/>}
      {page === 'Custom Passages'&&<PassageManager builtin={passages} custom={customPassages} recentIds={analyticsRecords.slice(0,12).map((r)=>r.passageId)} onSave={async(p)=>{await saveCustomPassage(p);setCustomPassages(await readCustomPassages());}} onDelete={async(id)=>{await deleteCustomPassage(id);setCustomPassages(await readCustomPassages());}} onStart={(p,minutes,hardCopy)=>begin(p,minutes,minutes ? standardProfile : noPenaltyProfile, hardCopy ? allPassages.filter(isHardCopy) : allPassages, { allowPause: true, hardCopy })}/>}
      {page === 'AI Passage Lab'&&<GenerationPanel onSave={async(p)=>{await saveCustomPassage(p);setCustomPassages(await readCustomPassages());}}/>}
      {page === 'Settings' && <><div className="content"><section className="settings-card settings-backup-entry" aria-labelledby="settings-backup-entry-title"><div className="settings-section"><div><h2 id="settings-backup-entry-title">Backup &amp; restore</h2><p>Your history lives only in this browser. Download a backup or restore a previous file.</p></div><div className="settings-fields"><button type="button" onClick={() => document.getElementById('backup-restore')?.scrollIntoView({ block: 'start' })}>Open Backup &amp; restore</button></div></div></section></div><SettingsPanel settings={settings} onChange={changeSettings} /><Phase5Settings settings={settings} onChange={changeSettings}/><div className="content"><DataTools records={analyticsRecords} settings={settings} onSettings={changeSettings} onRestore={refreshData} onDelete={async()=>{await clearUserData();setSessions([]);setExamRecords([]);setCustomPassages([]);setPlanCompletions([]);setSettings(loadSettings());}}/></div></>}
      {page === 'Exam Simulation' && <Phase2 mode="exam" targetWpm={settings.targetWpm} targetAccuracy={settings.targetAccuracy} feedback={settings.feedback} customPassages={customPassages} onCustomPassages={() => goPage('Custom Passages')} onBusyChange={handlePhase2Busy} onExit={() => goPage('Dashboard')} />}
      {page === 'Accuracy Practice' && <Phase2 mode="accuracy" targetWpm={settings.targetWpm} targetAccuracy={settings.targetAccuracy} feedback={settings.feedback} customPassages={customPassages} onCustomPassages={() => goPage('Custom Passages')} onBusyChange={handlePhase2Busy} onExit={() => goPage('Dashboard')} />}
      {page === 'Targeted Drills' && <Phase2 mode="drill" targetWpm={settings.targetWpm} targetAccuracy={settings.targetAccuracy} feedback={settings.feedback} customPassages={customPassages} onCustomPassages={() => goPage('Custom Passages')} onBusyChange={handlePhase2Busy} onExit={() => goPage('Dashboard')} />}
      {page === 'Endurance Training' && <Phase2 mode="endurance" targetWpm={settings.targetWpm} targetAccuracy={settings.targetAccuracy} feedback={settings.feedback} customPassages={customPassages} onCustomPassages={() => goPage('Custom Passages')} onBusyChange={handlePhase2Busy} onExit={() => goPage('Dashboard')} />}
      {previewPassage && page === 'Passage Library' && <PassageModal passage={previewPassage} onClose={() => setPreviewPassage(null)} onStart={(minutes, hardCopy) => { const p = previewPassage; setPreviewPassage(null); begin(p, minutes, minutes ? standardProfile : noPenaltyProfile, hardCopy ? [p, ...allPassages.filter((item) => item.id !== p.id && isHardCopy(item))] : [p, ...allPassages.filter((item) => item.id !== p.id)], { allowPause: true, hardCopy }); }} settings={settings} />}
      <CandidateGuide open={guideOpen} onClose={() => setGuideOpen(false)} />
    </main>
  </div>;
}

function Library({ filtered, category, difficulty, length, source, categoryOptions, setCategory, setDifficulty, setLength, setSource, visible, setVisible, onOpen }: { filtered: Passage[]; category: string; difficulty: string; length: string; source: PassageSourceFilter; categoryOptions: string[]; setCategory: (v: string) => void; setDifficulty: (v: string) => void; setLength: (v: string) => void; setSource: (v: PassageSourceFilter) => void; visible: boolean; setVisible: (v: boolean) => void; onOpen: (p: Passage) => void }) {
  const PAGE_SIZE = 24;
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const matching = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return filtered;
    return filtered.filter((p) => `${p.title} ${p.category} ${p.difficulty} ${passageTier(p)} ${p.hardCopy ? 'hard copy' : 'on-screen'} ${p.text}`.toLowerCase().includes(needle));
  }, [filtered, query]);
  const pageCount = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const visiblePassages = matching.slice(startIndex, startIndex + PAGE_SIZE);
  const endIndex = Math.min(startIndex + PAGE_SIZE, matching.length);
  return <div className="content"><div className="page-title"><div><div className="eyebrow muted">1,000 ORIGINAL SYNTHETIC PRACTICE PASSAGES · FOUR LENGTH TIERS</div><h1>Passage library</h1><p>Purposeful material for speed, accuracy, and focus. All passages are synthetic practice material, not official exam questions.</p></div><button className="outline-btn filter-toggle" onClick={() => setVisible(!visible)}>☷ &nbsp; Filters</button></div><div className="library-search"><label>Search passages<input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Search title, category, or passage text" aria-label="Search passages" /></label></div><div className={`filter-bar ${visible ? 'show' : ''}`}><label>Category<select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}><option>All</option>{categoryOptions.map((c) => <option key={c}>{c}</option>)}</select></label><label>Difficulty<select value={difficulty} onChange={(e) => { setDifficulty(e.target.value); setPage(1); }}><option>All</option>{['Intermediate','Advanced','Expert'].map((d) => <option key={d}>{d}</option>)}</select></label><label>Passage length<select value={length} onChange={(e) => { setLength(e.target.value); setPage(1); }}>{['All lengths','Very Short','Short','Medium','Long'].map((d) => <option key={d}>{d}</option>)}</select></label><label>Passage source<select aria-label="Hard copy filter" value={source} onChange={(e) => { setSource(e.target.value as PassageSourceFilter); setPage(1); }}><option value="All">All passages</option><option value="On-Screen">On-Screen</option><option value="Hard Copy">Hard Copy</option></select></label><div className="results-count">{matching.length.toLocaleString('en-US')} {matching.length === 1 ? 'passage' : 'passages'}</div></div>{matching.length > 0 && <div className="library-pagination"><span role="status">Showing {startIndex + 1}–{endIndex} of {matching.length.toLocaleString('en-US')}</span><div className="library-pages"><button type="button" onClick={() => setPage(currentPage - 1)} disabled={currentPage === 1}>← Previous</button><span>Page {currentPage} of {pageCount}</span><button type="button" onClick={() => setPage(currentPage + 1)} disabled={currentPage === pageCount}>Next →</button></div></div>}<div className="passage-grid">{visiblePassages.map((p) => { const excerpt = p.text.replace(/\s+/g, ' ').trim(); const short = excerpt.length > 170 ? `${excerpt.slice(0, 170).trimEnd()}…` : excerpt; return <button className="passage-card" key={p.id} onClick={() => onOpen(p)}><div className="passage-card-top"><span className="passage-category">{p.category}</span><span className="passage-tier">{passageTier(p)}</span>{isHardCopy(p) && <span className="hardcopy-badge">Hard Copy</span>}<span className={`difficulty ${p.difficulty.toLowerCase()}`}>{p.difficulty}</span></div><h3>{p.title}</h3><p>{short}</p><div className="passage-card-foot"><span>{passageLengthStats(p.text).characters} characters</span><span>Preview &nbsp;→</span></div></button>; })}</div>{!matching.length && <div className="empty-state"><strong>No passages match those filters or search.</strong><p>Try a different category, difficulty, or search term.</p></div>}</div>;
}

function PassageModal({ passage, onClose, onStart, settings }: { passage: Passage; onClose: () => void; onStart: (minutes: number, hardCopy: boolean) => void; settings: Settings }) {
  const [mins, setMins] = useState(settings.defaultDuration);
  const [mode, setMode] = useState<'on-screen' | 'hard-copy'>(isHardCopy(passage) ? 'hard-copy' : 'on-screen');
  const dialogRef = useRef<HTMLElement>(null);
  useModalDialog(dialogRef, onClose);
  return <div className="modal-backdrop" onClick={onClose}><section ref={dialogRef} tabIndex={-1} className="passage-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={onClose} aria-label="Close preview">×</button><div className="eyebrow muted">{passage.category} · {passage.difficulty} · {passageTier(passage)} · {isHardCopy(passage) ? 'Hard Copy passage' : 'On-Screen passage'} · Synthetic practice material</div><h2 id="modal-title">{passage.title}</h2><PassagePreview passage={passage} targetWpm={settings.targetWpm} /><p className="length-hint">{mins > 0 ? 'Timed practice starts with this passage, then continues through unique passages in the full 1,000-passage library. It stops at the timer limit or when the available material is exhausted.' : 'Normal practice uses this passage only. The timer stays at zero and errors are shown for learning.'}</p><div className="modal-actions"><label>Session<select value={mins} onChange={(e) => setMins(Number(e.target.value))}><option value={0}>Normal practice</option>{durations.map((d) => <option key={d} value={d}>{durationLabel(d)} timed practice</option>)}</select></label><label>Typing mode<select aria-label="Typing mode" value={mode} onChange={(e) => setMode(e.target.value as 'on-screen' | 'hard-copy')}><option value="on-screen">Normal (On-Screen)</option><option value="hard-copy">Hard Copy</option></select></label><button className="primary-btn" onClick={() => onStart(mins, mode === 'hard-copy')}>Start session <span>→</span></button></div></section></div>;
}

function TypingScreen({ passage, answer, duration, elapsed, paused, hasStarted, allowPause, hardCopy, metrics, settings, inputRef, editRangeRef, onAnswer, onEditKey, onPause, onFinish, onRestart }: { passage: Passage & { passageBoundaries?: Array<{id:string;title:string;start:number;end:number}> }; answer: string; duration: number; elapsed: number; paused: boolean; hasStarted: boolean; allowPause: boolean; hardCopy: boolean; metrics: ReturnType<typeof calculateMetrics>; settings: Settings; inputRef: React.RefObject<HTMLTextAreaElement | null>; editRangeRef: React.RefObject<TextEdit | null>; onAnswer: (s: string) => void; onEditKey: (key:string, repeat:boolean)=>void; onPause: () => void; onFinish: () => void; onRestart: () => void }) {
  const remaining = duration ? Math.max(0, duration * 60 - elapsed) : elapsed;
  const chars = passage.text; const typed = answer;
  const windowSize = 2000;
  const [manualWindowStart, setManualWindowStart] = useState(0);
  const maximumWindowStart = Math.max(0, chars.length - windowSize);
  const windowStart = settings.feedback.referenceFollowing ? Math.min(Math.max(0, Math.floor(Math.max(0, typed.length - 400) / 800) * 800), maximumWindowStart) : Math.min(manualWindowStart, maximumWindowStart);
  const wordStart = chars.lastIndexOf(' ', Math.max(0, typed.length - 1)) + 1; const wordEndAt = chars.indexOf(' ', typed.length); const wordEnd = wordEndAt < 0 ? chars.length : wordEndAt;
  const visibleChars = chars.slice(windowStart, windowStart + windowSize);
  const currentPassageIndex = passage.passageBoundaries?.reduce((active, boundary, index) => typed.length >= boundary.start ? index : active, 0) ?? -1;
  const currentBoundary = currentPassageIndex >= 0 ? passage.passageBoundaries?.[currentPassageIndex] : undefined;
  useEffect(() => {
    if (paused) return;
    const frame = requestAnimationFrame(() => { inputRef.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); });
    return () => cancelAnimationFrame(frame);
  }, [paused, inputRef]);
  const showNewlineRule = duration === 0 ? chars.includes('\n\n') : Boolean(passage.passageBoundaries?.some((boundary) => boundary.end > windowStart && boundary.start < windowStart + windowSize));
  const windowEnd = Math.min(chars.length, windowStart + windowSize);
  const passagePosition = currentPassageIndex >= 0 ? `Passage ${currentPassageIndex + 1}${passage.passageBoundaries?.length ? ` of ${passage.passageBoundaries.length}` : ''} · ` : '';
  const referenceInfo = duration > 0 && passage.passageBoundaries?.length ? `${passagePosition}${windowStart === 0 ? `first ${windowEnd.toLocaleString('en-US')} characters` : `characters ${windowStart + 1}–${windowEnd.toLocaleString('en-US')}`}` : windowEnd < chars.length ? `characters ${windowStart + 1}–${windowEnd.toLocaleString('en-US')}` : `All ${chars.length.toLocaleString('en-US')} characters`;
  const answerAccuracy = metrics.entered ? `${metrics.accuracy.toFixed(1)}%` : 'Unavailable';
  const historicalAccuracy = metrics.entryEvents ? `${metrics.historicalAccuracy.toFixed(1)}%` : 'Unavailable';
  const values: Array<[string, string, boolean?]> = [
    ['CURRENT ANSWER CHARS', String(metrics.entered)], ['ENTRY EVENTS', String(metrics.entryEvents)],
    ['CORRECT EVENTS', String(metrics.correctEntryEvents)], ['INCORRECT EVENTS', String(metrics.incorrectEntryEvents), metrics.incorrectEntryEvents > 0],
    ['ANSWER ERRORS NOW', String(metrics.remainingMistakes), metrics.remainingMistakes > 0],
    ['CORRECTED MISTAKES', String(metrics.correctedMistakes)], ['UNCORRECTED MISTAKES', String(metrics.uncorrectedMistakes), metrics.uncorrectedMistakes > 0],
  ];
  return <div className="content typing-content"><div className="typing-topline"><div><div className="eyebrow muted">{duration ? 'TIMED PRACTICE · UNIQUE PASSAGES' : 'NORMAL PRACTICE'}{hardCopy ? ' · HARD COPY' : ' · ON-SCREEN'}</div><h1>{passage.title}</h1><span className="typing-category">{passage.category} <i>·</i> {passage.difficulty} <i>·</i> {hardCopy ? 'Hard Copy' : 'On-Screen'}</span>{currentBoundary && <span className="current-passage" data-current-passage-id={currentBoundary.id}>Passage {currentPassageIndex + 1} of {passage.passageBoundaries?.length}: {currentBoundary.title}</span>}{hardCopy && <span className="hardcopy-session-note">Hard Copy mode · type from your printed sheet. The passage stays visible on screen for reference.</span>}</div><div className="typing-controls"><button className="small-control" onClick={onRestart}>↻ Restart</button>{allowPause && <button className="small-control" onClick={onPause} disabled={!hasStarted && !paused}>{paused ? '▶ Resume' : 'Pause'}</button>}<button className="finish-btn" onClick={onFinish}>Finish session</button></div></div><div className="live-stats"><div style={{display:settings.feedback.timer?undefined:'none'}}><span>TIME {duration ? 'LEFT' : 'ELAPSED'}</span><strong className={duration && remaining < 60 ? 'urgent' : ''}>{formatTime(remaining)}</strong></div><div style={{display:settings.feedback.liveWpm?undefined:'none'}}><span>NET SPEED</span><strong>{typed.length > 0 && elapsed < 5 ? "Calculating..." : <>{metrics.netWpm.toFixed(1)} <small>WPM</small></>}</strong></div><div style={{display:settings.feedback.liveAccuracy?undefined:'none'}}><span>FINAL ANSWER ACC.</span><strong>{answerAccuracy}</strong></div><div style={{display:settings.feedback.liveAccuracy?undefined:'none'}}><span>HISTORICAL ACC.</span><strong>{historicalAccuracy}</strong></div></div><div className="typing-panel"><div className="typing-panel-head"><span>PASSAGE</span><span>TYPE THE TEXT BELOW</span><span>{referenceInfo}</span></div>{showNewlineRule && <p className="newline-rule" role="note"><span className="newline-rule-sample" aria-hidden="true">↵↵</span><span>Paragraph and passage breaks show two marks. Press <kbd>Enter</kbd> twice to add the blank line before continuing.</span></p>}{!settings.feedback.referenceFollowing && <div className="reference-navigation"><button type="button" aria-label="Previous reference text" onClick={() => { setManualWindowStart(Math.max(0, windowStart - 800)); inputRef.current?.focus(); }} disabled={windowStart === 0}>Previous text</button><button type="button" aria-label="Next reference text" onClick={() => { setManualWindowStart(Math.min(maximumWindowStart, windowStart + 800)); inputRef.current?.focus(); }} disabled={windowStart >= maximumWindowStart}>Next text</button><span>Reference navigation does not move or edit your answer.</span></div>}<div className="passage-display" style={{ fontFamily: settings.fontFamily, fontSize: `${settings.fontSize}px`, lineHeight: settings.lineSpacing }} onClick={() => inputRef.current?.focus()}>{visibleChars.split('').map((char, i) => { const absoluteIndex = windowStart + i; const has = absoluteIndex < typed.length; const good = has && typed[absoluteIndex] === char; return <span key={absoluteIndex} className={has && settings.feedback.completedTextHighlight ? good && settings.feedback.correctHighlight ? 'typed-correct' : !good && settings.feedback.incorrectHighlight ? 'typed-wrong' : 'untyped' : absoluteIndex === typed.length && settings.feedback.currentCharacterHighlight ? 'current-char' : absoluteIndex >= typed.length && absoluteIndex >= wordStart && absoluteIndex < wordEnd && settings.feedback.currentWordHighlight ? 'p5-current-word' : 'untyped'}>{char === '\n' ? <><span className="newline-mark" aria-hidden="true">↵</span><br/></> : char}</span>; })}</div><textarea ref={inputRef} className="typing-input" aria-label="Type the passage here" value={answer} onKeyDown={(e)=>onEditKey(e.key,e.repeat)} onBeforeInput={(e) => { const native = e.nativeEvent as InputEvent; editRangeRef.current = { start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd, inputType: native.inputType }; }} onChange={(e) => onAnswer(e.target.value)} onPaste={(e) => { editRangeRef.current = null; e.preventDefault(); }} onDrop={(e) => { editRangeRef.current = null; e.preventDefault(); }} disabled={paused} spellCheck={false} autoCapitalize="off" autoCorrect="off" placeholder={paused ? 'Session paused' : 'Click here and begin typing…'} /><div className="input-foot"><span><i className="live-dot"/> {paused ? 'PAUSED' : 'SESSION ACTIVE'}</span><span>Paste disabled · Backspace enabled</span></div></div><div className="metric-strip">{values.map(([label, value, error]) => <div key={label} style={{display:!settings.feedback.liveErrorCount && /ERROR|MISTAKES/u.test(label)?'none':undefined}}><span>{label}</span><strong className={error ? 'error-number' : ''}>{value}</strong></div>)}</div><p className="metric-note">Practice text uses straight keyboard quotes and apostrophes for consistent entry. Examination Simulation keeps the exact source punctuation and strict character comparison. Gross WPM uses all character entry events ÷ 5 ÷ active minutes. Net WPM adjusts gross speed by final-answer accuracy. Historical accuracy counts each character entry event.</p></div>;
}

function Result({ session, onRestart, onLibrary, onRecalculated, onRefresh }: { session: Session; onRestart: () => void; onLibrary: () => void; onRecalculated?: (next: Session) => void; onRefresh?: () => void }) {
  const [recalculated, setRecalculated] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const current = recalculated && recalculated.id === session.id && recalculated.completedAt === session.completedAt ? recalculated : session;
  const s = current;
  const reason = { 'passage-complete': 'Single passage completed', 'content-complete': 'Unique passage set completed', manual: 'Submitted manually', 'timer-expired': 'Timer expired' }[s.completionReason ?? 'manual'] ?? 'Session complete';
  const finalAccuracy = s.entered ? `${s.accuracy.toFixed(1)}%` : 'Unavailable';
  const historicalAccuracy = s.entryEvents ? `${s.historicalAccuracy.toFixed(1)}%` : 'Unavailable';
  const metrics: Array<[string, string]> = [['COMPLETION', `${s.completion.toFixed(1)}%`], ['NET WPM', s.netWpm.toFixed(1)], ['GROSS WPM', s.grossWpm.toFixed(1)], ['FINAL ANSWER ACCURACY', finalAccuracy], ['HISTORICAL ACCURACY', historicalAccuracy], ['CURRENT ANSWER CHARS', String(s.entered)], ['ENTRY EVENTS', String(s.entryEvents)], ['CORRECT ENTRY EVENTS', String(s.correctEntryEvents)], ['INCORRECT ENTRY EVENTS', String(s.incorrectEntryEvents)], ['ANSWER ERRORS NOW', String(s.remainingMistakes)], ['CORRECTED MISTAKES', String(s.correctedMistakes)], ['UNCORRECTED MISTAKES', String(s.uncorrectedMistakes)], ['ACTIVE DURATION', formatTime(s.duration)]];
  const canRecalculate = canRecalculateSession(s);
  async function recalculate() {
    if (!canRecalculate || busy) return;
    setBusy(true);
    try {
      const next = recalculateSession(s);
      await updateSession(next);
      setRecalculated(next);
      onRecalculated?.(next);
      onRefresh?.();
    } catch {
      setBusy(false);
    }
  }
  return <div className="content result-wrap"><div className="result-card"><div className="result-check">✓</div><div className="eyebrow muted">SESSION COMPLETE · {s.mode.toUpperCase()} · {s.hardCopy ? 'HARD COPY' : 'ON-SCREEN'}</div><h1>Good work. <em>Keep going.</em></h1><p>{reason} · {s.passageTitle} · {new Date(s.completedAt).toLocaleString()}{s.legacyRecord ? <> · <LegacyBadge /></> : null}</p><LegacyNotice legacyRecord={s.legacyRecord} legacyReason={s.legacyReason} canRecalculate={canRecalculate} onRecalculate={recalculate} busy={busy} />{s.presetResult ? <ExamPresetStatus status={s.presetResult.status} reasons={s.presetResult.reasons} disclaimer={s.presetResult.disclaimer} /> : s.score ? <PracticeScoreStatus profileId={s.scoringProfile?.id} score={s.score} performanceEligible={s.score.performanceEligible} completion={s.completion} mode={s.mode} /> : null}<CoreOutcomeGrid netWpm={s.netWpm} accuracy={s.accuracy} entered={s.entered} errors={s.remainingMistakes} backspaces={s.editing?.backspaceActions ?? s.backspaceActions ?? 0} seconds={s.duration} /><section className="p5-inline-result result-review"><div className="result-review-head"><h2>{s.presetResult ? `${s.presetResult.presetName} · mistake review` : 'Mistake review'}</h2></div><MistakeReviewGuide /><MistakeReviewSection analysis={s.mistakeAnalysis} correct={s.correct} incorrect={s.incorrect} accuracy={s.accuracy} /><details className="forensics-disclosure"><summary>Show Detailed Forensics</summary><div className="forensics-body"><h3>Detailed metrics</h3><div className="result-grid detailed-result-grid">{metrics.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>{s.presetResult && s.presetResult.metrics.length > 0 ? <><h3>Exam preset breakdown</h3><dl className="preset-metric-list">{s.presetResult.metrics.map((item) => <Fragment key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></Fragment>)}</dl>{s.presetResult.formula ? <p className="formula-note">{s.presetResult.formula}</p> : null}</> : null}{!s.presetResult && s.score && <><h3>{s.scoringProfile?.id === 'no-penalty' ? 'Unscored practice' : `Practice score · ${s.scoringProfile?.name ?? 'Saved profile snapshot'}`}</h3>{s.scoringProfile?.id === 'no-penalty' ? <p>No penalties were applied. This session does not have an earned performance score.</p> : <><div className="p5-result"><div className="p2-results"><div><span>Gross score</span><strong>{s.score.grossScore}</strong></div><div><span>Total deductions</span><strong>{s.score.totalDeductions.toFixed(2)}</strong></div><div><span>Final score</span><strong>{s.score.scoreAvailable === false ? 'Unavailable' : `${s.score.finalScore.toFixed(2)} / ${s.score.maximumMarks}`}</strong></div><div><span>Score percentage</span><strong>{s.score.scoreAvailable === false ? 'Unavailable' : `${s.score.scorePercentage}%`}</strong></div></div></div><h3>Score formula and penalty breakdown</h3><p>{s.score.formula}</p><ul><li>Character errors: {s.score.characterErrorDeduction.toFixed(2)}</li><li>Word errors: {s.score.wordErrorDeduction.toFixed(2)}</li><li>Typing mistakes: {s.score.typingMistakeEvents ?? 0} · {s.score.typingMistakeDeduction.toFixed(2)}</li><li>Invalid input events: {s.score.invalidInputEvents ?? 0} · included in invalid key deduction {s.score.invalidKeyDeduction.toFixed(2)}</li><li>Invalid key actions: {s.score.invalidKeyActions ?? 0}</li><li>Corrected mistakes: {s.correctedMistakes} · {s.score.correctionDeduction.toFixed(2)}</li><li>Backspace actions: {s.editing?.backspaceActions ?? 0} · {s.score.backspaceDeduction.toFixed(2)}</li><li>Deleted characters: {s.editing?.deletedCharacters ?? 0} · {s.score.deletedCharacterDeduction.toFixed(2)}</li><li>Omitted words: {s.mistakeAnalysis?.omittedWords ?? 0} · {s.score.omittedWordDeduction.toFixed(2)}</li><li>Extra words: {s.mistakeAnalysis?.extraWords ?? 0} · {s.score.extraWordDeduction.toFixed(2)}</li><li>Total deductions: {s.score.totalDeductions.toFixed(2)}</li></ul></>}</>}<p className="saved-note">✓ &nbsp;Your result has been saved to this device.</p></div></details></section><div className="result-actions"><button className="primary-btn" onClick={onRestart}>Practice again <span>→</span></button><button className="outline-btn" onClick={onLibrary}>Choose another passage</button></div></div></div>;
}

function History({ sessions, exams, onRefresh }: { sessions: Session[]; exams: StoredExam[]; onRefresh: () => void }) {
 const [filter, setFilter] = useState('All types');
 const [sourceFilter, setSourceFilter] = useState<'All sources' | 'On-Screen' | 'Hard Copy'>('All sources');
 const [selectedExam, setSelectedExam] = useState<StoredExam | null>(null);
 const [selectedSession, setSelectedSession] = useState<Session | null>(null);
 const [recalculating, setRecalculating] = useState(false);
 const sessionDialogRef = useRef<HTMLElement>(null);
 const examDialogRef = useRef<HTMLElement>(null);
 useModalDialog(sessionDialogRef, () => setSelectedSession(null), Boolean(selectedSession));
 useModalDialog(examDialogRef, () => setSelectedExam(null), Boolean(selectedExam));
 async function recalculateSessionRecord() {
  if (!selectedSession || recalculating || !canRecalculateSession(selectedSession)) return;
  setRecalculating(true);
  try { const next = recalculateSession(selectedSession); await updateSession(next); setSelectedSession(next); onRefresh(); } finally { setRecalculating(false); }
 }
 async function recalculateExamRecord() {
  if (!selectedExam || recalculating || !canRecalculateExam(selectedExam)) return;
  setRecalculating(true);
  try { const next = recalculateExam(selectedExam); await updateExam(next); setSelectedExam(next); onRefresh(); } finally { setRecalculating(false); }
 }
 const rows = [
  ...sessions.map((s) => ({ id:s.id, title:s.passageTitle, date:s.completedAt, type:s.mode === 'Practice' ? 'Normal practice' : 'Timed practice', net:s.netWpm, accuracy:s.accuracy, status:s.entered > 0 ? 'Completed' : 'Empty attempt', reason:`${s.completionReason ?? 'manual'} · ${s.scoringProfile?.id === 'no-penalty' ? 'Unscored practice' : s.scoringProfile?.name ?? 'Profile not recorded'} · deductions ${s.score?.totalDeductions.toFixed(2) ?? 'not recorded'}`, exam:undefined as StoredExam | undefined, session:s, legacy:Boolean(s.legacyRecord), legacyReason:s.legacyReason, hardCopy:s.hardCopy === true })),
   ...exams.map((r) => ({ id:r.id, title:r.passageTitle, date:r.finishedAt, type:!['completed','interrupted','empty'].includes(r.status) ? 'Unsupported examination record' : r.status === 'empty' ? 'Empty attempt' : r.status === 'interrupted' && r.mode === 'exam' ? 'Interrupted examination' : ({ exam:'Examination', accuracy:'Accuracy practice', drill:'Targeted drill', endurance:'Endurance practice' }[r.mode] ?? 'Unsupported examination record'), net:r.metrics.netWpm, accuracy:r.metrics.accuracy, status:r.status === 'interrupted' ? 'Interrupted' : r.status === 'empty' ? 'Empty attempt' : r.status === 'completed' ? 'Completed' : `Unsupported status (${r.status})`, reason:r.reason, exam:r, session:undefined as Session | undefined, legacy:Boolean(r.legacyRecord), legacyReason:r.legacyReason, hardCopy:r.hardCopy === true })),
  ].filter((r) => (filter === 'All types' || r.type === filter || filter === 'Empty attempt' && r.status === 'Empty attempt') && (sourceFilter === 'All sources' || (sourceFilter === 'Hard Copy' ? r.hardCopy : !r.hardCopy))).sort((a,b) => b.date.localeCompare(a.date));
 return <div className="content"><div className="page-title"><div><div className="eyebrow muted">YOUR LOCAL RECORD</div><h1>Practice history</h1><p>Completed and interrupted sessions, plus empty attempts, saved on this device.</p></div><div className="history-filters"><label className="history-filter">Session type<select value={filter} onChange={(e) => setFilter(e.target.value)}>{['All types','Normal practice','Timed practice','Accuracy practice','Targeted drill','Endurance practice','Examination','Interrupted examination','Empty attempt','Unsupported examination record'].map((x) => <option key={x}>{x}</option>)}</select></label><label className="history-filter">Typing source<select aria-label="History source filter" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value as 'All sources' | 'On-Screen' | 'Hard Copy')}>{['All sources','On-Screen','Hard Copy'].map((x) => <option key={x}>{x}</option>)}</select></label></div></div>{rows.length ? <div className="panel history-panel"><div className="history-head"><span>PASSAGE</span><span>DATE</span><span>MODE / STATUS</span><span>NET WPM</span><span>ACCURACY</span><span>REASON</span></div>{rows.map((r) => <div className={'history-row' + (r.status === 'Interrupted' ? ' interrupted-row' : '')} key={r.id}>{r.exam ? <button className="history-detail-open" onClick={() => setSelectedExam(r.exam!)}>{r.title} · View saved details</button> : r.session ? <button className="history-detail-open" onClick={() => setSelectedSession(r.session!)}>{r.title} · View score details</button> : <strong>{r.title}</strong>}<span>{new Date(r.date).toLocaleString()}</span><span><i className={'mode-dot' + (r.type === 'Timed practice' || r.type === 'Examination' ? ' timed' : '')}/>{r.type} · {r.status} · {r.hardCopy ? 'Hard Copy' : 'On-Screen'}{r.legacy && <> · <LegacyBadge /></>}</span><strong>{r.status === 'Completed' ? r.net.toFixed(1) : 'N/A'}</strong><strong>{r.status === 'Completed' ? `${r.accuracy.toFixed(1)}%` : 'N/A'}</strong><span>{r.reason}{r.legacy && r.legacyReason ? ` · ${r.legacyReason}` : ''}</span></div>)}</div> : <div className="panel history-empty"><div className="empty-symbol">◴</div><h2>No sessions in this view</h2><p>Completed or interrupted sessions of the selected type will appear here.</p></div>}{selectedSession && <div className="history-detail-backdrop"><section ref={sessionDialogRef} tabIndex={-1} className="history-detail" role="dialog" aria-modal="true" aria-labelledby="saved-practice-title"><button className="history-detail-close" onClick={() => setSelectedSession(null)}>Close</button><h2 id="saved-practice-title">Saved practice score details</h2><p>{selectedSession.passageTitle} · {selectedSession.mode} · {selectedSession.completionReason ?? 'manual'} · {selectedSession.hardCopy ? 'Hard Copy' : 'On-Screen'}{selectedSession.legacyRecord ? <> · <LegacyBadge /></> : null}</p><LegacyNotice legacyRecord={selectedSession.legacyRecord} legacyReason={selectedSession.legacyReason} canRecalculate={canRecalculateSession(selectedSession)} onRecalculate={recalculateSessionRecord} busy={recalculating} /><CoreOutcomeGrid netWpm={selectedSession.netWpm} accuracy={selectedSession.accuracy} entered={selectedSession.entered} errors={selectedSession.remainingMistakes} backspaces={selectedSession.editing?.backspaceActions ?? selectedSession.backspaceActions ?? 0} seconds={selectedSession.duration} /><h3>Passage reference</h3><pre>{selectedSession.passageTextSnapshot || 'Passage text was not recorded for this session.'}</pre><h3>Captured answer</h3><pre>{selectedSession.answer ?? 'Not recorded for this earlier session.'}</pre><MistakeReviewSection analysis={selectedSession.mistakeAnalysis} correct={selectedSession.correct} incorrect={selectedSession.incorrect} accuracy={selectedSession.accuracy} characterLimit={500} wordLimit={500} /><h3>Score breakdown</h3><dl><dt>Typing source</dt><dd>{selectedSession.hardCopy ? 'Hard Copy' : 'On-Screen'}</dd><dt>Scoring profile</dt><dd>{selectedSession.scoringProfile?.name ?? 'Not recorded'}</dd><dt>Final score</dt><dd>{selectedSession.scoringProfile?.id === 'no-penalty' ? 'Unscored practice' : selectedSession.score?.scoreAvailable === false ? 'Unavailable' : selectedSession.score ? `${selectedSession.score.finalScore.toFixed(2)} / ${selectedSession.score.maximumMarks}` : 'Not recorded'}</dd><dt>Character error deduction</dt><dd>{selectedSession.score?.characterErrorDeduction.toFixed(2) ?? 'Not recorded'}</dd><dt>Word error deduction</dt><dd>{selectedSession.score?.wordErrorDeduction.toFixed(2) ?? 'Not recorded'}</dd><dt>Typing mistake deduction</dt><dd>{selectedSession.score?.typingMistakeDeduction.toFixed(2) ?? 'Not recorded'}</dd><dt>Invalid input and key deduction</dt><dd>{selectedSession.score?.invalidKeyDeduction.toFixed(2) ?? 'Not recorded'}</dd><dt>Corrected mistake deduction</dt><dd>{selectedSession.score?.correctionDeduction.toFixed(2) ?? 'Not recorded'}</dd><dt>Backspace deduction</dt><dd>{selectedSession.score?.backspaceDeduction.toFixed(2) ?? 'Not recorded'}</dd><dt>Deleted character deduction</dt><dd>{selectedSession.score?.deletedCharacterDeduction.toFixed(2) ?? 'Not recorded'}</dd><dt>Omitted word deduction</dt><dd>{selectedSession.score?.omittedWordDeduction.toFixed(2) ?? 'Not recorded'}</dd><dt>Extra word deduction</dt><dd>{selectedSession.score?.extraWordDeduction.toFixed(2) ?? 'Not recorded'}</dd><dt>Total deductions</dt><dd>{selectedSession.score?.totalDeductions.toFixed(2) ?? 'Not recorded'}</dd></dl></section></div>}{selectedExam && <div className="history-detail-backdrop"><section ref={examDialogRef} tabIndex={-1} className="history-detail" role="dialog" aria-modal="true" aria-label="Saved examination detail"><button className="history-detail-close" onClick={() => setSelectedExam(null)}>Close</button><h2>Saved examination detail</h2><p>{selectedExam.passageTitle} · {selectedExam.status === 'empty' ? 'Empty attempt' : selectedExam.status === 'completed' ? 'Completed' : selectedExam.status === 'interrupted' ? 'Interrupted' : selectedExam.status} · {selectedExam.hardCopy ? 'Hard Copy' : 'On-Screen'}{selectedExam.legacyRecord ? <> · <LegacyBadge /></> : null}</p><LegacyNotice legacyRecord={selectedExam.legacyRecord} legacyReason={selectedExam.legacyReason} canRecalculate={canRecalculateExam(selectedExam)} onRecalculate={recalculateExamRecord} busy={recalculating} />{selectedExam.presetResult ? <ExamPresetStatus status={selectedExam.presetResult.status} reasons={selectedExam.presetResult.reasons} disclaimer={selectedExam.presetResult.disclaimer} /> : null}<CoreOutcomeGrid netWpm={selectedExam.metrics.netWpm} accuracy={selectedExam.metrics.accuracy} entered={selectedExam.metrics.entered} errors={selectedExam.metrics.remainingMistakes ?? selectedExam.metrics.incorrect} backspaces={selectedExam.editing?.backspaceActions ?? selectedExam.metrics.backspaceActions ?? 0} seconds={selectedExam.metrics.activeSeconds} /><dl><dt>Passage identity</dt><dd>{selectedExam.passageId}</dd><dt>Typing source</dt><dd>{selectedExam.hardCopy ? 'Hard Copy' : 'On-Screen'}</dd><dt>Session reason</dt><dd>{selectedExam.reason}</dd><dt>Active duration</dt><dd>{selectedExam.metrics.activeSeconds} seconds</dd><dt>Paused duration</dt><dd>{selectedExam.pausedSeconds !== undefined ? selectedExam.pausedSeconds + " seconds" : "Unavailable"}</dd><dt>Elapsed active plus paused</dt><dd>{selectedExam.pausedSeconds !== undefined ? selectedExam.metrics.activeSeconds + selectedExam.pausedSeconds + " seconds" : "Unavailable"}</dd><dt>Gross / net WPM</dt><dd>{selectedExam.metrics.grossWpm} / {selectedExam.metrics.netWpm}</dd><dt>Historical / final accuracy</dt><dd>{selectedExam.metrics.historicalAccuracy}% / {selectedExam.metrics.accuracy}%</dd><dt>Completion</dt><dd>{selectedExam.metrics.completion}%</dd><dt>Saved target net WPM</dt><dd>{selectedExam.targetSnapshot ? selectedExam.targetSnapshot.targetWpm : "Not recorded"}</dd><dt>Saved target accuracy</dt><dd>{selectedExam.targetSnapshot ? selectedExam.targetSnapshot.targetAccuracy + "%" : "Not recorded"}</dd><dt>Target achievement</dt><dd>{selectedExam.targetSnapshot ? selectedExam.metrics.netWpm >= selectedExam.targetSnapshot.targetWpm && selectedExam.metrics.accuracy >= selectedExam.targetSnapshot.targetAccuracy ? "Met" : "Not met" : "Unavailable"}</dd><dt>Scoring profile</dt><dd>{selectedExam.scoringProfile?.name ?? "Not recorded"}</dd><dt>Maximum / final marks</dt><dd>{selectedExam.score ? `${selectedExam.score.maximumMarks} / ${selectedExam.score.scoreAvailable === false ? "Unavailable" : selectedExam.score.finalScore}` : "Not recorded"}</dd><dt>Deduction breakdown</dt><dd>{selectedExam.score ? `Backspace ${selectedExam.score.backspaceDeduction}; ordinary ${selectedExam.score.typingMistakeDeduction}; invalid ${selectedExam.score.invalidKeyDeduction}; omitted words ${selectedExam.score.omittedWordDeduction}; extra words ${selectedExam.score.extraWordDeduction}` : "Not recorded"}</dd></dl><h3>Captured answer</h3><pre>{selectedExam.answer || "(empty)"}</pre><MistakeReviewSection analysis={selectedExam.mistakeAnalysis} correct={selectedExam.metrics.correct} incorrect={selectedExam.metrics.incorrect} accuracy={selectedExam.metrics.accuracy} characterLimit={500} wordLimit={500} /><h3>Configuration summary</h3><ExamConfigurationSummary configuration={selectedExam.configuration} /></section></div>}</div>;
}

function SettingsPanel({ settings, onChange }: { settings: Settings; onChange: (p: Partial<Settings>) => void }) { return <div className="content"><div className="page-title"><div><div className="eyebrow muted">MAKE IT YOURS</div><h1>Settings</h1><p>Your preferences stay in this browser and apply to new sessions.</p></div></div><section className="settings-card"><div className="settings-section"><div><h2>Training targets</h2><p>Practice benchmarks to guide your progress.</p></div><div className="settings-fields"><label>Target speed <div className="input-suffix"><input type="number" min="10" max="150" value={settings.targetWpm} onChange={(e) => onChange({ targetWpm: Number(e.target.value) })}/><span>WPM</span></div></label><label>Target accuracy <div className="input-suffix"><input type="number" min="50" max="100" value={settings.targetAccuracy} onChange={(e) => onChange({ targetAccuracy: Number(e.target.value) })}/><span>%</span></div></label></div></div><div className="settings-section"><div><h2>Reading comfort</h2><p>Adjust the passage display for your setup.</p></div><div className="settings-fields"><label>Font size<select value={settings.fontSize} onChange={(e) => onChange({ fontSize: Number(e.target.value) })}>{[16,18,20,22,24,28,32,36].map((x) => <option value={x} key={x}>{x} px</option>)}</select></label><label>Font family<select value={settings.fontFamily} onChange={(e) => onChange({ fontFamily: e.target.value })}>{['Georgia','Arial','Verdana','Courier New'].map((x) => <option key={x}>{x}</option>)}</select></label><label>Line spacing<select value={settings.lineSpacing} onChange={(e) => onChange({ lineSpacing: Number(e.target.value) })}>{[1.4,1.6,1.8,2,2.2,2.4].map((x) => <option value={x} key={x}>{x}</option>)}</select></label></div></div><div className="settings-section"><div><h2>Default session</h2><p>Starting choices for timed tests and the passage library.</p></div><div className="settings-fields"><label>Test duration<select value={settings.defaultDuration} onChange={(e) => onChange({ defaultDuration: Number(e.target.value) })}><option value={0}>Untimed</option>{durations.map((d) => <option key={d} value={d}>{durationLabel(d)}</option>)}</select></label><label>Default category<select value={settings.defaultCategory} onChange={(e) => onChange({ defaultCategory: e.target.value })}><option>All</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label><label>Default difficulty<select value={settings.defaultDifficulty} onChange={(e) => onChange({ defaultDifficulty: e.target.value })}>{['All','Intermediate','Advanced','Expert'].map((c) => <option key={c}>{c}</option>)}</select></label></div></div><div className="settings-saved"><span>✓</span> Changes save automatically on this device.</div></section><div className="benchmark-footnote">Benchmarks are personal training targets and are not confirmed recruitment requirements or official scoring rules.</div></div>; }
