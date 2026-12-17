import { beforeEach, describe, expect, test } from 'bun:test';
import { sanitizeUnlockedGear } from './gear';
import { loadProgress, saveProgress } from './storage';

const KEY = 'gt_crimefighting_progress_v1';
let store: Map<string, string>;

beforeEach(() => {
  store = new Map();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
});

describe('storage progress (no backpack/clothes)', () => {
  test('loads defaults for a brand new player', () => {
    const p = loadProgress();
    expect(p.gems).toBe(500);
    expect(p.unlockedCards).toEqual([]);
    expect('backpack' in p).toBe(false);
    expect('equipped' in p).toBe(false);
  });

  test('preserves core stats and drops unknown card ids from old saves', () => {
    store.set(KEY, JSON.stringify({ xp: 42, gems: 700, wins: 3, unlockedCards: ['death_ray', 'old_nonexistent'], achievements: ['crime_fighter'] }));
    const p = loadProgress();
    expect([p.xp, p.gems, p.wins]).toEqual([42, 700, 3]);
    expect(p.unlockedCards).toEqual(['death_ray']);
    expect(p.achievements).toEqual(['crime_fighter']);
  });

  test('saved progress omits legacy backpack and cosmetics fields', () => {
    store.set(KEY, JSON.stringify({ cosmetics: ['Anubis Mask'], backpack: { x: 1 }, xp: 10 }));
    saveProgress(loadProgress());
    const saved = JSON.parse(store.get(KEY)!);
    expect('cosmetics' in saved).toBe(false);
    expect('backpack' in saved).toBe(false);
  });
});

describe('sanitizeUnlockedGear', () => {
  test('keeps valid gear once and drops invalid entries', () => {
    expect(sanitizeUnlockedGear(['super_logo_crown', 'kamishimo', 'super_logo_crown', 42, 'macho_mustache'])).toEqual(['super_logo_crown', 'macho_mustache']);
    expect(sanitizeUnlockedGear(undefined)).toEqual([]);
    expect(sanitizeUnlockedGear('super_logo_crown')).toEqual([]);
  });
});
