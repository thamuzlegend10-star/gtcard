import type { SeededRNG } from '../engine/rng';
import { compareElements } from './elements';
import type { ElementType } from './elements';
import type { VillainTier } from './villains';

/** Chance that a villain reads the hero and counters instead of picking at random. */
const SMARTNESS: Record<VillainTier, number> = {
  VILLAIN: 0,
  MASTERMIND: 0.5,
  SUPERVILLAIN: 0.8,
  EVENT: 0.8,
};

/**
 * The smarter the villain, the more gems a win pays. Tuned with tools/balance.ts so the gems a hero
 * can expect per fight (win rate x payout) rise with each tier instead of falling.
 */
const GEM_MULTIPLIER: Record<VillainTier, number> = {
  VILLAIN: 1,
  MASTERMIND: 1.75,
  SUPERVILLAIN: 6,
  EVENT: 6.5,
};

export const HISTORY_WINDOW = 3;

export function smartness(tier: VillainTier): number {
  return SMARTNESS[tier];
}

export function gemMultiplier(tier: VillainTier): number {
  return GEM_MULTIPLIER[tier];
}

/** Guess the hero's next element: the mode of recent plays (latest wins ties), else the hand's mix. */
export function predictHeroElement(history: readonly ElementType[], handElements: readonly ElementType[]): ElementType | null {
  const source = history.length > 0 ? history.slice(-HISTORY_WINDOW) : handElements;
  if (source.length === 0) return null;
  const counts = new Map<ElementType, number>();
  for (const e of source) counts.set(e, (counts.get(e) ?? 0) + 1);
  let best: ElementType | null = null;
  let bestCount = 0;
  // Walk newest to oldest so a tie goes to the most recent element
  for (let i = source.length - 1; i >= 0; i--) {
    const c = counts.get(source[i])!;
    if (c > bestCount) {
      best = source[i];
      bestCount = c;
    }
  }
  return best;
}

export interface SlotChoice {
  slot: number;
  element: ElementType | null;
}

function score(element: ElementType | null, predicted: ElementType): number {
  if (!element) return 0;
  const r = compareElements(element, predicted);
  return r === 'advantage' ? 2 : r === 'clash' ? 1 : 0;
}

/** Returns a slot index from `playable`, or -1 when nothing is playable. */
export function chooseVillainSlot(
  playable: readonly SlotChoice[],
  predicted: ElementType | null,
  tier: VillainTier,
  rng: SeededRNG,
): number {
  if (playable.length === 0) return -1;
  if (predicted && rng.next() < SMARTNESS[tier]) {
    const best = Math.max(...playable.map((p) => score(p.element, predicted)));
    const pool = playable.filter((p) => score(p.element, predicted) === best);
    return rng.pick(pool).slot;
  }
  return rng.pick([...playable]).slot;
}
