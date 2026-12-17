import { describe, expect, test } from 'bun:test';
import { SeededRNG } from '../engine/rng';
import { createBattleState, isSlotPlayable, playTurn } from './state';
import type { PlayerProgress } from './types';

function freshProgress(): PlayerProgress {
  return {
    xp: 0, gems: 0, wins: 0, crimeWaves: 0, henchmen: 0, eventSummons: {}, unlockedCards: [], unlockedGear: [],
    equippedPlayerHpGear: null, equippedVillainDebuffGear: null, equippedMask: false, equippedBurger: false,
    defeatedVillains: [], achievements: [],
  };
}

function setup(
  pHand: [string, string, string, string, string],
  vHand: [string, string, string, string, string],
  seed = 'test-1',
) {
  const rng = new SeededRNG(seed);
  const progress = freshProgress();
  const state = createBattleState('the_firebug', pHand, progress, null, rng);
  state.player.hp = state.player.maxHp = 10;
  state.villain.hp = state.villain.maxHp = 10;
  state.villain.hand = [...vHand];
  state.villainPendingSlot = 0;
  return { state, progress, rng };
}

describe('style counter cycle with 1-damage cards', () => {
  const cases: [string, string, number, number][] = [
    ['wind_slash', 'plasma_beam', 10, 9],
    ['plasma_beam', 'wind_slash', 9, 10],
    ['plasma_beam', 'alloy_punch', 10, 9],
    ['alloy_punch', 'plasma_beam', 9, 10],
    ['alloy_punch', 'sonic_pulse', 10, 9],
    ['sonic_pulse', 'alloy_punch', 9, 10],
    ['sonic_pulse', 'wind_slash', 10, 9],
    ['wind_slash', 'sonic_pulse', 9, 10],
    ['plasma_beam', 'plasma_beam', 9, 9],
    ['wind_slash', 'wind_slash', 9, 9],
    ['alloy_punch', 'alloy_punch', 9, 9],
    ['sonic_pulse', 'sonic_pulse', 9, 9],
    ['plasma_beam', 'sonic_pulse', 9, 9],
    ['wind_slash', 'alloy_punch', 9, 9],
  ];
  for (const [pCard, vCard, hpP, hpV] of cases) {
    test(`${pCard} vs ${vCard}`, () => {
      const { state, progress, rng } = setup([pCard, pCard, pCard, pCard, pCard], [vCard, vCard, vCard, vCard, vCard]);
      playTurn(state, 0, progress, rng);
      expect(state.player.hp).toBe(hpP);
      expect(state.villain.hp).toBe(hpV);
    });
  }
});

describe('new card mechanics (Armor, Barriers, Drones, Traps, Bombs, DoTs, Marks, Mirror)', () => {
  test('priority barrier blocks same-turn hit unless pierced', () => {
    const a = setup(['plasma_beam', 'plasma_beam', 'plasma_beam', 'plasma_beam', 'plasma_beam'], ['cyclone_barrier', 'cyclone_barrier', 'cyclone_barrier', 'cyclone_barrier', 'cyclone_barrier']);
    playTurn(a.state, 0, a.progress, a.rng);
    expect(a.state.villain.hp).toBe(10);

    const b = setup(['magma_lance', 'magma_lance', 'magma_lance', 'magma_lance', 'magma_lance'], ['heat_shield', 'heat_shield', 'heat_shield', 'heat_shield', 'heat_shield']);
    playTurn(b.state, 0, b.progress, b.rng);
    expect(b.state.villain.hp).toBe(9);
  });

  test('Armor absorbs damage before Life', () => {
    const { state, progress, rng } = setup(['overplate', 'plasma_beam', 'plasma_beam', 'plasma_beam', 'plasma_beam'], ['alloy_punch', 'alloy_punch', 'alloy_punch', 'alloy_punch', 'alloy_punch']);
    playTurn(state, 0, progress, rng);
    expect(state.player.hp).toBe(10);
    expect(state.player.statuses.armor).toBe(2);
  });

  test('Alloy Drones deal damage per turn and absorb incoming hits', () => {
    const { state, progress, rng } = setup(['deploy_sentry', 'alloy_punch', 'alloy_punch', 'alloy_punch', 'alloy_punch'], ['alloy_punch', 'alloy_punch', 'alloy_punch', 'alloy_punch', 'alloy_punch']);
    playTurn(state, 0, progress, rng);
    // Villain hit popped our drone, no hp lost
    expect(state.player.hp).toBe(10);
    expect(state.player.statuses.drones).toBe(0);
  });

  test('Tempest Mirror reflects Plasma card back at attacker', () => {
    const { state, progress, rng } = setup(['tempest_mirror', 'plasma_beam', 'plasma_beam', 'plasma_beam', 'plasma_beam'], ['death_ray', 'death_ray', 'death_ray', 'death_ray', 'death_ray']);
    playTurn(state, 0, progress, rng);
    expect(state.player.hp).toBe(10);
    expect(state.villain.hp).toBe(6); // 1 from mirror + 3 reflected Death Ray
  });

  test('Ban Hammer triggers instant defeat on 3rd warning', () => {
    const { state, progress, rng } = setup(['ban_hammer', 'plasma_beam', 'plasma_beam', 'plasma_beam', 'plasma_beam'], ['plasma_beam', 'plasma_beam', 'plasma_beam', 'plasma_beam', 'plasma_beam']);
    for (let i = 0; i < 3; i++) {
      state.villainPendingSlot = 0;
      playTurn(state, 0, progress, rng);
      state.player.cooldowns = [0, 0, 0, 0, 0];
    }
    expect(state.phase).toBe('victory');
  });

  test('Delayed bomb explodes after N turns', () => {
    const { state, progress, rng } = setup(['blaze_detonator', 'cauterize', 'cauterize', 'cauterize', 'cauterize'], ['silence_force', 'silence_force', 'silence_force', 'silence_force', 'silence_force']);
    playTurn(state, 0, progress, rng);
    expect(state.villain.hp).toBe(10);
    state.villainPendingSlot = 1;
    playTurn(state, 1, progress, rng);
    expect(state.villain.hp).toBe(10);
    state.villainPendingSlot = 1;
    playTurn(state, 2, progress, rng);
    expect(state.villain.hp).toBe(7);
  });

  test('Alien Egg bursts for 5 damage when opponent repeats style', () => {
    const { state, progress, rng } = setup(['alien_egg', 'alloy_punch', 'alloy_punch', 'alloy_punch', 'alloy_punch'], ['plasma_beam', 'plasma_beam', 'plasma_beam', 'plasma_beam', 'plasma_beam']);
    playTurn(state, 0, progress, rng); // Plants egg while foe plays plasma (recorded as foeLastElement on next trap check? Wait: foeLastElement is updated each turn)
    expect(state.villain.hp).toBe(10);
    state.villainPendingSlot = 1;
    playTurn(state, 1, progress, rng); // Foe repeats plasma -> Alien Egg bursts for 5!
    expect(state.villain.hp).toBeLessThanOrEqual(5);
  });

  test('Vaporize Slot banishes played villain slot and Shear Gust locks to Plasma', () => {
    const { state, progress, rng } = setup(['vaporize_slot', 'shear_gust', 'alloy_punch', 'alloy_punch', 'alloy_punch'], ['wind_slash', 'alloy_punch', 'wind_slash', 'wind_slash', 'wind_slash']);
    playTurn(state, 0, progress, rng);
    expect(isSlotPlayable(state.villain, state.player, 0).playable).toBe(false);
    state.villainPendingSlot = 1;
    playTurn(state, 1, progress, rng);
    expect(isSlotPlayable(state.villain, state.player, 2).reason).toBe('PLASMA Only');
  });

  test('Cosmic passive Star Burst retaliates when taking 2+ damage', () => {
    const { state, progress, rng } = setup(['armor_lock', 'star_burst', 'plasma_beam', 'plasma_beam', 'plasma_beam'], ['death_ray', 'death_ray', 'death_ray', 'death_ray', 'death_ray']);
    state.player.statuses.armor = 0;
    playTurn(state, 2, progress, rng); // 1 from plasma_beam + 1 from Star Burst retaliation
    expect(state.player.hp).toBe(7);
    expect(state.villain.hp).toBe(8);
  });

  test('Active Cosmic Starlight Lance deals 2 neutral damage and cannot be countered by cycle', () => {
    const { state, progress, rng } = setup(['starlight_lance', 'plasma_beam', 'plasma_beam', 'plasma_beam', 'plasma_beam'], ['sonic_pulse', 'sonic_pulse', 'sonic_pulse', 'sonic_pulse', 'sonic_pulse']);
    playTurn(state, 0, progress, rng);
    expect(state.villain.hp).toBe(8);
  });
});
