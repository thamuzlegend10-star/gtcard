import type { SeededRNG } from '../engine/rng';
import { ITEM_CATALOG, RARITIES, itemIdByName } from './items';
import type { ItemDef, Rarity } from './items';
import type { VillainTier } from './villains';

// Percent weights, common to legendary. Each row sums to 100.
export const RARITY_WEIGHTS: Record<VillainTier, Record<Rarity, number>> = {
  VILLAIN: { common: 60, uncommon: 28, rare: 9, epic: 2.5, legendary: 0.5 },
  MASTERMIND: { common: 42, uncommon: 32, rare: 18, epic: 6.5, legendary: 1.5 },
  SUPERVILLAIN: { common: 25, uncommon: 32, rare: 28, epic: 12, legendary: 3 },
  EVENT: { common: 30, uncommon: 30, rare: 25, epic: 12, legendary: 3 },
};

export const EXCLUSIVE_CHANCE = 0.65;
export const BONUS_CHANCE = 0.3;

export function rollRarity(rng: Pick<SeededRNG, 'next'>, tier: VillainTier): Rarity {
  const weights = RARITY_WEIGHTS[tier];
  const roll = rng.next() * 100;
  let acc = 0;
  for (const rarity of RARITIES) {
    acc += weights[rarity];
    if (roll < acc) return rarity;
  }
  return 'legendary';
}

export function rollItem(rng: SeededRNG, tier: VillainTier): ItemDef {
  const rarity = rollRarity(rng, tier);
  return rng.pick(ITEM_CATALOG.filter((i) => i.rarity === rarity));
}

export function rollVictoryItems(
  rng: SeededRNG,
  tier: VillainTier,
  exclusiveNames: readonly string[] = [],
): string[] {
  const exclusiveIds = exclusiveNames.map(itemIdByName).filter((id): id is string => id !== undefined);
  const ids: string[] = [];
  if (exclusiveIds.length > 0 && rng.next() < EXCLUSIVE_CHANCE) {
    ids.push(rng.pick(exclusiveIds));
  } else {
    ids.push(rollItem(rng, tier).id);
  }
  if (rng.next() < BONUS_CHANCE) ids.push(rollItem(rng, tier).id);
  return ids;
}
