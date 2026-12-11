import { describe, expect, test } from 'bun:test';
import { decodeSaveCode, describeSnapshot, encodeSaveCode, type Snapshot } from './saveCode';

const snap = (xp: number): Snapshot => ({
  v: 1,
  savedAt: 1,
  progress: { xp, wins: 3, gems: 700 } as never,
  deck: ['a', 'b', 'c', 'd', 'e'],
  worldCrimes: [],
});

describe('save code', () => {
  test('round trips, including non-ASCII text', () => {
    const s = snap(42);
    s.deck[0] = 'Café ⚡';
    const back = decodeSaveCode(encodeSaveCode(s))!;
    expect(back.progress.xp).toBe(42);
    expect(back.deck[0]).toBe('Café ⚡');
  });
  test('ignores surrounding whitespace and line breaks from copy and paste', () => {
    const code = encodeSaveCode(snap(7));
    expect(decodeSaveCode(`  ${code.slice(0, 20)}\n${code.slice(20)} \n`)?.progress.xp).toBe(7);
  });
  test('rejects junk, wrong versions and empty input', () => {
    expect(decodeSaveCode('garbage!!')).toBeNull();
    expect(decodeSaveCode('')).toBeNull();
    expect(decodeSaveCode(btoa('{"v":2}'))).toBeNull();
    expect(decodeSaveCode(btoa('{"v":1}'))).toBeNull();
  });
  test('describes a save in one line', () => {
    expect(describeSnapshot(snap(5))).toBe('5 XP · 3 wins · 700 gems');
  });
});
