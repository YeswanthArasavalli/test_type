import { useMemo, useState } from 'react';
import { categories, filterPassages, passages, type Passage } from './passages';
import type { Settings } from './storage';
import './StartTest.css';
import { noPenaltyProfile, standardProfile, competitiveProfile, extremeProfile, normalizeScoringProfile, type ScoringProfile } from './scoring';

const durations = [1, 5, 10, 15, 20, 30];

export default function StartTest({ page, settings, onStart, onLibrary }: {
  page: 'Typing Practice' | 'Timed Tests';
  settings: Settings;
  onStart: (passage: Passage, minutes: number, profile: ScoringProfile, pool: Passage[]) => void;
  onLibrary: () => void;
}) {
  const preferred = filterPassages(settings.defaultCategory, settings.defaultDifficulty)[0] ?? passages[0]!;
  const [passageId, setPassageId] = useState(preferred.id);
  const [minutes, setMinutes] = useState(page === 'Timed Tests' ? settings.defaultDuration || 5 : 0);
  const [category, setCategory] = useState('All');
  const [difficulty, setDifficulty] = useState('All');
  const [profileId, setProfileId] = useState(page === 'Timed Tests' ? 'standard' : 'no-penalty');
  const [expandPool, setExpandPool] = useState(false);
  const [custom, setCustom] = useState<ScoringProfile>({ ...standardProfile, id: 'custom', name: 'Custom' });
  const choices = useMemo(() => filterPassages(category, difficulty), [category, difficulty]);
  const passage = choices.find((item) => item.id === passageId) ?? choices[0] ?? null;
  const requiredCharacters = minutes * settings.targetWpm * 5;
  const filteredPool = passage ? [passage, ...choices.filter((item) => item.id !== passage.id)] : [];
  const filteredCharacters = filteredPool.reduce((total, item) => total + item.text.length, 0);
  const needsExpansion = minutes > 0 && filteredCharacters < requiredCharacters;
  const pool = needsExpansion && expandPool ? [passage!, ...passages.filter((item) => item.id !== passage?.id)] : filteredPool;
  const activeProfile = profileId === 'standard' ? standardProfile : profileId === 'competitive' ? competitiveProfile : profileId === 'extreme' ? extremeProfile : profileId === 'custom' ? normalizeScoringProfile(custom) : noPenaltyProfile;

  const changeCategory = (value: string) => {
    const next = filterPassages(value, difficulty);
    setCategory(value);
    if (!next.some((item) => item.id === passageId)) setPassageId(next[0]?.id ?? '');
  };
  const changeDifficulty = (value: string) => {
    const next = filterPassages(category, value);
    setDifficulty(value);
    if (!next.some((item) => item.id === passageId)) setPassageId(next[0]?.id ?? '');
  };

  return <div className="content"><div className="page-title"><div>
    <div className="eyebrow muted">{page === 'Timed Tests' ? 'CONTROLLED CONDITIONS' : 'BUILD A DAILY HABIT'}</div>
    <h1>{page === 'Timed Tests' ? 'Timed tests' : 'Typing practice'}</h1>
    <p>{page === 'Timed Tests' ? 'Train steady accuracy under a defined time limit.' : 'Take your time, find your rhythm, and sharpen each keystroke.'}</p>
  </div></div>
  <div className="start-card"><div className="start-copy">
    <div className="start-icon">{page === 'Timed Tests' ? '◷' : '⌨'}</div>
    <h2>Set up your session</h2><p>Choose a passage and session length to get started.</p>
    <div className="start-filter-grid">
      <label>Category<select aria-label="Category filter" value={category} onChange={(event) => changeCategory(event.target.value)}><option>All</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Difficulty<select aria-label="Difficulty filter" value={difficulty} onChange={(event) => changeDifficulty(event.target.value)}><option>All</option>{['Intermediate', 'Advanced', 'Expert'].map((item) => <option key={item}>{item}</option>)}</select></label>
      <div className="start-results-count" role="status">{choices.length} {choices.length === 1 ? 'passage' : 'passages'} available</div>
    </div>
    {choices.length > 0 ? <label>Practice passage<select aria-label="Practice passage" value={passage?.id ?? ''} onChange={(event) => setPassageId(event.target.value)}>{choices.map((item) => <option value={item.id} key={item.id}>{item.title} — {item.difficulty} · {item.category} · {item.text.length} chars · {item.id.slice(2)}</option>)}</select></label> : <p className="start-empty" role="status">No passages match these filters. Try another category or difficulty.</p>}
    <label>Session length<select value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}><option value={0}>Normal practice (untimed)</option>{durations.map((duration) => <option key={duration} value={duration}>{duration} minutes</option>)}</select></label>
    <label>Scoring profile<select aria-label="Scoring profile" value={profileId} onChange={(event) => setProfileId(event.target.value)}><option value="no-penalty">No penalties</option><option value="standard">Standard</option><option value="competitive">Competitive</option><option value="extreme">Extreme</option><option value="custom">Custom</option></select></label>
    {profileId === 'no-penalty' && <p className="continuous-note">Unscored practice: errors are shown for learning, but no performance score is earned.</p>}
    {profileId !== 'no-penalty' && <p className="continuous-note">Invalid key actions count non-repeating F1–F12 presses. Navigation and modifier keys are permitted. A non-letter symbol typed where a letter is expected is counted once as invalid input.</p>}
    {profileId === 'custom' && <div className="start-filter-grid"><label>Scoring basis<select value={custom.basis} onChange={(e) => setCustom((p) => ({ ...p, basis: e.target.value as ScoringProfile['basis'] }))}><option value="entry-events">Entry events</option><option value="character-errors">Character errors</option><option value="word-errors">Word errors</option></select></label><label>Maximum marks<input type="number" min="1" step="1" value={custom.maximumMarks} onChange={(e) => setCustom((p) => ({ ...p, maximumMarks: Number(e.target.value), id:'custom', name:'Custom' }))}/></label>{(['characterPenalty','wordPenalty','correctedMistakePenalty','backspacePenalty','typingMistakePenalty','invalidKeyPenalty','deletedCharacterPenalty','omittedWordPenalty','extraWordPenalty'] as const).map((key) => <label key={key}>{key.replace(/([A-Z])/g, ' $1')}<input type="number" min="0" step="0.25" value={custom[key]} onChange={(e) => setCustom((p) => ({ ...p, [key]: Number(e.target.value), id: 'custom', name: 'Custom' }))}/></label>)}<label><input type="checkbox" checked={custom.scoreFloor !== null} onChange={(e) => setCustom((p) => ({ ...p, scoreFloor: e.target.checked ? 0 : null, id:'custom', name:'Custom' }))}/>Apply zero score floor</label></div>}
    {minutes > 0 && <><p className="continuous-note">The selected passage runs first, followed by unique passages matching {category} / {difficulty}. At {settings.targetWpm} WPM, this duration needs about {requiredCharacters.toLocaleString()} characters. The current pool has {filteredCharacters.toLocaleString()} characters across {filteredPool.length} passages.</p>{needsExpansion && <label className="continuous-note"><input type="checkbox" checked={expandPool} onChange={(e) => setExpandPool(e.target.checked)}/> Expand to all categories and difficulties ({passages.length} unique passages) so the timer has more material.</label>}</>}
    <button className="primary-btn wide-btn" disabled={!passage} onClick={() => { if (passage) onStart(passage, minutes, activeProfile, pool); }}>Begin {minutes ? 'timed practice' : 'practice'} <span>→</span></button>
    <button className="text-link center-link" onClick={onLibrary}>Browse the passage library <span>→</span></button>
  </div><div className="start-preview">{passage ? <>
    <div className="preview-label">PASSAGE PREVIEW</div><div className="preview-chip">{passage.category} <span>·</span> {passage.difficulty}</div>
    <h3>{passage.title}</h3><p>{passage.text}</p><span className="preview-count">{passage.text.length} characters · synthetic practice material</span>
  </> : <div className="start-empty-preview">Choose matching filters to see a passage preview.</div>}</div></div></div>;
}
