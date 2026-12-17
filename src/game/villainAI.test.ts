import { describe, expect, test } from 'bun:test';
import { SeededRNG } from '../engine/rng';
import { VILLAIN_CATALOG } from './villains';
import { createBattleState, grantVictoryRewards, playTurn } from './state';
import { DEFAULT_HAND } from './cards';
import { gemMultiplier, predictHeroElement, smartness, chooseVillainSlot } from './villainAI';
import type { PlayerProgress } from './types';

const progress = (): PlayerProgress => ({
  xp: 0, gems: 0, wins: 0, crimeWaves: 0, henchmen: 0, eventSummons: {}, unlockedCards: [], unlockedGear: [],
  equippedPlayerHpGear: null, equippedVillainDebuffGear: null, equippedMask: false, equippedBurger: false,
  defeatedVillains: [], achievements: [],
});

describe('smartness by tier', () => {
  test('grows with tier, regular villains stay random', () => {
    expect(smartness('VILLAIN')).toBe(0);
    expect(smartness('MASTERMIND')).toBeGreaterThan(0);
    expect(smartness('SUPERVILLAIN')).toBeGreaterThan(smartness('MASTERMIND'));
  });
  test('gem multiplier grows with smartness', () => {
    expect(gemMultiplier('VILLAIN')).toBe(1);
    expect(gemMultiplier('MASTERMIND')).toBeGreaterThan(1);
    expect(gemMultiplier('SUPERVILLAIN')).toBeGreaterThan(gemMultiplier('MASTERMIND'));
  });
});

describe('predictHeroElement', () => {
  test('uses most recent plays, latest wins ties', () => {
    expect(predictHeroElement(['plasma', 'gale', 'gale'], ['plasma'])).toBe('gale');
    expect(predictHeroElement(['plasma', 'gale'], ['plasma'])).toBe('gale');
  });
  test('falls back to hand style mix with no history', () => {
    expect(predictHeroElement([], ['alloy', 'alloy', 'plasma'])).toBe('alloy');
  });
  test('null when nothing known', () => {
    expect(predictHeroElement([], [])).toBeNull();
  });
});

describe('chooseVillainSlot', () => {
  // plasma beats alloy, alloy beats sonic, sonic beats gale, gale beats plasma
  const slots = [
    { slot: 0, element: 'plasma' as const },
    { slot: 1, element: 'gale' as const },
    { slot: 2, element: 'alloy' as const },
  ];
  test('supervillain mostly counters the predicted style', () => {
    const rng = new SeededRNG('ai1');
    let counter = 0;
    for (let i = 0; i < 200; i++) if (chooseVillainSlot(slots, 'alloy', 'SUPERVILLAIN', rng) === 0) counter++;
    expect(counter).toBeGreaterThan(150);
  });
  test('regular villain picks about evenly', () => {
    const rng = new SeededRNG('ai2');
    const seen = [0, 0, 0];
    for (let i = 0; i < 300; i++) seen[chooseVillainSlot(slots, 'alloy', 'VILLAIN', rng)]++;
    for (const n of seen) expect(n).toBeGreaterThan(60);
  });
  test('rarely picks a card the hero beats when safe ones exist', () => {
    const rng = new SeededRNG('ai3');
    let bad = 0;
    for (let i = 0; i < 300; i++) if (chooseVillainSlot(slots, 'gale', 'SUPERVILLAIN', rng) === 0) bad++;
    expect(bad).toBeLessThan(300 * 0.2);
  });
  test('no prediction means random, empty means -1', () => {
    expect(chooseVillainSlot([], 'plasma', 'SUPERVILLAIN', new SeededRNG('x'))).toBe(-1);
    expect([0, 1, 2]).toContain(chooseVillainSlot(slots, null, 'SUPERVILLAIN', new SeededRNG('y')));
  });
});

describe('battle integration', () => {
  test('hero play history is recorded', () => {
    const rng = new SeededRNG('hist');
    const p = progress();
    const b = createBattleState('jimmy_snow', [...DEFAULT_HAND] as never, p, null, rng);
    expect(b.heroElementHistory).toEqual([]);
    playTurn(b, 0, p, rng);
    expect(b.heroElementHistory.length).toBe(1);
  });
});

describe('rewards scale with smartness', () => {
  const avgGems = (id: string) => {
    let total = 0;
    for (let i = 0; i < 300; i++) {
      const p = progress();
      total += grantVictoryRewards({ villainId: id, turn: 3, player: { hand: [] } } as never, p, new SeededRNG(`g${i}`)).gemsGained;
    }
    return total / 300;
  };
  test('mastermind pays more gems than villain, supervillain more than mastermind', () => {
    const by = (t: string) => VILLAIN_CATALOG.find((v) => v.tier === t)!.id;
    const a = avgGems(by('VILLAIN')), b = avgGems(by('MASTERMIND')), c = avgGems(by('SUPERVILLAIN'));
    expect(b).toBeGreaterThan(a * 1.3);
    expect(c).toBeGreaterThan(b * 1.2);
  });
});
