import { useMemo, useState } from 'react';
import { categories, filterPassages, passages, type Passage } from './passages';
import type { Settings } from './storage';
import './StartTest.css';

const durations = [1, 5, 10, 15, 20, 30];

export default function StartTest({ page, settings, onStart, onLibrary }: {
  page: 'Typing Practice' | 'Timed Tests';
  settings: Settings;
  onStart: (passage: Passage, minutes: number) => void;
  onLibrary: () => void;
}) {
  const preferred = filterPassages(settings.defaultCategory, settings.defaultDifficulty)[0] ?? passages[0]!;
  const [passageId, setPassageId] = useState(preferred.id);
  const [minutes, setMinutes] = useState(page === 'Timed Tests' ? settings.defaultDuration || 5 : 0);
  const [category, setCategory] = useState('All');
  const [difficulty, setDifficulty] = useState('All');
  const choices = useMemo(() => filterPassages(category, difficulty), [category, difficulty]);
  const passage = choices.find((item) => item.id === passageId) ?? choices[0] ?? null;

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
    {choices.length > 0 ? <label>Practice passage<select aria-label="Practice passage" value={passage?.id ?? ''} onChange={(event) => setPassageId(event.target.value)}>{choices.map((item) => <option value={item.id} key={item.id}>{item.title} — {item.difficulty}</option>)}</select></label> : <p className="start-empty" role="status">No passages match these filters. Try another category or difficulty.</p>}
    <label>Session length<select value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}><option value={0}>Normal practice (untimed)</option>{durations.map((duration) => <option key={duration} value={duration}>{duration} minutes</option>)}</select></label>
    {minutes > 0 && <p className="continuous-note">Timed practice runs through all 50 unique synthetic passages once, starting here. The same short passage is never repeated.</p>}
    <button className="primary-btn wide-btn" disabled={!passage} onClick={() => { if (passage) onStart(passage, minutes); }}>Begin {minutes ? 'timed practice' : 'practice'} <span>→</span></button>
    <button className="text-link center-link" onClick={onLibrary}>Browse the passage library <span>→</span></button>
  </div><div className="start-preview">{passage ? <>
    <div className="preview-label">PASSAGE PREVIEW</div><div className="preview-chip">{passage.category} <span>·</span> {passage.difficulty}</div>
    <h3>{passage.title}</h3><p>{passage.text}</p><span className="preview-count">{passage.text.length} characters · synthetic practice material</span>
  </> : <div className="start-empty-preview">Choose matching filters to see a passage preview.</div>}</div></div></div>;
}
