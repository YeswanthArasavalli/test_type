import { useMemo, useState } from 'react';
import { filterPassages, isHardCopy, passages, type Passage, type PassageSourceFilter } from './passages';
import { durationLabel } from './copy';
import { PassagePreview } from './PassagePreview';
import type { Settings } from './storage';
import './StartTest.css';
import { noPenaltyProfile, standardProfile, competitiveProfile, extremeProfile, normalizeScoringProfile, type ScoringProfile } from './scoring';

const durations = [1, 5, 10, 15, 20, 30];
const tiers = ['All lengths', 'Very Short', 'Short', 'Medium', 'Long'];
const sourceFilters: PassageSourceFilter[] = ['All', 'On-Screen', 'Hard Copy'];

export type StartOptions = { allowPause?: boolean; hardCopy?: boolean };

export default function StartTest({ page, settings, customPassages = [], onStart, onLibrary, onCustomPassages }: {
  page: 'Typing Practice' | 'Timed Tests';
  settings: Settings;
  customPassages?: Passage[];
  onStart: (passage: Passage, minutes: number, profile: ScoringProfile, pool: Passage[], options?: StartOptions) => void;
  onLibrary: () => void;
  onCustomPassages: () => void;
}) {
  const allPassages = useMemo(() => [...passages, ...customPassages], [customPassages]);
  const hardCopyPool = useMemo(() => allPassages.filter(isHardCopy), [allPassages]);
  const allCategories = useMemo(() => [...new Set(allPassages.map((item) => item.category))], [allPassages]);
  const timed = page === 'Timed Tests';
  const preferred = filterPassages(settings.defaultCategory, settings.defaultDifficulty, 'All lengths', 'All', allPassages)[0] ?? allPassages[0]!;
  const [passageId, setPassageId] = useState(preferred.id);
  const [minutes, setMinutes] = useState(timed ? (settings.defaultDuration > 0 ? settings.defaultDuration : 5) : 0);
  const [category, setCategory] = useState('All');
  const [difficulty, setDifficulty] = useState('All');
  const [length, setLength] = useState('All lengths');
  const [source, setSource] = useState<PassageSourceFilter>('All');
  const [mode, setMode] = useState<'on-screen' | 'hard-copy'>('on-screen');
  const [profileId, setProfileId] = useState(timed ? 'standard' : 'no-penalty');
  const [custom, setCustom] = useState<ScoringProfile>({ ...standardProfile, id: 'custom', name: 'Custom' });
  const hardCopy = mode === 'hard-copy';
  const hardCopyEmpty = source === 'Hard Copy' && hardCopyPool.length === 0;
  const choices = useMemo(() => filterPassages(category, difficulty, length, source, allPassages), [category, difficulty, length, source, allPassages]);
  const passage = choices.find((item) => item.id === passageId) ?? choices[0] ?? null;
  const filteredPool = passage ? [passage, ...choices.filter((item) => item.id !== passage.id)] : [];
  const filteredCharacters = filteredPool.reduce((total, item) => total + item.text.length, 0);
  const continuationPool = hardCopy ? hardCopyPool : allPassages;
  const pool = passage ? [passage, ...continuationPool.filter((item) => item.id !== passage.id)] : [];
  const activeProfile = profileId === 'standard' ? standardProfile : profileId === 'competitive' ? competitiveProfile : profileId === 'extreme' ? extremeProfile : profileId === 'custom' ? normalizeScoringProfile(custom) : noPenaltyProfile;

  const retainSelection = (next: Passage[]) => {
    if (!next.some((item) => item.id === passageId)) setPassageId(next[0]?.id ?? '');
  };
  const changeCategory = (value: string) => {
    const next = filterPassages(value, difficulty, length, source, allPassages);
    setCategory(value);
    retainSelection(next);
  };
  const changeDifficulty = (value: string) => {
    const next = filterPassages(category, value, length, source, allPassages);
    setDifficulty(value);
    retainSelection(next);
  };
  const changeLength = (value: string) => {
    const next = filterPassages(category, difficulty, value, source, allPassages);
    setLength(value);
    retainSelection(next);
  };
  const changeSource = (value: PassageSourceFilter) => {
    const next = filterPassages(category, difficulty, length, value, allPassages);
    setSource(value);
    if (value === 'Hard Copy') setMode('hard-copy');
    else if (mode === 'hard-copy') setMode('on-screen');
    retainSelection(next);
  };
  const changeMode = (value: 'on-screen' | 'hard-copy') => {
    const nextSource: PassageSourceFilter = value === 'hard-copy' ? 'Hard Copy' : source === 'Hard Copy' ? 'All' : source;
    const next = filterPassages(category, difficulty, length, nextSource, allPassages);
    setMode(value);
    setSource(nextSource);
    retainSelection(next);
  };
  const start = (selected: Passage, duration: number) => onStart(selected, timed ? duration : 0, activeProfile, pool, { allowPause: true, hardCopy });

  return <div className="content"><div className="page-title"><div>
    <div className="eyebrow muted">{timed ? 'CONTROLLED CONDITIONS' : 'BUILD A DAILY HABIT'}</div>
    <h1>{timed ? 'Timed tests' : 'Typing practice'}</h1>
    <p>{timed ? 'Train steady accuracy under a defined time limit.' : 'Take your time, find your rhythm, and sharpen each keystroke.'}</p>
  </div></div>
  <div className="start-card"><div className="start-copy">
    <div className="start-icon">{timed ? '◷' : '⌨'}</div>
    <h2>Set up your session</h2><p>{timed ? 'Choose a passage, duration, and scoring profile.' : 'Choose a passage and settle into untimed practice.'}</p>
    <div className="start-filter-grid">
      <label>Category<select aria-label="Category filter" value={category} onChange={(event) => changeCategory(event.target.value)}><option>All</option>{allCategories.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Difficulty<select aria-label="Difficulty filter" value={difficulty} onChange={(event) => changeDifficulty(event.target.value)}><option>All</option>{['Intermediate', 'Advanced', 'Expert'].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Length<select aria-label="Length filter" value={length} onChange={(event) => changeLength(event.target.value)}>{tiers.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Passage source<select aria-label="Hard copy filter" value={source} onChange={(event) => changeSource(event.target.value as PassageSourceFilter)}>{sourceFilters.map((item) => <option key={item} value={item}>{item === 'All' ? 'All passages' : item}</option>)}</select></label>
      <label>Typing mode<select aria-label="Typing mode" value={mode} onChange={(event) => changeMode(event.target.value as 'on-screen' | 'hard-copy')}><option value="on-screen">Normal (On-Screen)</option><option value="hard-copy">Hard Copy</option></select></label>
      <div className="start-results-count" role="status">{choices.length.toLocaleString('en-US')} {choices.length === 1 ? 'passage' : 'passages'} available</div>
    </div>
    {hardCopy && <p className="continuous-note start-hardcopy-note">Hard Copy mode: type from your printed sheet. The passage stays visible on screen so you can glance at it if needed.</p>}
    {choices.length > 0 ? <label>Practice passage<select aria-label="Practice passage" value={passage?.id ?? ''} onChange={(event) => setPassageId(event.target.value)}>{choices.map((item) => <option value={item.id} key={item.id}>{item.title} — {item.difficulty} · {item.category} · {item.text.length} chars · {item.id.slice(2)}{isHardCopy(item) ? ' · Hard Copy' : ''}</option>)}</select></label> : hardCopyEmpty ? <div className="start-empty start-empty-hardcopy" role="status"><strong>No hard-copy passages yet — mark a custom passage as Hard Copy to see it here.</strong><button type="button" className="text-link" onClick={onCustomPassages}>Go to Custom Passages →</button></div> : <p className="start-empty" role="status">No passages match these filters. Try another category or difficulty.</p>}
    {timed && <>
      <label>Session length<select value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>{durations.map((duration) => <option key={duration} value={duration}>{durationLabel(duration)}</option>)}</select></label>
      <div className="start-quick-row" role="group" aria-label="Quick timed practice"><span>Quick timed start</span>{[1, 5, 10].map((duration) => <button key={duration} type="button" className="quick-duration-btn" disabled={!passage} aria-label={`Quick timed practice: ${duration} min`} onClick={() => { if (passage) start(passage, duration); }}>{duration} min</button>)}</div>
    </>}
    <label>Scoring profile<select aria-label="Scoring profile" value={profileId} onChange={(event) => setProfileId(event.target.value)}><option value="no-penalty">No penalties</option><option value="standard">Standard</option><option value="competitive">Competitive</option><option value="extreme">Extreme</option><option value="custom">Custom</option></select></label>
    {!timed && profileId === 'no-penalty' && <p className="continuous-note">Untimed practice is unscored by default: errors are shown for learning, and live feedback stays on so you can review each mistake.</p>}
    {profileId === 'no-penalty' && timed && <p className="continuous-note">Unscored practice: errors are shown for learning, but no performance score is earned.</p>}
    {profileId !== 'no-penalty' && <p className="continuous-note">Invalid key actions count non-repeating F1–F12 presses. Navigation and modifier keys are permitted. A non-letter symbol typed where a letter is expected is counted once as invalid input.</p>}
    {profileId === 'custom' && <div className="start-filter-grid"><label>Scoring basis<select value={custom.basis} onChange={(e) => setCustom((p) => ({ ...p, basis: e.target.value as ScoringProfile['basis'] }))}><option value="entry-events">Entry events</option><option value="character-errors">Character errors</option><option value="word-errors">Word errors</option></select></label><label>Maximum marks<input type="number" min="1" step="1" value={custom.maximumMarks} onChange={(e) => setCustom((p) => ({ ...p, maximumMarks: Number(e.target.value), id:'custom', name:'Custom' }))}/></label>{(['characterPenalty','wordPenalty','correctedMistakePenalty','backspacePenalty','typingMistakePenalty','invalidKeyPenalty','deletedCharacterPenalty','omittedWordPenalty','extraWordPenalty'] as const).map((key) => <label key={key}>{key.replace(/([A-Z])/g, ' $1')}<input type="number" min="0" step="0.25" value={custom[key]} onChange={(e) => setCustom((p) => ({ ...p, [key]: Number(e.target.value), id: 'custom', name: 'Custom' }))}/></label>)}<label><input type="checkbox" checked={custom.scoreFloor !== null} onChange={(e) => setCustom((p) => ({ ...p, scoreFloor: e.target.checked ? 0 : null, id:'custom', name:'Custom' }))}/>Apply zero score floor</label></div>}
    {timed && <p className="continuous-note">The selected passage runs first, followed by unused passages in the same category and difficulty. When those run out, the session continues through unused passages from the rest of the {allPassages.length.toLocaleString('en-US')}-passage library. Passage text is not repeated. The timer, answer, metrics, and scoring evidence continue across passage boundaries until time expires or all unique material is exhausted. The filtered group currently contains {filteredPool.length.toLocaleString('en-US')} passages ({filteredCharacters.toLocaleString()} characters); the full library is available automatically.</p>}
    <button className="primary-btn wide-btn" disabled={!passage} onClick={() => { if (passage) start(passage, minutes); }}>Begin {timed ? 'timed practice' : 'practice'} <span>→</span></button>
    <button className="text-link center-link" onClick={onLibrary}>Browse the passage library <span>→</span></button>
  </div><div className="start-preview">{passage ? <>
    <div className="preview-label">PASSAGE PREVIEW <span className="hardcopy-badge">{hardCopy ? 'HARD COPY MODE' : 'ON-SCREEN'}{passage && isHardCopy(passage) ? ' · HARD COPY PASSAGE' : ''}</span></div>
    <PassagePreview passage={passage} targetWpm={settings.targetWpm} showTitle />
  </> : hardCopyEmpty ? <div className="start-empty-preview" role="status"><strong>No hard-copy passages yet</strong><p>Mark a custom passage as Hard Copy to see it here.</p></div> : <div className="start-empty-preview">Choose matching filters to see a passage preview.</div>}</div></div></div>;
}
