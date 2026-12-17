import { describe, expect, test } from 'bun:test';
import { CARD_CATALOG } from './cards';

describe('350-card catalog structure', () => {
  test('contains exact required counts per style and rarity', () => {
    expect(CARD_CATALOG).toHaveLength(350);
    for (const style of ['plasma', 'gale', 'alloy', 'sonic'] as const) {
      expect(CARD_CATALOG.filter((c) => c.rarity === 'regular' && c.element === style)).toHaveLength(50);
    }
    expect(CARD_CATALOG.filter((c) => c.rarity === 'cosmic')).toHaveLength(50);
    expect(CARD_CATALOG.filter((c) => c.rarity === 'rare')).toHaveLength(100);
  });

  test('every card has unique id, unique name, valid ability/passive, and info text', () => {
    expect(new Set(CARD_CATALOG.map((c) => c.id)).size).toBe(350);
    expect(new Set(CARD_CATALOG.map((c) => c.name)).size).toBe(350);
    for (const c of CARD_CATALOG) {
      expect(c.info.length).toBeGreaterThan(8);
      if (c.isPassive) {
        expect(c.passive).toBeDefined();
        expect(c.cooldown).toBe(0);
      } else {
        expect(c.ability).toBeDefined();
        expect(c.cooldown).toBeGreaterThanOrEqual(1);
      }
    }
  });
});
