export type ElementType = 'fire' | 'muscle' | 'lightning' | 'ice';
export type CardElement = ElementType | 'cosmic';

export interface ElementMeta {
  id: CardElement;
  label: string;
  color: string;
  darkColor: string;
  emoji: string;
  beats: ElementType | null;
}

export const ELEMENTS: Record<CardElement, ElementMeta> = {
  fire: {
    id: 'fire',
    label: 'FIRE',
    color: '#e5484d',
    darkColor: '#8c1818',
    emoji: 'F',
    beats: 'muscle',
  },
  muscle: {
    id: 'muscle',
    label: 'MUSCLE',
    color: '#2f9e44',
    darkColor: '#195e28',
    emoji: 'M',
    beats: 'lightning',
  },
  lightning: {
    id: 'lightning',
    label: 'LIGHTNING',
    color: '#f59f00',
    darkColor: '#8f5800',
    emoji: 'L',
    beats: 'ice',
  },
  ice: {
    id: 'ice',
    label: 'ICE',
    color: '#1098ad',
    darkColor: '#095b68',
    emoji: 'I',
    beats: 'fire',
  },
  cosmic: {
    id: 'cosmic',
    label: 'COSMIC',
    color: '#6b8bef',
    darkColor: '#2b3f9e',
    emoji: 'C',
    beats: null,
  },
};

export const ELEMENT_LIST: ElementType[] = ['fire', 'muscle', 'lightning', 'ice'];

export type MatchupResult = 'advantage' | 'clash' | 'disadvantage';

export function compareElements(attack: ElementType, defense: ElementType): MatchupResult {
  if (ELEMENTS[attack].beats === defense) return 'advantage';
  if (ELEMENTS[defense].beats === attack) return 'disadvantage';
  return 'clash';
}
