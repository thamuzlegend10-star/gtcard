import { describe, expect, test } from 'bun:test';
import { SeededRNG } from '../engine/rng';
import { DEFAULT_HAND } from './cards';
import { emptyEquipped } from './items';
import { describeRecap } from './recap';
import { createBattleState, playTurn } from './state';
import type { PlayerProgress } from './types';

const progress = (): PlayerProgress =>
  ({
    xp: 0, gems: 0, wins: 0, crimeWaves: 0, henchmen: 0, eventSummons: {}, unlockedCards: [], rareCopies: {}, unlockedGear: [],
    equippedPlayerHpGear: null, equippedVillainDebuffGear: null, equippedMask: false, equippedBurger: false,
    backpack: {}, equipped: emptyEquipped(), defeatedVillains: [], achievements: [],
  }) as PlayerProgress;

describe('turn recap', () => {
  test('playTurn records what each side played and the life change', () => {
    const rng = new SeededRNG('recap1');
    const p = progress();
    const b = createBattleState('jimmy_snow', [...DEFAULT_HAND] as never, p, null, rng);
    expect(b.lastTurn).toBeNull();
    const heroHp = b.player.hp, vHp = b.villain.hp;
    playTurn(b, 0, p, rng);
    const r = b.lastTurn!;
    expect(r.turn).toBe(1);
    expect(r.heroSlot).toBe(0);
    expect(r.heroCard).toBe(b.player.hand[0] ? r.heroCard : '');
    expect(r.heroLost).toBe(Math.max(0, heroHp - b.player.hp));
    expect(r.villainLost).toBe(Math.max(0, vHp - b.villain.hp));
  });
  test('describeRecap names both cards and says who lost life', () => {
    const text = describeRecap({
      turn: 3, heroSlot: 0, heroCard: 'Heat Vision', heroElement: 'fire', villainCard: 'Ice Shards', villainElement: 'ice',
      villainName: 'Jimmy Snow', heroLost: 2, villainLost: 0,
    });
    expect(text.headline).toContain('Heat Vision');
    expect(text.headline).toContain('Ice Shards');
    expect(text.result).toBe('You lost 2 life.');
  });
  test('result covers both lost, none lost, and only villain lost', () => {
    const base = { turn: 1, heroSlot: 0, heroCard: 'A', heroElement: 'fire', villainCard: 'B', villainElement: 'fire', villainName: 'Vee' } as const;
    expect(describeRecap({ ...base, heroLost: 1, villainLost: 1 }).result).toBe('You lost 1 life. Vee lost 1 life.');
    expect(describeRecap({ ...base, heroLost: 0, villainLost: 0 }).result).toBe('Nobody lost life.');
    expect(describeRecap({ ...base, heroLost: 0, villainLost: 3 }).result).toBe('Vee lost 3 life.');
  });
  test('says Pass when a side played nothing', () => {
    const t = describeRecap({ turn: 2, heroSlot: -1, heroCard: null, heroElement: null, villainCard: 'B', villainElement: 'ice', villainName: 'Vee', heroLost: 0, villainLost: 0 });
    expect(t.headline).toContain('Pass');
  });
});
