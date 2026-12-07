import { describe, expect, test } from 'bun:test';
import { SeededRNG } from '../engine/rng';
import { RARITY_WEIGHTS, rollItem, rollRarity, rollVictoryItems } from './drops';
import { RARITIES, getItemById, itemIdByName } from './items';
import type { VillainTier } from './villains';

const TIERS: VillainTier[] = ['VILLAIN', 'MASTERMIND', 'SUPERVILLAIN', 'EVENT'];
const N = 20000;

describe('drops', () => {
  test('weights sum to 100 per tier', () => {
    for (const t of TIERS) {
      const sum = RARITIES.reduce((a, r) => a + RARITY_WEIGHTS[t][r], 0);
      expect(sum).toBeCloseTo(100, 9);
    }
  });

  test('rollRarity maps 0 to common and 0.9999999 to legendary for every tier', () => {
    for (const t of TIERS) {
      expect(rollRarity({ next: () => 0 }, t)).toBe('common');
      expect(rollRarity({ next: () => 0.9999999 }, t)).toBe('legendary');
    }
  });

  test('exact cumulative boundaries land in the next bucket', () => {
    const w = RARITY_WEIGHTS.VILLAIN;
    expect(rollRarity({ next: () => w.common / 100 }, 'VILLAIN')).toBe('uncommon');
    expect(rollRarity({ next: () => (w.common + w.uncommon) / 100 }, 'VILLAIN')).toBe('rare');
  });

  test('rarity distribution matches weights', () => {
    for (const t of TIERS) {
      const rng = new SeededRNG(`dist-${t}`);
      const counts: Record<string, number> = {};
      for (let i = 0; i < N; i++) {
        const r = rollItem(rng, t).rarity;
        counts[r] = (counts[r] ?? 0) + 1;
      }
      for (const r of RARITIES) {
        const share = ((counts[r] ?? 0) / N) * 100;
        const tol = t === 'VILLAIN' && r === 'legendary' ? 0.6 : 1.5;
        expect(Math.abs(share - RARITY_WEIGHTS[t][r])).toBeLessThan(tol);
      }
    }
  });

  test('returns one item, plus a second about 30% of the time', () => {
    const rng = new SeededRNG('bonus');
    let two = 0;
    for (let i = 0; i < N; i++) {
      const ids = rollVictoryItems(rng, 'VILLAIN');
      expect([1, 2]).toContain(ids.length);
      ids.forEach((id) => expect(getItemById(id)).toBeDefined());
      if (ids.length === 2) two++;
    }
    expect(two / N).toBeGreaterThan(0.28);
    expect(two / N).toBeLessThan(0.32);
  });

  test('exclusive drops happen about 65% of the time when the villain has exclusives', () => {
    const rng = new SeededRNG('excl');
    const name = 'Anubis Mask';
    let hit = 0;
    for (let i = 0; i < N; i++) if (rollVictoryItems(rng, 'MASTERMIND', [name])[0] === itemIdByName(name)) hit++;
    // a weighted roll can also land on the exclusive; allow a tiny excess
    expect(hit / N).toBeGreaterThan(0.62);
    expect(hit / N).toBeLessThan(0.68);
  });

  test('no exclusives means the guaranteed item is a weighted roll', () => {
    const a = rollVictoryItems(new SeededRNG('same'), 'EVENT', []);
    const b = rollVictoryItems(new SeededRNG('same'), 'EVENT');
    expect(a).toEqual(b);
  });

  test('unknown exclusive names are ignored', () => {
    const rng = new SeededRNG('unk');
    for (let i = 0; i < 200; i++) {
      for (const id of rollVictoryItems(rng, 'VILLAIN', ['Not Real'])) expect(getItemById(id)).toBeDefined();
    }
  });
});
