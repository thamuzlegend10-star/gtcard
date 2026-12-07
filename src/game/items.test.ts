import { describe, expect, test } from 'bun:test';
import { GENERAL_DROPS } from './gear';
import {
  ITEM_CATALOG,
  ITEM_KINDS,
  LOOK_PALETTE,
  LOOK_SHAPES,
  RARITIES,
  getItemById,
  itemIdByName,
} from './items';
import { VILLAIN_CATALOG } from './villains';

const TABLE: Record<string, number[]> = {
  hair: [4, 4, 2, 1, 0],
  mask: [4, 3, 2, 1, 0],
  suit: [4, 2, 3, 1, 1],
  cape: [3, 3, 2, 1, 1],
  weapon: [4, 3, 2, 1, 1],
  badge: [5, 3, 1, 1, 0],
};

const LEGACY: [string, string, string][] = [
  ['Hero Portrait - Buddy', 'badge', 'common'],
  ['Black Superhero Suit', 'suit', 'common'],
  ['Blade Fragment', 'weapon', 'common'],
  ['Bubble Blocks', 'badge', 'common'],
  ['Manhole Cover', 'weapon', 'common'],
  ['Roughed-up Anime Hair', 'hair', 'common'],
  ['Long Polka Dot Hair', 'hair', 'common'],
  ['Heroic Tights of Prevention', 'suit', 'uncommon'],
  ['Axolotl Hood', 'hair', 'uncommon'],
  ['Spring-Loaded Fists', 'weapon', 'uncommon'],
  ['Bubblicious Hair', 'hair', 'uncommon'],
  ['Blanket Cape', 'cape', 'uncommon'],
  ['Gold Superhero Suit', 'suit', 'rare'],
  ['Kamishimo', 'suit', 'rare'],
  ['Fire Punk Hair', 'hair', 'rare'],
  ["Rayman's Hoodie", 'suit', 'rare'],
  ['Anubis Mask', 'mask', 'epic'],
  ["Loki's Scepter", 'weapon', 'epic'],
];

describe('item catalog', () => {
  test('has 63 unique ids and unique names', () => {
    expect(ITEM_CATALOG.length).toBe(63);
    expect(new Set(ITEM_CATALOG.map((i) => i.id)).size).toBe(63);
    expect(new Set(ITEM_CATALOG.map((i) => i.name)).size).toBe(63);
  });

  test('kind by rarity counts match the spec table', () => {
    for (const kind of ITEM_KINDS) {
      const counts = RARITIES.map((r) => ITEM_CATALOG.filter((i) => i.kind === kind && i.rarity === r).length);
      expect(counts).toEqual(TABLE[kind]);
    }
    const totals = RARITIES.map((r) => ITEM_CATALOG.filter((i) => i.rarity === r).length);
    expect(totals).toEqual([24, 18, 12, 6, 3]);
    const sizes = ITEM_KINDS.map((k) => ITEM_CATALOG.filter((i) => i.kind === k).length);
    expect(sizes).toEqual([11, 10, 11, 10, 11, 10]);
  });

  test('legendaries are one suit, one cape, one weapon', () => {
    const kinds = ITEM_CATALOG.filter((i) => i.rarity === 'legendary').map((i) => i.kind).sort();
    expect(kinds).toEqual(['cape', 'suit', 'weapon']);
  });

  test('legacy cosmetics keep name, kind and rarity', () => {
    for (const [name, kind, rarity] of LEGACY) {
      const item = getItemById(itemIdByName(name)!);
      expect(item?.kind).toBe(kind as never);
      expect(item?.rarity).toBe(rarity as never);
    }
  });

  test('every villain exclusive cosmetic resolves to an item', () => {
    for (const v of VILLAIN_CATALOG) {
      for (const name of v.exclusiveCosmetics ?? []) expect(itemIdByName(name)).toBeDefined();
    }
  });

  test('every general drop name resolves', () => {
    for (const name of GENERAL_DROPS) expect(itemIdByName(name)).toBeDefined();
  });

  test('looks use allowed shapes and palette colors', () => {
    for (const i of ITEM_CATALOG) {
      expect(LOOK_SHAPES[i.kind]).toContain(i.look.shape);
      expect(LOOK_PALETTE).toContain(i.look.c1);
      expect(LOOK_PALETTE).toContain(i.look.c2);
    }
  });

  test('ids are snake_case, names have no emoji, descriptions exist', () => {
    for (const i of ITEM_CATALOG) {
      expect(i.id).toMatch(/^[a-z0-9]+(_[a-z0-9]+)*$/);
      expect(i.name).toMatch(/^[\x20-\x7E]+$/);
      expect(i.description.length).toBeGreaterThan(5);
    }
  });

  test('unknown lookups return undefined', () => {
    expect(getItemById('nope')).toBeUndefined();
    expect(itemIdByName('nope')).toBeUndefined();
  });
});

describe('heroLookFromEquipped', () => {
  test('keeps valid slots, ignores null, unknown and wrong-kind ids', async () => {
    const { heroLookFromEquipped, emptyEquipped } = await import('./items');
    const eq = emptyEquipped();
    eq.hair = itemIdByName('Fire Punk Hair')!;
    eq.mask = 'nope';
    eq.cape = itemIdByName('Fire Punk Hair')!;
    const look = heroLookFromEquipped(eq);
    expect(Object.keys(look)).toEqual(['hair']);
    expect(look.hair?.shape).toBe('spikes');
  });
});
