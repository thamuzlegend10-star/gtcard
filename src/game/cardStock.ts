import { CARD_CATALOG, DEFAULT_HAND, getCardById } from './cards';
import type { CardDef, PlayerProgress } from './types';

type Hand = [string, string, string, string, string];

/**
 * Regular cards are always available and cosmic passives are kept for good once unlocked.
 * Rare cards are one-use: each copy is used up by a fight that has it in the hand.
 */
export function ownedCopies(progress: Pick<PlayerProgress, 'rareCopies'>, cardId: string): number {
  return progress.rareCopies?.[cardId] ?? 0;
}

export function isCardAvailable(progress: PlayerProgress, card: CardDef): boolean {
  if (card.rarity === 'regular') return true;
  if (card.rarity === 'rare') return ownedCopies(progress, card.id) > 0;
  return progress.unlockedCards.includes(card.id);
}

export function addRareCopy(progress: PlayerProgress, cardId: string): void {
  progress.rareCopies ??= {};
  progress.rareCopies[cardId] = ownedCopies(progress, cardId) + 1;
  if (!progress.unlockedCards.includes(cardId)) progress.unlockedCards.push(cardId);
}

/** Uses up one copy of every rare card in the hand. Returns the ids that were used up. */
export function consumeRareCards(progress: PlayerProgress, hand: readonly string[]): string[] {
  const used: string[] = [];
  for (const id of hand) {
    if (getCardById(id).rarity !== 'rare') continue;
    if (ownedCopies(progress, id) <= 0) continue;
    progress.rareCopies[id] = ownedCopies(progress, id) - 1;
    used.push(id);
  }
  return used;
}

/** Replaces cards the player can no longer use with unused regular cards. */
export function sanitizeDeck(deck: readonly string[], progress: PlayerProgress): Hand {
  const out = [...deck];
  const taken = new Set(out.filter((id) => isCardAvailable(progress, getCardById(id))));
  const spare = [
    ...DEFAULT_HAND,
    ...CARD_CATALOG.filter((c) => c.rarity === 'regular').map((c) => c.id),
  ].filter((id, i, all) => all.indexOf(id) === i);
  for (let i = 0; i < out.length; i++) {
    if (isCardAvailable(progress, getCardById(out[i]))) continue;
    const next = spare.find((id) => !taken.has(id));
    if (!next) continue;
    out[i] = next;
    taken.add(next);
  }
  return out as Hand;
}

/** Builds the copy counts for a loaded save. Old saves get one copy of each rare card they had unlocked. */
export function withRareCopies(parsed: { unlockedCards?: unknown; rareCopies?: unknown }): Record<string, number> {
  const out: Record<string, number> = {};
  const isRare = (id: string) => CARD_CATALOG.some((c) => c.id === id && c.rarity === 'rare');
  if (parsed.rareCopies && typeof parsed.rareCopies === 'object') {
    for (const [id, n] of Object.entries(parsed.rareCopies as Record<string, unknown>)) {
      if (isRare(id) && typeof n === 'number' && Number.isFinite(n) && n > 0) out[id] = Math.floor(n);
    }
    return out;
  }
  if (Array.isArray(parsed.unlockedCards)) {
    for (const id of parsed.unlockedCards) if (typeof id === 'string' && isRare(id)) out[id] = 1;
  }
  return out;
}
