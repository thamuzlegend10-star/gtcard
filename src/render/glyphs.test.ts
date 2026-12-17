import { describe, expect, test } from 'bun:test';
import { elementGlyphSvg } from './vectorEmblems';

describe('style glyphs', () => {
  const els = ['plasma', 'gale', 'alloy', 'sonic', 'cosmic'] as const;
  const outline = (e: (typeof els)[number]) => elementGlyphSvg(e, 20).match(/<path d="([^"]+)"/)![1];
  test('every style has its own outline shape', () => {
    expect(new Set(els.map(outline)).size).toBe(els.length);
  });
  test('glyphs are decorative: hidden from screen readers', () => {
    for (const e of els) expect(elementGlyphSvg(e, 20)).toContain('aria-hidden="true"');
  });
});
