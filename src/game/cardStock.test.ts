import { describe, expect, test } from 'bun:test';
import { SeededRNG } from '../engine/rng';
import {
  addRareCopy,
  consumeRareCards,
  isCardAvailable,
  ownedCopies,
  sanitizeDeck,
  withRareCopies,
} from './cardStock';
import { getCardById } from './cards';
import { emptyEquipped } from './items';
import { createBattleState, fleeBattle, playTurn } from './state';
import type { PlayerProgress } from './types';

function progress(): PlayerProgress {
  return {
    xp: 0, gems: 0, wins: 0, crimeWaves: 0, henchmen: 0, eventSummons: {}, unlockedCards: [], rareCopies: {},
    unlockedGear: [], equippedPlayerHpGear: null, equippedVillainDebuffGear: null, equippedMask: false,
    equippedBurger: false, backpack: {}, equipped: emptyEquipped(), defeatedVillains: [], achievements: [],
  } as PlayerProgress;
}
type Hand = [string, string, string, string, string];

describe('card stock', () => {
  test('regular cards are always available; rare cards need a copy; cosmic cards need to be unlocked', () => {
    const p = progress();
    expect(isCardAvailable(p, getCardById('heat_vision'))).toBe(true);
    expect(isCardAvailable(p, getCardById('death_ray'))).toBe(false);
    expect(isCardAvailable(p, getCardById('star_burst'))).toBe(false);
    addRareCopy(p, 'death_ray');
    p.unlockedCards.push('star_burst');
    expect(isCardAvailable(p, getCardById('death_ray'))).toBe(true);
    expect(isCardAvailable(p, getCardById('star_burst'))).toBe(true);
  });

  test('addRareCopy stacks copies and records the card as discovered', () => {
    const p = progress();
    addRareCopy(p, 'death_ray');
    addRareCopy(p, 'death_ray');
    expect(ownedCopies(p, 'death_ray')).toBe(2);
    expect(p.unlockedCards).toContain('death_ray');
  });

  test('consumeRareCards uses one copy per rare card and leaves regular and cosmic cards alone', () => {
    const p = progress();
    addRareCopy(p, 'death_ray');
    addRareCopy(p, 'death_ray');
    addRareCopy(p, 'ban_hammer');
    p.unlockedCards.push('star_burst');
    const used = consumeRareCards(p, ['death_ray', 'ban_hammer', 'heat_vision', 'star_burst', 'ice_shards']);
    expect(used.sort()).toEqual(['ban_hammer', 'death_ray']);
    expect(ownedCopies(p, 'death_ray')).toBe(1);
    expect(ownedCopies(p, 'ban_hammer')).toBe(0);
    expect(p.unlockedCards).toContain('star_burst');
  });

  test('sanitizeDeck swaps cards that are no longer available for unused regular cards', () => {
    const p = progress();
    const deck = sanitizeDeck(['death_ray', 'ice_shards', 'super_strength', 'shocking_fist', 'star_burst'], p);
    expect(new Set(deck).size).toBe(5);
    for (const id of deck) expect(isCardAvailable(p, getCardById(id))).toBe(true);
    expect(deck[1]).toBe('ice_shards');
  });

  test('sanitizeDeck keeps an owned rare card in place', () => {
    const p = progress();
    addRareCopy(p, 'death_ray');
    const deck = sanitizeDeck(['death_ray', 'ice_shards', 'super_strength', 'shocking_fist', 'heat_vision'], p);
    expect(deck[0]).toBe('death_ray');
  });

  test('old saves keep their unlocked rare cards as one copy each', () => {
    const out = withRareCopies({ unlockedCards: ['death_ray', 'star_burst'] });
    expect(out).toEqual({ death_ray: 1 });
  });
  test('saves that already track copies are left alone', () => {
    expect(withRareCopies({ unlockedCards: ['death_ray'], rareCopies: { death_ray: 3, junk: -2 } })).toEqual({ death_ray: 3 });
  });
});

describe('fights use up rare cards', () => {
  const hand: Hand = ['death_ray', 'ice_shards', 'super_strength', 'shocking_fist', 'heat_vision'];
  const start = (p: PlayerProgress) => createBattleState('jimmy_snow', hand, p, null, new SeededRNG('x'));

  test('fleeing uses up the rare card in the hand', () => {
    const p = progress();
    addRareCopy(p, 'death_ray');
    const s = start(p);
    fleeBattle(s, p);
    expect(ownedCopies(p, 'death_ray')).toBe(0);
    expect(s.summary?.usedUpCards).toEqual(['death_ray']);
  });

  test('losing uses up the rare card', () => {
    const p = progress();
    addRareCopy(p, 'death_ray');
    const s = start(p);
    s.player.hp = 1;
    s.villain.hand = ['shocking_fist', 'shocking_fist', 'shocking_fist', 'shocking_fist', 'shocking_fist'];
    s.villainPendingSlot = 0;
    playTurn(s, 1, p, new SeededRNG('y')); // Ice Shards loses to Lightning
    expect(s.phase).toBe('defeat');
    expect(ownedCopies(p, 'death_ray')).toBe(0);
  });

  test('winning uses up the rare card too', () => {
    const p = progress();
    addRareCopy(p, 'death_ray');
    addRareCopy(p, 'death_ray');
    const s = start(p);
    s.villain.hp = 1;
    s.villain.hand = ['super_strength', 'super_strength', 'super_strength', 'super_strength', 'super_strength'];
    s.villainPendingSlot = 0;
    playTurn(s, 0, p, new SeededRNG('z')); // Fire Death Ray cancels Muscle and kills
    expect(s.phase).toBe('victory');
    expect(ownedCopies(p, 'death_ray')).toBe(1);
    expect(s.summary?.usedUpCards).toEqual(['death_ray']);
  });

  test('a battle with no rare cards uses up nothing', () => {
    const p = progress();
    const s = createBattleState('jimmy_snow', ['heat_vision', 'ice_shards', 'super_strength', 'shocking_fist', 'flame_on'], p, null, new SeededRNG('x'));
    fleeBattle(s, p);
    expect(s.summary?.usedUpCards).toEqual([]);
  });
});
