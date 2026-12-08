import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/style.css', 'utf8');

describe('touch friendliness', () => {
  test('every :hover rule lives inside @media (hover: hover) so taps never leave sticky hover states', () => {
    let depth = 0;
    let start = 0;
    const offenders: string[] = [];
    const heads: number[] = [];
    for (let i = 0; i < css.length; i++) {
      if (css[i] === '{') {
        if (depth === 0) start = css.lastIndexOf('}', i) + 1;
        depth++;
        heads.push(i);
      } else if (css[i] === '}') {
        depth--;
      }
    }
    // For each ':hover' occurrence, walk up to the outermost rule head.
    for (const m of css.matchAll(/:hover\b/g)) {
      let d = 0;
      let outer = -1;
      for (let i = 0; i < m.index!; i++) {
        if (css[i] === '{') {
          if (d === 0) outer = i;
          d++;
        } else if (css[i] === '}') d--;
      }
      const headStart = d > 0 ? css.lastIndexOf('}', outer) + 1 : -1;
      const head = d > 0 ? css.slice(headStart, outer) : '';
      if (!/@media \(hover: hover\)/.test(head)) offenders.push(css.slice(Math.max(0, m.index! - 30), m.index! + 10).replace(/\s+/g, ' '));
    }
    expect(offenders).toEqual([]);
  });
});
