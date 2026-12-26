import { passageLengthStats } from './customPassages';
import { keyboardFriendlyPracticeText, type Passage } from './passages';
import './PassagePreview.css';

export function PassagePreview({
  passage,
  targetWpm,
  origin = 'Synthetic practice material',
  showTitle = false,
  titleId,
}: {
  passage: Passage;
  targetWpm: number;
  origin?: string;
  showTitle?: boolean;
  titleId?: string;
}) {
  const stats = passageLengthStats(passage.text);
  const seconds = stats.standardizedWords / Math.max(1, targetWpm) * 60;
  const estimate = seconds >= 90 ? `${(seconds / 60).toFixed(1)} min` : `${Math.ceil(seconds)} sec`;
  return <div className="passage-preview">
    {showTitle && <h3 id={titleId}>{passage.title}</h3>}
    <div className="passage-preview-meta">
      <span><b>Category</b>{passage.category}</span>
      <span><b>Difficulty</b>{passage.difficulty}</span>
      <span><b>Length</b>{stats.characters} characters · {stats.actualWords} words</span>
      <span><b>Standardized length</b>{stats.standardizedWords.toFixed(1)} words</span>
      <span><b>Estimated time</b>{estimate} at {targetWpm} WPM</span>
      <span><b>Source</b>{origin}</span>
    </div>
    <div className="passage-preview-scroll preview-text" role="region" aria-label="Passage preview" tabIndex={0}>
      <p>{keyboardFriendlyPracticeText(passage.text)}</p>
    </div>
    <div className="passage-preview-hint">Scroll inside the passage box to read the full text.</div>
  </div>;
}
