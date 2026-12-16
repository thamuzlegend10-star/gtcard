import { describe, expect, test } from 'bun:test';
import { MAX_CONFETTI, confettiDone, createConfetti, stepConfetti } from './confetti';

// A repeatable "random" source so the tests do not depend on luck.
function seeded(seed = 7): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('confetti', () => {
  test('never makes more than MAX_CONFETTI pieces, however many are asked for', () => {
    const c = createConfetti(800, 600, 5000, seeded());
    expect(c.pieces.length).toBe(MAX_CONFETTI);
  });

  test('pieces start at the bottom corners and head upward', () => {
    const c = createConfetti(800, 600, 60, seeded());
    expect(c.pieces.every((p) => p.y >= 600 - 40 && p.vy < 0)).toBe(true);
    expect(c.pieces.some((p) => p.x < 100)).toBe(true);
    expect(c.pieces.some((p) => p.x > 700)).toBe(true);
  });

  test('a long frame ages the pieces by at most 0.05s', () => {
    const c = createConfetti(800, 600, 10, seeded());
    stepConfetti(c, 5);
    expect(c.pieces[0].age).toBeCloseTo(0.05, 5);
  });

  test('gravity pulls pieces back down after they rise', () => {
    const c = createConfetti(800, 600, 40, seeded());
    const start = c.pieces.map((p) => p.y);
    for (let i = 0; i < 12; i++) stepConfetti(c, 0.05); // 0.6s: still rising for most
    const risen = c.pieces.filter((p, i) => p.y < start[i]).length;
    expect(risen).toBeGreaterThan(c.pieces.length / 2);
    for (let i = 0; i < 40; i++) stepConfetti(c, 0.05); // 2.6s total: falling back
    const rising = c.pieces.filter((p) => p.vy < 0).length;
    expect(rising).toBe(0);
  });

  test('is done once every piece has lived out its time', () => {
    const c = createConfetti(800, 600, 30, seeded());
    expect(confettiDone(c)).toBe(false);
    for (let i = 0; i < 200; i++) stepConfetti(c, 0.05); // 10s, longer than any piece lives
    expect(confettiDone(c)).toBe(true);
  });
});
