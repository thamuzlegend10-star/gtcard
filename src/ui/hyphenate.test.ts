import { describe, expect, test } from 'bun:test';
import { CARD_CATALOG } from '../game/cards';
import { softHyphenate } from './hyphenate';

describe('softHyphenate', () => {
  test('inserts a soft hyphen into a known long word', () => {
    expect(softHyphenate('Resonance')).toBe('Reso\u00ADnance');
  });
  test('leaves short words alone', () => {
    expect(softHyphenate('Plasma Beam')).toBe('Plasma Beam');
  });
  test('every card word of 9+ letters has a break point', () => {
    const long = new Set<string>();
    for (const c of CARD_CATALOG) {
      for (const w of c.name.split(/[\s-]+/)) {
        if (w.replace(/\W/g, '').length >= 9) long.add(w);
      }
    }
    for (const w of long) expect(softHyphenate(w)).toContain('\u00AD');
  });
});
