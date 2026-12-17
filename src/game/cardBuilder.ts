import type { CardElement } from './elements';
import type { CardAbility, CardDef, CardRarity, PassiveHook } from './types';

export type ActiveRow = [name: string, cooldown: number, ability: CardAbility, info: string, dropSource?: string];
export type PassiveRow = [name: string, passive: PassiveHook, info: string, dropSource?: string];

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export function buildActives(element: CardElement, rarity: CardRarity, rows: readonly ActiveRow[]): CardDef[] {
  return rows.map(([name, cooldown, ability, info, dropSource]) => ({
    id: slug(name),
    name,
    element,
    rarity,
    cooldown,
    info,
    ability,
    ...(dropSource ? { dropSource } : {}),
  }));
}

export function buildPassives(rarity: CardRarity, rows: readonly PassiveRow[]): CardDef[] {
  return rows.map(([name, passive, info, dropSource]) => ({
    id: slug(name),
    name,
    element: 'cosmic',
    rarity,
    cooldown: 0,
    isPassive: true,
    info,
    passive,
    ...(dropSource ? { dropSource } : {}),
  }));
}
