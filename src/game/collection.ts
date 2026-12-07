import type { AchievementDef } from './gear';
import { ITEM_CATALOG, ITEM_KINDS, RARITIES, getItemById } from './items';
import type { ItemKind } from './items';
import type { ItemDrop, PlayerProgress } from './types';

export const COLLECTION_ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_find', name: 'First Find', description: 'Collect your first item.' },
  { id: 'packrat_10', name: 'Pocket Full', description: 'Collect 10 different items.' },
  { id: 'packrat_25', name: 'Packrat', description: 'Collect 25 different items.' },
  { id: 'packrat_50', name: 'Walking Warehouse', description: 'Collect 50 different items.' },
  { id: 'full_spectrum', name: 'Full Spectrum', description: 'Own at least one item of every rarity.' },
  { id: 'legend_hunter', name: 'Legend Hunter', description: 'Own a legendary item.' },
  { id: 'set_hair', name: 'Hair Today', description: 'Collect every hair item.' },
  { id: 'set_mask', name: 'Many Faces', description: 'Collect every mask.' },
  { id: 'set_suit', name: 'Suited Up', description: 'Collect every suit.' },
  { id: 'set_cape', name: 'Caped Crusader', description: 'Collect every cape.' },
  { id: 'set_weapon', name: 'Armed And Ready', description: 'Collect every weapon.' },
  { id: 'set_badge', name: 'Badge Collector', description: 'Collect every badge.' },
  { id: 'hoarder', name: 'Hoarder', description: 'Own 5 copies of one item.' },
  { id: 'dressed_to_kill', name: 'Dressed To Kill', description: 'Equip an item in all six slots.' },
  { id: 'completionist', name: 'Completionist', description: 'Collect all 63 items.' },
];

export function addItem(progress: PlayerProgress, itemId: string): ItemDrop {
  if (!getItemById(itemId)) return { id: itemId, isNew: false, count: 0 };
  const before = progress.backpack[itemId] ?? 0;
  progress.backpack[itemId] = before + 1;
  return { id: itemId, isNew: before === 0, count: before + 1 };
}

export function equipItem(progress: PlayerProgress, itemId: string): boolean {
  const item = getItemById(itemId);
  if (!item || (progress.backpack[itemId] ?? 0) < 1) return false;
  progress.equipped[item.kind] = itemId;
  return true;
}

export function unequipItem(progress: PlayerProgress, kind: ItemKind): void {
  progress.equipped[kind] = null;
}

export function uniqueOwned(progress: PlayerProgress): number {
  return ITEM_CATALOG.filter((i) => (progress.backpack[i.id] ?? 0) >= 1).length;
}

export function unlockCollectionAchievements(progress: PlayerProgress): AchievementDef[] {
  const owned = (id: string) => (progress.backpack[id] ?? 0) >= 1;
  const unique = uniqueOwned(progress);
  const earned: Record<string, boolean> = {
    first_find: unique >= 1,
    packrat_10: unique >= 10,
    packrat_25: unique >= 25,
    packrat_50: unique >= 50,
    full_spectrum: RARITIES.every((r) => ITEM_CATALOG.some((i) => i.rarity === r && owned(i.id))),
    legend_hunter: ITEM_CATALOG.some((i) => i.rarity === 'legendary' && owned(i.id)),
    hoarder: ITEM_CATALOG.some((i) => (progress.backpack[i.id] ?? 0) >= 5),
    dressed_to_kill: ITEM_KINDS.every((k) => progress.equipped[k] !== null),
    completionist: unique >= ITEM_CATALOG.length,
  };
  for (const kind of ITEM_KINDS) {
    earned[`set_${kind}`] = ITEM_CATALOG.filter((i) => i.kind === kind).every((i) => owned(i.id));
  }
  const unlocked: AchievementDef[] = [];
  for (const def of COLLECTION_ACHIEVEMENTS) {
    if (earned[def.id] && !progress.achievements.includes(def.id)) {
      progress.achievements.push(def.id);
      unlocked.push(def);
    }
  }
  return unlocked;
}
