import { describe, expect, test } from 'bun:test';
import { ITEM_CATALOG, RARITIES, RARITY_PIPS, getItemById, itemIdByName } from '../game/items';
import type { ItemDef } from '../game/items';
import { filterItems, renderItemCard, renderItemDropList, rarityPips, rarityStamp } from './itemViews';

const item = (name: string) => getItemById(itemIdByName(name)!)!;

describe('itemViews', () => {
  test('owned card shows name, rarity label, pips and EQUIP', () => {
    const html = renderItemCard(item('Fire Punk Hair'), { count: 1, equipped: false });
    expect(html).toContain('Fire Punk Hair');
    expect(html).toContain('RARE');
    expect(html).toContain(`data-equip="${item('Fire Punk Hair').id}"`);
    expect(html).toContain('EQUIP');
    expect(html).not.toContain('UNEQUIP');
  });

  test('equipped card shows UNEQUIP', () => {
    const html = renderItemCard(item('Anubis Mask'), { count: 1, equipped: true });
    expect(html).toContain('UNEQUIP');
    expect(html).toContain('data-unequip="mask"');
  });

  test('count badge only from 2 copies', () => {
    expect(renderItemCard(item('Kamishimo'), { count: 1, equipped: false })).not.toContain('item-count');
    expect(renderItemCard(item('Kamishimo'), { count: 3, equipped: false })).toContain('x3');
  });

  test('locked card hides the real name and has no button', () => {
    const html = renderItemCard(item('Anubis Mask'), { count: 0, equipped: false });
    expect(html).not.toContain('Anubis Mask');
    expect(html).toContain('???');
    expect(html).toContain('Ms. Terry');
    expect(html).not.toContain('<button');
  });

  test('drop list marks NEW and x2', () => {
    const a = ITEM_CATALOG[0].id;
    const b = ITEM_CATALOG[1].id;
    const html = renderItemDropList([{ id: a, isNew: true, count: 1 }, { id: b, isNew: false, count: 2 }]);
    expect(html).toContain('NEW');
    expect(html).toContain('x2');
    expect(html.match(/NEW/g)?.length).toBe(1);
  });

  test('drop list is empty for no drops', () => {
    expect(renderItemDropList([])).toBe('');
  });

  test('html in an item name is escaped', () => {
    const bad: ItemDef = { ...item('Rookie Star'), name: '<b>Evil</b>' };
    const html = renderItemCard(bad, { count: 1, equipped: false });
    expect(html).not.toContain('<b>Evil');
    expect(html).toContain('&lt;b&gt;Evil');
  });

  test('rarity is conveyed by text and pips, not color alone', () => {
    for (const r of RARITIES) {
      const stamp = rarityStamp(r);
      expect(stamp).toContain(r.toUpperCase());
      expect(rarityPips(r).match(/pip-on/g)?.length).toBe(RARITY_PIPS[r]);
      expect(rarityPips(r).match(/<i class="pip/g)?.length).toBe(5);
    }
  });
});

describe('filterItems', () => {
  test('filters by kind and rarity', () => {
    expect(filterItems(ITEM_CATALOG, 'all', 'all').length).toBe(63);
    expect(filterItems(ITEM_CATALOG, 'suit', 'all').length).toBe(11);
    expect(filterItems(ITEM_CATALOG, 'all', 'legendary').length).toBe(3);
    expect(filterItems(ITEM_CATALOG, 'suit', 'rare').length).toBe(3);
    expect(filterItems(ITEM_CATALOG, 'badge', 'legendary').length).toBe(0);
  });
});
