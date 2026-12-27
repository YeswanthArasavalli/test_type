import { describe, expect, it } from 'vitest';
import { passages } from './passages';

describe('built-in passage corpus quality', () => {
  it('contains 1,000 passages with unique ids, titles, and texts', () => {
    expect(passages).toHaveLength(1000);
    expect(new Set(passages.map((passage) => passage.id)).size).toBe(passages.length);
    expect(new Set(passages.map((passage) => passage.title)).size).toBe(passages.length);
    expect(new Set(passages.map((passage) => passage.text)).size).toBe(passages.length);
  });

  it('labels every built-in passage as original synthetic practice material', () => {
    for (const passage of passages) expect(['original synthetic practice material', 'curated original synthetic practice material'], passage.id).toContain(passage.provenance);
  });

  it('keeps titles and texts free of placeholders, personal contact details, and runaway whitespace', () => {
    const forbidden = [/[\w.+-]+@[\w-]+\.[\w.]+/, /https?:\/\/|www\./i, /\b\d{10}\b/, /\b\d{12,}\b/, /\b(?:undefined|NaN|\[object|TODO|TBD)\b/, /\{\w+\}/];
    for (const passage of passages) {
      expect(passage.title.trim(), passage.id).toBe(passage.title);
      expect(passage.text.trim(), passage.id).toBe(passage.text);
      expect(passage.text.length, passage.id).toBeGreaterThanOrEqual(150);
      expect(passage.title, passage.id).not.toMatch(/\s{2,}/);
      expect(passage.text.replace(/\n\n/gu, ''), passage.id).not.toMatch(/\s{3,}/);
      for (const pattern of forbidden) {
        expect(passage.title, `${passage.id} title should not match ${String(pattern)}`).not.toMatch(pattern);
        expect(passage.text, `${passage.id} text should not match ${String(pattern)}`).not.toMatch(pattern);
      }
    }
  });

  it('offers several paragraphs for long-form practice and keeps every category populated', () => {
    expect(passages.filter((passage) => passage.text.includes('\n\n')).length).toBeGreaterThanOrEqual(20);
    const categories = new Set(passages.map((passage) => passage.category));
    expect(categories.size).toBeGreaterThanOrEqual(8);
    for (const category of categories) expect(passages.filter((passage) => passage.category === category).length, category).toBeGreaterThanOrEqual(20);
  });
});
