import { describe, expect, test } from 'bun:test';
import type { SeededRNG } from '../engine/rng';
import { emptyEquipped } from './items';
import { createBattleState, isSlotPlayable, playTurn } from './state';
import type { BattleState, PlayerProgress } from './types';

// A fixed "random" source: next() always returns `roll`, pick() takes the first option.
function fixedRng(roll: number): SeededRNG {
  return { next: () => roll, int: (a: number) => a, pick: <T>(xs: T[]) => xs[0] } as unknown as SeededRNG;
}

function progress(): PlayerProgress {
  return {
    xp: 0, gems: 0, wins: 0, crimeWaves: 0, henchmen: 0, eventSummons: {}, unlockedCards: [], unlockedGear: [],
    equippedPlayerHpGear: null, equippedVillainDebuffGear: null, equippedMask: false, equippedBurger: false,
    backpack: {}, equipped: emptyEquipped(), defeatedVillains: [], achievements: [],
  } as PlayerProgress;
}

type Hand = [string, string, string, string, string];
const pad = (ids: string[]): Hand => {
  const out = [...ids];
  while (out.length < 5) out.push('heat_vision');
  return out as Hand;
};

/** Hero plays slot 0 of `hero`, villain plays slot 0 of `villain`. Both start at 10 Life unless set. */
function setup(hero: string[], villain: string[], roll = 0.99): { s: BattleState; rng: SeededRNG } {
  const rng = fixedRng(roll);
  const s = createBattleState('jimmy_snow', pad(hero), progress(), null, rng);
  s.player.maxHp = s.player.hp = 10;
  s.villain.maxHp = s.villain.hp = 10;
  s.villain.hand = pad(villain);
  s.villainPendingSlot = 0;
  return { s, rng };
}
const turn = (s: BattleState, rng: SeededRNG) => playTurn(s, 0, progress(), rng);

describe('same-turn protections apply to both sides', () => {
  test("villain's Ice Barrier blocks the hero's hit on the same turn", () => {
    const { s, rng } = setup(['super_strength'], ['ice_barrier']);
    turn(s, rng);
    expect(s.villain.hp).toBe(10);
  });
  test("hero's Ice Barrier blocks the villain's hit on the same turn", () => {
    const { s, rng } = setup(['ice_barrier'], ['super_strength']);
    turn(s, rng);
    expect(s.player.hp).toBe(10);
  });
  test("villain's Egg Shield blocks a 1-damage hit on the same turn", () => {
    const { s, rng } = setup(['super_strength'], ['egg_shield']);
    turn(s, rng);
    expect(s.villain.hp).toBe(10);
  });
  test("villain's Resuscitate saves them from a lethal hit on the same turn", () => {
    const { s, rng } = setup(['heat_vision'], ['resuscitate']);
    s.villain.hp = 1;
    turn(s, rng);
    expect(s.villain.hp).toBe(1);
    expect(s.phase).toBe('fighting');
  });
  test("villain's Flame On burns the hero who hits them on the same turn", () => {
    const { s, rng } = setup(['shocking_fist'], ['flame_on']);
    s.villain.hp = 8;
    turn(s, rng);
    expect(s.player.hp).toBe(9);
    expect(s.villain.hp).toBe(8);
  });
});

describe('g-Virus zombies absorb damage point by point', () => {
  test('one zombie absorbs 1 point of a 3-damage Death Ray', () => {
    const { s, rng } = setup(['death_ray'], ['super_strength']);
    s.villain.statuses.zombies = 1;
    turn(s, rng);
    expect(s.villain.hp).toBe(8);
    expect(s.villain.statuses.zombies).toBe(0);
  });
});

describe('Lunar Barrier threshold is at or below 25% of max Life', () => {
  test('does not trigger at 3 of 10 Life', () => {
    const { s, rng } = setup(['heat_vision'], ['shocking_fist'], 0);
    s.player.hand = pad(['heat_vision', 'ice_shards', 'super_strength', 'shocking_fist', 'lunar_barrier']);
    s.player.hp = 3;
    turn(s, rng);
    expect(s.player.hp).toBe(2);
  });
  test('triggers at 2 of 10 Life', () => {
    const { s, rng } = setup(['heat_vision'], ['shocking_fist'], 0);
    s.player.hand = pad(['heat_vision', 'ice_shards', 'super_strength', 'shocking_fist', 'lunar_barrier']);
    s.player.hp = 2;
    turn(s, rng);
    expect(s.player.hp).toBe(2);
  });
});

describe('Frozen Mirror reflection', () => {
  test('Nebula Gas cannot rescue a reflected Fire card', () => {
    const { s, rng } = setup(['frozen_mirror'], ['heat_vision'], 0);
    s.villain.hand = pad(['heat_vision', 'ice_shards', 'super_strength', 'shocking_fist', 'nebula_gas']);
    turn(s, rng);
    expect(s.player.hp).toBe(10);
    expect(s.villain.hp).toBe(8);
  });
  test('a reflected Flame On does not heal or protect the Mirror user', () => {
    const { s, rng } = setup(['frozen_mirror'], ['flame_on']);
    s.player.hp = 8;
    turn(s, rng);
    expect(s.player.hp).toBe(8);
    expect(s.player.statuses.flameOnTurns).toBe(0);
    expect(s.villain.statuses.flameOnTurns).toBe(0);
  });
  test('a reflected Death Ray hits the Fire card user, not the Mirror user', () => {
    const { s, rng } = setup(['frozen_mirror'], ['death_ray']);
    turn(s, rng);
    expect(s.player.hp).toBe(10);
    expect(s.villain.hp).toBe(6);
  });
});

/** Plays hero slot `h` against villain slot `v` for one turn. */
const play = (s: BattleState, rng: SeededRNG, h: number, v: number) => {
  s.villainPendingSlot = v;
  return playTurn(s, h, progress(), rng);
};
const withHands = (hero: string[], villain: string[], roll = 0.99) => setup(hero, villain, roll);

describe('counter cycle with 1-damage cards', () => {
  const card = { fire: 'heat_vision', ice: 'ice_shards', muscle: 'super_strength', lightning: 'shocking_fist' } as const;
  // [hero element, villain element, hero takes, villain takes]
  const rows: Array<[keyof typeof card, keyof typeof card, number, number]> = [
    ['ice', 'fire', 0, 1], ['fire', 'ice', 1, 0],
    ['fire', 'muscle', 0, 1], ['muscle', 'fire', 1, 0],
    ['muscle', 'lightning', 0, 1], ['lightning', 'muscle', 1, 0],
    ['lightning', 'ice', 0, 1], ['ice', 'lightning', 1, 0],
    ['fire', 'lightning', 1, 1], ['fire', 'fire', 1, 1], ['ice', 'muscle', 1, 1],
    ['ice', 'ice', 1, 1], ['muscle', 'muscle', 1, 1], ['lightning', 'lightning', 1, 1],
  ];
  for (const [h, v, hTakes, vTakes] of rows) {
    test(`${h} vs ${v}`, () => {
      const { s, rng } = withHands([card[h]], [card[v]]);
      play(s, rng, 0, 0);
      expect(10 - s.player.hp).toBe(hTakes);
      expect(10 - s.villain.hp).toBe(vTakes);
    });
  }
});

describe('damage cards', () => {
  test('Incinerate deals 2 to Muscle and cancels it', () => {
    const { s, rng } = withHands(['incinerate'], ['super_strength']);
    play(s, rng, 0, 0);
    expect(s.villain.hp).toBe(8);
    expect(s.player.hp).toBe(10);
  });
  test('Incinerate deals 1 to Lightning and takes 1', () => {
    const { s, rng } = withHands(['incinerate'], ['shocking_fist']);
    play(s, rng, 0, 0);
    expect([s.villain.hp, s.player.hp]).toEqual([9, 9]);
  });
  test('Crush deals 3 to Lightning and cancels it', () => {
    const { s, rng } = withHands(['crush'], ['megawatt_pulse']);
    play(s, rng, 0, 0);
    expect([s.villain.hp, s.player.hp]).toEqual([7, 10]);
  });
  test('Crush does nothing against Ice', () => {
    const { s, rng } = withHands(['crush'], ['ice_shards']);
    play(s, rng, 0, 0);
    expect([s.villain.hp, s.player.hp]).toEqual([10, 9]);
  });
  test('Megawatt Pulse deals 2 to Ice and cancels it', () => {
    const { s, rng } = withHands(['megawatt_pulse'], ['ice_shards']);
    play(s, rng, 0, 0);
    expect([s.villain.hp, s.player.hp]).toEqual([8, 10]);
  });
  test('Death Ray is cancelled by Ice', () => {
    const { s, rng } = withHands(['death_ray'], ['ice_shards']);
    play(s, rng, 0, 0);
    expect([s.villain.hp, s.player.hp]).toEqual([10, 9]);
  });
  test('Pineapple Spear countered by Super Strength still deals 1', () => {
    const { s, rng } = withHands(['pineapple_spear'], ['super_strength']);
    play(s, rng, 0, 0);
    expect([s.villain.hp, s.player.hp]).toEqual([9, 9]);
  });
  test('Pineapple Spear vs Crush: spear user takes 3, Crush user takes 1', () => {
    const { s, rng } = withHands(['pineapple_spear'], ['crush']);
    play(s, rng, 0, 0);
    expect([s.villain.hp, s.player.hp]).toEqual([9, 7]);
  });
  test('Pineapple Spear cancels Ice and deals 3', () => {
    const { s, rng } = withHands(['pineapple_spear'], ['ice_shards']);
    play(s, rng, 0, 0);
    expect([s.villain.hp, s.player.hp]).toEqual([7, 10]);
  });
  test('Lightning pierces Ice Barrier', () => {
    const { s, rng } = withHands(['megawatt_pulse'], ['ice_barrier']);
    play(s, rng, 0, 0);
    expect(s.villain.hp).toBe(8);
  });
});

describe('over-time and status cards', () => {
  test('Thunderstorm: no immediate damage, then 1 per turn for 2 turns', () => {
    const { s, rng } = withHands(['thunderstorm', 'super_strength', 'super_strength', 'super_strength', 'super_strength'], ['ice_shards', 'ice_shards', 'ice_shards', 'ice_shards', 'ice_shards']);
    play(s, rng, 0, 0);
    expect(s.villain.hp).toBe(10);
    play(s, rng, 1, 1);
    expect(s.villain.hp).toBe(8); // storm tick 1 + Super Strength 1
    play(s, rng, 2, 2);
    expect(s.villain.hp).toBe(6); // storm tick 2 + Super Strength 1
    play(s, rng, 3, 3);
    expect(s.villain.hp).toBe(5); // storm over, only Super Strength
  });
  test('Regeneration heals now and on the next turn only', () => {
    const { s, rng } = withHands(['regeneration', 'ice_shards', 'ice_shards'], ['ice_shards', 'ice_shards', 'ice_shards']);
    s.player.hp = 5;
    play(s, rng, 0, 0); // heal 1, take 1 from Ice Shards (clash)
    expect(s.player.hp).toBe(5);
    play(s, rng, 1, 1); // heal 1 at start, then clash 1 each way
    expect(s.player.hp).toBe(5);
    play(s, rng, 2, 2);
    expect(s.player.hp).toBe(4);
  });
  test('Overcharge makes Lightning deal +1 until a Muscle hit', () => {
    const { s, rng } = withHands(['overcharge', 'shocking_fist', 'shocking_fist'], ['ice_shards', 'ice_shards', 'super_strength']);
    play(s, rng, 0, 0);
    play(s, rng, 1, 1);
    expect(s.villain.hp).toBe(8); // Shocking Fist 2 (cancels Ice)
    s.player.hand[2] = 'shocking_fist';
    play(s, rng, 2, 2); // Muscle counters Lightning: fist cancelled, Super Strength hits and ends Overcharge
    expect(s.player.statuses.overchargeActive).toBe(false);
  });
  test('Overheat: next turn Fire deals +1 and Ice cannot counter it', () => {
    const { s, rng } = withHands(['overheat', 'heat_vision'], ['super_strength', 'ice_shards']);
    play(s, rng, 0, 0);
    expect(s.player.statuses.overheatNext).toBe(true);
    const before = s.villain.hp;
    play(s, rng, 1, 1);
    expect(before - s.villain.hp).toBe(2);
  });
  test('Overheat is cancelled by Ice and sets nothing up', () => {
    const { s, rng } = withHands(['overheat'], ['ice_shards']);
    play(s, rng, 0, 0);
    expect(s.player.statuses.overheatNext).toBe(false);
  });
  test('Frost Breath restricts the opponent to Fire for one turn', () => {
    const { s, rng } = withHands(['frost_breath', 'super_strength'], ['super_strength', 'ice_shards', 'heat_vision']);
    play(s, rng, 0, 0);
    expect(s.villain.statuses.frostBreathNext).toBe(true);
    expect(s.villain.hand[s.villainPendingSlot]).toBe('heat_vision');
    play(s, rng, 1, s.villainPendingSlot);
    expect(s.villain.statuses.frostBreathNext).toBe(false);
  });
  test('Puddle: opponent takes 1 whenever they use Lightning for 3 turns', () => {
    const { s, rng } = withHands(['puddle', 'ice_shards', 'ice_shards', 'ice_shards', 'ice_shards'], ['super_strength', 'shocking_fist', 'shocking_fist', 'shocking_fist', 'shocking_fist']);
    play(s, rng, 0, 0);
    const hp = s.villain.hp;
    play(s, rng, 1, 1); // villain Lightning into Ice Shards: Lightning cancels Ice; Puddle shocks
    expect(hp - s.villain.hp).toBe(1);
  });
  test('Duct Tape vs Shocking Fist: both resolve, Lightning is locked after', () => {
    const { s, rng } = withHands(['duct_tape'], ['shocking_fist', 'shocking_fist']);
    play(s, rng, 0, 0);
    expect(s.player.hp).toBe(9);
    expect(s.villain.statuses.ductTapeElement).toBe('lightning');
    expect(s.villain.statuses.ductTapeTurns).toBe(3);
  });
  test('Enrage blocks 1 and adds +1 to the next attack that hits', () => {
    const { s, rng } = withHands(['enrage', 'super_strength'], ['super_strength', 'ice_shards']);
    play(s, rng, 0, 0);
    expect(s.player.hp).toBe(10); // 1 damage blocked
    const hp = s.villain.hp;
    play(s, rng, 1, 1);
    expect(hp - s.villain.hp).toBe(2);
  });
  test('Egg Shield blocks 1 damage but a bigger hit shatters it and lands', () => {
    const { s, rng } = withHands(['megawatt_pulse'], ['super_strength']);
    s.villain.statuses.eggShieldTurns = 3;
    // Muscle counters Lightning, so use Death Ray (Fire cancels Muscle) for a clean 3
    s.player.hand[0] = 'death_ray';
    play(s, rng, 0, 0);
    expect(s.villain.hp).toBe(7);
    expect(s.villain.statuses.eggShieldTurns).toBe(0);
  });
  test('Ban Hammer: the third use defeats the opponent', () => {
    const { s, rng } = withHands(['ban_hammer', 'ban_hammer', 'ban_hammer'], ['ice_shards', 'ice_shards', 'ice_shards']);
    play(s, rng, 0, 0);
    play(s, rng, 1, 1);
    expect(s.villain.statuses.banWarnings).toBe(2);
    play(s, rng, 2, 2);
    expect(s.phase).toBe('victory');
  });
  test('Alien Egg bursts for 5 when the opponent repeats an element', () => {
    const { s, rng } = withHands(['alien_egg', 'ice_shards'], ['super_strength', 'super_strength']);
    play(s, rng, 0, 0);
    const hp = s.villain.hp;
    play(s, rng, 1, 1);
    expect(hp - s.villain.hp).toBeGreaterThanOrEqual(5);
  });
  test('g-Virus zombie deals 1 per turn', () => {
    const { s, rng } = withHands(['g_virus', 'ice_shards'], ['shocking_fist', 'ice_shards']);
    play(s, rng, 0, 0);
    expect(s.player.statuses.zombies).toBe(1);
  });
  test('Liquify removes the played card; a later Liquify of another card returns the first', () => {
    const { s, rng } = withHands(['liquify', 'liquify'], ['super_strength', 'shocking_fist']);
    play(s, rng, 0, 0);
    expect(isSlotPlayable(s.villain, s.player, 0).playable).toBe(false);
    s.player.cooldowns = [0, 0, 0, 0, 0];
    play(s, rng, 1, 1);
    expect(isSlotPlayable(s.villain, s.player, 0).playable).toBe(true);
    expect(isSlotPlayable(s.villain, s.player, 1).playable).toBe(false);
  });
  test('Super Speed deals 1 and reveals the next enemy card', () => {
    const { s, rng } = withHands(['super_speed', 'ice_shards'], ['ice_shards', 'ice_shards']);
    play(s, rng, 0, 0);
    expect(s.villain.hp).toBe(9);
    expect(s.player.statuses.superSpeedRevealNext).toBe(true);
    play(s, rng, 1, 1);
    expect(s.player.statuses.superSpeedRevealNext).toBe(false);
  });
  test('Super Speed vs Super Speed: both deal damage, neither gets the preview', () => {
    const { s, rng } = withHands(['super_speed', 'ice_shards'], ['super_speed', 'ice_shards']);
    play(s, rng, 0, 0);
    expect([s.player.hp, s.villain.hp]).toEqual([9, 9]);
    expect(s.player.statuses.superSpeedRevealNext).toBe(false);
    expect(s.villain.statuses.superSpeedRevealNext).toBe(false);
  });
  test('Super Speed against a different Muscle card still gets the preview', () => {
    const { s, rng } = withHands(['super_speed', 'ice_shards'], ['super_strength', 'ice_shards']);
    play(s, rng, 0, 0);
    expect(s.player.statuses.superSpeedRevealNext).toBe(true);
  });
  test('Flame On cancels Muscle, heals, and burns a later attacker', () => {
    const { s, rng } = withHands(['flame_on', 'ice_shards'], ['super_strength', 'ice_shards']);
    s.player.hp = 8;
    play(s, rng, 0, 0);
    expect(s.player.hp).toBe(9);
    const hp = s.villain.hp;
    play(s, rng, 1, 1); // villain Ice Shards hits the hero: thorns burn the villain
    expect(hp - s.villain.hp).toBe(2);
  });
  test('a Muscle hit ends the target Thunderstorm', () => {
    const { s, rng } = withHands(['thunderstorm', 'ice_shards'], ['ice_shards', 'super_strength']);
    play(s, rng, 0, 0);
    expect(s.player.statuses.thunderstormTurns).toBeGreaterThan(0);
    s.player.hand[1] = 'ice_shards';
    play(s, rng, 1, 1);
    expect(s.player.statuses.thunderstormTurns).toBe(0);
  });
});

describe('cosmic passives', () => {
  test('Star Burst: a hit of more than 1 damages the attacker', () => {
    const { s, rng } = withHands(['death_ray'], ['super_strength']);
    s.villain.hand = pad(['super_strength', 'ice_shards', 'heat_vision', 'shocking_fist', 'star_burst']);
    play(s, rng, 0, 0);
    expect(s.player.hp).toBe(9);
  });
  test('Life Harvest: heal 1 when dealing more than 1', () => {
    const { s, rng } = withHands(['death_ray'], ['super_strength']);
    s.player.hand = pad(['death_ray', 'ice_shards', 'heat_vision', 'shocking_fist', 'life_harvest']);
    s.player.hp = 5;
    play(s, rng, 0, 0);
    expect(s.player.hp).toBe(6);
  });
  test('Life Harvest: no heal for a 1-damage hit', () => {
    const { s, rng } = withHands(['heat_vision'], ['super_strength']);
    s.player.hand = pad(['heat_vision', 'ice_shards', 'heat_vision', 'shocking_fist', 'life_harvest']);
    s.player.hp = 5;
    play(s, rng, 0, 0);
    expect(s.player.hp).toBe(5);
  });
  test('Nebula Gas lets a countered card work anyway', () => {
    const { s, rng } = withHands(['heat_vision'], ['ice_shards'], 0);
    s.player.hand = pad(['heat_vision', 'ice_shards', 'heat_vision', 'shocking_fist', 'nebula_gas']);
    play(s, rng, 0, 0);
    expect(s.villain.hp).toBe(9);
  });
  test('Comet Strike: a counter can add 1 extra damage', () => {
    const { s, rng } = withHands(['heat_vision'], ['super_strength'], 0);
    s.player.hand = pad(['heat_vision', 'ice_shards', 'heat_vision', 'shocking_fist', 'comet_strike']);
    play(s, rng, 0, 0);
    expect(s.villain.hp).toBe(8);
  });
});
