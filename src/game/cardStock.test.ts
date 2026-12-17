import { describe, expect, test } from 'bun:test';
import { isCardAvailable, sanitizeDeck, unlockCard } from './cardStock';
import { getCardById } from './cards';
import type { PlayerProgress } from './types';

function progress(): PlayerProgress {
  return {
    xp: 0, gems: 0, wins: 0, crimeWaves: 0, henchmen: 0, eventSummons: {}, unlockedCards: [], unlockedGear: [],
    equippedPlayerHpGear: null, equippedVillainDebuffGear: null, equippedMask: false, equippedBurger: false,
    defeatedVillains: [], achievements: [],
  };
}

describe('card stock (permanent unlocks)', () => {
  test('regular cards are always available; rare and cosmic cards unlock permanently', () => {
    const p = progress();
    expect(isCardAvailable(p, getCardById('plasma_beam'))).toBe(true);
    expect(isCardAvailable(p, getCardById('death_ray'))).toBe(false);
    expect(isCardAvailable(p, getCardById('star_burst'))).toBe(false);
    expect(unlockCard(p, 'death_ray')).toBe(true);
    expect(unlockCard(p, 'death_ray')).toBe(false);
    expect(unlockCard(p, 'star_burst')).toBe(true);
    expect(isCardAvailable(p, getCardById('death_ray'))).toBe(true);
    expect(isCardAvailable(p, getCardById('star_burst'))).toBe(true);
  });

  test('sanitizeDeck replaces locked or duplicate cards with unused regular cards', () => {
    const p = progress();
    const deck = sanitizeDeck(['death_ray', 'wind_slash', 'wind_slash', 'sonic_pulse', 'star_burst'], p);
    expect(new Set(deck).size).toBe(5);
    for (const id of deck) expect(isCardAvailable(p, getCardById(id))).toBe(true);
    expect(deck[1]).toBe('wind_slash');
  });

  test('sanitizeDeck keeps unlocked rare & cosmic cards in place', () => {
    const p = progress();
    unlockCard(p, 'death_ray');
    unlockCard(p, 'comet_strike');
    const deck = sanitizeDeck(['death_ray', 'wind_slash', 'alloy_punch', 'sonic_pulse', 'comet_strike'], p);
    expect(deck[0]).toBe('death_ray');
    expect(deck[4]).toBe('comet_strike');
  });
});
