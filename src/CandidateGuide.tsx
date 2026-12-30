import { useRef } from 'react';
import { useModalDialog } from './useModalDialog';
import './CandidateGuide.css';

export function CandidateGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLElement>(null);
  useModalDialog(dialogRef, onClose, open);
  if (!open) return null;
  return (
    <div className="guide-backdrop" onClick={onClose}>
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="guide-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="candidate-guide-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="guide-close" onClick={onClose} aria-label="Close candidate guide">×</button>
        <small className="guide-eyebrow">CANDIDATE QUICK GUIDE</small>
        <h2 id="candidate-guide-title">Candidate guide</h2>
        <div className="guide-body">
          <section>
            <h3>1. Start with a short practice session</h3>
            <p>Open <strong>Typing Practice</strong> and choose a passage, or open <strong>Passage Library</strong> to preview its full text before starting. Type in the answer box; paste is disabled during practice so your speed reflects real entry.</p>
          </section>
          <section>
            <h3>2. Use the two-Enter rule for paragraph breaks</h3>
            <p>Practice text uses two newline marks for a paragraph break. Press <kbd>Enter</kbd> twice to create that blank line before continuing. Single Enter is used inside a paragraph.</p>
          </section>
          <section>
            <h3>3. Understand your result</h3>
            <p><strong>Net WPM</strong> adjusts gross speed by final-answer accuracy. <strong>Historical accuracy</strong> counts every character-entry event, including mistakes you later corrected; <strong>final-answer accuracy</strong> compares your submitted answer with the passage. These are practice metrics, not official examination scores.</p>
          </section>
          <section>
            <h3>4. Save a backup</h3>
            <p>Practice history, saved exam profiles, and preferences live only in this browser. Open <strong>Settings → Download backup</strong> regularly and keep the JSON file somewhere safe. The dashboard shows a reminder when you have sessions that were never backed up or your last backup is old. Restoring a backup merges records and keeps existing IDs. Persistent-storage protection can reduce browser eviction but is not a substitute for backups.</p>
          </section>
          <section>
            <h3>5. Simulate an examination carefully</h3>
            <p>Exam Simulation lets you configure duration, passage display, pause rules, and keyboard restrictions. Save the rules you use often as a named local profile so you can load them again quickly; your last-used rules also load automatically next time. Browser controls cannot block operating-system shortcuts or deliberate external input. Always check the current official instructions for your examination.</p>
          </section>
          <section>
            <h3>6. Privacy, offline use, and installation</h3>
            <p>Ordinary practice works without an account or network connection after the first successful load. Fonts and the app shell are cached offline. In Chrome or Edge you can install the app from the address bar or browser menu for a standalone window. AI Passage Lab is optional and uses your own OpenAI-compatible provider; your Base URL, API key, and Model ID are saved in this browser so they survive refreshes, are left out of backups, and can be removed with Delete all local data. No AI request is made until you click Discover Models or Generate.</p>
          </section>
          <section>
            <h3>Limitations</h3>
            <p>Built-in passages are original synthetic practice material and are not affiliated with any court or recruitment authority. Mobile layouts support review and practice, but a physical keyboard and desktop browser best reflect examination conditions.</p>
          </section>
        </div>
        <div className="guide-actions"><button type="button" className="primary-btn" onClick={onClose}>Got it</button></div>
      </section>
    </div>
  );
}
