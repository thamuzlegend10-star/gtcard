import { describe, expect, test } from 'bun:test';
import { SeededRNG } from '../engine/rng';
import { getCardById } from './cards';
import { grantVictoryRewards } from './state';
import type { BattleState, PlayerProgress } from './types';

function progress(): PlayerProgress {
  return {
    xp: 0, gems: 0, wins: 0, crimeWaves: 0, henchmen: 0, eventSummons: {}, unlockedCards: [], unlockedGear: [],
    equippedPlayerHpGear: null, equippedVillainDebuffGear: null, equippedMask: false, equippedBurger: false,
    defeatedVillains: [], achievements: [],
  };
}
const state = (villainId = 'dr_destructo') => ({ villainId, turn: 5, player: { hand: [] } }) as unknown as BattleState;

describe('grantVictoryRewards', () => {
  test('unlocks boss signature rare card permanently on victory', () => {
    const p = progress();
    const s = grantVictoryRewards(state('dr_destructo'), p, new SeededRNG('r1'));
    expect(p.unlockedCards).toContain('death_ray');
    expect(s.drops.some((d) => d.includes('Death Ray'))).toBe(true);
    expect(s.newAchievements).toContain('Crime Fighter');
  });

  test('unlocks Rare Hunter achievement at 10 unlocked rare cards', () => {
    const p = progress();
    const { CARD_CATALOG } = require('./cards') as typeof import('./cards');
    const rares = CARD_CATALOG.filter((c) => c.rarity === 'rare' && c.id !== 'death_ray').slice(0, 9);
    for (const r of rares) p.unlockedCards.push(r.id);
    const s = grantVictoryRewards(state('dr_destructo'), p, new SeededRNG('r2'));
    expect(p.unlockedCards.filter((id) => getCardById(id).rarity === 'rare').length).toBe(10);
    expect(s.newAchievements).toContain('Rare Hunter');
  });

  test('xp, gems, wins and defeatedVillains update cleanly', () => {
    const p = progress();
    const s = grantVictoryRewards(state('jimmy_snow'), p, new SeededRNG('r7'));
    expect(p.wins).toBe(1);
    expect(p.xp).toBe(s.xpGained);
    expect(p.gems).toBe(s.gemsGained);
    expect(p.defeatedVillains).toContain('jimmy_snow');
  });
});
