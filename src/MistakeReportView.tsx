import type { CharacterDifference, MistakeAnalysis, WordDifference } from './errorAnalysis';
import { describeMistake, formatMistakeValue } from './mistakeReport';
import './MistakeReport.css';

export function MistakeLegend() {
  return <div className="mistake-legend" aria-label="Mistake report legend">
    <span className="mistake-pill correct"><b>✓ Correct</b> matches the passage</span>
    <span className="mistake-pill incorrect"><b>✗ Incorrect</b> needs correction</span>
    <span className="mistake-legend-note">Green ✓ means correct; red ✗ means incorrect. The correct column shows the passage; the incorrect column shows what you typed.</span>
  </div>;
}

export function MistakeSummary({ correct, incorrect, accuracy }: { correct: number; incorrect: number; accuracy: number }) {
  return <div className="mistake-summary">
    <span className="mistake-pill correct">✓ Correct characters: {correct}</span>
    <span className="mistake-pill incorrect">✗ Incorrect characters: {incorrect}</span>
    <span className="mistake-accuracy">Final answer accuracy: {accuracy.toFixed(1)}%</span>
  </div>;
}

function EmptyChars() {
  return <p className="mistake-clean">✓ No character differences were found in the typed answer.</p>;
}

function EmptyWords() {
  return <p className="mistake-clean">✓ No word differences were found in the typed answer.</p>;
}

export function CharacterMistakeTable({ items, limit }: { items: CharacterDifference[]; limit?: number }) {
  if (!items.length) return <EmptyChars />;
  const shown = limit ? items.slice(0, limit) : items;
  return <div className="mistake-table-wrap p2-compare-table">
    <table className="mistake-table">
      <thead><tr><th>Passage (correct)</th><th>You typed (incorrect)</th><th>What went wrong</th><th>How to fix it</th></tr></thead>
      <tbody>{shown.map((item, index) => {
        const expected = formatMistakeValue(item.expected, 'expected', 'character');
        const typed = formatMistakeValue(item.typed, 'typed', 'character');
        const info = describeMistake(item.type, 'character');
        return <tr key={`${item.expectedIndex}-${item.typedIndex}-${index}`}>
          <td><code className={expected.empty ? 'mistake-empty' : 'mistake-correct'}>{expected.text}</code></td>
          <td><code className={typed.empty ? 'mistake-empty' : 'mistake-incorrect'}>{typed.text}</code></td>
          <td><span className="mistake-type">{info.label}</span></td>
          <td className="mistake-fix">{info.explanation}</td>
        </tr>;
      })}</tbody>
    </table>
    {limit && items.length > limit && <p className="mistake-more">Showing the first {limit} of {items.length} character differences.</p>}
  </div>;
}

export function WordMistakeTable({ items, incompleteWords = [], limit }: { items: WordDifference[]; incompleteWords?: WordDifference[]; limit?: number }) {
  const all = [...incompleteWords, ...items];
  if (!all.length) return <EmptyWords />;
  const shown = limit ? all.slice(0, limit) : all;
  return <div className="mistake-table-wrap p2-compare-table">
    <table className="mistake-table">
      <thead><tr><th>Passage (correct)</th><th>You typed (incorrect)</th><th>What went wrong</th><th>How to fix it</th></tr></thead>
      <tbody>{shown.map((item, index) => {
        const expected = formatMistakeValue(item.expected, 'expected', 'word');
        const typed = formatMistakeValue(item.typed, 'typed', 'word');
        const info = describeMistake(item.type, 'word');
        return <tr key={`${item.expectedIndex}-${item.typedIndex}-${index}`}>
          <td><code className={expected.empty ? 'mistake-empty' : 'mistake-correct'}>{expected.text}</code></td>
          <td>
            <code className={typed.empty ? 'mistake-empty' : 'mistake-incorrect'}>{typed.text}</code>
            {item.type === 'incomplete' && item.unattemptedSuffix ? <span className="mistake-missing-suffix"> not typed: {item.unattemptedSuffix}</span> : null}
          </td>
          <td><span className="mistake-type">{info.label}</span></td>
          <td className="mistake-fix">{info.explanation}</td>
        </tr>;
      })}</tbody>
    </table>
    {limit && all.length > limit && <p className="mistake-more">Showing the first {limit} of {all.length} word differences.</p>}
  </div>;
}

export function MistakeReviewSection({ analysis, correct, incorrect, accuracy, characterLimit = 250, wordLimit = 100 }: {
  analysis?: MistakeAnalysis;
  correct: number;
  incorrect: number;
  accuracy: number;
  characterLimit?: number;
  wordLimit?: number;
}) {
  return <section className="mistake-review">
    <h3>Mistake review</h3>
    <MistakeSummary correct={correct} incorrect={incorrect} accuracy={accuracy} />
    <MistakeLegend />
    {analysis ? <>
      <h4>Character differences</h4>
      <CharacterMistakeTable items={analysis.characters} limit={characterLimit} />
      <h4>Word differences</h4>
      {analysis.incompleteWords?.length ? <p className="mistake-incomplete">Incomplete final word: {analysis.incompleteWords.map((x) => `${x.expected} / typed ${x.typed} / not typed ${x.unattemptedSuffix ?? ''}`).join(', ')}</p> : null}
      <WordMistakeTable items={analysis.words} incompleteWords={analysis.incompleteWords} limit={wordLimit} />
    </> : <p className="mistake-clean">Detailed mistake analysis was not saved for this session.</p>}
  </section>;
}
