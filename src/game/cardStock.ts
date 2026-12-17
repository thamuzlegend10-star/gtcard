import { CARD_CATALOG, DEFAULT_HAND, getCardById } from './cards';
import type { CardDef, PlayerProgress } from './types';

type Hand = [string, string, string, string, string];

/** Regular style cards (200) are available immediately; Cosmic (50) and Rare (100) are permanent unlocks. */
export function isCardAvailable(progress: Pick<PlayerProgress, 'unlockedCards'>, card: CardDef): boolean {
  return card.rarity === 'regular' || progress.unlockedCards.includes(card.id);
}

export function unlockCard(progress: Pick<PlayerProgress, 'unlockedCards'>, cardId: string): boolean {
  if (progress.unlockedCards.includes(cardId)) return false;
  progress.unlockedCards.push(cardId);
  return true;
}

/** Replaces unknown or locked cards in a deck with unused starter/regular cards. */
export function sanitizeDeck(deck: readonly string[], progress: Pick<PlayerProgress, 'unlockedCards'>): Hand {
  const valid = new Set(CARD_CATALOG.map((c) => c.id));
  const out = Array.from({ length: 5 }, (_, i) => (typeof deck[i] === 'string' && valid.has(deck[i]) ? deck[i] : DEFAULT_HAND[i]));
  const taken = new Set<string>();
  const spare = [
    ...DEFAULT_HAND,
    ...CARD_CATALOG.filter((c) => c.rarity === 'regular').map((c) => c.id),
  ].filter((id, i, all) => all.indexOf(id) === i);

  for (let i = 0; i < out.length; i++) {
    const id = out[i];
    if (!taken.has(id) && isCardAvailable(progress, getCardById(id))) {
      taken.add(id);
      continue;
    }
    const next = spare.find((cand) => !taken.has(cand));
    if (next) {
      out[i] = next;
      taken.add(next);
    }
  }
  return out as Hand;
}
