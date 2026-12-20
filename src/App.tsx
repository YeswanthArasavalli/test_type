import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyAnswerEdit, calculateMetrics, emptyTypingLedger, formatTime, type TextEdit, type TypingLedger } from './engine';
import { buildContinuousPassage, categories, filterPassages, passages, type Passage } from './passages';
import { loadSettings, persistSettings, readExams, readSessions, saveSession, type Session, type Settings, type StoredExam } from './storage';
import './App.css';
import Phase2 from './Phase2';
declare const __BUILD_ID__:string;
import { AnalyticsPanel,DataTools,GenerationPanel,PassageManager,PerformanceDashboard,TrainingPlanPanel } from './Phase3';
import { unifyRecords } from './analytics';
import { deleteCustomPassage,readCustomPassages,readPlanCompletions,saveCustomPassage,savePlanCompletion,clearUserData,type CustomPassage,type PlanCompletion } from './storage';

type Page = 'Dashboard' | 'Typing Practice' | 'Timed Tests' | 'Exam Simulation' | 'Accuracy Practice' | 'Targeted Drills' | 'Endurance Training' | 'Passage Library' | 'Practice History' | 'Settings' | 'Analytics' | 'Training Plan' | 'Custom Passages' | 'AI Passage Lab';
const nav: Array<{ name: Page; mark: string }> = [
  { name: 'Dashboard', mark: '⌂' }, { name: 'Typing Practice', mark: '⌨' }, { name: 'Timed Tests', mark: '◷' },
  { name: 'Passage Library', mark: '▤' }, { name: 'Practice History', mark: '◴' }, { name: 'Settings', mark: '⚙' },
];
const durations = [1, 5, 10, 15, 20, 30];
nav.splice(3, 0, { name: 'Exam Simulation', mark: 'E' }, { name: 'Accuracy Practice', mark: 'A' }, { name: 'Targeted Drills', mark: 'D' }, { name: 'Endurance Training', mark: 'T' });
nav.splice(8,0,{name:'Analytics',mark:'G'},{name:'Training Plan',mark:'P'},{name:'Custom Passages',mark:'C'},{name:'AI Passage Lab',mark:'AI'});

export default function App() {
  const [page, setPage] = useState<Page>('Dashboard');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [examRecords, setExamRecords] = useState<StoredExam[]>([]);
  const [customPassages,setCustomPassages]=useState<CustomPassage[]>([]);const [planCompletions,setPlanCompletions]=useState<PlanCompletion[]>([]);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [notice, setNotice] = useState('');
  const [updateWaiting,setUpdateWaiting]=useState(false);
  const [phase2Active,setPhase2Active]=useState(false);const handlePhase2Busy=useCallback((busy:boolean)=>setPhase2Active(busy),[]);
  const [selected, setSelected] = useState<Passage | null>(null);
  const [sourcePassage, setSourcePassage] = useState<Passage | null>(null);
  const [categoryFilter, setCategoryFilter] = useState(settings.defaultCategory);
  const [difficultyFilter, setDifficultyFilter] = useState(settings.defaultDifficulty);
  const [lengthFilter, setLengthFilter] = useState('All lengths');
  const [active, setActive] = useState(false);
  const [answer, setAnswer] = useState('');
  const [typingLedger, setTypingLedger] = useState<TypingLedger>(emptyTypingLedger);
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
    const seconds = actualStart ? (duration ? Math.min(stopAt - actualStart, duration * 60_000) / 1000 : (stopAt - actualStart) / 1000) : 0;
    const finalAnswer = answerOverride ?? answer;
    const m = calculateMetrics(selected.text, finalAnswer, seconds, ledgerOverride ?? typingLedger);
    const saved: Session = { ...m, id: crypto.randomUUID(), passageId: selected.id, passageTitle: selected.title, passageTextSnapshot:selected.text, mode, completionReason: reason, completedAt: new Date().toISOString(), duration: m.activeSeconds };
    setResult(saved); setActive(false);
    saveSession(saved).then((wasSaved) => { if (wasSaved) setSessions((items) => [saved, ...items]); }).catch(() => setNotice('Result is shown, but local history could not be saved. Check browser storage permissions.'));
  }, [selected, duration, answer, typingLedger]);

  const refreshData=useCallback(()=>{void Promise.all([readSessions(),readExams(),readCustomPassages(),readPlanCompletions()]).then(([a,b,c,d])=>{setSessions(a);setExamRecords(b);setCustomPassages(c);setPlanCompletions(d);setSettings(loadSettings());}).catch(()=>setNotice('Some local preparation data could not be opened. Check browser storage permissions.'));},[]);
  useEffect(() => { refreshData(); }, [refreshData]);
  useEffect(() => { if (page === 'Dashboard' || page === 'Analytics' || page === 'Practice History' || page === 'Training Plan') refreshData(); }, [page, refreshData]);
  useEffect(()=>{if(!('serviceWorker'in navigator))return;let disposed=false;void navigator.serviceWorker.register(`/sw.js?build=${encodeURIComponent(__BUILD_ID__)}`).then((registration)=>{if(disposed)return;if(registration.waiting&&navigator.serviceWorker.controller)setUpdateWaiting(true);registration.addEventListener('updatefound',()=>{const worker=registration.installing;if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller&&!disposed)setUpdateWaiting(true);});});}).catch((e)=>setNotice(`Offline support could not be enabled (${e instanceof Error?e.message:'registration failed'}). Online practice remains available.`));return()=>{disposed=true;};},[]);
  useEffect(() => {
    if (!startedAt || paused || result) return;
    const tick = () => {
      const seconds = (Date.now() - startedAt) / 1000;
      setElapsed(seconds);
      if (duration > 0 && seconds >= duration * 60) finish('Timed test', 'timer-expired');
    };
    tick(); const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [startedAt, paused, result, duration, finish]);

  const metric = useMemo(() => calculateMetrics(selected?.text ?? '', answer, elapsed, typingLedger), [selected, answer, elapsed, typingLedger]);
  const passageMeta=useMemo(()=>new Map([...passages,...customPassages].map((p)=>[p.id,{category:p.category,difficulty:p.difficulty}])),[customPassages]);
  const analyticsRecords=useMemo(()=>unifyRecords(sessions,examRecords,passageMeta),[sessions,examRecords,passageMeta]);
  const recurringWeaknesses=useMemo(()=>{const map=new Map<string,{kind:string;label:string;errors:number;opportunities:number}>();for(const r of examRecords){if(r.status!=='completed')continue;for(const item of r.weaknessSummary as Array<{kind?:string;label?:string;errors?:number;opportunities?:number;confidence?:string}>){if(item.confidence!=='recurring'||!item.label||!item.kind)continue;const key=`${item.kind}:${item.label}`,x=map.get(key)??{kind:item.kind,label:item.label,errors:0,opportunities:0};x.errors+=item.errors??0;x.opportunities+=item.opportunities??0;map.set(key,x);}}return [...map.values()].map((x)=>({...x,rate:x.opportunities?x.errors/x.opportunities*100:0})).sort((a,b)=>b.rate-a.rate||b.opportunities-a.opportunities);},[examRecords]);
  const filtered = useMemo(() => filterPassages(categoryFilter, difficultyFilter, lengthFilter), [categoryFilter, difficultyFilter, lengthFilter]);

  function begin(passage: Passage, minutes: number, policy: { allowPause: boolean } = { allowPause: true }) {
    const run = minutes ? buildContinuousPassage(passage) : passage;
    setSourcePassage(passage); setSelected(run); setDuration(minutes); setAllowPause(policy.allowPause); setAnswer(''); setTypingLedger(emptyTypingLedger); editRangeRef.current = null; setElapsed(0); setStartedAt(null); startedAtRef.current = null; pausedAtRef.current = null; setPaused(false); setResult(null); setActive(true); finalized.current = false;
    setPage(minutes ? 'Timed Tests' : 'Typing Practice');
    requestAnimationFrame(() => typingRef.current?.focus());
  }
  function restart() { if (sourcePassage) begin(sourcePassage, duration, { allowPause }); }
  function handleAnswer(next: string) {
    if (!startedAtRef.current) { startedAtRef.current = Date.now() - elapsed * 1000; setStartedAt(startedAtRef.current); }
    const nextLedger = applyAnswerEdit(answer, next, selected?.text ?? '', typingLedger, editRangeRef.current ?? undefined);
    editRangeRef.current = null;
    setTypingLedger(nextLedger);
    setAnswer(next);
    if ([...next].length >= [...(selected?.text ?? '')].length && selected && next === selected.text) window.setTimeout(() => finish(duration ? 'Timed test' : 'Practice', duration ? 'content-complete' : 'passage-complete', next, nextLedger), 0);
  }
  function changeSettings(patch: Partial<Settings>) {
    const updated = { ...settings, ...patch }; setSettings(updated);
    try { persistSettings(updated); } catch { setNotice('Settings could not be saved to local storage.'); }
  }

  return <div className="shell">
    <aside className="sidebar">
      <a className="brand" href="#dashboard" onClick={(e) => { e.preventDefault(); setPage('Dashboard'); }}><span className="brand-icon">A<span>.</span></span><span><strong>TYPE / AP</strong><small>EXAM PREPARATION</small></span></a>
      <div className="nav-label">WORKSPACE</div>
      <nav aria-label="Main navigation">{nav.map(({ name, mark }) => <button key={name} className={`nav-item ${page === name ? 'selected' : ''}`} onClick={() => { if (active && allowPause && startedAtRef.current) { pausedAtRef.current = Date.now(); setElapsed((pausedAtRef.current - startedAtRef.current) / 1000); setPaused(true); } setResult(null); setPage(name); }}><span className="nav-mark">{mark}</span>{name}{name === 'Timed Tests' && <span className="nav-arrow">›</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="target-card"><div className="target-overline">YOUR DAILY TARGET</div><div className="target-reading">{settings.targetWpm}<span> WPM</span></div><div className="target-track"><span style={{ width: `${Math.min(100, settings.targetWpm / 75 * 100)}%` }} /></div><div className="target-foot">{settings.targetAccuracy}% accuracy</div></div><div className="sidebar-foot"><span className="status-dot" />All progress saved locally</div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="crumb">PREPARATION <span>/</span> {page.toUpperCase()}</div><div className="top-actions">{updateWaiting&&!active&&!phase2Active&&<button className="update-available" onClick={()=>{const onChange=()=>window.location.reload();navigator.serviceWorker.addEventListener('controllerchange',onChange,{once:true});void navigator.serviceWorker.getRegistration().then((r)=>r?.waiting?.postMessage({type:'SKIP_WAITING'}));}}>Update available · reload safely</button>}<span className="today-label">{todayLabel}</span><div className="avatar">Y</div></div></header>
      {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
      {page === 'Dashboard' && <PerformanceDashboard records={analyticsRecords} settings={settings} weaknesses={recurringWeaknesses} onPage={(p)=>setPage(p as Page)} />}
      {page === 'Passage Library' && <Library filtered={filtered} category={categoryFilter} difficulty={difficultyFilter} length={lengthFilter} setCategory={setCategoryFilter} setDifficulty={setDifficultyFilter} setLength={setLengthFilter} visible={filtersVisible} setVisible={setFiltersVisible} onOpen={setSelected} />}
      {(page === 'Typing Practice' || page === 'Timed Tests') && <>{active && selected ? <TypingScreen passage={selected} answer={answer} duration={duration} elapsed={elapsed} paused={paused} hasStarted={startedAt !== null} allowPause={allowPause} metrics={metric} settings={settings} inputRef={typingRef} editRangeRef={editRangeRef} onAnswer={handleAnswer} onPause={() => { if (paused && pausedAtRef.current !== null && startedAtRef.current !== null) { startedAtRef.current += Date.now() - pausedAtRef.current; setStartedAt(startedAtRef.current); pausedAtRef.current = null; setPaused(false); } else if (startedAtRef.current) { pausedAtRef.current = Date.now(); setElapsed((pausedAtRef.current - startedAtRef.current) / 1000); setPaused(true); } }} onFinish={() => finish(duration ? 'Timed test' : 'Practice', 'manual')} onRestart={restart} /> : result ? <Result session={result} onRestart={restart} onLibrary={() => { setResult(null); setPage('Passage Library'); }} /> : <StartTest page={page} settings={settings} onStart={begin} onLibrary={() => setPage('Passage Library')} />}</>}
      {page === 'Practice History' && <History sessions={sessions} exams={examRecords} />}
      {page === 'Analytics'&&<AnalyticsPanel records={analyticsRecords} categories={[...new Set([...passages,...customPassages].map((p)=>p.category))]}/>}
      {page === 'Training Plan'&&<TrainingPlanPanel settings={settings} records={analyticsRecords} weaknesses={recurringWeaknesses} completions={planCompletions} onSettings={changeSettings} onRegenerate={refreshData} onPage={(p)=>setPage(p as Page)} onComplete={(a,date)=>{const value:PlanCompletion={id:`${date}|${a.id}`,activityId:a.id,date,completedAt:new Date().toISOString()};void savePlanCompletion(value).then((added)=>{if(added)setPlanCompletions((x)=>[...x,value]);}).catch(()=>setNotice('Plan completion could not be saved.'));}}/>}
      {page === 'Custom Passages'&&<PassageManager builtin={passages} custom={customPassages} recentIds={analyticsRecords.slice(0,12).map((r)=>r.passageId)} onSave={async(p)=>{await saveCustomPassage(p);setCustomPassages(await readCustomPassages());}} onDelete={async(id)=>{await deleteCustomPassage(id);setCustomPassages(await readCustomPassages());}} onStart={(p,minutes)=>begin(p,minutes)}/>}
      {page === 'AI Passage Lab'&&<GenerationPanel onSave={async(p)=>{await saveCustomPassage(p);setCustomPassages(await readCustomPassages());}}/>}
      {page === 'Settings' && <><SettingsPanel settings={settings} onChange={changeSettings} /><div className="content"><DataTools records={analyticsRecords} settings={settings} onSettings={changeSettings} onRestore={refreshData} onDelete={async()=>{await clearUserData();setSessions([]);setExamRecords([]);setCustomPassages([]);setPlanCompletions([]);setSettings(loadSettings());}}/></div></>}
      {page === 'Exam Simulation' && <Phase2 mode="exam" targetWpm={settings.targetWpm} targetAccuracy={settings.targetAccuracy} customPassages={customPassages} onBusyChange={handlePhase2Busy} onExit={() => setPage('Dashboard')} />}
      {page === 'Accuracy Practice' && <Phase2 mode="accuracy" targetWpm={settings.targetWpm} targetAccuracy={settings.targetAccuracy} customPassages={customPassages} onBusyChange={handlePhase2Busy} onExit={() => setPage('Dashboard')} />}
      {page === 'Targeted Drills' && <Phase2 mode="drill" targetWpm={settings.targetWpm} targetAccuracy={settings.targetAccuracy} customPassages={customPassages} onBusyChange={handlePhase2Busy} onExit={() => setPage('Dashboard')} />}
      {page === 'Endurance Training' && <Phase2 mode="endurance" targetWpm={settings.targetWpm} targetAccuracy={settings.targetAccuracy} customPassages={customPassages} onBusyChange={handlePhase2Busy} onExit={() => setPage('Dashboard')} />}
      {selected && page === 'Passage Library' && <PassageModal passage={selected} onClose={() => setSelected(null)} onStart={(minutes) => { const p = selected; setSelected(null); begin(p, minutes); }} settings={settings} />}
    </main>
  </div>;
}

function Library({ filtered, category, difficulty, length, setCategory, setDifficulty, setLength, visible, setVisible, onOpen }: { filtered: Passage[]; category: string; difficulty: string; length: string; setCategory: (v: string) => void; setDifficulty: (v: string) => void; setLength: (v: string) => void; visible: boolean; setVisible: (v: boolean) => void; onOpen: (p: Passage) => void }) {
  return <div className="content"><div className="page-title"><div><div className="eyebrow muted">80 ORIGINAL SYNTHETIC PRACTICE PASSAGES</div><h1>Passage library</h1><p>Purposeful material for speed, accuracy, and focus. All passages are synthetic practice material, not official exam questions.</p></div><button className="outline-btn filter-toggle" onClick={() => setVisible(!visible)}>☷ &nbsp; Filters</button></div><div className={`filter-bar ${visible ? 'show' : ''}`}><label>Category<select value={category} onChange={(e) => setCategory(e.target.value)}><option>All</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label><label>Difficulty<select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}><option>All</option>{['Intermediate','Advanced','Expert'].map((d) => <option key={d}>{d}</option>)}</select></label><label>Passage length<select value={length} onChange={(e) => setLength(e.target.value)}>{['All lengths','Short','Medium','Long'].map((d) => <option key={d}>{d}</option>)}</select></label><div className="results-count">{filtered.length} passages</div></div><div className="passage-grid">{filtered.map((p) => <button className="passage-card" key={p.id} onClick={() => onOpen(p)}><div className="passage-card-top"><span className="passage-category">{p.category}</span><span className={`difficulty ${p.difficulty.toLowerCase()}`}>{p.difficulty}</span></div><h3>{p.title}</h3><p>{p.text}</p><div className="passage-card-foot"><span>{p.text.length} characters</span><span>Preview &nbsp;→</span></div></button>)}</div>{!filtered.length && <div className="empty-state"><strong>No passages match those filters.</strong><p>Try a different category or difficulty.</p></div>}</div>;
}

function PassageModal({ passage, onClose, onStart, settings }: { passage: Passage; onClose: () => void; onStart: (minutes: number) => void; settings: Settings }) {
  const [mins, setMins] = useState(settings.defaultDuration);
  const estimate = passage.text.length / 5 / Math.max(1, settings.targetWpm) * 60;
  return <div className="modal-backdrop" onClick={onClose}><section className="passage-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={onClose} aria-label="Close preview">×</button><div className="eyebrow muted">{passage.category} · {passage.difficulty} · Synthetic practice material</div><h2 id="modal-title">{passage.title}</h2><div className="preview-meta">{passage.text.length} characters <span>·</span> estimated {Math.ceil(estimate)} sec at your target</div><div className="preview-text">{passage.text}</div>{mins > 0 && <p className="length-hint">Timed practice continues through all 50 unique passages in sequence without repeating one; it ends at the timer limit or when the full set is complete.</p>}<div className="modal-actions"><label>Session<select value={mins} onChange={(e) => setMins(Number(e.target.value))}><option value={0}>Normal practice</option>{durations.map((d) => <option key={d} value={d}>{d}-minute timed practice</option>)}</select></label><button className="primary-btn" onClick={() => onStart(mins)}>Start session <span>→</span></button></div></section></div>;
}

function StartTest({ page, settings, onStart, onLibrary }: { page: Page; settings: Settings; onStart: (p: Passage, mins: number) => void; onLibrary: () => void }) {
  const preferred = filterPassages(settings.defaultCategory, settings.defaultDifficulty)[0] ?? passages[0];
  const [passageId, setPassageId] = useState(preferred.id); const [mins, setMins] = useState(page === 'Timed Tests' ? (settings.defaultDuration || 5) : 0);
  const p = passages.find((v) => v.id === passageId) ?? passages[0];
  return <div className="content"><div className="page-title"><div><div className="eyebrow muted">{page === 'Timed Tests' ? 'CONTROLLED CONDITIONS' : 'BUILD A DAILY HABIT'}</div><h1>{page === 'Timed Tests' ? 'Timed tests' : 'Typing practice'}</h1><p>{page === 'Timed Tests' ? 'Train steady accuracy under a defined time limit.' : 'Take your time, find your rhythm, and sharpen each keystroke.'}</p></div></div><div className="start-card"><div className="start-copy"><div className="start-icon">{page === 'Timed Tests' ? '◷' : '⌨'}</div><h2>Set up your session</h2><p>Choose a passage and session length to get started.</p><label>Practice passage<select value={passageId} onChange={(e) => setPassageId(e.target.value)}>{passages.map((x) => <option value={x.id} key={x.id}>{x.title} — {x.difficulty}</option>)}</select></label><label>Session length<select value={mins} onChange={(e) => setMins(Number(e.target.value))}><option value={0}>Normal practice (untimed)</option>{durations.map((d) => <option key={d} value={d}>{d} minutes</option>)}</select></label>{mins > 0 && <p className="continuous-note">Timed practice runs through all 50 unique synthetic passages once, starting here. The same short passage is never repeated.</p>}<button className="primary-btn wide-btn" onClick={() => onStart(p, mins)}>Begin {mins ? 'timed practice' : 'practice'} <span>→</span></button><button className="text-link center-link" onClick={onLibrary}>Browse the passage library <span>→</span></button></div><div className="start-preview"><div className="preview-label">PASSAGE PREVIEW</div><div className="preview-chip">{p.category} <span>·</span> {p.difficulty}</div><h3>{p.title}</h3><p>{p.text}</p><span className="preview-count">{p.text.length} characters · synthetic practice material</span></div></div></div>;
}

function TypingScreen({ passage, answer, duration, elapsed, paused, hasStarted, allowPause, metrics, settings, inputRef, editRangeRef, onAnswer, onPause, onFinish, onRestart }: { passage: Passage; answer: string; duration: number; elapsed: number; paused: boolean; hasStarted: boolean; allowPause: boolean; metrics: ReturnType<typeof calculateMetrics>; settings: Settings; inputRef: React.RefObject<HTMLTextAreaElement | null>; editRangeRef: React.RefObject<TextEdit | null>; onAnswer: (s: string) => void; onPause: () => void; onFinish: () => void; onRestart: () => void }) {
  const remaining = duration ? Math.max(0, duration * 60 - elapsed) : elapsed;
  const chars = [...passage.text]; const typed = [...answer];
  const windowSize = 1200;
  const windowStart = Math.min(Math.max(0, Math.floor(Math.max(0, typed.length - 400) / 800) * 800), Math.max(0, chars.length - windowSize));
  const visibleChars = chars.slice(windowStart, windowStart + windowSize);
  const answerAccuracy = metrics.entered ? `${metrics.accuracy.toFixed(1)}%` : '—';
  const historicalAccuracy = metrics.entryEvents ? `${metrics.historicalAccuracy.toFixed(1)}%` : '—';
  const values: Array<[string, string, boolean?]> = [
    ['CURRENT ANSWER CHARS', String(metrics.entered)], ['ENTRY EVENTS', String(metrics.entryEvents)],
    ['CORRECT EVENTS', String(metrics.correctEntryEvents)], ['INCORRECT EVENTS', String(metrics.incorrectEntryEvents), metrics.incorrectEntryEvents > 0],
    ['ANSWER ERRORS NOW', String(metrics.remainingMistakes), metrics.remainingMistakes > 0],
    ['CORRECTED MISTAKES', String(metrics.correctedMistakes)], ['UNCORRECTED MISTAKES', String(metrics.uncorrectedMistakes), metrics.uncorrectedMistakes > 0],
  ];
  return <div className="content typing-content"><div className="typing-topline"><div><div className="eyebrow muted">{duration ? 'TIMED PRACTICE · UNIQUE PASSAGES' : 'NORMAL PRACTICE'}</div><h1>{passage.title}</h1><span className="typing-category">{passage.category} <i>·</i> {passage.difficulty}</span></div><div className="typing-controls"><button className="small-control" onClick={onRestart}>↻ Restart</button>{duration > 0 && allowPause && <button className="small-control" onClick={onPause} disabled={!hasStarted && !paused}>{paused ? '▶ Resume' : 'Ⅱ Pause'}</button>}<button className="finish-btn" onClick={onFinish}>Finish session</button></div></div><div className="live-stats"><div><span>TIME {duration ? 'LEFT' : 'ELAPSED'}</span><strong className={duration && remaining < 60 ? 'urgent' : ''}>{formatTime(remaining)}</strong></div><div><span>NET SPEED</span><strong>{metrics.netWpm.toFixed(1)} <small>WPM</small></strong></div><div><span>FINAL ANSWER ACC.</span><strong>{answerAccuracy}</strong></div><div><span>HISTORICAL ACC.</span><strong>{historicalAccuracy}</strong></div></div><div className="typing-panel"><div className="typing-panel-head"><span>PASSAGE</span><span>TYPE THE TEXT BELOW</span><span>Showing {windowStart + 1}–{Math.min(chars.length, windowStart + windowSize)} of {chars.length}</span></div><div className="passage-display" style={{ fontFamily: settings.fontFamily, fontSize: `${settings.fontSize}px`, lineHeight: settings.lineSpacing }} onClick={() => inputRef.current?.focus()}>{visibleChars.map((char, i) => { const absoluteIndex = windowStart + i; const has = absoluteIndex < typed.length; const good = has && typed[absoluteIndex] === char; return <span key={absoluteIndex} className={has ? good ? 'typed-correct' : 'typed-wrong' : absoluteIndex === typed.length ? 'current-char' : 'untyped'}>{char === '\n' ? <><span className="newline-mark">↵</span><br/></> : char}</span>; })}{typed.length > chars.length && typed.slice(chars.length).map((c, i) => <span className="typed-wrong extra-char" key={`extra${i}`}>{c}</span>)}</div><textarea ref={inputRef} className="typing-input" aria-label="Type the passage here" value={answer} onBeforeInput={(e) => { const native = e.nativeEvent as InputEvent; editRangeRef.current = { start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd, inputType: native.inputType }; }} onChange={(e) => onAnswer(e.target.value)} onPaste={(e) => { editRangeRef.current = null; e.preventDefault(); }} onDrop={(e) => { editRangeRef.current = null; e.preventDefault(); }} disabled={paused} spellCheck={false} autoCapitalize="off" autoCorrect="off" placeholder={paused ? 'Session paused' : 'Click here and begin typing…'} /><div className="input-foot"><span><i className="live-dot"/> {paused ? 'PAUSED' : 'SESSION ACTIVE'}</span><span>Paste disabled · Backspace enabled</span></div></div><div className="metric-strip">{values.map(([label, value, error]) => <div key={label}><span>{label}</span><strong className={error ? 'error-number' : ''}>{value}</strong></div>)}</div><p className="metric-note">Gross WPM uses all character entry events ÷ 5 ÷ active minutes. Net WPM adjusts gross speed by final-answer accuracy. Historical accuracy counts each character entry event. These are practice metrics, not official examination scoring.</p></div>;
}

function Result({ session, onRestart, onLibrary }: { session: Session; onRestart: () => void; onLibrary: () => void }) {
  const reason = { 'passage-complete': 'Single passage completed', 'content-complete': 'Unique passage set completed', manual: 'Submitted manually', 'timer-expired': 'Timer expired' }[session.completionReason ?? 'manual'];
  const finalAccuracy = session.entered ? `${session.accuracy.toFixed(1)}%` : '—';
  const historicalAccuracy = session.entryEvents ? `${session.historicalAccuracy.toFixed(1)}%` : '—';
  const metrics: Array<[string, string]> = [['NET WPM', session.netWpm.toFixed(1)], ['GROSS WPM', session.grossWpm.toFixed(1)], ['FINAL ANSWER ACCURACY', finalAccuracy], ['HISTORICAL ACCURACY', historicalAccuracy], ['CURRENT ANSWER CHARS', String(session.entered)], ['ENTRY EVENTS', String(session.entryEvents)], ['CORRECT ENTRY EVENTS', String(session.correctEntryEvents)], ['INCORRECT ENTRY EVENTS', String(session.incorrectEntryEvents)], ['ANSWER ERRORS NOW', String(session.remainingMistakes)], ['CORRECTED MISTAKES', String(session.correctedMistakes)], ['UNCORRECTED MISTAKES', String(session.uncorrectedMistakes)], ['ACTIVE DURATION', formatTime(session.duration)]];
  return <div className="content result-wrap"><div className="result-card"><div className="result-check">✓</div><div className="eyebrow muted">SESSION COMPLETE · {session.mode.toUpperCase()}</div><h1>Good work. <em>Keep going.</em></h1><p>{reason} · {session.passageTitle} · {new Date(session.completedAt).toLocaleString()}</p><div className="result-grid">{metrics.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div><div className="result-actions"><button className="primary-btn" onClick={onRestart}>Practice again <span>→</span></button><button className="outline-btn" onClick={onLibrary}>Choose another passage</button></div><p className="saved-note">✓ &nbsp;Your result has been saved to this device.</p></div></div>;
}

function History({ sessions, exams }: { sessions: Session[]; exams: StoredExam[] }) {
 const [filter, setFilter] = useState('All types');
 const rows = [
  ...sessions.map((s) => ({ id:s.id, title:s.passageTitle, date:s.completedAt, type:s.mode === 'Practice' ? 'Normal practice' : 'Timed practice', net:s.netWpm, accuracy:s.accuracy, status:'Completed', reason:s.completionReason ?? 'manual' })),
  ...exams.map((r) => ({ id:r.id, title:r.passageTitle, date:r.finishedAt, type:r.status === 'interrupted' ? 'Interrupted examination' : ({ exam:'Examination', accuracy:'Accuracy practice', drill:'Targeted drill', endurance:'Endurance practice' }[r.mode]), net:r.metrics.netWpm, accuracy:r.metrics.accuracy, status:r.status === 'interrupted' ? 'Interrupted' : 'Completed', reason:r.reason })),
 ].filter((r) => filter === 'All types' || r.type === filter).sort((a,b) => b.date.localeCompare(a.date));
 return <div className="content"><div className="page-title"><div><div className="eyebrow muted">YOUR LOCAL RECORD</div><h1>Practice history</h1><p>Completed and interrupted practice, training, and examination sessions saved on this device.</p></div><label className="history-filter">Session type<select value={filter} onChange={(e) => setFilter(e.target.value)}>{['All types','Normal practice','Timed practice','Accuracy practice','Targeted drill','Endurance practice','Examination','Interrupted examination'].map((x) => <option key={x}>{x}</option>)}</select></label></div>{rows.length ? <div className="panel history-panel"><div className="history-head"><span>PASSAGE</span><span>DATE</span><span>MODE / STATUS</span><span>NET WPM</span><span>ACCURACY</span><span>REASON</span></div>{rows.map((r) => <div className={'history-row' + (r.status === 'Interrupted' ? ' interrupted-row' : '')} key={r.id}><strong>{r.title}</strong><span>{new Date(r.date).toLocaleString()}</span><span><i className={'mode-dot' + (r.type === 'Timed practice' || r.type === 'Examination' ? ' timed' : '')}/>{r.type} · {r.status}</span><strong>{r.net.toFixed(1)}</strong><strong>{r.accuracy.toFixed(1)}%</strong><span>{r.reason}</span></div>)}</div> : <div className="panel history-empty"><div className="empty-symbol">◴</div><h2>No sessions in this view</h2><p>Completed or interrupted sessions of the selected type will appear here.</p></div>}</div>;
}

function SettingsPanel({ settings, onChange }: { settings: Settings; onChange: (p: Partial<Settings>) => void }) { return <div className="content"><div className="page-title"><div><div className="eyebrow muted">MAKE IT YOURS</div><h1>Settings</h1><p>Your preferences stay in this browser and apply to new sessions.</p></div></div><section className="settings-card"><div className="settings-section"><div><h2>Training targets</h2><p>Practice benchmarks to guide your progress.</p></div><div className="settings-fields"><label>Target speed <div className="input-suffix"><input type="number" min="10" max="150" value={settings.targetWpm} onChange={(e) => onChange({ targetWpm: Number(e.target.value) })}/><span>WPM</span></div></label><label>Target accuracy <div className="input-suffix"><input type="number" min="50" max="100" value={settings.targetAccuracy} onChange={(e) => onChange({ targetAccuracy: Number(e.target.value) })}/><span>%</span></div></label></div></div><div className="settings-section"><div><h2>Reading comfort</h2><p>Adjust the passage display for your setup.</p></div><div className="settings-fields"><label>Font size<select value={settings.fontSize} onChange={(e) => onChange({ fontSize: Number(e.target.value) })}>{[16,18,20,22,24,28,32,36].map((x) => <option value={x} key={x}>{x} px</option>)}</select></label><label>Font family<select value={settings.fontFamily} onChange={(e) => onChange({ fontFamily: e.target.value })}>{['Georgia','Arial','Verdana','Courier New'].map((x) => <option key={x}>{x}</option>)}</select></label><label>Line spacing<select value={settings.lineSpacing} onChange={(e) => onChange({ lineSpacing: Number(e.target.value) })}>{[1.4,1.6,1.8,2,2.2,2.4].map((x) => <option value={x} key={x}>{x}</option>)}</select></label></div></div><div className="settings-section"><div><h2>Default session</h2><p>Starting choices for timed tests and the passage library.</p></div><div className="settings-fields"><label>Test duration<select value={settings.defaultDuration} onChange={(e) => onChange({ defaultDuration: Number(e.target.value) })}><option value={0}>Untimed</option>{durations.map((d) => <option key={d} value={d}>{d} minutes</option>)}</select></label><label>Default category<select value={settings.defaultCategory} onChange={(e) => onChange({ defaultCategory: e.target.value })}><option>All</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label><label>Default difficulty<select value={settings.defaultDifficulty} onChange={(e) => onChange({ defaultDifficulty: e.target.value })}>{['All','Intermediate','Advanced','Expert'].map((c) => <option key={c}>{c}</option>)}</select></label></div></div><div className="settings-saved"><span>✓</span> Changes save automatically on this device.</div></section><div className="benchmark-footnote">Benchmarks are personal training targets and are not confirmed recruitment requirements or official scoring rules.</div></div>; }
