import type { Settings } from './storage';
import './Phase5Settings.css';

const benchmarks = [
  ['Foundation', 45, 98], ['Daily target', 48, 98], ['Competitive', 50, 99], ['Advanced', 55, 99], ['Expert', 60, 99],
] as const;
const feedbackLabels = [
  ['correctHighlight', 'Correct-character highlighting'], ['incorrectHighlight', 'Incorrect-character highlighting'], ['currentCharacterHighlight', 'Current-character highlighting'], ['currentWordHighlight', 'Current-word highlighting'], ['completedTextHighlight', 'Completed-text highlighting'], ['referenceFollowing', 'Reference follows typing position'], ['liveWpm', 'Live WPM'], ['liveAccuracy', 'Live accuracy'], ['liveErrorCount', 'Live error count'], ['timer', 'Timer'],
] as const;
export default function Phase5Settings({ settings, onChange }: { settings: Settings; onChange: (patch: Partial<Settings>) => void }) {
  const setTarget = (targetWpm: number, targetAccuracy: number) => onChange({ targetWpm, targetAccuracy, targetMigrationPending: false });
  return <section className="settings-card phase5-settings">
    <div className="settings-section"><div><h2>Training benchmarks</h2><p>Choose a practice benchmark; these are not official examination standards.</p></div><div className="phase5-benchmarks">{benchmarks.map(([name, wpm, accuracy]) => <button type="button" className={settings.targetWpm === wpm && settings.targetAccuracy === accuracy ? 'phase5-benchmark-selected' : ''} key={name} onClick={() => setTarget(wpm, accuracy)}>{name}<strong>{wpm} net WPM · {accuracy}%</strong></button>)}</div></div>
    {settings.targetMigrationPending && <div role="status" className="p2-warning"><p>Your previous target is 45 WPM. Keep that value if it was customized, or select the new 48 WPM daily target.</p><button type="button" onClick={() => onChange({ targetWpm: 48, targetMigrationPending: false })}>Use 48 WPM</button><button type="button" onClick={() => onChange({ targetMigrationPending: false })}>Keep 45 WPM</button></div>}
    <div className="settings-section"><div><h2>Typing feedback</h2><p>Global defaults for new typing and examination sessions. Error tracking remains active when visual feedback is off.</p></div><div className="phase5-feedback-grid">{feedbackLabels.map(([key, label]) => <label key={key}><input type="checkbox" checked={settings.feedback[key]} onChange={(e) => onChange({ feedback: { ...settings.feedback, [key]: e.target.checked } })}/>{label}</label>)}</div></div>
  </section>;
}
