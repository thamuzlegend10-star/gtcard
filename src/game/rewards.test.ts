import { describe, expect, test } from 'bun:test';
import { SeededRNG } from '../engine/rng';
import { ITEM_CATALOG, emptyEquipped, getItemById } from './items';
import { grantVictoryRewards } from './state';
import type { BattleState, PlayerProgress } from './types';

function progress(): PlayerProgress {
  return {
    xp: 0, gems: 0, wins: 0, crimeWaves: 0, henchmen: 0, eventSummons: {}, unlockedCards: [], unlockedGear: [],
    equippedPlayerHpGear: null, equippedVillainDebuffGear: null, equippedMask: false, equippedBurger: false,
    cosmetics: [], backpack: {}, equipped: emptyEquipped(), defeatedVillains: [], achievements: [],
  } as PlayerProgress;
}
const state = (villainId = 'jimmy_snow') => ({ villainId, turn: 5 }) as unknown as BattleState;

describe('grantVictoryRewards', () => {
  test('adds items to the backpack and lists them in itemDrops with isNew and count', () => {
    const p = progress();
    const s = grantVictoryRewards(state(), p, new SeededRNG('r1'));
    expect(s.itemDrops.length).toBeGreaterThanOrEqual(1);
    for (const d of s.itemDrops) {
      expect(getItemById(d.id)).toBeDefined();
      expect(p.backpack[d.id]).toBeGreaterThanOrEqual(1);
    }
    expect(s.itemDrops[0].isNew).toBe(true);
  });

  test('duplicate drops stack counts and report isNew false', () => {
    const p = progress();
    for (const i of ITEM_CATALOG) p.backpack[i.id] = 1;
    const s = grantVictoryRewards(state(), p, new SeededRNG('r2'));
    for (const d of s.itemDrops) {
      expect(d.isNew).toBe(false);
      expect(d.count).toBe(p.backpack[d.id]);
      expect(d.count).toBeGreaterThanOrEqual(2);
    }
  });

  test('summary drops no longer lists item names', () => {
    const names = new Set(ITEM_CATALOG.map((i) => i.name));
    for (let n = 0; n < 50; n++) {
      const s = grantVictoryRewards(state(), progress(), new SeededRNG(`r3-${n}`));
      for (const line of s.drops) expect(names.has(line)).toBe(false);
    }
  });

  test('new collection achievements appear in newAchievements by name', () => {
    const s = grantVictoryRewards(state(), progress(), new SeededRNG('r4'));
    expect(s.newAchievements).toContain('First Find');
    expect(s.newAchievements).toContain('Crime Fighter');
  });

  test('win with every item owned lists each collection achievement at most once', () => {
    const p = progress();
    for (const i of ITEM_CATALOG) p.backpack[i.id] = 1;
    const s = grantVictoryRewards(state(), p, new SeededRNG('r5'));
    expect(new Set(s.newAchievements).size).toBe(s.newAchievements.length);
    expect(s.newAchievements).toContain('Completionist');
    const again = grantVictoryRewards(state(), p, new SeededRNG('r6'));
    expect(again.newAchievements).not.toContain('Completionist');
  });

  test('xp, gems, wins and defeatedVillains still update', () => {
    const p = progress();
    const s = grantVictoryRewards(state(), p, new SeededRNG('r7'));
    expect(p.wins).toBe(1);
    expect(p.xp).toBe(s.xpGained);
    expect(p.gems).toBeGreaterThanOrEqual(s.gemsGained);
    expect(p.defeatedVillains).toContain('jimmy_snow');
  });
});
