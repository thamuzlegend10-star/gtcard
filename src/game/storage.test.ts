import { beforeEach, describe, expect, test } from 'bun:test';
import { ITEM_CATALOG, itemIdByName } from './items';
import { loadProgress, migrateLegacyCosmetics, saveProgress, sanitizeBackpack, sanitizeEquipped } from './storage';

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

const id = (n: string) => itemIdByName(n)!;

describe('storage backpack', () => {
  test('loads empty backpack and equipped for a brand new player', () => {
    const p = loadProgress();
    expect(p.backpack).toEqual({});
    expect(Object.values(p.equipped).every((v) => v === null)).toBe(true);
  });

  test('migrates legacy cosmetics into the backpack', () => {
    store.set(KEY, JSON.stringify({ cosmetics: ['Fire Punk Hair', 'Anubis Mask', 'Not A Real Item'] }));
    expect(loadProgress().backpack).toEqual({ [id('Fire Punk Hair')]: 1, [id('Anubis Mask')]: 1 });
  });

  test('migration never lowers an existing count', () => {
    const out = migrateLegacyCosmetics(['Fire Punk Hair'], { [id('Fire Punk Hair')]: 3 });
    expect(out[id('Fire Punk Hair')]).toBe(3);
  });

  test('sanitizeBackpack drops bad entries', () => {
    const [a, b, c, d] = ITEM_CATALOG.map((i) => i.id);
    const out = sanitizeBackpack({ [a]: 2.9, ghost: 4, [b]: -1, [c]: NaN, [d]: '5' });
    expect(out).toEqual({ [a]: 2 });
  });

  test('sanitizeBackpack tolerates non-objects', () => {
    for (const bad of [null, [], 'x', 7]) expect(sanitizeBackpack(bad)).toEqual({});
  });

  test('sanitizeEquipped nulls unowned, unknown and wrong-kind items', () => {
    const hair = id('Fire Punk Hair');
    const mask = id('Anubis Mask');
    const out = sanitizeEquipped(
      { hair, mask: id('Plain Domino Mask'), suit: 'nope', cape: hair, weapon: 5 },
      { [hair]: 1, [mask]: 1 },
    );
    expect(out.hair).toBe(hair);
    expect(out.mask).toBeNull(); // not owned
    expect(out.suit).toBeNull(); // unknown
    expect(out.cape).toBeNull(); // wrong kind
    expect(out.weapon).toBeNull();
  });

  test('old save without the new fields still loads with every other field intact', () => {
    store.set(KEY, JSON.stringify({ xp: 42, gems: 7, wins: 3, achievements: ['crime_fighter'] }));
    const p = loadProgress();
    expect([p.xp, p.gems, p.wins, p.achievements]).toEqual([42, 7, 3, ['crime_fighter']]);
    expect(p.backpack).toEqual({});
  });

  test('saved progress no longer contains a cosmetics field', () => {
    store.set(KEY, JSON.stringify({ cosmetics: ['Anubis Mask'] }));
    saveProgress(loadProgress());
    const saved = JSON.parse(store.get(KEY)!);
    expect('cosmetics' in saved).toBe(false);
    expect(saved.backpack).toEqual({ [id('Anubis Mask')]: 1 });
  });
});

describe('sanitizeUnlockedGear', () => {
  test('keeps real gear once, drops unknown ids left by old saves, ignores non-arrays', async () => {
    const { sanitizeUnlockedGear } = await import('./gear');
    expect(sanitizeUnlockedGear(['super_logo_crown', 'kamishimo', 'super_logo_crown', 42, 'macho_mustache'])).toEqual(['super_logo_crown', 'macho_mustache']);
    expect(sanitizeUnlockedGear(['kamishimo', 'blanket_cape'])).toEqual([]);
    expect(sanitizeUnlockedGear(undefined)).toEqual([]);
    expect(sanitizeUnlockedGear('super_logo_crown')).toEqual([]);
  });
});

describe('loading a save with leftover cosmetic ids in unlockedGear', () => {
  test('drops them so the Gear tab count and list stay honest', () => {
    store.set(KEY, JSON.stringify({ unlockedGear: ['kamishimo', 'halo_of_embers', 'macho_mustache'] }));
    expect(loadProgress().unlockedGear).toEqual(['macho_mustache']);
  });
});
