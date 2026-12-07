import { describe, expect, test } from 'bun:test';
import { addItem, equipItem, uniqueOwned, unequipItem, unlockCollectionAchievements, COLLECTION_ACHIEVEMENTS } from './collection';
import { ACHIEVEMENTS } from './gear';
import { ITEM_CATALOG, ITEM_KINDS, RARITIES, emptyEquipped } from './items';
import type { PlayerProgress } from './types';

function blank(): PlayerProgress {
  return {
    xp: 0, gems: 0, wins: 0, crimeWaves: 0, henchmen: 0, eventSummons: {}, unlockedCards: [], unlockedGear: [],
    equippedPlayerHpGear: null, equippedVillainDebuffGear: null, equippedMask: false, equippedBurger: false,
    cosmetics: [], backpack: {}, equipped: emptyEquipped(), defeatedVillains: [], achievements: [],
  } as PlayerProgress;
}
const own = (p: PlayerProgress, ids: string[]) => ids.forEach((id) => addItem(p, id));
const ids = (f: (i: (typeof ITEM_CATALOG)[number]) => boolean) => ITEM_CATALOG.filter(f).map((i) => i.id);
const has = (p: PlayerProgress, id: string) => p.achievements.includes(id);

describe('collection', () => {
  test('has 15 collection achievements and 22 total', () => {
    expect(COLLECTION_ACHIEVEMENTS.length).toBe(15);
    expect(ACHIEVEMENTS.length).toBe(22);
  });

  test('addItem stacks duplicates and flags first copy as new', () => {
    const p = blank();
    const id = ITEM_CATALOG[0].id;
    expect(addItem(p, id)).toEqual({ id, isNew: true, count: 1 });
    expect(addItem(p, id)).toEqual({ id, isNew: false, count: 2 });
  });

  test('addItem ignores unknown ids', () => {
    const p = blank();
    expect(addItem(p, 'nope')).toEqual({ id: 'nope', isNew: false, count: 0 });
    expect(p.backpack).toEqual({});
  });

  test('equipItem rejects unowned and unknown ids', () => {
    const p = blank();
    expect(equipItem(p, ITEM_CATALOG[0].id)).toBe(false);
    expect(equipItem(p, 'nope')).toBe(false);
    expect(p.equipped).toEqual(emptyEquipped());
  });

  test('equipItem replaces the slot and unequipItem clears it', () => {
    const p = blank();
    const [a, b] = ids((i) => i.kind === 'hair');
    own(p, [a, b]);
    expect(equipItem(p, a)).toBe(true);
    expect(equipItem(p, b)).toBe(true);
    expect(p.equipped.hair).toBe(b);
    unequipItem(p, 'hair');
    expect(p.equipped.hair).toBeNull();
  });

  test('first_find at one item; packrat at 10, 25, 50 unique', () => {
    const p = blank();
    const all = ITEM_CATALOG.map((i) => i.id);
    own(p, all.slice(0, 1));
    unlockCollectionAchievements(p);
    expect(has(p, 'first_find')).toBe(true);
    expect(has(p, 'packrat_10')).toBe(false);
    own(p, all.slice(1, 10));
    unlockCollectionAchievements(p);
    expect(has(p, 'packrat_10')).toBe(true);
    expect(has(p, 'packrat_25')).toBe(false);
    own(p, all.slice(10, 25));
    unlockCollectionAchievements(p);
    expect(has(p, 'packrat_25')).toBe(true);
    expect(has(p, 'packrat_50')).toBe(false);
    own(p, all.slice(25, 50));
    unlockCollectionAchievements(p);
    expect(has(p, 'packrat_50')).toBe(true);
    expect(uniqueOwned(p)).toBe(50);
  });

  test('full_spectrum needs one of every rarity', () => {
    const p = blank();
    own(p, RARITIES.slice(0, 4).map((r) => ids((i) => i.rarity === r)[0]));
    unlockCollectionAchievements(p);
    expect(has(p, 'full_spectrum')).toBe(false);
    own(p, ids((i) => i.rarity === 'legendary').slice(0, 1));
    unlockCollectionAchievements(p);
    expect(has(p, 'full_spectrum')).toBe(true);
    expect(has(p, 'legend_hunter')).toBe(true);
  });

  test('legend_hunter only with a legendary', () => {
    const p = blank();
    own(p, ids((i) => i.rarity !== 'legendary'));
    unlockCollectionAchievements(p);
    expect(has(p, 'legend_hunter')).toBe(false);
  });

  test('set_<kind> needs every item of that kind', () => {
    for (const kind of ITEM_KINDS) {
      const p = blank();
      const all = ids((i) => i.kind === kind);
      own(p, all.slice(1));
      unlockCollectionAchievements(p);
      expect(has(p, `set_${kind}`)).toBe(false);
      own(p, all.slice(0, 1));
      unlockCollectionAchievements(p);
      expect(has(p, `set_${kind}`)).toBe(true);
    }
  });

  test('hoarder needs 5 copies of one item', () => {
    const p = blank();
    const id = ITEM_CATALOG[3].id;
    for (let n = 0; n < 4; n++) addItem(p, id);
    unlockCollectionAchievements(p);
    expect(has(p, 'hoarder')).toBe(false);
    addItem(p, id);
    unlockCollectionAchievements(p);
    expect(has(p, 'hoarder')).toBe(true);
  });

  test('dressed_to_kill needs all six slots equipped', () => {
    const p = blank();
    const firsts = ITEM_KINDS.map((k) => ids((i) => i.kind === k)[0]);
    own(p, firsts);
    firsts.slice(0, 5).forEach((id) => equipItem(p, id));
    unlockCollectionAchievements(p);
    expect(has(p, 'dressed_to_kill')).toBe(false);
    equipItem(p, firsts[5]);
    unlockCollectionAchievements(p);
    expect(has(p, 'dressed_to_kill')).toBe(true);
  });

  test('completionist lists each achievement exactly once even with everything owned', () => {
    const p = blank();
    own(p, ITEM_CATALOG.map((i) => i.id));
    for (const id of ITEM_CATALOG.map((i) => i.id)) for (let n = 0; n < 4; n++) addItem(p, id);
    ITEM_KINDS.forEach((k) => equipItem(p, ids((i) => i.kind === k)[0]));
    const first = unlockCollectionAchievements(p);
    expect(first.length).toBe(15);
    expect(new Set(first.map((a) => a.id)).size).toBe(15);
    expect(has(p, 'completionist')).toBe(true);
    expect(unlockCollectionAchievements(p)).toEqual([]);
  });

  test('already unlocked achievements are not returned again', () => {
    const p = blank();
    p.achievements.push('first_find');
    own(p, [ITEM_CATALOG[0].id]);
    expect(unlockCollectionAchievements(p)).toEqual([]);
  });
});
